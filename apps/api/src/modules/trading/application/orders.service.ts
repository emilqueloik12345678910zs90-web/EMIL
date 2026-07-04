import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Market, MarketOutcome, Order, OrderSide, OrderType, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { DomainErrors } from '../../../common/errors/app.exception';
import { paginated, Paginated } from '../../../common/dto/pagination.dto';
import { DomainEventBus } from '../../../infra/events/domain-event-bus';
import { DomainEvent } from '../../../infra/events/domain-events';
import { PrismaService, Tx } from '../../../infra/prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { WalletsService } from '../../treasury/wallets.service';
import { matchIncoming } from '../domain/matching';
import { Fill, IncomingOrder, PAYOUT_CENTS } from '../domain/types';
import { BookHydrator } from './book-hydrator.service';
import { BookPublisher } from './book-publisher.service';
import { MarketSequencer } from './market-sequencer';

export interface PlaceOrderInput {
  marketId: string;
  outcomeId: string;
  side: OrderSide;
  type: OrderType;
  limitPriceCents?: number;
  quantity: number;
}

type PostCommitEvent = () => void;

@Injectable()
export class OrdersService {
  private readonly feeBps: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sequencer: MarketSequencer,
    private readonly hydrator: BookHydrator,
    private readonly bookPublisher: BookPublisher,
    private readonly wallets: WalletsService,
    private readonly notifications: NotificationsService,
    private readonly bus: DomainEventBus,
    config: ConfigService,
  ) {
    this.feeBps = config.get<{ feeBps: number }>('trading')!.feeBps;
  }

  // ─────────────────────────── Colocar orden ────────────────────────────

  async placeOrder(userId: string, input: PlaceOrderInput) {
    const market = await this.prisma.market.findUnique({
      where: { id: input.marketId },
      include: { outcomes: true },
    });
    if (!market) throw DomainErrors.notFound('Mercado');

    const outcome = market.outcomes.find((o) => o.id === input.outcomeId);
    if (!outcome) throw DomainErrors.notFound('Outcome');
    const complement = market.outcomes.find((o) => o.id !== input.outcomeId) ?? null;

    if (input.type === 'LIMIT' && input.limitPriceCents === undefined) {
      throw DomainErrors.invalidOrder('Las órdenes límite requieren precio');
    }

    return this.sequencer.run(market.id, () =>
      this.executeOrder(userId, market, outcome, complement, input),
    );
  }

  private async executeOrder(
    userId: string,
    market: Market,
    outcome: MarketOutcome,
    complement: MarketOutcome | null,
    input: PlaceOrderInput,
  ) {
    const events: PostCommitEvent[] = [];

    const takerOrder = await this.prisma.$transaction(
      async (tx) => {
        await this.acquireMarketLock(tx, market.id);

        const marketRow = await tx.market.findUniqueOrThrow({ where: { id: market.id } });
        if (marketRow.status !== 'OPEN' || marketRow.closesAt <= new Date()) {
          throw DomainErrors.marketNotOpen();
        }

        const book = await this.hydrator.hydrate(tx, outcome.id);
        const complementBook = complement ? await this.hydrator.hydrate(tx, complement.id) : null;
        const wallet = await this.wallets.getOrCreate(userId, tx);

        const incoming = await this.buildIncoming(tx, userId, wallet.availableCents, input);
        const match = matchIncoming(
          incoming,
          book,
          input.side === 'BUY' ? complementBook : null,
        );

        // Orden del taker con su estado final.
        const filled = match.filledQuantity;
        const resting = match.restingQuantity;
        const status =
          filled === input.quantity
            ? 'FILLED'
            : input.type === 'MARKET'
              ? filled > 0
                ? 'FILLED'
                : 'CANCELLED'
              : filled > 0
                ? 'PARTIALLY_FILLED'
                : 'OPEN';
        const restingLock =
          input.side === 'BUY' && resting > 0
            ? BigInt(resting) * BigInt(input.limitPriceCents!)
            : 0n;

        const order = await tx.order.create({
          data: {
            userId,
            marketId: market.id,
            outcomeId: outcome.id,
            side: input.side,
            type: input.type,
            status,
            limitPriceCents: input.limitPriceCents,
            quantity: input.quantity,
            filledQuantity: filled,
            remainingQuantity: resting,
            lockedCents: restingLock,
            avgFillPriceCents:
              filled > 0 ? Number((match.notionalCents + BigInt(filled >> 1)) / BigInt(filled)) : null,
            closedAt: status === 'FILLED' || status === 'CANCELLED' ? new Date() : null,
          },
        });

        await this.settleFills(tx, market, outcome, complement, order, match.fills, events);

        // Bloqueos del remanente en reposo.
        if (resting > 0) {
          if (input.side === 'BUY') {
            const balances = await this.wallets.applyEntry(tx, wallet.id, {
              type: 'ORDER_LOCK',
              availableDelta: -restingLock,
              lockedDelta: restingLock,
              referenceType: 'Order',
              referenceId: order.id,
              description: `Bloqueo por orden límite (${resting} × ${input.limitPriceCents}¢)`,
            });
            events.push(() => this.wallets.publishBalance(userId, balances));
          } else {
            await tx.position.update({
              where: { userId_outcomeId: { userId, outcomeId: outcome.id } },
              data: { lockedQuantity: { increment: resting } },
            });
          }
        }

        // Proyecciones del mercado.
        if (match.fills.length > 0) {
          await tx.market.update({
            where: { id: market.id },
            data: {
              totalVolumeCents: { increment: match.notionalCents },
              tradesCount: { increment: match.fills.length },
              openInterest: {
                increment: match.fills
                  .filter((f) => f.source === 'MINT')
                  .reduce((sum, f) => sum + f.quantity, 0),
              },
            },
          });
        }

        events.push(() =>
          this.bus.publish(DomainEvent.OrderUpdated, {
            userId,
            orderId: order.id,
            status: order.status,
            filledQuantity: order.filledQuantity,
            remainingQuantity: order.remainingQuantity,
          }),
        );

        return order;
      },
      { timeout: 15_000, isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );

    for (const emit of events) emit();
    await this.bookPublisher.publishMarketBooks(market.id);
    return takerOrder;
  }

  private async buildIncoming(
    tx: Tx,
    userId: string,
    availableCents: bigint,
    input: PlaceOrderInput,
  ): Promise<IncomingOrder> {
    if (input.side === 'BUY') {
      if (input.type === 'MARKET') {
        // Tope de efectivo ajustado por comisión: coste + fee jamás supera el disponible.
        const cashCap = (availableCents * 10_000n) / BigInt(10_000 + this.feeBps);
        if (cashCap <= 0n) throw DomainErrors.insufficientFunds();
        return { userId, side: 'BUY', kind: 'MARKET', quantity: input.quantity, cashCapCents: cashCap };
      }
      const maxCost = BigInt(input.quantity) * BigInt(input.limitPriceCents!);
      const maxFee = (maxCost * BigInt(this.feeBps)) / 10_000n;
      if (availableCents < maxCost + maxFee) throw DomainErrors.insufficientFunds();
      return {
        userId,
        side: 'BUY',
        kind: 'LIMIT',
        quantity: input.quantity,
        limitPriceCents: input.limitPriceCents,
      };
    }

    // SELL: se necesitan shares libres para la cantidad completa.
    const position = await tx.position.findUnique({
      where: { userId_outcomeId: { userId, outcomeId: input.outcomeId } },
    });
    const free = (position?.quantity ?? 0) - (position?.lockedQuantity ?? 0);
    if (free < input.quantity) throw DomainErrors.insufficientShares();

    return {
      userId,
      side: 'SELL',
      kind: input.type,
      quantity: input.quantity,
      limitPriceCents: input.limitPriceCents,
    };
  }

  /**
   * Liquida los fills de una orden entrante: órdenes maker, trades, wallets,
   * ledger, posiciones y velas — todo dentro de la transacción del matching.
   * Flujo financiero detallado en docs/matching-engine.md.
   */
  private async settleFills(
    tx: Tx,
    market: Market,
    outcome: MarketOutcome,
    complement: MarketOutcome | null,
    takerOrder: Order,
    fills: Fill[],
    events: PostCommitEvent[],
  ): Promise<void> {
    if (fills.length === 0) return;

    const takerWallet = await this.wallets.getOrCreate(takerOrder.userId, tx);
    const makerOrders = await tx.order.findMany({
      where: { id: { in: fills.map((f) => f.makerOrderId) } },
    });
    const makersById = new Map(makerOrders.map((o) => [o.id, o]));
    let lastPrice = outcome.lastPriceCents;

    for (const fill of fills) {
      const maker = makersById.get(fill.makerOrderId)!;
      const notional = BigInt(fill.priceCents) * BigInt(fill.quantity);
      const fee = (notional * BigInt(this.feeBps)) / 10_000n;
      const isMint = fill.source === 'MINT';
      const makerPrice = maker.limitPriceCents!;
      const makerNotional = BigInt(makerPrice) * BigInt(fill.quantity);

      // 1) Trade inmutable.
      const trade = await tx.trade.create({
        data: {
          marketId: market.id,
          outcomeId: outcome.id,
          kind: fill.source,
          priceCents: fill.priceCents,
          quantity: fill.quantity,
          takerSide: takerOrder.side,
          makerOrderId: maker.id,
          takerOrderId: takerOrder.id,
          makerUserId: maker.userId,
          takerUserId: takerOrder.userId,
          feeCents: fee,
        },
      });

      // 2) Orden maker: progreso del fill (siempre ejecuta a su propio precio).
      const makerRemaining = maker.remainingQuantity - fill.quantity;
      const makerLockDelta = maker.side === 'BUY' ? makerNotional : 0n;
      await tx.order.update({
        where: { id: maker.id },
        data: {
          filledQuantity: { increment: fill.quantity },
          remainingQuantity: makerRemaining,
          status: makerRemaining === 0 ? 'FILLED' : 'PARTIALLY_FILLED',
          lockedCents: { decrement: makerLockDelta },
          avgFillPriceCents: makerPrice,
          closedAt: makerRemaining === 0 ? new Date() : null,
        },
      });
      maker.remainingQuantity = makerRemaining;

      // 3) Flujo financiero + posiciones según el tipo de fill.
      if (takerOrder.side === 'BUY') {
        // Taker compra: paga en efectivo desde su disponible.
        const takerBalances = await this.wallets.applyEntry(tx, takerWallet.id, {
          type: 'TRADE_DEBIT',
          availableDelta: -notional,
          lockedDelta: 0n,
          referenceType: 'Trade',
          referenceId: trade.id,
          description: `Compra ${fill.quantity} × ${fill.priceCents}¢`,
        });
        events.push(() => this.wallets.publishBalance(takerOrder.userId, takerBalances));
        await this.increasePosition(tx, takerOrder.userId, market.id, outcome.id, fill.quantity, notional);

        const makerWallet = await this.wallets.getOrCreate(maker.userId, tx);
        if (isMint) {
          // Maker compra el outcome complementario: su lock se consume; los
          // 100¢ × qty quedan en escrow respaldando el par acuñado.
          const makerBalances = await this.wallets.applyEntry(tx, makerWallet.id, {
            type: 'TRADE_DEBIT',
            availableDelta: 0n,
            lockedDelta: -makerNotional,
            referenceType: 'Trade',
            referenceId: trade.id,
            description: `Compra (acuñación) ${fill.quantity} × ${makerPrice}¢`,
          });
          events.push(() => this.wallets.publishBalance(maker.userId, makerBalances));
          await this.increasePosition(
            tx,
            maker.userId,
            market.id,
            complement!.id,
            fill.quantity,
            makerNotional,
          );
        } else {
          // Maker vende shares del mismo outcome: recibe efectivo, entrega shares bloqueadas.
          const makerBalances = await this.wallets.applyEntry(tx, makerWallet.id, {
            type: 'TRADE_CREDIT',
            availableDelta: notional,
            lockedDelta: 0n,
            referenceType: 'Trade',
            referenceId: trade.id,
            description: `Venta ${fill.quantity} × ${fill.priceCents}¢`,
          });
          events.push(() => this.wallets.publishBalance(maker.userId, makerBalances));
          await this.decreasePosition(tx, maker.userId, outcome.id, fill.quantity, notional, true);
        }
      } else {
        // Taker vende: recibe efectivo; maker (BUY del mismo outcome) paga desde su lock.
        const takerBalances = await this.wallets.applyEntry(tx, takerWallet.id, {
          type: 'TRADE_CREDIT',
          availableDelta: notional,
          lockedDelta: 0n,
          referenceType: 'Trade',
          referenceId: trade.id,
          description: `Venta ${fill.quantity} × ${fill.priceCents}¢`,
        });
        events.push(() => this.wallets.publishBalance(takerOrder.userId, takerBalances));
        await this.decreasePosition(tx, takerOrder.userId, outcome.id, fill.quantity, notional, false);

        const makerWallet = await this.wallets.getOrCreate(maker.userId, tx);
        const makerBalances = await this.wallets.applyEntry(tx, makerWallet.id, {
          type: 'TRADE_DEBIT',
          availableDelta: 0n,
          lockedDelta: -makerNotional,
          referenceType: 'Trade',
          referenceId: trade.id,
          description: `Compra ${fill.quantity} × ${makerPrice}¢`,
        });
        events.push(() => this.wallets.publishBalance(maker.userId, makerBalances));
        await this.increasePosition(tx, maker.userId, market.id, outcome.id, fill.quantity, makerNotional);
      }

      // 4) Comisión del taker (si aplica).
      if (fee > 0n) {
        const afterFee = await this.wallets.applyEntry(tx, takerWallet.id, {
          type: 'FEE',
          availableDelta: -fee,
          lockedDelta: 0n,
          referenceType: 'Trade',
          referenceId: trade.id,
          description: 'Comisión de ejecución',
        });
        events.push(() => this.wallets.publishBalance(takerOrder.userId, afterFee));
      }

      // 5) Notificación al maker + evento de su orden.
      const makerStatus = makerRemaining === 0 ? 'FILLED' : 'PARTIALLY_FILLED';
      const notify = await this.notifications.createInTx(tx, maker.userId, {
        type: makerRemaining === 0 ? 'ORDER_FILLED' : 'ORDER_PARTIAL',
        title: makerRemaining === 0 ? 'Orden ejecutada' : 'Orden ejecutada parcialmente',
        body: `${market.title}: ${fill.quantity} shares a ${makerPrice}¢.`,
        data: { marketId: market.id, marketSlug: market.slug, orderId: maker.id },
      });
      events.push(notify);
      events.push(() =>
        this.bus.publish(DomainEvent.OrderUpdated, {
          userId: maker.userId,
          orderId: maker.id,
          status: makerStatus,
          filledQuantity: maker.filledQuantity + fill.quantity,
          remainingQuantity: makerRemaining,
        }),
      );

      // 6) Precios y velas de ambos outcomes (el complementario cotiza a 100 − p).
      lastPrice = fill.priceCents;
      await this.recordPrice(tx, outcome.id, fill.priceCents, fill.quantity, trade.createdAt);
      if (complement) {
        await this.recordPrice(
          tx,
          complement.id,
          PAYOUT_CENTS - fill.priceCents,
          fill.quantity,
          trade.createdAt,
        );
      }

      events.push(() =>
        this.bus.publish(DomainEvent.TradeExecuted, {
          marketId: market.id,
          outcomeId: outcome.id,
          kind: fill.source,
          priceCents: fill.priceCents,
          quantity: fill.quantity,
          takerSide: takerOrder.side,
          executedAt: trade.createdAt.toISOString(),
          lastPrices: complement
            ? {
                [outcome.id]: fill.priceCents,
                [complement.id]: PAYOUT_CENTS - fill.priceCents,
              }
            : { [outcome.id]: fill.priceCents },
        }),
      );
    }

    await tx.marketOutcome.update({
      where: { id: outcome.id },
      data: { lastPriceCents: lastPrice },
    });
    if (complement) {
      await tx.marketOutcome.update({
        where: { id: complement.id },
        data: { lastPriceCents: PAYOUT_CENTS - lastPrice },
      });
    }
  }

  private async increasePosition(
    tx: Tx,
    userId: string,
    marketId: string,
    outcomeId: string,
    quantity: number,
    costCents: bigint,
  ): Promise<void> {
    await tx.position.upsert({
      where: { userId_outcomeId: { userId, outcomeId } },
      create: { userId, marketId, outcomeId, quantity, costBasisCents: costCents },
      update: { quantity: { increment: quantity }, costBasisCents: { increment: costCents } },
    });
  }

  private async decreasePosition(
    tx: Tx,
    userId: string,
    outcomeId: string,
    quantity: number,
    proceedsCents: bigint,
    fromLocked: boolean,
  ): Promise<void> {
    const position = await tx.position.findUniqueOrThrow({
      where: { userId_outcomeId: { userId, outcomeId } },
    });
    // Coste medio retirado, con redondeo half-up en aritmética entera.
    const removedBasis =
      (position.costBasisCents * BigInt(quantity) + BigInt(position.quantity >> 1)) /
      BigInt(position.quantity);
    await tx.position.update({
      where: { id: position.id },
      data: {
        quantity: { decrement: quantity },
        lockedQuantity: fromLocked ? { decrement: quantity } : undefined,
        costBasisCents: { decrement: removedBasis },
        realizedPnlCents: { increment: proceedsCents - removedBasis },
      },
    });
  }

  private async recordPrice(
    tx: Tx,
    outcomeId: string,
    priceCents: number,
    volume: number,
    at: Date,
  ): Promise<void> {
    const bucket = new Date(Math.floor(at.getTime() / 60_000) * 60_000);
    await tx.$executeRaw`
      INSERT INTO "PriceCandle" (id, "outcomeId", interval, "bucketStart",
        "openCents", "highCents", "lowCents", "closeCents", volume)
      VALUES (${randomUUID()}, ${outcomeId}, '1m', ${bucket},
        ${priceCents}, ${priceCents}, ${priceCents}, ${priceCents}, ${volume})
      ON CONFLICT ("outcomeId", interval, "bucketStart") DO UPDATE SET
        "highCents"  = GREATEST("PriceCandle"."highCents", EXCLUDED."closeCents"),
        "lowCents"   = LEAST("PriceCandle"."lowCents", EXCLUDED."closeCents"),
        "closeCents" = EXCLUDED."closeCents",
        volume       = "PriceCandle".volume + EXCLUDED.volume
    `;
  }

  // ─────────────────────────── Cancelar orden ───────────────────────────

  async cancelOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw DomainErrors.notFound('Orden');

    const result = await this.sequencer.run(order.marketId, async () => {
      const events: PostCommitEvent[] = [];
      const cancelled = await this.prisma.$transaction(async (tx) => {
        await this.acquireMarketLock(tx, order.marketId);
        const current = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
        if (current.status !== 'OPEN' && current.status !== 'PARTIALLY_FILLED') {
          throw DomainErrors.orderNotOpen();
        }

        const updated = await tx.order.update({
          where: { id: orderId },
          data: { status: 'CANCELLED', closedAt: new Date(), lockedCents: 0n, remainingQuantity: 0 },
        });

        if (current.side === 'BUY' && current.lockedCents > 0n) {
          const wallet = await this.wallets.getOrCreate(userId, tx);
          const balances = await this.wallets.applyEntry(tx, wallet.id, {
            type: 'ORDER_RELEASE',
            availableDelta: current.lockedCents,
            lockedDelta: -current.lockedCents,
            referenceType: 'Order',
            referenceId: orderId,
            description: 'Liberación por cancelación de orden',
          });
          events.push(() => this.wallets.publishBalance(userId, balances));
        }
        if (current.side === 'SELL' && current.remainingQuantity > 0) {
          await tx.position.update({
            where: { userId_outcomeId: { userId, outcomeId: current.outcomeId } },
            data: { lockedQuantity: { decrement: current.remainingQuantity } },
          });
        }

        events.push(() =>
          this.bus.publish(DomainEvent.OrderUpdated, {
            userId,
            orderId,
            status: 'CANCELLED',
            filledQuantity: current.filledQuantity,
            remainingQuantity: 0,
          }),
        );
        return updated;
      });
      for (const emit of events) emit();
      return cancelled;
    });

    await this.bookPublisher.publishMarketBooks(order.marketId);
    return result;
  }

  // ──────────────────────────── Consultas ───────────────────────────────

  async listUserOrders(
    userId: string,
    filters: { status?: 'open' | 'closed'; marketId?: string },
    page: number,
    pageSize: number,
  ): Promise<Paginated<unknown>> {
    const where: Prisma.OrderWhereInput = {
      userId,
      marketId: filters.marketId,
      status:
        filters.status === 'open'
          ? { in: ['OPEN', 'PARTIALLY_FILLED'] }
          : filters.status === 'closed'
            ? { in: ['FILLED', 'CANCELLED', 'EXPIRED'] }
            : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          market: { select: { slug: true, title: true, status: true } },
          outcome: { select: { label: true, lastPriceCents: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  private async acquireMarketLock(tx: Tx, marketId: string): Promise<void> {
    // Red de seguridad multi-réplica: serializa el matching del mercado a nivel de BD.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${marketId}))`;
  }
}

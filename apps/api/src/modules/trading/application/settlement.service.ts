import { Injectable } from '@nestjs/common';
import { MarketStatus } from '@prisma/client';
import { DomainErrors } from '../../../common/errors/app.exception';
import { DomainEventBus } from '../../../infra/events/domain-event-bus';
import { DomainEvent } from '../../../infra/events/domain-events';
import { PrismaService, Tx } from '../../../infra/prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { WalletsService } from '../../treasury/wallets.service';
import { PAYOUT_CENTS } from '../domain/types';
import { MarketSequencer } from './market-sequencer';

const PAYOUT = BigInt(PAYOUT_CENTS);

const VALID_TRANSITIONS: Record<string, MarketStatus[]> = {
  DRAFT: ['OPEN', 'CANCELLED'],
  OPEN: ['SUSPENDED', 'CLOSED', 'CANCELLED'],
  SUSPENDED: ['OPEN', 'CLOSED', 'CANCELLED'],
  CLOSED: ['RESOLVED', 'CANCELLED'],
  RESOLVED: [],
  CANCELLED: [],
};

/**
 * Ciclo de vida del mercado (máquina de estados de docs/domain-model.md):
 * cierre con cancelación masiva de órdenes, resolución con payouts de 100¢
 * por share ganadora y cancelación con reembolso a coste medio.
 */
@Injectable()
export class SettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequencer: MarketSequencer,
    private readonly wallets: WalletsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly bus: DomainEventBus,
  ) {}

  async transition(marketId: string, to: MarketStatus, actorId: string) {
    return this.sequencer.run(marketId, async () => {
      const events: Array<() => void> = [];
      const market = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${marketId}))`;
        const current = await tx.market.findUnique({ where: { id: marketId } });
        if (!current) throw DomainErrors.notFound('Mercado');
        if (!VALID_TRANSITIONS[current.status].includes(to)) {
          throw DomainErrors.invalidTransition(current.status, to);
        }

        if (to === 'CLOSED' || to === 'CANCELLED') {
          await this.cancelAllOpenOrders(tx, marketId, events);
        }
        if (to === 'CANCELLED') {
          await this.refundPositionsAtCost(tx, marketId, events);
        }

        const updated = await tx.market.update({
          where: { id: marketId },
          data: { status: to },
        });
        await this.audit.log(
          {
            actorId,
            action: `market.${to.toLowerCase()}`,
            entityType: 'Market',
            entityId: marketId,
            metadata: { from: current.status, to },
          },
          tx,
        );
        return updated;
      });

      for (const emit of events) emit();
      this.bus.publish(DomainEvent.MarketStatusChanged, { marketId, status: to });
      return market;
    });
  }

  async resolve(marketId: string, winningOutcomeId: string, actorId: string) {
    return this.sequencer.run(marketId, async () => {
      const events: Array<() => void> = [];
      const market = await this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${marketId}))`;
          const current = await tx.market.findUnique({
            where: { id: marketId },
            include: { outcomes: true },
          });
          if (!current) throw DomainErrors.notFound('Mercado');
          if (current.status !== 'CLOSED') throw DomainErrors.marketNotClosed();
          const winner = current.outcomes.find((o) => o.id === winningOutcomeId);
          if (!winner) throw DomainErrors.notFound('Outcome');

          const positions = await tx.position.findMany({
            where: { marketId, quantity: { gt: 0 } },
          });

          for (const position of positions) {
            const won = position.outcomeId === winningOutcomeId;
            const payout = won ? PAYOUT * BigInt(position.quantity) : 0n;
            const pnl = payout - position.costBasisCents;

            if (payout > 0n) {
              const wallet = await this.wallets.getOrCreate(position.userId, tx);
              const balances = await this.wallets.applyEntry(tx, wallet.id, {
                type: 'SETTLEMENT_PAYOUT',
                availableDelta: payout,
                lockedDelta: 0n,
                referenceType: 'Market',
                referenceId: marketId,
                description: `Liquidación: ${position.quantity} × ${PAYOUT_CENTS}¢`,
              });
              events.push(() => this.wallets.publishBalance(position.userId, balances));
            }

            await tx.position.update({
              where: { id: position.id },
              data: {
                quantity: 0,
                lockedQuantity: 0,
                costBasisCents: 0n,
                realizedPnlCents: { increment: pnl },
              },
            });

            const notify = await this.notifications.createInTx(tx, position.userId, {
              type: 'MARKET_RESOLVED',
              title: won ? 'Mercado resuelto a tu favor' : 'Mercado resuelto',
              body: won
                ? `${current.title}: cobraste $${(Number(payout) / 100).toFixed(2)}.`
                : `${current.title}: el resultado fue "${winner.label}".`,
              data: { marketId, marketSlug: current.slug },
            });
            events.push(notify);
          }

          const updated = await tx.market.update({
            where: { id: marketId },
            data: {
              status: 'RESOLVED',
              resolvedAt: new Date(),
              resolvedOutcomeId: winningOutcomeId,
              openInterest: 0,
            },
          });
          await this.audit.log(
            {
              actorId,
              action: 'market.resolved',
              entityType: 'Market',
              entityId: marketId,
              metadata: { winningOutcomeId, positionsSettled: positions.length },
            },
            tx,
          );
          return updated;
        },
        { timeout: 60_000 },
      );

      for (const emit of events) emit();
      this.bus.publish(DomainEvent.MarketStatusChanged, {
        marketId,
        status: 'RESOLVED',
        resolvedOutcomeId: winningOutcomeId,
      });
      return market;
    });
  }

  /** Cancela todas las órdenes abiertas del mercado liberando locks de dinero y shares. */
  private async cancelAllOpenOrders(
    tx: Tx,
    marketId: string,
    events: Array<() => void>,
  ): Promise<void> {
    const openOrders = await tx.order.findMany({
      where: { marketId, status: { in: ['OPEN', 'PARTIALLY_FILLED'] } },
    });

    for (const order of openOrders) {
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', closedAt: new Date(), lockedCents: 0n, remainingQuantity: 0 },
      });

      if (order.side === 'BUY' && order.lockedCents > 0n) {
        const wallet = await this.wallets.getOrCreate(order.userId, tx);
        const balances = await this.wallets.applyEntry(tx, wallet.id, {
          type: 'ORDER_RELEASE',
          availableDelta: order.lockedCents,
          lockedDelta: -order.lockedCents,
          referenceType: 'Order',
          referenceId: order.id,
          description: 'Liberación por cierre de mercado',
        });
        events.push(() => this.wallets.publishBalance(order.userId, balances));
      }
      if (order.side === 'SELL' && order.remainingQuantity > 0) {
        await tx.position.update({
          where: { userId_outcomeId: { userId: order.userId, outcomeId: order.outcomeId } },
          data: { lockedQuantity: { decrement: order.remainingQuantity } },
        });
      }

      const userId = order.userId;
      const orderId = order.id;
      const filledQuantity = order.filledQuantity;
      events.push(() =>
        this.bus.publish(DomainEvent.OrderUpdated, {
          userId,
          orderId,
          status: 'CANCELLED',
          filledQuantity,
          remainingQuantity: 0,
        }),
      );
    }
  }

  /** Mercado cancelado: cada posición se reembolsa exactamente a su coste medio. */
  private async refundPositionsAtCost(
    tx: Tx,
    marketId: string,
    events: Array<() => void>,
  ): Promise<void> {
    const positions = await tx.position.findMany({
      where: { marketId, quantity: { gt: 0 } },
    });
    for (const position of positions) {
      if (position.costBasisCents > 0n) {
        const wallet = await this.wallets.getOrCreate(position.userId, tx);
        const balances = await this.wallets.applyEntry(tx, wallet.id, {
          type: 'REFUND',
          availableDelta: position.costBasisCents,
          lockedDelta: 0n,
          referenceType: 'Market',
          referenceId: marketId,
          description: 'Reembolso por cancelación de mercado',
        });
        events.push(() => this.wallets.publishBalance(position.userId, balances));
      }
      await tx.position.update({
        where: { id: position.id },
        data: { quantity: 0, lockedQuantity: 0, costBasisCents: 0n },
      });
    }
  }
}

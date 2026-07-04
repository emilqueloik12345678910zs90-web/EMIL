import { Injectable } from '@nestjs/common';
import { paginated, Paginated } from '../../../common/dto/pagination.dto';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { WalletsService } from '../../treasury/wallets.service';
import { PAYOUT_CENTS } from '../domain/types';

@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletsService,
  ) {}

  async getPortfolio(userId: string) {
    const [wallet, positions, openOrdersCount, cashFlows] = await Promise.all([
      this.wallets.getByUserId(userId),
      this.prisma.position.findMany({
        where: { userId },
        include: {
          outcome: {
            include: {
              market: {
                select: { id: true, slug: true, title: true, status: true, closesAt: true },
              },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.order.count({
        where: { userId, status: { in: ['OPEN', 'PARTIALLY_FILLED'] } },
      }),
      this.prisma.ledgerEntry.groupBy({
        by: ['type'],
        where: { wallet: { userId }, type: { in: ['DEPOSIT', 'WITHDRAWAL'] } },
        _sum: { availableDelta: true },
      }),
    ]);

    const openPositions = positions
      .filter((p) => p.quantity > 0)
      .map((p) => {
        const valueCents = BigInt(p.quantity) * BigInt(p.outcome.lastPriceCents);
        return {
          id: p.id,
          marketId: p.outcome.market.id,
          marketSlug: p.outcome.market.slug,
          marketTitle: p.outcome.market.title,
          marketStatus: p.outcome.market.status,
          closesAt: p.outcome.market.closesAt,
          outcomeId: p.outcomeId,
          outcomeLabel: p.outcome.label,
          quantity: p.quantity,
          lockedQuantity: p.lockedQuantity,
          lastPriceCents: p.outcome.lastPriceCents,
          avgPriceCents:
            p.quantity > 0 ? Number(p.costBasisCents / BigInt(p.quantity)) : null,
          costBasisCents: p.costBasisCents,
          valueCents,
          unrealizedPnlCents: valueCents - p.costBasisCents,
          maxPayoutCents: BigInt(p.quantity) * BigInt(PAYOUT_CENTS),
        };
      });

    const positionsValue = openPositions.reduce((sum, p) => sum + p.valueCents, 0n);
    const unrealizedPnl = openPositions.reduce((sum, p) => sum + p.unrealizedPnlCents, 0n);
    const realizedPnl = positions.reduce((sum, p) => sum + p.realizedPnlCents, 0n);
    const netDeposits = cashFlows.reduce(
      (sum, row) => sum + (row._sum.availableDelta ?? 0n),
      0n,
    );
    const equity = wallet.availableCents + wallet.lockedCents + positionsValue;
    const totalPnl = realizedPnl + unrealizedPnl;
    const roiBps = netDeposits > 0n ? Number((totalPnl * 10_000n) / netDeposits) : null;

    return {
      summary: {
        availableCents: wallet.availableCents,
        lockedCents: wallet.lockedCents,
        positionsValueCents: positionsValue,
        equityCents: equity,
        realizedPnlCents: realizedPnl,
        unrealizedPnlCents: unrealizedPnl,
        totalPnlCents: totalPnl,
        netDepositsCents: netDeposits,
        roiBps,
        openOrdersCount,
        openPositionsCount: openPositions.length,
      },
      positions: openPositions,
    };
  }

  /** Historial de trades del usuario, normalizado a su perspectiva (lado, precio, outcome). */
  async getHistory(userId: string, page: number, pageSize: number): Promise<Paginated<unknown>> {
    const where = { OR: [{ makerUserId: userId }, { takerUserId: userId }] };
    const [trades, total] = await Promise.all([
      this.prisma.trade.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          market: { select: { slug: true, title: true, outcomes: true } },
        },
      }),
      this.prisma.trade.count({ where }),
    ]);

    const rows = trades.map((trade) => {
      const isTaker = trade.takerUserId === userId;
      const outcomes = trade.market.outcomes;
      const tradeOutcome = outcomes.find((o) => o.id === trade.outcomeId);
      const complement = outcomes.find((o) => o.id !== trade.outcomeId);

      let side: 'BUY' | 'SELL';
      let priceCents: number;
      let outcomeLabel: string | undefined;

      if (isTaker) {
        side = trade.takerSide;
        priceCents = trade.priceCents;
        outcomeLabel = tradeOutcome?.label;
      } else if (trade.kind === 'MINT') {
        // El maker de una acuñación compró el outcome complementario a 100 − p.
        side = 'BUY';
        priceCents = PAYOUT_CENTS - trade.priceCents;
        outcomeLabel = complement?.label;
      } else {
        side = trade.takerSide === 'BUY' ? 'SELL' : 'BUY';
        priceCents = trade.priceCents;
        outcomeLabel = tradeOutcome?.label;
      }

      return {
        id: trade.id,
        marketSlug: trade.market.slug,
        marketTitle: trade.market.title,
        outcomeLabel,
        side,
        kind: trade.kind,
        priceCents,
        quantity: trade.quantity,
        notionalCents: BigInt(priceCents) * BigInt(trade.quantity),
        feeCents: isTaker ? trade.feeCents : 0n,
        role: isTaker ? 'taker' : 'maker',
        executedAt: trade.createdAt,
      };
    });

    return paginated(rows, total, page, pageSize);
  }
}

import { Injectable } from '@nestjs/common';
import { DomainEventBus } from '../../../infra/events/domain-event-bus';
import { DomainEvent } from '../../../infra/events/domain-events';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { mergedDepth } from '../domain/order-book';
import { BookHydrator } from './book-hydrator.service';

export interface BookSnapshot {
  outcomeId: string;
  label: string;
  lastPriceCents: number;
  bestBidCents: number | null;
  bestAskCents: number | null;
  bids: [number, number][];
  asks: [number, number][];
}

/**
 * Lecturas del libro (profundidad fusionada con liquidez sintética) y emisión
 * de snapshots por WebSocket tras cada mutación (ADR-0004: camino de lectura).
 */
@Injectable()
export class BookPublisher {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hydrator: BookHydrator,
    private readonly bus: DomainEventBus,
  ) {}

  async snapshotMarket(marketId: string): Promise<BookSnapshot[]> {
    const outcomes = await this.prisma.marketOutcome.findMany({
      where: { marketId },
      orderBy: { index: 'asc' },
    });
    const books = await Promise.all(
      outcomes.map((o) => this.hydrator.hydrate(this.prisma, o.id)),
    );

    return outcomes.map((outcome, i) => {
      const complementBook = outcomes.length === 2 ? books[1 - i] : null;
      const depth = mergedDepth(books[i], complementBook);
      return {
        outcomeId: outcome.id,
        label: outcome.label,
        lastPriceCents: outcome.lastPriceCents,
        bestBidCents: depth.bids[0]?.[0] ?? null,
        bestAskCents: depth.asks[0]?.[0] ?? null,
        bids: depth.bids,
        asks: depth.asks,
      };
    });
  }

  async publishMarketBooks(marketId: string): Promise<void> {
    const snapshots = await this.snapshotMarket(marketId);
    for (const snapshot of snapshots) {
      this.bus.publish(DomainEvent.BookChanged, {
        marketId,
        outcomeId: snapshot.outcomeId,
        bids: snapshot.bids,
        asks: snapshot.asks,
      });
    }
  }
}

import { Injectable } from '@nestjs/common';
import { Tx } from '../../../infra/prisma/prisma.service';
import { OrderBook } from '../domain/order-book';

/**
 * Reconstruye el libro de un outcome desde la fuente de verdad (órdenes
 * abiertas en Postgres). Se invoca dentro del advisory lock del mercado,
 * garantizando frescura incluso con múltiples réplicas del API (ADR-0003).
 */
@Injectable()
export class BookHydrator {
  async hydrate(tx: Tx, outcomeId: string): Promise<OrderBook> {
    const orders = await tx.order.findMany({
      where: { outcomeId, status: { in: ['OPEN', 'PARTIALLY_FILLED'] } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        userId: true,
        side: true,
        limitPriceCents: true,
        remainingQuantity: true,
      },
    });
    return OrderBook.fromOrders(
      orders.map((order, index) => ({
        id: order.id,
        userId: order.userId,
        side: order.side,
        priceCents: order.limitPriceCents!,
        remaining: order.remainingQuantity,
        seq: index,
      })),
    );
  }
}

import { BookOrder, PAYOUT_CENTS, Side } from './types';

/**
 * Libro de órdenes de UN outcome. Niveles de precio con colas FIFO
 * (prioridad precio-tiempo estricta). Estructura de sólo lectura durante el
 * matching: el matcher calcula fills sin mutar el libro (pureza, ADR-0003).
 */
export class OrderBook {
  private readonly bidPrices: number[] = []; // descendente
  private readonly askPrices: number[] = []; // ascendente
  private readonly levels: Record<Side, Map<number, BookOrder[]>> = {
    BUY: new Map(),
    SELL: new Map(),
  };

  static fromOrders(orders: BookOrder[]): OrderBook {
    const book = new OrderBook();
    for (const order of [...orders].sort((a, b) => a.seq - b.seq)) {
      book.add(order);
    }
    return book;
  }

  add(order: BookOrder): void {
    if (order.remaining <= 0) return;
    const side = order.side;
    let queue = this.levels[side].get(order.priceCents);
    if (!queue) {
      queue = [];
      this.levels[side].set(order.priceCents, queue);
      const prices = side === 'BUY' ? this.bidPrices : this.askPrices;
      insertSorted(prices, order.priceCents, side === 'BUY');
    }
    queue.push(order);
  }

  bestBid(): number | undefined {
    return this.bidPrices[0];
  }

  bestAsk(): number | undefined {
    return this.askPrices[0];
  }

  /** Itera las órdenes de un lado en orden precio-tiempo. */
  *iterate(side: Side): Generator<BookOrder> {
    const prices = side === 'BUY' ? this.bidPrices : this.askPrices;
    for (const price of prices) {
      const queue = this.levels[side].get(price);
      if (!queue) continue;
      for (const order of queue) {
        if (order.remaining > 0) yield order;
      }
    }
  }

  /** Niveles agregados [precio, cantidad] de un lado. */
  depth(side: Side, maxLevels = 20): [number, number][] {
    const prices = side === 'BUY' ? this.bidPrices : this.askPrices;
    const out: [number, number][] = [];
    for (const price of prices) {
      const queue = this.levels[side].get(price) ?? [];
      const qty = queue.reduce((sum, o) => sum + o.remaining, 0);
      if (qty > 0) out.push([price, qty]);
      if (out.length >= maxLevels) break;
    }
    return out;
  }
}

/**
 * Profundidad visible de un outcome fusionando la liquidez sintética del
 * outcome complementario: un BUY de B a precio q equivale a un ASK de A a
 * (100 − q), y un SELL de B a precio q equivale a un BID de A a (100 − q).
 */
export function mergedDepth(
  book: OrderBook,
  complement: OrderBook | null,
  maxLevels = 20,
): { bids: [number, number][]; asks: [number, number][] } {
  const bids = new Map<number, number>();
  const asks = new Map<number, number>();

  for (const [price, qty] of book.depth('BUY', maxLevels * 2)) {
    bids.set(price, (bids.get(price) ?? 0) + qty);
  }
  for (const [price, qty] of book.depth('SELL', maxLevels * 2)) {
    asks.set(price, (asks.get(price) ?? 0) + qty);
  }
  if (complement) {
    for (const [price, qty] of complement.depth('BUY', maxLevels * 2)) {
      const eff = PAYOUT_CENTS - price;
      asks.set(eff, (asks.get(eff) ?? 0) + qty);
    }
    for (const [price, qty] of complement.depth('SELL', maxLevels * 2)) {
      const eff = PAYOUT_CENTS - price;
      bids.set(eff, (bids.get(eff) ?? 0) + qty);
    }
  }

  const sortedBids = [...bids.entries()].sort((a, b) => b[0] - a[0]).slice(0, maxLevels);
  const sortedAsks = [...asks.entries()].sort((a, b) => a[0] - b[0]).slice(0, maxLevels);
  return { bids: sortedBids, asks: sortedAsks };
}

function insertSorted(prices: number[], price: number, descending: boolean): void {
  let lo = 0;
  let hi = prices.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const goesAfter = descending ? prices[mid] > price : prices[mid] < price;
    if (goesAfter) lo = mid + 1;
    else hi = mid;
  }
  prices.splice(lo, 0, price);
}

import { mergedDepth, OrderBook } from './order-book';
import { BookOrder } from './types';

let seq = 0;

function order(side: 'BUY' | 'SELL', price: number, remaining: number): BookOrder {
  return { id: `o-${++seq}`, userId: `u-${seq}`, side, priceCents: price, remaining, seq };
}

describe('OrderBook', () => {
  it('mantiene bids descendentes y asks ascendentes', () => {
    const book = OrderBook.fromOrders([
      order('BUY', 40, 10),
      order('BUY', 55, 10),
      order('BUY', 48, 10),
      order('SELL', 70, 10),
      order('SELL', 60, 10),
      order('SELL', 65, 10),
    ]);
    expect(book.bestBid()).toBe(55);
    expect(book.bestAsk()).toBe(60);
    expect(book.depth('BUY').map(([p]) => p)).toEqual([55, 48, 40]);
    expect(book.depth('SELL').map(([p]) => p)).toEqual([60, 65, 70]);
  });

  it('agrega cantidades por nivel', () => {
    const book = OrderBook.fromOrders([
      order('BUY', 50, 10),
      order('BUY', 50, 15),
      order('BUY', 45, 5),
    ]);
    expect(book.depth('BUY')).toEqual([
      [50, 25],
      [45, 5],
    ]);
  });

  it('itera en orden precio-tiempo', () => {
    const a = order('SELL', 60, 1);
    const b = order('SELL', 55, 1);
    const c = order('SELL', 60, 1);
    const book = OrderBook.fromOrders([a, b, c]);
    const ids = [...book.iterate('SELL')].map((o) => o.id);
    expect(ids).toEqual([b.id, a.id, c.id]);
  });

  it('ignora órdenes sin cantidad restante', () => {
    const book = new OrderBook();
    book.add(order('BUY', 50, 0));
    expect(book.bestBid()).toBeUndefined();
  });

  it('limita la profundidad a maxLevels', () => {
    const book = OrderBook.fromOrders(
      Array.from({ length: 30 }, (_, i) => order('SELL', 30 + i, 1)),
    );
    expect(book.depth('SELL', 20)).toHaveLength(20);
  });
});

describe('mergedDepth', () => {
  it('fusiona liquidez sintética del complemento en asks y bids', () => {
    const yes = OrderBook.fromOrders([order('BUY', 40, 10), order('SELL', 60, 5)]);
    const no = OrderBook.fromOrders([order('BUY', 45, 8), order('SELL', 70, 12)]);
    const depth = mergedDepth(yes, no);
    // NO bid 45 → YES ask sintético a 55; NO ask 70 → YES bid sintético a 30.
    expect(depth.asks).toEqual([
      [55, 8],
      [60, 5],
    ]);
    expect(depth.bids).toEqual([
      [40, 10],
      [30, 12],
    ]);
  });

  it('suma cantidades cuando el nivel sintético coincide con uno directo', () => {
    const yes = OrderBook.fromOrders([order('SELL', 55, 5)]);
    const no = OrderBook.fromOrders([order('BUY', 45, 8)]);
    const depth = mergedDepth(yes, no);
    expect(depth.asks).toEqual([[55, 13]]);
  });

  it('funciona sin libro complementario', () => {
    const yes = OrderBook.fromOrders([order('BUY', 40, 10)]);
    const depth = mergedDepth(yes, null);
    expect(depth.bids).toEqual([[40, 10]]);
    expect(depth.asks).toEqual([]);
  });
});

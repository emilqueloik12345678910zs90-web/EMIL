import { matchIncoming } from './matching';
import { OrderBook } from './order-book';
import { BookOrder, IncomingOrder } from './types';

let seq = 0;

function ask(price: number, remaining: number, userId = 'maker', id?: string): BookOrder {
  seq += 1;
  return { id: id ?? `ask-${seq}`, userId, side: 'SELL', priceCents: price, remaining, seq };
}

function bid(price: number, remaining: number, userId = 'maker', id?: string): BookOrder {
  seq += 1;
  return { id: id ?? `bid-${seq}`, userId, side: 'BUY', priceCents: price, remaining, seq };
}

function buy(quantity: number, limit?: number, extra: Partial<IncomingOrder> = {}): IncomingOrder {
  return {
    userId: 'taker',
    side: 'BUY',
    kind: limit === undefined ? 'MARKET' : 'LIMIT',
    quantity,
    limitPriceCents: limit,
    ...extra,
  };
}

function sell(quantity: number, limit?: number, extra: Partial<IncomingOrder> = {}): IncomingOrder {
  return {
    userId: 'taker',
    side: 'SELL',
    kind: limit === undefined ? 'MARKET' : 'LIMIT',
    quantity,
    limitPriceCents: limit,
    ...extra,
  };
}

describe('matchIncoming — órdenes límite', () => {
  it('una BUY limit sin liquidez reposa completa', () => {
    const result = matchIncoming(buy(50, 45), new OrderBook(), null);
    expect(result.fills).toHaveLength(0);
    expect(result.restingQuantity).toBe(50);
    expect(result.cancelledQuantity).toBe(0);
    expect(result.notionalCents).toBe(0n);
  });

  it('cruza completamente contra un ask al mismo precio', () => {
    const book = OrderBook.fromOrders([ask(45, 100)]);
    const result = matchIncoming(buy(60, 45), book, null);
    expect(result.filledQuantity).toBe(60);
    expect(result.restingQuantity).toBe(0);
    expect(result.fills[0]).toMatchObject({ source: 'DIRECT', priceCents: 45, quantity: 60 });
    expect(result.notionalCents).toBe(BigInt(45 * 60));
  });

  it('ejecuta al precio del maker (mejora de precio para el taker)', () => {
    const book = OrderBook.fromOrders([ask(40, 10)]);
    const result = matchIncoming(buy(10, 60), book, null);
    expect(result.fills[0].priceCents).toBe(40);
  });

  it('respeta prioridad temporal a igual precio (FIFO)', () => {
    const first = ask(45, 10, 'maker-1', 'first');
    const second = ask(45, 10, 'maker-2', 'second');
    const book = OrderBook.fromOrders([second, first].sort((a, b) => a.seq - b.seq));
    const result = matchIncoming(buy(10, 45), book, null);
    expect(result.fills[0].makerOrderId).toBe('first');
  });

  it('recorre varios niveles y deja el resto en reposo', () => {
    const book = OrderBook.fromOrders([ask(40, 10), ask(45, 20)]);
    const result = matchIncoming(buy(40, 45), book, null);
    expect(result.fills).toEqual([
      expect.objectContaining({ priceCents: 40, quantity: 10 }),
      expect.objectContaining({ priceCents: 45, quantity: 20 }),
    ]);
    expect(result.restingQuantity).toBe(10);
  });

  it('no cruza por encima del límite', () => {
    const book = OrderBook.fromOrders([ask(50, 10)]);
    const result = matchIncoming(buy(10, 45), book, null);
    expect(result.fills).toHaveLength(0);
    expect(result.restingQuantity).toBe(10);
  });

  it('una SELL limit cruza bids de mayor a menor y respeta el límite', () => {
    const book = OrderBook.fromOrders([bid(60, 5), bid(55, 5), bid(50, 5)]);
    const result = matchIncoming(sell(15, 55), book, null);
    expect(result.fills.map((f) => f.priceCents)).toEqual([60, 55]);
    expect(result.filledQuantity).toBe(10);
    expect(result.restingQuantity).toBe(5);
  });
});

describe('matchIncoming — acuñación (MINT)', () => {
  it('un BUY casa con un BUY complementario: precio efectivo 100 − q', () => {
    const complement = OrderBook.fromOrders([bid(60, 30, 'no-buyer')]);
    const result = matchIncoming(buy(20, 45), new OrderBook(), complement);
    expect(result.fills[0]).toMatchObject({ source: 'MINT', priceCents: 40, quantity: 20 });
  });

  it('en empate de precio efectivo prefiere DIRECT', () => {
    const book = OrderBook.fromOrders([ask(40, 10, 'direct-seller', 'direct')]);
    const complement = OrderBook.fromOrders([bid(60, 10, 'no-buyer', 'synth')]);
    const result = matchIncoming(buy(10, 45), book, complement);
    expect(result.fills[0].makerOrderId).toBe('direct');
  });

  it('elige la fuente más barata entre directa y sintética', () => {
    const book = OrderBook.fromOrders([ask(45, 10, 'seller', 'direct')]);
    const complement = OrderBook.fromOrders([bid(62, 10, 'no-buyer', 'synth')]);
    const result = matchIncoming(buy(20, 50), book, complement);
    expect(result.fills[0]).toMatchObject({ makerOrderId: 'synth', priceCents: 38 });
    expect(result.fills[1]).toMatchObject({ makerOrderId: 'direct', priceCents: 45 });
  });

  it('el límite se aplica sobre el precio efectivo sintético', () => {
    const complement = OrderBook.fromOrders([bid(50, 10)]);
    const result = matchIncoming(buy(10, 45), new OrderBook(), complement);
    expect(result.fills).toHaveLength(0);
    expect(result.restingQuantity).toBe(10);
  });
});

describe('matchIncoming — órdenes de mercado', () => {
  it('MARKET sin liquidez se cancela sin efectos', () => {
    const result = matchIncoming(buy(10, undefined, { cashCapCents: 10_000n }), new OrderBook(), null);
    expect(result.fills).toHaveLength(0);
    expect(result.cancelledQuantity).toBe(10);
    expect(result.restingQuantity).toBe(0);
  });

  it('MARKET BUY respeta el tope de efectivo (fill parcial)', () => {
    const book = OrderBook.fromOrders([ask(50, 10)]);
    const result = matchIncoming(buy(10, undefined, { cashCapCents: 320n }), book, null);
    expect(result.filledQuantity).toBe(6);
    expect(result.cancelledQuantity).toBe(4);
    expect(result.notionalCents).toBe(300n);
  });

  it('MARKET BUY con tope de efectivo cruza niveles hasta agotar el cash', () => {
    const book = OrderBook.fromOrders([ask(40, 5), ask(60, 10)]);
    const result = matchIncoming(buy(15, undefined, { cashCapCents: 380n }), book, null);
    expect(result.fills).toEqual([
      expect.objectContaining({ priceCents: 40, quantity: 5 }),
      expect.objectContaining({ priceCents: 60, quantity: 3 }),
    ]);
    expect(result.cancelledQuantity).toBe(7);
  });

  it('MARKET SELL consume toda la profundidad disponible y cancela el resto', () => {
    const book = OrderBook.fromOrders([bid(55, 8)]);
    const result = matchIncoming(sell(20), book, null);
    expect(result.filledQuantity).toBe(8);
    expect(result.cancelledQuantity).toBe(12);
  });
});

describe('matchIncoming — anti auto-cruce', () => {
  it('salta las órdenes propias y ejecuta contra el siguiente maker', () => {
    const own = ask(40, 10, 'taker', 'own');
    const other = ask(42, 10, 'maker', 'other');
    const book = OrderBook.fromOrders([own, other]);
    const result = matchIncoming(buy(10, 45), book, null);
    expect(result.fills).toHaveLength(1);
    expect(result.fills[0].makerOrderId).toBe('other');
  });

  it('si sólo hay liquidez propia, la orden reposa', () => {
    const book = OrderBook.fromOrders([ask(40, 10, 'taker')]);
    const result = matchIncoming(buy(10, 45), book, null);
    expect(result.fills).toHaveLength(0);
    expect(result.restingQuantity).toBe(10);
  });

  it('salta órdenes propias también en la fuente sintética', () => {
    const complement = OrderBook.fromOrders([bid(60, 10, 'taker'), bid(58, 10, 'maker', 'ok')]);
    const result = matchIncoming(buy(10, 45), new OrderBook(), complement);
    expect(result.fills[0]).toMatchObject({ makerOrderId: 'ok', priceCents: 42 });
  });
});

describe('matchIncoming — validación', () => {
  it('rechaza cantidad no positiva', () => {
    expect(() => matchIncoming(buy(0, 45), new OrderBook(), null)).toThrow();
    expect(() => matchIncoming(buy(-5, 45), new OrderBook(), null)).toThrow();
  });

  it('rechaza LIMIT sin precio o fuera de rango', () => {
    expect(() => matchIncoming(buy(10, 0), new OrderBook(), null)).toThrow();
    expect(() => matchIncoming(buy(10, 100), new OrderBook(), null)).toThrow();
    expect(() =>
      matchIncoming({ userId: 'u', side: 'BUY', kind: 'LIMIT', quantity: 10 }, new OrderBook(), null),
    ).toThrow();
  });

  it('rechaza cantidades fraccionarias', () => {
    expect(() => matchIncoming(buy(1.5, 45), new OrderBook(), null)).toThrow();
  });
});

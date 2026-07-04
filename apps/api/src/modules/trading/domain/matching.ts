import { OrderBook } from './order-book';
import {
  BookOrder,
  Fill,
  FillSource,
  IncomingOrder,
  MatchResult,
  MAX_PRICE_CENTS,
  MIN_PRICE_CENTS,
  PAYOUT_CENTS,
} from './types';

/**
 * Matcher puro: (libros, orden entrante) → fills. No muta los libros ni hace
 * I/O; la capa de aplicación persiste el resultado atómicamente y reconstruye
 * el estado. Prioridad precio-tiempo; el precio de ejecución es siempre el
 * del maker (mejora de precio para el taker).
 */

interface Candidate {
  source: FillSource;
  order: BookOrder;
  /** Precio efectivo en el outcome del taker. */
  effectivePriceCents: number;
}

/** Cursor sobre un generador de órdenes que permite mirar sin consumir. */
class Peekable {
  private buffer: BookOrder | null = null;
  private done = false;

  constructor(
    private readonly gen: Generator<BookOrder>,
    private readonly skipUserId: string,
  ) {}

  peek(): BookOrder | null {
    while (!this.done && this.buffer === null) {
      const next = this.gen.next();
      if (next.done) {
        this.done = true;
        break;
      }
      // Prevención de auto-cruce: las órdenes propias se saltan (permanecen en el libro).
      if (next.value.userId === this.skipUserId) continue;
      this.buffer = next.value;
    }
    return this.buffer;
  }

  consume(): void {
    this.buffer = null;
  }
}

export function matchIncoming(
  incoming: IncomingOrder,
  book: OrderBook,
  complementBook: OrderBook | null,
): MatchResult {
  validate(incoming);
  return incoming.side === 'BUY'
    ? matchBuy(incoming, book, complementBook)
    : matchSell(incoming, book);
}

function matchBuy(
  incoming: IncomingOrder,
  book: OrderBook,
  complementBook: OrderBook | null,
): MatchResult {
  const fills: Fill[] = [];
  const consumed = new Map<string, number>();
  let remaining = incoming.quantity;
  let notional = 0n;

  const direct = new Peekable(book.iterate('SELL'), incoming.userId);
  const synth = complementBook
    ? new Peekable(complementBook.iterate('BUY'), incoming.userId)
    : null;

  while (remaining > 0) {
    const candidate = bestBuyCandidate(direct, synth, consumed);
    if (!candidate) break;

    const { effectivePriceCents: price, order } = candidate;
    if (incoming.kind === 'LIMIT' && price > incoming.limitPriceCents!) break;

    let quantity = Math.min(remaining, order.remaining - (consumed.get(order.id) ?? 0));

    if (incoming.kind === 'MARKET' && incoming.cashCapCents !== undefined) {
      const affordable = Number((incoming.cashCapCents - notional) / BigInt(price));
      if (affordable <= 0) break;
      quantity = Math.min(quantity, affordable);
    }
    if (quantity <= 0) break;

    fills.push({
      source: candidate.source,
      makerOrderId: order.id,
      makerUserId: order.userId,
      priceCents: price,
      quantity,
    });
    consumed.set(order.id, (consumed.get(order.id) ?? 0) + quantity);
    notional += BigInt(price) * BigInt(quantity);
    remaining -= quantity;

    if ((consumed.get(order.id) ?? 0) >= order.remaining) {
      (candidate.source === 'DIRECT' ? direct : synth!).consume();
    }
  }

  return buildResult(incoming, fills, remaining, notional);
}

function matchSell(incoming: IncomingOrder, book: OrderBook): MatchResult {
  const fills: Fill[] = [];
  const consumed = new Map<string, number>();
  let remaining = incoming.quantity;
  let notional = 0n;

  const bids = new Peekable(book.iterate('BUY'), incoming.userId);

  while (remaining > 0) {
    const order = bids.peek();
    if (!order) break;

    const price = order.priceCents;
    if (incoming.kind === 'LIMIT' && price < incoming.limitPriceCents!) break;

    const quantity = Math.min(remaining, order.remaining - (consumed.get(order.id) ?? 0));
    if (quantity <= 0) {
      bids.consume();
      continue;
    }

    fills.push({
      source: 'DIRECT',
      makerOrderId: order.id,
      makerUserId: order.userId,
      priceCents: price,
      quantity,
    });
    consumed.set(order.id, (consumed.get(order.id) ?? 0) + quantity);
    notional += BigInt(price) * BigInt(quantity);
    remaining -= quantity;

    if ((consumed.get(order.id) ?? 0) >= order.remaining) bids.consume();
  }

  return buildResult(incoming, fills, remaining, notional);
}

function bestBuyCandidate(
  direct: Peekable,
  synth: Peekable | null,
  consumed: Map<string, number>,
): Candidate | null {
  let directOrder = direct.peek();
  while (directOrder && (consumed.get(directOrder.id) ?? 0) >= directOrder.remaining) {
    direct.consume();
    directOrder = direct.peek();
  }
  let synthOrder = synth?.peek() ?? null;
  while (synthOrder && (consumed.get(synthOrder.id) ?? 0) >= synthOrder.remaining) {
    synth!.consume();
    synthOrder = synth!.peek();
  }

  const directPrice = directOrder?.priceCents;
  const synthPrice = synthOrder ? PAYOUT_CENTS - synthOrder.priceCents : undefined;

  if (directPrice === undefined && synthPrice === undefined) return null;
  // Empate → DIRECT primero (transferencia simple antes que acuñación).
  if (synthPrice === undefined || (directPrice !== undefined && directPrice <= synthPrice)) {
    return { source: 'DIRECT', order: directOrder!, effectivePriceCents: directPrice! };
  }
  return { source: 'MINT', order: synthOrder!, effectivePriceCents: synthPrice };
}

function buildResult(
  incoming: IncomingOrder,
  fills: Fill[],
  remaining: number,
  notional: bigint,
): MatchResult {
  return {
    fills,
    filledQuantity: incoming.quantity - remaining,
    restingQuantity: incoming.kind === 'LIMIT' ? remaining : 0,
    cancelledQuantity: incoming.kind === 'MARKET' ? remaining : 0,
    notionalCents: notional,
  };
}

function validate(incoming: IncomingOrder): void {
  if (!Number.isInteger(incoming.quantity) || incoming.quantity <= 0) {
    throw new Error('La cantidad debe ser un entero positivo');
  }
  if (incoming.kind === 'LIMIT') {
    const price = incoming.limitPriceCents;
    if (
      price === undefined ||
      !Number.isInteger(price) ||
      price < MIN_PRICE_CENTS ||
      price > MAX_PRICE_CENTS
    ) {
      throw new Error(`El precio límite debe ser un entero entre ${MIN_PRICE_CENTS} y ${MAX_PRICE_CENTS}`);
    }
  }
}

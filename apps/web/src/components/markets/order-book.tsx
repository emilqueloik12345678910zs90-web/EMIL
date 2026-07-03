'use client';

import { formatPrice } from '@/lib/format';
import type { BookSnapshot } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Profundidad de mercado con barras de volumen acumulado (liquidez directa + sintética). */
export function OrderBook({ book }: { book: BookSnapshot | undefined }) {
  if (!book) return null;

  const maxQty = Math.max(
    1,
    ...book.bids.map(([, q]) => q),
    ...book.asks.map(([, q]) => q),
  );
  const spread =
    book.bestAskCents !== null && book.bestBidCents !== null
      ? book.bestAskCents - book.bestBidCents
      : null;

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="grid grid-cols-2 divide-x divide-border">
        <BookSide side="bid" levels={book.bids} maxQty={maxQty} />
        <BookSide side="ask" levels={book.asks} maxQty={maxQty} />
      </div>
      <div className="flex items-center justify-center gap-4 border-t border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        <span className="tabular">
          Mejor compra: <strong className="text-success">{formatPrice(book.bestBidCents)}</strong>
        </span>
        <span className="tabular">
          Spread: <strong>{spread !== null ? `${spread}¢` : '—'}</strong>
        </span>
        <span className="tabular">
          Mejor venta: <strong className="text-danger">{formatPrice(book.bestAskCents)}</strong>
        </span>
      </div>
    </div>
  );
}

function BookSide({
  side,
  levels,
  maxQty,
}: {
  side: 'bid' | 'ask';
  levels: [number, number][];
  maxQty: number;
}) {
  const isBid = side === 'bid';
  return (
    <div>
      <div
        className={cn(
          'flex items-center justify-between px-4 py-2 text-xs font-semibold uppercase tracking-wider',
          isBid ? 'text-success' : 'text-danger',
        )}
      >
        <span>{isBid ? 'Compras' : 'Ventas'}</span>
        <span className="text-muted-foreground normal-case tracking-normal">Cantidad</span>
      </div>
      <div className="pb-1">
        {levels.length === 0 && (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">Sin órdenes</p>
        )}
        {levels.slice(0, 10).map(([price, qty]) => (
          <div key={price} className="relative flex items-center justify-between px-4 py-1">
            <div
              aria-hidden
              className={cn(
                'absolute inset-y-0.5 rounded-sm',
                isBid ? 'right-0 bg-success/10' : 'left-0 bg-danger/10',
              )}
              style={{ width: `${Math.min(100, (qty / maxQty) * 100)}%` }}
            />
            <span
              className={cn(
                'tabular relative z-10 text-sm font-semibold',
                isBid ? 'text-success' : 'text-danger',
              )}
            >
              {price}¢
            </span>
            <span className="tabular relative z-10 text-sm text-muted-foreground">{qty}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

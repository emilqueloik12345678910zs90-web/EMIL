'use client';

import { Activity } from 'lucide-react';
import { timeAgo } from '@/lib/format';
import type { Outcome, TradeRow } from '@/lib/types';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/ui/empty-state';

export function TradesFeed({ trades, outcomes }: { trades: TradeRow[]; outcomes: Outcome[] }) {
  if (trades.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="Sin operaciones todavía"
        description="Las operaciones ejecutadas aparecerán aquí en tiempo real."
      />
    );
  }
  const labelFor = (outcomeId: string) => outcomes.find((o) => o.id === outcomeId)?.label ?? '—';

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">Lado</th>
            <th className="px-4 py-2.5 font-medium">Outcome</th>
            <th className="px-4 py-2.5 text-right font-medium">Precio</th>
            <th className="px-4 py-2.5 text-right font-medium">Cantidad</th>
            <th className="px-4 py-2.5 text-right font-medium">Hace</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {trades.map((trade) => (
            <tr key={trade.id} className="animate-fade-in">
              <td className="px-4 py-2.5">
                <span
                  className={cn(
                    'text-xs font-bold',
                    trade.takerSide === 'BUY' ? 'text-success' : 'text-danger',
                  )}
                >
                  {trade.takerSide === 'BUY' ? 'COMPRA' : 'VENTA'}
                </span>
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{labelFor(trade.outcomeId)}</td>
              <td className="tabular px-4 py-2.5 text-right font-semibold">{trade.priceCents}¢</td>
              <td className="tabular px-4 py-2.5 text-right text-muted-foreground">
                {trade.quantity}
              </td>
              <td className="tabular px-4 py-2.5 text-right text-xs text-muted-foreground">
                {timeAgo(trade.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

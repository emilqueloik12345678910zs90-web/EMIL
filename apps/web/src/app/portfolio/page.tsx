'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, History, ListOrdered } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { del, get } from '@/lib/api';
import { formatCents, formatDateTime, formatSignedCents } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import type { HistoryRow, Order, Paginated, Portfolio } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';

type TabValue = 'positions' | 'orders' | 'history';

export default function PortfolioPage() {
  const { ready } = useRequireAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabValue>('positions');

  const { data: portfolio, isLoading } = useQuery({
    queryKey: ['portfolio'],
    queryFn: () => get<Portfolio>('/portfolio'),
    enabled: ready,
  });
  const { data: openOrders } = useQuery({
    queryKey: ['orders', 'open'],
    queryFn: () => get<Paginated<Order>>('/orders?status=open&pageSize=50'),
    enabled: ready,
  });
  const { data: history } = useQuery({
    queryKey: ['portfolio', 'history'],
    queryFn: () => get<Paginated<HistoryRow>>('/portfolio/history?pageSize=50'),
    enabled: ready && tab === 'history',
  });

  useEffect(() => {
    if (!ready) return;
    const socket = getSocket();
    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    };
    socket.on('order:update', invalidate);
    socket.on('wallet:update', invalidate);
    return () => {
      socket.off('order:update', invalidate);
      socket.off('wallet:update', invalidate);
    };
  }, [ready, queryClient]);

  const cancelOrder = useMutation({
    mutationFn: (id: string) => del(`/orders/${id}`),
    onSuccess: () => {
      toast.success('Orden cancelada');
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
    },
    onError: () => toast.error('No se pudo cancelar la orden'),
  });

  if (!ready) return null;
  const summary = portfolio?.summary;

  return (
    <div className="container py-10">
      <h1 className="text-3xl font-bold tracking-tight">Portafolio</h1>

      {/* ── Resumen ── */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Patrimonio total"
          value={summary ? formatCents(summary.equityCents) : '—'}
          hint="Efectivo + posiciones a precio de mercado"
        />
        <SummaryCard
          label="Disponible"
          value={summary ? formatCents(summary.availableCents) : '—'}
          hint={summary ? `${formatCents(summary.lockedCents)} comprometido en órdenes` : undefined}
        />
        <SummaryCard
          label="P&L total"
          value={summary ? formatSignedCents(summary.totalPnlCents) : '—'}
          tone={summary && summary.totalPnlCents >= 0 ? 'success' : 'danger'}
          hint={
            summary
              ? `${formatSignedCents(summary.realizedPnlCents)} realizado · ${formatSignedCents(summary.unrealizedPnlCents)} latente`
              : undefined
          }
        />
        <SummaryCard
          label="ROI"
          value={summary?.roiBps != null ? `${(summary.roiBps / 100).toFixed(2)}%` : '—'}
          tone={summary && (summary.roiBps ?? 0) >= 0 ? 'success' : 'danger'}
          hint="Sobre depósitos netos"
        />
      </div>

      {/* ── Pestañas ── */}
      <div className="mt-10">
        <Tabs
          tabs={[
            { value: 'positions', label: `Posiciones (${summary?.openPositionsCount ?? 0})` },
            { value: 'orders', label: `Órdenes abiertas (${summary?.openOrdersCount ?? 0})` },
            { value: 'history', label: 'Historial' },
          ]}
          value={tab}
          onChange={setTab}
        />

        <div className="mt-5">
          {tab === 'positions' &&
            (isLoading ? (
              <TableSkeleton />
            ) : portfolio && portfolio.positions.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Mercado</th>
                      <th className="px-4 py-3 font-medium">Posición</th>
                      <th className="px-4 py-3 text-right font-medium">Cantidad</th>
                      <th className="px-4 py-3 text-right font-medium">Precio medio</th>
                      <th className="px-4 py-3 text-right font-medium">Actual</th>
                      <th className="px-4 py-3 text-right font-medium">Valor</th>
                      <th className="px-4 py-3 text-right font-medium">P&L latente</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {portfolio.positions.map((position) => (
                      <tr key={position.id} className="transition-colors hover:bg-muted/30">
                        <td className="max-w-[280px] px-4 py-3">
                          <Link
                            href={`/markets/${position.marketSlug}`}
                            className="line-clamp-2 font-medium hover:text-primary"
                          >
                            {position.marketTitle}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-xs font-semibold',
                              position.outcomeLabel === 'Sí'
                                ? 'bg-success/15 text-success'
                                : 'bg-danger/15 text-danger',
                            )}
                          >
                            {position.outcomeLabel}
                          </span>
                        </td>
                        <td className="tabular px-4 py-3 text-right">{position.quantity}</td>
                        <td className="tabular px-4 py-3 text-right">
                          {position.avgPriceCents != null ? `${position.avgPriceCents}¢` : '—'}
                        </td>
                        <td className="tabular px-4 py-3 text-right">{position.lastPriceCents}¢</td>
                        <td className="tabular px-4 py-3 text-right font-medium">
                          {formatCents(position.valueCents)}
                        </td>
                        <td
                          className={cn(
                            'tabular px-4 py-3 text-right font-semibold',
                            position.unrealizedPnlCents >= 0 ? 'text-success' : 'text-danger',
                          )}
                        >
                          {formatSignedCents(position.unrealizedPnlCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="Sin posiciones abiertas"
                description="Cuando compres shares en un mercado, aparecerán aquí con su P&L en tiempo real."
                action={
                  <Link href="/markets">
                    <Button>Explorar mercados</Button>
                  </Link>
                }
              />
            ))}

          {tab === 'orders' &&
            (openOrders && openOrders.data.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Mercado</th>
                      <th className="px-4 py-3 font-medium">Orden</th>
                      <th className="px-4 py-3 text-right font-medium">Precio</th>
                      <th className="px-4 py-3 text-right font-medium">Progreso</th>
                      <th className="px-4 py-3 text-right font-medium">Creada</th>
                      <th className="px-4 py-3 text-right font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {openOrders.data.map((order) => (
                      <tr key={order.id} className="transition-colors hover:bg-muted/30">
                        <td className="max-w-[260px] px-4 py-3">
                          <Link
                            href={`/markets/${order.market?.slug}`}
                            className="line-clamp-1 font-medium hover:text-primary"
                          >
                            {order.market?.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'text-xs font-bold',
                              order.side === 'BUY' ? 'text-success' : 'text-danger',
                            )}
                          >
                            {order.side === 'BUY' ? 'COMPRA' : 'VENTA'}
                          </span>{' '}
                          <span className="text-muted-foreground">{order.outcome?.label}</span>
                        </td>
                        <td className="tabular px-4 py-3 text-right">
                          {order.limitPriceCents != null ? `${order.limitPriceCents}¢` : 'Mercado'}
                        </td>
                        <td className="tabular px-4 py-3 text-right text-muted-foreground">
                          {order.filledQuantity}/{order.quantity}
                        </td>
                        <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-danger hover:bg-danger/10"
                            loading={cancelOrder.isPending && cancelOrder.variables === order.id}
                            onClick={() => cancelOrder.mutate(order.id)}
                          >
                            Cancelar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={ListOrdered}
                title="Sin órdenes abiertas"
                description="Tus órdenes límite en espera de contrapartida aparecerán aquí."
              />
            ))}

          {tab === 'history' &&
            (history && history.data.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Mercado</th>
                      <th className="px-4 py-3 font-medium">Operación</th>
                      <th className="px-4 py-3 text-right font-medium">Precio</th>
                      <th className="px-4 py-3 text-right font-medium">Cantidad</th>
                      <th className="px-4 py-3 text-right font-medium">Importe</th>
                      <th className="px-4 py-3 text-right font-medium">Fecha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.data.map((row) => (
                      <tr key={row.id} className="transition-colors hover:bg-muted/30">
                        <td className="max-w-[260px] px-4 py-3">
                          <Link
                            href={`/markets/${row.marketSlug}`}
                            className="line-clamp-1 font-medium hover:text-primary"
                          >
                            {row.marketTitle}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'text-xs font-bold',
                              row.side === 'BUY' ? 'text-success' : 'text-danger',
                            )}
                          >
                            {row.side === 'BUY' ? 'COMPRA' : 'VENTA'}
                          </span>{' '}
                          <span className="text-muted-foreground">{row.outcomeLabel}</span>
                        </td>
                        <td className="tabular px-4 py-3 text-right">{row.priceCents}¢</td>
                        <td className="tabular px-4 py-3 text-right">{row.quantity}</td>
                        <td className="tabular px-4 py-3 text-right font-medium">
                          {formatCents(row.notionalCents)}
                        </td>
                        <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                          {formatDateTime(row.executedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={History}
                title="Sin operaciones todavía"
                description="Tu historial completo de trades ejecutados aparecerá aquí."
              />
            ))}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'success' | 'danger';
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={cn(
          'tabular mt-2 text-2xl font-bold',
          tone === 'success' && 'text-success',
          tone === 'danger' && 'text-danger',
        )}
      >
        {value}
      </p>
      {hint && <p className="tabular mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

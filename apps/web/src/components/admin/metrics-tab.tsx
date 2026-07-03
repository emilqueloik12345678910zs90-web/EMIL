'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { get } from '@/lib/api';
import { formatCents, formatCompactCents, formatNumber } from '@/lib/format';
import type { AdminMetrics } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TableSkeleton } from '@/components/ui/skeleton';

export function MetricsTab() {
  const { data: metrics, isLoading } = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: () => get<AdminMetrics>('/admin/metrics'),
    refetchInterval: 30_000,
  });

  if (isLoading || !metrics) return <TableSkeleton rows={4} />;

  const stats = [
    { label: 'Usuarios', value: formatNumber(metrics.users.total), hint: `+${metrics.users.last24h} en 24 h` },
    { label: 'Volumen total', value: formatCompactCents(metrics.volume.totalCents), hint: `${formatCents(metrics.volume.last24hCents)} en 24 h` },
    { label: 'Operaciones', value: formatNumber(metrics.trades.total), hint: `${metrics.trades.last24h} en 24 h` },
    { label: 'Interés abierto', value: formatNumber(metrics.openInterest), hint: 'pares acuñados vigentes' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {stat.label}
              </p>
              <p className="tabular mt-2 text-2xl font-bold">{stat.value}</p>
              <p className="tabular mt-1 text-xs text-muted-foreground">{stat.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Mercados por estado</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {Object.entries(metrics.markets).map(([status, count]) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{status}</span>
                  <span className="tabular font-semibold">{count}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top mercados por volumen</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {metrics.topMarkets.map((market, i) => (
                <li key={market.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link
                    href={`/markets/${market.slug}`}
                    className="line-clamp-1 flex-1 hover:text-primary"
                  >
                    <span className="tabular mr-2 text-muted-foreground">{i + 1}.</span>
                    {market.title}
                  </Link>
                  <span className="tabular shrink-0 font-semibold">
                    {formatCompactCents(market.totalVolumeCents)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

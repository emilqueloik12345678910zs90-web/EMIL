'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Paginated } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
  actor: { email: string; profile: { displayName: string } | null } | null;
}

export function AuditTab() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit', page],
    queryFn: () => get<Paginated<AuditRow>>(`/admin/audit-logs?page=${page}&pageSize=30`),
    placeholderData: keepPreviousData,
  });

  if (isLoading) return <TableSkeleton rows={10} />;

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3 font-medium">Acción</th>
              <th className="px-4 py-3 font-medium">Entidad</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Detalle</th>
              <th className="px-4 py-3 text-right font-medium">Fecha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.data.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/30">
                <td className="px-4 py-3">
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.action}</code>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {row.entityType}
                  {row.entityId && (
                    <span className="ml-1 text-xs text-muted-foreground/60">
                      #{row.entityId.slice(0, 8)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {row.actor?.profile?.displayName ?? row.actor?.email ?? 'Sistema'}
                </td>
                <td className="max-w-[240px] truncate px-4 py-3 text-xs text-muted-foreground">
                  {row.metadata ? JSON.stringify(row.metadata) : '—'}
                </td>
                <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                  {formatDateTime(row.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <span className="tabular text-sm text-muted-foreground">
            {page} / {data.meta.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= data.meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}

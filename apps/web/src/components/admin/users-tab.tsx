'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, get, patch } from '@/lib/api';
import { formatCents, formatDate } from '@/lib/format';
import type { Paginated, UserRole } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';

interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  profile: { displayName: string; handle: string } | null;
  wallet: { availableCents: number; lockedCents: number } | null;
}

export function UsersTab() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams({ page: String(page), pageSize: '20' });
  if (debounced) params.set('search', debounced);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', params.toString()],
    queryFn: () => get<Paginated<AdminUser>>(`/admin/users?${params.toString()}`),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) =>
      patch(`/admin/users/${id}/role`, { role }),
    onSuccess: () => {
      toast.success('Rol actualizado');
      void invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo cambiar el rol', error instanceof ApiError ? error.message : undefined),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      patch(`/admin/users/${id}/status`, { status }),
    onSuccess: (_, variables) => {
      toast.success(variables.status === 'SUSPENDED' ? 'Usuario suspendido' : 'Usuario reactivado');
      void invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo cambiar el estado', error instanceof ApiError ? error.message : undefined),
  });

  return (
    <div>
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por email, nombre o handle…"
          className="pl-9"
          aria-label="Buscar usuarios"
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-medium">Usuario</th>
                <th className="px-4 py-3 font-medium">Rol</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Balance</th>
                <th className="px-4 py-3 text-right font-medium">Alta</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.data.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <p className="font-medium">{user.profile?.displayName ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.email}
                      {user.mfaEnabled && ' · MFA'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={user.role}
                      aria-label={`Rol de ${user.email}`}
                      onChange={(e) => updateRole.mutate({ id: user.id, role: e.target.value as UserRole })}
                      className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="USER">USER</option>
                      <option value="MODERATOR">MODERATOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={user.status === 'ACTIVE' ? 'success' : 'danger'}>
                      {user.status === 'ACTIVE' ? 'Activo' : 'Suspendido'}
                    </Badge>
                  </td>
                  <td className="tabular px-4 py-3 text-right">
                    {user.wallet ? formatCents(user.wallet.availableCents) : '—'}
                  </td>
                  <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {user.status === 'ACTIVE' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-danger hover:bg-danger/10"
                        onClick={() => updateStatus.mutate({ id: user.id, status: 'SUSPENDED' })}
                      >
                        Suspender
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => updateStatus.mutate({ id: user.id, status: 'ACTIVE' })}
                      >
                        Reactivar
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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

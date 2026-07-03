'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ApiError, get, patch, post } from '@/lib/api';
import { formatCompactCents, formatDateTime } from '@/lib/format';
import type { Category, MarketDetail, Paginated } from '@/lib/types';
import { MarketStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';

type AdminMarket = MarketDetail & { category: Category };

interface MarketFormState {
  id?: string;
  title: string;
  question: string;
  description: string;
  resolutionRules: string;
  categoryId: string;
  closesAt: string;
  featured: boolean;
}

const EMPTY_FORM: MarketFormState = {
  title: '',
  question: '',
  description: '',
  resolutionRules: '',
  categoryId: '',
  closesAt: '',
  featured: false,
};

const LIFECYCLE_ACTIONS: Record<string, { action: string; label: string; variant: 'primary' | 'secondary' | 'danger' }[]> = {
  DRAFT: [{ action: 'open', label: 'Publicar', variant: 'primary' }],
  OPEN: [
    { action: 'suspend', label: 'Suspender', variant: 'secondary' },
    { action: 'close', label: 'Cerrar', variant: 'danger' },
  ],
  SUSPENDED: [
    { action: 'open', label: 'Reactivar', variant: 'primary' },
    { action: 'close', label: 'Cerrar', variant: 'danger' },
  ],
  CLOSED: [],
  RESOLVED: [],
  CANCELLED: [],
};

export function MarketsTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<MarketFormState | null>(null);
  const [resolving, setResolving] = useState<AdminMarket | null>(null);

  const { data: markets, isLoading } = useQuery({
    queryKey: ['admin', 'markets'],
    queryFn: () => get<Paginated<AdminMarket>>('/admin/markets?pageSize=50'),
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories'),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
    void queryClient.invalidateQueries({ queryKey: ['markets'] });
  };

  const saveMarket = useMutation({
    mutationFn: (values: MarketFormState) => {
      const payload = {
        title: values.title,
        question: values.question,
        description: values.description,
        resolutionRules: values.resolutionRules,
        categoryId: values.categoryId,
        closesAt: new Date(values.closesAt).toISOString(),
        featured: values.featured,
      };
      return values.id
        ? patch(`/admin/markets/${values.id}`, payload)
        : post('/admin/markets', payload);
    },
    onSuccess: () => {
      toast.success(form?.id ? 'Mercado actualizado' : 'Mercado creado (en borrador)');
      setForm(null);
      invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo guardar', error instanceof ApiError ? error.message : undefined),
  });

  const lifecycle = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      post(`/admin/markets/${id}/${action}`),
    onSuccess: () => {
      toast.success('Estado actualizado');
      invalidate();
    },
    onError: (error) =>
      toast.error('Transición rechazada', error instanceof ApiError ? error.message : undefined),
  });

  const resolve = useMutation({
    mutationFn: ({ id, winningOutcomeId }: { id: string; winningOutcomeId: string }) =>
      post(`/admin/markets/${id}/resolve`, { winningOutcomeId }),
    onSuccess: () => {
      toast.success('Mercado resuelto', 'Los payouts fueron liquidados automáticamente.');
      setResolving(null);
      invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo resolver', error instanceof ApiError ? error.message : undefined),
  });

  const openEdit = (market: AdminMarket) => {
    setForm({
      id: market.id,
      title: market.title,
      question: market.question,
      description: market.description,
      resolutionRules: market.resolutionRules,
      categoryId: (market.category as Category).id ?? '',
      closesAt: market.closesAt.slice(0, 16),
      featured: market.featured,
    });
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setForm({ ...EMPTY_FORM, categoryId: categories?.[0]?.id ?? '' })}>
          <Plus className="h-4 w-4" /> Nuevo mercado
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-medium">Mercado</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Volumen</th>
                <th className="px-4 py-3 text-right font-medium">Cierre</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {markets?.data.map((market) => (
                <tr key={market.id} className="transition-colors hover:bg-muted/30">
                  <td className="max-w-[320px] px-4 py-3">
                    <p className="line-clamp-1 font-medium">{market.title}</p>
                    <p className="text-xs text-muted-foreground">{market.category.name}</p>
                  </td>
                  <td className="px-4 py-3">
                    <MarketStatusBadge status={market.status} />
                  </td>
                  <td className="tabular px-4 py-3 text-right">
                    {formatCompactCents(market.totalVolumeCents)}
                  </td>
                  <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                    {formatDateTime(market.closesAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {market.status !== 'RESOLVED' && market.status !== 'CANCELLED' && (
                        <Button size="sm" variant="ghost" onClick={() => openEdit(market)}>
                          Editar
                        </Button>
                      )}
                      {LIFECYCLE_ACTIONS[market.status].map((item) => (
                        <Button
                          key={item.action}
                          size="sm"
                          variant={item.variant}
                          onClick={() => lifecycle.mutate({ id: market.id, action: item.action })}
                        >
                          {item.label}
                        </Button>
                      ))}
                      {market.status === 'CLOSED' && (
                        <Button size="sm" onClick={() => setResolving(market)}>
                          Resolver
                        </Button>
                      )}
                      {(market.status === 'OPEN' || market.status === 'SUSPENDED' || market.status === 'CLOSED') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger hover:bg-danger/10"
                          onClick={() => lifecycle.mutate({ id: market.id, action: 'cancel' })}
                        >
                          Cancelar
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Formulario crear/editar ── */}
      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? 'Editar mercado' : 'Nuevo mercado'}
        description="Los mercados nacen en borrador; publícalos cuando estén listos."
        className="max-w-2xl"
      >
        {form && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="m-title">Título</Label>
              <Input
                id="m-title"
                className="mt-1.5"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="¿Ocurrirá X antes de la fecha Y?"
              />
            </div>
            <div>
              <Label htmlFor="m-question">Pregunta</Label>
              <Input
                id="m-question"
                className="mt-1.5"
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="m-category">Categoría</Label>
                <select
                  id="m-category"
                  className="mt-1.5 h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                >
                  {categories?.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="m-closes">Fecha de cierre</Label>
                <Input
                  id="m-closes"
                  type="datetime-local"
                  className="mt-1.5"
                  value={form.closesAt}
                  onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="m-description">Descripción</Label>
              <Textarea
                id="m-description"
                className="mt-1.5"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="m-rules">Reglas de resolución</Label>
              <Textarea
                id="m-rules"
                className="mt-1.5"
                value={form.resolutionRules}
                onChange={(e) => setForm({ ...form, resolutionRules: e.target.value })}
                placeholder="Fuentes verificables, criterio de resolución y plazo de disputas."
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="h-4 w-4 rounded border-border accent-[hsl(var(--primary))]"
              />
              Destacar en la portada
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                Cancelar
              </Button>
              <Button
                loading={saveMarket.isPending}
                disabled={
                  form.title.length < 8 ||
                  form.question.length < 8 ||
                  form.description.length < 10 ||
                  form.resolutionRules.length < 10 ||
                  !form.categoryId ||
                  !form.closesAt
                }
                onClick={() => saveMarket.mutate(form)}
              >
                {form.id ? 'Guardar cambios' : 'Crear mercado'}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* ── Resolución ── */}
      <Dialog
        open={resolving !== null}
        onClose={() => setResolving(null)}
        title="Resolver mercado"
        description={resolving?.title}
      >
        {resolving && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Selecciona el resultado ganador. Cada share ganadora se liquidará automáticamente a
              100¢. Esta acción es irreversible y queda auditada.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {resolving.outcomes.map((outcome) => (
                <Button
                  key={outcome.id}
                  variant={outcome.index === 0 ? 'success' : 'danger'}
                  loading={resolve.isPending && resolve.variables?.winningOutcomeId === outcome.id}
                  onClick={() =>
                    resolve.mutate({ id: resolving.id, winningOutcomeId: outcome.id })
                  }
                >
                  Ganó “{outcome.label}”
                </Button>
              ))}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

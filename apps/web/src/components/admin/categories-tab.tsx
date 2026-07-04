'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiError, del, get, post } from '@/lib/api';
import type { Category } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

export function CategoriesTab() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories'),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['categories'] });

  const create = useMutation({
    mutationFn: () => post('/admin/categories', { name, description: description || undefined }),
    onSuccess: () => {
      toast.success('Categoría creada');
      setName('');
      setDescription('');
      void invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo crear', error instanceof ApiError ? error.message : undefined),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/admin/categories/${id}`),
    onSuccess: () => {
      toast.success('Categoría eliminada');
      void invalidate();
    },
    onError: (error) =>
      toast.error('No se pudo eliminar', error instanceof ApiError ? error.message : undefined),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <div className="h-fit rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold">Nueva categoría</h3>
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="c-name">Nombre</Label>
            <Input id="c-name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="c-desc">Descripción</Label>
            <Input
              id="c-desc"
              className="mt-1.5"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <Button
            className="w-full"
            disabled={name.trim().length < 2}
            loading={create.isPending}
            onClick={() => create.mutate()}
          >
            <Plus className="h-4 w-4" /> Crear categoría
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 text-right font-medium">Mercados abiertos</th>
              <th className="px-4 py-3 text-right font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categories?.map((category) => (
              <tr key={category.id} className="transition-colors hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{category.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{category.slug}</td>
                <td className="tabular px-4 py-3 text-right">{category.openMarketsCount ?? 0}</td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-danger hover:bg-danger/10"
                    aria-label={`Eliminar ${category.name}`}
                    onClick={() => remove.mutate(category.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { get } from '@/lib/api';
import type { Category, MarketCard as MarketCardType, MarketStatus, Paginated } from '@/lib/types';
import { cn } from '@/lib/utils';
import { MarketCard } from '@/components/markets/market-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { MarketCardSkeleton } from '@/components/ui/skeleton';

const SORTS = [
  { value: 'volume', label: 'Volumen' },
  { value: 'activity', label: 'Actividad' },
  { value: 'closing', label: 'Cierran pronto' },
  { value: 'newest', label: 'Nuevos' },
] as const;

const STATUSES: { value: MarketStatus | ''; label: string }[] = [
  { value: 'OPEN', label: 'Abiertos' },
  { value: 'CLOSED', label: 'Cerrados' },
  { value: 'RESOLVED', label: 'Resueltos' },
  { value: '', label: 'Todos' },
];

export default function MarketsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<MarketStatus | ''>('OPEN');
  const [sort, setSort] = useState<(typeof SORTS)[number]['value']>('volume');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories'),
    staleTime: 5 * 60_000,
  });

  const params = new URLSearchParams({ sort, page: String(page), pageSize: '12' });
  if (debouncedSearch) params.set('search', debouncedSearch);
  if (category) params.set('category', category);
  if (status) params.set('status', status);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['markets', params.toString()],
    queryFn: () => get<Paginated<MarketCardType>>(`/markets?${params.toString()}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="container py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Mercados</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {data ? `${data.meta.total} mercados` : 'Explora eventos'} · precios = probabilidad
          implícita en tiempo real
        </p>
      </header>

      {/* Filtros */}
      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar mercados…"
              className="pl-9"
              aria-label="Buscar mercados"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Ordenar por">
              {SORTS.map((option) => (
                <button
                  key={option.value}
                  role="radio"
                  aria-checked={sort === option.value}
                  onClick={() => {
                    setSort(option.value);
                    setPage(1);
                  }}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-all',
                    sort === option.value
                      ? 'bg-card shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as MarketStatus | '');
                setPage(1);
              }}
              aria-label="Estado"
              className="h-9 rounded-lg border border-input bg-transparent px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {STATUSES.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoría">
          <CategoryChip active={category === ''} onClick={() => { setCategory(''); setPage(1); }}>
            Todas
          </CategoryChip>
          {categories?.map((cat) => (
            <CategoryChip
              key={cat.slug}
              active={category === cat.slug}
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
            >
              {cat.name}
              {typeof cat.openMarketsCount === 'number' && (
                <span className="tabular ml-1.5 text-muted-foreground">{cat.openMarketsCount}</span>
              )}
            </CategoryChip>
          ))}
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <MarketCardSkeleton key={i} />
          ))}
        </div>
      ) : data && data.data.length > 0 ? (
        <>
          <div
            className={cn(
              'grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3',
              isFetching && 'opacity-60',
            )}
          >
            {data.data.map((market, i) => (
              <MarketCard key={market.id} market={market} index={i} />
            ))}
          </div>
          {data.meta.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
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
        </>
      ) : (
        <EmptyState
          icon={SearchX}
          title="Sin resultados"
          description="No hay mercados que coincidan con tus filtros. Prueba con otra búsqueda o categoría."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setCategory('');
                setStatus('OPEN');
              }}
            >
              Limpiar filtros
            </Button>
          }
        />
      )}
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'border-primary/50 bg-primary/12 text-primary'
          : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

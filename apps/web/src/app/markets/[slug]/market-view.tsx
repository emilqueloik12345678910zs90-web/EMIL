'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Heart, Layers, TrendingUp, Users } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { del, get, put } from '@/lib/api';
import { formatCompactCents, formatDateTime, formatNumber, timeUntil } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import type {
  BookSnapshot,
  Candle,
  MarketDetail,
  Paginated,
  TradeRow,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { Comments } from '@/components/markets/comments';
import { OrderBook } from '@/components/markets/order-book';
import { PriceChart } from '@/components/markets/price-chart';
import { TradePanel } from '@/components/markets/trade-panel';
import { TradesFeed } from '@/components/markets/trades-feed';
import { MarketStatusBadge } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';

const INTERVALS = [
  { value: '1m', label: '24 h' },
  { value: '1h', label: '30 d' },
  { value: '1d', label: '1 a' },
] as const;

type TabValue = 'book' | 'trades' | 'comments' | 'rules';

export function MarketView({ initialMarket }: { initialMarket: MarketDetail }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();

  const { data: market } = useQuery({
    queryKey: ['market', initialMarket.slug],
    queryFn: () => get<MarketDetail>(`/markets/${initialMarket.slug}`),
    initialData: initialMarket,
  });

  const defaultOutcome =
    market.outcomes.find((o) => o.id === searchParams.get('outcome'))?.id ??
    market.outcomes.find((o) => o.index === 0)?.id ??
    market.outcomes[0]?.id;
  const [outcomeId, setOutcomeId] = useState(defaultOutcome);
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]['value']>('1h');
  const [tab, setTab] = useState<TabValue>('book');

  const outcome = market.outcomes.find((o) => o.id === outcomeId);

  const { data: books } = useQuery({
    queryKey: ['market', market.id, 'book'],
    queryFn: () => get<BookSnapshot[]>(`/markets/${market.id}/book`),
    refetchInterval: 30_000,
  });
  const { data: trades } = useQuery({
    queryKey: ['market', market.id, 'trades'],
    queryFn: () => get<{ data: TradeRow[] }>(`/markets/${market.id}/trades?limit=30`),
  });
  const { data: candles } = useQuery({
    queryKey: ['market', market.id, 'candles', outcomeId, interval],
    queryFn: () =>
      get<Candle[]>(`/markets/${market.id}/candles?outcomeId=${outcomeId}&interval=${interval}`),
    enabled: Boolean(outcomeId),
  });
  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => get<{ id: string }[]>('/favorites'),
    enabled: Boolean(user),
  });

  const isFavorite = useMemo(
    () => favorites?.some((m) => m.id === market.id) ?? false,
    [favorites, market.id],
  );
  const toggleFavorite = useMutation({
    mutationFn: () =>
      isFavorite ? del(`/markets/${market.id}/favorite`) : put(`/markets/${market.id}/favorite`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  // ── Tiempo real: suscripción a la sala del mercado ──
  useEffect(() => {
    const socket = getSocket();
    const marketId = market.id;
    socket.emit('market:subscribe', { marketId });

    const onBook = (event: BookSnapshot & { outcomeId: string }) => {
      queryClient.setQueryData<BookSnapshot[]>(['market', marketId, 'book'], (previous) =>
        previous?.map((b) => (b.outcomeId === event.outcomeId ? { ...b, ...event } : b)),
      );
    };
    const onTrade = () => {
      void queryClient.invalidateQueries({ queryKey: ['market', marketId, 'trades'] });
      void queryClient.invalidateQueries({ queryKey: ['market', marketId, 'candles'] });
    };
    const onPrice = (event: { lastPrices: Record<string, number> }) => {
      queryClient.setQueryData<MarketDetail>(['market', market.slug], (previous) =>
        previous
          ? {
              ...previous,
              outcomes: previous.outcomes.map((o) =>
                event.lastPrices[o.id] !== undefined
                  ? { ...o, lastPriceCents: event.lastPrices[o.id] }
                  : o,
              ),
            }
          : previous,
      );
    };
    const onStatus = () => {
      void queryClient.invalidateQueries({ queryKey: ['market', market.slug] });
    };

    socket.on('market:book', onBook);
    socket.on('market:trade', onTrade);
    socket.on('market:price', onPrice);
    socket.on('market:status', onStatus);
    return () => {
      socket.emit('market:unsubscribe', { marketId });
      socket.off('market:book', onBook);
      socket.off('market:trade', onTrade);
      socket.off('market:price', onPrice);
      socket.off('market:status', onStatus);
    };
  }, [market.id, market.slug, queryClient]);

  const selectedBook = books?.find((b) => b.outcomeId === outcomeId);
  const chartColor = outcome?.index === 0 ? 'success' : 'danger';

  return (
    <div className="container py-8">
      {/* ── Cabecera ── */}
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium uppercase tracking-wider">{market.category.name}</span>
          <MarketStatusBadge status={market.status} />
          {market.tags.map((tag) => (
            <span key={tag.slug} className="rounded-full bg-muted px-2 py-0.5">
              #{tag.name}
            </span>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <h1 className="max-w-3xl text-2xl font-bold leading-tight tracking-tight md:text-3xl">
            {market.title}
          </h1>
          {user && (
            <button
              onClick={() => toggleFavorite.mutate()}
              aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              aria-pressed={isFavorite}
              className={cn(
                'rounded-lg border border-border p-2.5 transition-colors',
                isFavorite ? 'text-danger' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Heart className={cn('h-5 w-5', isFavorite && 'fill-current')} />
            </button>
          )}
        </div>
        <dl className="tabular mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <div className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4" />
            <dd>{formatCompactCents(market.totalVolumeCents)} volumen</dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4" />
            <dd>{formatNumber(market.openInterest)} interés abierto</dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4" />
            <dd>{formatNumber(market.tradesCount)} operaciones</dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            <dd>
              {market.status === 'OPEN'
                ? `Cierra en ${timeUntil(market.closesAt)}`
                : `Cierre: ${formatDateTime(market.closesAt)}`}
            </dd>
          </div>
        </dl>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* ── Columna principal ── */}
        <div className="min-w-0">
          {/* Selector de outcome + precios grandes */}
          <div className="grid grid-cols-2 gap-3">
            {market.outcomes.map((option) => {
              const active = option.id === outcomeId;
              const positive = option.index === 0;
              return (
                <button
                  key={option.id}
                  onClick={() => setOutcomeId(option.id)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-xl border p-4 text-left transition-all',
                    active
                      ? positive
                        ? 'border-success/60 bg-success/10 shadow-sm'
                        : 'border-danger/60 bg-danger/10 shadow-sm'
                      : 'border-border bg-card hover:border-foreground/25',
                  )}
                >
                  <p className="text-sm font-medium text-muted-foreground">{option.label}</p>
                  <p
                    className={cn(
                      'tabular mt-1 text-3xl font-bold',
                      positive ? 'text-success' : 'text-danger',
                    )}
                  >
                    {option.lastPriceCents}%
                  </p>
                </button>
              );
            })}
          </div>

          {/* Gráfico */}
          <div className="mt-6 rounded-xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted-foreground">
                Probabilidad de “{outcome?.label}”
              </h2>
              <div className="flex gap-1 rounded-lg bg-muted p-1">
                {INTERVALS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setInterval(option.value)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                      interval === option.value
                        ? 'bg-card shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <PriceChart candles={candles ?? []} color={chartColor} />
          </div>

          {/* Pestañas */}
          <div className="mt-6">
            <Tabs
              tabs={[
                { value: 'book', label: 'Libro de órdenes' },
                { value: 'trades', label: 'Operaciones' },
                { value: 'comments', label: `Comentarios (${market.commentsCount})` },
                { value: 'rules', label: 'Reglas' },
              ]}
              value={tab}
              onChange={setTab}
            />
            <div className="mt-4">
              {tab === 'book' && <OrderBook book={selectedBook} />}
              {tab === 'trades' && (
                <TradesFeed trades={trades?.data ?? []} outcomes={market.outcomes} />
              )}
              {tab === 'comments' && <Comments marketId={market.id} />}
              {tab === 'rules' && (
                <div className="space-y-4 rounded-xl border border-border bg-card p-6">
                  <section>
                    <h3 className="text-sm font-semibold">Descripción</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                      {market.description}
                    </p>
                  </section>
                  <section>
                    <h3 className="text-sm font-semibold">Reglas de resolución</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                      {market.resolutionRules}
                    </p>
                  </section>
                  <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                    Creado por {market.createdBy?.profile?.displayName ?? 'Meridian'} ·{' '}
                    {formatDateTime(market.createdAt)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Panel lateral ── */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <TradePanel market={market} outcomeId={outcomeId} book={selectedBook} />
        </aside>
      </div>
    </div>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, post } from '@/lib/api';
import { formatCents } from '@/lib/format';
import type { BookSnapshot, MarketDetail, Order } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

const tradeSchema = z.object({
  side: z.enum(['BUY', 'SELL']),
  type: z.enum(['LIMIT', 'MARKET']),
  limitPriceCents: z.coerce
    .number()
    .int('El precio debe ser un entero')
    .min(1, 'Mínimo 1¢')
    .max(99, 'Máximo 99¢')
    .optional(),
  quantity: z.coerce
    .number()
    .int('La cantidad debe ser un entero')
    .min(1, 'Mínimo 1 share')
    .max(1_000_000),
});

type TradeForm = z.infer<typeof tradeSchema>;

interface TradePanelProps {
  market: MarketDetail;
  outcomeId: string;
  book: BookSnapshot | undefined;
}

export function TradePanel({ market, outcomeId, book }: TradePanelProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, hydrated } = useAuthStore();
  const outcome = market.outcomes.find((o) => o.id === outcomeId);

  const form = useForm<TradeForm>({
    resolver: zodResolver(tradeSchema),
    defaultValues: {
      side: 'BUY',
      type: 'LIMIT',
      limitPriceCents: outcome?.lastPriceCents ?? 50,
      quantity: 10,
    },
  });
  const { side, type, limitPriceCents, quantity } = form.watch();

  const placeOrder = useMutation({
    mutationFn: (values: TradeForm) =>
      post<Order>('/orders', {
        marketId: market.id,
        outcomeId,
        side: values.side,
        type: values.type,
        limitPriceCents: values.type === 'LIMIT' ? values.limitPriceCents : undefined,
        quantity: values.quantity,
      }),
    onSuccess: (order) => {
      const filled = order.filledQuantity;
      if (order.status === 'FILLED') {
        toast.success('Orden ejecutada', `${filled} shares a ${order.avgFillPriceCents}¢ de media.`);
      } else if (order.status === 'PARTIALLY_FILLED') {
        toast.success(
          'Orden parcialmente ejecutada',
          `${filled} ejecutadas, ${order.remainingQuantity} en el libro.`,
        );
      } else if (order.status === 'OPEN') {
        toast.info('Orden en el libro', 'Tu orden límite quedó en espera de contrapartida.');
      } else {
        toast.info('Orden cancelada', 'No había liquidez suficiente para ejecutarla.');
      }
      void queryClient.invalidateQueries({ queryKey: ['market'] });
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'No se pudo colocar la orden. Inténtalo de nuevo.';
      toast.error('Orden rechazada', message);
    },
  });

  if (!outcome) return null;

  const isOpen = market.status === 'OPEN';
  const estimatedPrice =
    type === 'LIMIT'
      ? (limitPriceCents ?? 0)
      : side === 'BUY'
        ? (book?.bestAskCents ?? outcome.lastPriceCents)
        : (book?.bestBidCents ?? outcome.lastPriceCents);
  const cost = estimatedPrice * (quantity || 0);
  const payout = 100 * (quantity || 0);
  const returnPct = cost > 0 ? Math.round(((payout - cost) / cost) * 100) : 0;

  const submit = form.handleSubmit((values) => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    placeOrder.mutate(values);
  });

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-border bg-card p-5 shadow-card"
      aria-label="Panel de operación"
    >
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Lado">
        {(['BUY', 'SELL'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={side === value}
            onClick={() => form.setValue('side', value)}
            className={cn(
              'rounded-lg py-2.5 text-sm font-semibold transition-all',
              side === value
                ? value === 'BUY'
                  ? 'bg-success text-success-foreground shadow-sm'
                  : 'bg-danger text-danger-foreground shadow-sm'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            {value === 'BUY' ? 'Comprar' : 'Vender'} {outcome.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs">
        {(['LIMIT', 'MARKET'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => form.setValue('type', value)}
            className={cn(
              'rounded-full px-3 py-1 font-medium transition-colors',
              type === value
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {value === 'LIMIT' ? 'Límite' : 'Mercado'}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {type === 'LIMIT' && (
          <div>
            <Label htmlFor="price">Precio (¢)</Label>
            <Input
              id="price"
              type="number"
              min={1}
              max={99}
              className="tabular mt-1.5"
              {...form.register('limitPriceCents')}
            />
            <FieldError message={form.formState.errors.limitPriceCents?.message} />
          </div>
        )}
        <div className={type === 'MARKET' ? 'col-span-2' : ''}>
          <Label htmlFor="quantity">Cantidad</Label>
          <Input
            id="quantity"
            type="number"
            min={1}
            className="tabular mt-1.5"
            {...form.register('quantity')}
          />
          <FieldError message={form.formState.errors.quantity?.message} />
        </div>
      </div>

      <dl className="mt-5 space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {side === 'BUY' ? 'Coste estimado' : 'Ingreso estimado'}
          </dt>
          <dd className="tabular font-semibold">{formatCents(cost)}</dd>
        </div>
        {side === 'BUY' && (
          <>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Pago si aciertas</dt>
              <dd className="tabular font-semibold text-success">{formatCents(payout)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Retorno potencial</dt>
              <dd className="tabular font-semibold text-success">+{returnPct}%</dd>
            </div>
          </>
        )}
      </dl>

      <Button
        type="submit"
        className="mt-5 w-full"
        size="lg"
        variant={side === 'BUY' ? 'success' : 'danger'}
        disabled={!isOpen}
        loading={placeOrder.isPending}
      >
        {!isOpen
          ? 'Mercado no disponible'
          : !hydrated || user
            ? `${side === 'BUY' ? 'Comprar' : 'Vender'} ${outcome.label}`
            : 'Inicia sesión para operar'}
      </Button>

      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
        Cada share del resultado ganador paga 100¢ al resolverse el mercado.
      </p>
    </form>
  );
}

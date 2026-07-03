'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { ApiError, get, post } from '@/lib/api';
import { formatCents, formatDateTime, formatSignedCents } from '@/lib/format';
import type { LedgerEntry, Paginated, Wallet } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';

const ENTRY_LABELS: Record<string, string> = {
  DEPOSIT: 'Depósito',
  WITHDRAWAL: 'Retiro',
  ORDER_LOCK: 'Bloqueo de orden',
  ORDER_RELEASE: 'Liberación de orden',
  TRADE_DEBIT: 'Compra',
  TRADE_CREDIT: 'Venta',
  SETTLEMENT_PAYOUT: 'Liquidación',
  REFUND: 'Reembolso',
  FEE: 'Comisión',
  ADJUSTMENT: 'Ajuste',
};

export default function WalletPage() {
  const { ready } = useRequireAuth();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<'deposit' | 'withdraw' | null>(null);
  const [amount, setAmount] = useState('');
  const [page, setPage] = useState(1);

  const { data: wallet } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => get<Wallet>('/wallets/me'),
    enabled: ready,
  });
  const { data: ledger, isLoading } = useQuery({
    queryKey: ['wallet', 'ledger', page],
    queryFn: () => get<Paginated<LedgerEntry>>(`/wallets/me/ledger?page=${page}&pageSize=20`),
    enabled: ready,
  });

  const move = useMutation({
    mutationFn: (kind: 'deposit' | 'withdraw') =>
      post(`/wallets/me/${kind}`, { amountCents: Math.round(parseFloat(amount) * 100) }),
    onSuccess: (_, kind) => {
      toast.success(kind === 'deposit' ? 'Depósito acreditado' : 'Retiro procesado');
      setDialog(null);
      setAmount('');
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
    },
    onError: (error) =>
      toast.error(
        'Operación rechazada',
        error instanceof ApiError ? error.message : 'Inténtalo de nuevo',
      ),
  });

  if (!ready) return null;
  const amountValid = parseFloat(amount) > 0;

  return (
    <div className="container max-w-4xl py-10">
      <h1 className="text-3xl font-bold tracking-tight">Billetera</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 shadow-card sm:col-span-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Saldo disponible
          </p>
          <p className="tabular mt-2 text-4xl font-bold">
            {wallet ? formatCents(wallet.availableCents) : '—'}
          </p>
          <p className="tabular mt-1.5 text-sm text-muted-foreground">
            {wallet ? formatCents(wallet.lockedCents) : '—'} comprometido en órdenes abiertas
          </p>
          <div className="mt-5 flex gap-2">
            <Button onClick={() => setDialog('deposit')}>
              <ArrowDownToLine className="h-4 w-4" /> Depositar
            </Button>
            <Button variant="secondary" onClick={() => setDialog('withdraw')}>
              <ArrowUpFromLine className="h-4 w-4" /> Retirar
            </Button>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total en cuenta
          </p>
          <p className="tabular mt-2 text-2xl font-bold">
            {wallet ? formatCents(Number(wallet.availableCents) + Number(wallet.lockedCents)) : '—'}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Cada movimiento queda registrado en un libro mayor inmutable y auditable.
          </p>
        </div>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Movimientos</h2>
      <div className="mt-4">
        {isLoading ? (
          <TableSkeleton />
        ) : ledger && ledger.data.length > 0 ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Tipo</th>
                    <th className="px-4 py-3 font-medium">Detalle</th>
                    <th className="px-4 py-3 text-right font-medium">Importe</th>
                    <th className="px-4 py-3 text-right font-medium">Saldo</th>
                    <th className="px-4 py-3 text-right font-medium">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ledger.data.map((entry) => {
                    const total = Number(entry.availableDelta) + Number(entry.lockedDelta);
                    const displayed = total !== 0 ? total : Number(entry.availableDelta);
                    return (
                      <tr key={entry.id} className="transition-colors hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">
                          {ENTRY_LABELS[entry.type] ?? entry.type}
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-muted-foreground">
                          {entry.description ?? '—'}
                        </td>
                        <td
                          className={cn(
                            'tabular px-4 py-3 text-right font-semibold',
                            displayed > 0 ? 'text-success' : displayed < 0 ? 'text-danger' : 'text-muted-foreground',
                          )}
                        >
                          {displayed === 0 ? '· mov. interno ·' : formatSignedCents(displayed)}
                        </td>
                        <td className="tabular px-4 py-3 text-right text-muted-foreground">
                          {formatCents(entry.availableAfter)}
                        </td>
                        <td className="tabular px-4 py-3 text-right text-xs text-muted-foreground">
                          {formatDateTime(entry.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {ledger.meta.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Anterior
                </Button>
                <span className="tabular text-sm text-muted-foreground">
                  {page} / {ledger.meta.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= ledger.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </Button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={ReceiptText}
            title="Sin movimientos"
            description="Deposita saldo de demostración para empezar a operar."
          />
        )}
      </div>

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog === 'deposit' ? 'Depositar fondos' : 'Retirar fondos'}
        description={
          dialog === 'deposit'
            ? 'Saldo de demostración: se acredita al instante (máx. $10.000 por operación).'
            : 'El retiro se descuenta de tu saldo disponible.'
        }
      >
        <Label htmlFor="amount">Importe (USD)</Label>
        <Input
          id="amount"
          type="number"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="100.00"
          className="tabular mt-1.5"
          autoFocus
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Cancelar
          </Button>
          <Button
            disabled={!amountValid}
            loading={move.isPending}
            onClick={() => dialog && move.mutate(dialog)}
          >
            Confirmar {dialog === 'deposit' ? 'depósito' : 'retiro'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

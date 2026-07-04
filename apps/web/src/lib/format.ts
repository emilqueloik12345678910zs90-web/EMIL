/** Formateo financiero: la API trabaja en centavos enteros (ADR-0002). */

export function formatCents(cents: number | string | null | undefined, currency = 'USD'): string {
  const value = Number(cents ?? 0) / 100;
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactCents(cents: number | string | null | undefined): string {
  const value = Number(cents ?? 0) / 100;
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${value.toFixed(0)}`;
}

/** Precio de contrato: 62 → "62¢" (probabilidad implícita del 62%). */
export function formatPrice(priceCents: number | null | undefined): string {
  return priceCents == null ? '—' : `${priceCents}¢`;
}

export function formatPct(priceCents: number | null | undefined): string {
  return priceCents == null ? '—' : `${priceCents}%`;
}

export function formatSignedCents(cents: number | string): string {
  const value = Number(cents);
  const formatted = formatCents(Math.abs(value));
  return value >= 0 ? `+${formatted}` : `−${formatted}`;
}

export function formatNumber(value: number | string): string {
  return new Intl.NumberFormat('es-ES').format(Number(value));
}

export function formatDate(iso: string | Date): string {
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(new Date(iso));
}

export function formatDateTime(iso: string | Date): string {
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );
}

export function timeUntil(iso: string | Date): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'Cerrado';
  const days = Math.floor(ms / 86_400_000);
  if (days > 30) return `${Math.floor(days / 30)} meses`;
  if (days >= 1) return `${days} d`;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `${hours} h`;
  return `${Math.max(1, Math.floor(ms / 60_000))} min`;
}

export function timeAgo(iso: string | Date): string {
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} d`;
}

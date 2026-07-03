/**
 * Tipos del dominio de matching. Este módulo es PURO: sin NestJS, sin Prisma,
 * sin I/O — sólo estructuras de datos y lógica determinista (ADR-0003).
 *
 * Modelo económico (docs/matching-engine.md):
 *  - Contratos binarios con payout de 100¢ por share.
 *  - Precios enteros en centavos, 1–99.
 *  - Un BUY del outcome A puede ejecutar contra:
 *      DIRECT: un SELL del mismo outcome A (transferencia de shares), o
 *      MINT:   un BUY del outcome complementario B a precio ≥ 100 − p
 *              (se acuña un par A/B respaldado por 100¢ en escrow).
 *  - Un SELL sólo ejecuta contra BUYs del mismo outcome (v1 sin burn).
 */

export const PAYOUT_CENTS = 100;
export const MIN_PRICE_CENTS = 1;
export const MAX_PRICE_CENTS = 99;

export type Side = 'BUY' | 'SELL';
export type OrderKind = 'LIMIT' | 'MARKET';
export type FillSource = 'DIRECT' | 'MINT';

/** Orden en reposo dentro del libro. */
export interface BookOrder {
  id: string;
  userId: string;
  side: Side;
  priceCents: number;
  remaining: number;
  seq: number;
}

/** Orden entrante a ejecutar contra el libro. */
export interface IncomingOrder {
  userId: string;
  side: Side;
  kind: OrderKind;
  quantity: number;
  /** Requerido para LIMIT. */
  limitPriceCents?: number;
  /** Tope de efectivo (ya ajustado por comisión) para MARKET BUY. */
  cashCapCents?: bigint;
}

export interface Fill {
  source: FillSource;
  makerOrderId: string;
  makerUserId: string;
  /** Precio de ejecución expresado en el outcome del taker. */
  priceCents: number;
  quantity: number;
}

export interface MatchResult {
  fills: Fill[];
  filledQuantity: number;
  /** Cantidad que reposa en el libro (sólo LIMIT). */
  restingQuantity: number;
  /** Cantidad cancelada por falta de liquidez o efectivo (sólo MARKET). */
  cancelledQuantity: number;
  /** Σ precio × cantidad de todos los fills, en centavos. */
  notionalCents: bigint;
}

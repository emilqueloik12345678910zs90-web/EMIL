import { MarketStatus, OrderSide, OrderStatus, TradeKind } from '@prisma/client';

/**
 * Contratos de los eventos de dominio (docs/domain-model.md).
 * Se publican SIEMPRE después del commit de la transacción que los origina.
 */

export const DomainEvent = {
  TradeExecuted: 'trade.executed',
  BookChanged: 'book.changed',
  MarketStatusChanged: 'market.status.changed',
  OrderUpdated: 'order.updated',
  WalletUpdated: 'wallet.updated',
  NotificationCreated: 'notification.created',
} as const;

export interface TradeExecutedEvent {
  marketId: string;
  outcomeId: string;
  kind: TradeKind;
  priceCents: number;
  quantity: number;
  takerSide: OrderSide;
  executedAt: string;
  lastPrices: Record<string, number>;
}

export interface BookChangedEvent {
  marketId: string;
  outcomeId: string;
  bids: [number, number][];
  asks: [number, number][];
}

export interface MarketStatusChangedEvent {
  marketId: string;
  status: MarketStatus;
  resolvedOutcomeId?: string | null;
}

export interface OrderUpdatedEvent {
  userId: string;
  orderId: string;
  status: OrderStatus;
  filledQuantity: number;
  remainingQuantity: number;
}

export interface WalletUpdatedEvent {
  userId: string;
  availableCents: bigint;
  lockedCents: bigint;
}

export interface NotificationCreatedEvent {
  userId: string;
  notification: {
    id: string;
    type: string;
    title: string;
    body: string;
    data: unknown;
    createdAt: string;
  };
}

# Modelo de dominio

## Agregados e invariantes

### Identity

| Agregado | Entidades | Invariantes |
|----------|-----------|-------------|
| **User** | User, Profile, Session, VerificationToken | Email único; contraseña siempre Argon2id; una sesión activa = un refresh token hasheado; MFA sólo con secreto confirmado |

### Treasury

| Agregado | Entidades | Invariantes |
|----------|-----------|-------------|
| **Wallet** | Wallet, LedgerEntry | `available ≥ 0` y `locked ≥ 0` siempre; toda mutación crea un `LedgerEntry` con `balanceAfter`; Σ(entries.amount) = available + locked; el ledger es *append-only* |

Tipos de asiento: `DEPOSIT`, `WITHDRAWAL`, `ORDER_LOCK`, `ORDER_RELEASE`, `TRADE_DEBIT`,
`TRADE_CREDIT`, `SETTLEMENT_PAYOUT`, `FEE`, `ADJUSTMENT`.

### Trading

| Agregado | Entidades | Invariantes |
|----------|-----------|-------------|
| **Order** | Order | `remaining = quantity − filled`; BUY limit bloquea `remaining × limitPrice`; una orden terminal (FILLED/CANCELLED/EXPIRED) nunca vuelve a estado abierto |
| **Trade** | Trade | Inmutable; `1 ≤ price ≤ 99`; siempre referencia maker y taker |
| **Position** | Position | `quantity ≥ lockedQuantity ≥ 0`; `avgPrice` es promedio ponderado de compras; vender reduce quantity y realiza P&L |

### Discovery

| Agregado | Entidades | Invariantes |
|----------|-----------|-------------|
| **Market** | Market, MarketOutcome, Tag | Slug único; exactamente 2 outcomes (SÍ/NO) en mercados binarios; transiciones de estado válidas (ver máquina de estados); sólo se puede resolver un mercado CLOSED; `closesAt` futuro al abrir |

## Máquina de estados de un mercado

```
DRAFT ──publish──▶ OPEN ──suspend──▶ SUSPENDED
                    │ ▲                 │
                    │ └────reactivate───┘
                    │
              close / closesAt
                    ▼
                 CLOSED ──resolve──▶ RESOLVED
                    │
                 cancel
                    ▼
                CANCELLED (reembolso de locks y posiciones a coste)
```

- **OPEN**: acepta órdenes.
- **SUSPENDED**: no acepta órdenes nuevas; las abiertas permanecen (cancelables).
- **CLOSED**: trading detenido; órdenes abiertas canceladas y locks liberados automáticamente.
- **RESOLVED**: cada share del outcome ganador paga 100¢ (`SETTLEMENT_PAYOUT`); el resto expira a 0.
- **CANCELLED**: se devuelven los locks y cada posición se reembolsa a su coste medio.

## Modelo económico

- Contratos binarios con payout de **100¢** por share.
- Precio ∈ [1, 99] centavos = probabilidad implícita en %.
- **Comprar** shares requiere efectivo: `coste = precio × cantidad`.
- **Acuñación (MINT)**: un BUY de "Sí" a `p` puede casar con un BUY de "No" a `100−p`; se crea
  un par de shares respaldado por los `100¢` que ambos pagan, retenidos en **escrow** hasta la
  resolución. Es el mecanismo que arranca la liquidez sin ventas en corto
  (`Trade.kind = MINT`; invariante: `escrow = openInterest × 100¢`).
- **Vender** requiere poseer shares (sin ventas en corto en v1); las shares en órdenes SELL
  abiertas quedan bloqueadas (`Position.lockedQuantity`).
- Comisión: `TRADING_FEE_BPS` (basis points) aplicada al notional del taker, registrada en el
  trade y como asiento `FEE`. Por defecto 0 en desarrollo.
- El **precio del outcome** publicado es el del último trade; `bestBid`/`bestAsk` provienen del
  libro en tiempo real.

## Eventos de dominio

| Evento | Payload | Consumidores |
|--------|---------|--------------|
| `trade.executed` | trade, órdenes afectadas, precios | Realtime, candles, notificaciones, métricas |
| `book.changed` | outcomeId, niveles agregados | Realtime |
| `market.status.changed` | marketId, from, to | Realtime, notificaciones |
| `market.resolved` | marketId, winningOutcomeId | Treasury (payouts), notificaciones |
| `order.updated` | orderId, status | Realtime (sala del usuario) |
| `wallet.updated` | userId, balances | Realtime (sala del usuario) |

Los eventos se publican tras el commit de la transacción (nunca dentro), garantizando que los
consumidores sólo ven estado durable.

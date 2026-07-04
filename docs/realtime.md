# Tiempo real (Socket.IO)

## Topología

- Namespace único `/ws`, adaptador Redis (`@socket.io/redis-adapter`) → cualquier réplica del
  API puede emitir a cualquier cliente.
- **Salas públicas**: `market:{marketId}` — precios, trades, libro. Suscripción libre.
- **Salas privadas**: `user:{userId}` — órdenes, portafolio, billetera, notificaciones.
  Requieren JWT válido en el handshake (`auth.token`).

## Eventos servidor → cliente

| Evento | Sala | Payload |
|--------|------|---------|
| `market:trade` | market | `{ marketId, outcomeId, price, quantity, takerSide, executedAt }` |
| `market:book` | market | `{ outcomeId, bids: [[price, qty]], asks: [[price, qty]] }` (top 20 niveles) |
| `market:price` | market | `{ outcomeId, lastPrice, bestBid, bestAsk }` |
| `market:status` | market | `{ marketId, status }` |
| `order:update` | user | `{ orderId, status, filledQuantity, remainingQuantity }` |
| `wallet:update` | user | `{ available, locked }` |
| `notification:new` | user | Notificación completa |

## Eventos cliente → servidor

| Evento | Efecto |
|--------|--------|
| `market:subscribe` `{ marketId }` | join a la sala del mercado |
| `market:unsubscribe` `{ marketId }` | leave |

## Garantías

- Los eventos se publican **después del commit** — nunca estado no durable.
- El cliente trata WS como *hint*: React Query revalida en reconexión (`refetchOnReconnect`),
  por lo que la pérdida de un evento nunca deja estado incorrecto, sólo ligeramente stale.
- Backpressure: los snapshots de libro se limitan a top-20 niveles y se emiten agregados por
  nivel, no por orden.

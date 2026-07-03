# Base de datos

PostgreSQL 16 vía Prisma. Esquema completo en [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

## Principios

1. **Dinero = BigInt en centavos.** Nunca float/decimal en caminos calientes.
2. **Ledger append-only** con `availableAfter`/`lockedAfter` por asiento → auditoría y reconciliación O(1).
3. **Fuente de verdad única**: el libro in-memory y las cachés Redis son derivadas.
4. **Proyecciones desnormalizadas deliberadas**: `Market.totalVolume`, `tradesCount`,
   `MarketOutcome.lastPrice` se actualizan en la transacción del trade para lecturas O(1)
   del explorador (evita agregaciones sobre millones de trades).
5. **Soft-delete sólo donde el producto lo exige** (comentarios); el resto usa estados.

## Entidades

| Contexto | Tablas |
|----------|--------|
| Identity | `User`, `Profile`, `Session`, `VerificationToken` |
| Treasury | `Wallet`, `LedgerEntry` |
| Trading | `Order`, `Trade`, `Position`, `PriceCandle` |
| Discovery | `Market`, `MarketOutcome`, `Category`, `Tag`, `MarketTag`, `Comment`, `Favorite` |
| Plataforma | `Notification`, `AuditLog` |

## Índices críticos (diseñados por consulta)

| Consulta | Índice |
|----------|--------|
| Hidratar libro de órdenes | `Order(outcomeId, status, side, limitPrice, createdAt)` |
| Órdenes abiertas del usuario | `Order(userId, status, createdAt)` |
| Historial de trades del mercado | `Trade(marketId, createdAt desc)` |
| Trades del usuario | `Trade(makerUserId)`, `Trade(takerUserId)` |
| Ledger de la billetera | `LedgerEntry(walletId, createdAt desc)` |
| Velas de un outcome | `PriceCandle @@unique(outcomeId, interval, bucketStart)` |
| Explorador por categoría/estado | `Market(status, categoryId, closesAt)`, `Market(status, totalVolume desc)` |
| Posiciones del portafolio | `Position @@unique(userId, outcomeId)` |
| Sesiones activas | `Session(userId, revokedAt)` |
| Auditoría | `AuditLog(entityType, entityId)`, `AuditLog(createdAt desc)` |

## Transaccionalidad

- Matching: transacción interactiva Prisma con `pg_advisory_xact_lock` (ver `matching-engine.md`).
- Wallet: `applyEntry` actualiza balance y crea asiento en la misma transacción del llamador
  (el `PrismaClient` transaccional se inyecta como parámetro — patrón *transaction script
  compartido* sin acoplar contextos).

## Evolución

- Migraciones versionadas con `prisma migrate` (CI valida `migrate diff`).
- Etapa 3+: `Trade` y `PriceCandle` particionadas por rango temporal; históricos fríos a
  ClickHouse/S3; réplicas de lectura para el explorador.

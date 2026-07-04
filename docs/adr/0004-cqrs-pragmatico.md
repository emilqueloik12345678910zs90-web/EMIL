# ADR-0004 — CQRS pragmático, sin event sourcing

**Estado:** Aceptada · 2026-07

## Contexto
CQRS/ES completo daría re-proyección total pero duplica infraestructura y complica la
operación. El dominio ya tiene un event log natural: el ledger y la tabla de trades.

## Decisión
Separar caminos de escritura (matching transaccional) y lectura (proyecciones
desnormalizadas: `lastPrice`, `totalVolume`, `PriceCandle`) actualizadas en la misma
transacción del trade. Sin store de eventos separado.

## Consecuencias
- (+) Lecturas del explorador O(1) sin agregaciones costosas.
- (+) Una sola fuente de verdad; cero deriva de proyecciones.
- (−) Si se quisiera reconstruir una proyección nueva, se recalcula desde `Trade` (aceptable).

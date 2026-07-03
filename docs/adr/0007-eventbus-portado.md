# ADR-0007 — Bus de eventos in-process tras un puerto; Kafka en etapa de escala

**Estado:** Aceptada · 2026-07

## Contexto
Kafka/RabbitMQ desde el día 1 añade infraestructura crítica sin consumidores externos que la
justifiquen. Pero el diseño debe poder adoptarlos sin refactor.

## Decisión
Interfaz `DomainEventBus` (publish/subscribe tipado). Implementación inicial:
`EventEmitter2` in-process. Todos los productores/consumidores dependen del puerto, no de la
implementación. En etapa 3, la implementación Kafka particiona por `marketId`, lo que además
sustituye los locks del motor (orden total por partición).

## Consecuencias
- (+) Cero coste operativo hoy; migración = una clase nueva + config.
- (−) Los eventos in-process no sobreviven a un crash post-commit; los consumidores están
  diseñados para reconciliar vía lectura (React Query revalida, candles se recalculan).

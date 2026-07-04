# ADR-0001 — Monolito modular sobre microservicios iniciales

**Estado:** Aceptada · 2026-07

## Contexto
La plataforma debe escalar a decenas de millones de usuarios, pero arranca sin tráfico.
Microservicios desde el día 1 imponen: latencia inter-servicio en el camino del matching,
transacciones distribuidas para dinero (sagas), y coste operativo alto.

## Decisión
Monolito modular NestJS con bounded contexts estrictos (Identity, Treasury, Trading,
Discovery). Comunicación entre contextos únicamente vía servicios inyectados y eventos de
dominio tras un puerto (`DomainEventBus`). Prohibido el acceso cross-context a tablas.

## Consecuencias
- (+) Transacciones ACID locales para el flujo financiero completo.
- (+) Extracción posterior por contexto sin reescritura (los límites ya existen).
- (−) Disciplina de imports necesaria; se refuerza con la estructura de carpetas por capas.

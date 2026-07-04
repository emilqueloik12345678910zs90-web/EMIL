# Meridian — Arquitectura del Sistema

> Plataforma de mercados predictivos de nivel institucional. Este documento es la fuente de
> verdad arquitectónica: describe los requisitos, los riesgos identificados, las decisiones
> tomadas y el diseño completo del sistema antes de la implementación.

---

## 1. Visión del producto

Meridian permite a los usuarios negociar contratos binarios sobre eventos futuros
("¿Ocurrirá X antes de la fecha Y?"). Cada contrato paga **100¢** si el resultado se cumple y
**0¢** en caso contrario, de modo que el precio de mercado (1¢–99¢) es directamente la
**probabilidad implícita** del evento. El producto se inspira en las mejores experiencias de la
industria (libros de órdenes transparentes, probabilidades en tiempo real, UX financiera de
primer nivel) pero es un diseño completamente original.

## 2. Requisitos

### 2.1 Funcionales

| # | Requisito |
|---|-----------|
| F1 | Registro/login con email + contraseña, Google OAuth, MFA TOTP, verificación de email, recuperación de contraseña |
| F2 | Gestión de sesiones activas con refresh tokens rotativos y revocación |
| F3 | Explorador de mercados con filtros (categoría, estado, volumen, fecha de cierre), búsqueda instantánea y ordenamiento múltiple |
| F4 | Página de mercado: gráfico de precio, libro de órdenes con profundidad, historial de operaciones, reglas de resolución, comentarios, favoritos |
| F5 | Motor de matching: órdenes límite y de mercado, prioridad precio-tiempo, fills parciales, cancelación |
| F6 | Billetera con saldo disponible/comprometido y libro mayor (ledger) inmutable de doble registro |
| F7 | Portafolio: posiciones, P&L realizado/no realizado, ROI, historial |
| F8 | Panel administrativo: CRUD de mercados y categorías, resolución, suspensión, gestión de usuarios y roles, auditoría, métricas |
| F9 | Tiempo real: precios, trades, libro, portafolio y notificaciones vía WebSocket |
| F10 | Notificaciones in-app (fills, resoluciones, seguridad) |

### 2.2 No funcionales

| # | Requisito | Objetivo |
|---|-----------|----------|
| NF1 | Rendimiento del motor | > 1.000 órdenes/s por nodo; matching in-memory O(log n) |
| NF2 | Latencia API p99 | < 150 ms lecturas, < 300 ms escrituras |
| NF3 | Consistencia financiera | Invariante contable verificable: Σ ledger = balance; sin dinero creado/destruido fuera de depósitos/retiros/liquidaciones |
| NF4 | Escalabilidad | Monolito modular → extracción a microservicios sin reescritura (ver §6) |
| NF5 | Seguridad | OWASP Top 10, Argon2id, rate limiting, RBAC, auditoría completa |
| NF6 | Disponibilidad | Diseño stateless (excepto motor), listo para HA en Kubernetes |
| NF7 | Accesibilidad | WCAG 2.1 AA, modo claro/oscuro, navegación por teclado |
| NF8 | Observabilidad | Logs estructurados, health checks, métricas de dominio |

## 3. Riesgos técnicos y mitigaciones

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| **Condiciones de carrera en matching** (dos órdenes cruzan el mismo resting order) | Doble gasto, libro corrupto | Serialización por mercado: cola FIFO in-process + `pg_advisory_xact_lock(marketId)` dentro de la transacción como red de seguridad multi-instancia |
| **Inconsistencia dinero/posiciones** | Pérdida financiera | Todas las mutaciones de un match (órdenes, trades, wallets, ledger, posiciones, estadísticas) en **una única transacción ACID**; ledger de doble registro con `balanceAfter` |
| **Precisión decimal** | Errores de redondeo acumulativos | Dinero como **enteros en centavos (BigInt)**; precios como enteros 1–99; jamás `float` |
| **Hot market** (un mercado concentra el tráfico) | Cola saturada | El libro vive in-memory (O(log n)); la persistencia es el único coste; camino de escala: partición Kafka por `marketId` (ADR-0007) |
| **Reconstrucción del libro tras reinicio** | Libro vacío ≠ órdenes abiertas | Hidratación perezosa: al primer acceso a un mercado, el libro se reconstruye desde las órdenes `OPEN/PARTIALLY_FILLED` en Postgres (fuente de verdad) |
| **Robo de refresh token** | Secuestro de cuenta | Rotación en cada uso + detección de reutilización (revoca la sesión completa), tokens hasheados en BD |
| **Fuerza bruta / credential stuffing** | Compromiso masivo | Rate limiting por IP+ruta (Throttler), Argon2id con parámetros OWASP, bloqueo progresivo |
| **Payloads maliciosos** | XSS/inyección | Validación Zod/class-validator en el borde, whitelist estricta, sanitización, CSP, escape por defecto de React |
| **Resolución incorrecta de mercados** | Pérdida de confianza | Resolución en dos pasos (cerrar → resolver), sólo ADMIN, registro de auditoría inmutable, reglas de resolución públicas por mercado |
| **N+1 y consultas lentas** | Latencia | Índices compuestos diseñados por consulta (ver `database.md`), paginación por cursor en feeds calientes |

## 4. Estilo arquitectónico

**Monolito modular con Clean Architecture + DDD táctico**, preparado para extracción a
microservicios. Justificación en ADR-0001.

### 4.1 Bounded contexts

```
┌────────────────────────────────────────────────────────────────┐
│                        Meridian Platform                       │
├──────────────┬──────────────┬───────────────┬──────────────────┤
│   Identity   │   Treasury   │    Trading    │    Discovery     │
│  (auth,      │  (wallets,   │  (órdenes,    │  (mercados,      │
│   sesiones,  │   ledger,    │   matching,   │   categorías,    │
│   MFA, RBAC) │   balances)  │   trades,     │   búsqueda,      │
│              │              │   posiciones) │   comentarios)   │
├──────────────┴──────────────┴───────────────┴──────────────────┤
│           Cross-cutting: Notifications · Audit · Realtime      │
└────────────────────────────────────────────────────────────────┘
```

- **Identity** — usuarios, credenciales, sesiones, MFA, roles. No conoce dinero ni mercados.
- **Treasury** — billeteras y libro mayor. Expone una única puerta de entrada transaccional
  (`WalletsService.applyEntry`) que garantiza el invariante contable.
- **Trading** — dominio núcleo. El motor de matching es **puro** (sin I/O): recibe una orden y
  el estado del libro, devuelve fills y el nuevo estado. La capa de aplicación orquesta
  persistencia y eventos.
- **Discovery** — catálogo de mercados, metadatos, búsqueda, social (comentarios/favoritos).

La comunicación entre contextos ocurre **sólo** vía interfaces de servicio (in-process hoy,
red mañana) y **eventos de dominio** (`EventEmitter2` hoy, Kafka/RabbitMQ mañana — el bus está
abstraído tras `DomainEventBus`).

### 4.2 Capas (Clean Architecture)

```
apps/api/src/modules/<contexto>/
├── domain/          → entidades, value objects, lógica pura (sin Nest, sin Prisma)
├── application/     → casos de uso / servicios de aplicación, puertos (interfaces)
├── infrastructure/  → adaptadores: repositorios Prisma, gateways externos
└── presentation/    → controllers REST, gateways WS, DTOs
```

Regla de dependencia: `presentation → application → domain`; `infrastructure` implementa
puertos de `application`. El dominio no importa nada de fuera.

### 4.3 CQRS pragmático

Se aplica **sólo donde aporta** (ADR-0004): el camino de escritura de trading (colocar orden →
match → persistir) está separado del camino de lectura (libro agregado, velas, estadísticas),
que se sirve desde proyecciones desnormalizadas (`PriceCandle`, contadores en `Market`)
actualizadas por los mismos eventos de dominio. No se introduce event sourcing completo:
el ledger ya es un event log financiero y Postgres es la fuente de verdad.

## 5. Vista de contenedores

```
                        ┌───────────────┐
        HTTPS/WSS       │  CDN / Edge   │
  Usuario ─────────────▶│  (Next.js)    │
                        └──────┬────────┘
                               │ SSR/ISR + API calls
                ┌──────────────▼──────────────┐
                │        apps/web (Next.js)   │
                │  RSC + React Query + Zustand│
                └──────┬───────────────┬──────┘
                       │ REST /api/v1  │ Socket.IO
                ┌──────▼───────────────▼──────┐
                │        apps/api (NestJS)     │
                │ ┌─────────┐ ┌─────────────┐  │
                │ │ REST    │ │ WS Gateway  │  │
                │ ├─────────┴─┴─────────────┤  │
                │ │ Identity·Treasury·      │  │
                │ │ Trading·Discovery       │  │
                │ ├─────────────────────────┤  │
                │ │ Matching Engine (memoria)│ │
                │ └─────────────────────────┘  │
                └───┬───────────┬─────────┬────┘
                    │           │         │
              ┌─────▼────┐ ┌────▼───┐ ┌───▼─────────────┐
              │ Postgres │ │ Redis  │ │ S3 (imágenes)   │
              │ (verdad) │ │ cache/ │ │                 │
              │          │ │ pubsub │ │                 │
              └──────────┘ └────────┘ └─────────────────┘
```

Redis cumple tres roles: caché de lecturas calientes, rate limiting distribuido y
**adaptador de Socket.IO** para difundir eventos WS entre réplicas del API.

## 6. Camino de escalado (sin reescritura)

| Etapa | Usuarios | Cambio |
|-------|----------|--------|
| 1 | 0–100k | Monolito modular, 1–3 réplicas API (motor con advisory locks), Postgres + réplicas de lectura |
| 2 | 100k–1M | Extraer **Realtime** a servicio propio (ya desacoplado vía Redis pub/sub); CDN agresivo; particionar candles |
| 3 | 1M–10M | Extraer **Trading**: las órdenes entran por Kafka particionado por `marketId`; un consumidor por partición ejecuta el motor (serialización natural, sin locks); el resto del monolito consume los eventos de trade |
| 4 | 10M+ | Sharding de Postgres por contexto (Identity/Treasury/Trading), CQRS con read-stores dedicados (ClickHouse para históricos) |

La clave: los límites de módulo de hoy son los límites de red de mañana. Ningún módulo accede
a tablas de otro contexto directamente; todo pasa por servicios y eventos.

## 7. Stack tecnológico

| Capa | Tecnología | Razón |
|------|-----------|-------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript | SSR/ISR híbrido, RSC para TTFB mínimo |
| UI | TailwindCSS, sistema propio estilo shadcn/ui, Framer Motion | Consistencia, dark-first premium |
| Estado | TanStack Query (servidor), Zustand (cliente), RHF + Zod (formularios) | Separación estado servidor/cliente |
| Backend | NestJS 11, TypeScript estricto | DI nativa, módulos = bounded contexts |
| ORM/BD | Prisma 6 + PostgreSQL 16 | Transacciones interactivas, tipado end-to-end |
| Cache/RT | Redis 7 (ioredis), Socket.IO + adaptador Redis | Escala horizontal de WS |
| Mensajería | EventEmitter2 (in-process) tras puerto `DomainEventBus`; Kafka en etapa 3 | Sin coste operativo prematuro (ADR-0007) |
| Auth | JWT RS/HS + refresh rotativo, Argon2id, otplib (TOTP), Passport (Google) | Estándares actuales |
| Docs API | OpenAPI 3 vía @nestjs/swagger en `/docs` | Contrato vivo |
| Infra | Docker Compose (local), Dockerfiles multi-stage, manifiestos K8s, GitHub Actions | Portabilidad AWS/GCP/Azure |

## 8. Autocrítica del diseño (iteración previa a codificar)

1. **¿Event sourcing completo para trading?** Rechazado: el ledger + tabla de trades ya dan
   auditabilidad total; ES añade complejidad operativa sin beneficio a esta escala.
2. **¿Libro de órdenes en Redis?** Rechazado: Redis añade un salto de red por operación de
   matching y no da transaccionalidad con Postgres. In-memory + hidratación desde Postgres es
   más rápido y más simple; el advisory lock cubre multi-réplica.
3. **¿Microservicios desde el día 1?** Rechazado (ADR-0001): coste de operación y latencia
   inter-servicio sin necesidad. Los límites lógicos ya existen.
4. **¿AMM en lugar de libro de órdenes?** Rechazado como mecanismo principal: el libro da
   mejor descubrimiento de precio y es el estándar de las plataformas líderes. Un AMM de
   liquidez inicial puede añadirse después como *market maker* más, sin tocar el motor.
5. **¿Decimales para dinero?** Rechazado: enteros en centavos eliminan clases enteras de bugs.
6. **Mejora aplicada:** el matching devuelve un *plan de ejecución* puro (fills + mutaciones)
   que la capa de aplicación persiste atómicamente — el motor es 100% testeable sin BD y la
   cobertura del núcleo financiero puede acercarse al 100%.

## 9. Documentos relacionados

- [`domain-model.md`](./domain-model.md) — entidades, agregados e invariantes
- [`matching-engine.md`](./matching-engine.md) — diseño detallado del motor
- [`database.md`](./database.md) — esquema, índices y estrategia de consultas
- [`security.md`](./security.md) — modelo de amenazas y controles
- [`realtime.md`](./realtime.md) — protocolo WebSocket
- [`api.md`](./api.md) — convenciones REST
- [`deployment.md`](./deployment.md) — local, Docker, Kubernetes, nubes
- [`adr/`](./adr) — decisiones de arquitectura registradas

# Meridian — Plataforma de mercados predictivos

**El mercado de lo que viene.** Meridian es una plataforma full-stack de mercados predictivos
de nivel institucional: contratos binarios sobre eventos reales negociados en un libro de
órdenes con prioridad precio-tiempo, liquidación automática a 100¢, billeteras con libro
mayor auditable y actualización en tiempo real por WebSocket.

> Producto original inspirado en las mejores experiencias de la industria — sin copiar
> código, recursos ni diseños de terceros. Instancia de demostración con saldo virtual.

---

## Stack

| Capa | Tecnologías |
|------|-------------|
| **Frontend** | Next.js 15 (App Router, RSC + ISR), React 19, TypeScript, TailwindCSS, sistema de diseño propio estilo shadcn/ui, TanStack Query, Zustand, React Hook Form + Zod, Framer Motion, Socket.IO client |
| **Backend** | NestJS 11, TypeScript estricto, Prisma 6 + PostgreSQL 16, Redis 7 (ioredis), Socket.IO + adaptador Redis, Passport (JWT + Google OAuth), Argon2id, otplib (MFA TOTP), Swagger/OpenAPI |
| **Infra** | pnpm workspaces + Turborepo, Docker + Docker Compose, Dockerfiles multi-stage, manifiestos Kubernetes (Deployment/HPA/Ingress/Job de migraciones), GitHub Actions |

## Características

- **Motor de matching real**: órdenes límite y de mercado, prioridad precio-tiempo, fills
  parciales, anti auto-cruce y **acuñación de pares** (un BUY "Sí" a p casa con un BUY "No" a
  100−p; los 100¢ quedan en escrow) — la mecánica que permite arrancar liquidez sin ventas
  en corto. Núcleo de dominio **puro** con 37 tests y >95% de cobertura.
- **Tesorería auditable**: ledger append-only de doble columna (available/locked) con saldos
  tras cada asiento. Invariantes verificadas: cada wallet cuadra con su ledger y
  `Σ depósitos = Σ balances + escrow + comisiones`.
- **Tiempo real**: precios, libro, trades, órdenes, billetera y notificaciones por
  Socket.IO con salas públicas por mercado y privadas por usuario (JWT en el handshake).
- **Autenticación completa**: JWT 15 min + refresh opaco rotativo con detección de
  reutilización, Google OAuth (código de un solo uso), MFA TOTP con QR, verificación de
  email, recuperación de contraseña, gestión y revocación de sesiones.
- **Panel de administración**: métricas de plataforma, ciclo de vida completo de mercados
  (borrador → abierto → suspendido/cerrado → resuelto/cancelado con payouts y reembolsos
  automáticos), categorías, usuarios (roles/suspensión) y auditoría inmutable.
- **UX premium**: dark-first con modo claro, skeletons, estados vacíos, microinteracciones,
  gráfico SVG propio con crosshair, libro de profundidad, responsive completo y WCAG AA.

## Arranque rápido

Requisitos: Node 20+, pnpm 9, Docker.

```bash
cp .env.example .env
docker compose up -d postgres redis     # infraestructura local
pnpm install
pnpm db:migrate                         # esquema (prisma migrate dev)
pnpm db:seed                            # datos de demostración consistentes
pnpm dev                                # api :4000 · web :3000
```

- Web: http://localhost:3000 · API: http://localhost:4000/api/v1 · Swagger: http://localhost:4000/docs
- `docker compose --profile full up` levanta además API y web containerizados.

**Cuentas de demostración** (contraseña `Meridian2026!`):

| Email | Rol | Contenido |
|-------|-----|-----------|
| `admin@meridian.dev` | ADMIN | Acceso al panel de administración |
| `demo@meridian.dev` | USER | Posiciones, historial y favoritos |
| `maker@meridian.dev` | USER | Market maker con liquidez en reposo |

## Scripts

| Comando | Efecto |
|---------|--------|
| `pnpm dev` | API + web en modo desarrollo (Turborepo) |
| `pnpm build` | Build de producción de ambos apps |
| `pnpm test` | Tests (motor de matching y utilidades, con cobertura vía `test:cov`) |
| `pnpm typecheck` | TypeScript estricto en todo el monorepo |
| `pnpm lint` | ESLint |
| `pnpm db:migrate` / `pnpm db:seed` | Migraciones / seed |

## Estructura

```
├── apps/
│   ├── api/                  # NestJS — monolito modular (bounded contexts)
│   │   ├── prisma/           # schema.prisma · migraciones · seed
│   │   └── src/
│   │       ├── common/       # guards, filtros, errores con código, serialización BigInt
│   │       ├── config/       # configuración tipada y validada
│   │       ├── infra/        # Prisma, Redis, bus de eventos (puerto), mailer
│   │       └── modules/
│   │           ├── identity/ # auth (JWT/refresh/MFA/Google), usuarios, sesiones
│   │           ├── treasury/ # billeteras + ledger append-only
│   │           ├── trading/  # domain/ (motor puro) · application/ · presentation/
│   │           ├── discovery/# mercados, categorías, comentarios, favoritos
│   │           ├── admin/    # operación de la plataforma
│   │           ├── realtime/ # gateway Socket.IO
│   │           └── audit/ · notifications/
│   └── web/                  # Next.js — App Router
│       └── src/
│           ├── app/          # landing, markets, portfolio, wallet, settings, admin, auth
│           ├── components/   # ui/ (design system) · markets/ · admin/ · layout/
│           ├── lib/          # api client (refresh automático), socket, formato, tipos
│           └── stores/ hooks/
├── docs/                     # arquitectura, dominio, motor, BD, seguridad, realtime, ADRs
├── infra/k8s/                # Deployments, HPA, Ingress TLS, Job de migraciones
├── docker-compose.yml        # postgres · redis · minio · api · web (perfiles)
└── .github/workflows/ci.yml  # typecheck · tests · migraciones · build
```

## Documentación

La arquitectura completa —requisitos, riesgos y mitigaciones, bounded contexts, camino de
escalado hasta decenas de millones de usuarios y decisiones registradas— vive en [`docs/`](./docs):

- [Arquitectura del sistema](./docs/architecture.md) · [Modelo de dominio](./docs/domain-model.md)
- [Motor de matching](./docs/matching-engine.md) · [Base de datos](./docs/database.md)
- [Seguridad](./docs/security.md) · [Tiempo real](./docs/realtime.md) · [API](./docs/api.md)
- [Despliegue (local, Docker, K8s, AWS/GCP/Azure)](./docs/deployment.md)
- [ADRs](./docs/adr) — monolito modular, dinero en enteros, libro in-memory, CQRS pragmático,
  rotación de refresh, Socket.IO+Redis, bus de eventos portado, frontend

## Producción

- Imágenes multi-stage sin toolchain y con usuario no-root (`apps/*/Dockerfile`).
- Kubernetes: réplicas con probes y HPA; el matching multi-réplica está protegido por
  advisory locks de Postgres y el tiempo real escala con el adaptador Redis de Socket.IO.
- Portabilidad total AWS/GCP/Azure: la aplicación sólo consume `DATABASE_URL`, `REDIS_URL`
  y credenciales S3-compatibles (tabla de equivalencias en `docs/deployment.md`).

## Licencia

Ver [LICENSE](./LICENSE).

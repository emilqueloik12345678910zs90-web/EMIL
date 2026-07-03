# API REST

- Prefijo: `/api/v1` (versionado URI). OpenAPI/Swagger en `/docs` (JSON en `/docs-json`).
- Autenticación: `Authorization: Bearer <accessToken>`.

## Convenciones

**Respuesta de éxito** — el cuerpo es el recurso; las listas usan sobre de paginación:

```json
{ "data": [...], "meta": { "page": 1, "pageSize": 20, "total": 143, "totalPages": 8 } }
```

**Errores** — formato único emitido por el filtro global:

```json
{ "statusCode": 422, "error": "Unprocessable Entity", "message": "Fondos insuficientes", "code": "INSUFFICIENT_FUNDS", "requestId": "…", "timestamp": "…" }
```

Códigos de dominio estables (`code`) para que los clientes no parseen mensajes:
`INSUFFICIENT_FUNDS`, `INSUFFICIENT_SHARES`, `MARKET_NOT_OPEN`, `ORDER_NOT_OPEN`,
`INVALID_CREDENTIALS`, `MFA_REQUIRED`, `TOKEN_REUSED`, `EMAIL_TAKEN`, …

## Superficie principal

| Recurso | Endpoints |
|---------|-----------|
| Auth | `POST /auth/register · /auth/login · /auth/refresh · /auth/logout · /auth/verify-email · /auth/forgot-password · /auth/reset-password · /auth/mfa/{setup,enable,verify,disable}` · `GET /auth/google{,/callback}` · `GET/DELETE /auth/sessions` |
| Users | `GET/PATCH /users/me` · `GET /users/me/notifications` |
| Wallets | `GET /wallets/me` · `GET /wallets/me/ledger` · `POST /wallets/me/deposit` (demo) · `POST /wallets/me/withdraw` |
| Markets | `GET /markets` (filtros: `category, status, search, sort, page`) · `GET /markets/:slug` · `GET /markets/:id/{book,trades,candles,comments}` · `POST /markets/:id/comments` · `PUT/DELETE /markets/:id/favorite` |
| Orders | `POST /orders` · `GET /orders` · `DELETE /orders/:id` |
| Portfolio | `GET /portfolio` · `GET /portfolio/history` |
| Categories | `GET /categories` |
| Admin | `POST/PATCH /admin/markets` · `POST /admin/markets/:id/{open,suspend,close,resolve,cancel}` · CRUD `/admin/categories` · `GET /admin/users` · `PATCH /admin/users/:id/{role,status}` · `GET /admin/audit-logs` · `GET /admin/metrics` |
| Salud | `GET /health` (liveness) · `GET /health/ready` (readiness: BD + Redis) |

- Paginación: `page`/`pageSize` (máx 100) en catálogos; cursor (`before`) en feeds calientes (trades, ledger).
- Rate limits: global 300 req/min/IP; `/auth/*` 10 req/min/IP; `POST /orders` 60 req/min/usuario.

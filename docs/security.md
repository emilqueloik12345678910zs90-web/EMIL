# Seguridad

## Modelo de amenazas → controles

| Amenaza (OWASP) | Control implementado |
|-----------------|----------------------|
| A01 Broken Access Control | RBAC declarativo (`@Roles()` + `RolesGuard`); ownership checks en cada recurso (una orden sólo la cancela su dueño); rutas admin aisladas |
| A02 Cryptographic Failures | Argon2id (m=19456 KiB, t=2, p=1 — OWASP 2024); refresh tokens y tokens de email/reset **hasheados (SHA-256)** en BD; secreto TOTP cifrado AES-256-GCM con `ENCRYPTION_KEY`; JWT firmado con secreto ≥ 256 bits |
| A03 Injection | Prisma (consultas parametrizadas siempre); validación class-validator con `whitelist + forbidNonWhitelisted`; Zod en el frontend |
| A04 Insecure Design | Ledger append-only, resolución en dos pasos, límites de tamaño de payload, invariantes de dominio en el núcleo |
| A05 Security Misconfiguration | Helmet (CSP, HSTS, noSniff, frameguard → anti-clickjacking), CORS con origen explícito, cookies no usadas para tokens (sin CSRF de sesión), `X-Powered-By` off |
| A07 Auth Failures | Rate limiting global + estricto en `/auth/*` (Throttler; en memoria por réplica — storage Redis al pasar a multi-réplica); rotación de refresh con **detección de reutilización** vía Redis (revoca la sesión afectada); MFA TOTP con ventana ±1; enumeración de usuarios evitada (misma respuesta exista o no el email) |
| A08 Integrity Failures | Lockfile pinned, CI con `pnpm audit`, imágenes Docker multi-stage sin toolchain |
| A09 Logging Failures | `AuditLog` para toda acción sensible (login, cambio de rol, resolución de mercado, movimientos admin); logs estructurados JSON con requestId; sin secretos en logs |
| A10 SSRF | El servidor jamás hace fetch de URLs suministradas por usuarios; las imágenes de mercado son claves S3 subidas por admins |

## Sesiones y tokens

- **Access token**: JWT 15 min — `sub`, `role`, `sid` (id de sesión). Stateless salvo
  verificación de revocación de sesión en operaciones sensibles.
- **Refresh token**: 256 bits aleatorios, opaco, 30 días, hasheado en `Session`.
  En cada refresh: se emite uno nuevo y se invalida el anterior. Si llega un token ya
  rotado → la sesión se revoca (robo detectado) y se audita `SECURITY_ALERT`.
- **Revocación**: el usuario ve y cierra sesiones desde Ajustes; logout revoca la actual.

## MFA (TOTP)

1. `POST /auth/mfa/setup` → genera secreto, lo devuelve como `otpauth://` (QR en el cliente);
   se guarda **cifrado** y sin activar.
2. `POST /auth/mfa/enable` con un código válido → activa.
3. Login con MFA: credenciales correctas → `mfaToken` efímero (5 min, propósito único) →
   `POST /auth/mfa/verify` → tokens reales.
4. Desactivación requiere contraseña + código.

## Datos financieros

- Toda mutación de saldo pasa por `WalletsService.applyEntry` (validación de fondos, asiento,
  `balanceAfter`) dentro de la transacción del caso de uso.
- Reconciliación por wallet: `Σ availableDelta = available` y `Σ lockedDelta = locked`.
- Conservación global: `Σ depósitos − retiros = Σ balances + escrow (openInterest × 100¢) + comisiones`.
- Retiros atómicos contra el saldo disponible; el asiento `WITHDRAWAL` deja el punto de
  integración listo para un proveedor de pagos real (dos fases: cambiar a asiento de bloqueo
  + confirmación del proveedor).

## Backups y DR

- Postgres: WAL archiving + snapshots diarios (RPO ≤ 5 min, RTO ≤ 1 h en las tres nubes).
- El libro de órdenes no requiere backup (derivado).
- Runbook en `deployment.md`.

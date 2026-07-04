# ADR-0005 — JWT corto + refresh opaco rotativo con detección de reutilización

**Estado:** Aceptada · 2026-07

## Decisión
Access token JWT de 15 min (claims `sub`, `role`, `sid`). Refresh token opaco de 256 bits,
30 días, almacenado hasheado (SHA-256) en `Session`, **rotado en cada uso**. La llegada de un
refresh ya rotado se interpreta como robo: la sesión se revoca y se registra auditoría.
Tokens viajan en el body/headers (no cookies) → sin CSRF de sesión; el trade-off XSS se
mitiga con CSP estricta y almacenamiento en memoria + `sessionStorage` en el cliente.

## Consecuencias
- (+) Ventana de exposición mínima; revocación real por sesión.
- (−) Verificación de sesión en BD en el refresh (aceptable: 1 query indexada por rotación).

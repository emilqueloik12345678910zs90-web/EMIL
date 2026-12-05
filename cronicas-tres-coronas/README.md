# Crónicas de las Tres Coronas

RPG de fantasía medieval de mundo abierto en tercera persona para el **navegador del móvil**.
Hace trescientos años, Castelvar, Norhelm y Sylvaren sellaron al dragón Ignaroth bajo el Pico Ceniciento… y los
wyverns han vuelto.

**Jugar:** https://emilqueloik12345678910zs90-web.github.io/cronicas-tres-coronas/ (en horizontal).

## Estado

Entrega 0 · Cimientos: motor, contenido completo del prototipo como datos, simulación probada y una escena de prueba
con una cápsula que se mueve con el joystick. Ver `docs/entregas/00.md`.

## Para desarrolladores

```bash
npm ci
npm run dev                 # http://localhost:5173/cronicas-tres-coronas/
npm run typecheck && npm test && npm run validate-content
npm run build && npm run smoke && npm run e2e
```

Documentación: `SPEC.md` (decisiones), `CLAUDE.md` (reglas de sesión), `ENGINE_CONTRACT.md` (contrato del motor),
`docs/sistemas.md`, `docs/BIBLE.md`, `RUBRIC.md`, `docs/adr/`. El prototipo original está en `docs/prototipo/`.

## Licencias

Código del proyecto: licencia pendiente de decidir por Emil. Recursos de terceros:
ver `public/assets/LICENSES.md`.

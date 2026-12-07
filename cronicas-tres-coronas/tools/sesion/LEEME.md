# Herramientas de la sesión de Claude Code

Scripts que Claude usó durante el desarrollo y que no se ejecutan desde `npm`:

- `descargar-quaternius.cjs`: baja un pack de Quaternius (versión gratuita [Standard]) con Playwright.
  Uso: `node descargar-quaternius.cjs stylized-nature-megakit salida.zip` y descomprimir en `assets-raw/quaternius/`.
- `probar-html.cjs`: abre el HTML único sin servidor, espera al autotest y hace una captura.
  Uso: `TP=castelvar HORA=19 node probar-html.cjs paquete/cronicas-tres-coronas.html captura.png`.
- `respaldo.sh`: copia el proyecto al repo `emil` (carpeta `cronicas-tres-coronas/`), regenera `historial.bundle` y sube.
  Tiene rutas de la sesión de Claude: hay que adaptarlas.
- `reglas-subagentes.md`: reglas comunes que se daban a cada subagente (un agente por carpeta).

El método completo de trabajo está en `INICIO_CLAUDE_CODE.md` §8–§9 y en `CLAUDE.md`. Las «skills» de Claude
(threejs, rapier, partículas…) son guías de Claude y no van en el proyecto; las librerías que usan sí
(`package.json`), y las tuberías de recursos están en `tools/` (`heroes.ts`, `mundo-naturaleza.ts`, `mundo-edificios.ts`).

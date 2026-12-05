# CLAUDE.md — reglas para cada sesión

Crónicas de las Tres Coronas: RPG de mundo abierto en tercera persona para el navegador del móvil (Three.js + TS).
Director: **Emil**, juega solo desde un Samsung Galaxy S25 Ultra y no programa. Tú diseñas, programas, pruebas y
documentas. **Todo en español**: código, comentarios, documentación, commits y mensajes.

## Antes de tocar nada

1. Lee `SPEC.md` (decisiones de Emil), `ENGINE_CONTRACT.md` (reglas del motor) y la última `docs/entregas/NN.md`.
2. Si la tarea es visual, lee `docs/BIBLE.md` y `RUBRIC.md`.
3. Lee las skills de `.claude/skills/` que apliquen (threejs, rapier-physics-3d, particles-gpu-lifecycle,
   vfx-explosions-3d, webgpu-threejs-tsl, shader-dev, blender-characters).
4. `INICIO_CLAUDE_CODE.md` es el documento fundacional: no se borra; si choca con `SPEC.md`, manda `SPEC.md`.

## Decisiones fijas (SPEC.md §1)

- El reino humano y su capital se llaman **Castelvar** (antes «Valdoria»). El validador falla si aparece «Valdoria»
  en `src/content/`. El prototipo en `docs/prototipo/` no se toca.
- Arte base **KayKit** (CC0). Solo **horizontal** (en vertical, aviso de girar). Progresión **mixta**.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (`http://localhost:5173/cronicas-tres-coronas/`) |
| `npm run typecheck` | TypeScript estricto |
| `npm test` | Vitest (núcleo, contenido, simulación, misiones) |
| `npm run validate-content` | Ids rotos, referencias, diálogos sin salida, reglas de contenido |
| `npm run build` | Build de producción en `dist/` |
| `npm run smoke` | Build servida sin pantalla: 0 errores de consola, autotest, capturas en `docs/screenshots/` |
| `npm run e2e` | Playwright (necesita `npm run build` antes) |

Parámetros de URL: `?q=low|med|high`, `?systems=world,player,camera`, `?demo=1`, `?debug=1` (panel), `?seed=N`.
Panel de rendimiento: **F3** o botón «F3». Consola: `window.__dbg` (`estado()`, `tp`, `setTime`, `give`,
`startQuest`, `advance`, `talkTo`, `mover`, `soltar`, `calidad`).

## Arquitectura en una línea por carpeta

- `src/core/` bucle de paso fijo, reloj, bus de eventos tipado, registro de módulos, calidad, rng, parámetros.
- `src/content/` **datos** (todo el mundo del juego). Los sistemas solo leen de aquí, vía `src/content/index.ts`.
- `src/sim/` lógica pura (stats, progresión, combate, tiradas, efectos, misiones, horarios, rumores).
  **Nunca** importa `three` ni usa `window`/`document`/`Math.random` (lo comprueba una prueba).
- `src/render/`, `src/world/`, `src/actors/`, `src/ui/`, `src/debug/` capas con Three.js y DOM.
- `tools/` validador, smoke. `tests/unit/` Vitest, `tests/e2e/` Playwright.

## Reglas de trabajo

- **Nada está hecho sin evidencia**: salida de `typecheck`, `test`, `validate-content`, `smoke` y **mirar** las
  capturas (412 × 915 y 915 × 412). Un cambio visual lleva captura antes y después del mismo encuadre
  (`tp(0, 6)` + `setTime(10)` en el smoke).
- Contenido nuevo = datos en `src/content/` + `npm run validate-content` en verde. Nunca datos de juego en sistemas.
- Eventos nuevos: decláralos en `EventMap` (`src/core/events.ts`) y en la tabla de `ENGINE_CONTRACT.md`.
- Sin `new` por fotograma en rutas calientes: vectores temporales creados una vez, pools.
- Recursos: solo con licencia libre, anotados en `public/assets/LICENSES.md`. Nada de Mixamo/Tripo redistribuido.
- Commits pequeños y a menudo, en español, en la rama de trabajo. Al cerrar entrega, `docs/entregas/NN.md`.
- Si dos correcciones seguidas fallan, para y replantea.
- A Emil: preguntas cortas de opción múltiple con una recomendada; nunca le pidas leer código ni usar comandos.
  La sensación (movimiento, cámara, combate) solo la juzga él en el S25.

## Subagentes (desde la entrega 1)

Cada uno es dueño de **una carpeta**; no instala paquetes, no usa git, no ejecuta `npm run build`. Informa en
`docs/progress/<agente>.md` (Funciona, Recortado, Errores conocidos, Cómo probar, Peticiones de integración,
API pública, Capturas). La sesión principal escribe antes los tipos y eventos compartidos en `src/core/` y hace la
pasada de integración, la verificación y el commit.

## Presupuestos (móvil, calidad media)

30 fps estables · ≤ 300 llamadas en ciudad, ≤ 150 en campo · ≤ 500.000 triángulos · ≤ 25 personajes animados
cerca · descarga inicial < 30 MB · pixel ratio 1,5 (med) con escalones 1,0/0,9/0,8/0,7.

## Trampas conocidas

Querer todo Skyrim a la vez · calor del móvil a los 10–20 min · cambiar resolución sin escalones · mezclar estilos
de arte · dos agentes en el mismo archivo · «arreglado» sin captura ni prueba · recursos sin licencia.

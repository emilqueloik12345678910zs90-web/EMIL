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
`startQuest`, `advance`, `talkTo`, `mover`, `soltar`, `calidad`, `spawn`, `pulsar`, `clase`, `reaparecer`,
`autotest('combate'|'esquiva')`). `?clase=` elige héroe. `npm run assets` regenera los modelos KayKit.

## Arquitectura en una línea por carpeta

- `src/core/` bucle de paso fijo, reloj, bus de eventos tipado, registro de módulos, calidad, rng, parámetros.
- `src/content/` **datos** (todo el mundo del juego). Los sistemas solo leen de aquí, vía `src/content/index.ts`.
- `src/sim/` lógica pura (stats, progresión, combate, tiradas, efectos, misiones, horarios, rumores).
  **Nunca** importa `three` ni usa `window`/`document`/`Math.random` (lo comprueba una prueba).
- `src/render/` render, cielo, cámara (`camera.ts`: colisión, fijado, sacudida); `src/render/vfx/` efectos de combate
  (números, chispas, estela, ondas, proyectiles) con pools.
- `src/world/` terreno y obstáculos. `src/physics/` Rapier: terreno, colisionadores, controlador de personaje.
- `src/actors/` modelos KayKit: cargador, animador (estados → clips en `clips.ts`), armas en la mano.
- `src/combat/` héroe (`heroe.ts`), esqueletos (`enemigo.ts`) y el módulo que resuelve golpes (`combate.ts`).
  Las reglas (combo, esquiva, IA) viven en `src/sim/fighter.ts` y `src/sim/enemy-ai.ts`.
- `src/ui/` HUD, entrada (joystick + acciones), botones de combate, barras. `src/audio/` sonido sintetizado.
- `src/debug/` `__dbg`, panel F3, autotests. `bancos/` páginas sueltas de prueba por sistema (solo `npm run dev`).
- Ajustes de sensación (velocidades, ventanas, pausas, IA): `src/content/feel.ts`, sin tocar sistemas.
- `tools/` validador, smoke, `assets.ts` (recursos KayKit). `tests/unit/` Vitest, `tests/e2e/` Playwright.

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

## Estado actual (actualizar al cerrar cada entrega)

- **Entrega 0 · Cimientos:** hecha en local (motor, todo el contenido del prototipo como datos, simulación probada,
  escena de prueba). Puerta abierta: falta el repo `cronicas-tres-coronas` en GitHub y probar Pages en el S25.
- **Entrega 1 · Héroe jugable:** ✅ cerrada. Emil la jugó en el S25 con el HTML único (`npm run paquete`): fluido,
  movimiento/cámara/combate bien. Ajustes futuros de sensación: `src/content/feel.ts`.
- **Cómo prueba Emil:** mientras no haya repo + Pages, con `npm run paquete` (HTML único que abre sin servidor).
- **Entrega 1b · Personajes heroicos:** hecha en local con correcciones de cierre (`docs/entregas/01b.md`);
  **pendiente de que Emil la pruebe en el S25**. Héroes y **enemigos** Quaternius CC0 (7–8 cabezas): esqueletos con
  huesos generados por código (`tools/piezas-procedurales.ts`), bandido y orco; ningún modelo KayKit en el juego.
  Capas por clase, cámara más cerca, noche con luna y relleno (`src/render/sky.ts`). Enemigos: `ENEMIGOS` en
  `src/content/feel.ts`. Regenerar: `npm run assets:heroes [id…|animaciones|armas]` (packs en
  `assets-raw/quaternius/`, no van a git). Banco: `bancos/heroicos.html?fila=clases|razas|enemigos|par`.
- **Siguiente: entrega 2 · Mundo** (si Emil da el visto bueno a la 1b en el S25). Si existe el repo
  `cronicas-tres-coronas`, subir el historial (`historial.bundle` en la copia de seguridad).

## Contexto y registros

- No leas registros enteros: si un error se repite en bucle, mira solo las primeras ~15 líneas
  (`… 2>&1 | head -15`). Los scripts de prueba ya imprimen solo errores y un resumen.
- No abras binarios ni generados (ver `.claudeignore`): `.glb`, capturas, `dist/`, `package-lock.json`.
- Al cerrar una entrega, actualiza «Estado actual» para que una sesión nueva (o tras `/clear`) retome sin repreguntar.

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

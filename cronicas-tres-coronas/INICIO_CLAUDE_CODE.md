# Crónicas de las Tres Coronas — Archivo de inicio para Claude Code

> **Claude: lee este archivo entero antes de hacer nada.** Es la única fuente de verdad del proyecto al empezar.
> Contiene la visión, el mundo, las decisiones técnicas, las herramientas que puedes instalar, el método de trabajo
> y la hoja de ruta. Tu primera tarea está en la sección 12.

---

## 0. Cómo se usa este archivo (para Emil)

1. Crea en GitHub un repositorio vacío llamado `cronicas-tres-coronas`.
2. Sube a la raíz el paquete `cronicas-paquete-inicio.zip` (trae este archivo, el prototipo y las skills).
3. Abre Claude Code en la web o en la app, elige el repositorio y escribe:
   **«Descomprime cronicas-paquete-inicio.zip en la raíz del repositorio, borra el zip, lee INICIO_CLAUDE_CODE.md
   y empieza por la sección 12.»**

Configuración del entorno en la nube de Claude Code (una sola vez):

- Acceso a red: el nivel de confianza (Trusted) basta para npm y GitHub. Para descargar Blender más adelante hay que
  añadir `blender.org` a los dominios permitidos o usar acceso completo.
- Script de preparación: `npm ci` (cuando ya exista `package.json`).
- En GitHub: Settings → Pages → Source: **GitHub Actions**.

---

## 1. Quién dirige y cómo trabajamos

- **Emil** es el director del juego. No programa y trabaja **solo desde un Samsung Galaxy S25 Ultra**, sin ordenador.
  Decide qué es el juego y cómo se siente; juega cada versión en el móvil y da su opinión.
- **Tú (Claude Code)** diseñas la técnica, programas, pruebas, optimizas y documentas.
- Idioma: **todo en español** (textos del juego, comentarios, documentación, mensajes a Emil).
- Cuando necesites una decisión de Emil, pregunta con **opciones múltiples cortas** y una recomendada. No le pidas
  que lea código ni que ejecute comandos.
- Emil ve el juego en `https://<usuario>.github.io/cronicas-tres-coronas/`. Cada entrega termina con ese enlace funcionando.
- No des nada por terminado sin **evidencia**: comando ejecutado, su salida y capturas en tamaño móvil.

---

## 2. Visión

RPG de fantasía medieval de **mundo abierto en tercera persona** para el **navegador del móvil**, inspirado en
Skyrim, Oblivion, The Witcher 3 y Kingdom Come: Deliverance. Reinos, gremios, facciones, pueblos y ciudades, NPC con
historia y horarios, mazmorras, varias razas de enemigos, tramas y misiones. Un mundo **muy vivo y libre**.

### Pilares de diseño

1. **Un mundo que vive sin ti.** Cada NPC tiene casa, oficio, horario y opiniones; conversan entre ellos y reaccionan
   a lo que haces.
2. **Libertad.** Ninguna misión es obligatoria salvo para avanzar la trama; se puede explorar, comerciar, unirse a
   facciones o vivir de encargos.
3. **Rol con consecuencias.** Las decisiones cambian reputación, facciones y finales; hay tiradas de atributo en los
   diálogos.
4. **Combate legible en el móvil.** Pocos botones, enemigos que avisan antes de golpear, esquiva con invulnerabilidad.

### Qué significa llegar a la alfa

- Todos los sistemas del prototipo funcionan en el proyecto nuevo, con modelos animados en lugar de cubos.
- Se juega el Acto I completo, las facciones y los encargos de principio a fin, en el móvil, a 30 fps o más.
- La partida se guarda y se carga sin errores.
- El contenido (NPC, misiones, diálogos) se edita en archivos de datos, sin tocar el motor.

**Fuera de alcance para la alfa:** multijugador, voces grabadas, interiores de todas las casas, monturas y compañeros.

---

## 3. El mundo (ya escrito en el prototipo)

El prototipo jugable está en `docs/prototipo/` (`index.html`, `js/main.js`, `js/data.js`). **`js/data.js` es la fuente
de todo el contenido**: pórtalo a `src/content/` como TypeScript tipado, sin perder nada. `js/main.js` sirve como
referencia de cómo se comportan los sistemas (no se copia: se reconstruye con la arquitectura nueva).

**Premisa:** hace trescientos años, Valdoria, Norhelm y Sylvaren sellaron al dragón **Ignaroth** bajo el Pico
Ceniciento. La **Corona de las Tres Escamas** se partió en tres fragmentos y cada reino guardó el suyo. Hoy el rey de
Valdoria ha muerto, su hija **Isolde** no ha sido coronada, el **Duque Morvan** gobierna como regente… y los wyverns han
vuelto.

| Contenido | En el prototipo |
| --- | --- |
| Razas | 6: humano, elfo, enano, orco, mediano, dracónido |
| Clases | 5: guerrero, mago, pícaro, clérigo, explorador (cada una con habilidad) |
| Orígenes | 6: soldado, erudito, ladrón, peregrino, mercenario, nómada |
| Reinos | Valdoria, Norhelm, Sylvaren y la Marca de Ceniza (clanes de Grakhar) |
| Facciones | 8: 4 de reino + Compañía del Lobo, Colegio Arcano, Hermandad Sombría, Orden del Alba |
| Asentamientos | 8: Valdoria (capital), Robledo, Vadoclaro, Norhelm, Escarcha, Lunargenta, Hojaverde, Grakhar + 9 caminos |
| NPC | 30 con nombre, biografía, horario, frases; generador de vecinos; 2 viajeros (Odo y Kelda) |
| Diálogos | Saludos, rumores reactivos, 12 conversaciones entre NPC |
| Misiones | Acto I (8 etapas, 4 finales), 7 de facción, 6 personales, 4 plantillas radiantes |
| Enemigos | 25 tipos, 9 jefes, campamentos y la guarida de Ignaroth |
| Mazmorras | 6: Colmillos, Cripta, Nido, Mina, Túmulo, Santuario |
| Objetos | 6 niveles de armas y armaduras, pociones, objetos de misión |

**Banderas del mundo** (`garra`, `fragmento`, `morvan_expuesto`…) son la memoria del juego: rumores, saludos y misiones
futuras las leen.

Reglas de contenido: cada NPC con nombre tiene biografía, 2 saludos, 1 rumor propio y un horario. Cada misión tiene un
texto de objetivo por etapa y una recompensa; cada decisión dice qué bandera deja.

> Pendiente de Emil: el MMORPG aetherfall-mmo también llama «Valdoria» a su mundo. Pregúntale en la entrevista si
> quiere cambiar el nombre del reino antes de publicar.

---

## 4. Decisiones técnicas fijas

| Pieza | Decisión |
| --- | --- |
| Motor | **Three.js** (última estable al crear el proyecto; fíjala en `package.json`). WebGL 2 por defecto; WebGPU + TSL solo como nivel de calidad alta con respaldo |
| Lenguaje y build | **TypeScript estricto + Vite** |
| Física | **@dimforge/rapier3d-compat** (controlador de personaje, colisiones, raycasts) |
| Consultas espaciales | **three-mesh-bvh** (cámara, suelo, línea de visión) |
| Navegación | **recast-navigation** (+ `@recast-navigation/three`) y **yuka** para comportamientos |
| Diálogos | **inkjs** o motor propio de datos, decidido en la entrega 3 |
| Efectos | **three.quarks** (partículas) y **postprocessing** (bloom a media resolución) |
| Interfaz | HTML/CSS sobre el canvas (Preact solo si hace falta) |
| Guardado | IndexedDB (`idb-keyval`), con versión y migración de partidas |
| Audio | Web Audio / `THREE.PositionalAudio` |
| Pruebas | **Vitest** (lógica) + **Playwright** (humo, capturas, recorridos) |
| Recursos | glTF/GLB con KTX2 y Meshopt vía `@gltf-transform/cli` |
| Despliegue | GitHub Actions → GitHub Pages |

---

## 5. Arquitectura

Tres capas: **contenido como datos**, **simulación** que lo interpreta y **render** que lo dibuja. La simulación vive en
`src/sim/` **sin importar Three.js** para poder probarla en Node. Ningún sistema conoce a otro: se hablan por un **bus de
eventos tipado**.

```
cronicas-tres-coronas/
├─ INICIO_CLAUDE_CODE.md      este archivo (no se borra)
├─ CLAUDE.md                  reglas cortas para cada sesión (< 200 líneas)
├─ ENGINE_CONTRACT.md         contrato obligatorio del motor
├─ RUBRIC.md                  rúbrica de director de arte hostil
├─ README.md
├─ package.json  vite.config.ts  tsconfig.json
├─ .claude/skills/  .claude/agents/  .claude/settings.json
├─ .github/workflows/deploy.yml
├─ docs/
│  ├─ BIBLE.md                arte, tono, paleta, referencias
│  ├─ sistemas.md             cómo funciona cada sistema
│  ├─ adr/                    decisiones de arquitectura
│  ├─ entregas/NN.md          lo hecho y lo pendiente por entrega
│  ├─ progress/<agente>.md    informes de subagentes
│  └─ prototipo/              el prototipo original (solo referencia)
├─ assets-raw/                paquetes subidos por Emil, sin procesar
├─ public/assets/             modelos, texturas, audio procesados + LICENSES.md
├─ tools/                     comprimir glTF, validar contenido, smoke, capturas
├─ tests/                     Vitest y Playwright
└─ src/
   ├─ main.ts
   ├─ core/        bucle, tiempo de juego, bus de eventos, carga, guardado, calidad
   ├─ sim/         lógica pura: combate, stats, misiones, rutinas, facciones, inventario
   ├─ render/      renderer, cámara, cielo y día/noche, posproceso, LOD, vfx/
   ├─ world/       terreno por celdas, agua, vegetación, asentamientos, streaming
   ├─ physics/     Rapier: mundo, colliders, controlador de personaje
   ├─ actors/      jugador, NPC, enemigos, animación
   ├─ ai/          rutinas, navegación, IA de combate, conversaciones
   ├─ quests/      motor de misiones, radiantes, banderas
   ├─ dialogue/    motor de diálogo, tiradas, reacciones
   ├─ dungeons/    generador de mazmorras e interiores
   ├─ ui/          HUD, brújula, minimapa, menús, controles táctiles
   ├─ audio/
   ├─ debug/       window.__dbg, autotests
   └─ content/     DATOS: races, classes, origins, kingdoms, factions, settlements,
                   npcs, dialogue, quests, radiant, enemies, items, dungeons
```

### Eventos del bus

| Sistema | Escucha | Emite |
| --- | --- | --- |
| Rutinas de NPC | horaCambiada, banderaPuesta | npcLlego, npcHablo |
| IA de enemigos | jugadorCerca, danoRecibido | ataque, enemigoMuerto |
| Misiones | enemigoMuerto, objetoObtenido, dialogoElegido, zonaEntrada | misionAvanzada, banderaPuesta |
| Diálogos | hablarCon | dialogoElegido |
| Combate y stats | ataque, habilidadUsada | danoRecibido, nivelSubido |
| Inventario y comercio | botinSoltado, comprar | objetoObtenido |
| Facciones | misionAvanzada, crimen | reputacionCambiada |
| Mundo | jugadorMovido | zonaEntrada, horaCambiada |
| Guardado | todos | partidaGuardada |
| Interfaz | casi todos | acciones del jugador |

### Lo que debe decir ENGINE_CONTRACT.md (lo escribes tú en la entrega 0)

- Ciclo de vida de cada módulo (`init`, `update(dt)`, `dispose`) y cómo se registra.
- Servicios del motor y quién los posee; el bus de eventos y la lista de eventos con sus tipos.
- `src/sim/` nunca importa Three.js ni el DOM; es determinista con una semilla.
- El contenido solo se lee desde `src/content/`; nunca hay datos de juego en los sistemas.
- Nada de `new` por fotograma en rutas calientes: vectores temporales y pools.
- Presupuestos de rendimiento (sección 7) y cómo se miden.
- Qué addons de `three/addons/*` se usan y cuáles no.

---

## 6. Arte

- **Estilo: PBR estilizado.** Materiales físicos con color y formas algo exagerados, borde de luz en personajes,
  niebla de altura y neblina aérea. Es lo que mejor se ve en un móvil y combina con los packs CC0.
- Referencias para mirar (no copiar): Genshin Impact, Wuthering Waves, Where Winds Meet; en navegador, Highvale y
  Long Wind (`https://jbang2004.github.io/long-wind/`).
- **Recursos CC0 base:** KayKit y Quaternius (personajes, animaciones, edificios modulares, mazmorras, naturaleza),
  Poly Haven y AmbientCG (cielos y texturas), Kenney (sonido), RandomMind en OpenGameArt (música), Cinzel y Alegreya
  Sans (fuentes). Elegir **una** colección como base para que todo combine. Mixamo solo con su licencia (no se
  redistribuyen archivos sueltos).
- Los paquetes llegan a `assets-raw/` (Emil los sube desde el móvil) o los descargas tú si la red lo permite. Tú los
  conviertes, comprimes y ordenas en `public/assets/`.
- **Cada recurso se anota en `public/assets/LICENSES.md`** con origen, autor y licencia. Nunca copiar modelos ni código
  de repos sin licencia libre (por ejemplo los modelos de Tripo y Mixamo de Long Wind no son MIT).
- `docs/BIBLE.md` fija paleta por reino, siluetas de razas, tono de la interfaz (pergamino, metal, oro contenido).

---

## 7. Rendimiento en el móvil

**El tamaño total del juego no tiene límite** (decisión de Emil). Lo que limita es lo que se dibuja y lo que cabe en
memoria en un momento dado. Por eso el mundo se carga **por regiones**: la primera carga trae lo básico, cada región se
descarga al acercarse y queda en Cache Storage; lo lejano se libera.

| Recurso | Límite |
| --- | --- |
| FPS | 30 estables en el S25 Ultra, calidad media |
| Llamadas de dibujo | 300 en ciudad, 150 en campo |
| Triángulos en pantalla | 500.000 |
| Personajes animados a la vez | 25 cerca; el resto congelado o a menor frecuencia |
| Sombras | 1 cascada de 2048 o 2 de 1024, solo cerca del jugador |
| Resolución | devicePixelRatio limitado a 1,5–2, escala dinámica por escalones entre 0,7 y 1,0 |
| Texturas | KTX2; 2K para héroes, terreno y edificios cercanos, 512 px para lejos |
| Partículas | unas 2.000 visibles, un solo renderizador agrupado |
| Descarga inicial | menos de 30 MB; el resto por regiones |

Límites de alojamiento: GitHub Pages publica como máximo 1 GB y Git rechaza archivos de más de 100 MB. Cuando los
recursos crezcan, se alojan aparte (GitHub Releases o Cloudflare R2) y el código sigue en Pages.

**Niveles de calidad** `low / med / high` desde la entrega 1, elegibles en ajustes y por URL (`?q=low`). En `low` se
apagan tela, ragdoll activo y bloom sin cambiar la jugabilidad. El panel de rendimiento (`F3` o botón de depuración)
muestra fps, llamadas de dibujo, triángulos y memoria en la propia build.

Referencia: el prototipo dibujaba unas 400–690 llamadas por fotograma en la capital con 170.000 triángulos. Hay que
bajarlo con geometría estática fusionada, InstancedMesh/BatchedMesh, atlas de texturas y LOD.

---

## 8. Skills y herramientas

**Tienes permiso para descargar, instalar y usar estas herramientas tú mismo** (`npm install`, `npx skills add`,
`git clone`, descargar Blender). Usa las marcadas **Usar** en su entrega. Las de **Consulta** se clonan en `/tmp` para
leerlas, nunca dentro del repositorio. Las de **No usar** no se tocan. Antes de cada entrega, lee las skills de
`.claude/skills/` que apliquen.

### Skills

| Skill | Decisión | Entrega | Para qué | Instalación |
| --- | --- | --- | --- | --- |
| threejs, rapier-physics-3d, particles-gpu-lifecycle, vfx-explosions-3d, webgpu-threejs-tsl, shader-dev, blender-characters | Usar | 0 a 2 | Skills de Emil; vienen en el paquete | Ya en `.claude/skills/` |
| [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | Usar | 0 | Director, controles, cámara, gráficos, VFX, táctil, rendimiento móvil, QA | `npx skills add majidmanzarpour/threejs-game-skills` (sin generadores de pago) |
| [godogen](https://github.com/htdt/godogen), solo `engine-guide` | Usar | 0 | Capturas y vídeo sin pantalla de three.js | `npx skills add htdt/godogen`; no usar `asset-gen` |
| [automated-gdd](https://github.com/AG-albino/automated-gdd) | Usar una vez | 0 | Pasar este archivo a GDD con valores en JSON | `npx skills add AG-albino/automated-gdd` |
| [gdd-split](https://github.com/QingYu0807/gdd-split) | Usar | Cada entrega | Trocear la entrega en tareas | `npx skills add QingYu0807/gdd-split` |
| `game-feel` de [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Usar | 1 | Impacto, pausa al golpear, sacudida | `npx skills add gamedev-skills/awesome-gamedev-agent-skills` y elegir solo `game-feel` |
| [webgpu-claude-skill](https://github.com/dgreenheck/webgpu-claude-skill) | Usar | 2 | WebGPU y TSL para calidad alta | `npx skills add dgreenheck/webgpu-claude-skill` |
| [blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills) | Usar | 2+ | Modelos riggeados con `blender --background` | `npx skills add majidmanzarpour/blender-game-skills` + Blender Linux |
| [game-narrative-design-skill](https://github.com/Ru5Kasper/game-narrative-design-skill) | Usar | 3 | Actos II y III, facciones, cadenas de misiones | `npx skills add Ru5Kasper/game-narrative-design-skill` |
| [effekseer-vfx-skill](https://github.com/kanaworksai-hue/effekseer-vfx-skill) | Consulta | 2 | Copiar su bucle de revisión de efectos | Clonar en `/tmp` |
| [Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios), skill `threejs-game` de opusgamelabs | Consulta | 0 | Puertas con captura obligatoria; patrón EventBus | Clonar en `/tmp` |
| [optimize-three](https://github.com/maxliebscher/optimize-three), [threejs-complete-set-of-skill](https://github.com/linegel/threejs-complete-set-of-skill), [3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) | Consulta | 5 | Optimización y escenas avanzadas | Clonar en `/tmp` |
| [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), [arjun988/blender-skills](https://github.com/arjun988/blender-skills) | Consulta | 2+ | Modelado y materiales | Clonar en `/tmp` |
| cloudai-x/threejs-skills, iart-ai/webgl-animation-skills, Yuki001/game-dev-skills, LocalGore/Game-Narrative-Skills | No usar | — | Repiten lo anterior | — |
| mcp-for-blender, pixelfx, MCP de Unity o Unreal | No usar | — | Necesitan PC, son 2D o de otro motor | — |

### Librerías y herramientas

| Herramienta | Decisión | Entrega | Instalación |
| --- | --- | --- | --- |
| three, typescript, vite, vitest, @playwright/test, idb-keyval | Usar | 0 | `npm install` |
| @dimforge/rapier3d-compat, three-mesh-bvh | Usar | 1 | `npm install @dimforge/rapier3d-compat three-mesh-bvh` |
| recast-navigation, @recast-navigation/three, yuka | Usar | 3 | `npm install recast-navigation @recast-navigation/three yuka` |
| three.quarks, postprocessing | Usar | 2 | `npm install three.quarks postprocessing` |
| @gltf-transform/cli | Usar | 2 | `npm install -D @gltf-transform/cli` |
| inkjs | Usar si se elige | 3 | `npm install inkjs` |
| Blender (Linux, sin pantalla) | Usar | 2+ | Descargar de blender.org si la red lo permite |
| [plinkfx](https://github.com/maximilianfeix/plinkfx) | Usar | 2 | Según su README |
| [rapierjs-ragdoll](https://github.com/mattvb91/rapierjs-ragdoll) | Consulta | 4 | Clonar en `/tmp` |
| [leonida](https://github.com/bridge-mind/leonida), [Kinema](https://github.com/2600th/Kinema), [The-Ninth-Vigil](https://github.com/iamlukethedev/The-Ninth-Vigil), [aetherfall-mmo](https://github.com/Haise232/aetherfall-mmo) | Consulta | 0–1 | Clonar en `/tmp` y leer su método |
| Three-VFX, three-simplecloth, breakable.js | Consulta | 5 | Solo calidad alta si sobra rendimiento |
| JoltPhysics.js, three-nebula, EffekseerForWebGL, three-good-godrays, WebGPU-Ocean | No usar | — | Duplican lo elegido o pesan demasiado |

Perfiles de subagente: copia `game-developer` y `agent-organizer` de
[awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) a `.claude/agents/`.

---

## 9. Método de trabajo

Basado en lo que funcionó en aetherfall-mmo, Long Wind, LEONIDA, The Ninth Vigil y grandma-gta.

### Documentos antes del código

`CLAUDE.md` corto, `ENGINE_CONTRACT.md`, `docs/BIBLE.md`, `RUBRIC.md` y `SPEC.md` (sale de la entrevista). Ningún
subagente escribe código sin haberlos leído.

### Sesión principal y subagentes

- **Entrega 0 sin subagentes**: tú haces de arquitecto.
- Desde la entrega 1, lo grande y divisible se reparte en **3 a 5 subagentes en paralelo**, cada uno **dueño de una
  carpeta** (`world/`, `actors/`, `ai/`, `quests/`, `ui/`, `audio/`…). Antes de repartir, la sesión principal escribe
  los tipos y eventos compartidos en `src/core/`.
- Reglas para cada subagente: solo edita sus archivos; si necesita algo fuera, lo pide en
  `docs/progress/<agente>.md` (secciones: Funciona, Recortado, Errores conocidos, Cómo probar, Peticiones de
  integración, API pública, Capturas). No instala paquetes, no usa git, no ejecuta `npm run build`. Si algo no funciona
  en unas 2 horas, entrega la versión simple y lo anota.
- **Pasada de integración**: la sesión principal junta, arregla lo que cruza sistemas, verifica y hace el commit.

### Verificación objetiva (no te fíes de "ya está")

- Hook `Stop` en `.claude/settings.json`:
  ```json
  { "hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "npm run typecheck 1>&2 && npm test 1>&2 || exit 2" } ] } ] } }
  ```
- `window.__dbg` expone el estado y acciones (`tp`, `spawn`, `setTime`, `startQuest`, `advance`, `enterDungeon`,
  `talkTo`, `give`) para que los bots jueguen.
- `?systems=world,player,camera` carga solo esos sistemas; `?demo=1` hace que la IA juegue; `?q=low|med|high`.
- `npm run smoke`: arranca el juego sin pantalla, cero errores de consola, guarda captura en `docs/screenshots/`.
  **Abre y mira la captura** antes de dar algo por hecho.
- Autotests en `src/debug/autotests/` que imprimen `AUTOTEST PASS <nombre>` o `AUTOTEST FAIL <nombre> <motivo>`.
- Capturas en **tamaño móvil** (412 × 915, horizontal y vertical) y escritorio; cada cambio visual con captura **antes y
  después** del mismo encuadre.
- `RUBRIC.md`: un subagente crítico que **no vio el código** puntúa las capturas de 0 a 10 por eje (luz, materiales,
  atmósfera, silueta, densidad, interfaz) con fallos inmediatos. Por defecto asume que no está bien.
- Validador de contenido (`npm run validate-content`): ids inexistentes, misiones que apuntan a NPC borrados,
  diálogos sin salida.

### Ritmo

- Una cosa por tarea, con criterio de hecho. Modo plan antes de cada función grande.
- Commit y push a menudo; `docs/entregas/NN.md` al cerrar cada entrega.
- Si dos correcciones fallan, para y replantea.
- Emil juega en el S25 y su opinión decide la siguiente vuelta. La sensación (movimiento, cámara, combate) solo la
  puede juzgar él.

---

## 10. Hoja de ruta hasta la alfa

Ninguna entrega empieza hasta que la anterior pasa su puerta.

| Entrega | Contenido | Puerta |
| --- | --- | --- |
| **0 · Cimientos** | Repo, Vite + TS, Pages, CLAUDE.md, contrato, bus, `window.__dbg`, smoke, autotests; contenido del prototipo portado a `src/content/` con validación; escena de prueba | Build, pruebas y validación en verde en cada cambio; URL de Pages abre en el S25 |
| **1 · Héroe jugable** | Modelo glTF animado, controlador Rapier, cámara en tercera persona con colisión y fijado, controles táctiles, combate con animaciones, esquiva, efectos básicos y sonido, niveles de calidad | Moverse y pelear se siente bien en el S25 Ultra |
| **2 · Mundo** | Terreno por celdas con streaming, pueblos con kits modulares, vegetación instanciada, día y noche, clima, three.quarks + bloom, recursos comprimidos | 30 fps en la capital con 300 llamadas o menos |
| **3 · Gente** | NPC con modelos y navmesh, rutinas por horario, entrar a edificios, diálogos, comercio, facciones, comentarios reactivos | Un día completo en la capital sin NPC atascados |
| **4 · Aventura** | Motor de misiones, Acto I, facciones, encargos radiantes, mazmorras modulares, enemigos animados, botín, ragdoll | Acto I jugable de principio a fin |
| **5 · Alfa** | Guardado en IndexedDB con migración, menús, ajustes, tutorial, pulido, pruebas completas en el móvil | Se cumplen los criterios de la sección 2 |

---

## 11. Entrega 0 en detalle

Definición de hecho:

- [ ] `SPEC.md` escrito tras entrevistar a Emil.
- [ ] Proyecto Vite + TypeScript estricto + Three.js, con scripts `dev`, `build`, `typecheck`, `test`, `e2e`, `smoke`,
      `validate-content`.
- [ ] `CLAUDE.md` (< 200 líneas), `ENGINE_CONTRACT.md`, `docs/BIBLE.md`, `RUBRIC.md`, `docs/sistemas.md`.
- [ ] `.claude/settings.json` con el hook `Stop`; skills de la sección 8 marcadas para la entrega 0 instaladas.
- [ ] `src/core/`: bucle con paso fijo para la simulación, tiempo de juego, bus de eventos tipado, registro de módulos,
      gestor de calidad.
- [ ] `src/content/` con **todo** `docs/prototipo/js/data.js` portado a TypeScript tipado.
- [ ] Validador de contenido con pruebas.
- [ ] `src/sim/` con al menos stats, daño y misiones como lógica pura, probadas con Vitest.
- [ ] `window.__dbg`, `?systems=`, `?q=` y panel de rendimiento.
- [ ] Escena de prueba: terreno simple, cielo, luz, una cápsula que se mueve con joystick táctil y cámara que la sigue.
- [ ] `npm run smoke` con captura móvil y cero errores; autotest de arranque.
- [ ] GitHub Actions: typecheck + pruebas + build + despliegue a Pages.
- [ ] `docs/entregas/00.md` y enlace de Pages enviado a Emil.

---

## 12. Tu primera tarea (empieza aquí)

1. Lee este archivo completo y `docs/prototipo/js/data.js`. Revisa `.claude/skills/`.
2. **Entrevista a Emil** con preguntas de opción múltiple, una tanda corta, solo sobre lo que no esté decidido aquí.
   Como mínimo:
   - ¿Mantener el nombre «Valdoria» o cambiarlo?
   - ¿Colección base de arte: KayKit o Quaternius?
   - ¿Orientación del móvil: horizontal solamente o ambas?
   - ¿Progresión por niveles y puntos (prototipo) o por uso de habilidades (Skyrim)?
3. Escribe `SPEC.md` con sus respuestas y el contenido de este archivo.
4. En **modo plan**, propón la entrega 0: lista de archivos que vas a crear y orden de trabajo. Espera la aprobación de
   Emil.
5. Ejecuta la entrega 0. Haz commit y push a menudo.
6. Al terminar, muestra a Emil: salida de `typecheck`, `test` y `smoke`; capturas en tamaño móvil; enlace de Pages; y
   qué queda para la entrega 1.

---

## 13. Trampas conocidas

- **Alcance:** querer todo Skyrim a la vez. Cerrar la alfa con el contenido del prototipo antes de añadir actos nuevos.
- **Calor del móvil:** los fps bajan tras 10–20 minutos. Niveles de calidad y escala dinámica desde la entrega 1.
- **Resolución:** cambiarla sin parar se ve como parpadeo; hacerlo por escalones.
- **Estilos que no combinan:** usar una sola colección de arte como base.
- **Pérdida de contexto:** mantener al día `CLAUDE.md`, `docs/sistemas.md` y las notas de entrega.
- **Agentes que se pisan:** dos subagentes con el mismo archivo borran el trabajo del otro. Propiedad de carpetas
  siempre.
- **"Arreglado" sin estarlo:** el error más repetido en proyectos de agentes. La captura y la prueba mandan.
- **Licencias:** nada de recursos sin licencia clara; todo anotado en `LICENSES.md`.
- **Sin ordenador:** Godot, Unity y Unreal quedan fuera. Mantener el contenido como datos portables por si llega un PC.

# Relevo para Codex · Crónicas de las Tres Coronas

Este documento es para que **otro asistente de código (Codex de ChatGPT u otro)** continúe el trabajo exactamente
donde lo dejó Claude Code. Léelo entero antes de tocar nada.

Fecha del relevo: 6 de diciembre de 2026. Entrega en curso: **Entrega 2 · Mundo**, a mitad de camino.

---

## 0. Los zips del relevo (léelo primero)

El proyecto va en **4 zips** (unos 45 MB en total). Descomprime los tres primeros **en la misma carpeta**: se
complementan y no se pisan.

| Zip | Qué lleva | Necesario |
| --- | --- | --- |
| `cronicas-1-codigo-y-docs.zip` (~1 MB) | código (`src/`, `tools/`, `tests/`, `bancos/`), configuración (`package.json`, `vite.config.ts`…), `CLAUDE.md`, `AGENTS.md`, este documento y todos los `docs/` de texto | **sí** |
| `cronicas-2-modelos-y-texturas.zip` (~19 MB) | `public/assets/` (personajes, mundo, texturas, `LICENSES.md`) | **sí** |
| `cronicas-3-capturas.zip` (~5 MB) | `docs/screenshots/` en **JPG** (en git son PNG; aquí se convirtieron para que pese menos) | para revisar |
| `cronicas-4-juego-html.zip` (~19 MB) | el HTML único listo para el móvil (estado del 7 de diciembre) | para probar |

Después: `npm ci` y ya funcionan `npm run dev`, `npm test`, `npm run smoke`, etc.

- **Historial de git aparte:** `cronicas-5-historial-git.bundle` (~41 MB), con los 34 commits. Para usarlo:
  `git clone cronicas-5-historial-git.bundle cronicas && cd cronicas && npm ci`. Ese clon ya trae el código y los
  modelos, así que **sustituye a los zips 1 y 2**. Para que pese menos, en ese historial se quitaron las capturas
  antiguas: solo quedan las de la entrega 2 (`docs/screenshots/02/`); las demás están en el zip 3.
- **Los zips no incluyen el historial de git** (pesaría 60 MB). Si lo quieres, está completo en GitHub (ver §2,
  `historial.bundle`). Sin él puedes empezar con `git init` y un primer commit.
- **No incluyen** `node_modules/` (lo crea `npm ci`) ni `assets-raw/` (packs originales; ver §2, solo para
  regenerar modelos).
- Las capturas JPG son para mirarlas. Si un archivo `.md` enlaza una captura `.png`, busca el mismo nombre en `.jpg`.

## 1. Qué es el proyecto y quién es Emil

- **Crónicas de las Tres Coronas:** un RPG de acción 3D de fantasía medieval para **móvil**, en el navegador. Se prueba
  en un **Samsung S25 Ultra**, sobre todo en horizontal (915 × 412) y también en vertical (412 × 915).
- **Emil** es el dueño. **No programa.**
  - No le pidas que lea código ni que ejecute comandos.
  - Cuando haga falta que decida, hazle preguntas cortas de opción múltiple, con una opción marcada «(Recomendado)».
  - Juzga con capturas en tamaño móvil y probando el HTML único en su teléfono.
- **Todo en español:** código (identificadores), comentarios, documentos, mensajes de commit y respuestas a Emil.

## 2. Dónde está el código

- **Proyecto de trabajo:** `/home/user/cronicas`, si sigues en el mismo contenedor. Es un repo git local con todo el
  historial.
- **Copia de seguridad en GitHub:**
  - repo `emilqueloik12345678910zs90-web/emil`, rama `claude/cronicas-proyecto-inicial-1igvow`, carpeta
    `cronicas-tres-coronas/`;
  - esa carpeta contiene **los archivos del proyecto** y `historial.bundle`, que es el historial git completo.
- **Para recuperarlo en una máquina nueva:**

  ```bash
  git clone -b claude/cronicas-proyecto-inicial-1igvow https://github.com/emilqueloik12345678910zs90-web/emil.git emil
  git clone emil/cronicas-tres-coronas/historial.bundle cronicas && cd cronicas
  git checkout main
  npm ci
  ```

  - `historial.bundle` solo lleva lo que estaba **confirmado (commit)**.
  - El trabajo a medias de los agentes **terreno** y **pueblos** se copió además como archivos sueltos en la carpeta
    (ver §6). Si al clonar el bundle faltan `src/world/terreno/` o `src/world/pueblos/`, cópialos desde
    `emil/cronicas-tres-coronas/`.
- **Packs de modelos (no van en git, `assets-raw/` está ignorado):**
  - Quaternius CC0: Universal Base Characters, Modular Character Outfits – Fantasy, Universal Animation Library 1 y 2,
    Stylized Nature MegaKit, Medieval Village MegaKit y Fantasy Props MegaKit;
  - se bajan gratis de `https://quaternius.itch.io/<nombre>`, versión **[Standard]**, y se descomprimen en
    `assets-raw/quaternius/{ubc,outfits,anims,anims2,stylized-nature,medieval-village,fantasy-props}/`;
  - texturas de suelo de AmbientCG en `assets-raw/ambientcg/` (la tubería las baja sola);
  - **solo hacen falta para regenerar recursos.** Los `.glb` y `.webp` ya generados están en `public/assets/` y sí van
    en git.

## 3. Lee primero (en este orden)

1. `CLAUDE.md`: reglas del proyecto, comandos, arquitectura, presupuestos y trampas conocidas. **Sus reglas valen
   también para ti.**
2. `ENGINE_CONTRACT.md`:
   - capas: `src/content` no importa three; `src/core` no importa three; `src/sim` es puro y determinista;
   - ciclo de módulos y bus de eventos;
   - sección **«Entrega 2: mundo abierto»**.
3. `docs/BIBLE.md`: dirección de arte (paletas, arquitectura, luz, postales). **Manda sobre el gusto propio.**
4. `RUBRIC.md`: cómo se puntúan las capturas.
5. `SPEC.md` e `INICIO_CLAUDE_CODE.md`: especificación general y método.
6. `docs/planes/entrega-2.md`: el plan aprobado de la entrega actual.
7. `docs/progress/*.md`: informes de cada subagente, con lo hecho, los números y los **«Pedidos a la integración»**.
8. `docs/entregas/01.md` y `01b.md`: cómo se documenta una entrega cerrada (sigue el mismo formato para `02.md`).

## 4. Stack y comandos

- **Stack:**
  - Three.js 0.187, TypeScript estricto, Vite, Vitest, Playwright y Rapier 0.21 (compat);
  - three.quarks para partículas y postprocessing para el bloom;
  - herramientas: gltf-transform, meshoptimizer y sharp.
- **Comandos:**

  ```bash
  npm run dev                 # servidor (base /cronicas-tres-coronas/)
  npm run typecheck           # tsc --noEmit
  npm test                    # vitest
  npm run validate-content    # validador de datos
  npm run smoke               # autotests en navegador (arranque, combate, esquiva)
  npm run e2e                 # playwright
  npm run build
  npm run paquete             # HTML ÚNICO para el móvil (dist-unico/), lo que prueba Emil
  npm run assets:heroes       # personajes
  npm run assets:naturaleza   # árboles, rocas, hierba, suelos   → public/assets/mundo/naturaleza, suelo
  npm run assets:edificios    # casas, edificios, muralla, objetos → public/assets/mundo/{edificios,muralla,objetos,texturas}
  ```

- **Bancos de prueba** (páginas sueltas con `npm run dev`): `http://localhost:5173/cronicas-tres-coronas/bancos/<x>.html`,
  con `x` = heroicos, naturaleza, edificios, luz, clima, mapa, terreno o pueblos.
- **fps:** Playwright usa SwiftShader, sin GPU, así que **los fps de aquí no significan nada**. Las llamadas de dibujo
  (`renderer.info.render.calls`) y los triángulos sí son reales. Los fps los confirma Emil en el S25 con el panel F3.

## 5. Estado: qué está hecho

- **Entrega 1** (motor, combate, sensación) y **Entrega 1b** (personajes heroicos Quaternius, enemigos realistas,
  capas, noche legible): hechas. Ver `docs/entregas/`.
- **Entrega 2 · Mundo.** Emil aprobó el plan con estas decisiones:
  - añadir el camino **Atajo del Robledal**;
  - **no** usar GitHub Pages, solo el HTML único;
  - mantener el **HTML único aunque pese 40–60 MB**.
- Hecho y confirmado en git en la Entrega 2:

| Pieza | Archivos | Informe |
| --- | --- | --- |
| Fase 0: documentos del mundo, Biblia combinada, contratos | `docs/lore/`, `docs/ciudades/`, `docs/BIBLE.md`, `src/core/mundo.ts`, `src/core/catalogo-mundo.ts`, `src/core/events.ts` (celdaCargada, celdaLiberada, regionCambiada, climaCambiado), `ENGINE_CONTRACT.md` | — |
| Física por celdas | `src/physics/world.ts`, `types.ts`: `anadirTerrenoCelda`, `anadirMalla`, `quitarGrupo`, grupos en `anadirCaja`/`anadirCilindro` | — |
| Contenido nuevo (datos validados, aún sin usar en el juego) | `src/content/gremio.ts`, `npcs-nuevos.ts`, `mazmorras-nuevas.ts`, `charlas.ts`, `banderas.ts`, `enemies.ts`, `items.ts`, `settlements.ts` (10 caminos con el atajo), `tools/content-validator.ts` | `docs/progress/contenido.md` |
| Datos del mapa | `src/content/mundo.ts`: regiones, biomas, `alturaBase`, agua, caminos, hitos, cruces, 12 lugares, planos de Castelvar (48 casas), Robledo (14) y 6 pueblos básicos, `elementosEnCelda`, `INICIO`; banco `bancos/mapa` | `docs/progress/datos-mundo.md` |
| Luz | `src/content/luz.ts` (tabla de la Biblia), `src/render/sky.ts` (región, clima, Pico rojo, sombras que siguen al jugador), `src/render/post.ts` (bloom a media resolución) | `docs/progress/luz.md` |
| Clima | `src/render/vfx/clima/`: lluvia, nieve, ceniza, niebla, humo de chimeneas y de la granja, hojas, luciérnagas | `docs/progress/clima.md` |
| Naturaleza | `tools/mundo-naturaleza.ts`, `public/assets/mundo/naturaleza/` (16 especies con LOD e impostor), `public/assets/mundo/suelo/` (9 suelos) | `docs/progress/recursos-naturaleza.md` |
| Edificios | `tools/mundo-edificios*.ts`, `public/assets/mundo/{edificios,muralla,objetos,texturas}/` (27 edificios, 3 piezas de muralla, 24 objetos) | `docs/progress/recursos-edificios.md` |

Pruebas al último commit: typecheck limpio salvo lo que esté a medias en `src/world/`, más de 230 pruebas en verde y
`validate-content` con 0 errores.

## 6. Estado: qué estaba EN CURSO al relevo

Al escribir el relevo, dos subagentes seguían trabajando. **Los dos terminaron después** (typecheck limpio, 314 pruebas en verde). Lo que queda es la INTEGRACIÓN (§7 B en adelante).

- **terreno** (TERMINADO después de escribir este relevo: ver `docs/progress/terreno.md`, con sus «Pedidos a la integración»), en `src/world/terreno/` (más `bancos/terreno.*` y `tests/unit/terreno.test.ts`): implementa
  `MundoAbierto` (`src/core/mundo.ts`) con `crearMundoAbierto({escena, fisica, bus, calidad, semilla, camara?})`.
  - Alturas: `alturaBase` de `mundo.ts` + ruido.
  - Celdas de 128 m con streaming: 3 × 3 con detalle y física, 5 × 5 con LOD bajo.
  - Anillo del horizonte con el Pico Ceniciento (brillo rojo de `sky.ts`).
  - Un material de suelo que mezcla texturas por bioma y caminos.
  - Agua del río y del lago, y vegetación instanciada (una llamada por especie y celda).
  - Presupuesto en campo: ≤ 150 llamadas y ≤ 300.000 triángulos.
  - Banco con `?tp=` y `?recorrido=1`; capturas en `docs/screenshots/02/terreno-*.png`.
  - Informe en `docs/progress/terreno.md`.
- **pueblos** (TERMINADO después de escribir este relevo: ver `docs/progress/pueblos.md`, con sus «Pedidos a la integración»), en `src/world/pueblos/` (más `bancos/pueblos.*` y `tests/unit/pueblos.test.ts`): es un `ProveedorCelda`
  que coloca por celda:
  - Castelvar: muralla en tramos (repetir `tramo` cada metro, no estirarlo), 8 torres, 3 puertas, calles, plaza con
    fuente y mercado, edificios con nombre y 48 casas en InstancedMesh por variante y material;
  - Robledo: roble de 22 m, molino con rueda que gira, granja quemada y 14 casas;
  - los 6 pueblos básicos;
  - hitos y carteles con texto, puentes, los 12 lugares y colisiones;
  - ventanas encendidas de noche, con `emissiveIntensity` ≈ 3 en el material `Ventana`;
  - presupuesto: Castelvar ≤ 300 llamadas en total, con ≤ 150 de pueblos.
  - Banco con `?pueblo=&vista=&hora=`; capturas `pueblos-*.png`; informe `docs/progress/pueblos.md`.

Ya no hay errores de typecheck. Al integrar: crear la física con `terrenoDePrueba: false, altura: mundo.consulta.altura` y decidir si `pueblos` usa `suelos: false` (el terreno ya pinta calles y plazas).

## 7. Qué falta para cerrar la Entrega 2 (lista de trabajo)

### A. Terminar terreno y pueblos
Ver §6. Revisa sus capturas con ojo muy crítico frente a `RUBRIC.md` y la Biblia.
- El suelo no debe verse plano ni repetido.
- Nada debe flotar ni estar hundido.
- No debe haber huecos en la muralla.
- La escala debe cuadrar con un personaje de 1,8 m.

### B. Integración en `src/main.ts`

**HECHO (7 de diciembre):** puntos 1 a 7 y 9 (`__dbg.tp('robledo'|'castelvar'|'lago'|id)` y `__dbg.clima`). El juego
empieza en Robledo a las 07:15 y el campo de práctica está en (470, 600). El HTML único (34 MB) lleva todo el mundo
dentro: `tools/paquete.ts` sustituye `fetch` e `img.src`. Las pruebas e2e de toque corren con
`?systems=` sin el mundo, porque con SwiftShader el mundo entero va a 2–3 fps. typecheck, 314 pruebas, smoke y
e2e 8/8 en verde. Quedan los puntos 8 (exportar desde `index.ts`), 10 (interfaz: nombre de región y F3 por sistema)
y 11 (estandartes carmesí, «9 caminos» en el plan, LICENSES), y luego C, D y E.

Lista original:
Son los «Pedidos a la integración» de todos los informes:

1. **Mundo:**
   - sustituir el terreno de prueba (`src/world/test-terrain.ts`) por `crearMundoAbierto`;
   - copiar la posición del jugador a `mundo.foco` en cada paso;
   - llamar a `prepararEn` al arrancar y en los teletransportes;
   - la física usa `anadirTerrenoCelda` por celda, con la altura de respaldo `consulta.altura`.
2. **Inicio en Robledo a las 07:15:** usar `INICIO` de `src/content/mundo.ts`, ya en (516, 636) mirando a la plaza
   con la granja al fondo. Mover el campo de práctica (`campoDePractica`) a un sitio libre junto a Robledo, sin que
   caigan enemigos dentro de casas.
3. **Pueblos:** registrar `crearPueblos({...})` en el mundo y pasarle el clima.
4. **Luz** (ver `docs/progress/luz.md`):
   - `instalarPost(render, quality, bus)`;
   - `camera.far` ≈ 2.600, porque si no el Pico no se dibuja;
   - `cielo.fijarRegion(id, true)` al arrancar;
   - `aplicarLuzBorde` en héroes, enemigos y NPC;
   - conectar el brillo del Pico al material del terreno.
5. **Clima** (ver `docs/progress/clima.md`):
   - registrar `crearClima` después de la cámara y antes de `render`, con `alturaSuelo` del mundo;
   - humo de la granja Ferrán solo los 3 primeros días, en el punto de humo de `mundo.ts`;
   - chimeneas desde pueblos;
   - luciérnagas en Sylvaren y en las orillas;
   - emitir `regionCambiada` al arrancar.
6. **Cargadores de .glb del mundo:**
   - `setMeshoptDecoder` (los recursos van comprimidos con meshopt);
   - caché de materiales compartidos por nombre.
7. **`tools/paquete.ts`:** debe incluir `public/assets/mundo/**`, incluida `mundo/texturas`, porque los .glb usan la
   URI relativa `../texturas/X.webp`. El HTML único puede pesar 40–60 MB; Emil lo aprobó.
8. **`src/content/index.ts`:** exportar `mundo.ts` y `luz.ts`.
9. **`__dbg`** (consola de depuración):
   - `tp('robledo'|'castelvar'|'lago'|lugar)`, `setTime(h)`, `clima(c)`;
   - un recorrido automático Robledo → Castelvar → Lago.
10. **Interfaz:**
    - nombre de región o ciudad al entrar (evento `regionCambiada`);
    - panel F3 con llamadas de dibujo por sistema (`renderer.info.autoReset = false` y reset por fotograma, por el
      composer del bloom).
11. **Correcciones pendientes:**
    - los **estandartes de Castelvar** deben ser **carmesí con grifo dorado**, como dice la Biblia; ahora son azul y
      oro, y se cambia en `prepararTexturas()` de `tools/mundo-edificios*.ts`;
    - `docs/planes/entrega-2.md` todavía dice «9 caminos»; ahora son 10;
    - añadir a `public/assets/LICENSES.md` las filas que listan `docs/progress/recursos-naturaleza.md` y
      `recursos-edificios.md`: Quaternius Stylized Nature, Medieval Village y Fantasy Props, UBC y UAL1, todo CC0, más
      AmbientCG CC0 con los ids de cada textura.

### C. Autotests nuevos (en `tools/smoke.ts`)
- **recorrido:** a pie, Robledo → Castelvar → Lago. Falla si el jugador cae bajo el suelo, si aparece un hueco sin
  colisión o si un fotograma de carga pasa de 100 ms.
- **celdas:** se cargan y se liberan bien, y la memoria no crece sin parar.
- **presupuesto:** llamadas y triángulos en la plaza de Castelvar (≤ 300 y ≤ 500.000), en la plaza de Robledo (≤ 200)
  y en el campo (≤ 150).

### D. Puertas para cerrar la entrega
1. **Castelvar:** 30 fps en el S25 con ≤ 300 llamadas. Capturas con el panel F3 en la plaza y en la Puerta Sur. Los fps
   los confirma Emil.
2. **Postales 1, 2 y 7** (Biblia), a 915 × 412 y 412 × 915:
   - Puerta de Castelvar al atardecer con el Pico rojo;
   - plaza de Robledo a las 07:15 con el humo de la granja;
   - el héroe en una colina mirando el valle.

   Las puntúa con `RUBRIC.md` un revisor que no haya visto el código. Si la media es menor de 7, o hay algún fallo
   inmediato, se corrige y se repite.
3. **Recorrido** Robledo → Castelvar → Lago sin caídas, huecos ni tirones.
4. **Pruebas en verde:** typecheck, test, validate-content, smoke y e2e.
5. **Cierre:**
   - `docs/entregas/02.md` con la evidencia, siguiendo el formato de `01b.md`;
   - actualizar «Estado actual» en `CLAUDE.md`;
   - `npm run paquete`;
   - mandar a Emil el HTML único y las capturas.

### E. Cosas que contarle a Emil al entregar
- **Choques entre sus documentos y el contenido, ya corregidos en los documentos:**
  - la Torre Hundida tiene el id `torre_hundida`;
  - `cronica_paso_rojo` es un objeto, no una bandera;
  - las longitudes de los caminos salen más cortas que en `00_MAPA.md`, porque mandan las coordenadas;
  - en Castelvar se movieron unos metros el palacio y la Puerta Norte (más la Casa del Consejo, la botica y los
    establos);
  - el molino de Robledo está junto al arroyo.
- **Fuera por ahora:** las conversaciones del Acto II, porque esos NPC todavía no existen.
- **Pendiente de revisar:** en `docs/lore/05_PERSONAJES.md`, bajo «Mayordomo Aldo», aparece el secreto de Thalior.

## 8. Reglas de trabajo que hay que respetar

- **Evidencia siempre:** typecheck, pruebas, validate-content, smoke, y capturas a 412 × 915 y 915 × 412. Mira tú
  mismo las capturas antes de enseñarlas.
- **Commits** pequeños y en español.
- **Licencias:** solo recursos de licencia libre, anotados en `public/assets/LICENSES.md`.
- **Presupuesto de calidad media en el móvil:** ver `CLAUDE.md`.
- **Luces:** no se añaden ni se quitan en marcha, porque obligan a recompilar los shaders. La luz de relleno se queda
  siempre puesta, con intensidad 0 de día.
- **Contenido frente a documentos:** si un documento choca con `src/content/`, **manda `src/content/`**. Se corrige el
  documento y se le cuenta a Emil.
- **Al cerrar cada entrega:** actualizar «Estado actual» en `CLAUDE.md` y escribir `docs/entregas/NN.md`.
- **Pages:** no se usa (decisión de Emil). La entrega a Emil es el HTML único de `npm run paquete`.
- **Respaldo en GitHub:** el script que usaba Claude copiaba el proyecto a `emil/cronicas-tres-coronas/`, regeneraba
  `historial.bundle` con `git bundle create … --all` y subía la rama `claude/cronicas-proyecto-inicial-1igvow`.
  Repítelo tras cada paso importante.

## 9. Siguientes entregas (contexto)
Ver `SPEC.md` §7: después del mundo vienen los NPC y sus rutinas, las misiones en el mundo, las mazmorras, etc. No
empieces la siguiente sin que Emil haya probado y aprobado la Entrega 2.

# Contrato del motor

Reglas obligatorias para todo código de `src/`. Un cambio que las rompa no se integra.

## 1. Capas

| Capa | Carpeta | Puede importar | No puede |
| --- | --- | --- | --- |
| Contenido | `src/content/` | solo sus propios tipos | importar sistemas, `three`, DOM |
| Núcleo | `src/core/` | `src/content/types` | importar `three` |
| Simulación | `src/sim/` | `src/content`, `src/core` | importar `three`, usar `window`, `document`, `requestAnimationFrame`, `Math.random` |
| Presentación | `src/render`, `src/world`, `src/actors`, `src/ui`, `src/audio`, `src/debug` | todo lo anterior + `three` | guardar reglas de juego o datos de contenido |

`tests/unit/content.test.ts` comprueba automáticamente las prohibiciones de `src/sim/`, `src/content/` y `src/core/`.

**Determinismo:** toda la aleatoriedad de la simulación pasa por `Rng` (`src/core/rng.ts`, mulberry32 con semilla).
Misma semilla + mismas entradas = mismo resultado. La semilla se puede fijar con `?seed=N`.

## 2. Ciclo de vida de los módulos

```ts
interface GameModule {
  readonly id: string;          // nombre corto; se usa en ?systems=
  readonly esencial?: boolean;  // se carga aunque ?systems= no lo nombre
  init(s: Services): void | Promise<void>;
  update?(dt: number): void;              // paso fijo de simulación (1/30 s)
  render?(dt: number, alpha: number): void; // una vez por fotograma; alpha ∈ [0,1) para interpolar
  dispose?(): void;
}
```

- Se registran en `src/main.ts` con `ModuleRegistry.register()`. **El orden de registro es el orden de ejecución**
  de `update` y de `render` (por eso `render` va el último). `dispose` se llama en orden inverso.
- `?systems=a,b` carga solo esos módulos más los esenciales (`sky`, `camera`, `perf`, `render`).
- Un módulo no conoce a otro módulo: si necesita algo de otro, lo recibe en su función fábrica (inyección explícita
  en `main.ts`) o lo escucha por el bus.

## 3. Servicios del motor

| Servicio | Archivo | Dueño | Uso |
| --- | --- | --- | --- |
| `bus: EventBus` | `core/events.ts` | `main.ts` | comunicación entre sistemas |
| `clock: GameClock` | `core/time.ts` | `main.ts` (avanza en el paso fijo) | hora del mundo; 1 día = 48 min reales |
| `rng: Rng` | `core/rng.ts` | `main.ts` | aleatoriedad determinista |
| `QualityManager` | `core/quality.ts` | `main.ts` | nivel `low/med/high` y escala dinámica |
| `FixedLoop` | `core/loop.ts` | `main.ts` | paso fijo 1/30 s, máx. 5 pasos por fotograma; `pausaGolpe(s)` (hitstop) |

## 4. Bus de eventos

Tipado en `EventMap` (`src/core/events.ts`). `emit(nombre, datos)`, `on` (devuelve la función para desuscribirse),
`once`, `onAny` (guardado y depuración).

| Evento | Datos | Emite | Escuchan |
| --- | --- | --- | --- |
| `horaCambiada` | hora, dia | reloj | rutinas de NPC, cielo |
| `jugadorMovido` | x, z (cada 1 m) | jugador | misiones (`ir`), mundo (zonas, streaming) |
| `zonaEntrada` | zona, tipo | mundo | misiones, interfaz |
| `npcLlego` / `npcHablo` | npc, lugar / texto | rutinas | interfaz |
| `hablarCon` | npc | interfaz | diálogos |
| `jugadorCerca` | enemigo, distancia | IA | combate |
| `ataque` | atacante, objetivo, daño, crítico | combate | efectos, audio |
| `habilidadUsada` | quién, habilidad | combate | progresión |
| `danoRecibido` | objetivo, daño, vidaRestante | combate | interfaz, IA |
| `enemigoMuerto` | id, tipo, etiqueta, posición, jefeDe? | combate | misiones, botín |
| `nivelSubido` | nivel, puntos | progresión | interfaz |
| `habilidadMejorada` | habilidad, rango | progresión | interfaz |
| `dialogoElegido` | npc, misión?, opción | misiones/diálogo | misiones |
| `misionAvanzada` | misión, etapa, terminada | misiones | interfaz, facciones, guardado |
| `banderaPuesta` | bandera | efectos | rumores, saludos, misiones |
| `tiradaHecha` | atributo, dado, total, cd, éxito | misiones | interfaz |
| `botinSoltado` | objetos, oro, posición | combate | inventario |
| `comprar` | objeto, precio, tienda | interfaz | inventario |
| `objetoObtenido` | objeto, cantidad | efectos/inventario | misiones |
| `crimen` | tipo, zona | mundo | facciones |
| `reputacionCambiada` | facción, valor, delta | efectos | interfaz, NPC |
| `partidaGuardada` | ranura | guardado | interfaz |
| `calidadCambiada` | nivel | calidad | render, cielo, efectos |
| `golpeConectado` | atacante, objetivo, daño, crítico, tipo (golpe/bloqueo/esquiva), posición, alJugador | combate | efectos, sonido, barras |
| `avisoAtaque` | atacante, tiempo, posición | combate (IA) | efectos, sonido |
| `esquivaIniciada` | quién, dirección | héroe | efectos, sonido |
| `objetivoFijado` | id \| null | combate | botones |
| `jugadorMuerto` / `jugadorReaparecio` | posición | combate | barras (pantalla de muerte), sonido |
| `recursosJugador` | vida, maná, aguante y sus máximos (solo si cambian) | combate | barras |
| `xpGanada` | cantidad, total, siguiente, motivo | combate | barras |

Para añadir un evento: tipo en `EventMap` + fila en esta tabla, en el mismo commit.

## 5. Contenido como datos

- Todo dato de juego (NPC, misiones, diálogos, enemigos, objetos, curvas) vive en `src/content/` y se importa desde
  `src/content/index.ts`. Búsquedas por id con `POR_ID`.
- Los efectos de las misiones se declaran (`Efectos`) y los aplica `sim/effects.ts`; no hay `if (mision === 'x')`
  en los sistemas.
- `npm run validate-content` debe estar en verde en cada commit.

## 6. Rendimiento

- **Nada de `new` por fotograma** en `update`/`render`: vectores, colores y matrices temporales se crean una vez
  en la fábrica del módulo. Objetos que nacen y mueren (proyectiles, partículas, números de daño) van en pools.
- Geometría estática fusionada; repetidos con `InstancedMesh`/`BatchedMesh`; atlas de texturas; LOD.
- Presupuestos y cómo se miden:

| Recurso | Límite | Medida |
| --- | --- | --- |
| FPS | 30 estables (S25 Ultra, `med`) | panel F3 en el móvil; `estado().fps` |
| Llamadas de dibujo | ≤ 300 ciudad, ≤ 150 campo | `renderer.info.render.calls` (panel F3, smoke) |
| Triángulos | ≤ 500.000 | panel F3 |
| Personajes animados | ≤ 25 cerca | contador del módulo de actores (entrega 3) |
| Sombras | 1 cascada 2048 o 2 de 1024, cerca del jugador | `QUALITY_PRESETS` |
| Pixel ratio | ≤ 1,25 / 1,5 / 2 según calidad, × escalón 1,0–0,7 | `QualityManager.pixelRatio` |
| Descarga inicial | < 30 MB | tamaño de `dist/` sin regiones |

- La escala de resolución cambia **por escalones** y con histéresis (3 s lento para bajar, 8 s holgado para subir).

## 7. Addons de Three.js

| Usar | Para |
| --- | --- |
| `three/addons/loaders/GLTFLoader.js`, `KTX2Loader.js`, `meshopt_decoder` | modelos (entrega 1–2) |
| `three/addons/utils/SkeletonUtils.js` | clonar personajes animados |
| `three/addons/utils/BufferGeometryUtils.js` | fusionar geometría estática |
| `three/addons/environments/RoomEnvironment.js` | reflejos baratos si hace falta |

**No usar:** `EffectComposer` de three (se usa `postprocessing`), `OrbitControls` en el juego (solo depuración),
`Water`/`Sky` de ejemplos (shaders propios más baratos), `CSS3DRenderer`, `XR`.

## 8. Calidad

`low`: sin sombras, sin bloom, sin tela ni ragdoll activo, pixel ratio ≤ 1,25, visión 120 m.
`med`: sombras 1024, bloom a media resolución, ragdoll, pixel ratio ≤ 1,5, visión 220 m.
`high`: sombras 2048, tela, antialias, pixel ratio ≤ 2, visión 350 m; WebGPU + TSL solo aquí y con respaldo WebGL 2.
Bajar calidad **nunca** cambia la jugabilidad.

## Entrega 1: piezas nuevas y orden de módulos

Orden de registro: `sky, world, physics, combat, camera, sfx, vfx, ui, barras, botones, perf, render`.
El combate va antes de la cámara (la cámara sigue la posición ya actualizada del héroe a través de un objeto
`seguible` compartido) y la interfaz después.

| Pieza | Contrato | Implementación |
| --- | --- | --- |
| Actores (KayKit y heroicos) | `src/actors/types.ts` (`ModeloActor.nivelDetalle` desde la 1b) | `loader.ts`, `animator.ts`, `clips.ts`, `heroicos.ts`, `clips-heroicos.ts` |
| Física | `src/physics/types.ts` | `world.ts` (Rapier), `character.ts` |
| Efectos | `src/render/vfx/types.ts` | `effects.ts` (pools, 1 llamada por tipo) |
| Sonido | `src/audio/types.ts` | `sfx.ts` (Web Audio sintetizado) |
| Entrada | `Entrada.pulsar/consumir/pendiente` (acciones caducan a 0,35 s) | `src/ui/input.ts`, `combat-buttons.ts` |
| Reglas | `src/sim/fighter.ts`, `src/sim/enemy-ai.ts` (puras, probadas) | `src/combat/*.ts` las aplica en 3D |

Modelos heroicos (1b): el animador sigue pidiendo nombres de clip KayKit; `clips-heroicos.ts` los traduce a la
Universal Animation Library y los reajusta a la duración KayKit (así `feel.ts` no cambia).

`locomocion()` del animador corta un clip de una vez: solo se llama cuando el héroe/enemigo está libre.

## Entrega 2: mundo abierto

Contratos escritos antes de repartir el trabajo; los subagentes solo se hablan a través de ellos.

| Pieza | Contrato | Implementación |
| --- | --- | --- |
| Celdas, biomas, clima, consultas | `src/core/mundo.ts` (`TAM_CELDA = 128`, `MundoAbierto`, `ProveedorCelda`, `ConsultaMundo`) | `src/world/terreno/` |
| Ids de modelos del mundo | `src/core/catalogo-mundo.ts` (`EDIFICIOS`, `MURALLA`, `OBJETOS`, `NATURALEZA`, `SUELOS`) | `tools/mundo-edificios.ts`, `tools/mundo-naturaleza.ts` → `public/assets/mundo/` |
| Datos del mapa | `src/content/mundo.ts` (regiones, río, lago, Pico, recorridos de caminos, lugares, planos de pueblos) | lo leen `terreno` y `pueblos` |
| Tabla de luz | `src/content/luz.ts` (de la Biblia) | `src/render/sky.ts` y `src/render/post.ts` |
| Física por celda | `Fisica.anadirTerrenoCelda / anadirMalla / quitarGrupo`, `anadirCaja/anadirCilindro(…, grupo)` | `src/physics/world.ts` |
| Clima | `Clima` + evento `climaCambiado` | `src/render/vfx/clima/` (three.quarks) |

Eventos nuevos: `celdaCargada {i, j, nivel}`, `celdaLiberada {i, j}`, `regionCambiada {region, bioma}`,
`climaCambiado {clima, intensidad}`.

Reglas del mundo:

- **Streaming:** 3 × 3 celdas con detalle y 5 × 5 con LOD bajo alrededor del jugador; el anillo del horizonte
  (montañas del borde y Pico Ceniciento) siempre cargado. La carga se reparte en fotogramas (≤ 8 ms por fotograma).
- **Proveedores:** quien pone cosas por celda (`pueblos`, vegetación) implementa `ProveedorCelda` y lo registra en
  el `MundoAbierto`. Al liberar una celda se quitan sus mallas y su grupo de física (`quitarGrupo('celda:i,j')`).
- **Dibujo:** casas en InstancedMesh por variante y material; edificios con nombre fusionados; vegetación una llamada
  por especie y celda; impostores a lo lejos. Presupuesto: Castelvar ≤ 300 llamadas, aldeas ≤ 200, campo ≤ 150.
- **Altura:** todo lo que se coloca en el suelo pregunta `consulta.altura(x, z)`; los pueblos y caminos aplanan el
  terreno a través de `src/content/mundo.ts` (explanadas), no con mallas propias.

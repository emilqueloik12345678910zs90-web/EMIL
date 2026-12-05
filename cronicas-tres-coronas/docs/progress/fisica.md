# Progreso · física y cámara (entrega 1)

Subagente «física y cámara». Archivos: `src/physics/**`, `src/render/camera.ts`, la exportación
`obstaculosTerreno()` de `src/world/test-terrain.ts`, `tests/unit/physics-*.test.ts`, `bancos/fisica.{html,ts}`.

## Funciona

- **`src/physics/world.ts` → `crearFisica(opciones?)`** (módulo `physics`). `init` espera `RAPIER.init()` (una sola
  carga por página, `cargarRapier()`), crea un mundo sin gravedad y el escenario del terreno de prueba:
  - heightfield de 161 × 161 alturas (1,5 m, **la misma rejilla que la malla visual**: los pies pisan lo que se ve);
  - 4 muros invisibles en el borde del mapa;
  - 220 troncos (cilindros), 70 rocas (casco convexo del dodecaedro escalado y girado: exactas), la torre (tronco de
    cono 2,6 → 2,2 m, casco convexo) y su tejado (cono). Las copas de los árboles no chocan (a propósito: el
    personaje pasaría por debajo rozándolas y la cámara daría tirones entre ramas).
- **`src/physics/character.ts`**: un `KinematicCharacterController` compartido (offset 0,02; autostep
  `MOVIMIENTO.alturaEscalon`; snap-to-ground 0,4 m; `maxSlopeClimbAngle = MOVIMIENTO.pendienteMaxima`; resbala por
  encima; deslizamiento). Cápsula con `MOVIMIENTO.radio/altura`; `posicion` = pies. Gravedad propia
  (`MOVIMIENTO.gravedad`, caída máx. 40 m/s) que se reinicia en el suelo; red de seguridad si queda bajo el terreno.
  `activo = false` desactiva el colisionador y lo mueve pegado al suelo sin choques. Cero asignaciones por paso.
- **Grupos de colisión** (`src/physics/grupos.ts`): los personajes solo chocan con el escenario (no se empujan entre
  sí) y los rayos (`rayo`) no ven personajes.
- **`src/render/camera.ts`** reescrita con la API pedida: suavizado exponencial (`CAMARA.suavizado`), órbita con
  `consumirGiro()`, colisión por rayo foco → cámara (se acerca al instante a `impacto − margenColision`, se vuelve a
  alejar suave, ~0,6 s), suelo mínimo (con física: `alturaSuelo`; sin física: `alturaTerreno` como antes), objetivo
  fijado (gira con `CAMARA.giroFijado` hacia el yaw que deja jugador delante/objetivo detrás, zona muerta de 0,18 rad,
  pitch 0,40, distancia `CAMARA.distanciaCombate`, foco desplazado un 30 % hacia el objetivo, el arrastre manual
  cuenta al 30 %; se suelta solo si `vivo` es false o se aleja > `CAMARA.distanciaFijado`), sacudida con suma de senos
  y caída cuadrática medida con `performance.now()` (si llega otra más débil durante una fuerte, se ignora).
  `seguido.yawCamara = yaw` cada fotograma. Sin asignaciones por fotograma.

## Decisiones

- **Rapier 0.21 no tiene `updateSceneQueries` ni `QueryPipeline`**: las consultas usan la fase amplia, que solo se
  pone al día en `world.step()` (comprobado: sin `step` un rayo recién añadido no da en nada). Por eso `update()` hace
  `step()` solo si se añadió algo al escenario (bandera `sucio`), y `rayo()`/`crearPersonaje()` sincronizan antes si
  hace falta. Sin cuerpos dinámicos el paso es casi gratis. `alturaSuelo` lanza el rayo directamente contra el
  colisionador del terreno (`Collider.castRay`), sin depender de la fase amplia.
- **Convención del heightfield** (comprobada con rayos): filas a lo largo de Z, columnas a lo largo de X, orden por
  columnas (`índice = fila + columna·(n+1)`), centrado en el origen, `scale = (TAMANO, 1, TAMANO)`.
- **`normalNudgeFactor = 0,01`** (por defecto 1e-4): con el valor por defecto el personaje se quedaba clavado al rodear
  la torre cuesta arriba (pliegue pared + pendiente: gasta las 20 iteraciones sin avanzar). Con 0,01 desliza bien.
- La torre es un tronco de cono (no una caja) porque es redonda: una caja dejaría esquinas invisibles.
- Firma de la cámara: `crearCamara(seguido, entrada, fisica = null)`: el tercer parámetro tiene valor por defecto
  para que `main.ts` actual siga compilando hasta la integración.

## Rendimiento (node 22, esta máquina)

| Medida | Valor |
| --- | --- |
| `RAPIER.init()` (WASM embebido) | ~50 ms en node; ~150–200 ms en Chromium con SwiftShader (banco) |
| Construir el escenario de prueba (heightfield + 295 obstáculos) | ~100 ms |
| Un paso con 10 personajes moviéndose (`mover` × 10 + `update`) | **~0,55 ms** |
| Un `rayo` de cámara | ~5 µs |

## Errores conocidos / limitaciones

- Empujando exactamente hacia el centro de la torre en cuesta, el personaje acaba deslizando alrededor (la normal del
  suelo inclinado empuja de lado). Es el comportamiento normal de un controlador con deslizamiento.
- Las copas de los árboles no tienen colisionador: la cámara las atraviesa.
- Con objetivo fijado el yaw queda hasta 0,18 rad del ideal (zona muerta deliberada para que no persiga cada paso).
- `mover` no devuelve las colisiones (p. ej. para saber si chocó con pared); si combate/IA lo necesita, se puede
  añadir un campo opcional `chocoPared` a `CuerpoPersonaje`.
- No hay cuerpos dinámicos (escombros, ragdoll): llegan cuando haga falta; entonces `update` tendrá que hacer
  `step()` siempre.

## Cómo probar

- `npx vitest run tests/unit/physics-mundo.test.ts tests/unit/physics-terreno.test.ts` (13 pruebas: heightfield vs
  `alturaTerreno` en 20 puntos con error < 0,15 m, rayo contra la torre, rayos que no ven personajes, nacer en el suelo,
  pararse en la pared de la torre, rodearla deslizando, subir y bajar una cuesta pegado al suelo, caer tras
  teletransporte, personajes que no se empujan, cuerpo desactivado, rendimiento, y que los obstáculos de física
  coinciden con las InstancedMesh dibujadas).
- Banco: `npx vite --port 5182 --strictPort` (si hay otro vite del proyecto abierto, añade `--bypass-lock`) y abre
  `http://localhost:5182/cronicas-tres-coronas/bancos/fisica.html`. Joystick a la izquierda, arrastre a la derecha,
  WASD + ratón, **Tab** o botón «Fijar» para fijar la esfera roja, botón «Sacudir». `window.__banco` tiene `tp(x,z)`,
  `forzar(x,y)`, `ponerCamara(yaw,pitch)`, `fijar(bool)`, `sacudir()`, `estado()`.
- Verificado con Playwright (915 × 412, táctil): 0 errores de consola (solo avisos de rendimiento de SwiftShader por
  las capturas); contra la torre la distancia mínima al eje fue 2,91 m (radio torre + cápsula = 2,95); con la torre
  entre cámara y jugador la cámara pasa de 5,20 m a 2,30 m al instante y al soltar vuelve suave
  (3,76 → 4,53 → 4,78 → 5,00 → 5,10 → 5,14 m cada 150 ms); fijado: yaw 0,79 frente a 0,60 ideal (zona muerta), pitch
  0,40; al teletransportarse a ~50 m del objetivo se suelta solo.

## Peticiones de integración (para `main.ts`)

1. Registrar la física **antes** del jugador/IA: `const fisica = crearFisica(); reg.register(fisica)…`.
2. `crearCamara(jugador, entrada, fisica)` (el jugador ya cumple `Seguible`: tiene `visual` y `yawCamara`).
3. El héroe crea su cuerpo en su `init` (la física ya está iniciada porque se registra antes):
   `cuerpo = fisica.crearPersonaje('heroe', x, z)` y en `update` llama `cuerpo.mover(desplazamiento, dt)`.
4. Combate: `camara.sacudir(IMPACTO.sacudidaGolpe.amplitud, IMPACTO.sacudidaGolpe.duracion)`; botón/tecla «fijar» →
   `camara.fijar(camara.fijado ? null : enemigoMasCercano)`.
5. `?systems=` sin `physics`: la cámara admite `fisica` null o sin iniciar (`listo` false) y cae al límite del terreno.

## API pública

```ts
// src/physics/world.ts
crearFisica(opciones?: { terrenoDePrueba?: boolean }): FisicaRapier // implementa Fisica (src/physics/types.ts)
cargarRapier(): Promise<void>                                     // carga el WASM una vez
interface FisicaRapier extends Fisica { readonly mundo: RAPIER.World | null; readonly numEstaticos: number; sincronizar(): void }

// src/render/camera.ts
interface Seguible { readonly visual: THREE.Vector3; yawCamara: number }
interface Camara extends GameModule { camara; yaw; pitch; fijar(o: Objetivo | null); readonly fijado; sacudir(amplitud, duracion) }
crearCamara(seguido: Seguible, entrada: Entrada, fisica: Fisica | null = null): Camara

// src/world/test-terrain.ts (añadido)
obstaculosTerreno(): ObstaculoTerreno[] // cilindro | cono | caja | roca, misma colocación que crearTerreno
```

Ejemplo (héroe):

```ts
const fisica = crearFisica();
reg.register(fisica);                       // antes que el héroe
// … en init del héroe:
const cuerpo = fisica.crearPersonaje('heroe', 0, 6);
const paso = new THREE.Vector3();           // reutilizado
// … en update(dt):
cuerpo.mover(paso.set(vx * dt, 0, vz * dt), dt);
pos.copy(cuerpo.posicion);                  // pies
if (!cuerpo.enSuelo) { /* animación de caída */ }
// al morir: cuerpo.activo = false; al salir: fisica.quitarPersonaje(cuerpo)
```

`src/physics/types.ts` no se ha cambiado.

## Capturas

- `docs/screenshots/banco-fisica-inicio.png` — arranque, cámara libre.
- `docs/screenshots/banco-fisica-torre.png` — cápsula parada contra la pared de la torre.
- `docs/screenshots/banco-fisica-colision.png` — cámara del lado de la torre: se ha acercado a 2,3 m (la torre queda
  detrás de la cámara, sin taparla).
- `docs/screenshots/banco-fisica-fijado.png` — objetivo fijado: jugador delante, esfera roja al fondo.

# Subagente «sensación» — entrega 1

Botones táctiles de combate, barras y avisos, efectos visuales de combate y sonido sintetizado.

## Funciona

- **Botones de combate** (`src/ui/combat-buttons.ts`): abanico abajo a la derecha para el pulgar derecho:
  Atacar (86 px), Esquivar (62), Habilidad (68, nombre de la habilidad + coste de maná, apagada sin maná, sector
  oscuro de recarga), Fijar (56, se ilumina con `objetivoFijado`), Poción (50, con contador; apagada a 0).
  Botón discreto «Héroe» arriba (pruebas). Iconos SVG en línea. Áreas táctiles ≥ 48 px. `safe-area-inset-*`.
  Reacción inmediata: escala 0,9 + brillo + anillo de luz que se expande; vibración corta si el navegador deja.
  Se ocultan con `jugadorMuerto` y vuelven con `jugadorReaparecio`.
- **Aislamiento del toque**: `pointerdown` con `preventDefault` + `stopPropagation` en cada botón, y además
  `touchstart`/`touchmove`/`mousedown` cortados en el contenedor (Entrada escucha `touchstart` en la raíz y los
  eventos táctiles no se cancelan con los de puntero). Comprobado en Playwright: arrastrar 80 px empezando en cada
  uno de los 5 botones deja el giro de cámara en **0** y el joystick en 0; el mismo arrastre en zona vacía gira 0,52 rad.
- **Barras** (`src/ui/bars.ts`): vida (con «98 / 120»), maná y aguante arriba a la izquierda (debajo del reloj),
  con tramo perdido «fantasma» que espera 0,45 s y se vacía; nivel en medallón dorado y barra fina de XP;
  destello rojo en el borde al recibir un golpe (más fuerte si es crítico); viñeta roja latiendo con vida < 25 %;
  avisos en cola (`¡Nivel 3!` con detalle de puntos, `Armas cortas 12`), `PROGRESION_VISIBLE.avisoHabilidad` s cada
  uno, el de nivel se cuela delante y la misma habilidad repetida se fusiona; barra del objetivo fijado arriba al
  centro; pantalla de muerte «Has caído» + «Volver a levantarse».
- **Efectos** (`src/render/vfx/effects.ts`, módulo `vfx`, implementa `Efectos`): números de daño, chispas, destellos,
  ondas en el suelo, proyectiles (fuego con halo aditivo y rastro, flecha con arco, magia), estela del arma (cinta de
  20 segmentos orientada a cámara, se apaga sola), anillo dorado bajo el objetivo fijado (sigue al `Vector3` vivo que
  se le pase), aviso de ataque (rombo brasa con «!» que late sobre el atacante + anillo rojo que se cierra en `tiempo` s).
  Escucha `golpeConectado` (golpe/crítico/recibido/bloqueo → «Bloqueo», esquiva → «Esquiva»), `avisoAtaque`,
  `esquivaIniciada` (polvo + onda si se da `posicionDe`), `calidadCambiada`.
- **Sonido** (`src/audio/sfx.ts`, módulo `sfx`, implementa `Sfx`): 17 sonidos sintetizados (ruido filtrado,
  osciladores, envolventes), variación de tono ±4 %, un único buffer de ruido de 1 s, compresor/limitador maestro,
  máximo 24 voces y 35 ms mínimos entre dos sonidos iguales. Se desbloquea con el primer pointerdown/keydown/touchend
  (el AudioContext se crea ahí: sin avisos de autoplay en consola). Escucha `golpeConectado`, `esquivaIniciada`,
  `avisoAtaque`, `nivelSubido`, `habilidadMejorada`, `jugadorMuerto` y también `enemigoMuerto` (huesos).

## Decisiones

- **Números de daño con un atlas de glifos en un único `InstancedBufferGeometry`** y un `ShaderMaterial` mínimo
  (tamaño constante en pantalla, sin prueba de profundidad), en vez de elementos DOM: 1 llamada de dibujo para todos,
  cero asignaciones por fotograma (con DOM cada `style.transform` crea una cadena y obliga a recomponer la página),
  y nítido porque el atlas se pinta a 64 px/glifo con contorno oscuro y se muestra a 20–35 px CSS. Soporta letras
  (acentos y ñ) para «Bloqueo», «Esquiva», «+12 XP», «Nadie cerca» (máx. 14 caracteres). Los números recientes cerca
  del mismo punto se apilan hacia arriba alternando de lado para no taparse.
- Chispas: un `THREE.Points` aditivo de 320 partículas (anillo circular, nunca crece); el desvanecido se hace
  oscureciendo el color (en aditivo, negro = invisible), así basta `PointsMaterial` con `vertexColors`.
- Pools de tamaño fijo (`src/render/vfx/pool.ts`): si se llenan se recicla el más viejo. Un proyectil reciclado en
  vuelo dispara su `alLlegar` al momento para que la lógica de daño nunca se quede colgada.
- Barras: solo `transform: scaleX` (composición) y solo se escribe el DOM si el valor cambió (redondeo a 0,1 %).
- Estilo: placas de metal oscuro, bordes dorados, crema; el oro solo en Atacar, nivel, avisos de nivel y botón de
  levantarse. La muerte en brasa `#d0503a`. Respeta `prefers-reduced-motion` (destello y latido más suaves).
- Lógica pura separada y probada: `src/ui/logica/fantasma.ts`, `src/ui/logica/cola-avisos.ts`,
  `src/render/vfx/pool.ts`, `src/render/vfx/numeros-logica.ts`.

## Rendimiento

- Ninguna asignación en `render()` de `vfx` ni de `barras` (vectores/colores temporales del módulo, arrays tipados);
  `botones.habilidad()` se puede llamar cada fotograma (compara sin construir cadenas).
- Llamadas de dibujo que añaden los efectos (solo mientras están vivos; lo inactivo va `visible = false`):
  números 1 · chispas 1 · cada onda 1 · cada destello 1 · cada marca de aviso 1 · proyectil fuego/magia 2, flecha 1 ·
  cada estela 1 · anillo de objetivo 1. Medido en el banco: reposo 1 (la estela del banco), ráfaga de 6 eventos a la
  vez 8–10. Máximo teórico ≈ 45 (todos los pools llenos), en la práctica < 12.
- Calidad `low`: sin estela (las existentes se apagan), la mitad de chispas (cantidad y capacidad), rastro de
  proyectil a la mitad.
- Sonido: cada sonido crea 1–10 nodos de Web Audio (inevitable con la API; no es por fotograma).

## Recortado / limitaciones

- La esquiva solo pinta polvo si se pasa `posicionDe(id)` (el evento no trae posición).
- Los números no se ocultan tras paredes (sin prueba de profundidad, a propósito: siempre legibles).
- Mantener pulsado Atacar no repite golpes: cada toque es un `pulsar('atacar')` (el combo se encadena tocando).
- No hay `paso` automático: lo debe pedir el jugador/animación con `sfx.tocar('paso')`. `tajo`, `fuego`, `flecha`,
  `curacion` y `pocion` también se piden con `tocar` (no hay evento que los anuncie).
- El texto `.hud-titulo` de `hud.ts` (abajo a la derecha) queda debajo de los botones; conviene quitarlo o moverlo.
- Las barras empiezan a 48 px del borde superior para dejar sitio al reloj del HUD.
- No se ha probado en el S25: la sensación (tamaños, vibración, volumen) la juzga Emil.

## Errores conocidos

- Ninguno en consola en el banco (solo avisos de SwiftShader «GPU stall due to ReadPixels» al hacer capturas).

## Cómo probar

```bash
npx vite --port 5183 --strictPort
# http://localhost:5183/cronicas-tres-coronas/bancos/sensacion.html   (?q=low|med|high)
```

Teclas: 1 golpe · 2 crítico · 3 bloqueo · 4 esquiva · 5 recibir daño · 6 aviso · 7 bola de fuego · 8 onda ·
9 subir nivel · 0 habilidad +1 · M morir · F flecha · G magia · Q calidad. Los botones de combate funcionan
(atacar golpea la caja, habilidad lanza bola de fuego, fijar marca la caja, poción cura). `window.__banco` expone
`pulsaciones`, `giroTotal`, `moverMax`, `cambiosHeroe`, `disparar(id)`, `estadisticas()`, `llamadas()`, `calidad(n)`.
Pruebas: `npx vitest run tests/unit/feel-logica.test.ts` (16 pruebas).

## Peticiones de integración

1. En `main.ts`, crear y registrar los cuatro módulos (ver abajo). `vfx` y `barras` usan `render()`; `botones` y
   `sfx` solo `init()`. Registrarlos antes de `render`.
2. Combate debe llamar cada fotograma (o al cambiar) `botones.habilidad(nombre, coste, mana >= coste, recarga0a1)`,
   `botones.pociones(n)` y `barras.objetivo(nombre|null, vida, vidaMax)`, y emitir `recursosJugador` al cambiar.
3. Combate: `sfx.tocar('tajo')` al empezar cada golpe, `'fuego'`/`'flecha'` al lanzar, `'pocion'` al beber,
   `'curacion'` al curar, `'paso'` desde la animación de andar.
4. `barras.alReaparecer` → la lógica de reaparecer (que luego emita `jugadorReaparecio`).
5. `botones.alCambiarHeroe` → ciclo de clases de prueba.
6. Quitar `.hud-titulo` del HUD (lo tapan los botones).

## API pública

```ts
// src/ui/combat-buttons.ts
crearBotonesCombate(raiz: HTMLElement, entrada: Entrada, opciones?: { sfx?: Sfx; alCambiarHeroe?: () => void; vibrar?: boolean }): BotonesCombate
// BotonesCombate (id 'botones'): habilidad(nombre, coste, disponible, enfriamiento0a1), pociones(n),
//   alCambiarHeroe: (() => void) | null, visible(v), elemento

// src/ui/bars.ts
crearBarras(raiz: HTMLElement, opciones?: { nivelInicial?: number }): Barras
// Barras (id 'barras'): objetivo(nombre | null, vida, vidaMax), alReaparecer: (() => void) | null,
//   avisar(texto, detalle?), elemento

// src/render/vfx/effects.ts
crearEfectos(scene, camara: () => THREE.Camera, quality: QualityManager, opciones?: { posicionDe?: (id) => THREE.Vector3 | null }): EfectosModulo
// EfectosModulo = Efectos (id 'vfx') + estadisticas(): { numeros, chispas, ondas, proyectiles, estelas, llamadas }

// src/audio/sfx.ts
crearSfx(): SfxModulo   // Sfx (id 'sfx') + listo: boolean
```

Ejemplo de montaje en `main.ts`:

```ts
import { crearSfx } from './audio/sfx';
import { crearEfectos } from './render/vfx/effects';
import { crearBarras } from './ui/bars';
import { crearBotonesCombate } from './ui/combat-buttons';

const sfx = crearSfx();
const efectos = crearEfectos(render.scene, () => camara.camara, quality, {
  posicionDe: (id) => (id === 'jugador' ? jugador.pos : combate.posicionDe?.(id) ?? null),
});
const barras = crearBarras(raiz, { nivelInicial: personaje.nivel });
const botones = crearBotonesCombate(raiz, entrada, { sfx, alCambiarHeroe: () => combate.siguienteClase() });
barras.alReaparecer = () => combate.reaparecer();
// combate recibe `efectos` (ya lo espera), y además `sfx`, `botones` y `barras` si los quiere actualizar él.

reg.register(cielo).register(mundo) /* … */ .register(sfx).register(efectos).register(hud).register(barras)
   .register(botones).register(perf).register(render);
```

Contratos: `src/render/vfx/types.ts` y `src/audio/types.ts` **sin cambios** (lo nuevo va en los tipos ampliados
`EfectosModulo`/`SfxModulo`). No se añadieron eventos.

## Capturas

`docs/screenshots/banco-sensacion-golpe.png` (números, chispas, onda de fuego, estela, objetivo fijado),
`-aviso.png`, `-nivel.png`, `-habilidad.png`, `-vida-baja.png` (viñeta + fantasma), `-muerte.png`. 915 × 412, DPR 2.

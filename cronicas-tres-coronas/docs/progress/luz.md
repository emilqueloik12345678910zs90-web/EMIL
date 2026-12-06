# Informe del subagente «luz» · Entrega 2

Luz, cielo, niebla, sombra y bloom del mundo abierto. Archivos: `src/content/luz.ts` (nuevo), `src/render/sky.ts`
(reescrito), `src/render/post.ts` (nuevo), `src/render/renderer.ts` (un gancho pequeño), `bancos/luz.html` y
`bancos/luz.ts`, `tests/unit/luz.test.ts`, capturas `docs/screenshots/02/luz-*`.

## Funciona

- **Tabla de luz de la Biblia** (`src/content/luz.ts`, sin three): 10 claves que cubren las 24 h (noche 0 → 4:30,
  amanecer 6:00 y 7:15, día 8:30 / 12:30 / 16:00, atardecer 17:15 y 19:00, noche 20:30 → vuelve a las 0 h). Colores
  exactos de la Biblia en sol, horizonte y cénit de cada fase (lo comprueba una prueba). Por clave: sol (color,
  intensidad, elevación), peso de la luna, cielo, ambiente hemisférico, niebla (color y densidad), relleno del jugador,
  luz de borde y brillo del Pico. Interpolación lineal con vuelta 23:59 → 0:00 sin saltos.
- **Ajustes por región** `valle | lago | norte | sylvaren | marca` (ids desconocidos = Valle): Norhelm más frío
  (−10 % saturación, tinte azul hielo, ambiente +15 % por la nieve), Sylvaren luz verde filtrada (jade), Marca cielo
  naranja, sol rojizo, más bruma y el Pico siempre algo encendido (≥ 0,3), Lago con niebla extra al amanecer (postal 3).
- **Clima** (`Clima` de `src/core/mundo.ts`): nublado, lluvia, nieve, ceniza y niebla bajan el sol, desaturan,
  cierran la niebla, tapan el disco del sol y suavizan la sombra (`shadow.intensity` 0,4–1). Nunca tocan el relleno
  nocturno del jugador. `intensidad` 0..1 escala el efecto.
- **`src/render/sky.ts`**: misma firma `crearCielo(scene, quality, () => camara)` y mismo `objetivo`/`sol`; añade
  `fijarRegion`, `fijarClima`, `horaFija`, `luz` (estado calculado), `pico`, `hemi`, `relleno`, `region`, `clima`.
  Escucha `regionCambiada` y `climaCambiado` del bus; transición exponencial (τ 1,2 s región, 2,5 s clima).
  - Se conserva lo de la 1b: **PointLight de relleno siempre en la escena** (0 de día, 6 de noche) desde el lado de la
    cámara; noche azulada con ambiente 0,9 y luna clara. En las capturas de noche el héroe se lee bien.
  - **Cielo** con degradado horizonte → cénit, bruma del color de la niebla en el horizonte, **disco del sol** (con
    halo; pasa del umbral del bloom), **luna** y estrellas de noche.
  - **Compensación de ACES**: el tonemapping ACES desaturaba el cielo (el #F4A15A del atardecer salía rosado). Cielo y
    niebla se pasan por la inversa de ACES (`compensarAces`) para que en pantalla salgan los colores de la tabla. En
    las capturas, el horizonte del atardecer mide #E9A468 (niebla dorada #E6A868 de la tabla).
  - **Niebla lejana en dos tramos** (`instalarNieblaLejana`, parche global único de `ShaderChunk.fog_fragment`):
    0,6 hasta la distancia de visión de la calidad (120/220/350 m, tapa el streaming) y una cola lenta hasta ×8 que
    nunca pasa de 0,8: las montañas del borde y el Pico a 1,5 km se ven como silueta. La densidad de la tabla acerca o
    aleja la niebla.
  - **Sombra de una cascada** de 70 × 70 m centrada en `objetivo` (el jugador), ajustada a la rejilla de texels de la
    luz para que no parpadee al andar. La dirección de la luz nunca baja de ~27° (el disco del cielo sí llega al
    horizonte) para que el suelo reciba luz dorada al amanecer y al atardecer; sol y luna se mezclan sin saltos.
  - **Luz de borde** (rim, la pide la Biblia): `aplicarLuzBorde(raiz)` parchea los MeshStandardMaterial del personaje
    con un fresnel³ en la emisión (un `pow` por píxel, sin luces nuevas, mismo programa para todos). Color tibio de día,
    azul de luna de noche; fuerza de la tabla (0,25 día → 0,7 noche). Comprobado en el banco: con borde las piernas y el
    contorno del héroe se separan del suelo de noche (comparación `?borde=0`).
- **`src/render/post.ts`**: bloom con `postprocessing` 6.39: `EffectComposer` HalfFloat → `RenderPass` →
  `EffectPass(BloomEffect mipmapBlur, umbral de luminancia 1,0, resolución 0,5, + ToneMappingEffect ACES)`. Como Three
  no aplica tonemapping al dibujar en un render target, la imagen sin emisivos es la misma que sin bloom (mismo ACES,
  salida sRGB). Solo brillan los emisivos > 1 (ventanas, antorchas, magia, el Pico, el sol). Calidad baja o `?bloom=0`
  → dibujo directo con `renderer.render` (no se crea ningún render target). `?bloom=1` lo fuerza también en baja.
  MSAA ×4 en el composer solo en `high`. Se redimensiona solo al cambiar el búfer de dibujo.
- **`src/render/renderer.ts`**: añadido `dibujar: ((dt) => void) | null` (si está, se usa en vez de
  `renderer.render`). La API anterior no cambia. Además `PCFSoftShadowMap` → `PCFShadowMap`: en three r187 ya no
  existe y avisaba en consola (usaba PCF igualmente).
- **Banco** `bancos/luz.html?hora=7.25&region=marca&clima=lluvia&bloom=1&q=med&borde=0&vista=heroe|pico&correr=1`:
  plano grande, casas con ventanas emisivas, cilindros, antorchas emisivas, el Pico (cono de 520 m) en su sitio real
  (1450, −450) con ríos de lava en un `emissiveMap`, montañas del borde, y el héroe guerrero en reposo (cargado con el
  cargador del juego, que usa GLTFLoader + el clip «reposo»). Región y clima llegan por el bus, como en el juego.

## Contrato del brillo del Pico (para `terreno`)

```ts
// cada fotograma (render), con el material del Pico:
aplicarNieblaPico(materialPico);                       // una vez: el Pico lleva la mitad de niebla
materialPico.emissive.copy(cielo.pico.color);          // #FF3A14 (COLOR_PICO)
materialPico.emissiveIntensity = cielo.pico.intensidad; // = brillo × 5 (INTENSIDAD_PICO)
```

- `cielo.pico.brillo` 0..1: 0 de día, 0,15 a las 17:15, 0,65 a las 19:00 (postal 1), 1 de noche, 0,35 a las 6:00; en
  la Marca nunca baja de 0,3.
- El material del Pico necesita un **`emissiveMap` o colores de vértice que marquen solo el cráter y los ríos de
  lava** (si no, brilla el cono entero). Ver `mapaLava()` en `bancos/luz.ts`.
- `aplicarNieblaPico(material, factor = 0.5)` reduce la niebla solo en ese material: sin ella el brillo no se veía al
  atardecer con la niebla dorada. Es idempotente y compatible con otros `onBeforeCompile`.
- Con intensidad > 1 el bloom recoge el brillo.

## Números (banco, SwiftShader; los fps no valen)

| Escena del banco | Llamadas | Triángulos |
| --- | --- | --- |
| med con bloom (915 × 412) | 52 | 42.975 |
| med sin bloom (`?bloom=0`) | 35 | 42.958 |
| low (sin sombras ni bloom) | 15 | 21.986 |

El bloom cuesta **~17 llamadas** (luminancia, cadena mipmap a media resolución y la pasada final). Las sombras
duplican las llamadas de la escena (pasada de sombra). Cúpula del cielo: 1 llamada, 512 triángulos.

## Capturas (`docs/screenshots/02/`, 915 × 412 y 412 × 915)

`luz-amanecer` (07:15 Valle), `luz-mediodia` (12:30), `luz-atardecer` (19:00, Pico rojo), `luz-noche` (23:00),
`luz-marca` (16:00), `luz-norte` (11:00), `luz-sylvaren` (17:30), y extra: `luz-lago-amanecer` (06:30),
`luz-lluvia`, `luz-marca-ceniza-noche`, `luz-noche-low`, `luz-noche-sinbloom`.

Mirada crítica:
- Noche: el héroe se lee (relleno + borde + luna), el Pico brilla rojo con bloom, ventanas y antorchas con halo. Bien.
- Atardecer: cielo naranja→azul de la Biblia, suelo dorado, Pico con lava visible. El suelo del banco es un verde
  oscuro plano (#5D6B4A): con la textura real del terreno será más rico.
- Amanecer a contraluz (mirando al sol, al este): el héroe queda bastante oscuro de espaldas; el borde ayuda poco
  porque la cara iluminada no se ve. Si en la postal 7 se juzga oscuro, subir `relleno` de la clave 7:15 (hoy 0,8).
- Mediodía: la cara de las casas a la sombra queda gris oscura (no negra); el cielo sale azul claro de la tabla.
- Norte: más frío, cambio sutil (el tinte más fuerte lo darán la nieve y el clima).
- Sylvaren a las 17:30: la luz verdosa se nota en paredes, pero el cielo sigue siendo de atardecer (lógico); de día
  el matiz jade es más claro.
- En vertical (412 × 915) el banco aleja la cámara para que quepa el héroe; el juego solo va en horizontal.

## Pruebas

`npx vitest run tests/unit/luz.test.ts`: 14 pruebas en verde (tabla ordenada y que cubre 24 h con las 4 fases,
colores exactos de la Biblia, continuidad minuto a minuto incluida la vuelta de medianoche, todo en rango para toda
región × clima × hora, noche con relleno/ambiente/Pico, región neutra y regiones que modifican, transición de región
continua, clima que oscurece/desatura/cierra niebla, clima que no apaga el relleno, y el cielo de `sky.ts` sin
pantalla: relleno siempre en la escena, sombra 60–80 m, región y clima por el bus con transición). Suite completa:
13 archivos, 183 pruebas en verde. `npm run typecheck`: sin errores en mis archivos (los únicos errores son de
`tools/mundo-edificios-*.ts`, de otro agente). `bancos/luz.ts` también compila (no está en el `include` del tsconfig).

## Recortado / errores conocidos

- **Calidades**: el encargo decía «low sombras 1024», pero `QUALITY_PRESETS` (y el contrato §8) dicen low **sin**
  sombras. El cielo obedece a `quality.ajustes` (low sin sombras, med 1024, high 2048). Si se quieren sombras en low,
  cambiar el preset en `src/core/quality.ts` (no es mío).
- La niebla lejana es un **parche global** de `ShaderChunk.fog_fragment` (afecta a toda niebla lineal del juego,
  también a partículas con `fog: true`). Se instala al llamar a `crearCielo` (antes de compilar materiales).
- `compensarAces` supone `toneMappingExposure = 1`.
- El bloom con `postprocessing` añade ~17 llamadas; en el S25 hay que mirar el coste con F3 (si pesa, bajar
  `AJUSTES_BLOOM.escala` a 0,35 o pasar `levels` del mipmap).
- Sin nubes volumétricas ni dispersión: el cielo es degradado + bruma + discos.
- Interiores y mazmorras (velas #FFB060) no están en la tabla: no son regiones del mundo abierto.

## Pedidos a la integración

1. **Cablear el bloom** en `src/main.ts`, tras crear el render y la cámara:
   ```ts
   import { instalarPost } from './render/post';
   const post = instalarPost(render, quality, bus); // lee ?bloom=0|1 de la URL
   ```
   (`instalarPost` asigna `render.dibujar`; el panel F3 cuenta llamadas con `renderer.info`, que con el composer se
   reinicia en cada pasada: poner `renderer.info.autoReset = false` y `renderer.info.reset()` al principio de cada
   fotograma si se quiere el total real.)
2. **Región y clima**: el cielo ya escucha `regionCambiada {region}` y `climaCambiado {clima, intensidad}`. Quien
   emita `regionCambiada` debe usar los ids `valle | lago | norte | sylvaren | marca`. Para el arranque sin transición:
   `cielo.fijarRegion(consulta.region(x, z), true)`.
3. **Cámara**: `src/render/camera.ts` tiene `far = 800`; el Pico está a ~1,5 km de Castelvar y las montañas del borde
   a 1,2–1,7 km. Subir `far` a ~2.600 (o que el terreno dibuje el anillo del horizonte de otra forma). La cúpula del
   cielo (radio 500) no depende de `far`.
4. **Luz de borde en personajes**: llamar `aplicarLuzBorde(actor.raiz)` al crear héroe, enemigos y NPC (p. ej. en
   `src/combat/` o en el cargador de `src/actors/`). Una vez por modelo; comparte programa.
5. **Terreno**: aplicar el contrato del Pico (arriba). **Pueblos**: ventanas emisivas (#FFB060) con intensidad ≥ 1,5
   de noche para que entren en el bloom; sugerencia: `0,3 + 2,7 × min(1, cielo.luz.luna × 1,2 + cielo.luz.relleno / 6)`
   como en el banco; antorchas 2–4.
6. `src/content/index.ts`: si se quiere, exportar `TABLA_LUZ`, `AJUSTES_REGION`, `FACTORES_CLIMA` (sky.ts importa
   directamente de `../content/luz`).
7. Smoke: ya no hay aviso de `PCFSoftShadowMap` en consola.

## Filas para LICENSES.md

Ninguna: no hay recursos nuevos (todo es código; `postprocessing` ya estaba instalado, licencia Zlib).

## API pública

- `src/content/luz.ts`: `TABLA_LUZ`, `AJUSTES_REGION`, `AJUSTE_NEUTRO`, `FACTORES_CLIMA`, `FACTOR_DESPEJADO`,
  `COLOR_PICO`, `INTENSIDAD_PICO`, `calcularLuz`, `luzBase`, `tramoDe`, `mezclarAjuste`, `mezclarClima`,
  `ajusteDeRegion`, `factorDeClima`, `esRegionLuz`, `crearEstadoLuz`, `hexARgb`; tipos `ClaveLuz`, `AjusteRegion`,
  `FactorClima`, `EstadoLuz`, `IdRegionLuz`, `ClimaLuz`.
- `src/render/sky.ts`: `crearCielo`, `Cielo`, `BrilloPico`, `aplicarLuzBorde`, `luzBorde`, `aplicarNieblaPico`,
  `instalarNieblaLejana`, `compensarAces`, `LADO_SOMBRA`, `NIEBLA_*`.
- `src/render/post.ts`: `crearPost`, `instalarPost`, `bloomDeUrl`, `AJUSTES_BLOOM`, `Post`, `OpcionesPost`.
- `src/render/renderer.ts`: `Render.dibujar`.

## Cómo probar

`npx vite --port 5183` → `http://localhost:5183/cronicas-tres-coronas/bancos/luz.html?hora=19` (cambia `hora`,
`region`, `clima`, `bloom`, `q`, `borde`, `correr=1` para ver el día pasar en 2 minutos).

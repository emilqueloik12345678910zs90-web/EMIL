# Informe · datos-mundo (entrega 2)

Subagente de datos del mapa. Archivos: `src/content/mundo.ts`, `tests/unit/mundo-datos.test.ts`,
`bancos/mapa.html` + `bancos/mapa.ts`. No he tocado ningún otro archivo.

## Funciona

- **`src/content/mundo.ts`**: datos puros, sin motor 3D, sin DOM y sin azar. Todo se calcula una vez al cargar
  (≈ 10 ms). Coordenadas siempre de mundo (m, norte = −Z, este = +X). Los centros de los pueblos se leen de
  `settlements.ts` × 4, y las mazmorras de `dungeons.ts` × 4.
- **Regiones** (`REGIONES`, `regionEn`): valle, lago, norte, sylvaren y marca, con zona aproximada, bioma base y
  clima por defecto más probabilidades de la tabla de 01_MUNDO.md. Fronteras onduladas deterministas. Prioridad:
  lago > marca > norte > sylvaren > valle.
- **Biomas** (`biomaEn`): montaña en laderas y fuera de los límites; orilla a menos de 7 m del agua; taiga entre
  Z −400 y −700; nieve desde Z −700 (`zNieve`); bosque antiguo en Sylvaren; ceniza en la Marca; en el Valle, prado
  con manchas de bosque deterministas (≈ 30 %, nunca encima de pueblos, caminos ni agua: `esZonaLibre`).
- **Relieve** (parámetros + `alturaNatural` + `alturaBase`):
  - `MONTANAS_BORDE`: al norte de 150 a 250 m y al oeste de 120 a 220 m, las dos infranqueables. Al este de
    70 a 140 m y al sur colinas de 30 a 60 m.
  - `PICO_CENICIENTO` en (1450, −450): cono de 900 m con falda y cráter, fuera de la zona caminable.
  - 19 `COLINAS` gaussianas (Castelvar +12 m, colina de los Colmillos, Torre Vigía…) y `SUELO_BASE`, que sube
    hacia el norte (Norhelm ≈ 48 m) y hacia la Marca y baja junto al lago.
  - 28 `EXPLANADAS`: pueblos, lugares y entradas de mazmorras. Castelvar tiene una pendiente de +14 m entre la
    Puerta Sur y la ciudadela y Norhelm sube en terrazas.
  - Caminos aplanados (perfil suavizado a lo largo).
  - `alturaBase` es continua y determinista. Con un índice espacial, cada llamada cuesta ~1,5 µs.
- **Agua**:
  - `RIO_ALBO`: nace en (−80, −1300), pasa a 30 m de la muralla oeste de Castelvar (x ≈ −150), cruza el Puente de
    Piedra (−150, 80) y el vado de Vadoclaro (−415, 570), y entra en el lago.
  - `ARROYO_ROBLES`: cruza Robledo al oeste de la plaza y se pierde en las colinas del sur.
  - Cada punto lleva anchura, profundidad y un nivel que siempre baja.
  - `LAGO` en (−460, 760): radio 150 con orilla ondulada, nivel 2 m, 8 m de fondo e isla del Templo Sumergido.
  - Funciones `aguaEn(x, z)` (nivel o null) y `distanciaAgua`.
- **Puentes y vados** (`PUENTES`): se calculan solos donde un camino corta un río.
  - Puente de Piedra del Albo (camino-luna, 19 m).
  - Puente de troncos (senda-mina, 16 m).
  - Vado de piedras (senda-juncal, 24 m).
  - Puentecillo de Robledo (camino-real, 10 m).
  - Cada uno con posición, rot (a lo largo del camino), largo, ancho y altura del tablero.
- **Caminos** (`RECORRIDOS`): los 9 de `CAMINOS` y el **Atajo del Robledal** con id `atajo-robledal`.
  - El otro agente lo añadió a `CAMINOS` como `{ desde: 'robledo', hasta: 'grakhar', nombre: 'Atajo del Robledal' }`.
    `Camino` no tiene id, así que los recorridos se identifican por el par desde/hasta (`recorridoDe(desde, hasta)`).
  - Curvas Catmull-Rom con un punto cada ≤ 50 m, de 3 a 5 m de ancho, suelo `camino`. Salen de las puertas
    exteriores de las murallas o del borde de la plaza.
  - El **Camino de la Ceniza** comparte firme con el Camino Real hasta el cruce del Altar (150, 320). Por eso
    tiene `sPropio`/`comparteCon`, y `lineaPropia(r)` da solo la parte que se dibuja.
  - `hitosDe(camino)` da 68 hitos cada 100 m. `crucesDeCaminos()` da 7 cruces con poste y destinos
    (rot + metros). `caminosEnCelda(i, j)` sirve para el streaming.
- **Lugares** (`LUGARES`): los 12 de 00_MAPA.md con radio, tipo, «qué hay», receta de escena (piezas del catálogo
  con dx/dz/rot/escala), humo o fumarolas y la mazmorra nueva que esconden (`grieta`, `bodegas`, `raices`,
  `azufre`, `paso_rojo`). El Cráter queda hundido 6 m.
- **Planos** (`PUEBLOS`, `PUEBLO_POR_ID`):
  - **Castelvar completo**:
    - Muralla elíptica de 240 × 220 m, 8 m de alto, con 8 torres de 12 m y 3 puertas (posición, rot exterior,
      punto exterior e interior) y 8 arcos de muralla.
    - 7 calles de adoquín: la Calle Mayor en dos tramos, del Templo, del Puente, de la Forja, del Orfanato y el
      Callejón de los Ratones.
    - 4 zonas abiertas: plaza, jardín real, patio de armas y corral.
    - 6 barrios.
    - 10 edificios con nombre.
    - **48 casas**: 10 estrechas, 8 anchas, 8 con soportal, 8 con tienda, 8 esquinas y 6 nobles. Se colocan por
      algoritmo determinista a lo largo de las calles con cupo por calle, mirando a la calle.
    - Fuente, 8 puestos, tablón, pozos, faroles, antorchas y estandartes.
  - **Robledo completo**:
    - Plaza con el roble-grande de 22 m, pozo y tablón.
    - Molino al borde del arroyo con su rueda en el agua (`sobreAgua`).
    - Jabalí Tuerto y Casa de la Alcaldesa.
    - Granja Ferrán con `quemada: true` y humo negro en (560, 700, y 6).
    - 14 casas de aldea (6 de teja, 5 de paja, 3 largas).
    - 5 campos (trigo y coles) con sus cercas.
    - Puentecillo.
    - Sendero hasta la capilla en (700, 940) con tumbas.
  - **Versión básica** de los otros 6 pueblos:
    - Vadoclaro: 10 edificios, con muelle.
    - Norhelm: 13, con empalizada y 2 puertas.
    - Escarcha: 10.
    - Lunargenta: 14, con muralla baja, 2 puertas y el Árbol de la Luna (`arbol-palido` ×2,5).
    - Hojaverde: 8.
    - Grakhar: 12, con empalizada y 2 puertas.
- **Streaming**: `ELEMENTOS` reúne 1.150 elementos: 145 edificios, 214 tramos de muralla, 13 torres, 9 puertas,
  483 vallas, 68 hitos, 9 carteles, 4 puentes y objetos y árboles de pueblos y lugares. `elementosEnCelda(i, j)`
  los reparte por celda de 128 m.
- **Inicio** (`INICIO`): (516, 636), en el borde noroeste de la plaza de Robledo. `rotY` 0,602 mira a la granja
  (560, 700) pasando junto al roble; hora 7,25.
- **Extras**: `puebloEn(x, z)` (por `radioZona`) y `PUNTOS_TP` (pueblos, lugares y mazmorras) para `__dbg.tp`.
- **Pruebas** `tests/unit/mundo-datos.test.ts`: 27 en verde. Cubren:
  - 48 casas en Castelvar con las 6 variantes, muralla y puertas.
  - 14 casas en Robledo, granja quemada y capilla.
  - Los 6 básicos tienen entre 6 y 14 edificios de su estilo.
  - **Ningún solape** entre edificios, calles, plazas, caminos del mundo ni muralla. La comprobación es
    independiente del código: muestrea puntos de un rectángulo dentro del otro.
  - Los campos no tocan casas ni agua.
  - Edificios fuera del agua.
  - Todo dentro de `LIMITES_MUNDO`.
  - `elementosEnCelda` no pierde nada.
  - Los caminos conectan lo que dicen y tienen puntos cada ≤ 100 m.
  - El atajo pasa por la Torre y la Ceniza comparte firme.
  - Hitos cada 100 m junto al firme y carteles con destinos reales.
  - Los caminos solo pisan agua en puentes y vados.
  - Río, arroyo, lago e isla; el fondo siempre queda bajo el agua.
  - Regiones y biomas en puntos conocidos.
  - Explanadas planas (< 5 cm) y Castelvar sube de 11 a 17 m.
  - **Continuidad**: ≤ 1,6 m por metro en zona caminable y ≤ 5 fuera o junto al Pico.
  - Montañas de más de 100 m, Pico de 800 a 1.150 m, determinismo e inicio.
- `npm test`: 236/236 en verde. `npm run validate-content`: 0 errores. El typecheck no da errores en mis archivos
  (los que hay son de `tools/mundo-*` de otros agentes).

## Recortado / decisiones

- Las longitudes de los caminos salen más cortas que las «aproximadas» de 00_MAPA.md porque las coordenadas de los
  pueblos mandan:
  - Real: 680 m (doc 900).
  - Lago: 539 m (doc 740).
  - Norte: 907 m (doc 1.350).
  - Mina: 537 m (doc 800).
  - Luna: 930 m (doc 1.400).
  - Cazadores: 740 m (doc 1.050).
  - Juncal: 700 m (doc 780).
  - Ceniza: 1.070 m (doc 1.300).
  - Musgo: 870 m (doc 1.150).
  - Atajo: 632 m (doc 800).
- Las casas se generan con un algoritmo determinista, no a mano. Así encajan siempre con la `planta` del catálogo:
  si cambia una planta, se recolocan solas y las pruebas lo vigilan.
- Edificios de estilo norteño, élfico y orco con nombre: no hay modelo propio. Se usa la casa de su estilo con
  `escala` (Salón de Bjarn ×2, Palacio de la Luna ×2,5, Tienda de Urza ×3…).
- Lugares: no hay en el catálogo altar, cofre, barca hundida, armas clavadas, tótem ni dianas. Se sustituyen por
  `tumba` girada, `caja`, `embarcadero` roto, `tumba` y `saco` (anotado en cada lugar).
- La Atalaya del Norte de Norhelm, el muelle helado, los tótems de Grakhar y el arroyo de Hojaverde no están.
- La región «lago» es un círculo de 210 m, así que Vadoclaro cae en ella (clima de lago).

## Choques con los documentos (manda `settlements.ts`; ningún centro choca)

- Castelvar:
  - El palacio pasa de (0, −85) a (−10, −80) para que la Calle Mayor llegue a la Puerta Norte, que pasa de
    (20, −110) a (24, −108).
  - Casa del Consejo: de (−35, −70) a (−48, −52). Botica: de (24, 4) a (24, 2). Establos: de (10, 135) a (24, 138).
  - Las plantas son las del catálogo: templo 18 × 30 girado mirando al oeste (doc 34 × 18), palacio 44 × 30
    (doc 40 × 30), cuartel 22 × 14 (doc 30 × 16).
- Robledo:
  - El molino pasa de (−38, −10) a (−35,5, −10), en la orilla, con el eje del arroyo en dX −42.
  - El arranque se aparta del roble para que no tape la granja.
- Norhelm:
  - Salón de Bjarn a (0, −72). Santuario de los Ancestros a (−50, −52), porque no cabía dentro de la empalizada.
  - Cuerno Helado a (−20, 60). Pieles y Remedios a (22, 62).
- Escarcha: La Pala Rota a (16, 16) y la Casa del Capataz a (−18, −15) (la plaza no cabía).
- Lunargenta: Palacio a (−42, −10) y Alquimia a (35, 42). Hojaverde: Curtiduría a (22, 20). Grakhar: Forja a
  (−36, 12). Vadoclaro: La Red Llena a (−12, 15).
- Radio de las ciudades: los dos se conservan. `radioDiseno` (00_MAPA.md) es el área construida y `radioZona`
  (contenido × 4) la zona del nombre, la música y el clima.

## Errores conocidos

- Donde se cruzan dos caminos con perfiles distintos, el aplanado se aplica uno tras otro. Es continuo, pero puede
  dejar un pequeño escalón suave.
- Bajo el agua, el cauce del Albo deja una loma en el fondo del lago, cerca de la desembocadura (no se ve).
- `alturaBase` es una guía sin ruido: el terreno debe atenuar su ruido dentro de explanadas, caminos y cauces. Para
  saber dónde, puede usar `esZonaLibre`, `EXPLANADAS` y `distanciaAgua`.

## Cómo probar

- `npx vitest run tests/unit/mundo-datos.test.ts`
- Banco: `npx vite --port 5186 --strictPort` → `http://localhost:5186/cronicas-tres-coronas/bancos/mapa.html?vista=mundo`
  (botones para Castelvar, Robledo y los demás pueblos). Rojo: casa. Naranja: edificio con nombre. Negro: quemada.
  Amarillo: lugares. Magenta: carteles. Cian: inicio con su dirección.

## Capturas (docs/screenshots/02/)

`banco-mapa-mundo.png`, `banco-mapa-castelvar.png`, `banco-mapa-robledo.png`, `banco-mapa-vadoclaro.png`,
`banco-mapa-norhelm.png`, `banco-mapa-lunargenta.png`, `banco-mapa-grakhar.png`, `banco-mapa-escarcha.png`,
`banco-mapa-hojaverde.png`.

## API pública (resumen)

- Tipos:
  - Geometría: `P2`, `Rect`, `Polilinea`.
  - Regiones: `Region`, `IdRegion`.
  - Relieve y agua: `MontanaBorde`, `Colina`, `Rio`, `PuntoRio`, `Lago`, `Explanada`.
  - Caminos: `Recorrido`, `IdRecorrido`, `Hito`, `Cruce`, `Puente`.
  - Lugares: `LugarInteres`, `PiezaEscena`.
  - Pueblos: `PlanoPueblo`, `Muralla`, `PuertaMuralla`, `TorreMuralla`, `EdificioColocado`, `ObjetoColocado`,
    `ArbolColocado`, `Calle`, `Plaza`, `Barrio`, `Campo`.
  - Streaming: `ElementoMundo`.
- Tablas:
  - Regiones y relieve: `REGIONES`, `MONTANAS_BORDE`, `PICO_CENICIENTO`, `COLINAS`, `SUELO_BASE`, `EXPLANADAS`.
  - Agua: `RIOS`, `RIO_ALBO`, `ARROYO_ROBLES`, `LAGO`.
  - Caminos: `RECORRIDOS`, `RECORRIDO_POR_ID`, `PUENTES`.
  - Lugares y pueblos: `LUGARES`, `PUEBLOS`, `PUEBLO_POR_ID`, `MURALLA_CASTELVAR`.
  - Arranque y elementos: `INICIO`, `ELEMENTOS`, `PUNTOS_TP`.
- Funciones:
  - Terreno: `regionEn`, `biomaEn`, `zNieve`, `alturaNatural`, `alturaBase`, `aguaEn`, `distanciaAgua`,
    `radioOrillaLago`, `esZonaLibre`, `esManchaDeBosque`.
  - Caminos: `recorridoDe`, `caminosSinRecorrido`, `lineaPropia`, `hitosDe`, `crucesDeCaminos`.
  - Pueblos y celdas: `rectDeEdificio`, `elementosEnCelda`, `caminosEnCelda`, `puebloEn`.
  - Geometría: `esquinas`, `solapanRect`, `puntoEnRect`, `crearPolilinea`, `puntoEnPolilinea`,
    `cercanoEnPolilinea`, `rotHacia`, `suave`, `ruidoValor`.
- Convención de `rot`: la de `Object3D.rotation.y`. La fachada (local +Z) mira a (sin rot, cos rot). Las piezas
  alargadas tienen otra:
  - Tramos de muralla y vallas: el largo va por la X local (rot = atan2(−dz, dx)).
  - Puentes: el largo va por la Z local, a lo largo del camino.
  - Embarcadero: el largo va por la X local.

## Pedidos a la integración

1. Exportar `mundo.ts` desde `src/content/index.ts` si se quiere (no lo he tocado). Si se hace, revisar que el
   validador no se queje.
2. `Clima` no tiene «ventisca». Ahora va como `nieve` con intensidad 1 y una nota.
3. `Camino` (types.ts) no tiene `id`. Si se le añade, que coincida con `IdRecorrido` (`atajo-robledal`, etc.).
4. Las 12 mazmorras nuevas no están en `dungeons.ts`. Los lugares solo guardan su id como texto.
5. Catálogo (`OBJETOS`) por si se amplía: `altar`, `cofre`, `barca`, `armas-clavadas`, `totem`, `diana`,
   `atalaya` y un árbol partido.
6. `puente-madera` mide 6 × 3 m y los puentes miden de 10 a 24 m. `pueblos` debe estirarlo o encadenar piezas;
   el de piedra no tiene modelo.
7. Terreno: la Cascada de Escarcha necesita un salto de agua (no está en los datos).
8. Licencias: ninguna fila nueva (solo datos y código).

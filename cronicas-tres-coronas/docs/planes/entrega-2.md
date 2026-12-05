# Plan · Entrega 2 · Mundo

**Estado:** propuesta, pendiente de aprobación de Emil.
**Fuentes:** `PROMPT_ENTREGA_2.md` y el material de lore/arte/ciudades que subió Emil, `INICIO_CLAUDE_CODE.md` (§4, §7,
§9, §10), `RUBRIC.md`, `docs/ciudades/00_MAPA.md`, `01_CASTELVAR.md`, `02_ROBLEDO.md` y la `BIBLE.md` nueva.

## Lo que ya he comprobado

| Comprobación | Resultado |
| --- | --- |
| Descarga de packs Quaternius (CC0, versión Standard gratuita) | ✅ Los tres bajan desde esta sesión: **Stylized Nature MegaKit** (68 modelos), **Medieval Village MegaKit** (~180 piezas modulares) y **Fantasy Props MegaKit** (94 objetos). No hace falta que los subas como Release |
| Texturas CC0 para el suelo (AmbientCG, Poly Haven) y paquetes npm (`three.quarks`, `postprocessing`) | ✅ Accesibles |
| Coordenadas de los documentos frente a `src/content/` | ✅ Asentamientos y mazmorras coinciden exactamente (prototipo × 4). La hora de inicio (07:15 en Robledo) ya está en `INTRO` |
| Caminos | ⚠️ El contenido tiene **9 caminos**; `00_MAPA.md` añade un décimo, el **Atajo del Robledal** (Robledo–Grakhar, con la Torre Vigía Rota). Según la regla, manda el contenido: ver «Decisiones» |
| Radio de las ciudades | ℹ️ El radio del contenido × 4 (Castelvar 288 m) es mayor que el «radio de diseño» del documento (130 m). No choca: el documento lo explica (las ciudades no crecen al ritmo del mapa). Se usa el de diseño para construir y el del contenido como zona de la ciudad (nombre en pantalla, clima, música) |

### Qué traen los packs y qué hay que fabricar

- **Naturaleza:** robles comunes, pinos, árboles retorcidos y secos (5 variantes de cada), arbustos, helechos, flores,
  hierbas, setas, rocas y piedras de camino. Texturas pintadas a mano, del mismo estilo que los personajes. **Falta:**
  agua, montañas lejanas y suelo → agua por shader, montañas en el propio terreno y suelo con texturas CC0 de AmbientCG
  pasadas a la paleta de la Biblia.
- **Aldea medieval:** son **piezas sueltas** (paredes de yeso y de piedra, entramado, ventanas, puertas, balcones,
  tejados de teja curva, chimeneas, escaleras, vallas, carro). **No trae casas montadas, murallas, torres ni puertas
  de ciudad.** → Las casas y los edificios con nombre se **montan con un script** a partir de recetas de piezas, y la
  muralla, las torres, las puertas con rastrillo, la fuente y el molino se generan por código **con las texturas del
  kit** (piedra irregular, ladrillo, madera), para que todo sea del mismo estilo.
- **Accesorios:** puestos de mercado, barriles, cajas, carros, estandartes, faroles, antorchas, yunque, bancos… para
  vestir plazas, forja y mercado.
- **Estatua de Santa Lumen:** el cuerpo base de Quaternius en pose quieta, con material de piedra.
- **Estilos `norteno`, `elfico` y `orco`:** ningún pack los cubre. Para la «versión básica» que pide esta entrega:
  las piezas del kit recoloreadas a la paleta de su reino (madera oscura y tejado de turba con nieve en el norte; yeso
  marfil y tejados verdín en lo élfico) y, para Grakhar, tiendas de cuero sobre costillas generadas por código. Las
  versiones completas, con tallas de dragón o puentes entre árboles, quedan para cuando toque cada ciudad.

## Fase 0 · Preparación (sesión principal, antes de cualquier subagente)

1. **Documentos:** sacar los 28 archivos de `MATERIAL_ENTREGA_2.md` a su ruta, comprobar que son 28 y borrar el
   material. Combinar `docs/BIBLE.md`: la dirección de arte nueva manda (estilo, paletas, arquitectura, vestuario, luz,
   postales) y se conservan mis partes técnicas (tabla de razas con medidas reales, tuberías de personajes,
   presupuestos).
2. **Choques con `src/content/`:** repaso completo (nombres, ids, coordenadas, misiones, banderas). Lo que choque se
   corrige **en el documento** y te lo cuento en la entrega.
3. **Contenido nuevo como datos validados** (no se usan aún en el juego):
   - el gremio `aventureros` con sus rangos y su sede;
   - las misiones `ave1`–`ave6`;
   - los NPC `valeria`, `tobias`, `nessa`, `kael`, `mirta`, `fenn` y `gruk`;
   - las 12 mazmorras nuevas;
   - los enemigos marcados «(nuevo)»;
   - las conversaciones de `docs/lore/npc/`: 3 opciones por NPC, con condición, tirada y efecto, y la **afinidad**
     (−10…+10).
   - Tipos nuevos en `src/content/types.ts`. El validador comprueba que los ids existen, que las condiciones y los
     efectos usan banderas y objetos reales y que cada respuesta tiene como máximo 4 frases. Habrá pruebas unitarias
     de todo.
4. **Datos del mundo en `src/content/mundo.ts`:**
   - caminos con su recorrido;
   - los 12 lugares de interés;
   - regiones y biomas (`01_MUNDO.md`);
   - el río Albo y el Lago Espejo;
   - la tabla de luz por hora y por región de la Biblia;
   - la composición de Castelvar y Robledo: edificios con nombre en su posición, calles, barrios y casas.
5. **Paquetes** (los instalo yo, no los subagentes): `three.quarks` y `postprocessing`.
6. **Tipos y eventos compartidos en `src/core/`:**
   - celdas: `IdCelda`, el estado de cada celda y los eventos `celdaCargada` y `celdaLiberada`;
   - regiones: el evento `regionCambiada`;
   - clima: el tipo `Clima`;
   - la interfaz `Mundo`: altura del suelo, región en un punto, qué asentamiento hay cerca y puntos de teletransporte
     para `__dbg`.
7. **Tuberías de recursos** (`npm run assets:mundo`, en `tools/`, como la de personajes):
   - **Vegetación y rocas:** un archivo por bioma, mallas con LOD y un impostor (tarjeta) para lo lejano. Las texturas
     se comparten en atlas: una llamada de dibujo por especie y por celda.
   - **Casas:** las 6 variantes de Castelvar (estrecha de 2 plantas, ancha de 2, con soportal, con tienda abajo,
     esquina y noble con torrecilla) se montan pieza a pieza y se **fusionan en una malla por variante**, para dibujarlas
     con InstancedMesh. Robledo usa 3 variantes de una planta (teja o paja).
   - **Edificios con nombre:** el Palacio, el Grifo Dorado, el Templo, la Rosa de los Vientos y los demás, cada uno
     montado y fusionado.
   - **Muralla, torres y puertas:** generadas por código con las texturas del kit.
   - **Texturas:** en WebP, como los personajes (KTX2 queda pendiente: aquí no hay herramienta de compresión; si la
     memoria del S25 lo pide, se cambia).
   - **Licencias:** todo anotado en `LICENSES.md`.

## Fase 1 · Subagentes en paralelo (uno por carpeta)

Cada uno lee antes `CLAUDE.md`, `ENGINE_CONTRACT.md`, `BIBLE.md` y `RUBRIC.md`, solo toca su carpeta, informa en
`docs/progress/<agente>.md` y no instala paquetes, no usa git y no hace `build`.

| Agente | Carpeta | Qué hace |
| --- | --- | --- |
| **terreno** | `src/world/terreno/` | Alturas deterministas del mapa entero: montañas infranqueables al norte y al oeste, el **Pico Ceniciento** al este (siempre visible), colinas, el cauce del **río Albo** y la cuenca del **Lago Espejo**, nieve desde Z −700 y ceniza en la Marca. **Celdas de 128 m con streaming:** 3 × 3 con detalle y 5 × 5 con LOD bajo; el anillo del horizonte (montañas y Pico) siempre cargado. Mezcla de texturas por bioma, agua (río y lago), colisión de Rapier por celda y vegetación instanciada por bioma desde los datos. Carga repartida en varios fotogramas para no dar tirones |
| **pueblos** | `src/world/pueblos/` | Coloca asentamientos, caminos y lugares desde los datos. **Castelvar completo por fuera:** muralla elíptica en 8 tramos con paseo de ronda, 8 torres, 3 puertas con rastrillo, barrios, calle Mayor de adoquín, plaza con la fuente y el mercado, los 12 edificios en su sitio y **48 casas** en 6 InstancedMesh con ventanas que se encienden de noche. **Robledo completo:** plaza con el roble de 22 m, pozo y tablón, el molino con la rueda girando, el Jabalí Tuerto, la Casa de la Alcaldesa, la **granja Ferrán quemada**, 14 casas, campos, cercas y el puentecillo. **Los otros 6 asentamientos** en versión básica con su estilo. **Caminos** de tierra con hitos cada 100 m y carteles en los cruces. **Los 12 lugares de interés** como escenas sencillas. Colisiones de paredes y muralla |
| **luz** | `src/render/` | Cielo y sol con la **tabla de luz de la Biblia** (amanecer, día, atardecer y noche, con los colores exactos), niebla por hora y por región, ajustes por región (Norhelm más frío, luz verde en Sylvaren, cielo naranja en la Marca), el **Pico que brilla rojo de noche**, luz de borde en personajes, **bloom a media resolución** con `postprocessing` (apagado en calidad baja) y emisivos de ventanas y antorchas. Respeta la regla «nunca negro sobre negro» que se arregló en la 1b |
| **clima** | `src/render/vfx/clima/` | Partículas con **three.quarks** en un solo renderizador agrupado (≤ 2.000 visibles): lluvia en el Valle, **nieve en Norhelm**, **ceniza en la Marca**, humo de chimeneas, la **columna de humo negro de la granja Ferrán** (los 3 primeros días), hojas, polen y luciérnagas. Clima por región con cambios suaves |

La **interfaz** apenas cambia en esta entrega: el nombre de la región o la ciudad al entrar y el panel F3 con las
llamadas de dibujo por sistema. Eso lo hago yo en la integración, sin otro subagente.

## Fase 2 · Integración (sesión principal)

- Unir los sistemas y arreglar lo que cruza carpetas.
- **Empezar en Robledo a las 07:15** del día 1, mirando a la plaza, con el humo de la granja al fondo.
- **`__dbg`:**
  - `tp('castelvar' | 'robledo' | lugar)`;
  - `setTime`, `clima`;
  - un **recorrido automático** Robledo → Castelvar → Lago por los caminos.
- **Autotests nuevos:**
  - **recorrido:** el bot camina los tres tramos a pie y falla si cae bajo el suelo, encuentra un hueco sin
    colisión o hay un fotograma de más de 100 ms al cargar celdas;
  - **celdas:** se cargan y se liberan bien y la memoria no crece sin parar;
  - **presupuesto:** llamadas de dibujo y triángulos medidos en la plaza de Castelvar, en la de Robledo y en el campo.
- **Combate:** el campo de práctica se queda en el mismo sitio relativo a Robledo; los enemigos no aparecen dentro de
  las casas.

## Fase 3 · Puertas y entrega

| Puerta | Cómo se demuestra |
| --- | --- |
| **30 fps en Castelvar con ≤ 300 llamadas** | Capturas con el **panel F3** en la plaza y en la Puerta Sur. ⚠️ Aquí los fps son de un Chromium sin tarjeta gráfica (sale 8–25 fps sin significado): las llamadas y los triángulos sí son reales. **Los 30 fps los confirmas tú en el S25** con F3 abierto |
| **Postales 1, 2 y 7** (Puerta de Castelvar al atardecer con el Pico rojo, plaza de Robledo por la mañana con el humo, el héroe en una colina mirando el valle) | Capturas a 915 × 412 y 412 × 915. Un **subagente crítico que no ha visto el código** las puntúa con `RUBRIC.md`; si no aprueban (media < 7 o algún fallo inmediato), corrijo y repito |
| **Robledo → Castelvar → Lago a pie sin caídas, huecos ni tirones** | El autotest «recorrido» en verde, más un vídeo corto o una secuencia de capturas del recorrido |
| **Todo en verde** | typecheck, test, validate-content, smoke y autotests; `docs/entregas/02.md` con la evidencia |
| **Enlace de Pages** | ⚠️ Ver «Decisiones»: el repo `cronicas-tres-coronas` todavía no existe y desde esta sesión solo llego al repo `emil` |

## Presupuestos (de `00_MAPA.md` e `INICIO_CLAUDE_CODE.md` §7)

| Zona | Llamadas | Triángulos | Cómo |
| --- | --- | --- | --- |
| Castelvar | ≤ 300 | ≤ 500.000 | Muralla en 8 tramos fusionados, casas en 6 InstancedMesh, edificios fusionados, mercado en una instancia, vegetación con LOD, sombras solo cerca |
| Robledo y aldeas | ≤ 200 | ≤ 350.000 | Robles con LOD, campos como plano con textura, hierba solo en los bordes |
| Campo | ≤ 150 | ≤ 300.000 | Una llamada por especie y por celda, impostores a lo lejos |

**Peso:** el juego crece mucho (calculo 25–45 MB de recursos del mundo). En Pages se descarga por regiones y se guarda
en caché. El **HTML único** lo lleva todo dentro, así que pasará de 13 MB a unos **40–60 MB** (ver «Decisiones»).

## Riesgos

- **Rendimiento real:** solo se ve en el S25. Si no llega a 30 fps, el primer recorte es la sombra y la distancia de
  vegetación por nivel de calidad; el segundo, la densidad de hierba.
- **Montar casas por script** desde piezas sueltas puede dejar huecos o piezas solapadas. Para evitarlo, habrá un banco
  `bancos/edificios.html` con captura de cada variante antes de colocarlas.
- **Tamaño de la entrega:** es la más grande hasta ahora. Si algo no cabe con calidad, entrego primero Castelvar,
  Robledo, los caminos y el día y la noche, y dejo los asentamientos básicos y los lugares de interés en una segunda
  vuelta, avisándote.

## Decisiones que necesito de Emil

1. **Atajo del Robledal (Robledo–Grakhar):** el contenido no lo tiene. Lo recomendado es añadirlo como camino nuevo
   (no cambia nada de lo que existe y lleva a la Torre Vigía Rota). La alternativa es dejar solo los 9 caminos del
   contenido.
2. **Enlace de Pages:**
   - **(Recomendado)** Creas el repo vacío `cronicas-tres-coronas` en GitHub y lo añades a esta sesión: subo el
     historial y activo Pages con GitHub Actions.
   - Seguir con el HTML único, sin enlace.
3. **HTML único de 40–60 MB:**
   - **(Recomendado)** Mantenerlo como respaldo para probar sin internet, aunque pese más.
   - Dejar de generarlo cuando haya Pages.

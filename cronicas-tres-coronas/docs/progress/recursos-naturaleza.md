# Informe · recursos-naturaleza (entrega 2)

## Qué funciona

- **Tubería `npm run assets:naturaleza`** (`tools/mundo-naturaleza.ts`, utilidades en `tools/mundo-comun.ts`). Hace todo
  en unos 50 s. Argumentos: `[id…]` para una o varias especies, `modelos` para todas las especies sin suelos y `suelos`
  para solo los suelos. Sin argumentos lo hace todo y escribe
  `public/assets/mundo/naturaleza/TAMANOS.txt`.
- **16 especies de `NATURALEZA`**, cada una en `public/assets/mundo/naturaleza/<archivo>.glb`:
  - nodos `v0…vN` con el número de variantes del catálogo;
  - si la especie lleva `lod`, además los nodos `vN_lod` y un nodo `impostor`.
- **Modelos del kit tal cual** (Stylized Nature MegaKit, CC0), escalados a la altura del catálogo con una variación de
  ±10 % entre variantes:

  | Especie | Modelo del kit |
  | --- | --- |
  | roble | CommonTree 1–5 |
  | pino | Pine 1–5 |
  | retorcido | TwistedTree 1–5 |
  | seco | DeadTree 1–5 |
  | arbusto | Bush_Common y Bush_Common_Flowers |
  | helecho | Fern_1 |
  | flores | Flower_3 y Flower_4 (en grupo y sueltas) |
  | hierba | matojos de 3 a 5 Grass |
  | setas | Mushroom_Common y Mushroom_Laetiporus |
  | roca | Rock_Medium 1–3 |
  | roca-grande | composiciones de 2–3 Rock_Medium a 6 m |
  | piedras | grupos de 3–5 guijarros (Pebble) |

- **Especies derivadas:**
  - **roble-grande:** CommonTree_1 a 22 m, copa 1,3 veces más ancha y raíz ensanchada en la base.
  - **pino-nevado:** Pine 1, 2 y 4 con nieve. La nieve se pone por color de vértice en las caras de las cartas que
    miran arriba y en la parte alta (blanco #F2F5F8, sombra azulada #C2D2E4).
  - **arbol-palido** (Sylvaren): TwistedTree 1, 3 y 5 a 24 m, con la corteza en «madera de luna» y las hojas de jade a
    plata (#3E7C68 → #7AC4A6 → #E0F2E8).
  - **junco:** hierba alta estrecha teñida de verde a paja.
- **Materiales: 1 o 2 por especie** (`<id>_corteza` y `<id>_hojas`; `<id>_impostor` aparte), compartidos por todas las
  variantes y sus LOD.
  - Las especies con varias texturas usan un atlas: arbusto (dos máscaras de hoja y las flores) y flores (hojas y
    pétalos).
  - **Hojas:** alphaTest (`MASK`, corte 0,45) y doble cara por geometría. Cada carta se duplica con el orden de vértices
    invertido y la misma normal hacia fuera de la copa (`doubleSided` = false a propósito; con `DoubleSide`, three
    invertiría la normal de la cara trasera y saldrían cartas negras). En `extras` lo pone: `dobleCara: 'geometría duplicada'`.
- **Calidad (lo que evita el aspecto plano):**
  - Las máscaras de hoja del kit (blancas) se pintan con un borde algo más oscuro en cada hoja y un ruido suave.
  - El color lo dan los colores de vértice: un degradado de la copa con la paleta de la Biblia (oscuro dentro y abajo,
    claro fuera y arriba) y una pizca de variación por carta.
  - Las normales de la copa miran hacia fuera de un elipsoide y algo hacia arriba. Así las hojas de abajo no se ven
    negras.
  - La corteza conserva la oclusión del kit (tiene mapa normal) y oscurece el pie del tronco.
  - Las rocas llevan las normales suavizadas por debajo de 65° y un mapa normal sacado de la luminancia de su textura.
  - Las texturas con alfa se dilatan bajo el alfa, para que no salgan bordes oscuros con los mipmaps.
- **LOD:**
  - Corteza y rocas: simplificación con meshoptimizer al ~25 %.
  - Hojas: se queda el ~38 % de las cartas, agrandadas. Total del LOD: entre el 25 % y el 33 % de los triángulos.
- **Impostor:** dos planos en cruz (8 triángulos) con un atlas de 2 vistas, frente y lado, en WebP con alfa.
  - Se renderiza en la propia tubería con Playwright y three en Chromium, al doble de resolución y reducido después.
  - El sampler va en `CLAMP_TO_EDGE`, para que no salga una raya arriba del impostor.
  - Las normales de los planos miran casi hacia arriba, para que la luz no cambie al girar.
- **Nodos sin transformación:** la geometría va en metros y float. No uso `meshopt()`, que cuantiza las posiciones y
  mete escala y traslación en el nodo. Solo se cuantizan normales y colores, con compresión `EXT_meshopt_compression`
  (FILTER). `terreno` puede tomar `mesh.geometry` tal cual para InstancedMesh.
- **Origen y extras:** el origen está en la base del tronco, a ras de suelo. En los `extras` de la escena van `alto`,
  `tronco`, `variantes` y `lod`; en cada nodo, `triangulos`.
- **Suelos:** `public/assets/mundo/suelo/<id>_color.webp` y `<id>_normal.webp` a 512 px, para los 9 ids de `SUELOS`.
  - Se bajan con curl los zip 1K-JPG de AmbientCG a `assets-raw/ambientcg/<Asset>/` (80 MB).
  - Las texturas son mosaicos sin costura: se hace un mosaico 3 × 3, se reduce y se recorta el centro.
  - Se quitan las manchas de gran escala, para que no dibujen cuadrícula al repetirse.
  - Se pasan a la paleta de la Biblia.
  - `suelos.json` guarda, para cada suelo, su fuente, su licencia y los metros por repetición recomendados.
- **Banco** `bancos/naturaleza.html?especie=…|grupo=arboles|plantas|rocas|todo&suelo=…|todos&modo=lod|impostor&cerca&cam=…`:
  - Muestra el héroe guerrero de 1,84 m, el LOD y el impostor al lado, y el suelo con sus texturas.
  - La luz es la de `bancos/heroicos.ts`.
  - `window.__banco.info()` da las llamadas de dibujo y los triángulos.
- **Prueba:** `tests/unit/naturaleza-recursos.test.ts`, 26 en verde. Comprueba para cada especie:
  - que existe un .glb con sus variantes, sus `_lod` y su `impostor` (y que no sobra ninguno);
  - que los nodos no llevan transformación, que no pasa de 3 materiales y que la altura de `v0` está entre 0,6 y 1,5
    veces la del catálogo;
  - que el LOD tiene menos de la mitad de triángulos;
  - y además que la carpeta pesa ≤ 12 MB y que existen los 18 archivos de suelo.
- `npm run typecheck`: sin errores en mis archivos. Los errores actuales están en `tools/mundo-edificios-*.ts`, que no
  son míos.

## Números (triángulos ya con las caras duplicadas de las hojas)

| Especie | KB | Triángulos por variante | LOD |
| --- | --- | --- | --- |
| roble | 1057 | 8185/6986/5305/4852/4482 | 2421/2117/1809/1444/1449 |
| roble-grande | 385 | 8185 | 2421 |
| pino | 742 | 4717/4418/5426/4580/2804 | 1222/1013/1454/1595/1146 |
| pino-nevado | 507 | 4717/4418/4580 | 1222/1013/1635 |
| retorcido | 2050 | 11916–13126 | 3424–4057 |
| arbol-palido | 1430 | 11916/12789/13126 | 3478/3810/4109 |
| seco | 1034 | 5648–6557 | 1406–1632 |
| arbusto | 295 | 1800/2736 | 604/1110 |
| helecho / flores / hierba | 25 / 138 / 67 | 576 / 570–3380 / 930–1864 | — |
| setas / piedras / junco | 88 / 91 / 61 | 880–3216 / 230–528 / 2608–3200 | — |
| roca / roca-grande | 173 / 194 | 244–522 / 864–1108 | 62–130 / 216–276 |

- Todos los impostores tienen 8 triángulos.
- **Peso:** naturaleza 8,14 MB (objetivo ≤ 12) y suelos 1,36 MB.
- **Texturas:** corteza 1024 de color y 512 de normal; hojas 512; impostor de unos 512 de alto.
- **Llamadas en el banco** (sin InstancedMesh, cada copia es un objeto): 55 llamadas con 14 árboles en fila y 246.000
  triángulos (incluidas las sombras).
- **Llamadas en el juego:** con InstancedMesh por variante y material serán unas 2 por variante de árbol (corteza +
  hojas) y 1 por planta.

## Capturas (`docs/screenshots/02/`)

`naturaleza-arboles-h/v`, `plantas-h/v`, `rocas-h/v`, `roble-h/v`, `roble-grande-v`, `pino-nevado-h` (sobre nieve),
`seco-h` (sobre ceniza), `arbol-palido-h` (sobre musgo), `junco-h` (sobre arena), `lod-h`, `impostor-h`, `cerca-h`,
`horizonte-h`, `suelos-h/v`.

Las he revisado una a una. Durante el trabajo corregí:

- árboles enterrados: el `meshopt()` metía una transformación en el nodo;
- pinos con la parte de abajo negra;
- roble-grande con el tronco en cono;
- una raya encima de los impostores;
- rayas verticales en los suelos: un error de canales que arreglé.

## Decisiones y lo que falta o conviene saber

- **Radio real del tronco a 1 m** (percentil 85) frente a `tronco` del catálogo:

  | Especie | Real | Catálogo |
  | --- | --- | --- |
  | roble | 0,73 | 0,45 |
  | roble-grande | 2,3 | 1,4 |
  | pino | 0,44 | 0,40 |
  | retorcido | 0,60 | 0,40 |
  | arbol-palido | 1,9 | 1,1 |
  | seco | 0,43 | 0,35 |

  Los troncos estilizados del kit son gruesos. Ver «Pedidos».
- **Rocas:** son las del kit (244–522 triángulos), talladas a planos y con las normales suavizadas. De cerca se nota
  la talla en planos (es el estilo del pack), pero ya no se ven facetas planas. Subdividirlas queda como mejora posible.
- **Hierba y junco** van con la geometría duplicada (930–3.200 triángulos por matojo): conviene usarlos con densidad
  moderada y solo en el anillo cercano.
- **Sombras en las hojas:** las hojas deben proyectar sombra pero **no recibirla** (`receiveShadow = false` en
  materiales con alphaTest). Si la reciben, con las normales hacia fuera sale acné de sombra en rayas. El sombreado
  interior ya va en los colores de vértice. El banco lo hace así; con `?sombraHojas` se ve el problema.
- **Mipmaps y alphaTest:** de lejos las copas se aclaran un poco. Si se nota en el S25, conviene `alphaToCoverage` con
  MSAA o pasar al impostor antes.
- **Repetición de los suelos:** a muchos metros se adivina la cuadrícula de 4 m (sobre todo en el musgo). La debe
  romper el shader del terreno, con escala doble o ruido de mezcla.

## Filas para `public/assets/LICENSES.md`

| Recurso | Autor / fuente | Licencia | Uso |
| --- | --- | --- | --- |
| Stylized Nature MegaKit (modelos y texturas) | Quaternius, https://quaternius.com | CC0 1.0 | `assets/mundo/naturaleza/*.glb` (retocados: escala, tintes, colores de vértice, LOD e impostores) |
| Grass004 | AmbientCG, https://ambientcg.com/a/Grass004 | CC0 1.0 | `suelo/hierba_*` |
| Ground103 | AmbientCG, https://ambientcg.com/a/Ground103 | CC0 1.0 | `suelo/tierra_*` |
| Ground079S | AmbientCG, https://ambientcg.com/a/Ground079S | CC0 1.0 | `suelo/camino_*` |
| PavingStones070 | AmbientCG, https://ambientcg.com/a/PavingStones070 | CC0 1.0 | `suelo/adoquin_*` |
| Rock030 | AmbientCG, https://ambientcg.com/a/Rock030 | CC0 1.0 | `suelo/roca_*` |
| Snow006 | AmbientCG, https://ambientcg.com/a/Snow006 | CC0 1.0 | `suelo/nieve_*` |
| Ground110 | AmbientCG, https://ambientcg.com/a/Ground110 | CC0 1.0 | `suelo/ceniza_*` |
| Ground093C | AmbientCG, https://ambientcg.com/a/Ground093C | CC0 1.0 | `suelo/arena_*` |
| Ground037 | AmbientCG, https://ambientcg.com/a/Ground037 | CC0 1.0 | `suelo/musgo_*` |

## Pedidos a la integración

1. **`src/core/catalogo-mundo.ts`:** subir `tronco` a lo medido, o que `terreno` lea `extras.tronco` medido. Valores:
   roble 0,7; roble-grande 2,2; retorcido 0,6; arbol-palido 1,9; seco 0,45.
2. **`terreno`:**
   - hojas con `receiveShadow = false`;
   - usar los nodos `vN` tal cual (sin transformación);
   - una InstancedMesh por variante y material;
   - el impostor a partir de unos 80–120 m.
3. Añadir `bancos/naturaleza.html` a la lista de bancos si la hay.
4. Las filas de licencias de arriba.
5. **`npm run typecheck` falla por `tools/mundo-edificios-*.ts`** (no es mío): `sharp` como espacio de nombres y
   conversiones de tuplas.

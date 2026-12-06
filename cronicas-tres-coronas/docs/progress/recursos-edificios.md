# Recursos: edificios, muralla y objetos (Entrega 2)

Subagente «recursos-edificios». Tubería `npm run assets:edificios` (`tools/mundo-edificios.ts`) que genera todos los
ids de `EDIFICIOS`, `MURALLA` y `OBJETOS` de `src/core/catalogo-mundo.ts` en
`public/assets/mundo/{edificios,muralla,objetos}/<archivo>.glb`, con texturas WebP compartidas en
`public/assets/mundo/texturas/`. Hay un banco de pruebas en `bancos/edificios.html` y una prueba en
`tests/unit/edificios-recursos.test.ts` (55 casos, todos en verde).

## Qué funciona

- **Tubería** (`npx tsx tools/mundo-edificios.ts [ids…|texturas]`, unos 7 s en total):
  - `mundo-edificios-texturas.ts`: 47 WebP. El color va a 1024, el normal a 512 y el ORM a 256. Tabla `MATERIALES` compartida.
  - `mundo-edificios-geo.ts`: lector de piezas del kit, `Constructor` (una malla por material, anclas, primitivas
    generadas con UV en metros), soldado, simplificación y un escritor GLB propio con meshopt.
  - `mundo-edificios-piezas.ts`: plantas de fachada por cadena de caracteres, tejados del kit y generados, chimeneas, zócalos…
  - `mundo-edificios-recetas.ts`: las 27 recetas de edificios.
  - `mundo-edificios-objetos.ts`: muralla y 24 objetos.
  - `mundo-edificios-estatua.ts`: la estatua de Santa Lumen.
  - `mundo-edificios-sonda.ts`: herramienta de desarrollo que lista los triángulos por material de un .glb.
  - Escribe `public/assets/mundo/edificios/MEDIDAS.txt` con triángulos, peso, mallas y caja de cada pieza.
- **Convenciones**:
  - Origen en el centro de la planta y a ras de suelo; la puerta mira a +Z.
  - Una malla (nodo) por material, con el nombre del material del kit: `Plaster`, `WoodTrim`, `UnevenBrick`,
    `RoundTiles`, `RockTrim`, `Brick`, `RedBrick`, `MetalOrnaments`, `Trim_*`…
  - Materiales propios: `Caliza`, `Paja`, `Turba`, `Nieve`, `Cuero`, `Hueso`, `Toldo`, `Estandarte`, `Estatua`,
    `Vine`, `Agua`, `Fuego` y `RoundTiles_Verdin`.
  - Material emisivo `Ventana`: el vidrio del kit pasa a llamarse `Ventana`. Lleva `KHR_materials_emissive_strength` a 0
    de día; de noche se sube.
- **Las 6 casas de Castelvar son distintas**:

  | Casa | Cómo es |
  | --- | --- |
  | estrecha | Hastial a la calle. |
  | ancha | Cumbrera paralela y balcón. |
  | soportal | Planta baja porticada con pilares de caliza. |
  | tienda | Escaparates, toldo a rayas y piso volado. |
  | esquina | Tejado en cruz y dos puertas. |
  | noble | Tres plantas, puerta redonda, balcón y torrecilla redonda. |

- **Aldea y otros estilos**:
  - Aldea: teja, paja (tejado generado y grueso) y larga (vivienda + cuadra de piedra bajo un tejado).
  - Norteña: troncos oscuros, turba, nieve y cabezas de dragón.
  - Élfica: yeso marfil, ventanas de arco, cuatro aguas curvado en cobre verdín y pináculo.
  - Orca: tienda de cuero sobre costillas de hueso, con colmillos y tótem.
- **Edificios con nombre reconocibles**:
  - palacio: cuerpo central, dos alas, torres redondas, escalinata y torre del homenaje almenada de 26 m.
  - templo: nave con contrafuertes, rosetón de vidriera (`Ventana`) y campanario abierto con campana.
  - grifo-dorado: posada grande con balcón corrido y cartel.
  - botica, forja (abierta, con fragua `Fuego` y chimenea grande), cuartel (torre almenada), casa-consejo (linterna
    de verdín), orfanato, establos, rosa-vientos, jabalí-tuerto (paja), casa-alcaldesa, molino (con ancla `rueda`)
    y capilla.
- **Granja Ferrán quemada**: hollín por vértice (más negro arriba), tejado medio hundido con vigas a la vista,
  esqueleto carbonizado del granero, cascotes y anclas `humo`.
- **Muralla** (material `Caliza`, UV en metros):
  - `tramo`: 1 m a lo largo de X, exterior a +Z, paseo de ronda a 6,8 m, una almena por metro y zarpa exterior.
  - `torre`: ∅ 8 m, terraza almenada.
  - `puerta`: 12 × 6 × 11 m, paso de 4 × 5 con rastrillo a medio subir.
- **Estatua** (fuente de la plaza): cuerpo UBC `Superhero_Female` posado en la CPU con el primer fotograma de
  `Idle_Torch_Loop` de la UAL1 (solo rotaciones).
  - Lleva una túnica ajustada por cortes de altura y sector sobre los vértices ocultos; quedan a la vista antebrazos, manos, cuello y cabeza.
  - Añade una capucha y una llama de piedra en la mano alzada.
  - Todo va en un solo material, `Estatua`.
  - Se eligió así por coherencia de proporciones con los héroes (mismo cuerpo base) y sin escultura a mano.
- **Objetos**: del Fantasy Props MegaKit y del Medieval Village (pozo, puesto, barril, caja, saco, carro, banco,
  farol con `Ventana`, antorcha, yunque, valla, cartel, tablón…), más piezas generadas:
  - fuente, muro de piedra seca, hito, puente, embarcadero, ruinas, tumba y hoguera;
  - el estandarte: tela con el grifo de Castelvar en azul real y oro.
- **Banco** `bancos/edificios.html?…`:
  - Parámetros: `id=a,b`, `fila=casas|nombre|muralla|objetos`, `noche=1`, `ancho=` (ancho de fila antes de
    saltar), `cam=` y `giro=`.
  - Pone un maniquí de 1,8 m junto a cada pieza y usa una luz como la de heroicos.
  - De noche, `Ventana` brilla con `emissiveIntensity` 3 y hay luces puntuales en las anclas `luz`.
  - Expone `window.__banco.info()` con draw calls, triángulos y medidas.
- **Prueba** `tests/unit/edificios-recursos.test.ts`:
  - Hay un .glb por id.
  - Todos los materiales tienen nombre, están en la lista compartida y aparecen una sola vez (una malla por material).
  - `Ventana` está en todas las casas instanciadas y en el farol.
  - Se cumplen los presupuestos de triángulos.
  - Los muros no exceden la planta en más del 10 %, lo construido a ras de suelo la cubre (−10 %), el alto queda
    dentro del ±10 % y el origen está centrado.
  - La muralla cumple largo, grueso, alto, diámetro y hueco.
  - Todas las texturas referenciadas existen.

## Números

- **Triángulos**:
  - Casas instanciadas: entre 1098 (tienda orca) y 5800, todas ≤ 6000.
  - Edificios con nombre: entre 5021 (capilla) y 17 967; el palacio llega a 39 182 (≤ 40 000).
  - Muralla: tramo 38, torre 542, puerta 788.
  - Objetos: ≤ 4000, salvo la fuente con 9364.
  - Total del catálogo: 305 726. Detalle en `public/assets/mundo/edificios/MEDIDAS.txt`.
- **Peso**: edificios 4,6 MB, muralla 54 KB, objetos 534 KB, texturas 1,16 MB. Total ≈ 6,4 MB (presupuesto 15 MB).
- **Draw calls**: una por material y modelo.
  - Casas de 4 a 10 mallas; edificios con nombre de 7 a 12; objetos de 1 a 7.
  - Instanciando por (modelo, material), un barrio de casas de un tipo cuesta tantas llamadas como materiales tenga ese tipo.
  - En el banco, la fila de 12 casas da 223 llamadas y 130 k triángulos (con maniquíes y suelo). Todos los edificios con nombre dan 335 llamadas y 430 k triángulos.

## Decisiones

- **Compresión y texturas**:
  - Meshopt (`EXT_meshopt_compression`) con `KHR_mesh_quantization`; posiciones y UV con filtro exponencial y
    normales octaédricas. Así se bajó de 24 MB a 4,6 MB.
  - Texturas externas compartidas (`EXT_texture_webp`, URI relativa `../texturas/X.webp`): cada textura se descarga una vez para todos los modelos.
- **Vértices y anclas**:
  - `COLOR_0` siempre presente (ubyte), para tintes como el hollín, la madera oscura o el granito.
  - Anclas como nodos vacíos con nombre: `puerta`, `humo`, `luz`, `estandarte`, `rueda` y `eje`.
- **Reducción**: soldado y `simplifyWithAttributes` hasta el presupuesto, con suelo por material (30 % en casas y 45 % en
  edificios con nombre). Si no basta, una segunda pasada baja tejados y adornos otro 30 %, pero no los muros, porque
  simplificarlos abre huecos en las fachadas. Las casas de Castelvar usan ventanas sencillas (sin marco
  de madera del kit) y puertas `Door_1_*` para caber en 6000 triángulos.
- **Estandarte**: azul real y oro, como pide la tarea. La BIBLIA habla de carmesí: si se prefiere, basta cambiar
  `Estandarte` en `prepararTexturas()`.
- **Tramo de muralla**: el `tramo` mide 1 m con una almena por metro y UV en metros a lo largo de X. Si se estira por
  escala, la textura se estira con él; se recomienda repetirlo por metro (instancias) en vez de escalarlo.
- **Rueda del molino**: `rueda-molino` tiene el origen en el eje y gira sobre X. El molino trae el ancla `rueda` en el costado +X.
- **Medida de la planta**: los muros (`Plaster`, `UnevenBrick`, `Caliza`, `Brick`, `RedBrick`, `Cuero`) por encima de
  0,4 m. Los aleros, toldos, bancos, vallas y el pilar de la rueda quedan fuera de esa planta (`MEDIDAS.txt` da la caja
  completa, que sí los incluye).

## Lo que falta o es mejorable

- El palacio va a 39 k triángulos (objetivo interno 30 k, límite 40 k), por el suelo de simplificación de los tejados.
- Las casas no tienen LOD; con 6000 triángulos y meshopt aguantan, pero un LOD de tejado simple ayudaría a lo lejos.
- `granja-ferran`: la viga caída del granero sobresale de la planta (efecto buscado); el humo depende del ancla.
- En el banco, la fila en vertical (412×915) no se parte bien con `ancho=` en todas las filas; es solo presentación.
- Rendimiento medido con SwiftShader: los fps no cuentan; solo valen llamadas y triángulos.

## Capturas

`docs/screenshots/02/edificios-{casas,nombre,muralla,objetos,noche,palacio,noble,granja,fuente,orca}-{h,v}.png`
(h = 915×412, v = 412×915).

## Filas para `public/assets/LICENSES.md` (solo aquí; las añade la integración)

| Recurso | Ruta | Origen (URL) | Autor | Licencia | Fecha | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| Quaternius: Medieval Village MegaKit [Standard] | `mundo/edificios/*.glb`, `mundo/muralla/*.glb`, `mundo/objetos/*.glb`, `mundo/texturas/T_*.webp` | https://quaternius.itch.io/medieval-village-megakit | Quaternius (quaternius.com) | CC0 1.0 | 2026-12-06 | Piezas montadas y simplificadas con `npm run assets:edificios`; texturas recodificadas a WebP (normales de la carpeta Godot-Unity). |
| Quaternius: Fantasy Props MegaKit [Standard] | `mundo/objetos/*.glb`, `mundo/edificios/*.glb` | https://quaternius.itch.io/fantasy-props-megakit | Quaternius | CC0 1.0 | 2026-12-06 | Barriles, cajas, sacos, puesto, yunque, faroles, carro… |
| Quaternius: Universal Base Characters [Standard] (cuerpo Superhero_Female) | `mundo/objetos/fuente.glb` | https://quaternius.itch.io/universal-base-characters | Quaternius | CC0 1.0 | 2026-12-06 | Estatua de Santa Lumen: cuerpo posado y vestido por código. |
| Quaternius: Universal Animation Library [Standard] (`Idle_Torch_Loop`) | `mundo/objetos/fuente.glb` | https://quaternius.itch.io/universal-animation-library | Quaternius | CC0 1.0 | 2026-12-06 | Solo para posar la estatua (no se distribuye la animación). |
| Texturas generadas (Paja, Turba, Nieve, Cuero, Hueso, Toldo, Estandarte, Caliza, verdín, yeso encalado, hojas) | `mundo/texturas/*.webp` | — (propias, `tools/mundo-edificios-texturas.ts`) | Crónicas de las Tres Coronas | Propia | 2026-12-06 | Generadas por código o derivadas de texturas CC0 del kit. |

## Pedidos a la integración

1. **MeshoptDecoder**: los cargadores de estos .glb deben llamar a `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`
   (de `three/examples/jsm/libs/meshopt_decoder.module.js`). Sin él, el modelo no carga.
2. **Texturas externas**: los .glb referencian `../texturas/<nombre>.webp`. `npm run paquete` debe copiar
   `public/assets/mundo/texturas/` junto a las carpetas de modelos, conservando esa ruta relativa.
3. **Compartir materiales por nombre**: al cargar, conviene unificar los materiales por `material.name` en una caché
   (todas las casas usan `Plaster`, `WoodTrim`…), para que el instanciado agrupe por (modelo, material) y las texturas
   se suban una sola vez.
4. **Noche**: subir `emissiveIntensity` de los materiales `Ventana` (alrededor de 3) al anochecer y bajarla a 0 de día.
   El material `Fuego` ya va con fuerza 2.
5. **Anclas**:
   - `puerta`: punto de entrada para PNJ y navegación.
   - `humo`: chimeneas; sistema de partículas.
   - `luz`: luces puntuales de noche, faroles y antorchas.
   - `estandarte`: colocar `objetos/estandarte-castelvar.glb`.
   - `rueda`: colocar `objetos/rueda-molino.glb` y girarla sobre X.
   - `eje`.
6. **Muralla**: repetir `tramo` por metro (instancias a lo largo de la línea) en lugar de escalarlo, o corregir la
   repetición de UV en `pueblos` si se escala.
7. **LICENSES**: añadir las filas de arriba a `public/assets/LICENSES.md`.
8. **package.json**: el script `assets:edificios` ya existe (`tsx tools/mundo-edificios.ts`). Requiere `sharp` y
   `meshoptimizer`, ya instalados.
9. `npm run typecheck` da errores fuera de mis archivos: `src/world/pueblos/plan.ts` y `src/world/pueblos/suelos.ts`.

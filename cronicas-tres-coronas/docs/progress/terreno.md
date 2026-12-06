# Informe del subagente «terreno» (entrega 2)

Carpeta: `src/world/terreno/`, unas 3.500 líneas en estos archivos:

- `ruido.ts`, `zonas.ts`, `alturas.ts`, `celda.ts`, `colocacion.ts`
- `material.ts`, `agua.ts`, `malla.ts`
- `vegetacion.ts`, `hierba.ts`
- `mundo-abierto.ts`, `index.ts`

Banco: `bancos/terreno.html` y `bancos/terreno.ts`. Pruebas: `tests/unit/terreno.test.ts`, con 10 en verde. La suite completa pasa: 18 archivos y 314 pruebas. `npm run typecheck` sale limpio, y el banco también compila con el tsconfig del proyecto.

Capturas: `docs/screenshots/02/terreno-*.png`, 6 vistas en 915×412 y en 412×915.

## Funciona

- **`crearMundoAbierto({escena, fisica, bus, calidad, semilla, camara?, cielo?, inicio?…})`** implementa `MundoAbierto`, con id `'world'`. Añade lo siguiente:
  - `consulta` (`ConsultaTerreno`)
  - `alturaVisual`, `datosEn`, `estadisticas()`
  - `actualizarPico(color, intensidad)`, `listo`
  - grupos de escena separados: suelo, agua, vegetación, hierba y horizonte
- **Alturas** (`alturas.ts`): `alturaBase` de `mundo.ts` más un detalle de ruido con semilla.
  - El detalle combina una ondulación de ±1,8 m cada 85 m con microrrelieve de ±0,3 m cada 11 m.
  - Fuera de la zona caminable añade crestas, y en las laderas del Pico añade barrancos radiales.
  - Se atenúa a 0 en explanadas, firmes (caminos, calles y plazas, con 10 m de transición) y orillas (14 m).
  - Junto al Lago Espejo la orilla nunca baja del nivel del agua, para que no aparezcan charcos falsos tras la orilla.
  - Cada consulta cuesta unos 5 µs.
- **Celdas de 128 m.**
  - Las 3×3 centrales llevan detalle: 64×64 cuadros de 2 m y control de 128².
  - Las 5×5 llevan baja resolución: 16×16 cuadros y control de 32².
  - Ambos niveles muestrean la misma función. La rejilla gruesa coincide exactamente en los bordes con la fina; hay un test que lo comprueba.
  - Faldones de 3 m (detalle) y 24 m (lejos) tapan cualquier grieta en T.
  - Histéresis de 12 m alrededor de la celda central.
  - La carga va por generadores que ceden el control entre pasos (`generar`, `arboles`, `medios`, `pequenas`, `malla`, `vegetacion`, `fisica`), con prioridad para el detalle y luego por distancia.
  - El presupuesto es de 6 ms por fotograma, y no se empieza un paso nuevo pasado el 60 % del presupuesto.
  - Si un trabajo se abandona, `gen.return()` ejecuta su `finally` y suelta lo ya creado: vegetación, geometría, material y texturas.
- **Física.** Cada celda de detalle mete en el grupo `celda:i,j` un `anadirTerrenoCelda`, generado con la misma rejilla y la misma diagonal que el heightfield de Rapier (índice `fila + col*(n+1)`), más un `anadirCilindro` por cada tronco y roca grande.
  - Diferencia entre física y visual: menos de 0,01 m en el test con Rapier real, y 0 en el recorrido del navegador.
  - `prepararEn`, `picoCargaMs(reset)` y los eventos `celdaCargada`, `celdaLiberada` y `regionCambiada` (comprobado cada 0,25 s) funcionan.
  - Los `ProveedorCelda` reciben `cargar`, `cambiarNivel` y `liberar`.
- **Horizonte y Pico.**
  - El anillo de horizonte cubre x −2400..2900 y z −2450..2150 con paso de 50 m, con colores de bioma. Lleva un agujero donde hay celdas cargadas (una máscara DataTexture con `discard`) y otro de 640 m para el Pico.
  - Pico Ceniciento: malla propia con `emissiveMap` de ríos de lava de 1024×256, conectada a `sky.ts` mediante `aplicarNieblaPico`. Además, la niebla se reduce con la altura (`nieblaPorAltura`), de modo que la cima asoma sobre la bruma y la base se funde.
  - El color y la intensidad del Pico se actualizan solos si se pasa `cielo`; si no, con `actualizarPico`.
- **Material del suelo único** (`MeshStandardMaterial` con `onBeforeCompile`, el mismo programa en todas las celdas):
  - 9 capas en dos DataArrayTexture (color y normal): hierba, tierra, camino, adoquín, roca, nieve, ceniza, arena y musgo.
  - Dos texturas de control por celda. Los pesos salen de bioma y altura, firmes de caminos y plazas con su suelo, nieve, ceniza, roca por pendiente (triplanar) y arena en orillas.
  - Anti-tiling: dos escalas rotadas mezcladas por ruido, variación macro de color y mezcla por «altura».
  - Si falta una textura, usa los colores de respaldo.
- **Agua barata** (`ShaderMaterial` sobre una rejilla de 4 m): fresnel, dos mapas de normales animados, espuma y orilla transparente según la profundidad. Recibe sol y cielo de `cielo`.
- **Vegetación** determinista por bioma (`colocacion.ts`):
  - Tres capas: árboles cada 7 m, medios cada 5 m y pequeñas cada 2,5 m.
  - Nunca cae sobre caminos, calles, plazas, explanadas, agua (salvo el junco en la orilla) ni plantas de edificios, murallas o puentes.
  - Dibujo y LOD por instancia: LOD0 → LOD1 → impostor → oculta.
  - Las pequeñas no proyectan sombra y desaparecen a 20–42 m según la calidad.
  - Los troncos llevan colisión.
- **Hierba** solo cerca del jugador:
  - mata propia de 9 hojas y 27 triángulos en un `InstancedMesh`;
  - teselas de 8 m solo delante de la cámara;
  - viento y encogido en el borde en el vértice;
  - sin sombras;
  - radio de 16, 24 o 34 m según la calidad.
- **Banco** `bancos/terreno.html`:
  - Parámetros de URL: `?x ?z ?hora ?vuela ?tp=robledo|castelvar|lago|pico|norhelm|sylvaren|marca ?q ?panel ?recorrido=1`.
  - Cámara libre con WASD y arrastre; F alterna el vuelo.
  - `window.__banco` expone `irA`, `mirarA`, `medirSistemas` y `recorrido`.

## Números

Calidad `med`, en Chromium headless con SwiftShader. Las llamadas de dibujo y los triángulos son válidos; los fps no lo son.

| vista (915×412) | llamadas panel (incl. post y sombras) | triángulos totales (con sombras) |
| --------------- | ------------------------------------- | -------------------------------- |
| robledo         | 46                                    | 169 k                            |
| valle-pico      | 44                                    | 169 k                            |
| lago            | 52                                    | 190 k                            |
| norhelm         | 43                                    | 126 k                            |
| sylvaren        | 54                                    | 254 k                            |
| marca           | 42                                    | 139 k                            |

- **Presupuesto.** Todo cabe con holgura en ≤150 llamadas y ≤300k triángulos. El peor caso medido en otras pruebas fue 293k: el bosque de Sylvaren mirando hacia dentro.
- **Reparto en Robledo:** suelo ~60k triángulos en 9–15 llamadas, horizonte 40k en 2 llamadas, hierba 35–47k en 1 llamada y vegetación 17 lotes.
- **Coste de la sombra.** Las sombras suman 50–90k de esos triángulos.
- **Recorrido** `?recorrido=1` (Robledo → Castelvar → Lago Espejo a 6 m/s, 1.218 m en 203 s):
  - 178 celdas cargadas y 82 liberadas;
  - 0 huecos;
  - diferencia física-visual de 0 m;
  - pico de carga de 8,6 ms, con 2 fotogramas de más de 8 ms en todo el recorrido. Antes de repartir la vegetación en tandas de 120 instancias, el pico era de 27 ms.
- **Peor paso** (navegador con CPU compartida con SwiftShader): vegetación 6,3 ms, árboles 5,6 ms y generar 4,5 ms. En Node, el peor paso es generar con 6,6 ms y el peor fotograma 7,9 ms.
- **`prepararEn`** para 25 celdas tarda 300–470 ms. Una celda media tarda 8–18 ms repartidos en varios fotogramas.

## Decisiones

- **Vegetación en un `BatchedMesh` por especie y material para todo el mundo cargado, no por celda.** Se aparta de «un draw por especie, nivel y celda», pero gasta menos llamadas: el LOD por instancia va con `setGeometryIdAt` y `setVisibleAt`, y hay descarte de frustum por objeto. Con 25 celdas y 15 especies, el reparto por celda habría pasado de 150 llamadas.
- **La hierba no usa el GLB `hierba`**, que era demasiado oscuro y caro. Usa una mata generada y solo se dibuja cerca.
- **Los árboles `clase: 'arbol'` de los datos los pone `pueblos`.** Por eso `arbolesDeElementos` vale false por defecto; el banco lo activa porque allí no hay pueblos.
- **Las celdas a menos de 150 m de la cima del Pico no se cargan nunca.** Allí manda la malla del Pico, que el jugador no pisa.
- **La niebla del suelo lejano y del Pico depende de la altura.** Sin eso, la base del Pico parecía un disco flotando.

## Falta / mejorable

- La nieve de Norhelm es bastante plana: tiene poca variación de normales y le faltan ventisqueros.
- El interior de Castelvar dentro de la muralla se pinta de hierba; solo las calles y la plaza llevan adoquín. Lo pide `pueblos` y queda pendiente: habría que añadir una explanada o plaza con suelo `tierra` en `zonas.ts`.
- Los fps reales hay que medirlos en un dispositivo; aquí solo cuentan las llamadas y los triángulos.
- El paso «arboles» (colocar la capa de árboles) puede llegar a ~5 ms en una CPU lenta. Si en un móvil se pasa, se puede partir por filas.

## Capturas (`docs/screenshots/02/`)

Cada vista está en `-915x412` y en `-412x915`:

- `terreno-robledo`: Robledo desde una loma a las 8:30.
- `terreno-valle-pico`: camino del valle con el Pico Ceniciento al atardecer (19 h).
- `terreno-lago`: Lago Espejo con su orilla de arena y juncos.
- `terreno-norhelm`: Norhelm nevado.
- `terreno-sylvaren`: el bosque de Sylvaren.
- `terreno-marca`: la Marca de Ceniza con el Pico a las 17 h.

### Revisión crítica

- **Marca, Pico y valle**: fuertes. Los ríos de lava se leen y la base se funde en la bruma.
- **Lago**: bien, con fresnel y orilla.
- **Sylvaren**: bosque denso con helechos; se lee bien.
- **Robledo**: brumoso y sin edificios, porque en el banco no hay pueblos.
- **Norhelm**: correcto pero plano; ver «Falta».

## LICENSES

No hay filas nuevas. Uso las texturas de suelo (AmbientCG, CC0) y los modelos de naturaleza (Quaternius, CC0) que ya trajeron los agentes de recursos. El resto (mapa de lava, ruido, hierba y agua) se genera en código.

## Pedidos a la integración

1. En **`src/main.ts`**, sustituir `crearTerreno` por `crearMundoAbierto` de `src/world/terreno`:
   - `crearMundoAbierto({ escena, fisica, bus, calidad, semilla, camara: () => camara, cielo, inicio })`.
   - Copiar cada fotograma la posición del jugador en `mundo.foco`.
   - Esperar `mundo.listo` (o `prepararEn`) antes de soltar al jugador.
2. **Física** (`src/physics/`): crearla con `crearFisica({ terrenoDePrueba: false, altura: mundo.consulta.altura })`. Así, fuera de las celdas de detalle la altura de respaldo coincide con la visual. Si no, hay saltos de hasta 19 m con el terreno de prueba.
3. **Cámara**: `far` ≥ 2600 (el banco usa 4200), para ver el horizonte y el Pico.
4. **Pueblos**: crear `pueblos` después del mundo y dejar `arbolesDeElementos` en false. Los árboles de los planos los pone `pueblos`.
   - Mi suelo ya pinta calles y plazas con su suelo (camino o adoquín). Si se ve doble, pasar a `pueblos` `suelos: false`, aunque su malla fina de calles queda mejor en Castelvar.
5. **Niebla** (`sky.ts`): `aplicarNieblaPico` cambia `fogFactor *= 0.500;`. Yo envuelvo ese reemplazo para hacerlo dependiente de la altura. Si `sky.ts` cambia esa línea, hay que avisar para mantener el envoltorio.
6. **Sombras**: la vegetación cercana proyecta sombra y la lejana y las pequeñas no. Si hace falta más margen, bajar `DISTANCIAS` de `vegetacion.ts` en calidad `low`.

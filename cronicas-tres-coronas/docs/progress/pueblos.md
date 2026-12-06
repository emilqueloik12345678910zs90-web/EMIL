# Informe del subagente «pueblos» (entrega 2)

Carpeta: `src/world/pueblos/` (plan.ts, modelos.ts, lotes.ts, suelos.ts, generados.ts, index.ts; ~2.150 líneas).
Banco: `bancos/pueblos.html` + `bancos/pueblos.ts`. Pruebas: `tests/unit/pueblos.test.ts` (13 en verde).
Capturas: `docs/screenshots/02/pueblos-*.png`. `npm run typecheck` limpio.

## Funciona

- **`crearPueblos({escena, fisica, mundo, bus, calidad, clima?})`** es un `ProveedorCelda` del `MundoAbierto` que se
  registra solo (`mundo.registrar`) e implementa `cargar`, `cambiarNivel` y `liberar`. Por celda coloca lo que dan
  `elementosEnCelda(i, j)` y las tablas de `src/content/mundo.ts`, apoyado en `mundo.consulta.altura`, con un
  enterrado de 0,15 m.
- **Dibujo por lotes.** Un lote es un pueblo, un lugar o «caminos». Cada lote tiene un `BatchedMesh` por material, así
  que todo Castelvar se dibuja en una llamada por material.
  - Las casas repetidas comparten geometría.
  - Hay descarte por instancia (frustum).
  - El LOD es por instancia con `setGeometryIdAt`:
    - cerca (< 45 m, con 6 m de histéresis);
    - lejos: malla simplificada con meshoptimizer a ~20 %, sin los materiales de detalle (adornos de metal, trims,
      hiedra);
    - oculto más allá de la distancia de visión + 60 m.
  - La capacidad se reserva al crear el lote, que se libera cuando se suelta su última celda.
- **Castelvar completo.**
  - Muralla elíptica en tramos de piezas de ~1 m, 8 torres y 3 puertas con rastrillo y hueco transitable. Un test
    comprueba que no quedan huecos en 720 muestras y que las puertas quedan libres.
  - Calles empedradas y plaza con malla fina propia que sigue el terreno, con la fuente y los puestos de mercado.
  - Los 10 edificios con nombre y las 48 casas.
  - Estandartes azul y oro en los anclajes `estandarte`.
  - Faroles y antorchas.
- **Robledo completo.**
  - Plaza con el roble grande de 22 m, el pozo y el tablón.
  - Molino con la rueda girando (un `Group` aparte que rota en `render`).
  - Jabalí Tuerto y Casa de la Alcaldesa.
  - Granja Ferrán quemada (tinte carbonizado) con humo negro vía `clima.anadirHumo(...,'granja')`.
  - 14 casas, campos (trigo, coles y barbecho con textura de surcos en canvas), vallas, puentecito y capilla.
- **Los otros 6 asentamientos**, en versión básica con estilo propio según los datos:
  - puertas y torres de piedra con empalizada de troncos generada;
  - casas de las variantes del kit;
  - embarcaderos en Vadoclaro y en los pueblos con agua.
- **Caminos.**
  - Hitos.
  - Carteles en cada cruce, con texto legible desde un atlas canvas de 4×16 tablas con flecha. Cada tabla lleva destino
    y distancia (p. ej. «Castelvar 1,2 km»), tiene dos caras y su cara trasera está espejada correctamente.
  - Puentes de madera (modelo del kit encadenado) y puentes de piedra (arco extruido generado).
  - Vados de piedras y embarcaderos.
- **Los 12 lugares de interés** de `mundo.ts`, cada uno como lote propio con su humo u hoguera si los tiene.
- **Luces por hora.**
  - El material compartido `Ventana` (emisivo #ffb060) sube a 2,6 de noche (≥ 1,5) con `horaCambiada`. El paso es
    continuo: 18→20 h al anochecer y 5,5→7 h al amanecer.
  - `Fuego` va de 0,6 a 3,8.
  - `fijarHora()` sirve para los bancos.
- **Humo de chimeneas:** 10 en Castelvar (≤ 12 contando los de los datos) y 3 en Robledo, nunca en casas quemadas. Se
  añade al cargar la celda y se quita al liberarla. Sin `clima`, `puntosHumo()` los expone.
- **Colisiones** en el grupo `pueblos:celda:i,j`, solo en celdas de nivel `detalle`; `cambiarNivel` las pone y las
  quita.
  - Edificios: caja con la huella del plano. Tramos: caja. Torres: cilindro.
  - Puertas: dos pilares y un dintel por encima de 5 m, así que el hueco queda libre (lo cubre un test).
  - Troncos de árbol, fuente, pozo, hoguera, puestos, carros, tablón, yunque, ruinas, tumbas y tableros de puente.
  - Castelvar tiene 149–153 cuerpos y Robledo 29.
- **Limpieza.** Liberar una celda quita instancias, colisiones y humo, y destruye las mallas de suelo. Con el último
  lote se destruyen sus `BatchedMesh`. El ciclo de fugas del banco (`__banco.ciclo()`) se mantiene estable en
  geometrías 100 / texturas 252, y vuelve a 15/92 sin celdas. Los grupos de física vuelven a 0.
- **Sombras.**
  - Solo proyectan muros y tejados; no proyectan ventanas, fuego, agua, detalles, toldos ni carteles.
  - Con `capaSombra`, la sombra la proyecta una copia con la geometría **lejana** (~20 % de triángulos) en una capa que
    solo ve la cámara de sombra.

## Decisiones

- **BatchedMesh por (lote × material)** en lugar de InstancedMesh por variante. Así el presupuesto de llamadas no
  depende de cuántas variantes de casa haya, y el LOD se hace por instancia sin mallas aparte.
- **LOD propio con meshoptimizer** (`MeshoptSimplifier`, ya instalado, MIT):
  - los vértices se sueldan por posición antes de simplificar, porque las costuras UV impedían reducir;
  - si la simplificación normal no llega, se usa `simplifySloppy`;
  - los modelos de naturaleza usan sus propios nodos `_lod`.
- **Proyectores de sombra baratos en una capa.** El triángulo de la sombra era el que hacía pasar la plaza de 500k.
- **Los árboles de los planos de pueblo** (roble grande, árboles de plaza, el árbol partido) los pongo yo.
- **Las calles, plazas y campos se pintan con malla propia** (desactivable con `suelos: false`).
- **Sustitutos generados en código** (`generados.ts`), porque faltan en `public/assets/`:
  - empalizada;
  - puente de piedra;
  - vado de piedras;
  - carteles con texto.
- **El árbol partido** es el árbol normal inclinado 0,22 rad.
- **El puente de troncos** usa el modelo `puente-madera`.

## Errores conocidos / pendiente

- El ancla `rueda` del molino está en el +X del modelo, pero en el plano la rueda va 5 m al oeste. Queda en el arroyo,
  junto al molino, y se ve bien, aunque no coincide exactamente con el plano.
- El suelo interior de Castelvar sale de hierba en el banco: pintarlo es tarea del terreno. Mis calles y la plaza sí
  se dibujan.
- Los estandartes se ven azul oscuro con oro (textura del kit teñida), más apagados de lo ideal.
- Vallas y objetos pequeños (barriles, cajas) no tienen colisión, a propósito.
- En la vista aérea de Vadoclaro, el puente de piedra largo sobre el río se ve plano desde arriba. Es correcto, pero
  sencillo.
- En el banco, el terreno es una malla propia de 640 m, no el terreno real; la integración final puede cambiar alturas
  y bordes.

## Números (banco, calidad media, bloom activo, 915×412)

"Mías" incluye las ~17 llamadas de las pasadas de bloom.

| Vista | Llamadas total / mías | Triángulos total / míos |
| --- | --- | --- |
| Castelvar plaza, día | 74 / 59 | 394k / 211k |
| Castelvar plaza, noche | 74 / 59 | 402k / 220k |
| Castelvar Puerta Sur, 19 h | 69 / 55 | 346k / 163k |
| Castelvar vista aérea | 63 / 56 | 336k / 200k |
| Castelvar plaza, calidad baja | 41 / 30 | — |
| Robledo plaza (postal 2) | 75 / 64 | 272k / 94k |
| Robledo campos | 44 / 30 | 189k / 10k |
| Puente de Piedra (lugar) | 49 / 36 | 196k / 15k |
| Vadoclaro vista aérea | 54 / 46 | 207k / 47k |

- Presupuestos: Castelvar ≤ 300 / 150 y ≤ 500k triángulos; Robledo ≤ 200 / 90. **Se cumplen todos con margen.**
- Antes de los proyectores de sombra y de D_LEJOS = 45 m, mi parte de la plaza costaba 445k triángulos.
- Carga de Castelvar: ~1,7 s y ~2.800 instancias.

## Cómo probar

```
npx vite --port 5188 --strictPort
http://localhost:5188/cronicas-tres-coronas/bancos/pueblos.html?pueblo=castelvar&vista=plaza&hora=21
```

- Parámetros:
  - `?pueblo=<id>` y `?vista=plaza|puerta-sur|aire`;
  - `?lugar=<id>` y `?cruce=<n>`;
  - `?hora=` (0–24) y la calidad con el parámetro común de `src/core/params.ts` (low|med|high);
  - `?cam=x,y,z,tx,ty,tz` para encuadre libre;
  - `?captura` oculta el panel, `?sombraPlena` desactiva los proyectores baratos y `?modelos` muestra los triángulos
    por modelo.
- El panel muestra las llamadas y triángulos (total y de pueblos), las celdas, los lotes, las instancias, los suelos y
  los humos.
- Desde la consola: `window.__banco.medir()` y `window.__banco.ciclo()` (prueba de fugas).
- Héroe de 1,8 m (guerrero) en todas las vistas como escala.
- Pruebas: `npx vitest run tests/unit/pueblos.test.ts`.

## Capturas (`docs/screenshots/02/`)

- `pueblos-postal1-puerta-castelvar-{915x412,412x915}.png`: POSTAL 1, la Puerta Sur hacia las 19 h con el Pico
  brillando detrás.
- `pueblos-postal2-plaza-robledo-{915x412,412x915}.png`: POSTAL 2, la plaza de Robledo a las 7:15 con el roble y el
  humo negro de la granja detrás.
- `pueblos-castelvar-plaza-dia-*` y `pueblos-castelvar-plaza-noche-*`: la plaza con la fuente y los puestos; de noche,
  las ventanas y los faroles encendidos.
- `pueblos-cruce-cartel-*`: un cruce con su cartel legible.
- `pueblos-lugar-torre-vigia-*`: un lugar de interés.
- Extra, solo en 915×412 y con el panel visible: `pueblos-puente-piedra.png`, `pueblos-vadoclaro-aire.png` y
  `pueblos-robledo-campos.png`.

Revisión crítica según RUBRIC:

- Las postales tienen escala (héroe), punto focal y luz de hora correcta.
- Lo más flojo:
  - las fachadas lejanas, que pierden detalle en el LOD;
  - el suelo de hierba dentro de la muralla en el banco;
  - los estandartes algo oscuros.

## Filas para LICENSES.md

Ninguna nueva. Todo lo añadido es código: modelos generados y texturas canvas. Uso `meshoptimizer` (MIT, ya instalado
y declarado) y los modelos y texturas ya existentes en `public/assets/`.

## Pedidos a la integración

1. **Registrar y animar.** Llamar a `crearPueblos({escena, fisica, mundo, bus, calidad, clima})` en `src/main.ts` (se
   registra solo en `mundo`) y llamar a `pueblos.render(dt)` cada fotograma. Hace dos cosas: girar la rueda del molino
   y actualizar el LOD cada 0,25 s.
2. **Sombras baratas.** Pasar `capaSombra: 5` (u otra capa libre) y activar esa capa en la cámara de sombra con
   `cielo.sol.shadow.camera.layers.enable(5)`. Sin esto funciona igual, pero la sombra cuesta ~+150k triángulos en
   Castelvar.
3. **Pasar `clima`** (el módulo de `src/render/vfx/clima`) para que el humo de chimeneas, la granja y los lugares se
   encienda y se apague por celda.
4. **Suelos.** Si el terreno pinta calles, plazas y campos, pasar `suelos: false` para no dibujarlos dos veces.
5. **Vegetación.** Los árboles que vienen en los planos de pueblo (`clase: 'arbol'` con origen de pueblo o lugar) los
   coloca `pueblos`; la vegetación no debe ponerlos otra vez.
6. **Terreno.** Pintar el suelo interior de Castelvar (empedrado o tierra) dentro de la muralla, y aplanar ligeramente
   bajo los edificios si hace falta.
7. **Recursos (público/assets).** El ancla `rueda` del molino debería estar en el lado del arroyo (−X según el plano).
   Faltan modelos propios para:
   - el árbol partido;
   - la barca hundida;
   - armas clavadas en el suelo;
   - la tienda de orcos o bandidos.

   Ahora se usan sustitutos con piezas del kit. También faltan modelos para la empalizada y el puente de piedra, que
   hoy se generan en código.

# Informe del subagente «clima» (entrega 2)

Carpeta: `src/render/vfx/clima/` (partículas con three.quarks 0.18). Banco: `bancos/clima.html`.
Pruebas: `tests/unit/clima.test.ts` (14 en verde). Capturas: `docs/screenshots/02/clima-*.png`.

## Funciona

- **Módulo `clima`** (`crearClima(opciones)` → `ModuloClima`, un `GameModule`):
  - Escucha `climaCambiado {clima, intensidad}` y lo aplica con fundido (6 s).
  - **Decide el clima por región**: con `regionCambiada {region, bioma}` elige la tabla de `01_MUNDO.md` y cada
    **tramo de 3 h de juego** tira el dado (semilla + grupo + tramo → `Rng`), y emite `climaCambiado`. Es
    determinista y no depende del historial: volver al mismo sitio a la misma hora da el mismo tiempo.
    Valle: lluvia 20 %, niebla matinal 15 % (5–10 h) · Lago: lluvia 25 %, neblina de 4 a 9 h · Norhelm: nublado,
    nevada 45 %, ventisca 10 % (nieve 1 + viento fuerte) · Sylvaren: lluvia fina 30 % (intensidad 0,4) · Marca:
    bruma de ceniza (0,35), lluvia de ceniza 40 % (1).
  - Ids de región aceptados: `valle`, `lago`, `norte`/`norhelm`, `sylvaren`, `marca` (y nombres de ciudades); si no
    se reconoce, cae al bioma (`nieve`/`taiga` → norte, `ceniza` → marca, `bosqueAntiguo` → sylvaren, `orilla` → lago).
  - `forzar(clima | null, intensidad?)`: fuerza (y deja de decidir) o vuelve a la decisión automática.
    `automatico: false` en las opciones la desactiva del todo.
- **Clima alrededor de la cámara** (cajas que siguen a la cámara, adelantadas hacia donde mira; partículas en
  coordenadas del mundo; hueco alrededor de la cámara para que no haya gotas gigantes pegadas a la lente):
  - **Lluvia**: 1.500 gotas estiradas en alta, 2–3 cm de ancho y ~0,7 m de largo, inclinadas por el viento.
  - **Nieve**: 1.100 copos con vaivén y arrastre del viento (ventisca: viento 5,5 m/s).
  - **Ceniza**: 800 copos grises girando + 60 **brasas** aditivas que parpadean.
  - **Niebla**: 14 tarjetas grandes (15–21 m) suaves a media distancia.
  - Fundidos: cada capa sube o baja a ritmo constante; al cambiar, la vieja amaina mientras la nueva empieza (la suma
    de pesos ≤ 1, así no se duplica el presupuesto). Arranque y teletransporte (salto > 40 m) **rellenan** el volumen
    al instante (simulan la vida de las partículas de golpe).
- **Emisores fijos**:
  - `anadirHumo(x, y, z, 'chimenea' | 'granja') → id`. Chimenea: humo gris claro suave (~36 partículas).
    **Granja Ferrán**: columna negra de **45–58 m** (sube a ~4 m/s durante ~13 s), se ensancha hasta ~15 m y se
    inclina con el viento; ~130 partículas. Se ve desde lejos (captura `clima-humo-*`, a 80 m).
  - `anadirAmbiente(x, z, 'hojas' | 'polen' | 'luciernagas') → id` (zona de ~16 m sobre `alturaSuelo(x, z)`):
    hojas que caen girando, polen de día, **luciérnagas solo de noche** (fundido al atardecer 19–21 h).
  - `quitar(id)`.
  - Hora: el reloj del juego (`Services.clock`), o `fijarHora(h | null)` para bancos. El brillo de lluvia, nieve,
    ceniza y humo baja de noche (×0,15; las aditivas no).
- **Presupuesto**: ≤ 2.000 partículas en alta (peor caso con 2 chimeneas, granja, 3 ambientes y lluvia: 1.926),
  media ×0,65, **baja ×0,4** (peor caso 770). Si los emisores fijos se comen el presupuesto, se recorta el clima de
  cámara. Emisores fijos a **> 300 m se pausan** (no se simulan) y se ocultan; fuera del frustum se ocultan (se siguen
  simulando para que al girar ya estén).
- **Llamadas de dibujo: 3 como máximo para todo el clima** (gotas estiradas · tarjetas normales · tarjetas
  aditivas), porque todos los sistemas de un lote comparten material, modo y atlas. Lote vacío = 0 llamadas.
  Medido en el banco: lluvia 1 · nieve 1 · ceniza 2 · niebla 1 · humo 1 · noche con humo y luciérnagas 2.
- **Texturas**: atlas 256 × 256 pintado en canvas (mancha, bocanada de humo, hoja, copo) + gota 64 × 16. Sin archivos.
- **Sin `new` por fotograma**: tasas como `ConstantValue` que se reescriben, vectores temporales del módulo, forma
  de emisión y comportamiento propios (`CajaEmisor`, `VidaClima`) que no asignan (el `Noise` de quarks asigna por
  partícula; no se usa). Nota: three.quarks hace crecer su propio array de partículas la primera vez (pool interno).

## Recortado / decisiones

- **Niebla sin partículas suaves** (soft particles necesitan textura de profundidad): las tarjetas están altas
  y lejos del suelo para que no se vea el corte. La niebla de verdad debería ser el `scene.fog` del sistema de luz
  espesándose con `climaCambiado 'niebla'` (ver pedidos).
- `nublado` y `despejado` no tienen partículas: es cosa del cielo/luz.
- Sin salpicaduras de lluvia en el suelo ni charcos.
- La aleatoriedad interna de three.quarks usa `Math.random` (está en presentación, permitido). La decisión de clima
  sí es determinista.
- Un `climaCambiado` que llegue de fuera se aplica, pero el siguiente tramo automático lo sustituye (salvo `forzar`).

## Errores conocidos

- Los copos de nieve que pasan a < 1 m de la cámara se ven como manchas blandas grandes (pocos, es aceptable).
- En SwiftShader los fps no valen; la niebla son tarjetas grandes a pantalla completa: vigilar el relleno en el S25.
- Ajenos a mí: `tests/unit/content.test.ts` falla ahora por `src/core/mundo.ts` (importa tipos de three) y por los
  10 caminos; el typecheck falla en `tools/mundo-edificios-*.ts`. Mis archivos pasan typecheck y pruebas.

## Cómo probar

`npx vite` → `/cronicas-tres-coronas/bancos/clima.html` con `?clima=lluvia|nieve|ceniza|niebla`, `?humo=1`,
`?noche=1` (luciérnagas + humo), `?ambiente=1`, `?region=valle|norte|marca|…` (decisión automática), `?q=low|med|high`.
Botones para cada clima, ventisca, lluvia fina, auto, noche/día y calidad; arrastrar para mirar. En pantalla:
llamadas totales (`renderer.info.render.calls`), llamadas del clima y partículas.
`npx vitest run tests/unit/clima.test.ts`.

## Capturas (915 × 412 y 412 × 915)

`docs/screenshots/02/clima-{lluvia,nieve,ceniza,niebla,humo,noche,ambiente,lluvia-baja}-{h,v}.png`.
Revisadas: la lluvia se lee como hilos finos inclinados, no rayas; la nieve como copos; la ceniza como motas grises
con alguna brasa; la columna de la granja destaca negra a 80 m y sale por arriba del encuadre; de noche se ven las
luciérnagas y el humo oscurecido.

## API pública

```ts
import { crearClima } from './render/vfx/clima';
const clima = crearClima({ escena, camara: () => camara, bus, calidad, alturaSuelo?, automatico?, semilla?, inicial? });
clima.forzar('lluvia', 1) / clima.forzar(null);
const id = clima.anadirHumo(x, y, z, 'granja'); clima.quitar(id);
clima.anadirAmbiente(x, z, 'luciernagas');
clima.fijarHora(23) / clima.fijarHora(null);
clima.estado; clima.estadisticas(); // {clima, intensidad, particulas, llamadas, sistemas, pausados, capas}
```

Lógica pura (`logica.ts`, sin three): `decidirClima`, `grupoDeRegion`, `tramoDe`, `Fundido`, `particulasObjetivo`,
`factorPresupuesto`, `peorCaso`, `nocheDe`, `brilloDe`, `vientoDe`, tablas `TABLA_CLIMA`, `MAX_PARTICULAS`, `VIDA`.

## Pedidos a la integración

1. En `src/main.ts`, registrar el módulo **antes de `render`** (y después de la cámara, para que la posición de la
   cámara ya esté puesta):
   ```ts
   const clima = crearClima({ escena, camara: () => camara, bus, calidad: quality,
     alturaSuelo: (x, z) => mundo.consulta.altura(x, z) });
   registry.register(clima);
   ```
2. **Granja Ferrán** (3 primeros días): `const humoFerran = clima.anadirHumo(560, consulta.altura(560, 700), 700,
   'granja')` al arrancar; en `horaCambiada`, si `dia > 3`, `clima.quitar(humoFerran)`. Coordenadas de
   `00_MAPA.md`; si `pueblos` coloca la casa en otro punto exacto, usar ese.
3. **Chimeneas**: que `pueblos` (o la integración) llame a `anadirHumo(x, y, z, 'chimenea')` en unas pocas casas
   cercanas por celda y `quitar` al liberarla (2–4 por pueblo bastan; cada una ~36 partículas).
4. **Ambiente**: hojas y polen en Robledo (plaza y campos), luciérnagas en Sylvaren y orillas.
5. `__dbg.clima(nombre | null, intensidad?)` → `clima.forzar(...)`. Para el panel F3: `clima.estadisticas().llamadas`
   y `.particulas`.
6. Que el sistema de **luz** escuche `climaCambiado`: espesar `scene.fog` con `niebla`, cielo más gris con
   `lluvia`/`nublado`, naranja con `ceniza`.
7. `regionCambiada` debe emitirse al arrancar (el clima no decide hasta conocer la región).
8. Si se integra en el contrato: `src/core/mundo.ts` importa tipos de `three` y rompe la prueba de arquitectura
   de `content.test.ts` (no es mío, aviso).

## Licencias

Nada que añadir a `public/assets/LICENSES.md`: three.quarks es MIT (dependencia npm ya instalada) y las texturas se
generan por código.

# Plan — Entrega 1b · Personajes heroicos (Quaternius)

## Contexto

Emil no quiere personajes «chibi» (KayKit: cabeza grande, cuerpo de muñeco). Quiere **proporciones heroicas**:
7–8 cabezas, hombros anchos, armaduras con detalle (referencia de proporciones: el arte de *Project Fantasy*; solo
como guía de proporción, no se copia ningún diseño). Se cambian héroe y NPC humanos a los packs **CC0 de
Quaternius**: *Universal Base Characters* (cuerpo «superhéroe»), *Modular Character Outfits – Fantasy* (12 trajes,
62 piezas) y *Universal Animation Library* (120+ animaciones). Los esqueletos KayKit se quedan como enemigos.

**Bloqueo:** la red de esta sesión no llega a quaternius.com, itch.io ni Google Drive (comprobado). Sin los
archivos no se puede empezar; la vía se elige con Emil (pregunta aparte).

## Decisiones

- **Héroes por clase** (cuerpo superhéroe, hombre o mujer, + un traje de los 12):
  guerrero → caballero de placas; mago → túnica; pícaro → cuero con capucha; explorador → ropa de viaje con capa;
  clérigo → armadura ligera con tabardo. Se eligen viendo los 12 trajes; capturas a Emil antes de fijarlos.
- **Un solo mesh por personaje**: cuerpo + piezas del traje + pelo se **fusionan** al construir (mismo esqueleto) y
  se juntan texturas en un atlas → 1–2 llamadas de dibujo por personaje (clave para la capital: ≤ 300).
- **Animaciones**: subconjunto de la Universal Animation Library (~40 clips: reposo, andar, correr, 3 golpes por
  estilo de arma, esquivas, habilidad, golpeado, morir, bloquear, gestos de NPC) en un `animaciones-heroicas.glb`
  compartido, igual que ahora. Se quitan las traslaciones de huesos salvo la cadera (para poder escalar huesos).
  Los esqueletos siguen con `animaciones.glb` de KayKit (su esqueleto es otro).
- **Razas** (sobre el mismo cuerpo y animaciones, escalando huesos al cargar):
  - Humano: base. **Elfo**: +3 % de alto, hombros −8 %, orejas largas (pieza pequeña pegada al hueso de la cabeza).
  - **Enano**: piernas y altura −20 %, hombros y torso +15 %, barba (pelos del pack o pieza propia).
  - **Orco**: escala 1,12, hombros +20 %, piel verde (tinte del material), **cabeza propia**.
  - **Dracónido**: escala 1,08, piel de escamas (tinte + textura), **cabeza propia** con cuernos.
  - **Cabezas propias**: primero buscar cabezas aprovechables en otros packs CC0 de Quaternius (monstruos/orcos);
    si no hay, modelarlas con Blender por script (low-poly, mismo estilo), pegadas al hueso de la cabeza
    sustituyendo la del cuerpo. Capturas a Emil antes de usarlas.
- **Presupuesto**: héroe ≤ 20.000 triángulos; NPC cercano ≤ 13.000; **LOD** a ~4.000 (meshoptimizer `simplify`) a
  partir de ~25 m; animación a menor frecuencia a distancia (ya existe para KayKit).
- **Esqueletos KayKit**: se quedan, escalados a ~1,8 m. Aviso honesto: al lado de héroes realistas se verán
  caricaturescos; si molesta, se cambian en otra entrega.

## Traspaso (Emil eligió: sesión nueva con el entorno «emil», que tiene internet)

En esta sesión, solo:
- Guardar este plan en el proyecto (`docs/planes/entrega-1b.md`) y poner en `CLAUDE.md` («Estado actual») que lo
  siguiente es la entrega 1b, con este plan.
- Actualizar el respaldo en la rama `claude/cronicas-proyecto-inicial-1igvow` del repo `emil` (carpeta
  `cronicas-tres-coronas/` + `historial.bundle`) y subirlo.
- Darle a Emil un mensaje corto para pegar en la sesión nueva: restaurar el proyecto desde el respaldo
  (`RESPALDO.md`), leer `CLAUDE.md` y `docs/planes/entrega-1b.md`, y empezar por el paso 1.

La sesión nueva ejecuta los pasos siguientes.

## Pasos

1. **Conseguir los packs** (según la respuesta de Emil) → `assets-raw/quaternius/` (fuera de git). Anotar versión
   y licencia en `public/assets/LICENSES.md`.
2. **Tubería** — ampliar `tools/assets.ts` (`npm run assets`): fusionar cuerpo + traje + pelo por receta (lista en
   `src/content/personajes-heroicos.ts`), atlas de texturas 1024 → 512, `dedup/prune/weld`, cuantización, meshopt,
   LOD; salida `public/assets/personajes/heroes/*.glb` + `animaciones-heroicas.glb`. Medir peso (objetivo
   < 8 MB todos los personajes).
3. **Actores** — `src/actors/loader.ts` y `clips.ts`: segundo conjunto de clips por esqueleto (Quaternius vs
   KayKit), mapeo de nombres de clip a `EstadoAnim`, armas al hueso de la mano de Quaternius, escalado de huesos
   por raza, cambio de LOD. El resto (animador, combate, IA) no cambia: usa el contrato `ModeloActor`.
4. **Contenido** — `src/content/feel.ts`: `HEROE_POR_CLASE` apunta a las recetas nuevas; ajustar alturas de cámara
   y alcance si el héroe es más alto.
5. **Banco de personajes** — `bancos/actores.html` con los 5 héroes, las 4 razas y un esqueleto al lado; animación
   a elegir. Sirve para las capturas.
6. **Documentos** — `docs/BIBLE.md` (proporciones heroicas 7–8 cabezas, tabla de razas con escalas), `LICENSES.md`,
   `CLAUDE.md` («Estado actual»), `docs/entregas/01b.md`.

## Verificación

- `typecheck`, `test` (nuevas pruebas: recetas válidas, mapeo de clips completo, escalas de raza), `validate-content`,
  `build`, `smoke` (arranque, combate, esquiva), `e2e`.
- Capturas 915 × 412: **héroe de cada clase junto a un esqueleto**, las 4 razas en fila, y una pelea en el campo.
- Medidas: triángulos por personaje, peso de `public/assets/personajes/`, llamadas de dibujo en la pelea (≤ 150).
- `npm run paquete` → HTML y ZIP nuevos para que Emil lo pruebe en el S25.

## Riesgos

- Peso: el HTML único crecerá (ahora 8,8 MB); se vigila con el objetivo de < 8 MB de personajes.
- Si el esqueleto de los trajes no coincide exactamente con el de las animaciones, hará falta retargeting (más tiempo).

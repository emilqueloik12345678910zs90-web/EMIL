# Informe · subagente «contenido» · Entrega 2

Contenido nuevo de los documentos de Emil, metido en `src/content/` como **datos validados que el juego aún no usa**.
`npm run validate-content`: **0 errores** (1 aviso antiguo de `som2`, de antes). `npx vitest run`: **12 archivos, 169
pruebas en verde**. `npm run typecheck`: sin errores en mis archivos (los únicos errores son de
`tools/mundo-edificios-*.ts`, de otro agente).

## Funciona

| Qué | Dónde | Números |
| --- | --- | --- |
| Gremio `aventureros` («la Brújula»): sede (La Rosa de los Vientos, Castelvar), oficinas (Norhelm, Lunargenta), líder Valeria, 6 rangos (0/5/15/30/50/80 puntos; Adamante pide la cadena), puntos por contrato/mazmorra/jefe (1/3/5), 7 tipos de contrato, 3 días antes de que la Compañía Azul se quede un contrato de jefe | `src/content/gremio.ts` (`GREMIO_AVENTUREROS`) | 1 gremio |
| Misiones `ave1`–`ave6`, en cadena (`requiere`), con `rangoMinimo` y el plazo de 2 días de `ave4` (si vence: `fenn_muerto`) | `src/content/gremio.ts` (`MISIONES_GREMIO`) | 6 misiones, 17 etapas |
| NPC `valeria`, `tobias`, `nessa`, `kael`, `mirta`, `fenn`, `gruk` (la Compañía Azul viaja con ruta por caminos reales, incluido el Atajo) | `src/content/npcs-nuevos.ts` (`NPCS_NUEVOS`) | 7 NPC |
| 12 mazmorras nuevas con salas, historia, misiones y bandera al limpiar | `src/content/mazmorras-nuevas.ts` (`MAZMORRAS_NUEVAS`) | 12 |
| Enemigos nuevos (los «(nuevo)» de `10_MAZMORRAS_NUEVAS.md`) | `src/content/enemies.ts` (dentro de `ENEMIGOS`) | 23 (11 normales + 12 jefes); etiquetas nuevas `rata`, `constructo`, `espiritu`, `hongo`, `cangrejo`, `elemental` |
| Conversaciones de `docs/lore/npc/` (01–05): historia + 3 opciones por NPC con condición, tirada (con forma de evitarla: soborno o haber comprado), variantes («Si `garra`: …»), efectos y límite (una vez / una vez al día) | `src/content/charlas.ts` (`CHARLAS`, `CONSEJOS_TOBIAS`) | 37 NPC × 3 opciones |
| Afinidad por NPC: −10…+10, empieza en 0, amistad desde 5 con 5 % de descuento | `src/content/charlas.ts` (`AFINIDAD`) | — |
| Registro de banderas nuevas (con descripción; 6 marcadas «pendiente» porque las pondrá el Acto II) | `src/content/banderas.ts` (`BANDERAS`) | 32 |
| Objetos nuevos: `placa_cobre`, `gran_mapa`, `botas_explorador`, `hacha_pequena`, `brujula_viva`, `espada_capitan`, `cronica_paso_rojo`, `flor_iliana`, `carta_torvald`, `hierro_boveda` | `src/content/items.ts` (dentro de `OBJETOS_MISION`) | 10 |
| Camino «Atajo del Robledal» (Robledo–Grakhar) | `src/content/settlements.ts` (`CAMINOS`, campo opcional `nombre`) | 10 caminos |
| Tipos nuevos: `GremioAventureros`, `RangoGremio`, `ContratoGremio`, `Bandera`, `ReglasAfinidad`, `Requisito`, `EfectosCharla`, `MejoraTemporal`, `RespuestaCharla`, `VarianteCharla`, `OpcionCharla`, `CharlaNpc`; campos opcionales en `Mazmorra`, `Mision` (`rangoMinimo`, `plazo`), `Efectos` (`puntosGremio`, `rangoGremio`, `afinidad`) y `Camino` (`nombre`); `GuildId` + `aventureros`; `RoleId` + `aventurero`, `escriba`; `TemaMazmorra` + `ruinas`, `torre`, `templo`, `fortaleza`, `volcan`, `acantilado` | `src/content/types.ts` | — |

### Validador (`tools/content-validator.ts`)

Lo existente sigue igual de estricto (las misiones del prototipo solo pueden usar ids de `POR_ID`). Para lo nuevo
comprueba: ids sin repetir ni chocar con los existentes (mazmorras contra mazmorras **y** campamentos); sede, oficinas
y líder del gremio; rangos 1–6 con puntos crecientes; NPC nuevos (biografía, 2 saludos, rumor, horario/ruta, y que cada
tramo de ruta sea un camino real); mazmorras (enemigos y jefe existen y es jefe, nivel, dentro de la zona caminable,
`bajo` coincide con el asentamiento, misiones que de verdad pasan por ella); misiones `ave` con las mismas reglas que
las demás más rango y plazo; **todas las banderas** de condiciones y efectos existen (las pone una misión del prototipo
o están en `banderas.ts`), las no pendientes se ponen en algún sitio; **objetos** reales y que cada objeto de
`OBJETOS_MISION` se pueda conseguir; **afinidad** mínima dentro de −10…+10 y cambios enteros con NPC reales; opciones
1 y 2 siempre disponibles y la 3 con condición o tirada; CD 2–30; **cada respuesta ≤ 4 frases** (`contarFrases`, no
corta en «…» seguido de minúscula ni en iniciales como «V.»); y que los 37 NPC con nombre tengan conversación.
`tools/validate-content.ts` imprime además el resumen de lo nuevo.

### Pruebas

`tests/unit/contenido-entrega2.test.ts` (17 pruebas): datos de cada bloque, que lo nuevo **no** entra en `POR_ID`,
contador de frases, validador sin errores, seis casos en que el validador **sí** detecta el fallo (bandera inventada,
objeto inexistente, afinidad 11, respuesta de 5 frases, charla de NPC inexistente, misión con NPC inexistente) y
**ave1 → ave6 jugadas enteras en el motor de misiones real** (`MotorMisiones.extra`). `tests/unit/content.test.ts`:
recuentos ajustados (10 caminos, 50 enemigos, 22 jefes, 18 objetos).

## Decisiones

- **Separado para no cambiar el juego:** gremio, misiones `ave`, NPC nuevos, mazmorras nuevas y conversaciones van en
  listas propias, fuera de `FACCIONES`, `MISIONES`, `NPCS`, `MAZMORRAS` y `POR_ID` (el motor ofrece toda misión de
  `POR_ID` y otros sistemas recorren `NPCS`). Enemigos, objetos y el camino sí van en sus listas de siempre: nada los
  usa por sí solo.
- **Coordenadas en la escala del contenido** (prototipo): las del documento ÷ 4, como `MAZMORRAS`. Las Catacumbas no
  tienen entrada en el campo: `bajo: 'castelvar'` y las coordenadas de Castelvar.
- **Lugares del Gran Mapa** (`ave2`): Puente de Piedra (−37,5; 20), Torre Vigía Rota (205; 130), Círculo de los
  Ancestros (−50; −175), radio 8.
- **Etapas inventadas donde el documento solo resume:** `ave1` mata 4 lobos en los huertos al sur de Castelvar;
  `ave5` caza a un cultista junto a la Puerta Oeste y luego `gran_mapa` lo suelta Serlo en las Catacumbas; `ave6`
  pasa por Nessa y da `hierro_boveda` al limpiar la Bóveda (así la variante de Torvald tiene de dónde salir). Todas
  llevan experiencia además de lo que dice la tabla (el validador exige oro o experiencia).
- **«No ser enemigo de Castelvar»** (Varo): reputación con Castelvar ≥ −20. **«Mina liberada»**: `mina1` o `lobo2`
  terminada. **Maná de Marta si eres clérigo**: 10 (el documento no da la cifra).
- **Límites anti-abuso:** afinidad +1 de Isolde, rep +3 de Gruk, la cura de Marta, la flor de Ilyra, Ulf (Bjarn),
  Sigrun y la carta de Torvald dan su efecto **una vez**; la canción de Fennick, una vez al día.
- **Rumores de los NPC nuevos** escritos sin destapar secretos (el de Valeria sobre la caja, el de Fenn sobre Thalior,
  el de Gruk sobre los desaparecidos y el de Nessa sobre las espirales se cambiaron por otros neutros).
- **Consejos de Tobías:** el documento da 3 de 10; escribí los 7 que faltan con las reglas de `04_RAZAS_Y_CRIATURAS.md`.
- **Textos pulidos a 4 frases** (mismo sentido, en el contenido; el documento no se tocó por esto): Varo 1, Mirela 3,
  Pell 1, Lia 1, Hilde 3, Torvald 1, Sigrun 1, Aelithra 1, Thalior 3, Seraphine 1 y 3, Ilyra 3, Sylwen 1, Nessa 3,
  Urza 2 y Kelda 3. Las acotaciones («Mirela palidece») van aparte (`accion`) y no cuentan.
- **Banderas nuevas** que el documento describe sin nombre: `lenn_visto`, `lia_arpon`, `sylwen_confiesa`,
  `pip_gremio`, `apuesta_kael`, `mirta_escarcha`, `nido_destruido`.

## Choques documento ↔ contenido

| Documento | Qué decía | Qué se dejó |
| --- | --- | --- |
| `docs/ciudades/10_MAZMORRAS_NUEVAS.md` (tabla y ficha) | Torre Hundida con id `torre` | `torre` ya es el id del campamento «Torre de los cultistas» en `CAMPAMENTOS`: la mazmorra es `torre_hundida` (documento corregido) |
| `docs/lore/npc/04_SYLVAREN.md` (Aelithra, opción 3) | «bandera `cronica_paso_rojo`» | Teodora la da como **objeto** (`01_CASTELVAR.md`): queda objeto `cronica_paso_rojo` (documento corregido) |
| Encargo (punto 5) | Enemigos «(nuevo)» en `04_RAZAS_Y_CRIATURAS.md` | Ese documento no marca ninguno; los «(nuevo)» están en `10_MAZMORRAS_NUEVAS.md` y de ahí salen los 23. Nada que corregir |
| `docs/ciudades/10_MAZMORRAS_NUEVAS.md` | Coordenadas en escala de juego (× 4) | En el contenido van ÷ 4, como las mazmorras canon. No es choque (el mapa lo explica); documento sin tocar |

## Recortado / falta

- **Conversaciones del Acto II** (`06_ACTO_II.md`: Vharek, Lenn, Tomás, Grakh el Joven, Eco de Hrolf): fuera, porque
  esos NPC no existen en el contenido (Vharek es enemigo). Sus banderas (`lenn_vivo`, `lenn_muerto`, `verdad_publica`,
  `grakh_rescatado`…) ya están declaradas como pendientes.
- Lo que el motor aún no sabe hacer va en `efectos.nota` (espía de Morvan, Pip en la sede, compañero temporal Gruk,
  forja gratis de Durgan, carrera con Kael, Mirta en Escarcha…).
- Mazmorras del gremio rejugables (8 bocas con semilla semanal): no pedidas en esta tarea; sin datos.
- Rareza vista en `docs/lore/05_PERSONAJES.md`: bajo «Mayordomo Aldo» aparece el secreto de Thalior («Vharek fue su
  mejor alumno…»). No choca con `src/content/` y no lo toqué; conviene que Emil o la integración lo revisen.

## Pedidos a la integración

1. **Guardado:** añadir la afinidad por NPC (`Record<string, number>`, empieza en `AFINIDAD.inicial`, se acota a
   `AFINIDAD.min…max`), los puntos y el rango de la Brújula, las opciones de charla ya usadas (requisito `hablado`,
   límites `unaVez`/`unaVezAlDia`) y las tiradas falladas hoy (bloqueo hasta el día siguiente).
2. **`src/sim/effects.ts`** ignora aún `puntosGremio`, `rangoGremio` y `afinidad`, y el motor de misiones no mira
   `rangoMinimo` ni `plazo`.
3. **Activar lo nuevo** cuando toque: `GREMIO_AVENTUREROS` → `FACCIONES` (si no, `reputacion.aventureros` quedaría
   `undefined`), `MISIONES_GREMIO` → `MISIONES`, `NPCS_NUEVOS` → `NPCS`, `MAZMORRAS_NUEVAS` → `MAZMORRAS`. Al hacerlo,
   las búsquedas del validador nuevo ya cubren los ids.
4. **Mundo (`src/content/mundo.ts`, otro agente):** el Atajo del Robledal ya está en `CAMINOS` con `nombre`; sus
   coordenadas de mazmorras están ×4 respecto a las mías.
5. `docs/planes/entrega-2.md` todavía dice que el contenido tiene 9 caminos: ya son 10.
6. Filas para `public/assets/LICENSES.md`: ninguna (no he usado recursos).

## Cómo probar

```
npm run validate-content
npx vitest run tests/unit/contenido-entrega2.test.ts tests/unit/content.test.ts
```

## Capturas

Ninguna: es trabajo de datos, sin cambios visuales.

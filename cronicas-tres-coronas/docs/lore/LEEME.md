# Biblia del mundo — cómo usarla

Estos documentos amplían el mundo que ya está en `src/content/` (portado del prototipo). **No cambian nada de lo que ya
existe**: nombres, ids, coordenadas relativas, misiones, banderas y biografías siguen siendo canon. Lo nuevo añade
historia, culturas, aspecto visual y el diseño de cada ciudad.

## Archivos

| Archivo | Qué contiene | Quién lo usa |
| --- | --- | --- |
| `01_MUNDO.md` | Geografía, mapa a escala, biomas, religión, magia, calendario, moneda | Mundo, terreno, diálogos |
| `02_HISTORIA.md` | Cronología de 1.200 años hasta el presente | Diálogos, libros, rumores |
| `03_REINOS_Y_FACCIONES.md` | Los 4 reinos, los 4 gremios y el culto: gobierno, cultura, ejército, relaciones | Facciones, reputación, NPC |
| `04_RAZAS_Y_CRIATURAS.md` | Las 6 razas jugables y las familias de enemigos, con medidas para los modelos | Personajes, enemigos, arte |
| `05_PERSONAJES.md` | Los 30 NPC con nombre: aspecto, edad, motivación, secreto, relaciones | NPC, diálogos, modelos |
| `07_GREMIO_DE_AVENTUREROS.md` | Quinto gremio (nuevo): rangos, contratos, personajes y 6 misiones | Facciones, tablón, misiones |
| `npc/` | Historia completa y 3 opciones de conversación de cada NPC con nombre (42 personajes) | Diálogos (Entrega 3) |
| `06_TRAMA.md` | Acto I (canon) y esquema de los Actos II y III, finales y banderas | Misiones |
| `../BIBLE.md` | Dirección de arte: estilo, paletas, arquitectura, vestuario, luz, efectos, interfaz | Todo lo visual |
| `../ciudades/00_MAPA.md` | Mapa del mundo, caminos, escala y presupuestos | Mundo y streaming |
| `../ciudades/01…08` | Una ficha por asentamiento: trazado, barrios, edificios, NPC, ambiente | Entrega 2 y 3 |
| `../ciudades/09_MAZMORRAS.md` | Las 6 mazmorras canon | Entrega 4 |
| `../ciudades/10_MAZMORRAS_NUEVAS.md` | 12 mazmorras nuevas y mazmorras rejugables del gremio | Entrega 4 y después |

## Reglas

1. **Canon primero.** Si algo de aquí choca con `src/content/`, manda `src/content/` y se corrige este documento.
2. **Lo nuevo entra como datos.** Descripciones, libros, rumores y barrios nuevos van a `src/content/`, nunca escritos
   dentro de los sistemas.
3. **Todo en español**, con el tono de la sección «Voz y tono» de `01_MUNDO.md`.
4. **No inventes encima sin anotarlo.** Si hace falta un nombre o un dato que no está aquí, créalo coherente con estas
   reglas y añádelo al documento que corresponda en el mismo commit.
5. **Las medidas son para el juego, no solo para la historia.** Alturas, tamaños de ciudades y distancias están pensados
   para el presupuesto del móvil (`INICIO_CLAUDE_CODE.md`, sección 7).

## Prioridad de uso por entrega

- **Entrega 2 (Mundo):** `BIBLE.md`, `ciudades/00_MAPA.md`, fichas de Castelvar y Robledo primero, luego el resto.
- **Entrega 3 (Gente):** `npc/` (empezando por `npc/00_FORMATO.md`), `05_PERSONAJES.md`, `03_REINOS_Y_FACCIONES.md`, fichas de ciudades (horarios y lugares).
- **Entrega 4 (Aventura):** `06_TRAMA.md`, `07_GREMIO_DE_AVENTUREROS.md`, `09_MAZMORRAS.md`, `10_MAZMORRAS_NUEVAS.md`, `04_RAZAS_Y_CRIATURAS.md`.
- **Contenido nuevo que hay que añadir a `src/content/`:** el gremio `aventureros`, sus misiones `ave1`–`ave6`, sus NPC, las mazmorras nuevas y los enemigos marcados «(nuevo)».
- **Siempre:** `02_HISTORIA.md` para rumores, libros y diálogos.

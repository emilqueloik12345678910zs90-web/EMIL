# Crónicas de las Tres Coronas · Contexto, lo que quiere Emil y paso a paso

Este documento resume el proyecto para cualquiera que lo continúe, sea una persona, Codex u otra IA. Explica qué
juego es, qué quiere Emil, dónde estamos y qué hay que hacer, paso a paso, hasta la alfa. El detalle técnico del
estado actual está en `docs/RELEVO_CODEX.md`.

---

## 1. El juego

**Crónicas de las Tres Coronas** es un **RPG de fantasía medieval de mundo abierto en tercera persona** que se juega
en el **navegador del móvil**. El móvil de referencia es el Samsung Galaxy S25 Ultra, en horizontal. Se inspira en
Skyrim, Oblivion, The Witcher 3 y Kingdom Come: Deliverance.

### Premisa
Hace trescientos años, los reinos de **Castelvar**, **Norhelm** y **Sylvaren** sellaron al dragón **Ignaroth** bajo el
**Pico Ceniciento**. La Corona de las Tres Escamas se partió en tres fragmentos.

Hoy el rey de Castelvar ha muerto y su hija **Isolde** no ha sido coronada. El **Duque Morvan** gobierna como
regente… y los wyverns han vuelto. El jugador empieza en la aldea de **Robledo** a las 07:15 de la mañana: la granja de
los Ferrán aún humea tras un ataque y la alcaldesa Marta le pide ayuda.

### El mundo
- **El Valle de las Tres Coronas:** unos 2,7 × 2,4 km de juego.
- **Regiones:**
  - el Valle de Castelvar, con praderas, robles y campos de trigo;
  - el Lago Espejo;
  - las Tierras Altas de Norhelm, con taiga y nieve al norte;
  - el Bosque de Sylvaren, bosque antiguo élfico al oeste;
  - la Marca de Ceniza, de los orcos de Grakhar, al este;
  - el **Pico Ceniciento**, un volcán que se ve desde todo el mapa.
- **Asentamientos (8):** la capital Castelvar, Robledo, Vadoclaro, Norhelm, Escarcha, Lunargenta, Hojaverde y
  Grakhar, unidos por 10 caminos.
- **Contenido:**
  - 5 atributos, 6 razas, 5 clases, 6 orígenes;
  - 8 facciones, más el gremio de aventureros «la Brújula»;
  - unos 37 NPC con nombre, horario y charla;
  - el Acto I con 4 finales, misiones de facción, personales y del gremio;
  - 18 mazmorras y unos 50 tipos de enemigo.
- **Dónde está escrito:** el lore completo está en `docs/lore/` y `docs/ciudades/`. El contenido del juego, como datos,
  está en `src/content/`.

### Pilares
1. **Un mundo que vive sin ti:** día y noche, clima y gente con rutinas.
2. **Libertad:** ir a cualquier parte, a pie y sin pantallas de carga.
3. **Rol con consecuencias:** decisiones, banderas del mundo, reputación y afinidad.
4. **Combate legible en el móvil:** pocos botones, golpes que se sienten y esquiva.

### Qué es la alfa (la meta)
- Todos los sistemas funcionando con modelos animados.
- **El Acto I, las facciones y los encargos jugables de principio a fin en el móvil, a 30 fps o más.**
- Guardado y carga sin errores.
- Contenido editable como datos.

**Fuera de la alfa:** multijugador, voces grabadas, interiores de todas las casas, monturas y compañeros.

---

## 2. Lo que quiere Emil (sus decisiones y su forma de trabajar)

Emil es el **director** del juego. **No programa.**

### Cómo hablar con Emil
- Todo **en español**: lo que se le dice, los documentos, el código y los commits.
- **Nunca** pedirle que lea código ni que ejecute comandos.
- Cuando tenga que decidir: **preguntas cortas de opción múltiple**, con una opción marcada «(Recomendado)».
- Primero el **plan** de cada entrega. Se espera a su aprobación y luego se ejecuta.
- **Enseñar, no contar:** capturas en tamaño móvil (915 × 412 en horizontal y 412 × 915 en vertical) y el juego en un
  **solo archivo HTML** que él abre en su S25. Él juzga la sensación y los fps en su móvil.
- Pide resultados concretos y rápidos. Cuando pide un archivo, se le da ese archivo.

### Decisiones de arte (las más importantes)
- **Personajes realistas y heroicos**, de 7–8 cabezas y cara realista. **Nada de estilo «chibi» ni cabezón.**
  - Se usan los packs CC0 de **Quaternius**: Universal Base Characters, Modular Character Outfits y Universal
    Animation Library.
- **Los enemigos también son realistas:** esqueletos, bandidos y orcos sobre el mismo cuerpo base.
- **Héroe vistoso:** capa del color de su clase, con hombreras, cinturón y armas.
  - Colores: guerrero rojo, maga azul, pícaro negro, exploradora verde, clérigo blanco.
- **Mundo al nivel de los personajes, nada low poly:**
  - árboles, rocas y hierba del Stylized Nature MegaKit;
  - edificios del Medieval Village MegaKit y objetos del Fantasy Props MegaKit, todo de Quaternius y todo del mismo
    estilo.
- **La noche se ve y el personaje se lee siempre:** hay luz de luna y luz de relleno.
- **Cámara cerca del héroe** al explorar.
- **La `docs/BIBLE.md` manda:** paletas por reino (por ejemplo, Castelvar en carmesí y oro), arquitectura, vestuario,
  la tabla de luz por hora y las «postales» que tienen que salir bonitas.

### Decisiones técnicas y de entrega
- **Móvil primero.** 30 fps en el S25 en calidad media, con estos presupuestos:
  - llamadas de dibujo: ≤ 300 en ciudad, ≤ 200 en aldea, ≤ 150 en campo;
  - ≤ 500.000 triángulos.
- **Sin GitHub Pages:** se entrega el **HTML único**, aunque pese 30–60 MB. Emil lo aprobó.
- **Solo recursos de licencia libre** (CC0 o similares), anotados en `public/assets/LICENSES.md`.
- **Contenido frente a documentos:** si un documento de lore choca con el contenido del juego (`src/content/`),
  manda el contenido. Se corrige el documento y se le cuenta a Emil.
- **Evidencia antes de decir «hecho»:** todas las pruebas en verde, más capturas revisadas con ojo crítico frente a
  `RUBRIC.md`.
- **Cada entrega se cierra con:**
  - el documento `docs/entregas/NN.md`;
  - «Estado actual» actualizado en `CLAUDE.md`;
  - el HTML único;
  - las capturas.

---

## 3. Dónde estamos

| Entrega | Qué es | Estado |
| --- | --- | --- |
| 0 · Cimientos | Proyecto, contenido del prototipo portado y validado, escena de prueba, pruebas automáticas | ✅ Hecha |
| 1 · Héroe jugable | Movimiento táctil, cámara, física, combate con golpes que se sienten, esquiva, habilidades | ✅ Hecha |
| 1b · Personajes heroicos | Héroes y enemigos realistas Quaternius, capas, noche legible | ✅ Hecha (Emil la prueba en el S25) |
| **2 · Mundo** | Mapa ×4 con terreno por celdas, Castelvar y Robledo completos, otros pueblos, caminos, lugares, vegetación, luz y clima | 🟡 **Casi hecha: integrada y jugable; falta cerrar (ver §4)** |
| 3 · Gente | NPC que caminan con rutinas, diálogos, comercio, facciones | Pendiente |
| 4 · Aventura | Misiones en el mundo, Acto I, mazmorras, enemigos, botín | Pendiente |
| 5 · Alfa | Guardado, menús, ajustes, tutorial, pulido | Pendiente |

---

## 4. Paso a paso

Para cada entrega se sigue el mismo método:

1. **Plan:** leer `SPEC.md`, la Biblia y los documentos de la entrega, y escribir `docs/planes/entrega-N.md`.
2. **Aprobación:** enseñárselo a Emil y esperar su «sigue». Si hay dudas, hacer preguntas de opción múltiple con una
   recomendada.
3. **Contratos primero:** tipos y eventos compartidos en `src/core/`, y datos en `src/content/`.
4. **Trabajo por carpetas:** un agente por carpeta, cada uno con su informe en `docs/progress/<agente>.md`.
5. **Integración** en `src/main.ts`.
6. **Puertas:** pruebas en verde, capturas, autotests y presupuestos.
7. **Cierre:** `docs/entregas/NN.md`, «Estado actual» en `CLAUDE.md`, `npm run paquete`, y mandar a Emil el HTML con
   las capturas.

### Entrega 2 · Mundo (terminar)

Ya hecho: terreno, pueblos, vegetación, luz, clima, contenido nuevo y la integración en el juego. Falta:

1. **Interfaz:** que salga el nombre de la región o ciudad al entrar (evento `regionCambiada`), y llamadas de dibujo
   por sistema en el panel F3.
2. **Correcciones:**
   - estandartes de Castelvar en carmesí con el grifo dorado;
   - exportar `mundo.ts` y `luz.ts` desde `src/content/index.ts`;
   - en `docs/planes/entrega-2.md`, cambiar «9 caminos» por 10;
   - filas de licencias en `LICENSES.md`.
3. **Autotests nuevos:**
   - **recorrido a pie** Robledo → Castelvar → Lago, sin caídas ni huecos y sin fotogramas de más de 100 ms al cargar;
   - **celdas** que se cargan y se liberan sin que crezca la memoria;
   - **presupuesto** de llamadas y triángulos en la plaza de Castelvar, la de Robledo y el campo.
4. **Postales 1, 2 y 7** a tamaño móvil:
   - Puerta de Castelvar al atardecer con el Pico rojo;
   - plaza de Robledo a las 07:15 con el humo de la granja;
   - el héroe en una colina mirando el valle.

   Las puntúa con `RUBRIC.md` un revisor que no haya visto el código. Si la media es menor de 7, se corrige y se
   repite.
5. **Capturas con el panel F3** en la plaza de Castelvar y en la Puerta Sur: ≤ 300 llamadas.
6. **Cierre:**
   - `docs/entregas/02.md`;
   - «Estado actual» en `CLAUDE.md`;
   - el HTML único;
   - preguntar a Emil: «¿Va a 30 fps en tu S25 en Castelvar? ¿Se ve bien?».
7. **Contarle a Emil** los choques corregidos en sus documentos (están en `docs/RELEVO_CODEX.md`, §7 E).

### Entrega 3 · Gente

**Puerta:** un día completo en la capital sin atascos.

1. Plan y aprobación. Hay que decidir el motor de diálogo, inkjs o propio; lo recomendado es el propio, porque el
   contenido ya está como datos.
2. **NPC en el mundo:**
   - los 30 originales más los 7 nuevos, con modelo Quaternius (trajes recoloreados por oficio y reino, según la
     Biblia);
   - aparecen por celda y tienen nivel de detalle.
3. **Navegación:**
   - navmesh por celda con recast-navigation y yuka, para que caminen por calles y caminos sin atravesar casas;
   - rutinas por hora (casa → trabajo → taberna) y viajeros con ruta, como Odo, Kelda y la Compañía Azul.
4. **Diálogos en pantalla:**
   - saludos, rumores reactivos a las banderas y charlas entre NPC;
   - las conversaciones de 3 opciones con tirada y **afinidad** (ya en `src/content/charlas.ts`).
5. **Comercio** (tiendas y precios) y **facciones** (reputación que cambia saludos y precios).
6. Guardar la afinidad, la reputación y el rango del gremio.
7. **Puertas:**
   - autotest de un día completo en Castelvar con 25 NPC cerca, ≤ 300 llamadas y nadie atascado;
   - capturas y HTML para Emil.

### Entrega 4 · Aventura

**Puerta:** el Acto I de principio a fin.

1. Plan y aprobación.
2. **Misiones en el mundo:** marcadores, objetivos en pantalla y diario. El motor de misiones ya existe en `src/sim/`:
   hay que conectarlo con lugares, NPC y enemigos reales.
3. **Acto I completo** con sus 4 finales, misiones de facción, personales y del gremio (ave1–ave6, con rangos y
   plazos), y encargos radiantes (plantillas por definir).
4. **Mazmorras:** las 6 originales y las 12 nuevas, con interiores, trampas y jefes.
5. **Enemigos en el mundo:** campamentos, lobos, wyverns y jefes con su silueta propia. **Botín** y equipo.
6. **Puertas:**
   - un bot juega el Acto I de principio a fin;
   - el combate en mazmorra va a 30 fps;
   - HTML para Emil.

### Entrega 5 · Alfa

**Puerta:** los criterios de alfa de §1.

1. **Guardado y carga** en IndexedDB, con versiones y migración, sin errores.
2. **Menús:** inicio, creador de personaje (raza, clase, origen), inventario, mapa, diario, ajustes de calidad y
   sonido.
3. Tutorial ligero y textos finales.
4. **Pulido:**
   - sonido y música;
   - efectos;
   - rendimiento final en el S25;
   - descarga por regiones si el HTML pesa demasiado.
5. **Puertas:** el Acto I completo en el móvil a ≥ 30 fps, y guardar y cargar en cualquier punto.

---

## 5. Dónde está todo

| Qué | Dónde |
| --- | --- |
| Reglas del proyecto | `CLAUDE.md` (también para Codex: `AGENTS.md`) |
| Especificación del juego | `SPEC.md`, `INICIO_CLAUDE_CODE.md` |
| Contrato del motor | `ENGINE_CONTRACT.md` |
| Dirección de arte | `docs/BIBLE.md`, `RUBRIC.md` |
| Lore y ciudades | `docs/lore/`, `docs/ciudades/` |
| Plan y cierre de cada entrega | `docs/planes/`, `docs/entregas/` |
| Informes de cada parte | `docs/progress/` |
| Estado técnico y tareas pendientes | `docs/RELEVO_CODEX.md` |
| Copia de seguridad | GitHub `emilqueloik12345678910zs90-web/emil`, rama `claude/cronicas-proyecto-inicial-1igvow`, carpeta `cronicas-tres-coronas/` |

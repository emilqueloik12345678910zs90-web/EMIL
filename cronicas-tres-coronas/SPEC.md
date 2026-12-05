# SPEC — Crónicas de las Tres Coronas

> Especificación del juego tras la entrevista con Emil (director) del 5 de diciembre de 2026.
> Complementa a `INICIO_CLAUDE_CODE.md`; si algo choca, **manda este archivo** en las decisiones de la sección 1.

---

## 1. Decisiones de la entrevista

| Tema | Decisión | Consecuencias |
| --- | --- | --- |
| Repositorio | **Repo propio `cronicas-tres-coronas`**, público para que GitHub Pages funcione gratis | El repo `emil` (Meridian) no se toca. URL de juego: `https://<usuario>.github.io/cronicas-tres-coronas/` |
| Nombre del reino humano | **Castelvar** sustituye a «Valdoria» (reino, capital y facción) | En `src/content/` el id `valdoria` pasa a `castelvar` y los textos dicen «Castelvar»: «Corona de Castelvar», «Reino de Castelvar», «la guardia de Castelvar». El prototipo en `docs/prototipo/` **no se modifica** (es referencia histórica). El validador falla si aparece «Valdoria» en `src/content/` |
| Colección de arte base | **KayKit** (CC0) | Personajes, esqueleto y animaciones compartidas de KayKit; edificios y mazmorras de sus kits medievales. Otros packs solo si encajan con esa paleta y escala |
| Orientación | **Solo horizontal** | En vertical se muestra una pantalla «Gira el móvil». La interfaz se diseña para apaisado (915 × 412 como referencia) |
| Progresión | **Mixta** | Ver sección 4 |

---

## 2. Visión (resumen de `INICIO_CLAUDE_CODE.md` §2)

RPG de fantasía medieval de mundo abierto en tercera persona para el navegador del móvil (Samsung Galaxy S25 Ultra
como referencia), inspirado en Skyrim, Oblivion, The Witcher 3 y Kingdom Come: Deliverance.

**Pilares:** un mundo que vive sin ti · libertad · rol con consecuencias · combate legible en el móvil.

**Alfa =** todos los sistemas del prototipo en el proyecto nuevo con modelos animados; Acto I, facciones y encargos
jugables de principio a fin en el móvil a ≥ 30 fps; guardado y carga sin errores; contenido editable como datos.

**Fuera de la alfa:** multijugador, voces grabadas, interiores de todas las casas, monturas y compañeros.

---

## 3. Mundo y contenido

Fuente: `docs/prototipo/js/data.js`, portado **íntegro** a `src/content/` como TypeScript tipado (con el cambio de
nombre a Castelvar).

**Premisa:** hace trescientos años Castelvar, Norhelm y Sylvaren sellaron al dragón **Ignaroth** bajo el Pico
Ceniciento. La Corona de las Tres Escamas se partió en tres fragmentos. Hoy el rey de Castelvar ha muerto, su hija
**Isolde** no ha sido coronada, el **Duque Morvan** gobierna como regente… y los wyverns han vuelto.

| Contenido | Cantidad |
| --- | --- |
| Atributos | 5: Fuerza, Agilidad, Intelecto, Carisma, Vitalidad |
| Razas | 6: humano, elfo, enano, orco, mediano, dracónido |
| Clases | 5: guerrero, mago, pícaro, clérigo, explorador (una habilidad cada una) |
| Orígenes | 6: soldado, erudito, ladrón, peregrino, mercenario, nómada |
| Reinos | Castelvar, Norhelm, Sylvaren, Marca de Ceniza (Grakhar) |
| Facciones | 8: 4 de reino + Compañía del Lobo, Colegio Arcano, Hermandad Sombría, Orden del Alba |
| Asentamientos | 8 (Castelvar, Robledo, Vadoclaro, Norhelm, Escarcha, Lunargenta, Hojaverde, Grakhar) + 9 caminos |
| NPC con nombre | 30, con biografía, saludos, rumor propio, lugar de trabajo/horario; 2 viajeros con ruta (Odo y Kelda) |
| Diálogos | Frases genéricas por oficio, 13 rumores reactivos a banderas, 12 conversaciones entre NPC |
| Misiones | Acto I (8 etapas, 4 finales), 7 de facción, 6 personales; 4 plantillas radiantes (a diseñar en la entrega 4) |
| Enemigos | 27 tipos (10 jefes; el resumen inicial decía 25 y 9), 4 campamentos con la guarida de Ignaroth |
| Mazmorras | 6: Colmillos, Cripta, Nido, Mina, Túmulo, Santuario |
| Objetos | 5 familias de arma × 6 niveles, 6 armaduras, pociones, 8 objetos de misión |

**Banderas del mundo** (`acto1`, `garra`, `amuleto`, `fragmento`, `acto1b`, `libro_morvan`, `morvan_expuesto`,
`fr_isolde`, `fr_morvan`, `fr_propio`, `sylwen_si`…) son la memoria del juego.

**Reglas de contenido** (las comprueba `npm run validate-content`):
- Cada NPC con nombre: biografía, ≥ 2 saludos (los que hoy tienen 1 se completan y se marca en el informe), 1 rumor
  propio y horario (explícito o derivado de su lugar de trabajo).
- Cada misión: texto de objetivo por etapa y recompensa; cada opción de decisión declara qué bandera o efecto deja.
- Ningún id roto: NPC, asentamientos, mazmorras, enemigos, objetos y banderas referenciados existen.
- Ningún diálogo sin salida.

---

## 4. Progresión mixta

Dos capas que conviven:

1. **Niveles y atributos (del prototipo).** La experiencia de misiones y combates sube el nivel; cada nivel da puntos
   para repartir en los 5 atributos. Los atributos marcan vida, maná, daño base y las tiradas de diálogo
   (`chk: 'car', dc: 13`).
2. **Habilidades que mejoran con el uso.** Primer juego de habilidades (a cerrar en la entrega 1 con números):
   - Combate: **Armas cortas** (espada, dagas, maza), **Arquería**, **Bloqueo/Esquiva**.
   - Magia: **Destrucción** (bola de fuego…), **Restauración** (luz sanadora…).
   - Otras: **Sigilo/Robo**, **Elocuencia** (persuadir, sobornar, comerciar).
   Cada uso con éxito da experiencia a esa habilidad; cada rango mejora un poco su efecto. Subir habilidades también
   aporta algo de experiencia de nivel, para que todas las formas de jugar progresen.

Toda la fórmula vive en `src/sim/` como lógica pura con pruebas, y las curvas en `src/content/` como datos.

---

## 5. Decisiones técnicas fijas

Las de `INICIO_CLAUDE_CODE.md` §4 sin cambios: Three.js (WebGL 2; WebGPU solo como calidad alta), TypeScript estricto
+ Vite, Rapier, three-mesh-bvh, recast-navigation + yuka, inkjs o motor propio (se decide en la entrega 3),
three.quarks + postprocessing, HTML/CSS para la interfaz, IndexedDB (`idb-keyval`), Web Audio, Vitest + Playwright,
glTF/KTX2/Meshopt, GitHub Actions → Pages.

Arquitectura en tres capas (contenido · simulación · render), `src/sim/` sin Three.js ni DOM y determinista con
semilla, bus de eventos tipado. Detalle en `ENGINE_CONTRACT.md`.

---

## 6. Rendimiento (resumen de §7)

30 fps estables en el S25 Ultra en calidad media · ≤ 300 llamadas de dibujo en ciudad, ≤ 150 en campo ·
≤ 500.000 triángulos · ≤ 25 personajes animados cerca · descarga inicial < 30 MB, el resto por regiones ·
niveles `low / med / high` (`?q=`) · panel de rendimiento con F3 o botón.

---

## 7. Hoja de ruta

| Entrega | Contenido | Puerta |
| --- | --- | --- |
| 0 · Cimientos | Proyecto, documentos, núcleo, contenido portado y validado, escena de prueba, smoke, Pages | Todo en verde; la URL abre en el S25 |
| 1 · Héroe jugable | Modelo KayKit animado, Rapier, cámara, táctil, combate, esquiva, habilidades por uso, calidad | Moverse y pelear se siente bien |
| 2 · Mundo | Terreno por celdas, pueblos, vegetación, día/noche, clima, efectos | 30 fps en la capital con ≤ 300 llamadas |
| 3 · Gente | NPC con navmesh, rutinas, diálogos, comercio, facciones | Un día completo en la capital sin atascos |
| 4 · Aventura | Misiones, Acto I, facciones, radiantes, mazmorras, enemigos, botín | Acto I de principio a fin |
| 5 · Alfa | Guardado con migración, menús, ajustes, tutorial, pulido | Criterios de la sección 2 |

---

## 8. Pendiente de decidir más adelante

- Motor de diálogo: inkjs o propio (entrega 3).
- Números de la progresión mixta (entrega 1).
- Plantillas radiantes concretas (entrega 4).
- Alojamiento de recursos grandes fuera de Pages cuando se acerquen a 1 GB.

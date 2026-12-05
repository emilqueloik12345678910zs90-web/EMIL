# Biblia de arte y tono

## Estilo

**PBR estilizado.** Materiales físicos (rugosidad y metal reales) con colores y formas algo exagerados: siluetas
claras, proporciones un poco heroicas, borde de luz en personajes, niebla de altura y neblina aérea para separar
planos. Mirar (no copiar): Genshin Impact, Wuthering Waves, Where Winds Meet; en navegador, Highvale y Long Wind.

**Personajes: proporciones heroicas (entrega 1b).** Héroes y NPC con los packs CC0 de **Quaternius** (Universal Base
Characters, Modular Character Outfits – Fantasy, Universal Animation Library 1 y 2): **7–8 cabezas**, 1,78–1,87 m,
cara realista. Nada de «chibi». **Los enemigos también** (cierre de la 1b, a petición de Emil): esqueletos con
huesos generados por código sobre el mismo esqueleto de animación, bandidos y orcos con los trajes del pack.
Cada clase lleva **capa de su color** (guerrero rojo, maga azul, pícaro negro, exploradora verde, clérigo blanco)
para reconocerse de lejos.

**Escenario: KayKit (CC0)** en edificios, mazmorras y accesorios de sus kits medievales. Otros packs CC0 (Poly Haven,
AmbientCG) solo si se ajustan a la escala y paleta. Todo anotado en `public/assets/LICENSES.md`.

## Tono

Fantasía medieval con intriga política: cálida en las aldeas, solemne en los palacios, inquietante en la Marca de
Ceniza. Humor seco de taberna, nunca paródico. Los NPC hablan con frases cortas y voz propia.

## Paleta por reino

| Reino | Carácter | Base | Acentos | Tejados / piedra |
| --- | --- | --- | --- | --- |
| **Castelvar** | corona joven, intrigas, campos de trigo | blanco cal `#ece4d2`, oro `#e0bc5a` | azul real `#2a3f8a` | tejas rojas `#a8432f`, piedra clara `#c9c2b0` |
| **Norhelm** | nieve, madera oscura, clanes | gris hielo `#d8dee6`, azul frío `#9fc3e0` | rojo apagado `#7a2a22` | madera `#4a3a2a`, piedra oscura `#5a5a60` |
| **Sylvaren** | elfos, piedra pálida, bosque milenario | piedra perla `#e6ece4`, verde jade `#7fd0b0` | plata `#c0c6cc`, violeta `#6a3db0` | cubiertas curvas `#3f8a7a` |
| **Marca de Ceniza (Grakhar)** | humo, hueso, tambores | ceniza `#5a524a`, ocre `#9fbe5a` | brasa `#c0401f` | pieles `#6a4a2a`, hueso `#e8e2d0` |
| **Llama Negra (culto)** | amenaza | negro `#1a1416` | rojo sangre `#8a1a1a`, brillo negro | — |

## Siluetas de razas

Mismo cuerpo y animaciones para todas; la raza escala huesos al cargar (`ESCALAS_RAZA` en
`src/content/personajes-heroicos.ts`) y cambia la cabeza en la tubería (`tools/heroes.ts`).

| Raza | Escala total | Hombros · torso · piernas | Altura medida | Rasgo que se lee a distancia |
| --- | --- | --- | --- | --- |
| Humano | 1,00 | 1 · 1 · 1 | 1,84 m | proporción base |
| Elfo | 1,03 | 0,92 · 0,97 · 1,03 | 1,86 m | orejas largas en punta, esbelto |
| Enano | 0,86 | 1,20 · 1,18 · 0,74 | 1,59 m | barba, hombros cuadrados, piernas cortas |
| Orco | 1,12 | 1,20 · 1,10 · 1 | 2,06 m | piel verde, mandíbula ancha, colmillos, frente baja, orejas en punta |
| Mediano | 0,72 | 0,95 · 1 · 0,90 | — | pequeño (sin muestra todavía) |
| Dracónido | 1,08 | 1,10 · 1,05 · 1 | 2,07 m | hocico, cuernos, cresta de púas, escamas rojizas, ojos amarillos, sin cejas |
| Esqueleto (enemigo) | 1,00 | 1 · 1 · 1 | 1,81 m | huesos a la vista, cuencas oscuras; armadura suelta (hombrera, brazales, capucha) |

Los enemigos usan el mismo principio: el lobo, la araña, el troll y el wyvern deben distinguirse solo por la
silueta a 30 m. Los jefes, un 30–120 % más grandes y con un color de acento propio.

## Interfaz

- **Pergamino, metal y oro contenido.** Placas oscuras translúcidas (`rgba(24,21,17,.72)`) con borde dorado fino
  (`#d6b25e` al 55 %), texto crema `#f1e6cf`. El oro se usa para lo importante, no para decorar.
- Fuentes: **Cinzel** (títulos, reloj, nombres) y **Alegreya Sans** (texto). Ambas OFL; se empaquetarán en la
  entrega 1 (hasta entonces, respaldo con serif/sans del sistema).
- Pensada para horizontal 915 × 412 como mínimo; botones táctiles ≥ 44 px; nada esencial en las esquinas donde
  caen los pulgares sin querer; respetar `safe-area-inset`.
- Pocos botones: atacar, habilidad, esquivar, interactuar; el resto en menús.

## Luz y atmósfera

- Ciclo de día: amanecer cálido, mediodía limpio, atardecer naranja, noche azulada con luna (nunca negra del todo).
- Niebla que toma el color del horizonte; distancia de visión según calidad.
- Sombras solo cerca del jugador (una cascada).
- Bloom suave y a media resolución solo en fuentes de luz (antorchas, magia, runas del sello).

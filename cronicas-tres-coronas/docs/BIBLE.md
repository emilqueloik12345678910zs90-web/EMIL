# Biblia de arte y tono

## Estilo

**PBR estilizado.** Materiales físicos (rugosidad y metal reales) con colores y formas algo exagerados: siluetas
claras, proporciones un poco heroicas, borde de luz en personajes, niebla de altura y neblina aérea para separar
planos. Mirar (no copiar): Genshin Impact, Wuthering Waves, Where Winds Meet; en navegador, Highvale y Long Wind.

**Colección base: KayKit (CC0).** Personajes, esqueleto y animaciones compartidas; edificios, mazmorras y accesorios
de sus kits medievales. Otros packs CC0 (Quaternius, Poly Haven, AmbientCG) solo si se ajustan a la escala y paleta
de KayKit. Todo anotado en `public/assets/LICENSES.md`.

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

| Raza | Escala | Rasgo que se lee a distancia |
| --- | --- | --- |
| Humano | 1,00 | proporción base |
| Elfo | 1,04 | orejas largas, cuello y miembros esbeltos |
| Enano | 0,80 | barba ancha, hombros cuadrados |
| Orco | 1,10 | colmillos, espalda ancha, piel verde |
| Mediano | 0,70 | cabeza grande respecto al cuerpo, pies descalzos |
| Dracónido | 1,08 | hocico, cuernos cortos, escamas rojizas |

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

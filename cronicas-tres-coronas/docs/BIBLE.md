# BIBLE · Dirección de arte de Crónicas de las Tres Coronas

## La idea visual en una frase

**Fantasía heroica cálida y pintada:** héroes de proporciones reales con ropa y metal gastados, un valle bañado en luz
dorada y una amenaza roja siempre visible en el horizonte.

**Referencia de ambiente** (solo para mirar, no copiar): el arte promocional de *Project Fantasy* de IO Interactive, que
Emil eligió. Luz de atardecer, nubes grandes, capas al viento, cuero y metal con uso, colores ricos pero no chillones.

## Estilo

- **PBR estilizado:** materiales físicos (metal, cuero, tela, piedra) con formas algo exageradas y colores un poco más
  saturados que la realidad.
- **Personajes con proporciones heroicas** de 7 a 8 cabezas. Nunca chibi ni cabezones. Las medidas por raza están en
  `lore/04_RAZAS_Y_CRIATURAS.md`.
- **Entorno al mismo nivel que los personajes.** Nada de árboles low poly facetados ni rocas grises planas junto a
  héroes detallados.
- **Lectura en móvil:** silueta clara, contraste personaje-fondo, borde de luz (rim light) en personajes y nada de
  detalles que solo se ven a 4K.

### Cómo se hacen los personajes (entregas 1b y cierre)

Héroes, NPC y enemigos humanoides salen de `npm run assets:heroes` (`tools/heroes.ts`, recetas en
`src/content/personajes-heroicos.ts`): cuerpo «superhéroe» + trajes del pack + pelo, rehorneados a un solo
esqueleto, una malla y un atlas por personaje, LOD a ~25 m. Los esqueletos enemigos se generan por código sobre ese
mismo esqueleto (`tools/piezas-procedurales.ts`). Cada clase lleva **capa de su color** para reconocerse de lejos.
Los modelos KayKit ya no salen en el juego (solo en los bancos).

### Siluetas de razas (medidas reales en el juego)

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

## Tono

Fantasía medieval con intriga política: cálida en las aldeas, solemne en los palacios, inquietante en la Marca de
Ceniza. Humor seco de taberna, nunca paródico. Los NPC hablan con frases cortas y voz propia.

## Fuentes de recursos (CC0)

| Pack de Quaternius | Uso |
| --- | --- |
| Universal Base Characters | Cuerpos de todas las razas (proporción «superhéroe» para héroes, «regular» para el pueblo) |
| Modular Character Outfits – Fantasy | Ropa y armaduras de héroes, NPC y enemigos humanoides |
| Universal Animation Library | Todas las animaciones humanoides |
| Medieval Village MegaKit | Castelvar, Robledo y Vadoclaro; base para el resto |
| Fantasy Props MegaKit | Mobiliario, mercados, forjas, tabernas, mazmorras |
| Stylized Nature MegaKit | Árboles, rocas, hierba, flores y arbustos de todo el mapa |

Lo que **no** cubren y hay que hacer (Blender sin pantalla o recolorear piezas):

- **Arquitectura norteña:** casas largas de madera oscura con tejado de turba y tallas de dragón en los aleros.
- **Arquitectura élfica:** piedra marfil curva, arcos ojivales y puentes entre árboles.
- **Campamento orco:** tiendas de cuero sobre costillares de hueso, empalizadas y tótems.
- **Criaturas no humanas:** lobos, oso, arañas, trolls, wyvern, dragón.

## Paletas por reino

| Reino | Principal | Secundario | Acento | Piedra | Tejados | Madera |
| --- | --- | --- | --- | --- | --- | --- |
| Castelvar | Carmesí #9E2B25 | Blanco cal #EDE6D6 | Oro #E0BC5A | Caliza clara #CFC4AE | Teja roja #A9472F | Roble medio #7A5233 |
| Norhelm | Azul hielo #9FC3E0 | Gris piedra #5E6670 | Plata #C9D3DC | Granito oscuro #4A4E55 | Turba y nieve #5B5A3E / #F2F5F8 | Pino oscuro #3D2B1F |
| Sylvaren | Jade #7FD0B0 | Marfil #EFE8D8 | Plata #D8DEE4 | Piedra pálida #D9D2C1 | Cobre verdín #6FA58E | Madera de luna #CFC2A4 |
| Grakhar | Ocre #B5793A | Rojo óxido #8A3B22 | Verde musgo #9FBE5A | Obsidiana #1F1B1E | Cuero tensado #8C6A4A | Hueso #DCCDB0 |
| Llama Negra | Carmesí oscuro #4A0E12 | Negro #121014 | Violeta negro #3B1A4A | Basalto #26222A | — | — |

## Arquitectura por estilo (`estilo` en el contenido)

### `castelvar`: ciudad y aldeas del sur

- Casas de entramado de madera sobre zócalo de piedra, con encalado blanco y tejado rojo empinado.
- Ciudad con murallas de caliza clara, almenas, torres redondas y puertas con rastrillo.
- Calles de adoquín en la capital y de tierra con bordes de hierba en las aldeas.
- Detalles: banderas carmesí con el grifo, macetas, carros, barriles y toldos a rayas en el mercado.

### `norteno`: Norhelm y Escarcha

- Casas largas de troncos oscuros con tejado de turba o tablillas cubiertas de nieve y aleros con cabezas de dragón.
- Murallas de empalizada sobre base de granito y torres de madera.
- Calles de tablones y barro helado.
- Detalles: braseros, pieles secándose, cuernos, escudos redondos pintados y runas talladas.

### `elfico`: Lunargenta y Hojaverde

- Edificios de piedra marfil con curvas y arcos ojivales altos, integrados en árboles colosales.
- Pasarelas y puentes colgantes, cúpulas de cobre verdín y farolillos de luz fría.
- Detalles: agua corriendo en canales, lunas talladas y vegetación trepadora.

### `orco`: Grakhar

- Tiendas grandes de cuero sobre arcos de costillas gigantes, empalizada de troncos afilados y forjas al aire libre.
- Suelo de ceniza y roca negra.
- Detalles: tambores enormes, tótems con manos pintadas, cráneos de wyvern y estandartes de cuero rojo.

## Vestuario

| Grupo | Colores | Piezas clave | Se reconoce por |
| --- | --- | --- | --- |
| Guerrero (jugador) | Carmesí, acero, cuero | Hombreras, capa roja, escudo | Capa roja y escudo |
| Mago | Índigo, plata | Túnica larga, fajín, bastón | Túnica azul hasta los pies |
| Pícaro | Negro, granate | Capucha honda, pañuelo, dagas | Capucha negra |
| Clérigo | Blanco, oro | Tabardo con sol de siete rayos, maza | Blanco y dorado |
| Explorador | Verde bosque, cuero | Capucha verde, carcaj, arco | Capucha verde y arco |
| Guardia de Castelvar | Carmesí y acero | Coraza con grifo dorado, yelmo abierto, lanza | Grifo en el pecho |
| Huscarl de Norhelm | Azul y gris | Cota de malla, pieles, hacha, escudo redondo | Escudo redondo pintado |
| Guardián de Sylvaren | Jade y plata | Armadura de escamas finas, arco largo | Capa jade |
| Rompecráneos de Grakhar | Ocre y rojo óxido | Cuero y placas de obsidiana | Placas negras |
| Gremio de Aventureros | Bronce, cuero marrón, verde oliva | Chaqueta de viaje, mochila, placa de rango al cinturón | Placa metálica y brújula de bronce |
| Pueblo llano | Lana cruda, ocres, pardos, azul desvaído | Camisas, delantales, chalecos | Ropa sencilla y sin brillo |
| Cultista | Carmesí oscuro y negro | Túnica, máscara de hueso, amuleto negro | Máscara blanca en ropa oscura |

## Iluminación

### Por hora del día (Valle)

| Hora | Sol | Cielo (horizonte → cénit) | Ambiente | Niebla |
| --- | --- | --- | --- | --- |
| 05–07 amanecer | Naranja rosado #FFB07A, bajo | #F6C9A0 → #7FA3C8 | Frío azul | Densa en valles |
| 08–16 día | Blanco cálido #FFF1D6 | #CFE3F2 → #4E86C2 | Neutro | Ligera, azulada en la distancia |
| 17–19 atardecer | Dorado #FFC46B, muy bajo | #F4A15A → #5D6FA3 | Cálido | Dorada |
| 20–04 noche | Luna azul plateada #9DB4D9 | #1C2440 → #070A14 | Azul oscuro | Azul |

**Reglas de noche:** el personaje siempre se lee gracias a la luz de luna, a la luz de relleno sobre el jugador y a
las antorchas. Nunca se ve negro sobre negro. El Pico Ceniciento brilla rojo de noche como faro de peligro.

### Por región

| Región | Ajuste |
| --- | --- |
| Norhelm | Todo más frío (−10 % de saturación, tinte azul) y nieve que refleja |
| Sylvaren | Luz verde filtrada, motas de polvo y luciérnagas al atardecer |
| Marca de Ceniza | Cielo naranja, sol rojizo, partículas de ceniza constantes |
| Interiores | Cálidos: velas y chimeneas (#FFB060) y ventanas azuladas |
| Mazmorras | Antorchas cálidas en contraste con el color temático de cada mazmorra (`ciudades/09_MAZMORRAS.md`) |

## Código de color de efectos y magia

| Efecto | Color | Notas |
| --- | --- | --- |
| Fuego normal | Naranja #FF8A2B a amarillo | Bola de fuego, antorchas |
| Fuego negro (culto) | Negro con borde violeta #6B2A8C | Quema sin luz, humo morado |
| Curación y fe | Dorado cálido #FFD27A | Luz sanadora, templo |
| Arcano | Índigo #6F7CFF | Colegio, runas |
| Hielo y Norhelm | Azul pálido #BFE6FF | Lobos y trolls de escarcha |
| Veneno | Verde ácido #8BD14A | Arañas |
| Golpe crítico | Blanco con chispas doradas | Debe leerse en pantalla pequeña |
| Esquiva perfecta | Estela azul clara | |

## Interfaz

- Estilo de **pergamino oscuro y metal**: fondos #1B1712 al 85 % de opacidad, bordes dorados #D6B25E y texto crema
  #EDE3CC.
- Títulos en **Cinzel** y texto en **Alegreya Sans**.
- Mínimo **44 px** de zona táctil, sin texto de menos de 13 px.
- El color de cada facción (contenido) se usa en iconos y en barras de reputación.

## Postales obligatorias (para `RUBRIC.md`)

Estas 8 escenas se capturan en cada entrega desde la 2 y deben verse «de portada» en el móvil:

1. Puerta de Castelvar al atardecer, con el Pico rojo al fondo.
2. Plaza de Robledo por la mañana, con el humo de la casa quemada.
3. Lago Espejo con niebla al amanecer, desde el embarcadero de Vadoclaro.
4. Norhelm bajo la nieve, con braseros encendidos de noche.
5. Lunargenta: puente entre árboles con farolillos.
6. Grakhar: hoguera grande y tambores de noche.
7. El héroe en lo alto de una colina mirando el valle, en un plano como el del arte de referencia.
8. Combate contra un esqueleto en la Cripta, con antorchas.

## Prohibido

- Personajes chibi o cabezones, en héroes, NPC y enemigos por igual.
- Mezclar estilos de packs distintos sin unificar material y color.
- Negro puro en sombras de día o blanco puro en cielos.
- Texto pegado a texturas que no se pueda traducir.
- Logotipos, armas o diseños copiados de juegos reales.

## Notas técnicas (se conservan de la Biblia anterior)

- **Interfaz:** pensada para horizontal 915 × 412 como mínimo; nada esencial en las esquinas donde caen los pulgares
  sin querer; respetar `safe-area-inset`. Pocos botones: atacar, habilidad, esquivar, interactuar; el resto en menús.
  Fuentes Cinzel y Alegreya Sans (OFL), todavía sin empaquetar.
- **Luz:** la niebla toma el color del horizonte y la distancia de visión depende de la calidad; sombras solo cerca
  del jugador (una cascada); bloom suave a media resolución solo en fuentes de luz (antorchas, magia, ventanas, el
  Pico). De noche: luna clara, ambiente alto y luz de relleno que sigue al jugador (`src/render/sky.ts`).
- **Enemigos no humanos:** el lobo, la araña, el troll y el wyvern deben distinguirse solo por la silueta a 30 m. Los
  jefes, un 30–120 % más grandes y con un color de acento propio.

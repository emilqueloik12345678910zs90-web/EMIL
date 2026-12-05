# 04 · Razas y criaturas

Las medidas son el **objetivo visual de los modelos**. Las bonificaciones de atributos son las de `src/content/` y no
cambian. Todos los personajes usan **proporciones heroicas** (de 7 a 8 cabezas), nunca chibi.

## Razas jugables

| Raza | Id | Altura (m) | Cabezas | Complexión | Piel | Rasgos para el modelo |
| --- | --- | --- | --- | --- | --- | --- |
| Humano | `humano` | 1,70–1,85 | 7,5 | Normal a atlética | Clara a morena oscura | Cuerpo base «superhéroe» de Quaternius |
| Elfo | `elfo` | 1,82–1,92 | 8 | Esbelta, cuello y extremidades largas | Pálida, a veces dorada | Orejas largas hacia atrás (12–15 cm), pómulos altos, sin barba |
| Enano | `enano` | 1,45–1,60 | 5,5 | Muy ancha, piernas cortas, brazos fuertes | Rosada a curtida | Barba trenzada obligatoria en hombres y frecuente en mujeres; nariz ancha |
| Orco | `orco` | 1,95–2,10 | 7 | Masiva: hombros 1,4 veces los humanos, cuello grueso | Verde oliva a gris | Colmillos inferiores, mandíbula ancha, frente baja, orejas puntiagudas cortas |
| Mediano | `mediano` | 1,15–1,30 | 5 | Delgada y ágil | Clara a tostada | Cara redonda, pies grandes descalzos, pelo rizado |
| Dracónido | `draconido` | 1,90–2,00 | 7,5 | Atlética y pesada | Escamas rojo óxido, cobrizo o bronce | Hocico reptil, cuernos hacia atrás, sin pelo, cola corta |

### Lore de cada raza

- **Humanos.** Son mayoría en Castelvar y Norhelm. Viven unos 70 años. Los del sur son morenos de sol y trigo; los del
  norte, más altos y claros, con tatuajes de clan en los brazos.
- **Elfos.** Viven unos 1.000 años y tienen pocos hijos. Recuerdan la guerra contra el dragón como algo reciente, y
  eso los vuelve prudentes y algo arrogantes.
- **Enanos.** Viven unos 250 años, en clanes ligados a una mina. Sin su mina, un clan se deshace; por eso Durgan está
  desesperado. Pagan sus deudas siempre.
- **Orcos.** Viven unos 60 años, son fuertes, francos y orgullosos. Lucharon contra el dragón y fueron olvidados. Los
  humanos del sur los temen; los norteños los respetan.
- **Medianos.** Viven unos 110 años. No tienen reino: viven en las aldeas humanas como taberneros, bardos y buhoneros.
  Todos los conocen y nadie los toma en serio, y eso les conviene.
- **Dracónidos.** Son muy raros (quizá 200 en todo el valle). Descienden de humanos que bebieron sangre de dragón
  durante los Años de Fuego. La gente los teme por su parecido con Ignaroth y el culto los quiere reclutar. Una buena
  fuente de diálogos únicos si el jugador es uno.

### Reacciones de los NPC a la raza del jugador

| Raza | Castelvar | Norhelm | Sylvaren | Grakhar |
| --- | --- | --- | --- | --- |
| Humano | Normal | Normal | Cortés | Desconfianza |
| Elfo | Cortés | Desconfianza | Afecto | Rencor |
| Enano | Normal | Respeto | Cortés | Normal |
| Orco | Miedo (−5) | Respeto | Frialdad | Hermano (+10) |
| Mediano | Simpatía | Burla amable | Simpatía | Curiosidad |
| Dracónido | Miedo | Miedo | Curiosidad | Hostilidad (el culto) |

## Criaturas y enemigos

Cada familia lleva su **etiqueta** del contenido (`lobo`, `oso`, `bandido`…). Todos los enemigos humanoides usan
también proporciones heroicas.

| Familia | Ejemplares (canon) | Dónde viven | Origen | Aspecto | Tamaño |
| --- | --- | --- | --- | --- | --- |
| **Lobos** (`lobo`) | Lobo, Lobo de escarcha | Bosques del valle; tierras altas | Animales | Gris pardo; los de escarcha blancos con ojos azul pálido | 1,6 m de largo |
| **Osos** (`oso`) | Oso, Bestia del lago | Robledales; Lago Espejo | La Bestia es un oso pescador viejísimo, cubierto de algas y cicatrices de arpón | Pardo; la Bestia verde oscuro y musgosa | 2,4 m de pie; la Bestia 3,5 m |
| **Ciervo** | Ciervo | Prados | Animal pacífico | Rojizo con astas | 1,8 m |
| **Bandidos** (`bandido`) | Bandido, Bandido arquero, Garra, Cabecilla, Matón | Caminos, Cueva de los Colmillos | Desertores y campesinos arruinados; la banda de Garra está pagada por el culto | Cuero remendado, pañuelos, capuchas; Garra con guantelete con garras de hierro | Humano |
| **Goblins** (`goblin`) | Goblin, Goblin arquero, Rasguño | Mina Hondaroca | Viven en túneles profundos; el calor del dragón que despierta los empujó hacia arriba | Piel verde grisácea, ojos amarillos, orejas enormes, armaduras de chatarra minera | 1,0–1,2 m; Rasguño 1,5 m con corona de casco abollado |
| **Trolls** (`troll`) | Troll joven, Troll de escarcha, Colmillo Blanco | Montes de Norhelm | Gigantes solitarios; se regeneran salvo con fuego | Pelo blanco, piel azul grisácea, brazos larguísimos; Colmillo Blanco con un colmillo roto | 2,8–3,8 m |
| **No-muertos** (`nomuerto`) | Esqueleto, Aparecido, Sacristán, Rey Hrolf | Criptas y túmulos | **Ecos**, no personas: tumbas profanadas por la Llama Negra que imitan a sus dueños | Esqueletos con armadura oxidada; aparecidos con aura azul y armadura completa; Hrolf con corona de hierro y hacha rúnica | Humano; Hrolf 2,6 m |
| **Arañas** (`arana`) | Araña gigante, Reina Araña | Nido de Telaraña, bosque oeste | Animales antiguos del bosque; su seda canta con el viento | Negras con dibujo plateado en el lomo; la Reina con ojos violeta | 1,5 m; la Reina 4 m |
| **Culto** (`culto`) | Cultista, Vharek | Santuario de la Llama Negra | Fieles de la Llama Negra | Túnicas carmesí oscuro, máscaras de hueso, amuletos negros; Vharek con báculo de obsidiana | Humano; Vharek 2,2 m (crecido con sangre de dragón) |
| **Orco renegado** (`orco`) | Orco renegado | Marca de Ceniza | Orcos que se unieron al culto; Urza los quiere muertos | Orco con llamas negras pintadas en el pecho | Orco |
| **Wyverns** (`wyvern`) | Wyvern | Cielos del este y del valle | Crías de Ignaroth: despiertan cuando el sello sangra | Dos patas y alas, cola con púa, escamas rojo oscuro, sin brazos | 6 m de envergadura |
| **Dragón** (`dragon`) | Ignaroth el Rojo | Pico Ceniciento | El dragón encadenado | Cuatro patas y dos alas, cuernos negros, escamas rojo sangre con grietas de lava; le faltan tres escamas en el pecho | 22 m de largo; 30 m de envergadura |

## Reglas de diseño de enemigos

- **Cada familia avisa de sus ataques de forma distinta** (se ve en el móvil):
  - Lobos: se agachan.
  - Bandidos: levantan el arma por encima del hombro.
  - Trolls: rugen y abren los brazos.
  - No-muertos: brillo azul en los ojos.
  - Arañas: se levantan sobre las patas traseras.
  - Culto: las manos se encienden de negro.
  - Wyverns: aletean y se elevan.
- **Siluetas distintas a 30 m:** goblin pequeño, bandido humano, troll enorme, araña ancha y baja, wyvern en el aire.
- **Los jefes miden al menos 1,5 veces su familia**, y además tienen un rasgo único (corona, guantelete, aura, colmillo
  roto).

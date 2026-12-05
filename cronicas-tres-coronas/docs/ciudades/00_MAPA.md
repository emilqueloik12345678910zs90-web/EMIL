# 00 · Mapa del Valle de las Tres Coronas

## Escala y límites

- **Coordenadas del juego = coordenadas del prototipo × 4.** Una unidad equivale a un metro. Norte = −Z, Este = +X.
- **Zona caminable:** X de −1.300 a 1.400, Z de −1.350 a 1.050 (unos 2,7 × 2,4 km). Más allá hay montañas
  infranqueables al norte y al oeste, el Pico al este y colinas boscosas con niebla al sur.
- **Streaming:** celdas de **128 × 128 m** (unas 21 × 19 celdas). Se cargan las 3 × 3 alrededor del jugador con detalle
  y las 5 × 5 con LOD bajo. El horizonte (montañas y Pico) es un anillo de impostores siempre cargado.
- **Velocidad de referencia:** caminar a 2,5 m/s y correr a 6 m/s. Castelvar–Robledo se recorre corriendo en unos
  2,5 minutos por camino.

## Asentamientos

| Id | Nombre | Coordenadas (X, Z) | Radio de diseño | Tipo | Estilo | Ficha |
| --- | --- | --- | --- | --- | --- | --- |
| `castelvar` | Castelvar | (0, 120) | 130 m | Ciudad amurallada | `castelvar` | `01_CASTELVAR.md` |
| `robledo` | Robledo | (520, 660) | 75 m | Aldea | `castelvar` | `02_ROBLEDO.md` |
| `vadoclaro` | Vadoclaro | (−380, 600) | 65 m | Aldea de pescadores | `castelvar` | `03_VADOCLARO.md` |
| `norhelm` | Norhelm | (120, −1000) | 115 m | Ciudad amurallada | `norteno` | `04_NORHELM.md` |
| `escarcha` | Escarcha | (−500, −780) | 65 m | Pueblo minero | `norteno` | `05_ESCARCHA.md` |
| `lunargenta` | Lunargenta | (−1140, −80) | 120 m | Ciudad en el bosque | `elfico` | `06_LUNARGENTA.md` |
| `hojaverde` | Hojaverde | (−1000, 780) | 60 m | Aldea de cazadores | `elfico` | `07_HOJAVERDE.md` |
| `grakhar` | Grakhar | (1080, 300) | 80 m | Campamento | `orco` | `08_GRAKHAR.md` |

El «radio de diseño» es el área construida, no el radio del prototipo × 4: las ciudades no crecen al mismo ritmo que el
mapa para no gastar el presupuesto de dibujo.

## Mazmorras

| Id | Nombre | Entrada (X, Z) | Nivel | Región |
| --- | --- | --- | --- | --- |
| `colmillos` | Cueva de los Colmillos | (280, 420) | 1 | Valle, entre Castelvar y Robledo |
| `cripta` | Cripta de Robledo | (700, 940) | 2 | Sur de Robledo, bajo la capilla vieja |
| `nido` | Nido de Telaraña | (−860, 300) | 3 | Linde del bosque de Sylvaren |
| `mina` | Mina Hondaroca | (−640, −960) | 3 | Montes junto a Escarcha |
| `tumulo` | Túmulo de Escarcha | (480, −1260) | 4 | Tundra al noreste de Norhelm |
| `santuario` | Santuario de la Llama Negra | (1200, −240) | 5 | Marca de Ceniza, al pie del Pico |

Las **12 mazmorras nuevas** y las **8 bocas de mazmorras del gremio** están en `10_MAZMORRAS_NUEVAS.md`. Varios lugares de interés de abajo pasan a tener mazmorra: el Puente de Piedra (Grieta), las Ruinas de los Años de Fuego (Bodegas Quemadas), el Árbol Partido (Raíces Huecas), el Cráter de Ceniza (Pozos de Azufre) y el Mirador del Paso Rojo (Osario).

## Caminos

Los caminos son de tierra, de 4 m de ancho, con hitos de piedra cada 100 m y un poste con carteles en cada cruce. Si el
contenido trae su propia lista de caminos, esa manda.

| Camino | Une | Longitud aprox. | Paisaje |
| --- | --- | --- | --- |
| Camino Real del Sur | Castelvar – Robledo | 900 m | Prados, robledales; pasa junto a la Cueva de los Colmillos |
| Camino del Lago | Castelvar – Vadoclaro | 740 m | Sigue el río Albo hacia el sur |
| Camino del Norte | Castelvar – Norhelm | 1.350 m | Sube del prado a la taiga; nieve desde Z −700 |
| Senda de la Mina | Norhelm – Escarcha | 800 m | Nieve y pinos, puente de troncos |
| Camino de la Luna | Castelvar – Lunargenta | 1.400 m | Cruza el Albo por el Puente de Piedra; entra en el bosque antiguo |
| Senda de los Cazadores | Lunargenta – Hojaverde | 1.050 m | Bosque, arroyos y el Nido cerca |
| Senda del Juncal | Vadoclaro – Hojaverde | 780 m | Orilla del lago y juncales |
| Camino de la Ceniza | Castelvar – Grakhar | 1.300 m | Del verde al gris; ruinas quemadas |
| Atajo del Robledal | Robledo – Grakhar | 800 m | Colinas y la Torre Vigía Rota |
| Paso del Musgo | Escarcha – Lunargenta | 1.150 m | Frontera nieve–bosque, poco transitado |

## Lugares de interés (nuevos)

Puntos pequeños para que el mundo se sienta vivo entre ciudades. Cada uno es una escena de 20–40 m con algo que
encontrar.

| Nombre | (X, Z) | Qué hay |
| --- | --- | --- |
| Puente de Piedra del Albo | (−150, 80) | Puente romano viejo y peaje abandonado; libro *Hrolf el Grande* |
| Torre Vigía Rota | (820, 520) | Torre quemada por el wyvern; vista del Pico; cofre |
| Granja de los Ferrán | (560, 700) | Casa quemada de Robledo (humo los primeros días) |
| Campamento de bandidos del Sur | (300, 250) | 3 bandidos y una tienda; pista de Garra |
| Altar del Alba del Cruce | (200, 300) | Pequeño altar donde se cura vida al rezar una vez al día |
| Ruinas de los Años de Fuego | (700, 150) | Aldea quemada hace 300 años; esqueletos |
| Círculo de los Ancestros | (−200, −700) | Piedras en círculo, con aparecidos de noche |
| Cascada de Escarcha | (−380, −880) | Cascada medio helada; vista bonita |
| Árbol Partido | (−700, 120) | Árbol colosal partido por un rayo; arañas |
| Juncal de los Ahogados | (−330, 860) | Barca hundida; la Bestia aparece de noche |
| Cráter de Ceniza | (950, −50) | Fumarolas, cristales de azufre y cultistas |
| Mirador del Paso Rojo | (1150, 80) | Lugar de la batalla final de la guerra; armas viejas clavadas en el suelo |

## Presupuesto por zona

| Zona | Llamadas de dibujo | Triángulos | NPC animados cerca |
| --- | --- | --- | --- |
| Ciudad (Castelvar, Norhelm, Lunargenta) | ≤ 300 | ≤ 500.000 | ≤ 25 |
| Aldea o campamento | ≤ 200 | ≤ 350.000 | ≤ 12 |
| Campo abierto | ≤ 150 | ≤ 300.000 | ≤ 8 |
| Mazmorra | ≤ 120 | ≤ 250.000 | ≤ 10 |

Cómo se consigue: casas e instancias con InstancedMesh o BatchedMesh por tipo de pieza, piezas estáticas fusionadas por
celda, atlas de texturas por kit y vegetación con LOD e impostores lejanos.

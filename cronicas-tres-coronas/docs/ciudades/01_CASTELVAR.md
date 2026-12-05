# 01 · Castelvar, capital de la Corona

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `castelvar` · `castelvar` |
| Centro en el mundo | (0, 120) |
| Área construida | Muralla elíptica de 240 m (este-oeste) × 220 m (norte-sur) |
| Terreno | Colina suave que sube hacia el norte (+14 m en la ciudadela); el río Albo pasa 150 m al oeste |
| Población (lore) | 12.000 |
| Personas visibles | 10 NPC con nombre + 25 vecinos genéricos de día, 12 de noche |
| Edificios | 6 con nombre (canon) + 6 nuevos + 48 casas en 6 variantes |
| Descripción (canon) | «Capital del reino, de murallas blancas y tejados rojos. Huele a pan, a caballo y a intriga.» |

## Coordenadas locales

Los puntos se dan **respecto al centro de la ciudad**: (dX, dZ) en metros, con norte = −dZ. La plaza del mercado es el
(0, 0).

## Trazado

```
                N (Camino del Norte)
                 Puerta Norte (20,-110)
        ┌───────[ CIUDADELA / PALACIO ]────────┐
        │            jardín real               │
 Puerta │ BARRIO BAJO      ↓ calle Mayor       │  BARRIO DEL TEMPLO
 Oeste ─┤ (casas apiñadas)  PLAZA DEL MERCADO ─┤  Templo del Alba
(-120,0)│  Grifo Dorado ·· fuente · Botica     │  orfanato
  → puente del Albo       ↓                    │
        │ BARRIO DE LA FORJA   CUARTEL          │
        │ forja · curtidores   patio de armas   │
        └────────────────[ Puerta Sur ]─────────┘
                          (0,110) → Camino Real a Robledo
                    establos · posada de carreteros
```

- **Calle Mayor:** de la Puerta Sur a la Puerta Norte pasando por la plaza. Tiene 8 m de ancho, adoquines, y sube en
  escalones suaves hacia la ciudadela.
- **Calle del Templo:** de la plaza al este. **Calle de la Forja:** de la plaza al suroeste. **Callejón de los Ratones:**
  estrecho y torcido, en el barrio bajo.
- **Muralla:** 8 m de alto y 3 m de ancho, con paseo de ronda caminable, 8 torres redondas de 12 m y tres puertas con
  rastrillo.

## Barrios y edificios

| Edificio | Canon | Barrio | Posición (dX, dZ) | Tamaño | Interior | Quién está |
| --- | --- | --- | --- | --- | --- | --- |
| **Palacio Real** | Sí | Ciudadela | (0, −85) | 40 × 30 m, 3 plantas, torre del homenaje de 28 m | Sí: sala del trono, pasillo de los retratos, aposentos de Morvan (Acto II) | Isolde, Morvan, Aldo |
| **El Grifo Dorado** (taberna) | Sí | Plaza, lado norte | (−12, −18) | 18 × 12 m, 2 plantas | Sí: barra, chimenea, escenario del bardo, patio con trampilla a las cloacas | Brena, Fennick (tarde), Varo (noche) |
| **Botica de Mirela** | Sí | Plaza, lado este | (24, 4) | 10 × 8 m | Sí | Mirela |
| **Templo del Alba** | Sí | Barrio del Templo | (78, −22) | 34 × 18 m, campanario de 30 m | Sí: nave, altar de Santa Lumen, archivo cerrado | Teodora |
| **Forja de Durgan** | Sí | Barrio de la Forja | (−62, 42) | 14 × 10 m, abierta por delante | Sí | Durgan |
| **Cuartel de la Guardia** | Sí | Puerta Sur | (38, 84) | 30 × 16 m + patio de armas de 25 × 20 m | Sí: despacho de Rodrik, celdas | Rodrik, 6 guardias |
| Fuente de Santa Lumen | Nuevo | Plaza | (0, 0) | Estatua de 4 m en un estanque de 8 m | — | Punto de reunión |
| Mercado | Nuevo | Plaza | Alrededor de la fuente | 8 puestos con toldo | — | 4 vendedores genéricos (8–18 h) |
| Casa del Consejo | Nuevo | Ciudadela | (−35, −70) | 16 × 12 m | Acto II | Consejeros |
| Orfanato del Alba | Nuevo | Barrio del Templo | (95, 5) | 14 × 10 m | No | Niños (sin combate) |
| Establos y posada de carreteros | Nuevo | Fuera de la Puerta Sur | (10, 135) | 20 × 12 m + corral | No | Mozo de cuadra |
| Tablón de encargos | Nuevo | Plaza, junto al Grifo | (−4, −12) | Tablón con tejadillo | — | Contratos del Gremio de Aventureros |
| **La Rosa de los Vientos** (sede del Gremio de Aventureros) | Nuevo | Barrio bajo, junto a la Puerta Oeste | (−85, −15) | 22 × 14 m, 2 plantas, con una rosa de los vientos de bronce gigante en la fachada | Sí: mostrador de Tobías, Gran Mapa en la pared, cofres personales y trofeos de monstruos | Valeria, Tobías, aventureros genéricos |

### Casas

- **48 casas** de entramado blanco y teja roja en 6 variantes: estrecha de 2 plantas, ancha de 2, con soportal, con
  tienda abajo, esquina y casa noble con torrecilla.
- Barrio bajo apiñado con calles de 3 m; la ciudadela con casas nobles y jardines.
- Todas instanciadas, con ventanas que se iluminan de noche (emisivo).

## Vida y horarios

| Hora | Qué pasa |
| --- | --- |
| 06:00 | Campanas del Alba. Los guardias cambian de turno y se abren las puertas |
| 08–18 | Mercado lleno: pregones, carros y niños corriendo |
| 12:00 | Campana del mediodía; los vecinos comen en la plaza y en el Grifo |
| 18–23 | Taberna llena; Fennick toca de 19 a 22 |
| 21:00 | Se cierran las puertas (se abren al acercarse el jugador) y se encienden los faroles de las calles |
| 23–06 | Patrullas de 2 guardias con antorcha; Varo en el callejón |

## Ambiente

- **Sonido:** campanas, pregones, cascos de caballo sobre adoquín, martillo de la forja, palomas y música desde el Grifo.
- **Partículas:** humo de chimeneas, palomas que levantan el vuelo al correr cerca, polvo dorado al atardecer.
- **Detalles:** banderas carmesí con el grifo dorado en cada torre, ropa tendida en el barrio bajo, barriles, carros y
  un pozo en cada barrio.
- **Vista clave:** desde la Puerta Sur se ve toda la Calle Mayor subiendo al palacio y, a la derecha, el Pico rojo.

## Misiones aquí

`main1` (etapas 1 y 7) · `ave1`, `ave2`, `ave5` (sede del gremio) · Catacumbas (`10_MAZMORRAS_NUEVAS.md`) · `som1`, `som2` · `martillo` (inicio) · `reliquia` (inicio) · `carta` (inicio) · encargos
radiantes.

## Presupuesto

Como máximo 300 llamadas de dibujo y 500.000 triángulos. La muralla en 8 tramos fusionados, las casas en 6
InstancedMesh, los puestos del mercado en una instancia y los interiores en escenas aparte que se cargan al entrar.

# 02 · Robledo, aldea de granjeros (inicio del juego)

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `robledo` · `castelvar` |
| Centro en el mundo | (520, 660) |
| Área construida | Círculo de 75 m de radio, sin muralla, con campos alrededor hasta 150 m |
| Terreno | Llano entre robles centenarios; el Arroyo de los Robles cruza de norte a sur por el oeste de la plaza |
| Población (lore) | 340 |
| Personas visibles | 3 NPC con nombre + 10 vecinos genéricos |
| Edificios | 3 con nombre (canon) + 3 nuevos + 14 casas |
| Descripción (canon) | «Aldea de granjeros entre robles. Una casa todavía humea tras el ataque del wyvern.» |

**Es la primera imagen del juego.** El jugador aparece aquí a las 07:15 del día 1. Tiene que verse precioso y herido a la
vez: luz de amanecer, robles dorados y una columna de humo negro.

## Trazado

```
                N  ← Atajo del Robledal (a Grakhar, NE)
        campos de trigo          Granja Ferrán (quemada) →
   molino ~~arroyo~~   ┌────── PLAZA ──────┐
   de Garet  ~~        │  roble del concejo │   Casa de la Alcaldesa
             ~~ puente │  pozo · tablón     │
   casas ~~            └────────────────────┘   El Jabalí Tuerto
                 sendero al SE → capilla vieja y Cripta (280 m)
                          S ↓ Camino Real a Castelvar (NO)
```

## Edificios

| Edificio | Canon | Posición (dX, dZ) | Tamaño | Interior | Quién |
| --- | --- | --- | --- | --- | --- |
| **El Jabalí Tuerto** (taberna) | Sí | (22, 6) | 14 × 10 m | Sí: chimenea con olla de estofado | Pell |
| **Casa de la Alcaldesa** | Sí | (24, −18) | 12 × 9 m, 2 plantas | Sí | Marta |
| **Molino de Garet** | Sí | (−38, −10) | Molino de agua con rueda de 6 m sobre el arroyo | Sí | Garet |
| Plaza y Roble del Concejo | Nuevo | (0, 0) | Plaza de tierra de 30 m con un roble gigante de 22 m en el centro | — | Lugar de Marta (7–19 h) |
| Capilla vieja del Alba | Nuevo | Fuera del pueblo: (700, 940) en el mundo, a 280 m al sureste por un sendero | 12 × 7 m, campanario pequeño, medio en ruinas | No | Escalera a la Cripta cerrada con reja (misión `reliquia`) |
| Granja de los Ferrán | Nuevo | (40, 40) | Casa quemada y granero | No | Humo durante los 3 primeros días de juego |

### Casas y campo

- **14 casas** de una planta, encaladas con entramado y tejado de teja o paja, con huerto vallado.
- Campos de trigo y coles en franjas, cercas de madera, 4 vacas (que el wyvern dejó en 2), gallinas y un espantapájaros.
- Puentecillo de madera sobre el arroyo.

## Vida y horarios

| Hora | Qué pasa |
| --- | --- |
| 05–07 | Gallos; niebla baja sobre los campos |
| 07–12 | Campesinos en los campos; Marta en la plaza |
| 12–14 | Comida en el Jabalí Tuerto |
| 14–19 | Trabajo; la rueda del molino gira |
| 19–22 | Todos en la taberna; Marta incluida |
| 22–05 | Silencio, grillos, alguna luz en la taberna |

## Ambiente

- **Sonido:** gallos, el arroyo, la rueda del molino, vacas y viento en los robles.
- **Partículas:** humo negro de la granja Ferrán (los 3 primeros días), hojas cayendo y polen al sol.
- **Detalles:** marcas de garras en el tejado de la granja, una vaca muerta junto al establo y vecinos reparando cercas.
- **Postal:** la plaza por la mañana, con el roble, el humo al fondo y Marta esperando.

## Misiones aquí

`main1` (etapa 0, primera del juego) · `hijo` (Garet) · `reliquia` (la cripta está aquí) · encargos radiantes.

## Presupuesto

Como máximo 200 llamadas de dibujo. Robles grandes con LOD, campos como un plano con textura y hierba instanciada solo
en los bordes.

# 06 · Lunargenta, ciudad de los elfos

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `lunargenta` · `elfico` |
| Centro en el mundo | (−1140, −80) |
| Área construida | 120 m de radio; muralla baja de piedra marfil (4 m) cubierta de hiedra con 2 puertas en arco |
| Terreno | Claro dentro del bosque antiguo. En el centro, el **Árbol de la Luna**: 60 m de alto, tronco de 12 m, corteza plateada |
| Población (lore) | 3.500 |
| Personas visibles | 4 NPC con nombre + 18 vecinos genéricos (elfos, algunos humanos y aprendices) |
| Edificios | 5 con nombre (canon) + 4 nuevos + 22 casas élficas |
| Descripción (canon) | «Ciudad élfica de piedra pálida entre árboles milenarios.» |

## Trazado

```
              N   Colegio Arcano (torre blanca de 40 m)
                      ↑ puente colgante
     Palacio de la Luna ← [ ÁRBOL DE LA LUNA ] → La Hoja de Plata
        (sobre raíces)       plaza circular       Alquimia de Ilyra
                         canales de agua en anillo
        Armería Élfica                  casas en terrazas y en los árboles
    Puerta del Este (120, 0) → Camino de la Luna (a Castelvar)
    Puerta del Sur (0, 120) → Senda de los Cazadores (a Hojaverde)
```

## Edificios

| Edificio | Canon | Posición (dX, dZ) | Tamaño | Interior | Quién |
| --- | --- | --- | --- | --- | --- |
| **Palacio de la Luna** | Sí | (−40, −10) | Salones de piedra curva entre las raíces del Árbol, 35 × 25 m | Sí: sala de audiencias con techo de ramas | Aelithra |
| **Colegio Arcano** | Sí | (0, −70) | Torre blanca de 40 m más un claustro de 30 × 30 m | Sí: biblioteca, aula y laboratorio de Seraphine | Thalior, Seraphine, aprendices |
| **La Hoja de Plata** (taberna) | Sí | (40, 15) | 16 × 10 m, con terraza bajo un árbol | Sí | Tabernero élfico |
| **Alquimia de Ilyra** | Sí | (35, 40) | 10 × 8 m, con invernadero de cristal | Sí | Ilyra |
| **Armería Élfica** | Sí | (−55, 50) | 12 × 10 m | Sí | Armero genérico |
| Plaza del Árbol | Nuevo | (0, 0) | Plaza circular de 40 m alrededor del tronco, con canal de agua | — | Reunión y músicos |
| Puentes de las copas | Nuevo | Entre árboles, a 8–14 m de altura | Pasarelas de madera de luna con farolillos | — | Solo decorativos en la alfa |
| Jardín de la Memoria | Nuevo | (60, −40) | Estatuas de los caídos en la guerra; la de la reina Ilunë es la mayor | — | Lugar de lore |
| Tablón de encargos | Nuevo | (15, 25) | — | — | Encargos radiantes |

**22 casas élficas** de piedra marfil con cúpula de cobre verdín, en 4 variantes. Algunas se integran en troncos y se
sube a ellas por escaleras de caracol exteriores.

## Ambiente

- **Luz:** verde filtrada de día. Al atardecer, farolillos de luz fría (#CFE8FF) y luciérnagas.
- **Sonido:** agua de los canales, arpas lejanas, pájaros y hojas.
- **Detalles:** lunas talladas en arcos, enredaderas con flores blancas que se abren de noche y elfos leyendo en bancos.
- **Postal:** puente entre árboles con farolillos y el Árbol de la Luna detrás.

## Misiones aquí

`main1` (etapa 3) · `arc1`, `arc2` · Acto II: defensa del Árbol de la Luna.

## Presupuesto

Como máximo 300 llamadas de dibujo. El Árbol de la Luna es un modelo único con LOD de 3 niveles y se ve desde 800 m como
impostor. Los demás árboles colosales se instancian.

# 08 · Grakhar, campamento de los clanes orcos

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `grakhar` · `orco` |
| Centro en el mundo | (1080, 300) |
| Área construida | 80 m de radio; empalizada de troncos afilados con 2 puertas |
| Terreno | Meseta de roca negra y ceniza, con un arroyo de agua caliente. El Pico Ceniciento domina el horizonte al noreste |
| Población (lore) | 1.200 en el campamento (7.000 en la Marca) |
| Personas visibles | 2 NPC con nombre + 14 vecinos orcos |
| Edificios | 3 con nombre (canon) + 4 nuevos + 16 tiendas |
| Descripción (canon) | «Campamento de los clanes orcos, siempre entre humo y tambores.» |

## Trazado

```
            NE ↗ Pico Ceniciento (siempre visible)
        Tienda de Urza (la mayor, sobre costillas de wyvern)
     tiendas de clan ─── [ HOGUERA GRANDE ] ─── tiendas de clan
         Forja de Huesos      círculo de combate
     Puerta Oeste (−80, 0) → Camino de la Ceniza (a Castelvar)
     Puerta Sur (0, 80) → Atajo del Robledal (a Robledo)
```

## Edificios

| Edificio | Canon | Posición (dX, dZ) | Tamaño | Interior | Quién |
| --- | --- | --- | --- | --- | --- |
| **Tienda de Urza** | Sí | (0, −45) | Tienda de 24 × 16 m sobre costillas de un wyvern gigante | Sí: trono de piedra y mapas pintados en cuero | Urza |
| **Forja de Huesos** | Sí | (−35, 10) | Forja al aire libre con 3 yunques y una fragua de obsidiana | — | Brakk |
| **Hoguera Grande** (taberna y centro) | Sí | (0, 0) | Hoguera de 6 m de diámetro, bancos de troncos y 4 tambores enormes | — | Orcos comiendo y cantando |
| Círculo de combate | Nuevo | (30, 15) | Arena de 15 m con cuerdas y estacas | — | Duelos rituales (minijuego futuro) |
| Tótems de las manos | Nuevo | Puertas y centro | Postes de 5 m con manos pintadas | — | — |
| Tienda de los desaparecidos | Nuevo | (40, −25) | Tienda con 23 manos pintadas en negro, una por joven raptado | — | Madres orcas; gancho del Acto II |
| Corral de jabalíes | Nuevo | (−45, 40) | Cercado con 6 jabalíes de guerra | — | — |

**16 tiendas de clan** de cuero sobre arcos de hueso en 3 tamaños, con estandartes rojos.

## Ambiente

- **Sonido:** tambores (siempre, más fuertes de noche), forja y risas roncas.
- **Partículas:** ceniza cayendo, humo de la hoguera y chispas.
- **Detalles:** cráneos de wyvern en postes, pinturas de manos y armas gigantes apoyadas.
- **Postal:** la Hoguera Grande de noche con los tambores, y el Pico rojo detrás.

## Misiones aquí

`orc1` (Urza) · Acto II: los jóvenes de Grakhar.

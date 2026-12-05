# 03 · Vadoclaro, aldea de pescadores

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `vadoclaro` · `castelvar` |
| Centro en el mundo | (−380, 600) |
| Área construida | 65 m de radio, sobre la orilla noreste del Lago Espejo, junto al vado del río Albo |
| Terreno | Orilla en pendiente suave, juncales y un muelle de madera de 40 m que entra en el lago |
| Población (lore) | 210 |
| Personas visibles | 1 NPC con nombre + 8 vecinos genéricos |
| Edificios | 2 con nombre (canon) + 3 nuevos + 12 casas |
| Descripción (canon) | «Aldea de pescadores a orillas del lago Espejo.» |

## Trazado

```
                N ↑ Camino del Lago (a Castelvar)
   ~~ río Albo ~~  vado de piedras  ~~
         casas en hilera junto a la orilla
   La Red Llena · Pescadería de Lia · secadero de redes
   ========= MUELLE (40 m) =========>  barcas
              LAGO ESPEJO (centro en el mundo: −460, 760; radio 150)
   juncales → Senda del Juncal (a Hojaverde, O)
```

## Edificios

| Edificio | Canon | Posición (dX, dZ) | Tamaño | Interior | Quién |
| --- | --- | --- | --- | --- | --- |
| **La Red Llena** (taberna) | Sí | (−10, 8) | 14 × 9 m, terraza sobre pilotes | Sí | Tabernero genérico |
| **Pescadería de Lia** | Sí | (12, 14) | 8 × 6 m, abierta | No | Lia (6–14 h) |
| Muelle y barcas | Nuevo | (0, 30) → (0, 70) | Muelle de 40 m con 5 barcas | — | Lia por la tarde |
| Secadero de redes | Nuevo | (25, 5) | Postes con redes colgadas | — | — |
| Vado de piedras | Nuevo | (−35, −30) | Piedras planas para cruzar el Albo | — | — |

**12 casas** de madera y piedra, más bajas que las de Robledo, con tejados de paja oscura, algunas sobre pilotes.

## Vida y ambiente

- **Al amanecer:** las barcas salen entre la niebla. Esta es la postal del lago.
- **De día:** se limpia pescado y se remiendan redes.
- **De noche:** luces de farol en el muelle, y a veces algo enorme rompe el agua (la Bestia).
- **Sonido:** agua contra los pilotes, gaviotas, crujido de madera y ranas de noche.
- **Detalles:** redes rotas a jirones (pista de la Bestia), pescado secándose, cangrejeras y un bote volcado.

## Misiones aquí

`bestia` (Lia) · encargos radiantes. El Juncal de los Ahogados, en la orilla a 260 m al sur (−330, 860), es donde aparece la Bestia.

## Presupuesto

Como máximo 200 llamadas de dibujo. Agua del lago con un shader simple y reflejo barato, y juncales instanciados.

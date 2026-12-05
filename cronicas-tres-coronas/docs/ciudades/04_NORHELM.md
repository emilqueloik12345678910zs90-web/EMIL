# 04 · Norhelm, capital del norte

## Datos

| Campo | Valor |
| --- | --- |
| Id y estilo | `norhelm` · `norteno` |
| Centro en el mundo | (120, −1000) |
| Área construida | Empalizada sobre muralla de granito, 220 × 200 m, en un promontorio rocoso |
| Terreno | Nieve permanente; roca oscura. La ciudad sube en terrazas hasta el Salón de Bjarn (+18 m) |
| Población (lore) | 6.000 |
| Personas visibles | 6 NPC con nombre + 20 vecinos genéricos |
| Edificios | 6 con nombre (canon) + 4 nuevos + 30 casas largas |
| Descripción (canon) | «Fortaleza de piedra y madera oscura bajo la nieve eterna.» |

## Trazado

```
                 N   [ SALÓN DE BJARN ] (terraza alta)
                      Santuario de los Ancestros (NO)
          terraza media: Salón de la Compañía del Lobo · Yunque de Torvald
          terraza baja:  El Cuerno Helado · Pieles y Remedios · mercado de pieles
                         [ Puerta del Sur ] (0, 100) → Camino del Norte
   Senda de la Mina (O) ← Puerta del Oeste (−110, 20)
```

## Edificios

| Edificio | Canon | Posición (dX, dZ) | Tamaño | Interior | Quién |
| --- | --- | --- | --- | --- | --- |
| **Salón de Bjarn** | Sí | (0, −80) | Casa larga de 50 × 18 m, techo de 14 m, aleros con dragones tallados | Sí: hoguera central y trono de hierro | Bjarn, huscarles |
| **El Cuerno Helado** (taberna) | Sí | (−20, 55) | 20 × 10 m | Sí | Eyra |
| **Yunque de Torvald** | Sí | (40, 10) | Forja abierta con techado | Sí | Torvald |
| **Salón de la Compañía del Lobo** | Sí | (−45, 5) | Casa larga de 28 × 12 m con una cabeza de lobo enorme en la puerta | Sí: mesa de contratos y trofeos | Hilde |
| **Santuario de los Ancestros** | Sí | (−60, −70) | Círculo de piedras rúnicas y casa de culto de piedra | Sí | Sigrun |
| **Pieles y Remedios** | Sí | (20, 60) | 10 × 8 m | Sí | Ketil (de tarde); vendedor genérico |
| Mercado de pieles | Nuevo | (0, 60) | 6 puestos con braseros | — | 3 vendedores |
| Atalaya del Norte | Nuevo | (70, −60) | Torre de madera de 20 m | No | Vigía |
| Muelle del hielo | Nuevo | Fuera, (−90, 110) | Lago helado pequeño con agujeros de pesca | — | Pescadores |
| Tablón de encargos | Nuevo | (−5, 45) | — | — | Encargos radiantes |

**30 casas largas** de troncos oscuros con tejado de turba nevado en 4 variantes, con humo constante. Calles de tablones.

## Vida y ambiente

- **Horario especial:** a las 20:00, banquete en el Salón de Bjarn con canciones de saga y huscarles bebiendo.
- **Sonido:** viento, crepitar de braseros, perros, martillo de Torvald y cuernos al abrirse las puertas.
- **Partículas:** nieve cayendo (45 % del tiempo), aliento visible en los NPC y chispas de los braseros.
- **Detalles:** escudos redondos pintados en las paredes, pieles secándose, runas en los dinteles y trineos.
- **Postal:** Norhelm de noche bajo la nieve, con los braseros encendidos y la aurora en el cielo.

## Misiones aquí

`main1` (etapa 4) · `lobo1`, `lobo2` · `som1` (destino, Ketil) · encargos radiantes.

## Presupuesto

Como máximo 300 llamadas de dibujo. Casas largas instanciadas, nieve en el terreno con un material y partículas de nieve
solo cerca de la cámara.

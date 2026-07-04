# ADR-0002 — Dinero y precios como enteros

**Estado:** Aceptada · 2026-07

## Contexto
Los float acumulan error; los Decimal son lentos y propensos a mal uso en TypeScript.

## Decisión
- Efectivo: **centavos como BigInt** (Prisma `BigInt`, columnas `bigint`).
- Precios de contratos: **enteros 1–99** (centavos = probabilidad %).
- Cantidades: enteros de shares.
- Serialización JSON: los BigInt se convierten a `string` en el borde (interceptor global).

## Consecuencias
- (+) Aritmética exacta; invariante contable verificable con sumas enteras.
- (+) Comparaciones y ordenación triviales en el libro de órdenes.
- (−) El frontend formatea centavos → moneda (helper único `formatCents`).

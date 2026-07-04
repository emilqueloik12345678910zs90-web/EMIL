# ADR-0003 — Libro de órdenes in-memory con Postgres como verdad

**Estado:** Aceptada · 2026-07

## Contexto
Alternativas: (a) matching directo contra Postgres (lento, locks pesados), (b) libro en Redis
(salto de red por operación, sin atomicidad con Postgres), (c) libro in-memory.

## Decisión
Libro in-memory por outcome, hidratado perezosamente desde las órdenes abiertas en Postgres.
El matching produce un plan puro que se persiste en una transacción; si falla, el libro se
restaura desde snapshot. Serialización por mercado: cola FIFO in-process +
`pg_advisory_xact_lock` como protección multi-réplica.

## Consecuencias
- (+) Matching O(log n) sin I/O; miles de órdenes/s por nodo.
- (+) Recuperación trivial: el libro es derivable, no se respalda.
- (−) En multi-réplica, dos nodos pueden hidratar el mismo libro; el advisory lock serializa
  las escrituras y cada nodo re-sincroniza su libro dentro del lock antes de matchear.

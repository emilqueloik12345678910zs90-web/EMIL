# ADR 0001 — Arquitectura en tres capas con bus de eventos

- **Estado:** aceptada (entrega 0)
- **Contexto:** el prototipo (`docs/prototipo/js/main.js`) es un único archivo de ~80 KB donde datos, lógica, render
  e interfaz se mezclan con estado global. Funciona, pero no se puede probar sin navegador, ni repartir entre
  subagentes, ni crecer hasta la alfa.
- **Decisión:**
  1. Tres capas: **contenido** (datos tipados en `src/content/`), **simulación** pura (`src/sim/`, sin Three.js ni
     DOM, determinista con semilla) y **presentación** (render, mundo, actores, interfaz).
  2. Los sistemas no se conocen entre sí: se comunican por un **bus de eventos tipado** (`EventMap`).
  3. Cada sistema es un **módulo** con `init/update/render/dispose`, registrado en orden en `main.ts`.
  4. Simulación a **paso fijo** de 1/30 s; render variable con interpolación.
- **Consecuencias:** la lógica de juego (stats, combate, misiones) se prueba en Node con Vitest en milisegundos; los
  subagentes pueden ser dueños de carpetas sin pisarse; `?systems=` permite aislar sistemas para depurar. Coste: algo
  más de código de cableado en `main.ts` y disciplina para declarar eventos.

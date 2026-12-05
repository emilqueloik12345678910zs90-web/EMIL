# ADR 0002 — Contenido como datos TypeScript tipados

- **Estado:** aceptada (entrega 0)
- **Contexto:** `data.js` del prototipo usa claves de una o dos letras (`n`, `st`, `t`, `fx`, `ch`…) y tuplas
  posicionales (enemigos). Es compacto pero fácil de romper al editar, y nada avisa de un id mal escrito.
- **Decisión:**
  - El contenido vive en `src/content/*.ts` como constantes con tipos explícitos (`types.ts`) y nombres de campo en
    español legible (`nombre`, `etapas`, `objetivo`, `efectos`, `opciones`…).
  - Las etapas de misión son una **unión discriminada** por `tipo` (`hablar`, `matar`, `limpiar`, `objeto`,
    `entregar`, `ir`, `decision`); TypeScript obliga a rellenar los campos de cada tipo.
  - Los efectos (`Efectos`) se declaran; nunca se programan casos especiales por misión.
  - El port inicial se hizo con un conversor de un solo uso y una prueba que demuestra que ningún texto del
    prototipo se perdió. Desde ahí, el contenido se edita a mano.
  - `npm run validate-content` comprueba lo que el tipado no puede (referencias entre ids, saltos de etapa,
    callejones sin salida, reglas de contenido).
  - Ink (inkjs) queda pendiente para la entrega 3 si los diálogos ramificados crecen más allá de lo que este formato
    expresa con comodidad.
- **Consecuencias:** errores de contenido detectados al compilar o al validar, antes de jugar. Los datos siguen
  siendo portables (JSON-serializables) por si algún día llega otro motor.

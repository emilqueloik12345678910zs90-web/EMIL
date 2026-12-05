# Cómo funciona cada sistema

Estado al cerrar la **entrega 0**. Se actualiza en cada entrega.

## Núcleo (`src/core/`)

- **Bucle** (`loop.ts`): la simulación avanza a paso fijo de 1/30 s; el render va al ritmo de la pantalla e
  interpola con `alpha`. Si el móvil se atasca, como mucho 5 pasos por fotograma y el resto se descarta (el juego se
  ralentiza en vez de congelarse).
- **Reloj** (`time.ts`): horas totales desde el día 1. 1 día = 48 min reales (configurable). Emite `horaCambiada`
  cada hora entera. `setHora` salta al siguiente momento con esa hora; `avanzar` para descansar.
- **Bus** (`events.ts`): eventos tipados, ver tabla en `ENGINE_CONTRACT.md`.
- **Módulos** (`modules.ts`): `init/update/render/dispose`, orden de registro, filtro `?systems=`.
- **Calidad** (`quality.ts`): presets `low/med/high` y escala dinámica en escalones 1,0/0,9/0,8/0,7.
- **Rng** (`rng.ts`): mulberry32 con semilla; `semillaDeTexto` para generar cosas estables por nombre.

## Contenido (`src/content/`)

Portado íntegro de `docs/prototipo/js/data.js` con nombres de campo legibles y el reino renombrado a Castelvar. Una
prueba compara cada texto del prototipo con el contenido nuevo (ninguno se pierde). Añadidos: segundo saludo para 19
NPC que solo tenían uno, escena de apertura y precios de servicios (de `main.js`), plantillas radiantes con sus
fórmulas de recompensa, habilidades por uso y curvas de nivel.

## Simulación (`src/sim/`)

- **Personaje** (`state.ts`): atributos = 2 + raza + clase + origen. Reputación inicial de raza y origen. Rangos de
  habilidad iniciales 5 (+10/+5 según clase).
- **Estadísticas** (`stats.ts`): vida 20 + 5·Vit + 7·nivel; maná 6 + 2·Int + 2·nivel (+8 Colegio); aguante
  60 + 4·Vit + 2·nivel; defensa 10 + Agi/2 + armadura + defensa/10.
- **Progresión mixta** (`progression.ts`): nivel n → n+1 con 30·n XP; 1 punto de atributo por nivel. Las habilidades
  ganan experiencia por uso (más rápido con su atributo); cada rango necesita 4 + 0,6·rango; cada rango da 2 XP de
  nivel; +1 % de efecto por rango sobre 5; +1 a tiradas cada 20 rangos (Elocuencia → Carisma, Sigilo → Agilidad).
- **Combate** (`combat.ts`): enemigos según nivel de amenaza (fórmulas del prototipo, jefes ×1,4 vida). Golpe del
  jugador = arma + atributo principal + d6 (+2 Lobo), crítico 6 % (15 % Hermandad) ×2, por factor de habilidad.
  El enemigo tira d20 + ataque contra la defensa; 1 siempre falla, 20 crítico. Esquiva: 25 de aguante (baja con
  Defensa, mínimo 12), 0,4 s de invulnerabilidad total.
- **Tiradas** (`checks.ts`): d20 + atributo (+ habilidad) ≥ CD.
- **Efectos** (`effects.ts`): oro (+20 % Hermandad), pociones, reputación (−100…100), honor, banderas, dar/quitar
  objetos, unirse a gremio, arma de recompensa, XP.
- **Misiones** (`quests.ts`): máquina de etapas igual que el prototipo:
  `hablar` y `entregar` (opción de diálogo con el NPC), `matar` (por enemigo o etiqueta, dentro de la zona + 25 m),
  `limpiar` (matar al jefe de la mazmorra), `objeto` (el jefe lo suelta; avanza al tenerlo), `ir` (llegar a una zona),
  `decision` (opciones con requisito, coste en oro o tirada; una tirada fallida retira esa opción salvo
  `avanzaIgual`; `siguiente` salta etapas; `final` termina la misión). Las misiones se ofrecen con `inicio` y pueden
  exigir otra terminada antes.
- **Horarios** (`schedule.ts`): horario explícito o derivado del oficio (port de `sched()`).
- **Rumores** (`rumors.ts`): filtrados por banderas (`requiere`/`invalida`) y reino.

## Escena de prueba (entrega 0)

- Terreno de 240 m con colinas por función de altura, camino en cruz, 220 árboles y 70 piedras instanciados y una
  torre como hito: **14 llamadas de dibujo**.
- Cápsula que camina sobre la altura del terreno, relativa a la cámara (4,2 m/s; corre a 7 m/s con el joystick al
  fondo o Mayús).
- Cámara en tercera persona con suavizado, sin meterse bajo el suelo.
- Joystick flotante en el 45 % izquierdo; arrastrar en el resto gira la cámara. WASD + ratón en escritorio.
- Cielo por shader con ciclo de día, sol con una sombra que sigue al jugador, niebla del color del horizonte.
- HUD: reloj, objetivo actual del Acto I, pantalla completa (con bloqueo a horizontal si el navegador lo permite) y
  botón F3. En vertical, aviso «Gira el móvil».

## Herramientas

- `npm run validate-content`: ids únicos y referencias (NPC, asentamientos, mazmorras, enemigos, objetos, facciones,
  misiones), saltos de etapa válidos, lo que aparece cuenta para el objetivo, banderas de rumores que alguien pone,
  requisitos alcanzables, decisiones sin callejón sin salida, reglas de NPC, «Valdoria» prohibido.
- `npm run smoke`: build servida, tres vistas (móvil horizontal, móvil vertical, escritorio), cero errores de consola,
  autotest de arranque y capturas. Con `-- --url <URL>` prueba la web publicada.

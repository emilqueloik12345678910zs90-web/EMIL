# Progreso — actores (modelos KayKit animados)

## Funciona

- `src/actors/loader.ts` — `crearCargadorPersonajes()`: GLTFLoader + MeshoptDecoder; `animaciones.glb` se descarga
  una vez y `armas-esqueleto.glb` solo si se precarga algún esqueleto. `crear` clona con `SkeletonUtils.clone`,
  comparte geometrías y materiales y monta un animador por actor.
- `src/actors/animator.ts` — `crearAnimador()`: `AnimationMixer` con pesos gestionados a mano, cero asignaciones
  por fotograma en `update`.
- `src/actors/clips.ts` — lógica pura sin three: tabla estado+estilo→clip, combo cíclico, pesos de locomoción,
  periodo común andar/correr y la eliminación del movimiento raíz.
- `src/actors/index.ts` — API pública.
- Banco visual `bancos/actores.html` (5 héroes + 4 esqueletos, botones y teclas 1–9, 0, q, w, e, r).
- Pruebas `tests/unit/actors-animator.test.ts` (25): tabla de clips (todos los nombres existen en animaciones.glb),
  combo, pesos, movimiento raíz, y el animador real sobre un mezclador con clips sintéticos (progreso tras
  `velocidad()`, `terminado`, vuelta a la locomoción, `intervalo`).

## Decisiones

- **Nombres de nodo**: GLTFLoader limpia los nombres con `PropertyBinding.sanitizeNodeName`, que quita los puntos:
  `handslot.r` → `handslotr`. La API sigue aceptando `hueso('handslot.r')` y en `equipo` se puede poner el nombre
  con o sin punto; internamente todo se busca por el nombre limpio.
- **Orientación**: `raiz` es un `Group`; el modelo va dentro girado π en Y (KayKit mira a +Z). Así
  `raiz.rotation.y = rumbo` con el convenio del juego (rumbo 0 = −Z, `atan2(-dx, -dz)`). Comprobado en el banco
  con una flecha en el −Z local del contenedor: queda delante de la cara de todos.
- **Escala**: `ESCALA_KAYKIT = 0.8`. Medido en el archivo (cajas de las mallas con piel en la pose de reposo): héroes
  2,19–2,31 u, esqueletos 2,16 u. Escalados: caballero 1,85 m (sin contar el casco, que no tiene piel), bárbaro 1,75, maga 1,76, pícaro 1,75, encapuchado 1,80, esqueletos 1,73 m. Encaja con la cápsula
  (`MOVIMIENTO.altura` 1,7, radio 0,35). `cargador.altura(id)` da la altura medida ya escalada.
- **Movimiento raíz** (medido en animaciones.glb): solo desplazan en horizontal `Dodge_Forward` (root 0,25 m),
  `Dodge_Backward` (0,65), `Dodge_Left`/`Dodge_Right` (0,50) y `Death_C_Skeletons` (0,71). Se resta en carga una rampa
  lineal del neto de `root` (umbral 0,05 m), que conserva la forma intermedia; en las esquivas también la de
  `hips` (0,1–0,19 m) para que acaben sobre el sitio y no salten al volver al reposo. El desplazamiento lo pone
  el controlador de físicas (`ESQUIVA_SENSACION.distancia`). Las muertes conservan la caída de la cadera
  (Death_A cae 0,45 m hacia atrás). `Skeletons_Awaken_Standing` tiene root fijo en z = −0,5 y la cadera avanza
  0,49: el neto es ~0, no se toca. Ataques: la cadera se balancea ≤ 0,24 m, sin neto; no se toca.
- **Death_C_Skeletons** desmonta el esqueleto: las piernas se quedan de pie en el sitio y el tronco cae ~1,1 m
  hacia atrás. Es el diseño de KayKit (se ve en `banco-actores-morir.png`). La esfera de culling de cada malla se
  agranda 1,2 m para que no desaparezca al caer.
- **Pesos**: la locomoción tiene tres acciones (reposo/andar/correr) siempre en marcha juntas mientras pesa algo;
  andar y correr comparten fase con un periodo común (`periodoMezcla`), ajustando su `timeScale`. Los estados de
  una vez y `bloquear` son capas con peso que se funde linealmente (0,1 s; esquiva 0,06 s; vuelta a locomoción por
  `locomocion()` 0,15 s). Una capa a peso 0 se detiene (no cuesta).
- **Materiales**: compartidos entre clones. `brillo()` clona los materiales del actor la primera vez que se pide un
  brillo > 0 y usa `emissive`; el material `Glow` (ojos de esqueleto) no se toca.
- **Equipo**: los hijos directos de `handslot.r/l` son equipo (visibles solo si están en `opciones.equipo`).
  Cascos, sombreros y capas cuelgan de `head`/`chest` y siempre se ven. Las armas de esqueleto se clonan de
  `armas-esqueleto.glb` conservando su transformación local (lleva la descuantización de KHR_mesh_quantization).
- **Punta del arma**: caja de las mallas visibles colgadas de `handslot.r`, en el espacio de la mano, calculada una
  vez; la punta es el extremo del eje más largo más alejado de la empuñadura. Sin arma: la mano.

## Clips reales usados

| Estado | Héroe | Esqueleto |
| --- | --- | --- |
| reposo | `Idle` (2H: `2H_Melee_Idle`) | `Idle` |
| andar / correr | `Walking_A` / `Running_A` | `Walking_D_Skeletons` / `Running_C` |
| atacar 1H, escudo | `1H_Melee_Attack_Slice_Diagonal` → `_Slice_Horizontal` → `_Chop` | igual |
| atacar 2H | `2H_Melee_Attack_Slice` → `_Chop` → `_Spin` | igual |
| atacar doble | `Dualwield_Melee_Attack_Slice` → `_Chop` → `_Stab` | igual |
| atacar magia / ballesta | `Spellcast_Shoot` / `1H_Ranged_Shoot` | igual |
| habilidad | `clipHabilidad` o por estilo: 1H/escudo/2H `2H_Melee_Attack_Spin`, doble `Dualwield_Melee_Attack_Stab`, magia `Spellcast_Long`, ballesta `2H_Ranged_Shoot` | cuerpo a cuerpo `1H_Melee_Attack_Jump_Chop` |
| disparar | magia `Spellcast_Shoot`, 2H `2H_Ranged_Shoot`, resto `1H_Ranged_Shoot` | igual |
| esquivar | `Dodge_Forward/Backward/Left/Right` | igual |
| bloquear (bucle) | `Blocking` | igual |
| golpeado | `Hit_A` / `Hit_B` alternos | igual |
| morir | `Death_A` | `Death_C_Skeletons` |
| pocion, despertar, burla, celebrar | `Use_Item`, `Skeletons_Awaken_Standing`, `Taunt`, `Cheer` | igual |

`HABILIDAD_POR_CLASE` (clips.ts): guerrero `2H_Melee_Attack_Spin`, mago `Spellcast_Long`, pícaro
`Dualwield_Melee_Attack_Stab`, clérigo `Spellcast_Raise`, explorador `2H_Ranged_Shoot`.

## Cambios al contrato (`src/actors/types.ts`, todos aditivos)

- `OpcionesAnim.clip?: string` — fuerza un clip por nombre.
- `OpcionesModelo.clipHabilidad?: string` — clip del estado `habilidad`.
- `Animador.velocidad(v)` — cambia el `timeScale` del clip en marcha sin reiniciarlo (en locomoción, el de la
  mezcla). `progreso` sigue siendo correcto (se mide sobre el tiempo del clip). Pedido por integración.
- Semántica de `locomocion(v)` documentada: ya en locomoción solo ajusta pesos; desde un estado de una vez
  vuelve a la mezcla con fundido 0,15 s y `estado` pasa a reposo/andar/correr. **Excepciones**: `morir` (se queda
  muerto) y `bloquear` (se sale con `reproducir('reposo')` u otro estado). `reproducir` de un estado de locomoción
  equivale a lo mismo, y `reproducir('bloquear')` estando ya bloqueando no reinicia el clip.

## API

```ts
crearCargadorPersonajes(op?: { ruta?: string }): CargadorPersonajesKayKit
  .precargar(ids, progreso?) · .crear(id, { estilo, equipo?, armaDerecha?, armaIzquierda?, clipHabilidad? })
  .activos (contador de actores vivos) · .altura(id)
ModeloActor: raiz · animador · estilo · hueso(n) · puntaArma(v) · brillo(i, color?) · sombras(b) · dispose()
Animador: reproducir(estado, { indice, velocidad, direccion, fundido, clip }) → duración real (s)
  locomocion(v 0–2) · velocidad(v) · estado · progreso · terminado · update(dt) · intervalo
```

Ejemplo:

```ts
import { crearCargadorPersonajes, HABILIDAD_POR_CLASE } from '../actors';
const actores = crearCargadorPersonajes();
await actores.precargar(['caballero', 'esqueleto-guerrero'], (f) => barra(f));
const heroe = actores.crear('caballero', { estilo: 'escudo', equipo: ['1H_Sword', 'Round_Shield'], clipHabilidad: HABILIDAD_POR_CLASE.guerrero });
scene.add(heroe.raiz);
// en render(dt): posición/rumbo del controlador y animación
heroe.raiz.position.copy(jugador.visual); heroe.raiz.rotation.y = jugador.rumbo;
if (atacando) { if (heroe.animador.terminado) heroe.animador.locomocion(v); } else heroe.animador.locomocion(v);
heroe.animador.update(dt);
const dur = heroe.animador.reproducir('atacar', { indice: golpe, velocidad: COMBO.velocidadAnim }); // al tocar
heroe.puntaArma(punta); // estela
```

## Recortado / limitaciones

- `Idle_Combat` de los esqueletos no se usa (reposo = `Idle`); se puede pedir con `reproducir('reposo', { clip: 'Idle_Combat' })`
  (va como capa de bucle, no como mezcla de locomoción).
- Si un `clip` forzado coincide con uno de locomoción (p. ej. `Idle`), comparte la acción del mezclador.
- Reiniciar el mismo clip de una vez mientras aún suena (p. ej. magia, combo de 1 clip) salta al principio sin fundido.
- `puntaArma` hace `updateWorldMatrix` de la cadena de la mano (barato, pero es trabajo por llamada).
- La ballesta usa siempre los clips 1H de disparo en `atacar`/`disparar`, aunque el equipo sea `2H_Crossbow`.

## Cómo probar

`npx vite --port 5181` y abrir `http://localhost:5181/cronicas-tres-coronas/bancos/actores.html`. Consola:
`__banco.reproducir('atacar')`, `__banco.locomocion(1.5)`, `__banco.enfocar(0, -1)` (cámara al lado del actor 0),
`__banco.estado()`. `npx vitest run tests/unit/actors-animator.test.ts`.

## Capturas

`docs/screenshots/banco-actores-reposo.png`, `-ataque.png`, `-morir.png`, `-andar-correr.png` (915 × 412,
swiftshader). Todos de pie, mirando a la cámara (rumbo π), con su arma en la mano y la punta marcada en rojo.
Rendimiento del banco: 9 actores = 196 llamadas (con sombras) y ~100.000 triángulos.

## Peticiones de integración

- Decidir quién llama a `locomocion(v)` tras un estado de una vez: en cuanto se llama, el ataque se corta.
- El contador `cargador.activos` sirve para el presupuesto de ≤ 25 animados; `intervalo = 2–3` a distancia.

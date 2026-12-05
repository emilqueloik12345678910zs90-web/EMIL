---
name: "rapier-physics-3d"
description: "Físicas 3D con Rapier para juegos web: cuerpos rígidos, colliders, joints, sensores, character controller y vehículos, en Three.js puro y en React Three Fiber."
---

# Físicas 3D con Rapier

Basada en el skill de código abierto `r3f-physics` (enzed/r3f-skills), en la documentación de Rapier (https://rapier.rs) y en pruebas reales con `@dimforge/rapier3d-compat` 0.21.0 (incluido un vehículo simulado en Node y un juego de coche en el navegador). Rapier es un motor físico en Rust compilado a WASM: rápido, estable y determinista. Comprueba siempre las versiones instaladas de Rapier, Three.js y (si aplica) Fiber/React antes de entregar código: las firmas de API cambian entre versiones.

## Principios

- La simulación es la autoridad: no muevas a mano la posición de una malla simulada; copia la posición y rotación del cuerpo a la malla en cada frame.
- Usa paso de tiempo fijo (1/60) con acumulador y un máximo de pasos por frame (3-4) para evitar la espiral de la muerte. Multiplicar valores por el delta de render no hace la física determinista.
- Prefiere colliders simples o compuestos convexos. Usa `trimesh` solo para entornos estáticos cóncavos; un `convexHull` cierra huecos y no conserva la concavidad.
- Los tamaños de `cuboid` son semi-extensiones (la mitad de las dimensiones totales de `BoxGeometry`).
- Deja que los cuerpos duerman; para que una pila de cajas arranque estable llama a `body.sleep()` tras crearla. Despierta con `applyImpulse(v, true)` o `setTranslation(p, true)` (el `true` final despierta el cuerpo).
- Activa CCD (`setCcdEnabled(true)`) en cuerpos rápidos o pequeños que atraviesen paredes; cuesta rendimiento.
- Un impulso es un cambio único de momento; una fuerza persiste hasta reiniciarse y `addForce` se acumula. No añadas la misma fuerza continua en cada frame sin una estrategia para gestionarla.

## Three.js puro (recomendado para páginas HTML autónomas / artifacts)

Import map verificado (el build `compat` incluye el WASM en base64, no hace falta cargar el `.wasm` aparte; la exportación por defecto funciona con `import RAPIER from ...`):

```html
<script type="importmap">{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
  "@dimforge/rapier3d-compat": "https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs"
} }</script>
```

Para pruebas locales con npm, apunta el import map a `./node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs`. En Node usa `require('@dimforge/rapier3d-compat')` (CJS) y `await RAPIER.init()`.

Inicialización, cuerpos y bucle:

```javascript
import RAPIER from '@dimforge/rapier3d-compat';
await RAPIER.init();                          // carga el WASM (asíncrono)

const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.timestep = 1 / 60;

// Suelo estático
const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
world.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.5, 20).setFriction(0.9), ground);

// Cuerpo dinámico
const body = world.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0).setLinearDamping(0.05).setCcdEnabled(true)
);
world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5).setRestitution(0.2).setFriction(0.7).setDensity(1), body);

// Sincronización con Three.js
function sync(mesh, rb) {
  const p = rb.translation(), q = rb.rotation();
  mesh.position.set(p.x, p.y, p.z);
  mesh.quaternion.set(q.x, q.y, q.z, q.w);
}

// Bucle con paso fijo
let acc = 0; const STEP = 1 / 60;
renderer.setAnimationLoop(() => {
  acc += Math.min(clock.getDelta(), 0.05);
  let n = 0;
  while (acc >= STEP && n < 4) { world.step(); acc -= STEP; n++; }
  if (n === 4) acc = 0;
  sync(boxMesh, body);
  renderer.render(scene, camera);
});
```

### Cuerpos y colliders

- Tipos de cuerpo: `RigidBodyDesc.dynamic()`, `.fixed()`, `.kinematicPositionBased()` (se mueve con `setNextKinematicTranslation/Rotation` en cada paso; Rapier deriva la velocidad que afecta a los cuerpos en contacto) y `.kinematicVelocityBased()`.
- Formas: `ColliderDesc.ball(r)`, `.cuboid(hx, hy, hz)`, `.capsule(mediaAltura, radio)`, `.cylinder`, `.cone`, `.convexHull(puntos)`, `.trimesh(vertices, indices)`, `.heightfield(...)`. Varios colliders en un mismo cuerpo forman una forma compuesta. `setTranslation(x,y,z)` en un collider lo desplaza respecto al cuerpo: bajarlo (por ejemplo y = -0.15 en un chasis) baja el centro de masa y evita vuelcos.
- Propiedades: `setFriction`, `setRestitution`, `setDensity` o `setMass`, `setRotation`. Evita masa duplicada por colliders solapados. Masa = densidad × volumen del collider.
- Cuerpos fijos con rotación (rampas): `RigidBodyDesc.fixed().setTranslation(x,y,z).setRotation({x,y,z,w})` con un cuaternion de Three.js.
- Control de cuerpos: `applyImpulse({x,y,z}, true)`, `addForce`, `resetForces(true)`, `setLinvel`, `setAngvel`, `setTranslation(p, true)` (teletransporte, se salta la respuesta de colisión), `setRotation(q, true)`, `lockRotations()`, `setEnabledRotations(x,y,z,true)`, `setGravityScale`, `setCanSleep(false)` para el cuerpo del jugador.
- Lecturas: `translation()`, `rotation()`, `linvel()`, `angvel()`, `isSleeping()`.
- Para muchas piezas iguales usa `InstancedMesh` con `setUsage(DynamicDrawUsage)` y una matriz por cuerpo (`Matrix4.compose`): 150 cajas dinamicas corren sin problema; ahorra render, pero no el coste de simular cada cuerpo. Con `instanceColor` puedes dar un color por pieza.

### Eventos, sensores y grupos

```javascript
const events = new RAPIER.EventQueue(true);
const col = world.createCollider(
  RAPIER.ColliderDesc.ball(1).setSensor(true).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);

world.step(events);
events.drainCollisionEvents((h1, h2, started) => {
  // h1 y h2 son handles de colliders; started = empezó / terminó el contacto
  const c1 = world.getCollider(h1), c2 = world.getCollider(h2);
});
```

- Un sensor informa de entrada y salida sin respuesta física.
- Grupos de colisión: `setCollisionGroups(...)` empaqueta membresía (16 bits altos) y filtro (16 bits bajos); ambos colliders deben ser compatibles.
- Las llamadas de contacto y filtros siguen las restricciones de la versión instalada: guarda el estado de los cuerpos antes del paso en lugar de consultarlo dentro del callback.
- Alternativa simple sin eventos: en cada frame compara la posición/orientación de cada cuerpo con su posición inicial (por ejemplo, desplazado más de 1.2 unidades o inclinado) para detectar que "fue golpeado".

### Joints

```javascript
const p = RAPIER.JointData;
const hinge   = p.revolute({ x: 0, y: 0, z: 0 }, { x: -0.5, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
const ball    = p.spherical({ x: 0, y: -0.5, z: 0 }, { x: 0, y: 0.5, z: 0 });
const slider  = p.prismatic({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
world.createImpulseJoint(hinge, bodyA, bodyB, true);
```

- Los anclajes y ejes son locales a cada cuerpo, no coordenadas del mundo. Haz que los dos anclajes coincidan en la misma posición inicial; anclajes desalineados provocan una corrección inicial que parece inestabilidad.
- Tipos: `fixed`, `revolute` (bisagra), `spherical` (rótula, útil para ragdolls), `prismatic` (corredera), `rope`, `spring`. Los límites y motores se configuran en el joint creado.
- Parámetros de motor (rigidez, amortiguación) dependen de la masa y la escala: pruébalos, no los copies de otro contexto. No teletransportes cuerpos unidos por joints durante el movimiento normal.

### Raycasts y consultas

```javascript
const ray = new RAPIER.Ray({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 });
const hit = world.castRay(ray, 100, true);          // maxToi, solid
if (hit) { const punto = ray.pointAt(hit.timeOfImpact); const collider = hit.collider; }
```

### Character controller (personajes)

Un controlador de personaje con colisiones es distinto de mover una malla o fijar la posición de un cuerpo dinámico. Usa un cuerpo cinemático por posición y el controlador de Rapier:

```javascript
const cc = world.createCharacterController(0.01);   // offset de separación
cc.enableAutoStep(0.5, 0.2, true);                  // sube escalones
cc.enableSnapToGround(0.5);                         // se pega al suelo
cc.setMaxSlopeClimbAngle(Math.PI / 4);

cc.computeColliderMovement(playerCollider, desired); // desired = {x,y,z} deseado en este paso
const m = cc.computedMovement();
const pos = playerBody.translation();
playerBody.setNextKinematicTranslation({ x: pos.x + m.x, y: pos.y + m.y, z: pos.z + m.z });
const enSuelo = cc.computedGrounded();
```

Salto y gravedad se hacen a mano: acumula una velocidad vertical propia y pásala en `desired`. Prueba escaleras, pendientes y detección de suelo.

### Vehículos (controlador por raycast, API verificada en 0.21.0)

`world.createVehicleController(chassisBody)` devuelve un `DynamicRayCastVehicleController`. Las ruedas son rayos hacia el suelo con suspensión (no son colliders). Configuración que funcionó de forma estable (coche de 1.7×0.6×3.4 m, densidad 1):

```javascript
const chassis = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
  .setTranslation(0, 1.2, 0).setCanSleep(false).setLinearDamping(0.1).setAngularDamping(1.5));
world.createCollider(RAPIER.ColliderDesc.cuboid(0.85, 0.3, 1.7)
  .setTranslation(0, -0.15, 0).setDensity(1).setFriction(0.2), chassis);   // centro de masa bajo

const vehicle = world.createVehicleController(chassis);
vehicle.indexUpAxis = 1;            // eje vertical local (0=x, 1=y, 2=z)
vehicle.setIndexForwardAxis = 2;    // OJO: es un setter con ese nombre; se asigna así

// Índices 0 y 1 = ruedas delanteras (z = +1.2), 2 y 3 = traseras (z = -1.2)
const wheelPos = [[-0.8,-0.1, 1.2],[0.8,-0.1, 1.2],[-0.8,-0.1,-1.2],[0.8,-0.1,-1.2]];
wheelPos.forEach((p, i) => {
  vehicle.addWheel({x:p[0],y:p[1],z:p[2]},   // conexión al chasis (local)
                   {x:0,y:-1,z:0},           // dirección de la suspensión
                   {x:-1,y:0,z:0},           // eje de la rueda
                   0.3,                      // longitud de reposo de la suspensión
                   0.4);                     // radio
  vehicle.setWheelSuspensionStiffness(i, 24);
  vehicle.setWheelSuspensionCompression(i, 0.83);
  vehicle.setWheelSuspensionRelaxation(i, 0.88);
  vehicle.setWheelMaxSuspensionTravel(i, 0.3);
  vehicle.setWheelMaxSuspensionForce(i, 6000);
  vehicle.setWheelFrictionSlip(i, 10.5);
  vehicle.setWheelSideFrictionStiffness(i, 1);
});
```

En cada paso fijo, ANTES de `world.step()`:

```javascript
const speed = vehicle.currentVehicleSpeed();           // + = hacia adelante
for (let i = 0; i < 4; i++) {
  vehicle.setWheelEngineForce(i, engine);              // 14 por rueda (4x4) dio ~26 m/s; limita cortando la fuerza al llegar a la velocidad máxima
  vehicle.setWheelBrake(i, brake);                     // 1.2 frena fuerte; 0.05 = freno motor suave
}
vehicle.setWheelSteering(0, steer); vehicle.setWheelSteering(1, steer);   // solo delanteras
vehicle.updateVehicle(STEP);                           // actualiza la velocidad del chasis
world.step();
```

Convenciones comprobadas con el eje frontal en +z: una fuerza de motor positiva avanza hacia +z; un ángulo de dirección positivo desplaza el coche hacia -x (derecha del conductor), así que usa `steer = -entrada * 0.5 / (1 + |velocidad| * 0.06)` con entrada +1 = derecha (reducir el giro con la velocidad evita volcar). Marcha atrás: fuerza negativa cuando la velocidad es < 1.5, y freno cuando es mayor. Estado de las ruedas para dibujarlas: `wheelSuspensionLength(i)` (posición vertical: `py - longitud`), `wheelRotation(i)` (giro acumulado), `wheelIsInContact(i)`, `wheelContactPoint(i)`. Si el coche vuelca, repónlo con `setTranslation`/`setRotation` conservando solo la orientación en yaw y poniendo `setLinvel`/`setAngvel` a cero.

Cámara de persecución recomendada: dirección frontal suavizada (`lerp` con `1 - exp(-3.5 dt)`), a ~9.5 m detrás y ~4.4 m arriba, mirando 4 m por delante del coche; sube el FOV con la velocidad.

### Ragdolls

Cuerpo dinámico por extremidad (cápsulas o cajas), unidos con joints esféricos (hombros, caderas) y de bisagra con límites (codos, rodillas). Desactiva la colisión entre piezas vecinas con grupos de colisión y activa un ragdoll solo cuando haga falta (por ejemplo, al recibir un golpe) para ahorrar coste.

## React Three Fiber (`@react-three/rapier`)

Comprueba las versiones de Fiber, React y Rapier: Rapier 2 apunta a Fiber 9 / React 19; los proyectos más antiguos necesitan la línea de paquetes compatible. Monta `Physics` bajo `Canvas`, con luces y `Suspense` (el WASM carga de forma asíncrona).

```tsx
import { Suspense, useRef } from 'react'
import { CuboidCollider, Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier'

function FallingBox() {
  const body = useRef<RapierRigidBody>(null)
  return (
    <RigidBody ref={body} position={[0, 2, 0]} colliders="cuboid" restitution={0.2}>
      <mesh onClick={() => body.current?.applyImpulse({ x: 0, y: 3, z: 0 }, true)}>
        <boxGeometry />
        <meshStandardMaterial color="coral" />
      </mesh>
    </RigidBody>
  )
}

export default function Example() {
  return (
    <Suspense fallback={null}>
      <Physics timeStep={1 / 60}>
        <FallingBox />
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[4, 0.25, 4]} position={[0, -0.25, 0]} />
          <mesh position={[0, -0.25, 0]}>
            <boxGeometry args={[8, 0.5, 8]} />
            <meshStandardMaterial color="slategray" />
          </mesh>
        </RigidBody>
      </Physics>
    </Suspense>
  )
}
```

- Fija las transformaciones iniciales en `RigidBody`; no animes la posición de una malla simulada en `useFrame`.
- Con `colliders={false}` aportas colliders manuales completos; si no, se pueden añadir colliders automáticos adicionales. Los tamaños deben coincidir con la escala del mundo: usa el renderizado de depuración para inspeccionarlos.
- `useBeforePhysicsStep` para entradas y fuerzas alineadas con los pasos de simulación. Los objetivos cinemáticos avanzan en pasos de física, no en frames de render.
- `InstancedRigidBodies` reduce el coste de render, no el de simulación; mantén estables las claves y transformaciones.
- `timeStep="vary"` sacrifica previsibilidad; para renderizado bajo demanda usa `Physics updateLoop="independent"`.
- Plataforma cinemática alineada a pasos:

```tsx
useBeforePhysicsStep((world) => {
  elapsed.current += world.timestep
  body.current?.setNextKinematicTranslation({ x: Math.sin(elapsed.current), y: 0, z: 0 })
})
```

- Bisagra con anclajes coincidentes: `useRevoluteJoint(frame, door, [[0, 0, 0], [-0.5, 0, 0], [0, 1, 0]])` con refs no nulos.
- Restaurar una instantánea del mundo exige que coincidan la creación de cuerpos y sus handles; no sirve para cambiar escenas arbitrarias bajo refs de React existentes.

## Verificación antes de entregar

Comprueba contacto en reposo, alineación de colliders, impulsos, dormir y despertar, distintas tasas de frames, entrada y salida de sensores, túnel de cuerpos rápidos y (en React) remontajes en Strict Mode. Para vehículos, simula unos segundos en Node antes de publicar: altura de reposo estable (~0.7 con la configuración anterior), avance en la dirección esperada y giro hacia el lado correcto. En móviles limita el número de cuerpos activos (unos pocos cientos como orden de magnitud) y mide los FPS reales.

## Fuentes

- Rapier JavaScript: https://rapier.rs/docs/user_guides/javascript/rigid_bodies, colliders, joints y character controller en la misma guía.
- React Three Rapier: https://github.com/pmndrs/react-three-rapier
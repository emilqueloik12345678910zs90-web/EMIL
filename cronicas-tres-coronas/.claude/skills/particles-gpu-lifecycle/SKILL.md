---
name: "particles-gpu-lifecycle"
description: "Partículas GPU para Three.js: Points, InstancedMesh y shaders personalizados; emisión, muerte, pooling, estelas y desvanecido para humo, lluvia, nieve, polvo y ambiente."
---

# Partículas GPU y ciclo de vida

Basada en las ideas de las skills de código abierto `particles-gpu` y `particles-lifecycle` (bbeierle12/skill-mcp-claude): elegir la técnica según la cantidad y gestionar nacimiento, vida y muerte sin generar basura.

## Elegir técnica
| Técnica | Cantidad | Uso |
|---|---|---|
| `Points` (point sprite) | 1k-100k | nieve, polvo, chispas, estrellas |
| `InstancedMesh` | 1k-100k | partículas con geometría 3D (escombros, hojas) |
| `ShaderMaterial` propio | 100k-1M | máximo control, animación en el vértex shader |
| Compute (WebGPU/TSL) | 1M+ | simulación en GPU (requiere WebGPU) |

## Points con shader
- Atributos por partícula: `position`, `aVelocity`, `aPhase`, `aSize`, `aColor`, `aBirth`.
- Vertex: `pos = position + aVelocity * age + 0.5 * gravity * age*age`; `gl_PointSize = aSize * (scale / -mvPosition.z)`.
- Fragment: `float d = length(gl_PointCoord - .5); alpha = smoothstep(.5, .0, d)`; color con rampa según `age/life`.
- `transparent: true`, `depthWrite: false`, `blending: THREE.AdditiveBlending` (fuego, chispas) o `NormalBlending` (humo, polvo).
- Anima con un uniforme `uTime`; así la CPU casi no trabaja (la edad se calcula en GPU).

## Ciclo de vida
- **Emisión**: continua (tasa por segundo con acumulador), ráfaga (burst) o por forma (cono, esfera, disco, línea).
- **Muerte**: `life <= 0`, fuera de límites, o colisión con suelo.
- **Pooling**: buffers de tamaño fijo con anillo (`head` circular). Para reaparecer, sobrescribe la ranura más antigua; sube solo el rango modificado con `addUpdateRange` + `needsUpdate`.
- **Desvanecido**: curvas de tamaño y opacidad por `t` (aparece rápido, se apaga suave).
- **Estelas (trails)**: cinta con historial de N posiciones por partícula/proyectil; ancho decreciente y opacidad decreciente.

## Patrones útiles
- Lluvia: líneas cortas verticales + salpicaduras al tocar el suelo.
- Nieve: Points lentos con deriva `sin(time + phase)`.
- Polvo de unidades: emisión por distancia recorrida, no por tiempo.
- Niebla de guerra/humo de batalla: sprites grandes de baja opacidad con rotación lenta.

## Rendimiento
- Una geometría y material por sistema; no crear sistemas por unidad, compartir uno global con rangos.
- Limitar `devicePixelRatio` a 2; reducir cantidad según FPS medido.
- Evitar `Object3D` por partícula; usar buffers tipados.
- `frustumCulled = false` en sistemas cuyo bounding box se desactualiza.

## Verificación
Probar emisión, muerte y reciclado durante 60 s sin crecimiento de memoria; comprobar que el orden de transparencia no parpadea; medir FPS en el peor caso.
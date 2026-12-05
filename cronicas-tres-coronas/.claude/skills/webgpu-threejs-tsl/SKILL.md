---
name: "webgpu-threejs-tsl"
description: "Guía para Three.js con WebGPU y TSL: renderer, node materials, shaders en JS, compute shaders en GPU, post-procesado, WGSL y pérdida de dispositivo. Úsala para shaders, partículas y efectos."
---

# WebGPU Three.js con TSL

TSL es una abstracción de shaders basada en nodos que permite escribir shaders de GPU en JavaScript en lugar de cadenas GLSL/WGSL. Basada en el skill de código abierto `dgreenheck/webgpu-claude-skill` (MIT).

## Inicio rápido

```javascript
import * as THREE from 'three/webgpu';
import { color, time, oscSine } from 'three/tsl';

const renderer = new THREE.WebGPURenderer();
await renderer.init();

const material = new THREE.MeshStandardNodeMaterial();
material.colorNode = color(0xff0000).mul(oscSine(time));
```

## Reglas clave

- Importar siempre desde `three/webgpu` y `three/tsl`. Requiere r171+ (mínimo estable para TSL) y una entrada propia de `three/webgpu` en el import map.
- Hacer `await renderer.init()` antes de `renderer.compute(...)`.
- Las propiedades del material se reemplazan por nodos: `material.colorNode`, `roughnessNode`, `metalnessNode`, `emissiveNode`, `opacityNode`, `normalNode`, `positionNode` (desplazamiento de vértices).
- TSL usa encadenamiento de métodos: `sin(time*2+offset)*0.5+0.5` se escribe `time.mul(2.0).add(offset).sin().mul(0.5).add(0.5)`.
- Funciones reutilizables con `Fn(([a = 1.0, b = 2.0]) => { return a.add(b); })`.
- r178+: `PI2` está obsoleto (usar `TWO_PI`); `transformedNormalView/World` pasan a `normalView/normalWorld`.

## Tipos y operadores

Tipos: `float`, `int`, `uint`, `bool`, `vec2/3/4`, `color(0xff0000)`, `mat2/3/4`, `uniform(valor)`, `texture`, `uv()`.
Operadores: `add, sub, mul, div, mod, negate, lessThan, greaterThan, equal, and, or, assign, addAssign`.
Swizzle: `v.xy`, `v.zyx`, `v.rgb`.
Matemática: `abs, sign, floor, ceil, fract, min, max, clamp, mix, step, smoothstep, sin, cos, pow, sqrt, length, distance, dot, cross, normalize, reflect`.

Nodos de geometría: `positionLocal/World/View`, `normalLocal/World/View`, `uv()`, `uv(1)`, `tangentLocal`, `vertexColor()`.
Nodos de cámara: `cameraPosition`, `cameraNear`, `cameraFar`, `cameraViewMatrix`, `cameraProjectionMatrix`, `screenUV`, `screenSize`.
Tiempo: `time`, `deltaTime`, `oscSine/oscSquare/oscTriangle/oscSawtooth(t)`.

Materiales: `MeshBasicNodeMaterial` (sin luz), `MeshStandardNodeMaterial` (PBR), `MeshPhysicalNodeMaterial` (clearcoatNode, transmissionNode, iridescenceNode, sheenNode), `MeshPhongNodeMaterial`, `MeshToonNodeMaterial`, `PointsNodeMaterial`, `LineBasicNodeMaterial`, `SpriteNodeMaterial`.

## Control de flujo

```javascript
If(cond, () => { /* si */ }).ElseIf(otra, () => {}).Else(() => {});
const r = select(cond, valorSi, valorNo);   // ternario
Loop(10, ({ i }) => { /* i = 0..9 */ });
Break(); Continue(); Discard(); // Discard solo en fragment
```

## Patrones comunes

```javascript
// Fresnel
const viewDir = cameraPosition.sub(positionWorld).normalize();
const fresnel = float(1).sub(normalWorld.dot(viewDir).saturate()).pow(3);
// UV animado
const animUV = uv().add(vec2(time.mul(0.1), 0));
// Hash de ruido
const noise = fract(position.dot(vec3(12.9898, 78.233, 45.543)).sin().mul(43758.5453));
// Disolver
If(hash(positionLocal.mul(50)).lessThan(threshold), () => Discard());
// Gradiente
const gradient = mix(colorA, colorB, positionLocal.y.mul(0.5).add(0.5));
```

## Compute shaders

```javascript
import { Fn, instancedArray, instanceIndex, vec3 } from 'three/tsl';

const count = 100000;
const positions = instancedArray(count, 'vec3');      // lectura/escritura
const tabla = attributeArray(data, 'float');           // solo lectura

const compute = Fn(() => {
  const pos = positions.element(instanceIndex);
  pos.x.addAssign(0.01);
})().compute(count);          // tamaño de workgroup: .compute(count, [64])

await renderer.init();
renderer.compute(compute);    // en cada frame o cuando haga falta
```

Built-ins: `instanceIndex`, `vertexIndex`, `drawIndex`, `globalId`, `localId`, `workgroupId`, `numWorkgroups`, `subgroupSize`.

### CRÍTICO: asignación en TSL vs reasignación de variables JS

TSL intercepta asignaciones a propiedades (`node.y = v`) y llamadas a métodos (`.assign()`), pero NO la reasignación de variables JavaScript.

- Mal: `let value = buf.element(i).toFloat(); If(c, () => { value = value.add(1); }); buf.element(i).assign(value);` (usa el nodo original).
- Bien (elegir una):
  1. `select(cond, valorSi, valorNo)` para valores condicionales.
  2. `element.assign(element.add(1))` directamente dentro de `If()`.
  3. `const value = ...toVar(); If(c, () => value.assign(value.add(1)));` para lógica compleja.

## Post-procesado

```javascript
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

// RenderPipeline reemplazó a PostProcessing en r183
const renderPipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
const colorOut = scenePass.getTextureNode('output');
renderPipeline.outputNode = colorOut.add(bloom(colorOut));
renderPipeline.render();   // en vez de renderer.render
```

Efectos integrados: bloom, blur, FXAA, DOF; efectos propios con `Fn()` y encadenamiento de efectos.

## Integración WGSL

Funciones WGSL propias con `wgslFn()` y enfoques híbridos TSL/WGSL. Preferir TSL salvo que se necesite WGSL a medida; medir rendimiento.

## Pérdida de dispositivo

```javascript
renderer.backend.device.lost.then((info) => {
  if (info.reason === 'unknown') { renderer.dispose(); initWebGPU(); }
});
renderer.backend.device.destroy(); // para probar
```

`'destroyed'` = intencional; `'unknown'` = inesperado (driver, timeout). Pedir un adaptador nuevo antes del nuevo dispositivo, guardar/restaurar el estado de la aplicación (no datos transitorios) y probar con `about:gpucrash` en Chrome.

## Límites del dispositivo

WebGPU usa mínimos por defecto salvo que se pidan más:

```javascript
const adapter = await navigator.gpu?.requestAdapter();
if (adapter.limits.maxBufferSize >= tamanoDeseado) {
  var renderer = new THREE.WebGPURenderer({ requiredLimits: {
    maxBufferSize: 1024*1024*1024,
    maxStorageBufferBindingSize: 1024*1024*512,
  }});
  await renderer.init();
}
```

Defectos: `maxBufferSize` 256 MiB, `maxStorageBufferBindingSize` 128 MiB, `maxStorageBuffersPerShaderStage` 8.

## Cuándo usar este skill

Configurar Three.js con WebGPU, materiales de shader con TSL, compute shaders, pipelines de post-procesado, migrar de GLSL a TSL, y efectos visuales (partículas, agua, terreno, etc.).

## Recursos

- TSL Wiki: https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language
- Docs TSL: https://threejs.org/docs/pages/TSL.html
- Ejemplos WebGPU: https://github.com/mrdoob/three.js/tree/master/examples (archivos `webgpu_*`)
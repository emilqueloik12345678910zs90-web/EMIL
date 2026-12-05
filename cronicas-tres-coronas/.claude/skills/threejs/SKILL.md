---
name: "threejs"
description: "Guía de Three.js (WebGL/WebGPU): escenas, cámaras, luces, materiales PBR, carga de modelos, animación, interacción, post-procesado, físicas (Rapier), VR/XR y rendimiento."
---

# Desarrollo con Three.js

Guía autocontenida para crear aplicaciones 3D de alto rendimiento con Three.js. Basada en el skill de código abierto `mrgoonie/claudekit-skills` (threejs, licencia MIT). Antes de entregar código, comprueba que la API coincide con la versión de Three.js instalada (las rutas de `addons` y algunas clases cambian entre versiones).

## Cuándo usarla

- Escenas, modelos, animaciones o visualizaciones 3D.
- Renderizado WebGL/WebGPU y programación gráfica.
- Experiencias interactivas (juegos, configuradores, visualización de datos).
- Controles de cámara, iluminación, materiales o shaders.
- Carga de recursos 3D (GLTF, FBX, OBJ) y texturas.
- Post-procesado (bloom, profundidad de campo, SSAO).
- Simulaciones físicas, VR/XR y audio espacial.
- Optimización de rendimiento (instancing, LOD, culling).

## Ruta de aprendizaje

1. Fundamentos: escena, cámara, renderer, bucle de animación, geometrías, materiales, luces.
2. Tareas comunes: carga de recursos, texturas, cámaras, luces, animaciones, matemáticas (vectores, matrices, cuaterniones, curvas), geometrías (incluida `BufferGeometry` personalizada) y materiales.
3. Interacción y efectos: raycasting, controles, post-procesado.
4. Render avanzado: materiales PBR y shaders propios, rendimiento, node materials (TSL).
5. Especializado: físicas, VR/XR, cargadores especiales (SVG, VRML), WebGPU, GLSL con `ShaderMaterial`.

## Patrón de inicio

```javascript
// 1. Escena, cámara y renderer
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 2. Objetos
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(),
  new THREE.MeshStandardMaterial({ color: 0x00ff00 })
);
scene.add(cube);

// 3. Luces
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 5, 5);
scene.add(light, new THREE.AmbientLight(0x404040));
camera.position.z = 3;

// 4. Bucle (preferir setAnimationLoop; es obligatorio para XR)
renderer.setAnimationLoop(() => {
  cube.rotation.x += 0.01;
  cube.rotation.y += 0.01;
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
```

## Carga de recursos

- GLTF/GLB es el formato recomendado: `GLTFLoader` (con `DRACOLoader` / `KTX2Loader` para geometría y texturas comprimidas). También FBXLoader, OBJLoader, TextureLoader, RGBELoader (HDR).
- Importaciones desde `three/addons/loaders/...`.
- Cargar siempre de forma asíncrona, mostrar progreso y liberar (`dispose()`) geometrías, materiales y texturas que ya no se usen.

## Luces y sombras

- Tipos: Ambient, Hemisphere, Directional, Point, Spot, RectArea. Máximo recomendable: 3-5 luces.
- Sombras: `renderer.shadowMap.enabled = true`, `light.castShadow = true`, `mesh.castShadow/receiveShadow`. Ajusta `light.shadow.mapSize` (1024 en lugar de 2048), limita el frustum de la cámara de sombra (`near`, `far`, `left`, `right`) y usa `PCFShadowMap` si hace falta más velocidad.
- Para iluminación realista usa un entorno HDR (`scene.environment`) con materiales PBR.

## Materiales

`MeshBasicMaterial` (sin luz), `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshStandardMaterial` (PBR, por defecto), `MeshPhysicalMaterial` (clearcoat, transmission, iridescence, sheen), `MeshToonMaterial`, `ShaderMaterial` / `RawShaderMaterial` (GLSL propio), y node materials con TSL para WebGPU. Comparte materiales entre mallas para ahorrar memoria.

## Animación

`AnimationMixer` + `AnimationClip` para animaciones de GLTF (`mixer.update(delta)` con `THREE.Clock`). Interpolación con `lerp`, `slerp` y curvas (`CatmullRomCurve3`).

## Interacción

Raycasting para seleccionar objetos: `raycaster.setFromCamera(pointerNDC, camera); raycaster.intersectObjects(scene.children, true)`. Controles en `three/addons/controls/`: `OrbitControls` (con `enableDamping`), `TransformControls`, `PointerLockControls`, `FirstPersonControls`.

## Post-procesado (WebGL)

`EffectComposer` + `RenderPass` + `UnrealBloomPass` / `BokehPass` / `SSAOPass` / `OutputPass`. Usa una resolución menor en los render targets de efectos costosos. En WebGPU se hace con TSL (`pass`, `bloom`).

## Físicas

Three.js no incluye motor físico. Opciones: Rapier (recomendado, Rust/WASM, también disponible como addon `RapierPhysics`), Jolt y Ammo (puerto de Bullet); cannon-es es una opción ligera en JavaScript.

```javascript
import { RapierPhysics } from 'three/addons/physics/RapierPhysics.js';
const physics = await RapierPhysics();
physics.addMesh(box, 1);   // masa > 0 = dinámico
physics.addMesh(ground);   // sin masa = estático
renderer.setAnimationLoop(() => { physics.step(); renderer.render(scene, camera); });
```

Para juegos, usa paso de tiempo fijo y sincroniza la posición/rotación de cada malla con su cuerpo rígido. Verifica la API exacta de la versión del addon antes de usar restricciones o colisionadores personalizados.

## VR / AR (WebXR)

```javascript
import { VRButton } from 'three/addons/webxr/VRButton.js';
renderer.xr.enabled = true;
document.body.appendChild(VRButton.createButton(renderer));
renderer.setAnimationLoop(() => renderer.render(scene, camera)); // no usar requestAnimationFrame
```

AR: `ARButton` con hit testing para colocar objetos. Controladores: `renderer.xr.getController(0/1)`.

## WebGPU y shaders

Para WebGPU: `import * as THREE from 'three/webgpu'` y `WebGPURenderer` (`await renderer.init()`), con shaders en TSL (`three/tsl`) y compute shaders. Para WebGL: `ShaderMaterial` con GLSL y uniforms (`uTime`, `uResolution`).

## Rendimiento

- **Instancing**: miles de copias con un solo draw call.

```javascript
const mesh = new THREE.InstancedMesh(geometry, material, 10000);
const m = new THREE.Matrix4();
for (let i = 0; i < 10000; i++) {
  m.compose(position, quaternion, scale);
  mesh.setMatrixAt(i, m);
  mesh.setColorAt(i, new THREE.Color(Math.random(), Math.random(), Math.random()));
}
mesh.instanceMatrix.needsUpdate = true;
```

- **LOD**: `THREE.LOD` con `addLevel(mesh, distancia)` y `lod.update(camera)` en el bucle.
- **Frustum culling**: automático; desactívalo con `object.frustumCulled = false` solo si hace falta (por ejemplo, partículas en GPU).
- **Geometría**: fusionar con `mergeGeometries` (BufferGeometryUtils) para reducir draw calls; simplificar con `SimplifyModifier`.
- **Texturas**: tamaños potencia de 2, compresión KTX2, mipmaps, `anisotropy` moderada, `dispose()` de las no usadas.
- **Materiales y geometrías compartidos**; evitar transparencias innecesarias.
- **Pool de objetos** para lo que se crea y destruye a menudo (balas, partículas).
- **Monitorización**: `renderer.info` (llamadas, triángulos, texturas), Stats.js, DevTools. Prueba siempre en los dispositivos objetivo, sobre todo móviles (limita `setPixelRatio` a 2 o menos).

## Buenas prácticas generales

- Limitar draw calls, polígonos y luces.
- Usar `setAnimationLoop` y `THREE.Clock` para animaciones independientes de los FPS.
- Liberar recursos (`dispose()`) al quitar objetos.
- Mantener los add-ons importados desde `three/addons/` (import map o bundler).

## Recursos

- Documentación: https://threejs.org/docs/
- Ejemplos: https://threejs.org/examples/
- Editor: https://threejs.org/editor/
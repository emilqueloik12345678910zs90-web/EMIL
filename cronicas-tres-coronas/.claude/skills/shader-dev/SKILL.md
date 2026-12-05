---
name: "shader-dev"
description: "Técnicas de shaders GLSL (compatibles con ShaderToy): ray marching, SDF, fluidos, partículas, ruido procedural, iluminación, post-procesado y adaptación a WebGL2."
---

# Shader Craft (shader-dev)

Guía unificada de 36 técnicas GLSL compatibles con ShaderToy. Basada en el skill de código abierto `MiniMax-AI/skills` (shader-dev, licencia MIT). Esta versión es autocontenida: resume el enrutado, las reglas de WebGL2 y las plantillas esenciales; el resto de técnicas se escriben a partir de este conocimiento.

## Cómo usarla

1. Mira la tabla de enrutado y elige la(s) técnica(s) que encajan con lo que pide el usuario.
2. Combina técnicas según la columna "Combinar con".
3. Al generar una página HTML independiente, aplica las reglas de adaptación a WebGL2.
4. Antes de entregar, revisa los errores de compilación frecuentes y el presupuesto de rendimiento.

## Tabla de enrutado de técnicas

| El usuario quiere crear... | Técnica principal | Combinar con |
|---|---|---|
| Objetos / escenas 3D desde matemáticas | ray-marching + sdf-3d | lighting-model, shadow-techniques |
| Formas 3D complejas (booleanas, mezclas) | csg-boolean-operations | sdf-3d, ray-marching |
| Patrones 3D infinitos repetidos | domain-repetition | sdf-3d, ray-marching |
| Formas orgánicas / deformadas | domain-warping | procedural-noise |
| Fluidos / humo / tinta | fluid-simulation | multipass-buffer |
| Partículas (fuego, chispas, nieve) | particle-system | procedural-noise, color-palette |
| Simulaciones físicas | simulation-physics | multipass-buffer |
| Juego de la vida / reacción-difusión | cellular-automata | multipass-buffer, color-palette |
| Océano / agua | water-ocean | atmospheric-scattering, lighting-model |
| Terreno / paisaje | terrain-rendering | atmospheric-scattering, procedural-noise |
| Nubes / niebla / fuego volumétrico | volumetric-rendering | procedural-noise, atmospheric-scattering |
| Cielo / atardecer / atmósfera | atmospheric-scattering | volumetric-rendering |
| Iluminación realista (PBR, Phong) | lighting-model | shadow-techniques, ambient-occlusion |
| Sombras (suaves / duras) | shadow-techniques | lighting-model |
| Oclusión ambiental | ambient-occlusion | lighting-model, normal-estimation |
| Path tracing / iluminación global | path-tracing-gi | analytic-ray-tracing, multipass-buffer |
| Intersecciones rayo-geometría exactas | analytic-ray-tracing | lighting-model |
| Mundos de voxéles (estilo Minecraft) | voxel-rendering | lighting-model, shadow-techniques |
| Ruido / texturas FBM | procedural-noise | domain-warping |
| Patrones 2D en mosaico | procedural-2d-pattern | polar-uv-manipulation |
| Voronoi / celdas | voronoi-cellular-noise | color-palette |
| Fractales (Mandelbrot, Julia, 3D) | fractal-rendering | color-palette, polar-uv-manipulation |
| Gradación de color / paletas | color-palette | — |
| Bloom / tone mapping / glitch | post-processing | multipass-buffer |
| Buffers multi-pasada ping-pong | multipass-buffer | — |
| Muestreo de texturas | texture-sampling | — |
| Cámara / transformaciones de matrices | matrix-transform | — |
| Normales de superficie | normal-estimation | — |
| Coordenadas polares / caleidoscopio | polar-uv-manipulation | procedural-2d-pattern |
| Formas 2D / UI con SDF | sdf-2d | color-palette |
| Audio / música procedural | sound-synthesis | — |
| Trucos y optimización de SDF | sdf-tricks | sdf-3d, ray-marching |
| Renderizado con antialiasing | anti-aliasing | sdf-2d, post-processing |
| Profundidad de campo / desenfoque de movimiento | camera-effects | post-processing, multipass-buffer |
| Mapeo de texturas avanzado / sin repetición | texture-mapping-advanced | terrain-rendering, texture-sampling |
| Errores de WebGL2 / depuración | webgl-pitfalls | — |

## Índice de técnicas

- Geometría y SDF: sdf-2d, sdf-3d, csg-boolean-operations (unión, resta, intersección con mezcla suave), domain-repetition, domain-warping, sdf-tricks.
- Rayos e iluminación: ray-marching, analytic-ray-tracing, path-tracing-gi, lighting-model (Phong, Blinn-Phong, PBR Cook-Torrance, toon), shadow-techniques, ambient-occlusion, normal-estimation.
- Simulación y física: fluid-simulation (Navier-Stokes), simulation-physics (resortes, tela, gravedad N-cuerpos, colisiones), particle-system, cellular-automata.
- Fenómenos naturales: water-ocean (olas Gerstner, FFT, cáusticas), terrain-rendering, atmospheric-scattering (Rayleigh/Mie, god rays), volumetric-rendering.
- Generación procedural: procedural-noise (valor, Perlin, Simplex, Worley, FBM), procedural-2d-pattern, voronoi-cellular-noise, fractal-rendering, color-palette (paletas coseno, HSL/HSV/Oklab).
- Postproceso e infraestructura: post-processing (bloom, ACES, Reinhard, viñeta, aberración cromática, glitch), multipass-buffer, texture-sampling, matrix-transform, polar-uv-manipulation, anti-aliasing (SSAA, AA analítico, TAA, FXAA), camera-effects, texture-mapping-advanced.
- Audio: sound-synthesis (osciladores, envolventes, filtros, FM).

## Plantilla esencial: ray marching con SDF

Idea: lanzar un rayo por píxel y avanzar con el valor de la SDF (sphere tracing). Rayo `P(t) = ro + t*rd`; paso `t += SDF(P)`; impacto si `SDF(P) < epsilon`; normal = gradiente de la SDF.

```glsl
// Coordenadas y rayo
vec2 uv = (2.0 * gl_FragCoord.xy - iResolution.xy) / iResolution.y;

mat3 setCamera(vec3 ro, vec3 ta, float cr) {
    vec3 cw = normalize(ta - ro);
    vec3 cp = vec3(sin(cr), cos(cr), 0.0);
    vec3 cu = normalize(cross(cw, cp));
    vec3 cv = cross(cu, cw);
    return mat3(cu, cv, cw);
}
// rd = setCamera(ro, ta, 0.0) * normalize(vec3(uv, 1.5));  // 1.0-3.0: mayor = FOV más estrecho

// Primitivas SDF
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) {
    vec3 d = abs(p) - b;
    return min(max(d.x, max(d.y, d.z)), 0.0) + length(max(d, 0.0));
}
float sdTorus(vec3 p, vec2 t) { return length(vec2(length(p.xz) - t.x, p.y)) - t.y; }

// Booleanas y mezcla suave
float opUnion(float a, float b)        { return min(a, b); }
float opSubtraction(float a, float b)  { return max(a, -b); }
float opIntersection(float a, float b) { return max(a, b); }
float smin(float a, float b, float k) {          // k: 0.1-0.5
    float h = max(k - abs(a - b), 0.0);
    return min(a, b) - h * h * 0.25 / k;
}

float map(vec3 p) {
    float d = sdSphere(p - vec3(0.0, 0.5, 0.0), 0.5);
    d = opUnion(d, p.y);                                            // suelo
    d = smin(d, sdBox(p - vec3(1.0, 0.3, 0.0), vec3(0.3)), 0.2);
    return d;
}

#define MAX_STEPS 128
#define MAX_DIST 100.0
#define SURF_DIST 0.001
float rayMarch(vec3 ro, vec3 rd) {
    float t = 0.0;
    for (int i = 0; i < MAX_STEPS; i++) {
        float d = map(ro + t * rd);
        if (d < SURF_DIST) return t;
        t += d;
        if (t > MAX_DIST) break;
    }
    return -1.0;
}

// Normal por tetraedro (4 evaluaciones, recomendada)
vec3 calcNormal(vec3 pos) {
    vec3 n = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        vec3 e = 0.5773 * (2.0 * vec3((((i+3)>>1)&1), ((i>>1)&1), (i&1)) - 1.0);
        n += e * map(pos + 0.001 * e);
    }
    return normalize(n);
}
```

Iluminación básica: `diff = clamp(dot(nor, lightDir), 0., 1.)`; especular Blinn con `halfDir = normalize(lightDir - rd)` y `pow(..., 8-64)`. Para volúmenes (nubes, fuego): paso fijo acumulando densidad y color de delante hacia atrás.

## Reglas de adaptación a WebGL2

Las técnicas usan estilo ShaderToy. En páginas HTML independientes:

- Contexto: `canvas.getContext("webgl2")`. Primera línea del shader: `#version 300 es`; el fragment añade `precision highp float;` y `out vec4 fragColor;`.
- Vertex: `attribute` → `in`, `varying` → `out`. Fragment: `varying` → `in`, `gl_FragColor` → `fragColor`, `texture2D()` → `texture()`.
- Usar `gl_FragCoord.xy` en lugar de `fragCoord` (error: `'fragCoord' : undeclared identifier`).
- Envolver `mainImage` en `void main() { mainImage(fragColor, gl_FragCoord.xy); }` (error: `Missing main()`).
- Declarar las funciones antes de usarlas (error: `no matching overloaded function found`).
- `#define` no admite llamadas a funciones: usar `const vec3 SUN_DIR = vec3(0.756, 0.378, -0.567);` (valor precalculado).
- Al extraer el shader de una etiqueta `<script>`, usar `.trim()` para que `#version` sea el primer carácter.
- Uniforms no usados pueden ser eliminados por el compilador y `getUniformLocation` devuelve `null`: usarlos siempre.
- Los índices de bucle no deben depender de macros `#define` en algunas versiones ES: usar constantes literales o uniforms.
- Funciones de terreno como `terrainM(vec2)` necesitan XZ: `terrainM(pos.xz + offset)`, no `terrainM(pos + offset)`.

## Configuración de la página HTML

- Canvas a pantalla completa con redimensionado automático; `body { margin: 0; overflow: hidden; background: #000; }`.
- Uniforms compatibles con ShaderToy: `iTime`, `iResolution`, `iMouse`, `iFrame`.
- Efectos multi-pasada (Buffer A/B): framebuffers WebGL2 con ping-pong (técnica multipass-buffer).

## Errores frecuentes

### Orden de declaración en JavaScript (TDZ, provoca pantalla blanca)
Declarar las variables `let`/`const` al principio del `<script>`, antes de cualquier función que las use: 1) variables de estado, 2) inicialización de canvas/GL, compilación de shaders y FBO, 3) funciones y eventos al final.

### Errores de compilación GLSL (autorrevisión)
- La llamada debe coincidir con la firma: si es `float fbm(vec3 p)`, no llamar `fbm(uv)` con un `vec2`.
- Palabras reservadas que no se pueden usar como nombre: `patch`, `cast`, `sample`, `filter`, `input`, `output`, `common`, `partition`, `active`.
- Tipado estricto: `vec3 x = 1.0` es ilegal, usar `vec3(1.0)`; no acceder a `.z` de un `vec2`.
- ESSL no permite el operador ternario con structs: usar `if`/`else`.
- Tabla de errores: `#version must be first` → espacios al inicio, usar `.trim()`; `function return is not matching` → tipo de retorno distinto del declarado.

### Presupuesto de rendimiento
- Bucle principal de ray marching: ≤ 128 pasos.
- Bucles internos de muestreo volumétrico / iluminación: ≤ 32 pasos.
- Octavas de FBM: ≤ 6.
- Iteraciones totales anidadas por píxel: ≤ 1000 (más congela el navegador).

## Recetas rápidas

- **Escena SDF fotorrealista**: sdf-3d + csg-boolean (smin cúbico/cuártico) → ray-marching + normal-estimation (tetraedro) → lighting-model (tres luces exteriores) + shadow-techniques (sombra suave mejorada) + ambient-occlusion → atmospheric-scattering (niebla por altura) → post-processing (ACES) + anti-aliasing (SSAA 2x) + viñeta.
- **Formas orgánicas**: sdf-3d con deformaciones (twist, bend) + csg-boolean (smin con gradiente) → procedural-noise (FBM con derivadas) + domain-warping → lighting-model (aproximación SSS con half-Lambert).
- **Paisaje procedural**: terrain-rendering + procedural-noise (FBM con erosión) → texture-mapping-advanced (biplanar + sin repetición) → atmospheric-scattering (Rayleigh/Mie + niebla) → water-ocean (Gerstner) + Fresnel.
- **Arte 2D estilizado**: sdf-2d + sdf-tricks (bordes por capas, vaciado) → color-palette (paletas coseno) + polar-uv-manipulation (caleidoscopio) → anti-aliasing (AA analítico de SDF) + post-processing (bloom, aberración cromática).

## Depuración visual

Sustituye temporalmente la salida para diagnosticar:

| Qué revisar | Código | Qué buscar |
|---|---|---|
| Normales | `col = nor * 0.5 + 0.5;` | Degradados suaves = correcto; bandas = epsilon demasiado grande |
| Pasos del ray march | `col = vec3(float(steps) / float(MAX_STEPS));` | Zonas rojas = cuello de botella |
| Profundidad | `col = vec3(t / MAX_DIST);` | Verifica distancias de impacto |
| UV | `col = vec3(uv, 0.0);` | Comprueba el mapeo de coordenadas |
| Campo SDF | `col = (d > 0.0 ? vec3(0.9,0.6,0.3) : vec3(0.4,0.7,0.85)) * (0.8 + 0.2*cos(150.0*d));` | Bandas y cruce por cero |
| Tablero UV | `col = vec3(mod(floor(uv.x*10.)+floor(uv.y*10.), 2.0));` | Distorsión y costuras |
| Solo iluminación | `col = vec3(shadow);` o `vec3(ao);` | Aísla sombras / AO |
| ID de material | `col = palette(matId / maxMatId);` | Verifica asignación de materiales |
// Agua del río Albo, el arroyo y el Lago Espejo: un material barato (una pasada, sin reflejos reales) con reflejo del
// cielo por Fresnel, ondas con dos normales animadas, brillo del sol y orilla transparente según la profundidad
// aproximada (atributo por vértice). Respeta la niebla de sky.ts.
import * as THREE from 'three';
import type { AguaCelda } from './celda';
import { hash2 } from './ruido';

/** Mapa de normales de ondas tileable (suma de senos con fases deterministas). */
function crearNormalOndas(): THREE.DataTexture {
  const n = 128;
  const alt = new Float32Array(n * n);
  const ondas: [number, number, number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const kx = Math.round((hash2(k, 1, 5) - 0.5) * 10);
    const kz = Math.round((hash2(k, 2, 5) - 0.5) * 10) || 1;
    ondas.push([kx, kz, hash2(k, 3, 5) * 6.283, 1 / Math.hypot(kx, kz)]);
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let h = 0;
      for (const [kx, kz, f, a] of ondas) h += a * Math.sin(((kx * x + kz * y) / n) * 6.283 + f);
      alt[y * n + x] = h;
    }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const hx = alt[y * n + ((x + 1) % n)]! - alt[y * n + ((x + n - 1) % n)]!;
      const hy = alt[((y + 1) % n) * n + x]! - alt[((y + n - 1) % n) * n + x]!;
      const v = new THREE.Vector3(-hx * 1.2, -hy * 1.2, 1).normalize();
      const k = (y * n + x) * 4;
      d[k] = (v.x * 0.5 + 0.5) * 255;
      d[k + 1] = (v.y * 0.5 + 0.5) * 255;
      d[k + 2] = (v.z * 0.5 + 0.5) * 255;
      d[k + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const vert = /* glsl */ `
attribute float aProf;
varying float vProf;
varying vec3 vMundo;
#include <common>
#include <fog_pars_vertex>
void main() {
	vProf = aProf;
	vec4 mundo = modelMatrix * vec4(position, 1.0);
	vMundo = mundo.xyz;
	vec4 mvPosition = viewMatrix * mundo;
	gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}`;

const frag = /* glsl */ `
uniform sampler2D uOndas;
uniform float uTiempo;
uniform vec3 uSolDir;
uniform vec3 uSolColor;
uniform vec3 uCenit;
uniform vec3 uHorizonte;
uniform vec3 uHondo;
uniform vec3 uSomero;
varying float vProf;
varying vec3 vMundo;
#include <common>
#include <fog_pars_fragment>
void main() {
	vec2 p = vMundo.xz;
	vec3 n1 = texture2D(uOndas, p * 0.045 + vec2(uTiempo * 0.012, uTiempo * 0.007)).xyz * 2.0 - 1.0;
	vec3 n2 = texture2D(uOndas, p * 0.11 * mat2(0.8, -0.6, 0.6, 0.8) - vec2(uTiempo * 0.018, -uTiempo * 0.011)).xyz * 2.0 - 1.0;
	vec3 n = normalize(vec3((n1.x + n2.x) * 0.5, 1.0, (n1.y + n2.y) * 0.5) * vec3(0.55, 1.0, 0.55));
	vec3 v = normalize(cameraPosition - vMundo);
	float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
	vec3 r = reflect(-v, n);
	vec3 cielo = mix(uHorizonte, uCenit, pow(clamp(r.y, 0.0, 1.0), 0.6));
	float prof = clamp(vProf / 2.5, 0.0, 1.0);
	vec3 cuerpo = mix(uSomero, uHondo, prof);
	vec3 c = mix(cuerpo, cielo, fres);
	float brillo = pow(max(dot(r, uSolDir), 0.0), 220.0) * 3.0 + pow(max(dot(r, uSolDir), 0.0), 18.0) * 0.12;
	c += uSolColor * brillo;
	// Orilla: transparente donde el agua es poco profunda; espuma suave en el borde.
	float alfa = smoothstep(0.0, 0.55, vProf) * (0.72 + 0.28 * fres);
	float espuma = (1.0 - smoothstep(0.03, 0.3, vProf)) * smoothstep(0.45, 0.8, n1.x * 0.5 + 0.5);
	c = mix(c, vec3(0.85, 0.88, 0.86), espuma * 0.45);
	alfa = max(alfa, espuma * 0.5 * step(0.0, vProf));
	gl_FragColor = vec4(c, alfa);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`;

export interface MaterialAgua {
  material: THREE.ShaderMaterial;
  actualizar(t: number, solDir: THREE.Vector3, solColor: THREE.Color, cenit: THREE.Color, horizonte: THREE.Color): void;
}

export function crearMaterialAgua(): MaterialAgua {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uOndas: { value: null },
      uTiempo: { value: 0 },
      uSolDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
      uSolColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uCenit: { value: new THREE.Color(0.25, 0.45, 0.75) },
      uHorizonte: { value: new THREE.Color(0.7, 0.8, 0.88) },
      uHondo: {
        value: new THREE.Color().setHex(0x1d3b45, THREE.SRGBColorSpace),
      },
      uSomero: {
        value: new THREE.Color().setHex(0x4f7a6c, THREE.SRGBColorSpace),
      },
    },
  ]);
  uniforms.uOndas!.value = crearNormalOndas();
  const material = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms,
    transparent: true,
    fog: true,
    depthWrite: false,
  });
  return {
    material,
    actualizar(t, solDir, solColor, cenit, horizonte) {
      uniforms.uTiempo!.value = t;
      (uniforms.uSolDir!.value as THREE.Vector3).copy(solDir);
      (uniforms.uSolColor!.value as THREE.Color).copy(solColor);
      (uniforms.uCenit!.value as THREE.Color).copy(cenit);
      (uniforms.uHorizonte!.value as THREE.Color).copy(horizonte);
    },
  };
}

export function crearMallaAgua(a: AguaCelda, material: THREE.Material): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.posiciones, 3));
  g.setAttribute('aProf', new THREE.BufferAttribute(a.profundidad, 1));
  g.setIndex(new THREE.BufferAttribute(a.indices, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.name = 'agua';
  m.renderOrder = 2;
  return m;
}

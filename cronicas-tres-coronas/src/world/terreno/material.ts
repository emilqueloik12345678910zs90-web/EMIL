// Material del suelo: UN programa para todas las celdas (MeshStandardMaterial + onBeforeCompile, así respeta luces,
// sombras y la niebla de sky.ts). Mezcla las 9 texturas de `SUELOS` (texture array) con un mapa de control por celda
// (2 texturas RGBA, musgo = el resto). Antirrepetición: cada capa se muestrea a dos escalas giradas y se mezclan con
// ruido; variación de color a gran escala; mezcla por «altura» de la textura; roca triplanar en pendientes.
import * as THREE from 'three';
import { SUELOS, type IdSuelo } from '../../core/catalogo-mundo';
import { TAM_CELDA } from '../../core/mundo';
import { hash2, valor2 } from './ruido';

/** Tamaño de cada textura (m por repetición), de `suelo/suelos.json` (respaldo). */
const METROS_DEFECTO: Record<IdSuelo, number> = {
  hierba: 4,
  tierra: 4,
  camino: 3,
  adoquin: 3,
  roca: 6,
  nieve: 6,
  ceniza: 4,
  arena: 4,
  musgo: 4,
};

/** Color de respaldo (sRGB) si una textura no existe, y color medio para lo lejano. */
export const COLOR_RESPALDO: Record<IdSuelo, number> = {
  hierba: 0x6d8a45,
  tierra: 0x7d6548,
  camino: 0x9a8566,
  adoquin: 0x8f8a80,
  roca: 0x6f6a64,
  nieve: 0xe8edf2,
  ceniza: 0x4a4544,
  arena: 0xb8a57e,
  musgo: 0x5a6e3a,
};

export interface TexturasSuelo {
  colores: THREE.DataArrayTexture;
  normales: THREE.DataArrayTexture;
  ruido: THREE.DataTexture;
  /** 1 / metros por capa. */
  escalas: number[];
  /** Color medio (lineal) de cada capa: para el horizonte y las celdas sin textura. */
  medios: THREE.Color[];
  /** Capas que vienen de un archivo real (las demás son color de respaldo). */
  reales: boolean[];
}

const LADO = 512;

/** Ruido tileable 256² (R: valor suave, G: otro valor, B/A: hash) para variar las texturas sin repetición. */
function crearRuido(): THREE.DataTexture {
  const n = 256;
  const d = new Uint8Array(n * n * 4);
  const periodo = (x: number, z: number, p: number, s: number): number => {
    // Ruido de valor periódico (tileable) con periodo p celdas.
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const tx = x - xi;
    const tz = z - zi;
    const sx = tx * tx * (3 - 2 * tx);
    const sz = tz * tz * (3 - 2 * tz);
    const h = (i: number, j: number): number => hash2(((i % p) + p) % p, ((j % p) + p) % p, s);
    const a = h(xi, zi);
    const b = h(xi + 1, zi);
    const c = h(xi, zi + 1);
    const e = h(xi + 1, zi + 1);
    return (a + (b - a) * sx) * (1 - sz) + (c + (e - c) * sx) * sz;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const v = y / n;
      const r =
        0.6 * periodo(u * 8, v * 8, 8, 3) + 0.3 * periodo(u * 16, v * 16, 16, 5) + 0.1 * periodo(u * 32, v * 32, 32, 7);
      const g =
        0.55 * periodo(u * 4, v * 4, 4, 11) +
        0.3 * periodo(u * 12, v * 12, 12, 13) +
        0.15 * periodo(u * 24, v * 24, 24, 17);
      const k = (y * n + x) * 4;
      d[k] = Math.round(r * 255);
      d[k + 1] = Math.round(g * 255);
      d[k + 2] = Math.round(hash2(x, y, 19) * 255);
      d[k + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

async function leerImagen(url: string): Promise<Uint8ClampedArray | null> {
  if (typeof document === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob());
    const lienzo = document.createElement('canvas');
    lienzo.width = LADO;
    lienzo.height = LADO;
    const g = lienzo.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(bmp, 0, 0, LADO, LADO);
    bmp.close();
    return g.getImageData(0, 0, LADO, LADO).data;
  } catch {
    return null;
  }
}

/**
 * Carga las 9 texturas de color y normal en dos texture arrays. Si falta alguna (o no hay DOM, en las pruebas), esa
 * capa queda con su color de respaldo y normal plana.
 */
export async function cargarTexturasSuelo(base: string | null): Promise<TexturasSuelo> {
  let metros: Partial<Record<IdSuelo, { metros: number }>> = {};
  if (base && typeof fetch !== 'undefined') {
    metros = await fetch(`${base}suelo/suelos.json`)
      .then((r) => (r.ok ? (r.json() as Promise<typeof metros>) : {}))
      .catch(() => ({}));
  }
  const capas = SUELOS.length;
  const col = new Uint8Array(LADO * LADO * 4 * capas);
  const nor = new Uint8Array(LADO * LADO * 4 * capas);
  const medios: THREE.Color[] = [];
  const reales: boolean[] = [];
  const imagenes = await Promise.all(
    SUELOS.map(async (s) =>
      base
        ? Promise.all([leerImagen(`${base}suelo/${s}_color.webp`), leerImagen(`${base}suelo/${s}_normal.webp`)])
        : [null, null],
    ),
  );
  SUELOS.forEach((s, k) => {
    const [c, n] = imagenes[k]!;
    const off = k * LADO * LADO * 4;
    const medio = new THREE.Color();
    if (c) {
      col.set(c, off);
      let r = 0;
      let g = 0;
      let b = 0;
      for (let p = 0; p < LADO * LADO * 4; p += 64) {
        r += c[p]!;
        g += c[p + 1]!;
        b += c[p + 2]!;
      }
      const cnt = (LADO * LADO * 4) / 64;
      medio.setRGB(r / cnt / 255, g / cnt / 255, b / cnt / 255, THREE.SRGBColorSpace);
    } else {
      // Respaldo: color liso con un grano de ruido para que no se vea de plástico.
      medio.setHex(COLOR_RESPALDO[s], THREE.SRGBColorSpace);
      const srgb = new THREE.Color(COLOR_RESPALDO[s]);
      for (let y = 0; y < LADO; y++)
        for (let x = 0; x < LADO; x++) {
          const v = 0.85 + 0.3 * valor2(x / 9, y / 9, k);
          const p = off + (y * LADO + x) * 4;
          col[p] = Math.min(255, srgb.r * 255 * v);
          col[p + 1] = Math.min(255, srgb.g * 255 * v);
          col[p + 2] = Math.min(255, srgb.b * 255 * v);
          col[p + 3] = 255;
        }
    }
    if (n) nor.set(n, off);
    else
      for (let p = 0; p < LADO * LADO; p++) {
        nor[off + p * 4] = 128;
        nor[off + p * 4 + 1] = 128;
        nor[off + p * 4 + 2] = 255;
        nor[off + p * 4 + 3] = 255;
      }
    medios.push(medio);
    reales.push(c !== null);
  });
  const arr = (data: Uint8Array, srgb: boolean): THREE.DataArrayTexture => {
    const t = new THREE.DataArrayTexture(data, LADO, LADO, capas);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    colores: arr(col, true),
    normales: arr(nor, false),
    ruido: crearRuido(),
    escalas: SUELOS.map((s) => 1 / (metros[s]?.metros ?? METROS_DEFECTO[s])),
    medios,
    reales,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Máscara de celdas cargadas (el horizonte y el Pico no se dibujan donde ya hay celda)

export interface MascaraCeldas {
  textura: THREE.DataTexture;
  /** (i0, j0, ancho, alto) en celdas. */
  origen: THREE.Vector4;
  fijar(i: number, j: number, cargada: boolean): void;
}

export function crearMascara(i0: number, j0: number, ancho: number, alto: number): MascaraCeldas {
  const data = new Uint8Array(ancho * alto);
  const textura = new THREE.DataTexture(data, ancho, alto, THREE.RedFormat, THREE.UnsignedByteType);
  textura.magFilter = textura.minFilter = THREE.NearestFilter;
  textura.needsUpdate = true;
  return {
    textura,
    origen: new THREE.Vector4(i0, j0, ancho, alto),
    fijar(i, j, cargada) {
      const c = i - i0;
      const f = j - j0;
      if (c < 0 || f < 0 || c >= ancho || f >= alto) return;
      data[f * ancho + c] = cargada ? 255 : 0;
      textura.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Material de las celdas

/** Niebla algo menor en lo alto (montañas del borde y Pico): las cumbres se leen como silueta. */
export function nieblaPorAltura(desde = 150, hasta = 520): string {
  return THREE.ShaderChunk.fog_fragment.replace(
    'gl_FragColor.rgb = mix(',
    `fogFactor *= mix(1.0, 0.55, smoothstep(${desde.toFixed(1)}, ${hasta.toFixed(1)}, vMundo.y));\n\tgl_FragColor.rgb = mix(`,
  );
}

const GLSL_CABECERA = /* glsl */ `
uniform highp sampler2DArray uColores;
uniform highp sampler2DArray uNormales;
uniform sampler2D uRuido;
uniform sampler2D uControlA;
uniform sampler2D uControlB;
uniform vec4 uCelda;
uniform float uEscala[9];
varying vec3 vMundo;
varying vec3 vNorMundo;
`;

const GLSL_MEZCLA = /* glsl */ `
	vec3 sueloNormal = vec3(0.0, 0.0, 1.0);
	{
		vec2 xz = vMundo.xz;
		vec2 cuv = ((xz - uCelda.xy) / uCelda.z * uCelda.w + 0.5) / (uCelda.w + 1.0);
		vec4 wa = texture2D(uControlA, cuv);
		vec4 wb = texture2D(uControlB, cuv);
		float pesos[9];
		pesos[0] = wa.x; pesos[1] = wa.y; pesos[2] = wa.z; pesos[3] = wa.w;
		pesos[4] = wb.x; pesos[5] = wb.y; pesos[6] = wb.z; pesos[7] = wb.w;
		pesos[8] = max(0.0, 1.0 - dot(wa, vec4(1.0)) - dot(wb, vec4(1.0)));
		float rMacro = texture2D(uRuido, xz * 0.0061).r;
		float rMezcla = texture2D(uRuido, xz * 0.023 + 0.41).g;
		float tMezcla = smoothstep(0.28, 0.72, rMezcla);
		vec2 dX = dFdx(xz);
		vec2 dY = dFdy(xz);
		const mat2 GIRO = mat2(0.8, -0.6, 0.6, 0.8);
		vec3 nW = normalize(vNorMundo);
		vec3 bt = pow(abs(nW), vec3(4.0));
		bt /= (bt.x + bt.y + bt.z);
		vec3 acum = vec3(0.0);
		vec3 acumN = vec3(0.0);
		float suma = 0.0;
		for (int k = 0; k < 9; k++) {
			float w = pesos[k];
			if (w < 0.015) continue;
			float e = uEscala[k];
			float capa = float(k);
			vec2 uv = xz * e;
			vec2 uv2 = GIRO * xz * (e * 0.41) + vec2(0.37, 0.71);
			vec3 c;
			vec3 nm;
			if (k == 4 && bt.y < 0.85) {
				// Roca triplanar en laderas: sin texturas estiradas.
				vec2 uvX = vMundo.zy * e;
				vec2 uvZ = vMundo.xy * e;
				c = textureGrad(uColores, vec3(uv, capa), dX * e, dY * e).rgb * bt.y
					+ textureGrad(uColores, vec3(uvX, capa), dFdx(vMundo.zy) * e, dFdy(vMundo.zy) * e).rgb * bt.x
					+ textureGrad(uColores, vec3(uvZ, capa), dFdx(vMundo.xy) * e, dFdy(vMundo.xy) * e).rgb * bt.z;
				nm = textureGrad(uNormales, vec3(uv, capa), dX * e, dY * e).xyz * 2.0 - 1.0;
				nm.xy *= bt.y;
			} else {
				vec3 c1 = textureGrad(uColores, vec3(uv, capa), dX * e, dY * e).rgb;
				vec3 c2 = textureGrad(uColores, vec3(uv2, capa), GIRO * dX * (e * 0.41), GIRO * dY * (e * 0.41)).rgb;
				c = mix(c1, c2, tMezcla);
				nm = textureGrad(uNormales, vec3(uv, capa), dX * e, dY * e).xyz * 2.0 - 1.0;
			}
			// Mezcla por «altura»: las partes claras (piedras, matas) asoman antes en los bordes entre capas.
			float alto = dot(c, vec3(0.299, 0.587, 0.114));
			float wh = w * w * (0.35 + alto * 1.6);
			acum += c * wh;
			acumN += nm * wh;
			suma += wh;
		}
		vec3 colorSuelo = suma > 0.0 ? acum / suma : vec3(0.3, 0.35, 0.2);
		sueloNormal = suma > 0.0 ? acumN / suma : vec3(0.0, 0.0, 1.0);
		// Variación de color a gran escala (manchas más secas y más verdes).
		colorSuelo *= mix(0.8, 1.14, rMacro);
		// Tono a muy gran escala (~250 m): praderas más secas y más verdes.
		float rTono = texture2D(uRuido, xz * 0.0013 + 0.17).g;
		colorSuelo *= mix(vec3(1.0, 0.97, 0.9), vec3(0.93, 1.03, 0.97), smoothstep(0.3, 0.7, rTono));
		colorSuelo = mix(colorSuelo, colorSuelo * vec3(1.06, 1.02, 0.86), smoothstep(0.55, 0.85, rMezcla) * 0.5);
		diffuseColor.rgb *= colorSuelo;
	}
`;

const GLSL_NORMAL = /* glsl */ `
	{
		vec3 nW = normalize(vNorMundo);
		vec3 T = normalize(vec3(1.0, 0.0, 0.0) - nW * nW.x);
		vec3 B = normalize(cross(T, nW));
		vec3 nm = sueloNormal;
		nm.xy *= 0.9;
		vec3 pW = normalize(T * nm.x - B * nm.y + nW * max(nm.z, 0.2));
		normal = normalize((viewMatrix * vec4(pW, 0.0)).xyz);
	}
`;

/** Material de una celda: mismo programa para todas (los uniformes de control y celda son propios). */
export function crearMaterialCelda(
  tex: TexturasSuelo,
  controlA: THREE.Texture,
  controlB: THREE.Texture,
  x0: number,
  z0: number,
  m: number,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.93,
    metalness: 0,
  });
  const uniformes = {
    uColores: { value: tex.colores },
    uNormales: { value: tex.normales },
    uRuido: { value: tex.ruido },
    uControlA: { value: controlA },
    uControlB: { value: controlB },
    uCelda: { value: new THREE.Vector4(x0, z0, TAM_CELDA, m) },
    uEscala: { value: tex.escalas },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformes);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nvarying vec3 vNorMundo;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n\tvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvNorMundo = normalize(mat3(modelMatrix) * objectNormal);',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_CABECERA}`)
      .replace('#include <map_fragment>', GLSL_MEZCLA)
      .replace('#include <normal_fragment_maps>', GLSL_NORMAL)
      .replace('#include <fog_fragment>', nieblaPorAltura());
  };
  mat.customProgramCacheKey = () => 'terreno-celda-v3';
  mat.userData.uniformes = uniformes;
  return mat;
}

/** Texturas de control de una celda (RGBA8, filtro lineal, borde compartido con las vecinas). */
export function crearTexturaControl(datos: Uint8Array, m: number): THREE.DataTexture {
  const t = new THREE.DataTexture(datos, m + 1, m + 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------------------------------------------
// Material lejano (horizonte y Pico): colores de vértice + hueco donde hay celdas cargadas

export interface OpcionesLejano {
  mascara: MascaraCeldas;
  /** Hueco circular (x, z, radio): el horizonte no se dibuja donde está la malla propia del Pico. */
  hueco?: THREE.Vector3;
  emissiveMap?: THREE.Texture;
  /** Niebla menor en lo alto (por defecto true; el Pico usa `aplicarNieblaPico` de sky.ts). */
  nieblaAltura?: boolean;
}

export function crearMaterialLejano(o: OpcionesLejano): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0,
    ...(o.emissiveMap ? { emissive: new THREE.Color(0x000000), emissiveMap: o.emissiveMap } : {}),
  });
  const uniformes = {
    uMascara: { value: o.mascara.textura },
    uMascaraOrigen: { value: o.mascara.origen },
    uHueco: { value: o.hueco ?? new THREE.Vector3(0, 0, 0) },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformes);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n\tvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uMascara;\nuniform vec4 uMascaraOrigen;\nuniform vec3 uHueco;\nvarying vec3 vMundo;',
      )
      .replace(
        'void main() {',
        `void main() {
	{
		vec2 cm = floor(vMundo.xz / ${TAM_CELDA.toFixed(1)}) - uMascaraOrigen.xy;
		if (cm.x >= 0.0 && cm.y >= 0.0 && cm.x < uMascaraOrigen.z && cm.y < uMascaraOrigen.w) {
			if (texelFetch(uMascara, ivec2(cm), 0).r > 0.5) discard;
		}
		if (uHueco.z > 0.0 && distance(vMundo.xz, uHueco.xy) < uHueco.z) discard;
	}`,
      );
    if (o.nieblaAltura !== false)
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', nieblaPorAltura());
  };
  mat.customProgramCacheKey = () =>
    `terreno-lejano-v2${o.emissiveMap ? '-e' : ''}${o.nieblaAltura === false ? '-p' : ''}`;
  return mat;
}

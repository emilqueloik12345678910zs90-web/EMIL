// Mallas de terreno (three) a partir de los datos puros: celda con faldones (sin grietas entre niveles distintos),
// horizonte de todo el mapa y el Pico Ceniciento con su mapa emisivo de lava.
import * as THREE from 'three';
import type { IdBioma } from '../../core/mundo';
import { PICO_CENICIENTO } from '../../content/mundo';
import type { ConsultaTerreno } from './alturas';
import { CAPA, NUM_CAPAS, pesosBioma, type DatosCelda } from './celda';
import { crestas, hash2, suave, valor2 } from './ruido';

/** Profundidad de los faldones (m): tapan cualquier rendija con la vecina de otro nivel o con el horizonte. */
const FALDON: Record<DatosCelda['nivel'], number> = { detalle: 3, lejos: 24 };

/** Malla de una celda: (n+1)² vértices + faldón en los 4 bordes. Misma diagonal que el heightfield de Rapier. */
export function geometriaCelda(d: DatosCelda): THREE.BufferGeometry {
  const n = d.n;
  const w = n + 1;
  const nPrin = w * w;
  const nFald = 4 * w;
  const pos = new Float32Array((nPrin + nFald) * 3);
  const nor = new Float32Array((nPrin + nFald) * 3);
  for (let f = 0; f < w; f++)
    for (let c = 0; c < w; c++) {
      const k = f * w + c;
      pos[k * 3] = c * d.paso;
      pos[k * 3 + 1] = d.alturas[k]!;
      pos[k * 3 + 2] = f * d.paso;
    }
  nor.set(d.normales);
  const idx: number[] = [];
  for (let f = 0; f < n; f++)
    for (let c = 0; c < n; c++) {
      const a = f * w + c;
      const b = a + 1;
      const cc = a + w;
      const dd = cc + 1;
      idx.push(a, cc, b, b, cc, dd);
    }
  // Faldones: borde norte (f=0), sur (f=n), oeste (c=0), este (c=n).
  const bordes: number[][] = [
    Array.from({ length: w }, (_, c) => c),
    Array.from({ length: w }, (_, c) => n * w + c),
    Array.from({ length: w }, (_, f) => f * w),
    Array.from({ length: w }, (_, f) => f * w + n),
  ];
  let v = nPrin;
  const prof = FALDON[d.nivel];
  for (const borde of bordes) {
    const inicio = v;
    for (const k of borde) {
      pos[v * 3] = pos[k * 3]!;
      pos[v * 3 + 1] = pos[k * 3 + 1]! - prof;
      pos[v * 3 + 2] = pos[k * 3 + 2]!;
      nor[v * 3] = nor[k * 3]!;
      nor[v * 3 + 1] = nor[k * 3 + 1]!;
      nor[v * 3 + 2] = nor[k * 3 + 2]!;
      v++;
    }
    for (let q = 0; q < borde.length - 1; q++) {
      const a = borde[q]!;
      const b = borde[q + 1]!;
      const a2 = inicio + q;
      const b2 = inicio + q + 1;
      // Las dos caras (se ve desde los dos lados según el vecino).
      idx.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(v > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// Horizonte

/** Dominio del horizonte (m): todo el mapa con las montañas del borde y algo más. */
export const DOMINIO_HORIZONTE = {
  xMin: -2400,
  xMax: 2900,
  zMin: -2450,
  zMax: 2150,
  paso: 50,
} as const;

const COPA: Partial<Record<IdBioma, number>> = {
  bosque: 0x34502a,
  taiga: 0x2f4630,
  bosqueAntiguo: 0x3c5a34,
  nieve: 0x8c9aa0,
};

/** Color de vértice lejano: mezcla de los colores medios de las capas según el bioma y la pendiente. */
export function colorLejano(
  consulta: ConsultaTerreno,
  medios: readonly THREE.Color[],
  x: number,
  z: number,
  h: number,
  ny: number,
  out: THREE.Color,
  tmp: Float32Array,
): THREE.Color {
  const b = consulta.bioma(x, z);
  pesosBioma(b, x, z, h, consulta.semilla, tmp);
  const roca = suave(0.13, 0.32, 1 - ny);
  let s = 0;
  for (let k = 0; k < NUM_CAPAS; k++) {
    if (k !== CAPA.roca) tmp[k]! *= 1 - roca;
    s += tmp[k]!;
  }
  tmp[CAPA.roca] = tmp[CAPA.roca]! + roca * 1.5;
  s += roca * 1.5;
  out.setRGB(0, 0, 0);
  for (let k = 0; k < NUM_CAPAS; k++) {
    const m = medios[k]!;
    const wk = tmp[k]! / (s || 1);
    out.r += m.r * wk;
    out.g += m.g * wk;
    out.b += m.b * wk;
  }
  // Masas de árboles vistas de lejos: copas oscuras con manchas.
  const copa = COPA[b];
  if (copa !== undefined) {
    const t = (0.55 + 0.35 * valor2(x / 60, z / 60, consulta.semilla + 5)) * (1 - roca);
    const c = new THREE.Color().setHex(copa, THREE.SRGBColorSpace);
    out.lerp(c, t);
  } else if (b === 'prado') {
    const t = suave(0.62, 0.8, valor2(x / 190 + 11.3, z / 190 - 4.1, 0)) * 0.5;
    out.lerp(new THREE.Color().setHex(0x3a5a2e, THREE.SRGBColorSpace), t);
  }
  out.multiplyScalar(0.92 + 0.16 * valor2(x / 37, z / 37, consulta.semilla + 9));
  return out;
}

export function geometriaHorizonte(consulta: ConsultaTerreno, medios: readonly THREE.Color[]): THREE.BufferGeometry {
  const D = DOMINIO_HORIZONTE;
  const nx = Math.round((D.xMax - D.xMin) / D.paso);
  const nz = Math.round((D.zMax - D.zMin) / D.paso);
  const wx = nx + 1;
  const wz = nz + 1;
  const ext = new Float32Array((wx + 2) * (wz + 2));
  for (let f = 0; f < wz + 2; f++)
    for (let c = 0; c < wx + 2; c++)
      ext[f * (wx + 2) + c] = consulta.altura(D.xMin + (c - 1) * D.paso, D.zMin + (f - 1) * D.paso);
  const pos = new Float32Array(wx * wz * 3);
  const nor = new Float32Array(wx * wz * 3);
  const col = new Float32Array(wx * wz * 3);
  const c3 = new THREE.Color();
  const tmp = new Float32Array(NUM_CAPAS);
  for (let f = 0; f < wz; f++)
    for (let c = 0; c < wx; c++) {
      const k = f * wx + c;
      const e = (f + 1) * (wx + 2) + c + 1;
      const x = D.xMin + c * D.paso;
      const z = D.zMin + f * D.paso;
      const h = ext[e]!;
      pos.set([x, h, z], k * 3);
      const gx = ext[e - 1]! - ext[e + 1]!;
      const gz = ext[e - (wx + 2)]! - ext[e + (wx + 2)]!;
      const l = Math.hypot(gx, 2 * D.paso, gz);
      nor.set([gx / l, (2 * D.paso) / l, gz / l], k * 3);
      colorLejano(consulta, medios, x, z, h, (2 * D.paso) / l, c3, tmp);
      col.set([c3.r, c3.g, c3.b], k * 3);
    }
  const idx = new Uint32Array(nx * nz * 6);
  let q = 0;
  for (let f = 0; f < nz; f++)
    for (let c = 0; c < nx; c++) {
      const a = f * wx + c;
      idx.set([a, a + wx, a + 1, a + 1, a + wx, a + wx + 1], q);
      q += 6;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// Pico Ceniciento

/** Radio de la malla propia del Pico (m); el horizonte deja un hueco de este radio. */
export const RADIO_PICO = 640;
const ANILLOS = 60;
const SECTORES = 160;

/** Lava 0..1 en coordenadas polares del Pico (r en m, th en radianes): cráter, borde y ríos que bajan. */
export function lavaPico(r: number, th: number): number {
  const P = PICO_CENICIENTO;
  const cr = P.crater.radio;
  let v = 0;
  // Fondo del cráter (lago de lava con costra).
  if (r < cr * 0.9)
    v = Math.max(v, 0.55 + 0.45 * suave(0.35, 0.75, valor2(Math.cos(th) * r * 0.12, Math.sin(th) * r * 0.12, 77)));
  // Grietas brillantes en el labio del cráter.
  v = Math.max(v, (1 - suave(0, 12, Math.abs(r - cr * 0.95))) * 0.6);
  // Ríos de lava: 7 lenguas que bajan serpenteando desde el borde, cada vez más finas.
  for (let k = 0; k < 7; k++) {
    const base = hash2(k, 3, 91) * Math.PI * 2;
    const largo = 140 + 160 * hash2(k, 4, 91);
    if (r < cr * 0.9 || r > largo) continue;
    const centro = base + 0.18 * Math.sin(r / 37 + k) + 0.08 * Math.sin(r / 13 + k * 2);
    let dth = Math.abs(th - centro);
    dth = Math.min(dth, Math.PI * 2 - dth);
    const ancho = (6 + 4 * (1 - r / largo)) / r;
    const t = (1 - suave(ancho * 0.4, ancho, dth)) * (1 - suave(largo * 0.6, largo, r));
    v = Math.max(v, t * (0.75 + 0.25 * crestas(r / 20, k * 3, 13, 2)));
  }
  return Math.min(1, v);
}

export function geometriaPico(consulta: ConsultaTerreno, medios?: readonly THREE.Color[]): THREE.BufferGeometry {
  const P = PICO_CENICIENTO;
  const w = SECTORES + 1;
  const filas = ANILLOS + 1;
  const total = w * filas + w; // + faldón exterior
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  // Los mismos tonos que las texturas de roca y ceniza de las celdas cercanas (sin salto de color al cambiar de malla).
  const roca =
    medios?.[CAPA.roca]?.clone().multiplyScalar(0.62) ?? new THREE.Color().setHex(0x3b3234, THREE.SRGBColorSpace);
  const ceniza = medios?.[CAPA.ceniza]?.clone() ?? new THREE.Color().setHex(0x6b625c, THREE.SRGBColorSpace);
  const quemado = new THREE.Color().setHex(0x2a2224, THREE.SRGBColorSpace);
  const c3 = new THREE.Color();
  const cl = new THREE.Color();
  const tmp = new Float32Array(NUM_CAPAS);
  const radio = (k: number): number => RADIO_PICO * Math.pow(k / ANILLOS, 1.7) + (k > 0 ? 0.5 : 0);
  for (let k = 0; k < filas; k++) {
    const r = radio(k);
    for (let s = 0; s < w; s++) {
      const th = (s / SECTORES) * Math.PI * 2;
      const x = P.x + Math.cos(th) * r;
      const z = P.z + Math.sin(th) * r;
      const v = k * w + s;
      const h = consulta.altura(x, z);
      pos.set([x, h, z], v * 3);
      const e = Math.max(1, r * 0.02);
      const gx = consulta.altura(x - e, z) - consulta.altura(x + e, z);
      const gz = consulta.altura(x, z - e) - consulta.altura(x, z + e);
      const l = Math.hypot(gx, 2 * e, gz);
      nor.set([gx / l, (2 * e) / l, gz / l], v * 3);
      // Roca oscura arriba, ceniza clara en la falda, vetas quemadas.
      const vena = suave(0.55, 0.8, crestas(Math.cos(th) * 9 + r / 90, Math.sin(th) * 9, 17, 2));
      c3.copy(roca)
        .lerp(ceniza, suave(200, 420, r) * 0.6)
        .lerp(quemado, vena * 0.6);
      c3.multiplyScalar(0.9 + 0.2 * valor2(x / 41, z / 41, 23));
      // En la falda, el mismo color que el horizonte (sin borde visible entre las dos mallas).
      if (medios && r > 330)
        c3.lerp(colorLejano(consulta, medios, x, z, h, (2 * e) / l, cl, tmp), suave(330, RADIO_PICO * 0.92, r));
      col.set([c3.r, c3.g, c3.b], v * 3);
      uv.set([s / SECTORES, r / RADIO_PICO], v * 2);
    }
  }
  // Faldón exterior (cuelga 30 m) para que no haya rendija con el horizonte.
  for (let s = 0; s < w; s++) {
    const src = ANILLOS * w + s;
    const v = filas * w + s;
    pos.set([pos[src * 3]!, pos[src * 3 + 1]! - 30, pos[src * 3 + 2]!], v * 3);
    nor.set([nor[src * 3]!, nor[src * 3 + 1]!, nor[src * 3 + 2]!], v * 3);
    col.set([col[src * 3]!, col[src * 3 + 1]!, col[src * 3 + 2]!], v * 3);
    uv.set([uv[src * 2]!, 1], v * 2);
  }
  const idx: number[] = [];
  for (let k = 0; k < filas; k++)
    for (let s = 0; s < SECTORES; s++) {
      const a = k * w + s;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  return g;
}

/** emissiveMap procedural del Pico (u = ángulo, v = radio / RADIO_PICO): blanco solo en cráter y ríos de lava. */
export function mapaLavaPico(): THREE.DataTexture {
  const W = 1024;
  const H = 256;
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    // v lineal en radio, pero la lava solo llega a ~300 m: se concentra la resolución en la cumbre.
    const r = (y / (H - 1)) * RADIO_PICO;
    for (let x = 0; x < W; x++) {
      const th = (x / (W - 1)) * Math.PI * 2;
      const l = r > 330 ? 0 : lavaPico(r, th);
      const k = (y * W + x) * 4;
      // Núcleo amarillento y bordes rojos: el color lo pone `emissive` (pico.color); aquí solo la intensidad.
      const v = Math.round(255 * l);
      d[k] = v;
      d[k + 1] = Math.round(v * (0.55 + 0.45 * l));
      d[k + 2] = Math.round(v * 0.5 * l);
      d[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

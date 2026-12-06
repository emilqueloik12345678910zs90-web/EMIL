// Hierba cercana: matas de briznas (24 triángulos) en una sola InstancedMesh alrededor de la cámara, por baldosas de
// 8 m deterministas (se recalculan solo las baldosas nuevas al moverse). Mecida por el viento y encogida suavemente en
// el borde del radio (sin línea de corte). Solo donde el control del suelo dice hierba y fuera de firmes y edificios.
import * as THREE from 'three';
import type { QualityLevel } from '../../core/events';
import { hash3, valor2 } from './ruido';

/** Radio (m) y densidad (matas por m²) por calidad. */
export const HIERBA: Record<QualityLevel, { radio: number; densidad: number }> = {
  low: { radio: 16, densidad: 0.9 },
  med: { radio: 24, densidad: 1.6 },
  high: { radio: 34, densidad: 2.2 },
};

const BALDOSA = 8;

/** Lo que la hierba necesita saber del suelo en (x, z); null = no hay celda con detalle cargada. */
export interface MuestraHierba {
  y: number;
  /** 0..1: peso de hierba (o musgo) del suelo. */
  hierba: number;
  /** Color (lineal) de la brizna en ese bioma. */
  color: THREE.Color;
}

function geometriaMata(): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const BRIZNAS = 9;
  for (let b = 0; b < BRIZNAS; b++) {
    const a = (b / BRIZNAS) * Math.PI * 2 + hash3(b, 1, 0, 7) * 0.8;
    const r = 0.04 + 0.24 * hash3(b, 2, 0, 7);
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const alto = 0.2 + 0.3 * hash3(b, 3, 0, 7);
    const ancho = 0.022 + 0.018 * hash3(b, 4, 0, 7);
    const giro = a + Math.PI / 2 + (hash3(b, 5, 0, 7) - 0.5);
    const tx = Math.cos(giro) * ancho;
    const tz = Math.sin(giro) * ancho;
    // Se inclinan hacia fuera.
    const ix = Math.cos(a) * alto * 0.35;
    const iz = Math.sin(a) * alto * 0.35;
    const base = pos.length / 3;
    const pts: [number, number, number, number][] = [
      [bx - tx, 0, bz - tz, 0],
      [bx + tx, 0, bz + tz, 0],
      [bx - tx * 0.6 + ix * 0.4, alto * 0.55, bz - tz * 0.6 + iz * 0.4, 0.55],
      [bx + tx * 0.6 + ix * 0.4, alto * 0.55, bz + tz * 0.6 + iz * 0.4, 0.55],
      [bx + ix, alto, bz + iz, 1],
    ];
    for (const [x, y, z, t] of pts) {
      pos.push(x, y, z);
      // Normales casi hacia arriba: iluminación suave como la del suelo (sin briznas negras a contraluz).
      nor.push(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3);
      const c = 0.62 + 0.38 * t;
      col.push(c, c, c);
    }
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3, base + 2, base + 4, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Normales recalculadas solo para la orientación; se vuelven a inclinar hacia arriba.
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const v = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i));
    v.y = Math.abs(v.y) + 1.6;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export interface Hierba {
  readonly malla: THREE.InstancedMesh;
  calidad: QualityLevel;
  /** Recoloca la hierba alrededor de (cx, cz); `muestra` lee el suelo. Devuelve true si cambió algo. */
  actualizar(
    cx: number,
    cz: number,
    muestra: (x: number, z: number) => MuestraHierba | null,
    fx?: number,
    fz?: number,
  ): boolean;
  /** Olvida las baldosas guardadas (al cambiar celdas cargadas o la calidad). */
  invalidar(x0?: number, z0?: number, x1?: number, z1?: number): void;
  tiempo(t: number): void;
  dispose(): void;
}

export function crearHierba(semilla: number): Hierba {
  const MAX = 9000;
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const uTiempo = { value: 0 };
  const uRadio = { value: HIERBA.med.radio };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = uTiempo;
    sh.uniforms.uRadio = uRadio;
    // Sin voltear la normal en la cara de atrás: la brizna se ilumina igual por los dos lados.
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n\tnormal = normalize(vNormal);',
    );
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTiempo;\nuniform float uRadio;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
	{
		vec4 raizH = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
		float dh = distance(raizH.xz, cameraPosition.xz);
		transformed *= 1.0 - smoothstep(uRadio * 0.62, uRadio, dh);
		float fase = raizH.x * 0.21 + raizH.z * 0.17;
		float viento = sin(uTiempo * 1.6 + fase) * 0.6 + sin(uTiempo * 2.7 + fase * 1.7) * 0.25;
		float k = transformed.y * transformed.y;
		transformed.x += viento * 0.22 * k;
		transformed.z += viento * 0.12 * k;
	}`,
      );
  };
  mat.customProgramCacheKey = () => 'terreno-hierba-v2';
  const malla = new THREE.InstancedMesh(geometriaMata(), mat, MAX);
  malla.name = 'hierba';
  malla.count = 0;
  malla.frustumCulled = false;
  malla.castShadow = false;
  malla.receiveShadow = true;
  malla.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);

  type Baldosa = { m: Float32Array; c: Float32Array; n: number };
  const cache = new Map<string, Baldosa>();
  let actual = '';
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const ARRIBA = new THREE.Vector3(0, 1, 0);

  const baldosa = (
    bi: number,
    bj: number,
    muestra: (x: number, z: number) => MuestraHierba | null,
    densidad: number,
  ): Baldosa | null => {
    const clave = `${bi},${bj}`;
    const c = cache.get(clave);
    if (c) return c;
    const n = Math.round(BALDOSA * BALDOSA * densidad);
    const m = new Float32Array(n * 16);
    const col = new Float32Array(n * 3);
    let k = 0;
    let algunaSinCelda = false;
    for (let t = 0; t < n; t++) {
      const x = bi * BALDOSA + hash3(bi, bj, t * 2, semilla) * BALDOSA;
      const z = bj * BALDOSA + hash3(bi, bj, t * 2 + 1, semilla) * BALDOSA;
      const mu = muestra(x, z);
      if (!mu) {
        algunaSinCelda = true;
        continue;
      }
      // Probabilidad = peso de hierba (con umbral suave) y claros por ruido.
      const claro = valor2(x / 5.5, z / 5.5, semilla + 3);
      if (hash3(bi, bj, t + 5000, semilla) > (mu.hierba - 0.35) * 1.8 * (0.45 + claro)) continue;
      const e = 0.65 + 0.6 * hash3(bi, bj, t + 9000, semilla);
      q.setFromAxisAngle(ARRIBA, hash3(bi, bj, t + 7000, semilla) * 6.283);
      m4.compose(p.set(x, mu.y - 0.03, z), q, s.set(e, e * (0.8 + 0.5 * claro), e));
      m4.toArray(m, k * 16);
      const v = 0.85 + 0.3 * hash3(bi, bj, t + 11000, semilla);
      col[k * 3] = mu.color.r * v;
      col[k * 3 + 1] = mu.color.g * v;
      col[k * 3 + 2] = mu.color.b * v;
      k++;
    }
    const b: Baldosa = { m, c: col, n: k };
    // Si faltaba la celda, no se guarda (se recalcula cuando cargue).
    if (!algunaSinCelda) cache.set(clave, b);
    return b;
  };

  const h: Hierba = {
    malla,
    calidad: 'med',
    actualizar(cx, cz, muestra, fx = 0, fz = 0) {
      const cfg = HIERBA[h.calidad];
      uRadio.value = cfg.radio;
      const r = Math.ceil(cfg.radio / BALDOSA);
      const bi0 = Math.floor(cx / BALDOSA);
      const bj0 = Math.floor(cz / BALDOSA);
      // Solo las baldosas delante de la cámara (y las de alrededor): la mitad de triángulos.
      const lf = Math.hypot(fx, fz);
      const dirX = lf > 1e-3 ? fx / lf : 0;
      const dirZ = lf > 1e-3 ? fz / lf : 0;
      const sector = lf > 1e-3 ? Math.round(Math.atan2(dirX, dirZ) / (Math.PI / 12)) : 99;
      const clave = `${bi0},${bj0},${h.calidad},${sector}`;
      if (clave === actual) return false;
      actual = clave;
      let total = 0;
      const im = malla.instanceMatrix.array as Float32Array;
      const ic = malla.instanceColor!.array as Float32Array;
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          // Solo baldosas que tocan el círculo.
          const bx = (bi0 + di + 0.5) * BALDOSA - cx;
          const bz = (bj0 + dj + 0.5) * BALDOSA - cz;
          const db = Math.hypot(bx, bz);
          if (db > cfg.radio + BALDOSA * 0.75) continue;
          if (sector !== 99 && db > BALDOSA * 1.5 && (bx * dirX + bz * dirZ) / db < -0.05) continue;
          const b = baldosa(bi0 + di, bj0 + dj, muestra, cfg.densidad);
          if (!b || !b.n) continue;
          const n = Math.min(b.n, MAX - total);
          im.set(b.m.subarray(0, n * 16), total * 16);
          ic.set(b.c.subarray(0, n * 3), total * 3);
          total += n;
          if (total >= MAX) break;
        }
      malla.count = total;
      malla.instanceMatrix.needsUpdate = true;
      malla.instanceColor!.needsUpdate = true;
      // Limpieza del caché (baldosas lejanas).
      if (cache.size > 900)
        for (const k of cache.keys()) {
          const [a, b] = k.split(',').map(Number);
          if (Math.abs(a! - bi0) > r + 6 || Math.abs(b! - bj0) > r + 6) cache.delete(k);
        }
      return true;
    },
    invalidar(x0, z0, x1, z1) {
      if (x0 === undefined || z0 === undefined || x1 === undefined || z1 === undefined) cache.clear();
      else
        for (const k of [...cache.keys()]) {
          const [a, b] = k.split(',').map(Number);
          const bx = a! * BALDOSA;
          const bz = b! * BALDOSA;
          if (bx + BALDOSA >= x0 && bx <= x1 && bz + BALDOSA >= z0 && bz <= z1) cache.delete(k);
        }
      actual = '';
    },
    tiempo(t) {
      uTiempo.value = t;
    },
    dispose() {
      malla.geometry.dispose();
      mat.dispose();
      malla.removeFromParent();
    },
  };
  return h;
}

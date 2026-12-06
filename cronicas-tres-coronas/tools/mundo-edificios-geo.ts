/**
 * Geometría de la tubería de edificios (entrega 2): lectura de piezas del kit, acumulador por material, primitivas
 * generadas con UV en metros, simplificación y escritura de .glb con texturas compartidas por URI.
 *
 * Convenciones (src/core/catalogo-mundo.ts): origen en el centro de la planta a ras de suelo, puerta a +Z, una malla
 * por material con el nombre de material del kit. Todas las mallas llevan COLOR_0 (blanco si no hay tinte), para
 * que el material de un mismo nombre se comporte igual en todos los archivos (tintes de quemado, madera oscura…).
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

/** Hay que esperarlo antes de `escribirGLB` (compresión meshopt). */
export const compresorListo = Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
import * as THREE from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type Color = readonly [number, number, number];
export type V3 = readonly [number, number, number];
export type Tinte = Color | ((x: number, y: number, z: number) => Color);

export interface Primitiva {
  readonly mat: string;
  /** Nombre original del material en el kit (sin «MI_»). */
  readonly kit: string;
  readonly pos: Float32Array;
  readonly nor: Float32Array;
  readonly uv: Float32Array;
  readonly col: Float32Array | null;
  readonly idx: Uint32Array;
}

export interface Pieza {
  readonly nombre: string;
  readonly prims: Primitiva[];
  readonly min: THREE.Vector3;
  readonly max: THREE.Vector3;
}

// ---------------------------------------------------------------------------------------------------------------
// Lectura de piezas del kit

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const cachePiezas = new Map<string, Promise<Pieza>>();

/** Nombre de material del kit → nombre compartido en nuestros .glb. */
export function nombreMaterial(kit: string): string {
  const n = kit.replace(/^MI_/, '');
  const mapa: Record<string, string> = {
    WoodTrim_Wear: 'WoodTrim',
    WindowGlass: 'Ventana',
    Trim_Props_Vertex: 'Trim_Props',
    Trim_Metal_Vertex: 'Trim_Metal',
    Banner: 'Trim_Cloth',
  };
  return mapa[n] ?? n;
}

/** Lee un .gltf del kit y aplana sus nodos (matriz de mundo) en primitivas por material. */
export function leerPieza(ruta: string): Promise<Pieza> {
  let p = cachePiezas.get(ruta);
  if (!p) {
    p = (async () => {
      const doc = await io.read(ruta);
      const prims: Primitiva[] = [];
      const min = new THREE.Vector3(Infinity, Infinity, Infinity);
      const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      const m = new THREE.Matrix4();
      const nm = new THREE.Matrix3();
      const v = new THREE.Vector3();
      for (const nodo of doc.getRoot().listNodes()) {
        const malla = nodo.getMesh();
        if (!malla) continue;
        m.fromArray(nodo.getWorldMatrix());
        nm.getNormalMatrix(m);
        for (const pr of malla.listPrimitives()) {
          const aPos = pr.getAttribute('POSITION')!;
          const aNor = pr.getAttribute('NORMAL');
          const aUv = pr.getAttribute('TEXCOORD_0');
          const aCol = pr.getAttribute('COLOR_0');
          const matKit = pr.getMaterial()?.getName() ?? 'Sin';
          const n = aPos.getCount();
          const pos = new Float32Array(n * 3);
          const nor = new Float32Array(n * 3);
          const uv = new Float32Array(n * 2);
          // Solo los materiales «_Vertex» del kit usan el color de vértice como color; en el resto es una máscara.
          const usaCol = aCol && /_Vertex$/.test(matKit) ? new Float32Array(n * 3) : null;
          const e: number[] = [];
          for (let i = 0; i < n; i++) {
            aPos.getElement(i, e);
            v.set(e[0]!, e[1]!, e[2]!).applyMatrix4(m);
            pos.set([v.x, v.y, v.z], i * 3);
            min.min(v);
            max.max(v);
            if (aNor) {
              aNor.getElement(i, e);
              v.set(e[0]!, e[1]!, e[2]!).applyMatrix3(nm).normalize();
              nor.set([v.x, v.y, v.z], i * 3);
            }
            if (aUv) {
              aUv.getElement(i, e);
              uv.set([e[0]!, e[1]!], i * 2);
            }
            if (usaCol && aCol) {
              aCol.getElement(i, e);
              usaCol.set([e[0]!, e[1]!, e[2]!], i * 3);
            }
          }
          const aIdx = pr.getIndices();
          const idx = aIdx ? Uint32Array.from(aIdx.getArray() as ArrayLike<number>) : Uint32Array.from({ length: n }, (_, i) => i);
          prims.push({ mat: nombreMaterial(matKit), kit: matKit.replace(/^MI_/, ''), pos, nor, uv, col: usaCol, idx });
        }
      }
      return { nombre: ruta.replace(/^.*\//, '').replace(/\.gltf$/, ''), prims, min, max };
    })();
    cachePiezas.set(ruta, p);
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Acumulador por material

export class Malla {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  get vertices(): number {
    return this.pos.length / 3;
  }
  get triangulos(): number {
    return this.idx.length / 3;
  }
}

export interface OpcionesColocar {
  /** Posición del origen de la pieza. */
  readonly en?: V3;
  /** Giro alrededor de Y en grados (0 = como en el kit; 90 = la cara +Z pasa a mirar a +X). */
  readonly giro?: number;
  /** Escala por eje (local de la pieza). */
  readonly esc?: number | V3;
  readonly tinte?: Tinte;
  /** Cambia materiales al colocar (p. ej. RoundTiles → RoundTiles_Verdin). */
  readonly mats?: Readonly<Record<string, string>>;
  /** Filtro en coordenadas locales de la pieza: devuelve false para quitar el triángulo. */
  readonly filtro?: (c: THREE.Vector3, n: THREE.Vector3) => boolean;
  /** Matriz extra que se aplica después (para montar grupos). */
  readonly padre?: THREE.Matrix4;
}

export interface Ancla {
  readonly nombre: string;
  readonly pos: V3;
}

const BLANCO: Color = [1, 1, 1];

export class Constructor {
  readonly mallas = new Map<string, Malla>();
  readonly anclas: Ancla[] = [];
  /** Triángulos aportados por cada pieza del kit (para ajustar recetas). */
  readonly porPieza = new Map<string, number>();
  /** Matriz de grupo actual (para recetas que montan una parte desplazada o girada). */
  grupo = new THREE.Matrix4();

  malla(mat: string): Malla {
    let m = this.mallas.get(mat);
    if (!m) {
      m = new Malla();
      this.mallas.set(mat, m);
    }
    return m;
  }

  ancla(nombre: string, p: V3): void {
    const v = new THREE.Vector3(...p).applyMatrix4(this.grupo);
    this.anclas.push({ nombre, pos: [v.x, v.y, v.z] });
  }

  /** Ejecuta `f` con una matriz de grupo (posición y giro) añadida a la actual. */
  en(p: V3, giro: number, f: () => void, esc: V3 = [1, 1, 1]): void {
    const antes = this.grupo.clone();
    this.grupo = antes.clone().multiply(matriz(p, giro, esc));
    f();
    this.grupo = antes;
  }

  /** Coloca una pieza del kit. */
  colocar(pieza: Pieza, op: OpcionesColocar = {}): void {
    const esc: V3 = typeof op.esc === 'number' ? [op.esc, op.esc, op.esc] : (op.esc ?? [1, 1, 1]);
    const m = this.grupo.clone().multiply(matriz(op.en ?? [0, 0, 0], op.giro ?? 0, esc));
    if (op.padre) m.premultiply(op.padre);
    const antes = this.triangulos;
    for (const p of pieza.prims) {
      const mat = op.mats?.[p.kit] ?? op.mats?.[p.mat] ?? p.mat;
      if (mat === '-') continue;
      this.anadirArrays(mat, p.pos, p.nor, p.uv, p.col, p.idx, m, op.tinte, op.filtro);
    }
    this.porPieza.set(pieza.nombre, (this.porPieza.get(pieza.nombre) ?? 0) + this.triangulos - antes);
  }

  anadirArrays(
    mat: string,
    pos: ArrayLike<number>,
    nor: ArrayLike<number>,
    uv: ArrayLike<number>,
    col: ArrayLike<number> | null,
    idx: ArrayLike<number>,
    m: THREE.Matrix4,
    tinte?: Tinte,
    filtro?: (c: THREE.Vector3, n: THREE.Vector3) => boolean,
  ): void {
    const out = this.malla(mat);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const espejo = m.determinant() < 0;
    const base = out.vertices;
    const n = pos.length / 3;
    const v = new THREE.Vector3();
    const remap = new Int32Array(n).fill(-1);
    let usados = 0;
    // Filtro de triángulos (coordenadas locales).
    const tri: number[] = [];
    const c = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const d = new THREE.Vector3();
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t]!, i1 = idx[t + 1]!, i2 = idx[t + 2]!;
      if (filtro) {
        a.set(pos[i0 * 3]!, pos[i0 * 3 + 1]!, pos[i0 * 3 + 2]!);
        b.set(pos[i1 * 3]!, pos[i1 * 3 + 1]!, pos[i1 * 3 + 2]!);
        d.set(pos[i2 * 3]!, pos[i2 * 3 + 1]!, pos[i2 * 3 + 2]!);
        c.copy(a).add(b).add(d).multiplyScalar(1 / 3);
        const nn = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
        if (!filtro(c, nn)) continue;
      }
      tri.push(i0, i1, i2);
    }
    for (const i of tri) {
      if (remap[i]! >= 0) continue;
      remap[i] = base + usados++;
      v.set(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!).applyMatrix4(m);
      out.pos.push(v.x, v.y, v.z);
      const tc = !tinte ? BLANCO : typeof tinte === 'function' ? tinte(v.x, v.y, v.z) : tinte;
      v.set(nor[i * 3] ?? 0, nor[i * 3 + 1] ?? 1, nor[i * 3 + 2] ?? 0).applyMatrix3(nm).normalize();
      out.nor.push(v.x, v.y, v.z);
      out.uv.push(uv[i * 2] ?? 0, uv[i * 2 + 1] ?? 0);
      const c0 = col ? [col[i * 3]!, col[i * 3 + 1]!, col[i * 3 + 2]!] : [1, 1, 1];
      out.col.push(c0[0]! * tc[0], c0[1]! * tc[1], c0[2]! * tc[2]);
    }
    for (let t = 0; t < tri.length; t += 3) {
      const i0 = remap[tri[t]!]!, i1 = remap[tri[t + 1]!]!, i2 = remap[tri[t + 2]!]!;
      if (espejo) out.idx.push(i0, i2, i1);
      else out.idx.push(i0, i1, i2);
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Primitivas generadas (UV en metros × densidad del material)

  /**
   * Polígono plano convexo (puntos en orden antihorario visto desde fuera). UV proyectada: u a lo largo del
   * primer lado, v perpendicular, en metros × `dens`. Con `banda` (hojas de «trim»), v se ajusta a [v0, v1].
   */
  poligono(mat: string, puntos: V3[], op: { dens?: number; banda?: readonly [number, number]; tinte?: Tinte; uv0?: readonly [number, number] } = {}): void {
    const P = puntos.map((p) => new THREE.Vector3(...p));
    const e1 = P[1]!.clone().sub(P[0]!).normalize();
    const nrm = P[1]!.clone().sub(P[0]!).cross(P[2]!.clone().sub(P[0]!)).normalize();
    if (nrm.lengthSq() < 1e-9) return;
    const e2 = nrm.clone().cross(e1).normalize();
    const dens = op.dens ?? densidad(mat);
    const us = P.map((p) => p.clone().sub(P[0]!).dot(e1));
    const vs = P.map((p) => p.clone().sub(P[0]!).dot(e2));
    const vmin = Math.min(...vs);
    const vmax = Math.max(...vs);
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    P.forEach((p, i) => {
      pos.push(p.x, p.y, p.z);
      nor.push(nrm.x, nrm.y, nrm.z);
      if (op.banda) {
        const t = vmax - vmin > 1e-6 ? (vs[i]! - vmin) / (vmax - vmin) : 0;
        uv.push(us[i]! * dens + (op.uv0?.[0] ?? 0), op.banda[0] + t * (op.banda[1] - op.banda[0]));
      } else uv.push(us[i]! * dens + (op.uv0?.[0] ?? 0), -vs[i]! * dens + (op.uv0?.[1] ?? 0));
    });
    const idx: number[] = [];
    for (let i = 1; i < P.length - 1; i++) idx.push(0, i, i + 1);
    this.anadirArrays(mat, pos, nor, uv, null, idx, this.grupo, op.tinte);
  }

  /** Caja alineada (centro de la base en `base`), opcionalmente girada en Y (grados). */
  caja(mat: string, base: V3, tam: V3, op: { giro?: number; dens?: number; banda?: readonly [number, number]; tinte?: Tinte; sin?: ('arriba' | 'abajo' | 'x+' | 'x-' | 'z+' | 'z-')[]; matTapa?: string } = {}): void {
    const [w, h, d] = [tam[0] / 2, tam[1], tam[2] / 2];
    const C: V3[] = [
      [-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d],
      [-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d],
    ];
    const caras: [string, number[]][] = [
      ['z+', [3, 2, 6, 7]],
      ['z-', [1, 0, 4, 5]],
      ['x+', [2, 1, 5, 6]],
      ['x-', [0, 3, 7, 4]],
      ['arriba', [7, 6, 5, 4]],
      ['abajo', [0, 1, 2, 3]],
    ];
    this.en(base, op.giro ?? 0, () => {
      for (const [nombre, q] of caras) {
        if (op.sin?.includes(nombre as 'arriba')) continue;
        const m = (nombre === 'arriba' || nombre === 'abajo') && op.matTapa ? op.matTapa : mat;
        // Las bandas de trim van a lo largo del lado largo de cada cara.
        let pts = q.map((i) => C[i]!);
        if (op.banda) {
          const l01 = dist(pts[0]!, pts[1]!);
          const l12 = dist(pts[1]!, pts[2]!);
          if (l12 > l01) pts = [pts[1]!, pts[2]!, pts[3]!, pts[0]!];
        }
        this.poligono(m, pts, { dens: op.dens, banda: m === mat ? op.banda : undefined, tinte: op.tinte });
      }
    });
  }

  /** Sólido de revolución: perfil [radio, y] de abajo arriba. UV: u = arco (m) × dens, v = longitud del perfil. */
  revolucion(mat: string, base: V3, perfil: readonly (readonly [number, number])[], lados: number, op: { dens?: number; tinte?: Tinte; arco?: readonly [number, number]; banda?: readonly [number, number]; suave?: boolean } = {}): void {
    const dens = op.dens ?? densidad(mat);
    const [a0, a1] = op.arco ?? [0, Math.PI * 2];
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const rmax = Math.max(...perfil.map((p) => p[0]));
    let largo = 0;
    const vAcum = perfil.map((p, i) => (i === 0 ? 0 : (largo += Math.hypot(p[0] - perfil[i - 1]![0], p[1] - perfil[i - 1]![1]))));
    // Normales del perfil (2D) por vértice: media de los segmentos vecinos.
    const nPerf = perfil.map((_, i) => {
      const a = perfil[Math.max(0, i - 1)]!;
      const b = perfil[Math.min(perfil.length - 1, i + 1)]!;
      const dr = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const;
    });
    const n = lados;
    for (let s = 0; s <= n; s++) {
      const ang = a0 + ((a1 - a0) * s) / n;
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      perfil.forEach(([r, y], i) => {
        pos.push(base[0] + r * sn, base[1] + y, base[2] + r * cs);
        const [nr, ny] = nPerf[i]!;
        nor.push(nr * sn, ny, nr * cs);
        const u = (ang - a0) * rmax * dens;
        if (op.banda) uv.push(u, op.banda[0] + (vAcum[i]! / (largo || 1)) * (op.banda[1] - op.banda[0]));
        else uv.push(u, -vAcum[i]! * dens);
      });
    }
    const m = perfil.length;
    for (let s = 0; s < n; s++)
      for (let i = 0; i < m - 1; i++) {
        const a = s * m + i;
        const b = (s + 1) * m + i;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    this.anadirArrays(mat, pos, nor, uv, null, idx, this.grupo, op.tinte);
  }

  /** Cilindro (o tronco de cono) con tapas opcionales. */
  cilindro(mat: string, base: V3, r: number, alto: number, lados: number, op: { r2?: number; tapa?: boolean; dens?: number; tinte?: Tinte; banda?: readonly [number, number] } = {}): void {
    const r2 = op.r2 ?? r;
    this.revolucion(mat, base, [[r, 0], [r2, alto]], lados, op);
    if (op.tapa !== false) {
      const top: V3[] = [];
      for (let s = lados - 1; s >= 0; s--) {
        const a = (s / lados) * Math.PI * 2;
        top.push([base[0] + r2 * Math.sin(a), base[1] + alto, base[2] + r2 * Math.cos(a)]);
      }
      this.poligono(mat, top.reverse(), { dens: op.dens, tinte: op.tinte });
    }
  }

  /** Viga entre dos puntos (sección cuadrada `g`), con la banda de madera del trim. */
  viga(mat: string, a: V3, b: V3, g: number, op: { banda?: readonly [number, number]; tinte?: Tinte; dens?: number } = {}): void {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const dir = B.clone().sub(A);
    const L = dir.length();
    dir.normalize();
    const up = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const s1 = up.clone().cross(dir).normalize().multiplyScalar(g / 2);
    const s2 = dir.clone().cross(s1).normalize().multiplyScalar(g / 2);
    const esq = (p: THREE.Vector3, i: number): V3 => {
      const sg = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]!;
      const v = p.clone().addScaledVector(s1, sg[0]!).addScaledVector(s2, sg[1]!);
      return [v.x, v.y, v.z];
    };
    const banda = op.banda ?? BANDA.maderaClara;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.poligono(mat, [esq(A, j), esq(A, i), esq(B, i), esq(B, j)], { banda, tinte: op.tinte, dens: op.dens ?? 0.5 });
    }
    this.poligono(mat, [0, 1, 2, 3].map((i) => esq(B, i)), { banda, tinte: op.tinte, dens: op.dens ?? 0.5 });
    this.poligono(mat, [3, 2, 1, 0].map((i) => esq(A, i)), { banda, tinte: op.tinte, dens: op.dens ?? 0.5 });
  }

  get triangulos(): number {
    let t = 0;
    for (const m of this.mallas.values()) t += m.triangulos;
    return t;
  }

  caja3(): THREE.Box3 {
    const b = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const m of this.mallas.values())
      for (let i = 0; i < m.pos.length; i += 3) b.expandByPoint(v.set(m.pos[i]!, m.pos[i + 1]!, m.pos[i + 2]!));
    return b;
  }
}

/** Bandas de las hojas de trim (v de la textura). */
export const BANDA = {
  maderaClara: [0.02, 0.27],
  maderaOscura: [0.34, 0.56],
  maderaTablas: [0.62, 0.78],
  piedraBloques: [0.02, 0.3],
  piedraLisa: [0.36, 0.47],
  piedraLadrillo: [0.55, 0.98],
} as const;

/** Densidad de UV (repeticiones por metro) de cada textura de mosaico, medida en las piezas del kit. */
export function densidad(mat: string): number {
  const d: Record<string, number> = {
    Plaster: 0.45,
    UnevenBrick: 0.47,
    Caliza: 0.47,
    Brick: 0.5,
    RedBrick: 0.5,
    RoundTiles: 0.3,
    RoundTiles_Verdin: 0.3,
    RockTrim: 0.5,
    WoodTrim: 0.5,
    Paja: 0.5,
    Turba: 0.4,
    Nieve: 0.3,
    Cuero: 0.35,
    Hueso: 0.6,
    Estatua: 0.6,
    Agua: 0.25,
    Toldo: 1,
    Estandarte: 1,
  };
  return d[mat] ?? 0.5;
}

function dist(a: V3, b: V3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function matriz(p: V3, giroGrados: number, esc: V3 = [1, 1, 1]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (giroGrados * Math.PI) / 180),
    new THREE.Vector3(...esc),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Limpieza: soldar vértices iguales y simplificar

export function soldar(m: Malla): void {
  const clave = new Map<string, number>();
  const np: number[] = [], nn: number[] = [], nu: number[] = [], nc: number[] = [];
  const remap: number[] = [];
  const q = (x: number, f: number) => Math.round(x * f);
  for (let i = 0; i < m.vertices; i++) {
    const k = [
      q(m.pos[i * 3]!, 2000), q(m.pos[i * 3 + 1]!, 2000), q(m.pos[i * 3 + 2]!, 2000),
      q(m.nor[i * 3]!, 50), q(m.nor[i * 3 + 1]!, 50), q(m.nor[i * 3 + 2]!, 50),
      q(m.uv[i * 2]!, 2000), q(m.uv[i * 2 + 1]!, 2000),
      q(m.col[i * 3]!, 100), q(m.col[i * 3 + 1]!, 100), q(m.col[i * 3 + 2]!, 100),
    ].join(',');
    let j = clave.get(k);
    if (j === undefined) {
      j = np.length / 3;
      clave.set(k, j);
      np.push(m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!);
      nn.push(m.nor[i * 3]!, m.nor[i * 3 + 1]!, m.nor[i * 3 + 2]!);
      nu.push(m.uv[i * 2]!, m.uv[i * 2 + 1]!);
      nc.push(m.col[i * 3]!, m.col[i * 3 + 1]!, m.col[i * 3 + 2]!);
    }
    remap.push(j);
  }
  const idx: number[] = [];
  for (let t = 0; t < m.idx.length; t += 3) {
    const a = remap[m.idx[t]!]!, b = remap[m.idx[t + 1]!]!, c = remap[m.idx[t + 2]!]!;
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  m.pos = np;
  m.nor = nn;
  m.uv = nu;
  m.col = nc;
  m.idx = idx;
}

/** Simplifica una malla hasta `objetivo` triángulos con un error máximo relativo `error` (meshoptimizer). */
export async function simplificar(m: Malla, objetivo: number, error = 0.01): Promise<void> {
  await MeshoptSimplifier.ready;
  if (m.triangulos <= objetivo) return;
  const pos = new Float32Array(m.pos);
  const attr = new Float32Array(m.vertices * 5);
  for (let i = 0; i < m.vertices; i++) attr.set([m.nor[i * 3]!, m.nor[i * 3 + 1]!, m.nor[i * 3 + 2]!, m.uv[i * 2]!, m.uv[i * 2 + 1]!], i * 5);
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(m.idx), pos, 3, attr, 5, [0.5, 0.5, 0.5, 1, 1], null, objetivo * 3, error, [],
  );
  m.idx = Array.from(idx);
  compactar(m);
}

function compactar(m: Malla): void {
  const remap = new Map<number, number>();
  const np: number[] = [], nn: number[] = [], nu: number[] = [], nc: number[] = [];
  m.idx = m.idx.map((i) => {
    let j = remap.get(i);
    if (j === undefined) {
      j = np.length / 3;
      remap.set(i, j);
      np.push(m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!);
      nn.push(m.nor[i * 3]!, m.nor[i * 3 + 1]!, m.nor[i * 3 + 2]!);
      nu.push(m.uv[i * 2]!, m.uv[i * 2 + 1]!);
      nc.push(m.col[i * 3]!, m.col[i * 3 + 1]!, m.col[i * 3 + 2]!);
    }
    return j;
  });
  m.pos = np;
  m.nor = nn;
  m.uv = nu;
  m.col = nc;
}

// ---------------------------------------------------------------------------------------------------------------
// Materiales y escritura del .glb

export interface DefMaterial {
  readonly color?: string;
  readonly normal?: string;
  readonly orm?: string;
  readonly factor?: readonly [number, number, number, number];
  readonly metal?: number;
  readonly rugosidad?: number;
  readonly emisivo?: Color;
  readonly emisivoFuerza?: number;
  readonly dobleCara?: boolean;
  readonly alfa?: number;
  readonly normalEscala?: number;
}

/** Ruta relativa desde public/assets/mundo/<carpeta>/ hasta las texturas compartidas. */
const RUTA_TEX = '../texturas/';

export function escribirGLB(ruta: string, nombre: string, c: Constructor, mats: Readonly<Record<string, DefMaterial>>): { bytes: number; triangulos: number; mallas: number } {
  const trozos: Buffer[] = [];
  let off = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const vista = (datos: Buffer, target?: number): number => {
    const pad = (4 - (datos.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: off, byteLength: datos.length, ...(target ? { target } : {}) });
    trozos.push(datos, Buffer.alloc(pad));
    off += datos.length + pad;
    return bufferViews.length - 1;
  };
  // EXT_meshopt_compression: los datos comprimidos van en el BIN (buffer 0); el buffer 1 es el «respaldo» virtual.
  let offRespaldo = 0;
  const vistaComprimida = (datos: Uint8Array, count: number, stride: number, mode: 'ATTRIBUTES' | 'TRIANGLES', filter: string | undefined, target: number): number => {
    const comp = MeshoptEncoder.encodeGltfBuffer(datos, count, stride, mode);
    const pad = (4 - (comp.length % 4)) % 4;
    const ext: Record<string, unknown> = { buffer: 0, byteOffset: off, byteLength: comp.length, byteStride: stride, count, mode };
    if (filter) ext.filter = filter;
    trozos.push(Buffer.from(comp), Buffer.alloc(pad));
    off += comp.length + pad;
    const largo = count * stride;
    bufferViews.push({ buffer: 1, byteOffset: offRespaldo, byteLength: largo, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: ext } });
    offRespaldo += largo + ((4 - (largo % 4)) % 4);
    return bufferViews.length - 1;
  };
  void vista;
  const images: object[] = [];
  const textures: object[] = [];
  const imgIdx = new Map<string, number>();
  const tex = (n: string): number => {
    let i = imgIdx.get(n);
    if (i === undefined) {
      images.push({ uri: `${RUTA_TEX}${n}.webp`, mimeType: 'image/webp', name: n });
      textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: images.length - 1 } } });
      i = textures.length - 1;
      imgIdx.set(n, i);
    }
    return i;
  };
  const materials: object[] = [];
  const meshes: object[] = [];
  const nodes: object[] = [];
  const hijos: number[] = [];
  let usaFuerza = false;
  let tris = 0;
  const nombres = [...c.mallas.keys()].filter((k) => c.mallas.get(k)!.triangulos > 0).sort();
  for (const mat of nombres) {
    const m = c.mallas.get(mat)!;
    const def = mats[mat];
    if (!def) throw new Error(`Material sin definir: ${mat}`);
    const pbr: Record<string, unknown> = {
      metallicFactor: def.metal ?? 0,
      roughnessFactor: def.rugosidad ?? 1,
    };
    if (def.factor) pbr.baseColorFactor = def.factor;
    if (def.color) pbr.baseColorTexture = { index: tex(def.color) };
    if (def.orm) pbr.metallicRoughnessTexture = { index: tex(def.orm) };
    const md: Record<string, unknown> = { name: mat, pbrMetallicRoughness: pbr, doubleSided: def.dobleCara ?? false };
    if (def.normal) md.normalTexture = { index: tex(def.normal), scale: def.normalEscala ?? 1 };
    if (def.emisivo) {
      md.emissiveFactor = def.emisivo;
      if (def.emisivoFuerza !== undefined) {
        md.extensions = { KHR_materials_emissive_strength: { emissiveStrength: def.emisivoFuerza } };
        usaFuerza = true;
      }
    }
    if (def.alfa !== undefined) {
      md.alphaMode = 'MASK';
      md.alphaCutoff = def.alfa;
    }
    materials.push(md);
    const nv = m.vertices;
    // Reordenar triángulos y vértices para la caché y para que meshopt comprima mejor.
    const ind = Uint32Array.from(m.idx);
    const [remap, unicos] = MeshoptEncoder.reorderMesh(ind, true, true);
    const pos = new Float32Array(unicos * 3);
    const nor = new Float32Array(unicos * 4);
    const uvs = new Float32Array(unicos * 2);
    const col = new Uint8Array(unicos * 4);
    for (let i = 0; i < nv; i++) {
      const j = remap[i]!;
      if (j === 0xffffffff) continue;
      pos.set([m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!], j * 3);
      nor.set([m.nor[i * 3]!, m.nor[i * 3 + 1]!, m.nor[i * 3 + 2]!, 0], j * 4);
      uvs.set([m.uv[i * 2]!, m.uv[i * 2 + 1]!], j * 2);
      for (let k = 0; k < 3; k++) col[j * 4 + k] = Math.max(0, Math.min(255, Math.round(m.col[i * 3 + k]! * 255)));
      col[j * 4 + 3] = 255;
    }
    const mn = [Infinity, Infinity, Infinity];
    const mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < unicos; i++)
      for (let k = 0; k < 3; k++) {
        // Los mismos valores que verá el decodificador (filtro exponencial).
        mn[k] = Math.min(mn[k]!, pos[i * 3 + k]!);
        mx[k] = Math.max(mx[k]!, pos[i * 3 + k]!);
      }
    const a0 = accessors.length;
    const nPos = MeshoptEncoder.encodeFilterExp(pos, unicos, 12, 16);
    accessors.push({ bufferView: vistaComprimida(nPos, unicos, 12, 'ATTRIBUTES', 'EXPONENTIAL', 34962), componentType: 5126, count: unicos, type: 'VEC3', min: mn.map((v) => v - 1e-3), max: mx.map((v) => v + 1e-3) });
    const nNor = MeshoptEncoder.encodeFilterOct(nor, unicos, 4, 8);
    accessors.push({ bufferView: vistaComprimida(nNor, unicos, 4, 'ATTRIBUTES', 'OCTAHEDRAL', 34962), componentType: 5120, normalized: true, count: unicos, type: 'VEC3' });
    const nUv = MeshoptEncoder.encodeFilterExp(uvs, unicos, 8, 14);
    accessors.push({ bufferView: vistaComprimida(nUv, unicos, 8, 'ATTRIBUTES', 'EXPONENTIAL', 34962), componentType: 5126, count: unicos, type: 'VEC2' });
    accessors.push({ bufferView: vistaComprimida(col, unicos, 4, 'ATTRIBUTES', undefined, 34962), componentType: 5121, normalized: true, count: unicos, type: 'VEC4' });
    const corto = unicos < 65536;
    const idx = corto ? Uint16Array.from(ind) : ind;
    accessors.push({ bufferView: vistaComprimida(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), ind.length, corto ? 2 : 4, 'TRIANGLES', undefined, 34963), componentType: corto ? 5123 : 5125, count: ind.length, type: 'SCALAR' });
    meshes.push({
      name: mat,
      primitives: [{ attributes: { POSITION: a0, NORMAL: a0 + 1, TEXCOORD_0: a0 + 2, COLOR_0: a0 + 3 }, indices: a0 + 4, material: materials.length - 1 }],
    });
    nodes.push({ name: mat, mesh: meshes.length - 1 });
    hijos.push(nodes.length - 1);
    tris += m.triangulos;
  }
  for (const a of c.anclas) {
    nodes.push({ name: a.nombre, translation: a.pos });
    hijos.push(nodes.length - 1);
  }
  nodes.push({ name: nombre, children: hijos });
  const bin = Buffer.concat(trozos);
  const requeridas = ['EXT_meshopt_compression', 'KHR_mesh_quantization', ...(images.length ? ['EXT_texture_webp'] : [])];
  const json: Record<string, unknown> = {
    asset: { version: '2.0', generator: 'cronicas tools/mundo-edificios.ts' },
    extensionsUsed: [...requeridas, ...(usaFuerza ? ['KHR_materials_emissive_strength'] : [])],
    extensionsRequired: requeridas,
    scene: 0,
    scenes: [{ name: nombre, nodes: [nodes.length - 1] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: bin.length }, { byteLength: offRespaldo, extensions: { EXT_meshopt_compression: { fallback: true } } }],
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }] } : {}),
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const total = 12 + 8 + js.length + 8 + bin.length;
  const cab = Buffer.alloc(12);
  cab.writeUInt32LE(0x46546c67, 0);
  cab.writeUInt32LE(2, 4);
  cab.writeUInt32LE(total, 8);
  const c0 = Buffer.alloc(8);
  c0.writeUInt32LE(js.length, 0);
  c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8);
  c1.writeUInt32LE(bin.length, 0);
  c1.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, Buffer.concat([cab, c0, js, c1, bin]));
  return { bytes: total, triangulos: tris, mallas: meshes.length };
}

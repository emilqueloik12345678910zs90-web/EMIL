// Modelos del mundo para `pueblos`: carga los .glb de `public/assets/mundo/` (meshopt), separa cada modelo en
// partes por NOMBRE de material (Plaster, WoodTrim, RoundTiles…), hornea la transformación de los nodos, unifica
// atributos (posición, normal, uv, color en Float32) para que quepan en un BatchedMesh por material, y prepara el
// LOD lejano: el nodo `<v>_lod` si el .glb lo trae (naturaleza) o una versión simplificada con meshoptimizer (casas,
// edificios, objetos) en la que los detalles pequeños (herrajes, enredaderas, muebles) desaparecen.
//
// Los materiales son COMPARTIDOS por nombre en todo el juego (uno por material del kit): no se liberan al liberar
// una celda, solo con `dispose()` del catálogo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Una malla de un modelo con un único material (en el espacio del modelo: origen a ras de suelo). */
export interface Parte {
  readonly material: string;
  readonly geometria: THREE.BufferGeometry;
}

export interface Modelo {
  readonly id: string;
  readonly partes: readonly Parte[];
  /** Partes del LOD lejano, en el mismo orden que `partes`; null = esa parte no se dibuja de lejos. */
  readonly lejos: readonly (Parte | null)[];
  /** Anclas (nodos vacíos del .glb): humo, luz, puerta, estandarte, eje, rueda… en el espacio del modelo. */
  readonly anclas: ReadonlyMap<string, readonly THREE.Vector3[]>;
  readonly triangulos: number;
  readonly triangulosLejos: number;
}

/** Materiales de detalle que no se dibujan de lejos. */
const DETALLE = new Set(['MetalOrnaments', 'Trim_Metal', 'Trim_Props', 'Trim_Furniture', 'Trim_Cloth', 'Vine']);
/** Partes con menos triángulos que esto no se simplifican (se reutilizan tal cual de lejos). */
const MIN_SIMPLIFICAR = 240;

const BASE = (): string => `${import.meta.env?.BASE_URL ?? '/'}assets/mundo/`;

/** Copia un atributo a Float32 sin normalizar (las mallas meshopt vienen cuantizadas). */
function aFloat(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, comps: number, relleno: number[]): Float32Array {
  const n = attr.count;
  const out = new Float32Array(n * comps);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < comps; c++) out[i * comps + c] = c < attr.itemSize ? attr.getComponent(i, c) : (relleno[c] ?? 0);
  }
  return out;
}

/** Geometría normalizada (posición, normal, uv, color vec3; índice Uint32) con `m` horneada. */
function normalizar(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const n = pos.count;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(aFloat(pos, 3, []), 3));
  const nor = g.getAttribute('normal');
  out.setAttribute('normal', new THREE.BufferAttribute(nor ? aFloat(nor, 3, []) : new Float32Array(n * 3), 3));
  const uv = g.getAttribute('uv');
  out.setAttribute('uv', new THREE.BufferAttribute(uv ? aFloat(uv, 2, []) : new Float32Array(n * 2), 2));
  const col = g.getAttribute('color');
  out.setAttribute('color', new THREE.BufferAttribute(col ? aFloat(col, 3, []) : new Float32Array(n * 3).fill(1), 3));
  const idx = g.getIndex();
  const indices = new Uint32Array(idx ? idx.count : n);
  if (idx) for (let i = 0; i < idx.count; i++) indices[i] = idx.getX(i);
  else for (let i = 0; i < n; i++) indices[i] = i;
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.applyMatrix4(m);
  if (!nor) out.computeVertexNormals();
  return out;
}

/** Junta varias geometrías normalizadas en una. */
export function juntar(lista: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0;
  let ni = 0;
  for (const g of lista) {
    nv += g.getAttribute('position').count;
    ni += g.getIndex()!.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  let v = 0;
  let i = 0;
  for (const g of lista) {
    const c = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array as Float32Array, v * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, v * 3);
    uv.set(g.getAttribute('uv').array as Float32Array, v * 2);
    col.set(g.getAttribute('color').array as Float32Array, v * 3);
    const gi = g.getIndex()!.array;
    for (let k = 0; k < gi.length; k++) idx[i + k] = gi[k]! + v;
    v += c;
    i += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** Quita los vértices que no usa ningún triángulo. */
function compactar(g: THREE.BufferGeometry, indices: Uint32Array): THREE.BufferGeometry {
  const mapa = new Int32Array(g.getAttribute('position').count).fill(-1);
  let n = 0;
  for (let k = 0; k < indices.length; k++) if (mapa[indices[k]!] === -1) mapa[indices[k]!] = n++;
  const out = new THREE.BufferGeometry();
  for (const [nombre, comps] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
    const src = g.getAttribute(nombre).array as Float32Array;
    const dst = new Float32Array(n * comps);
    for (let v = 0; v < mapa.length; v++) {
      const d = mapa[v]!;
      if (d >= 0) for (let c = 0; c < comps; c++) dst[d * comps + c] = src[v * comps + c]!;
    }
    out.setAttribute(nombre, new THREE.BufferAttribute(dst, comps));
  }
  const idx = new Uint32Array(indices.length);
  for (let k = 0; k < indices.length; k++) idx[k] = mapa[indices[k]!]!;
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

const triangulosDe = (g: THREE.BufferGeometry): number => g.getIndex()!.count / 3;

/**
 * Versión lejana de una parte (se ve a más de 45 m): soldada por posición (las costuras de UV no frenan la
 * simplificación), simplificada al ~20 % con error ≤ 25 cm, o null si es un detalle pequeño (herrajes, muebles).
 */
function simplificar(p: Parte, conDetalle = false): Parte | null {
  if (DETALLE.has(p.material) && !conDetalle) return null;
  const tri = triangulosDe(p.geometria);
  if (tri < MIN_SIMPLIFICAR || !MeshoptSimplifier.supported) return p;
  const original = p.geometria.getIndex()!.array as Uint32Array;
  const pos = p.geometria.getAttribute('position').array as Float32Array;
  const remap = MeshoptSimplifier.generatePositionRemap(pos, 3);
  const indices = new Uint32Array(original.length);
  for (let k = 0; k < original.length; k++) indices[k] = remap[original[k]!]!;
  const objetivo = Math.max(36, Math.floor((indices.length * 0.2) / 3) * 3);
  let [res] = MeshoptSimplifier.simplify(indices, pos, 3, objetivo, 0.25, ['ErrorAbsolute', 'Prune']);
  if (res.length > indices.length * 0.45) [res] = MeshoptSimplifier.simplifySloppy(indices, pos, 3, null, objetivo, 0.3);
  if (res.length === 0) return null;
  if (res.length >= original.length * 0.9) return p;
  return { material: p.material, geometria: compactar(p.geometria, res) };
}

export interface OpcionesCatalogo {
  /** Ruta base de `assets/mundo/` (por defecto `${BASE_URL}assets/mundo/`). */
  base?: string;
}

/** Catálogo de modelos y materiales compartidos. */
export class CatalogoModelos {
  readonly materiales = new Map<string, THREE.Material>();
  private readonly modelos = new Map<string, Modelo>();
  private readonly cargas = new Map<string, Promise<THREE.Object3D>>();
  private readonly cargador = new GLTFLoader();
  private readonly base: string;
  /** Materiales y texturas de los .glb que no se quedaron (duplicados por nombre): se liberan al cargar. */
  private simplificadorListo: Promise<void> | null = null;
  /** Material emisivo de ventanas y faroles (compartido). */
  readonly ventana: THREE.MeshStandardMaterial;
  /** Fuego de antorchas, hogueras y forja (compartido). */
  readonly fuego: THREE.MeshStandardMaterial;

  constructor(op: OpcionesCatalogo = {}) {
    this.cargador.setMeshoptDecoder(MeshoptDecoder);
    this.base = op.base ?? BASE();
    this.ventana = new THREE.MeshStandardMaterial({ name: 'Ventana', color: 0x2a2018, emissive: 0xffb060, emissiveIntensity: 0, roughness: 0.6, vertexColors: true });
    this.fuego = new THREE.MeshStandardMaterial({ name: 'Fuego', color: 0x3a1a08, emissive: 0xff8a2b, emissiveIntensity: 1, roughness: 1, vertexColors: true });
    this.materiales.set('Ventana', this.ventana);
    this.materiales.set('Fuego', this.fuego);
  }

  private listoSimplificador(): Promise<void> {
    this.simplificadorListo ??= MeshoptSimplifier.ready.catch(() => undefined);
    return this.simplificadorListo;
  }

  /** Registra (o devuelve) el material compartido con ese nombre. */
  material(nombre: string, crear?: () => THREE.Material): THREE.Material {
    let m = this.materiales.get(nombre);
    if (!m) {
      m = crear ? crear() : new THREE.MeshStandardMaterial({ name: nombre, color: 0xff00ff, vertexColors: true });
      this.materiales.set(nombre, m);
    }
    return m;
  }

  private escena(ruta: string): Promise<THREE.Object3D> {
    let p = this.cargas.get(ruta);
    if (!p) {
      p = this.cargador.loadAsync(`${this.base}${ruta}.glb`).then((g) => {
        g.scene.updateMatrixWorld(true);
        return g.scene;
      });
      this.cargas.set(ruta, p);
    }
    return p;
  }

  /** Modelos cargados (bancos y estadísticas). */
  lista(): Modelo[] {
    return [...this.modelos.values()];
  }

  /** Modelo ya cargado (o undefined). */
  get(id: string): Modelo | undefined {
    return this.modelos.get(id);
  }

  /** Registra un modelo generado por código (puentes, carteles, empalizada…). */
  registrar(id: string, partes: Parte[], lejos?: (Parte | null)[], anclas?: Map<string, THREE.Vector3[]>): Modelo {
    const m: Modelo = {
      id,
      partes,
      lejos: lejos ?? partes,
      anclas: anclas ?? new Map(),
      triangulos: partes.reduce((s, p) => s + triangulosDe(p.geometria), 0),
      triangulosLejos: (lejos ?? partes).reduce((s, p) => s + (p ? triangulosDe(p.geometria) : 0), 0),
    };
    this.modelos.set(id, m);
    return m;
  }

  /**
   * Carga `carpeta/archivo` (p. ej. `edificios/casa-ancha`). Con `nodo` (naturaleza: `v0`, `v1`…) toma ese hijo y
   * su `<nodo>_lod` como LOD lejano. Id del modelo: `carpeta/archivo` o `carpeta/archivo#nodo`.
   */
  async cargar(ruta: string, nodo?: string): Promise<Modelo> {
    const id = nodo ? `${ruta}#${nodo}` : ruta;
    const ya = this.modelos.get(id);
    if (ya) return ya;
    const [raiz] = await Promise.all([this.escena(ruta), this.listoSimplificador()]);
    const otra = this.modelos.get(id);
    if (otra) return otra;
    const extraer = (o: THREE.Object3D): Parte[] => {
      const porMat = new Map<string, THREE.BufferGeometry[]>();
      const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
      const m = new THREE.Matrix4();
      o.traverse((h) => {
        const malla = h as THREE.Mesh;
        if (!malla.isMesh) return;
        const mats = Array.isArray(malla.material) ? malla.material : [malla.material];
        const mat = mats[0]!;
        const nombre = mat.name || 'Sin_nombre';
        this.adoptar(nombre, mat);
        m.multiplyMatrices(inv, malla.matrixWorld);
        let l = porMat.get(nombre);
        if (!l) porMat.set(nombre, (l = []));
        l.push(normalizar(malla.geometry, m));
      });
      return [...porMat].map(([material, gs]) => ({ material, geometria: gs.length === 1 ? gs[0]! : juntar(gs) }));
    };
    const objetivo = nodo ? raiz.getObjectByName(nodo) : raiz;
    if (!objetivo) throw new Error(`[pueblos] ${ruta} no tiene el nodo ${nodo}`);
    const partes = extraer(objetivo);
    let lejos: (Parte | null)[];
    const nodoLod = nodo ? raiz.getObjectByName(`${nodo}_lod`) : undefined;
    if (nodoLod) {
      const pl = extraer(nodoLod);
      lejos = partes.map((p) => pl.find((q) => q.material === p.material) ?? null);
    } else if (nodo) {
      lejos = partes.slice();
    } else {
      lejos = partes.map((p) => simplificar(p));
      // Objetos hechos solo de «detalles» (puestos, faroles, barriles): de lejos se simplifican en vez de desaparecer.
      if (lejos.every((l, k) => l === null || partes[k]!.material === 'Ventana' || partes[k]!.material === 'Fuego')) lejos = partes.map((p) => simplificar(p, true));
    }
    const anclas = new Map<string, THREE.Vector3[]>();
    const inv = new THREE.Matrix4().copy(objetivo.matrixWorld).invert();
    raiz.traverse((h) => {
      if ((h as THREE.Mesh).isMesh || h === raiz || h.children.length > 0 || !h.name) return;
      const v = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld).applyMatrix4(inv);
      let l = anclas.get(h.name);
      if (!l) anclas.set(h.name, (l = []));
      l.push(v);
    });
    return this.registrar(id, partes, lejos, anclas);
  }

  /** Se queda con el primer material de cada nombre; los duplicados de otros .glb se liberan. */
  private adoptar(nombre: string, mat: THREE.Material): void {
    const actual = this.materiales.get(nombre);
    if (actual === mat) return;
    if (actual) {
      // Duplicado: liberar sus texturas si no son las del material que se queda.
      const quedan = new Set<THREE.Texture>();
      for (const v of Object.values(actual)) if (v instanceof THREE.Texture) quedan.add(v);
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !quedan.has(v)) v.dispose();
      mat.dispose();
      return;
    }
    const std = mat as THREE.MeshStandardMaterial;
    std.vertexColors = true;
    if (std.alphaTest > 0 || std.transparent) {
      std.transparent = false;
      std.alphaTest = Math.max(std.alphaTest, 0.5);
      std.side = THREE.DoubleSide;
    }
    if (std.map) std.map.anisotropy = 4;
    this.materiales.set(nombre, mat);
  }

  /** Libera todo (geometrías de modelos y materiales compartidos). Solo al cerrar el juego o el banco. */
  dispose(): void {
    for (const m of this.modelos.values()) {
      const vistas = new Set<THREE.BufferGeometry>();
      for (const p of [...m.partes, ...m.lejos]) if (p && !vistas.has(p.geometria)) (vistas.add(p.geometria), p.geometria.dispose());
    }
    this.modelos.clear();
    for (const mat of this.materiales.values()) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
    this.materiales.clear();
    this.cargas.clear();
  }
}

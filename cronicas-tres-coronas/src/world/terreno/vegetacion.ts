// Vegetación instanciada (three): UNA BatchedMesh por especie y material para todo el mundo cargado (variantes y su
// LOD dentro del mismo lote → una llamada de dibujo con multi-draw) y otra para el impostor. Cada instancia cambia de
// nivel por distancia a la cámara (completo → LOD → impostor → oculto) con `setGeometryIdAt`/`setVisibleAt`, y el
// lote recorta por instancia contra el frustum (y contra la cámara de la sombra: árboles con sombra solo cerca).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { NATURALEZA, type IdEspecie } from '../../core/catalogo-mundo';
import type { QualityLevel } from '../../core/events';
import type { Instancia } from './colocacion';

/** Distancias (m) por calidad: completo < r1 ≤ LOD < r2 ≤ impostor; plantas pequeñas ocultas desde `pequenas`. */
export const DISTANCIAS: Record<QualityLevel, { r1: number; r2: number; pequenas: number; arbustos: number }> = {
  low: { r1: 9, r2: 32, pequenas: 20, arbustos: 40 },
  med: { r1: 13, r2: 45, pequenas: 30, arbustos: 60 },
  high: { r1: 20, r2: 65, pequenas: 42, arbustos: 85 },
};

/** Especies muy pesadas (12.000 triángulos): pasan antes al LOD y al impostor. */
const FACTOR_DISTANCIA: Partial<Record<IdEspecie, number>> = {
  retorcido: 0.7,
  'arbol-palido': 0.75,
  'roble-grande': 0.85,
};

interface Lote {
  malla: THREE.BatchedMesh;
  /** geometría por [variante][nivel 0 = completo, 1 = LOD]; -1 si no hay. */
  geos: number[][];
}

export interface Especie {
  id: IdEspecie;
  lotes: Lote[];
  impostor: { malla: THREE.BatchedMesh; geo: number } | null;
  tieneLod: boolean;
}

interface Registro {
  especie: Especie;
  variante: number;
  x: number;
  z: number;
  /** id en cada lote (mismo orden que especie.lotes) y en el impostor. */
  ids: number[];
  idImp: number;
  /** Nivel actual: 0 completo, 1 LOD, 2 impostor, 3 oculto. */
  nivel: number;
  pequena: boolean;
  arbusto: boolean;
}

/** Copia la geometría de una malla del glTF a Float32 (sin cuantizar) en el espacio del nodo raíz. */
function geometriaPlana(m: THREE.Mesh, raiz: THREE.Object3D): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const src = m.geometry;
  const copiar = (nombre: string, tam: number): void => {
    const a = src.getAttribute(nombre) as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    if (!a) return;
    const out = new Float32Array(a.count * tam);
    for (let i = 0; i < a.count; i++) {
      out[i * tam] = a.getX(i);
      if (tam > 1) out[i * tam + 1] = a.getY(i);
      if (tam > 2) out[i * tam + 2] = a.getZ(i);
    }
    g.setAttribute(nombre, new THREE.BufferAttribute(out, tam));
  };
  copiar('position', 3);
  copiar('normal', 3);
  copiar('uv', 2);
  if (src.getAttribute('color')) copiar('color', 3);
  else {
    const n = (g.getAttribute('position') as THREE.BufferAttribute).count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  }
  const idx = src.getIndex();
  if (idx) g.setIndex(Array.from(idx.array as ArrayLike<number>));
  else g.setIndex(Array.from({ length: (g.getAttribute('position') as THREE.BufferAttribute).count }, (_, i) => i));
  // Transformación del nodo (la cuantización mete escala/traslación en el nodo).
  raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
  return g;
}

function mallasDe(nodo: THREE.Object3D | undefined): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  nodo?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

export interface Vegetacion {
  readonly grupo: THREE.Group;
  readonly especies: ReadonlyMap<IdEspecie, Especie>;
  /** Carga los .glb (las especies que fallen se omiten). */
  cargar(base: string, ids: readonly IdEspecie[]): Promise<void>;
  /** Añade instancias; devuelve los manejadores para quitarlas. Las especies sin modelo se ignoran. */
  anadir(lista: readonly Instancia[]): number[];
  quitar(manejadores: readonly number[]): void;
  /** Reparte el cambio de nivel por distancia (hasta `maxPorLlamada` instancias por llamada). */
  actualizarNiveles(cx: number, cz: number, maxPorLlamada?: number): void;
  calidad: QualityLevel;
  readonly numInstancias: number;
  /** Lotes con instancias visibles (aprox. de llamadas de dibujo, sin contar sombras). */
  lotesActivos(): number;
  dispose(): void;
}

export function crearVegetacion(): Vegetacion {
  const grupo = new THREE.Group();
  grupo.name = 'vegetacion';
  const especies = new Map<IdEspecie, Especie>();
  const registros = new Map<number, Registro>();
  let siguiente = 1;
  let cursor: IterableIterator<Registro> | null = null;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const ARRIBA = new THREE.Vector3(0, 1, 0);

  const crecer = (b: THREE.BatchedMesh): void => {
    if (b.instanceCount >= b.maxInstanceCount) b.setInstanceCount(Math.ceil(b.maxInstanceCount * 2));
  };

  const fijarNivel = (r: Registro, nivel: number): void => {
    if (r.nivel === nivel) return;
    r.nivel = nivel;
    const e = r.especie;
    for (let k = 0; k < e.lotes.length; k++) {
      const lote = e.lotes[k]!;
      const id = r.ids[k]!;
      if (id < 0) continue;
      const g = lote.geos[r.variante]?.[nivel === 1 ? 1 : 0] ?? -1;
      const visible = nivel <= 1 && g >= 0;
      if (visible) lote.malla.setGeometryIdAt(id, g);
      lote.malla.setVisibleAt(id, visible);
    }
    if (e.impostor && r.idImp >= 0) e.impostor.malla.setVisibleAt(r.idImp, nivel === 2);
  };

  const nivelPara = (r: Registro, d2: number): number => {
    const D = DISTANCIAS[veg.calidad];
    if (r.pequena) return d2 < D.pequenas * D.pequenas ? 0 : 3;
    if (r.arbusto) return d2 < D.r1 * D.r1 ? 0 : d2 < D.arbustos * D.arbustos ? (r.especie.tieneLod ? 1 : 0) : 3;
    const f = FACTOR_DISTANCIA[r.especie.id] ?? 1;
    const f2 = f * f;
    if (d2 < D.r1 * D.r1 * f2) return 0;
    if (d2 < D.r2 * D.r2 * f2 && r.especie.tieneLod) return 1;
    return r.especie.impostor ? 2 : r.especie.tieneLod ? 1 : 0;
  };

  let ultimoX = Infinity;
  let ultimoZ = Infinity;

  const veg: Vegetacion = {
    grupo,
    especies,
    calidad: 'med',
    get numInstancias() {
      return registros.size;
    },
    async cargar(base, ids) {
      const cargador = new GLTFLoader();
      cargador.setMeshoptDecoder(MeshoptDecoder);
      await Promise.all(
        ids.map(async (id) => {
          if (especies.has(id)) return;
          let raiz: THREE.Object3D;
          try {
            raiz = (await cargador.loadAsync(`${base}naturaleza/${NATURALEZA[id].archivo}.glb`)).scene;
          } catch (err) {
            console.warn(`[terreno] sin modelo de ${id}`, err);
            return;
          }
          const cat = NATURALEZA[id];
          const pequena = !cat.lod;
          // Materiales (sin el del impostor) → un lote por material.
          const porMaterial = new Map<THREE.Material, { geos: (THREE.BufferGeometry | null)[][] }>();
          const nVar = cat.variantes;
          for (let v = 0; v < nVar; v++) {
            for (const [nivel, nombre] of [
              [0, `v${v}`],
              [1, `v${v}_lod`],
            ] as const) {
              for (const m of mallasDe(raiz.getObjectByName(nombre))) {
                const mat = m.material as THREE.Material;
                let e = porMaterial.get(mat);
                if (!e)
                  porMaterial.set(
                    mat,
                    (e = {
                      geos: Array.from({ length: nVar }, () => [null, null]),
                    }),
                  );
                e.geos[v]![nivel] = geometriaPlana(m, raiz);
              }
            }
          }
          const lotes: Lote[] = [];
          for (const [mat, { geos }] of porMaterial) {
            let vert = 0;
            let ind = 0;
            for (const fila of geos)
              for (const g of fila)
                if (g) {
                  vert += (g.getAttribute('position') as THREE.BufferAttribute).count;
                  ind += g.getIndex()!.count;
                }
            const malla = new THREE.BatchedMesh(pequena ? 4096 : 1024, vert, ind, mat);
            malla.name = `veg:${id}:${mat.name}`;
            malla.frustumCulled = false;
            malla.perObjectFrustumCulled = true;
            malla.sortObjects = false;
            const std = mat as THREE.MeshStandardMaterial;
            const hojas = std.alphaTest > 0;
            malla.castShadow = !pequena;
            malla.receiveShadow = !hojas;
            const ids = geos.map((fila) => fila.map((g) => (g ? malla.addGeometry(g) : -1)));
            grupo.add(malla);
            lotes.push({ malla, geos: ids });
          }
          let impostor: Especie['impostor'] = null;
          const nodoImp = mallasDe(raiz.getObjectByName('impostor'))[0];
          if (nodoImp) {
            const g = geometriaPlana(nodoImp, raiz);
            const malla = new THREE.BatchedMesh(
              2048,
              (g.getAttribute('position') as THREE.BufferAttribute).count,
              g.getIndex()!.count,
              nodoImp.material as THREE.Material,
            );
            malla.name = `veg:${id}:impostor`;
            malla.frustumCulled = false;
            malla.perObjectFrustumCulled = true;
            malla.sortObjects = false;
            malla.castShadow = false;
            malla.receiveShadow = false;
            impostor = { malla, geo: malla.addGeometry(g) };
            grupo.add(malla);
          }
          const tieneLod = lotes.some((l) => l.geos.some((f) => (f[1] ?? -1) >= 0));
          especies.set(id, { id, lotes, impostor, tieneLod });
        }),
      );
    },
    anadir(lista) {
      const out: number[] = [];
      for (const it of lista) {
        const e = especies.get(it.especie);
        if (!e) continue;
        q.setFromAxisAngle(ARRIBA, it.rot);
        m4.compose(p.set(it.x, it.y, it.z), q, s.set(it.escala, it.escala, it.escala));
        const ids: number[] = [];
        for (const lote of e.lotes) {
          const g = lote.geos[it.variante]?.[0] ?? -1;
          if (g < 0) {
            ids.push(-1);
            continue;
          }
          crecer(lote.malla);
          const id = lote.malla.addInstance(g);
          lote.malla.setMatrixAt(id, m4);
          lote.malla.setVisibleAt(id, false);
          ids.push(id);
        }
        let idImp = -1;
        if (e.impostor) {
          crecer(e.impostor.malla);
          idImp = e.impostor.malla.addInstance(e.impostor.geo);
          e.impostor.malla.setMatrixAt(idImp, m4);
          e.impostor.malla.setVisibleAt(idImp, false);
        }
        const cat = NATURALEZA[it.especie];
        const r: Registro = {
          especie: e,
          variante: it.variante,
          x: it.x,
          z: it.z,
          ids,
          idImp,
          nivel: -1,
          pequena: !cat.lod,
          arbusto: it.especie === 'arbusto' || it.especie === 'roca',
        };
        const h = siguiente++;
        registros.set(h, r);
        if (Number.isFinite(ultimoX)) fijarNivel(r, nivelPara(r, (it.x - ultimoX) ** 2 + (it.z - ultimoZ) ** 2));
        out.push(h);
      }
      cursor = null;
      return out;
    },
    quitar(manejadores) {
      for (const h of manejadores) {
        const r = registros.get(h);
        if (!r) continue;
        r.especie.lotes.forEach((l, k) => {
          const id = r.ids[k]!;
          if (id >= 0) l.malla.deleteInstance(id);
        });
        if (r.especie.impostor && r.idImp >= 0) r.especie.impostor.malla.deleteInstance(r.idImp);
        registros.delete(h);
      }
      cursor = null;
    },
    actualizarNiveles(cx, cz, maxPorLlamada = 4000) {
      ultimoX = cx;
      ultimoZ = cz;
      if (!cursor) cursor = registros.values();
      for (let k = 0; k < maxPorLlamada; k++) {
        const it = cursor.next();
        if (it.done) {
          cursor = null;
          return;
        }
        const r = it.value;
        fijarNivel(r, nivelPara(r, (r.x - cx) ** 2 + (r.z - cz) ** 2));
      }
    },
    lotesActivos() {
      let n = 0;
      for (const e of especies.values()) {
        for (const l of e.lotes) if (l.malla.instanceCount > 0) n++;
        if (e.impostor && e.impostor.malla.instanceCount > 0) n++;
      }
      return n;
    },
    dispose() {
      for (const e of especies.values()) {
        for (const l of e.lotes) l.malla.dispose();
        e.impostor?.malla.dispose();
      }
      especies.clear();
      registros.clear();
      grupo.removeFromParent();
    },
  };
  return veg;
}

// Lotes de dibujo: un BatchedMesh por (lote × material). Un lote es un pueblo, un lugar de interés o «caminos».
// Las casas repetidas comparten geometría dentro del lote (una geometría por variante y material, muchas
// instancias), así que equivalen a un InstancedMesh por (variante × material) pero en UNA sola llamada por material
// para todo el pueblo, con descarte por instancia (frustum) y LOD por instancia (setGeometryIdAt).
//
// La capacidad se reserva al crear el lote con TODOS sus elementos (de todas sus celdas); al cargar una celda se
// añaden sus instancias y al liberarla se borran (los huecos se reutilizan). Cuando no queda ninguna celda del lote
// cargada, el lote entero se libera (BatchedMesh y sus texturas internas; los materiales son compartidos).
import * as THREE from 'three';
import type { CatalogoModelos, Modelo, Parte } from './modelos';

interface Instancia {
  readonly malla: THREE.BatchedMesh;
  readonly id: number;
  readonly cerca: number;
  /** −1 = de lejos no se dibuja. */
  readonly lejos: number;
  readonly x: number;
  readonly z: number;
  /** Radio (m) para la distancia de LOD (las piezas grandes cambian más tarde). */
  readonly radio: number;
  nivel: 0 | 1 | 2;
  /** Copia en el lote de sombra (geometría lejana), si hay. */
  readonly sombra: { malla: THREE.BatchedMesh; id: number } | null;
}

interface MallaMaterial {
  readonly malla: THREE.BatchedMesh;
  readonly geos: Map<THREE.BufferGeometry, number>;
  /** Proyector de sombra con las geometrías lejanas (solo en la capa de sombra). */
  readonly sombra: { malla: THREE.BatchedMesh; geos: Map<THREE.BufferGeometry, number> } | null;
}

export interface Reserva {
  /** Modelos y cuántas instancias de cada uno tendrá el lote como mucho. */
  readonly usos: ReadonlyMap<Modelo, number>;
}

export interface OpcionesInstancia {
  color?: THREE.Color;
  /** Distancia extra antes de pasar a lejos (piezas grandes: palacio, templo, muralla). */
  radio?: number;
}

/** Distancias de LOD (m): cerca < `D_LEJOS` ≤ lejos < `dOculto` (distancia de visión + margen). */
export const D_LEJOS = 45;

/** Materiales que no proyectan sombra (detalles pequeños y emisivos): la sombra solo la dan muros y tejados. */
const SIN_SOMBRA = new Set(['Ventana', 'Fuego', 'Agua', 'MetalOrnaments', 'Trim_Metal', 'Trim_Props', 'Trim_Furniture', 'Trim_Cloth', 'Vine', 'Toldo', 'Estandarte', 'Cartel']);

export class Lote {
  readonly grupo = new THREE.Group();
  private readonly mallas = new Map<string, MallaMaterial>();
  private readonly porCelda = new Map<string, Instancia[]>();
  private readonly todas = new Set<Instancia>();
  readonly celdas = new Set<string>();

  constructor(
    readonly clave: string,
    reserva: Reserva,
    catalogo: CatalogoModelos,
    private readonly sombras: boolean,
    /**
     * Capa (1..31) de los proyectores de sombra baratos: si se da, la sombra la proyecta una copia con la geometría
     * lejana (≈ 20 % de triángulos) que solo ve la cámara de sombra (hay que activar esa capa en
     * `sol.shadow.camera.layers`); si no, proyecta la malla visible.
     */
    private readonly capaSombra: number | null = null,
  ) {
    this.grupo.name = `pueblos:${clave}`;
    // Cuentas por material: vértices e índices de geometrías únicas (cerca + lejos) e instancias.
    const cuentas = new Map<string, { v: number; i: number; n: number; geos: Set<THREE.BufferGeometry>; sv: number; si: number; sn: number; sgeos: Set<THREE.BufferGeometry> }>();
    const contar = (p: Parte, instancias: number): void => {
      let c = cuentas.get(p.material);
      if (!c) cuentas.set(p.material, (c = { v: 0, i: 0, n: 0, geos: new Set(), sv: 0, si: 0, sn: 0, sgeos: new Set() }));
      c.n += instancias;
    };
    const geo = (p: Parte | null): void => {
      if (!p) return;
      const c = cuentas.get(p.material)!;
      if (c.geos.has(p.geometria)) return;
      c.geos.add(p.geometria);
      c.v += p.geometria.getAttribute('position').count;
      c.i += p.geometria.getIndex()!.count;
    };
    for (const [m, n] of reserva.usos) {
      m.partes.forEach((p, k) => {
        contar(p, n);
        geo(p);
        const l = m.lejos[k];
        if (l && l.material === p.material) {
          geo(l);
          const c = cuentas.get(p.material)!;
          c.sn += n;
          if (!c.sgeos.has(l.geometria)) {
            c.sgeos.add(l.geometria);
            c.sv += l.geometria.getAttribute('position').count;
            c.si += l.geometria.getIndex()!.count;
          }
        }
      });
    }
    for (const [nombre, c] of cuentas) {
      const material = catalogo.material(nombre);
      const malla = new THREE.BatchedMesh(Math.max(1, c.n), Math.max(3, c.v), Math.max(3, c.i), material);
      malla.name = `${clave}:${nombre}`;
      malla.frustumCulled = false; // el descarte va por instancia
      malla.perObjectFrustumCulled = true;
      malla.sortObjects = false;
      const std = material as THREE.MeshStandardMaterial;
      const hojas = std.alphaTest > 0;
      const proyecta = sombras && !SIN_SOMBRA.has(nombre);
      malla.castShadow = proyecta && capaSombra === null;
      malla.receiveShadow = sombras && !hojas;
      const geos = new Map<THREE.BufferGeometry, number>();
      for (const g of c.geos) geos.set(g, malla.addGeometry(g));
      let sombra: MallaMaterial['sombra'] = null;
      if (proyecta && capaSombra !== null && c.sn > 0) {
        const ms = new THREE.BatchedMesh(c.sn, Math.max(3, c.sv), Math.max(3, c.si), material);
        ms.name = `${clave}:${nombre}:sombra`;
        ms.frustumCulled = false;
        ms.perObjectFrustumCulled = true;
        ms.sortObjects = false;
        ms.castShadow = true;
        ms.receiveShadow = false;
        ms.layers.set(capaSombra);
        const sg = new Map<THREE.BufferGeometry, number>();
        for (const g of c.sgeos) sg.set(g, ms.addGeometry(g));
        sombra = { malla: ms, geos: sg };
        this.grupo.add(ms);
      }
      this.mallas.set(nombre, { malla, geos, sombra });
      this.grupo.add(malla);
    }
  }

  /** Añade una instancia de `modelo` con la matriz dada a la celda `celda`. */
  anadir(celda: string, modelo: Modelo, matriz: THREE.Matrix4, op: OpcionesInstancia = {}): void {
    let lista = this.porCelda.get(celda);
    if (!lista) this.porCelda.set(celda, (lista = []));
    this.celdas.add(celda);
    const x = matriz.elements[12]!;
    const z = matriz.elements[14]!;
    modelo.partes.forEach((p, k) => {
      const mm = this.mallas.get(p.material);
      if (!mm) throw new Error(`[pueblos] ${this.clave}: material ${p.material} sin reservar`);
      const cerca = mm.geos.get(p.geometria);
      if (cerca === undefined) throw new Error(`[pueblos] ${this.clave}: geometría de ${modelo.id} sin reservar`);
      const l = modelo.lejos[k];
      const lejos = l ? (mm.geos.get(l.geometria) ?? cerca) : -1;
      const id = mm.malla.addInstance(cerca);
      mm.malla.setMatrixAt(id, matriz);
      if (op.color) mm.malla.setColorAt(id, op.color);
      let sombra: Instancia['sombra'] = null;
      if (mm.sombra && l) {
        const g = mm.sombra.geos.get(l.geometria);
        if (g !== undefined) {
          const sid = mm.sombra.malla.addInstance(g);
          mm.sombra.malla.setMatrixAt(sid, matriz);
          sombra = { malla: mm.sombra.malla, id: sid };
        }
      }
      const ins: Instancia = { malla: mm.malla, id, cerca, lejos, x, z, radio: op.radio ?? 0, nivel: 0, sombra };
      lista.push(ins);
      this.todas.add(ins);
    });
  }

  /** Quita las instancias de una celda. Devuelve true si el lote se ha quedado sin celdas. */
  quitarCelda(celda: string): boolean {
    const lista = this.porCelda.get(celda);
    if (lista) {
      for (const ins of lista) {
        ins.malla.deleteInstance(ins.id);
        ins.sombra?.malla.deleteInstance(ins.sombra.id);
        this.todas.delete(ins);
      }
      this.porCelda.delete(celda);
    }
    this.celdas.delete(celda);
    return this.celdas.size === 0;
  }

  /**
   * LOD por instancia según la distancia (en planta) al foco: cerca, lejos (simplificado o sin detalles) u oculto.
   * Barato (un bucle sobre las instancias vivas); se llama cada pocos fotogramas.
   */
  actualizarLod(fx: number, fz: number, dOculto: number): void {
    for (const ins of this.todas) {
      const d = Math.hypot(ins.x - fx, ins.z - fz) - ins.radio;
      // Histéresis de 6 m para no parpadear en el borde.
      const umbral = ins.nivel === 0 ? D_LEJOS + 6 : D_LEJOS;
      let nivel: 0 | 1 | 2 = d < umbral ? 0 : d < dOculto ? 1 : 2;
      if (nivel === 1 && ins.lejos < 0) nivel = 2;
      if (nivel === ins.nivel) continue;
      if (nivel === 2) ins.malla.setVisibleAt(ins.id, false);
      else {
        if (ins.nivel === 2) ins.malla.setVisibleAt(ins.id, true);
        ins.malla.setGeometryIdAt(ins.id, nivel === 0 ? ins.cerca : ins.lejos);
      }
      ins.nivel = nivel;
    }
  }

  /** Instancias vivas (para el panel del banco). */
  get instancias(): number {
    return this.todas.size;
  }

  dispose(): void {
    this.grupo.removeFromParent();
    for (const { malla, sombra } of this.mallas.values()) {
      malla.dispose();
      sombra?.malla.dispose();
    }
    this.mallas.clear();
    this.todas.clear();
    this.porCelda.clear();
  }
}

export { type Parte };

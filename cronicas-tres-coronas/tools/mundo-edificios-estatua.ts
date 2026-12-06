/**
 * Estatua de Santa Lumen para la fuente de Castelvar: el cuerpo base de Quaternius (Universal Base Characters,
 * «Superhero_Female») en la pose del primer fotograma de `Idle_Torch_Loop` (Universal Animation Library), con la
 * piel horneada en la CPU, más una túnica y un velo generados por código (revolución con pliegues) y una llama de
 * piedra en la mano alzada. Todo con el material `Estatua` (piedra clara).
 */
import { NodeIO, type Node as GNode } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import type { Constructor } from './mundo-edificios-geo';

const UBC = 'assets-raw/quaternius/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf';
const UAL = 'assets-raw/quaternius/anims/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb';
const CLIP = 'Idle_Torch_Loop';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

interface CuerpoPosado {
  pos: number[];
  nor: number[];
  uv: number[];
  idx: number[];
  /** Vértice de brazo o cabeza (lo que queda a la vista fuera de la túnica). */
  visible: boolean[];
  huesos: Map<string, THREE.Vector3>;
}

async function posar(): Promise<CuerpoPosado> {
  const doc = await io.read(UBC);
  const anim = await io.read(UAL);
  const clip = anim.getRoot().listAnimations().find((a) => a.getName() === CLIP);
  if (!clip) throw new Error(`Sin clip ${CLIP}`);
  const skin = doc.getRoot().listSkins()[0]!;
  const porNombre = new Map<string, GNode>();
  for (const j of skin.listJoints()) porNombre.set(j.getName(), j);
  // Solo rotaciones (las traslaciones del clip son del esqueleto de la animación).
  for (const ch of clip.listChannels()) {
    if (ch.getTargetPath() !== 'rotation') continue;
    const n = porNombre.get(ch.getTargetNode()!.getName());
    if (!n) continue;
    const out = ch.getSampler()!.getOutput()!;
    n.setRotation(out.getElement(0, []) as unknown as [number, number, number, number]);
  }
  const joints = skin.listJoints();
  const ibm = skin.getInverseBindMatrices()!;
  const mats = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
  const huesos = new Map<string, THREE.Vector3>();
  for (const j of joints) huesos.set(j.getName(), new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(j.getWorldMatrix())));
  const r: CuerpoPosado = { pos: [], nor: [], uv: [], idx: [], visible: [], huesos };
  const nombres = joints.map((j) => j.getName());
  const malla = doc.getRoot().listMeshes().find((m) => m.getName() === 'Superhero_Female')!;
  for (const pr of malla.listPrimitives()) {
    const P = pr.getAttribute('POSITION')!, N = pr.getAttribute('NORMAL')!, U = pr.getAttribute('TEXCOORD_0')!;
    const J = pr.getAttribute('JOINTS_0')!, W = pr.getAttribute('WEIGHTS_0')!;
    const base = r.pos.length / 3;
    const e: number[] = [], jj: number[] = [], ww: number[] = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), acc = new THREE.Vector3(), accN = new THREE.Vector3(), t = new THREE.Vector3();
    const m3 = new THREE.Matrix3();
    for (let i = 0; i < P.getCount(); i++) {
      v.fromArray(P.getElement(i, e));
      n.fromArray(N.getElement(i, e));
      J.getElement(i, jj);
      W.getElement(i, ww);
      acc.set(0, 0, 0);
      accN.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = ww[k]!;
        if (w <= 0) continue;
        const M = mats[jj[k]!]!;
        acc.addScaledVector(t.copy(v).applyMatrix4(M), w);
        accN.addScaledVector(t.copy(n).applyMatrix3(m3.setFromMatrix4(M)), w);
      }
      accN.normalize();
      let kmax = 0;
      for (let k = 1; k < 4; k++) if (ww[k]! > ww[kmax]!) kmax = k;
      const hueso = nombres[jj[kmax]!]!;
      r.visible.push(/arm|hand|index|thumb|middle|ring|pinky|Head|neck/.test(hueso) && !/upperarm/.test(hueso) || /lowerarm|hand/.test(hueso));
      r.pos.push(acc.x, acc.y, acc.z);
      r.nor.push(accN.x, accN.y, accN.z);
      const u = U.getElement(i, e);
      r.uv.push(u[0]! * 2, u[1]! * 2);
    }
    const ix = pr.getIndices()!.getArray()!;
    for (let i = 0; i < ix.length; i++) r.idx.push(base + ix[i]!);
  }
  return r;
}

/** Añade la estatua (de pie, mirando a +Z) con los pies en `base` y una altura total `alto`. */
export async function estatuaSantaLumen(c: Constructor, base: readonly [number, number, number], alto: number): Promise<void> {
  const cuerpo = await posar();
  let ymin = Infinity, ymax = -Infinity;
  for (let i = 1; i < cuerpo.pos.length; i += 3) {
    ymin = Math.min(ymin, cuerpo.pos[i]!);
    ymax = Math.max(ymax, cuerpo.pos[i]!);
  }
  const altoCuerpo = ymax - ymin;
  const k = (alto * 0.94) / altoCuerpo;
  const pelvis = cuerpo.huesos.get('pelvis')!;
  const cuello = cuerpo.huesos.get('neck_01')!;
  const m = new THREE.Matrix4().makeTranslation(base[0], base[1], base[2]).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-pelvis.x, -ymin, -pelvis.z));
  // Túnica ajustada: para cada rodaja de altura y cada sector angular, el radio máximo de los vértices que quedan
  // tapados (todo menos antebrazos, manos, cuello y cabeza), con margen, suavizado y algo de vuelo hacia los pies.
  const cabeza = cuerpo.huesos.get('Head')!;
  const yTop = cuello.y - ymin + 0.01 * altoCuerpo;
  const F = 22, S = 28;
  const rad = Array.from({ length: F + 1 }, () => new Array<number>(S).fill(0));
  const nv = cuerpo.pos.length / 3;
  for (let i = 0; i < nv; i++) {
    if (cuerpo.visible[i]) continue;
    const x = cuerpo.pos[i * 3]! - pelvis.x, y = cuerpo.pos[i * 3 + 1]! - ymin, z = cuerpo.pos[i * 3 + 2]! - pelvis.z;
    const f = Math.round((Math.min(y, yTop) / yTop) * F);
    const a = Math.atan2(x, z);
    const s = ((Math.round((a / (Math.PI * 2)) * S) % S) + S) % S;
    const r = Math.hypot(x, z);
    for (const df of [-1, 0, 1]) {
      const ff = f + df;
      if (ff >= 0 && ff <= F) rad[ff]![s] = Math.max(rad[ff]![s]!, r);
    }
  }
  // Rellenar sectores vacíos y suavizar.
  for (let f = 0; f <= F; f++) {
    const fila = rad[f]!;
    const mx = Math.max(...fila);
    for (let s = 0; s < S; s++) if (fila[s]! < mx * 0.4) fila[s] = mx * 0.6;
    for (let pasada = 0; pasada < 2; pasada++) {
      const cp = fila.slice();
      for (let s = 0; s < S; s++) fila[s] = Math.max(cp[s]!, (cp[(s + S - 1) % S]! + 2 * cp[s]! + cp[(s + 1) % S]!) / 4);
    }
  }
  // Vuelo hacia los pies: nunca más estrecha que la rodaja de encima (falda en campana).
  for (let f = F - 1; f >= 0; f--) for (let s = 0; s < S; s++) rad[f]![s] = Math.max(rad[f]![s]!, rad[f + 1]![s]! * (f < F * 0.5 ? 1.03 : 0.95));
  const margen = 0.012 * altoCuerpo;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ti: number[] = [];
  for (let f = 0; f <= F; f++) {
    const y = (yTop * f) / F;
    for (let s = 0; s <= S; s++) {
      const a = (s / S) * Math.PI * 2;
      const pliegue = 1 + 0.06 * Math.sin(a * 11) * Math.max(0, 1 - (2 * f) / F);
      const r = (rad[f]![s % S]! + margen) * pliegue * (f === F ? 0.75 : 1);
      pos.push(pelvis.x + Math.sin(a) * r, ymin + y, pelvis.z + Math.cos(a) * r);
      nor.push(Math.sin(a), 0.1, Math.cos(a));
      uv.push((s / S) * 2, (y / altoCuerpo) * 3);
    }
  }
  for (let f = 0; f < F; f++)
    for (let s = 0; s < S; s++) {
      const a = f * (S + 1) + s, b = a + S + 1;
      ti.push(a, a + 1, b, b, a + 1, b + 1);
    }
  c.anadirArrays('Estatua', pos, nor, uv, null, ti, m);
  // Del cuerpo solo quedan antebrazos, manos, cuello y cabeza.
  const idx: number[] = [];
  for (let t = 0; t < cuerpo.idx.length; t += 3) {
    const a = cuerpo.idx[t]!, b = cuerpo.idx[t + 1]!, d = cuerpo.idx[t + 2]!;
    if (cuerpo.visible[a] || cuerpo.visible[b] || cuerpo.visible[d]) idx.push(a, b, d);
  }
  c.anadirArrays('Estatua', cuerpo.pos, cuerpo.nor, cuerpo.uv, null, idx, m);
  // Capucha / velo: elipsoide algo mayor que la cabeza, abierto por la cara, que cae hasta los hombros.
  const hc = altoCuerpo * 0.072;
  const vp: number[] = [], vn: number[] = [], vi: number[] = [];
  const nl = 20, nf = 12;
  const centro = new THREE.Vector3(cabeza.x, cabeza.y + hc * 0.75, cabeza.z - hc * 0.12);
  const dentroCara = (fi: number, a: number) => fi > 0.32 * Math.PI && Math.cos(a) > 0.45;
  for (let f = 0; f <= nf; f++) {
    const fi = (f / nf) * Math.PI * 0.85;
    for (let s = 0; s <= nl; s++) {
      const a = (s / nl) * Math.PI * 2;
      const ens = 1 + 0.9 * Math.max(0, (fi - 0.5 * Math.PI) / (0.35 * Math.PI)) ** 1.5;
      const x = Math.sin(fi) * Math.sin(a) * hc * 1.12 * ens;
      const z = Math.sin(fi) * Math.cos(a) * hc * 1.2 * ens;
      const y = Math.cos(fi) * hc * 1.3 - Math.max(0, fi - 0.5 * Math.PI) * hc * 1.2;
      vp.push(centro.x + x, centro.y + y, centro.z + z);
      vn.push(Math.sin(fi) * Math.sin(a), Math.cos(fi), Math.sin(fi) * Math.cos(a));
    }
  }
  for (let f = 0; f < nf; f++)
    for (let s = 0; s < nl; s++) {
      const fi = ((f + 0.5) / nf) * Math.PI * 0.85, a = ((s + 0.5) / nl) * Math.PI * 2;
      if (dentroCara(fi, a)) continue;
      const i0 = f * (nl + 1) + s, i1 = i0 + nl + 1;
      vi.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1);
    }
  c.anadirArrays('Estatua', vp, vn, vp.map((v, i) => (i % 3 === 2 ? 0 : v * 2)).filter((_, i) => i % 3 !== 2), null, vi, m);
  // Llama de piedra sobre la mano alzada y ancla de luz.
  const manos = ['hand_l', 'hand_r'].map((n) => cuerpo.huesos.get(n)!.clone());
  const mano = manos[0]!.y > manos[1]!.y ? manos[0]! : manos[1]!;
  const pm = mano.clone().applyMatrix4(m);
  const e = k * 0.75;
  c.revolucion('Estatua', [pm.x, pm.y + 0.06 * e, pm.z + 0.02 * e], [[0.025 * e, 0], [0.04 * e, 0.12 * e], [0.07 * e, 0.17 * e], [0.075 * e, 0.24 * e], [0.035 * e, 0.36 * e], [0.004, 0.46 * e]], 10);
  c.ancla('luz', [pm.x, pm.y + 0.35 * e, pm.z]);
}

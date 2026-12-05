// Preparación de modelos heroicos (Quaternius, entrega 1b) para el cargador: escalas de raza en los huesos,
// ajuste de la pelvis de las animaciones a la longitud de pierna de cada modelo, clips con los nombres KayKit que
// pide el animador, y el agarre de las armas en la mano.
import * as THREE from 'three';
import { ESCALAS_RAZA, RECETAS_HEROICAS, type IdHeroico, type EscalaRaza } from '../content/personajes-heroicos';
import { DURACION_KAYKIT, EQUIVALENCIAS_HEROICAS } from './clips-heroicos';

export function esHeroico(id: string): id is IdHeroico {
  return Object.hasOwn(RECETAS_HEROICAS, id);
}

export function escalaDe(id: IdHeroico): EscalaRaza {
  return ESCALAS_RAZA[RECETAS_HEROICAS[id].raza];
}

/**
 * Escala un hueso de forma uniforme sin agrandar a sus hijos (cada hijo recibe la inversa): así las clavículas
 * ensanchan hombros sin alargar brazos y el pecho se abulta sin agrandar la cabeza.
 */
function escalarSoloHueso(h: THREE.Object3D | undefined, s: number): void {
  if (!h || s === 1) return;
  h.scale.multiplyScalar(s);
  for (const c of h.children) if ((c as THREE.Bone).isBone) c.scale.multiplyScalar(1 / s);
}

/** Aplica las escalas de raza a los huesos de la plantilla (los clones las heredan). */
export function aplicarRaza(escena: THREE.Object3D, e: EscalaRaza): void {
  const b = (n: string): THREE.Object3D | undefined => escena.getObjectByName(n);
  escalarSoloHueso(b('clavicle_l'), e.hombros);
  escalarSoloHueso(b('clavicle_r'), e.hombros);
  escalarSoloHueso(b('spine_03'), e.torso);
  // Piernas: el muslo escala la pierna entera; el pie se compensa para no cambiar de talla.
  for (const lado of ['l', 'r']) {
    const muslo = b(`thigh_${lado}`);
    if (muslo && e.piernas !== 1) {
      muslo.scale.multiplyScalar(e.piernas);
      const pie = b(`foot_${lado}`);
      pie?.scale.multiplyScalar(1 / e.piernas);
    }
  }
  escena.updateMatrixWorld(true);
}

/**
 * Medidas de reposo de un esqueleto: altura de la pelvis y del tobillo en el espacio de `root` (el padre de la
 * pelvis, donde viven las pistas de posición). `eje` es la componente que apunta hacia arriba en ese espacio
 * (en Quaternius `root` está girado −90° en X: arriba es Z).
 */
export interface ReposoPierna {
  pelvis: number;
  tobillo: number;
  eje: 0 | 1 | 2;
}

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
export function medirPierna(escena: THREE.Object3D): ReposoPierna | null {
  const pelvis = escena.getObjectByName('pelvis');
  const pie = escena.getObjectByName('foot_l');
  const raiz = escena.getObjectByName('root');
  if (!pelvis || !pie || !raiz) return null;
  escena.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  raiz.getWorldQuaternion(_q).invert();
  const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(_q);
  const abs = [Math.abs(arriba.x), Math.abs(arriba.y), Math.abs(arriba.z)];
  const eje = (abs[0]! > abs[1]! && abs[0]! > abs[2]! ? 0 : abs[1]! > abs[2]! ? 1 : 2) as 0 | 1 | 2;
  const alto = (o: THREE.Object3D): number => _p.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv).getComponent(eje) * Math.sign(arriba.getComponent(eje));
  return { pelvis: alto(pelvis), tobillo: alto(pie), eje };
}

/**
 * Pista de posición de la pelvis adaptada a otro esqueleto: la altura sobre el tobillo se escala por la razón de
 * longitudes de pierna (así un enano no flota ni un orco se hunde), y el desplazamiento horizontal igual.
 */
export function adaptarPelvis(valores: Float32Array | number[], anim: ReposoPierna, modelo: ReposoPierna): void {
  const r = (modelo.pelvis - modelo.tobillo) / Math.max(1e-3, anim.pelvis - anim.tobillo);
  const e = modelo.eje;
  for (let i = 0; i < valores.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = valores[i + k] ?? 0;
      valores[i + k] = k === e ? modelo.tobillo + (v - anim.tobillo) * r : v * r;
    }
}

/**
 * Clips de un modelo heroico con los nombres KayKit que pide el animador. Cada nombre recibe su propio clip
 * (clonado) para que dos estados que comparten animación (p. ej. las cuatro esquivas → Roll) no compartan acción.
 */
export function clipsHeroicos(
  base: readonly THREE.AnimationClip[],
  anim: ReposoPierna | null,
  modelo: ReposoPierna | null,
): Map<string, THREE.AnimationClip> {
  const porNombre = new Map(base.map((c) => [c.name, c] as const));
  const adaptados = new Map<string, THREE.AnimationClip>();
  const adaptar = (nombre: string): THREE.AnimationClip | undefined => {
    let c = adaptados.get(nombre);
    if (c) return c;
    const orig = porNombre.get(nombre);
    if (!orig) return undefined;
    c = orig.clone();
    if (anim && modelo)
      for (const t of c.tracks) if (t.name === 'pelvis.position') adaptarPelvis(t.values as Float32Array, anim, modelo);
    adaptados.set(nombre, c);
    return c;
  };
  const out = new Map<string, THREE.AnimationClip>();
  for (const [kaykit, hq] of Object.entries(EQUIVALENCIAS_HEROICAS)) {
    const c = adaptar(hq);
    if (!c) continue;
    const copia = c.clone();
    copia.name = kaykit;
    reajustarDuracion(copia, DURACION_KAYKIT[kaykit]);
    out.set(kaykit, copia);
  }
  // También por su nombre propio (para `clip:` forzados y el banco).
  for (const c of base) {
    const a = adaptar(c.name);
    if (a && !out.has(c.name)) out.set(c.name, a);
  }
  return out;
}

/** Escala los tiempos de un clip para que dure `objetivo` segundos (si se da). */
export function reajustarDuracion(clip: THREE.AnimationClip, objetivo: number | undefined): void {
  if (!objetivo || clip.duration <= 0) return;
  const f = objetivo / clip.duration;
  for (const t of clip.tracks) for (let i = 0; i < t.times.length; i++) t.times[i] = (t.times[i] ?? 0) * f;
  clip.duration = objetivo;
}

/** Armas que van en la mano izquierda. */
export function vaALaIzquierda(arma: string): boolean {
  return /Shield|Offhand|Spellbook/.test(arma);
}

/**
 * Agarre: transforma el espacio de `handslot` KayKit (donde se exportaron las armas) al hueso de la mano de
 * Quaternius. Ajustado mirando el banco heroico (bancos/heroicos.html?fila=clases&cerca=1).
 */
export const AGARRE: Record<'r' | 'l', { posicion: [number, number, number]; rotacion: [number, number, number] }> & {
  escala: number;
} = {
  r: { posicion: [0.0, 0.08, 0.03], rotacion: [0, 0, 0] },
  l: { posicion: [0.0, 0.08, 0.03], rotacion: [0, 0, 0] },
  /** Las armas KayKit son de muñeco: en manos realistas se reducen. */
  escala: 0.6,
};

/** Giro extra de algunas armas respecto al agarre (radianes X, Y, Z): el bastón se lleva con la gema arriba. */
export const GIRO_ARMA: Readonly<Record<string, readonly [number, number, number]>> = {
  '2H_Staff': [Math.PI, 0, 0],
  '1H_Wand': [Math.PI, 0, 0],
  Skeleton_Staff: [Math.PI, 0, 0],
};

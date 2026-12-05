/**
 * Geometría generada por código para la tubería de personajes (tools/heroes.ts): el esqueleto de los no-muertos
 * (cráneo, costillas, columna, pelvis, huesos largos, manos y pies) y la capa de los héroes.
 *
 * Todo se construye en el espacio de reposo del esqueleto Quaternius «Regular» (metros, +Y arriba, +Z hacia la
 * cara, pose en T) y cada vértice se pega a uno o dos huesos por nombre. Así las piezas siguen las mismas
 * animaciones que el héroe sin pasar por Blender.
 */
import * as THREE from 'three';

export type CeldaProcedural = 'hueso' | 'cuenca' | 'capa';

/** Hasta dos huesos por vértice: [nombre, peso]. */
export type PesoVertice = readonly (readonly [string, number])[];

export interface PiezaProcedural {
  celda: CeldaProcedural;
  pos: THREE.Vector3[];
  nor: THREE.Vector3[];
  pesos: PesoVertice[];
  idx: number[];
}

/** Posición de reposo (mundo) de cada hueso del maestro, por nombre. */
export type Reposo = (hueso: string) => THREE.Vector3;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const rigido = (h: string): PesoVertice => [[h, 1]];

function nueva(celda: CeldaProcedural): PiezaProcedural {
  return { celda, pos: [], nor: [], pesos: [], idx: [] };
}

/**
 * Tubo a lo largo de una polilínea, con un radio por punto y tapas en los extremos. Los marcos se transportan en
 * paralelo para que no se retuerza.
 */
function tubo(p: PiezaProcedural, puntos: THREE.Vector3[], radios: number[], peso: (i: number) => PesoVertice, seg = 6): void {
  const n = puntos.length;
  const base = p.pos.length;
  let u = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = puntos[Math.min(n - 1, i + 1)]!.clone().sub(puntos[Math.max(0, i - 1)]!).normalize();
    if (i === 0) {
      u = Math.abs(t.y) < 0.9 ? V(0, 1, 0).cross(t) : V(1, 0, 0).cross(t);
      u.normalize();
    } else {
      u.addScaledVector(t, -u.dot(t)).normalize();
    }
    const v = t.clone().cross(u).normalize();
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const nn = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      p.pos.push(puntos[i]!.clone().addScaledVector(nn, radios[i]!));
      p.nor.push(nn);
      p.pesos.push(peso(i));
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let s = 0; s < seg; s++) {
      const a = base + i * seg + s;
      const b = base + i * seg + ((s + 1) % seg);
      p.idx.push(a, b, b + seg, a, b + seg, a + seg);
    }
  // Tapas.
  for (const [i, signo] of [[0, -1], [n - 1, 1]] as const) {
    const t = puntos[Math.min(n - 1, i + 1)]!.clone().sub(puntos[Math.max(0, i - 1)]!).normalize().multiplyScalar(signo);
    const c = p.pos.length;
    p.pos.push(puntos[i]!.clone().addScaledVector(t, radios[i]! * 0.6));
    p.nor.push(t);
    p.pesos.push(peso(i));
    for (let s = 0; s < seg; s++) {
      const a = base + i * seg + s;
      const b = base + i * seg + ((s + 1) % seg);
      if (signo > 0) p.idx.push(a, b, c);
      else p.idx.push(b, a, c);
    }
  }
}

/** Elipsoide (opcionalmente girado). */
function bola(p: PiezaProcedural, centro: THREE.Vector3, radios: THREE.Vector3, peso: PesoVertice, giro?: THREE.Euler, seg = 10, anillos = 7): void {
  const base = p.pos.length;
  const q = new THREE.Quaternion().setFromEuler(giro ?? new THREE.Euler());
  for (let a = 0; a <= anillos; a++) {
    const fi = (a / anillos) * Math.PI;
    for (let s = 0; s <= seg; s++) {
      const th = (s / seg) * Math.PI * 2;
      const d = V(Math.sin(fi) * Math.cos(th), Math.cos(fi), Math.sin(fi) * Math.sin(th));
      p.pos.push(d.clone().multiply(radios).applyQuaternion(q).add(centro));
      p.nor.push(d.clone().divide(radios).normalize().applyQuaternion(q));
      p.pesos.push(peso);
    }
  }
  for (let a = 0; a < anillos; a++)
    for (let s = 0; s < seg; s++) {
      const i0 = base + a * (seg + 1) + s;
      const i1 = i0 + 1;
      const j0 = i0 + seg + 1;
      const j1 = j0 + 1;
      p.idx.push(i0, j0, i1, i1, j0, j1);
    }
}

/** Hueso largo de a a b: caña fina con cabezas gruesas en los extremos. */
function huesoLargo(p: PiezaProcedural, a: THREE.Vector3, b: THREE.Vector3, r: number, peso: PesoVertice, cabezas = [1.7, 1.5], seg = 7): void {
  const ts = [0, 0.05, 0.16, 0.5, 0.84, 0.95, 1];
  const rs = [r * 0.7, r * cabezas[0]!, r * 1.05, r * 0.92, r * 1.05, r * cabezas[1]!, r * 0.7];
  tubo(p, ts.map((t) => a.clone().lerp(b, t)), rs, () => peso, seg);
}

/** Hueso más cercano de la columna para una altura dada (los vértices de la columna siguen a su tramo). */
function huesoColumna(y: number, R: Reposo): string {
  const tramos = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01'] as const;
  let mejor: string = tramos[0];
  for (const t of tramos) if (R(t).y <= y + 0.01) mejor = t;
  return mejor;
}

/** Esqueleto completo de no-muerto. Devuelve una pieza de hueso y otra de cuencas (oscuras). */
export function esqueletoProcedural(R: Reposo): PiezaProcedural[] {
  const h = nueva('hueso');
  const c = nueva('cuenca');
  const cab = R('Head');
  const enCabeza = (x: number, y: number, z: number): THREE.Vector3 => cab.clone().add(V(x, y, z));
  const H = rigido('Head');

  // ---- Cráneo (medidas relativas al hueso Head, como las de la cara del pack). ----
  bola(h, enCabeza(0, 0.118, -0.008), V(0.074, 0.088, 0.096), H, undefined, 14, 10);
  bola(h, enCabeza(0, 0.062, 0.052), V(0.056, 0.05, 0.058), H, undefined, 12, 8);
  for (const s of [-1, 1]) {
    // Pómulos y arcos de las sienes.
    bola(h, enCabeza(0.047 * s, 0.068, 0.064), V(0.015, 0.012, 0.024), H);
    // Cuencas de los ojos y agujero de la nariz (oscuros, a ras de la cara).
    bola(c, enCabeza(0.029 * s, 0.09, 0.09), V(0.019, 0.018, 0.012), H);
  }
  bola(c, enCabeza(0, 0.054, 0.108), V(0.011, 0.016, 0.007), H);
  // Dientes de arriba y de abajo.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8 - 0.5) * 1.6;
    const x = Math.sin(a) * 0.034;
    const z = 0.064 + Math.cos(a) * 0.04;
    bola(h, enCabeza(x, 0.029, z), V(0.0055, 0.009, 0.005), H, new THREE.Euler(0, a, 0), 5, 4);
    bola(h, enCabeza(x * 0.95, 0.012, z - 0.003), V(0.005, 0.008, 0.005), H, new THREE.Euler(0, a, 0), 5, 4);
  }
  bola(c, enCabeza(0, 0.02, 0.098), V(0.03, 0.005, 0.01), H);
  // Mandíbula: barbilla y dos ramas que suben hacia las sienes.
  bola(h, enCabeza(0, 0.004, 0.072), V(0.034, 0.016, 0.03), H, new THREE.Euler(-0.3, 0, 0), 10, 6);
  for (const s of [-1, 1]) {
    const rama = [enCabeza(0.026 * s, 0.004, 0.085), enCabeza(0.046 * s, 0.006, 0.05), enCabeza(0.052 * s, 0.02, 0.015), enCabeza(0.054 * s, 0.06, 0.0)];
    tubo(h, rama, [0.008, 0.008, 0.009, 0.007], () => H, 6);
  }
  // ---- Cuello y columna. ----
  const cuello = R('neck_01');
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    bola(h, cuello.clone().lerp(cab, t).add(V(0, 0, -0.01)), V(0.017, 0.011, 0.017), rigido(t < 0.5 ? 'neck_01' : 'Head'), undefined, 7, 5);
  }
  const yBajo = R('pelvis').y + 0.03;
  const yAlto = cuello.y - 0.01;
  for (let i = 0; i < 14; i++) {
    const y = yBajo + ((yAlto - yBajo) * i) / 13;
    const ancho = 0.018 + 0.006 * Math.sin((i / 13) * Math.PI);
    const z = -0.07 + 0.02 * Math.sin((i / 13) * Math.PI * 0.9);
    bola(h, V(0, y, z), V(ancho, 0.012, 0.02), rigido(huesoColumna(y, R)), undefined, 7, 5);
    bola(h, V(0, y - 0.004, z - 0.022), V(0.006, 0.008, 0.014), rigido(huesoColumna(y, R)), undefined, 5, 4);
  }

  // ---- Costillas y esternón. ----
  for (let i = 0; i < 7; i++) {
    const y0 = 1.465 - i * 0.042;
    const f = Math.sin(Math.min(1, (i + 1) / 4) * Math.PI * 0.5);
    const rx = 0.07 + 0.06 * f;
    const rz = 0.075 + 0.03 * f;
    const cz = -0.068 + rz;
    const peso = rigido(i < 4 ? 'spine_03' : 'spine_02');
    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      const fin = i < 5 ? 0.32 : 0.75; // las de abajo no llegan al esternón
      for (let k = 0; k <= 9; k++) {
        const th = Math.PI - 0.22 - (Math.PI - 0.22 - fin) * (k / 9);
        pts.push(V(s * rx * Math.sin(th), y0 - 0.05 * (1 - th / Math.PI), cz + rz * Math.cos(th)));
      }
      tubo(h, pts, pts.map(() => 0.0075), () => peso, 5);
    }
  }
  huesoLargo(h, V(0, 1.47, 0.085), V(0, 1.27, 0.1), 0.012, rigido('spine_03'), [1.4, 1.1], 6);

  // ---- Hombros: clavículas y omóplatos. ----
  for (const [s, l] of [[1, 'l'], [-1, 'r']] as const) {
    const cla = `clavicle_${l}`;
    huesoLargo(h, V(0.025 * s, 1.475, 0.075), R(`upperarm_${l}`).add(V(-0.01 * s, 0.02, 0.03)), 0.009, rigido(cla), [1.3, 1.6], 6);
    bola(h, V(0.1 * s, 1.39, -0.085), V(0.052, 0.07, 0.012), rigido(cla), new THREE.Euler(0, 0.35 * s, 0.25 * s), 8, 6);
  }

  // ---- Pelvis: alas de la cadera, sacro y pubis. ----
  const pel = R('pelvis');
  const P = rigido('pelvis');
  bola(h, pel.clone().add(V(0, 0.03, -0.035)), V(0.04, 0.065, 0.025), P, new THREE.Euler(0.3, 0, 0));
  for (const s of [-1, 1]) {
    // Ala ilíaca: lámina fina, inclinada hacia fuera y hacia delante (no una bola).
    bola(h, pel.clone().add(V(0.08 * s, 0.075, -0.01)), V(0.058, 0.05, 0.01), P, new THREE.Euler(0.15, 1.0 * s, 0.45 * s), 10, 6);
    const pubis = [pel.clone().add(V(0.09 * s, 0.0, 0.02)), pel.clone().add(V(0.06 * s, -0.04, 0.06)), pel.clone().add(V(0.0, -0.045, 0.075))];
    tubo(h, pubis, [0.016, 0.013, 0.012], () => P, 6);
  }

  // ---- Brazos y manos. ----
  for (const l of ['l', 'r'] as const) {
    const s = l === 'l' ? 1 : -1;
    const hombro = R(`upperarm_${l}`);
    const codo = R(`lowerarm_${l}`);
    const mano = R(`hand_${l}`);
    bola(h, hombro, V(0.026, 0.026, 0.026), rigido(`upperarm_${l}`), undefined, 8, 6);
    huesoLargo(h, hombro, codo, 0.014, rigido(`upperarm_${l}`), [1.4, 1.7]);
    // Radio y cúbito: dos cañas paralelas.
    for (const dz of [0.011, -0.011]) huesoLargo(h, codo.clone().add(V(0.01 * s, 0, dz)), mano.clone().add(V(-0.012 * s, 0, dz)), 0.008, rigido(`lowerarm_${l}`), [1.6, 1.4], 6);
    bola(h, mano.clone().add(V(0.015 * s, 0, 0)), V(0.022, 0.012, 0.03), rigido(`hand_${l}`), undefined, 7, 5);
    for (const dedo of ['index', 'middle', 'ring', 'pinky', 'thumb'] as const) {
      const d = (k: number): THREE.Vector3 => R(`${dedo}_0${k}_${l}`);
      const base = dedo === 'thumb' ? mano.clone().add(V(0.012 * s, -0.008, 0.012)) : mano.clone().add(V(0.02 * s, 0, d(1).z - mano.z));
      huesoLargo(h, base, d(1), 0.0045, rigido(`hand_${l}`), [1.3, 1.5], 5);
      for (let k = 1; k <= 3; k++) {
        const fin = R(k === 3 ? `${dedo}_04_leaf_${l}` : `${dedo}_0${k + 1}_${l}`);
        huesoLargo(h, d(k), fin, 0.0042 - k * 0.0006, rigido(`${dedo}_0${k}_${l}`), [1.3, 1.4], 5);
      }
    }
  }

  // ---- Piernas y pies. ----
  for (const l of ['l', 'r'] as const) {
    const s = l === 'l' ? 1 : -1;
    const cadera = R(`thigh_${l}`);
    const rodilla = R(`calf_${l}`);
    const tobillo = R(`foot_${l}`);
    const punta = R(`ball_${l}`);
    bola(h, cadera.clone().add(V(-0.01 * s, -0.02, 0.0)), V(0.026, 0.026, 0.026), rigido(`thigh_${l}`), undefined, 8, 6);
    huesoLargo(h, cadera.clone().add(V(0.012 * s, -0.04, 0)), rodilla, 0.016, rigido(`thigh_${l}`), [1.6, 1.8]);
    bola(h, rodilla.clone().add(V(0, 0.02, 0.035)), V(0.02, 0.024, 0.012), rigido(`calf_${l}`), undefined, 7, 5);
    huesoLargo(h, rodilla, tobillo.clone().add(V(-0.006 * s, 0.02, 0.03)), 0.014, rigido(`calf_${l}`), [1.9, 1.5]);
    huesoLargo(h, rodilla.clone().add(V(0.022 * s, -0.03, -0.01)), tobillo.clone().add(V(0.02 * s, 0.02, 0.015)), 0.006, rigido(`calf_${l}`), [1.4, 1.6], 5);
    // Talón, metatarsos y dedos.
    bola(h, tobillo.clone().add(V(0, -0.045, -0.025)), V(0.022, 0.026, 0.035), rigido(`foot_${l}`), undefined, 8, 6);
    for (let k = 0; k < 5; k++) {
      const dx = (k - 2) * 0.012 * s;
      const ini = tobillo.clone().add(V(dx * 0.4, -0.03, 0.02));
      const fin = punta.clone().add(V(dx, 0.008, 0));
      huesoLargo(h, ini, fin, 0.0055, rigido(`foot_${l}`), [1.2, 1.5], 5);
      huesoLargo(h, fin, R(`ball_leaf_${l}`).add(V(dx, 0.005, -0.01 * Math.abs(k - 2))), 0.0045, rigido(`ball_${l}`), [1.3, 1.3], 5);
    }
  }
  return [h, c];
}

/**
 * Capa a la espalda: una tela que cuelga de los hombros, rígida por tramos (los de arriba siguen al pecho y los de
 * abajo a la pelvis) y algo separada de las piernas para que no las atraviese al correr.
 */
export function capaProcedural(R: Reposo, corta = false): PiezaProcedural {
  const p = nueva('capa');
  const columnas = 12;
  const filas = 10;
  const arriba = R('spine_03').y + 0.15;
  const abajo = corta ? R('pelvis').y - 0.2 : R('calf_l').y + 0.08;
  const pelvis = R('pelvis').y;
  const base = p.pos.length;
  for (let f = 0; f <= filas; f++) {
    const t = f / filas;
    const y = THREE.MathUtils.lerp(arriba, abajo, t);
    const ancho = THREE.MathUtils.lerp(0.2, 0.27, t);
    const atras = THREE.MathUtils.lerp(-0.135, -0.26, t * t * 0.6 + t * 0.4);
    // Pesos: pecho arriba; mezcla en la cintura; pelvis abajo.
    const wPecho = 1 - THREE.MathUtils.smoothstep(y, pelvis + 0.05, pelvis + 0.35);
    const peso: PesoVertice = wPecho >= 0.999 ? [['spine_03', 1]] : wPecho <= 0.001 ? [['pelvis', 1]] : [['spine_03', wPecho], ['pelvis', 1 - wPecho]];
    for (let k = 0; k <= columnas; k++) {
      const u = k / columnas - 0.5;
      const x = u * 2 * ancho;
      // Se curva hacia delante en los bordes (abraza la espalda) y hace pliegues que crecen hacia abajo.
      const z = atras + 0.11 * (u * 2) ** 2 * (1 - t * 0.5) + Math.sin(u * Math.PI * 5) * 0.012 * t;
      p.pos.push(V(x, y, z));
      p.nor.push(V(-Math.sin(u * Math.PI * 5) * 0.3 * t, 0.05, -1).normalize());
      p.pesos.push(peso);
    }
  }
  for (let f = 0; f < filas; f++)
    for (let k = 0; k < columnas; k++) {
      const a = base + f * (columnas + 1) + k;
      const b = a + 1;
      const c = a + columnas + 1;
      const d = c + 1;
      p.idx.push(a, c, b, b, c, d);
    }
  return p;
}

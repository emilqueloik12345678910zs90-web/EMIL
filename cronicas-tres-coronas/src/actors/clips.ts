// Lógica pura de animación (sin three): qué clip KayKit corresponde a cada estado y estilo, el combo cíclico,
// los pesos de la mezcla de locomoción y la eliminación del movimiento raíz. Se prueba en
// tests/unit/actors-animator.test.ts.
import type { Direccion, EstadoAnim, EstiloArma } from './types';

/** Estados que se repiten en bucle; el resto se reproduce una vez y se queda en el último fotograma. */
export const ESTADOS_BUCLE: ReadonlySet<EstadoAnim> = new Set<EstadoAnim>(['reposo', 'andar', 'correr', 'bloquear']);
/** Estados que forman la mezcla de locomoción (reposo/andar/correr a la vez, por pesos). */
export const ESTADOS_LOCOMOCION: ReadonlySet<EstadoAnim> = new Set<EstadoAnim>(['reposo', 'andar', 'correr']);

export function esBucle(estado: EstadoAnim): boolean {
  return ESTADOS_BUCLE.has(estado);
}
export function esLocomocion(estado: EstadoAnim): boolean {
  return ESTADOS_LOCOMOCION.has(estado);
}

/** Combo de ataque por estilo (nombres reales de animaciones.glb). El índice del golpe da la vuelta. */
export const COMBOS: Readonly<Record<EstiloArma, readonly string[]>> = {
  '1H': ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'],
  escudo: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'],
  '2H': ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'],
  doble: ['Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Stab'],
  magia: ['Spellcast_Shoot'],
  ballesta: ['1H_Ranged_Shoot'],
};

/** Habilidad por defecto según el estilo (si el modelo no trae `clipHabilidad`). */
export const HABILIDAD_POR_ESTILO: Readonly<Record<EstiloArma, string>> = {
  '1H': '2H_Melee_Attack_Spin',
  escudo: '2H_Melee_Attack_Spin',
  '2H': '2H_Melee_Attack_Spin',
  doble: 'Dualwield_Melee_Attack_Stab',
  magia: 'Spellcast_Long',
  ballesta: '2H_Ranged_Shoot',
};

/** Clip de habilidad recomendado por clase (para pasarlo como `clipHabilidad` al crear el héroe). */
export const HABILIDAD_POR_CLASE = {
  guerrero: '2H_Melee_Attack_Spin',
  mago: 'Spellcast_Long',
  picaro: 'Dualwield_Melee_Attack_Stab',
  clerigo: 'Spellcast_Raise',
  explorador: '2H_Ranged_Shoot',
} as const;

const ESQUIVAS: Readonly<Record<Direccion, string>> = {
  adelante: 'Dodge_Forward',
  atras: 'Dodge_Backward',
  izquierda: 'Dodge_Left',
  derecha: 'Dodge_Right',
};

export interface PerfilClips {
  estilo: EstiloArma;
  /** Los esqueletos usan sus propios clips de andar, correr, morir y habilidad. */
  esqueleto: boolean;
  /** Sustituye el clip de habilidad por defecto. */
  clipHabilidad?: string | undefined;
}

export interface SeleccionClip {
  /** Índice del golpe del combo (atacar). */
  indice?: number | undefined;
  direccion?: Direccion | undefined;
  /** Contador de golpes recibidos: alterna Hit_A / Hit_B. */
  golpe?: number | undefined;
}

/** Índice positivo dentro de una lista cíclica (acepta negativos y no enteros). */
export function ciclico(indice: number, longitud: number): number {
  if (longitud <= 0) return 0;
  const i = Math.floor(indice) % longitud;
  return i < 0 ? i + longitud : i;
}

export function clipAtaque(estilo: EstiloArma, indice: number): string {
  const lista = COMBOS[estilo];
  return lista[ciclico(indice, lista.length)] ?? 'Idle';
}

/** Nombre del clip para un estado. Función pura: misma entrada, mismo clip. */
export function clipPara(estado: EstadoAnim, perfil: PerfilClips, sel: SeleccionClip = {}): string {
  const { estilo, esqueleto } = perfil;
  switch (estado) {
    case 'reposo':
      return estilo === '2H' ? '2H_Melee_Idle' : 'Idle';
    case 'andar':
      return esqueleto ? 'Walking_D_Skeletons' : 'Walking_A';
    case 'correr':
      return esqueleto ? 'Running_C' : 'Running_A';
    case 'atacar':
      return clipAtaque(estilo, sel.indice ?? 0);
    case 'habilidad':
      if (perfil.clipHabilidad) return perfil.clipHabilidad;
      if (esqueleto && estilo !== 'magia' && estilo !== 'ballesta') return '1H_Melee_Attack_Jump_Chop';
      return HABILIDAD_POR_ESTILO[estilo];
    case 'disparar':
      return estilo === 'magia' ? 'Spellcast_Shoot' : estilo === '2H' ? '2H_Ranged_Shoot' : '1H_Ranged_Shoot';
    case 'esquivar':
      return ESQUIVAS[sel.direccion ?? 'adelante'];
    case 'bloquear':
      return 'Blocking';
    case 'golpeado':
      return ciclico(sel.golpe ?? 0, 2) === 0 ? 'Hit_A' : 'Hit_B';
    case 'morir':
      return esqueleto ? 'Death_C_Skeletons' : 'Death_A';
    case 'pocion':
      return 'Use_Item';
    case 'despertar':
      return 'Skeletons_Awaken_Standing';
    case 'burla':
      return 'Taunt';
    case 'celebrar':
      return 'Cheer';
  }
}

/** Todos los clips que puede pedir un perfil (para precrear las acciones). */
export function clipsDelPerfil(perfil: PerfilClips): string[] {
  const s = new Set<string>();
  const estados: EstadoAnim[] = [
    'reposo', 'andar', 'correr', 'habilidad', 'disparar', 'bloquear', 'morir', 'pocion', 'despertar', 'burla', 'celebrar',
  ];
  for (const e of estados) s.add(clipPara(e, perfil));
  for (const c of COMBOS[perfil.estilo]) s.add(c);
  for (const d of ['adelante', 'atras', 'izquierda', 'derecha'] as const) s.add(clipPara('esquivar', perfil, { direccion: d }));
  s.add('Hit_A');
  s.add('Hit_B');
  return [...s];
}

/** Estado de alto nivel que corresponde a una velocidad de locomoción normalizada (0 quieto, 1 andar, 2 correr). */
export function estadoLocomocion(v: number): EstadoAnim {
  return v < 0.5 ? 'reposo' : v < 1.5 ? 'andar' : 'correr';
}

/**
 * Pesos de reposo/andar/correr para una velocidad normalizada v ∈ [0, 2] (se recorta). Suman 1.
 * Escribe en `salida` (sin asignar memoria) y la devuelve.
 */
export function pesosLocomocion(v: number, salida: [number, number, number]): [number, number, number] {
  const x = v < 0 ? 0 : v > 2 ? 2 : Number.isFinite(v) ? v : 0;
  if (x <= 1) {
    salida[0] = 1 - x;
    salida[1] = x;
    salida[2] = 0;
  } else {
    salida[0] = 0;
    salida[1] = 2 - x;
    salida[2] = x - 1;
  }
  return salida;
}

/**
 * Periodo común de la mezcla andar/correr: interpola los periodos según el peso relativo de correr, para que ambos
 * ciclos avancen a la misma fase normalizada (los pies no se cruzan al mezclar).
 */
export function periodoMezcla(pesoAndar: number, pesoCorrer: number, periodoAndar: number, periodoCorrer: number): number {
  const suma = pesoAndar + pesoCorrer;
  if (suma <= 1e-6) return periodoAndar;
  const t = pesoCorrer / suma;
  return periodoAndar + (periodoCorrer - periodoAndar) * t;
}

/** Acerca `actual` a `objetivo` a velocidad constante `rapidez` (unidades/s). */
export function acercar(actual: number, objetivo: number, rapidez: number, dt: number): number {
  const paso = rapidez * dt;
  if (Math.abs(objetivo - actual) <= paso) return objetivo;
  return actual + Math.sign(objetivo - actual) * paso;
}

/**
 * Quita el desplazamiento horizontal neto de una pista de posición (x y z, valores [x,y,z] por clave): resta una
 * rampa lineal desde el valor inicial al final, así el clip empieza y acaba en el mismo sitio y conserva su forma
 * intermedia (inclinaciones, rebotes). La y no se toca. Modifica `valores` en sitio. Devuelve el desplazamiento
 * neto quitado (√(dx²+dz²)).
 */
export function quitarDesplazamiento(tiempos: ArrayLike<number>, valores: { [i: number]: number; length: number }): number {
  const n = tiempos.length;
  if (n < 2 || valores.length < n * 3) return 0;
  const t0 = tiempos[0] ?? 0;
  const t1 = tiempos[n - 1] ?? 0;
  const dur = t1 - t0;
  if (dur <= 0) return 0;
  const dx = (valores[(n - 1) * 3] ?? 0) - (valores[0] ?? 0);
  const dz = (valores[(n - 1) * 3 + 2] ?? 0) - (valores[2] ?? 0);
  for (let i = 0; i < n; i++) {
    const f = ((tiempos[i] ?? 0) - t0) / dur;
    valores[i * 3] = (valores[i * 3] ?? 0) - dx * f;
    valores[i * 3 + 2] = (valores[i * 3 + 2] ?? 0) - dz * f;
  }
  return Math.hypot(dx, dz);
}

/**
 * Movimiento raíz medido en animaciones.glb (ver docs/progress/actores.md): las esquivas desplazan `root`
 * (0,25–0,65 m) y además `hips` (0,1–0,19 m); Death_C_Skeletons desplaza `root` 0,71 m. Se quita el neto de
 * `root` en todo clip donde supere este umbral, y el de `hips` solo en las esquivas (en las muertes la cadera
 * debe quedarse donde cae el cuerpo).
 */
export const UMBRAL_MOVIMIENTO_RAIZ = 0.05;
export function quitarCaderaEn(clip: string): boolean {
  return clip.startsWith('Dodge_');
}

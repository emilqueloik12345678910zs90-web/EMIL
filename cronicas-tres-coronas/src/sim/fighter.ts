// Máquina de estados del luchador (jugador) como lógica pura: combo, esquiva, habilidad, poción, golpes recibidos,
// regeneración. No sabe de animaciones ni de 3D: las duraciones se las pasa quien la usa (la presentación, que
// las saca de los clips). Las ventanas y cifras salen de src/content/feel.ts y del prototipo.
import { COMBO, ESQUIVA_SENSACION } from '../content/feel';
import { POR_ID, type ClassId, type SkillId } from '../content';
import type { Rng } from '../core/rng';
import { costeEsquiva, danoJugador, ESQUIVA, type Golpe } from './combat';
import { aguanteMax, curacionPocion, manaMax, vidaMax } from './stats';
import { factorHabilidad } from './progression';
import type { Personaje } from './state';

export type AccionLuchador = 'libre' | 'atacar' | 'habilidad' | 'esquivar' | 'golpeado' | 'pocion' | 'muerto';

export interface Luchador {
  accion: AccionLuchador;
  /** Tiempo (s) dentro de la acción actual. */
  t: number;
  /** Duración de la acción actual (s). */
  duracion: number;
  /** Índice del golpe del combo en curso (0…COMBO.golpes−1). */
  combo: number;
  /** Tiempo desde que terminó el último ataque (para encadenar). */
  desdeAtaque: number;
  /** El golpe de la acción actual ya se aplicó (una vez por ventana). */
  golpeHecho: boolean;
  /** Segundos de invulnerabilidad restantes. */
  invulnerable: number;
  enfriamientoHabilidad: number;
  /** Segundos sin combate (con > 5 s se regenera vida y maná, como en el prototipo). */
  calma: number;
}

/** Reglas del prototipo (main.js) que no son de contenido. */
export const REGLAS = {
  regenAguante: 22,
  calmaParaRegenerar: 5,
  regenVidaBase: 1,
  regenVidaPorNivel: 0.3,
  regenMana: 0.6,
  enfriamientoHabilidad: 1.2,
  duracionGolpeado: 0.45,
  /** Golpes recibidos con al menos este daño interrumpen la acción (los pequeños no cortan un combo). */
  danoQueInterrumpe: 0.12,
} as const;

export function crearLuchador(): Luchador {
  return {
    accion: 'libre',
    t: 0,
    duracion: 0,
    combo: 0,
    desdeAtaque: 99,
    golpeHecho: false,
    invulnerable: 0,
    enfriamientoHabilidad: 0,
    calma: 99,
  };
}

const empezar = (l: Luchador, accion: AccionLuchador, duracion: number): void => {
  l.accion = accion;
  l.t = 0;
  l.duracion = Math.max(0.05, duracion);
  l.golpeHecho = false;
};

export const progreso = (l: Luchador): number => (l.duracion > 0 ? Math.min(1, l.t / l.duracion) : 1);

/** ¿Se puede empezar un ataque ahora (libre, o encadenando al final del golpe anterior)? */
export function puedeAtacar(l: Luchador): boolean {
  if (l.accion === 'libre') return true;
  return l.accion === 'atacar' && progreso(l) >= COMBO.ventanaImpacto[1];
}

/** Empieza un golpe del combo. Devuelve el índice del golpe (para elegir la animación). */
export function iniciarAtaque(l: Luchador, duracion: number): number {
  const encadena = l.accion === 'atacar' || l.desdeAtaque < COMBO.ventanaEncadenar;
  l.combo = encadena ? (l.combo + 1) % COMBO.golpes : 0;
  empezar(l, 'atacar', duracion);
  l.calma = 0;
  return l.combo;
}

/** ¿Se puede esquivar? Libre, o cancelando el final de un ataque/habilidad, y con aguante. */
export function puedeEsquivar(l: Luchador, p: Personaje): boolean {
  if (l.accion === 'muerto' || l.accion === 'esquivar' || l.accion === 'pocion') return false;
  if ((l.accion === 'atacar' || l.accion === 'habilidad') && progreso(l) < COMBO.cancelarDesde) return false;
  return p.aguante >= costeEsquiva(p);
}

export function iniciarEsquiva(l: Luchador, p: Personaje): boolean {
  if (!puedeEsquivar(l, p)) return false;
  p.aguante -= costeEsquiva(p);
  empezar(l, 'esquivar', ESQUIVA_SENSACION.duracion);
  l.invulnerable = ESQUIVA.invulnerabilidad;
  l.combo = 0;
  return true;
}

export type ResultadoHabilidad = 'ok' | 'sinMana' | 'enfriamiento' | 'ocupado';

export function iniciarHabilidad(l: Luchador, p: Personaje, duracion: number): ResultadoHabilidad {
  if (l.accion !== 'libre' && !(l.accion === 'atacar' && progreso(l) >= COMBO.cancelarDesde)) return 'ocupado';
  if (l.enfriamientoHabilidad > 0) return 'enfriamiento';
  const coste = POR_ID.clase.get(p.clase)?.habilidad.coste ?? 0;
  if (p.mana < coste) {
    if (p.pocionesMana <= 0) return 'sinMana';
    p.pocionesMana--;
    p.mana = Math.min(manaMax(p), p.mana + 20);
  }
  p.mana -= coste;
  l.enfriamientoHabilidad = REGLAS.enfriamientoHabilidad;
  empezar(l, 'habilidad', duracion);
  l.calma = 0;
  return 'ok';
}

/** Bebe una poción. Devuelve lo curado (0 si no hay o la vida está llena). */
export function beberPocion(l: Luchador, p: Personaje, duracion: number): number {
  if (l.accion !== 'libre' || p.pociones <= 0 || p.vida >= vidaMax(p)) return 0;
  p.pociones--;
  const cura = Math.min(vidaMax(p) - p.vida, curacionPocion(p, 20 + p.nivel * 4));
  p.vida += cura;
  empezar(l, 'pocion', duracion);
  return Math.round(cura);
}

/** El jugador recibe daño ya calculado. Devuelve true si muere. */
export function recibirDano(l: Luchador, p: Personaje, dano: number): boolean {
  if (l.accion === 'muerto') return true;
  p.vida = Math.max(0, p.vida - dano);
  l.calma = 0;
  if (p.vida <= 0) {
    empezar(l, 'muerto', 99);
    return true;
  }
  if (dano >= vidaMax(p) * REGLAS.danoQueInterrumpe || l.accion === 'libre' || l.accion === 'pocion') {
    empezar(l, 'golpeado', REGLAS.duracionGolpeado);
    l.combo = 0;
  }
  return false;
}

export function revivir(l: Luchador, p: Personaje): void {
  p.vida = vidaMax(p);
  p.mana = manaMax(p);
  p.aguante = aguanteMax(p);
  Object.assign(l, crearLuchador());
}

export interface PasoLuchador {
  /** Este paso se abrió la ventana de impacto del ataque o de la habilidad: hay que aplicar el golpe. */
  impacto: boolean;
  /** La acción terminó este paso y el luchador vuelve a estar libre. */
  termino: boolean;
}

/** Avanza tiempos, regenera y detecta ventanas. Escribe en `out` (sin asignar). */
export function avanzarLuchador(l: Luchador, p: Personaje, dt: number, out: PasoLuchador): PasoLuchador {
  out.impacto = false;
  out.termino = false;
  l.invulnerable = Math.max(0, l.invulnerable - dt);
  l.enfriamientoHabilidad = Math.max(0, l.enfriamientoHabilidad - dt);
  l.calma += dt;
  if (l.accion === 'muerto') return out;

  if (l.accion !== 'esquivar') p.aguante = Math.min(aguanteMax(p), p.aguante + REGLAS.regenAguante * dt);
  if (l.calma > REGLAS.calmaParaRegenerar) {
    p.vida = Math.min(vidaMax(p), p.vida + (REGLAS.regenVidaBase + p.nivel * REGLAS.regenVidaPorNivel) * dt);
    p.mana = Math.min(manaMax(p), p.mana + REGLAS.regenMana * dt);
  }

  if (l.accion === 'libre') {
    l.desdeAtaque += dt;
    return out;
  }
  l.t += dt;
  const f = progreso(l);
  if ((l.accion === 'atacar' || l.accion === 'habilidad') && !l.golpeHecho && f >= COMBO.ventanaImpacto[0]) {
    l.golpeHecho = true;
    out.impacto = true;
  }
  if (l.t >= l.duracion) {
    if (l.accion === 'atacar') l.desdeAtaque = 0;
    l.accion = 'libre';
    l.t = 0;
    out.termino = true;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Habilidades de clase (las cinco del prototipo). La presentación decide a quién alcanza; aquí, cuánto hace.

export interface DefHabilidadClase {
  forma: 'circulo' | 'proyectilArea' | 'salto' | 'curacion' | 'multiDisparo';
  /** Alcance para buscar objetivo, o radio del círculo (m). */
  alcance: number;
  /** Radio del área de efecto al impactar (bola de fuego). */
  area?: number;
  /** Multiplicador sobre el daño de arma (si se basa en el arma). */
  mult?: number;
  objetivos?: number;
  /** Habilidad que se entrena al usarla. */
  entrena: SkillId;
  color: number;
}

export const HABILIDAD_CLASE: Record<ClassId, DefHabilidadClase> = {
  guerrero: { forma: 'circulo', alcance: 4, mult: 1.6, entrena: 'armasCortas', color: 0xffd0a0 },
  mago: { forma: 'proyectilArea', alcance: 28, area: 3.5, entrena: 'destruccion', color: 0xff7a2a },
  picaro: { forma: 'salto', alcance: 9, mult: 2.2, entrena: 'armasCortas', color: 0xb46cff },
  clerigo: { forma: 'curacion', alcance: 3, entrena: 'restauracion', color: 0x7fd09c },
  explorador: { forma: 'multiDisparo', alcance: 24, mult: 0.9, objetivos: 3, entrena: 'arqueria', color: 0xd6e8ff },
};

/** Daño de Bola de fuego (no depende del arma): int·2 + d8 + nivel·2, por el rango de Destrucción. */
export function danoBolaDeFuego(p: Personaje, rng: Rng): Golpe {
  const d = p.atributos.int * 2 + rng.dado(8) + p.nivel * 2;
  return { dano: Math.round(d * factorHabilidad(p, 'destruccion')), critico: false };
}

/** Curación de Luz sanadora: 8 + int·2 + nivel·2, por el rango de Restauración. */
export const curacionLuz = (p: Personaje): number =>
  Math.round((8 + p.atributos.int * 2 + p.nivel * 2) * factorHabilidad(p, 'restauracion'));

/** Daño de la habilidad contra un objetivo (todas menos la curación). */
export function danoHabilidad(p: Personaje, rng: Rng): Golpe {
  const def = HABILIDAD_CLASE[p.clase];
  if (def.forma === 'proyectilArea') return danoBolaDeFuego(p, rng);
  return danoJugador(p, rng, def.mult ?? 1);
}

/** Habilidad entrenada por el ataque básico de la clase. */
export function habilidadDeAtaque(p: Personaje): SkillId {
  const c = POR_ID.clase.get(p.clase);
  if (!c?.aDistancia) return 'armasCortas';
  return c.atributoPrincipal === 'int' ? 'destruccion' : 'arqueria';
}

/** Multiplicador del ataque básico (el mago lanza un rayo algo más flojo, como en el prototipo). */
export const multAtaqueBasico = (p: Personaje): number => (p.clase === 'mago' ? 0.95 : 1);

/** Experiencia de habilidad por uso (1 = un golpe normal). */
export const ENTRENAMIENTO = {
  golpe: 1,
  esquivaLimpia: 1.5,
  bloqueo: 1,
  curacionPorPunto: 0.2,
} as const;

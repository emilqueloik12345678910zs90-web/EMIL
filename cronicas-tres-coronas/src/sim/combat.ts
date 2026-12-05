// Combate como lógica pura (fórmulas del prototipo + factores de habilidad).
import { DANO_ARMA, POR_ID, type TipoEnemigo } from '../content';
import type { Rng } from '../core/rng';
import { esMiembro, type Personaje } from './state';
import { atributoPrincipal, defensa } from './stats';
import { factorHabilidad } from './progression';

export interface StatsEnemigo {
  tipo: TipoEnemigo;
  nivel: number;
  vida: number;
  ataque: number;
  dano: number;
  xp: number;
  oro: number;
}

/** Estadísticas de un enemigo según su nivel de amenaza (1–7). */
export function statsEnemigo(id: string, nivel: number): StatsEnemigo {
  const tipo = POR_ID.enemigo.get(id);
  if (!tipo) throw new Error(`Enemigo desconocido: ${id}`);
  const jefe = tipo.jefe === true;
  return {
    tipo,
    nivel,
    vida: Math.round((12 + nivel * 14) * tipo.multVida * (jefe ? 1.4 : 1)),
    ataque: 2 + nivel * 2 + tipo.bonoAtaque + (jefe ? 2 : 0),
    dano: 3 + nivel * 2 + tipo.bonoDano + (jefe ? 2 : 0),
    xp: Math.round(7 * nivel * tipo.multVida * (jefe ? 1.5 : 1)),
    oro: Math.round((3 + nivel * 4) * tipo.multVida),
  };
}

export interface Golpe {
  dano: number;
  critico: boolean;
}

/** Daño de un golpe del jugador. `mult` para habilidades (Torbellino ×1,6, Puñalada ×2,2…). */
export function danoJugador(p: Personaje, rng: Rng, mult = 1): Golpe {
  const clase = POR_ID.clase.get(p.clase);
  const skill = clase?.aDistancia ? (clase.atributoPrincipal === 'int' ? 'destruccion' : 'arqueria') : 'armasCortas';
  let d = (DANO_ARMA[p.armaNivel] ?? 0) + atributoPrincipal(p) + rng.dado(6) + (esMiembro(p, 'lobo') ? 2 : 0);
  const critico = rng.next() < (esMiembro(p, 'sombra') ? 0.15 : 0.06);
  if (critico) d *= 2;
  return { dano: Math.round(d * mult * factorHabilidad(p, skill)), critico };
}

export type TipoImpacto = 'esquiva' | 'bloqueo' | 'golpe';

export interface Impacto {
  tipo: TipoImpacto;
  dano: number;
  critico: boolean;
}

/** Un enemigo ataca al jugador. Con invulnerabilidad (esquiva) no hay tirada. */
export function ataqueEnemigo(p: Personaje, e: StatsEnemigo, rng: Rng, invulnerable: boolean): Impacto {
  if (invulnerable) return { tipo: 'esquiva', dano: 0, critico: false };
  const r = rng.dado(20);
  if (r === 1 || (r < 20 && r + e.ataque < defensa(p))) return { tipo: 'bloqueo', dano: 0, critico: false };
  let d = rng.dado(e.dano) + e.nivel;
  const critico = r === 20;
  if (critico) d *= 2;
  return { tipo: 'golpe', dano: d, critico };
}

/** Parámetros de la esquiva (voltereta) del prototipo. */
export const ESQUIVA = {
  costeAguante: 25,
  costeMinimo: 12,
  duracion: 0.42,
  invulnerabilidad: 0.4,
} as const;

export const costeEsquiva = (p: Personaje): number =>
  Math.max(ESQUIVA.costeMinimo, ESQUIVA.costeAguante - (p.habilidades.defensa.rango - 5) * 0.5);

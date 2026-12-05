// Estadísticas derivadas del personaje (fórmulas del prototipo + progresión mixta).
import { ARMADURAS, POR_ID } from '../content';
import { esMiembro, type Personaje } from './state';

export const vidaMax = (p: Personaje): number => 20 + p.atributos.vit * 5 + p.nivel * 7;

export const manaMax = (p: Personaje): number =>
  6 + p.atributos.int * 2 + p.nivel * 2 + (esMiembro(p, 'colegio') ? 8 : 0);

export const aguanteMax = (p: Personaje): number => 60 + p.atributos.vit * 4 + p.nivel * 2;

/** Defensa contra la que tiran los enemigos (d20 + ataque ≥ defensa para acertar). */
export const defensa = (p: Personaje): number =>
  10 +
  Math.floor(p.atributos.agi / 2) +
  (ARMADURAS[p.armaduraNivel]?.defensa ?? 0) +
  Math.floor(p.habilidades.defensa.rango / 10);

export const atributoPrincipal = (p: Personaje): number => {
  const c = POR_ID.clase.get(p.clase);
  return c ? p.atributos[c.atributoPrincipal] : 0;
};

/** Rellena vida, maná y aguante al máximo (nueva partida, subir de nivel, descansar). */
export function restaurar(p: Personaje): void {
  p.vida = vidaMax(p);
  p.mana = manaMax(p);
  p.aguante = aguanteMax(p);
}

/** Curación de una poción (la Orden del Alba cura un 40 % más). */
export const curacionPocion = (p: Personaje, base = 25): number =>
  Math.round(base * (esMiembro(p, 'alba') ? 1.4 : 1));

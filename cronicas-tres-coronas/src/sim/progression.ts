// Progresión mixta: niveles + puntos de atributo (capa 1) y habilidades que suben con el uso (capa 2).
import { CURVA_HABILIDAD, CURVA_NIVEL, POR_ID, type AttributeId, type SkillId } from '../content';
import type { EventBus } from '../core/events';
import type { Personaje } from './state';
import { restaurar } from './stats';

export const xpParaSubir = (nivel: number): number => nivel * CURVA_NIVEL.xpPorNivel;

/** Suma experiencia de nivel. Devuelve cuántos niveles se subieron. */
export function ganarXp(p: Personaje, cantidad: number, bus?: EventBus): number {
  if (cantidad <= 0) return 0;
  p.xp += cantidad;
  let subidos = 0;
  while (p.xp >= xpParaSubir(p.nivel)) {
    p.xp -= xpParaSubir(p.nivel);
    p.nivel++;
    p.puntos += CURVA_NIVEL.puntosPorNivel;
    subidos++;
    restaurar(p);
    bus?.emit('nivelSubido', { nivel: p.nivel, puntos: p.puntos });
  }
  return subidos;
}

/** Gasta un punto en un atributo. */
export function gastarPunto(p: Personaje, atributo: AttributeId): boolean {
  if (p.puntos <= 0) return false;
  p.puntos--;
  p.atributos[atributo]++;
  return true;
}

export const xpParaRango = (rango: number): number => CURVA_HABILIDAD.xpBase + rango * CURVA_HABILIDAD.xpPorRango;

/**
 * Entrena una habilidad por usarla. `cantidad` es la experiencia bruta del uso (1 = un golpe normal).
 * El atributo asociado acelera el aprendizaje. Devuelve los rangos ganados.
 */
export function entrenarHabilidad(p: Personaje, id: SkillId, cantidad: number, bus?: EventBus): number {
  const h = p.habilidades[id];
  const def = POR_ID.habilidad.get(id);
  if (!def || cantidad <= 0 || h.rango >= CURVA_HABILIDAD.rangoMaximo) return 0;
  h.xp += cantidad * (1 + p.atributos[def.atributo] * CURVA_HABILIDAD.bonoPorPuntoDeAtributo);
  let ganados = 0;
  while (h.rango < CURVA_HABILIDAD.rangoMaximo && h.xp >= xpParaRango(h.rango)) {
    h.xp -= xpParaRango(h.rango);
    h.rango++;
    ganados++;
    bus?.emit('habilidadMejorada', { habilidad: id, rango: h.rango });
  }
  if (h.rango >= CURVA_HABILIDAD.rangoMaximo) h.xp = 0;
  if (ganados > 0) ganarXp(p, ganados * CURVA_HABILIDAD.xpNivelPorRango, bus);
  return ganados;
}

/** Multiplicador por rango: +1 % por rango por encima del inicial (5). */
export const factorHabilidad = (p: Personaje, id: SkillId): number =>
  1 + Math.max(0, p.habilidades[id].rango - CURVA_HABILIDAD.rangoInicial) * 0.01;

/** Bono plano a tiradas: +1 cada 20 rangos. */
export const bonoTirada = (p: Personaje, id: SkillId): number => Math.floor(p.habilidades[id].rango / 20);

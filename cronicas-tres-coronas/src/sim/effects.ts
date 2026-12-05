// Aplica los efectos declarados en el contenido (recompensas, decisiones) al personaje.
import type { Efectos, FactionId } from '../content';
import type { EventBus } from '../core/events';
import { esMiembro, type Personaje } from './state';
import { ganarXp } from './progression';

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export function darObjeto(p: Personaje, id: string, bus?: EventBus): void {
  if (!p.inventario.includes(id)) p.inventario.push(id);
  bus?.emit('objetoObtenido', { objeto: id, cantidad: 1 });
}

export function quitarObjeto(p: Personaje, id: string): boolean {
  const i = p.inventario.indexOf(id);
  if (i < 0) return false;
  p.inventario.splice(i, 1);
  return true;
}

export function ponerBandera(p: Personaje, b: string, bus?: EventBus): void {
  if (p.banderas[b]) return;
  p.banderas[b] = true;
  bus?.emit('banderaPuesta', { bandera: b });
}

export function cambiarReputacion(p: Personaje, f: FactionId, delta: number, bus?: EventBus): void {
  const valor = clamp((p.reputacion[f] ?? 0) + delta, -100, 100);
  p.reputacion[f] = valor;
  bus?.emit('reputacionCambiada', { faccion: f, valor, delta });
}

/** Devuelve un resumen legible («+60 oro · +40 XP · te unes a…»). */
export function aplicarEfectos(p: Personaje, e: Efectos | undefined, bus?: EventBus): string {
  if (!e) return '';
  const partes: string[] = [];
  const signo = (n: number): string => (n > 0 ? `+${n}` : String(n));
  if (e.oro) {
    // La Hermandad Sombría cobra un 20 % más.
    const g = e.oro > 0 && esMiembro(p, 'sombra') ? Math.round(e.oro * 1.2) : e.oro;
    p.oro = Math.max(0, p.oro + g);
    partes.push(`${signo(g)} oro`);
  }
  if (e.pociones) {
    p.pociones += e.pociones;
    partes.push(`+${e.pociones} poción`);
  }
  if (e.reputacion) {
    for (const [f, d] of Object.entries(e.reputacion)) {
      if (!d) continue;
      cambiarReputacion(p, f as FactionId, d, bus);
      partes.push(`${f} ${signo(d)}`);
    }
  }
  if (e.honor) {
    p.honor += e.honor;
    partes.push(e.honor > 0 ? 'tu honor crece' : 'tu honor se mancha');
  }
  for (const b of e.banderas ?? []) ponerBandera(p, b, bus);
  if (e.quitar) quitarObjeto(p, e.quitar);
  if (e.dar) darObjeto(p, e.dar, bus);
  if (e.unirse && !p.gremios.includes(e.unirse)) {
    p.gremios.push(e.unirse);
    partes.push(`te unes a ${e.unirse}`);
  }
  if (e.equipo) {
    p.armaNivel = Math.max(p.armaNivel, clamp(e.equipo, 0, 5));
    partes.push('arma nueva');
  }
  if (e.xp) {
    ganarXp(p, e.xp, bus);
    partes.push(`+${e.xp} XP`);
  }
  return partes.join(' · ');
}

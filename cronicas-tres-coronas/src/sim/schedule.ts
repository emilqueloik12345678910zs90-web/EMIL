// Dónde está cada NPC a cada hora (port de sched() del prototipo).
import type { Lugar, Npc } from '../content';

const entre = (h: number, a: number, b: number): boolean => (a < b ? h >= a && h < b : h >= a || h < b);

/** Lugar del NPC a la hora `h` (0–24). Los viajeros devuelven 'ruta'. */
export function lugarALaHora(n: Npc, h: number): Lugar | 'ruta' {
  if (n.horario && n.horario.length > 0) {
    let lugar = n.horario[0]!.lugar;
    for (const t of n.horario) if (h >= t.desde) lugar = t.lugar;
    return lugar;
  }
  const w = n.trabajo ?? 'plaza';
  switch (n.oficio) {
    case 'noble':
    case 'tabernero':
    case 'sacerdote':
      return w;
    case 'mago':
      return entre(h, 12, 14) ? 'plaza' : w;
    case 'guardia':
      return entre(h, 6, 21) ? 'patrulla' : 'home';
    case 'viajero':
      return 'ruta';
    case 'mercader':
      return entre(h, 7, 19) ? w : entre(h, 19, 22) ? 'taberna' : 'home';
    case 'herrero':
      return entre(h, 7, 19) ? 'forja' : entre(h, 19, 22) ? 'taberna' : 'home';
    case 'granjero':
    case 'cazador':
      return entre(h, 5, 17) ? (w === 'molino' ? 'campo' : w) : entre(h, 17, 21) ? 'taberna' : 'home';
    case 'pescador':
      return entre(h, 5, 15) ? 'muelle' : entre(h, 15, 19) ? 'plaza' : entre(h, 19, 21) ? 'taberna' : 'home';
    case 'minero':
      return entre(h, 6, 17) ? 'mina' : entre(h, 17, 22) ? 'taberna' : 'home';
    case 'guerrero':
      return entre(h, 6, 21) ? (w === 'gremio' ? (entre(h, 7, 19) ? 'gremio' : 'taberna') : 'plaza') : 'home';
    case 'bardo':
    case 'ladron':
    case 'alcalde':
      return entre(h, 9, 19) ? 'plaza' : entre(h, 19, 23) ? 'taberna' : 'home';
    default:
      return entre(h, 7, 12) || entre(h, 14, 19) ? 'plaza' : entre(h, 12, 14) || entre(h, 19, 23) ? 'taberna' : 'home';
  }
}

// Rumores reactivos: qué puede contar un NPC según las banderas del mundo.
import { POR_ID, RUMORES, type Npc, type Rumor } from '../content';
import type { Personaje } from './state';

export function rumoresDisponibles(p: Personaje, npc: Npc): Rumor[] {
  const reino = POR_ID.asentamiento.get(npc.asentamiento)?.reino;
  return RUMORES.filter(
    (r) =>
      (!r.requiere || p.banderas[r.requiere] === true) &&
      (!r.invalida || p.banderas[r.invalida] !== true) &&
      (!r.reino || r.reino === reino),
  );
}

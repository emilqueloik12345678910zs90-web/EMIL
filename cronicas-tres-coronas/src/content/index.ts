// Punto único de entrada al contenido. Los sistemas importan desde aquí.
export * from './types';
export { ATRIBUTOS } from './attributes';
export { LORE, INTRO, SERVICIOS } from './lore';
export { RAZAS } from './races';
export { CLASES } from './classes';
export { ORIGENES } from './origins';
export { FACCIONES, REINOS } from './factions';
export { ASENTAMIENTOS, CAMINOS } from './settlements';
export { MAZMORRAS } from './dungeons';
export { ENEMIGOS, CAMPAMENTOS } from './enemies';
export { NPCS, NOMBRES_POR_RAZA, OFICIOS } from './npcs';
export { FRASES_POR_OFICIO, RUMORES, CONVERSACIONES } from './dialogue';
export { MISIONES } from './quests';
export { PLANTILLAS_RADIANTES, RECOMPENSA_RADIANTE } from './radiant';
export { OBJETOS_MISION, ARMAS, DANO_ARMA, ARMADURAS } from './items';
export { HABILIDADES, CURVA_HABILIDAD, HABILIDADES_DE_CLASE, CURVA_NIVEL } from './skills';
// Entrega 2: contenido nuevo validado que el juego aún no usa (no entra en POR_ID hasta que se active).
export { GREMIO_AVENTUREROS, MISIONES_GREMIO } from './gremio';
export { MAZMORRAS_NUEVAS } from './mazmorras-nuevas';
export { NPCS_NUEVOS } from './npcs-nuevos';
export { AFINIDAD, CHARLAS, CONSEJOS_TOBIAS } from './charlas';
export { BANDERAS } from './banderas';

import { ATRIBUTOS } from './attributes';
import { RAZAS } from './races';
import { CLASES } from './classes';
import { ORIGENES } from './origins';
import { FACCIONES } from './factions';
import { ASENTAMIENTOS } from './settlements';
import { MAZMORRAS } from './dungeons';
import { ENEMIGOS } from './enemies';
import { NPCS } from './npcs';
import { MISIONES } from './quests';
import { OBJETOS_MISION } from './items';
import { HABILIDADES } from './skills';

function indice<T extends { id: string }>(lista: readonly T[]): ReadonlyMap<string, T> {
  return new Map(lista.map((x) => [x.id, x]));
}

/** Búsquedas por id. */
export const POR_ID = {
  atributo: indice(ATRIBUTOS),
  raza: indice(RAZAS),
  clase: indice(CLASES),
  origen: indice(ORIGENES),
  faccion: indice(FACCIONES),
  asentamiento: indice(ASENTAMIENTOS),
  mazmorra: indice(MAZMORRAS),
  enemigo: indice(ENEMIGOS),
  npc: indice(NPCS),
  mision: indice(MISIONES),
  objeto: indice(OBJETOS_MISION),
  habilidad: indice(HABILIDADES),
};

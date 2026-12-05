// Tiradas de atributo en diálogos: d20 + atributo (+ habilidad) contra una CD.
import type { AttributeId, SkillId } from '../content';
import type { Rng } from '../core/rng';
import type { Personaje } from './state';
import { bonoTirada } from './progression';

const HABILIDAD_DE_TIRADA: Partial<Record<AttributeId, SkillId>> = { car: 'elocuencia', agi: 'sigilo' };

export interface ResultadoTirada {
  atributo: AttributeId;
  dado: number;
  bono: number;
  total: number;
  cd: number;
  exito: boolean;
}

export function tirada(p: Personaje, atributo: AttributeId, cd: number, rng: Rng): ResultadoTirada {
  const dado = rng.dado(20);
  const hab = HABILIDAD_DE_TIRADA[atributo];
  const bono = p.atributos[atributo] + (hab ? bonoTirada(p, hab) : 0);
  const total = dado + bono;
  return { atributo, dado, bono, total, cd, exito: total >= cd };
}

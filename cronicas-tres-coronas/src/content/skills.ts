// Habilidades que mejoran con el uso (capa 2 de la progresión mixta, ver SPEC.md §4).
// Las cifras son iniciales: se ajustan en la entrega 1 jugando en el S25.
import type { Habilidad, SkillId } from './types';

export const HABILIDADES: Habilidad[] = [
  {
    id: 'armasCortas',
    nombre: 'Armas cortas',
    descripcion: 'Espadas, dagas y mazas.',
    atributo: 'fue',
    seEntrenaCon: 'Golpear a un enemigo cuerpo a cuerpo.',
    efectoPorRango: '+1 % de daño cuerpo a cuerpo por rango sobre 5.',
  },
  {
    id: 'arqueria',
    nombre: 'Arquería',
    descripcion: 'Arcos y proyectiles.',
    atributo: 'agi',
    seEntrenaCon: 'Acertar con una flecha.',
    efectoPorRango: '+1 % de daño a distancia por rango sobre 5.',
  },
  {
    id: 'defensa',
    nombre: 'Bloqueo y esquiva',
    descripcion: 'Evitar el daño.',
    atributo: 'agi',
    seEntrenaCon: 'Esquivar o bloquear un golpe enemigo.',
    efectoPorRango: '+1 a la defensa cada 10 rangos y −0,5 de aguante por esquiva cada rango (mínimo 12).',
  },
  {
    id: 'destruccion',
    nombre: 'Destrucción',
    descripcion: 'Magia de daño.',
    atributo: 'int',
    seEntrenaCon: 'Dañar con un hechizo.',
    efectoPorRango: '+1 % de daño mágico por rango sobre 5.',
  },
  {
    id: 'restauracion',
    nombre: 'Restauración',
    descripcion: 'Magia de curación.',
    atributo: 'int',
    seEntrenaCon: 'Curar vida perdida.',
    efectoPorRango: '+1 % de curación por rango sobre 5.',
  },
  {
    id: 'sigilo',
    nombre: 'Sigilo',
    descripcion: 'Moverse sin ser visto, robar.',
    atributo: 'agi',
    seEntrenaCon: 'Atacar sin ser detectado o superar una tirada de Agilidad.',
    efectoPorRango: '+1 a las tiradas de Agilidad cada 20 rangos.',
  },
  {
    id: 'elocuencia',
    nombre: 'Elocuencia',
    descripcion: 'Persuadir, sobornar y regatear.',
    atributo: 'car',
    seEntrenaCon: 'Superar una tirada de Carisma o comerciar.',
    efectoPorRango: '+1 a las tiradas de Carisma cada 20 rangos.',
  },
];

/** Curva de aprendizaje de habilidades. */
export const CURVA_HABILIDAD = {
  rangoMaximo: 100,
  rangoInicial: 5,
  /** Experiencia necesaria para pasar del rango r al r+1: base + r × porRango. */
  xpBase: 4,
  xpPorRango: 0.6,
  /** Cada punto del atributo asociado acelera el aprendizaje un 5 %. */
  bonoPorPuntoDeAtributo: 0.05,
  /** Experiencia de nivel que da cada rango de habilidad ganado. */
  xpNivelPorRango: 2,
} as const;

/** Rangos iniciales extra según la clase. */
export const HABILIDADES_DE_CLASE: Record<string, Partial<Record<SkillId, number>>> = {
  guerrero: { armasCortas: 10, defensa: 5 },
  mago: { destruccion: 10, restauracion: 5 },
  picaro: { armasCortas: 5, sigilo: 10 },
  clerigo: { restauracion: 10, armasCortas: 5 },
  explorador: { arqueria: 10, sigilo: 5 },
};

/** Curva de nivel del prototipo: para pasar del nivel n al n+1 hacen falta n × xpPorNivel puntos. */
export const CURVA_NIVEL = {
  xpPorNivel: 30,
  puntosPorNivel: 1,
  /** Atributos de partida antes de raza, clase y origen. */
  atributoBase: 2,
} as const;

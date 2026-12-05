// Estado del personaje del jugador. Lógica pura: sin Three.js ni DOM.
import {
  ATRIBUTOS,
  CURVA_HABILIDAD,
  CURVA_NIVEL,
  FACCIONES,
  HABILIDADES,
  HABILIDADES_DE_CLASE,
  POR_ID,
  type AttributeId,
  type ClassId,
  type FactionId,
  type GuildId,
  type OriginId,
  type RaceId,
  type SkillId,
} from '../content';

export interface EstadoHabilidad {
  rango: number;
  xp: number;
}

export interface Personaje {
  nombre: string;
  raza: RaceId;
  clase: ClassId;
  origen: OriginId;
  atributos: Record<AttributeId, number>;
  nivel: number;
  xp: number;
  puntos: number;
  habilidades: Record<SkillId, EstadoHabilidad>;
  oro: number;
  pociones: number;
  pocionesMana: number;
  /** Honor (+ bueno, − malo). */
  honor: number;
  reputacion: Record<FactionId, number>;
  gremios: GuildId[];
  banderas: Record<string, true>;
  /** Objetos de misión (ids). */
  inventario: string[];
  armaNivel: number;
  armaduraNivel: number;
  vida: number;
  mana: number;
  aguante: number;
}

export function crearPersonaje(nombre: string, raza: RaceId, clase: ClassId, origen: OriginId): Personaje {
  const r = POR_ID.raza.get(raza);
  const c = POR_ID.clase.get(clase);
  const o = POR_ID.origen.get(origen);
  if (!r || !c || !o) throw new Error(`Combinación desconocida: ${raza}/${clase}/${origen}`);

  const atributos = {} as Record<AttributeId, number>;
  for (const { id } of ATRIBUTOS) {
    atributos[id] = CURVA_NIVEL.atributoBase + (r.bonos[id] ?? 0) + (c.bonos[id] ?? 0) + (o.bonos[id] ?? 0);
  }

  const reputacion = {} as Record<FactionId, number>;
  for (const f of FACCIONES) reputacion[f.id] = 0;
  for (const fuente of [r.reputacion ?? {}, o.reputacion]) {
    for (const [k, v] of Object.entries(fuente)) reputacion[k as FactionId] += v ?? 0;
  }

  const habilidades = {} as Record<SkillId, EstadoHabilidad>;
  const extra = HABILIDADES_DE_CLASE[clase] ?? {};
  for (const h of HABILIDADES) habilidades[h.id] = { rango: CURVA_HABILIDAD.rangoInicial + (extra[h.id] ?? 0), xp: 0 };

  const p: Personaje = {
    nombre: nombre.trim() || 'Viajero',
    raza,
    clase,
    origen,
    atributos,
    nivel: 1,
    xp: 0,
    puntos: 0,
    habilidades,
    oro: o.oro,
    pociones: 3 + (o.pociones ?? 0),
    pocionesMana: 1,
    honor: 0,
    reputacion,
    gremios: [],
    banderas: {},
    inventario: [],
    armaNivel: 0,
    armaduraNivel: o.armadura ?? 0,
    vida: 0,
    mana: 0,
    aguante: 0,
  };
  return p;
}

export const esMiembro = (p: Personaje, g: GuildId): boolean => p.gremios.includes(g);
export const tieneObjeto = (p: Personaje, id: string): boolean => p.inventario.includes(id);
export const tieneBandera = (p: Personaje, b: string): boolean => p.banderas[b] === true;

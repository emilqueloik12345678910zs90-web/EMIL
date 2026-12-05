// Tipos del contenido del juego. Los datos viven en los demás archivos de src/content/;
// los sistemas solo los leen. Cambiar un dato nunca exige tocar el motor.

export type AttributeId = 'fue' | 'agi' | 'int' | 'car' | 'vit';
export type Bonos = Partial<Record<AttributeId, number>>;

export type RaceId = 'humano' | 'elfo' | 'enano' | 'orco' | 'mediano' | 'draconido';
export type ClassId = 'guerrero' | 'mago' | 'picaro' | 'clerigo' | 'explorador';
export type OriginId = 'soldado' | 'erudito' | 'ladron' | 'peregrino' | 'mercenario' | 'nomada';
export type KingdomId = 'castelvar' | 'norhelm' | 'sylvaren' | 'grakhar';
export type GuildId = 'lobo' | 'colegio' | 'sombra' | 'alba';
export type FactionId = KingdomId | GuildId;
export type WeaponFamily = 'espada' | 'baston' | 'dagas' | 'maza' | 'arco';
export type Reputacion = Partial<Record<FactionId, number>>;

export interface Atributo {
  id: AttributeId;
  nombre: string;
}

export interface Raza {
  id: RaceId;
  nombre: string;
  descripcion: string;
  bonos: Bonos;
  colorPiel: number;
  /** Escala del cuerpo respecto al humano. */
  escala: number;
  rasgo?: 'orejas' | 'barba' | 'colmillos' | 'hocico';
  reputacion?: Reputacion;
}

export interface Clase {
  id: ClassId;
  nombre: string;
  atributoPrincipal: AttributeId;
  bonos: Bonos;
  habilidad: { nombre: string; coste: number; descripcion: string };
  arma: WeaponFamily;
  aDistancia: boolean;
}

export interface Origen {
  id: OriginId;
  nombre: string;
  descripcion: string;
  bonos: Bonos;
  reputacion: Reputacion;
  oro: number;
  /** Nivel de armadura inicial (índice en ARMADURAS). */
  armadura?: number;
  pociones?: number;
}

export interface Faccion {
  id: FactionId;
  nombre: string;
  color: string;
  /** Gremio al que uno puede unirse (no reino). */
  gremio: boolean;
  /** Ventaja de ser miembro. */
  ventaja?: string;
}

export interface Reino {
  id: KingdomId;
  nombre: string;
}

export type EstiloArquitectura = 'castelvar' | 'norteno' | 'elfico' | 'orco';
export type TipoEdificio =
  | 'palacio'
  | 'taberna'
  | 'herreria'
  | 'tienda'
  | 'templo'
  | 'cuartel'
  | 'salon'
  | 'molino'
  | 'gremio'
  | 'colegio';

export interface Asentamiento {
  id: string;
  nombre: string;
  reino: KingdomId;
  x: number;
  z: number;
  radio: number;
  tipo: 'ciudad' | 'aldea' | 'campamento';
  estilo: EstiloArquitectura;
  muralla: boolean;
  edificios: { tipo: TipoEdificio; nombre: string }[];
  casas: number;
  campos: boolean;
  descripcion: string;
}

export interface Camino {
  desde: string;
  hasta: string;
}

export type TemaMazmorra = 'cueva' | 'cripta' | 'mina' | 'hielo' | 'culto';

export interface Mazmorra {
  id: string;
  nombre: string;
  x: number;
  z: number;
  /** Nivel de amenaza (1–7). */
  nivel: number;
  tema: TemaMazmorra;
  enemigos: string[];
  jefe: string;
  descripcion: string;
}

export type ModeloEnemigo = 'bestia' | 'humanoide' | 'arana' | 'dragon';

export interface TipoEnemigo {
  /** Nombre visible; también es su id. */
  id: string;
  modelo: ModeloEnemigo;
  color: number;
  escala: number;
  multVida: number;
  bonoAtaque: number;
  bonoDano: number;
  /** Familia (lobo, bandido, goblin…). Las misiones de «matar N» usan la etiqueta. */
  etiqueta: string;
  jefe?: boolean;
  aDistancia?: boolean;
  pasivo?: boolean;
}

export interface Campamento {
  id: string;
  nombre: string;
  x: number;
  z: number;
  nivel: number;
  enemigos: string[];
  lider?: string;
  tiendas: boolean;
}

export type RoleId =
  | 'guardia'
  | 'mercader'
  | 'aldeano'
  | 'granjero'
  | 'pescador'
  | 'minero'
  | 'herrero'
  | 'tabernero'
  | 'noble'
  | 'sacerdote'
  | 'mago'
  | 'bardo'
  | 'ladron'
  | 'guerrero'
  | 'cazador'
  | 'viajero'
  | 'alcalde';

/** Lugares de trabajo/horario. `home` = su casa; `patrulla` = ronda por el asentamiento. */
export type Lugar =
  | 'home'
  | 'palacio'
  | 'cuartel'
  | 'forja'
  | 'tienda'
  | 'templo'
  | 'plaza'
  | 'taberna'
  | 'molino'
  | 'muelle'
  | 'gremio'
  | 'colegio'
  | 'campo'
  | 'mina'
  | 'patrulla';

export interface TramoHorario {
  /** Hora (0–23) desde la que rige este tramo. */
  desde: number;
  lugar: Lugar;
}

export interface Npc {
  id: string;
  nombre: string;
  raza: RaceId;
  oficio: RoleId;
  asentamiento: string;
  trabajo?: Lugar;
  color: number;
  /** Horario explícito; si falta, se deriva del oficio (ver sim/schedule). */
  horario?: TramoHorario[];
  /** Ruta de asentamientos para viajeros. */
  ruta?: string[];
  biografia: string;
  saludos: string[];
  rumores: string[];
  tienda?: 'herreria' | 'tienda';
  /** Ofrece encargos radiantes. */
  encargos?: boolean;
}

export interface Rumor {
  texto: string;
  /** Solo se dice si la bandera está puesta. */
  requiere?: string;
  /** Deja de decirse cuando la bandera está puesta. */
  invalida?: string;
  /** Solo en este reino. */
  reino?: KingdomId;
}

export interface Conversacion {
  lineas: [string, string];
}

// ---------- Misiones ----------

export interface Efectos {
  banderas?: string[];
  reputacion?: Reputacion;
  oro?: number;
  xp?: number;
  dar?: string;
  quitar?: string;
  /** Cambio de honor (+ bueno, − malo). */
  honor?: number;
  pociones?: number;
  unirse?: GuildId;
  /** Nivel de arma de recompensa (0–5). */
  equipo?: number;
}

export interface Zona {
  x: number;
  z: number;
  radio: number;
}

interface EtapaBase {
  objetivo: string;
  efectos?: Efectos;
}

export interface EtapaHablar extends EtapaBase {
  tipo: 'hablar';
  npc: string;
  opcion: string;
  respuesta: string;
}

export interface EtapaMatar extends EtapaBase {
  tipo: 'matar';
  /** Enemigo concreto (por id). Si falta, cuenta cualquiera con `etiqueta`. */
  enemigo?: string;
  etiqueta?: string;
  cantidad: number;
  zona: Zona;
  aparicion: { enemigo: string; cantidad: number; lider?: string };
}

export interface EtapaLimpiar extends EtapaBase {
  tipo: 'limpiar';
  mazmorra: string;
}

export interface EtapaObjeto extends EtapaBase {
  tipo: 'objeto';
  objeto: string;
  /** El jefe de esta mazmorra suelta el objeto. */
  mazmorra: string;
}

export interface EtapaEntregar extends EtapaBase {
  tipo: 'entregar';
  npc: string;
  objeto: string;
  opcion: string;
  respuesta: string;
  /** El jugador conserva el objeto tras entregarlo (lo enseña). */
  conservar?: boolean;
}

export interface EtapaIr extends EtapaBase {
  tipo: 'ir';
  zona: Zona;
}

export interface Resultado {
  respuesta: string;
  efectos?: Efectos;
  /** Índice (desde 0) de la siguiente etapa; si falta, la siguiente en orden. */
  siguiente?: number;
  /** Solo en fallos: avanza igualmente. */
  avanzaIgual?: boolean;
}

export interface OpcionDecision {
  texto: string;
  /** Bandera u objeto necesario para que aparezca. */
  requiere?: string;
  /** Oro que cuesta elegirla. */
  coste?: number;
  /** Tirada d20 + atributo contra CD. */
  tirada?: { atributo: AttributeId; cd: number; exito: Resultado; fallo: Resultado };
  /** Resultado si no hay tirada. */
  resultado?: Resultado;
  /** Termina la misión al elegirla. */
  final?: boolean;
}

export interface EtapaDecision extends EtapaBase {
  tipo: 'decision';
  npc: string;
  opcion: string;
  respuesta: string;
  opciones: OpcionDecision[];
}

export type Etapa = EtapaHablar | EtapaMatar | EtapaLimpiar | EtapaObjeto | EtapaEntregar | EtapaIr | EtapaDecision;
export type TipoEtapa = Etapa['tipo'];

export interface Mision {
  id: string;
  nombre: string;
  tipo: 'principal' | 'faccion' | 'personal' | 'radiante';
  faccion?: FactionId;
  descripcion?: string;
  /** Misión que debe estar terminada antes. */
  requiere?: string;
  /** Cómo se ofrece (NPC y línea de diálogo). Las principales empiezan solas. */
  inicio?: { npc: string; opcion: string; respuesta: string; efectos?: Efectos };
  etapas: Etapa[];
  recompensa: Efectos;
  /** Texto de cierre (fin de acto). */
  textoFinal?: string;
}

export interface ObjetoMision {
  id: string;
  nombre: string;
}

export interface Armadura {
  nivel: number;
  nombre: string;
  defensa: number;
  color: number;
}

// ---------- Habilidades por uso (progresión mixta) ----------

export type SkillId =
  | 'armasCortas'
  | 'arqueria'
  | 'defensa'
  | 'destruccion'
  | 'restauracion'
  | 'sigilo'
  | 'elocuencia';

export interface Habilidad {
  id: SkillId;
  nombre: string;
  descripcion: string;
  /** Atributo que la apoya (acelera su aprendizaje). */
  atributo: AttributeId;
  /** Qué hace subir la habilidad. */
  seEntrenaCon: string;
  /** Qué mejora por rango. */
  efectoPorRango: string;
}

// ---------- Encargos radiantes ----------

export interface PlantillaRadiante {
  id: 'caza' | 'recompensa' | 'limpieza' | 'correo';
  nombre: string;
  /** Probabilidad relativa. */
  peso: number;
  titulo: string;
  descripcion: string;
  objetivo: string;
  /** Enemigos según bioma (solo caza). */
  presasPorBioma?: Record<Bioma, string[]>;
  respuestas?: string[];
}

export type Bioma = 'pradera' | 'bosque' | 'nieve' | 'ceniza';

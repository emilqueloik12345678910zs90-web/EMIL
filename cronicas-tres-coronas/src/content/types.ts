// Tipos del contenido del juego. Los datos viven en los demás archivos de src/content/;
// los sistemas solo los leen. Cambiar un dato nunca exige tocar el motor.

export type AttributeId = 'fue' | 'agi' | 'int' | 'car' | 'vit';
export type Bonos = Partial<Record<AttributeId, number>>;

export type RaceId = 'humano' | 'elfo' | 'enano' | 'orco' | 'mediano' | 'draconido';
export type ClassId = 'guerrero' | 'mago' | 'picaro' | 'clerigo' | 'explorador';
export type OriginId = 'soldado' | 'erudito' | 'ladron' | 'peregrino' | 'mercenario' | 'nomada';
export type KingdomId = 'castelvar' | 'norhelm' | 'sylvaren' | 'grakhar';
/** `aventureros` (la Brújula) es nuevo de la entrega 2: sus datos están en `gremio.ts` y aún no está en FACCIONES. */
export type GuildId = 'lobo' | 'colegio' | 'sombra' | 'alba' | 'aventureros';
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
  /** Nombre del camino (00_MAPA.md); los del prototipo no lo traen. */
  nombre?: string;
}

export type TemaMazmorra =
  | 'cueva'
  | 'cripta'
  | 'mina'
  | 'hielo'
  | 'culto'
  // Nuevos de la entrega 2 (10_MAZMORRAS_NUEVAS.md):
  | 'ruinas'
  | 'torre'
  | 'templo'
  | 'fortaleza'
  | 'volcan'
  | 'acantilado';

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
  /** Nivel máximo si la mazmorra abarca un tramo (p. ej. 4–5). */
  nivelMax?: number;
  /** Región o lugar de interés donde está la entrada. */
  region?: string;
  /** Sin entrada en el campo: se entra desde este asentamiento (x, z son los del asentamiento). */
  bajo?: string;
  /** Salas en orden, de la entrada al jefe. */
  salas?: string[];
  /** Qué cuenta la mazmorra (hallazgo, pista o premio). */
  historia?: string;
  /** Misiones que pasan por aquí. */
  misiones?: string[];
  /** Bandera que se pone al limpiarla (si la hay). */
  banderaAlLimpiar?: string;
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
  | 'alcalde'
  // Nuevos de la entrega 2 (Gremio de Aventureros):
  | 'aventurero'
  | 'escriba';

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
  /** Puntos de gremio de la Brújula (1 contrato, 3 mazmorra, 5 jefe). */
  puntosGremio?: number;
  /** Sube directamente a este rango de la Brújula (1–6). */
  rangoGremio?: number;
  /** Cambio de afinidad con NPC concretos (id → delta). */
  afinidad?: Record<string, number>;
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
  /** Rango mínimo en la Brújula para que se ofrezca (misiones del gremio). */
  rangoMinimo?: number;
  /** Plazo en días de juego desde que empieza; si vence, se aplican estos efectos (la misión sigue). */
  plazo?: { dias: number; siVence: Efectos };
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

// ---------- Entrega 2: Gremio de Aventureros (07_GREMIO_DE_AVENTUREROS.md) ----------

export interface RangoGremio {
  /** 1 (Cobre) … 6 (Adamante). */
  rango: number;
  nombre: string;
  placa: string;
  /** Puntos de gremio necesarios. */
  puntos: number;
  /** Además de los puntos, hay que terminar la cadena del gremio (ave1–ave6). */
  requiereCadena?: boolean;
  desbloquea: string;
}

export type TipoContrato = 'caza' | 'limpieza' | 'jefe' | 'recuperacion' | 'exploracion' | 'recoleccion' | 'escolta';

export interface ContratoGremio {
  tipo: TipoContrato;
  ejemplo: string;
  plantilla: string;
  /** Llega después de la alfa. */
  despuesDeAlfa?: boolean;
}

export interface GremioAventureros extends Faccion {
  id: 'aventureros';
  apodo: string;
  emblema: string;
  sede: { asentamiento: string; edificio: string };
  /** Asentamientos con oficina pequeña (además de un tablón y un registrador en todos). */
  oficinas: string[];
  /** NPC que lo dirige. */
  lider: string;
  miembros: number;
  /** Se puede pertenecer a la vez a otro gremio. */
  compatibleConOtros: boolean;
  /** Puntos que da cada cosa. */
  puntos: { contrato: number; mazmorra: number; jefe: number };
  rangos: RangoGremio[];
  contratos: ContratoGremio[];
  /** Si nadie acepta un contrato de jefe en estos días, lo cumple la Compañía Azul. */
  diasAntesDeRival: number;
}

// ---------- Entrega 2: banderas, afinidad y conversaciones (docs/lore/npc/) ----------

/** Bandera nueva declarada (las de las misiones del prototipo se deducen de sus efectos). */
export interface Bandera {
  id: string;
  descripcion: string;
  /** Aún no la pone ningún contenido: llegará con el Acto II o con un sistema del motor. */
  pendiente?: string;
}

/** Reglas de la afinidad por NPC (00_FORMATO.md). */
export interface ReglasAfinidad {
  min: number;
  max: number;
  inicial: number;
  /** Desde este valor el NPC saluda por el nombre y hace descuento. */
  umbralAmistad: number;
  /** Descuento al comerciar con amistad (0,05 = 5 %). */
  descuento: number;
}

/** Condición para que aparezca una opción de conversación. Una lista de requisitos se lee como «y». */
export type Requisito =
  | { tipo: 'bandera'; bandera: string }
  | { tipo: 'objeto'; objeto: string }
  | { tipo: 'reputacion'; faccion: FactionId; minimo: number }
  /** Afinidad con este NPC (o con `npc` si se indica). */
  | { tipo: 'afinidad'; minimo: number; npc?: string }
  | { tipo: 'mision'; mision: string; estado: 'empezada' | 'noEmpezada' | 'terminada' | 'noTerminada' }
  | { tipo: 'miembro'; gremio: GuildId }
  | { tipo: 'rangoGremio'; minimo: number }
  | { tipo: 'clase'; clase: ClassId }
  | { tipo: 'pociones'; minimo: number }
  /** Haber usado ya alguna opción de conversación con este NPC. */
  | { tipo: 'hablado'; npc: string }
  /** Haber comprado algo hoy (en cualquier tienda). */
  | { tipo: 'comproHoy' }
  | { tipo: 'no'; requisito: Requisito }
  | { tipo: 'algunoDe'; opciones: Requisito[] };

/** Mejora temporal (comida, canción, flor…). */
export interface MejoraTemporal {
  tipo: 'xp' | 'vidaMax' | 'inmunidadVeneno';
  /** Porcentaje (0 para efectos de sí/no como la inmunidad). */
  porcentaje: number;
  /** Duración en minutos de juego. */
  minutos: number;
}

export interface EfectosCharla extends Efectos {
  /** Empieza esta misión (si no estaba empezada). */
  empiezaMision?: string;
  /** Marca en el mapa una mazmorra (id). */
  revelaMazmorra?: string;
  /** Abre la tienda del NPC. */
  abreTienda?: boolean;
  /** Dice el rumor del día (sistema de rumores). */
  rumorDelDia?: boolean;
  mejora?: MejoraTemporal;
  /** Maná que gasta el jugador (p. ej. el clérigo que cura). */
  mana?: number;
  /** Lo que el motor aún no sabe hacer, en palabras, para la integración. */
  nota?: string;
}

export interface RespuestaCharla {
  /** Lo que dice el NPC (máximo 4 frases). */
  texto: string;
  /** Acotación de lo que hace (no cuenta como frase). */
  accion?: string;
  efectos?: EfectosCharla;
}

/** Respuesta o efecto extra si se cumple una condición («Si `garra`: …»). */
export interface VarianteCharla {
  si: Requisito;
  /** Sustituye al texto base. */
  texto?: string;
  /** Se suman a los efectos base. */
  efectos?: EfectosCharla;
}

export interface OpcionCharla {
  /** 1 Conocerle · 2 El mundo · 3 Lo personal. */
  numero: 1 | 2 | 3;
  pregunta: string;
  /** Todas deben cumplirse para que aparezca. */
  requiere?: Requisito[];
  /** Coste en oro de elegirla. */
  coste?: number;
  /** 1d20 + atributo ≥ cd. Si se falla, la opción se bloquea hasta el día siguiente. */
  tirada?: {
    atributo: AttributeId;
    cd: number;
    /** Formas de saltarse la tirada (pagar o cumplir algo). */
    evitar?: { coste?: number; requisito?: Requisito };
    fallo: RespuestaCharla;
  };
  /** Respuesta (o éxito de la tirada). */
  respuesta: RespuestaCharla;
  variantes?: VarianteCharla[];
  /** Respuestas sueltas para elegir una al azar (consejos, canciones…). */
  alAzar?: string[];
  /** Los efectos se aplican solo una vez (o una vez al día); la opción sigue visible. */
  limite?: 'unaVez' | 'unaVezAlDia';
}

export interface CharlaNpc {
  npc: string;
  /** Historia del NPC para escribir diálogos y libros. */
  historia: string;
  opciones: [OpcionCharla, OpcionCharla, OpcionCharla];
}

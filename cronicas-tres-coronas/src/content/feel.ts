// Constantes de «sensación» del juego: velocidades, ventanas de golpe, pausas y sacudidas.
// Se ajustan aquí, sin tocar sistemas. Unidades: metros, segundos, radianes.

export const MOVIMIENTO = {
  andar: 3.2,
  correr: 6.4,
  /** Umbral del joystick a partir del cual se corre (además de Mayús en escritorio). */
  umbralCorrer: 0.92,
  /** Rapidez con la que el héroe encara la dirección de marcha (1/s). */
  giro: 12,
  /** Giro mientras ataca (puede corregir la puntería, poco). */
  giroAtacando: 4,
  aceleracion: 30,
  frenado: 40,
  gravedad: 22,
  /** Pendiente máxima que se sube andando (rad, ~45°). */
  pendienteMaxima: 0.78,
  alturaEscalon: 0.35,
  radio: 0.35,
  altura: 1.7,
} as const;

/** Combo de ataque básico. Cada golpe tiene su ventana de impacto (fracción de la animación). */
export const COMBO = {
  golpes: 3,
  /** Tiempo tras un golpe en el que otro toque encadena el siguiente. */
  ventanaEncadenar: 0.45,
  /** Inicio y fin de la ventana activa del golpe, en fracción 0–1 de la animación. */
  ventanaImpacto: [0.32, 0.55] as const,
  /** Fracción a partir de la cual se puede cancelar en esquiva. */
  cancelarDesde: 0.5,
  alcance: 2.1,
  /** Medio ángulo del cono delante del héroe (rad). */
  angulo: 1.1,
  /** Pequeño empuje hacia delante al golpear (m). */
  avance: 0.35,
  /** Velocidad de reproducción de las animaciones de ataque (más alto = más ágil). */
  velocidadAnim: 1.35,
  /** Imantación suave hacia el enemigo más cercano dentro de este radio si no hay objetivo fijado. */
  radioImantar: 3.5,
} as const;

export const ESQUIVA_SENSACION = {
  distancia: 3.6,
  duracion: 0.42,
  velocidadAnim: 1.0,
} as const;

export const IMPACTO = {
  /** Pausa al golpear (s, tiempo real). */
  pausaGolpe: 0.06,
  pausaCritico: 0.11,
  pausaRecibido: 0.08,
  /** Sacudida de cámara (amplitud en m y duración en s). */
  sacudidaGolpe: { amplitud: 0.06, duracion: 0.12 },
  sacudidaCritico: { amplitud: 0.14, duracion: 0.2 },
  sacudidaRecibido: { amplitud: 0.18, duracion: 0.25 },
  /** Empuje al enemigo golpeado (m). */
  empuje: 0.5,
} as const;

export const ENEMIGO_IA = {
  /** Un enemigo dormido solo despierta si el jugador se acerca a menos de esto (o si le pegan). */
  despertar: 7,
  vision: 16,
  /** Distancia a la que deja de perseguir y vuelve a su sitio. */
  abandono: 28,
  velocidadAcecho: 2.4,
  velocidadCarga: 4.6,
  alcanceCuerpo: 1.7,
  alcanceDistancia: 11,
  /** Aviso visible antes de golpear (s). Más largo = más fácil esquivar. */
  preparacion: 0.75,
  preparacionDistancia: 1.0,
  recuperacion: 0.9,
  /** Máximo de enemigos atacando a la vez (los demás rodean). */
  atacantesSimultaneos: 2,
  radioRodear: 3.2,
  velocidadProyectil: 14,
} as const;

export const CAMARA = {
  distancia: 4.2,
  distanciaCombate: 5.3,
  alturaMira: 1.45,
  pitchMin: -0.35,
  pitchMax: 1.05,
  pitchInicial: 0.25,
  suavizado: 14,
  /** Hueco que deja la cámara al chocar con algo (m). */
  margenColision: 0.25,
  /** Rapidez con que la cámara gira hacia el objetivo fijado. */
  giroFijado: 6,
  distanciaFijado: 18,
  fov: 60,
} as const;

export const PROGRESION_VISIBLE = {
  /** Segundos que se ve el aviso «Espadas +1». */
  avisoHabilidad: 2.5,
} as const;


/**
 * Enemigos de prueba con proporciones realistas (mismo cuerpo y animaciones que el héroe; recetas en
 * `personajes-heroicos.ts`). `arma` y `escudo` son nodos de `armas-heroicas.glb`; `tipo` es el id de
 * `content/enemies.ts` (estadísticas); `estilo` decide las animaciones de ataque.
 */
export const ENEMIGOS = {
  guerrero: { modelo: 'enemigo-esqueleto-guerrero', arma: 'Skeleton_Blade', escudo: 'Skeleton_Shield_Small_A', estilo: '1H', tipo: 'Esqueleto', nivel: 1 },
  picaro: { modelo: 'enemigo-esqueleto-picaro', arma: 'Skeleton_Axe', escudo: null, estilo: '1H', tipo: 'Esqueleto', nivel: 1 },
  mago: { modelo: 'enemigo-esqueleto-mago', arma: 'Skeleton_Staff', escudo: null, estilo: 'magia', tipo: 'Esqueleto', nivel: 1 },
  esbirro: { modelo: 'enemigo-esqueleto-esbirro', arma: 'Skeleton_Blade', escudo: null, estilo: '1H', tipo: 'Esqueleto', nivel: 1 },
  bandido: { modelo: 'enemigo-bandido', arma: '1H_Sword', escudo: null, estilo: '1H', tipo: 'Bandido', nivel: 1 },
  orco: { modelo: 'enemigo-orco', arma: '1H_Axe', escudo: 'Spike_Shield', estilo: '1H', tipo: 'Orco renegado', nivel: 1 },
} as const;
export type VarianteEnemigo = keyof typeof ENEMIGOS;

/**
 * Héroes heroicos (entrega 1b, Quaternius) por clase: modelo de `personajes-heroicos.ts`, armas de
 * `armas-heroicas.glb` y estilo de combate.
 */
export const EQUIPO_HEROICO = {
  guerrero: { modelo: 'heroe-guerrero', equipo: ['1H_Sword', 'Round_Shield'], estilo: 'escudo', clipHabilidad: '2H_Melee_Attack_Spin' },
  mago: { modelo: 'heroe-mago', equipo: ['2H_Staff'], estilo: 'magia', clipHabilidad: 'Spellcast_Long' },
  picaro: { modelo: 'heroe-picaro', equipo: ['Knife', 'Knife_Offhand'], estilo: 'doble', clipHabilidad: 'Dualwield_Melee_Attack_Stab' },
  explorador: { modelo: 'heroe-explorador', equipo: ['2H_Crossbow'], estilo: 'ballesta', clipHabilidad: '2H_Ranged_Shoot' },
  clerigo: { modelo: 'heroe-clerigo', equipo: ['1H_Axe', 'Barbarian_Round_Shield'], estilo: 'escudo', clipHabilidad: 'Spellcast_Raise' },
} as const;

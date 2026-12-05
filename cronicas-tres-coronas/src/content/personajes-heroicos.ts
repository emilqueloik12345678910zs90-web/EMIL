// Personajes heroicos (entrega 1b): recetas para montar héroes y NPC con los packs CC0 de Quaternius.
// `npm run assets:heroes` lee estas recetas y escribe public/assets/personajes/heroes/<id>.glb (una sola malla
// con atlas de texturas). Las escalas de raza se aplican al cargar, escalando huesos (src/actors/heroicos.ts).
// Datos puros: sin three ni DOM.

export type CuerpoHeroico = 'hombre' | 'mujer';
/** `esqueleto`: no-muerto; sin carne, huesos generados por la tubería sobre el mismo esqueleto de animación. */
export type RazaHeroica = 'humano' | 'elfo' | 'enano' | 'orco' | 'mediano' | 'draconido' | 'esqueleto';

/**
 * Piezas de traje de *Modular Character Outfits – Fantasy* (versión gratuita: Explorador y Campesino).
 * Cada una se traduce a las mallas del pack según el cuerpo (los nombres del pack no son simétricos).
 */
export type PiezaTraje =
  | 'explorador.brazos'
  | 'explorador.brazales'
  | 'explorador.torso'
  | 'explorador.cinturones'
  | 'explorador.piernas'
  | 'explorador.botas'
  | 'explorador.capucha'
  | 'explorador.hombreras'
  | 'campesino.brazos'
  | 'campesino.torso'
  | 'campesino.piernas'
  | 'campesino.pies';

/** Pelo, barba y cejas de *Universal Base Characters* («Rigged to Head Bone»). */
export type PiezaPelo =
  | 'Hair_Beard'
  | 'Hair_Buns'
  | 'Hair_Buzzed'
  | 'Hair_BuzzedFemale'
  | 'Hair_Long'
  | 'Hair_SimpleParted';

/** Cambio de color de una textura: giro de matiz (grados), saturación y brillo (multiplicadores). */
export interface Tinte {
  matiz: number;
  saturacion: number;
  brillo: number;
  /** Colorea primero (conserva la luminancia): para el pelo, cuya textura es gris. RGB 0–255. */
  color?: readonly [number, number, number];
}

/** Tono de piel base: textura «Light» o «Dark» del pack (las manos se igualan al tono de la cara). */
export type TonoPiel = 'clara' | 'oscura';

/** Colores de pelo (para `tintes.pelo`). */
export const PELO = {
  castano: { matiz: 0, saturacion: 1, brillo: 0.75, color: [120, 78, 46] },
  negro: { matiz: 0, saturacion: 1, brillo: 0.45, color: [60, 50, 44] },
  rubio: { matiz: 0, saturacion: 1, brillo: 1.05, color: [214, 176, 112] },
  pelirrojo: { matiz: 0, saturacion: 1, brillo: 0.85, color: [168, 74, 36] },
  canoso: { matiz: 0, saturacion: 1, brillo: 1, color: [210, 206, 198] },
  platino: { matiz: 0, saturacion: 1, brillo: 1.15, color: [232, 226, 210] },
} as const satisfies Record<string, Tinte>;

export interface RecetaHeroica {
  nombre: string;
  cuerpo: CuerpoHeroico;
  raza: RazaHeroica;
  piezas: readonly PiezaTraje[];
  pelo: readonly PiezaPelo[];
  piel?: TonoPiel;
  /** Capa a la espalda (color RGB 0–255): se reconoce la clase de lejos. */
  capa?: readonly [number, number, number];
  tintes?: {
    explorador?: Tinte;
    campesino?: Tinte;
    pelo?: Tinte;
  };
}

/** Tinte de piel por raza (se aplica a cara y manos). Humano, elfo, enano y mediano: piel del pack. */
export const PIEL_POR_RAZA: Readonly<Record<RazaHeroica, Tinte | null>> = {
  humano: null,
  elfo: { matiz: 0, saturacion: 0.85, brillo: 1.08 },
  enano: { matiz: 0, saturacion: 1.1, brillo: 0.95 },
  mediano: null,
  orco: { matiz: 70, saturacion: 0.75, brillo: 0.85 },
  draconido: { matiz: -12, saturacion: 1.25, brillo: 0.85 },
  esqueleto: null,
};

/**
 * Escalas de raza (se aplican al cargar, sobre el mismo cuerpo y animaciones).
 * `total` escala todo el modelo; `hombros` las clavículas; `piernas` muslos y pantorrillas (alarga/acorta);
 * `torso` el pecho. 1 = sin cambio.
 */
export interface EscalaRaza {
  total: number;
  hombros: number;
  piernas: number;
  torso: number;
}

export const ESCALAS_RAZA: Readonly<Record<RazaHeroica, EscalaRaza>> = {
  humano: { total: 1, hombros: 1, piernas: 1, torso: 1 },
  elfo: { total: 1.03, hombros: 0.92, piernas: 1.03, torso: 0.97 },
  enano: { total: 0.86, hombros: 1.2, piernas: 0.74, torso: 1.18 },
  orco: { total: 1.12, hombros: 1.2, piernas: 1, torso: 1.1 },
  mediano: { total: 0.72, hombros: 0.95, piernas: 0.9, torso: 1 },
  draconido: { total: 1.08, hombros: 1.1, piernas: 1, torso: 1.05 },
  esqueleto: { total: 1, hombros: 1, piernas: 1, torso: 1 },
};

export const RECETAS_HEROICAS = {
  // Héroes por clase (trajes gratuitos recoloreados, elegidos por Emil con las capturas).
  'heroe-guerrero': {
    nombre: 'Guerrero',
    cuerpo: 'hombre',
    raza: 'humano',
    piel: 'clara',
    piezas: ['explorador.brazos', 'explorador.brazales', 'explorador.torso', 'explorador.cinturones', 'explorador.piernas', 'explorador.botas', 'explorador.hombreras'],
    pelo: ['Hair_Buzzed', 'Hair_Beard'],
    capa: [128, 26, 24],
    tintes: { explorador: { matiz: -25, saturacion: 0.35, brillo: 0.9 }, pelo: PELO.castano },
  },
  'heroe-mago': {
    nombre: 'Maga',
    cuerpo: 'mujer',
    raza: 'humano',
    piel: 'clara',
    piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies', 'explorador.cinturones'],
    pelo: ['Hair_Long'],
    capa: [36, 46, 118],
    tintes: { campesino: { matiz: 200, saturacion: 1.4, brillo: 0.85 }, explorador: { matiz: 30, saturacion: 1.2, brillo: 1.1 }, pelo: PELO.platino },
  },
  'heroe-picaro': {
    nombre: 'Pícaro',
    cuerpo: 'hombre',
    raza: 'humano',
    piel: 'oscura',
    piezas: ['explorador.brazos', 'explorador.brazales', 'explorador.torso', 'explorador.cinturones', 'explorador.piernas', 'explorador.botas', 'explorador.capucha'],
    pelo: ['Hair_SimpleParted'],
    capa: [34, 34, 40],
    tintes: { explorador: { matiz: 0, saturacion: 0.15, brillo: 0.55 }, pelo: PELO.negro },
  },
  'heroe-explorador': {
    nombre: 'Exploradora',
    cuerpo: 'mujer',
    raza: 'humano',
    piel: 'clara',
    piezas: ['explorador.brazos', 'explorador.brazales', 'explorador.torso', 'explorador.cinturones', 'explorador.piernas', 'explorador.botas', 'explorador.capucha', 'explorador.hombreras'],
    pelo: ['Hair_Long'],
    capa: [50, 82, 40],
    tintes: { pelo: PELO.pelirrojo },
  },
  'heroe-clerigo': {
    nombre: 'Clérigo',
    cuerpo: 'hombre',
    raza: 'humano',
    piel: 'oscura',
    piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'explorador.botas', 'explorador.hombreras', 'explorador.cinturones'],
    pelo: ['Hair_SimpleParted', 'Hair_Beard'],
    capa: [222, 212, 186],
    tintes: {
      campesino: { matiz: 15, saturacion: 0.3, brillo: 1.35 },
      explorador: { matiz: 10, saturacion: 1.2, brillo: 1.1 },
      pelo: PELO.canoso,
    },
  },
  // Muestras de raza (mismo traje de campesino para comparar solo la raza).
  'raza-humano': { nombre: 'Humano', cuerpo: 'hombre', raza: 'humano', piel: 'clara', piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies'], pelo: ['Hair_SimpleParted'], tintes: { pelo: PELO.castano } },
  'raza-elfo': { nombre: 'Elfa', cuerpo: 'mujer', raza: 'elfo', piel: 'clara', piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies'], pelo: ['Hair_Long'], tintes: { pelo: PELO.rubio } },
  'raza-enano': { nombre: 'Enano', cuerpo: 'hombre', raza: 'enano', piel: 'clara', piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies'], pelo: ['Hair_Buzzed', 'Hair_Beard'], tintes: { pelo: PELO.pelirrojo } },
  'raza-orco': { nombre: 'Orco', cuerpo: 'hombre', raza: 'orco', piel: 'clara', piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies'], pelo: ['Hair_Buzzed'], tintes: { pelo: PELO.negro } },
  'raza-draconido': { nombre: 'Dracónido', cuerpo: 'hombre', raza: 'draconido', piel: 'clara', piezas: ['campesino.brazos', 'campesino.torso', 'campesino.piernas', 'campesino.pies'], pelo: [] },
  // Enemigos (proporciones realistas, mismo esqueleto y animaciones que el héroe).
  'enemigo-esqueleto-guerrero': { nombre: 'Esqueleto guerrero', cuerpo: 'hombre', raza: 'esqueleto', piezas: ['explorador.hombreras'], pelo: [], tintes: { explorador: { matiz: 15, saturacion: 0.5, brillo: 0.55 } } },
  'enemigo-esqueleto-picaro': { nombre: 'Esqueleto pícaro', cuerpo: 'hombre', raza: 'esqueleto', piezas: ['explorador.brazales'], pelo: [], tintes: { explorador: { matiz: 0, saturacion: 0.3, brillo: 0.5 } } },
  'enemigo-esqueleto-mago': { nombre: 'Esqueleto mago', cuerpo: 'hombre', raza: 'esqueleto', piezas: ['explorador.capucha'], pelo: [], capa: [58, 30, 70], tintes: { explorador: { matiz: 230, saturacion: 0.7, brillo: 0.45 } } },
  'enemigo-esqueleto-esbirro': { nombre: 'Esqueleto', cuerpo: 'hombre', raza: 'esqueleto', piezas: [], pelo: [] },
  'enemigo-bandido': {
    nombre: 'Bandido',
    cuerpo: 'hombre',
    raza: 'humano',
    piel: 'clara',
    piezas: ['explorador.brazos', 'explorador.torso', 'explorador.cinturones', 'explorador.piernas', 'explorador.botas', 'explorador.capucha'],
    pelo: ['Hair_Buzzed', 'Hair_Beard'],
    tintes: { explorador: { matiz: -85, saturacion: 0.8, brillo: 0.62 }, pelo: PELO.negro },
  },
  'enemigo-orco': {
    nombre: 'Orco renegado',
    cuerpo: 'hombre',
    raza: 'orco',
    piel: 'clara',
    piezas: ['campesino.brazos', 'explorador.torso', 'explorador.cinturones', 'explorador.piernas', 'explorador.botas', 'explorador.hombreras', 'explorador.brazales'],
    pelo: ['Hair_Buzzed'],
    tintes: { explorador: { matiz: -70, saturacion: 0.25, brillo: 0.5 }, campesino: { matiz: 0, saturacion: 0.6, brillo: 0.5 }, pelo: PELO.negro },
  },
} as const satisfies Record<string, RecetaHeroica>;

export type IdHeroico = keyof typeof RECETAS_HEROICAS;
export const IDS_HEROICOS = Object.keys(RECETAS_HEROICAS) as IdHeroico[];

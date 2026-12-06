// Tabla de luz del mundo abierto (entrega 2), sacada de docs/BIBLE.md § Iluminación.
//
// Tres capas que se combinan con `calcularLuz`:
//  1. TABLA_LUZ: claves por hora del día en el Valle (amanecer, día, atardecer, noche) con los colores exactos de la
//     Biblia. Entre dos claves se interpola en línea recta, y de las 24 h se vuelve a las 0 h sin saltos.
//  2. AJUSTES_REGION: tinte, saturación y niebla por región ('valle', 'lago', 'norte', 'sylvaren', 'marca').
//  3. FACTORES_CLIMA: cuánto oscurece, desatura y cierra la niebla cada `Clima` (src/core/mundo.ts).
//
// Todo son datos y funciones puras (sin three, sin DOM): `src/render/sky.ts` lo lee cada fotograma y las pruebas
// (tests/unit/luz.test.ts) lo comprueban sin pantalla. Los colores están en sRGB (como en la Biblia) y se mezclan
// en sRGB; sky.ts los convierte a lineal al pasarlos a Three.js.

/** Color en hexadecimal sRGB (0xRRGGBB), como en la Biblia. */
export type Hex = number;

/** Color sRGB con canales en [0, 1]. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export type FaseDia = 'noche' | 'amanecer' | 'dia' | 'atardecer';

export interface ClaveLuz {
  /** Hora del día en [0, 24). */
  hora: number;
  fase: FaseDia;
  /** Color de la luz principal (sol o, de noche, luna). */
  sol: Hex;
  /** Intensidad de la luz direccional principal. */
  intensidadSol: number;
  /** Elevación del sol sobre el horizonte, en grados (negativa = bajo el horizonte). */
  elevacionSol: number;
  /** 0 = la luz principal es el sol; 1 = es la luna (su dirección se mezcla sin saltos). */
  luna: number;
  cieloHorizonte: Hex;
  cieloCenit: Hex;
  /** Luz hemisférica: color del cielo, color rebotado del suelo e intensidad. */
  ambienteCielo: Hex;
  ambienteSuelo: Hex;
  intensidadAmbiente: number;
  /** Color de la niebla (la Biblia: la niebla toma el color del horizonte, con su matiz por hora). */
  niebla: Hex;
  /** 1 = niebla normal; > 1 más densa (empieza y se cierra antes). */
  densidadNiebla: number;
  /** Luz de relleno que sigue al jugador (0 de día). */
  relleno: number;
  /** Fuerza de la luz de borde (rim) en personajes. */
  borde: number;
  /** Brillo rojo del Pico Ceniciento, 0..1 (faro de peligro de noche). */
  brilloPico: number;
}

// Claves de la tabla. Las horas de la Biblia: 05–07 amanecer, 08–16 día, 17–19 atardecer, 20–04 noche.
// Los colores marcados con «Biblia» son exactos; el resto son matices de ambiente y niebla con el carácter que pide
// (frío azul al amanecer, neutro de día, cálido al atardecer, azul oscuro de noche).
const NOCHE: Omit<ClaveLuz, 'hora'> = {
  fase: 'noche',
  sol: 0x9db4d9, // Biblia: luna azul plateada
  intensidadSol: 1.1,
  elevacionSol: -30,
  luna: 1,
  cieloHorizonte: 0x1c2440, // Biblia
  cieloCenit: 0x070a14, // Biblia
  ambienteCielo: 0x8aa4e0, // azul oscuro, pero alto: nunca negro sobre negro (1b)
  ambienteSuelo: 0x2c3048,
  intensidadAmbiente: 0.9,
  niebla: 0x222c4c, // azul (un punto más clara que el horizonte para que las siluetas se recorten)
  densidadNiebla: 1.15,
  relleno: 6,
  borde: 0.7,
  brilloPico: 1,
};

const DIA: Omit<ClaveLuz, 'hora' | 'intensidadSol' | 'elevacionSol' | 'densidadNiebla'> = {
  fase: 'dia',
  sol: 0xfff1d6, // Biblia: blanco cálido
  luna: 0,
  cieloHorizonte: 0xcfe3f2, // Biblia
  cieloCenit: 0x4e86c2, // Biblia
  ambienteCielo: 0xc4d6ee, // neutro
  ambienteSuelo: 0x5a4a30,
  intensidadAmbiente: 0.95,
  niebla: 0xc4d8ea, // ligera, azulada en la distancia
  relleno: 0,
  borde: 0.25,
  brilloPico: 0,
};

const ATARDECER: Omit<ClaveLuz, 'hora' | 'intensidadSol' | 'elevacionSol' | 'densidadNiebla' | 'relleno' | 'borde' | 'brilloPico'> = {
  fase: 'atardecer',
  sol: 0xffc46b, // Biblia: dorado
  luna: 0,
  cieloHorizonte: 0xf4a15a, // Biblia
  cieloCenit: 0x5d6fa3, // Biblia
  ambienteCielo: 0xd8b89a, // cálido
  ambienteSuelo: 0x5a4030,
  intensidadAmbiente: 1.2,
  niebla: 0xe6a868, // dorada
};

const AMANECER: Omit<ClaveLuz, 'hora' | 'intensidadSol' | 'elevacionSol' | 'densidadNiebla' | 'relleno' | 'borde' | 'brilloPico' | 'luna'> = {
  fase: 'amanecer',
  sol: 0xffb07a, // Biblia: naranja rosado
  cieloHorizonte: 0xf6c9a0, // Biblia
  cieloCenit: 0x7fa3c8, // Biblia
  ambienteCielo: 0x9fb6dc, // frío azul
  ambienteSuelo: 0x4a4650,
  intensidadAmbiente: 1.15,
  niebla: 0xe8cdb4, // densa en valles, del color del horizonte
};

/** Tabla de luz por hora (Valle), ordenada por hora. La última clave enlaza con la primera pasando por las 24 h. */
export const TABLA_LUZ: readonly ClaveLuz[] = [
  { hora: 0, ...NOCHE },
  { hora: 4.5, ...NOCHE },
  { hora: 6, ...AMANECER, intensidadSol: 1.4, elevacionSol: 3, luna: 0.25, densidadNiebla: 1.8, relleno: 2, borde: 0.6, brilloPico: 0.35 },
  { hora: 7.25, ...AMANECER, intensidadSol: 2.3, elevacionSol: 14, luna: 0, densidadNiebla: 1.5, relleno: 0.8, borde: 0.55, brilloPico: 0 },
  { hora: 8.5, ...DIA, intensidadSol: 2.8, elevacionSol: 28, densidadNiebla: 0.95 },
  { hora: 12.5, ...DIA, intensidadSol: 3.0, elevacionSol: 58, densidadNiebla: 0.8 },
  { hora: 16, ...DIA, intensidadSol: 2.75, elevacionSol: 32, densidadNiebla: 0.9 },
  { hora: 17.25, ...ATARDECER, intensidadSol: 2.5, elevacionSol: 16, densidadNiebla: 1.05, relleno: 0.5, borde: 0.5, brilloPico: 0.15 },
  { hora: 19, ...ATARDECER, intensidadSol: 2.1, elevacionSol: 4, densidadNiebla: 1.2, relleno: 2, borde: 0.65, brilloPico: 0.65 },
  { hora: 20.5, ...NOCHE },
];

// ---------------------------------------------------------------------------------------------------------------
// Regiones

/** Ids de región de luz (coinciden con `ConsultaMundo.region` y el evento `regionCambiada`). */
export type IdRegionLuz = 'valle' | 'lago' | 'norte' | 'sylvaren' | 'marca';

export interface AjusteRegion {
  /** Tinte que se mezcla en la luz principal, el ambiente y la niebla. */
  tinte: Hex;
  fuerzaTinte: number;
  /** Tinte del cielo (horizonte, cénit y niebla). */
  tinteCielo: Hex;
  fuerzaCielo: number;
  /** Tinte extra de la luz del sol (no de la luna). */
  tinteSol: Hex;
  fuerzaSol: number;
  /** 1 = igual; 0,9 = −10 % de saturación. */
  saturacion: number;
  /** Multiplicador de la densidad de niebla. */
  niebla: number;
  /** Niebla extra al amanecer (se suma a `niebla` según lo «amanecer» que sea la hora). */
  nieblaAmanecer: number;
  /** Multiplicador de la luz ambiente (la nieve refleja). */
  ambiente: number;
  /** Brillo mínimo del Pico (en la Marca se ve la lava también de día). */
  brilloPicoMin: number;
}

/** Ajuste que no cambia nada (el Valle). */
export const AJUSTE_NEUTRO: Readonly<AjusteRegion> = {
  tinte: 0xffffff,
  fuerzaTinte: 0,
  tinteCielo: 0xffffff,
  fuerzaCielo: 0,
  tinteSol: 0xffffff,
  fuerzaSol: 0,
  saturacion: 1,
  niebla: 1,
  nieblaAmanecer: 0,
  ambiente: 1,
  brilloPicoMin: 0,
};

export const AJUSTES_REGION: Readonly<Record<IdRegionLuz, Readonly<AjusteRegion>>> = {
  valle: AJUSTE_NEUTRO,
  // Lago Espejo: algo más fresco y con niebla al amanecer (postal 3).
  lago: { ...AJUSTE_NEUTRO, tinte: 0xdfeaf2, fuerzaTinte: 0.08, niebla: 1.15, nieblaAmanecer: 0.9, ambiente: 1.05 },
  // Norhelm: todo más frío (−10 % de saturación, tinte azul hielo #9FC3E0) y nieve que refleja.
  norte: {
    ...AJUSTE_NEUTRO,
    tinte: 0x9fc3e0,
    fuerzaTinte: 0.3,
    tinteCielo: 0xb4cce2,
    fuerzaCielo: 0.3,
    tinteSol: 0xdce8f5,
    fuerzaSol: 0.35,
    saturacion: 0.9,
    niebla: 1.2,
    ambiente: 1.15,
  },
  // Sylvaren: luz verde filtrada (jade #7FD0B0) bajo los árboles colosales.
  sylvaren: {
    ...AJUSTE_NEUTRO,
    tinte: 0x7fd0b0,
    fuerzaTinte: 0.35,
    tinteCielo: 0xa8d4b8,
    fuerzaCielo: 0.22,
    tinteSol: 0xc0e8a0,
    fuerzaSol: 0.45,
    niebla: 1.25,
    ambiente: 0.95,
  },
  // Marca de Ceniza: cielo naranja, sol rojizo y bruma.
  marca: {
    ...AJUSTE_NEUTRO,
    tinte: 0xc8805a,
    fuerzaTinte: 0.18,
    tinteCielo: 0xd8742a,
    fuerzaCielo: 0.7,
    tinteSol: 0xff6a3a,
    fuerzaSol: 0.45,
    niebla: 1.6,
    ambiente: 0.95,
    brilloPicoMin: 0.3,
  },
};

export function esRegionLuz(id: string): id is IdRegionLuz {
  return Object.prototype.hasOwnProperty.call(AJUSTES_REGION, id);
}

/** Ajuste de una región; las desconocidas usan el del Valle. */
export function ajusteDeRegion(id: string): Readonly<AjusteRegion> {
  return esRegionLuz(id) ? AJUSTES_REGION[id] : AJUSTE_NEUTRO;
}

// ---------------------------------------------------------------------------------------------------------------
// Clima

/** Mismo tipo que `Clima` de src/core/mundo.ts (repetido aquí: el contenido no importa del núcleo). */
export type ClimaLuz = 'despejado' | 'nublado' | 'lluvia' | 'nieve' | 'ceniza' | 'niebla';

export interface FactorClima {
  /** Multiplicador de la luz principal. */
  sol: number;
  /** Multiplicador del ambiente. */
  ambiente: number;
  /** 0..1: cuánto se desatura todo. */
  desaturar: number;
  /** Multiplicador de la densidad de niebla. */
  niebla: number;
  /** Color de las nubes/velo que se mezcla en cielo y niebla. */
  velo: Hex;
  fuerzaVelo: number;
  /** 0..1: cuánto se ve el disco del sol o de la luna. */
  disco: number;
}

export const FACTOR_DESPEJADO: Readonly<FactorClima> = {
  sol: 1,
  ambiente: 1,
  desaturar: 0,
  niebla: 1,
  velo: 0xffffff,
  fuerzaVelo: 0,
  disco: 1,
};

export const FACTORES_CLIMA: Readonly<Record<ClimaLuz, Readonly<FactorClima>>> = {
  despejado: FACTOR_DESPEJADO,
  nublado: { sol: 0.55, ambiente: 1.05, desaturar: 0.25, niebla: 1.15, velo: 0x9aa3ad, fuerzaVelo: 0.3, disco: 0.35 },
  lluvia: { sol: 0.3, ambiente: 0.9, desaturar: 0.45, niebla: 1.7, velo: 0x6f7a86, fuerzaVelo: 0.5, disco: 0.05 },
  nieve: { sol: 0.45, ambiente: 1.12, desaturar: 0.35, niebla: 1.6, velo: 0xc8d4e2, fuerzaVelo: 0.45, disco: 0.2 },
  ceniza: { sol: 0.5, ambiente: 0.92, desaturar: 0.2, niebla: 1.8, velo: 0x8a5a3a, fuerzaVelo: 0.45, disco: 0.4 },
  niebla: { sol: 0.6, ambiente: 1.0, desaturar: 0.3, niebla: 2.6, velo: 0xb8c0c8, fuerzaVelo: 0.4, disco: 0.3 },
};

export function factorDeClima(clima: string): Readonly<FactorClima> {
  return Object.prototype.hasOwnProperty.call(FACTORES_CLIMA, clima) ? FACTORES_CLIMA[clima as ClimaLuz] : FACTOR_DESPEJADO;
}

// ---------------------------------------------------------------------------------------------------------------
// Cálculo

/** Luz resultante en un instante (colores sRGB 0..1). La rellena `calcularLuz` sin crear objetos. */
export interface EstadoLuz {
  sol: Rgb;
  intensidadSol: number;
  elevacionSol: number;
  luna: number;
  cieloHorizonte: Rgb;
  cieloCenit: Rgb;
  ambienteCielo: Rgb;
  ambienteSuelo: Rgb;
  intensidadAmbiente: number;
  niebla: Rgb;
  densidadNiebla: number;
  relleno: number;
  borde: number;
  brilloPico: number;
  /** 0..1: visibilidad del disco del sol/luna en el cielo. */
  disco: number;
  /** 0..1: cuánto de «amanecer» tiene la hora (para la niebla del lago). */
  amanecer: number;
}

const rgb = (): Rgb => ({ r: 0, g: 0, b: 0 });

export function crearEstadoLuz(): EstadoLuz {
  return {
    sol: rgb(),
    intensidadSol: 0,
    elevacionSol: 0,
    luna: 0,
    cieloHorizonte: rgb(),
    cieloCenit: rgb(),
    ambienteCielo: rgb(),
    ambienteSuelo: rgb(),
    intensidadAmbiente: 0,
    niebla: rgb(),
    densidadNiebla: 1,
    relleno: 0,
    borde: 0,
    brilloPico: 0,
    disco: 1,
    amanecer: 0,
  };
}

export function hexARgb(h: Hex, out: Rgb): Rgb {
  out.r = ((h >> 16) & 255) / 255;
  out.g = ((h >> 8) & 255) / 255;
  out.b = (h & 255) / 255;
  return out;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function mezclarHex(a: Hex, b: Hex, t: number, out: Rgb): void {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  out.r = lerp(ar, (b >> 16) & 255, t) / 255;
  out.g = lerp(ag, (b >> 8) & 255, t) / 255;
  out.b = lerp(ab, b & 255, t) / 255;
}

function tenir(c: Rgb, tinte: Hex, f: number): void {
  if (f <= 0) return;
  c.r = lerp(c.r, ((tinte >> 16) & 255) / 255, f);
  c.g = lerp(c.g, ((tinte >> 8) & 255) / 255, f);
  c.b = lerp(c.b, (tinte & 255) / 255, f);
}

/** Multiplica por un tinte conservando el brillo (para luces: un tinte azul no debe apagar el sol). */
function filtrar(c: Rgb, tinte: Hex, f: number): void {
  if (f <= 0) return;
  const tr = ((tinte >> 16) & 255) / 255;
  const tg = ((tinte >> 8) & 255) / 255;
  const tb = (tinte & 255) / 255;
  const lt = 0.2126 * tr + 0.7152 * tg + 0.0722 * tb || 1;
  c.r = clamp01(lerp(c.r, (c.r * tr) / lt, f));
  c.g = clamp01(lerp(c.g, (c.g * tg) / lt, f));
  c.b = clamp01(lerp(c.b, (c.b * tb) / lt, f));
}

function saturar(c: Rgb, s: number): void {
  if (s === 1) return;
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  c.r = clamp01(lerp(l, c.r, s));
  c.g = clamp01(lerp(l, c.g, s));
  c.b = clamp01(lerp(l, c.b, s));
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Índices de las dos claves que rodean `hora` y la fracción entre ellas (con vuelta de 24 h a 0 h). */
export function tramoDe(hora: number): { a: number; b: number; t: number } {
  const n = TABLA_LUZ.length;
  const h = ((hora % 24) + 24) % 24;
  for (let i = 0; i < n; i++) {
    const a = TABLA_LUZ[i]!;
    const b = TABLA_LUZ[(i + 1) % n]!;
    const hb = i + 1 < n ? b.hora : b.hora + 24;
    if (h >= a.hora && h < hb) return { a: i, b: (i + 1) % n, t: (h - a.hora) / (hb - a.hora) };
  }
  return { a: n - 1, b: 0, t: 0 };
}

/** Rellena `out` con la luz del Valle a esa hora (sin región ni clima). */
export function luzBase(hora: number, out: EstadoLuz): EstadoLuz {
  const { a: ia, b: ib, t } = tramoDe(hora);
  const a = TABLA_LUZ[ia]!;
  const b = TABLA_LUZ[ib]!;
  mezclarHex(a.sol, b.sol, t, out.sol);
  mezclarHex(a.cieloHorizonte, b.cieloHorizonte, t, out.cieloHorizonte);
  mezclarHex(a.cieloCenit, b.cieloCenit, t, out.cieloCenit);
  mezclarHex(a.ambienteCielo, b.ambienteCielo, t, out.ambienteCielo);
  mezclarHex(a.ambienteSuelo, b.ambienteSuelo, t, out.ambienteSuelo);
  mezclarHex(a.niebla, b.niebla, t, out.niebla);
  out.intensidadSol = lerp(a.intensidadSol, b.intensidadSol, t);
  out.elevacionSol = lerp(a.elevacionSol, b.elevacionSol, t);
  out.luna = lerp(a.luna, b.luna, t);
  out.intensidadAmbiente = lerp(a.intensidadAmbiente, b.intensidadAmbiente, t);
  out.densidadNiebla = lerp(a.densidadNiebla, b.densidadNiebla, t);
  out.relleno = lerp(a.relleno, b.relleno, t);
  out.borde = lerp(a.borde, b.borde, t);
  out.brilloPico = lerp(a.brilloPico, b.brilloPico, t);
  out.amanecer = lerp(a.fase === 'amanecer' ? 1 : 0, b.fase === 'amanecer' ? 1 : 0, t);
  out.disco = 1;
  return out;
}

/** Mezcla dos ajustes de región (transición suave al cruzar una frontera). */
export function mezclarAjuste(a: Readonly<AjusteRegion>, b: Readonly<AjusteRegion>, t: number, out: AjusteRegion): AjusteRegion {
  // Los tintes se mezclan por su efecto: el color pasa de a → b y la fuerza también.
  out.tinte = mezclaHexNum(a.fuerzaTinte > 0 ? a.tinte : b.tinte, b.fuerzaTinte > 0 ? b.tinte : a.tinte, t);
  out.fuerzaTinte = lerp(a.fuerzaTinte, b.fuerzaTinte, t);
  out.tinteCielo = mezclaHexNum(a.fuerzaCielo > 0 ? a.tinteCielo : b.tinteCielo, b.fuerzaCielo > 0 ? b.tinteCielo : a.tinteCielo, t);
  out.fuerzaCielo = lerp(a.fuerzaCielo, b.fuerzaCielo, t);
  out.tinteSol = mezclaHexNum(a.fuerzaSol > 0 ? a.tinteSol : b.tinteSol, b.fuerzaSol > 0 ? b.tinteSol : a.tinteSol, t);
  out.fuerzaSol = lerp(a.fuerzaSol, b.fuerzaSol, t);
  out.saturacion = lerp(a.saturacion, b.saturacion, t);
  out.niebla = lerp(a.niebla, b.niebla, t);
  out.nieblaAmanecer = lerp(a.nieblaAmanecer, b.nieblaAmanecer, t);
  out.ambiente = lerp(a.ambiente, b.ambiente, t);
  out.brilloPicoMin = lerp(a.brilloPicoMin, b.brilloPicoMin, t);
  return out;
}

/** Mezcla dos factores de clima (los cambios de tiempo son graduales). */
export function mezclarClima(a: Readonly<FactorClima>, b: Readonly<FactorClima>, t: number, out: FactorClima): FactorClima {
  out.sol = lerp(a.sol, b.sol, t);
  out.ambiente = lerp(a.ambiente, b.ambiente, t);
  out.desaturar = lerp(a.desaturar, b.desaturar, t);
  out.niebla = lerp(a.niebla, b.niebla, t);
  out.velo = mezclaHexNum(a.fuerzaVelo > 0 ? a.velo : b.velo, b.fuerzaVelo > 0 ? b.velo : a.velo, t);
  out.fuerzaVelo = lerp(a.fuerzaVelo, b.fuerzaVelo, t);
  out.disco = lerp(a.disco, b.disco, t);
  return out;
}

function mezclaHexNum(a: Hex, b: Hex, t: number): Hex {
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
}

/**
 * Luz final: tabla por hora + ajuste de región + clima. `intensidadClima` (0..1) escala el efecto del clima.
 * No crea objetos: escribe en `out`.
 */
export function calcularLuz(
  hora: number,
  region: Readonly<AjusteRegion>,
  clima: Readonly<FactorClima>,
  intensidadClima: number,
  out: EstadoLuz,
): EstadoLuz {
  luzBase(hora, out);
  const k = clamp01(intensidadClima);

  // Región.
  const soloSol = 1 - out.luna;
  filtrar(out.sol, region.tinte, region.fuerzaTinte * 0.6);
  filtrar(out.sol, region.tinteSol, region.fuerzaSol * soloSol);
  tenir(out.ambienteCielo, region.tinte, region.fuerzaTinte);
  tenir(out.ambienteSuelo, region.tinte, region.fuerzaTinte * 0.5);
  // El cielo de noche conserva su oscuridad: el tinte se aplica en proporción al brillo del día.
  const fCielo = region.fuerzaCielo * (0.35 + 0.65 * soloSol);
  tenir(out.cieloHorizonte, region.tinteCielo, fCielo);
  tenir(out.cieloCenit, region.tinteCielo, fCielo * 0.6);
  tenir(out.niebla, region.tinteCielo, fCielo * 0.8);
  tenir(out.niebla, region.tinte, region.fuerzaTinte * 0.5);
  saturarTodo(out, region.saturacion);
  out.intensidadAmbiente *= region.ambiente;
  out.densidadNiebla *= region.niebla + region.nieblaAmanecer * out.amanecer;
  out.brilloPico = Math.max(out.brilloPico, region.brilloPicoMin);

  // Clima.
  out.intensidadSol *= lerp(1, clima.sol, k);
  out.intensidadAmbiente *= lerp(1, clima.ambiente, k);
  out.densidadNiebla *= lerp(1, clima.niebla, k);
  out.disco = lerp(1, clima.disco, k);
  const velo = clima.fuerzaVelo * k;
  // El velo de nubes se oscurece con la noche para no iluminar el cielo nocturno.
  const brillo = 0.25 + 0.75 * soloSol;
  tenirOscuro(out.cieloHorizonte, clima.velo, velo, brillo);
  tenirOscuro(out.cieloCenit, clima.velo, velo, brillo * 0.8);
  tenirOscuro(out.niebla, clima.velo, velo, brillo);
  const sat = 1 - clima.desaturar * k;
  saturarTodo(out, sat);
  return out;
}

function saturarTodo(e: EstadoLuz, s: number): void {
  saturar(e.sol, s);
  saturar(e.ambienteCielo, s);
  saturar(e.ambienteSuelo, s);
  saturar(e.cieloHorizonte, s);
  saturar(e.cieloCenit, s);
  saturar(e.niebla, s);
}

function tenirOscuro(c: Rgb, tinte: Hex, f: number, brillo: number): void {
  if (f <= 0) return;
  c.r = lerp(c.r, (((tinte >> 16) & 255) / 255) * brillo, f);
  c.g = lerp(c.g, (((tinte >> 8) & 255) / 255) * brillo, f);
  c.b = lerp(c.b, ((tinte & 255) / 255) * brillo, f);
}

/** Color del brillo del Pico Ceniciento (lava). La intensidad emisiva sugerida es `brilloPico × INTENSIDAD_PICO`. */
export const COLOR_PICO: Hex = 0xff3a14;
/** Intensidad emisiva del Pico con brillo 1 (HDR: por encima del umbral del bloom). */
export const INTENSIDAD_PICO = 5;

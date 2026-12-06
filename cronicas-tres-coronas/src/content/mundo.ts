// Datos del mapa del Valle de las Tres Coronas (entrega 2).
//
// Capa de CONTENIDO: sin motor 3D, sin DOM y sin azar. Todo es determinista y se calcula una sola vez al cargar el
// módulo. Lo leen `src/world/terreno/` (relieve, agua, biomas, caminos) y `src/world/pueblos/` (planos de pueblos,
// lugares, hitos, carteles, puentes) a través de `elementosEnCelda(i, j)` y de las tablas exportadas.
//
// Convenciones:
// - Metros; norte = −Z, este = +X; coordenadas del juego = prototipo × 4 (docs/ciudades/00_MAPA.md).
// - Las posiciones de este archivo son SIEMPRE de mundo (x, z). Los documentos dan las de los pueblos respecto a su
//   centro (dX, dZ): aquí se suman al centro (función `L` de cada plano).
// - `rot` = giro alrededor de +Y como `Object3D.rotation.y` de three: la fachada (local +Z) mira hacia
//   (sin rot, cos rot). Un punto local (lx, lz) va a (x + lx·cos rot + lz·sin rot, z − lx·sin rot + lz·cos rot).
// - `planta` de un edificio = [ancho X local, fondo Z local] de `EDIFICIOS` (catalogo-mundo), multiplicada por `escala`.
// - Si `settlements.ts` y los documentos chocan, manda `settlements.ts` (ver docs/progress/datos-mundo.md).
import { LIMITES_MUNDO, TAM_CELDA, celdaDe, claveCelda, type Clima, type IdBioma } from '../core/mundo';
import { EDIFICIOS, MURALLA, type IdEdificio, type IdEspecie, type IdObjeto, type IdSuelo } from '../core/catalogo-mundo';
import { ASENTAMIENTOS, CAMINOS } from './settlements';
import { MAZMORRAS } from './dungeons';

/** Factor del prototipo al juego. */
export const ESCALA_MAPA = 4;

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Geometría básica (pura)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface P2 {
  readonly x: number;
  readonly z: number;
}

/** Rectángulo girado: centro, giro `rot` (convención de arriba), `ancho` en X local y `fondo` en Z local. */
export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly ancho: number;
  readonly fondo: number;
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const mezcla = (a: number, b: number, t: number): number => a + (b - a) * t;

/** smoothstep de a a b. */
export function suave(a: number, b: number, v: number): number {
  if (b === a) return v < a ? 0 : 1;
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Dirección de fachada → rot. */
export function rotHacia(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

let tSeg = 0;
/** Distancia de (px, pz) al segmento AB; deja el parámetro en `tSeg`. */
function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  tSeg = t;
  const qx = ax + dx * t - px;
  const qz = az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}

/** Esquinas de un rectángulo girado (en orden). */
export function esquinas(r: Rect): P2[] {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  const out: P2[] = [];
  for (const [lx, lz] of [
    [-r.ancho / 2, -r.fondo / 2],
    [r.ancho / 2, -r.fondo / 2],
    [r.ancho / 2, r.fondo / 2],
    [-r.ancho / 2, r.fondo / 2],
  ] as const) {
    out.push({ x: r.x + lx * c + lz * s, z: r.z - lx * s + lz * c });
  }
  return out;
}

function proyeccion(r: Rect, ux: number, uz: number): [number, number] {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  // Ejes del rectángulo en mundo: X local = (c, −s), Z local = (s, c).
  const centro = r.x * ux + r.z * uz;
  const ext = (r.ancho / 2) * Math.abs(c * ux - s * uz) + (r.fondo / 2) * Math.abs(s * ux + c * uz);
  return [centro - ext, centro + ext];
}

/** ¿Se solapan dos rectángulos girados? (teorema del eje separador). `margen` agranda ambos. */
export function solapanRect(a: Rect, b: Rect, margen = 0): boolean {
  const ejes: [number, number][] = [];
  for (const r of [a, b]) {
    const c = Math.cos(r.rot);
    const s = Math.sin(r.rot);
    ejes.push([c, -s], [s, c]);
  }
  for (const [ux, uz] of ejes) {
    const [a0, a1] = proyeccion(a, ux, uz);
    const [b0, b1] = proyeccion(b, ux, uz);
    if (a1 + margen <= b0 || b1 + margen <= a0) return false;
  }
  return true;
}

/** Rectángulo que cubre un segmento con radio `r` (cápsula aproximada por caja). */
function rectDeSegmento(ax: number, az: number, bx: number, bz: number, r: number): Rect {
  const dx = bx - ax;
  const dz = bz - az;
  const l = Math.hypot(dx, dz);
  return { x: (ax + bx) / 2, z: (az + bz) / 2, rot: Math.atan2(dx, dz), ancho: 2 * r, fondo: l + 2 * r };
}

function circuloSolapaRect(cx: number, cz: number, radio: number, r: Rect): boolean {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  const dx = cx - r.x;
  const dz = cz - r.z;
  // A local: inversa del giro.
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = clamp(lx, -r.ancho / 2, r.ancho / 2);
  const qz = clamp(lz, -r.fondo / 2, r.fondo / 2);
  return Math.hypot(lx - qx, lz - qz) < radio;
}

/** ¿Está el punto dentro del rectángulo girado? */
export function puntoEnRect(px: number, pz: number, r: Rect): boolean {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  const dx = px - r.x;
  const dz = pz - r.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= r.ancho / 2 && Math.abs(lz) <= r.fondo / 2;
}

// ── Polilíneas ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface Polilinea {
  readonly puntos: readonly P2[];
  /** Distancia acumulada hasta cada punto. */
  readonly acum: readonly number[];
  readonly largo: number;
}

export function crearPolilinea(puntos: readonly P2[]): Polilinea {
  const acum = [0];
  let l = 0;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1]!;
    const b = puntos[i]!;
    l += Math.hypot(b.x - a.x, b.z - a.z);
    acum.push(l);
  }
  return { puntos, acum, largo: l };
}

/** Punto y dirección unitaria a la distancia `s` del inicio. */
export function puntoEnPolilinea(pl: Polilinea, s: number): { x: number; z: number; dx: number; dz: number } {
  const n = pl.puntos.length;
  s = clamp(s, 0, pl.largo);
  let i = 1;
  while (i < n - 1 && pl.acum[i]! < s) i++;
  const a = pl.puntos[i - 1]!;
  const b = pl.puntos[i]!;
  const l = pl.acum[i]! - pl.acum[i - 1]!;
  const t = l > 0 ? (s - pl.acum[i - 1]!) / l : 0;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const ll = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * t, z: a.z + dz * t, dx: dx / ll, dz: dz / ll };
}

/** Distancia del punto a la polilínea y distancia `s` a lo largo de ella del punto más cercano. */
export function cercanoEnPolilinea(pl: Polilinea, x: number, z: number): { d: number; s: number } {
  let mejor = Infinity;
  let sMejor = 0;
  for (let i = 1; i < pl.puntos.length; i++) {
    const a = pl.puntos[i - 1]!;
    const b = pl.puntos[i]!;
    const d = distSeg(x, z, a.x, a.z, b.x, b.z);
    if (d < mejor) {
      mejor = d;
      sMejor = pl.acum[i - 1]! + tSeg * (pl.acum[i]! - pl.acum[i - 1]!);
    }
  }
  return { d: mejor, s: sMejor };
}

/** Catmull-Rom uniforme por los puntos de control, con un punto cada `paso` m como mucho. */
function curva(ctrl: readonly P2[], paso: number): P2[] {
  const n = ctrl.length;
  const out: P2[] = [ctrl[0]!];
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(i - 1, 0)]!;
    const p1 = ctrl[i]!;
    const p2 = ctrl[i + 1]!;
    const p3 = ctrl[Math.min(i + 2, n - 1)]!;
    const k = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / paso));
    for (let j = 1; j <= k; j++) {
      const t = j / k;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  return out;
}

const r1 = (v: number): number => Math.round(v * 10) / 10;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

// ── Ruido barato y determinista (solo para manchas de bioma y bordes ondulados) ────────────────────────────────

function hash2(i: number, j: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Ruido de valor suave en [0, 1) con celda de 1 unidad. */
export function ruidoValor(x: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j);
  const b = hash2(i + 1, j);
  const c = hash2(i, j + 1);
  const d = hash2(i + 1, j + 1);
  return mezcla(mezcla(a, b, u), mezcla(c, d, u), v);
}

/** Ondulación suave de fronteras (±~35 m). */
function ondula(t: number, k: number): number {
  return 24 * Math.sin(t / 137 + k) + 11 * Math.sin(t / 53 + 2.3 * k);
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 1 · Regiones, clima y biomas
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export type IdRegion = 'valle' | 'lago' | 'norte' | 'sylvaren' | 'marca';

export interface CambioClima {
  readonly clima: Clima;
  /** Probabilidad de que el clima del día sea este (01_MUNDO.md, «Clima por región»). */
  readonly prob: number;
  /** 0..1, para el sistema de clima. */
  readonly intensidad: number;
  readonly nota?: string;
}

export type ZonaRegion =
  | { readonly forma: 'rect'; readonly xMin: number; readonly xMax: number; readonly zMin: number; readonly zMax: number }
  | { readonly forma: 'circulo'; readonly x: number; readonly z: number; readonly radio: number };

export interface Region {
  readonly id: IdRegion;
  readonly nombre: string;
  /** Zona aproximada de 01_MUNDO.md. La verdad es `regionEn(x, z)` (fronteras onduladas y prioridades). */
  readonly zona: ZonaRegion;
  readonly bioma: IdBioma;
  readonly clima: {
    readonly porDefecto: Clima;
    readonly intensidad: number;
    readonly cambios: readonly CambioClima[];
    readonly notas: string;
  };
}

export const REGIONES: readonly Region[] = [
  {
    id: 'valle',
    nombre: 'Valle de Castelvar',
    zona: { forma: 'rect', xMin: -600, xMax: 800, zMin: -350, zMax: 1000 },
    bioma: 'prado',
    clima: {
      porDefecto: 'despejado',
      intensidad: 0.2,
      cambios: [
        { clima: 'lluvia', prob: 0.2, intensidad: 0.6 },
        { clima: 'niebla', prob: 0.15, intensidad: 0.5, nota: 'matinal: se levanta a media mañana' },
      ],
      notas: 'Soleado con nubes altas; luz dorada al atardecer.',
    },
  },
  {
    id: 'lago',
    nombre: 'Lago Espejo',
    zona: { forma: 'circulo', x: -460, z: 760, radio: 210 },
    bioma: 'orilla',
    clima: {
      porDefecto: 'niebla',
      intensidad: 0.35,
      cambios: [{ clima: 'lluvia', prob: 0.25, intensidad: 0.6 }],
      notas: 'Neblina al amanecer (se despeja de día); reflejos fuertes.',
    },
  },
  {
    id: 'norte',
    nombre: 'Tierras Altas de Norhelm',
    zona: { forma: 'rect', xMin: -1300, xMax: 1400, zMin: -1350, zMax: -400 },
    bioma: 'taiga',
    clima: {
      porDefecto: 'nublado',
      intensidad: 0.5,
      cambios: [
        { clima: 'nieve', prob: 0.45, intensidad: 0.6 },
        { clima: 'nieve', prob: 0.1, intensidad: 1, nota: 'ventisca (no hay tipo propio en `Clima`)' },
      ],
      notas: 'Nublado frío, luz azulada, aliento visible. Nieve permanente desde Z −700.',
    },
  },
  {
    id: 'sylvaren',
    nombre: 'Bosque de Sylvaren',
    zona: { forma: 'rect', xMin: -1300, xMax: -700, zMin: -400, zMax: 1050 },
    bioma: 'bosqueAntiguo',
    clima: {
      porDefecto: 'despejado',
      intensidad: 0.3,
      cambios: [{ clima: 'lluvia', prob: 0.3, intensidad: 0.35, nota: 'lluvia fina' }],
      notas: 'Luz filtrada entre árboles colosales (rayos falsos con planos), niebla y luciérnagas.',
    },
  },
  {
    id: 'marca',
    nombre: 'La Marca de Ceniza',
    zona: { forma: 'rect', xMin: 800, xMax: 1500, zMin: -650, zMax: 1050 },
    bioma: 'ceniza',
    clima: {
      porDefecto: 'ceniza',
      intensidad: 0.35,
      cambios: [{ clima: 'ceniza', prob: 0.4, intensidad: 1, nota: 'lluvia de ceniza' }],
      notas: 'Bruma de ceniza, cielo naranja, partículas grises.',
    },
  },
];

export const REGION_POR_ID: Readonly<Record<IdRegion, Region>> = Object.fromEntries(
  REGIONES.map((r) => [r.id, r]),
) as Record<IdRegion, Region>;

/** Región en (x, z). Prioridad: lago > marca > norte > sylvaren > valle, con fronteras onduladas deterministas. */
export function regionEn(x: number, z: number): IdRegion {
  if (Math.hypot(x - LAGO.x, z - LAGO.z) < 210) return 'lago';
  if (x > 800 + ondula(z, 1) && z > -650 + ondula(x, 2)) return 'marca';
  if (z < -400 + ondula(x, 3)) return 'norte';
  if (x < -700 + ondula(z, 4)) return 'sylvaren';
  return 'valle';
}

/** Z donde empieza la nieve (permanente) en la columna x. */
export function zNieve(x: number): number {
  return -700 + 0.6 * ondula(x, 5);
}

/**
 * Bioma en (x, z): montaña en laderas y fuera de la zona caminable; orilla junto al agua; taiga Z −400..−700 y nieve
 * desde Z −700 en el norte; bosque antiguo en Sylvaren; ceniza en la Marca; prado con manchas de bosque en el Valle.
 */
export function biomaEn(x: number, z: number): IdBioma {
  if (alturaMontanas(x, z) > 28 || conoPico(x, z) > 60) return 'montana';
  if (distanciaAgua(x, z) < 7) return 'orilla';
  const r = regionEn(x, z);
  switch (r) {
    case 'norte':
      return z < zNieve(x) ? 'nieve' : 'taiga';
    case 'sylvaren':
      return 'bosqueAntiguo';
    case 'marca':
      return 'ceniza';
    case 'lago':
    case 'valle': {
      // Transición: franja de taiga en el borde norte del Valle.
      if (z < -340 + ondula(x, 6) * 0.5) return 'taiga';
      return esManchaDeBosque(x, z) ? 'bosque' : 'prado';
    }
  }
}

/** Manchas de bosque deterministas del Valle (~30 % del área), nunca encima de pueblos ni caminos. */
export function esManchaDeBosque(x: number, z: number): boolean {
  const n = 0.65 * ruidoValor(x / 190 + 11.3, z / 190 - 4.1) + 0.35 * ruidoValor(x / 70 - 2.7, z / 70 + 9.2);
  if (n < 0.58) return false;
  return esZonaLibre(x, z, 6);
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 2 · Relieve (parámetros; el terreno añade el ruido con su semilla)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export { LIMITES_MUNDO };

export interface MontanaBorde {
  readonly lado: 'norte' | 'oeste' | 'este' | 'sur';
  /** Alto en la cresta (varía a lo largo del borde entre min y max). */
  readonly altoMin: number;
  readonly altoMax: number;
  /** Metros DENTRO de la zona caminable donde empieza a subir. */
  readonly entra: number;
  /** Metros fuera del límite donde alcanza la cresta. */
  readonly ancho: number;
  /** No se puede cruzar (el terreno pone pendiente imposible y la física un muro). */
  readonly infranqueable: boolean;
  readonly aspecto: string;
}

export const MONTANAS_BORDE: readonly MontanaBorde[] = [
  { lado: 'norte', altoMin: 150, altoMax: 250, entra: 30, ancho: 220, infranqueable: true, aspecto: 'roca oscura y nieve' },
  { lado: 'oeste', altoMin: 120, altoMax: 220, entra: 30, ancho: 210, infranqueable: true, aspecto: 'montes boscosos de Sylvaren, roca pálida' },
  { lado: 'este', altoMin: 70, altoMax: 140, entra: 20, ancho: 200, infranqueable: true, aspecto: 'roca negra volcánica, al pie del Pico' },
  { lado: 'sur', altoMin: 30, altoMax: 60, entra: 20, ancho: 170, infranqueable: true, aspecto: 'colinas boscosas con niebla' },
];

/** El volcán: cono de ~900 m fuera de la zona caminable, siempre visible al este. */
export const PICO_CENICIENTO = {
  x: 1450,
  z: -450,
  alto: 900,
  /** Radio del cono principal y su exponente (perfil cóncavo: falda suave, cumbre empinada). */
  radio: 420,
  exponente: 1.8,
  /** Falda ancha que levanta la Marca hacia el volcán. */
  falda: { alto: 120, radio: 1000 },
  /** Cráter de la cumbre. */
  crater: { radio: 45, hondo: 70 },
  /** Penacho de humo (para el clima). */
  humo: { x: 1450, z: -450, y: 900 },
} as const;

/** Colinas del Valle y de las regiones (gaussianas: alto·exp(−d²/radio²)). */
export interface Colina {
  readonly x: number;
  readonly z: number;
  readonly radio: number;
  readonly alto: number;
  readonly nota?: string;
}

export const COLINAS: readonly Colina[] = [
  { x: 0, z: 60, radio: 150, alto: 12, nota: 'colina de Castelvar: la ciudad sube hacia la ciudadela' },
  { x: 330, z: 380, radio: 110, alto: 26, nota: 'Cueva de los Colmillos en su ladera; mirador del valle (postal 7)' },
  { x: 800, z: 500, radio: 95, alto: 30, nota: 'Torre Vigía Rota en la cima' },
  { x: 650, z: 420, radio: 120, alto: 16 },
  { x: -300, z: 300, radio: 110, alto: 12 },
  { x: 200, z: -150, radio: 150, alto: 24 },
  { x: -420, z: -160, radio: 160, alto: 28 },
  { x: 560, z: -120, radio: 150, alto: 30 },
  { x: -560, z: 360, radio: 120, alto: 18 },
  { x: 120, z: 820, radio: 150, alto: 16 },
  { x: 320, z: 960, radio: 120, alto: 22 },
  { x: -160, z: 960, radio: 120, alto: 18 },
  { x: -760, z: 540, radio: 120, alto: 20 },
  { x: -900, z: -500, radio: 150, alto: 34 },
  { x: 420, z: -620, radio: 170, alto: 40 },
  { x: -400, z: -1060, radio: 180, alto: 46 },
  { x: 720, z: -960, radio: 200, alto: 44 },
  { x: 900, z: 720, radio: 150, alto: 24 },
  { x: 1250, z: 520, radio: 120, alto: 28 },
];

/** Suelo base: valle a 6 m que sube hacia el norte (Norhelm ~50 m) y un poco hacia la Marca. */
export const SUELO_BASE = {
  alturaValle: 6,
  /** Subida hacia el norte a partir de Z −200 (m por m). */
  subidaNorte: { desdeZ: -200, pendiente: 0.055 },
  /** Subida suave de la Marca a partir de X 500. */
  subidaEste: { desdeX: 500, pendiente: 0.03 },
  /** Hondonada alrededor del Lago Espejo. */
  hondonadaLago: { hondo: 2.5, radio: 260 },
} as const;

const blando = (u: number, k: number): number => (Math.sqrt(u * u + k * k) + u) / 2 - k / 2;

function alturaMontanas(x: number, z: number): number {
  const L = LIMITES_MUNDO;
  let h = 0;
  for (let k = 0; k < MONTANAS_BORDE.length; k++) {
    const m = MONTANAS_BORDE[k]!;
    let d: number;
    let t: number;
    switch (m.lado) {
      case 'norte':
        d = L.zMin - z;
        t = x;
        break;
      case 'sur':
        d = z - L.zMax;
        t = x;
        break;
      case 'oeste':
        d = L.xMin - x;
        t = z;
        break;
      case 'este':
        d = x - L.xMax;
        t = z;
        break;
    }
    if (d < -m.entra) continue;
    const v = 0.5 + 0.3 * Math.sin(t / 173 + k * 1.7) + 0.2 * Math.sin(t / 61 + k * 4.1);
    const alto = m.altoMin + (m.altoMax - m.altoMin) * v;
    const cresta = 1 + 0.06 * Math.sin(t / 23 + k) * suave(0, m.ancho, d);
    h = Math.max(h, alto * cresta * suave(-m.entra, m.ancho, d));
  }
  return h;
}

function conoPico(x: number, z: number): number {
  const P = PICO_CENICIENTO;
  const d = Math.hypot(x - P.x, z - P.z);
  let h = 0;
  if (d < P.radio) h += P.alto * Math.pow(1 - d / P.radio, P.exponente);
  if (d < P.falda.radio) h += P.falda.alto * (1 - d / P.falda.radio) ** 2;
  if (d < P.crater.radio) h -= P.crater.hondo * (1 - (d / P.crater.radio) ** 2);
  return h;
}

const CELDA_COLINAS = 128;
let idxColinas: Map<number, number[]> | null = null;
const SIN_COLINAS: number[] = [];

function colinasCerca(x: number, z: number): readonly number[] {
  if (!idxColinas) {
    idxColinas = new Map();
    COLINAS.forEach((c, k) => {
      const r = 3 * c.radio;
      for (let j = Math.floor((c.z - r) / CELDA_COLINAS); j <= Math.floor((c.z + r) / CELDA_COLINAS); j++) {
        for (let i = Math.floor((c.x - r) / CELDA_COLINAS); i <= Math.floor((c.x + r) / CELDA_COLINAS); i++) {
          const clave = j * 4096 + i;
          const l = idxColinas!.get(clave);
          if (l) l.push(k);
          else idxColinas!.set(clave, [k]);
        }
      }
    });
  }
  return idxColinas.get(Math.floor(z / CELDA_COLINAS) * 4096 + Math.floor(x / CELDA_COLINAS)) ?? SIN_COLINAS;
}

/** Relieve natural (sin explanadas, caminos ni agua). Barato y continuo. */
export function alturaNatural(x: number, z: number): number {
  const B = SUELO_BASE;
  let h = B.alturaValle;
  h += B.subidaNorte.pendiente * blando(B.subidaNorte.desdeZ - z, 60);
  h += B.subidaEste.pendiente * blando(x - B.subidaEste.desdeX, 60);
  const dl2 = (x - LAGO.x) ** 2 + (z - LAGO.z) ** 2;
  h -= B.hondonadaLago.hondo * Math.exp(-dl2 / B.hondonadaLago.radio ** 2);
  const lista = colinasCerca(x, z);
  for (let k = 0; k < lista.length; k++) {
    const c = COLINAS[lista[k]!]!;
    const dx = x - c.x;
    const dz = z - c.z;
    const r2 = c.radio * c.radio;
    const d2 = dx * dx + dz * dz;
    if (d2 < 9 * r2) h += c.alto * Math.exp(-d2 / r2);
  }
  h += alturaMontanas(x, z);
  h += conoPico(x, z);
  return h;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 3 · Agua: río Albo, Arroyo de los Robles, Lago Espejo
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface PuntoRio {
  readonly x: number;
  readonly z: number;
  /** Anchura del agua (m). */
  readonly ancho: number;
  /** Profundidad en el centro del cauce (m). */
  readonly prof: number;
}

export interface Rio {
  readonly id: 'albo' | 'arroyo-robles';
  readonly nombre: string;
  /** Puntos de control de la fuente a la desembocadura. */
  readonly control: readonly PuntoRio[];
  /** Recorrido denso (un punto cada ≤ 40 m) con anchura, profundidad y nivel del agua en cada punto. */
  readonly linea: Polilinea;
  readonly ancho: readonly number[];
  readonly prof: readonly number[];
  readonly nivel: readonly number[];
  /** Dónde acaba: 'lago' o 'borde' (se pierde en las colinas del sur). */
  readonly desemboca: 'lago' | 'borde';
}

export interface Lago {
  readonly id: 'espejo';
  readonly nombre: string;
  readonly x: number;
  readonly z: number;
  /** Radio medio; la orilla ondula con `ondasOrilla` (radio(θ) = radio + Σ a·sin(k·θ + fase)). */
  readonly radio: number;
  readonly ondasOrilla: readonly { readonly a: number; readonly k: number; readonly fase: number }[];
  readonly nivel: number;
  readonly prof: number;
  /** Isla del Templo Sumergido (10_MAZMORRAS_NUEVAS.md). */
  readonly isla: { readonly x: number; readonly z: number; readonly radio: number };
}

export const LAGO: Lago = {
  id: 'espejo',
  nombre: 'Lago Espejo',
  x: -460,
  z: 760,
  radio: 150,
  ondasOrilla: [
    { a: 9, k: 3, fase: 0.7 },
    { a: 5, k: 7, fase: 2.1 },
  ],
  nivel: 2,
  prof: 8,
  isla: { x: -470, z: 820, radio: 14 },
};

export function radioOrillaLago(x: number, z: number): number {
  const th = Math.atan2(z - LAGO.z, x - LAGO.x);
  let r = LAGO.radio;
  for (const o of LAGO.ondasOrilla) r += o.a * Math.sin(o.k * th + o.fase);
  return r;
}

function alturaIsla(x: number, z: number): number {
  const I = LAGO.isla;
  const d = Math.hypot(x - I.x, z - I.z);
  return LAGO.nivel + 2.5 - (d / I.radio) ** 2 * 4.5;
}

const CONTROL_ALBO: readonly PuntoRio[] = [
  { x: -80, z: -1300, ancho: 4, prof: 0.6 }, // nace en las Tierras Altas
  { x: -60, z: -1150, ancho: 6, prof: 0.8 },
  { x: -100, z: -950, ancho: 8, prof: 1 }, // puente de troncos de la Senda de la Mina
  { x: -120, z: -800, ancho: 9, prof: 1.1 },
  { x: -100, z: -650, ancho: 10, prof: 1.2 },
  { x: -92, z: -500, ancho: 10, prof: 1.2 },
  { x: -128, z: -330, ancho: 11, prof: 1.3 },
  { x: -158, z: -150, ancho: 12, prof: 1.4 },
  { x: -156, z: 0, ancho: 12, prof: 1.5 },
  { x: -150, z: 80, ancho: 12, prof: 1.6 }, // Puente de Piedra, 150 m al oeste de Castelvar
  { x: -180, z: 250, ancho: 13, prof: 1.6 },
  { x: -262, z: 400, ancho: 14, prof: 1.8 },
  { x: -340, z: 500, ancho: 15, prof: 1.6 },
  { x: -415, z: 570, ancho: 22, prof: 0.5 }, // vado de piedras de Vadoclaro (el más bajo)
  { x: -428, z: 625, ancho: 18, prof: 2.5 }, // entra en el lago
  { x: -436, z: 660, ancho: 18, prof: 3.5 },
];

const CONTROL_ARROYO: readonly PuntoRio[] = [
  { x: 575, z: 380, ancho: 2, prof: 0.4 }, // manantial
  { x: 530, z: 480, ancho: 3, prof: 0.5 },
  { x: 495, z: 580, ancho: 3, prof: 0.6 },
  { x: 478, z: 640, ancho: 4, prof: 0.7 }, // puentecillo del Camino Real y molino de Garet
  { x: 480, z: 720, ancho: 4, prof: 0.7 },
  { x: 500, z: 830, ancho: 4, prof: 0.7 },
  { x: 535, z: 940, ancho: 4, prof: 0.7 },
  { x: 550, z: 1030, ancho: 4, prof: 0.7 }, // se pierde en las colinas del sur
];

function crearRio(id: Rio['id'], nombre: string, control: readonly PuntoRio[], desemboca: Rio['desemboca']): Rio {
  const puntos = curva(control, 40);
  const linea = crearPolilinea(puntos);
  const ctrl = crearPolilinea(control);
  const ancho: number[] = [];
  const prof: number[] = [];
  const nivel: number[] = [];
  let ultimo = Infinity;
  for (const p of puntos) {
    // Anchura y profundidad interpoladas de los puntos de control más cercanos (a lo largo).
    const { s } = cercanoEnPolilinea(ctrl, p.x, p.z);
    let i = 1;
    while (i < control.length - 1 && ctrl.acum[i]! < s) i++;
    const a = control[i - 1]!;
    const b = control[i]!;
    const l = ctrl.acum[i]! - ctrl.acum[i - 1]!;
    const t = l > 0 ? clamp((s - ctrl.acum[i - 1]!) / l, 0, 1) : 0;
    ancho.push(r1(mezcla(a.ancho, b.ancho, t)));
    prof.push(r1(mezcla(a.prof, b.prof, t)));
    // Nivel: siempre baja, 1,2 m bajo el relieve natural, nunca por debajo del lago.
    let n = Math.min(ultimo, alturaNatural(p.x, p.z) - 1.2);
    if (desemboca === 'lago') n = Math.max(n, LAGO.nivel);
    nivel.push(r3(n));
    ultimo = n;
  }
  if (desemboca === 'lago') {
    // Los últimos puntos (ya en el lago) quedan al nivel del lago.
    for (let i = 0; i < puntos.length; i++) {
      const p = puntos[i]!;
      if (Math.hypot(p.x - LAGO.x, p.z - LAGO.z) < radioOrillaLago(p.x, p.z) + 20) nivel[i] = LAGO.nivel;
    }
    for (let i = 1; i < nivel.length; i++) nivel[i] = Math.min(nivel[i]!, nivel[i - 1]!);
  }
  return { id, nombre, control, linea, ancho, prof, nivel, desemboca };
}

export const RIOS: readonly Rio[] = [
  crearRio('albo', 'Río Albo', CONTROL_ALBO, 'lago'),
  crearRio('arroyo-robles', 'Arroyo de los Robles', CONTROL_ARROYO, 'borde'),
];

export const RIO_ALBO = RIOS[0]!;
export const ARROYO_ROBLES = RIOS[1]!;

/** Datos de un río en el punto más cercano a (x, z): distancia al eje y anchura/profundidad/nivel interpolados. */
function muestraRio(rio: Rio, x: number, z: number, segs?: readonly number[]): { d: number; ancho: number; prof: number; nivel: number } {
  const pts = rio.linea.puntos;
  let mejor = Infinity;
  let im = 1;
  let tm = 0;
  const probar = (i: number): void => {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const d = distSeg(x, z, a.x, a.z, b.x, b.z);
    if (d < mejor) {
      mejor = d;
      im = i;
      tm = tSeg;
    }
  };
  if (segs) for (const i of segs) probar(i);
  else for (let i = 1; i < pts.length; i++) probar(i);
  return {
    d: mejor,
    ancho: mezcla(rio.ancho[im - 1]!, rio.ancho[im]!, tm),
    prof: mezcla(rio.prof[im - 1]!, rio.prof[im]!, tm),
    nivel: mezcla(rio.nivel[im - 1]!, rio.nivel[im]!, tm),
  };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 6a · Murallas y puertas (se necesitan antes que los caminos, que salen de las puertas)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface PuertaMuralla {
  readonly id: string;
  readonly nombre: string;
  /** Centro del hueco, sobre la línea de la muralla. */
  readonly x: number;
  readonly z: number;
  /** La cara exterior mira hacia (sin rot, cos rot). */
  readonly rot: number;
  /** Ángulo paramétrico en la elipse (x = cx + rX·cos t, z = cz + rZ·sin t). */
  readonly t: number;
  readonly ancho: number;
  /** Punto del camino justo fuera de la puerta. */
  readonly exterior: P2;
  /** Punto justo dentro. */
  readonly interior: P2;
}

export interface TorreMuralla {
  readonly x: number;
  readonly z: number;
  readonly t: number;
  readonly diametro: number;
  readonly alto: number;
}

export interface Muralla {
  readonly tipo: 'piedra' | 'piedra-baja' | 'empalizada';
  readonly cx: number;
  readonly cz: number;
  readonly radioX: number;
  readonly radioZ: number;
  readonly alto: number;
  readonly grueso: number;
  /** Paseo de ronda caminable encima. */
  readonly ronda: boolean;
  readonly torres: readonly TorreMuralla[];
  readonly puertas: readonly PuertaMuralla[];
  /** Arcos de muralla entre torres y puertas (en t, de t0 a t1 creciente). */
  readonly tramos: readonly { readonly t0: number; readonly t1: number }[];
}

function puntoElipse(cx: number, cz: number, a: number, b: number, t: number): P2 {
  return { x: cx + a * Math.cos(t), z: cz + b * Math.sin(t) };
}

function crearMuralla(
  tipo: Muralla['tipo'],
  cx: number,
  cz: number,
  a: number,
  b: number,
  alto: number,
  grueso: number,
  puertasLocales: readonly { id: string; nombre: string; dx: number; dz: number }[],
  torresT: readonly number[],
  diamTorre: number,
  altoTorre: number,
): Muralla {
  const anchoPuerta = MURALLA.puerta.ancho;
  const puertas: PuertaMuralla[] = puertasLocales.map((p) => {
    const t = Math.atan2(p.dz / b, p.dx / a);
    const q = puntoElipse(cx, cz, a, b, t);
    let nx = Math.cos(t) / a;
    let nz = Math.sin(t) / b;
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    return {
      id: p.id,
      nombre: p.nombre,
      x: r1(q.x),
      z: r1(q.z),
      rot: r3(Math.atan2(nx, nz)),
      t: r3(t),
      ancho: anchoPuerta,
      exterior: { x: r1(q.x + nx * 5), z: r1(q.z + nz * 5) },
      interior: { x: r1(q.x - nx * 8), z: r1(q.z - nz * 8) },
    };
  });
  const torres: TorreMuralla[] = torresT.map((t) => {
    const q = puntoElipse(cx, cz, a, b, t);
    return { x: r1(q.x), z: r1(q.z), t: r3(t), diametro: diamTorre, alto: altoTorre };
  });
  // Obstáculos ordenados por t con su semiancho angular aproximado.
  const norm = (t: number): number => ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const radioEn = (t: number): number => Math.hypot(a * Math.sin(t), b * Math.cos(t)) || 1;
  const obs = [
    ...puertas.map((p) => ({ t: norm(p.t), medio: p.ancho / 2 / radioEn(p.t) })),
    ...torres.map((q) => ({ t: norm(q.t), medio: (q.diametro / 2) * 0.8 / radioEn(q.t) })),
  ].sort((u, v) => u.t - v.t);
  const tramos: { t0: number; t1: number }[] = [];
  if (obs.length === 0) tramos.push({ t0: 0, t1: 2 * Math.PI });
  for (let i = 0; i < obs.length; i++) {
    const u = obs[i]!;
    const v = obs[(i + 1) % obs.length]!;
    const t0 = u.t + u.medio;
    let t1 = v.t - v.medio;
    if (i === obs.length - 1) t1 += 2 * Math.PI;
    if (t1 > t0) tramos.push({ t0: r3(t0), t1: r3(t1) });
  }
  return { tipo, cx, cz, radioX: a, radioZ: b, alto, grueso, ronda: tipo === 'piedra', torres, puertas, tramos };
}

function centroDe(id: string): P2 {
  const a = ASENTAMIENTOS.find((s) => s.id === id);
  if (!a) throw new Error(`Asentamiento desconocido: ${id}`);
  return { x: a.x * ESCALA_MAPA, z: a.z * ESCALA_MAPA };
}

const C_CASTELVAR = centroDe('castelvar');
const C_ROBLEDO = centroDe('robledo');
const C_VADOCLARO = centroDe('vadoclaro');
const C_NORHELM = centroDe('norhelm');
const C_ESCARCHA = centroDe('escarcha');
const C_LUNARGENTA = centroDe('lunargenta');
const C_HOJAVERDE = centroDe('hojaverde');
const C_GRAKHAR = centroDe('grakhar');

const deg = (g: number): number => (g * Math.PI) / 180;

/** Castelvar: elipse 240 × 220 m, 8 m de alto, 3 de grueso, 8 torres de 12 m y 3 puertas con rastrillo. */
export const MURALLA_CASTELVAR = crearMuralla(
  'piedra',
  C_CASTELVAR.x,
  C_CASTELVAR.z,
  120,
  110,
  MURALLA.tramo.alto,
  MURALLA.tramo.grueso,
  [
    { id: 'norte', nombre: 'Puerta Norte', dx: 24, dz: -110 },
    { id: 'oeste', nombre: 'Puerta Oeste', dx: -120, dz: 0 },
    { id: 'sur', nombre: 'Puerta Sur', dx: 0, dz: 110 },
  ],
  [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map(deg),
  MURALLA.torre.diametro,
  MURALLA.torre.alto,
);

const MURALLA_NORHELM = crearMuralla(
  'empalizada',
  C_NORHELM.x,
  C_NORHELM.z,
  110,
  100,
  7,
  2,
  [
    { id: 'sur', nombre: 'Puerta del Sur', dx: 0, dz: 100 },
    { id: 'oeste', nombre: 'Puerta del Oeste', dx: -110, dz: 20 },
  ],
  [45, 135, 225, 315].map(deg),
  MURALLA.torre.diametro,
  10,
);

const MURALLA_LUNARGENTA = crearMuralla(
  'piedra-baja',
  C_LUNARGENTA.x,
  C_LUNARGENTA.z,
  120,
  120,
  4,
  1.5,
  [
    { id: 'este', nombre: 'Puerta del Este', dx: 120, dz: 0 },
    { id: 'sur', nombre: 'Puerta del Sur', dx: 0, dz: 120 },
  ],
  [],
  0,
  0,
);

const MURALLA_GRAKHAR = crearMuralla(
  'empalizada',
  C_GRAKHAR.x,
  C_GRAKHAR.z,
  80,
  80,
  4,
  1,
  [
    { id: 'oeste', nombre: 'Puerta Oeste', dx: -80, dz: 0 },
    { id: 'sur', nombre: 'Puerta Sur', dx: 0, dz: 80 },
  ],
  [],
  0,
  0,
);

function puerta(m: Muralla, id: string): PuertaMuralla {
  const p = m.puertas.find((q) => q.id === id);
  if (!p) throw new Error(`Puerta desconocida: ${id}`);
  return p;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 4 · Caminos
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export type IdRecorrido =
  | 'camino-real'
  | 'camino-lago'
  | 'camino-norte'
  | 'senda-mina'
  | 'camino-luna'
  | 'senda-cazadores'
  | 'senda-juncal'
  | 'camino-ceniza'
  | 'paso-musgo'
  | 'atajo-robledal';

export interface Recorrido {
  readonly id: IdRecorrido;
  readonly nombre: string;
  /** Igual que en `CAMINOS` de settlements.ts (el par desde/hasta identifica el camino). */
  readonly desde: string;
  readonly hasta: string;
  /** Recorrido completo de `desde` a `hasta` (un punto cada ≤ 50 m). */
  readonly linea: Polilinea;
  /**
   * Distancia a lo largo de `linea` desde la que el camino es propio. Antes comparte firme con `comparteCon`
   * (el Camino de la Ceniza sale de Castelvar por el Camino Real hasta el cruce del Altar). Terreno y pueblos
   * solo dibujan, aplanan y ponen hitos en la parte propia.
   */
  readonly sPropio: number;
  readonly comparteCon?: IdRecorrido;
  readonly ancho: number;
  readonly suelo: IdSuelo;
  readonly paisaje: string;
}

interface DefRecorrido {
  id: IdRecorrido;
  nombre: string;
  desde: string;
  hasta: string;
  ctrl: P2[];
  ancho: number;
  suelo: IdSuelo;
  paisaje: string;
  /** Comparte el principio con otro recorrido hasta su punto de control número `hastaCtrl`. */
  comparte?: { con: IdRecorrido; hastaCtrl: number };
}

const P = (x: number, z: number): P2 => ({ x, z });
const PCV = MURALLA_CASTELVAR;

/** Borde de la plaza de Robledo hacia un punto (los caminos acaban ahí). */
function bordeRobledo(dx: number, dz: number): P2 {
  const l = Math.hypot(dx, dz);
  return P(r1(C_ROBLEDO.x + (dx / l) * 16), r1(C_ROBLEDO.z + (dz / l) * 16));
}

const CTRL_REAL: P2[] = [
  puerta(PCV, 'sur').exterior,
  P(0, 262),
  P(70, 290),
  P(150, 320), // cruce del Altar del Alba: aquí sale el Camino de la Ceniza
  P(205, 372),
  P(240, 432),
  P(292, 482),
  P(352, 532),
  P(410, 580),
  P(462, 625),
  bordeRobledo(-12, -9),
];

const DEF_RECORRIDOS: DefRecorrido[] = [
  {
    id: 'camino-real',
    nombre: 'Camino Real del Sur',
    desde: 'castelvar',
    hasta: 'robledo',
    ctrl: CTRL_REAL,
    ancho: 5,
    suelo: 'camino',
    paisaje: 'Prados y robledales; pasa junto a la Cueva de los Colmillos',
  },
  {
    id: 'camino-lago',
    nombre: 'Camino del Lago',
    desde: 'castelvar',
    hasta: 'vadoclaro',
    ctrl: [
      puerta(PCV, 'oeste').exterior,
      P(-132, 145),
      P(-148, 215),
      P(-190, 320),
      P(-252, 428),
      P(-318, 508),
      P(-356, 560),
      P(r1(C_VADOCLARO.x + 6), r1(C_VADOCLARO.z - 10)),
    ],
    ancho: 4,
    suelo: 'camino',
    paisaje: 'Sigue el río Albo hacia el sur por su orilla este',
  },
  {
    id: 'camino-norte',
    nombre: 'Camino del Norte',
    desde: 'castelvar',
    hasta: 'norhelm',
    ctrl: [
      puerta(PCV, 'norte').exterior,
      P(32, -60),
      P(45, -180),
      P(60, -320),
      P(75, -480),
      P(90, -640),
      P(104, -780),
      P(116, -870),
      puerta(MURALLA_NORHELM, 'sur').exterior,
    ],
    ancho: 4,
    suelo: 'camino',
    paisaje: 'Sube del prado a la taiga; nieve desde Z −700',
  },
  {
    id: 'senda-mina',
    nombre: 'Senda de la Mina',
    desde: 'norhelm',
    hasta: 'escarcha',
    ctrl: [
      puerta(MURALLA_NORHELM, 'oeste').exterior,
      P(-40, -968),
      P(-95, -950),
      P(-150, -925),
      P(-250, -885),
      P(-330, -850),
      P(-430, -800),
      P(r1(C_ESCARCHA.x + 11), r1(C_ESCARCHA.z + 2)),
    ],
    ancho: 3,
    suelo: 'camino',
    paisaje: 'Nieve y pinos; puente de troncos sobre el Albo',
  },
  {
    id: 'camino-luna',
    nombre: 'Camino de la Luna',
    desde: 'castelvar',
    hasta: 'lunargenta',
    ctrl: [
      puerta(PCV, 'oeste').exterior,
      P(-134, 90),
      P(-152, 80),
      P(-178, 77),
      P(-262, 60),
      P(-400, 25),
      P(-550, -5),
      P(-700, -35),
      P(-860, -60),
      puerta(MURALLA_LUNARGENTA, 'este').exterior,
    ],
    ancho: 4,
    suelo: 'camino',
    paisaje: 'Cruza el Albo por el Puente de Piedra y entra en el bosque antiguo',
  },
  {
    id: 'senda-cazadores',
    nombre: 'Senda de los Cazadores',
    desde: 'lunargenta',
    hasta: 'hojaverde',
    ctrl: [
      puerta(MURALLA_LUNARGENTA, 'sur').exterior,
      P(-1136, 150),
      P(-1090, 300),
      P(-1080, 450),
      P(-1055, 600),
      P(-1030, 700),
      P(r1(C_HOJAVERDE.x - 6), r1(C_HOJAVERDE.z - 12)),
    ],
    ancho: 3,
    suelo: 'camino',
    paisaje: 'Bosque y arroyos; el Nido de Telaraña queda cerca',
  },
  {
    id: 'senda-juncal',
    nombre: 'Senda del Juncal',
    desde: 'vadoclaro',
    hasta: 'hojaverde',
    ctrl: [
      P(r1(C_VADOCLARO.x - 8), r1(C_VADOCLARO.z - 6)),
      P(-402, 584),
      P(-430, 566), // vado de piedras
      P(-470, 575),
      P(-530, 595),
      P(-600, 640),
      P(-652, 702),
      P(-702, 780),
      P(-800, 792),
      P(-900, 786),
      P(r1(C_HOJAVERDE.x + 12), r1(C_HOJAVERDE.z + 1)),
    ],
    ancho: 3,
    suelo: 'camino',
    paisaje: 'Orilla norte del lago y juncales; cruza el Albo por el vado',
  },
  {
    id: 'camino-ceniza',
    nombre: 'Camino de la Ceniza',
    desde: 'castelvar',
    hasta: 'grakhar',
    comparte: { con: 'camino-real', hastaCtrl: 3 },
    ctrl: [
      ...CTRL_REAL.slice(0, 4),
      P(230, 330),
      P(300, 302),
      P(400, 278),
      P(520, 250),
      P(640, 216),
      P(760, 206),
      P(870, 250),
      P(955, 290),
      puerta(MURALLA_GRAKHAR, 'oeste').exterior,
    ],
    ancho: 4,
    suelo: 'camino',
    paisaje: 'Del verde al gris; ruinas quemadas',
  },
  {
    id: 'paso-musgo',
    nombre: 'Paso del Musgo',
    desde: 'escarcha',
    hasta: 'lunargenta',
    ctrl: [
      P(r1(C_ESCARCHA.x - 11), r1(C_ESCARCHA.z + 4)),
      P(-600, -700),
      P(-700, -590),
      P(-800, -470),
      P(-890, -350),
      P(-950, -230),
      P(-990, -135),
      puerta(MURALLA_LUNARGENTA, 'este').exterior,
    ],
    ancho: 3,
    suelo: 'camino',
    paisaje: 'Frontera nieve–bosque, poco transitado',
  },
  {
    id: 'atajo-robledal',
    nombre: 'Atajo del Robledal',
    desde: 'robledo',
    hasta: 'grakhar',
    ctrl: [
      bordeRobledo(0, -1),
      P(545, 615),
      P(600, 596),
      P(680, 572),
      P(745, 556),
      P(800, 556), // pasa al pie de la Torre Vigía Rota
      P(880, 522),
      P(960, 470),
      P(1030, 420),
      puerta(MURALLA_GRAKHAR, 'sur').exterior,
    ],
    ancho: 3,
    suelo: 'camino',
    paisaje: 'Colinas y la Torre Vigía Rota',
  },
];

function crearRecorridos(): Recorrido[] {
  const out: Recorrido[] = [];
  const densos = new Map<IdRecorrido, P2[]>();
  for (const d of DEF_RECORRIDOS) {
    let puntos: P2[];
    let sPropio = 0;
    if (d.comparte) {
      const otro = DEF_RECORRIDOS.find((o) => o.id === d.comparte!.con)!;
      const k = d.comparte.hastaCtrl;
      // Prefijo: la curva del otro hasta su punto de control k (exacto), luego la propia.
      const otroDenso = densos.get(otro.id) ?? curva(otro.ctrl, 50);
      const pk = otro.ctrl[k]!;
      const corte = otroDenso.findIndex((p) => Math.hypot(p.x - pk.x, p.z - pk.z) < 0.01);
      const prefijo = otroDenso.slice(0, corte + 1);
      const propio = curva(d.ctrl.slice(k), 50);
      puntos = [...prefijo, ...propio.slice(1)];
      sPropio = crearPolilinea(prefijo).largo;
    } else {
      puntos = curva(d.ctrl, 50);
    }
    puntos = puntos.map((p) => P(r1(p.x), r1(p.z)));
    densos.set(d.id, puntos);
    const r: Recorrido = {
      id: d.id,
      nombre: d.nombre,
      desde: d.desde,
      hasta: d.hasta,
      linea: crearPolilinea(puntos),
      sPropio: r1(sPropio),
      ancho: d.ancho,
      suelo: d.suelo,
      paisaje: d.paisaje,
    };
    out.push(d.comparte ? { ...r, comparteCon: d.comparte.con } : r);
  }
  return out;
}

export const RECORRIDOS: readonly Recorrido[] = crearRecorridos();

export const RECORRIDO_POR_ID: Readonly<Record<IdRecorrido, Recorrido>> = Object.fromEntries(
  RECORRIDOS.map((r) => [r.id, r]),
) as Record<IdRecorrido, Recorrido>;

/** El recorrido de un camino de `CAMINOS` (en cualquier sentido). */
export function recorridoDe(desde: string, hasta: string): Recorrido | undefined {
  return RECORRIDOS.find((r) => (r.desde === desde && r.hasta === hasta) || (r.desde === hasta && r.hasta === desde));
}

/** Los caminos de `CAMINOS` que no tienen recorrido (debería ser vacío; lo comprueba una prueba). */
export function caminosSinRecorrido(): string[] {
  return CAMINOS.filter((c) => !recorridoDe(c.desde, c.hasta)).map((c) => `${c.desde}–${c.hasta}`);
}

/** Parte propia del recorrido (la que se dibuja). */
export function lineaPropia(r: Recorrido): Polilinea {
  if (r.sPropio <= 0) return r.linea;
  const pts: P2[] = [];
  const ini = puntoEnPolilinea(r.linea, r.sPropio);
  pts.push(P(r1(ini.x), r1(ini.z)));
  for (let i = 0; i < r.linea.puntos.length; i++) if (r.linea.acum[i]! > r.sPropio + 0.5) pts.push(r.linea.puntos[i]!);
  return crearPolilinea(pts);
}

export interface Hito {
  readonly camino: IdRecorrido;
  readonly x: number;
  readonly z: number;
  /** La cara grabada mira al camino. */
  readonly rot: number;
  /** Metros desde `desde` a lo largo del camino (múltiplo de 100). */
  readonly s: number;
  /** Metros que faltan hasta `hasta`. */
  readonly faltan: number;
}

/** Hitos de piedra cada 100 m (desde el origen del camino), en la parte propia, a la derecha del firme. */
export function hitosDe(camino: Recorrido | IdRecorrido): Hito[] {
  const r = typeof camino === 'string' ? RECORRIDO_POR_ID[camino] : camino;
  const out: Hito[] = [];
  for (let s = 100; s < r.linea.largo - 20; s += 100) {
    if (s < r.sPropio + 20) continue;
    const p = puntoEnPolilinea(r.linea, s);
    // Derecha según el avance: (−dz, dx) es la izquierda en este sistema (norte −Z, este +X) → derecha = (dz… )
    const nx = -p.dz;
    const nz = p.dx;
    const off = r.ancho / 2 + 0.8;
    out.push({
      camino: r.id,
      x: r1(p.x + nx * off),
      z: r1(p.z + nz * off),
      rot: r3(rotHacia(-nx, -nz)),
      s,
      faltan: Math.round(r.linea.largo - s),
    });
  }
  return out;
}

export interface Cruce {
  readonly x: number;
  readonly z: number;
  readonly caminos: readonly IdRecorrido[];
  /** Una tablilla por destino: hacia dónde apunta (rot) y a cuántos metros por camino. */
  readonly destinos: readonly { readonly asentamiento: string; readonly nombre: string; readonly rot: number; readonly metros: number }[];
  /** Dónde va el poste con carteles (fuera del firme). */
  readonly poste: { readonly x: number; readonly z: number; readonly rot: number };
}

let cacheCruces: Cruce[] | null = null;

/** Cruces de caminos: extremos que tocan otro camino y cortes entre caminos. Para los postes con carteles. */
export function crucesDeCaminos(): Cruce[] {
  if (cacheCruces) return cacheCruces;
  const props = RECORRIDOS.map((r) => ({ r, pl: lineaPropia(r) }));
  const puntos: { x: number; z: number; ids: Set<IdRecorrido> }[] = [];
  const anotar = (x: number, z: number, ids: IdRecorrido[]): void => {
    const c = puntos.find((p) => Math.hypot(p.x - x, p.z - z) < 18);
    if (c) for (const id of ids) c.ids.add(id);
    else puntos.push({ x, z, ids: new Set(ids) });
  };
  // (a) Extremos de un camino junto a otro camino.
  for (const a of props) {
    for (const ext of [a.pl.puntos[0]!, a.pl.puntos[a.pl.puntos.length - 1]!]) {
      for (const b of props) {
        if (b === a) continue;
        const { d } = cercanoEnPolilinea(b.pl, ext.x, ext.z);
        if (d < 8) anotar(ext.x, ext.z, [a.r.id, b.r.id]);
      }
    }
  }
  // (a') Extremos de dos caminos muy cerca (salen del mismo pueblo por el mismo lado).
  for (let i = 0; i < props.length; i++) {
    for (let j = i + 1; j < props.length; j++) {
      const A = props[i]!.pl.puntos;
      const B = props[j]!.pl.puntos;
      for (const a of [A[0]!, A[A.length - 1]!]) {
        for (const b of [B[0]!, B[B.length - 1]!]) {
          if (Math.hypot(a.x - b.x, a.z - b.z) < 25) anotar((a.x + b.x) / 2, (a.z + b.z) / 2, [props[i]!.r.id, props[j]!.r.id]);
        }
      }
    }
  }
  // (b) Cortes entre segmentos de caminos distintos.
  for (let i = 0; i < props.length; i++) {
    for (let j = i + 1; j < props.length; j++) {
      const A = props[i]!.pl.puntos;
      const B = props[j]!.pl.puntos;
      for (let u = 1; u < A.length; u++) {
        for (let v = 1; v < B.length; v++) {
          const q = corte(A[u - 1]!, A[u]!, B[v - 1]!, B[v]!);
          if (q) anotar(q.x, q.z, [props[i]!.r.id, props[j]!.r.id]);
        }
      }
    }
  }
  const nombreDe = (id: string): string => ASENTAMIENTOS.find((s) => s.id === id)?.nombre ?? id;
  cacheCruces = puntos.map((c) => {
    const destinos = new Map<string, { asentamiento: string; nombre: string; rot: number; metros: number }>();
    const ids = [...c.ids];
    for (const id of ids) {
      const r = RECORRIDO_POR_ID[id];
      const { s } = cercanoEnPolilinea(r.linea, c.x, c.z);
      const p = puntoEnPolilinea(r.linea, s);
      const poner = (dest: string, metros: number, sx: number, sz: number): void => {
        const prev = destinos.get(dest);
        if (prev && prev.metros <= metros) return;
        destinos.set(dest, { asentamiento: dest, nombre: nombreDe(dest), rot: r3(rotHacia(sx, sz)), metros: Math.round(metros) });
      };
      if (s > 10) {
        const q = puntoEnPolilinea(r.linea, Math.max(0, s - 25));
        poner(r.desde, s, q.x - p.x, q.z - p.z);
      }
      if (s < r.linea.largo - 10) {
        const q = puntoEnPolilinea(r.linea, Math.min(r.linea.largo, s + 25));
        poner(r.hasta, r.linea.largo - s, q.x - p.x, q.z - p.z);
      }
    }
    // Poste: al lado del primer camino, fuera del firme y de los demás.
    const r0 = RECORRIDO_POR_ID[ids[0]!];
    const { s } = cercanoEnPolilinea(r0.linea, c.x, c.z);
    const p = puntoEnPolilinea(r0.linea, s);
    let mejor = { x: c.x, z: c.z, rot: 0, libre: -Infinity };
    for (const lado of [1, -1]) {
      for (const atras of [6, -6, 12, -12]) {
        const q = puntoEnPolilinea(r0.linea, clamp(s + atras, 0, r0.linea.largo));
        const x = q.x - q.dz * lado * (r0.ancho / 2 + 1.5);
        const z = q.z + q.dx * lado * (r0.ancho / 2 + 1.5);
        let libre = Infinity;
        for (const o of props) libre = Math.min(libre, cercanoEnPolilinea(o.pl, x, z).d - o.r.ancho / 2);
        if (libre > mejor.libre) mejor = { x, z, rot: rotHacia(q.dz * lado, -q.dx * lado), libre };
      }
    }
    void p;
    return {
      x: r1(c.x),
      z: r1(c.z),
      caminos: ids,
      destinos: [...destinos.values()],
      poste: { x: r1(mejor.x), z: r1(mejor.z), rot: r3(mejor.rot) },
    };
  });
  return cacheCruces;
}

function corte(a: P2, b: P2, c: P2, d: P2): P2 | null {
  const rX = b.x - a.x;
  const rZ = b.z - a.z;
  const sX = d.x - c.x;
  const sZ = d.z - c.z;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sZ - (c.z - a.z) * sX) / den;
  const u = ((c.x - a.x) * rZ - (c.z - a.z) * rX) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + rX * t, z: a.z + rZ * t };
}

// ── Puentes y vados (donde un camino propio cruza un río) ──────────────────────────────────────────────────────

export interface Puente {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: 'puente' | 'vado';
  readonly material: 'piedra' | 'madera' | 'troncos' | 'piedras-planas';
  readonly camino: string;
  readonly rio: Rio['id'];
  /** Centro sobre el eje del río. */
  readonly x: number;
  readonly z: number;
  /** El largo va a lo largo del camino: local +Z mira hacia (sin rot, cos rot). */
  readonly rot: number;
  readonly largo: number;
  readonly ancho: number;
  /** Altura del tablero (los vados: nivel del agua). */
  readonly altura: number;
}

const NOMBRE_PUENTE: Record<string, { nombre: string; material: Puente['material']; tipo: Puente['tipo'] }> = {
  'camino-luna': { nombre: 'Puente de Piedra del Albo', material: 'piedra', tipo: 'puente' },
  'senda-mina': { nombre: 'Puente de troncos', material: 'troncos', tipo: 'puente' },
  'senda-juncal': { nombre: 'Vado de piedras de Vadoclaro', material: 'piedras-planas', tipo: 'vado' },
  'camino-real': { nombre: 'Puentecillo de Robledo', material: 'madera', tipo: 'puente' },
  'camino-molino': { nombre: 'Pasarela del molino', material: 'madera', tipo: 'puente' },
};

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 5 · Lugares de interés (00_MAPA.md)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export type PiezaEscena =
  | { readonly tipo: 'objeto'; readonly id: IdObjeto; readonly dx: number; readonly dz: number; readonly rot: number; readonly escala?: number }
  | { readonly tipo: 'edificio'; readonly id: IdEdificio; readonly dx: number; readonly dz: number; readonly rot: number; readonly escala?: number }
  | { readonly tipo: 'arbol'; readonly id: IdEspecie; readonly dx: number; readonly dz: number; readonly rot: number; readonly escala?: number }
  | { readonly tipo: 'muralla'; readonly id: 'torre' | 'tramo' | 'puerta'; readonly dx: number; readonly dz: number; readonly rot: number; readonly escala?: number; readonly largo?: number };

export type TipoLugar = 'ruina' | 'puente' | 'granja' | 'campamento' | 'altar' | 'circulo' | 'paisaje' | 'arbol' | 'orilla' | 'crater' | 'campo-batalla';

export interface LugarInteres {
  readonly id: string;
  readonly nombre: string;
  readonly x: number;
  readonly z: number;
  readonly radio: number;
  readonly tipo: TipoLugar;
  readonly que: string;
  /** Mazmorra (de 10_MAZMORRAS_NUEVAS.md) cuya entrada está aquí; aún no está en dungeons.ts. */
  readonly mazmorra?: string;
  /** Receta de escena: piezas del catálogo con posición relativa al centro (dx, dz) y giro. */
  readonly escena: readonly PiezaEscena[];
  /** Puntos de humo o fumarolas (para el clima). */
  readonly humo?: readonly { readonly x: number; readonly z: number; readonly y: number; readonly tipo: 'negro' | 'fumarola' | 'hoguera' }[];
  /** El suelo se hunde (cráter) en vez de aplanarse a la altura natural. */
  readonly hundido?: number;
  readonly notas?: string;
}

const anillo = (n: number, radio: number, fase = 0): { dx: number; dz: number; rot: number }[] =>
  Array.from({ length: n }, (_, i) => {
    const a = fase + (i / n) * Math.PI * 2;
    return { dx: r1(Math.cos(a) * radio), dz: r1(Math.sin(a) * radio), rot: r3(rotHacia(-Math.cos(a), -Math.sin(a))) };
  });

export const LUGARES: readonly LugarInteres[] = [
  {
    id: 'puente-piedra',
    nombre: 'Puente de Piedra del Albo',
    x: -150,
    z: 80,
    radio: 30,
    tipo: 'puente',
    que: 'Puente romano viejo y peaje abandonado; libro «Hrolf el Grande»',
    mazmorra: 'grieta',
    escena: [
      { tipo: 'objeto', id: 'ruinas-arco', dx: 16, dz: -12, rot: Math.PI / 2 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: 20, dz: -16, rot: 0 },
      { tipo: 'objeto', id: 'caja', dx: 18, dz: -9, rot: 0.3 },
      { tipo: 'objeto', id: 'barril', dx: 21, dz: -8, rot: 0 },
      { tipo: 'objeto', id: 'cartel', dx: 14, dz: -6, rot: -Math.PI / 2 },
    ],
    notas: 'El puente en sí está en PUENTES (material piedra). La Grieta del Puente se abre bajo él, en (−170, 60).',
  },
  {
    id: 'torre-vigia',
    nombre: 'Torre Vigía Rota',
    x: 820,
    z: 520,
    radio: 25,
    tipo: 'ruina',
    que: 'Torre quemada por el wyvern; vista del Pico; cofre',
    escena: [
      { tipo: 'muralla', id: 'torre', dx: 0, dz: 0, rot: 0, escala: 1.3 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: 7, dz: 3, rot: 0.4 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: -6, dz: 6, rot: 1.9 },
      { tipo: 'objeto', id: 'caja', dx: 2, dz: 6.5, rot: 0.2 },
      { tipo: 'objeto', id: 'hoguera', dx: 9, dz: 9, rot: 0 },
      { tipo: 'arbol', id: 'seco', dx: -12, dz: -8, rot: 1 },
    ],
    humo: [{ x: 820, z: 520, y: 14, tipo: 'negro' }],
    notas: 'La caja hace de cofre (no hay «cofre» en el catálogo). Sobre la colina (820, 520).',
  },
  {
    id: 'granja-ferran',
    nombre: 'Granja de los Ferrán',
    x: 560,
    z: 700,
    radio: 25,
    tipo: 'granja',
    que: 'Casa quemada de Robledo (humo los primeros días)',
    escena: [
      { tipo: 'objeto', id: 'carro', dx: -10, dz: 7, rot: 2.6 },
      { tipo: 'objeto', id: 'saco', dx: -9, dz: 10, rot: 0 },
      { tipo: 'objeto', id: 'saco', dx: -11, dz: 11, rot: 1 },
      { tipo: 'objeto', id: 'barril', dx: 9, dz: -9, rot: 0 },
      { tipo: 'objeto', id: 'valla', dx: 12, dz: 6, rot: 0.3 },
      { tipo: 'objeto', id: 'valla', dx: 12.5, dz: 8, rot: 1.2 },
    ],
    notas: 'El edificio `granja-ferran` (quemada) está en el plano de Robledo; aquí solo los restos alrededor.',
  },
  {
    id: 'bandidos-sur',
    nombre: 'Campamento de bandidos del Sur',
    x: 300,
    z: 250,
    radio: 22,
    tipo: 'campamento',
    que: '3 bandidos y una tienda; pista de Garra',
    escena: [
      { tipo: 'edificio', id: 'tienda-orca', dx: 0, dz: -6, rot: 0, escala: 0.9 },
      { tipo: 'objeto', id: 'hoguera', dx: 0, dz: 4, rot: 0 },
      { tipo: 'objeto', id: 'caja', dx: 6, dz: -4, rot: 0.5 },
      { tipo: 'objeto', id: 'caja', dx: 7, dz: -2.5, rot: 0.1 },
      { tipo: 'objeto', id: 'barril', dx: -6, dz: -2, rot: 0 },
      { tipo: 'objeto', id: 'carro', dx: -9, dz: 6, rot: 1.2 },
      { tipo: 'objeto', id: 'saco', dx: 4, dz: 7, rot: 0 },
    ],
    humo: [{ x: 300, z: 254, y: 1, tipo: 'hoguera' }],
    notas: 'Tienda de cuero `tienda-orca` a falta de una tienda de bandidos.',
  },
  {
    id: 'altar-cruce',
    nombre: 'Altar del Alba del Cruce',
    x: 200,
    z: 300,
    radio: 12,
    tipo: 'altar',
    que: 'Pequeño altar donde se cura vida al rezar una vez al día',
    escena: [
      { tipo: 'objeto', id: 'tumba', dx: 0, dz: 0, rot: Math.PI, escala: 1.2 },
      { tipo: 'objeto', id: 'farol', dx: -2, dz: 1.5, rot: 0 },
      { tipo: 'objeto', id: 'farol', dx: 2, dz: 1.5, rot: 0 },
      { tipo: 'objeto', id: 'banco', dx: 0, dz: 5, rot: Math.PI },
      { tipo: 'arbol', id: 'flores', dx: 1, dz: -2, rot: 0 },
      { tipo: 'arbol', id: 'roble', dx: -7, dz: -5, rot: 0.6 },
    ],
    notas: 'El altar es una `tumba` girada (no hay «altar» en el catálogo). Junto al cruce Real–Ceniza.',
  },
  {
    id: 'ruinas-anos-fuego',
    nombre: 'Ruinas de los Años de Fuego',
    x: 700,
    z: 150,
    radio: 40,
    tipo: 'ruina',
    que: 'Aldea quemada hace 300 años; esqueletos',
    mazmorra: 'bodegas',
    escena: [
      { tipo: 'objeto', id: 'ruinas-muro', dx: -14, dz: -10, rot: 0 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: -8, dz: -16, rot: Math.PI / 2 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: 12, dz: -8, rot: 0.2 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: 16, dz: 6, rot: 1.6 },
      { tipo: 'objeto', id: 'ruinas-muro', dx: -12, dz: 14, rot: 0.9 },
      { tipo: 'objeto', id: 'ruinas-arco', dx: 0, dz: -2, rot: 0 },
      { tipo: 'objeto', id: 'ruinas-arco', dx: 5, dz: 16, rot: 1.2 },
      { tipo: 'objeto', id: 'carro', dx: -2, dz: 10, rot: 2.2 },
      { tipo: 'objeto', id: 'tumba', dx: 20, dz: -18, rot: 0 },
      { tipo: 'arbol', id: 'seco', dx: -22, dz: 4, rot: 0 },
      { tipo: 'arbol', id: 'seco', dx: 24, dz: 18, rot: 2 },
    ],
  },
  {
    id: 'circulo-ancestros',
    nombre: 'Círculo de los Ancestros',
    x: -200,
    z: -700,
    radio: 18,
    tipo: 'circulo',
    que: 'Piedras en círculo, con aparecidos de noche',
    escena: [
      ...anillo(9, 8).map((a) => ({ tipo: 'arbol' as const, id: 'roca' as const, ...a, escala: 1.4 })),
      { tipo: 'objeto', id: 'tumba', dx: 0, dz: 0, rot: 0 },
    ],
    notas: 'Las piedras de pie son `roca` escaladas; el terreno debe poner nieve (Z −700).',
  },
  {
    id: 'cascada-escarcha',
    nombre: 'Cascada de Escarcha',
    x: -380,
    z: -880,
    radio: 25,
    tipo: 'paisaje',
    que: 'Cascada medio helada; vista bonita',
    escena: [
      { tipo: 'arbol', id: 'roca-grande', dx: -8, dz: -12, rot: 0 },
      { tipo: 'arbol', id: 'roca-grande', dx: 9, dz: -13, rot: 2 },
      { tipo: 'arbol', id: 'roca', dx: 4, dz: 2, rot: 1 },
      { tipo: 'arbol', id: 'pino-nevado', dx: -16, dz: 4, rot: 0 },
      { tipo: 'arbol', id: 'pino-nevado', dx: 15, dz: 6, rot: 1 },
    ],
    notas: 'La cascada en sí (salto de ~8 m y poza helada) es del terreno/agua: no hay pieza en el catálogo.',
  },
  {
    id: 'arbol-partido',
    nombre: 'Árbol Partido',
    x: -700,
    z: 120,
    radio: 30,
    tipo: 'arbol',
    que: 'Árbol colosal partido por un rayo; arañas',
    mazmorra: 'raices',
    escena: [
      { tipo: 'arbol', id: 'arbol-palido', dx: 0, dz: 0, rot: 0, escala: 2 },
      { tipo: 'arbol', id: 'retorcido', dx: 10, dz: 8, rot: 1 },
      { tipo: 'arbol', id: 'roca', dx: -8, dz: 6, rot: 0 },
      { tipo: 'arbol', id: 'setas', dx: 4, dz: -6, rot: 0 },
      { tipo: 'arbol', id: 'helecho', dx: -5, dz: -4, rot: 0 },
    ],
    notas: 'El árbol «partido» es `arbol-palido` ×2; `pueblos` puede inclinar media copa. Pedido: una variante partida.',
  },
  {
    id: 'juncal-ahogados',
    nombre: 'Juncal de los Ahogados',
    x: -330,
    z: 860,
    radio: 25,
    tipo: 'orilla',
    que: 'Barca hundida; la Bestia aparece de noche',
    escena: [
      { tipo: 'objeto', id: 'embarcadero', dx: -8, dz: -6, rot: 2.3 },
      ...anillo(7, 9, 0.4).map((a) => ({ tipo: 'arbol' as const, id: 'junco' as const, ...a })),
      { tipo: 'arbol', id: 'retorcido', dx: 10, dz: 10, rot: 0 },
    ],
    notas: 'La barca hundida no está en el catálogo: un `embarcadero` roto la sugiere.',
  },
  {
    id: 'crater-ceniza',
    nombre: 'Cráter de Ceniza',
    x: 950,
    z: -50,
    radio: 40,
    tipo: 'crater',
    que: 'Fumarolas, cristales de azufre y cultistas',
    mazmorra: 'azufre',
    hundido: 6,
    escena: [
      { tipo: 'arbol', id: 'roca-grande', dx: -18, dz: -10, rot: 0 },
      { tipo: 'arbol', id: 'roca-grande', dx: 16, dz: 14, rot: 1.4 },
      { tipo: 'arbol', id: 'piedras', dx: 4, dz: -4, rot: 0 },
      { tipo: 'objeto', id: 'caja', dx: 10, dz: -14, rot: 0.3 },
      { tipo: 'objeto', id: 'antorcha', dx: 12, dz: -12, rot: 0 },
      { tipo: 'arbol', id: 'seco', dx: -24, dz: 18, rot: 0 },
    ],
    humo: [
      { x: 945, z: -55, y: 0, tipo: 'fumarola' },
      { x: 958, z: -40, y: 0, tipo: 'fumarola' },
      { x: 935, z: -38, y: 0, tipo: 'fumarola' },
    ],
  },
  {
    id: 'mirador-paso-rojo',
    nombre: 'Mirador del Paso Rojo',
    x: 1150,
    z: 80,
    radio: 30,
    tipo: 'campo-batalla',
    que: 'Lugar de la batalla final de la guerra; armas viejas clavadas en el suelo',
    mazmorra: 'paso_rojo',
    escena: [
      { tipo: 'objeto', id: 'ruinas-muro', dx: -10, dz: -6, rot: 0.3 },
      { tipo: 'objeto', id: 'estandarte-castelvar', dx: 4, dz: -8, rot: 0.5 },
      ...anillo(6, 12, 0.3).map((a) => ({ tipo: 'objeto' as const, id: 'tumba' as const, ...a })),
      { tipo: 'arbol', id: 'seco', dx: 14, dz: 14, rot: 0 },
    ],
    notas: 'Las armas clavadas son `tumba` a falta de pieza propia (pedido: «armas-clavadas»).',
  },
];

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 6 · Planos de pueblos
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface EdificioColocado {
  readonly id: IdEdificio;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly escala: number;
  readonly nombre?: string;
  /** Casa genérica (InstancedMesh) o edificio con nombre. */
  readonly casa: boolean;
  readonly barrio?: string;
  /** Edificio quemado (granja Ferrán). */
  readonly quemada?: boolean;
  /** Se apoya sobre el agua a propósito (molino). */
  readonly sobreAgua?: boolean;
}

export interface ObjetoColocado {
  readonly id: IdObjeto;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly escala?: number;
}

export interface ArbolColocado {
  readonly id: IdEspecie;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly escala: number;
}

export interface Calle {
  readonly id: string;
  readonly nombre: string;
  readonly linea: Polilinea;
  readonly ancho: number;
  readonly suelo: IdSuelo;
}

export type FormaZona =
  | { readonly forma: 'circulo'; readonly x: number; readonly z: number; readonly radio: number }
  | { readonly forma: 'rect'; readonly rect: Rect };

export interface Plaza {
  readonly id: string;
  readonly nombre: string;
  readonly zona: FormaZona;
  readonly suelo: IdSuelo;
}

export interface Barrio {
  readonly id: string;
  readonly nombre: string;
  readonly x: number;
  readonly z: number;
  readonly radio: number;
}

export interface Campo {
  readonly id: string;
  readonly cultivo: 'trigo' | 'coles' | 'barbecho';
  /** Polígono (4 puntos) en mundo. */
  readonly poligono: readonly P2[];
}

export interface PlanoPueblo {
  readonly id: string;
  readonly nombre: string;
  readonly x: number;
  readonly z: number;
  /** Radio del área construida (00_MAPA.md). */
  readonly radioDiseno: number;
  /** Radio de la zona del pueblo (contenido × 4): nombre en pantalla, música, clima. */
  readonly radioZona: number;
  readonly estilo: 'castelvar' | 'aldea' | 'norteno' | 'elfico' | 'orco';
  readonly muralla?: Muralla;
  readonly plazas: readonly Plaza[];
  readonly calles: readonly Calle[];
  readonly barrios: readonly Barrio[];
  readonly edificios: readonly EdificioColocado[];
  readonly objetos: readonly ObjetoColocado[];
  readonly arboles: readonly ArbolColocado[];
  readonly campos: readonly Campo[];
  /** Cercas: polilíneas de `valla` (2 m por pieza). */
  readonly cercas: readonly (readonly P2[])[];
  readonly humo: readonly { readonly x: number; readonly z: number; readonly y: number; readonly tipo: 'negro' | 'chimenea' | 'hoguera' }[];
}

/** Rectángulo (planta) de un edificio colocado. */
export function rectDeEdificio(e: Pick<EdificioColocado, 'id' | 'x' | 'z' | 'rot' | 'escala'>): Rect {
  const [w, f] = EDIFICIOS[e.id].planta;
  return { x: e.x, z: e.z, rot: e.rot, ancho: w * e.escala, fondo: f * e.escala };
}

// ── Obstáculos para colocar casas ──────────────────────────────────────────────────────────────────────────────

interface Bloqueos {
  rects: Rect[];
  segs: { ax: number; az: number; bx: number; bz: number; r: number }[];
  circulos: { x: number; z: number; r: number }[];
}

const nuevosBloqueos = (): Bloqueos => ({ rects: [], segs: [], circulos: [] });

function bloquearLinea(b: Bloqueos, pl: Polilinea, r: number): void {
  for (let i = 1; i < pl.puntos.length; i++) {
    const a = pl.puntos[i - 1]!;
    const c = pl.puntos[i]!;
    b.segs.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z, r });
  }
}

function bloquearZona(b: Bloqueos, z: FormaZona, margen: number): void {
  if (z.forma === 'circulo') b.circulos.push({ x: z.x, z: z.z, r: z.radio + margen });
  else b.rects.push({ ...z.rect, ancho: z.rect.ancho + 2 * margen, fondo: z.rect.fondo + 2 * margen });
}

/** Todos los caminos del mundo bloquean las casas (firme + 1,5 m). */
function bloquearCaminos(b: Bloqueos, cx: number, cz: number, radio: number): void {
  for (const r of RECORRIDOS) {
    const pts = r.linea.puntos;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const c = pts[i]!;
      if (distSeg(cx, cz, a.x, a.z, c.x, c.z) > radio + 60) continue;
      b.segs.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z, r: r.ancho / 2 + 1.5 });
    }
  }
  // Las escenas de los lugares de interés también.
  for (const l of LUGARES) if (Math.hypot(l.x - cx, l.z - cz) < radio + l.radio + 20) b.circulos.push({ x: l.x, z: l.z, r: l.radio * 0.6 });
}

function rectLibre(r: Rect, b: Bloqueos, margenAgua: number): boolean {
  for (const o of b.rects) if (solapanRect(r, o)) return false;
  for (const s of b.segs) if (solapanRect(r, rectDeSegmento(s.ax, s.az, s.bx, s.bz, s.r))) return false;
  for (const c of b.circulos) if (circuloSolapaRect(c.x, c.z, c.r, r)) return false;
  if (margenAgua > 0) {
    if (distanciaAgua(r.x, r.z) < margenAgua) return false;
    for (const q of esquinas(r)) if (distanciaAgua(q.x, q.z) < margenAgua) return false;
  }
  return true;
}

interface OpcionesCasas {
  cuantas: number;
  bloqueos: Bloqueos;
  /** Calles junto a las que se alinean casas (en orden de preferencia). */
  calles: { pl: Polilinea; mitad: number; cupo?: number }[];
  /** Relleno en anillos mirando al centro. */
  anillos?: { cx: number; cz: number; rMin: number; rMax: number; paso: number };
  /** Variante para la próxima casa en (x, z), sabiendo las ya colocadas. */
  variante: (x: number, z: number, colocadas: readonly EdificioColocado[]) => IdEdificio;
  barrio?: (x: number, z: number) => string;
  /** Todas las esquinas deben cumplirlo. */
  dentro: (x: number, z: number) => boolean;
  separacion: number;
  margenAgua: number;
}

function colocarCasas(o: OpcionesCasas): EdificioColocado[] {
  const out: EdificioColocado[] = [];
  const intentar = (x: number, z: number, fx: number, fz: number, id: IdEdificio, rCentrado?: (f: number) => P2): boolean => {
    const [w, f] = EDIFICIOS[id].planta;
    const c = rCentrado ? rCentrado(f) : { x, z };
    const rot = rotHacia(fx, fz);
    const rect: Rect = { x: c.x, z: c.z, rot, ancho: w, fondo: f };
    if (!esquinas(rect).every((q) => o.dentro(q.x, q.z))) return false;
    if (!rectLibre(rect, o.bloqueos, o.margenAgua)) return false;
    const e: EdificioColocado = { id, x: r1(c.x), z: r1(c.z), rot: r3(rot), escala: 1, casa: true };
    out.push(o.barrio ? { ...e, barrio: o.barrio(c.x, c.z) } : e);
    // Las casas se bloquean entre sí con 0,4 m de holgura.
    o.bloqueos.rects.push({ ...rectDeEdificio(e), ancho: w + 0.8, fondo: f + 0.8 });
    return true;
  };
  for (const calle of o.calles) {
    const tope = Math.min(o.cuantas, out.length + (calle.cupo ?? o.cuantas));
    for (const lado of [1, -1]) {
      let s0 = 2;
      while (s0 < calle.pl.largo - 2 && out.length < tope) {
        const p0 = puntoEnPolilinea(calle.pl, s0);
        const id = o.variante(p0.x, p0.z, out);
        const [w] = EDIFICIOS[id].planta;
        const p = puntoEnPolilinea(calle.pl, s0 + w / 2);
        const nx = -p.dz * lado;
        const nz = p.dx * lado;
        const ok = intentar(p.x, p.z, -nx, -nz, id, (f) => ({
          x: p.x + nx * (calle.mitad + o.separacion + f / 2),
          z: p.z + nz * (calle.mitad + o.separacion + f / 2),
        }));
        s0 += ok ? w + 0.8 : 1.5;
      }
    }
  }
  if (o.anillos) {
    const A = o.anillos;
    // Repartidas alrededor: como mucho la mitad de las que faltan en cada anillo.
    const porAnillo = Math.max(4, Math.ceil((o.cuantas - out.length) / 2));
    for (let r = A.rMin; r <= A.rMax && out.length < o.cuantas; r += A.paso) {
      let ang = (r * 0.37) % (Math.PI * 2);
      const fin = ang + Math.PI * 2;
      while (ang < fin && out.length < o.cuantas) {
        const x = A.cx + Math.cos(ang) * r;
        const z = A.cz + Math.sin(ang) * r;
        const id = o.variante(x, z, out);
        const [w] = EDIFICIOS[id].planta;
        const ok = intentar(x, z, -Math.cos(ang), -Math.sin(ang), id);
        ang += (ok ? Math.max(w + 3, (2 * Math.PI * r) / porAnillo) : 2) / r;
      }
    }
  }
  return out;
}

function nombrado(
  c: P2,
  id: IdEdificio,
  dx: number,
  dz: number,
  rot: number,
  nombre: string,
  extra: Partial<EdificioColocado> = {},
): EdificioColocado {
  return { id, x: r1(c.x + dx), z: r1(c.z + dz), rot: r3(rot), escala: 1, nombre, casa: false, ...extra };
}

const lp = (c: P2, pts: [number, number][]): Polilinea => crearPolilinea(pts.map(([dx, dz]) => P(c.x + dx, c.z + dz)));

function calle(id: string, nombre: string, c: P2, pts: [number, number][], ancho: number, suelo: IdSuelo): Calle {
  return { id, nombre, linea: lp(c, pts), ancho, suelo };
}

function dentroElipse(m: Muralla, margen: number): (x: number, z: number) => boolean {
  return (x, z) => ((x - m.cx) / (m.radioX - margen)) ** 2 + ((z - m.cz) / (m.radioZ - margen)) ** 2 <= 1;
}

function bloquearPuertas(b: Bloqueos, m: Muralla): void {
  for (const p of m.puertas) b.circulos.push({ x: p.interior.x, z: p.interior.z, r: 10 });
}

function ciclo<T>(lista: readonly T[]): (k: number) => T {
  return (k) => lista[k % lista.length]!;
}

// ── Castelvar (01_CASTELVAR.md) ───────────────────────────────────────────────────────────────────────────────

function planoCastelvar(): PlanoPueblo {
  const c = C_CASTELVAR;
  const m = MURALLA_CASTELVAR;
  const L = (dx: number, dz: number): P2 => P(c.x + dx, c.z + dz);
  const pN = puerta(m, 'norte');
  const pO = puerta(m, 'oeste');
  const pS = puerta(m, 'sur');
  const loc = (q: P2): [number, number] => [q.x - c.x, q.z - c.z];

  const calles: Calle[] = [
    calle('calle-mayor-sur', 'Calle Mayor', c, [loc(pS.interior), [0, 60], [0, 11]], 8, 'adoquin'),
    calle('calle-mayor-norte', 'Calle Mayor (subida a la ciudadela)', c, [[0, -11], [0, -45], [24, -58], loc(pN.interior)], 8, 'adoquin'),
    calle('calle-templo', 'Calle del Templo', c, [[19, -8], [40, -14], [60, -20]], 6, 'adoquin'),
    calle('calle-oeste', 'Calle del Puente', c, [loc(pO.interior), [-60, 0], [-19, 0]], 6, 'adoquin'),
    calle('calle-forja', 'Calle de la Forja', c, [[-14, 11], [-40, 24], [-60, 30]], 5, 'adoquin'),
    calle('calle-orfanato', 'Calle del Orfanato', c, [[19, 11], [45, 18], [84, 10]], 5, 'adoquin'),
    calle('callejon-ratones', 'Callejón de los Ratones', c, [[-30, -3], [-38, -16], [-52, -26], [-62, -40], [-75, -50]], 3, 'adoquin'),
  ];
  const plazas: Plaza[] = [
    { id: 'plaza-mercado', nombre: 'Plaza del Mercado', zona: { forma: 'rect', rect: { ...L(0, 0), rot: 0, ancho: 38, fondo: 22 } }, suelo: 'adoquin' },
    { id: 'jardin-real', nombre: 'Jardín Real', zona: { forma: 'rect', rect: { ...L(-18, -56), rot: 0, ancho: 24, fondo: 12 } }, suelo: 'hierba' },
    { id: 'patio-armas', nombre: 'Patio de armas', zona: { forma: 'rect', rect: { ...L(38, 62), rot: 0, ancho: 25, fondo: 20 } }, suelo: 'tierra' },
    { id: 'explanada-establos', nombre: 'Corral de los establos', zona: { forma: 'rect', rect: { ...L(30, 152), rot: 0, ancho: 16, fondo: 12 } }, suelo: 'tierra' },
  ];
  const N = (id: IdEdificio, dx: number, dz: number, rot: number, nombre: string, barrio: string): EdificioColocado =>
    nombrado(c, id, dx, dz, rot, nombre, { barrio });
  const edificios: EdificioColocado[] = [
    N('palacio', -10, -80, 0, 'Palacio Real', 'ciudadela'),
    N('casa-consejo', -48, -52, rotHacia(1, 0.4), 'Casa del Consejo', 'ciudadela'),
    N('grifo-dorado', -12, -18, 0, 'El Grifo Dorado', 'plaza'),
    N('botica', 24, 2, -Math.PI / 2, 'Botica de Mirela', 'plaza'),
    N('templo', 78, -22, -Math.PI / 2, 'Templo del Alba', 'templo'),
    N('orfanato', 95, 5, -Math.PI / 2, 'Orfanato del Alba', 'templo'),
    N('forja', -62, 42, Math.PI, 'Forja de Durgan', 'forja'),
    N('cuartel', 38, 84, Math.PI, 'Cuartel de la Guardia', 'sur'),
    N('rosa-vientos', -85, -15, Math.PI / 2 + 0.25, 'La Rosa de los Vientos', 'bajo'),
    N('establos', 24, 138, 0, 'Establos y posada de carreteros', 'fuera'),
  ];

  const objetos: ObjetoColocado[] = [];
  const O = (id: IdObjeto, dx: number, dz: number, rot = 0, escala?: number): void => {
    const o: ObjetoColocado = { id, x: r1(c.x + dx), z: r1(c.z + dz), rot: r3(rot) };
    objetos.push(escala ? { ...o, escala } : o);
  };
  O('fuente', 0, 0);
  for (let k = 0; k < 8; k++) {
    const a = deg(22.5 + 45 * k);
    O('puesto-mercado', Math.cos(a) * 9.5, Math.sin(a) * 8, rotHacia(-Math.cos(a), -Math.sin(a)));
  }
  O('tablon-anuncios', -3.5, -12.5, 0);
  O('banco', -14, 8, Math.PI);
  O('banco', 14, 8, Math.PI);
  O('barril', -20.5, -12.5);
  O('barril', -21.5, -14);
  O('caja', -20.6, -15.6, 0.3);
  O('pozo', -40, -8);
  O('pozo', 60, -2);
  O('pozo', -34, 44);
  O('pozo', 14, 40);
  O('yunque', -62, 34, Math.PI);
  O('carro', 9, 96, 0.2);
  O('carro', 30, 140, 1.4);
  for (const p of m.puertas) {
    for (const lado of [-1, 1]) {
      const tx = Math.cos(p.rot) * lado * 7;
      const tz = -Math.sin(p.rot) * lado * 7;
      const ex = Math.sin(p.rot) * 2;
      const ez = Math.cos(p.rot) * 2;
      objetos.push({ id: 'antorcha', x: r1(p.x + tx + ex), z: r1(p.z + tz + ez), rot: p.rot });
    }
    objetos.push({ id: 'estandarte-castelvar', x: r1(p.x + Math.sin(p.rot) * 3.5), z: r1(p.z + Math.cos(p.rot) * 3.5), rot: p.rot });
  }

  const bloqueos = nuevosBloqueos();
  for (const e of edificios) bloqueos.rects.push({ ...rectDeEdificio(e), ancho: rectDeEdificio(e).ancho + 3, fondo: rectDeEdificio(e).fondo + 3 });
  for (const pz of plazas) bloquearZona(bloqueos, pz.zona, 1.5);
  for (const k of calles) bloquearLinea(bloqueos, k.linea, k.ancho / 2 + 1);
  for (const o of objetos) bloqueos.circulos.push({ x: o.x, z: o.z, r: 2.2 });
  bloquearPuertas(bloqueos, m);
  bloquearCaminos(bloqueos, c.x, c.z, 140);

  const barrio = (x: number, z: number): string => {
    const dx = x - c.x;
    const dz = z - c.z;
    if (dz < -45) return 'ciudadela';
    if (dx > 30) return 'templo';
    if (dz > 40) return dx < -10 ? 'forja' : 'sur';
    if (dx < -10) return dz > 15 ? 'forja' : 'bajo';
    return 'plaza';
  };
  // Preferencias por barrio y cupo total por variante (48 en total).
  const preferencias: Record<string, readonly IdEdificio[]> = {
    ciudadela: ['casa-noble', 'casa-esquina', 'casa-ancha'],
    templo: ['casa-ancha', 'casa-soportal', 'casa-esquina', 'casa-noble', 'casa-estrecha'],
    forja: ['casa-estrecha', 'casa-ancha', 'casa-tienda', 'casa-esquina'],
    bajo: ['casa-estrecha', 'casa-esquina', 'casa-tienda', 'casa-soportal'],
    sur: ['casa-soportal', 'casa-tienda', 'casa-ancha', 'casa-esquina'],
    plaza: ['casa-tienda', 'casa-soportal', 'casa-esquina'],
  };
  const cupo: Record<string, number> = {
    'casa-estrecha': 10,
    'casa-ancha': 8,
    'casa-soportal': 8,
    'casa-tienda': 8,
    'casa-esquina': 8,
    'casa-noble': 6,
  };
  const casas = colocarCasas({
    cuantas: 48,
    bloqueos,
    // Cupo por calle para repartir las casas por todos los barrios (orden = orden de `calles`).
    calles: calles.map((k, i) => ({ pl: k.linea, mitad: k.ancho / 2, cupo: [14, 5, 6, 8, 5, 4, 8][i] })),
    anillos: { cx: c.x, cz: c.z, rMin: 30, rMax: 100, paso: 11 },
    variante: (x, z, hechas) => {
      const b = barrio(x, z);
      const usadas = (v: IdEdificio): number => hechas.filter((h) => h.id === v).length;
      const pref = preferencias[b]!;
      const enBarrio = hechas.filter((h) => h.barrio === b).length;
      for (let k = 0; k < pref.length; k++) {
        const v = pref[(enBarrio + k) % pref.length]!;
        if (usadas(v) < cupo[v]!) return v;
      }
      return (Object.keys(cupo) as IdEdificio[]).find((v) => usadas(v) < cupo[v]!) ?? 'casa-estrecha';
    },
    barrio,
    dentro: dentroElipse(m, 9),
    separacion: 1.2,
    margenAgua: 4,
  });

  // Faroles a lo largo de la Calle Mayor, en el borde del adoquín (entre la calzada y las fachadas).
  for (const k of calles.slice(0, 2)) {
    for (let s = 6; s < k.linea.largo - 4; s += 18) {
      const p = puntoEnPolilinea(k.linea, s);
      for (const lado of [1, -1]) {
        const x = p.x - p.dz * lado * (k.ancho / 2 + 0.5);
        const z = p.z + p.dx * lado * (k.ancho / 2 + 0.5);
        const enPlaza = Math.abs(x - c.x) < 20 && Math.abs(z - c.z) < 12;
        if (!enPlaza) objetos.push({ id: 'farol', x: r1(x), z: r1(z), rot: 0 });
      }
    }
  }

  const barrios: Barrio[] = [
    { id: 'ciudadela', nombre: 'Ciudadela', ...L(0, -75), radio: 45 },
    { id: 'plaza', nombre: 'Plaza del Mercado', ...L(0, 0), radio: 25 },
    { id: 'bajo', nombre: 'Barrio Bajo', ...L(-65, -15), radio: 45 },
    { id: 'templo', nombre: 'Barrio del Templo', ...L(75, -5), radio: 40 },
    { id: 'forja', nombre: 'Barrio de la Forja', ...L(-55, 50), radio: 40 },
    { id: 'sur', nombre: 'Puerta Sur y Cuartel', ...L(20, 75), radio: 35 },
  ];

  return {
    id: 'castelvar',
    nombre: 'Castelvar',
    x: c.x,
    z: c.z,
    radioDiseno: 130,
    radioZona: radioZona('castelvar'),
    estilo: 'castelvar',
    muralla: m,
    plazas,
    calles,
    barrios,
    edificios: [...edificios, ...casas],
    objetos,
    arboles: [
      { id: 'roble', ...L(-26, -56), rot: 0, escala: 0.8 },
      { id: 'roble', ...L(-10, -56), rot: 1, escala: 0.8 },
      { id: 'flores', ...L(-18, -53), rot: 0, escala: 1 },
    ],
    campos: [],
    cercas: [
      [L(22, 146), L(38, 146), L(38, 158), L(22, 158)],
    ],
    humo: [{ ...L(-62, 40), y: 9, tipo: 'chimenea' }],
  };
}

function radioZona(id: string): number {
  return (ASENTAMIENTOS.find((s) => s.id === id)?.radio ?? 40) * ESCALA_MAPA;
}

// ── Robledo (02_ROBLEDO.md) ───────────────────────────────────────────────────────────────────────────────────

/** Punto de arranque del juego: plaza de Robledo, mirando a la plaza con la granja quemada al fondo. */
export const INICIO = (() => {
  const x = C_ROBLEDO.x - 4;
  const z = C_ROBLEDO.z - 24;
  const mira = P(C_ROBLEDO.x + 40, C_ROBLEDO.z + 40);
  return { x, z, mira, rotY: r3(rotHacia(mira.x - x, mira.z - z)), hora: 7.25, asentamiento: 'robledo' } as const;
})();

function rectCampo(c: P2, dx: number, dz: number, w: number, f: number, rot = 0): P2[] {
  return esquinas({ x: c.x + dx, z: c.z + dz, rot, ancho: w, fondo: f }).map((q) => P(r1(q.x), r1(q.z)));
}

function planoRobledo(): PlanoPueblo {
  const c = C_ROBLEDO;
  const L = (dx: number, dz: number): P2 => P(c.x + dx, c.z + dz);
  const plazas: Plaza[] = [{ id: 'plaza', nombre: 'Plaza del Roble', zona: { forma: 'circulo', ...L(0, 0), radio: 15 }, suelo: 'tierra' }];
  const calles: Calle[] = [
    calle('sendero-capilla', 'Sendero de la capilla', c, [[0, 15], [10, 60], [60, 140], [100, 196], [r1(700 - c.x - 10), r1(940 - c.z - 12)]], 2.5, 'tierra'),
    calle('camino-molino', 'Camino del molino', c, [[-15, -4], [-30, -10]], 2.5, 'tierra'),
  ];
  const quemada: EdificioColocado = nombrado(c, 'granja-ferran', 40, 40, rotHacia(-1, -1), 'Granja de los Ferrán', { quemada: true });
  const capilla: EdificioColocado = {
    id: 'capilla',
    x: 700,
    z: 940,
    rot: r3(rotHacia(-0.65, -0.76)),
    escala: 1,
    nombre: 'Capilla vieja del Alba',
    casa: false,
  };
  const edificios: EdificioColocado[] = [
    nombrado(c, 'jabali-tuerto', 22, 6, -Math.PI / 2, 'El Jabalí Tuerto'),
    nombrado(c, 'casa-alcaldesa', 24, -18, rotHacia(-24, 18), 'Casa de la Alcaldesa'),
    nombrado(c, 'molino', -35.5, -10, Math.PI / 2, 'Molino de Garet', { sobreAgua: true }),
    quemada,
    capilla,
  ];
  const objetos: ObjetoColocado[] = [];
  const O = (id: IdObjeto, dx: number, dz: number, rot = 0): void => {
    objetos.push({ id, x: r1(c.x + dx), z: r1(c.z + dz), rot: r3(rot) });
  };
  O('pozo', -8, 7);
  O('tablon-anuncios', 8, -10, rotHacia(-8, 10));
  O('banco', -6, -9, rotHacia(6, 9));
  O('rueda-molino', -40.5, -10, 0);
  O('saco', -30, -15);
  O('barril', 15, 1);
  O('barril', 15, 3);
  O('hoguera', 30, 30);
  O('carro', 50, 30, 2.4);
  O('cartel', -14, -14, rotHacia(1, 1));
  // Tumbas alrededor de la capilla (la Cripta está debajo).
  for (const [dx, dz] of [
    [-10, 2],
    [-12, 6],
    [-8, 9],
    [8, 6],
    [10, 10],
  ] as const) {
    objetos.push({ id: 'tumba', x: 700 + dx, z: 940 + dz, rot: 0.2 });
  }
  objetos.push({ id: 'ruinas-muro', x: 708, z: 930, rot: 0.8 });

  const campos: Campo[] = [
    { id: 'trigo-norte', cultivo: 'trigo', poligono: rectCampo(c, 25, -100, 60, 36) },
    { id: 'coles-este', cultivo: 'coles', poligono: rectCampo(c, 100, 10, 40, 60) },
    { id: 'trigo-oeste', cultivo: 'trigo', poligono: rectCampo(c, -82, 62, 56, 36) },
    { id: 'coles-sur', cultivo: 'coles', poligono: rectCampo(c, 5, 110, 26, 28) },
    { id: 'trigo-sureste', cultivo: 'trigo', poligono: rectCampo(c, 92, 92, 46, 36) },
  ];
  const cercas: P2[][] = campos.map((k) => [...k.poligono, k.poligono[0]!]);

  const bloqueos = nuevosBloqueos();
  for (const e of edificios) bloqueos.rects.push({ ...rectDeEdificio(e), ancho: rectDeEdificio(e).ancho + 4, fondo: rectDeEdificio(e).fondo + 4 });
  for (const pz of plazas) bloquearZona(bloqueos, pz.zona, 3);
  for (const k of calles) bloquearLinea(bloqueos, k.linea, k.ancho / 2 + 1.5);
  for (const k of campos) bloqueos.rects.push(rectDeCampo(k, 3));
  for (const o of objetos) bloqueos.circulos.push({ x: o.x, z: o.z, r: 2.5 });
  bloqueos.circulos.push({ x: INICIO.x, z: INICIO.z, r: 7 });
  bloquearCaminos(bloqueos, c.x, c.z, 90);

  const variantes = ciclo<IdEdificio>(['casa-aldea-teja', 'casa-aldea-paja', 'casa-aldea-larga', 'casa-aldea-teja', 'casa-aldea-paja']);
  const casas = colocarCasas({
    cuantas: 14,
    bloqueos,
    calles: [],
    anillos: { cx: c.x, cz: c.z, rMin: 26, rMax: 70, paso: 10 },
    variante: (_x, _z, hechas) => variantes(hechas.length),
    dentro: (x, z) => Math.hypot(x - c.x, z - c.z) <= 75,
    separacion: 1.5,
    margenAgua: 4,
  });
  const humo: PlanoPueblo['humo'] = [{ ...L(40, 40), y: 6, tipo: 'negro' }];
  return {
    id: 'robledo',
    nombre: 'Robledo',
    x: c.x,
    z: c.z,
    radioDiseno: 75,
    radioZona: radioZona('robledo'),
    estilo: 'aldea',
    plazas,
    calles,
    barrios: [],
    edificios: [...edificios, ...casas],
    objetos,
    arboles: [
      { id: 'roble-grande', ...L(0, 0), rot: 0, escala: 1 },
      { id: 'roble', ...L(-20, 30), rot: 1, escala: 1.1 },
      { id: 'roble', ...L(62, -30), rot: 2, escala: 1.2 },
      { id: 'roble', ...L(-60, -40), rot: 0.5, escala: 1.3 },
      { id: 'roble', ...L(30, 70), rot: 3, escala: 1 },
    ],
    campos,
    cercas,
    humo,
  };
}

function rectDeCampo(k: Campo, margen: number): Rect {
  const [a, b, , d] = k.poligono as [P2, P2, P2, P2];
  const cx = k.poligono.reduce((s, q) => s + q.x, 0) / 4;
  const cz = k.poligono.reduce((s, q) => s + q.z, 0) / 4;
  const ancho = Math.hypot(b.x - a.x, b.z - a.z);
  const fondo = Math.hypot(d.x - a.x, d.z - a.z);
  return { x: cx, z: cz, rot: Math.atan2(-(b.z - a.z), b.x - a.x), ancho: ancho + 2 * margen, fondo: fondo + 2 * margen };
}

// ── Pueblos básicos ───────────────────────────────────────────────────────────────────────────────────────────

interface DefBasico {
  id: string;
  nombre: string;
  centro: P2;
  radioDiseno: number;
  estilo: PlanoPueblo['estilo'];
  muralla?: Muralla;
  plaza: { dx: number; dz: number; radio: number; suelo: IdSuelo };
  nombrados: { id: IdEdificio; dx: number; dz: number; rot: number; escala?: number; nombre: string }[];
  casas: number;
  variantes: IdEdificio[];
  calles: { id: string; nombre: string; pts: [number, number][]; ancho: number; suelo: IdSuelo }[];
  objetos: { id: IdObjeto; dx: number; dz: number; rot?: number; escala?: number }[];
  arboles?: { id: IdEspecie; dx: number; dz: number; escala: number }[];
  /** Altura mínima de la explanada (sobre el lago). */
  cercas?: [number, number][][];
}

function planoBasico(d: DefBasico): PlanoPueblo {
  const c = d.centro;
  const L = (dx: number, dz: number): P2 => P(r1(c.x + dx), r1(c.z + dz));
  const plazas: Plaza[] = [{ id: 'plaza', nombre: 'Plaza', zona: { forma: 'circulo', ...L(d.plaza.dx, d.plaza.dz), radio: d.plaza.radio }, suelo: d.plaza.suelo }];
  const calles = d.calles.map((k) => calle(k.id, k.nombre, c, k.pts, k.ancho, k.suelo));
  const edificios = d.nombrados.map((n) => nombrado(c, n.id, n.dx, n.dz, n.rot, n.nombre, { escala: n.escala ?? 1 }));
  const objetos: ObjetoColocado[] = d.objetos.map((o) => {
    const b: ObjetoColocado = { id: o.id, ...L(o.dx, o.dz), rot: r3(o.rot ?? 0) };
    return o.escala ? { ...b, escala: o.escala } : b;
  });
  const bloqueos = nuevosBloqueos();
  for (const e of edificios) bloqueos.rects.push({ ...rectDeEdificio(e), ancho: rectDeEdificio(e).ancho + 4, fondo: rectDeEdificio(e).fondo + 4 });
  for (const pz of plazas) bloquearZona(bloqueos, pz.zona, 3);
  for (const k of calles) bloquearLinea(bloqueos, k.linea, k.ancho / 2 + 1.5);
  for (const o of objetos) bloqueos.circulos.push({ x: o.x, z: o.z, r: 2.5 * (o.escala ?? 1) });
  for (const a of d.arboles ?? []) bloqueos.circulos.push({ ...L(a.dx, a.dz), r: 3 * a.escala });
  if (d.muralla) bloquearPuertas(bloqueos, d.muralla);
  bloquearCaminos(bloqueos, c.x, c.z, d.radioDiseno + 20);
  const variantes = ciclo(d.variantes);
  const casas = colocarCasas({
    cuantas: d.casas,
    bloqueos,
    calles: [],
    anillos: { cx: c.x + d.plaza.dx, cz: c.z + d.plaza.dz, rMin: d.plaza.radio + 10, rMax: d.radioDiseno - 8, paso: 11 },
    variante: (_x, _z, hechas) => variantes(hechas.length),
    dentro: d.muralla ? dentroElipse(d.muralla, 8) : (x, z) => Math.hypot(x - c.x, z - c.z) <= d.radioDiseno,
    separacion: 1.5,
    margenAgua: 5,
  });
  return {
    id: d.id,
    nombre: d.nombre,
    x: c.x,
    z: c.z,
    radioDiseno: d.radioDiseno,
    radioZona: radioZona(d.id),
    estilo: d.estilo,
    ...(d.muralla ? { muralla: d.muralla } : {}),
    plazas,
    calles,
    barrios: [],
    edificios: [...edificios, ...casas],
    objetos,
    arboles: (d.arboles ?? []).map((a) => ({ id: a.id, ...L(a.dx, a.dz), rot: 0, escala: a.escala })),
    campos: [],
    cercas: (d.cercas ?? []).map((k) => k.map(([dx, dz]) => L(dx, dz))),
    humo: edificios.slice(0, 2).map((e) => ({ x: e.x, z: e.z, y: EDIFICIOS[e.id].alto * e.escala, tipo: 'chimenea' as const })),
  };
}

const locDe = (c: P2, q: P2): [number, number] => [r1(q.x - c.x), r1(q.z - c.z)];

function planosBasicos(): PlanoPueblo[] {
  const pV = C_VADOCLARO;
  const vadoclaro = planoBasico({
    id: 'vadoclaro',
    nombre: 'Vadoclaro',
    centro: pV,
    radioDiseno: 65,
    estilo: 'aldea',
    plaza: { dx: 0, dz: 0, radio: 8, suelo: 'tierra' },
    nombrados: [
      { id: 'casa-aldea-larga', dx: -12, dz: 15, rot: 0, escala: 1.3, nombre: 'La Red Llena' },
      { id: 'casa-aldea-teja', dx: 12, dz: 14, rot: 0, nombre: 'Pescadería de Lia' },
    ],
    casas: 8,
    variantes: ['casa-aldea-paja', 'casa-aldea-teja', 'casa-aldea-paja', 'casa-aldea-larga'],
    calles: [],
    objetos: [
      ...[34, 42, 50, 58, 66].map((dz) => ({ id: 'embarcadero' as const, dx: 0, dz, rot: Math.PI / 2 })),
      { id: 'valla', dx: 25, dz: 4, rot: 0 },
      { id: 'valla', dx: 27, dz: 4, rot: 0 },
      { id: 'valla', dx: 29, dz: 4, rot: 0 },
      { id: 'barril', dx: 3, dz: 22 },
      { id: 'caja', dx: -3, dz: 23, rot: 0.4 },
      { id: 'pozo', dx: -4, dz: -3 },
    ],
    arboles: [{ id: 'junco', dx: 18, dz: 30, escala: 1 }],
  });

  const pN = C_NORHELM;
  const norhelm = planoBasico({
    id: 'norhelm',
    nombre: 'Norhelm',
    centro: pN,
    radioDiseno: 115,
    estilo: 'norteno',
    muralla: MURALLA_NORHELM,
    plaza: { dx: 0, dz: 40, radio: 13, suelo: 'tierra' },
    nombrados: [
      { id: 'casa-nortena', dx: 0, dz: -72, rot: 0, escala: 2, nombre: 'Salón de Bjarn' },
      { id: 'casa-nortena', dx: -20, dz: 60, rot: Math.PI / 2, escala: 1.3, nombre: 'El Cuerno Helado' },
      { id: 'casa-nortena', dx: 42, dz: 10, rot: -Math.PI / 2, nombre: 'Yunque de Torvald' },
      { id: 'casa-nortena', dx: -45, dz: 5, rot: Math.PI / 2, escala: 1.5, nombre: 'Salón de la Compañía del Lobo' },
      { id: 'casa-nortena', dx: -50, dz: -52, rot: rotHacia(1, 1), escala: 1.2, nombre: 'Santuario de los Ancestros' },
      { id: 'casa-nortena', dx: 22, dz: 62, rot: -Math.PI / 2, nombre: 'Pieles y Remedios' },
    ],
    casas: 7,
    variantes: ['casa-nortena'],
    calles: [
      { id: 'calle-sur', nombre: 'Calle de tablones', pts: [locDe(pN, puerta(MURALLA_NORHELM, 'sur').interior), [0, 54]], ancho: 4, suelo: 'tierra' },
      { id: 'calle-oeste', nombre: 'Calle de la Mina', pts: [locDe(pN, puerta(MURALLA_NORHELM, 'oeste').interior), [-60, 30], [-13, 40]], ancho: 4, suelo: 'tierra' },
      { id: 'calle-salon', nombre: 'Subida al Salón', pts: [[0, 27], [0, -57]], ancho: 5, suelo: 'tierra' },
    ],
    objetos: [
      { id: 'puesto-mercado', dx: -6, dz: 42, rot: Math.PI / 2 },
      { id: 'puesto-mercado', dx: 6, dz: 42, rot: -Math.PI / 2 },
      { id: 'puesto-mercado', dx: -6, dz: 34, rot: Math.PI / 2 },
      { id: 'puesto-mercado', dx: 6, dz: 34, rot: -Math.PI / 2 },
      { id: 'tablon-anuncios', dx: -9, dz: 48, rot: 0.6 },
      { id: 'yunque', dx: 35, dz: 10, rot: -Math.PI / 2 },
      { id: 'hoguera', dx: 6, dz: 50 },
      { id: 'hoguera', dx: -6, dz: 50 },
    ],
    arboles: [...anillo(7, 6, 0.2).map((a) => ({ id: 'roca' as const, dx: -66 + a.dx, dz: -72 + a.dz, escala: 1.2 }))],
  });

  const pE = C_ESCARCHA;
  const escarcha = planoBasico({
    id: 'escarcha',
    nombre: 'Escarcha',
    centro: pE,
    radioDiseno: 65,
    estilo: 'norteno',
    plaza: { dx: 0, dz: 0, radio: 8, suelo: 'tierra' },
    nombrados: [
      { id: 'casa-nortena', dx: 16, dz: 16, rot: rotHacia(-1, -1), escala: 1.3, nombre: 'La Pala Rota' },
      { id: 'casa-nortena', dx: -18, dz: -15, rot: rotHacia(1, 1), escala: 1.2, nombre: 'Casa del Capataz' },
    ],
    casas: 8,
    variantes: ['casa-nortena'],
    calles: [],
    objetos: [
      { id: 'yunque', dx: 25, dz: -20 },
      { id: 'hoguera', dx: 28, dz: -22, escala: 1.6 },
      { id: 'carro', dx: -5, dz: -12, rot: 0.8 },
      { id: 'caja', dx: 6, dz: -9 },
      { id: 'tablon-anuncios', dx: -7, dz: 5, rot: 1 },
    ],
  });

  const pL = C_LUNARGENTA;
  const lunargenta = planoBasico({
    id: 'lunargenta',
    nombre: 'Lunargenta',
    centro: pL,
    radioDiseno: 120,
    estilo: 'elfico',
    muralla: MURALLA_LUNARGENTA,
    plaza: { dx: 0, dz: 0, radio: 20, suelo: 'adoquin' },
    nombrados: [
      { id: 'casa-elfica', dx: -42, dz: -10, rot: Math.PI / 2, escala: 2.5, nombre: 'Palacio de la Luna' },
      { id: 'casa-elfica', dx: 0, dz: -70, rot: 0, escala: 2, nombre: 'Colegio Arcano' },
      { id: 'casa-elfica', dx: 40, dz: 15, rot: -Math.PI / 2, escala: 1.5, nombre: 'La Hoja de Plata' },
      { id: 'casa-elfica', dx: 35, dz: 42, rot: rotHacia(-1, -1), nombre: 'Alquimia de Ilyra' },
      { id: 'casa-elfica', dx: -55, dz: 50, rot: rotHacia(1, -1), escala: 1.2, nombre: 'Armería Élfica' },
    ],
    casas: 9,
    variantes: ['casa-elfica'],
    calles: [
      { id: 'calle-este', nombre: 'Paseo de la Luna', pts: [locDe(pL, puerta(MURALLA_LUNARGENTA, 'este').interior), [21, 0]], ancho: 5, suelo: 'adoquin' },
      { id: 'calle-sur', nombre: 'Paseo de los Cazadores', pts: [locDe(pL, puerta(MURALLA_LUNARGENTA, 'sur').interior), [0, 21]], ancho: 5, suelo: 'adoquin' },
    ],
    objetos: [
      { id: 'tablon-anuncios', dx: 15, dz: 25, rot: rotHacia(-1, -1) },
      { id: 'tumba', dx: 60, dz: -40, escala: 1.5 },
      { id: 'tumba', dx: 55, dz: -46 },
      { id: 'tumba', dx: 66, dz: -44 },
      { id: 'tumba', dx: 62, dz: -33 },
      { id: 'farol', dx: 22, dz: 3 },
      { id: 'farol', dx: 3, dz: 22 },
    ],
    arboles: [{ id: 'arbol-palido', dx: 0, dz: 0, escala: 2.5 }],
  });

  const pH = C_HOJAVERDE;
  const hojaverde = planoBasico({
    id: 'hojaverde',
    nombre: 'Hojaverde',
    centro: pH,
    radioDiseno: 60,
    estilo: 'elfico',
    plaza: { dx: -2, dz: 20, radio: 6, suelo: 'musgo' },
    nombrados: [
      { id: 'casa-elfica', dx: 0, dz: 0, rot: 0, escala: 2, nombre: 'El Roble Cantor' },
      { id: 'casa-elfica', dx: -25, dz: -15, rot: rotHacia(1, 0.6), nombre: 'Casa de Sylwen' },
      { id: 'casa-elfica', dx: 22, dz: 20, rot: -Math.PI / 2, nombre: 'Curtiduría y ahumadero' },
    ],
    casas: 5,
    variantes: ['casa-elfica'],
    calles: [],
    objetos: [
      { id: 'saco', dx: 30, dz: -40 },
      { id: 'saco', dx: 30, dz: -60 },
      { id: 'saco', dx: 30, dz: -80 },
      { id: 'hoguera', dx: -2, dz: 20 },
    ],
  });

  const pG = C_GRAKHAR;
  const grakhar = planoBasico({
    id: 'grakhar',
    nombre: 'Grakhar',
    centro: pG,
    radioDiseno: 80,
    estilo: 'orco',
    muralla: MURALLA_GRAKHAR,
    plaza: { dx: 0, dz: 0, radio: 12, suelo: 'ceniza' },
    nombrados: [
      { id: 'tienda-orca', dx: 0, dz: -45, rot: 0, escala: 3, nombre: 'Tienda de Urza' },
      { id: 'tienda-orca', dx: -36, dz: 12, rot: Math.PI / 2, escala: 1.4, nombre: 'Forja de Huesos' },
      { id: 'tienda-orca', dx: 40, dz: -25, rot: rotHacia(-1, 0.6), escala: 1.3, nombre: 'Tienda de los desaparecidos' },
    ],
    casas: 9,
    variantes: ['tienda-orca'],
    calles: [
      { id: 'calle-oeste', nombre: 'Entrada oeste', pts: [locDe(pG, puerta(MURALLA_GRAKHAR, 'oeste').interior), [-13, 0]], ancho: 4, suelo: 'ceniza' },
      { id: 'calle-sur', nombre: 'Entrada sur', pts: [locDe(pG, puerta(MURALLA_GRAKHAR, 'sur').interior), [0, 13]], ancho: 4, suelo: 'ceniza' },
    ],
    objetos: [
      { id: 'hoguera', dx: 0, dz: 0, escala: 3 },
      ...anillo(4, 9, 0.8).map((a) => ({ id: 'barril' as const, dx: a.dx, dz: a.dz, escala: 1.6 })),
      { id: 'yunque', dx: -28, dz: 12 },
      { id: 'yunque', dx: -28, dz: 16 },
      { id: 'yunque', dx: -28, dz: 8 },
      ...anillo(8, 7.5).map((a) => ({ id: 'valla' as const, dx: 30 + a.dx, dz: 15 + a.dz, rot: a.rot + Math.PI / 2 })),
    ],
    cercas: [
      [
        [-51, 34],
        [-39, 34],
        [-39, 46],
        [-51, 46],
        [-51, 34],
      ],
    ],
  });
  return [vadoclaro, norhelm, escarcha, lunargenta, hojaverde, grakhar];
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Explanadas (se calculan tras los planos)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface Explanada {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radioX: number;
  readonly radioZ: number;
  readonly rot: number;
  /** Metros de transición hasta el relieve natural. */
  readonly borde: number;
  /** Altura en el centro. */
  readonly altura: number;
  /** Pendiente (m por m) en X y Z de mundo: altura(x, z) = altura + px·(x − cx) + pz·(z − cz). */
  readonly pendiente?: { readonly x: number; readonly z: number };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Construcción del mundo (orden: planos → explanadas → índice → perfiles de caminos)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

// El índice espacial de agua se necesita ya para colocar casas (distanciaAgua).
const CELDA_IDX = 64;
const IDX_X0 = -2200;
const IDX_Z0 = -2200;
const IDX_N = Math.ceil(4600 / CELDA_IDX);

interface EntradaIdx {
  rios: { rio: number; segs: number[] }[];
  caminos: { cam: number; segs: number[] }[];
  explanadas: number[];
}

const idxVacio: EntradaIdx = { rios: [], caminos: [], explanadas: [] };
const indice: (EntradaIdx | undefined)[] = new Array(IDX_N * IDX_N);

function celdasIdx(x0: number, z0: number, x1: number, z1: number, f: (e: EntradaIdx) => void): void {
  const i0 = clamp(Math.floor((x0 - IDX_X0) / CELDA_IDX), 0, IDX_N - 1);
  const i1 = clamp(Math.floor((x1 - IDX_X0) / CELDA_IDX), 0, IDX_N - 1);
  const j0 = clamp(Math.floor((z0 - IDX_Z0) / CELDA_IDX), 0, IDX_N - 1);
  const j1 = clamp(Math.floor((z1 - IDX_Z0) / CELDA_IDX), 0, IDX_N - 1);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * IDX_N + i;
      let e = indice[k];
      if (!e) {
        e = { rios: [], caminos: [], explanadas: [] };
        indice[k] = e;
      }
      f(e);
    }
  }
}

function entradaEn(x: number, z: number): EntradaIdx {
  const i = Math.floor((x - IDX_X0) / CELDA_IDX);
  const j = Math.floor((z - IDX_Z0) / CELDA_IDX);
  if (i < 0 || j < 0 || i >= IDX_N || j >= IDX_N) return idxVacio;
  return indice[j * IDX_N + i] ?? idxVacio;
}

/** Influencia máxima del cauce más allá del agua (orillas en garganta). */
const BORDE_RIO_MAX = 50;

function indexarSegmentos(
  pts: readonly P2[],
  radio: (i: number) => number,
  anadir: (e: EntradaIdx, i: number) => void,
): void {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const r = radio(i);
    celdasIdx(Math.min(a.x, b.x) - r, Math.min(a.z, b.z) - r, Math.max(a.x, b.x) + r, Math.max(a.z, b.z) + r, (e) => anadir(e, i));
  }
}

RIOS.forEach((rio, k) => {
  indexarSegmentos(
    rio.linea.puntos,
    (i) => Math.max(rio.ancho[i]!, rio.ancho[i - 1]!) / 2 + BORDE_RIO_MAX + 2,
    (e, i) => {
      let g = e.rios.find((q) => q.rio === k);
      if (!g) {
        g = { rio: k, segs: [] };
        e.rios.push(g);
      }
      g.segs.push(i);
    },
  );
});

/** Distancia (m) desde (x, z) al borde del agua más cercana; negativa dentro del agua. Mira hasta ~50 m. */
export function distanciaAgua(x: number, z: number): number {
  let d = Infinity;
  const e = entradaEn(x, z);
  for (const g of e.rios) {
    const m = muestraRio(RIOS[g.rio]!, x, z, g.segs);
    d = Math.min(d, m.d - m.ancho / 2);
  }
  const rl = Math.hypot(x - LAGO.x, z - LAGO.z);
  if (rl < LAGO.radio + 200) {
    let dl = rl - radioOrillaLago(x, z);
    if (dl < 0 && alturaIsla(x, z) > LAGO.nivel) dl = 0.1;
    d = Math.min(d, dl);
  }
  return d;
}

const planos: PlanoPueblo[] = [planoCastelvar(), planoRobledo(), ...planosBasicos()];

export const PUEBLOS: readonly PlanoPueblo[] = planos;
export const PUEBLO_POR_ID: Readonly<Record<string, PlanoPueblo>> = Object.fromEntries(planos.map((p) => [p.id, p]));

function crearExplanadas(): Explanada[] {
  const out: Explanada[] = [];
  const nat = (x: number, z: number): number => r1(alturaNatural(x, z));
  // Entradas de mazmorras canon (primero: los pueblos y lugares las pisan si coinciden).
  for (const m of MAZMORRAS) {
    const x = m.x * ESCALA_MAPA;
    const z = m.z * ESCALA_MAPA;
    if (LUGARES.some((l) => Math.hypot(l.x - x, l.z - z) < l.radio)) continue;
    out.push({ id: `mazmorra:${m.id}`, x, z, radioX: 10, radioZ: 10, rot: 0, borde: 14, altura: nat(x, z) });
  }
  for (const l of LUGARES) {
    out.push({ id: `lugar:${l.id}`, x: l.x, z: l.z, radioX: l.radio, radioZ: l.radio, rot: 0, borde: 22, altura: r1(nat(l.x, l.z) - (l.hundido ?? 0)) });
  }
  for (const p of planos) {
    if (p.id === 'castelvar') {
      out.push({
        id: 'pueblo:castelvar',
        x: p.x,
        z: p.z,
        radioX: 134,
        radioZ: 124,
        rot: 0,
        borde: 45,
        altura: nat(p.x, p.z),
        pendiente: { x: 0, z: -0.072 },
      });
      const alt = nat(p.x, p.z) - 0.072 * (262 - p.z);
      out.push({ id: 'pueblo:castelvar-arrabal', x: 24, z: 268, radioX: 26, radioZ: 24, rot: 0, borde: 25, altura: r1(alt) });
      continue;
    }
    let altura = nat(p.x, p.z);
    if (p.id === 'vadoclaro') altura = Math.max(altura, LAGO.nivel + 1.4);
    const r = p.muralla ? Math.max(p.muralla.radioX, p.muralla.radioZ) + 10 : p.radioDiseno + 12;
    const e: Explanada = { id: `pueblo:${p.id}`, x: p.x, z: p.z, radioX: r, radioZ: r, rot: 0, borde: 40, altura: r1(altura) };
    out.push(p.id === 'norhelm' ? { ...e, pendiente: { x: 0, z: -0.08 } } : e);
    if (p.id === 'robledo') {
      // La capilla vieja, a 280 m por el sendero.
      out.push({ id: 'pueblo:robledo-capilla', x: 700, z: 940, radioX: 18, radioZ: 18, rot: 0, borde: 20, altura: nat(700, 940) });
    }
  }
  return out;
}

export const EXPLANADAS: readonly Explanada[] = crearExplanadas();

EXPLANADAS.forEach((e, k) => {
  const r = Math.max(e.radioX, e.radioZ) + e.borde + 1;
  celdasIdx(e.x - r, e.z - r, e.x + r, e.z + r, (en) => en.explanadas.push(k));
});

/** Influencia del aplanado de caminos más allá del firme. */
const BORDE_CAMINO = 6;

interface PerfilCamino {
  linea: Polilinea;
  alturas: number[];
  mitad: number;
}

const PERFILES: PerfilCamino[] = RECORRIDOS.map((r) => {
  const linea = lineaPropia(r);
  let h = linea.puntos.map((p) => alturaNatural(p.x, p.z));
  for (let pasada = 0; pasada < 3; pasada++) {
    h = h.map((v, i) => (i === 0 || i === h.length - 1 ? v : 0.25 * h[i - 1]! + 0.5 * v + 0.25 * h[i + 1]!));
  }
  return { linea, alturas: h, mitad: r.ancho / 2 };
});

PERFILES.forEach((pf, k) => {
  indexarSegmentos(
    pf.linea.puntos,
    () => pf.mitad + 0.5 + BORDE_CAMINO + 1,
    (e, i) => {
      let g = e.caminos.find((q) => q.cam === k);
      if (!g) {
        g = { cam: k, segs: [] };
        e.caminos.push(g);
      }
      g.segs.push(i);
    },
  );
});

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Altura base y agua (consultas puras)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

function aplicarCauce(h: number, d: number, mitad: number, prof: number, nivel: number, conDique = true): number {
  const borde = clamp(6 + 1.2 * Math.max(0, h - nivel), 6, BORDE_RIO_MAX);
  if (d >= mitad + borde + 30) return h;
  // Dique suave: las orillas cercanas quedan al menos 0,6 m sobre el agua (no dentro del lago).
  const dique = conDique ? Math.max(0, nivel + 0.6 - h) * (1 - suave(mitad + 6, mitad + 36, d)) : 0;
  const fuera = h + dique;
  if (d >= mitad + borde) return fuera;
  if (d <= mitad) return nivel - prof * (1 - (d / mitad) ** 2);
  return mezcla(nivel, fuera, suave(mitad, mitad + borde, d));
}

/**
 * Altura guía del suelo en (x, z): relieve natural + caminos aplanados + explanadas + cauces + lago.
 * Pura, determinista y continua; el terreno le suma su ruido (atenuado en explanadas y caminos) y las pruebas la
 * usan directamente.
 */
export function alturaBase(x: number, z: number): number {
  let h = alturaNatural(x, z);
  const e = entradaEn(x, z);
  // Caminos: aplanado transversal hacia el perfil suavizado del camino.
  for (const g of e.caminos) {
    const pf = PERFILES[g.cam]!;
    const pts = pf.linea.puntos;
    let mejor = Infinity;
    let im = 1;
    let tm = 0;
    for (const i of g.segs) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const d = distSeg(x, z, a.x, a.z, b.x, b.z);
      if (d < mejor) {
        mejor = d;
        im = i;
        tm = tSeg;
      }
    }
    const w = 1 - suave(pf.mitad + 0.5, pf.mitad + 0.5 + BORDE_CAMINO, mejor);
    if (w > 0) h = mezcla(h, mezcla(pf.alturas[im - 1]!, pf.alturas[im]!, tm), w);
  }
  // Explanadas, en orden (las de los pueblos al final mandan).
  for (const k of e.explanadas) h = aplicarExplanada(EXPLANADAS[k]!, x, z, h);
  // Lago (antes que los ríos: el Albo abre su cauce a través de la orilla).
  const rl = Math.hypot(x - LAGO.x, z - LAGO.z);
  if (rl < LAGO.radio + 120) {
    const R = radioOrillaLago(x, z);
    const d = rl - R;
    if (d < 0) {
      const fondo = LAGO.nivel - LAGO.prof * Math.sqrt(clamp(1 - (rl / R) ** 2, 0, 1)) * suave(0, 25, -d);
      h = Math.max(fondo, alturaIsla(x, z));
    } else {
      h = aplicarCauce(h, d, 0, 0, LAGO.nivel);
    }
  }
  // Cauces.
  for (const g of e.rios) {
    const rio = RIOS[g.rio]!;
    const m = muestraRio(rio, x, z, g.segs);
    h = aplicarCauce(h, m.d, m.ancho / 2, m.prof, m.nivel, m.nivel > LAGO.nivel + 0.01);
  }
  return h;
}

function aplicarExplanada(e: Explanada, x: number, z: number, h: number): number {
  const dx = x - e.x;
  const dz = z - e.z;
  const c = Math.cos(e.rot);
  const s = Math.sin(e.rot);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const el = Math.hypot(lx / e.radioX, lz / e.radioZ);
  const fuera = (el - 1) * Math.min(e.radioX, e.radioZ);
  if (fuera >= e.borde) return h;
  const w = 1 - suave(0, e.borde, fuera);
  const obj = e.altura + (e.pendiente ? e.pendiente.x * dx + e.pendiente.z * dz : 0);
  return mezcla(h, obj, w);
}

/** Altura del agua en (x, z) si hay río o lago; null si no. */
export function aguaEn(x: number, z: number): number | null {
  const e = entradaEn(x, z);
  for (const g of e.rios) {
    const m = muestraRio(RIOS[g.rio]!, x, z, g.segs);
    if (m.d < m.ancho / 2) return m.nivel;
  }
  const rl = Math.hypot(x - LAGO.x, z - LAGO.z);
  if (rl < radioOrillaLago(x, z) && alturaIsla(x, z) <= LAGO.nivel) return LAGO.nivel;
  return null;
}

/** ¿Está libre de caminos, explanadas de pueblo y agua (con margen)? Para vegetación y manchas de bosque. */
export function esZonaLibre(x: number, z: number, margen = 0): boolean {
  const e = entradaEn(x, z);
  for (const g of e.caminos) {
    const pf = PERFILES[g.cam]!;
    const pts = pf.linea.puntos;
    for (const i of g.segs) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      if (distSeg(x, z, a.x, a.z, b.x, b.z) < pf.mitad + margen) return false;
    }
  }
  for (const k of e.explanadas) {
    const ex = EXPLANADAS[k]!;
    if (!ex.id.startsWith('pueblo:') && !ex.id.startsWith('lugar:')) continue;
    if (Math.hypot((x - ex.x) / (ex.radioX + margen), (z - ex.z) / (ex.radioZ + margen)) < 1) return false;
  }
  return distanciaAgua(x, z) > margen;
}

/** Puentes y vados: donde la parte propia de un camino corta un río. */
function crearPuentes(): Puente[] {
  const out: Puente[] = [];
  const lineas: { id: string; pl: Polilinea }[] = [
    ...RECORRIDOS.map((r) => ({ id: r.id as string, pl: lineaPropia(r) })),
    ...(PUEBLO_POR_ID.robledo?.calles ?? []).map((k) => ({ id: k.id, pl: k.linea })),
  ];
  for (const { id, pl } of lineas) {
    for (const rio of RIOS) {
      const R = rio.linea.puntos;
      for (let u = 1; u < pl.puntos.length; u++) {
        for (let v = 1; v < R.length; v++) {
          const q = corte(pl.puntos[u - 1]!, pl.puntos[u]!, R[v - 1]!, R[v]!);
          if (!q) continue;
          // Un camino que entra en el lago no cuenta.
          if (Math.hypot(q.x - LAGO.x, q.z - LAGO.z) < radioOrillaLago(q.x, q.z)) continue;
          const m = muestraRio(rio, q.x, q.z);
          const a = pl.puntos[u - 1]!;
          const b = pl.puntos[u]!;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const l = Math.hypot(dx, dz);
          // Ángulo entre camino y río para alargar el puente si cruza en diagonal.
          const ra = R[v - 1]!;
          const rb = R[v]!;
          const rl = Math.hypot(rb.x - ra.x, rb.z - ra.z);
          const seno = Math.abs((dx * (rb.z - ra.z) - dz * (rb.x - ra.x)) / (l * rl));
          const info = NOMBRE_PUENTE[id] ?? { nombre: 'Puente', material: 'madera' as const, tipo: 'puente' as const };
          const largo = r1(m.ancho / Math.max(0.5, seno) + (info.tipo === 'vado' ? 2 : 6));
          const ancho = RECORRIDO_POR_ID[id as IdRecorrido]?.ancho ?? 2.5;
          const extremo = (k: number): number => alturaBase(q.x + (dx / l) * k * (largo / 2), q.z + (dz / l) * k * (largo / 2));
          out.push({
            id: `${id}:${rio.id}:${out.length}`,
            nombre: info.nombre,
            tipo: info.tipo,
            material: info.material,
            camino: id,
            rio: rio.id,
            x: r1(q.x),
            z: r1(q.z),
            rot: r3(Math.atan2(dx, dz)),
            largo,
            ancho: info.tipo === 'vado' ? ancho + 2 : ancho + 1,
            altura: r1(info.tipo === 'vado' ? m.nivel : Math.max(extremo(1), extremo(-1), m.nivel + 1.2)),
          });
        }
      }
    }
  }
  return out;
}

export const PUENTES: readonly Puente[] = crearPuentes();

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Elementos por celda (streaming)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export type ElementoMundo =
  | {
      readonly clase: 'edificio';
      readonly id: IdEdificio;
      readonly x: number;
      readonly z: number;
      readonly rot: number;
      readonly escala: number;
      readonly origen: string;
      readonly casa: boolean;
      readonly nombre?: string;
      readonly quemada?: boolean;
    }
  | { readonly clase: 'objeto'; readonly id: IdObjeto; readonly x: number; readonly z: number; readonly rot: number; readonly escala: number; readonly origen: string }
  | { readonly clase: 'arbol'; readonly id: IdEspecie; readonly x: number; readonly z: number; readonly rot: number; readonly escala: number; readonly origen: string }
  | {
      readonly clase: 'muralla';
      readonly pieza: 'tramo' | 'torre' | 'puerta';
      readonly x: number;
      readonly z: number;
      /** tramo: el largo va por la X local → rot = atan2(−dz, dx) de la cuerda. torre/puerta: cara exterior. */
      readonly rot: number;
      /** Solo tramos: largo en m (el modelo mide 1 m: escala X = largo). */
      readonly largo: number;
      readonly alto: number;
      readonly escala: number;
      readonly origen: string;
    }
  | { readonly clase: 'puente'; readonly puente: Puente; readonly x: number; readonly z: number; readonly origen: string };

function construirElementos(): ElementoMundo[] {
  const out: ElementoMundo[] = [];
  for (const p of PUEBLOS) {
    for (const e of p.edificios) {
      const base = { clase: 'edificio' as const, id: e.id, x: e.x, z: e.z, rot: e.rot, escala: e.escala, origen: p.id, casa: e.casa };
      out.push({ ...base, ...(e.nombre ? { nombre: e.nombre } : {}), ...(e.quemada ? { quemada: true } : {}) });
    }
    for (const o of p.objetos) out.push({ clase: 'objeto', id: o.id, x: o.x, z: o.z, rot: o.rot, escala: o.escala ?? 1, origen: p.id });
    for (const a of p.arboles) out.push({ clase: 'arbol', id: a.id, x: a.x, z: a.z, rot: a.rot, escala: a.escala, origen: p.id });
    for (const cerca of p.cercas) {
      for (let i = 1; i < cerca.length; i++) {
        const a = cerca[i - 1]!;
        const b = cerca[i]!;
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.max(1, Math.round(l / 2));
        // La valla mide 2 m a lo largo de su X local.
        const rot = r3(Math.atan2(-(b.z - a.z), b.x - a.x));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          out.push({ clase: 'objeto', id: 'valla', x: r1(a.x + (b.x - a.x) * t), z: r1(a.z + (b.z - a.z) * t), rot, escala: 1, origen: p.id });
        }
      }
    }
    const m = p.muralla;
    if (m) {
      for (const t of m.torres) out.push({ clase: 'muralla', pieza: 'torre', x: t.x, z: t.z, rot: 0, largo: t.diametro, alto: t.alto, escala: 1, origen: p.id });
      for (const q of m.puertas) out.push({ clase: 'muralla', pieza: 'puerta', x: q.x, z: q.z, rot: q.rot, largo: q.ancho, alto: m.alto, escala: 1, origen: p.id });
      for (const tr of m.tramos) {
        const largoArco = (tr.t1 - tr.t0) * (m.radioX + m.radioZ) / 2;
        const n = Math.max(1, Math.ceil(largoArco / 12));
        for (let k = 0; k < n; k++) {
          const a = puntoElipse(m.cx, m.cz, m.radioX, m.radioZ, tr.t0 + ((tr.t1 - tr.t0) * k) / n);
          const b = puntoElipse(m.cx, m.cz, m.radioX, m.radioZ, tr.t0 + ((tr.t1 - tr.t0) * (k + 1)) / n);
          out.push({
            clase: 'muralla',
            pieza: 'tramo',
            x: r1((a.x + b.x) / 2),
            z: r1((a.z + b.z) / 2),
            rot: r3(Math.atan2(-(b.z - a.z), b.x - a.x)),
            largo: r1(Math.hypot(b.x - a.x, b.z - a.z) + 0.6),
            alto: m.alto,
            escala: 1,
            origen: p.id,
          });
        }
      }
    }
  }
  for (const l of LUGARES) {
    for (const q of l.escena) {
      const x = r1(l.x + q.dx);
      const z = r1(l.z + q.dz);
      const origen = `lugar:${l.id}`;
      const escala = q.escala ?? 1;
      if (q.tipo === 'objeto') out.push({ clase: 'objeto', id: q.id, x, z, rot: q.rot, escala, origen });
      else if (q.tipo === 'arbol') out.push({ clase: 'arbol', id: q.id, x, z, rot: q.rot, escala, origen });
      else if (q.tipo === 'edificio') out.push({ clase: 'edificio', id: q.id, x, z, rot: q.rot, escala, origen, casa: false });
      else {
        const alto = q.id === 'torre' ? MURALLA.torre.alto : MURALLA.tramo.alto;
        out.push({ clase: 'muralla', pieza: q.id, x, z, rot: q.rot, largo: q.largo ?? 1, alto, escala, origen });
      }
    }
  }
  for (const r of RECORRIDOS) for (const h of hitosDe(r)) out.push({ clase: 'objeto', id: 'hito', x: h.x, z: h.z, rot: h.rot, escala: 1, origen: `camino:${r.id}` });
  for (const c of crucesDeCaminos()) out.push({ clase: 'objeto', id: 'cartel', x: c.poste.x, z: c.poste.z, rot: c.poste.rot, escala: 1, origen: 'cruce' });
  for (const p of PUENTES) out.push({ clase: 'puente', puente: p, x: p.x, z: p.z, origen: `camino:${p.camino}` });
  return out;
}

export const ELEMENTOS: readonly ElementoMundo[] = construirElementos();

const POR_CELDA = new Map<string, ElementoMundo[]>();
for (const e of ELEMENTOS) {
  const k = claveCelda(celdaDe(e.x, e.z));
  let l = POR_CELDA.get(k);
  if (!l) {
    l = [];
    POR_CELDA.set(k, l);
  }
  l.push(e);
}

/** Lo que cae en la celda (i, j) de TAM_CELDA m (por su punto de colocación). */
export function elementosEnCelda(i: number, j: number): readonly ElementoMundo[] {
  return POR_CELDA.get(`${i},${j}`) ?? [];
}

/** Tramos de caminos (parte propia) que tocan la celda (i, j): índices de segmento de `lineaPropia`. */
export function caminosEnCelda(i: number, j: number): { camino: IdRecorrido; segmentos: number[] }[] {
  const x0 = i * TAM_CELDA;
  const z0 = j * TAM_CELDA;
  const out: { camino: IdRecorrido; segmentos: number[] }[] = [];
  PERFILES.forEach((pf, k) => {
    const segs: number[] = [];
    const pts = pf.linea.puntos;
    const m = pf.mitad + BORDE_CAMINO;
    for (let s = 1; s < pts.length; s++) {
      const a = pts[s - 1]!;
      const b = pts[s]!;
      if (Math.max(a.x, b.x) + m < x0 || Math.min(a.x, b.x) - m > x0 + TAM_CELDA) continue;
      if (Math.max(a.z, b.z) + m < z0 || Math.min(a.z, b.z) - m > z0 + TAM_CELDA) continue;
      segs.push(s);
    }
    if (segs.length) out.push({ camino: RECORRIDOS[k]!.id, segmentos: segs });
  });
  return out;
}

/** Pueblo cuya zona (radioZona) contiene (x, z), o null. */
export function puebloEn(x: number, z: number): PlanoPueblo | null {
  let mejor: PlanoPueblo | null = null;
  let dm = Infinity;
  for (const p of PUEBLOS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.radioZona && d < dm) {
      dm = d;
      mejor = p;
    }
  }
  return mejor;
}

/** Puntos de teletransporte para `__dbg.tp`: pueblos (plaza), lugares y entradas de mazmorras. */
export const PUNTOS_TP: Readonly<Record<string, P2>> = Object.fromEntries([
  ...PUEBLOS.map((p) => [p.id, P(p.x, p.z + (p.id === 'castelvar' ? 14 : p.id === 'robledo' ? -24 : 0))] as const),
  ...LUGARES.map((l) => [l.id, P(l.x, l.z + l.radio * 0.6)] as const),
  ...MAZMORRAS.map((m) => [`mazmorra:${m.id}`, P(m.x * ESCALA_MAPA, m.z * ESCALA_MAPA + 6)] as const),
]);

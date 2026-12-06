// Datos de una celda de 128 m (puro, sin three): rejilla de alturas, normales, mapa de control del suelo (pesos de las
// 9 texturas) y superficie de agua. Se genera con un generador (`function*`) que cede el control cada pocas filas,
// para repartir la carga en fotogramas (presupuesto de ms por fotograma en el streaming).
import { SUELOS, type IdSuelo } from '../../core/catalogo-mundo';
import { TAM_CELDA, type IdBioma, type NivelCelda } from '../../core/mundo';
import { distanciaAgua, zNieve } from '../../content/mundo';
import type { ConsultaTerreno } from './alturas';
import { suave, valor2 } from './ruido';
import { firme } from './zonas';

/** Cuadros por lado de la malla y del heightfield: 64 → 2 m (detalle) y 16 → 8 m (lejos). */
export const CUADROS: Record<NivelCelda, number> = { detalle: 64, lejos: 16 };
/** Texeles por lado del mapa de control (+1 muestra en el borde): 1 m con detalle, 4 m lejos. */
export const CONTROL: Record<NivelCelda, number> = { detalle: 128, lejos: 32 };
/** Rejilla de biomas: cada 4 m. */
export const PASO_BIOMA = 4;

export const CAPA: Readonly<Record<IdSuelo, number>> = Object.fromEntries(SUELOS.map((s, k) => [s, k])) as Record<
  IdSuelo,
  number
>;
export const NUM_CAPAS = SUELOS.length;

export const BIOMAS: readonly IdBioma[] = [
  'prado',
  'bosque',
  'taiga',
  'nieve',
  'bosqueAntiguo',
  'ceniza',
  'orilla',
  'montana',
];
const IDX_BIOMA: Record<IdBioma, number> = Object.fromEntries(BIOMAS.map((b, k) => [b, k])) as Record<IdBioma, number>;

export interface AguaCelda {
  /** xyz por vértice (rejilla de 4 m, solo los cuadros con agua). */
  posiciones: Float32Array;
  /** Profundidad aproximada (nivel − suelo) por vértice: la orilla se funde con transparencia. */
  profundidad: Float32Array;
  indices: Uint32Array;
}

export interface DatosCelda {
  i: number;
  j: number;
  nivel: NivelCelda;
  x0: number;
  z0: number;
  tam: number;
  /** Cuadros por lado. */
  n: number;
  paso: number;
  /** (n+1)² alturas, índice = fila·(n+1) + columna (filas a lo largo de Z). */
  alturas: Float32Array;
  /** (n+1)² normales xyz. */
  normales: Float32Array;
  /** Texeles por lado − 1 del control (m); hay (m+1)² muestras en los bordes compartidos. */
  m: number;
  /** Pesos 0..255 de hierba, tierra, camino, adoquín (A) y roca, nieve, ceniza, arena (B); musgo = el resto. */
  controlA: Uint8Array;
  controlB: Uint8Array;
  /** Bioma cada 4 m: (nb+1)² índices de BIOMAS. */
  nb: number;
  biomas: Uint8Array;
  agua: AguaCelda | null;
  /** ms de CPU gastados en generar. */
  ms: number;
}

/** Altura de la malla de la celda en (x, z): misma triangulación que la malla y que el heightfield de Rapier. */
export function alturaEnRejilla(
  d: Pick<DatosCelda, 'x0' | 'z0' | 'n' | 'paso' | 'alturas'>,
  x: number,
  z: number,
): number {
  const n = d.n;
  let u = (x - d.x0) / d.paso;
  let v = (z - d.z0) / d.paso;
  u = u < 0 ? 0 : u > n ? n : u;
  v = v < 0 ? 0 : v > n ? n : v;
  let c = Math.floor(u);
  let f = Math.floor(v);
  if (c >= n) c = n - 1;
  if (f >= n) f = n - 1;
  const fu = u - c;
  const fv = v - f;
  const w = n + 1;
  const a = d.alturas[f * w + c]!;
  const b = d.alturas[f * w + c + 1]!;
  const cc = d.alturas[(f + 1) * w + c]!;
  const dd = d.alturas[(f + 1) * w + c + 1]!;
  // Diagonal de Rapier: de (x0, z1) a (x1, z0).
  if (fu + fv <= 1) return a + (b - a) * fu + (cc - a) * fv;
  return dd + (cc - dd) * (1 - fu) + (b - dd) * (1 - fv);
}

/** Bioma más cercano de la rejilla de 4 m de la celda. */
export function biomaEnRejilla(d: DatosCelda, x: number, z: number): IdBioma {
  const nb = d.nb;
  let c = Math.round((x - d.x0) / PASO_BIOMA);
  let f = Math.round((z - d.z0) / PASO_BIOMA);
  c = c < 0 ? 0 : c > nb ? nb : c;
  f = f < 0 ? 0 : f > nb ? nb : f;
  return BIOMAS[d.biomas[f * (nb + 1) + c]!]!;
}

/** Normal Y (0..1) de la malla, bilineal. */
export function normalYEnRejilla(d: DatosCelda, x: number, z: number): number {
  const n = d.n;
  let u = (x - d.x0) / d.paso;
  let v = (z - d.z0) / d.paso;
  u = u < 0 ? 0 : u > n ? n : u;
  v = v < 0 ? 0 : v > n ? n : v;
  let c = Math.floor(u);
  let f = Math.floor(v);
  if (c >= n) c = n - 1;
  if (f >= n) f = n - 1;
  const fu = u - c;
  const fv = v - f;
  const w = n + 1;
  const ny = (k: number): number => d.normales[k * 3 + 1]!;
  const a = ny(f * w + c);
  const b = ny(f * w + c + 1);
  const cc = ny((f + 1) * w + c);
  const dd = ny((f + 1) * w + c + 1);
  return (a + (b - a) * fu) * (1 - fv) + (cc + (dd - cc) * fu) * fv;
}

// ---------------------------------------------------------------------------------------------------------------
// Pesos del suelo

/** Pesos base de las 9 capas para un bioma en (x, z) a altura h. `out` tiene NUM_CAPAS valores. */
export function pesosBioma(b: IdBioma, x: number, z: number, h: number, semilla: number, out: Float32Array): void {
  out.fill(0);
  const n1 = valor2(x / 23, z / 23, semilla + 41);
  const n2 = valor2(x / 61, z / 61, semilla + 43);
  const n3 = valor2(x / 9, z / 9, semilla + 47);
  const H = CAPA.hierba;
  const T = CAPA.tierra;
  const R = CAPA.roca;
  const N = CAPA.nieve;
  const C = CAPA.ceniza;
  const A = CAPA.arena;
  const M = CAPA.musgo;
  switch (b) {
    case 'prado':
      out[H] = 1;
      out[T] = 0.75 * suave(0.62, 0.86, n2) + 0.25 * suave(0.7, 0.95, n3);
      out[M] = 0.3 * suave(0.5, 0.9, n1);
      break;
    case 'bosque':
      out[M] = 0.55 + 0.3 * n1;
      out[T] = 0.45 * suave(0.35, 0.8, n2);
      out[H] = 0.35 * suave(0.45, 0.85, n3);
      break;
    case 'taiga':
      out[M] = 0.45;
      out[T] = 0.35 * suave(0.4, 0.8, n1);
      out[H] = 0.35 * suave(0.3, 0.7, n2);
      out[N] = 0.9 * suave(0.55, 0.8, n2 * 0.6 + suave(-420, -700, z) * 0.6);
      break;
    case 'nieve':
      out[N] = 1;
      out[R] = 0.7 * suave(0.55, 0.8, n1) + 0.4 * suave(0.7, 0.9, n3);
      out[T] = 0.15 * suave(0.7, 0.9, n3);
      break;
    case 'bosqueAntiguo':
      out[M] = 1;
      out[T] = 0.45 * suave(0.45, 0.85, n1);
      out[H] = 0.3 * suave(0.55, 0.9, n2);
      break;
    case 'ceniza':
      out[C] = 1;
      out[R] = 0.4 * suave(0.55, 0.85, n1);
      out[T] = 0.3 * suave(0.6, 0.9, n2);
      break;
    case 'orilla': {
      const da = distanciaAgua(x, z);
      out[A] = 1 - suave(1.5, 7, da);
      out[H] = 0.2 + 0.8 * suave(2, 7, da);
      out[T] = 0.3 * n1;
      break;
    }
    case 'montana': {
      out[R] = 1;
      out[H] = 0.6 * (1 - suave(25, 70, h)) * (z > -500 && x > -1100 ? 1 : 0.3);
      out[T] = 0.25 * n2;
      out[C] = x > 1200 ? 0.8 : 0;
      break;
    }
  }
  // Nieve en las cumbres y al norte de la línea de nieve.
  const nieveAlta = suave(115, 160, h + (n2 - 0.5) * 40) + (z < zNieve(x) - 30 ? 0.6 : 0);
  if (nieveAlta > 0 && x < 1150) out[N] = Math.max(out[N]!, Math.min(1.2, nieveAlta) * 1.4);
}

/** Mezcla la pendiente (roca) y el firme (caminos, calles, plazas) sobre unos pesos de bioma. */
export function aplicarFirmeYPendiente(x: number, z: number, ny: number, semilla: number, w: Float32Array): void {
  // Roca en pendientes fuertes (≈ 30° → 46°), algo irregular.
  const t = suave(0.13, 0.3, 1 - ny + (valor2(x / 7, z / 7, semilla + 53) - 0.5) * 0.06);
  if (t > 0) {
    for (let k = 0; k < NUM_CAPAS; k++) w[k]! *= 1 - t;
    w[CAPA.roca] = w[CAPA.roca]! + 1.6 * t;
  }
  const f = firme(x, z);
  if (f.exceso < 4) {
    const borde =
      (valor2(x / 2.1, z / 2.1, semilla + 59) - 0.5) * 1.1 + (valor2(x / 6.3, z / 6.3, semilla + 61) - 0.5) * 0.8;
    const e = f.exceso + borde;
    const wr = 1 - suave(-0.5, 0.45, e);
    // Bordes gastados de tierra junto a los caminos (no en calles empedradas).
    const gastado = f.suelo === 'adoquin' ? 0 : 0.9 * (1 - suave(0, 2.4, e));
    if (gastado > 0) w[CAPA.tierra] = w[CAPA.tierra]! + gastado;
    if (wr > 0) {
      for (let k = 0; k < NUM_CAPAS; k++) w[k]! *= 1 - wr;
      w[CAPA[f.suelo]] = w[CAPA[f.suelo]]! + 2 * wr;
    }
  }
}

function escribirControl(w: Float32Array, k: number, a: Uint8Array, b: Uint8Array): void {
  let s = 0;
  for (let c = 0; c < NUM_CAPAS; c++) s += w[c]!;
  const inv = s > 1e-5 ? 255 / s : 0;
  if (inv === 0) w[CAPA.hierba] = 1;
  const q = (c: number): number => Math.round(inv === 0 ? (c === CAPA.hierba ? 255 : 0) : w[c]! * inv);
  a[k * 4] = q(CAPA.hierba);
  a[k * 4 + 1] = q(CAPA.tierra);
  a[k * 4 + 2] = q(CAPA.camino);
  a[k * 4 + 3] = q(CAPA.adoquin);
  b[k * 4] = q(CAPA.roca);
  b[k * 4 + 1] = q(CAPA.nieve);
  b[k * 4 + 2] = q(CAPA.ceniza);
  b[k * 4 + 3] = q(CAPA.arena);
}

/** Pesos 0..1 de las 9 capas en (x, z) según el control de la celda (bilineal). Para la hierba y las pruebas. */
export function pesoCapa(d: DatosCelda, capa: IdSuelo, x: number, z: number): number {
  const m = d.m;
  let u = ((x - d.x0) / d.tam) * m;
  let v = ((z - d.z0) / d.tam) * m;
  u = u < 0 ? 0 : u > m ? m : u;
  v = v < 0 ? 0 : v > m ? m : v;
  const c = Math.min(m - 1, Math.floor(u));
  const f = Math.min(m - 1, Math.floor(v));
  const fu = u - c;
  const fv = v - f;
  const w = m + 1;
  const idx = CAPA[capa];
  const leer = (k: number): number => {
    if (idx === CAPA.musgo) {
      let s = 0;
      for (let q = 0; q < 4; q++) s += d.controlA[k * 4 + q]! + d.controlB[k * 4 + q]!;
      return Math.max(0, 255 - s);
    }
    const arr = idx < 4 ? d.controlA : d.controlB;
    return arr[k * 4 + (idx % 4)]!;
  };
  const a = leer(f * w + c);
  const b = leer(f * w + c + 1);
  const cc = leer((f + 1) * w + c);
  const dd = leer((f + 1) * w + c + 1);
  return ((a + (b - a) * fu) * (1 - fv) + (cc + (dd - cc) * fu) * fv) / 255;
}

// ---------------------------------------------------------------------------------------------------------------
// Generación

const ahora = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Genera los datos de la celda (i, j) al nivel dado. Cede (`yield`) cada pocas filas; quien lo llama decide cuánto
 * avanza por fotograma. El valor final (`return`) son los datos.
 */
export function* generarCelda(
  consulta: ConsultaTerreno,
  i: number,
  j: number,
  nivel: NivelCelda,
): Generator<void, DatosCelda, void> {
  let ms = 0;
  let t = ahora();
  const pausa = function* (): Generator<void, void, void> {
    ms += ahora() - t;
    yield;
    t = ahora();
  };
  const tam = TAM_CELDA;
  const x0 = i * tam;
  const z0 = j * tam;
  const n = CUADROS[nivel];
  const paso = tam / n;
  const w = n + 1;
  // Alturas con un anillo extra para normales continuas entre celdas.
  const we = n + 3;
  const ext = new Float32Array(we * we);
  for (let f = 0; f < we; f++) {
    const z = z0 + (f - 1) * paso;
    for (let c = 0; c < we; c++) ext[f * we + c] = consulta.altura(x0 + (c - 1) * paso, z);
    if (f % 8 === 7) yield* pausa();
  }
  const alturas = new Float32Array(w * w);
  const normales = new Float32Array(w * w * 3);
  for (let f = 0; f < w; f++)
    for (let c = 0; c < w; c++) {
      const e = (f + 1) * we + (c + 1);
      alturas[f * w + c] = ext[e]!;
      const nx = ext[e - 1]! - ext[e + 1]!;
      const nz = ext[e - we]! - ext[e + we]!;
      const ny = 2 * paso;
      const l = Math.hypot(nx, ny, nz);
      normales[(f * w + c) * 3] = nx / l;
      normales[(f * w + c) * 3 + 1] = ny / l;
      normales[(f * w + c) * 3 + 2] = nz / l;
    }
  yield* pausa();

  // Biomas y pesos base cada 4 m.
  const nb = tam / PASO_BIOMA;
  const wb = nb + 1;
  const biomas = new Uint8Array(wb * wb);
  const pesosBase = new Float32Array(wb * wb * NUM_CAPAS);
  const tmp = new Float32Array(NUM_CAPAS);
  const datosParciales = { x0, z0, n, paso, alturas };
  for (let f = 0; f < wb; f++) {
    const z = z0 + f * PASO_BIOMA;
    for (let c = 0; c < wb; c++) {
      const x = x0 + c * PASO_BIOMA;
      const b = consulta.bioma(x, z);
      biomas[f * wb + c] = IDX_BIOMA[b];
      pesosBioma(b, x, z, alturaEnRejilla(datosParciales, x, z), consulta.semilla, tmp);
      pesosBase.set(tmp, (f * wb + c) * NUM_CAPAS);
    }
    if (f % 6 === 5) yield* pausa();
  }

  // Control: pesos base (bilineal) + pendiente + firme.
  const m = CONTROL[nivel];
  const wm = m + 1;
  const controlA = new Uint8Array(wm * wm * 4);
  const controlB = new Uint8Array(wm * wm * 4);
  const tex = m / tam;
  const parcial = { x0, z0, n, paso, alturas, normales } as DatosCelda;
  for (let f = 0; f < wm; f++) {
    const z = z0 + f / tex;
    const vb = (z - z0) / PASO_BIOMA;
    const fb = Math.min(nb - 1, Math.floor(vb));
    const tv = vb - fb;
    for (let c = 0; c < wm; c++) {
      const x = x0 + c / tex;
      const ub = (x - x0) / PASO_BIOMA;
      const cb = Math.min(nb - 1, Math.floor(ub));
      const tu = ub - cb;
      const k00 = (fb * wb + cb) * NUM_CAPAS;
      const k10 = k00 + NUM_CAPAS;
      const k01 = k00 + wb * NUM_CAPAS;
      const k11 = k01 + NUM_CAPAS;
      for (let q = 0; q < NUM_CAPAS; q++) {
        const a = pesosBase[k00 + q]! + (pesosBase[k10 + q]! - pesosBase[k00 + q]!) * tu;
        const b = pesosBase[k01 + q]! + (pesosBase[k11 + q]! - pesosBase[k01 + q]!) * tu;
        tmp[q] = a + (b - a) * tv;
      }
      aplicarFirmeYPendiente(x, z, normalYEnRejilla(parcial, x, z), consulta.semilla, tmp);
      escribirControl(tmp, f * wm + c, controlA, controlB);
    }
    if (f % (nivel === 'detalle' ? 10 : 33) === 9) yield* pausa();
  }

  // Agua: rejilla de 4 m; cuadros con al menos una esquina mojada (el nivel se extiende a las vecinas secas).
  const agua = yield* generarAgua(consulta, x0, z0, tam, pausa);
  ms += ahora() - t;
  return {
    i,
    j,
    nivel,
    x0,
    z0,
    tam,
    n,
    paso,
    alturas,
    normales,
    m,
    controlA,
    controlB,
    nb,
    biomas,
    agua,
    ms,
  };
}

function* generarAgua(
  consulta: ConsultaTerreno,
  x0: number,
  z0: number,
  tam: number,
  pausa: () => Generator<void, void, void>,
): Generator<void, AguaCelda | null, void> {
  const PASO = 4;
  const n = tam / PASO;
  const w = n + 1;
  const nivel = new Float32Array(w * w).fill(NaN);
  let hay = false;
  for (let f = 0; f < w; f++) {
    for (let c = 0; c < w; c++) {
      const a = consulta.agua(x0 + c * PASO, z0 + f * PASO);
      if (a !== null) {
        nivel[f * w + c] = a;
        hay = true;
      }
    }
  }
  if (!hay) return null;
  yield* pausa();
  const mojado = new Uint8Array(w * w);
  for (let k = 0; k < w * w; k++) mojado[k] = Number.isNaN(nivel[k]!) ? 0 : 1;
  // Dilatación (2 pasadas): las vecinas secas toman el nivel medio de las mojadas.
  for (let pasada = 0; pasada < 2; pasada++) {
    const copia = nivel.slice();
    for (let f = 0; f < w; f++)
      for (let c = 0; c < w; c++) {
        const k = f * w + c;
        if (!Number.isNaN(copia[k]!)) continue;
        let s = 0;
        let cnt = 0;
        for (let df = -1; df <= 1; df++)
          for (let dc = -1; dc <= 1; dc++) {
            const ff = f + df;
            const cc = c + dc;
            if (ff < 0 || cc < 0 || ff >= w || cc >= w) continue;
            const v = copia[ff * w + cc]!;
            if (!Number.isNaN(v)) {
              s += v;
              cnt++;
            }
          }
        if (cnt) nivel[k] = s / cnt;
      }
  }
  const usado = new Int32Array(w * w).fill(-1);
  const pos: number[] = [];
  const prof: number[] = [];
  const idx: number[] = [];
  const vertice = (f: number, c: number): number => {
    const k = f * w + c;
    if (usado[k]! >= 0) return usado[k]!;
    const x = x0 + c * PASO;
    const z = z0 + f * PASO;
    const y = nivel[k]!;
    usado[k] = pos.length / 3;
    pos.push(x, y, z);
    prof.push(y - consulta.altura(x, z));
    return usado[k]!;
  };
  for (let f = 0; f < n; f++)
    for (let c = 0; c < n; c++) {
      const ks = [f * w + c, f * w + c + 1, (f + 1) * w + c, (f + 1) * w + c + 1];
      if (!ks.some((k) => mojado[k])) {
        // Cuadros secos pegados a uno mojado (orilla): también, si tienen nivel (la malla del suelo los tapa).
        if (!ks.every((k) => !Number.isNaN(nivel[k]!))) continue;
        let vecino = false;
        for (let df = -1; df <= 1 && !vecino; df++)
          for (let dc = -1; dc <= 1; dc++) {
            const ff = f + df;
            const cc = c + dc;
            if (ff < 0 || cc < 0 || ff + 1 >= w || cc + 1 >= w) continue;
            if (
              mojado[ff * w + cc] ||
              mojado[ff * w + cc + 1] ||
              mojado[(ff + 1) * w + cc] ||
              mojado[(ff + 1) * w + cc + 1]
            ) {
              vecino = true;
              break;
            }
          }
        if (!vecino) continue;
      }
      if (!ks.every((k) => !Number.isNaN(nivel[k]!))) continue;
      const a = vertice(f, c);
      const b = vertice(f, c + 1);
      const cc = vertice(f + 1, c);
      const d = vertice(f + 1, c + 1);
      idx.push(a, cc, b, b, cc, d);
    }
  if (!idx.length) return null;
  return {
    posiciones: new Float32Array(pos),
    profundidad: new Float32Array(prof),
    indices: new Uint32Array(idx),
  };
}

/** Alturas en el orden de Rapier (fila + columna·(n+1)) para `anadirTerrenoCelda`. */
export function alturasRapier(d: DatosCelda): Float32Array {
  const w = d.n + 1;
  const out = new Float32Array(w * w);
  for (let f = 0; f < w; f++) for (let c = 0; c < w; c++) out[f + c * w] = d.alturas[f * w + c]!;
  return out;
}

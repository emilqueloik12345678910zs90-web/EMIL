// Índices espaciales de lo que el terreno debe respetar: firmes de caminos y calles, plazas, explanadas y plantas de
// edificios (de `src/content/mundo.ts`). Puro y rápido: rejilla de 64 m con listas de segmentos.
import { MURALLA, type IdSuelo } from '../../core/catalogo-mundo';
import {
  ELEMENTOS,
  EXPLANADAS,
  PUEBLOS,
  RECORRIDOS,
  lineaPropia,
  rectDeEdificio,
  type Explanada,
  type P2,
  type Rect,
} from '../../content/mundo';
import { suave } from './ruido';

const CELDA = 64;
const X0 = -2400;
const Z0 = -2400;
const N = Math.ceil(4800 / CELDA);

interface Segmento {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  mitad: number;
  suelo: IdSuelo;
  /** Camino del mundo (true) o calle de pueblo (false). */
  camino: boolean;
}

interface Plaza {
  forma: 'circulo' | 'rect';
  x: number;
  z: number;
  radio: number;
  rect: Rect | null;
  suelo: IdSuelo;
}

interface Entrada {
  segs: Segmento[];
  plazas: Plaza[];
  explanadas: Explanada[];
  rects: Rect[];
}

const vacia: Entrada = { segs: [], plazas: [], explanadas: [], rects: [] };
const rejilla: (Entrada | undefined)[] = new Array(N * N);

function cubrir(x0: number, z0: number, x1: number, z1: number, f: (e: Entrada) => void): void {
  const i0 = Math.max(0, Math.floor((x0 - X0) / CELDA));
  const i1 = Math.min(N - 1, Math.floor((x1 - X0) / CELDA));
  const j0 = Math.max(0, Math.floor((z0 - Z0) / CELDA));
  const j1 = Math.min(N - 1, Math.floor((z1 - Z0) / CELDA));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const k = j * N + i;
      let e = rejilla[k];
      if (!e) rejilla[k] = e = { segs: [], plazas: [], explanadas: [], rects: [] };
      f(e);
    }
}

function entrada(x: number, z: number): Entrada {
  const i = Math.floor((x - X0) / CELDA);
  const j = Math.floor((z - Z0) / CELDA);
  if (i < 0 || j < 0 || i >= N || j >= N) return vacia;
  return rejilla[j * N + i] ?? vacia;
}

/** Margen de influencia alrededor de un firme (bordes gastados, atenuación del ruido). */
export const MARGEN_CAMINO = 9;

function anadirLinea(puntos: readonly P2[], mitad: number, suelo: IdSuelo, camino: boolean): void {
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1]!;
    const b = puntos[i]!;
    const s: Segmento = {
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      mitad,
      suelo,
      camino,
    };
    const r = mitad + MARGEN_CAMINO;
    cubrir(Math.min(a.x, b.x) - r, Math.min(a.z, b.z) - r, Math.max(a.x, b.x) + r, Math.max(a.z, b.z) + r, (e) =>
      e.segs.push(s),
    );
  }
}

let construido = false;
function construir(): void {
  if (construido) return;
  construido = true;
  for (const r of RECORRIDOS) anadirLinea(lineaPropia(r).puntos, r.ancho / 2, r.suelo, true);
  for (const p of PUEBLOS) {
    for (const c of p.calles) anadirLinea(c.linea.puntos, c.ancho / 2, c.suelo, false);
    for (const pl of p.plazas) {
      const z = pl.zona;
      const plaza: Plaza =
        z.forma === 'circulo'
          ? {
              forma: 'circulo',
              x: z.x,
              z: z.z,
              radio: z.radio,
              rect: null,
              suelo: pl.suelo,
            }
          : {
              forma: 'rect',
              x: z.rect.x,
              z: z.rect.z,
              radio: Math.hypot(z.rect.ancho, z.rect.fondo) / 2,
              rect: z.rect,
              suelo: pl.suelo,
            };
      const r = plaza.radio + 4;
      cubrir(plaza.x - r, plaza.z - r, plaza.x + r, plaza.z + r, (e) => e.plazas.push(plaza));
    }
  }
  for (const ex of EXPLANADAS) {
    const r = Math.max(ex.radioX, ex.radioZ) + ex.borde + 1;
    cubrir(ex.x - r, ex.z - r, ex.x + r, ex.z + r, (e) => e.explanadas.push(ex));
  }
  // Plantas de edificios, murallas y puentes (para no poner vegetación encima).
  const anadirRect = (r: Rect): void => {
    const m = Math.hypot(r.ancho, r.fondo) / 2 + 1;
    cubrir(r.x - m, r.z - m, r.x + m, r.z + m, (e) => e.rects.push(r));
  };
  for (const el of ELEMENTOS) {
    switch (el.clase) {
      case 'edificio':
        anadirRect(rectDeEdificio(el));
        break;
      case 'muralla': {
        const grueso =
          el.pieza === 'tramo'
            ? MURALLA.tramo.grueso
            : el.pieza === 'torre'
              ? MURALLA.torre.diametro
              : MURALLA.puerta.fondo;
        const largo = el.pieza === 'torre' ? MURALLA.torre.diametro : el.largo;
        // Los tramos tienen el largo en X local (rot = atan2(−dz, dx)).
        anadirRect({
          x: el.x,
          z: el.z,
          rot: el.rot,
          ancho: largo * el.escala,
          fondo: grueso * el.escala,
        });
        break;
      }
      case 'puente':
        anadirRect({
          x: el.x,
          z: el.z,
          rot: el.puente.rot,
          ancho: el.puente.ancho + 1,
          fondo: el.puente.largo + 2,
        });
        break;
      case 'objeto': {
        const r =
          el.id === 'valla' ? 1.1 : el.id === 'fuente' ? 4.5 : el.id === 'carro' || el.id === 'puesto-mercado' ? 2 : 1;
        anadirRect({
          x: el.x,
          z: el.z,
          rot: el.rot,
          ancho: 2 * r * el.escala,
          fondo: (el.id === 'valla' ? 0.6 : 2 * r) * el.escala,
        });
        break;
      }
      case 'arbol':
        anadirRect({
          x: el.x,
          z: el.z,
          rot: 0,
          ancho: 3 * el.escala,
          fondo: 3 * el.escala,
        });
        break;
    }
  }
}

let tSeg = 0;
function distSeg(px: number, pz: number, s: Segmento): number {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - s.ax) * dx + (pz - s.az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  tSeg = t;
  const qx = s.ax + dx * t - px;
  const qz = s.az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}

/** Resultado de `firme`: lo que hay pisado en (x, z). Se reutiliza (no guardar la referencia). */
export interface Firme {
  /** Metros desde el borde del firme más cercano (negativo dentro). Infinity si no hay ninguno cerca. */
  exceso: number;
  suelo: IdSuelo;
  /** El firme más cercano es un camino del mundo (no una calle de pueblo). */
  camino: boolean;
}
const firmeTmp: Firme = { exceso: Infinity, suelo: 'camino', camino: true };

/** Firme más cercano (caminos, calles y plazas) en (x, z). */
export function firme(x: number, z: number): Firme {
  construir();
  const e = entrada(x, z);
  firmeTmp.exceso = Infinity;
  firmeTmp.suelo = 'camino';
  firmeTmp.camino = true;
  for (const s of e.segs) {
    const d = distSeg(x, z, s) - s.mitad;
    if (d < firmeTmp.exceso) {
      firmeTmp.exceso = d;
      firmeTmp.suelo = s.suelo;
      firmeTmp.camino = s.camino;
    }
  }
  for (const p of e.plazas) {
    let d: number;
    if (p.rect) {
      const r = p.rect;
      const c = Math.cos(r.rot);
      const sn = Math.sin(r.rot);
      const dx = x - r.x;
      const dz = z - r.z;
      // Inversa de la convención de mundo.ts: local = R(−rot)·d.
      const lx = dx * c - dz * sn;
      const lz = dx * sn + dz * c;
      const ox = Math.abs(lx) - r.ancho / 2;
      const oz = Math.abs(lz) - r.fondo / 2;
      d = ox > 0 || oz > 0 ? Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) : Math.max(ox, oz);
    } else d = Math.hypot(x - p.x, z - p.z) - p.radio;
    if (d < firmeTmp.exceso) {
      firmeTmp.exceso = d;
      firmeTmp.suelo = p.suelo;
      firmeTmp.camino = false;
    }
  }
  void tSeg;
  return firmeTmp;
}

/**
 * Cuánto ruido de detalle se permite por las explanadas (1 = nada aplana; 0 = dentro de una explanada). Continuo:
 * usa la misma distancia elíptica que `aplicarExplanada` de mundo.ts.
 */
export function libreDeExplanadas(x: number, z: number): number {
  construir();
  let w = 1;
  for (const ex of entrada(x, z).explanadas) {
    const dx = x - ex.x;
    const dz = z - ex.z;
    const c = Math.cos(ex.rot);
    const s = Math.sin(ex.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const el = Math.hypot(lx / ex.radioX, lz / ex.radioZ);
    const fuera = (el - 1) * Math.min(ex.radioX, ex.radioZ);
    if (fuera >= ex.borde) continue;
    w *= suave(0, ex.borde, fuera);
    if (w <= 0) return 0;
  }
  return w;
}

/** ¿Cae (x, z) dentro de la planta de un edificio, muralla, puente u objeto (con margen en m)? */
export function enPlanta(x: number, z: number, margen = 0): boolean {
  construir();
  for (const r of entrada(x, z).rects) {
    const c = Math.cos(r.rot);
    const s = Math.sin(r.rot);
    const dx = x - r.x;
    const dz = z - r.z;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= r.ancho / 2 + margen && Math.abs(lz) <= r.fondo / 2 + margen) return true;
  }
  return false;
}

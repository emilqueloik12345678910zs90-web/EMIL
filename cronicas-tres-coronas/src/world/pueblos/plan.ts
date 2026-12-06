// Lógica pura de `pueblos` (sin three, sin DOM): qué cae en cada celda, en qué lote se dibuja, dónde va la base de
// cada pieza, qué colisiones lleva, qué chimeneas echan humo y cuánto brillan las ventanas según la hora.
// La usan `index.ts` (con three) y las pruebas (`tests/unit/pueblos.test.ts`).
import { MURALLA, NATURALEZA, EDIFICIOS, type IdObjeto } from '../../core/catalogo-mundo';
import { TAM_CELDA, celdaDe, claveCelda } from '../../core/mundo';
import {
  ELEMENTOS,
  LUGARES,
  PUEBLOS,
  PUEBLO_POR_ID,
  elementosEnCelda,
  esquinas,
  rectDeEdificio,
  type Campo,
  type ElementoMundo,
  type Muralla,
  type P2,
  type PlanoPueblo,
  type Plaza,
} from '../../content/mundo';

export type Altura = (x: number, z: number) => number;

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Lotes: grupos de dibujo que comparten BatchedMesh por material
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

/**
 * Lote de dibujo de un elemento: cada pueblo tiene el suyo (`pueblo:<id>`), cada lugar de interés el suyo
 * (`lugar:<id>`) y todo lo de los caminos (hitos, carteles, puentes) comparte `caminos`. Un lote vive mientras
 * alguna de sus celdas esté cargada.
 */
export function loteDe(origen: string): string {
  if (PUEBLO_POR_ID[origen]) return `pueblo:${origen}`;
  if (origen.startsWith('lugar:')) return origen;
  return 'caminos';
}

let cacheLotes: Map<string, ElementoMundo[]> | null = null;

/** Todos los elementos de cada lote (en todas sus celdas): sirve para reservar la capacidad de los BatchedMesh. */
export function elementosPorLote(): ReadonlyMap<string, readonly ElementoMundo[]> {
  if (cacheLotes) return cacheLotes;
  const m = new Map<string, ElementoMundo[]>();
  for (const e of ELEMENTOS) {
    const k = loteDe(e.origen);
    let l = m.get(k);
    if (!l) m.set(k, (l = []));
    l.push(e);
  }
  cacheLotes = m;
  return m;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Contenido por celda (elementos + suelos de pueblo + campos + humo)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export interface TramoCalle {
  readonly ax: number;
  readonly az: number;
  readonly bx: number;
  readonly bz: number;
  readonly ancho: number;
  readonly suelo: string;
}

export type TipoHumo = 'chimenea' | 'granja';

export interface HumoFijo {
  readonly x: number;
  readonly z: number;
  /** Altura sobre el suelo en (x, z) (m). */
  readonly y: number;
  readonly tipo: TipoHumo;
  readonly origen: string;
}

export interface ContenidoCelda {
  readonly elementos: readonly ElementoMundo[];
  readonly calles: readonly TramoCalle[];
  readonly plazas: readonly (Plaza & { readonly pueblo: string })[];
  readonly campos: readonly (Campo & { readonly pueblo: string })[];
  /** Humo de los datos (pueblos y lugares). Las chimeneas de las casas van aparte (`chimeneasDe`). */
  readonly humos: readonly HumoFijo[];
}

const LARGO_TROZO_CALLE = 4;

function clave(x: number, z: number): string {
  return claveCelda(celdaDe(x, z));
}

function centroZona(p: Plaza): P2 {
  return p.zona.forma === 'circulo' ? { x: p.zona.x, z: p.zona.z } : { x: p.zona.rect.x, z: p.zona.rect.z };
}

interface Extras {
  calles: TramoCalle[];
  plazas: (Plaza & { pueblo: string })[];
  campos: (Campo & { pueblo: string })[];
  humos: HumoFijo[];
}

let cacheExtras: Map<string, Extras> | null = null;

function extras(): Map<string, Extras> {
  if (cacheExtras) return cacheExtras;
  const m = new Map<string, Extras>();
  const de = (k: string): Extras => {
    let v = m.get(k);
    if (!v) m.set(k, (v = { calles: [], plazas: [], campos: [], humos: [] }));
    return v;
  };
  for (const p of PUEBLOS) {
    for (const c of p.calles) {
      const pts = c.linea.puntos;
      for (let s = 1; s < pts.length; s++) {
        const a = pts[s - 1]!;
        const b = pts[s]!;
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.max(1, Math.ceil(l / LARGO_TROZO_CALLE));
        for (let k = 0; k < n; k++) {
          const t0 = k / n;
          const t1 = (k + 1) / n;
          const ax = a.x + (b.x - a.x) * t0;
          const az = a.z + (b.z - a.z) * t0;
          const bx = a.x + (b.x - a.x) * t1;
          const bz = a.z + (b.z - a.z) * t1;
          de(clave((ax + bx) / 2, (az + bz) / 2)).calles.push({ ax, az, bx, bz, ancho: c.ancho, suelo: c.suelo });
        }
      }
    }
    for (const z of p.plazas) {
      const c = centroZona(z);
      de(clave(c.x, c.z)).plazas.push({ ...z, pueblo: p.id });
    }
    for (const c of p.campos) {
      const cx = c.poligono.reduce((s, q) => s + q.x, 0) / c.poligono.length;
      const cz = c.poligono.reduce((s, q) => s + q.z, 0) / c.poligono.length;
      de(clave(cx, cz)).campos.push({ ...c, pueblo: p.id });
    }
    for (const h of p.humo) {
      if (h.tipo === 'hoguera') continue;
      de(clave(h.x, h.z)).humos.push({ x: h.x, z: h.z, y: h.y, tipo: h.tipo === 'negro' ? 'granja' : 'chimenea', origen: p.id });
    }
  }
  for (const l of LUGARES) {
    for (const h of l.humo ?? []) {
      // Columna negra (torre quemada) como la de la granja; fumarolas y hogueras como humo suave.
      de(clave(h.x, h.z)).humos.push({ x: h.x, z: h.z, y: h.y, tipo: h.tipo === 'negro' ? 'granja' : 'chimenea', origen: `lugar:${l.id}` });
    }
  }
  cacheExtras = m;
  return m;
}

const VACIO = { calles: [], plazas: [], campos: [], humos: [] } as const;

export function contenidoDeCelda(i: number, j: number): ContenidoCelda {
  const x = extras().get(`${i},${j}`) ?? VACIO;
  return { elementos: elementosEnCelda(i, j), calles: x.calles, plazas: x.plazas, campos: x.campos, humos: x.humos };
}

/** Celdas que tienen algo de `pueblos` (para el banco y las pruebas). */
export function celdasConContenido(): string[] {
  const s = new Set<string>();
  for (const e of ELEMENTOS) s.add(clave(e.x, e.z));
  for (const k of extras().keys()) s.add(k);
  return [...s];
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Chimeneas con humo (pocas: ≤ 12 en Castelvar)
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

/** Chimeneas de casa con humo por pueblo, además del humo de los datos. */
export const CHIMENEAS_POR_PUEBLO: Readonly<Record<string, number>> = { castelvar: 10, robledo: 3 };

/**
 * Índices (en `p.edificios`) de las casas cuya chimenea echa humo: repartidas a lo largo de la lista (determinista).
 * Nunca la granja quemada (ya tiene su columna negra).
 */
export function chimeneasDe(p: PlanoPueblo): number[] {
  const n = CHIMENEAS_POR_PUEBLO[p.id] ?? 0;
  const casas = p.edificios.map((e, k) => ({ e, k })).filter((q) => q.e.casa && !q.e.quemada);
  if (n === 0 || casas.length === 0) return [];
  const out: number[] = [];
  const paso = casas.length / n;
  for (let i = 0; i < n && i < casas.length; i++) out.push(casas[Math.floor(i * paso + paso / 2)]!.k);
  return out;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Bases (altura de apoyo) y piezas de muralla
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

/** Cuánto se entierra la base para que ninguna esquina quede en el aire en pendiente. */
export const ENTERRAR = 0.15;

/** Altura de apoyo de un rectángulo girado: la mínima de las esquinas, los puntos medios y el centro. */
export function baseRect(x: number, z: number, rot: number, ancho: number, fondo: number, altura: Altura): number {
  let h = altura(x, z);
  for (const q of esquinas({ x, z, rot, ancho, fondo })) h = Math.min(h, altura(q.x, q.z));
  for (const q of esquinas({ x, z, rot, ancho: ancho * 0.5, fondo: fondo * 0.5 })) h = Math.min(h, altura(q.x, q.z));
  return h - ENTERRAR;
}

export function baseCirculo(x: number, z: number, r: number, altura: Altura): number {
  let h = altura(x, z);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    h = Math.min(h, altura(x + Math.cos(a) * r, z + Math.sin(a) * r));
  }
  return h - ENTERRAR;
}

/** Medidas de objetos [ancho X, fondo Z, alto] (MEDIDAS.txt de la tubería). */
export const MEDIDAS_OBJETO: Readonly<Record<IdObjeto, readonly [number, number, number]>> = {
  fuente: [8.2, 8.2, 6.3],
  pozo: [2.4, 2.0, 3.1],
  'puesto-mercado': [3.5, 1.2, 3.0],
  barril: [0.7, 0.7, 0.9],
  caja: [0.8, 0.9, 0.9],
  saco: [0.7, 0.5, 0.8],
  carro: [2.0, 4.0, 1.5],
  banco: [2.8, 0.5, 0.5],
  farol: [0.4, 1.4, 3.2],
  antorcha: [0.2, 0.4, 2.4],
  'estandarte-castelvar': [1.9, 0.3, 6.5],
  yunque: [0.9, 0.8, 1.1],
  valla: [2.1, 0.1, 0.8],
  'muro-piedra-seca': [2.0, 0.6, 1.0],
  hito: [0.6, 0.5, 1.1],
  cartel: [1.9, 1.5, 2.5],
  'puente-madera': [6.1, 2.9, 1.4],
  embarcadero: [3.1, 8.0, 1.4],
  'tablon-anuncios': [2.4, 0.9, 2.6],
  'rueda-molino': [1.9, 5.9, 5.9],
  'ruinas-arco': [6.7, 3.7, 6.9],
  'ruinas-muro': [6.0, 2.7, 2.9],
  tumba: [1.1, 2.3, 1.3],
  hoguera: [1.8, 1.8, 1.2],
};

/** Muralla del pueblo de origen de un elemento (Castelvar, Norhelm, Lunargenta, Grakhar). */
export function murallaDe(origen: string): Muralla | undefined {
  return PUEBLO_POR_ID[origen]?.muralla;
}

/** Escala (X, Y, Z) de las piezas de muralla según el tipo de muralla (el modelo es el de Castelvar). */
export function escalaMuralla(e: Extract<ElementoMundo, { clase: 'muralla' }>): [number, number, number] {
  const m = murallaDe(e.origen);
  if (e.pieza === 'tramo') {
    const g = m ? m.grueso / MURALLA.tramo.grueso : e.escala;
    const y = m ? m.alto / MURALLA.tramo.alto : e.escala;
    return [1, y, g];
  }
  if (e.pieza === 'torre') {
    if (!m) return [e.escala, e.escala, e.escala];
    const d = m.torres[0]?.diametro ?? MURALLA.torre.diametro;
    const s = d / MURALLA.torre.diametro;
    return [s, (m.torres[0]?.alto ?? MURALLA.torre.alto) / MURALLA.torre.alto, s];
  }
  // Puerta: el ancho y el hueco no cambian (por ahí pasa el camino); la altura sigue a la muralla con un mínimo.
  if (!m) return [e.escala, e.escala, e.escala];
  return [1, Math.max(0.75, (m.alto + 3) / MURALLA.puerta.alto), Math.max(0.5, m.grueso / 3)];
}

export interface PiezaTramo {
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  /** Escala X (la pieza mide 1 m): el tramo se reparte en piezas de ~1 m para no estirar la textura. */
  readonly escalaX: number;
}

/** Un tramo de muralla (cuerda de ~12 m) en piezas de ~1 m a lo largo de su X local. */
export function piezasTramo(e: Extract<ElementoMundo, { clase: 'muralla' }>): PiezaTramo[] {
  const n = Math.max(1, Math.round(e.largo));
  const paso = e.largo / n;
  const cx = Math.cos(e.rot);
  const sx = -Math.sin(e.rot);
  const out: PiezaTramo[] = [];
  for (let k = 0; k < n; k++) {
    const d = -e.largo / 2 + paso * (k + 0.5);
    out.push({ x: e.x + cx * d, z: e.z + sx * d, rot: e.rot, escalaX: paso * 1.02 });
  }
  return out;
}

/** Punto local (lx, lz) de una pieza con giro `rot` → mundo (convención de mundo.ts). */
export function aMundo(x: number, z: number, rot: number, lx: number, lz: number): P2 {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return { x: x + lx * c + lz * s, z: z - lx * s + lz * c };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Colisiones
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export type Colision =
  | { readonly tipo: 'caja'; readonly x: number; readonly y: number; readonly z: number; readonly mx: number; readonly my: number; readonly mz: number; readonly rot: number }
  | { readonly tipo: 'cilindro'; readonly x: number; readonly y: number; readonly z: number; readonly r: number; readonly mh: number };

const caja = (x: number, y: number, z: number, mx: number, my: number, mz: number, rot: number): Colision => ({ tipo: 'caja', x, y, z, mx, my, mz, rot });
const cilindro = (x: number, y: number, z: number, r: number, mh: number): Colision => ({ tipo: 'cilindro', x, y, z, r, mh });

/** Objetos que bloquean el paso (los pequeños —barriles, faroles, vallas, hitos— no llevan colisión). */
const OBJETOS_SOLIDOS: ReadonlySet<IdObjeto> = new Set<IdObjeto>(['puesto-mercado', 'carro', 'tablon-anuncios', 'yunque', 'ruinas-muro', 'tumba', 'muro-piedra-seca']);

/**
 * Colisiones de un elemento con su base ya calculada (`y0`, la misma que el dibujo). Grupos de física:
 * `pueblos:celda:i,j`.
 */
export function colisionesDe(e: ElementoMundo, y0: number): Colision[] {
  switch (e.clase) {
    case 'edificio': {
      const r = rectDeEdificio(e);
      const alto = EDIFICIOS[e.id].alto * e.escala;
      return [caja(e.x, y0 + alto / 2, e.z, r.ancho / 2, alto / 2, r.fondo / 2, e.rot)];
    }
    case 'muralla': {
      const [sx, sy, sz] = escalaMuralla(e);
      if (e.pieza === 'tramo') {
        const alto = MURALLA.tramo.alto * sy;
        const grueso = MURALLA.tramo.grueso * sz;
        return [caja(e.x, y0 + alto / 2, e.z, e.largo / 2, alto / 2, grueso / 2, e.rot)];
      }
      if (e.pieza === 'torre') {
        const r = (MURALLA.torre.diametro / 2) * sx;
        const alto = MURALLA.torre.alto * sy;
        return [cilindro(e.x, y0 + alto / 2, e.z, r, alto / 2)];
      }
      // Puerta: dos machones a los lados del hueco y el dintel por encima del arco; el paso queda libre.
      const H = MURALLA.puerta.alto * sy;
      const [huecoAncho, huecoAlto] = MURALLA.puerta.hueco;
      const medioAncho = (MURALLA.puerta.ancho / 2) * sx;
      const medioHueco = huecoAncho / 2;
      const mz = (MURALLA.puerta.fondo / 2) * sz;
      const machon = (medioAncho - medioHueco) / 2;
      const out: Colision[] = [];
      for (const s of [-1, 1]) {
        const p = aMundo(e.x, e.z, e.rot, s * (medioHueco + machon), 0);
        out.push(caja(p.x, y0 + H / 2, p.z, machon, H / 2, mz, e.rot));
      }
      const yDintel = huecoAlto * Math.max(1, sy);
      if (H > yDintel) out.push(caja(e.x, y0 + (yDintel + H) / 2, e.z, medioHueco, (H - yDintel) / 2, mz, e.rot));
      return out;
    }
    case 'arbol': {
      const r = NATURALEZA[e.id].tronco * e.escala;
      if (r <= 0) return [];
      const alto = Math.min(NATURALEZA[e.id].alto * e.escala, 6);
      return [cilindro(e.x, y0 + alto / 2, e.z, r, alto / 2)];
    }
    case 'objeto': {
      const [w, f, h] = MEDIDAS_OBJETO[e.id];
      const s = e.escala;
      if (e.id === 'fuente') return [cilindro(e.x, y0 + 0.6, e.z, 4.0 * s, 0.6), cilindro(e.x, y0 + 3, e.z, 0.9 * s, 3)];
      if (e.id === 'pozo') return [cilindro(e.x, y0 + 1.2, e.z, 1.1 * s, 1.2)];
      if (e.id === 'hoguera') return [cilindro(e.x, y0 + 0.3, e.z, 0.8 * s, 0.3)];
      if (e.id === 'ruinas-arco') {
        // Dos pilares: por el arco se pasa.
        return [-1, 1].map((k) => {
          const p = aMundo(e.x, e.z, e.rot, k * (w / 2 - 0.7) * s, 0);
          return caja(p.x, y0 + (h * s) / 2, p.z, 0.7 * s, (h * s) / 2, (f / 2) * s, e.rot);
        });
      }
      if (!OBJETOS_SOLIDOS.has(e.id)) return [];
      return [caja(e.x, y0 + (h * s) / 2, e.z, (w / 2) * s, (h * s) / 2, (f / 2) * s, e.rot)];
    }
    case 'puente': {
      const p = e.puente;
      if (p.tipo === 'vado') return [];
      // Tablero transitable: caja fina cuyo techo es el tablero.
      return [caja(p.x, p.altura - 0.25, p.z, p.ancho / 2, 0.25, p.largo / 2, p.rot)];
    }
  }
}

/** ¿El punto (x, y, z) cae dentro de la colisión? (pruebas: huecos de las puertas). */
export function dentroDe(c: Colision, x: number, y: number, z: number): boolean {
  if (c.tipo === 'cilindro') return Math.hypot(x - c.x, z - c.z) <= c.r && Math.abs(y - c.y) <= c.mh;
  const dx = x - c.x;
  const dz = z - c.z;
  const co = Math.cos(c.rot);
  const si = Math.sin(c.rot);
  // Inversa de aMundo: lx = dx·cos − dz·sin, lz = dx·sin + dz·cos.
  const lx = dx * co - dz * si;
  const lz = dx * si + dz * co;
  return Math.abs(lx) <= c.mx && Math.abs(lz) <= c.mz && Math.abs(y - c.y) <= c.my;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Hora → luces
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

const suave = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 de día, 1 de noche; se enciende entre las 18:00 y las 20:00 y se apaga entre las 5:30 y las 7:00. */
export function nocheDe(hora: number): number {
  const h = ((hora % 24) + 24) % 24;
  if (h >= 12) return suave(18, 20, h);
  return 1 - suave(5.5, 7, h);
}

/** Intensidad emisiva de ventanas y faroles: 0 de día, 2,6 de noche (≥ 1,5 entra en el bloom). */
export function brilloVentanas(hora: number): number {
  return 2.6 * nocheDe(hora);
}

/** Antorchas y fuegos: siempre arden; de noche más (2–4 entra en el bloom). */
export function brilloFuego(hora: number): number {
  return 0.6 + 3.2 * nocheDe(hora);
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Utilidades para el banco y las pruebas
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

/** Celdas (claves) que tocan un círculo. */
export function celdasAlrededor(x: number, z: number, radio: number): { i: number; j: number }[] {
  const out: { i: number; j: number }[] = [];
  const i0 = Math.floor((x - radio) / TAM_CELDA);
  const i1 = Math.floor((x + radio) / TAM_CELDA);
  const j0 = Math.floor((z - radio) / TAM_CELDA);
  const j1 = Math.floor((z + radio) / TAM_CELDA);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push({ i, j });
  return out;
}

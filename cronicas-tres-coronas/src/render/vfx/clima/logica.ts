// Lógica pura del clima (sin three, sin DOM, sin Math.random): qué clima toca en cada región y tramo de tiempo,
// fundidos entre climas, presupuesto de partículas por calidad y brillo por hora. La usa `clima.ts` y la prueban
// `tests/unit/clima.test.ts`.
//
// Probabilidades: docs/lore/01_MUNDO.md, «Clima por región».
import type { QualityLevel } from '../../../core/events';
import type { Clima } from '../../../core/mundo';
import { Rng, semillaDeTexto } from '../../../core/rng';

export type { Clima } from '../../../core/mundo';

export const CLIMAS: readonly Clima[] = ['despejado', 'nublado', 'lluvia', 'nieve', 'ceniza', 'niebla'];

export function esClima(x: string): x is Clima {
  return (CLIMAS as readonly string[]).includes(x);
}

/** Clima elegido con su intensidad (0–1). */
export interface EstadoClima {
  clima: Clima;
  intensidad: number;
}

/** Grupos de región con tabla de clima propia. */
export type GrupoClima = 'valle' | 'lago' | 'norte' | 'sylvaren' | 'marca';

interface Opcion {
  clima: Clima;
  intensidad: number;
  /** Probabilidad (0–1). La suma de opciones ≤ 1; el resto es el clima por defecto. */
  p: number;
  /** Solo en estas horas [desde, hasta) (p. ej. niebla matinal). */
  horas?: readonly [number, number];
}

interface TablaRegion {
  defecto: EstadoClima;
  /** Clima por defecto alternativo a ciertas horas (la neblina del lago al amanecer). */
  defectoHoras?: { horas: readonly [number, number]; estado: EstadoClima };
  opciones: readonly Opcion[];
}

/** Tabla de 01_MUNDO.md traducida a climas visibles. */
export const TABLA_CLIMA: Readonly<Record<GrupoClima, TablaRegion>> = {
  // Soleado, nubes altas · lluvia 20 %, niebla matinal 15 %
  valle: {
    defecto: { clima: 'despejado', intensidad: 0 },
    opciones: [
      { clima: 'lluvia', intensidad: 0.8, p: 0.2 },
      { clima: 'niebla', intensidad: 0.6, p: 0.15, horas: [5, 10] },
    ],
  },
  // Neblina al amanecer · lluvia 25 %
  lago: {
    defecto: { clima: 'despejado', intensidad: 0 },
    defectoHoras: { horas: [4, 9], estado: { clima: 'niebla', intensidad: 0.7 } },
    opciones: [{ clima: 'lluvia', intensidad: 0.8, p: 0.25 }],
  },
  // Nublado frío · nevada 45 %, ventisca 10 %
  norte: {
    defecto: { clima: 'nublado', intensidad: 0.5 },
    opciones: [
      { clima: 'nieve', intensidad: 0.7, p: 0.45 },
      { clima: 'nieve', intensidad: 1, p: 0.1 },
    ],
  },
  // Luz filtrada · lluvia fina 30 %
  sylvaren: {
    defecto: { clima: 'despejado', intensidad: 0 },
    opciones: [{ clima: 'lluvia', intensidad: 0.4, p: 0.3 }],
  },
  // Bruma de ceniza · lluvia de ceniza 40 %
  marca: {
    defecto: { clima: 'ceniza', intensidad: 0.35 },
    opciones: [{ clima: 'ceniza', intensidad: 1, p: 0.4 }],
  },
};

/** Traduce un id de región (o, si no se reconoce, el bioma) a su tabla de clima. */
export function grupoDeRegion(region: string, bioma = ''): GrupoClima {
  const r = region.toLowerCase();
  if (r.includes('norhelm') || r.includes('norte') || r.includes('escarcha') || r.includes('tundra')) return 'norte';
  if (r.includes('sylvaren') || r.includes('lunargenta')) return 'sylvaren';
  if (r.includes('marca') || r.includes('ceniza') || r.includes('grakhar') || r.includes('pico')) return 'marca';
  if (r.includes('lago') || r.includes('vadoclaro')) return 'lago';
  if (r.includes('valle') || r.includes('castelvar') || r.includes('robledo')) return 'valle';
  switch (bioma) {
    case 'nieve':
    case 'taiga':
      return 'norte';
    case 'ceniza':
      return 'marca';
    case 'bosqueAntiguo':
      return 'sylvaren';
    case 'orilla':
      return 'lago';
    default:
      return 'valle';
  }
}

/** Horas de juego que dura un tramo de clima (cada tramo se tira el dado otra vez). */
export const HORAS_POR_TRAMO = 3;

/** Tramo de clima para un día (desde 1) y hora (0–24). */
export function tramoDe(dia: number, hora: number): number {
  return Math.floor(((dia - 1) * 24 + hora) / HORAS_POR_TRAMO);
}

function enHoras(h: number, r: readonly [number, number]): boolean {
  return h >= r[0] && h < r[1];
}

/**
 * Decide el clima de una región en un tramo. Determinista: misma semilla + región + tramo = mismo clima, sin
 * depender del historial (volver a un sitio a la misma hora da el mismo tiempo). `hora` es la del inicio del tramo.
 */
export function decidirClima(semilla: number, grupo: GrupoClima, tramo: number, hora: number): EstadoClima {
  const tabla = TABLA_CLIMA[grupo];
  const rng = new Rng(semillaDeTexto(`${semilla}:${grupo}:${tramo}`));
  const tirada = rng.next();
  let acumulado = 0;
  for (const o of tabla.opciones) {
    if (o.horas && !enHoras(hora, o.horas)) continue;
    acumulado += o.p;
    if (tirada < acumulado) return { clima: o.clima, intensidad: o.intensidad };
  }
  if (tabla.defectoHoras && enHoras(hora, tabla.defectoHoras.horas)) return { ...tabla.defectoHoras.estado };
  return { ...tabla.defecto };
}

// ---------------------------------------------------------------- Fundidos

/** Climas con partículas propias alrededor de la cámara. */
export type CapaClima = 'lluvia' | 'nieve' | 'ceniza' | 'niebla';
export const CAPAS: readonly CapaClima[] = ['lluvia', 'nieve', 'ceniza', 'niebla'];

/** Segundos reales de un fundido completo (0 → 1). */
export const DURACION_FUNDIDO = 6;

/**
 * Peso actual de cada capa (0–1). Cada capa se mueve hacia su objetivo a velocidad constante: al cambiar de lluvia a
 * nieve, la lluvia amaina mientras la nieve empieza. Sin asignaciones por paso.
 */
export class Fundido {
  readonly actual: Record<CapaClima, number> = { lluvia: 0, nieve: 0, ceniza: 0, niebla: 0 };
  readonly objetivo: Record<CapaClima, number> = { lluvia: 0, nieve: 0, ceniza: 0, niebla: 0 };

  constructor(readonly duracion = DURACION_FUNDIDO) {}

  /** Fija el clima destino. `inmediato` salta sin fundido (arranque, teletransporte). */
  fijar(e: EstadoClima, inmediato = false): void {
    for (const c of CAPAS) this.objetivo[c] = 0;
    if (e.clima !== 'despejado' && e.clima !== 'nublado') this.objetivo[e.clima] = clamp01(e.intensidad);
    if (inmediato) for (const c of CAPAS) this.actual[c] = this.objetivo[c];
  }

  /** Avanza `dt` segundos. Devuelve true si algo cambió. */
  avanzar(dt: number): boolean {
    const paso = dt / Math.max(1e-3, this.duracion);
    let cambio = false;
    for (const c of CAPAS) {
      const a = this.actual[c];
      const o = this.objetivo[c];
      if (a === o) continue;
      this.actual[c] = a < o ? Math.min(o, a + paso) : Math.max(o, a - paso);
      cambio = true;
    }
    return cambio;
  }

  get estable(): boolean {
    return CAPAS.every((c) => this.actual[c] === this.objetivo[c]);
  }
}

// ---------------------------------------------------------------- Presupuesto

/** Tope de partículas visibles de todo el clima (calidad alta). */
export const PRESUPUESTO_TOTAL = 2000;

/** Factor de partículas por calidad. Baja ≤ la mitad de alta. */
export const FACTOR_CALIDAD: Readonly<Record<QualityLevel, number>> = { high: 1, med: 0.65, low: 0.4 };

/** Partículas máximas de cada efecto en calidad alta (a intensidad 1). */
export const MAX_PARTICULAS = {
  lluvia: 1500,
  nieve: 1100,
  ceniza: 800,
  brasas: 60,
  niebla: 14,
  chimenea: 36,
  granja: 130,
  hojas: 40,
  polen: 70,
  luciernagas: 45,
} as const;

export type EfectoClima = keyof typeof MAX_PARTICULAS;

/** Vida media (s) de cada efecto: con ella se calcula la tasa de emisión que da el número buscado. */
export const VIDA = {
  lluvia: 1.1,
  nieve: 7,
  ceniza: 7,
  brasas: 3,
  niebla: 14,
  chimenea: 9,
  granja: 13,
  hojas: 7,
  polen: 6,
  luciernagas: 5,
} as const satisfies Record<EfectoClima, number>;

/** Partículas objetivo de un efecto con un peso (intensidad × fundido) y una calidad. */
export function particulasObjetivo(efecto: EfectoClima, peso: number, calidad: QualityLevel): number {
  // La niebla son pocas tarjetas grandes: no se recorta tanto (se notaría a saltos).
  const f = efecto === 'niebla' ? Math.max(0.6, FACTOR_CALIDAD[calidad]) : FACTOR_CALIDAD[calidad];
  return MAX_PARTICULAS[efecto] * clamp01(peso) * f;
}

/** Tasa de emisión (partículas/s) para mantener `n` partículas vivas en régimen. */
export function tasaPara(efecto: EfectoClima, n: number): number {
  return n / VIDA[efecto];
}

/**
 * Factor común (≤ 1) para que la suma de demandas no pase del presupuesto de la calidad. Los emisores fijos y el
 * ambiente se respetan; lo que se recorta es el clima alrededor de la cámara.
 */
export function factorPresupuesto(demandaCamara: number, demandaFija: number, calidad: QualityLevel): number {
  const tope = PRESUPUESTO_TOTAL * FACTOR_CALIDAD[calidad];
  const libre = Math.max(0, tope - demandaFija);
  if (demandaCamara <= libre || demandaCamara <= 0) return 1;
  return libre / demandaCamara;
}

/** Peor caso de partículas en régimen con todo encendido (para pruebas y para el informe). */
export function peorCaso(calidad: QualityLevel, chimeneas = 2, granjas = 1, ambientes = 3): number {
  // Durante un fundido dos capas se solapan, pero sus pesos suman ≤ 1: el peor caso es la capa más grande.
  const camara = Math.max(
    particulasObjetivo('lluvia', 1, calidad),
    particulasObjetivo('nieve', 1, calidad),
    particulasObjetivo('ceniza', 1, calidad) + particulasObjetivo('brasas', 1, calidad),
  );
  const fija =
    chimeneas * particulasObjetivo('chimenea', 1, calidad) +
    granjas * particulasObjetivo('granja', 1, calidad) +
    ambientes * particulasObjetivo('polen', 1, calidad) +
    particulasObjetivo('niebla', 1, calidad);
  return Math.min(camara, Math.max(0, PRESUPUESTO_TOTAL * FACTOR_CALIDAD[calidad] - fija)) + fija;
}

// ---------------------------------------------------------------- Hora y luz

/** 0 de día, 1 de noche cerrada, con transición al atardecer (19–21 h) y al alba (5–7 h). */
export function nocheDe(hora: number): number {
  const h = ((hora % 24) + 24) % 24;
  if (h >= 21 || h < 5) return 1;
  if (h >= 7 && h < 19) return 0;
  if (h < 7) return 1 - suave((h - 5) / 2);
  return suave((h - 19) / 2);
}

/**
 * Brillo de las partículas no emisivas (lluvia, nieve, humo) según la hora: 1 de día, 0,15 de noche. Los colores
 * son lineales (la salida pasa a sRGB), por eso la noche baja tanto.
 */
export function brilloDe(hora: number): number {
  return 1 - 0.85 * nocheDe(hora);
}

/** Viento (m/s en X y Z) para un clima: la ventisca sopla fuerte. */
export function vientoDe(e: EstadoClima): { x: number; z: number } {
  switch (e.clima) {
    case 'nieve':
      return e.intensidad >= 0.95 ? { x: 5.5, z: 1.5 } : { x: 0.9, z: 0.3 };
    case 'lluvia':
      return { x: 1.2 * e.intensidad, z: 0.4 };
    case 'ceniza':
      return { x: 0.8, z: -0.4 };
    default:
      return { x: 0.6, z: 0.2 };
  }
}

/** Emisores fijos más lejos que esto se pausan y se ocultan. */
export const DISTANCIA_PAUSA = 300;

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function suave(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

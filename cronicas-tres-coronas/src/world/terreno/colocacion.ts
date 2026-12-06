// Colocación determinista de vegetación y rocas por celda (puro, sin three). Rejillas con jitter y semilla; nunca sobre
// caminos, explanadas, agua ni plantas de edificios. Las especies y densidades por bioma están en `MEZCLAS`.
import { NATURALEZA, type IdEspecie } from '../../core/catalogo-mundo';
import type { IdBioma } from '../../core/mundo';
import { distanciaAgua, elementosEnCelda, esZonaLibre } from '../../content/mundo';
import { alturaEnRejilla, biomaEnRejilla, normalYEnRejilla, type DatosCelda } from './celda';
import { hash3, suave, valor2 } from './ruido';
import { enPlanta, firme } from './zonas';

export interface Instancia {
  especie: IdEspecie;
  variante: number;
  x: number;
  y: number;
  z: number;
  rot: number;
  escala: number;
}

/** CapaVeg de colocación: rejilla con jitter, densidad máxima y margen a caminos/agua. */
export type CapaVeg = 'arboles' | 'medios' | 'pequenas';

interface DefCapa {
  /** Separación de la rejilla (m). */
  paso: number;
  /** Margen a caminos, explanadas y agua (m). */
  margen: number;
  /** Normal Y mínima (pendiente máxima). */
  nyMin: number;
}

const CAPAS: Record<CapaVeg, DefCapa> = {
  arboles: { paso: 7, margen: 3, nyMin: 0.8 },
  medios: { paso: 5, margen: 1.5, nyMin: 0.55 },
  pequenas: { paso: 2.5, margen: 0.7, nyMin: 0.72 },
};

/** Densidad (por hectárea) de cada especie por bioma y capa. */
export const MEZCLAS: Record<CapaVeg, Partial<Record<IdBioma, readonly (readonly [IdEspecie, number])[]>>> = {
  arboles: {
    prado: [['roble', 9]],
    bosque: [
      ['roble', 105],
      ['retorcido', 14],
    ],
    taiga: [
      ['pino', 95],
      ['roble', 5],
    ],
    nieve: [['pino-nevado', 45]],
    bosqueAntiguo: [
      ['arbol-palido', 10],
      ['retorcido', 20],
      ['roble', 26],
    ],
    ceniza: [['seco', 16]],
    orilla: [['roble', 3]],
    montana: [['pino', 7]],
  },
  medios: {
    prado: [
      ['arbusto', 38],
      ['roca', 5],
      ['roca-grande', 0.6],
    ],
    bosque: [
      ['arbusto', 60],
      ['roca', 7],
    ],
    taiga: [
      ['arbusto', 25],
      ['roca', 14],
      ['roca-grande', 2],
    ],
    nieve: [
      ['roca', 16],
      ['roca-grande', 3],
    ],
    bosqueAntiguo: [
      ['arbusto', 40],
      ['roca', 6],
      ['roca-grande', 1.5],
    ],
    ceniza: [
      ['roca', 28],
      ['roca-grande', 5],
    ],
    orilla: [
      ['arbusto', 14],
      ['roca', 4],
    ],
    montana: [
      ['roca', 20],
      ['roca-grande', 7],
    ],
  },
  pequenas: {
    prado: [
      ['flores', 110],
      ['piedras', 35],
    ],
    bosque: [
      ['helecho', 230],
      ['setas', 45],
      ['piedras', 20],
    ],
    taiga: [
      ['piedras', 45],
      ['helecho', 40],
    ],
    nieve: [['piedras', 35]],
    bosqueAntiguo: [
      ['helecho', 380],
      ['setas', 120],
      ['piedras', 20],
    ],
    ceniza: [['piedras', 100]],
    orilla: [
      ['junco', 260],
      ['piedras', 60],
    ],
    montana: [['piedras', 45]],
  },
};

/** Especies grandes: se ven también desde las celdas lejanas (LOD bajo o impostor). */
export function esGrande(e: IdEspecie): boolean {
  return NATURALEZA[e].alto >= 5;
}

/** Variantes que se usan de cada especie (las más baratas para plantas muy repetidas). */
export const VARIANTES_USADAS: Partial<Record<IdEspecie, readonly number[]>> = {
  flores: [0, 2, 3],
  hierba: [0, 1],
  setas: [0],
};

function variantesDe(e: IdEspecie): readonly number[] {
  return VARIANTES_USADAS[e] ?? Array.from({ length: NATURALEZA[e].variantes }, (_, k) => k);
}

const ID_ESPECIE: Record<string, number> = Object.fromEntries(Object.keys(NATURALEZA).map((k, i) => [k, i + 1]));

/** ¿Se puede poner algo en (x, z)? Caminos, explanadas de pueblos/lugares, agua y plantas de edificios. */
export function sitioLibre(x: number, z: number, margen: number): boolean {
  if (!esZonaLibre(x, z, margen)) return false;
  // Las calles de los pueblos (fuera de las explanadas) y las plazas no las cubre esZonaLibre.
  if (firme(x, z).exceso <= Math.min(margen, 3)) return false;
  return !enPlanta(x, z, margen);
}

export function colocarCapa(d: DatosCelda, capa: CapaVeg, semilla: number, out: Instancia[]): void {
  const def = CAPAS[capa];
  const mezclas = MEZCLAS[capa];
  const n = Math.round(d.tam / def.paso);
  const paso = d.tam / n;
  const area = (paso * paso) / 10000;
  const sc = capa === 'arboles' ? 1 : capa === 'medios' ? 2 : 3;
  for (let f = 0; f < n; f++)
    for (let c = 0; c < n; c++) {
      const gi = d.i * n + c;
      const gj = d.j * n + f;
      const x = d.x0 + (c + 0.15 + 0.7 * hash3(gi, gj, sc, semilla)) * paso;
      const z = d.z0 + (f + 0.15 + 0.7 * hash3(gi, gj, sc + 10, semilla)) * paso;
      const bioma = biomaEnRejilla(d, x, z);
      const lista = mezclas[bioma];
      if (!lista) continue;
      // Elige especie por densidad relativa; acepta con probabilidad = densidad · área de la celdilla.
      const r = hash3(gi, gj, sc + 20, semilla);
      let acum = 0;
      let elegida: IdEspecie | null = null;
      let dens = 0;
      let total = 0;
      for (const [, dd] of lista) total += dd;
      const pTotal = Math.min(1, total * area);
      if (r >= pTotal) continue;
      const rr = (r / pTotal) * total;
      for (const [e, dd] of lista) {
        acum += dd;
        if (rr < acum) {
          elegida = e;
          dens = dd;
          break;
        }
      }
      if (!elegida) continue;
      // Corros: el ruido lento agrupa (en el prado los robles salen en bosquecillos y sueltos).
      const id = ID_ESPECIE[elegida]!;
      const corro = valor2(x / (capa === 'pequenas' ? 13 : 38), z / (capa === 'pequenas' ? 13 : 38), semilla + id * 7);
      const umbral = bioma === 'prado' && capa === 'arboles' ? suave(0.35, 0.75, corro) * 1.6 : 0.35 + 1.1 * corro;
      if (hash3(gi, gj, sc + 30, semilla) > umbral) continue;
      void dens;
      // Exclusiones.
      if (normalYEnRejilla(d, x, z) < def.nyMin) continue;
      if (elegida === 'junco') {
        const da = distanciaAgua(x, z);
        if (da < -1.2 || da > 2.2) continue;
        if (firme(x, z).exceso < 1.5 || enPlanta(x, z, 1)) continue;
      } else if (!sitioLibre(x, z, def.margen)) continue;
      const vars = variantesDe(elegida);
      const variante = vars[Math.floor(hash3(gi, gj, sc + 40, semilla) * vars.length)]!;
      const grande = esGrande(elegida);
      const escala = grande
        ? 0.78 + 0.5 * hash3(gi, gj, sc + 50, semilla)
        : 0.7 + 0.65 * hash3(gi, gj, sc + 50, semilla);
      const hundir = grande ? 0.12 : elegida.startsWith('roca') ? 0.25 * escala : 0.02;
      out.push({
        especie: elegida,
        variante,
        x,
        y: alturaEnRejilla(d, x, z) - hundir,
        z,
        rot: hash3(gi, gj, sc + 60, semilla) * Math.PI * 2,
        escala,
      });
    }
}

/**
 * Vegetación de una celda. `grandes`: árboles y rocas grandes (todas las celdas). `pequenas`: arbustos, rocas, plantas
 * y flores (solo celdas con detalle). Incluye los árboles puestos a mano en los datos del mundo si `conElementos`.
 */
export function colocarVegetacion(
  d: DatosCelda,
  semilla: number,
  que: { grandes: boolean; pequenas: boolean; conElementos: boolean },
): Instancia[] {
  const out: Instancia[] = [];
  if (que.grandes) {
    colocarCapa(d, 'arboles', semilla, out);
    if (que.pequenas) colocarCapa(d, 'medios', semilla, out);
    else {
      // Lejos: solo las rocas grandes de la capa media.
      const tmp: Instancia[] = [];
      colocarCapa(d, 'medios', semilla, tmp);
      for (const t of tmp) if (esGrande(t.especie)) out.push(t);
    }
  }
  if (que.pequenas) colocarCapa(d, 'pequenas', semilla, out);
  if (que.conElementos) {
    for (const el of elementosEnCelda(d.i, d.j)) {
      if (el.clase !== 'arbol') continue;
      if (!que.pequenas && !esGrande(el.id)) continue;
      const vars = variantesDe(el.id);
      const variante = vars[Math.floor(hash3(Math.round(el.x), Math.round(el.z), 99, semilla) * vars.length)]!;
      out.push({
        especie: el.id,
        variante,
        x: el.x,
        y: alturaEnRejilla(d, el.x, el.z) - 0.1,
        z: el.z,
        rot: el.rot,
        escala: el.escala,
      });
    }
  }
  return out;
}

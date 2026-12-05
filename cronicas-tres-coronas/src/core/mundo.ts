// Contrato del mundo abierto (entrega 2). Lo escribe la sesión principal antes de repartir: terreno, pueblos, luz y
// clima solo se hablan a través de estos tipos y de los eventos del bus (core/events.ts).
//
// Convenciones: 1 unidad = 1 m; norte = −Z, este = +X; coordenadas del juego = prototipo × 4 (docs/ciudades/00_MAPA.md).
import type * as THREE from 'three';
import type { GameModule } from './modules';

/** Lado de una celda de streaming (m). */
export const TAM_CELDA = 128;

/** Zona caminable (00_MAPA.md). Fuera, montañas infranqueables y el Pico. */
export const LIMITES_MUNDO = { xMin: -1300, xMax: 1400, zMin: -1350, zMax: 1050 } as const;

/** Índices de celda: la celda (i, j) cubre x ∈ [i·128, (i+1)·128) y z ∈ [j·128, (j+1)·128). */
export interface IdCelda {
  i: number;
  j: number;
}

export function celdaDe(x: number, z: number): IdCelda {
  return { i: Math.floor(x / TAM_CELDA), j: Math.floor(z / TAM_CELDA) };
}

export function claveCelda(c: IdCelda): string {
  return `${c.i},${c.j}`;
}

/** Nivel de detalle de una celda: 3×3 alrededor del jugador con detalle, 5×5 con LOD bajo. */
export type NivelCelda = 'detalle' | 'lejos';

export type IdBioma =
  | 'prado' // Valle: hierba, robledales
  | 'bosque' // bosque mixto del Valle
  | 'taiga' // pinos, transición al norte
  | 'nieve' // Norhelm, Escarcha, tundra (desde Z −700)
  | 'bosqueAntiguo' // Sylvaren
  | 'ceniza' // Marca de Ceniza
  | 'orilla' // lago y río
  | 'montana'; // roca y laderas infranqueables

/** Clima visible en una región (lo decide `src/render/vfx/clima/` según región y hora). */
export type Clima = 'despejado' | 'nublado' | 'lluvia' | 'nieve' | 'ceniza' | 'niebla';

/** Consultas puras sobre el mundo (sin estado de carga): las puede usar cualquiera, también las pruebas. */
export interface ConsultaMundo {
  /** Altura del suelo visual en (x, z), con explanadas de pueblos y caminos ya aplicadas. */
  altura(x: number, z: number): number;
  bioma(x: number, z: number): IdBioma;
  /** Id de región de `src/content/mundo.ts` (p. ej. 'valle', 'norte', 'sylvaren', 'marca'). */
  region(x: number, z: number): string;
  /** Altura del agua si (x, z) está en el río o el lago; null si no hay agua. */
  agua(x: number, z: number): number | null;
}

/**
 * Algo que pone contenido por celda (pueblos, vegetación, lugares). El streaming le avisa al cargar y liberar; la
 * carga puede repartirse en varios fotogramas devolviendo una promesa.
 */
export interface ProveedorCelda {
  readonly id: string;
  cargar(celda: IdCelda, nivel: NivelCelda): void | Promise<void>;
  /** Cambio de nivel sin liberar (detalle ↔ lejos). */
  cambiarNivel?(celda: IdCelda, nivel: NivelCelda): void;
  liberar(celda: IdCelda): void;
}

/** Módulo del mundo con streaming (lo implementa `src/world/terreno/`). */
export interface MundoAbierto extends GameModule {
  readonly consulta: ConsultaMundo;
  /** Punto que sigue el streaming (el jugador). Se copia cada paso desde main. */
  readonly foco: THREE.Vector3;
  /** Registra un proveedor; recibe también las celdas ya cargadas. */
  registrar(p: ProveedorCelda): void;
  /** Celdas cargadas y su nivel. */
  readonly cargadas: ReadonlyMap<string, NivelCelda>;
  /** Fuerza la carga síncrona alrededor de un punto (teletransportes y arranque). */
  prepararEn(x: number, z: number): Promise<void>;
  /** Peor tiempo (ms) de trabajo de carga en un fotograma desde el último reinicio (autotest de tirones). */
  picoCargaMs(reiniciar?: boolean): number;
}

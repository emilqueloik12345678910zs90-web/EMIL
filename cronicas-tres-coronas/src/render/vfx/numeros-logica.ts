// Lógica pura de los números de daño flotantes: duración, subida, desvanecido y escala.
// Sin Three.js ni DOM (se prueba en node).
import type { TipoNumero } from './types';

export interface EstiloNumero {
  /** Color sRGB. */
  color: number;
  /** Altura en pantalla (fracción de media pantalla). */
  tamano: number;
  /** Segundos en pantalla. */
  vida: number;
  /** Metros que sube en toda su vida. */
  subida: number;
}

export const ESTILOS_NUMERO: Record<TipoNumero, EstiloNumero> = {
  dano: { color: 0xf6ecd6, tamano: 0.115, vida: 0.9, subida: 1.0 },
  critico: { color: 0xffb02e, tamano: 0.17, vida: 1.15, subida: 1.3 },
  recibido: { color: 0xff4a3a, tamano: 0.12, vida: 0.95, subida: 0.9 },
  curacion: { color: 0x7ee08a, tamano: 0.11, vida: 1.1, subida: 1.1 },
  bloqueo: { color: 0x8fc4ff, tamano: 0.1, vida: 0.85, subida: 0.7 },
  esquiva: { color: 0xd8dde8, tamano: 0.1, vida: 0.8, subida: 0.8 },
  xp: { color: 0xc7a2ff, tamano: 0.095, vida: 1.3, subida: 1.2 },
};

export interface EstadoNumero {
  alpha: number;
  /** Metros sobre el punto de origen. */
  altura: number;
  /** Multiplicador de tamaño (pequeño «pop» al nacer). */
  escala: number;
  caducado: boolean;
}

/** Calcula el aspecto de un número de `edad` segundos. Escribe en `out` (sin asignar memoria). */
export function estadoNumero(edad: number, estilo: EstiloNumero, out: EstadoNumero): EstadoNumero {
  const t = edad / estilo.vida;
  if (t >= 1 || edad < 0) {
    out.alpha = 0;
    out.altura = estilo.subida;
    out.escala = 1;
    out.caducado = edad >= 0;
    return out;
  }
  // Sube rápido y frena (ease-out), aguanta opaco y se desvanece en el último 35 %.
  const e = 1 - (1 - t) * (1 - t);
  out.altura = estilo.subida * e;
  out.alpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
  // «Pop»: nace al 140 % y vuelve al 100 % en 0,12 s.
  out.escala = edad < 0.12 ? 1.4 - (edad / 0.12) * 0.4 : 1;
  out.caducado = false;
  return out;
}

/** Texto que se pinta para un valor (los números se redondean; los textos pasan tal cual). */
export function textoNumero(valor: number | string, tipo: TipoNumero): string {
  if (typeof valor === 'string') return valor;
  const n = Math.round(valor);
  if (tipo === 'curacion') return `+${n}`;
  if (tipo === 'xp') return `+${n} XP`;
  return String(n);
}

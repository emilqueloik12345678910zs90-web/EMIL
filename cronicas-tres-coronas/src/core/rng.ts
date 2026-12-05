// Generador pseudoaleatorio con semilla (mulberry32). Toda la simulación usa esto, nunca Math.random.

export class Rng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  /** Número en [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entero en [1, caras] (como un dado). */
  dado(caras: number): number {
    return 1 + Math.floor(this.next() * caras);
  }

  /** Entero en [min, max]. */
  entero(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  elegir<T>(lista: readonly T[]): T {
    if (lista.length === 0) throw new Error('Rng.elegir: lista vacía');
    return lista[Math.floor(this.next() * lista.length)] as T;
  }

  get estado(): number {
    return this.s;
  }

  set estado(v: number) {
    this.s = v >>> 0;
  }
}

/** Semilla estable a partir de un texto (para generar vecinos, encargos… siempre iguales). */
export function semillaDeTexto(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

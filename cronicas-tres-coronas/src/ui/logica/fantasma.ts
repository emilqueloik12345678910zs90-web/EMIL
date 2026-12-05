// Barra «fantasma»: la porción perdida se queda visible un momento y luego se vacía con suavidad.
// Lógica pura (sin DOM): la usa bars.ts y la prueban los tests.

export const FANTASMA = {
  /** Segundos que la porción perdida se queda quieta antes de vaciarse. */
  retraso: 0.45,
  /** Fracción de barra por segundo a la que se vacía. */
  velocidad: 0.9,
} as const;

export class BarraFantasma {
  /** Valor real en [0,1]. */
  valor = 1;
  /** Valor fantasma en [0,1] (siempre ≥ valor). */
  fantasma = 1;
  private espera = 0;

  constructor(inicial = 1) {
    this.valor = this.fantasma = clamp01(inicial);
  }

  /** Pone valor y fantasma a la vez, sin tramo perdido (objetivo nuevo, reaparecer). */
  reiniciar(f: number): void {
    this.valor = this.fantasma = clamp01(f);
    this.espera = 0;
  }

  /** Nuevo valor real. Si baja, el fantasma se queda y arranca la espera; si sube, el fantasma lo sigue al instante. */
  fijar(f: number): void {
    const v = clamp01(f);
    if (v < this.valor) {
      // Un segundo golpe durante la espera la reinicia: el tramo perdido se acumula.
      this.espera = FANTASMA.retraso;
    }
    this.valor = v;
    if (this.fantasma < v) this.fantasma = v;
  }

  /** Avanza el tiempo. Devuelve true si el fantasma cambió (para no tocar el DOM sin necesidad). */
  paso(dt: number): boolean {
    if (this.fantasma <= this.valor) return false;
    if (this.espera > 0) {
      this.espera -= dt;
      return false;
    }
    this.fantasma = Math.max(this.valor, this.fantasma - FANTASMA.velocidad * dt);
    return true;
  }
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

// Bucle principal: la simulación avanza con paso fijo (determinista) y el render con el tiempo real.
// No depende del DOM: quien lo usa le pasa los tiempos (requestAnimationFrame en el navegador, a mano en pruebas).

export const SIM_DT = 1 / 30;
/** Máximo de pasos de simulación por fotograma: evita la «espiral de la muerte» si el móvil se atasca. */
export const MAX_STEPS = 5;
/** Escala del tiempo durante la pausa al golpear. */
export const PAUSA_ESCALA = 0.05;

export interface LoopCallbacks {
  /** Paso fijo de simulación (segundos). */
  step(dt: number): void;
  /** Render variable. `alpha` ∈ [0,1) sirve para interpolar entre los dos últimos pasos. */
  render(dt: number, alpha: number): void;
}

export class FixedLoop {
  private acc = 0;
  private last: number | null = null;
  steps = 0;
  droppedTime = 0;
  /** Escala del tiempo de juego (1 = normal). La pausa al golpear la baja a ~0 durante unas centésimas. */
  escala = 1;
  private pausaRestante = 0;

  constructor(private readonly cb: LoopCallbacks) {}

  /** Avanza el bucle hasta el instante `nowMs` (milisegundos). */
  tick(nowMs: number): void {
    if (this.last === null) {
      this.last = nowMs;
      this.cb.render(0, 0);
      return;
    }
    let frame = (nowMs - this.last) / 1000;
    this.last = nowMs;
    if (frame < 0) frame = 0;
    let escala = this.escala;
    if (this.pausaRestante > 0) {
      this.pausaRestante -= frame;
      escala = PAUSA_ESCALA;
    }
    frame *= escala;
    this.acc += frame;
    let n = 0;
    while (this.acc >= SIM_DT && n < MAX_STEPS) {
      this.cb.step(SIM_DT);
      this.acc -= SIM_DT;
      this.steps++;
      n++;
    }
    if (n === MAX_STEPS && this.acc >= SIM_DT) {
      // Tiramos el tiempo sobrante: el juego se ralentiza en vez de congelarse.
      this.droppedTime += this.acc;
      this.acc = 0;
    }
    this.cb.render(frame, this.acc / SIM_DT);
  }

  /** Pausa al golpear («hitstop»): el juego casi se congela `segundos` de tiempo real. No se acumula. */
  pausaGolpe(segundos: number): void {
    this.pausaRestante = Math.max(this.pausaRestante, segundos);
  }

  get enPausaGolpe(): boolean {
    return this.pausaRestante > 0;
  }

  reset(): void {
    this.acc = 0;
    this.last = null;
  }
}

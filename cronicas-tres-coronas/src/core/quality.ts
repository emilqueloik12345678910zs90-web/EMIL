// Gestor de calidad: low / med / high y escala dinámica de resolución por escalones.
// No toca Three.js: el renderer lee `ajustes` y `escala` y los aplica.

import type { EventBus, QualityLevel } from './events';

export interface QualitySettings {
  /** Límite del devicePixelRatio. */
  maxPixelRatio: number;
  sombras: boolean;
  tamanoSombra: number;
  bloom: boolean;
  tela: boolean;
  ragdollActivo: boolean;
  distanciaVision: number;
  antialias: boolean;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  low: {
    maxPixelRatio: 1.25,
    sombras: false,
    tamanoSombra: 512,
    bloom: false,
    tela: false,
    ragdollActivo: false,
    distanciaVision: 120,
    antialias: false,
  },
  med: {
    maxPixelRatio: 1.5,
    sombras: true,
    tamanoSombra: 1024,
    bloom: true,
    tela: false,
    ragdollActivo: true,
    distanciaVision: 220,
    antialias: false,
  },
  high: {
    maxPixelRatio: 2,
    sombras: true,
    tamanoSombra: 2048,
    bloom: true,
    tela: true,
    ragdollActivo: true,
    distanciaVision: 350,
    antialias: true,
  },
};

/** Escalones de resolución dinámica (de mayor a menor). Cambiar por escalones evita parpadeo. */
export const ESCALONES = [1, 0.9, 0.8, 0.7] as const;

export class QualityManager {
  nivel: QualityLevel;
  private escalon = 0;
  private acumulado = 0;
  private muestras = 0;
  /** Segundos que llevamos fuera de presupuesto (o holgados). */
  private tiempoMal = 0;
  private tiempoBien = 0;

  constructor(
    private readonly bus: EventBus,
    inicial: QualityLevel = 'med',
    /** FPS objetivo. */
    readonly objetivo = 30,
  ) {
    this.nivel = inicial;
  }

  get ajustes(): QualitySettings {
    return QUALITY_PRESETS[this.nivel];
  }

  /** Factor de resolución actual (0,7–1,0). */
  get escala(): number {
    return ESCALONES[this.escalon] ?? 1;
  }

  setNivel(n: QualityLevel): void {
    if (n === this.nivel) return;
    this.nivel = n;
    this.bus.emit('calidadCambiada', { nivel: n });
  }

  /**
   * Alimenta con la duración de cada fotograma (segundos). Si durante 3 s seguidos la media baja del objetivo,
   * baja un escalón; si durante 8 s va holgada (>1,3× objetivo), sube uno. Devuelve true si cambió la escala.
   */
  muestra(frameDt: number): boolean {
    this.acumulado += frameDt;
    this.muestras++;
    if (this.acumulado < 0.5) return false;
    const fps = this.muestras / this.acumulado;
    const ventana = this.acumulado;
    this.acumulado = 0;
    this.muestras = 0;
    if (fps < this.objetivo * 0.95) {
      this.tiempoMal += ventana;
      this.tiempoBien = 0;
    } else if (fps > this.objetivo * 1.3) {
      this.tiempoBien += ventana;
      this.tiempoMal = 0;
    } else {
      this.tiempoMal = 0;
      this.tiempoBien = 0;
    }
    if (this.tiempoMal >= 3 && this.escalon < ESCALONES.length - 1) {
      this.escalon++;
      this.tiempoMal = 0;
      return true;
    }
    if (this.tiempoBien >= 8 && this.escalon > 0) {
      this.escalon--;
      this.tiempoBien = 0;
      return true;
    }
    return false;
  }

  /** Pixel ratio efectivo para un devicePixelRatio dado. */
  pixelRatio(devicePixelRatio: number): number {
    return Math.min(devicePixelRatio, this.ajustes.maxPixelRatio) * this.escala;
  }
}

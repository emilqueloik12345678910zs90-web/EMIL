// Reloj del mundo. 1 día de juego = `minutosRealesPorDia` minutos reales.

import type { EventBus } from './events';

export class GameClock {
  /** Horas totales transcurridas desde el día 1 a las 00:00. */
  private horas: number;
  private ultimaHoraEntera: number;
  minutosRealesPorDia: number;
  pausado = false;

  constructor(
    private readonly bus: EventBus,
    opts: { horaInicial?: number; minutosRealesPorDia?: number } = {},
  ) {
    this.horas = opts.horaInicial ?? 8;
    this.minutosRealesPorDia = opts.minutosRealesPorDia ?? 48;
    this.ultimaHoraEntera = Math.floor(this.horas);
  }

  /** Avanza el reloj `dt` segundos reales. */
  update(dt: number): void {
    if (this.pausado) return;
    const horasPorSegundo = 24 / (this.minutosRealesPorDia * 60);
    this.horas += dt * horasPorSegundo;
    this.comprobarCambio();
  }

  /** Hora del día en [0, 24). */
  get hora(): number {
    return this.horas % 24;
  }

  /** Día actual, empezando en 1. */
  get dia(): number {
    return Math.floor(this.horas / 24) + 1;
  }

  /** Fracción del día en [0,1): 0 = medianoche, 0,5 = mediodía. */
  get fraccion(): number {
    return this.hora / 24;
  }

  /** Salta a una hora concreta (del día actual, o del siguiente si ya pasó). */
  setHora(h: number): void {
    const base = Math.floor(this.horas / 24) * 24;
    let destino = base + (((h % 24) + 24) % 24);
    if (destino < this.horas) destino += 24;
    this.horas = destino;
    this.comprobarCambio();
  }

  /** Avanza un número de horas (descansar, esperar). */
  avanzar(horas: number): void {
    this.horas += Math.max(0, horas);
    this.comprobarCambio();
  }

  texto(): string {
    const h = Math.floor(this.hora);
    const m = Math.floor((this.hora - h) * 60);
    return `Día ${this.dia} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  toJSON(): { horas: number } {
    return { horas: this.horas };
  }

  private comprobarCambio(): void {
    const entera = Math.floor(this.horas);
    if (entera !== this.ultimaHoraEntera) {
      this.ultimaHoraEntera = entera;
      this.bus.emit('horaCambiada', { hora: entera % 24, dia: Math.floor(entera / 24) + 1 });
    }
  }
}

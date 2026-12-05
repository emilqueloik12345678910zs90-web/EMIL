// Registro de módulos del motor. Cada módulo tiene ciclo de vida init → update(dt) → dispose.
// Los módulos se ejecutan en el orden en que se registran.

import type { EventBus } from './events';
import type { GameClock } from './time';
import type { Rng } from './rng';

/** Servicios compartidos que el motor entrega a cada módulo. */
export interface Services {
  bus: EventBus;
  clock: GameClock;
  rng: Rng;
}

export interface GameModule {
  /** Identificador corto (se usa en ?systems=). */
  readonly id: string;
  /** Si es true, se carga siempre aunque ?systems= no lo nombre. */
  readonly esencial?: boolean;
  init(s: Services): void | Promise<void>;
  /** Paso fijo de simulación. */
  update?(dt: number): void;
  /** Una vez por fotograma, tras la simulación. `alpha` para interpolar. */
  render?(dt: number, alpha: number): void;
  dispose?(): void;
}

export class ModuleRegistry {
  private readonly lista: GameModule[] = [];
  private readonly activos: GameModule[] = [];

  constructor(private readonly filtro: Set<string> | null = null) {}

  register(m: GameModule): this {
    if (this.lista.some((x) => x.id === m.id)) throw new Error(`Módulo duplicado: ${m.id}`);
    this.lista.push(m);
    return this;
  }

  estaHabilitado(id: string): boolean {
    const m = this.lista.find((x) => x.id === id);
    if (!m) return false;
    return !this.filtro || this.filtro.has(id) || m.esencial === true;
  }

  async initAll(s: Services): Promise<void> {
    for (const m of this.lista) {
      if (!this.estaHabilitado(m.id)) continue;
      await m.init(s);
      this.activos.push(m);
    }
  }

  update(dt: number): void {
    for (const m of this.activos) m.update?.(dt);
  }

  render(dt: number, alpha: number): void {
    for (const m of this.activos) m.render?.(dt, alpha);
  }

  disposeAll(): void {
    for (const m of [...this.activos].reverse()) m.dispose?.();
    this.activos.length = 0;
  }

  get ids(): string[] {
    return this.activos.map((m) => m.id);
  }
}

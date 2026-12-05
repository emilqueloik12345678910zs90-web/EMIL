// Entrada unificada: joystick táctil (mitad izquierda), arrastre para girar la cámara (mitad derecha),
// teclado WASD/flechas y ratón en escritorio. Los demás módulos solo leen `estado`.

export interface EstadoEntrada {
  /** Movimiento deseado en [-1,1]: x = derecha, y = adelante. */
  mover: { x: number; y: number };
  /** Giro de cámara acumulado desde la última lectura (radianes). */
  giro: { yaw: number; pitch: number };
  correr: boolean;
}

/** Acciones de combate. Se «pulsan» (botón táctil o tecla) y el combate las consume una vez. */
export type Accion = 'atacar' | 'esquivar' | 'habilidad' | 'fijar' | 'pocion';

/** Teclas de escritorio: J atacar, K habilidad, L/Espacio esquivar, Tab fijar, H poción (Mayús = correr). */
const TECLAS_ACCION: Record<string, Accion> = {
  KeyJ: 'atacar',
  KeyK: 'habilidad',
  KeyL: 'esquivar',
  Space: 'esquivar',
  Tab: 'fijar',
  KeyH: 'pocion',
};

/** Una pulsación caduca si nadie la consume en este tiempo (evita golpes «fantasma» tardíos). */
const CADUCIDAD_ACCION = 0.35;

const RADIO_JOYSTICK = 56;
const SENSIBILIDAD_TACTIL = 0.0065;
const SENSIBILIDAD_RATON = 0.004;

export class Entrada {
  readonly estado: EstadoEntrada = { mover: { x: 0, y: 0 }, giro: { yaw: 0, pitch: 0 }, correr: false };
  /** Movimiento forzado (bots, autotests, ?demo=1). Si no es null, sustituye a la entrada real. */
  forzado: { x: number; y: number } | null = null;

  private teclas = new Set<string>();
  /** Edad (s) de cada acción pulsada y aún sin consumir. */
  private readonly pendientes = new Map<Accion, number>();
  private readonly salidaGiro = { yaw: 0, pitch: 0 };
  private joy = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private mira = { id: -1, x: 0, y: 0 };
  private raton = { activo: false, x: 0, y: 0 };
  private base: HTMLDivElement;
  private palanca: HTMLDivElement;
  private quitar: (() => void)[] = [];

  constructor(private readonly zona: HTMLElement) {
    this.base = document.createElement('div');
    this.base.className = 'joy-base';
    this.palanca = document.createElement('div');
    this.palanca.className = 'joy-palanca';
    this.base.appendChild(this.palanca);
    zona.appendChild(this.base);
    this.mostrarJoystick(false);

    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, ev: K, f: (e: HTMLElementEventMap[K]) => void): void => {
      el.addEventListener(ev, f as EventListener, { passive: false });
      this.quitar.push(() => el.removeEventListener(ev, f as EventListener));
    };
    on(zona, 'touchstart', (e) => this.touchStart(e));
    on(zona, 'touchmove', (e) => this.touchMove(e));
    on(zona, 'touchend', (e) => this.touchEnd(e));
    on(zona, 'touchcancel', (e) => this.touchEnd(e));
    on(window, 'keydown', (e) => {
      this.teclas.add(e.code);
      const accion = TECLAS_ACCION[e.code];
      if (accion && !e.repeat) {
        if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
        this.pulsar(accion);
      }
    });
    on(window, 'keyup', (e) => {
      this.teclas.delete(e.code);
    });
    on(zona, 'mousedown', (e) => {
      this.raton = { activo: true, x: e.clientX, y: e.clientY };
    });
    on(window, 'mouseup', () => {
      this.raton.activo = false;
    });
    on(window, 'mousemove', (e) => {
      if (!this.raton.activo) return;
      this.estado.giro.yaw -= (e.clientX - this.raton.x) * SENSIBILIDAD_RATON;
      this.estado.giro.pitch += (e.clientY - this.raton.y) * SENSIBILIDAD_RATON;
      this.raton.x = e.clientX;
      this.raton.y = e.clientY;
    });
    on(window, 'blur', () => this.teclas.clear());
  }

  /** Registra una acción (botón táctil, tecla, autotest). */
  pulsar(accion: Accion): void {
    this.pendientes.set(accion, 0);
  }

  /** Devuelve true (una sola vez) si la acción está pulsada y sin consumir. */
  consumir(accion: Accion): boolean {
    return this.pendientes.delete(accion);
  }

  /** ¿Hay una acción pendiente, sin consumirla? (para encadenar combos). */
  pendiente(accion: Accion): boolean {
    return this.pendientes.has(accion);
  }

  /** Actualiza `estado.mover` y caduca acciones viejas. Llamar una vez por paso de simulación. */
  actualizar(dt = 1 / 30): void {
    for (const [a, edad] of this.pendientes) {
      if (edad + dt > CADUCIDAD_ACCION) this.pendientes.delete(a);
      else this.pendientes.set(a, edad + dt);
    }
    const m = this.estado.mover;
    if (this.forzado) {
      m.x = this.forzado.x;
      m.y = this.forzado.y;
      return;
    }
    let x = (this.teclas.has('KeyD') || this.teclas.has('ArrowRight') ? 1 : 0) - (this.teclas.has('KeyA') || this.teclas.has('ArrowLeft') ? 1 : 0);
    let y = (this.teclas.has('KeyW') || this.teclas.has('ArrowUp') ? 1 : 0) - (this.teclas.has('KeyS') || this.teclas.has('ArrowDown') ? 1 : 0);
    if (this.joy.id !== -1) {
      x = this.joy.x;
      y = this.joy.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    m.x = x;
    m.y = y;
    this.estado.correr = this.teclas.has('ShiftLeft') || (this.joy.id !== -1 && len > 0.92);
  }

  /** Devuelve y pone a cero el giro de cámara acumulado. */
  consumirGiro(): { readonly yaw: number; readonly pitch: number } {
    this.salidaGiro.yaw = this.estado.giro.yaw;
    this.salidaGiro.pitch = this.estado.giro.pitch;
    this.estado.giro.yaw = 0;
    this.estado.giro.pitch = 0;
    return this.salidaGiro;
  }

  dispose(): void {
    for (const f of this.quitar) f();
    this.base.remove();
  }

  private touchStart(e: TouchEvent): void {
    e.preventDefault();
    const ancho = this.zona.clientWidth;
    for (const t of Array.from(e.changedTouches)) {
      if (t.clientX < ancho * 0.45 && this.joy.id === -1) {
        this.joy = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 };
        this.base.style.left = `${t.clientX}px`;
        this.base.style.top = `${t.clientY}px`;
        this.palanca.style.transform = 'translate(-50%, -50%)';
        this.mostrarJoystick(true);
      } else if (this.mira.id === -1) {
        this.mira = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }
  }

  private touchMove(e: TouchEvent): void {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.joy.id) {
        let dx = t.clientX - this.joy.ox;
        let dy = t.clientY - this.joy.oy;
        const d = Math.hypot(dx, dy);
        if (d > RADIO_JOYSTICK) {
          dx = (dx / d) * RADIO_JOYSTICK;
          dy = (dy / d) * RADIO_JOYSTICK;
        }
        this.joy.x = dx / RADIO_JOYSTICK;
        this.joy.y = -dy / RADIO_JOYSTICK;
        // Zona muerta pequeña para que el pulgar en reposo no mueva al personaje.
        if (Math.hypot(this.joy.x, this.joy.y) < 0.12) this.joy.x = this.joy.y = 0;
        this.palanca.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (t.identifier === this.mira.id) {
        this.estado.giro.yaw -= (t.clientX - this.mira.x) * SENSIBILIDAD_TACTIL;
        this.estado.giro.pitch += (t.clientY - this.mira.y) * SENSIBILIDAD_TACTIL;
        this.mira.x = t.clientX;
        this.mira.y = t.clientY;
      }
    }
  }

  private touchEnd(e: TouchEvent): void {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.joy.id) {
        this.joy = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
        this.mostrarJoystick(false);
      }
      if (t.identifier === this.mira.id) this.mira.id = -1;
    }
  }

  private mostrarJoystick(v: boolean): void {
    this.base.classList.toggle('visible', v);
  }
}

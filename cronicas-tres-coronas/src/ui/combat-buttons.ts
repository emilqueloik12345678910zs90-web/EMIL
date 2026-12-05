// Botones táctiles de combate para el pulgar derecho, en abanico abajo a la derecha:
// Atacar (grande), Esquivar, Habilidad (nombre + coste + recarga), Fijar y Poción (con contador).
// Más un botón discreto «Cambiar héroe» arriba (solo para pruebas).
//
// Los toques en los botones NO llegan a Entrada (joystick ni arrastre de cámara): pointerdown con
// preventDefault + stopPropagation, y además se corta touchstart/mousedown en el contenedor, porque Entrada
// escucha touchstart en la zona raíz y los eventos táctiles son independientes de los de puntero.
import './sensacion.css';
import type { GameModule, Services } from '../core/modules';
import type { Sfx } from '../audio/types';
import type { Accion, Entrada } from './input';

export interface OpcionesBotones {
  /** Para el «clic» de los botones secundarios (opcional). */
  sfx?: Sfx;
  /** Botón de pruebas para cambiar de héroe (también se puede asignar después en `alCambiarHeroe`). */
  alCambiarHeroe?: () => void;
  /** Muestra el botón de pruebas «Héroe» (en el juego solo con ?debug=1). Por defecto true. */
  mostrarHeroe?: boolean;
  /** Vibración breve al tocar (si el navegador la permite). Por defecto true. */
  vibrar?: boolean;
}

export interface BotonesCombate extends GameModule {
  /** Habilidad de clase: nombre corto, coste de maná, si hay maná suficiente y recarga 0–1 (0 = lista). */
  habilidad(nombre: string, coste: number, disponible: boolean, enfriamiento0a1: number): void;
  /** Pociones que quedan. */
  pociones(n: number): void;
  /** Callback del botón «Cambiar héroe» (se puede asignar después de crear). */
  alCambiarHeroe: (() => void) | null;
  /** Muestra u oculta todos los botones (diálogos, pantalla de muerte). */
  visible(v: boolean): void;
  readonly elemento: HTMLElement;
}

// ---- Iconos (SVG en línea, trazos en currentColor) ----
const ICONO_ESPADA = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M36 6 L42 6 L42 12 L20 34 L14 28 Z" fill="currentColor" opacity=".9"/><path d="M12 26 L22 36 M10 34 L14 38 M8 40 L12 36" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M38 9 L18 29" stroke="#fff6dc" stroke-width="1.4" opacity=".7"/></svg>`;
const ICONO_ESQUIVA = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 30 C16 14 30 10 40 16" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M34 10 L41 16 L33 21" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 38 H22 M14 32 H24" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity=".6"/></svg>`;
const ICONO_FIJAR = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="11" stroke="currentColor" stroke-width="3" fill="none"/><circle cx="24" cy="24" r="3" fill="currentColor"/><path d="M24 4 V12 M24 36 V44 M4 24 H12 M36 24 H44" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
const ICONO_POCION = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M19 6 H29 M20 6 V16 L11 31 A9 9 0 0 0 19 44 H29 A9 9 0 0 0 37 31 L28 16 V6" stroke="currentColor" stroke-width="2.8" fill="none" stroke-linejoin="round"/><path d="M14 30 H34 L36 34 A7 7 0 0 1 29 41 H19 A7 7 0 0 1 12 34 Z" fill="#c8323a"/><circle cx="21" cy="34" r="2" fill="#ffb0a8" opacity=".8"/></svg>`;
const ICONO_HEROE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 H17 L13 5 M20 15 H7 L11 19" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function crearBotonesCombate(raiz: HTMLElement, entrada: Entrada, opciones: OpcionesBotones = {}): BotonesCombate {
  const el = document.createElement('div');
  el.className = 'botones-combate';
  el.innerHTML = `
    <button class="bc bc-atacar" data-accion="atacar" aria-label="Atacar">${ICONO_ESPADA}</button>
    <button class="bc bc-esquivar" data-accion="esquivar" aria-label="Esquivar">${ICONO_ESQUIVA}</button>
    <button class="bc bc-habilidad" data-accion="habilidad" aria-label="Habilidad">
      <span class="bc-recarga"></span>
      <span class="bc-nombre">Habilidad</span>
      <span class="bc-coste" title="Coste de maná">0</span>
    </button>
    <button class="bc bc-fijar" data-accion="fijar" aria-label="Fijar objetivo">${ICONO_FIJAR}</button>
    <button class="bc bc-pocion" data-accion="pocion" aria-label="Poción">${ICONO_POCION}<span class="bc-contador">0</span></button>`;
  const heroeBtn = document.createElement('button');
  heroeBtn.className = 'bc-heroe';
  heroeBtn.setAttribute('aria-label', 'Cambiar héroe (pruebas)');
  heroeBtn.innerHTML = `<span>${ICONO_HEROE}Héroe</span>`;

  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const habBtn = q<HTMLButtonElement>('.bc-habilidad');
  const habNombre = q('.bc-nombre');
  const habCoste = q('.bc-coste');
  const habRecarga = q('.bc-recarga');
  const fijarBtn = q<HTMLButtonElement>('.bc-fijar');
  const pocionBtn = q<HTMLButtonElement>('.bc-pocion');
  const contador = q('.bc-contador');
  const quitar: (() => void)[] = [];
  const vibrar = opciones.vibrar !== false && typeof navigator !== 'undefined' && 'vibrate' in navigator;

  // Caché para no tocar el DOM si nada cambió (se llama cada fotograma desde combate).
  let habNombreCache = '';
  let habCosteCache = -1;
  let habDisponibleCache: boolean | null = null;
  let recargaCache = -1;
  let pocionesCache = -1;

  const escuchar = <K extends keyof HTMLElementEventMap>(
    obj: HTMLElement,
    ev: K,
    f: (e: HTMLElementEventMap[K]) => void,
    passive = false,
  ): void => {
    obj.addEventListener(ev, f as EventListener, { passive });
    quitar.push(() => obj.removeEventListener(ev, f as EventListener));
  };

  /** Corta touchstart/mousedown para que Entrada (joystick/cámara) no los vea. */
  const aislar = (obj: HTMLElement): void => {
    const cortar = (e: Event): void => {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
    };
    escuchar(obj, 'touchstart', cortar);
    escuchar(obj, 'touchmove', cortar);
    escuchar(obj, 'mousedown', cortar);
  };

  const pulsado = (b: HTMLElement): void => {
    b.classList.add('pulsado');
    // Reinicia la animación del destello aunque se toque muy seguido.
    b.classList.remove('destello');
    void b.offsetWidth;
    b.classList.add('destello');
  };
  const soltado = (b: HTMLElement): void => b.classList.remove('pulsado');

  const botones: BotonesCombate = {
    id: 'botones',
    elemento: el,
    alCambiarHeroe: opciones.alCambiarHeroe ?? null,
    init(s: Services) {
      raiz.appendChild(el);
      if (opciones.mostrarHeroe !== false) raiz.appendChild(heroeBtn);
      aislar(el);
      aislar(heroeBtn);
      for (const b of el.querySelectorAll<HTMLButtonElement>('.bc')) {
        const accion = b.dataset.accion as Accion;
        escuchar(b, 'pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            b.setPointerCapture(e.pointerId);
          } catch {
            // Sin captura (puntero sintético): no pasa nada.
          }
          pulsado(b);
          entrada.pulsar(accion);
          if (vibrar) navigator.vibrate(accion === 'atacar' ? 8 : 12);
          if (accion === 'fijar' || accion === 'pocion') opciones.sfx?.tocar('boton');
        });
        escuchar(b, 'pointerup', () => soltado(b));
        escuchar(b, 'pointercancel', () => soltado(b));
        escuchar(b, 'lostpointercapture', () => soltado(b));
        escuchar(b, 'contextmenu', (e) => e.preventDefault());
      }
      escuchar(heroeBtn, 'pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        pulsado(heroeBtn);
        opciones.sfx?.tocar('boton');
        botones.alCambiarHeroe?.();
      });
      escuchar(heroeBtn, 'pointerup', () => soltado(heroeBtn));
      quitar.push(
        s.bus.on('objetivoFijado', ({ id }) => fijarBtn.classList.toggle('activo', id !== null)),
        s.bus.on('jugadorMuerto', () => botones.visible(false)),
        s.bus.on('jugadorReaparecio', () => botones.visible(true)),
      );
    },
    habilidad(nombre, coste, disponible, enfriamiento0a1) {
      // Sin construir cadenas cada fotograma: solo se escribe el DOM si algo cambió.
      if (nombre !== habNombreCache || coste !== habCosteCache) {
        habNombreCache = nombre;
        habCosteCache = coste;
        habNombre.textContent = nombre;
        habCoste.textContent = String(coste);
        habBtn.setAttribute('aria-label', `${nombre} (${coste} de maná)`);
      }
      if (disponible !== habDisponibleCache) {
        habDisponibleCache = disponible;
        habBtn.classList.toggle('apagado', !disponible);
      }
      // Redondeo a 2 % para no reescribir el estilo cada fotograma.
      const r = Math.round(Math.min(1, Math.max(0, enfriamiento0a1)) * 50) / 50;
      if (r !== recargaCache) {
        recargaCache = r;
        habRecarga.style.setProperty('--recarga', String(r));
        habBtn.classList.toggle('recargando', r > 0);
      }
    },
    pociones(n) {
      if (n === pocionesCache) return;
      pocionesCache = n;
      contador.textContent = String(n);
      pocionBtn.classList.toggle('apagado', n <= 0);
    },
    visible(v) {
      el.classList.toggle('oculto', !v);
    },
    dispose() {
      for (const f of quitar) f();
      el.remove();
      heroeBtn.remove();
    },
  };
  return botones;
}

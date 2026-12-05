// HUD mínimo de la entrega 0: reloj, objetivo de misión, botón de pantalla completa y de depuración.
import type { GameModule, Services } from '../core/modules';

export interface Hud extends GameModule {
  objetivo(texto: string): void;
  /** Se llama al pulsar el botón de depuración. */
  alDepurar: (() => void) | null;
}

export function crearHud(raiz: HTMLElement): Hud {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML = `
    <div class="hud-reloj placa" data-id="reloj">Día 1 · 08:00</div>
    <div class="hud-objetivo placa" data-id="objetivo"></div>
    <div class="hud-botones">
      <button class="boton-icono" data-id="pantalla" aria-label="Pantalla completa">⛶</button>
      <button class="boton-icono" data-id="debug" aria-label="Rendimiento">F3</button>
    </div>
    <div class="hud-titulo">Crónicas de las Tres Coronas · Entrega 0</div>`;
  const q = <T extends HTMLElement>(id: string): T => el.querySelector(`[data-id="${id}"]`) as T;
  const reloj = q('reloj');
  const objetivo = q('objetivo');
  let s: Services;
  let ultimoMinuto = -1;

  const hud: Hud = {
    id: 'ui',
    alDepurar: null,
    init(serv) {
      s = serv;
      raiz.appendChild(el);
      q('pantalla').addEventListener('click', () => void pantallaCompleta());
      q('debug').addEventListener('click', () => hud.alDepurar?.());
      // Evita que los toques en botones lleguen al joystick.
      for (const b of el.querySelectorAll('button')) b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    },
    render() {
      const m = Math.floor(s.clock.hora * 60);
      if (m !== ultimoMinuto) {
        ultimoMinuto = m;
        reloj.textContent = s.clock.texto();
      }
    },
    objetivo(texto) {
      objetivo.textContent = texto;
      objetivo.style.display = texto ? '' : 'none';
    },
    dispose() {
      el.remove();
    },
  };
  return hud;
}

async function pantallaCompleta(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape');
  } catch {
    // Algunos navegadores no dejan bloquear la orientación: no pasa nada, el aviso de girar sigue ahí.
  }
}

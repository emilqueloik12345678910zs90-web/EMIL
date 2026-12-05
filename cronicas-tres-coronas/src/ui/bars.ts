// Barras del jugador y avisos de combate (módulo 'barras'):
// - vida / maná / aguante arriba a la izquierda, con la porción perdida «fantasma» que se vacía con retraso;
// - nivel y barra fina de experiencia;
// - destello rojo en el borde al recibir daño y viñeta roja con vida < 25 %;
// - avisos flotantes en cola («¡Nivel 3!», «Armas cortas 12»);
// - barra de vida del objetivo fijado arriba al centro;
// - pantalla de muerte («Has caído» + «Volver a levantarse»).
// Todo el movimiento de las barras es transform: scaleX (solo composición, sin recalcular la maquetación).
import './sensacion.css';
import { POR_ID } from '../content';
import { PROGRESION_VISIBLE } from '../content/feel';
import type { GameModule, Services } from '../core/modules';
import { BarraFantasma } from './logica/fantasma';
import { ColaAvisos } from './logica/cola-avisos';

export interface OpcionesBarras {
  nivelInicial?: number;
}

export interface Barras extends GameModule {
  /** Barra del objetivo fijado (null = ocultar). */
  objetivo(nombre: string | null, vida: number, vidaMax: number): void;
  /** Se llama al pulsar «Volver a levantarse». */
  alReaparecer: (() => void) | null;
  /** Aviso suelto en la cola (misiones, botín…). */
  avisar(texto: string, detalle?: string): void;
  readonly elemento: HTMLElement;
}

interface BarraDom {
  relleno: HTMLElement;
  fantasma: HTMLElement | null;
  texto: HTMLElement | null;
  logica: BarraFantasma;
  /** Últimos valores escritos (evita tocar el DOM si no cambian). */
  escritoRelleno: number;
  escritoFantasma: number;
}

const VIDA_CRITICA = 0.25;

export function crearBarras(raiz: HTMLElement, opciones: OpcionesBarras = {}): Barras {
  const el = document.createElement('div');
  el.className = 'sensacion-capa';
  el.innerHTML = `
    <div class="pantalla-dano" data-id="dano"></div>
    <div class="vineta-critica" data-id="vineta"></div>
    <div class="barras">
      <div class="barras-nivel" data-id="nivel" aria-label="Nivel"><span>1</span></div>
      <div class="barras-pila">
        <div class="barra barra-vida" data-id="vida"><div class="barra-fantasma"></div><div class="barra-relleno"></div><span class="barra-texto"></span></div>
        <div class="barra barra-mana" data-id="mana"><div class="barra-fantasma"></div><div class="barra-relleno"></div></div>
        <div class="barra barra-aguante" data-id="aguante"><div class="barra-relleno"></div></div>
        <div class="barra barra-xp" data-id="xp"><div class="barra-relleno"></div></div>
      </div>
    </div>
    <div class="objetivo-fijado placa" data-id="objetivo">
      <div class="objetivo-nombre"></div>
      <div class="barra barra-enemigo"><div class="barra-fantasma"></div><div class="barra-relleno"></div></div>
    </div>
    <div class="aviso-flotante" data-id="aviso"><div class="aviso-titulo"></div><div class="aviso-detalle"></div></div>
    <div class="pantalla-muerte" data-id="muerte">
      <div class="muerte-caja">
        <div class="muerte-titulo">Has caído</div>
        <div class="muerte-texto">La sombra no se lleva a los que aún tienen camino.</div>
        <button class="muerte-boton">Volver a levantarse</button>
      </div>
    </div>`;
  const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const porId = <T extends HTMLElement>(id: string): T => q<T>(`[data-id="${id}"]`);

  const crearBarra = (cont: HTMLElement): BarraDom => ({
    relleno: cont.querySelector('.barra-relleno') as HTMLElement,
    fantasma: cont.querySelector('.barra-fantasma'),
    texto: cont.querySelector('.barra-texto'),
    logica: new BarraFantasma(1),
    escritoRelleno: -1,
    escritoFantasma: -1,
  });
  const vida = crearBarra(porId('vida'));
  const mana = crearBarra(porId('mana'));
  const aguante = crearBarra(porId('aguante'));
  const xp = crearBarra(porId('xp'));
  const objetivoEl = porId('objetivo');
  const enemigo = crearBarra(q('.barra-enemigo'));
  const objetivoNombre = q('.objetivo-nombre');
  const nivelEl = q('.barras-nivel span');
  const danoEl = porId('dano');
  const vinetaEl = porId('vineta');
  const avisoEl = porId('aviso');
  const avisoTitulo = q('.aviso-titulo');
  const avisoDetalle = q('.aviso-detalle');
  const muerteEl = porId('muerte');
  const muerteBoton = q<HTMLButtonElement>('.muerte-boton');

  const conFantasma: readonly BarraDom[] = [vida, mana, enemigo];
  const nombresHabilidad = POR_ID.habilidad;
  const cola = new ColaAvisos(PROGRESION_VISIBLE.avisoHabilidad);
  const quitar: (() => void)[] = [];
  let nombreObjetivo: string | null = null;
  let vidaTexto = '';
  let critica = false;

  const pintar = (b: BarraDom): void => {
    const r = Math.round(b.logica.valor * 1000) / 1000;
    if (r !== b.escritoRelleno) {
      b.escritoRelleno = r;
      b.relleno.style.transform = `scaleX(${r})`;
    }
    if (b.fantasma) {
      const f = Math.round(b.logica.fantasma * 1000) / 1000;
      if (f !== b.escritoFantasma) {
        b.escritoFantasma = f;
        b.fantasma.style.transform = `scaleX(${f})`;
      }
    }
  };

  const reiniciarAnimacion = (e: HTMLElement, clase: string): void => {
    e.classList.remove(clase);
    void e.offsetWidth;
    e.classList.add(clase);
  };

  const barras: Barras = {
    id: 'barras',
    elemento: el,
    alReaparecer: null,
    init(s: Services) {
      raiz.appendChild(el);
      nivelEl.textContent = String(opciones.nivelInicial ?? 1);
      avisoEl.style.setProperty('--duracion-aviso', `${PROGRESION_VISIBLE.avisoHabilidad}s`);
      for (const b of [vida, mana, aguante, xp, enemigo]) pintar(b);
      xp.logica.fijar(0);
      xp.logica.fantasma = 0;
      pintar(xp);
      // El botón de la pantalla de muerte no debe mover la cámara ni el joystick.
      for (const ev of ['touchstart', 'mousedown'] as const) {
        const f = (e: Event): void => e.stopPropagation();
        muerteEl.addEventListener(ev, f, { passive: true });
        quitar.push(() => muerteEl.removeEventListener(ev, f));
      }
      const alPulsar = (e: PointerEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        barras.alReaparecer?.();
      };
      muerteBoton.addEventListener('pointerdown', alPulsar);
      quitar.push(() => muerteBoton.removeEventListener('pointerdown', alPulsar));

      const bus = s.bus;
      quitar.push(
        bus.on('recursosJugador', (r) => {
          vida.logica.fijar(r.vidaMax > 0 ? r.vida / r.vidaMax : 0);
          mana.logica.fijar(r.manaMax > 0 ? r.mana / r.manaMax : 0);
          aguante.logica.fijar(r.aguanteMax > 0 ? r.aguante / r.aguanteMax : 0);
          const t = `${Math.max(0, Math.ceil(r.vida))} / ${Math.round(r.vidaMax)}`;
          if (t !== vidaTexto && vida.texto) {
            vidaTexto = t;
            vida.texto.textContent = t;
          }
          const c = r.vida > 0 && vida.logica.valor < VIDA_CRITICA;
          if (c !== critica) {
            critica = c;
            vinetaEl.classList.toggle('activa', c);
          }
          pintar(vida);
          pintar(mana);
          pintar(aguante);
        }),
        bus.on('golpeConectado', (g) => {
          if (!g.alJugador || g.tipo !== 'golpe') return;
          danoEl.style.setProperty('--intensidad', g.critico ? '1' : '0.7');
          reiniciarAnimacion(danoEl, 'activa');
        }),
        bus.on('xpGanada', (x) => {
          xp.logica.fijar(x.siguiente > 0 ? x.total / x.siguiente : 0);
          xp.logica.fantasma = xp.logica.valor;
          pintar(xp);
        }),
        bus.on('nivelSubido', ({ nivel, puntos }) => {
          nivelEl.textContent = String(nivel);
          reiniciarAnimacion(porId('nivel'), 'brilla');
          cola.encolar({
            texto: `¡Nivel ${nivel}!`,
            tipo: 'nivel',
            detalle: puntos > 0 ? `${puntos} ${puntos === 1 ? 'punto' : 'puntos'} de atributo por repartir` : undefined,
          });
        }),
        bus.on('habilidadMejorada', ({ habilidad, rango }) => {
          const nombre = nombresHabilidad.get(habilidad)?.nombre ?? habilidad;
          cola.encolar({ texto: `${nombre} ${rango}`, tipo: 'habilidad' });
        }),
        bus.on('jugadorMuerto', () => {
          muerteEl.classList.add('visible');
          vinetaEl.classList.remove('activa');
          critica = false;
          barras.objetivo(null, 0, 1);
        }),
        bus.on('jugadorReaparecio', () => {
          muerteEl.classList.remove('visible');
        }),
      );
    },
    render(dt) {
      for (let i = 0; i < conFantasma.length; i++) {
        const b = conFantasma[i]!;
        if (b.logica.paso(dt)) pintar(b);
      }
      const nuevo = cola.paso(dt);
      if (nuevo) {
        avisoTitulo.textContent = nuevo.texto;
        avisoDetalle.textContent = nuevo.detalle ?? '';
        avisoEl.dataset.tipo = nuevo.tipo;
        reiniciarAnimacion(avisoEl, 'activo');
      } else if (!cola.actual && avisoEl.classList.contains('activo')) {
        avisoEl.classList.remove('activo');
      }
    },
    objetivo(nombre, v, vMax) {
      if (nombre === null) {
        if (nombreObjetivo !== null) {
          nombreObjetivo = null;
          objetivoEl.classList.remove('visible');
        }
        return;
      }
      if (nombre !== nombreObjetivo) {
        // Objetivo nuevo: la barra arranca sin fantasma.
        nombreObjetivo = nombre;
        objetivoNombre.textContent = nombre;
        objetivoEl.classList.add('visible');
        enemigo.logica.reiniciar(vMax > 0 ? v / vMax : 0);
      } else {
        enemigo.logica.fijar(vMax > 0 ? v / vMax : 0);
      }
      pintar(enemigo);
    },
    avisar(texto, detalle) {
      cola.encolar({ texto, tipo: 'info', detalle });
    },
    dispose() {
      for (const f of quitar) f();
      el.remove();
    },
  };
  return barras;
}

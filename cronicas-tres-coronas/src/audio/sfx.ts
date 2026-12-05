// Sonido de combate sintetizado con Web Audio (módulo 'sfx'): ruido filtrado + osciladores + envolventes.
// Sin archivos. Un solo buffer de ruido (creado una vez). Cadena maestra: volumen → compresor/limitador → salida.
// El AudioContext se crea con el primer toque o tecla (el navegador no deja sonar antes).
import type { Services } from '../core/modules';
import type { Sfx, Sonido } from './types';

/** Máximo de voces simultáneas: más allá se descartan (un enjambre de golpes no debe saturar). */
const MAX_VOCES = 24;
/** Separación mínima entre dos sonidos iguales (s): evita que se amontonen pasos o chispazos. */
const SEPARACION_MINIMA = 0.035;

export interface SfxModulo extends Sfx {
  /** true cuando el contexto ya está desbloqueado y sonando. */
  readonly listo: boolean;
}

type Ctx = AudioContext;

export function crearSfx(): SfxModulo {
  let ctx: Ctx | null = null;
  let maestro: GainNode | null = null;
  let ruido: AudioBuffer | null = null;
  let voces = 0;
  let volumen = 0.8;
  let silencio = false;
  const ultimo = new Map<Sonido, number>();
  const quitar: (() => void)[] = [];

  const aplicarVolumen = (): void => {
    if (maestro && ctx) maestro.gain.setTargetAtTime(silencio ? 0 : volumen, ctx.currentTime, 0.02);
  };

  function desbloquear(): void {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' });
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 6;
      comp.ratio.value = 12;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      maestro = ctx.createGain();
      maestro.gain.value = silencio ? 0 : volumen;
      maestro.connect(comp);
      comp.connect(ctx.destination);
      // Un segundo de ruido blanco, reutilizado por todos los sonidos (se lee desde puntos al azar).
      ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  }

  // ---- Piezas de síntesis ----
  /** Envolvente percusiva: sube en `ataque` s hasta `pico` y cae exponencialmente en `caida` s. */
  function env(g: GainNode, t: number, pico: number, ataque: number, caida: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
  }

  function terminar(n: AudioScheduledSourceNode, fin: number): void {
    voces++;
    n.onended = () => {
      voces--;
    };
    n.stop(fin);
  }

  /** Ráfaga de ruido filtrado. `f1` permite barrer el filtro (whoosh). */
  function ruidoFiltrado(
    t: number,
    o: { tipo: BiquadFilterType; f0: number; f1?: number; q?: number; pico: number; ataque: number; caida: number; destino?: AudioNode },
  ): void {
    if (!ctx || !ruido || !maestro) return;
    const src = ctx.createBufferSource();
    src.buffer = ruido;
    const filtro = ctx.createBiquadFilter();
    filtro.type = o.tipo;
    filtro.Q.value = o.q ?? 0.8;
    filtro.frequency.setValueAtTime(o.f0, t);
    if (o.f1 !== undefined) filtro.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.ataque + o.caida);
    const g = ctx.createGain();
    env(g, t, o.pico, o.ataque, o.caida);
    src.connect(filtro).connect(g).connect(o.destino ?? maestro);
    const dur = o.ataque + o.caida + 0.02;
    src.start(t, Math.random() * (ruido.duration - dur - 0.01), dur);
    terminar(src, t + dur);
  }

  /** Oscilador con barrido de frecuencia y envolvente. */
  function tono(
    t: number,
    o: { forma: OscillatorType; f0: number; f1?: number; pico: number; ataque: number; caida: number; lp?: number },
  ): void {
    if (!ctx || !maestro) return;
    const osc = ctx.createOscillator();
    osc.type = o.forma;
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.ataque + o.caida);
    const g = ctx.createGain();
    env(g, t, o.pico, o.ataque, o.caida);
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      osc.connect(f).connect(g).connect(maestro);
    } else {
      osc.connect(g).connect(maestro);
    }
    osc.start(t);
    terminar(osc, t + o.ataque + o.caida + 0.03);
  }

  // ---- Recetas (r = multiplicador de tono con variación aleatoria; v = volumen) ----
  const recetas: Record<Sonido, (t: number, r: number, v: number) => void> = {
    tajo: (t, r, v) => {
      ruidoFiltrado(t, { tipo: 'bandpass', f0: 500 * r, f1: 2600 * r, q: 1.3, pico: 0.5 * v, ataque: 0.05, caida: 0.16 });
    },
    golpe: (t, r, v) => {
      tono(t, { forma: 'sine', f0: 140 * r, f1: 48, pico: 0.9 * v, ataque: 0.004, caida: 0.16 });
      ruidoFiltrado(t, { tipo: 'lowpass', f0: 1900 * r, q: 0.7, pico: 0.55 * v, ataque: 0.002, caida: 0.07 });
      ruidoFiltrado(t + 0.012, { tipo: 'bandpass', f0: 3200 * r, q: 2, pico: 0.25 * v, ataque: 0.001, caida: 0.035 });
    },
    critico: (t, r, v) => {
      recetas.golpe(t, r * 0.9, v * 1.1);
      tono(t, { forma: 'sine', f0: 70 * r, f1: 35, pico: 0.8 * v, ataque: 0.004, caida: 0.3 });
      tono(t + 0.01, { forma: 'triangle', f0: 1320 * r, pico: 0.18 * v, ataque: 0.002, caida: 0.32 });
      tono(t + 0.01, { forma: 'triangle', f0: 1980 * r, pico: 0.1 * v, ataque: 0.002, caida: 0.25 });
    },
    bloqueo: (t, r, v) => {
      // Parciales inarmónicos: «clang» metálico.
      for (const [f, p, c] of [
        [523, 0.22, 0.45],
        [1307, 0.16, 0.35],
        [2091, 0.12, 0.28],
        [3203, 0.08, 0.2],
      ] as const) {
        tono(t, { forma: 'triangle', f0: f * r, pico: p * v, ataque: 0.001, caida: c });
      }
      ruidoFiltrado(t, { tipo: 'highpass', f0: 2500, q: 0.7, pico: 0.35 * v, ataque: 0.001, caida: 0.04 });
    },
    esquiva: (t, r, v) => {
      ruidoFiltrado(t, { tipo: 'bandpass', f0: 1400 * r, f1: 350 * r, q: 1.1, pico: 0.42 * v, ataque: 0.06, caida: 0.2 });
    },
    paso: (t, r, v) => {
      ruidoFiltrado(t, { tipo: 'lowpass', f0: 420 * r, q: 0.6, pico: 0.22 * v, ataque: 0.004, caida: 0.07 });
    },
    recibido: (t, r, v) => {
      tono(t, { forma: 'sine', f0: 100 * r, f1: 38, pico: 1.0 * v, ataque: 0.003, caida: 0.22 });
      ruidoFiltrado(t, { tipo: 'lowpass', f0: 1000 * r, q: 0.9, pico: 0.6 * v, ataque: 0.002, caida: 0.12 });
      tono(t + 0.01, { forma: 'sawtooth', f0: 210 * r, f1: 120 * r, pico: 0.12 * v, ataque: 0.01, caida: 0.16, lp: 900 });
    },
    muerteEnemigo: (t, r, v) => {
      // Huesos que caen: chasquidos secos irregulares y un golpe sordo al final.
      let dt = 0;
      for (let i = 0; i < 6; i++) {
        dt += 0.035 + Math.random() * 0.06;
        ruidoFiltrado(t + dt, { tipo: 'bandpass', f0: (1700 + Math.random() * 1800) * r, q: 4, pico: (0.35 - i * 0.03) * v, ataque: 0.001, caida: 0.03 });
      }
      tono(t + dt + 0.03, { forma: 'sine', f0: 90 * r, f1: 45, pico: 0.5 * v, ataque: 0.004, caida: 0.18 });
    },
    muerteJugador: (t, r, v) => {
      tono(t, { forma: 'sawtooth', f0: 220 * r, f1: 55 * r, pico: 0.3 * v, ataque: 0.02, caida: 1.3, lp: 600 });
      tono(t, { forma: 'sine', f0: 55 * r, f1: 40, pico: 0.6 * v, ataque: 0.05, caida: 1.6 });
      ruidoFiltrado(t, { tipo: 'lowpass', f0: 600, f1: 80, q: 0.7, pico: 0.4 * v, ataque: 0.01, caida: 0.9 });
    },
    aviso: (t, r, v) => {
      // Tensión breve: dos sierras desafinadas que se abren.
      tono(t, { forma: 'sawtooth', f0: 220 * r, f1: 330 * r, pico: 0.14 * v, ataque: 0.06, caida: 0.24, lp: 1400 });
      tono(t, { forma: 'sawtooth', f0: 233 * r, f1: 349 * r, pico: 0.14 * v, ataque: 0.06, caida: 0.24, lp: 1400 });
    },
    fuego: (t, r, v) => {
      ruidoFiltrado(t, { tipo: 'lowpass', f0: 300 * r, f1: 1600 * r, q: 1.5, pico: 0.55 * v, ataque: 0.12, caida: 0.38 });
      tono(t, { forma: 'sine', f0: 80 * r, f1: 50, pico: 0.4 * v, ataque: 0.05, caida: 0.45 });
      for (let i = 0; i < 4; i++) {
        ruidoFiltrado(t + 0.05 + Math.random() * 0.35, { tipo: 'highpass', f0: 3000, q: 1, pico: 0.12 * v, ataque: 0.001, caida: 0.02 });
      }
    },
    flecha: (t, r, v) => {
      tono(t, { forma: 'sine', f0: 900 * r, f1: 260 * r, pico: 0.25 * v, ataque: 0.003, caida: 0.08 });
      ruidoFiltrado(t + 0.01, { tipo: 'bandpass', f0: 3200 * r, f1: 1800 * r, q: 2.5, pico: 0.28 * v, ataque: 0.02, caida: 0.12 });
    },
    curacion: (t, r, v) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tono(t + i * 0.07, { forma: 'sine', f0: f * r, pico: 0.16 * v, ataque: 0.04, caida: 0.6 });
      });
    },
    subirNivel: (t, r, v) => {
      // Arpegio ascendente y acorde final.
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => {
        tono(t + i * 0.085, { forma: 'triangle', f0: f * r, pico: 0.26 * v, ataque: 0.008, caida: 0.32 });
      });
      for (const f of [523.25, 659.25, 783.99]) {
        tono(t + 0.45, { forma: 'triangle', f0: f * r, pico: 0.16 * v, ataque: 0.02, caida: 0.9 });
        tono(t + 0.45, { forma: 'sine', f0: f * 2 * r, pico: 0.05 * v, ataque: 0.02, caida: 0.7 });
      }
    },
    habilidadMejorada: (t, r, v) => {
      tono(t, { forma: 'sine', f0: 392 * r, pico: 0.22 * v, ataque: 0.005, caida: 0.35 });
      tono(t, { forma: 'sine', f0: 392 * 2.76 * r, pico: 0.06 * v, ataque: 0.005, caida: 0.2 });
      tono(t + 0.1, { forma: 'sine', f0: 587.33 * r, pico: 0.24 * v, ataque: 0.005, caida: 0.5 });
      tono(t + 0.1, { forma: 'sine', f0: 587.33 * 2.76 * r, pico: 0.06 * v, ataque: 0.005, caida: 0.3 });
    },
    pocion: (t, r, v) => {
      for (let i = 0; i < 3; i++) {
        tono(t + i * 0.09, { forma: 'sine', f0: (260 + i * 40) * r, f1: (620 + i * 60) * r, pico: 0.22 * v, ataque: 0.005, caida: 0.07 });
      }
      recetas.curacion(t + 0.25, r, v * 0.6);
    },
    boton: (t, r, v) => {
      tono(t, { forma: 'sine', f0: 1250 * r, f1: 900 * r, pico: 0.1 * v, ataque: 0.002, caida: 0.035 });
    },
  };

  const sfx: SfxModulo = {
    id: 'sfx',
    get listo() {
      return ctx !== null && ctx.state === 'running';
    },
    get volumen() {
      return volumen;
    },
    set volumen(v: number) {
      volumen = Math.min(1, Math.max(0, v));
      aplicarVolumen();
    },
    get silencio() {
      return silencio;
    },
    set silencio(s: boolean) {
      silencio = s;
      aplicarVolumen();
    },
    init(s: Services) {
      const alGesto = (): void => desbloquear();
      for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) {
        window.addEventListener(ev, alGesto, { capture: true, passive: true });
        quitar.push(() => window.removeEventListener(ev, alGesto, { capture: true }));
      }
      const bus = s.bus;
      quitar.push(
        bus.on('golpeConectado', (g) => {
          if (g.tipo === 'esquiva') sfx.tocar('esquiva', { volumen: 0.7 });
          else if (g.tipo === 'bloqueo') sfx.tocar('bloqueo');
          else if (g.alJugador) sfx.tocar('recibido');
          else sfx.tocar(g.critico ? 'critico' : 'golpe');
        }),
        bus.on('esquivaIniciada', () => sfx.tocar('esquiva')),
        bus.on('avisoAtaque', () => sfx.tocar('aviso', { volumen: 0.8 })),
        bus.on('nivelSubido', () => sfx.tocar('subirNivel')),
        bus.on('habilidadMejorada', () => sfx.tocar('habilidadMejorada', { volumen: 0.8 })),
        bus.on('jugadorMuerto', () => sfx.tocar('muerteJugador')),
        bus.on('enemigoMuerto', () => sfx.tocar('muerteEnemigo')),
      );
    },
    tocar(sonido, opciones) {
      if (!ctx || ctx.state !== 'running' || silencio) return;
      if (voces >= MAX_VOCES) return;
      const ahora = ctx.currentTime;
      const prev = ultimo.get(sonido);
      if (prev !== undefined && ahora - prev < SEPARACION_MINIMA) return;
      ultimo.set(sonido, ahora);
      // Variación de tono ±4 % para que los golpes repetidos no suenen a máquina.
      const r = (opciones?.tono ?? 1) * (1 + (Math.random() - 0.5) * 0.08);
      const v = opciones?.volumen ?? 1;
      recetas[sonido](ahora + 0.005, r, v);
    },
    dispose() {
      for (const f of quitar) f();
      void ctx?.close();
      ctx = null;
      maestro = null;
      ruido = null;
    },
  };
  return sfx;
}

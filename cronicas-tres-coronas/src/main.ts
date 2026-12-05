// Punto de entrada. Monta los servicios del motor, registra los módulos y arranca el bucle.
import './ui/styles.css';
import { INTRO, POR_ID } from './content';
import { EventBus } from './core/events';
import { FixedLoop } from './core/loop';
import { ModuleRegistry, type Services } from './core/modules';
import { parseParams } from './core/params';
import { QualityManager } from './core/quality';
import { Rng } from './core/rng';
import { GameClock } from './core/time';
import { crearJugador } from './actors/player-capsule';
import { instalarDbg } from './debug/dbg';
import { crearPanelRendimiento } from './debug/perf-panel';
import { autotestArranque } from './debug/autotests/arranque';
import { crearCamara } from './render/camera';
import { crearRender } from './render/renderer';
import { crearCielo } from './render/sky';
import { MotorMisiones } from './sim/quests';
import { crearPersonaje } from './sim/state';
import { restaurar } from './sim/stats';
import { crearHud } from './ui/hud';
import { Entrada } from './ui/input';
import { crearTerreno } from './world/test-terrain';

async function arrancar(): Promise<void> {
  const params = parseParams(location.search);
  const raiz = document.getElementById('juego')!;
  const canvas = document.getElementById('lienzo') as HTMLCanvasElement;

  // ---- Servicios ----
  const bus = new EventBus();
  const clock = new GameClock(bus, { horaInicial: INTRO.hora + 0.75 });
  const rng = new Rng(params.seed);
  const s: Services = { bus, clock, rng };
  const quality = new QualityManager(bus, params.quality ?? 'med');

  // Estado de juego en simulación pura (aún sin interfaz de diálogo: la usan __dbg y las pruebas).
  const personaje = crearPersonaje('Viajero', 'humano', 'guerrero', 'soldado');
  restaurar(personaje);
  const misiones = new MotorMisiones(personaje, rng, bus);
  misiones.conectar(bus);

  // ---- Módulos (el orden importa: simulación y render se ejecutan en este orden) ----
  const reg = new ModuleRegistry(params.systems);
  const render = crearRender(canvas, quality);
  const entrada = new Entrada(raiz);
  const cielo = crearCielo(render.scene, quality);
  const mundo = crearTerreno(render.scene);
  const jugador = crearJugador(render.scene, entrada);
  const camara = crearCamara(jugador, entrada);
  const hud = crearHud(raiz);
  const perf = crearPanelRendimiento(raiz, render.renderer, quality, () => render.fps);
  render.camara = camara.camara;
  hud.alDepurar = () => perf.alternar();

  reg.register(cielo).register(mundo).register(jugador).register(camara).register(hud).register(perf).register(render);
  await reg.initAll(s);
  const hayJugador = reg.estaHabilitado('player');

  misiones.iniciar(INTRO.misionInicial);
  const actualizarObjetivo = (): void => hud.objetivo(misiones.etapaActual(INTRO.misionInicial)?.objetivo ?? '');
  bus.on('misionAvanzada', actualizarObjetivo);
  actualizarObjetivo();

  const dbg = instalarDbg({
    s,
    jugador: hayJugador ? jugador : null,
    entrada,
    quality,
    personaje,
    misiones,
    modulos: () => reg.ids,
    fps: () => render.fps,
    llamadas: () => render.renderer.info.render.calls,
  });
  if (params.debug) perf.alternar();

  // ---- Bucle ----
  const loop = new FixedLoop({
    step: (dt) => {
      clock.update(dt);
      reg.update(dt);
      if (hayJugador) cielo.objetivo.copy(jugador.pos);
    },
    render: (dt, alpha) => reg.render(dt, alpha),
  });
  const frame = (t: number): void => {
    loop.tick(t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  document.getElementById('carga')?.remove();
  console.log(`Crónicas de las Tres Coronas ${__APP_VERSION__} · calidad ${quality.nivel} · módulos ${reg.ids.join(', ')}`);
  console.log(`Misión: ${POR_ID.mision.get(INTRO.misionInicial)?.nombre}`);

  if (params.demo) {
    // ?demo=1: la cápsula camina sola describiendo un círculo.
    let a = 0;
    setInterval(() => {
      a += 0.05;
      entrada.forzado = { x: Math.sin(a) * 0.6, y: 1 };
    }, 100);
  }
  void autotestArranque(dbg, { conMovimiento: hayJugador && !params.demo });
}

arrancar().catch((err: unknown) => {
  console.error('Error al arrancar', err);
  const c = document.getElementById('carga');
  if (c) c.textContent = `No se pudo arrancar el juego: ${String(err)}`;
});

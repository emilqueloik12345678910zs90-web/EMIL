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
import * as THREE from 'three';
import { crearCargadorPersonajes } from './actors/loader';
import { ENEMIGOS, EQUIPO_HEROICO } from './content/feel';
import { crearSfx } from './audio/sfx';
import { crearCombate } from './combat/combate';
import type { ClassId } from './content';
import { instalarDbg } from './debug/dbg';
import { crearPanelRendimiento } from './debug/perf-panel';
import { autotestArranque } from './debug/autotests/arranque';
import { crearFisica } from './physics/world';
import { crearEfectos } from './render/vfx/effects';
import { crearCamara } from './render/camera';
import { crearRender } from './render/renderer';
import { crearCielo } from './render/sky';
import { MotorMisiones } from './sim/quests';
import { crearPersonaje } from './sim/state';
import { restaurar } from './sim/stats';
import { crearBarras } from './ui/bars';
import { crearBotonesCombate } from './ui/combat-buttons';
import { crearHud } from './ui/hud';
import { Entrada } from './ui/input';
import { crearMundoAbierto } from './world/terreno';
import { crearPueblos } from './world/pueblos';
import { crearClima } from './render/vfx/clima';
import { instalarPost } from './render/post';
import { INICIO as INICIO_MUNDO, LAGO, LUGARES, PUEBLOS } from './content/mundo';
import type { Clima } from './core/mundo';

/** Destinos de `__dbg.tp('nombre')`: a las afueras de cada pueblo (no en medio de la plaza), la orilla del lago y
 * el borde de cada lugar de interés. */
function lugaresTp(): Record<string, { x: number; z: number }> {
  const l: Record<string, { x: number; z: number }> = {};
  for (const p of PUEBLOS) l[p.id] = { x: p.x, z: p.z + p.radioDiseno + 8 };
  for (const p of LUGARES) l[p.id] = { x: p.x, z: p.z + p.radio + 4 };
  l.robledo = { x: INICIO_MUNDO.x, z: INICIO_MUNDO.z };
  l.lago = { x: LAGO.x, z: LAGO.z - LAGO.radio - 12 };
  return l;
}

async function arrancar(): Promise<void> {
  const params = parseParams(location.search);
  const raiz = document.getElementById('juego')!;
  const canvas = document.getElementById('lienzo') as HTMLCanvasElement;

  // ---- Servicios ----
  const bus = new EventBus();
  const clock = new GameClock(bus, { horaInicial: INTRO.hora });
  const rng = new Rng(params.seed);
  const s: Services = { bus, clock, rng };
  const quality = new QualityManager(bus, params.quality ?? 'med');

  // Estado de juego en simulación pura (aún sin interfaz de diálogo: la usan __dbg y las pruebas).
  // ?clase=mago|picaro|clerigo|explorador para probar los cinco héroes (el creador de personaje llega en la entrega 5).
  const clases: ClassId[] = ['guerrero', 'mago', 'picaro', 'clerigo', 'explorador'];
  const claseUrl = new URLSearchParams(location.search).get('clase') as ClassId | null;
  const clase: ClassId = claseUrl && clases.includes(claseUrl) ? claseUrl : 'guerrero';
  const personaje = crearPersonaje('Viajero', 'humano', clase, 'soldado');
  restaurar(personaje);
  const misiones = new MotorMisiones(personaje, rng, bus);
  misiones.conectar(bus);

  // ---- Módulos (el orden importa: simulación y render se ejecutan en este orden) ----
  const reg = new ModuleRegistry(params.systems);
  const render = crearRender(canvas, quality);
  const entrada = new Entrada(raiz);
  const cielo = crearCielo(render.scene, quality, () => render.camara);
  // Mundo abierto (entrega 2): terreno por celdas alrededor del jugador; empieza en Robledo a las 07:15.
  const INICIO = { x: INICIO_MUNDO.x, z: INICIO_MUNDO.z };
  // La física se crea antes que el mundo (el mundo le añade el suelo de cada celda) y usa su altura como respaldo.
  let alturaMundo: (x: number, z: number) => number = () => 0;
  const fisica = crearFisica({ terrenoDePrueba: false, altura: (x, z) => alturaMundo(x, z) });
  // Con ?systems= sin 'physics' el mundo y los pueblos se dibujan sin colisiones.
  const conFisica = !params.systems || params.systems.has('physics');
  const mundo = crearMundoAbierto({
    escena: render.scene,
    fisica: conFisica ? fisica : null,
    bus,
    calidad: quality,
    semilla: params.seed,
    camara: () => render.camara,
    cielo,
    inicio: INICIO,
  });
  alturaMundo = (x, z) => mundo.consulta.altura(x, z);
  const cargador = crearCargadorPersonajes();
  // La cámara sigue a este objeto; el combate le copia la posición del héroe y lee de él el giro de cámara.
  const seguible = { visual: new THREE.Vector3(INICIO.x, 0, INICIO.z), yawCamara: INICIO_MUNDO.rotY };
  const camara = crearCamara(seguible, entrada, fisica);
  const sfx = crearSfx();
  const efectos = crearEfectos(render.scene, () => camara.camara, quality, {
    posicionDe: (id) => combate.posicionDe(id),
  });
  const hud = crearHud(raiz);
  const barras = crearBarras(raiz, { nivelInicial: personaje.nivel });
  // «Cambiar héroe» es una herramienta de pruebas: solo con ?debug=1.
  const botones = crearBotonesCombate(raiz, entrada, { sfx, mostrarHeroe: params.debug });
  const combate = crearCombate({
    scene: render.scene,
    entrada,
    fisica,
    cargador,
    personaje,
    camara,
    efectos,
    pausaGolpe: (seg) => loop.pausaGolpe(seg),
    inicio: INICIO,
    seguible,
    sfx,
    botones,
    barras,
  });
  barras.alReaparecer = () => combate.reaparecer();
  botones.alCambiarHeroe = () => combate.siguienteClase();
  const perf = crearPanelRendimiento(raiz, render.renderer, quality, () => render.fps);
  render.camara = camara.camara;
  // El Pico Ceniciento está a ~1,5 km: la cámara tiene que ver hasta el horizonte.
  camara.camara.far = 2600;
  camara.camara.updateProjectionMatrix();
  instalarPost(render, quality, bus);
  const clima = crearClima({
    escena: render.scene,
    camara: () => camara.camara,
    bus,
    calidad: quality,
    alturaSuelo: (x, z) => mundo.consulta.altura(x, z),
  });
  const CAPA_SOMBRA = 5;
  cielo.sol.shadow.camera.layers.enable(CAPA_SOMBRA);
  const conPueblos = !params.systems || params.systems.has('pueblos');
  const pueblos = crearPueblos({
    escena: render.scene,
    fisica: conFisica ? fisica : null,
    sinRegistro: !conPueblos,
    mundo,
    bus,
    calidad: quality,
    clima,
    suelos: true,
    capaSombra: CAPA_SOMBRA,
  });
  hud.alDepurar = () => perf.alternar();

  // Héroes y enemigos (Quaternius, proporciones realistas) antes de crear actores. Solo se descarga el héroe de
  // cada clase y los enemigos de prueba (las muestras de raza son del banco).
  const carga = document.getElementById('carga');
  const heroes = Object.values(EQUIPO_HEROICO).map((e) => e.modelo);
  const enemigos = Object.values(ENEMIGOS).map((e) => e.modelo);
  await cargador.precargar([...heroes, ...enemigos], (f) => {
    if (carga) carga.textContent = `Cargando héroes… ${Math.round(f * 100)} %`;
  });

  // El combate va antes de la cámara (la cámara sigue la posición ya actualizada) y la interfaz al final.
  reg
    .register(cielo)
    .register(fisica)
    .register(mundo)
    .register(pueblos)
    .register(combate)
    .register(camara)
    .register(clima)
    .register(sfx)
    .register(efectos)
    .register(hud)
    .register(barras)
    .register(botones)
    .register(perf)
    .register(render);
  await reg.initAll(s);
  const hayJugador = reg.estaHabilitado('combat');
  // Lejos del inicio (≈ 25 m): los esqueletos duermen hasta que el jugador se acerca o les pega.
  // Junto a Robledo, en un prado libre (a ~45 m del inicio).
  if (hayJugador) combate.campoDePractica(470, 600);

  misiones.iniciar(INTRO.misionInicial);
  const actualizarObjetivo = (): void => hud.objetivo(misiones.etapaActual(INTRO.misionInicial)?.objetivo ?? '');
  bus.on('misionAvanzada', actualizarObjetivo);
  actualizarObjetivo();

  const dbg = instalarDbg({
    s,
    jugador: hayJugador ? combate.heroe : null,
    combate: hayJugador ? combate : null,
    camaraYaw: () => camara.yaw,
    entrada,
    quality,
    personaje,
    misiones,
    modulos: () => reg.ids,
    fps: () => render.fps,
    llamadas: () => render.renderer.info.render.calls,
    lugares: lugaresTp(),
    preparar: (x, z) => mundo.prepararEn(x, z),
    forzarClima: (c, i) => clima.forzar(c as Clima | null, i),
  });
  if (params.debug) perf.alternar();

  // ---- Bucle ----
  const loop = new FixedLoop({
    step: (dt) => {
      clock.update(dt);
      reg.update(dt);
      if (hayJugador) {
        cielo.objetivo.copy(combate.heroe.pos);
        mundo.foco.x = combate.heroe.pos.x;
        mundo.foco.z = combate.heroe.pos.z;
      }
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

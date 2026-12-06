// Banco del terreno del mundo abierto (entrega 2): cielo de sky.ts + MundoAbierto (celdas, horizonte, Pico, agua,
// vegetación, hierba) + física Rapier por celda, con una cámara libre que camina o vuela.
//
// Parámetros: ?x=&z= (posición) · ?yaw=&pitch= (grados; yaw 0 = mirando al norte, −Z) · ?alto= (m sobre el suelo)
// · ?hora=7.5 · ?vuela=1 · ?q=low|med|high · ?tp=robledo|castelvar|lago|pico|norhelm|sylvaren|marca
// · ?mira=x,z (orienta hacia ese punto) · ?recorrido=1 (Robledo → Castelvar → Lago a 6 m/s, mide tirones y huecos)
// · ?panel=0 · ?bloom=0|1 · ?clima=…
// Teclado: WASD/flechas para moverse, Q/E subir/bajar (vuela), arrastrar para mirar, F = alternar vuelo.
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import type { Services } from '../src/core/modules';
import type { Clima } from '../src/core/mundo';
import { parseParams } from '../src/core/params';
import { QualityManager } from '../src/core/quality';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { LAGO, PUEBLO_POR_ID, recorridoDe, puntoEnPolilinea, type Polilinea } from '../src/content/mundo';
import { crearFisica } from '../src/physics/world';
import { bloomDeUrl, crearPost } from '../src/render/post';
import { crearCielo } from '../src/render/sky';
import { crearMundoAbierto } from '../src/world/terreno';

const q = new URLSearchParams(location.search);
const params = parseParams(location.search);
const num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d);
const bus = new EventBus();
const quality = new QualityManager(bus, params.quality ?? 'med');
const clock = new GameClock(bus, { horaInicial: num('hora', 10) });
clock.pausado = true;
const s: Services = { bus, clock, rng: new Rng(1) };

const renderer = new THREE.WebGLRenderer({
  antialias: quality.ajustes.antialias,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = quality.ajustes.sombras;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
renderer.setPixelRatio(quality.pixelRatio(window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight, false);
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 4200);
const cielo = crearCielo(escena, quality, () => camara);
cielo.horaFija = num('hora', 10);
const post = crearPost(renderer, quality, {
  bloom: bloomDeUrl(location.search),
});

// Puntos de teletransporte (posición, punto al que mirar).
const P = (x: number, z: number): { x: number; z: number } => ({ x, z });
const TP: Record<
  string,
  {
    pos: { x: number; z: number };
    mira: { x: number; z: number };
    alto?: number;
  }
> = {
  robledo: {
    pos: P(PUEBLO_POR_ID.robledo!.x, PUEBLO_POR_ID.robledo!.z - 24),
    mira: P(560, 700),
  },
  castelvar: {
    pos: P(PUEBLO_POR_ID.castelvar!.x, PUEBLO_POR_ID.castelvar!.z + 14),
    mira: P(0, 0),
  },
  lago: { pos: P(LAGO.x + 170, LAGO.z - 40), mira: P(LAGO.x, LAGO.z) },
  pico: { pos: P(1050, -150), mira: P(1450, -450) },
  norhelm: {
    pos: P(PUEBLO_POR_ID.norhelm!.x + 40, PUEBLO_POR_ID.norhelm!.z + 160),
    mira: P(PUEBLO_POR_ID.norhelm!.x, PUEBLO_POR_ID.norhelm!.z),
  },
  sylvaren: { pos: P(-880, 260), mira: P(-1000, 150) },
  marca: { pos: P(980, 120), mira: P(1450, -450) },
};

const tp = TP[q.get('tp') ?? ''];
const inicio = tp?.pos ?? P(num('x', 516), num('z', 636));
let mundo: ReturnType<typeof crearMundoAbierto> | null = null;
const fisica = crearFisica({
  terrenoDePrueba: false,
  altura: (x, z) => mundo?.consulta.altura(x, z) ?? 0,
});
mundo = crearMundoAbierto({
  escena,
  fisica,
  bus,
  calidad: quality,
  semilla: params.seed ?? 1,
  camara: () => camara,
  cielo,
  arbolesDeElementos: true, // en el banco no hay pueblos
  inicio,
});

// ---- Cámara libre ----
let yaw = THREE.MathUtils.degToRad(num('yaw', 0));
let pitch = THREE.MathUtils.degToRad(num('pitch', -4));
let vuela = q.get('vuela') === '1';
let alto = num('alto', vuela ? 30 : 1.7);
const pos = new THREE.Vector3(inicio.x, 0, inicio.z);
const mira = q.get('mira')?.split(',').map(Number) ?? (tp ? [tp.mira.x, tp.mira.z] : null);
if (mira && mira.length === 2) yaw = Math.atan2(-(mira[0]! - pos.x), -(mira[1]! - pos.z));
const teclas = new Set<string>();
addEventListener('keydown', (e) => {
  teclas.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === 'f') {
    vuela = !vuela;
    alto = vuela ? 30 : 1.7;
  }
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
let arrastre: { x: number; y: number } | null = null;
renderer.domElement.addEventListener('pointerdown', (e) => (arrastre = { x: e.clientX, y: e.clientY }));
addEventListener('pointerup', () => (arrastre = null));
addEventListener('pointermove', (e) => {
  if (!arrastre) return;
  yaw -= (e.clientX - arrastre.x) * 0.005;
  pitch = THREE.MathUtils.clamp(pitch - (e.clientY - arrastre.y) * 0.004, -1.4, 1.2);
  arrastre = { x: e.clientX, y: e.clientY };
});

const suelo = (x: number, z: number): number => {
  const f = fisica.alturaSuelo(x, z);
  return Number.isFinite(f) ? f : (mundo?.consulta.altura(x, z) ?? 0);
};

function colocarCamara(): void {
  pos.y =
    (vuela ? Math.max(suelo(pos.x, pos.z), mundo!.consulta.agua(pos.x, pos.z) ?? -1e9) : suelo(pos.x, pos.z)) + alto;
  camara.position.copy(pos);
  camara.rotation.set(pitch, yaw, 0, 'YXZ');
  camara.updateMatrixWorld();
  mundo!.foco.x = pos.x;
  mundo!.foco.y = pos.y;
  mundo!.foco.z = pos.z;
  cielo.objetivo.set(pos.x, pos.y - alto, pos.z);
}

// ---- Panel ----
const info = document.getElementById('info')!;
if (q.get('panel') === '0') info.classList.add('oculto');
let region = '';
bus.on('regionCambiada', (e) => (region = `${e.region} (${e.bioma})`));

function texto(): string {
  const e = mundo!.estadisticas();
  const r = renderer.info.render;
  return (
    `terreno · ${quality.nivel} · ${clock.texto()} · ${region}\n` +
    `pos ${pos.x.toFixed(0)}, ${pos.z.toFixed(0)} · y ${pos.y.toFixed(1)} · ${vuela ? 'vuela' : 'camina'}\n` +
    `llamadas ${r.calls} · triángulos ${(r.triangles / 1000).toFixed(0)} k\n` +
    `celdas ${e.celdas.detalle}+${e.celdas.lejos} (cola ${e.celdas.enCola}) · carga pico ${mundo!.picoCargaMs().toFixed(1)} ms · celda ${e.cargaMs.mediaCelda.toFixed(0)} ms\n` +
    `vegetación ${e.instancias.vegetacion} inst. / ${e.objetos.vegetacion} lotes · hierba ${e.instancias.hierba} · agua ${e.objetos.agua}`
  );
}

// ---- Bucle ----
let ultimo = performance.now();
let ultimoInfo = 0;
function paso(dt: number): void {
  const v = (teclas.has('shift') ? 40 : vuela ? 25 : 6) * dt;
  const adelante =
    (teclas.has('w') || teclas.has('arrowup') ? 1 : 0) - (teclas.has('s') || teclas.has('arrowdown') ? 1 : 0);
  const lado =
    (teclas.has('d') || teclas.has('arrowright') ? 1 : 0) - (teclas.has('a') || teclas.has('arrowleft') ? 1 : 0);
  pos.x += (-Math.sin(yaw) * adelante + Math.cos(yaw) * lado) * v;
  pos.z += (-Math.cos(yaw) * adelante - Math.sin(yaw) * lado) * v;
  if (vuela) alto = Math.max(1.5, alto + ((teclas.has('e') ? 1 : 0) - (teclas.has('q') ? 1 : 0)) * v);
  colocarCamara();
  mundo!.update!(dt);
  fisica.update!(dt);
}
function dibujar(dt: number): void {
  cielo.render!(dt, 0);
  mundo!.render!(dt, 0);
  renderer.info.reset();
  post.dibujar(escena, camara, dt);
}
function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  paso(dt);
  dibujar(dt);
  if (ahora - ultimoInfo > 250) {
    info.textContent = texto();
    ultimoInfo = ahora;
  }
}

// ---- Recorrido Robledo → Castelvar → Lago ----
interface ResultadoRecorrido {
  metros: number;
  segundos: number;
  picoCargaMs: number;
  fotogramasMas8ms: number;
  maxDiferenciaFisicaVisual: number;
  huecos: number;
  celdasCargadas: number;
  celdasLiberadas: number;
  pasos: Record<string, number>;
}

async function recorrido(): Promise<ResultadoRecorrido> {
  const tramos: { pl: Polilinea; invertir: boolean }[] = [];
  const real = recorridoDe('castelvar', 'robledo')!;
  const lago = recorridoDe('castelvar', 'vadoclaro')!;
  tramos.push({ pl: real.linea, invertir: real.desde !== 'robledo' });
  tramos.push({ pl: lago.linea, invertir: lago.desde !== 'castelvar' });
  let cargadas = 0;
  let liberadas = 0;
  const d1 = bus.on('celdaCargada', () => cargadas++);
  const d2 = bus.on('celdaLiberada', () => liberadas++);
  const DT = 1 / 60;
  const V = 6;
  let metros = 0;
  let maxDif = 0;
  let huecos = 0;
  let lentos = 0;
  vuela = false;
  alto = 1.7;
  const inicioPl = tramos[0]!;
  const p0 = puntoEnPolilinea(inicioPl.pl, inicioPl.invertir ? inicioPl.pl.largo : 0);
  pos.set(p0.x, 0, p0.z);
  colocarCamara();
  await mundo!.prepararEn(p0.x, p0.z);
  mundo!.picoCargaMs(true);
  let fot = 0;
  for (const t of tramos) {
    for (let sRec = 0; sRec <= t.pl.largo; sRec += V * DT) {
      const pp = puntoEnPolilinea(t.pl, t.invertir ? t.pl.largo - sRec : sRec);
      pos.x = pp.x;
      pos.z = pp.z;
      yaw = Math.atan2(t.invertir ? pp.dx : -pp.dx, t.invertir ? pp.dz : -pp.dz);
      colocarCamara();
      mundo!.update!(DT);
      cielo.render!(DT, 0);
      mundo!.render!(DT, 0);
      fisica.update!(DT);
      const e = mundo!.estadisticas();
      if (e.cargaMs.ultimo > 8) lentos++;
      // Física y malla visual en los pies (y alrededor).
      for (const [ox, oz] of [
        [0, 0],
        [1.3, 0.7],
        [-0.9, 1.6],
      ] as const) {
        const x = pos.x + ox;
        const z = pos.z + oz;
        const datos = mundo!.datosEn(x, z);
        if (!datos || datos.nivel !== 'detalle') {
          huecos++;
          continue;
        }
        maxDif = Math.max(maxDif, Math.abs(fisica.alturaSuelo(x, z) - mundo!.alturaVisual(x, z)));
      }
      metros += V * DT;
      if (++fot % 240 === 0) {
        renderer.info.reset();
        post.dibujar(escena, camara, DT);
        info.textContent = `recorrido ${metros.toFixed(0)} m\n${texto()}`;
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  }
  d1();
  d2();
  return {
    metros: Math.round(metros),
    segundos: Math.round(metros / V),
    picoCargaMs: Number(mundo!.picoCargaMs().toFixed(2)),
    fotogramasMas8ms: lentos,
    maxDiferenciaFisicaVisual: Number(maxDif.toFixed(4)),
    huecos,
    celdasCargadas: cargadas,
    celdasLiberadas: liberadas,
    pasos: Object.fromEntries(
      Object.entries(mundo!.estadisticas().cargaMs.pasos).map(([k, v]) => [k, Number(v.toFixed(1))]),
    ),
  };
}

/** Llamadas y triángulos de cada sistema por separado (render directo, sin post). */
function medirSistemas(): Record<string, { llamadas: number; triangulos: number }> {
  const g = mundo!.grupos;
  const sistemas: Record<string, THREE.Object3D> = {
    suelo: g.suelo,
    agua: g.agua,
    vegetacion: g.vegetacion,
    hierba: g.hierba,
    horizonte: g.horizonte,
  };
  const out: Record<string, { llamadas: number; triangulos: number }> = {};
  const medir = (): { llamadas: number; triangulos: number } => {
    renderer.info.reset();
    renderer.render(escena, camara);
    return {
      llamadas: renderer.info.render.calls,
      triangulos: renderer.info.render.triangles,
    };
  };
  out.total = medir();
  const sombras = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  out.totalSinSombras = medir();
  renderer.shadowMap.enabled = sombras;
  for (const [n, o] of Object.entries(sistemas)) {
    for (const otro of Object.values(sistemas)) otro.visible = otro === o;
    out[n] = medir();
  }
  for (const o of Object.values(sistemas)) o.visible = true;
  for (const o of Object.values(sistemas)) o.visible = false;
  out.cielo = medir();
  for (const o of Object.values(sistemas)) o.visible = true;
  return out;
}

declare global {
  interface Window {
    __banco?: {
      listo(): boolean;
      info(): {
        llamadas: number;
        triangulos: number;
        texto: string;
        estadisticas: unknown;
      };
      irA(
        x: number,
        z: number,
        yawGrados?: number,
        pitchGrados?: number,
        hora?: number,
        altoM?: number,
        volar?: boolean,
      ): Promise<void>;
      mirarA(x: number, y: number, z: number): void;
      avanzar(segundos: number): void;
      recorrido(): Promise<ResultadoRecorrido>;
      medirSistemas(): Record<string, { llamadas: number; triangulos: number }>;
    };
  }
}

let preparado = false;
window.__banco = {
  listo: () => preparado,
  info: () => ({
    llamadas: renderer.info.render.calls,
    triangulos: renderer.info.render.triangles,
    texto: texto(),
    estadisticas: mundo!.estadisticas(),
  }),
  async irA(x, z, yawGrados, pitchGrados, hora, altoM, volar) {
    pos.set(x, 0, z);
    if (yawGrados !== undefined) yaw = THREE.MathUtils.degToRad(yawGrados);
    if (pitchGrados !== undefined) pitch = THREE.MathUtils.degToRad(pitchGrados);
    if (hora !== undefined) cielo.horaFija = hora;
    if (volar !== undefined) vuela = volar;
    if (altoM !== undefined) alto = altoM;
    colocarCamara();
    await mundo!.prepararEn(x, z);
    mundo!.update!(0.3);
    cielo.render!(30, 0);
    dibujar(0.016);
  },
  mirarA(x, y, z) {
    const d = new THREE.Vector3(x, y, z).sub(camara.position);
    yaw = Math.atan2(-d.x, -d.z);
    pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    colocarCamara();
    dibujar(0.016);
  },
  avanzar(segundos) {
    for (let t = 0; t < segundos; t += 1 / 30) {
      paso(1 / 30);
      cielo.render!(1 / 30, 0);
      mundo!.render!(1 / 30, 0);
    }
    dibujar(1 / 30);
    info.textContent = texto();
  },
  recorrido,
  medirSistemas,
};

async function iniciar(): Promise<void> {
  await fisica.init(s);
  cielo.init(s);
  if (q.has('clima'))
    bus.emit('climaCambiado', {
      clima: q.get('clima') as Clima,
      intensidad: 1,
    });
  colocarCamara();
  await mundo!.init(s);
  colocarCamara();
  mundo!.update!(0.3);
  cielo.render!(30, 0);
  preparado = true;
  if (q.get('recorrido') === '1') {
    const r = await recorrido();
    console.log('recorrido', JSON.stringify(r));
    info.textContent = `recorrido: ${JSON.stringify(r, null, 1)}`;
  }
  renderer.setAnimationLoop(fotograma);
}

addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
});

iniciar().catch((err: unknown) => {
  console.error(err);
  info.textContent = `Error: ${String(err)}`;
});

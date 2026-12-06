// Banco del clima: suelo, cajas de referencia, cámara de juego a ~5 m y botones para cada clima.
// URL: ?clima=lluvia|nieve|ceniza|niebla|despejado · ?humo=1 (chimenea cerca + granja Ferrán a 80 m) · ?noche=1
// (luciérnagas) · ?ambiente=1 (hojas y polen) · ?region=valle|norte|marca… (decisión automática) · ?q=low|med|high.
// Se sirve con `npx vite`: /cronicas-tres-coronas/bancos/clima.html
import * as THREE from 'three';
import { EventBus, type QualityLevel } from '../src/core/events';
import type { Services } from '../src/core/modules';
import { QualityManager } from '../src/core/quality';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { crearClima, esClima, type Clima } from '../src/render/vfx/clima';

const params = new URLSearchParams(location.search);
const nivel = (params.get('q') as QualityLevel | null) ?? 'high';
const climaUrl = params.get('clima');
const noche = params.get('noche') === '1';
const conHumo = params.get('humo') === '1';
const conAmbiente = params.get('ambiente') === '1' || noche;
const region = params.get('region');

const canvas = document.getElementById('lienzo') as HTMLCanvasElement;
const panel = document.getElementById('panel')!;
const info = document.getElementById('info')!;

const bus = new EventBus();
const reloj = new GameClock(bus, { horaInicial: noche ? 23 : 10 });
const s: Services = { bus, clock: reloj, rng: new Rng(Number(params.get('seed') ?? 1)) };
const calidad = new QualityManager(bus, nivel);

// ---- Escena ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setPixelRatio(calidad.pixelRatio(window.devicePixelRatio || 1));
const escena = new THREE.Scene();
const cielo = new THREE.Color(noche ? 0x141b2b : 0x8fa6bf);
escena.background = cielo;
escena.fog = new THREE.Fog(cielo, 60, 320);
escena.add(new THREE.HemisphereLight(noche ? 0x4a5a80 : 0xdfe8f5, 0x3a3226, noche ? 0.5 : 1.1));
const sol = new THREE.DirectionalLight(noche ? 0x8aa0d0 : 0xfff1d6, noche ? 0.4 : 2.0);
sol.position.set(30, 60, 20);
escena.add(sol);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: 0x5d6b3a, roughness: 1 }));
suelo.rotation.x = -Math.PI / 2;
escena.add(suelo);
const matCaja = new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.8 });
const geoCaja = new THREE.BoxGeometry(1, 1, 1);
const cajas: [number, number, number, number][] = [
  [-6, -10, 2, 3], [5, -16, 3, 5], [-3, -28, 4, 2], [12, -35, 6, 8], [-15, -45, 5, 4], [2, -60, 8, 6],
];
for (const [x, z, l, h] of cajas) {
  const m = new THREE.Mesh(geoCaja, matCaja);
  m.scale.set(l, h, l);
  m.position.set(x, h / 2, z);
  escena.add(m);
}
// Una persona de 1,8 m como escala.
const persona = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8), new THREE.MeshStandardMaterial({ color: 0x2a3f8a }));
persona.position.set(0, 0.9, -4);
escena.add(persona);

const camara = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
let guinada = 0;
let cabeceo = -0.12;
function colocarCamara(): void {
  camara.position.set(0, 5, 6);
  camara.rotation.set(cabeceo, guinada, 0, 'YXZ');
  camara.updateMatrixWorld();
}
colocarCamara();
const ajustar = (): void => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
};
ajustar();
window.addEventListener('resize', ajustar);
// Arrastrar para mirar alrededor.
let arrastre: { x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (e) => (arrastre = { x: e.clientX, y: e.clientY }));
window.addEventListener('pointerup', () => (arrastre = null));
window.addEventListener('pointermove', (e) => {
  if (!arrastre) return;
  guinada -= (e.clientX - arrastre.x) * 0.005;
  cabeceo = Math.max(-1.2, Math.min(1.2, cabeceo - (e.clientY - arrastre.y) * 0.005));
  arrastre = { x: e.clientX, y: e.clientY };
  colocarCamara();
});

// ---- Clima ----
const inicial = climaUrl && esClima(climaUrl) ? { clima: climaUrl as Clima, intensidad: 1 } : undefined;
const clima = crearClima({ escena, camara, bus, calidad, automatico: region !== null, inicial });
await clima.init(s);
if (inicial) clima.forzar(inicial.clima, 1);
if (region) bus.emit('regionCambiada', { region, bioma: '' });
if (noche) clima.fijarHora(23);

const humos: number[] = [];
if (conHumo) {
  const casa = new THREE.Mesh(geoCaja, new THREE.MeshStandardMaterial({ color: 0x8a6a4a }));
  casa.scale.set(5, 4, 5);
  casa.position.set(9, 2, -22);
  escena.add(casa);
  humos.push(clima.anadirHumo(10, 5, -22, 'chimenea'));
  const granja = new THREE.Mesh(geoCaja, new THREE.MeshStandardMaterial({ color: 0x2a2420 }));
  granja.scale.set(10, 3, 8);
  granja.position.set(-25, 1.5, -76);
  escena.add(granja);
  humos.push(clima.anadirHumo(-25, 2, -76, 'granja'));
}
if (conAmbiente) {
  clima.anadirAmbiente(0, -12, 'luciernagas');
  clima.anadirAmbiente(4, -14, 'hojas');
  clima.anadirAmbiente(-4, -10, 'polen');
}

// ---- Botones ----
const botones: HTMLButtonElement[] = [];
function boton(texto: string, accion: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = texto;
  b.addEventListener('click', accion);
  panel.appendChild(b);
  botones.push(b);
  return b;
}
for (const c of ['despejado', 'lluvia', 'nieve', 'ceniza', 'niebla'] as const) {
  boton(c, () => clima.forzar(c, 1));
}
boton('ventisca', () => clima.forzar('nieve', 1));
boton('lluvia fina', () => clima.forzar('lluvia', 0.4));
boton('auto', () => clima.forzar(null));
boton('noche', () => clima.fijarHora(23));
boton('día', () => clima.fijarHora(12));
for (const q of ['low', 'med', 'high'] as const) boton(`q=${q}`, () => calidad.setNivel(q));

// ---- Bucle ----
const PASO = 1 / 30;
let acumulado = 0;
let anterior = performance.now();
let fotogramas = 0;
let fps = 0;
let tFps = 0;
function bucle(ahora: number): void {
  const dt = Math.min(0.1, (ahora - anterior) / 1000);
  anterior = ahora;
  acumulado += dt;
  while (acumulado >= PASO) {
    reloj.update(PASO);
    clima.update?.(PASO);
    acumulado -= PASO;
  }
  clima.render?.(dt, acumulado / PASO);
  renderer.render(escena, camara);
  fotogramas++;
  tFps += dt;
  if (tFps >= 0.5) {
    fps = fotogramas / tFps;
    fotogramas = 0;
    tFps = 0;
  }
  const e = clima.estadisticas();
  info.textContent =
    `clima ${e.clima} ${e.intensidad.toFixed(2)} · q=${calidad.nivel} · ${reloj.texto()}\n` +
    `llamadas totales ${renderer.info.render.calls} · clima ${e.llamadas} · partículas ${e.particulas}\n` +
    `sistemas ${e.sistemas} (pausados ${e.pausados}) · fps ${fps.toFixed(0)}`;
  requestAnimationFrame(bucle);
}
requestAnimationFrame(bucle);

(window as unknown as { __clima: unknown }).__clima = {
  clima,
  renderer,
  bus,
  reloj,
  calidad,
  camara,
  mirar: (g: number, c: number) => {
    guinada = g;
    cabeceo = c;
    colocarCamara();
  },
};

// Banco de luz (entrega 2): cielo, tabla de luz por hora/región/clima, niebla lejana, sombra que sigue al jugador,
// brillo del Pico Ceniciento, luz de borde y bloom. Usa el mismo código que el juego (crearCielo, crearPost).
//
// Parámetros: ?hora=7.25 · ?region=valle|lago|norte|sylvaren|marca · ?clima=despejado|nublado|lluvia|nieve|ceniza|niebla
// · ?bloom=0|1 · ?q=low|med|high · ?borde=0 (sin luz de borde) · ?vista=heroe|pico (encuadre) · ?correr=1 (el reloj
// avanza: un día en 2 minutos).
import * as THREE from 'three';
import { crearCargadorPersonajes, type ModeloActor } from '../src/actors';
import { EQUIPO_HEROICO } from '../src/content/feel';
import { EventBus } from '../src/core/events';
import type { Services } from '../src/core/modules';
import type { Clima } from '../src/core/mundo';
import { parseParams } from '../src/core/params';
import { QualityManager } from '../src/core/quality';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { bloomDeUrl, crearPost } from '../src/render/post';
import { aplicarLuzBorde, aplicarNieblaPico, crearCielo } from '../src/render/sky';

const q = new URLSearchParams(location.search);
const params = parseParams(location.search);
const bus = new EventBus();
const quality = new QualityManager(bus, params.quality ?? 'med');
const hora = q.has('hora') ? Number(q.get('hora')) : 12;
const clock = new GameClock(bus, { horaInicial: hora, minutosRealesPorDia: 2 });
clock.pausado = q.get('correr') !== '1';
const s: Services = { bus, clock, rng: new Rng(1) };

// Renderer como el del juego (src/render/renderer.ts).
const renderer = new THREE.WebGLRenderer({ antialias: quality.ajustes.antialias, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = quality.ajustes.sombras;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Con el composer hay varias pasadas por fotograma: se cuentan todas.
renderer.info.autoReset = false;
renderer.setPixelRatio(quality.pixelRatio(window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight, false);
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 3000);
const cielo = crearCielo(escena, quality, () => camara);
cielo.init(s);
const post = crearPost(renderer, quality, { bloom: bloomDeUrl(location.search) });

// ---- Escena de prueba ----
const estandar = (color: number, rugosidad = 0.9): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: rugosidad });

const suelo = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000, 1, 1), estandar(0x5d6b4a, 1));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(suelo);

// Casas (cajas) con ventanas emisivas y torres (cilindros).
const piedra = estandar(0xcfc4ae);
const teja = estandar(0xa9472f, 0.8);
const madera = estandar(0x7a5233);
const ventana = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xffb060, emissiveIntensity: 0, roughness: 0.6 });
const antorcha = new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xff8a2b, emissiveIntensity: 0, roughness: 1 });
const geoCaja = new THREE.BoxGeometry(1, 1, 1);
const geoVentana = new THREE.BoxGeometry(0.7, 0.9, 0.1);

function casa(x: number, z: number, giro: number, ancho: number, fondo: number, altoCasa: number): void {
  const g = new THREE.Group();
  const cuerpo = new THREE.Mesh(geoCaja, piedra);
  cuerpo.scale.set(ancho, altoCasa, fondo);
  cuerpo.position.y = altoCasa / 2;
  const tejado = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(ancho, fondo) * 0.62, 2.4, 4), teja);
  tejado.rotation.y = Math.PI / 4;
  tejado.position.y = altoCasa + 1.2;
  g.add(cuerpo, tejado);
  for (let i = 0; i < 2; i++) {
    const v = new THREE.Mesh(geoVentana, ventana);
    v.position.set((i - 0.5) * ancho * 0.5, altoCasa * 0.55, fondo / 2 + 0.03);
    g.add(v);
  }
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  g.position.set(x, 0, z);
  g.rotation.y = giro;
  escena.add(g);
}
casa(-7, -6, 0.5, 6, 5, 4.5);
casa(8, -12, -0.3, 8, 6, 5);
casa(-14, 6, 1.2, 5, 5, 4);
for (const [x, z, r, h] of [
  [5, -3, 0.5, 3],
  [-4, 4, 0.35, 2.5],
  [14, 2, 2, 9],
] as const) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 16), r > 1 ? piedra : madera);
  c.position.set(x, h / 2, z);
  c.castShadow = c.receiveShadow = true;
  escena.add(c);
}
// Antorchas (postes con llama emisiva).
for (const [x, z] of [
  [2.2, 1.5],
  [-2.5, -2.5],
]) {
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 8), madera);
  poste.position.set(x!, 0.9, z!);
  poste.castShadow = true;
  const llama = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), antorcha);
  llama.position.set(x!, 1.88, z!);
  escena.add(poste, llama);
}

// Pico Ceniciento en su sitio del mapa (1450, −450) con cráter y ríos de lava marcados en un emissiveMap.
function mapaLava(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 256);
  const grad = g.createLinearGradient(0, 0, 0, 70);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(1, '#000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 70);
  g.strokeStyle = '#c0c0c0';
  g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    let x = 10 + i * 21;
    g.moveTo(x, 30);
    for (let y = 30; y < 200; y += 12) {
      x += Math.sin(y * 0.09 + i) * 4;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const matPico = new THREE.MeshStandardMaterial({ color: 0x3a3034, roughness: 1, emissive: 0x000000, emissiveMap: mapaLava() });
aplicarNieblaPico(matPico);
const pico = new THREE.Mesh(new THREE.ConeGeometry(560, 520, 48, 1, true), matPico);
pico.position.set(1450, 260 - 30, -450);
escena.add(pico);
// Montañas del borde (norte y oeste) para ver la niebla lejana.
const matMonte = estandar(0x5e6670, 1);
for (const [x, z, r, h] of [
  [-300, -1600, 600, 520],
  [500, -1700, 500, 460],
  [-1600, -300, 600, 500],
  [-1500, 700, 500, 380],
] as const) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), matMonte);
  m.position.set(x, h / 2 - 20, z);
  escena.add(m);
}

// ---- Héroe ----
const cargador = crearCargadorPersonajes();
let heroe: ModeloActor | null = null;
const info = document.getElementById('info')!;
const dirPico = new THREE.Vector3(1450, 0, -450).normalize();

function encuadrar(): void {
  const vista = q.get('vista') ?? 'heroe';
  if (vista === 'pico') {
    camara.position.set(-dirPico.x * 22 + 6, 2.5, -dirPico.z * 22 + 10);
    camara.lookAt(1450, 120, -450);
  } else {
    // Tres cuartos de espaldas al Pico: el héroe en primer plano y el Pico al fondo.
    const lado = new THREE.Vector3(-dirPico.z, 0, dirPico.x);
    // En vertical la cámara se aleja para que el héroe quepa (el juego solo va en horizontal, pero se captura igual).
    const lejos = camara.aspect < 1 ? 7.5 : 4.2;
    camara.position.copy(dirPico).multiplyScalar(-lejos).addScaledVector(lado, 1.6).setY(1.9);
    camara.lookAt(dirPico.x * 30, 3.5, dirPico.z * 30);
  }
}

async function iniciar(): Promise<void> {
  const e = EQUIPO_HEROICO.guerrero;
  await cargador.precargar([e.modelo], (f) => (info.textContent = `Cargando ${(f * 100).toFixed(0)} %`));
  heroe = cargador.crear(e.modelo, { estilo: e.estilo, equipo: [...e.equipo] });
  heroe.raiz.position.set(0, 0, 0);
  heroe.raiz.rotation.y = Math.atan2(-dirPico.x, -dirPico.z) + 0.9;
  heroe.raiz.traverse((o) => {
    o.castShadow = true;
  });
  if (q.get('borde') !== '0') aplicarLuzBorde(heroe.raiz);
  escena.add(heroe.raiz);
  heroe.animador.reproducir('reposo', { indice: 0 });
  // Región y clima por el bus, como en el juego.
  bus.emit('regionCambiada', { region: q.get('region') ?? 'valle', bioma: 'prado' });
  bus.emit('climaCambiado', { clima: (q.get('clima') ?? 'despejado') as Clima, intensidad: 1 });
  encuadrar();
  // Converge las transiciones de región y clima antes de la primera imagen.
  cielo.render!(30, 0);
  renderer.setAnimationLoop(fotograma);
}

let ultimo = performance.now();
function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  clock.update(dt);
  dibujar(dt);
}

function dibujar(dt: number): void {
  cielo.objetivo.set(0, 0, 0);
  heroe?.animador.update(dt);
  cielo.render!(dt, 0);
  // Emisivos: el Pico con el contrato del cielo; ventanas y antorchas encendidas de noche (lo hará `pueblos`).
  matPico.emissive.copy(cielo.pico.color);
  matPico.emissiveIntensity = cielo.pico.intensidad;
  const noche = Math.min(1, cielo.luz.luna * 1.2 + cielo.luz.relleno / 6);
  ventana.emissiveIntensity = 0.3 + 2.7 * noche;
  antorcha.emissiveIntensity = 2 + 2 * noche;
  renderer.info.reset();
  post.dibujar(escena, camara, dt);
  const l = cielo.luz;
  info.textContent =
    `${clock.texto()} · ${cielo.region} · ${cielo.clima} · ${quality.nivel} · bloom ${post.activo ? 'sí' : 'no'}\n` +
    `sol ${l.intensidadSol.toFixed(2)} elev ${l.elevacionSol.toFixed(0)}° · amb ${l.intensidadAmbiente.toFixed(2)} · relleno ${l.relleno.toFixed(1)} · pico ${l.brilloPico.toFixed(2)} · llamadas ${renderer.info.render.calls}`;
}

declare global {
  interface Window {
    __banco?: {
      listo(): boolean;
      avanzar(t: number): void;
      info(): { llamadas: number; triangulos: number; bloom: boolean; texto: string };
    };
  }
}
window.__banco = {
  listo: () => heroe !== null,
  avanzar: (t) => {
    dibujar(t);
  },
  info: () => ({
    llamadas: renderer.info.render.calls,
    triangulos: renderer.info.render.triangles,
    bloom: post.activo,
    texto: info.textContent ?? '',
  }),
};

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
});

iniciar().catch((err: unknown) => {
  console.error(err);
  info.textContent = `Error: ${String(err)}`;
});

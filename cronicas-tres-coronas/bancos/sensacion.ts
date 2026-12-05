// Banco de pruebas de la sensación de combate: suelo, una caja como «enemigo», cámara fija (gira con el
// arrastre para comprobar que los botones NO la mueven), todos los elementos montados y botones/teclas para
// disparar cada efecto. No entra en la build: se sirve con `npx vite` en /cronicas-tres-coronas/bancos/sensacion.html
import '../src/ui/styles.css';
import * as THREE from 'three';
import { EventBus, type QualityLevel } from '../src/core/events';
import type { Services } from '../src/core/modules';
import { QualityManager } from '../src/core/quality';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { crearSfx } from '../src/audio/sfx';
import { crearEfectos } from '../src/render/vfx/effects';
import { crearBarras } from '../src/ui/bars';
import { crearBotonesCombate } from '../src/ui/combat-buttons';
import { Entrada, type Accion } from '../src/ui/input';

const params = new URLSearchParams(location.search);
const nivelCalidad = (params.get('q') as QualityLevel | null) ?? 'med';

const raiz = document.getElementById('juego')!;
const canvas = document.getElementById('lienzo') as HTMLCanvasElement;
const bus = new EventBus();
const s: Services = { bus, clock: new GameClock(bus), rng: new Rng(1) };
const quality = new QualityManager(bus, nivelCalidad);

// ---- Escena ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setPixelRatio(quality.pixelRatio(window.devicePixelRatio || 1));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6f8aa6);
scene.fog = new THREE.Fog(0x6f8aa6, 18, 45);
const camara = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xdfe8f5, 0x4a3f2c, 1.1));
const sol = new THREE.DirectionalLight(0xfff1d6, 2.2);
sol.position.set(4, 8, 3);
scene.add(sol);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x5d6b3a, roughness: 1 }));
suelo.rotation.x = -Math.PI / 2;
scene.add(suelo);
const enemigo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), new THREE.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 0.7 }));
enemigo.position.set(0, 0.9, -1.2);
scene.add(enemigo);
const jugador = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1, 4, 10), new THREE.MeshStandardMaterial({ color: 0x2a3f8a, roughness: 0.6 }));
jugador.position.set(0, 0.85, 1.8);
scene.add(jugador);
const posEnemigoSuelo = new THREE.Vector3(0, 0, -1.2);
const posJugadorSuelo = new THREE.Vector3(0, 0, 1.8);

const ajustar = (): void => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
};
ajustar();
window.addEventListener('resize', ajustar);

// ---- Módulos de sensación ----
const entrada = new Entrada(raiz);
const pulsaciones: Accion[] = [];
const pulsarOriginal = entrada.pulsar.bind(entrada);
entrada.pulsar = (a: Accion): void => {
  pulsaciones.push(a);
  pulsarOriginal(a);
};
const sfx = crearSfx();
const efectos = crearEfectos(scene, () => camara, quality, {
  posicionDe: (id) => (id === 'jugador' ? posJugadorSuelo : id === 'enemigo' ? posEnemigoSuelo : null),
});
const barras = crearBarras(raiz);
let cambiosHeroe = 0;
const HEROES = [
  { nombre: 'Torbellino', coste: 3 },
  { nombre: 'Bola de fuego', coste: 4 },
  { nombre: 'Puñalada', coste: 3 },
  { nombre: 'Luz sanadora', coste: 3 },
  { nombre: 'Ráfaga', coste: 3 },
];
const botones = crearBotonesCombate(raiz, entrada, { sfx, alCambiarHeroe: () => cambiosHeroe++ });

// ---- Estado de juguete ----
const st = { vida: 120, vidaMax: 120, mana: 40, manaMax: 40, aguante: 80, aguanteMax: 80 };
let vidaEnemigo = 60;
const VIDA_ENEMIGO = 60;
let fijado = false;
let pociones = 3;
let recarga = 0;
let nivel = 1;
let xp = 0;
let rangoEspadas = 11;
let muerto = false;
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

const emitirRecursos = (): void => bus.emit('recursosJugador', { ...st });

function golpe(critico: boolean, tipo: 'golpe' | 'bloqueo' | 'esquiva' = 'golpe'): void {
  const dano = tipo === 'golpe' ? (critico ? 18 + Math.round(Math.random() * 6) : 7 + Math.round(Math.random() * 4)) : tipo === 'bloqueo' ? 2 : 0;
  sfx.tocar('tajo');
  bus.emit('golpeConectado', {
    atacante: 'jugador',
    objetivo: 'enemigo',
    dano,
    critico,
    tipo,
    posicion: { x: (Math.random() - 0.5) * 0.4, y: 1.3 + Math.random() * 0.3, z: -0.7 },
    alJugador: false,
  });
  if (tipo === 'golpe') {
    vidaEnemigo -= dano;
    if (vidaEnemigo <= 0) {
      bus.emit('enemigoMuerto', { id: 'enemigo', tipo: 'Esqueleto', etiqueta: 'esqueleto', posicion: { x: 0, z: -1.2 } });
      efectos.numero(tmp.set(0, 2.1, -1.2), '+12 XP', 'xp');
      ganarXp(12);
      vidaEnemigo = VIDA_ENEMIGO;
    }
  }
}

function recibir(dano: number): void {
  if (muerto) return;
  st.vida = Math.max(0, st.vida - dano);
  bus.emit('golpeConectado', {
    atacante: 'enemigo',
    objetivo: 'jugador',
    dano,
    critico: dano > 25,
    tipo: 'golpe',
    posicion: { x: 0, y: 1.4, z: 1.8 },
    alJugador: true,
  });
  emitirRecursos();
  if (st.vida <= 0) morir();
}

function morir(): void {
  if (muerto) return;
  muerto = true;
  st.vida = 0;
  emitirRecursos();
  bus.emit('jugadorMuerto', { posicion: { x: 0, y: 0, z: 1.8 } });
}

function ganarXp(n: number): void {
  xp += n;
  const siguiente = nivel * 30;
  if (xp >= siguiente) {
    xp -= siguiente;
    nivel++;
    bus.emit('nivelSubido', { nivel, puntos: 1 });
  }
  bus.emit('xpGanada', { cantidad: n, total: xp, siguiente: nivel * 30, motivo: 'banco' });
}

function bolaDeFuego(): void {
  if (st.mana < 4 || recarga > 0) return;
  st.mana -= 4;
  recarga = 1;
  emitirRecursos();
  sfx.tocar('fuego');
  efectos.proyectil(tmp.set(0.3, 1.3, 1.5), tmp2.set(0, 1.0, -1.2), 'fuego', () => {
    golpe(true);
  });
}

barras.alReaparecer = (): void => {
  muerto = false;
  st.vida = st.vidaMax;
  st.mana = st.manaMax;
  emitirRecursos();
  bus.emit('jugadorReaparecio', { posicion: { x: 0, y: 0, z: 1.8 } });
};

const ACCIONES: Record<string, { tecla: string; texto: string; f: () => void }> = {
  golpe: { tecla: '1', texto: 'Golpe', f: () => golpe(false) },
  critico: { tecla: '2', texto: 'Crítico', f: () => golpe(true) },
  bloqueo: { tecla: '3', texto: 'Bloqueo', f: () => golpe(false, 'bloqueo') },
  esquiva: {
    tecla: '4',
    texto: 'Esquiva',
    f: () => {
      bus.emit('esquivaIniciada', { quien: 'enemigo', direccion: 'atras' });
      golpe(false, 'esquiva');
    },
  },
  recibir: { tecla: '5', texto: 'Recibir daño', f: () => recibir(22) },
  aviso: {
    tecla: '6',
    texto: 'Aviso',
    f: () => bus.emit('avisoAtaque', { atacante: 'enemigo', tiempo: 0.75, posicion: { x: 0, y: 0, z: -1.2 } }),
  },
  fuego: { tecla: '7', texto: 'Bola de fuego', f: () => bolaDeFuego() },
  onda: { tecla: '8', texto: 'Onda', f: () => efectos.onda(posJugadorSuelo, 3, 0xffd27a, 0.6) },
  nivel: { tecla: '9', texto: 'Subir nivel', f: () => ganarXp(nivel * 30 - xp) },
  habilidad: {
    tecla: '0',
    texto: 'Habilidad +1',
    f: () => bus.emit('habilidadMejorada', { habilidad: 'armasCortas', rango: ++rangoEspadas }),
  },
  morir: { tecla: 'm', texto: 'Morir', f: () => morir() },
  flecha: {
    tecla: 'f',
    texto: 'Flecha',
    f: () => {
      sfx.tocar('flecha');
      efectos.proyectil(tmp.set(-0.3, 1.4, 1.6), tmp2.set(0, 1.2, -1.2), 'flecha', () => golpe(false));
    },
  },
  magia: {
    tecla: 'g',
    texto: 'Magia',
    f: () => efectos.proyectil(tmp.set(0, 1.5, -1.2), tmp2.set(0, 1.2, 1.8), 'magia', () => recibir(9)),
  },
  calidad: {
    tecla: 'q',
    texto: 'Calidad',
    f: () => quality.setNivel(quality.nivel === 'low' ? 'med' : quality.nivel === 'med' ? 'high' : 'low'),
  },
};

// ---- Panel del banco (sus toques no deben llegar a Entrada) ----
const panel = document.createElement('div');
panel.className = 'banco-panel';
for (const [id, a] of Object.entries(ACCIONES)) {
  const b = document.createElement('button');
  b.dataset.banco = id;
  b.innerHTML = `<kbd>${a.tecla.toUpperCase()}</kbd>${a.texto}`;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    a.f();
  });
  panel.appendChild(b);
}
for (const ev of ['touchstart', 'mousedown'] as const) panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
raiz.appendChild(panel);
const info = document.createElement('div');
info.className = 'banco-info';
raiz.appendChild(info);
window.addEventListener('keydown', (e) => {
  for (const a of Object.values(ACCIONES)) if (e.key.toLowerCase() === a.tecla) a.f();
});

// ---- Arranque ----
for (const m of [sfx, efectos, barras, botones]) void m.init(s);
emitirRecursos();
bus.emit('xpGanada', { cantidad: 0, total: 0, siguiente: 30, motivo: 'inicio' });
botones.pociones(pociones);

let yaw = 0;
let pitch = 0.32;
let giroTotal = 0;
let moverMax = 0;
let angulo = 0;
const punta = new THREE.Vector3();
let ultimo = performance.now();
let infoT = 0;

function fotograma(t: number): void {
  const dt = Math.min(0.1, (t - ultimo) / 1000);
  ultimo = t;
  entrada.actualizar(dt);
  const g = entrada.consumirGiro();
  giroTotal += Math.abs(g.yaw) + Math.abs(g.pitch);
  yaw += g.yaw;
  pitch = Math.min(1, Math.max(-0.2, pitch + g.pitch));
  moverMax = Math.max(moverMax, Math.hypot(entrada.estado.mover.x, entrada.estado.mover.y));

  // Acciones de los botones táctiles.
  if (entrada.consumir('atacar')) golpe(Math.random() < 0.2);
  if (entrada.consumir('esquivar')) {
    bus.emit('esquivaIniciada', { quien: 'jugador', direccion: 'atras' });
    st.aguante = Math.max(0, st.aguante - 20);
    emitirRecursos();
  }
  if (entrada.consumir('habilidad')) bolaDeFuego();
  if (entrada.consumir('fijar')) {
    fijado = !fijado;
    efectos.marcarObjetivo(fijado ? posEnemigoSuelo : null);
    bus.emit('objetivoFijado', { id: fijado ? 'enemigo' : null });
  }
  if (entrada.consumir('pocion') && pociones > 0) {
    pociones--;
    st.vida = Math.min(st.vidaMax, st.vida + 40);
    sfx.tocar('pocion');
    efectos.numero(tmp.set(0, 2, 1.8), 40, 'curacion');
    emitirRecursos();
  }

  // Regeneración lenta, recarga y estado de los botones.
  if (!muerto) {
    const antes = st.mana + st.aguante;
    st.mana = Math.min(st.manaMax, st.mana + dt * 1.5);
    st.aguante = Math.min(st.aguanteMax, st.aguante + dt * 12);
    if (Math.floor(antes) !== Math.floor(st.mana + st.aguante)) emitirRecursos();
  }
  recarga = Math.max(0, recarga - dt / 2.5);
  const heroe = HEROES[cambiosHeroe % HEROES.length]!;
  botones.habilidad(heroe.nombre, heroe.coste, st.mana >= heroe.coste, recarga);
  botones.pociones(pociones);
  barras.objetivo(fijado ? 'Esqueleto guerrero' : null, vidaEnemigo, VIDA_ENEMIGO);

  // Estela: un punto que gira alrededor del jugador.
  angulo += dt * 7;
  punta.set(Math.cos(angulo) * 1.0, 1.25 + Math.sin(angulo * 0.5) * 0.25, 1.8 + Math.sin(angulo) * 1.0);
  efectos.estela('banco', true, punta, 0xfff0c8);

  // Cámara en órbita fija detrás del jugador.
  const dist = 5.4;
  camara.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, 1.4 + Math.sin(pitch) * dist, 1.8 + Math.cos(yaw) * Math.cos(pitch) * dist + 1.5);
  camara.lookAt(0, 1.1, -0.2);

  efectos.render?.(dt, 0);
  barras.render?.(dt, 0);
  renderer.render(scene, camara);

  infoT -= dt;
  if (infoT <= 0) {
    infoT = 0.25;
    const e = efectos.estadisticas();
    info.textContent = `calidad ${quality.nivel} · llamadas ${renderer.info.render.calls} (efectos ${e.llamadas}) · chispas ${e.chispas} · números ${e.numeros}`;
  }
  requestAnimationFrame(fotograma);
}
requestAnimationFrame(fotograma);

// ---- Para Playwright ----
// Sin `declare global`: otros bancos declaran su propio __banco y los tipos chocarían.
(window as unknown as { __banco: unknown }).__banco = {
  pulsaciones,
  get giroTotal() {
    return giroTotal;
  },
  get moverMax() {
    return moverMax;
  },
  get cambiosHeroe() {
    return cambiosHeroe;
  },
  disparar: (id: string) => ACCIONES[id]?.f(),
  estadisticas: () => efectos.estadisticas(),
  llamadas: () => renderer.info.render.calls,
  sfxListo: () => sfx.listo,
  calidad: (n: QualityLevel) => quality.setNivel(n),
};

// Banco de pruebas visual de actores: los 5 héroes y los 4 esqueletos en fila, con botones (y teclas 1–9, 0, q–r)
// para cambiar el estado de animación de todos. Página suelta para `vite dev`; no entra en la build.
import * as THREE from 'three';
import { crearCargadorPersonajes, type EstadoAnim, type IdModelo, type ModeloActor, type OpcionesModelo } from '../src/actors';
import type { AnimadorKayKit } from '../src/actors/animator';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x6f8fb0);
escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.4));
const sol = new THREE.DirectionalLight(0xffffff, 2.2);
sol.position.set(4, 9, 6);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -10, right: 10, top: 6, bottom: -6 });
escena.add(sol);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: 0x5d6b4a, roughness: 1 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(suelo);
// Rejilla de 1 m para juzgar la escala.
const rejilla = new THREE.GridHelper(40, 40, 0x333333, 0x444444);
rejilla.position.y = 0.002;
escena.add(rejilla);

const camara = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camara.position.set(0, 1.7, 9);
camara.lookAt(0, 0.85, 0);
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
});

const FILA: { id: IdModelo; op: OpcionesModelo }[] = [
  { id: 'caballero', op: { estilo: 'escudo', equipo: ['1H_Sword', 'Round_Shield'] } },
  { id: 'barbaro', op: { estilo: '2H', equipo: ['2H_Axe'] } },
  { id: 'maga', op: { estilo: 'magia', equipo: ['2H_Staff'] } },
  { id: 'picaro', op: { estilo: 'doble', equipo: ['Knife', 'Knife_Offhand'] } },
  { id: 'encapuchado', op: { estilo: 'ballesta', equipo: ['1H_Crossbow'] } },
  // Esqueletos KayKit (ya no salen en el juego desde la entrega 1b; el banco los conserva para comparar).
  { id: 'esqueleto-guerrero', op: { estilo: '1H', armaDerecha: 'Skeleton_Blade', armaIzquierda: 'Skeleton_Shield_Small_A' } },
  { id: 'esqueleto-picaro', op: { estilo: '1H', armaDerecha: 'Skeleton_Axe' } },
  { id: 'esqueleto-mago', op: { estilo: 'magia', armaDerecha: 'Skeleton_Staff' } },
  { id: 'esqueleto-esbirro', op: { estilo: '1H', armaDerecha: 'Skeleton_Blade' } },
];

const ESTADOS: [EstadoAnim, string][] = [
  ['reposo', '1'], ['andar', '2'], ['correr', '3'], ['atacar', '4'], ['habilidad', '5'], ['disparar', '6'],
  ['esquivar', '7'], ['bloquear', '8'], ['golpeado', '9'], ['morir', '0'], ['pocion', 'q'], ['despertar', 'w'],
  ['burla', 'e'], ['celebrar', 'r'],
];

const cargador = crearCargadorPersonajes();
const info = document.getElementById('info')!;
const actores: ModeloActor[] = [];
const puntas: THREE.Mesh[] = [];
let ultimo = performance.now();
let combo = 0;
let estadoActual: EstadoAnim = 'reposo';
const tmp = new THREE.Vector3();

function reproducirTodos(estado: EstadoAnim): void {
  estadoActual = estado;
  for (const a of actores) a.animador.reproducir(estado, { indice: combo, direccion: 'atras' });
  if (estado === 'atacar') combo++;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#panel button')) b.classList.toggle('activo', b.dataset.estado === estado);
}

async function iniciar(): Promise<void> {
  const t0 = performance.now();
  await cargador.precargar(FILA.map((f) => f.id), (f) => (info.textContent = `Cargando ${(f * 100).toFixed(0)} %`));
  const ms = performance.now() - t0;
  FILA.forEach((f, i) => {
    const a = cargador.crear(f.id, f.op);
    a.raiz.position.set((i - (FILA.length - 1) / 2) * 1.45, 0, 0);
    a.raiz.rotation.y = Math.PI; // rumbo π = mirar a +Z (hacia la cámara)
    escena.add(a.raiz);
    // Flecha en el suelo: rumbo del actor (−Z local del contenedor). Debe salir por delante del personaje.
    const flecha = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 8), new THREE.MeshBasicMaterial({ color: 0xffcc33 }));
    flecha.rotation.x = -Math.PI / 2;
    flecha.position.set(0, 0.05, -0.75);
    a.raiz.add(flecha);
    const punta = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    escena.add(punta);
    puntas.push(punta);
    actores.push(a);
  });
  const panel = document.getElementById('panel')!;
  for (const [estado, tecla] of ESTADOS) {
    const b = document.createElement('button');
    b.textContent = `${tecla} ${estado}`;
    b.dataset.estado = estado;
    b.onclick = () => reproducirTodos(estado);
    panel.append(b);
  }
  window.addEventListener('keydown', (e) => {
    const par = ESTADOS.find(([, t]) => t === e.key);
    if (par) reproducirTodos(par[0]);
  });
  const alturas = FILA.map((f) => `${f.id} ${cargador.altura(f.id).toFixed(2)} m`).join(' · ');
  console.info(`[banco] cargado en ${ms.toFixed(0)} ms · ${alturas}`);
  reproducirTodos('reposo');
  renderer.setAnimationLoop(fotograma);
}

function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  for (let i = 0; i < actores.length; i++) {
    const a = actores[i]!;
    a.animador.update(dt);
    a.raiz.updateMatrixWorld();
    a.puntaArma(tmp);
    puntas[i]!.position.copy(tmp);
  }
  renderer.render(escena, camara);
  const an = actores[0]?.animador as AnimadorKayKit | undefined;
  info.textContent =
    `estado ${estadoActual} · clip(caballero) ${an?.clipActual ?? ''} · progreso ${(an?.progreso ?? 0).toFixed(2)} · ` +
    `terminado ${an?.terminado ?? false} · llamadas ${renderer.info.render.calls} · triángulos ${renderer.info.render.triangles}`;
}

/** Acceso para Playwright. */
declare global {
  interface Window {
    __banco?: {
      reproducir(estado: EstadoAnim): void;
      locomocion(v: number): void;
      /** Cámara cerca del actor i, desde un lado (lado = 1) o de frente (lado = 0). */
      enfocar(i: number, lado: number): void;
      estado(): { listo: boolean; clips: string[]; progreso: number[]; terminado: boolean[]; alturas: Record<string, number> };
    };
  }
}
window.__banco = {
  reproducir: reproducirTodos,
  locomocion: (v) => {
    for (const a of actores) a.animador.locomocion(v);
  },
  enfocar: (i, lado) => {
    const a = actores[i];
    if (!a) return;
    const p = a.raiz.position;
    if (lado) camara.position.set(p.x + 4.5 * Math.sign(lado), 1.6, p.z - 0.4);
    else camara.position.set(p.x, 1.6, p.z + 4.5);
    camara.lookAt(p.x, 0.7, p.z - 0.4);
  },
  estado: () => ({
    listo: actores.length === FILA.length,
    clips: actores.map((a) => (a.animador as AnimadorKayKit).clipActual),
    progreso: actores.map((a) => a.animador.progreso),
    terminado: actores.map((a) => a.animador.terminado),
    alturas: Object.fromEntries(FILA.map((f) => [f.id, cargador.altura(f.id)])),
  }),
};

iniciar().catch((e: unknown) => {
  console.error(e);
  info.textContent = `Error: ${String(e)}`;
});

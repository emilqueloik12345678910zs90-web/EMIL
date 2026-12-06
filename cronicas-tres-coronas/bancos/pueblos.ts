// Banco de pueblos (entrega 2): Castelvar, Robledo y los demás asentamientos, cruces con carteles, puentes y lugares
// de interés con el mismo código que el juego (`crearPueblos`), sobre un MundoAbierto falso mínimo (altura =
// `alturaBase` de mundo.ts, celdas 3×3 con detalle y 5×5 lejos alrededor del punto de vista), con el cielo del juego
// (`crearCielo`), el bloom y el clima (humo de chimeneas y de la granja).
//
// Parámetros: ?pueblo=castelvar|robledo|vadoclaro|norhelm|escarcha|lunargenta|hojaverde|grakhar
// · ?vista=plaza|puerta-sur|aire · ?cruce=0..8 · ?lugar=<id de LUGARES> · ?hora=7.25 · ?q=low|med|high
// · ?bloom=0|1 · ?sinHeroe · ?captura (oculta el panel).
import * as THREE from 'three';
import { crearCargadorPersonajes, type ModeloActor } from '../src/actors';
import { EQUIPO_HEROICO } from '../src/content/feel';
import {
  INICIO,
  LUGARES,
  MURALLA_CASTELVAR,
  PUEBLO_POR_ID,
  aguaEn,
  alturaBase,
  biomaEn,
  RECORRIDOS,
  crucesDeCaminos,
  lineaPropia,
  rectDeEdificio,
  regionEn,
} from '../src/content/mundo';
import { EventBus } from '../src/core/events';
import type { Services } from '../src/core/modules';
import { claveCelda, TAM_CELDA, type MundoAbierto, type NivelCelda, type ProveedorCelda } from '../src/core/mundo';
import { parseParams } from '../src/core/params';
import { QualityManager } from '../src/core/quality';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { bloomDeUrl, crearPost } from '../src/render/post';
import { aplicarLuzBorde, aplicarNieblaPico, crearCielo } from '../src/render/sky';
import { crearClima } from '../src/render/vfx/clima';
import { crearPueblos, type TramoCalle } from '../src/world/pueblos';
import type { Fisica } from '../src/physics/types';
import { Suelos } from '../src/world/pueblos/suelos';

const q = new URLSearchParams(location.search);
if (q.has('captura')) document.body.classList.add('captura');
const params = parseParams(location.search);
const bus = new EventBus();
const quality = new QualityManager(bus, params.quality ?? 'med');
const hora = q.has('hora') ? Number(q.get('hora')) : 11;
const clock = new GameClock(bus, { horaInicial: hora, minutosRealesPorDia: 24 * 60 });
clock.pausado = true;
const s: Services = { bus, clock, rng: new Rng(1) };

const renderer = new THREE.WebGLRenderer({ antialias: quality.ajustes.antialias, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = quality.ajustes.sombras;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
renderer.setPixelRatio(quality.pixelRatio(window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight, false);
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 3000);
const cielo = crearCielo(escena, quality, () => camara);
cielo.init(s);
cielo.horaFija = hora;
const post = crearPost(renderer, quality, { bloom: bloomDeUrl(location.search) });
const info = document.getElementById('info')!;

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Punto de vista
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

interface Vista {
  // (mutable: ?cam= lo cambia)
  /** Centro de la carga de celdas. */
  cx: number;
  cz: number;
  cam: THREE.Vector3;
  mira: THREE.Vector3;
  heroe: { x: number; z: number; rot: number } | null;
}

const H = (x: number, z: number): number => alturaBase(x, z);
const v3 = (x: number, dy: number, z: number): THREE.Vector3 => new THREE.Vector3(x, H(x, z) + dy, z);

function vista(): Vista {
  const lugar = q.get('lugar');
  const cruce = q.get('cruce');
  if (lugar) {
    const l = LUGARES.find((u) => u.id === lugar) ?? LUGARES[0]!;
    const d = Math.max(20, l.radio * 1.1);
    return { cx: l.x, cz: l.z, cam: v3(l.x + d * 0.7, 6, l.z + d * 0.9), mira: v3(l.x, 4, l.z), heroe: { x: l.x + d * 0.5, z: l.z + d * 0.62, rot: Math.atan2(-0.7, -0.9) } };
  }
  if (cruce !== null) {
    const c = crucesDeCaminos()[Number(cruce)] ?? crucesDeCaminos()[0]!;
    const r0 = c.destinos[0]?.rot ?? 0;
    // De frente a la primera tablilla (normal (−dz, dx)), un poco de lado.
    const nx = -Math.cos(r0);
    const nz = Math.sin(r0);
    const p = c.poste;
    const cam = v3(p.x + nx * 4.2 + Math.sin(r0) * 1.6, 2.1, p.z + nz * 4.2 + Math.cos(r0) * 1.6);
    return { cx: p.x, cz: p.z, cam, mira: v3(p.x + Math.sin(r0) * 0.8, 2.2, p.z + Math.cos(r0) * 0.8), heroe: { x: p.x + nx * 0.9 - Math.sin(r0) * 1.5, z: p.z + nz * 0.9 - Math.cos(r0) * 1.5, rot: Math.atan2(-nx, -nz) } };
  }
  const id = q.get('pueblo') ?? 'castelvar';
  const p = PUEBLO_POR_ID[id] ?? PUEBLO_POR_ID.castelvar!;
  const tipo = q.get('vista') ?? 'plaza';
  if (tipo === 'aire') {
    return { cx: p.x, cz: p.z, cam: v3(p.x - p.radioDiseno * 0.55, 55, p.z + p.radioDiseno * 0.85), mira: v3(p.x + p.radioDiseno * 0.1, 0, p.z - p.radioDiseno * 0.1), heroe: null };
  }
  if (p.id === 'castelvar') {
    if (tipo === 'puerta-sur') {
      const g = MURALLA_CASTELVAR.puertas.find((u) => u.id === 'sur')!;
      // Fuera de la puerta, mirando al norte-noreste: la puerta y, al fondo, el Pico (1450, −450).
      return { cx: g.x, cz: g.z - 40, cam: v3(g.x - 17, 2.4, g.z + 40), mira: v3(g.x + 6, 7.5, g.z - 6), heroe: { x: g.x - 9, z: g.z + 29, rot: Math.atan2(15, -60) } };
    }
    const plaza = p.plazas.find((z) => z.id === 'plaza-mercado') ?? p.plazas[0]!;
    const c = plaza.zona.forma === 'rect' ? plaza.zona.rect : plaza.zona;
    return { cx: c.x, cz: c.z, cam: v3(c.x + 2.5, 3.4, c.z + 25), mira: v3(c.x - 3, 4, c.z - 12), heroe: { x: c.x + 1.2, z: c.z + 17, rot: Math.PI + 0.25 } };
  }
  if (p.id === 'robledo') {
    // Postal 2: arranque del juego, mirando a la granja quemada pasando junto al roble.
    const dx = INICIO.mira.x - INICIO.x;
    const dz = INICIO.mira.z - INICIO.z;
    const l = Math.hypot(dx, dz);
    const ux = dx / l;
    const uz = dz / l;
    return {
      cx: p.x,
      cz: p.z,
      cam: v3(INICIO.x - ux * 6.5 - uz * 1.4, 2.6, INICIO.z - uz * 6.5 + ux * 1.4),
      mira: v3(INICIO.x + ux * 30, 4, INICIO.z + uz * 30),
      heroe: { x: INICIO.x, z: INICIO.z, rot: INICIO.rotY },
    };
  }
  const pl = p.plazas[0];
  const c = pl ? (pl.zona.forma === 'rect' ? pl.zona.rect : pl.zona) : { x: p.x, z: p.z };
  // Dirección más despejada (lejos de los edificios) para la cámara, a 30 m del centro de la plaza.
  let mejor = { a: 0, libre: -Infinity };
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    let libre = Infinity;
    for (let t = 0.3; t <= 1; t += 0.1) {
      const x = c.x + Math.sin(a) * 30 * t;
      const z = c.z + Math.cos(a) * 30 * t;
      for (const e of p.edificios) {
        const r = rectDeEdificio(e);
        libre = Math.min(libre, Math.hypot(x - e.x, z - e.z) - Math.hypot(r.ancho, r.fondo) / 2);
      }
    }
    if (libre > mejor.libre) mejor = { a, libre };
  }
  const dx = Math.sin(mejor.a);
  const dz = Math.cos(mejor.a);
  return { cx: c.x, cz: c.z, cam: v3(c.x + dx * 30, 7, c.z + dz * 30), mira: v3(c.x - dx * 6, 3, c.z - dz * 6), heroe: { x: c.x + dx * 18, z: c.z + dz * 18, rot: Math.atan2(-dx, -dz) } };
}

const V = vista();
// ?cam=x,y,z,tx,ty,tz: encuadre libre (y sobre el suelo).
if (q.has('cam')) {
  const [x, y, z, tx, ty, tz] = q.get('cam')!.split(',').map(Number) as [number, number, number, number, number, number];
  V.cam = v3(x, y, z);
  V.mira = v3(tx, ty, tz);
  V.cx = tx;
  V.cz = tz;
  if (V.heroe && !q.has('heroeFijo')) V.heroe = { x: x + (tx - x) * 0.25, z: z + (tz - z) * 0.25, rot: Math.atan2(x - tx, z - tz) };
}
camara.position.copy(V.cam);
camara.lookAt(V.mira);

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// MundoAbierto falso mínimo + terreno de prueba
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

const proveedores: ProveedorCelda[] = [];
const cargadas = new Map<string, NivelCelda>();
const mundo: MundoAbierto = {
  id: 'mundo-falso',
  consulta: { altura: alturaBase, bioma: biomaEn, region: regionEn, agua: aguaEn },
  foco: { x: V.cam.x, y: V.cam.y, z: V.cam.z },
  registrar(p) {
    proveedores.push(p);
  },
  cargadas,
  async prepararEn(x, z) {
    const ci = Math.floor(x / TAM_CELDA);
    const cj = Math.floor(z / TAM_CELDA);
    const promesas: Promise<void>[] = [];
    for (let di = -2; di <= 2; di++) {
      for (let dj = -2; dj <= 2; dj++) {
        const c = { i: ci + di, j: cj + dj };
        const nivel: NivelCelda = Math.abs(di) <= 1 && Math.abs(dj) <= 1 ? 'detalle' : 'lejos';
        cargadas.set(claveCelda(c), nivel);
        for (const p of proveedores) promesas.push(Promise.resolve(p.cargar(c, nivel)));
      }
    }
    await Promise.all(promesas);
  },
  picoCargaMs: () => 0,
  init() {},
};

let matPico: THREE.MeshStandardMaterial | null = null;

/** Brillo de lava del Pico (como en bancos/luz.ts): cráter y ríos encendidos. */
function mapaLava(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 256);
  const grad = g.createLinearGradient(0, 0, 0, 60);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(1, '#000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 60);
  g.strokeStyle = '#b0b0b0';
  g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    let x = 10 + i * 21;
    g.moveTo(x, 30);
    for (let y = 30; y < 170; y += 12) {
      x += Math.sin(y * 0.09 + i) * 4;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Caminos del mundo cerca del punto de vista (en el juego los pinta el terreno; aquí, para las postales). */
function caminosBanco(cx: number, cz: number): THREE.Object3D[] {
  const tramos: TramoCalle[] = [];
  for (const r of RECORRIDOS) {
    const pts = lineaPropia(r).puntos;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1]!;
      const b = pts[k]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4));
      for (let t = 0; t < n; t++) {
        const ax = a.x + ((b.x - a.x) * t) / n;
        const az = a.z + ((b.z - a.z) * t) / n;
        const bx = a.x + ((b.x - a.x) * (t + 1)) / n;
        const bz = a.z + ((b.z - a.z) * (t + 1)) / n;
        if (Math.hypot(ax - cx, az - cz) < 320) tramos.push({ ax, az, bx, bz, ancho: r.ancho, suelo: r.suelo });
      }
    }
  }
  return new Suelos(`${import.meta.env.BASE_URL}assets/mundo/`).construir(tramos, [], [], alturaBase);
}

function terreno(cx: number, cz: number): THREE.Object3D[] {
  const lado = 640;
  const paso = 2.5;
  const n = Math.round(lado / paso);
  const x0 = Math.round((cx - lado / 2) / paso) * paso;
  const z0 = Math.round((cz - lado / 2) / paso) * paso;
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  const col = new Float32Array((n + 1) * (n + 1) * 3);
  const uv = new Float32Array((n + 1) * (n + 1) * 2);
  const agua = new Float32Array((n + 1) * (n + 1)).fill(NaN);
  const c = new THREE.Color();
  const tintes: Record<string, number> = { prado: 0xffffff, bosque: 0xd8e6c8, taiga: 0xc8d4c0, nieve: 0xffffff, bosqueAntiguo: 0xc6dcb8, ceniza: 0xffffff, orilla: 0xd8d0b0, montana: 0xa8a49a };
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * paso;
      const z = z0 + j * paso;
      const k = j * (n + 1) + i;
      pos.set([x, alturaBase(x, z), z], k * 3);
      c.setHex(tintes[biomaEn(x, z)] ?? 0xffffff);
      const r = 0.9 + 0.1 * Math.sin(x * 0.13 + z * 0.07) * Math.cos(z * 0.11);
      col.set([c.r * r, c.g * r, c.b * r], k * 3);
      uv.set([x / 4, -z / 4], k * 2);
      const a = aguaEn(x, z);
      if (a !== null) agua[k] = a;
    }
  }
  const idx: number[] = [];
  const idxAgua: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + 1;
      const d = a + n + 1;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
      if (!Number.isNaN(agua[a]!) || !Number.isNaN(agua[b]!) || !Number.isNaN(agua[d]!) || !Number.isNaN(agua[e]!)) idxAgua.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const bioma = biomaEn(cx, cz);
  const suelo = bioma === 'nieve' ? 'nieve' : bioma === 'ceniza' ? 'ceniza' : bioma === 'bosqueAntiguo' ? 'musgo' : 'hierba';
  const tl = new THREE.TextureLoader();
  const base = `${import.meta.env.BASE_URL}assets/mundo/suelo/`;
  const tex = tl.load(`${base}${suelo}_color.webp`);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const nor = tl.load(`${base}${suelo}_normal.webp`);
  nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
  const malla = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, normalMap: nor, vertexColors: true, roughness: 0.95 }));
  malla.receiveShadow = true;
  malla.name = 'terreno-banco';
  const out: THREE.Object3D[] = [malla];
  if (idxAgua.length) {
    // Triángulos con agua en algún vértice, a la altura del agua de ese triángulo (sin muros entre niveles).
    const pa = new Float32Array(idxAgua.length * 3);
    for (let t = 0; t < idxAgua.length; t += 3) {
      let nivel = -Infinity;
      for (let k = 0; k < 3; k++) {
        const w = agua[idxAgua[t + k]!]!;
        if (!Number.isNaN(w)) nivel = Math.max(nivel, w);
      }
      for (let k = 0; k < 3; k++) {
        const v = idxAgua[t + k]!;
        pa.set([pos[v * 3]!, nivel - 0.05, pos[v * 3 + 2]!], (t + k) * 3);
      }
    }
    const ga = new THREE.BufferGeometry();
    ga.setAttribute('position', new THREE.BufferAttribute(pa, 3));
    ga.computeVertexNormals();
    const ma = new THREE.Mesh(ga, new THREE.MeshStandardMaterial({ color: 0x3f6f84, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }));
    ma.name = 'agua-banco';
    out.push(ma);
  }
  // Pico Ceniciento y montañas del borde (como en el banco de luz).
  matPico = new THREE.MeshStandardMaterial({ color: 0x2e2628, roughness: 1, emissiveMap: mapaLava() });
  aplicarNieblaPico(matPico);
  const pico = new THREE.Mesh(new THREE.ConeGeometry(560, 900, 48, 1, true), matPico);
  pico.position.set(1450, 450 - 30, -450);
  pico.name = 'pico-banco';
  out.push(pico);
  const matMonte = new THREE.MeshStandardMaterial({ color: 0x5e6670, roughness: 1 });
  for (const [x, z, r, h] of [
    [-300, -1600, 600, 520],
    [500, -1700, 500, 460],
    [-1600, -300, 600, 500],
    [-1500, 700, 500, 380],
  ] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), matMonte);
    m.position.set(x, h / 2 - 20, z);
    m.name = 'monte-banco';
    out.push(m);
  }
  return out;
}

const decorado = [...terreno(V.cx, V.cz), ...caminosBanco(V.cx, V.cz)];
for (const o of decorado) escena.add(o);

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Pueblos, clima y héroe
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

const clima = crearClima({ escena, camara: () => camara, bus, calidad: quality, alturaSuelo: alturaBase, automatico: false });
const CAPA_SOMBRA = 5;
if (!q.has('sombraPlena')) cielo.sol.shadow.camera.layers.enable(CAPA_SOMBRA);
// Física falsa que solo cuenta colisionadores por grupo (el banco no carga Rapier).
const gruposFisica = new Map<string, number>();
const fisicaFalsa = {
  anadirCaja: (_c: THREE.Vector3, _m: THREE.Vector3, _r?: number, g = '') => gruposFisica.set(g, (gruposFisica.get(g) ?? 0) + 1),
  anadirCilindro: (_c: THREE.Vector3, _r: number, _h: number, g = '') => gruposFisica.set(g, (gruposFisica.get(g) ?? 0) + 1),
  quitarGrupo: (g: string) => gruposFisica.delete(g),
} as unknown as Fisica;
const pueblos = crearPueblos({ escena, fisica: fisicaFalsa, mundo, bus, calidad: quality, clima, ...(q.has('sombraPlena') ? {} : { capaSombra: CAPA_SOMBRA }) });
pueblos.fijarHora(hora);
clima.fijarHora(hora);

const cargador = crearCargadorPersonajes();
let heroe: ModeloActor | null = null;
let listo = false;

async function iniciar(): Promise<void> {
  await clima.init(s);
  clima.forzar('despejado', 0);
  const t0 = performance.now();
  await mundo.prepararEn(V.cx, V.cz);
  const tCarga = performance.now() - t0;
  if (V.heroe && !q.has('sinHeroe')) {
    const e = EQUIPO_HEROICO.guerrero;
    await cargador.precargar([e.modelo]);
    heroe = cargador.crear(e.modelo, { estilo: e.estilo, equipo: [...e.equipo] });
    heroe.raiz.position.set(V.heroe.x, alturaBase(V.heroe.x, V.heroe.z), V.heroe.z);
    heroe.raiz.rotation.y = V.heroe.rot;
    heroe.raiz.traverse((o) => (o.castShadow = true));
    aplicarLuzBorde(heroe.raiz);
    escena.add(heroe.raiz);
    heroe.animador.reproducir('reposo', { indice: 0 });
  }
  bus.emit('regionCambiada', { region: regionEn(V.cx, V.cz), bioma: biomaEn(V.cx, V.cz) });
  cielo.render!(30, 0);
  // El humo necesita unos segundos para subir.
  for (let i = 0; i < 40; i++) {
    clima.update!(0.25);
    clima.render!(0.25, 0);
  }
  if (q.has('modelos')) for (const m of pueblos.catalogo.lista()) console.info(`[banco modelos] ${m.id} ${m.triangulos}/${m.triangulosLejos}`);
  console.info(`[banco pueblos] carga ${tCarga.toFixed(0)} ms`, pueblos.estadisticas());
  listo = true;
  renderer.setAnimationLoop(fotograma);
}

let ultimo = performance.now();
function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  dibujar(dt);
}

let medida = { total: 0, triTotal: 0, pueblos: 0, triPueblos: 0 };

function dibujar(dt: number): void {
  mundo.foco.x = camara.position.x;
  mundo.foco.y = camara.position.y;
  mundo.foco.z = camara.position.z;
  cielo.objetivo.copy(heroe ? heroe.raiz.position : V.mira);
  heroe?.animador.update(dt);
  cielo.render!(dt, 0);
  if (matPico) {
    matPico.emissive.copy(cielo.pico.color);
    matPico.emissiveIntensity = cielo.pico.intensidad;
  }
  clima.update!(dt);
  clima.render!(dt, 0);
  pueblos.render(dt);
  renderer.info.reset();
  post.dibujar(escena, camara, dt);
  medida.total = renderer.info.render.calls;
  medida.triTotal = renderer.info.render.triangles;
  const e = pueblos.estadisticas();
  info.textContent =
    `${q.get('pueblo') ?? q.get('lugar') ?? (q.has('cruce') ? `cruce ${q.get('cruce')}` : 'castelvar')} · ${q.get('vista') ?? 'plaza'} · hora ${hora} · ${quality.nivel} · bloom ${post.activo ? 'sí' : 'no'}\n` +
    `llamadas ${medida.total} (pueblos ${medida.pueblos}) · triángulos ${medida.triTotal.toLocaleString('es')} (pueblos ${medida.triPueblos.toLocaleString('es')})\n` +
    `celdas ${e.celdas} · lotes ${e.lotes} · instancias ${e.instancias} · suelos ${e.mallasSuelo} · humos ${e.humos}`;
}

/** Llamadas y triángulos solo de `pueblos` (sin terreno de banco, cielo, héroe ni clima), con sombras y bloom. */
function medirPueblos(): void {
  const ocultos: THREE.Object3D[] = [];
  for (const o of escena.children) {
    if (o === pueblos.raiz || (o as THREE.Light).isLight) continue;
    if (o.visible) {
      o.visible = false;
      ocultos.push(o);
    }
  }
  renderer.info.reset();
  post.dibujar(escena, camara, 0);
  medida.pueblos = renderer.info.render.calls;
  medida.triPueblos = renderer.info.render.triangles;
  for (const o of ocultos) o.visible = true;
  renderer.info.reset();
  post.dibujar(escena, camara, 0);
  medida.total = renderer.info.render.calls;
  medida.triTotal = renderer.info.render.triangles;
}

declare global {
  interface Window {
    __banco?: {
      listo(): boolean;
      avanzar(t: number): void;
      medir(): typeof medida & { estadisticas: ReturnType<typeof pueblos.estadisticas> };
      /** Libera todas las celdas y las vuelve a cargar: memoria de GPU antes, vacía y después (fugas). */
      ciclo(): Promise<{ antes: string; vacio: string; despues: string; estadisticasVacio: ReturnType<typeof pueblos.estadisticas>; gruposFisicaVacio: number; gruposFisica: string }>;
    };
  }
}
const memoria = (): string => {
  dibujar(0.016);
  const m = renderer.info.memory;
  return `geometrías ${m.geometries} · texturas ${m.textures} · programas ${renderer.info.programs?.length ?? 0}`;
};
window.__banco = {
  ciclo: async () => {
    const antes = memoria();
    for (const k of [...cargadas.keys()]) {
      const [i, j] = k.split(',').map(Number) as [number, number];
      for (const p of proveedores) p.liberar({ i, j });
      cargadas.delete(k);
    }
    const vacio = memoria();
    const estadisticasVacio = pueblos.estadisticas();
    const gruposFisicaVacio = gruposFisica.size;
    await mundo.prepararEn(V.cx, V.cz);
    const despues = memoria();
    return { antes, vacio, despues, estadisticasVacio, gruposFisicaVacio, gruposFisica: [...gruposFisica].map(([g, n]) => `${g}:${n}`).join(' ') };
  },
  listo: () => listo,
  avanzar: (t) => dibujar(t),
  medir: () => {
    dibujar(0.016);
    medirPueblos();
    dibujar(0.016);
    return { ...medida, estadisticas: pueblos.estadisticas() };
  },
};
setInterval(() => {
  if (listo) medirPueblos();
}, 3000);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
});

iniciar().catch((err: unknown) => {
  console.error(err);
  info.textContent = `Error: ${String(err)}`;
});

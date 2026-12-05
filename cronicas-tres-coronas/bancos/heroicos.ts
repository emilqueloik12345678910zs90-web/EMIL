// Banco de personajes heroicos (entrega 1b): héroes por clase, razas o enemigos en fila, con un esqueleto al lado
// para comparar tamaños. Parámetros: ?fila=clases|razas|enemigos|par · ?anim=reposo|andar|correr|atacar|… · ?cerca=N (encuadra
// la cabeza del personaje N). Página suelta para `vite dev`; sirve para las capturas.
import * as THREE from 'three';
import { ENEMIGOS } from '../src/content/feel';
import { crearCargadorPersonajes, type EstadoAnim, type IdModelo, type ModeloActor, type OpcionesModelo } from '../src/actors';
import { EQUIPO_HEROICO } from '../src/content/feel';
import { AGARRE } from '../src/actors/heroicos';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x7d9cbc);
escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6));
const sol = new THREE.DirectionalLight(0xfff4e0, 2.6);
sol.position.set(4, 9, 7);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
// Igual que el sol del juego (src/render/sky.ts): sin esto, franjas de autosombra en los personajes.
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.04;
Object.assign(sol.shadow.camera, { left: -10, right: 10, top: 6, bottom: -6 });
escena.add(sol);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: 0x5d6b4a, roughness: 1 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(suelo);

const camara = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 100);

type Fila = { id: IdModelo; op: OpcionesModelo; etiqueta: string }[];
const CLASES: Fila = (Object.keys(EQUIPO_HEROICO) as (keyof typeof EQUIPO_HEROICO)[]).map((c) => ({
  id: EQUIPO_HEROICO[c].modelo,
  op: { estilo: EQUIPO_HEROICO[c].estilo, equipo: [...EQUIPO_HEROICO[c].equipo] },
  etiqueta: c,
}));
const RAZAS: Fila = (['raza-humano', 'raza-elfo', 'raza-enano', 'raza-orco', 'raza-draconido'] as const).map((id) => ({
  id,
  op: { estilo: '1H', equipo: [] },
  etiqueta: id.slice(5),
}));
const deEnemigo = (v: keyof typeof ENEMIGOS): Fila[number] => {
  const e = ENEMIGOS[v];
  return { id: e.modelo as IdModelo, op: { estilo: e.estilo, armaDerecha: e.arma, armaIzquierda: e.escudo } as OpcionesModelo, etiqueta: v };
};
const ESQ = deEnemigo('guerrero');
const ENEMIGOS_FILA: Fila = (Object.keys(ENEMIGOS) as (keyof typeof ENEMIGOS)[]).map(deEnemigo);
// ?fila=par&clase=mago → solo el héroe de esa clase y el esqueleto, de cerca.
const PAR = q.get('fila') === 'par';
const FILA: Fila = PAR
  ? [CLASES.find((c) => c.etiqueta === (q.get('clase') ?? 'guerrero'))!, ESQ]
  : q.get('fila') === 'enemigos'
    ? [CLASES[0]!, ...ENEMIGOS_FILA]
    : [...(q.get('fila') === 'razas' ? RAZAS : CLASES), ESQ];

// ?agarre=x,y,z,rx,ry,rz,escala (mano derecha; la izquierda en espejo) para ajustar AGARRE a ojo.
if (q.has('agarre')) {
  const v = q.get('agarre')!.split(',').map(Number);
  AGARRE.r.posicion = [v[0]!, v[1]!, v[2]!];
  AGARRE.r.rotacion = [v[3]!, v[4]!, v[5]!];
  AGARRE.l.posicion = [-v[0]!, v[1]!, v[2]!];
  AGARRE.l.rotacion = [v[3]!, -v[4]!, -v[5]!];
  AGARRE.escala = v[6] ?? AGARRE.escala;
}
const cargador = crearCargadorPersonajes();
const info = document.getElementById('info')!;
const actores: ModeloActor[] = [];
let ultimo = performance.now();

async function iniciar(): Promise<void> {
  await cargador.precargar([...new Set(FILA.map((f) => f.id))], (f) => (info.textContent = `Cargando ${(f * 100).toFixed(0)} %`));
  const sep = 1.05;
  FILA.forEach((f, i) => {
    const a = cargador.crear(f.id, f.op);
    a.raiz.position.set((i - (FILA.length - 1) / 2) * sep, 0, 0);
    a.raiz.rotation.y = Math.PI + (q.has('giro') ? Number(q.get('giro')) : 0.35);
    escena.add(a.raiz);
    actores.push(a);
  });
  if (q.has('sinNormal') || q.has('sinColor'))
    escena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || !(o as THREE.Mesh).isMesh) return;
      if (q.has('sinNormal')) m.normalMap = null;
      if (q.has('sinColor')) m.map = null;
      m.needsUpdate = true;
    });
  const anim = (q.get('anim') ?? 'reposo') as EstadoAnim;
  for (const a of actores) {
    if (anim === 'andar' || anim === 'correr') a.animador.locomocion(anim === 'andar' ? 1 : 2);
    else a.animador.reproducir(anim, { indice: 0 });
  }
  const cerca = q.get('cerca');
  if (cerca !== null) {
    const a = actores[Number(cerca)]!;
    a.raiz.rotation.y = Math.PI + Number(q.get('giro') ?? 0.5);
    const h = a.hueso('head')!;
    a.raiz.updateMatrixWorld(true);
    const p = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld);
    camara.position.set(p.x, p.y + 0.05, p.z + 0.75);
    camara.lookAt(p.x, p.y + 0.06, p.z);
  } else if (q.has('cam')) {
    const c = q.get('cam')!.split(',').map(Number);
    camara.position.set(c[0]!, c[1]!, c[2]!);
    camara.lookAt(c[3]!, c[4]!, c[5]!);
  } else if (PAR) {
    camara.position.set(0, 1.15, 3.6);
    camara.lookAt(0, 0.95, 0);
  } else {
    camara.position.set(0, 1.25, 7.2);
    camara.lookAt(0, 0.95, 0);
  }
  const alturas = FILA.map((f) => `${f.etiqueta} ${cargador.altura(f.id).toFixed(2)} m`).join(' · ');
  info.textContent = alturas;
  renderer.setAnimationLoop(fotograma);
}

function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  for (const a of actores) a.animador.update(dt);
  renderer.render(escena, camara);
}

declare global {
  interface Window {
    __banco?: { cajas(): string[]; listo(): boolean; avanzar(t: number): void; info(): { llamadas: number; triangulos: number; alturas: string } };
  }
}
window.__banco = {
  cajas: () =>
    actores.map((a) => {
      const c = new THREE.Box3().setFromObject(a.raiz, true);
      const h = a.hueso('head');
      const ph = h ? new THREE.Vector3().setFromMatrixPosition(h.matrixWorld) : null;
      return `${c.min.toArray().map((x) => x.toFixed(2))} → ${c.max.toArray().map((x) => x.toFixed(2))} cabeza ${ph?.toArray().map((x) => x.toFixed(2))}`;
    }),
  listo: () => actores.length === FILA.length,
  avanzar: (t) => {
    for (const a of actores) a.animador.update(t);
    renderer.render(escena, camara);
  },
  info: () => ({ llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, alturas: info.textContent ?? '' }),
};

iniciar().catch((e: unknown) => {
  console.error(e);
  info.textContent = `Error: ${String(e)}`;
});

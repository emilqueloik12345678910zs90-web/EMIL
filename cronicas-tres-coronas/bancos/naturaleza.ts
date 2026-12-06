// Banco de naturaleza (entrega 2): especies de `NATURALEZA` en fila junto a un héroe de 1,8 m, con su LOD y su
// impostor al lado, sobre un suelo de `SUELOS`. Luz como en bancos/heroicos.ts.
// Parámetros: ?especie=roble (una especie: variantes + LOD + impostor) · ?grupo=arboles|plantas|rocas|todo
// · ?suelo=hierba|…|todos · ?cam=x,y,z,tx,ty,tz · ?sinHeroe · ?modo=lod|impostor (todo el grupo en ese nivel).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { NATURALEZA, SUELOS, type IdEspecie, type IdSuelo } from '../src/core/catalogo-mundo';
import { crearCargadorPersonajes, type ModeloActor } from '../src/actors';
import { EQUIPO_HEROICO } from '../src/content/feel';

const q = new URLSearchParams(location.search);
const BASE = `${import.meta.env.BASE_URL}assets/mundo/`;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const escena = new THREE.Scene();
const cielo = new THREE.Color(0x8fb2d4);
escena.background = cielo;
escena.fog = new THREE.Fog(0xb8cde0, 60, 260);
escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6));
const sol = new THREE.DirectionalLight(0xfff4e0, 2.6);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.04;
escena.add(sol, sol.target);

const camara = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 600);
const info = document.getElementById('info')!;
const cargador = new GLTFLoader();
cargador.setMeshoptDecoder(MeshoptDecoder);
const texturas = new THREE.TextureLoader();

const GRUPOS: Record<string, IdEspecie[]> = {
  arboles: ['roble', 'pino', 'retorcido', 'seco', 'pino-nevado', 'arbol-palido', 'roble-grande'],
  plantas: ['arbusto', 'helecho', 'flores', 'hierba', 'setas', 'junco', 'piedras'],
  rocas: ['roca', 'roca-grande', 'piedras', 'arbusto'],
  todo: Object.keys(NATURALEZA) as IdEspecie[],
};

let metrosSuelo: Record<string, { metros: number }> = {};

function suelo(id: IdSuelo, lado: number, repeticionPorDefecto: number): THREE.Mesh {
  const repeticion = metrosSuelo[id]?.metros ?? repeticionPorDefecto;
  const carga = (sufijo: string, color: boolean): THREE.Texture => {
    const t = texturas.load(`${BASE}suelo/${id}_${sufijo}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(lado / repeticion, lado / repeticion);
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(lado, lado),
    new THREE.MeshStandardMaterial({ map: carga('color', true), normalMap: carga('normal', false), roughness: 0.95 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** Copia de un nodo del .glb (v0, v0_lod, impostor…) con sombras. */
function pieza(raiz: THREE.Object3D, nombre: string): THREE.Object3D | null {
  const n = raiz.getObjectByName(nombre);
  if (!n) return null;
  const c = n.clone(true);
  c.position.set(0, 0, 0);
  c.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      // Las hojas (alphaTest) no reciben sombra: con sus normales hacia fuera de la copa saldría acné de sombra;
      // el sombreado interior ya va en los colores de vértice.
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      o.receiveShadow = !(m.alphaTest > 0) || q.has('sombraHojas');
    }
  });
  return c;
}

let heroe: ModeloActor | null = null;
const colocados: THREE.Object3D[] = [];
let triangulosEsc = 0;

async function iniciar(): Promise<void> {
  metrosSuelo = await fetch(`${BASE}suelo/suelos.json`).then((r) => r.json() as Promise<typeof metrosSuelo>).catch(() => ({}));
  const especieUnica = q.get('especie') as IdEspecie | null;
  const idsSuelo = q.get('suelo') ?? 'hierba';
  // ?suelo=todos: solo la rejilla de suelos.
  const lista: IdEspecie[] =
    idsSuelo === 'todos' ? [] : especieUnica ? [especieUnica] : (GRUPOS[q.get('grupo') ?? 'arboles'] ?? GRUPOS.arboles!);
  const glbs = new Map<IdEspecie, THREE.Object3D>();
  await Promise.all(
    lista.map(async (id) => {
      const g = await cargador.loadAsync(`${BASE}naturaleza/${NATURALEZA[id].archivo}.glb`);
      glbs.set(id, g.scene);
    }),
  );

  // Una fila a lo largo de X; cada elemento separado según su anchura.
  const fila: { obj: THREE.Object3D; etiqueta: string }[] = [];
  const modo = q.get('modo');
  for (const id of lista) {
    const raiz = glbs.get(id)!;
    const cat = NATURALEZA[id];
    const n = especieUnica ? cat.variantes : Math.min(cat.variantes, cat.alto > 5 ? 2 : 3);
    for (let v = 0; v < n; v++) {
      const nombre = modo === 'lod' && cat.lod ? `v${v}_lod` : modo === 'impostor' && cat.lod ? 'impostor' : `v${v}`;
      const o = pieza(raiz, nombre);
      if (o) fila.push({ obj: o, etiqueta: `${id}/${nombre}` });
      if (modo === 'impostor' && cat.lod) break;
    }
    if (especieUnica && cat.lod) {
      const l = pieza(raiz, 'v0_lod');
      if (l) fila.push({ obj: l, etiqueta: `${id}/v0_lod` });
      const imp = pieza(raiz, 'impostor');
      if (imp) fila.push({ obj: imp, etiqueta: `${id}/impostor` });
    }
  }
  let x = 0;
  const etiquetas: string[] = [];
  for (const f of fila) {
    const c = new THREE.Box3().setFromObject(f.obj);
    const ancho = Math.max(0.4, c.max.x - c.min.x);
    x += ancho / 2;
    f.obj.position.x = x - (c.min.x + c.max.x) / 2;
    x += ancho / 2 + Math.max(0.3, ancho * 0.12);
    escena.add(f.obj);
    colocados.push(f.obj);
    etiquetas.push(f.etiqueta);
  }
  const desplaz = x / 2;
  for (const o of colocados) o.position.x -= desplaz;

  // Suelo: uno grande o los nueve en rejilla.
  if (idsSuelo === 'todos') {
    SUELOS.forEach((s, i) => {
      const m = suelo(s, 8, 4);
      m.position.set(((i % 3) - 1) * 8.2, 0.01, (Math.floor(i / 3) - 1) * 8.2);
      escena.add(m);
    });
  } else escena.add(suelo(idsSuelo as IdSuelo, 400, 4));

  // Héroe de referencia (1,84 m) delante de la fila.
  const cajaTodo = new THREE.Box3();
  for (const o of colocados) cajaTodo.expandByObject(o);
  if (!q.has('sinHeroe') && idsSuelo !== 'todos') {
    const cp = crearCargadorPersonajes();
    const e = EQUIPO_HEROICO.guerrero;
    await cp.precargar([e.modelo]);
    heroe = cp.crear(e.modelo, { estilo: e.estilo, equipo: [...e.equipo] });
    const primero = colocados[0] ? new THREE.Box3().setFromObject(colocados[0]) : cajaTodo;
    heroe.raiz.position.set(primero.min.x - 0.9, 0, Math.min(2, cajaTodo.max.z + 0.5));
    heroe.raiz.rotation.y = Math.PI + 0.4;
    heroe.animador.reproducir('reposo', { indice: 0 });
    escena.add(heroe.raiz);
    cajaTodo.expandByObject(heroe.raiz);
  }

  // Sol y sombras que abarquen la fila.
  const tam = new THREE.Vector3();
  const centro = new THREE.Vector3();
  if (idsSuelo === 'todos' && colocados.length === 0) cajaTodo.set(new THREE.Vector3(-12, 0, -12), new THREE.Vector3(12, 0.1, 12));
  cajaTodo.getSize(tam);
  cajaTodo.getCenter(centro);
  const r = Math.max(4, tam.length() / 2);
  sol.position.set(centro.x + r * 0.6, r * 1.6, centro.z + r * 1.1);
  sol.target.position.copy(centro);
  Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
  sol.shadow.camera.updateProjectionMatrix();

  if (q.has('cerca') && heroe) {
    // Plano de tercera persona: el héroe en primer término y el primer elemento de la fila detrás.
    const h = heroe.raiz.position;
    if (camara.aspect >= 1) {
      camara.position.set(h.x - 1.5, 2.1, h.z + 6.5);
      camara.lookAt(h.x + 2.2, 3.2, h.z - 2);
    } else {
      camara.position.set(h.x + 1.4, 1.7, h.z + 6.5);
      camara.lookAt(h.x + 1.4, 3.4, h.z - 2);
    }
  } else if (q.has('cam')) {
    const c = q.get('cam')!.split(',').map(Number);
    camara.position.set(c[0]!, c[1]!, c[2]!);
    camara.lookAt(c[3]!, c[4]!, c[5]!);
  } else if (idsSuelo === 'todos' && !colocados.length) {
    camara.position.set(0, 26, 16);
    camara.lookAt(0, 0, 0);
  } else {
    // Encuadre: que quepa la anchura y la altura de la fila según el aspecto de la pantalla.
    const vfov = THREE.MathUtils.degToRad(camara.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camara.aspect);
    if (camara.aspect >= 1) {
      const d = Math.max(tam.y / 2 / Math.tan(vfov / 2), tam.x / 2 / Math.tan(hfov / 2)) * 1.12 + tam.z / 2;
      camara.position.set(centro.x, centro.y + tam.y * 0.12, cajaTodo.max.z + d);
      camara.lookAt(centro.x, centro.y, centro.z);
    } else {
      // En vertical la fila entera no cabe: se encuadra el héroe y los primeros elementos a lo alto.
      const d = (tam.y / 2 / Math.tan(vfov / 2)) * 1.25;
      const x0 = cajaTodo.min.x + Math.min(tam.x / 2, d * Math.tan(hfov / 2) * 0.9);
      camara.position.set(x0, tam.y * 0.45, cajaTodo.max.z + d);
      camara.lookAt(x0, tam.y * 0.42, centro.z);
    }
    if (escena.fog instanceof THREE.Fog) {
      const dc = camara.position.distanceTo(centro);
      escena.fog.near = Math.max(60, dc * 1.2);
      escena.fog.far = Math.max(260, dc * 4);
    }
  }
  camara.far = Math.max(600, camara.position.length() * 4);
  camara.updateProjectionMatrix();
  escena.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry.index) triangulosEsc += m.geometry.index.count / 3;
  });
  info.textContent = `${etiquetas.join(' · ')}\nsuelo ${idsSuelo}`;
  renderer.setAnimationLoop(fotograma);
}

let ultimo = performance.now();
function fotograma(): void {
  const ahora = performance.now();
  const dt = Math.min(0.1, (ahora - ultimo) / 1000);
  ultimo = ahora;
  heroe?.animador.update(dt);
  renderer.render(escena, camara);
}

addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
});

declare global {
  interface Window {
    __banco?: { listo(): boolean; info(): { llamadas: number; triangulos: number; triangulosEscena: number } };
  }
}
let listo = false;
window.__banco = {
  listo: () => listo,
  info: () => ({ llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, triangulosEscena: triangulosEsc }),
};

iniciar()
  .then(() => {
    listo = true;
  })
  .catch((e: unknown) => {
    console.error(e);
    info.textContent = `Error: ${String(e)}`;
  });

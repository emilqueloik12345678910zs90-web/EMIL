// Banco de edificios, muralla y objetos del mundo (entrega 2): todas las piezas de src/core/catalogo-mundo.ts en
// filas, con un maniquí de 1,8 m al lado de cada una. Página suelta para `vite dev`; sirve para las capturas.
// Parámetros: ?id=casa-estrecha,palacio (solo esas) · ?fila=casas|nombre|muralla|objetos · ?noche=1 (ventanas
// encendidas) · ?cam=x,y,z,tx,ty,tz · ?giro=grados (gira cada pieza) · ?vista=frente|tres-cuartos|arriba
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EDIFICIOS, MURALLA, OBJETOS, RUTA_MUNDO } from '../src/core/catalogo-mundo';

const q = new URLSearchParams(location.search);
const NOCHE = q.get('noche') === '1';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

// Luz parecida al juego (como bancos/heroicos.ts); de noche, luna azulada y ambiente bajo.
const escena = new THREE.Scene();
escena.background = new THREE.Color(NOCHE ? 0x1c2440 : 0x7d9cbc);
escena.add(new THREE.HemisphereLight(NOCHE ? 0x5a6a99 : 0xdfe8ff, NOCHE ? 0x1a1a22 : 0x4a4030, NOCHE ? 0.7 : 1.6));
const sol = new THREE.DirectionalLight(NOCHE ? 0x9db4d9 : 0xfff4e0, NOCHE ? 0.6 : 2.6);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.04;
escena.add(sol, sol.target);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x5d6b4a, roughness: 1 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(suelo);
const camara = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 3000);

type Entrada = { id: string; ruta: string };
const casas = Object.entries(EDIFICIOS).filter(([, d]) => d.instanciado);
const nombre = Object.entries(EDIFICIOS).filter(([, d]) => !d.instanciado);
const FILAS: Record<string, Entrada[]> = {
  casas: casas.map(([id, d]) => ({ id, ruta: `edificios/${d.archivo}` })),
  nombre: nombre.map(([id, d]) => ({ id, ruta: `edificios/${d.archivo}` })),
  muralla: Object.entries(MURALLA).map(([id, d]) => ({ id, ruta: `muralla/${d.archivo}` })),
  objetos: OBJETOS.map((id) => ({ id, ruta: `objetos/${id}` })),
};
const todas = Object.values(FILAS).flat();
let lista: Entrada[][];
if (q.has('id')) {
  const ids = q.get('id')!.split(',');
  lista = [todas.filter((e) => ids.includes(e.id))];
} else if (q.has('fila')) lista = [FILAS[q.get('fila')!] ?? []];
else lista = Object.values(FILAS);

/** Maniquí de referencia de 1,8 m (cápsula + cabeza), gris claro. */
function maniqui(): THREE.Object3D {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.8 });
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.0, 4, 12), mat);
  cuerpo.position.y = 0.22 + 0.5 + 0.05;
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat);
  cabeza.position.y = 1.8 - 0.13;
  for (const m of [cuerpo, cabeza]) {
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

const info = document.getElementById('info')!;
const cargador = new GLTFLoader();
cargador.setMeshoptDecoder(MeshoptDecoder);
const cajaTotal = new THREE.Box3();
let cargados = 0;
const medidas: string[] = [];

async function iniciar(): Promise<void> {
  const base = `${import.meta.env.BASE_URL}${RUTA_MUNDO}/`;
  let z = 0;
  for (const fila of lista) {
    const modelos = await Promise.all(
      fila.map((e) =>
        cargador.loadAsync(`${base}${e.ruta}.glb`).then(
          (g) => ({ e, g: g.scene }),
          (err: unknown) => {
            console.error(e.id, err);
            return { e, g: new THREE.Group() };
          },
        ),
      ),
    );
    let x = 0;
    let fondoFila = 0;
    const anchoMax = Number(q.get('ancho') ?? 48);
    for (const { e, g } of modelos) {
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (NOCHE && mat.name === 'Ventana') mat.emissiveIntensity = 3;
      });
      if (q.has('giro')) g.rotation.y = (Number(q.get('giro')) * Math.PI) / 180;
      const caja = new THREE.Box3().setFromObject(g);
      const ancho = Math.max(1, caja.max.x - caja.min.x);
      // Salto de fila si no cabe.
      if (x > 0 && x + ancho > anchoMax) {
        z -= fondoFila + 5;
        x = 0;
        fondoFila = 0;
      }
      // Una sola pieza: en el origen (para encuadrar con ?cam=); varias: en fila.
      const sola = lista.flat().length === 1;
      g.position.set(sola ? 0 : x - caja.min.x, 0, z - (sola ? 0 : caja.max.z));
      escena.add(g);
      const m = maniqui();
      m.position.set((sola ? 0 : x - caja.min.x) + caja.max.x + 0.6, 0, (sola ? caja.max.z : z) + 0.5);
      escena.add(m);
      if (NOCHE)
        g.traverse((o) => {
          if (o.name.startsWith('luz')) {
            const l = new THREE.PointLight(0xffb060, 6, 8, 2);
            l.position.copy(o.position);
            o.parent!.add(l);
          }
        });
      medidas.push(`${e.id} ${(caja.max.x - caja.min.x).toFixed(1)}×${(caja.max.z - caja.min.z).toFixed(1)}×${caja.max.y.toFixed(1)}`);
      x += ancho + 2.5;
      fondoFila = Math.max(fondoFila, caja.max.z - caja.min.z);
      cajaTotal.expandByObject(g);
      cargados++;
    }
    z -= fondoFila + 6;
  }
  encuadrar();
  info.textContent = medidas.join(' · ');
  renderer.setAnimationLoop(() => renderer.render(escena, camara));
}

function encuadrar(): void {
  const c = cajaTotal.getCenter(new THREE.Vector3());
  const t = cajaTotal.getSize(new THREE.Vector3());
  if (q.has('cam')) {
    const v = q.get('cam')!.split(',').map(Number);
    camara.position.set(v[0]!, v[1]!, v[2]!);
    camara.lookAt(v[3]!, v[4]!, v[5]!);
  } else {
    const vista = q.get('vista') ?? 'tres-cuartos';
    const r = Math.max(t.x / camara.aspect, t.y, t.z * 0.7) / (2 * Math.tan((camara.fov * Math.PI) / 360)) + t.z * 0.5;
    const dir = vista === 'frente' ? new THREE.Vector3(0, 0.25, 1) : vista === 'arriba' ? new THREE.Vector3(0.2, 1.4, 1) : new THREE.Vector3(0.55, 0.45, 1);
    camara.position.copy(c).addScaledVector(dir.normalize(), r * 1.05);
    camara.lookAt(c.x, t.y * 0.35, c.z);
  }
  const L = Math.max(t.x, t.z) * 0.7 + 10;
  sol.position.set(c.x + L * 0.4, L, c.z + L * 0.7);
  sol.target.position.copy(c);
  Object.assign(sol.shadow.camera, { left: -L, right: L, top: L, bottom: -L, near: 1, far: L * 3 });
  sol.shadow.camera.updateProjectionMatrix();
}

declare global {
  interface Window {
    __banco?: { listo(): boolean; info(): { llamadas: number; triangulos: number; medidas: string[] } };
  }
}
window.__banco = {
  listo: () => cargados === lista.flat().length,
  info: () => ({ llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, medidas }),
};

iniciar().catch((e: unknown) => {
  console.error(e);
  info.textContent = `Error: ${String(e)}`;
});

// Banco de física y cámara: terreno de prueba + cápsula movida por el controlador de Rapier + cámara nueva
// (colisión, objetivo fijado, sacudida). Página suelta: `npx vite` y abre /cronicas-tres-coronas/bancos/fisica.html.
// window.__banco expone controles para Playwright.
import * as THREE from 'three';
import '../src/ui/styles.css';
import type { Objetivo } from '../src/actors/types';
import { CAMARA, IMPACTO, MOVIMIENTO } from '../src/content/feel';
import { EventBus } from '../src/core/events';
import type { Services } from '../src/core/modules';
import { Rng } from '../src/core/rng';
import { GameClock } from '../src/core/time';
import { crearFisica } from '../src/physics/world';
import { crearCamara, type Seguible } from '../src/render/camera';
import { Entrada } from '../src/ui/input';
import { alturaTerreno, crearTerreno } from '../src/world/test-terrain';

const DT = 1 / 30;

async function arrancar(): Promise<void> {
  const raiz = document.getElementById('juego') as HTMLElement;
  const canvas = document.getElementById('lienzo') as HTMLCanvasElement;
  const info = document.getElementById('info') as HTMLElement;
  const bFijar = document.getElementById('b-fijar') as HTMLButtonElement;
  const bSacudir = document.getElementById('b-sacudir') as HTMLButtonElement;

  const bus = new EventBus();
  const s: Services = { bus, clock: new GameClock(bus), rng: new Rng(1) };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc3e0);
  scene.fog = new THREE.Fog(0x9fc3e0, 60, 200);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x5a5040, 1.2));
  const sol = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sol.position.set(30, 50, 20);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 150 });
  scene.add(sol, sol.target);

  const terreno = crearTerreno(scene);
  await terreno.init(s);
  const t0 = performance.now();
  const fisica = crearFisica();
  await fisica.init(s);
  const msInit = performance.now() - t0;

  // Cápsula del jugador.
  const cuerpo = fisica.crearPersonaje('heroe', 0, 6);
  const grupo = new THREE.Group();
  const capsula = new THREE.Mesh(
    new THREE.CapsuleGeometry(MOVIMIENTO.radio, MOVIMIENTO.altura - 2 * MOVIMIENTO.radio, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a6fd0, roughness: 0.5 }),
  );
  capsula.position.y = MOVIMIENTO.altura / 2;
  capsula.castShadow = true;
  const nariz = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xd6b25e }));
  nariz.position.set(0, 1.45, -0.38);
  grupo.add(capsula, nariz);
  scene.add(grupo);

  // Objetivo falso: esfera roja que da vueltas.
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14), new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.4 }));
  esfera.castShadow = true;
  scene.add(esfera);
  const objetivo = { id: 'falso', posicion: new THREE.Vector3(), vivo: true, altura: 1.2 } satisfies Objetivo;
  let anguloObjetivo = 0;
  const colocarObjetivo = (): void => {
    const x = -5 + Math.cos(anguloObjetivo) * 3;
    const z = -6 + Math.sin(anguloObjetivo) * 3;
    objetivo.posicion.set(x, alturaTerreno(x, z), z);
    esfera.position.set(x, objetivo.posicion.y + objetivo.altura, z);
  };
  colocarObjetivo();

  const prev = cuerpo.posicion.clone();
  const seguible: Seguible = { visual: cuerpo.posicion.clone(), yawCamara: 0 };
  const entrada = new Entrada(raiz);
  const camara = crearCamara(seguible, entrada, fisica);
  await camara.init(s);
  let rumbo = 0;
  const vel = new THREE.Vector3();
  const paso = new THREE.Vector3();

  const ajustar = (): void => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camara.camara.aspect = w / h;
    camara.camara.updateProjectionMatrix();
  };
  ajustar();
  window.addEventListener('resize', ajustar);

  const alternarFijado = (): void => {
    camara.fijar(camara.fijado ? null : objetivo);
  };
  bFijar.addEventListener('click', alternarFijado);
  bSacudir.addEventListener('click', () => camara.sacudir(IMPACTO.sacudidaCritico.amplitud * 2, 0.4));
  // Los toques en los botones no deben llegar al joystick.
  for (const b of [bFijar, bSacudir]) b.addEventListener('touchstart', (e) => e.stopPropagation());

  let tiempoPaso = 0;
  const pasoFijo = (): void => {
    entrada.actualizar(DT);
    if (entrada.consumir('fijar')) alternarFijado();
    anguloObjetivo += DT * 0.3;
    colocarObjetivo();
    prev.copy(cuerpo.posicion);
    // Movimiento relativo a la cámara con aceleración/frenado (como hará el héroe).
    const { x, y } = entrada.estado.mover;
    const mag = Math.min(1, Math.hypot(x, y));
    const yaw = seguible.yawCamara;
    const dx = -Math.sin(yaw) * y + Math.cos(yaw) * x;
    const dz = -Math.cos(yaw) * y - Math.sin(yaw) * x;
    const rapidez = (entrada.estado.correr ? MOVIMIENTO.correr : MOVIMIENTO.andar) * mag;
    const len = Math.hypot(dx, dz) || 1;
    const ax = (dx / len) * rapidez;
    const az = (dz / len) * rapidez;
    const tasa = mag > 0.01 ? MOVIMIENTO.aceleracion : MOVIMIENTO.frenado;
    const kv = Math.min(1, (tasa * DT) / Math.max(0.001, Math.hypot(ax - vel.x, az - vel.z)));
    vel.x += (ax - vel.x) * kv;
    vel.z += (az - vel.z) * kv;
    if (mag > 0.01) {
      const d = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - rumbo), Math.cos(Math.atan2(-dx, -dz) - rumbo));
      rumbo += d * Math.min(1, MOVIMIENTO.giro * DT);
    }
    const t = performance.now();
    cuerpo.mover(paso.set(vel.x * DT, 0, vel.z * DT), DT);
    fisica.update?.(DT);
    tiempoPaso = tiempoPaso * 0.9 + (performance.now() - t) * 0.1;
  };

  let acumulado = 0;
  let ultimo = performance.now();
  let fotogramas = 0;
  const frame = (ahora: number): void => {
    const dt = Math.min(0.25, (ahora - ultimo) / 1000);
    ultimo = ahora;
    acumulado += dt;
    let n = 0;
    while (acumulado >= DT && n < 5) {
      pasoFijo();
      acumulado -= DT;
      n++;
    }
    if (n === 5) acumulado = 0;
    const alpha = acumulado / DT;
    seguible.visual.lerpVectors(prev, cuerpo.posicion, alpha);
    grupo.position.copy(seguible.visual);
    grupo.rotation.y = rumbo;
    camara.render?.(dt, alpha);
    sol.position.set(seguible.visual.x + 30, seguible.visual.y + 50, seguible.visual.z + 20);
    sol.target.position.copy(seguible.visual);
    renderer.render(scene, camara.camara);
    if (++fotogramas % 10 === 0) {
      const p = cuerpo.posicion;
      info.textContent =
        `Rapier init ${msInit.toFixed(0)} ms · paso ${tiempoPaso.toFixed(2)} ms\n` +
        `pies ${p.x.toFixed(1)} ${p.y.toFixed(2)} ${p.z.toFixed(1)} · suelo ${cuerpo.enSuelo ? 'sí' : 'no'}\n` +
        `cámara a ${banco.estado().distanciaCamara.toFixed(2)} m · ${camara.fijado ? 'FIJADO' : 'libre'}`;
      bFijar.classList.toggle('activo', camara.fijado !== null);
    }
    requestAnimationFrame(frame);
  };

  const foco = new THREE.Vector3();
  const banco = {
    listo: true,
    msInit,
    tp(x: number, z: number, y?: number): void {
      cuerpo.teletransportar(x, y ?? fisica.alturaSuelo(x, z), z);
      prev.copy(cuerpo.posicion);
      vel.set(0, 0, 0);
    },
    forzar(x: number, y: number): void {
      entrada.forzado = { x, y };
    },
    soltar(): void {
      entrada.forzado = null;
    },
    ponerCamara(yaw: number, pitch: number = CAMARA.pitchInicial): void {
      camara.yaw = yaw;
      camara.pitch = pitch;
    },
    fijar(si: boolean): void {
      camara.fijar(si ? objetivo : null);
    },
    pararObjetivo(): void {
      anguloObjetivo = Math.PI; // (−8, −6)
      colocarObjetivo();
    },
    sacudir(): void {
      camara.sacudir(0.3, 0.5);
    },
    estado() {
      const p = cuerpo.posicion;
      foco.copy(seguible.visual).y += CAMARA.alturaMira;
      return {
        pies: [p.x, p.y, p.z],
        enSuelo: cuerpo.enSuelo,
        yaw: camara.yaw,
        pitch: camara.pitch,
        camara: camara.camara.position.toArray(),
        distanciaCamara: camara.camara.position.distanceTo(foco),
        fijado: camara.fijado?.id ?? null,
        objetivo: objetivo.posicion.toArray(),
        msPaso: tiempoPaso,
      };
    },
  };
  (window as unknown as { __banco: typeof banco }).__banco = banco;
  requestAnimationFrame(frame);
}

arrancar().catch((e: unknown) => {
  console.error('Error en el banco de física', e);
});

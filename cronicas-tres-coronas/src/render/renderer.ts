// Renderer WebGL 2 con límite de pixel ratio y escala dinámica por escalones (gestor de calidad).
import * as THREE from 'three';
import type { GameModule, Services } from '../core/modules';
import type { QualityManager } from '../core/quality';

export interface Render extends GameModule {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Lo asigna main.ts tras crear la cámara. */
  camara: THREE.PerspectiveCamera | null;
  fps: number;
  /**
   * Si se asigna (posprocesado, `src/render/post.ts`), dibuja el fotograma en lugar de `renderer.render`. Debe
   * dibujar `scene` con `camara`; recibe dt en segundos.
   */
  dibujar: ((dt: number) => void) | null;
}

export function crearRender(canvas: HTMLCanvasElement, quality: QualityManager): Render {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.ajustes.antialias,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  // PCFSoftShadowMap ya no existe en three r187 (avisaba en consola y usaba PCF igualmente).
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  let fpsAcc = 0;
  let fpsN = 0;
  let s: Services;

  const ajustarTamano = (): void => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(quality.pixelRatio(window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    if (r.camara) {
      r.camara.aspect = w / h;
      r.camara.updateProjectionMatrix();
    }
  };

  const r: Render = {
    id: 'render',
    esencial: true,
    renderer,
    scene,
    camara: null,
    fps: 0,
    dibujar: null,
    init(serv) {
      s = serv;
      ajustarTamano();
      window.addEventListener('resize', ajustarTamano);
      s.bus.on('calidadCambiada', () => {
        renderer.shadowMap.enabled = quality.ajustes.sombras;
        ajustarTamano();
      });
    },
    render(dt) {
      if (dt > 0) {
        fpsAcc += dt;
        fpsN++;
        if (fpsAcc >= 0.5) {
          r.fps = fpsN / fpsAcc;
          fpsAcc = 0;
          fpsN = 0;
        }
        if (quality.muestra(dt)) ajustarTamano();
      }
      if (!r.camara) return;
      if (r.dibujar) r.dibujar(dt);
      else renderer.render(scene, r.camara);
    },
    dispose() {
      window.removeEventListener('resize', ajustarTamano);
      renderer.dispose();
    },
  };
  return r;
}

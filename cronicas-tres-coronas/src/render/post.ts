// Posprocesado (entrega 2): bloom a media resolución con la librería `postprocessing`, solo para emisivos (ventanas,
// antorchas, magia, el Pico de noche, el disco del sol).
//
// Cómo encaja con el renderer (src/render/renderer.ts):
// - Sin bloom (calidad baja o ?bloom=0) se dibuja como siempre: `renderer.render(scene, camara)`, con el tonemapping
//   ACES y la salida sRGB del propio renderer. No se crea ningún render target.
// - Con bloom: RenderPass a un búfer HalfFloat lineal (Three no aplica tonemapping al dibujar en un render target, así
//   que los emisivos conservan valores > 1), BloomEffect con umbral de luminancia 1 (solo lo que pasa de blanco) y
//   ToneMappingEffect ACES en el mismo EffectPass; la librería convierte a sRGB al escribir en pantalla. El resultado
//   sin emisivos es el mismo que sin bloom.
// - El composer se crea la primera vez que hace falta y se reutiliza; se redimensiona solo al cambiar el tamaño del
//   búfer de dibujo (escalones de resolución incluidos).
import * as THREE from 'three';
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import type { EventBus } from '../core/events';
import type { QualityManager } from '../core/quality';
import type { Render } from './renderer';

/** Ajustes del bloom. Umbral alto: solo emisivos (intensidad emisiva ≥ ~1,5) y el sol. */
export const AJUSTES_BLOOM = {
  umbral: 1.0,
  suavizado: 0.25,
  intensidad: 1.1,
  radio: 0.7,
  /** Media resolución. */
  escala: 0.5,
} as const;

export interface OpcionesPost {
  /** true = bloom siempre (aunque la calidad sea baja); false = nunca; null/undefined = según la calidad. */
  bloom?: boolean | null;
}

export interface Post {
  /** El bloom se usó en el último fotograma. */
  readonly activo: boolean;
  /** El efecto de bloom (null hasta que se usa por primera vez). */
  readonly efectoBloom: BloomEffect | null;
  /** Fuerza el bloom (true/false) o lo deja a la calidad (null). */
  forzar(bloom: boolean | null): void;
  dibujar(scene: THREE.Scene, camara: THREE.Camera, dt: number): void;
  dispose(): void;
}

/** Lee ?bloom=0|1 de la URL: false, true o null si no está. */
export function bloomDeUrl(search: string): boolean | null {
  const v = new URLSearchParams(search).get('bloom');
  if (v === '0') return false;
  if (v === '1') return true;
  return null;
}

export function crearPost(renderer: THREE.WebGLRenderer, quality: QualityManager, opciones: OpcionesPost = {}): Post {
  let forzado: boolean | null = opciones.bloom ?? null;
  let composer: EffectComposer | null = null;
  let pasoEscena: RenderPass | null = null;
  let bloom: BloomEffect | null = null;
  let activo = false;
  const tam = new THREE.Vector2();
  const tamCss = new THREE.Vector2();
  let ancho = 0;
  let alto = 0;

  const crearComposer = (scene: THREE.Scene, camara: THREE.Camera): EffectComposer => {
    const c = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: quality.ajustes.antialias ? 4 : 0,
    });
    pasoEscena = new RenderPass(scene, camara);
    bloom = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: AJUSTES_BLOOM.umbral,
      luminanceSmoothing: AJUSTES_BLOOM.suavizado,
      intensity: AJUSTES_BLOOM.intensidad,
      radius: AJUSTES_BLOOM.radio,
      resolutionScale: AJUSTES_BLOOM.escala,
    });
    const tono = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    c.addPass(pasoEscena);
    c.addPass(new EffectPass(camara, bloom, tono));
    return c;
  };

  return {
    get activo() {
      return activo;
    },
    get efectoBloom() {
      return bloom;
    },
    forzar(b) {
      forzado = b;
    },
    dibujar(scene, camara, dt) {
      activo = forzado ?? quality.ajustes.bloom;
      if (!activo) {
        // EffectComposer pone autoClear = false al crearse: el dibujo directo necesita volver a limpiar.
        renderer.autoClear = true;
        renderer.render(scene, camara);
        return;
      }
      if (!composer) composer = crearComposer(scene, camara);
      if (pasoEscena && (pasoEscena.mainCamera !== camara || pasoEscena.mainScene !== scene)) {
        pasoEscena.mainScene = scene;
        composer.setMainCamera(camara);
      }
      renderer.getDrawingBufferSize(tam);
      if (tam.x !== ancho || tam.y !== alto) {
        ancho = tam.x;
        alto = tam.y;
        renderer.getSize(tamCss);
        composer.setSize(tamCss.x, tamCss.y, false);
      }
      renderer.autoClear = false;
      composer.render(dt);
    },
    dispose() {
      composer?.dispose();
      composer = null;
      pasoEscena = null;
      bloom = null;
      ancho = 0;
      alto = 0;
    },
  };
}

/**
 * Conecta el posprocesado al módulo de render del juego (`render.dibujar`). Por defecto lee ?bloom= de la URL.
 * El bus solo se usa para soltar memoria al pasar a calidad baja.
 */
export function instalarPost(render: Render, quality: QualityManager, bus: EventBus, opciones: OpcionesPost = {}): Post {
  const post = crearPost(render.renderer, quality, {
    bloom: opciones.bloom !== undefined ? opciones.bloom : typeof location !== 'undefined' ? bloomDeUrl(location.search) : null,
  });
  render.dibujar = (dt) => {
    if (render.camara) post.dibujar(render.scene, render.camara, dt);
  };
  bus.on('calidadCambiada', () => {
    // El MSAA del composer depende de la calidad: se rehace al volver a hacer falta.
    post.dispose();
  });
  return post;
}

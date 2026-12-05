// Panel de rendimiento (F3 o botón): fps, llamadas de dibujo, triángulos, memoria y calidad.
import type * as THREE from 'three';
import type { GameModule, Services } from '../core/modules';
import type { QualityManager } from '../core/quality';

export interface PanelRendimiento extends GameModule {
  alternar(): void;
  visible: boolean;
}

export function crearPanelRendimiento(
  raiz: HTMLElement,
  renderer: THREE.WebGLRenderer,
  quality: QualityManager,
  fps: () => number,
): PanelRendimiento {
  const el = document.createElement('pre');
  el.className = 'perf-panel';
  let t = 0;
  let s: Services;
  const panel: PanelRendimiento = {
    id: 'perf',
    esencial: true,
    visible: false,
    init(serv) {
      s = serv;
      raiz.appendChild(el);
      el.style.display = 'none';
      window.addEventListener('keydown', (e) => {
        if (e.code === 'F3') {
          e.preventDefault();
          panel.alternar();
        }
      });
      s.bus.on('calidadCambiada', () => (t = 1));
    },
    alternar() {
      panel.visible = !panel.visible;
      el.style.display = panel.visible ? '' : 'none';
    },
    render(dt) {
      if (!panel.visible) return;
      t += dt;
      if (t < 0.5) return;
      t = 0;
      const i = renderer.info;
      const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const llamadas = i.render.calls;
      el.textContent =
        `FPS        ${fps().toFixed(0)}\n` +
        `Llamadas   ${llamadas}${llamadas > 150 ? '  ⚠ campo ≤150' : ''}\n` +
        `Triángulos ${i.render.triangles.toLocaleString('es-ES')}\n` +
        `Geometrías ${i.memory.geometries} · Texturas ${i.memory.textures}\n` +
        (mem ? `Memoria JS ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB\n` : '') +
        `Calidad    ${quality.nivel} · escala ${quality.escala.toFixed(1)} · px ${renderer.getPixelRatio().toFixed(2)}\n` +
        `Hora       ${s.clock.texto()}`;
    },
    dispose() {
      el.remove();
    },
  };
  return panel;
}

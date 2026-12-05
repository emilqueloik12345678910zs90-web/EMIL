// Cámara en tercera persona: orbita alrededor del jugador con yaw/pitch, sigue con suavizado
// y no se mete bajo el terreno. La colisión con edificios y el fijado de objetivo llegan en la entrega 1.
import * as THREE from 'three';
import type { GameModule } from '../core/modules';
import type { Jugador } from '../actors/player-capsule';
import type { Entrada } from '../ui/input';
import { alturaTerreno } from '../world/test-terrain';

const DISTANCIA = 6.5;
const ALTURA_MIRA = 1.5;
const PITCH_MIN = -0.25;
const PITCH_MAX = 1.1;

export interface Camara extends GameModule {
  camara: THREE.PerspectiveCamera;
  yaw: number;
  pitch: number;
}

export function crearCamara(jugador: Jugador, entrada: Entrada): Camara {
  const camara = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 800);
  const foco = new THREE.Vector3();
  const deseada = new THREE.Vector3();
  const cam: Camara = {
    id: 'camera',
    // Sin cámara no se puede dibujar: se carga siempre.
    esencial: true,
    camara,
    yaw: Math.PI * 0.85,
    pitch: 0.22,
    init() {
      foco.copy(jugador.pos).y += ALTURA_MIRA;
      this.render?.(0, 0);
    },
    render(dt) {
      const g = entrada.consumirGiro();
      cam.yaw += g.yaw;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + g.pitch, PITCH_MIN, PITCH_MAX);
      jugador.yawCamara = cam.yaw;

      // Suavizado independiente de los fps.
      const k = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
      foco.lerp(deseada.copy(jugador.visual).setY(jugador.visual.y + ALTURA_MIRA), k);

      const cp = Math.cos(cam.pitch);
      camara.position.set(
        foco.x + Math.sin(cam.yaw) * cp * DISTANCIA,
        foco.y + Math.sin(cam.pitch) * DISTANCIA,
        foco.z + Math.cos(cam.yaw) * cp * DISTANCIA,
      );
      const suelo = alturaTerreno(camara.position.x, camara.position.z) + 0.4;
      if (camara.position.y < suelo) camara.position.y = suelo;
      camara.lookAt(foco);
    },
  };
  return cam;
}

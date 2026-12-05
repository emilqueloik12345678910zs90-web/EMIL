// Cámara en tercera persona: orbita alrededor del seguido con yaw/pitch (arrastre de Entrada), sigue con suavizado
// exponencial, choca con el escenario (rayo de físicas: se acerca al instante y se aleja suave), puede fijar un
// objetivo (gira sola para dejar al jugador delante y al objetivo detrás) y sacude con ruido suave en tiempo real.
import * as THREE from 'three';
import type { Objetivo } from '../actors/types';
import { CAMARA } from '../content/feel';
import type { GameModule } from '../core/modules';
import type { Fisica } from '../physics/types';
import type { Entrada } from '../ui/input';
import { alturaTerreno } from '../world/test-terrain';

/** Lo que la cámara sigue (el jugador). */
export interface Seguible {
  readonly visual: THREE.Vector3;
  yawCamara: number;
}

export interface Camara extends GameModule {
  camara: THREE.PerspectiveCamera;
  yaw: number;
  pitch: number;
  /** Fija un objetivo: la cámara gira suave para encuadrar jugador y objetivo. null = soltar. */
  fijar(o: Objetivo | null): void;
  readonly fijado: Objetivo | null;
  /** Sacudida (amplitud m, duración s). Usa tiempo REAL (performance.now), no el dt del bucle. */
  sacudir(amplitud: number, duracion: number): void;
}

/** Pitch al que tiende la cámara con objetivo fijado (algo más alta que la inicial). */
const PITCH_FIJADO = CAMARA.pitchInicial + 0.15;
/** Fracción del arrastre manual que se respeta con objetivo fijado. */
const ARRASTRE_FIJADO = 0.3;
/** Cuánto se desplaza el foco hacia el objetivo fijado (0 = jugador, 1 = objetivo) y su tope (m). */
const FOCO_HACIA_OBJETIVO = 0.3;
const FOCO_DESPLAZAMIENTO_MAX = 2.5;
/** Rapidez (1/s) con que la cámara se vuelve a alejar tras un choque. Acercarse es instantáneo. */
/** Radio de la esfera de colisión de la cámara (m). */
const RADIO_CAMARA = 0.4;
const ALEJAR = 3.5;
/** Distancia mínima al foco aunque haya algo pegado. */
const DISTANCIA_MINIMA = 0.6;
/** Altura mínima sobre el suelo. */
const SOBRE_SUELO = 0.35;
/** Medio ángulo sin corrección automática del yaw fijado (rad): deja el objetivo un pelín a un lado. */
const DESVIO_FIJADO = 0.18;

export function crearCamara(seguido: Seguible, entrada: Entrada, fisica: Fisica | null = null): Camara {
  const camara = new THREE.PerspectiveCamera(CAMARA.fov, 16 / 9, 0.1, 800);
  // Temporales (cero asignaciones por fotograma).
  const foco = new THREE.Vector3();
  const focoDeseado = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let distancia: number = CAMARA.distancia;
  let fijado: Objetivo | null = null;
  // Sacudida: inicio (ms, reloj real), duración (s) y amplitud (m).
  let sacInicio = 0;
  let sacDuracion = 0;
  let sacAmplitud = 0;

  const ruido = (t: number, a: number, b: number, c: number): number =>
    (Math.sin(t * a) + 0.6 * Math.sin(t * b + 1.7) + 0.35 * Math.sin(t * c + 4.1)) / 1.95;

  const angulo = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

  const cam: Camara = {
    id: 'camera',
    // Sin cámara no se puede dibujar: se carga siempre.
    esencial: true,
    camara,
    yaw: Math.PI * 0.85,
    pitch: CAMARA.pitchInicial,
    get fijado() {
      return fijado;
    },
    fijar(o) {
      fijado = o && o.vivo ? o : null;
    },
    sacudir(amplitud, duracion) {
      const ahora = performance.now();
      // Si hay una más fuerte en curso, se queda la que más empuja ahora mismo.
      const restante = sacDuracion > 0 ? Math.max(0, 1 - (ahora - sacInicio) / 1000 / sacDuracion) : 0;
      if (sacAmplitud * restante * restante > amplitud) return;
      sacInicio = ahora;
      sacDuracion = Math.max(0.01, duracion);
      sacAmplitud = amplitud;
    },
    init() {
      foco.copy(seguido.visual).y += CAMARA.alturaMira;
      cam.render?.(0, 0);
    },
    render(dt) {
      const g = entrada.consumirGiro();
      const manual = fijado ? ARRASTRE_FIJADO : 1;
      cam.yaw += g.yaw * manual;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + g.pitch * manual, CAMARA.pitchMin, CAMARA.pitchMax);

      // Suelta el objetivo si muere o se aleja.
      const v = seguido.visual;
      if (fijado) {
        const p = fijado.posicion;
        if (!fijado.vivo || Math.hypot(p.x - v.x, p.z - v.z) > CAMARA.distanciaFijado) fijado = null;
      }

      // Suavizado independiente de los fps (dt = 0 en init: salto directo).
      const k = dt > 0 ? 1 - Math.exp(-CAMARA.suavizado * dt) : 1;
      focoDeseado.set(v.x, v.y + CAMARA.alturaMira, v.z);
      let distanciaDeseada: number = CAMARA.distancia;
      if (fijado) {
        const p = fijado.posicion;
        // Yaw que deja al jugador delante y al objetivo detrás (cámara al otro lado del jugador).
        const dx = v.x - p.x;
        const dz = v.z - p.z;
        if (dx * dx + dz * dz > 0.01) {
          const deseado = Math.atan2(dx, dz);
          let d = angulo(deseado - cam.yaw);
          // Zona muerta pequeña: no persigue cada paso lateral; fuera de ella gira con CAMARA.giroFijado.
          d = d > DESVIO_FIJADO ? d - DESVIO_FIJADO : d < -DESVIO_FIJADO ? d + DESVIO_FIJADO : 0;
          const kg = dt > 0 ? 1 - Math.exp(-CAMARA.giroFijado * dt) : 1;
          cam.yaw += d * kg;
          cam.pitch += (PITCH_FIJADO - cam.pitch) * (dt > 0 ? 1 - Math.exp(-CAMARA.giroFijado * 0.5 * dt) : 1);
        }
        // Foco un poco hacia el objetivo para que ambos entren en cuadro.
        tmp.set(p.x, p.y + fijado.altura * 0.6, p.z).sub(focoDeseado).multiplyScalar(FOCO_HACIA_OBJETIVO);
        if (tmp.lengthSq() > FOCO_DESPLAZAMIENTO_MAX * FOCO_DESPLAZAMIENTO_MAX) tmp.setLength(FOCO_DESPLAZAMIENTO_MAX);
        focoDeseado.add(tmp);
        distanciaDeseada = CAMARA.distanciaCombate;
      }
      cam.yaw = angulo(cam.yaw);
      seguido.yawCamara = cam.yaw;
      foco.lerp(focoDeseado, k);

      // Dirección del foco a la cámara.
      const cp = Math.cos(cam.pitch);
      dir.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);

      // Colisión: esfera del foco a la posición deseada (escenario y copas). La esfera ya deja su radio de hueco,
      // así la cámara no roza troncos ni rocas ni se mete en el follaje.
      let limite = distanciaDeseada;
      if (fisica?.listo) {
        const t = fisica.esfera(foco, dir, distanciaDeseada, RADIO_CAMARA);
        if (t !== null) limite = Math.max(DISTANCIA_MINIMA, t - 0.05);
      }
      if (limite < distancia || dt <= 0) distancia = limite; // acercarse: al instante
      else distancia += (limite - distancia) * (1 - Math.exp(-ALEJAR * dt)); // alejarse: suave

      camara.position.copy(foco).addScaledVector(dir, distancia);
      const suelo = (fisica?.listo ? fisica.alturaSuelo(camara.position.x, camara.position.z) : alturaTerreno(camara.position.x, camara.position.z)) + SOBRE_SUELO;
      if (camara.position.y < suelo) camara.position.y = suelo;

      // Sacudida con ruido suave (suma de senos), en tiempo real, con caída cuadrática.
      if (sacDuracion > 0) {
        const t = (performance.now() - sacInicio) / 1000;
        if (t >= sacDuracion) {
          sacDuracion = 0;
          sacAmplitud = 0;
        } else {
          const f = 1 - t / sacDuracion;
          const a = sacAmplitud * f * f;
          camara.position.x += a * ruido(t, 61, 97, 143);
          camara.position.y += a * ruido(t, 73, 109, 157);
          camara.position.z += a * ruido(t, 67, 101, 131);
        }
      }
      camara.lookAt(foco);
    },
  };
  return cam;
}

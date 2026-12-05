// Contrato de físicas (Rapier). Lo implementa src/physics/; lo usan héroe, IA y cámara.
import type * as THREE from 'three';
import type { GameModule } from '../core/modules';

/** Cuerpo cinemático con controlador de personaje (cápsula). */
export interface CuerpoPersonaje {
  readonly id: string;
  /** Posición de los pies (simulación). */
  readonly posicion: THREE.Vector3;
  /** true si toca el suelo tras el último `mover`. */
  readonly enSuelo: boolean;
  /**
   * Mueve con colisiones: desliza por paredes, sube escalones y pendientes suaves, se pega al suelo al bajar.
   * `desplazamiento` es el movimiento deseado de este paso (m) en horizontal; la gravedad la aplica el cuerpo.
   */
  mover(desplazamiento: THREE.Vector3, dt: number): void;
  teletransportar(x: number, y: number, z: number): void;
  /** Activar/desactivar colisiones (p. ej. al morir). */
  activo: boolean;
}

export interface Fisica extends GameModule {
  /** Se resuelve cuando Rapier (WASM) está cargado. `init` ya lo espera. */
  readonly listo: boolean;
  crearPersonaje(id: string, x: number, z: number, opciones?: { radio?: number; altura?: number }): CuerpoPersonaje;
  quitarPersonaje(c: CuerpoPersonaje): void;
  /**
   * Lanza un rayo contra el escenario estático (terreno, rocas, torre…; NO contra personajes).
   * Devuelve la distancia al impacto o null.
   */
  rayo(origen: THREE.Vector3, direccion: THREE.Vector3, maximo: number): number | null;
  /**
   * Barrido de una esfera para la cámara: escenario Y follaje (copas). Devuelve la distancia recorrida por el centro
   * hasta tocar algo, o null. Con esto la cámara no roza troncos ni se mete en las copas.
   */
  esfera(origen: THREE.Vector3, direccion: THREE.Vector3, maximo: number, radio: number): number | null;
  /** Altura del suelo en (x, z) según el colisionador de terreno. */
  alturaSuelo(x: number, z: number): number;
  /** Añade un colisionador estático (caja) para obstáculos del mundo. */
  anadirCaja(centro: THREE.Vector3, medias: THREE.Vector3, rotacionY?: number): void;
  anadirCilindro(centro: THREE.Vector3, radio: number, mediaAltura: number): void;
}

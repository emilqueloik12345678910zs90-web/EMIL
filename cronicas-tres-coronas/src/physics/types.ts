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
  /**
   * Añade un colisionador estático (caja) para obstáculos del mundo. `grupo` (p. ej. la clave de la celda) permite
   * quitarlo después con `quitarGrupo`.
   */
  anadirCaja(centro: THREE.Vector3, medias: THREE.Vector3, rotacionY?: number, grupo?: string): void;
  anadirCilindro(centro: THREE.Vector3, radio: number, mediaAltura: number, grupo?: string): void;
  /** Malla estática (muralla, escaleras, puentes): vértices xyz en mundo e índices de triángulos. */
  anadirMalla(vertices: Float32Array, indices: Uint32Array, grupo?: string): void;
  /**
   * Terreno de una celda (entrega 2): heightfield de `n`×`n` cuadros sobre el cuadrado [x0, x0+tam]×[z0, z0+tam].
   * `alturas` tiene (n+1)² valores con la convención de Rapier: índice = fila + columna·(n+1), filas a lo largo de Z
   * y columnas a lo largo de X. Sustituye a la celda anterior con la misma clave. Se quita con `quitarGrupo(clave)`.
   */
  anadirTerrenoCelda(clave: string, x0: number, z0: number, tam: number, n: number, alturas: Float32Array): void;
  /** Quita todos los colisionadores añadidos con ese grupo (o la celda de terreno con esa clave). */
  quitarGrupo(grupo: string): void;
}

// Contrato de efectos visuales de combate. Lo implementa src/render/vfx/; lo usan combate y habilidades.
// Además, el módulo de efectos escucha por su cuenta `golpeConectado`, `esquivaIniciada` y `avisoAtaque`.
import type * as THREE from 'three';
import type { GameModule } from '../../core/modules';

export type TipoNumero = 'dano' | 'critico' | 'recibido' | 'curacion' | 'bloqueo' | 'esquiva' | 'xp';

export interface Efectos extends GameModule {
  /** Número flotante sobre un punto del mundo (pool; sin crear objetos por golpe). */
  numero(posicion: THREE.Vector3, valor: number | string, tipo: TipoNumero): void;
  /** Chispas de impacto. */
  chispas(posicion: THREE.Vector3, color?: number, cantidad?: number): void;
  /** Destello/onda en el suelo (Torbellino, explosión de Bola de fuego, Luz sanadora). */
  onda(posicion: THREE.Vector3, radio: number, color: number, duracion?: number): void;
  /**
   * Proyectil visual que viaja de `desde` a `hasta` (bola de fuego, flecha, rayo de esqueleto mago).
   * `alLlegar` se llama al impactar. La lógica del daño la pone combate.
   */
  proyectil(desde: THREE.Vector3, hasta: THREE.Vector3, tipo: 'fuego' | 'flecha' | 'magia', alLlegar?: () => void): void;
  /** Estela del arma: se le pasa la punta del arma cada fotograma mientras está activa. */
  estela(id: string, activa: boolean, punta?: THREE.Vector3, color?: number): void;
  /** Anillo en el suelo bajo el objetivo fijado (null = quitar). */
  marcarObjetivo(posicion: THREE.Vector3 | null): void;
}

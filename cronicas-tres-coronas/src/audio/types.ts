// Contrato de sonido. Lo implementa src/audio/sfx.ts con Web Audio sintetizado (sin archivos).
// El módulo de sonido escucha por su cuenta los eventos de combate; `tocar` es para casos sueltos.
import type { GameModule } from '../core/modules';

export type Sonido =
  | 'tajo'
  | 'golpe'
  | 'critico'
  | 'bloqueo'
  | 'esquiva'
  | 'paso'
  | 'recibido'
  | 'muerteEnemigo'
  | 'muerteJugador'
  | 'aviso'
  | 'fuego'
  | 'flecha'
  | 'curacion'
  | 'subirNivel'
  | 'habilidadMejorada'
  | 'pocion'
  | 'boton';

export interface Sfx extends GameModule {
  /** El navegador exige un toque antes de sonar: se desbloquea solo al primer toque/tecla. */
  tocar(s: Sonido, opciones?: { volumen?: number; tono?: number }): void;
  volumen: number;
  silencio: boolean;
}

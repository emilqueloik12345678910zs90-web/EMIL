// Mente de un enemigo cuerpo a cuerpo o a distancia (esqueletos de la entrega 1). Lógica pura y determinista:
// recibe lo que percibe, decide hacia dónde moverse y cuándo atacar. El ataque siempre avisa antes
// (`preparar`, con brillo y pose en pantalla) para que en el móvil dé tiempo a esquivar.
import { ENEMIGO_IA } from '../content/feel';
import type { Rng } from '../core/rng';

export type EstadoIA =
  | 'inactivo'
  | 'despertar'
  | 'perseguir'
  | 'rodear'
  | 'preparar'
  | 'atacar'
  | 'recuperar'
  | 'golpeado'
  | 'volver'
  | 'muerto';

export interface MenteEnemigo {
  estado: EstadoIA;
  t: number;
  aDistancia: boolean;
  casaX: number;
  casaZ: number;
  /** Sentido en el que rodea (1 o −1). */
  lado: number;
  /** Tiempo hasta poder volver a atacar. */
  enfriamiento: number;
  /** Duración del despertar (la pone quien conoce la animación). */
  duracionDespertar: number;
  duracionAtaque: number;
}

export interface Percepcion {
  /** Vector del enemigo al jugador. */
  dx: number;
  dz: number;
  distancia: number;
  jugadorVivo: boolean;
  /** El coordinador de combate deja atacar a pocos a la vez. */
  permisoAtacar: boolean;
  /** Posición actual del enemigo (para volver a casa). */
  x: number;
  z: number;
}

export type EventoIA = 'ninguno' | 'despierta' | 'preparar' | 'impacto' | 'disparo' | 'fin';

export interface DecisionIA {
  /** Velocidad deseada (m/s) en el plano. */
  vx: number;
  vz: number;
  /** Ángulo al que mirar (convención del juego: 0 = −Z, atan2(-dx,-dz)) o NaN para no cambiar. */
  mirar: number;
  evento: EventoIA;
}

export function crearMente(x: number, z: number, aDistancia: boolean, rng: Rng, dormido = true): MenteEnemigo {
  return {
    estado: dormido ? 'inactivo' : 'perseguir',
    t: 0,
    aDistancia,
    casaX: x,
    casaZ: z,
    lado: rng.next() < 0.5 ? -1 : 1,
    enfriamiento: 0.6 + rng.next() * 0.8,
    duracionDespertar: 1,
    duracionAtaque: 0.6,
  };
}

const cambiar = (m: MenteEnemigo, e: EstadoIA): void => {
  m.estado = e;
  m.t = 0;
};

export const rumboHacia = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** Lo golpean: se interrumpe salvo que ya esté descargando el golpe. */
export function golpear(m: MenteEnemigo): void {
  if (m.estado === 'muerto' || m.estado === 'atacar') return;
  // Un golpe durante la preparación la corta (recompensa atacar primero), pero con enfriamiento corto.
  cambiar(m, 'golpeado');
  m.enfriamiento = Math.max(m.enfriamiento, 0.5);
}

export function matar(m: MenteEnemigo): void {
  cambiar(m, 'muerto');
}

/** Decide este paso. Escribe en `out` (sin asignar). */
export function pensar(m: MenteEnemigo, p: Percepcion, dt: number, rng: Rng, out: DecisionIA): DecisionIA {
  out.vx = 0;
  out.vz = 0;
  out.mirar = Number.NaN;
  out.evento = 'ninguno';
  m.t += dt;
  m.enfriamiento = Math.max(0, m.enfriamiento - dt);
  const ia = ENEMIGO_IA;
  const d = p.distancia;
  const ux = d > 1e-4 ? p.dx / d : 0;
  const uz = d > 1e-4 ? p.dz / d : 0;
  const haciaJugador = rumboHacia(p.dx, p.dz);
  const alcance = m.aDistancia ? ia.alcanceDistancia : ia.alcanceCuerpo;
  const casa = Math.hypot(m.casaX - p.x, m.casaZ - p.z);

  switch (m.estado) {
    case 'muerto':
      return out;
    case 'inactivo':
      if (p.jugadorVivo && d < ia.vision * 0.75) {
        cambiar(m, 'despertar');
        out.evento = 'despierta';
      }
      return out;
    case 'despertar':
      out.mirar = haciaJugador;
      if (m.t >= m.duracionDespertar) cambiar(m, 'perseguir');
      return out;
    case 'golpeado':
      if (m.t >= 0.4) cambiar(m, 'perseguir');
      return out;
    case 'volver': {
      const cx = m.casaX - p.x;
      const cz = m.casaZ - p.z;
      const dc = Math.hypot(cx, cz);
      if (p.jugadorVivo && d < ia.vision * 0.6) {
        cambiar(m, 'perseguir');
        return out;
      }
      if (dc < 0.8) {
        cambiar(m, 'inactivo');
        return out;
      }
      out.vx = (cx / dc) * ia.velocidadAcecho;
      out.vz = (cz / dc) * ia.velocidadAcecho;
      out.mirar = rumboHacia(cx, cz);
      return out;
    }
    case 'preparar':
      out.mirar = haciaJugador;
      if (m.t >= (m.aDistancia ? ia.preparacionDistancia : ia.preparacion)) {
        cambiar(m, 'atacar');
        out.evento = m.aDistancia ? 'disparo' : 'impacto';
      }
      return out;
    case 'atacar':
      if (m.t >= m.duracionAtaque) {
        cambiar(m, 'recuperar');
        m.enfriamiento = ia.recuperacion + rng.next() * 0.6;
        out.evento = 'fin';
      }
      return out;
    case 'recuperar':
      out.mirar = haciaJugador;
      if (m.t >= ia.recuperacion * 0.5) cambiar(m, 'perseguir');
      return out;
    case 'perseguir':
    case 'rodear': {
      if (!p.jugadorVivo || casa > ia.abandono || d > ia.abandono) {
        cambiar(m, 'volver');
        return out;
      }
      out.mirar = haciaJugador;
      if (d <= alcance && m.enfriamiento <= 0 && p.permisoAtacar) {
        cambiar(m, 'preparar');
        out.evento = 'preparar';
        return out;
      }
      // Los magos guardan la distancia; los de cuerpo a cuerpo sin permiso rodean a cierta distancia.
      const objetivo = m.aDistancia ? ia.alcanceDistancia * 0.7 : p.permisoAtacar ? alcance * 0.8 : ia.radioRodear;
      const velocidad = d > objetivo + 4 ? ia.velocidadCarga : ia.velocidadAcecho;
      if (d > objetivo + 0.3) {
        out.vx = ux * velocidad;
        out.vz = uz * velocidad;
        m.estado = 'perseguir';
      } else if (d < objetivo - 0.8) {
        out.vx = -ux * ia.velocidadAcecho * 0.6;
        out.vz = -uz * ia.velocidadAcecho * 0.6;
      } else {
        // Rodeo: perpendicular al jugador.
        out.vx = -uz * m.lado * ia.velocidadAcecho * 0.7;
        out.vz = ux * m.lado * ia.velocidadAcecho * 0.7;
        m.estado = 'rodear';
        if (m.t > 2.5) {
          m.lado = -m.lado;
          m.t = 0;
        }
      }
      return out;
    }
  }
}

/**
 * ¿Acierta el golpe cuerpo a cuerpo al descargarse? El jugador tiene que seguir cerca y delante del enemigo.
 * `rumbo` es hacia dónde mira el enemigo.
 */
export function golpeAlcanza(dx: number, dz: number, rumbo: number): boolean {
  const d = Math.hypot(dx, dz);
  if (d > ENEMIGO_IA.alcanceCuerpo + 0.7) return false;
  if (d < 0.6) return true;
  const fx = -Math.sin(rumbo);
  const fz = -Math.cos(rumbo);
  return (dx * fx + dz * fz) / d > 0.3;
}

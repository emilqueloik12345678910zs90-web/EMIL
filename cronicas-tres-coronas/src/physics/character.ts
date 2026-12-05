// Personaje cinemático: cápsula + KinematicCharacterController de Rapier (compartido por todos los personajes).
// `posicion` son los PIES. Desliza por paredes, sube escalones (autostep) y pendientes suaves, se pega al suelo al
// bajar y aplica su propia gravedad. Los personajes no se empujan entre sí: solo chocan con el escenario.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { MOVIMIENTO } from '../content/feel';
import type { CuerpoPersonaje } from './types';
import { CONSULTA_ESCENARIO, GRUPOS_PERSONAJE } from './grupos';

/** Hueco que el controlador deja entre la cápsula y lo que toca (m). */
export const OFFSET_CONTROLADOR = 0.02;
/** Distancia máxima a la que se «pega» al suelo al bajar cuestas o escalones (m). */
const SNAP_SUELO = 0.4;
/** Velocidad máxima de caída (m/s). */
const CAIDA_MAXIMA = 40;
/** Pequeña velocidad hacia abajo estando en el suelo: mantiene el contacto en cuestas abajo. */
const PEGADO = 1.5;

/** Un controlador para todos: se lee su resultado justo después de cada `computeColliderMovement`. */
export function crearControlador(mundo: RAPIER.World): RAPIER.KinematicCharacterController {
  const c = mundo.createCharacterController(OFFSET_CONTROLADOR);
  c.setUp({ x: 0, y: 1, z: 0 });
  c.setSlideEnabled(true);
  c.enableAutostep(MOVIMIENTO.alturaEscalon, MOVIMIENTO.radio * 0.5, false);
  c.enableSnapToGround(SNAP_SUELO);
  c.setMaxSlopeClimbAngle(MOVIMIENTO.pendienteMaxima);
  // Por encima de esta pendiente resbala hacia abajo.
  c.setMinSlopeSlideAngle(MOVIMIENTO.pendienteMaxima + 0.05);
  c.setApplyImpulsesToDynamicBodies(false);
  // Con el valor por defecto (1e-4) se atasca en el pliegue pared + cuesta (p. ej. al rodear la torre cuesta
  // arriba): las 20 iteraciones de deslizamiento se gastan sin avanzar. 0,01 lo resuelve (medido en pruebas).
  c.setNormalNudgeFactor(0.01);
  return c;
}

export interface CuerpoInterno extends CuerpoPersonaje {
  liberar(mundo: RAPIER.World): void;
  /** Velocidad vertical acumulada (m/s), para depurar. */
  readonly velocidadY: number;
}

export function crearCuerpoPersonaje(
  mundo: RAPIER.World,
  controlador: RAPIER.KinematicCharacterController,
  id: string,
  x: number,
  y: number,
  z: number,
  radio: number = MOVIMIENTO.radio,
  altura: number = MOVIMIENTO.altura,
  alturaSuelo: (x: number, z: number) => number,
): CuerpoInterno {
  const mediaAltura = Math.max(0.01, altura / 2 - radio);
  const centroY = altura / 2;
  const collider = mundo.createCollider(
    RAPIER.ColliderDesc.capsule(mediaAltura, radio)
      .setTranslation(x, y + centroY + OFFSET_CONTROLADOR, z)
      .setCollisionGroups(GRUPOS_PERSONAJE),
  );
  const posicion = new THREE.Vector3(x, y, z);
  // Temporales reutilizados (cero asignaciones por paso).
  const deseado = { x: 0, y: 0, z: 0 };
  const resultado = { x: 0, y: 0, z: 0 };
  const centro = { x: 0, y: 0, z: 0 };
  let velY = 0;
  let enSuelo = false;
  let activo = true;

  const colocar = (): void => {
    centro.x = posicion.x;
    centro.y = posicion.y + centroY + OFFSET_CONTROLADOR;
    centro.z = posicion.z;
    collider.setTranslation(centro);
  };

  const cuerpo: CuerpoInterno = {
    id,
    posicion,
    get enSuelo() {
      return enSuelo;
    },
    get velocidadY() {
      return velY;
    },
    get activo() {
      return activo;
    },
    set activo(v: boolean) {
      activo = v;
      collider.setEnabled(v);
    },
    mover(desplazamiento, dt) {
      // Gravedad propia: acumula velocidad vertical en el aire; en el suelo, un empujoncito hacia abajo.
      velY = enSuelo ? -PEGADO : Math.max(-CAIDA_MAXIMA, velY - MOVIMIENTO.gravedad * dt);
      deseado.x = desplazamiento.x;
      deseado.y = velY * dt;
      deseado.z = desplazamiento.z;
      if (!activo) {
        // Sin colisiones (muerto, cinemática): se mueve tal cual y se queda sobre el terreno.
        posicion.x += deseado.x;
        posicion.z += deseado.z;
        posicion.y = alturaSuelo(posicion.x, posicion.z);
        enSuelo = true;
        velY = 0;
        return;
      }
      controlador.computeColliderMovement(collider, deseado, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, CONSULTA_ESCENARIO);
      controlador.computedMovement(resultado);
      posicion.x += resultado.x;
      posicion.y += resultado.y;
      posicion.z += resultado.z;
      enSuelo = controlador.computedGrounded();
      if (enSuelo) velY = 0;
      else if (velY > 0 && resultado.y < deseado.y * 0.5) velY = 0; // techo
      // Red de seguridad: si algo lo deja bajo el terreno (teletransporte malo, hueco numérico), lo sube.
      if (!enSuelo) {
        const suelo = alturaSuelo(posicion.x, posicion.z);
        if (posicion.y < suelo - 0.5) {
          posicion.y = suelo;
          velY = 0;
          enSuelo = true;
        }
      }
      colocar();
    },
    teletransportar(nx, ny, nz) {
      posicion.set(nx, ny, nz);
      velY = 0;
      enSuelo = false;
      colocar();
    },
    liberar(m) {
      m.removeCollider(collider, false);
    },
  };
  return cuerpo;
}

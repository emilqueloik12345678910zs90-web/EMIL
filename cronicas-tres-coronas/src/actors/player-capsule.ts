// Jugador provisional de la entrega 0: una cápsula que camina sobre la altura del terreno.
// En la entrega 1 la sustituyen el modelo KayKit animado y el controlador de Rapier.
import * as THREE from 'three';
import type { GameModule, Services } from '../core/modules';
import type { Entrada } from '../ui/input';
import { alturaTerreno, TAMANO } from '../world/test-terrain';

const VELOCIDAD = 4.2; // m/s andando
const VELOCIDAD_CORRER = 7;
const GIRO = 12; // rapidez con la que encara la dirección de marcha

export interface Jugador extends GameModule {
  /** Posición de simulación (paso fijo). */
  pos: THREE.Vector3;
  /** Posición interpolada para dibujar. */
  visual: THREE.Vector3;
  /** Hacia dónde mira (radianes, 0 = −Z). */
  rumbo: number;
  /** Lo pone la cámara: yaw actual para mover relativo a la vista. */
  yawCamara: number;
  /** Distancia total recorrida (para autotests). */
  recorrido: number;
  teletransportar(x: number, z: number): void;
}

export function crearJugador(scene: THREE.Scene, entrada: Entrada): Jugador {
  const pos = new THREE.Vector3(0, alturaTerreno(0, 0), 0);
  const prev = pos.clone();
  const visual = pos.clone();
  const grupo = new THREE.Group();
  const cuerpo = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.4, 1.0, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a6fd0, roughness: 0.5, metalness: 0.05 }),
  );
  cuerpo.position.y = 0.9;
  cuerpo.castShadow = true;
  // «Nariz» dorada para ver hacia dónde mira.
  const nariz = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.14, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd6b25e, roughness: 0.35, metalness: 0.6 }),
  );
  nariz.position.set(0, 1.45, -0.42);
  nariz.castShadow = true;
  grupo.add(cuerpo, nariz);
  grupo.name = 'jugador';
  let s: Services;
  let ultimoAviso = 0;

  const jugador: Jugador = {
    id: 'player',
    pos,
    visual,
    rumbo: 0,
    yawCamara: 0,
    recorrido: 0,
    init(serv) {
      s = serv;
      scene.add(grupo);
    },
    update(dt) {
      prev.copy(pos);
      entrada.actualizar();
      const { x, y } = entrada.estado.mover;
      const mag = Math.min(1, Math.hypot(x, y));
      if (mag > 0.001) {
        // Dirección relativa a la cámara.
        const yaw = jugador.yawCamara;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const dx = fx * y + rx * x;
        const dz = fz * y + rz * x;
        const vel = (entrada.estado.correr ? VELOCIDAD_CORRER : VELOCIDAD) * mag;
        const len = Math.hypot(dx, dz) || 1;
        pos.x += (dx / len) * vel * dt;
        pos.z += (dz / len) * vel * dt;
        const lim = TAMANO / 2 - 4;
        pos.x = THREE.MathUtils.clamp(pos.x, -lim, lim);
        pos.z = THREE.MathUtils.clamp(pos.z, -lim, lim);
        const objetivo = Math.atan2(-dx, -dz);
        let d = objetivo - jugador.rumbo;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        jugador.rumbo += d * Math.min(1, GIRO * dt);
      }
      pos.y = alturaTerreno(pos.x, pos.z);
      const paso = Math.hypot(pos.x - prev.x, pos.z - prev.z);
      jugador.recorrido += paso;
      ultimoAviso += paso;
      if (ultimoAviso > 1) {
        ultimoAviso = 0;
        s.bus.emit('jugadorMovido', { x: pos.x, z: pos.z });
      }
    },
    render(_dt, alpha) {
      visual.lerpVectors(prev, pos, alpha);
      grupo.position.copy(visual);
      grupo.rotation.y = jugador.rumbo;
      // Pequeño balanceo al andar.
      const m = Math.hypot(entrada.estado.mover.x, entrada.estado.mover.y);
      cuerpo.position.y = 0.9 + (m > 0 ? Math.abs(Math.sin(jugador.recorrido * 2.2)) * 0.06 : 0);
    },
    teletransportar(x, z) {
      pos.set(x, alturaTerreno(x, z), z);
      prev.copy(pos);
    },
    dispose() {
      scene.remove(grupo);
      cuerpo.geometry.dispose();
      nariz.geometry.dispose();
    },
  };
  return jugador;
}

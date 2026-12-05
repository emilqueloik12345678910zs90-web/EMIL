// Héroe jugable: modelo KayKit + cuerpo de físicas + luchador (sim). Convierte la entrada en movimiento y
// acciones; avisa al combate cuando se abre la ventana de un golpe. No resuelve daños: eso es de combate.ts.
import * as THREE from 'three';
import { COMBO, ESQUIVA_SENSACION, HEROE_POR_CLASE, MOVIMIENTO } from '../content/feel';
import type { ClassId } from '../content';
import type { EventBus } from '../core/events';
import type { CargadorPersonajes, Direccion, EstiloArma, ModeloActor, Objetivo } from '../actors/types';
import type { CuerpoPersonaje, Fisica } from '../physics/types';
import {
  avanzarLuchador,
  beberPocion,
  crearLuchador,
  iniciarAtaque,
  iniciarEsquiva,
  iniciarHabilidad,
  puedeAtacar,
  type Luchador,
  type PasoLuchador,
  type ResultadoHabilidad,
} from '../sim/fighter';
import type { Personaje } from '../sim/state';
import type { Entrada } from '../ui/input';

/** Equipo visible y estilo de cada héroe (nodos de arma que ya trae el modelo KayKit). */
export const EQUIPO_HEROE: Record<ClassId, { equipo: string[]; estilo: EstiloArma; clipHabilidad: string }> = {
  guerrero: { equipo: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'], estilo: 'escudo', clipHabilidad: '2H_Melee_Attack_Spin' },
  mago: { equipo: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'], estilo: 'magia', clipHabilidad: 'Spellcast_Long' },
  picaro: { equipo: ['Knife', 'Knife_Offhand', 'Rogue_Cape'], estilo: 'doble', clipHabilidad: 'Dualwield_Melee_Attack_Stab' },
  explorador: { equipo: ['2H_Crossbow', 'Rogue_Cape'], estilo: 'ballesta', clipHabilidad: '2H_Ranged_Shoot' },
  clerigo: { equipo: ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat', 'Barbarian_Cape'], estilo: 'escudo', clipHabilidad: 'Spellcast_Raise' },
};

export type TipoImpactoHeroe = 'ataque' | 'habilidad';

export interface Heroe {
  readonly id: 'jugador';
  /** Pies, en simulación. */
  readonly pos: THREE.Vector3;
  /** Posición interpolada para dibujar (la sigue la cámara). */
  readonly visual: THREE.Vector3;
  rumbo: number;
  yawCamara: number;
  recorrido: number;
  readonly luchador: Luchador;
  modelo: ModeloActor;
  /** Objetivo fijado (lo pone el combate al pulsar Fijar). */
  fijado: Objetivo | null;
  /** Lo llama el combate para que el héroe se encare con alguien antes de golpear. */
  encarar(x: number, z: number): void;
  teletransportar(x: number, z: number): void;
  /** Paso fijo. Devuelve la acción cuyo impacto se abre este paso (o null). */
  update(dt: number): TipoImpactoHeroe | null;
  render(dt: number, alpha: number): void;
  /** Cambia de clase y de modelo (botón de pruebas «Cambiar héroe»). */
  cambiarModelo(clase: ClassId): void;
  /** Resultado del último intento de habilidad (para avisos). */
  ultimaHabilidad: ResultadoHabilidad | null;
  /** Curación de la última poción bebida (0 si nada). */
  ultimaPocion: number;
  dispose(): void;
}

export interface DepsHeroe {
  scene: THREE.Scene;
  entrada: Entrada;
  fisica: Fisica;
  cargador: CargadorPersonajes;
  personaje: Personaje;
  bus: EventBus;
  x: number;
  z: number;
}

const DIRS: readonly Direccion[] = ['adelante', 'izquierda', 'atras', 'derecha'];

const normalizarAngulo = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function crearHeroe(d: DepsHeroe): Heroe {
  const { entrada, fisica, personaje: p, bus } = d;
  const cuerpo: CuerpoPersonaje = fisica.crearPersonaje('jugador', d.x, d.z, { radio: MOVIMIENTO.radio, altura: MOVIMIENTO.altura });
  const prev = cuerpo.posicion.clone();
  const visual = cuerpo.posicion.clone();
  const vel = new THREE.Vector3();
  const desp = new THREE.Vector3();
  const dirEsquiva = new THREE.Vector3();
  const paso: PasoLuchador = { impacto: false, termino: false };
  let modelo = crearModelo(p.clase);
  let ultimoAviso = 0;

  function crearModelo(clase: ClassId): ModeloActor {
    const e = EQUIPO_HEROE[clase];
    const m = d.cargador.crear(HEROE_POR_CLASE[clase], { equipo: e.equipo, estilo: e.estilo, clipHabilidad: e.clipHabilidad });
    d.scene.add(m.raiz);
    return m;
  }

  /** Dirección de marcha en el mundo a partir del joystick, relativa a la cámara. Escribe en `v`; devuelve la magnitud. */
  function direccionEntrada(v: THREE.Vector3): number {
    const { x, y } = entrada.estado.mover;
    const mag = Math.min(1, Math.hypot(x, y));
    if (mag < 0.05) {
      v.set(0, 0, 0);
      return 0;
    }
    const yaw = h.yawCamara;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    v.set(fx * y + rx * x, 0, fz * y + rz * x).normalize();
    return mag;
  }

  function girarHacia(objetivo: number, rapidez: number, dt: number): void {
    const dd = normalizarAngulo(objetivo - h.rumbo);
    h.rumbo += dd * Math.min(1, rapidez * dt);
  }

  const h: Heroe = {
    id: 'jugador',
    pos: cuerpo.posicion,
    visual,
    rumbo: 0,
    yawCamara: 0,
    recorrido: 0,
    luchador: crearLuchador(),
    modelo,
    fijado: null,
    ultimaHabilidad: null,
    ultimaPocion: 0,

    encarar(x, z) {
      const dx = x - cuerpo.posicion.x;
      const dz = z - cuerpo.posicion.z;
      if (dx * dx + dz * dz > 1e-4) h.rumbo = Math.atan2(-dx, -dz);
    },

    teletransportar(x, z) {
      cuerpo.teletransportar(x, fisica.alturaSuelo(x, z) + 0.05, z);
      prev.copy(cuerpo.posicion);
      visual.copy(cuerpo.posicion);
      vel.set(0, 0, 0);
    },

    update(dt) {
      prev.copy(cuerpo.posicion);
      entrada.actualizar(dt);
      const l = h.luchador;
      const an = modelo.animador;
      let impacto: TipoImpactoHeroe | null = null;

      // ---- Acciones (las pulsaciones caducan solas si no se pueden hacer ahora) ----
      if (l.accion !== 'muerto') {
        if (entrada.pendiente('esquivar') && iniciarEsquiva(l, p)) {
          entrada.consumir('esquivar');
          const mag = direccionEntrada(dirEsquiva);
          if (mag === 0) dirEsquiva.set(-Math.sin(h.rumbo), 0, -Math.cos(h.rumbo));
          // Con objetivo fijado el héroe sigue mirándolo y la voltereta es lateral/atrás; sin él, encara la marcha.
          let direccion: Direccion = 'adelante';
          if (h.fijado) {
            const rel = normalizarAngulo(Math.atan2(-dirEsquiva.x, -dirEsquiva.z) - h.rumbo);
            direccion = DIRS[((Math.round(rel / (Math.PI / 2)) % 4) + 4) % 4] ?? 'adelante';
          } else {
            h.rumbo = Math.atan2(-dirEsquiva.x, -dirEsquiva.z);
          }
          an.reproducir('esquivar', { direccion, velocidad: ESQUIVA_SENSACION.velocidadAnim, fundido: 0.05 });
          bus.emit('esquivaIniciada', { quien: 'jugador', direccion });
        } else if (entrada.pendiente('habilidad') && l.accion !== 'esquivar') {
          entrada.consumir('habilidad');
          h.ultimaHabilidad = iniciarHabilidad(l, p, 1);
          if (h.ultimaHabilidad === 'ok') {
            l.duracion = an.reproducir('habilidad', { velocidad: 1.1 });
            bus.emit('habilidadUsada', { quien: 'jugador', habilidad: p.clase });
          }
        } else if (entrada.pendiente('atacar') && puedeAtacar(l)) {
          entrada.consumir('atacar');
          // El índice del combo lo decide sim; la duración real la da el clip.
          const indice = iniciarAtaque(l, 1);
          l.duracion = an.reproducir('atacar', { indice, velocidad: COMBO.velocidadAnim, fundido: 0.08 });
        } else if (entrada.consumir('pocion')) {
          h.ultimaPocion = beberPocion(l, p, 1);
          if (h.ultimaPocion > 0) l.duracion = an.reproducir('pocion');
        }
      }

      avanzarLuchador(l, p, dt, paso);
      if (paso.impacto) impacto = l.accion === 'habilidad' ? 'habilidad' : 'ataque';

      // ---- Movimiento ----
      const mag = direccionEntrada(desp);
      const corre = entrada.estado.correr || mag > MOVIMIENTO.umbralCorrer;
      let objetivoVel = 0;
      if (l.accion === 'libre') {
        objetivoVel = mag * (corre ? MOVIMIENTO.correr : MOVIMIENTO.andar);
        if (mag > 0) {
          if (h.fijado?.vivo) {
            girarHacia(Math.atan2(-(h.fijado.posicion.x - cuerpo.posicion.x), -(h.fijado.posicion.z - cuerpo.posicion.z)), MOVIMIENTO.giro, dt);
          } else {
            girarHacia(Math.atan2(-desp.x, -desp.z), MOVIMIENTO.giro, dt);
          }
        }
        // Suavizado exponencial: arranca rápido y frena aún más rápido (respuesta ágil al soltar el joystick).
        const rapidez = objetivoVel > vel.length() ? MOVIMIENTO.aceleracion : MOVIMIENTO.frenado;
        vel.lerp(desp.multiplyScalar(objetivoVel), 1 - Math.exp(-rapidez * 0.4 * dt));
      } else if (l.accion === 'esquivar') {
        vel.copy(dirEsquiva).multiplyScalar(ESQUIVA_SENSACION.distancia / ESQUIVA_SENSACION.duracion);
      } else if (l.accion === 'atacar' || l.accion === 'habilidad') {
        if (mag > 0) girarHacia(Math.atan2(-desp.x, -desp.z), MOVIMIENTO.giroAtacando, dt);
        // Pequeño avance al principio del golpe.
        const f = l.duracion > 0 ? l.t / l.duracion : 1;
        const avance = l.accion === 'atacar' && f < COMBO.ventanaImpacto[0] ? COMBO.avance / (l.duracion * COMBO.ventanaImpacto[0]) : 0;
        vel.set(-Math.sin(h.rumbo) * avance, 0, -Math.cos(h.rumbo) * avance);
      } else {
        vel.multiplyScalar(Math.max(0, 1 - MOVIMIENTO.frenado * dt * 0.25));
      }
      desp.copy(vel).multiplyScalar(dt);
      cuerpo.mover(desp, dt);

      // 0 = quieto, 1 = andar, 2 = correr.
      if (l.accion === 'libre') {
        const v = vel.length();
        an.locomocion(v <= MOVIMIENTO.andar ? v / MOVIMIENTO.andar : 1 + (v - MOVIMIENTO.andar) / (MOVIMIENTO.correr - MOVIMIENTO.andar));
      }

      // ---- Avisos de movimiento (misiones «ir», pasos) ----
      const recorrido = Math.hypot(cuerpo.posicion.x - prev.x, cuerpo.posicion.z - prev.z);
      h.recorrido += recorrido;
      ultimoAviso += recorrido;
      if (ultimoAviso > 1) {
        ultimoAviso = 0;
        bus.emit('jugadorMovido', { x: cuerpo.posicion.x, z: cuerpo.posicion.z });
      }
      return impacto;
    },

    render(dt, alpha) {
      visual.lerpVectors(prev, cuerpo.posicion, alpha);
      modelo.raiz.position.copy(visual);
      modelo.raiz.rotation.y = h.rumbo;
      modelo.animador.update(dt);
    },

    cambiarModelo(clase) {
      d.scene.remove(modelo.raiz);
      modelo.dispose();
      modelo = crearModelo(clase);
      h.modelo = modelo;
    },

    dispose() {
      d.scene.remove(modelo.raiz);
      modelo.dispose();
      fisica.quitarPersonaje(cuerpo);
    },
  };
  return h;
}

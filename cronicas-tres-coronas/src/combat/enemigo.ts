// Enemigo en el mundo: modelo KayKit de esqueleto + cuerpo de físicas + mente (sim/enemy-ai) + estadísticas (sim).
import * as THREE from 'three';
import { ENEMIGO_IA, ESQUELETOS, type VarianteEsqueleto } from '../content/feel';
import type { Rng } from '../core/rng';
import type { CargadorPersonajes, ModeloActor, Objetivo } from '../actors/types';
import type { CuerpoPersonaje, Fisica } from '../physics/types';
import { statsEnemigo, type StatsEnemigo } from '../sim/combat';
import { crearMente, pensar, type DecisionIA, type MenteEnemigo, type Percepcion } from '../sim/enemy-ai';

/** Brillo de aviso de ataque (naranja, como en el prototipo) y de golpe recibido (rojo). */
const COLOR_AVISO = 0xff8a20;
const COLOR_GOLPE = 0xff3030;
/** Velocidad lenta del clip de ataque durante la preparación (la pose «carga» el golpe). */
const VELOCIDAD_PREPARAR = 0.35;
const VELOCIDAD_DESCARGA = 1.5;

export interface Enemigo extends Objetivo {
  readonly variante: VarianteEsqueleto;
  readonly nombre: string;
  readonly stats: StatsEnemigo;
  vida: number;
  rumbo: number;
  readonly mente: MenteEnemigo;
  readonly modelo: ModeloActor;
  readonly cuerpo: CuerpoPersonaje;
  /** Segundos desde la muerte (para retirarlo de la escena). */
  muertoHace: number;
  /** Brillo rojo restante al recibir un golpe. */
  destello: number;
  /** Paso fijo: piensa y se mueve. Devuelve el evento de la IA de este paso. */
  pensar(percepcion: Percepcion, dt: number): DecisionIA;
  render(dt: number, alpha: number): void;
  /** Reacción visual al recibir un golpe (no toca la vida). */
  reaccionar(): void;
  morir(): void;
  dispose(): void;
}

export interface DepsEnemigo {
  scene: THREE.Scene;
  fisica: Fisica;
  cargador: CargadorPersonajes;
  rng: Rng;
}

const normalizarAngulo = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function crearEnemigo(id: string, variante: VarianteEsqueleto, x: number, z: number, nivel: number, d: DepsEnemigo, dormido = true): Enemigo {
  const def = ESQUELETOS[variante];
  const stats = statsEnemigo(def.tipo, nivel);
  const aDistancia = def.estilo === 'magia';
  const modelo = d.cargador.crear(def.modelo, {
    estilo: aDistancia ? 'magia' : '1H',
    armaDerecha: def.arma,
    armaIzquierda: def.escudo,
  });
  d.scene.add(modelo.raiz);
  const cuerpo = d.fisica.crearPersonaje(id, x, z, { radio: 0.4, altura: 1.7 });
  const posicion = cuerpo.posicion;
  const prev = posicion.clone();
  const visual = posicion.clone();
  const desp = new THREE.Vector3();
  const decision: DecisionIA = { vx: 0, vz: 0, mirar: Number.NaN, evento: 'ninguno' };
  const mente = crearMente(x, z, aDistancia, d.rng, dormido);
  let rumboVisualPrev = 0;
  let velocidadActual = 0;

  const e: Enemigo = {
    id,
    variante,
    nombre: variante === 'mago' ? 'Esqueleto hechicero' : variante === 'esbirro' ? 'Esbirro esquelético' : 'Esqueleto',
    stats,
    vida: stats.vida,
    rumbo: d.rng.next() * Math.PI * 2,
    mente,
    modelo,
    cuerpo,
    posicion,
    altura: 1.1,
    get vivo() {
      return mente.estado !== 'muerto';
    },
    muertoHace: 0,
    destello: 0,

    pensar(per, dt) {
      prev.copy(posicion);
      rumboVisualPrev = e.rumbo;
      const an = modelo.animador;
      const antes = mente.estado;
      pensar(mente, per, dt, d.rng, decision);

      if (!Number.isNaN(decision.mirar)) e.rumbo += normalizarAngulo(decision.mirar - e.rumbo) * Math.min(1, 8 * dt);
      desp.set(decision.vx * dt, 0, decision.vz * dt);
      if (cuerpo.activo) cuerpo.mover(desp, dt);
      velocidadActual = Math.hypot(decision.vx, decision.vz);

      // ---- Animación según el estado de la mente ----
      switch (decision.evento) {
        case 'despierta':
          mente.duracionDespertar = an.reproducir('despertar');
          break;
        case 'preparar':
          an.reproducir(aDistancia ? 'disparar' : 'atacar', { indice: 0, velocidad: VELOCIDAD_PREPARAR, fundido: 0.15 });
          break;
        case 'impacto':
        case 'disparo': {
          an.velocidad(VELOCIDAD_DESCARGA);
          mente.duracionAtaque = 0.45;
          break;
        }
        default:
          break;
      }
      const estado = mente.estado;
      // Ojo: locomocion() corta un clip de una vez; solo se llama cuando el golpe/reacción ya terminó.
      if (estado === 'perseguir' || estado === 'rodear' || estado === 'volver') {
        if (an.terminado || (an.estado !== 'atacar' && an.estado !== 'golpeado' && an.estado !== 'despertar' && an.estado !== 'disparar')) {
          an.locomocion(velocidadActual / ENEMIGO_IA.velocidadAcecho);
        }
      } else if (estado === 'recuperar' && an.terminado) {
        an.locomocion(0);
      } else if (estado === 'inactivo' && antes !== 'inactivo') {
        an.locomocion(0);
      }
      return decision;
    },

    render(dt, alpha) {
      visual.lerpVectors(prev, posicion, alpha);
      modelo.raiz.position.copy(visual);
      modelo.raiz.rotation.y = rumboVisualPrev + normalizarAngulo(e.rumbo - rumboVisualPrev) * alpha;
      // Brillo: aviso naranja que crece durante la preparación; destello rojo al recibir golpe.
      e.destello = Math.max(0, e.destello - dt);
      if (e.destello > 0) {
        modelo.brillo(Math.min(1, e.destello * 8), COLOR_GOLPE);
      } else if (mente.estado === 'preparar') {
        const total = aDistancia ? ENEMIGO_IA.preparacionDistancia : ENEMIGO_IA.preparacion;
        modelo.brillo(0.25 + 0.75 * Math.min(1, mente.t / total), COLOR_AVISO);
      } else {
        modelo.brillo(0);
      }
      modelo.animador.update(dt);
    },

    reaccionar() {
      e.destello = 0.15;
      if (mente.estado === 'golpeado') modelo.animador.reproducir('golpeado', { fundido: 0.05 });
    },

    morir() {
      modelo.animador.reproducir('morir', { fundido: 0.08 });
      cuerpo.activo = false;
      e.destello = 0;
    },

    dispose() {
      d.scene.remove(modelo.raiz);
      modelo.dispose();
      d.fisica.quitarPersonaje(cuerpo);
    },
  };
  return e;
}

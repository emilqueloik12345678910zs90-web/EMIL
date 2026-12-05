// Animador de un actor KayKit sobre THREE.AnimationMixer. Pesos gestionados a mano (sin crossFadeTo) para mezclar
// la locomoción (reposo/andar/correr a la vez) con los estados de una vez, sin asignar memoria por fotograma.
import * as THREE from 'three';
import {
  acercar,
  clipPara,
  esBucle,
  esLocomocion,
  estadoLocomocion,
  periodoMezcla,
  pesosLocomocion,
  type PerfilClips,
} from './clips';
import type { Animador, EstadoAnim, OpcionesAnim } from './types';

/** Fundido por defecto (s) y el de la esquiva, más corto para que responda al instante. */
export const FUNDIDO = 0.1;
export const FUNDIDO_ESQUIVA = 0.06;
/** Fundido al volver a la locomoción con `locomocion(v)` desde un estado de una vez. */
export const FUNDIDO_VUELTA = 0.15;
/** Rapidez con que la velocidad de locomoción interna persigue a la pedida (1/s). */
const SUAVIZADO_LOCOMOCION = 10;

interface Capa {
  readonly nombre: string;
  readonly accion: THREE.AnimationAction;
  readonly duracion: number;
  peso: number;
  objetivo: number;
  /** Unidades de peso por segundo. */
  rapidez: number;
}

export interface AnimadorKayKit extends Animador {
  /** Nombre del clip que suena ahora (depuración y banco de pruebas). */
  readonly clipActual: string;
  /** Detiene todo y suelta el mezclador. */
  dispose(): void;
}

/**
 * Crea el animador de un clon. `clips` ya filtrados para este modelo (por nombre). Los clips que falten se
 * sustituyen por 'Idle' (con un aviso una sola vez).
 */
export function crearAnimador(
  objetivo: THREE.Object3D,
  clips: ReadonlyMap<string, THREE.AnimationClip>,
  perfil: PerfilClips,
): AnimadorKayKit {
  const mezclador = new THREE.AnimationMixer(objetivo);
  const capas: Capa[] = [];
  const porNombre = new Map<string, Capa>();
  const avisados = new Set<string>();

  function crearCapa(nombre: string): Capa {
    let clip = clips.get(nombre);
    if (!clip) {
      if (!avisados.has(nombre)) {
        avisados.add(nombre);
        console.warn(`[actores] falta el clip «${nombre}»; se usa Idle`);
      }
      clip = clips.get('Idle');
      if (!clip) throw new Error('[actores] no hay ni siquiera el clip Idle');
    }
    const accion = mezclador.clipAction(clip);
    accion.setEffectiveWeight(0);
    return { nombre, accion, duracion: Math.max(clip.duration, 1e-3), peso: 0, objetivo: 0, rapidez: 1 };
  }

  /** Capas de los estados de una vez y de bloquear (se crean la primera vez que se piden). */
  function capa(nombre: string): Capa {
    let c = porNombre.get(nombre);
    if (!c) {
      c = crearCapa(nombre);
      porNombre.set(nombre, c);
      capas.push(c);
    }
    return c;
  }

  // Locomoción: tres acciones propias, fuera de `capas`.
  const loco = [
    crearCapa(clipPara('reposo', perfil)),
    crearCapa(clipPara('andar', perfil)),
    crearCapa(clipPara('correr', perfil)),
  ] as const;
  const [cReposo, cAndar, cCorrer] = loco;
  for (const c of loco) c.accion.setLoop(THREE.LoopRepeat, Infinity);

  const pesos: [number, number, number] = [1, 0, 0];
  let pesoLoco = 1;
  let objetivoLoco = 1;
  let rapidezLoco = 1 / FUNDIDO;
  let locoEnMarcha = false;
  let modoLoco = true;
  let vObjetivo = 0;
  let vActual = 0;
  let velLoco = 1;

  let estado: EstadoAnim = 'reposo';
  let actual: Capa | null = null;
  let terminadoFlag = false;
  let golpes = 0;
  let acumulado = 0;
  let cuenta = 0;

  const alTerminar = (e: { action: THREE.AnimationAction }): void => {
    if (actual && e.action === actual.accion) terminadoFlag = true;
  };
  mezclador.addEventListener('finished', alTerminar);

  function arrancarLoco(): void {
    if (locoEnMarcha) return;
    // Las tres a la vez desde t = 0: así andar y correr comparten fase.
    for (const c of loco) {
      c.accion.reset();
      c.accion.setEffectiveWeight(0);
      c.accion.play();
    }
    locoEnMarcha = true;
  }

  function pararLoco(): void {
    if (!locoEnMarcha) return;
    for (const c of loco) c.accion.stop();
    locoEnMarcha = false;
  }

  function apagarOtras(excepto: Capa | null, rapidez: number): void {
    for (let i = 0; i < capas.length; i++) {
      const c = capas[i]!;
      if (c === excepto) continue;
      c.objetivo = 0;
      c.rapidez = rapidez;
    }
  }

  /** Pasa a la mezcla de locomoción (sin reiniciar los clips si ya sonaban). */
  function entrarLoco(v: number, rapidez: number, velocidad: number): void {
    if (!modoLoco) {
      modoLoco = true;
      vActual = v;
      arrancarLoco();
    }
    vObjetivo = v;
    objetivoLoco = 1;
    rapidezLoco = rapidez;
    velLoco = velocidad;
    apagarOtras(null, rapidez);
    actual = null;
    terminadoFlag = false;
  }

  function duracionLoco(e: EstadoAnim): number {
    return (e === 'reposo' ? cReposo : e === 'andar' ? cAndar : cCorrer).duracion;
  }

  const animador: AnimadorKayKit = {
    intervalo: 1,
    get estado() {
      return estado;
    },
    get clipActual() {
      if (modoLoco) return (vActual < 0.5 ? cReposo : vActual < 1.5 ? cAndar : cCorrer).nombre;
      return actual ? actual.nombre : '';
    },
    get progreso() {
      if (modoLoco || !actual) {
        const ref = vActual < 0.5 ? cReposo : vActual < 1.5 ? cAndar : cCorrer;
        return (ref.accion.time % ref.duracion) / ref.duracion;
      }
      if (esBucle(estado)) return (actual.accion.time % actual.duracion) / actual.duracion;
      if (terminadoFlag) return 1;
      return Math.min(1, Math.max(0, actual.accion.time / actual.duracion));
    },
    get terminado() {
      if (modoLoco || !actual || esBucle(estado)) return false;
      return terminadoFlag || actual.accion.time >= actual.duracion - 1e-4;
    },

    reproducir(nuevo: EstadoAnim, op: OpcionesAnim = {}): number {
      const fundido = Math.max(0, op.fundido ?? (nuevo === 'esquivar' ? FUNDIDO_ESQUIVA : FUNDIDO));
      const rapidez = fundido > 0 ? 1 / fundido : Infinity;
      const velocidad = op.velocidad !== undefined && op.velocidad > 0 ? op.velocidad : 1;

      if (esLocomocion(nuevo) && op.clip === undefined) {
        const v = nuevo === 'reposo' ? 0 : nuevo === 'andar' ? 1 : 2;
        entrarLoco(v, rapidez, velocidad);
        estado = nuevo;
        return duracionLoco(nuevo) / velocidad;
      }
      // Un bucle que ya suena (bloquear) no se reinicia.
      if (esBucle(nuevo) && nuevo === estado && actual && op.clip === undefined) {
        actual.accion.timeScale = velocidad;
        return actual.duracion / velocidad;
      }

      const nombre =
        op.clip ??
        clipPara(nuevo, perfil, {
          indice: op.indice,
          direccion: op.direccion,
          golpe: nuevo === 'golpeado' ? golpes++ : 0,
        });
      const c = capa(nombre);
      modoLoco = false;
      objetivoLoco = 0;
      rapidezLoco = rapidez;
      apagarOtras(c, rapidez);
      const a = c.accion;
      a.reset();
      if (esBucle(nuevo)) {
        a.setLoop(THREE.LoopRepeat, Infinity);
        a.clampWhenFinished = false;
      } else {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      a.timeScale = velocidad;
      a.play();
      c.objetivo = 1;
      c.rapidez = rapidez;
      if (rapidez === Infinity) {
        c.peso = 1;
        a.setEffectiveWeight(1);
      }
      actual = c;
      terminadoFlag = false;
      estado = nuevo;
      return c.duracion / velocidad;
    },

    locomocion(v: number): void {
      const x = v < 0 ? 0 : v > 2 ? 2 : Number.isFinite(v) ? v : 0;
      // Desde un estado de una vez (salvo morir) vuelve a la mezcla con fundido; desde bloquear, no.
      if (!modoLoco && estado !== 'morir' && estado !== 'bloquear') entrarLoco(x, 1 / FUNDIDO_VUELTA, velLoco);
      vObjetivo = x;
      if (modoLoco) estado = estadoLocomocion(x);
    },

    velocidad(v: number): void {
      const vel = v > 0 && Number.isFinite(v) ? v : 1;
      if (modoLoco || !actual) velLoco = vel;
      else actual.accion.timeScale = vel;
    },

    update(dt: number): void {
      acumulado += dt;
      cuenta++;
      const n = animador.intervalo >= 1 ? Math.floor(animador.intervalo) : 1;
      if (cuenta < n) return;
      const d = acumulado;
      acumulado = 0;
      cuenta = 0;

      // Locomoción.
      vActual += (vObjetivo - vActual) * Math.min(1, d * SUAVIZADO_LOCOMOCION);
      pesoLoco = acercar(pesoLoco, objetivoLoco, rapidezLoco, d);
      if (pesoLoco > 0) {
        arrancarLoco();
        pesosLocomocion(vActual, pesos);
        const periodo = periodoMezcla(pesos[1], pesos[2], cAndar.duracion, cCorrer.duracion);
        cReposo.accion.timeScale = velLoco;
        cAndar.accion.timeScale = (cAndar.duracion / periodo) * velLoco;
        cCorrer.accion.timeScale = (cCorrer.duracion / periodo) * velLoco;
        cReposo.accion.setEffectiveWeight(pesoLoco * pesos[0]);
        cAndar.accion.setEffectiveWeight(pesoLoco * pesos[1]);
        cCorrer.accion.setEffectiveWeight(pesoLoco * pesos[2]);
      } else {
        pararLoco();
      }

      // Estados de una vez y bloquear.
      for (let i = 0; i < capas.length; i++) {
        const c = capas[i]!;
        c.peso = acercar(c.peso, c.objetivo, c.rapidez, d);
        if (c.peso <= 0 && c.objetivo <= 0) {
          if (c.accion.isScheduled()) c.accion.stop();
          continue;
        }
        c.accion.setEffectiveWeight(c.peso);
      }

      mezclador.update(d);
    },

    dispose(): void {
      mezclador.removeEventListener('finished', alTerminar);
      mezclador.stopAllAction();
      mezclador.uncacheRoot(objetivo);
    },
  };

  arrancarLoco();
  cReposo.accion.setEffectiveWeight(1);
  return animador;
}

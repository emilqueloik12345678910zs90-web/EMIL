// window.__dbg: estado del juego y acciones para que los bots y las pruebas jueguen.
import type { QualityLevel } from '../core/events';
import type { Services } from '../core/modules';
import type { QualityManager } from '../core/quality';
import type { ClassId } from '../content';
import type { VarianteEnemigo } from '../content/feel';
import type { Combate } from '../combat/combate';
import type { MotorMisiones } from '../sim/quests';
import type { Personaje } from '../sim/state';
import { darObjeto } from '../sim/effects';
import type { Accion, Entrada } from '../ui/input';
import { autotestCombate, autotestEsquiva } from './autotests/combate';

/** Lo que __dbg necesita del jugador. */
export interface JugadorDbg {
  readonly pos: { x: number; y: number; z: number };
  readonly recorrido: number;
  teletransportar(x: number, z: number): void;
}

export interface Dbg {
  version: string;
  estado(): Record<string, unknown>;
  /** Teletransporta a (x, z) o a un lugar con nombre ('robledo', 'castelvar', 'lago', id de asentamiento o lugar). */
  tp(x: number | string, z?: number): void;
  /** Fuerza el clima (null = automático por región). */
  clima(c: string | null, intensidad?: number): void;
  setTime(hora: number): void;
  give(objeto: string): void;
  startQuest(id: string): boolean;
  advance(id: string): void;
  talkTo(npc: string): string[];
  /** Fuerza el joystick (x derecha, y adelante) o lo suelta con null. */
  mover(x: number, y: number): void;
  soltar(): void;
  calidad(n: QualityLevel): void;
  /** Aparece un esqueleto ('guerrero' | 'picaro' | 'mago' | 'esbirro') en (x, z); por defecto, 4 m delante. */
  spawn(variante?: VarianteEnemigo, x?: number, z?: number, nivel?: number): string;
  /** Pulsa una acción de combate como si se tocara su botón. */
  pulsar(accion: Accion): void;
  /** Cambia la clase (y el héroe) para probar los cinco estilos. */
  clase(c: ClassId): void;
  reaparecer(): void;
  /** Lanza un autotest bajo demanda ('combate' | 'esquiva'); devuelve si pasó. */
  autotest(nombre: 'combate' | 'esquiva'): Promise<boolean>;
  enterDungeon(...args: unknown[]): string;
  autotests: Record<string, 'PASS' | string>;
}

declare global {
  interface Window {
    __dbg?: Dbg;
  }
}

export function instalarDbg(d: {
  s: Services;
  jugador: JugadorDbg | null;
  combate: Combate | null;
  camaraYaw?: () => number;
  entrada: Entrada;
  quality: QualityManager;
  personaje: Personaje;
  /** Lugares con nombre para tp. */
  lugares?: Record<string, { x: number; z: number }>;
  /** Carga el mundo alrededor de un punto antes de soltar al jugador. */
  preparar?: (x: number, z: number) => Promise<void> | void;
  forzarClima?: (c: string | null, intensidad?: number) => void;
  misiones: MotorMisiones;
  modulos: () => string[];
  fps: () => number;
  llamadas: () => number;
}): Dbg {
  const pendiente = (que: string, entrega: number) => (): string => `${que} llega en la entrega ${entrega}`;
  const dbg: Dbg = {
    version: __APP_VERSION__,
    estado: () => ({
      hora: d.s.clock.hora,
      dia: d.s.clock.dia,
      jugador: d.jugador ? { x: d.jugador.pos.x, y: d.jugador.pos.y, z: d.jugador.pos.z, recorrido: d.jugador.recorrido } : null,
      calidad: d.quality.nivel,
      camaraYaw: d.camaraYaw?.() ?? null,
      escala: d.quality.escala,
      fps: d.fps(),
      llamadas: d.llamadas(),
      modulos: d.modulos(),
      personaje: d.personaje,
      combate: d.combate
        ? {
            accion: d.combate.heroe.luchador.accion,
            fijado: d.combate.heroe.fijado?.id ?? null,
            enemigos: d.combate.enemigos.map((e) => ({ id: e.id, vida: e.vida, estado: e.mente.estado, x: e.posicion.x, z: e.posicion.z })),
            registro: { ...d.combate.registro },
          }
        : null,
      misiones: d.misiones.estado,
    }),
    tp: (x, z) => {
      const p = typeof x === 'string' ? d.lugares?.[x] : { x, z: z ?? 0 };
      if (!p) return;
      void d.preparar?.(p.x, p.z);
      d.jugador?.teletransportar(p.x, p.z);
    },
    clima: (c, i) => d.forzarClima?.(c, i),
    setTime: (h) => d.s.clock.setHora(h),
    give: (o) => {
      darObjeto(d.personaje, o, d.s.bus);
      d.misiones.comprobarObjetos();
    },
    startQuest: (id) => d.misiones.iniciar(id),
    advance: (id) => d.misiones.avanzar(id),
    talkTo: (npc) => d.misiones.accionesCon(npc).map((a) => `${a.tipo}: ${a.texto}`),
    mover: (x, y) => {
      d.entrada.forzado = { x, y };
    },
    soltar: () => {
      d.entrada.forzado = null;
    },
    calidad: (n) => d.quality.setNivel(n),
    spawn: (variante = 'guerrero', x, z, nivel = 1) => {
      const c = d.combate;
      if (!c) return 'combate desactivado';
      const h = c.heroe;
      const px = x ?? h.pos.x - Math.sin(h.rumbo) * 4;
      const pz = z ?? h.pos.z - Math.cos(h.rumbo) * 4;
      return c.aparecer(variante, px, pz, nivel, false).id;
    },
    pulsar: (a) => d.entrada.pulsar(a),
    clase: (c) => d.combate?.cambiarClase(c),
    reaparecer: () => d.combate?.reaparecer(),
    autotest: async (nombre) => {
      if (!d.combate) return false;
      return nombre === 'combate' ? autotestCombate(dbg, d.combate, d.s.bus) : autotestEsquiva(dbg, d.combate, d.s.bus);
    },
    enterDungeon: pendiente('Entrar en mazmorras', 4),
    autotests: {},
  };
  window.__dbg = dbg;
  return dbg;
}

// window.__dbg: estado del juego y acciones para que los bots y las pruebas jueguen.
import type { QualityLevel } from '../core/events';
import type { Services } from '../core/modules';
import type { QualityManager } from '../core/quality';
import type { Jugador } from '../actors/player-capsule';
import type { MotorMisiones } from '../sim/quests';
import type { Personaje } from '../sim/state';
import { darObjeto } from '../sim/effects';
import type { Entrada } from '../ui/input';

export interface Dbg {
  version: string;
  estado(): Record<string, unknown>;
  tp(x: number, z: number): void;
  setTime(hora: number): void;
  give(objeto: string): void;
  startQuest(id: string): boolean;
  advance(id: string): void;
  talkTo(npc: string): string[];
  /** Fuerza el joystick (x derecha, y adelante) o lo suelta con null. */
  mover(x: number, y: number): void;
  soltar(): void;
  calidad(n: QualityLevel): void;
  spawn(...args: unknown[]): string;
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
  jugador: Jugador | null;
  entrada: Entrada;
  quality: QualityManager;
  personaje: Personaje;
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
      escala: d.quality.escala,
      fps: d.fps(),
      llamadas: d.llamadas(),
      modulos: d.modulos(),
      personaje: d.personaje,
      misiones: d.misiones.estado,
    }),
    tp: (x, z) => d.jugador?.teletransportar(x, z),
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
    spawn: pendiente('Aparecer enemigos', 1),
    enterDungeon: pendiente('Entrar en mazmorras', 4),
    autotests: {},
  };
  window.__dbg = dbg;
  return dbg;
}

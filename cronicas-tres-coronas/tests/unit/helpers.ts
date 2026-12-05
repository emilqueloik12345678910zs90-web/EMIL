// Utilidades para jugar misiones en simulación pura.
import { POR_ID, type Etapa } from '../../src/content';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { MotorMisiones } from '../../src/sim/quests';
import { crearPersonaje, type Personaje } from '../../src/sim/state';
import { restaurar } from '../../src/sim/stats';

export function partida(seed = 7): { p: Personaje; motor: MotorMisiones; bus: EventBus } {
  const bus = new EventBus();
  const p = crearPersonaje('Prueba', 'humano', 'guerrero', 'soldado');
  restaurar(p);
  const motor = new MotorMisiones(p, new Rng(seed), bus);
  motor.conectar(bus);
  return { p, motor, bus };
}

/**
 * Resuelve la etapa actual de una misión como lo haría el jugador.
 * `decidir` elige el índice de opción en las decisiones (por defecto la primera visible).
 */
export function resolverEtapa(
  m: ReturnType<typeof partida>,
  id: string,
  decidir: (e: Extract<Etapa, { tipo: 'decision' }>, visibles: number[]) => number = (_e, v) => v[0]!,
): void {
  const e = m.motor.etapaActual(id);
  if (!e) throw new Error(`${id}: sin etapa activa`);
  const hablarCon = (npc: string): void => {
    const a = m.motor.accionesCon(npc).find((x) => x.mision === id && x.tipo !== 'iniciar');
    if (!a) throw new Error(`${id}: ${npc} no ofrece nada para la etapa «${e.objetivo}»`);
    m.motor.ejecutar(a);
  };
  switch (e.tipo) {
    case 'hablar':
    case 'entregar':
      hablarCon(e.npc);
      break;
    case 'matar': {
      const tipo = e.enemigo ?? e.aparicion.enemigo;
      const def = POR_ID.enemigo.get(tipo)!;
      for (let i = 0; i < e.cantidad; i++)
        m.bus.emit('enemigoMuerto', { id: `e${i}`, tipo, etiqueta: def.etiqueta, posicion: { x: e.zona.x, z: e.zona.z } });
      break;
    }
    case 'limpiar':
    case 'objeto': {
      const d = POR_ID.mazmorra.get(e.mazmorra)!;
      const def = POR_ID.enemigo.get(d.jefe)!;
      m.bus.emit('enemigoMuerto', { id: 'jefe', tipo: d.jefe, etiqueta: def.etiqueta, posicion: { x: 0, z: 0 }, jefeDe: d.id });
      break;
    }
    case 'ir':
      m.bus.emit('jugadorMovido', { x: e.zona.x, z: e.zona.z });
      break;
    case 'decision': {
      hablarCon(e.npc);
      const visibles = m.motor.opcionesDecision(id).map((o) => o.indice);
      m.motor.elegir(id, decidir(e, visibles));
      break;
    }
  }
}

/** Empieza (si hace falta) y juega una misión hasta el final. */
export function jugarMision(
  m: ReturnType<typeof partida>,
  id: string,
  decidir?: Parameters<typeof resolverEtapa>[2],
  maxPasos = 30,
): void {
  if (!m.motor.estado[id]) {
    const mision = POR_ID.mision.get(id)!;
    if (mision.inicio) {
      const a = m.motor.accionesCon(mision.inicio.npc).find((x) => x.tipo === 'iniciar' && x.mision === id);
      if (!a) throw new Error(`${id}: ${mision.inicio.npc} no la ofrece`);
      m.motor.ejecutar(a);
    } else m.motor.iniciar(id);
  }
  let pasos = 0;
  while (!m.motor.terminada(id)) {
    if (++pasos > maxPasos) throw new Error(`${id}: no termina en ${maxPasos} pasos`);
    resolverEtapa(m, id, decidir);
  }
}

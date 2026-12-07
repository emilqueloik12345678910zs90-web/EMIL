// Autotests de combate (se lanzan con __dbg.autotest('combate') o ('esquiva'); los usan smoke y e2e).
//  · combate: el héroe mata a un esqueleto a golpes de «Atacar».
//  · esquiva: el héroe esquiva justo cuando el esqueleto descarga el golpe y no recibe daño.
// Imprimen «AUTOTEST PASS <nombre>» o «AUTOTEST FAIL <nombre> <motivo>».
import { ENEMIGO_IA } from '../../content/feel';
import type { EventBus } from '../../core/events';
import type { Combate } from '../../combat/combate';
import type { Dbg } from '../dbg';

const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Espera hasta que `cond` sea cierta o pase `ms` (comprueba cada 30 ms). */
async function hasta(cond: () => boolean, ms: number): Promise<boolean> {
  const fin = performance.now() + ms;
  while (performance.now() < fin) {
    if (cond()) return true;
    await esperar(30);
  }
  return cond();
}

function informar(dbg: Dbg, nombre: string, ok: boolean, motivo = ''): boolean {
  dbg.autotests[nombre] = ok ? 'PASS' : motivo;
  if (ok) console.log(`AUTOTEST PASS ${nombre}`);
  else console.error(`AUTOTEST FAIL ${nombre} ${motivo}`);
  return ok;
}

// Prados libres junto a Robledo (entrega 2), dentro de las celdas que se cargan al arrancar.
/** Prepara un duelo: héroe en (x, z) mirando a −Z y un esqueleto despierto delante. */
function duelo(c: Combate, x: number, z: number, distancia: number): ReturnType<Combate['aparecer']> {
  c.limpiar();
  c.reaparecer();
  c.heroe.teletransportar(x, z);
  c.heroe.rumbo = 0;
  return c.aparecer('guerrero', x, z - distancia, 1, false);
}

export async function autotestCombate(dbg: Dbg, c: Combate, bus: EventBus): Promise<boolean> {
  const nombre = 'combate';
  try {
    const e = duelo(c, 460, 660, 1.6);
    const antes = { ...(dbg.estado().personaje as { xp: number; nivel: number }) };
    let muerto = false;
    const off = bus.on('enemigoMuerto', (ev) => {
      if (ev.id === e.id) muerto = true;
    });
    const golpes0 = c.registro.golpesDados;
    const fin = performance.now() + 20_000;
    while (!muerto && performance.now() < fin) {
      dbg.pulsar('atacar');
      await esperar(180);
      // Si el héroe cae (mala suerte con los dados), se levanta y sigue.
      if (c.heroe.luchador.accion === 'muerto') c.reaparecer();
    }
    off();
    if (!muerto) return informar(dbg, nombre, false, `el esqueleto no murió (vida ${e.vida}, golpes ${c.registro.golpesDados - golpes0})`);
    const p = dbg.estado().personaje as { xp: number; nivel: number };
    if (p.xp === antes.xp && p.nivel === antes.nivel) return informar(dbg, nombre, false, 'no se ganó experiencia');
    return informar(dbg, nombre, true);
  } catch (err) {
    return informar(dbg, nombre, false, String(err));
  }
}

export async function autotestEsquiva(dbg: Dbg, c: Combate, bus: EventBus): Promise<boolean> {
  const nombre = 'esquiva';
  try {
    const e = duelo(c, 580, 600, 1.3);
    const personaje = (): { vida: number } => dbg.estado().personaje as { vida: number };
    let avisado = false;
    const off = bus.on('avisoAtaque', (ev) => {
      if (ev.atacante === e.id) avisado = true;
    });
    if (!(await hasta(() => avisado, 8000))) {
      off();
      return informar(dbg, nombre, false, 'el esqueleto no avisó antes de atacar');
    }
    off();
    // Espera a que falten ~0,25 s para el golpe y esquiva (la invulnerabilidad dura 0,4 s).
    await hasta(() => e.mente.estado === 'preparar' && e.mente.t >= ENEMIGO_IA.preparacion - 0.25, 3000);
    const vida0 = personaje().vida;
    const esquivas0 = c.registro.esquivas;
    dbg.pulsar('esquivar');
    await hasta(() => e.mente.estado === 'recuperar' || e.mente.estado === 'perseguir', 3000);
    await esperar(150);
    if (c.registro.esquivas <= esquivas0) return informar(dbg, nombre, false, 'el golpe no contó como esquivado');
    if (personaje().vida < vida0) return informar(dbg, nombre, false, `recibió daño esquivando (${vida0} → ${personaje().vida})`);
    c.limpiar();
    return informar(dbg, nombre, true);
  } catch (err) {
    return informar(dbg, nombre, false, String(err));
  }
}

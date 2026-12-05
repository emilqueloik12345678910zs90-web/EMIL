// Autotest de arranque: el juego dibuja, el reloj corre y la cápsula se mueve con el joystick.
// Imprime «AUTOTEST PASS arranque» o «AUTOTEST FAIL arranque <motivo>» en la consola.
import type { Dbg } from '../dbg';

const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function autotestArranque(dbg: Dbg, opciones: { conMovimiento: boolean }): Promise<boolean> {
  const nombre = 'arranque';
  const fallo = (motivo: string): boolean => {
    dbg.autotests[nombre] = motivo;
    console.error(`AUTOTEST FAIL ${nombre} ${motivo}`);
    return false;
  };
  try {
    await esperar(600);
    const e0 = dbg.estado();
    if (typeof e0.llamadas !== 'number' || e0.llamadas <= 0) return fallo('no se ha dibujado nada');
    const hora0 = e0.hora as number;
    if (opciones.conMovimiento) {
      const j0 = e0.jugador as { recorrido: number } | null;
      if (!j0) return fallo('no hay jugador');
      dbg.mover(0, 1);
      await esperar(700);
      dbg.soltar();
      const j1 = dbg.estado().jugador as { recorrido: number };
      if (j1.recorrido - j0.recorrido < 0.5) return fallo(`la cápsula no se movió (${(j1.recorrido - j0.recorrido).toFixed(2)} m)`);
    }
    const hora1 = dbg.estado().hora as number;
    if (!(hora1 > hora0)) return fallo('el reloj no avanza');
    dbg.autotests[nombre] = 'PASS';
    console.log(`AUTOTEST PASS ${nombre}`);
    return true;
  } catch (err) {
    return fallo(String(err));
  }
}

// Lógica pura de `src/world/pueblos/plan.ts`: reparto por celdas, cuentas de casas, colisiones (sin tapar las
// puertas y sin huecos en la muralla), chimeneas y luces por hora.
import { describe, expect, it } from 'vitest';
import { LIMITES_MUNDO, TAM_CELDA } from '../../src/core/mundo';
import { ELEMENTOS, MURALLA_CASTELVAR, PUEBLO_POR_ID, PUEBLOS, alturaBase, type ElementoMundo } from '../../src/content/mundo';
import {
  CHIMENEAS_POR_PUEBLO,
  aMundo,
  brilloFuego,
  brilloVentanas,
  celdasConContenido,
  chimeneasDe,
  colisionesDe,
  contenidoDeCelda,
  dentroDe,
  elementosPorLote,
  loteDe,
  nocheDe,
  piezasTramo,
  type Colision,
} from '../../src/world/pueblos/plan';

const I0 = Math.floor((LIMITES_MUNDO.xMin - 200) / TAM_CELDA);
const I1 = Math.floor((LIMITES_MUNDO.xMax + 200) / TAM_CELDA);
const J0 = Math.floor((LIMITES_MUNDO.zMin - 200) / TAM_CELDA);
const J1 = Math.floor((LIMITES_MUNDO.zMax + 200) / TAM_CELDA);

function todasLasCeldas(): { i: number; j: number }[] {
  const out: { i: number; j: number }[] = [];
  for (let i = I0; i <= I1; i++) for (let j = J0; j <= J1; j++) out.push({ i, j });
  return out;
}

/** Colisiones de un elemento con su base a la altura del suelo (como hace index.ts, sin enterrar). */
function colisiones(e: ElementoMundo): Colision[] {
  return colisionesDe(e, alturaBase(e.x, e.z) - 0.2);
}

describe('pueblos · reparto por celdas', () => {
  it('cada elemento cae en exactamente una celda', () => {
    const vistos = new Map<ElementoMundo, number>();
    for (const { i, j } of todasLasCeldas()) for (const e of contenidoDeCelda(i, j).elementos) vistos.set(e, (vistos.get(e) ?? 0) + 1);
    expect(vistos.size).toBe(ELEMENTOS.length);
    for (const n of vistos.values()) expect(n).toBe(1);
  });

  it('todas las celdas con contenido están dentro de la rejilla recorrida', () => {
    for (const k of celdasConContenido()) {
      const [i, j] = k.split(',').map(Number) as [number, number];
      expect(i).toBeGreaterThanOrEqual(I0);
      expect(i).toBeLessThanOrEqual(I1);
      expect(j).toBeGreaterThanOrEqual(J0);
      expect(j).toBeLessThanOrEqual(J1);
    }
  });

  it('las casas suman 48 en Castelvar y 14 en Robledo, y los edificios con nombre están todos', () => {
    const casas = new Map<string, number>();
    const nombres = new Map<string, Set<string>>();
    for (const { i, j } of todasLasCeldas()) {
      for (const e of contenidoDeCelda(i, j).elementos) {
        if (e.clase !== 'edificio' || !PUEBLO_POR_ID[e.origen]) continue;
        if (e.casa) casas.set(e.origen, (casas.get(e.origen) ?? 0) + 1);
        else {
          let s = nombres.get(e.origen);
          if (!s) nombres.set(e.origen, (s = new Set()));
          s.add(e.nombre ?? e.id);
        }
      }
    }
    expect(casas.get('castelvar')).toBe(48);
    expect(casas.get('robledo')).toBe(14);
    expect(nombres.get('castelvar')?.size).toBe(10);
    for (const n of ['El Jabalí Tuerto', 'Casa de la Alcaldesa', 'Molino de Garet', 'Granja de los Ferrán', 'Capilla vieja del Alba']) {
      expect(nombres.get('robledo')?.has(n)).toBe(true);
    }
    // Los otros seis asentamientos tienen algo que dibujar.
    for (const p of PUEBLOS) expect(p.edificios.length).toBeGreaterThan(5);
  });

  it('calles, plazas y campos se reparten sin perder ni duplicar nada', () => {
    let largo = 0;
    let plazas = 0;
    let campos = 0;
    for (const { i, j } of todasLasCeldas()) {
      const c = contenidoDeCelda(i, j);
      for (const t of c.calles) largo += Math.hypot(t.bx - t.ax, t.bz - t.az);
      plazas += c.plazas.length;
      campos += c.campos.length;
    }
    const esperado = PUEBLOS.reduce((s, p) => s + p.calles.reduce((u, k) => u + k.linea.largo, 0), 0);
    expect(largo).toBeCloseTo(esperado, 3);
    expect(plazas).toBe(PUEBLOS.reduce((s, p) => s + p.plazas.length, 0));
    expect(campos).toBe(PUEBLOS.reduce((s, p) => s + p.campos.length, 0));
    expect(PUEBLO_POR_ID.robledo!.campos.length).toBeGreaterThan(0);
  });

  it('lotes: un pueblo, un lugar o «caminos»', () => {
    expect(loteDe('castelvar')).toBe('pueblo:castelvar');
    expect(loteDe('lugar:torre-vigia')).toBe('lugar:torre-vigia');
    expect(loteDe('camino:camino-real')).toBe('caminos');
    expect(loteDe('cruce')).toBe('caminos');
    let n = 0;
    for (const l of elementosPorLote().values()) n += l.length;
    expect(n).toBe(ELEMENTOS.length);
    expect(elementosPorLote().get('pueblo:castelvar')!.filter((e) => e.clase === 'edificio' && e.casa)).toHaveLength(48);
  });
});

describe('pueblos · colisiones', () => {
  const castelvar = ELEMENTOS.filter((e) => e.origen === 'castelvar');
  const cols = castelvar.flatMap(colisiones);

  it('cada edificio, torre, tramo y puerta lleva colisión; fuente, pozo y roble grande también', () => {
    for (const e of ELEMENTOS) {
      if (e.clase === 'edificio' || e.clase === 'muralla') expect(colisiones(e).length).toBeGreaterThan(0);
    }
    const fuente = castelvar.find((e) => e.clase === 'objeto' && e.id === 'fuente')!;
    expect(colisiones(fuente).length).toBeGreaterThan(0);
    const pozo = ELEMENTOS.find((e) => e.clase === 'objeto' && e.id === 'pozo')!;
    expect(colisiones(pozo).length).toBeGreaterThan(0);
    const roble = ELEMENTOS.find((e) => e.clase === 'arbol' && e.id === 'roble-grande')!;
    const c = colisiones(roble)[0]!;
    expect(c.tipo).toBe('cilindro');
    if (c.tipo === 'cilindro') expect(c.r).toBeGreaterThan(1);
  });

  it('las colisiones no tapan el hueco de ninguna puerta de muralla', () => {
    for (const p of PUEBLOS) {
      const m = p.muralla;
      if (!m) continue;
      const propias = ELEMENTOS.filter((e) => e.origen === p.id).flatMap(colisiones);
      for (const g of m.puertas) {
        // Del exterior al interior por el centro del paso y a ±1,4 m, a 1 m del suelo.
        for (let lz = -9; lz <= 9; lz += 0.5) {
          for (const lx of [-1.4, 0, 1.4]) {
            const q = aMundo(g.x, g.z, g.rot, lx, lz);
            const y = alturaBase(q.x, q.z) + 1;
            const tapa = propias.find((c) => dentroDe(c, q.x, y, q.z));
            expect(tapa, `${p.id}/${g.id} tapado en (${lx}, ${lz})`).toBeUndefined();
          }
        }
      }
    }
  });

  it('la muralla de Castelvar no tiene huecos fuera de las puertas', () => {
    const m = MURALLA_CASTELVAR;
    let probados = 0;
    for (let k = 0; k < 720; k++) {
      const t = (k / 720) * Math.PI * 2;
      const x = m.cx + m.radioX * Math.cos(t);
      const z = m.cz + m.radioZ * Math.sin(t);
      if (m.puertas.some((g) => Math.hypot(x - g.x, z - g.z) < g.ancho / 2 + 0.5)) continue;
      const y = alturaBase(x, z) + 2;
      probados++;
      expect(cols.some((c) => dentroDe(c, x, y, z)), `hueco en t=${t.toFixed(3)}`).toBe(true);
    }
    expect(probados).toBeGreaterThan(600);
  });

  it('los tramos se parten en piezas de ~1 m que cubren su largo', () => {
    for (const e of ELEMENTOS) {
      if (e.clase !== 'muralla' || e.pieza !== 'tramo') continue;
      const piezas = piezasTramo(e);
      const total = piezas.reduce((s, p) => s + p.escalaX, 0);
      expect(total).toBeGreaterThanOrEqual(e.largo);
      for (const p of piezas) expect(p.escalaX).toBeGreaterThan(0.7);
      for (const p of piezas) expect(p.escalaX).toBeLessThan(1.6);
    }
  });

  it('la caja de un edificio contiene su centro y no su exterior', () => {
    const e = castelvar.find((x) => x.clase === 'edificio' && x.id === 'palacio')!;
    const [c] = colisiones(e);
    expect(dentroDe(c!, e.x, alturaBase(e.x, e.z) + 2, e.z)).toBe(true);
    expect(dentroDe(c!, e.x + 40, alturaBase(e.x, e.z) + 2, e.z + 40)).toBe(false);
  });
});

describe('pueblos · humo y luces', () => {
  it('pocas chimeneas con humo: ≤ 12 en Castelvar contando las de los datos', () => {
    const cv = PUEBLO_POR_ID.castelvar!;
    const n = chimeneasDe(cv).length + cv.humo.filter((h) => h.tipo === 'chimenea').length;
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThanOrEqual(12);
    for (const k of chimeneasDe(cv)) expect(cv.edificios[k]!.casa).toBe(true);
    const rb = PUEBLO_POR_ID.robledo!;
    expect(chimeneasDe(rb).length).toBe(CHIMENEAS_POR_PUEBLO.robledo);
    for (const k of chimeneasDe(rb)) expect(rb.edificios[k]!.quemada).toBeFalsy();
  });

  it('la granja Ferrán echa humo negro en su celda', () => {
    let granja = 0;
    for (const { i, j } of todasLasCeldas()) for (const h of contenidoDeCelda(i, j).humos) if (h.tipo === 'granja' && h.origen === 'robledo') granja++;
    expect(granja).toBe(1);
  });

  it('ventanas apagadas de día y ≥ 1,5 de noche; fuego siempre encendido', () => {
    expect(nocheDe(12)).toBe(0);
    expect(nocheDe(0)).toBe(1);
    expect(nocheDe(23)).toBe(1);
    expect(brilloVentanas(12)).toBe(0);
    expect(brilloVentanas(9)).toBe(0);
    expect(brilloVentanas(22)).toBeGreaterThanOrEqual(1.5);
    expect(brilloVentanas(3)).toBeGreaterThanOrEqual(1.5);
    expect(brilloFuego(12)).toBeGreaterThan(0);
    expect(brilloFuego(22)).toBeGreaterThan(2);
    // Continuo minuto a minuto.
    for (let h = 0; h < 24; h += 1 / 60) expect(Math.abs(nocheDe(h + 1 / 60) - nocheDe(h))).toBeLessThan(0.05);
  });
});

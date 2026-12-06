// Datos del mapa (src/content/mundo.ts): planos sin solapes, caminos que conectan, agua, regiones y relieve continuo.
import { describe, expect, it } from 'vitest';
import { ASENTAMIENTOS, CAMINOS } from '../../src/content';
import * as M from '../../src/content/mundo';
import { EDIFICIOS } from '../../src/core/catalogo-mundo';
import { LIMITES_MUNDO, TAM_CELDA, celdaDe } from '../../src/core/mundo';

// Comprobación de solape independiente de la del módulo: muestreo de puntos dentro de un rectángulo y prueba de
// pertenencia en el otro (en ambos sentidos).
function muestras(r: M.Rect, paso = 0.5): M.P2[] {
  const out: M.P2[] = [];
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  for (let lx = -r.ancho / 2 + 0.05; lx <= r.ancho / 2 - 0.05; lx += paso) {
    for (let lz = -r.fondo / 2 + 0.05; lz <= r.fondo / 2 - 0.05; lz += paso) {
      out.push({ x: r.x + lx * c + lz * s, z: r.z - lx * s + lz * c });
    }
  }
  return out;
}

function seSolapan(a: M.Rect, b: M.Rect): boolean {
  const ra = Math.hypot(a.ancho, a.fondo) / 2;
  const rb = Math.hypot(b.ancho, b.fondo) / 2;
  if (Math.hypot(a.x - b.x, a.z - b.z) > ra + rb) return false;
  return muestras(a).some((p) => M.puntoEnRect(p.x, p.z, b)) || muestras(b).some((p) => M.puntoEnRect(p.x, p.z, a));
}

function distSeg(px: number, pz: number, a: M.P2, b: M.P2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2)) : 0;
  return Math.hypot(a.x + dx * t - px, a.z + dz * t - pz);
}

function distLinea(pl: M.Polilinea, x: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < pl.puntos.length; i++) d = Math.min(d, distSeg(x, z, pl.puntos[i - 1]!, pl.puntos[i]!));
  return d;
}

const rectsDe = (p: M.PlanoPueblo): { e: M.EdificioColocado; r: M.Rect }[] => p.edificios.map((e) => ({ e, r: M.rectDeEdificio(e) }));

describe('planos de pueblos', () => {
  const castelvar = M.PUEBLO_POR_ID.castelvar!;
  const robledo = M.PUEBLO_POR_ID.robledo!;

  it('Castelvar: 48 casas en las 6 variantes y los edificios con nombre', () => {
    const casas = castelvar.edificios.filter((e) => e.casa);
    expect(casas).toHaveLength(48);
    const variantes = ['casa-estrecha', 'casa-ancha', 'casa-soportal', 'casa-tienda', 'casa-esquina', 'casa-noble'];
    for (const v of variantes) expect(casas.filter((c) => c.id === v).length, v).toBeGreaterThanOrEqual(4);
    expect(casas.every((c) => variantes.includes(c.id))).toBe(true);
    const ids = castelvar.edificios.filter((e) => !e.casa).map((e) => e.id);
    for (const id of ['palacio', 'grifo-dorado', 'botica', 'templo', 'forja', 'cuartel', 'casa-consejo', 'orfanato', 'establos', 'rosa-vientos']) {
      expect(ids, id).toContain(id);
    }
    expect(castelvar.objetos.some((o) => o.id === 'fuente')).toBe(true);
    expect(castelvar.objetos.filter((o) => o.id === 'puesto-mercado')).toHaveLength(8);
    expect(castelvar.objetos.some((o) => o.id === 'tablon-anuncios')).toBe(true);
  });

  it('Castelvar: muralla de 240 × 220 m, 8 torres, 3 puertas', () => {
    const m = castelvar.muralla!;
    expect(m.radioX * 2).toBe(240);
    expect(m.radioZ * 2).toBe(220);
    expect(m.alto).toBe(8);
    expect(m.torres).toHaveLength(8);
    expect(m.torres.every((t) => t.alto === 12)).toBe(true);
    expect(m.puertas.map((p) => p.id).sort()).toEqual(['norte', 'oeste', 'sur']);
    const sur = m.puertas.find((p) => p.id === 'sur')!;
    expect(sur.x).toBeCloseTo(0, 0);
    expect(sur.z).toBeCloseTo(230, 0);
    // La cara exterior de la Puerta Sur mira al sur (+Z).
    expect(Math.cos(sur.rot)).toBeGreaterThan(0.99);
    expect(m.tramos.length).toBeGreaterThanOrEqual(8);
  });

  it('Robledo: 14 casas de aldea, roble de 22 m, granja quemada con humo y capilla', () => {
    const casas = robledo.edificios.filter((e) => e.casa);
    expect(casas).toHaveLength(14);
    expect(casas.every((c) => c.id.startsWith('casa-aldea-'))).toBe(true);
    const granja = robledo.edificios.find((e) => e.id === 'granja-ferran')!;
    expect(granja.quemada).toBe(true);
    expect(granja.x).toBe(560);
    expect(granja.z).toBe(700);
    expect(robledo.humo.some((h) => h.tipo === 'negro' && Math.hypot(h.x - 560, h.z - 700) < 5)).toBe(true);
    const capilla = robledo.edificios.find((e) => e.id === 'capilla')!;
    expect([capilla.x, capilla.z]).toEqual([700, 940]);
    expect(robledo.arboles.some((a) => a.id === 'roble-grande' && a.x === 520 && a.z === 660)).toBe(true);
    for (const id of ['jabali-tuerto', 'casa-alcaldesa', 'molino'] as const) expect(robledo.edificios.some((e) => e.id === id)).toBe(true);
    expect(robledo.objetos.some((o) => o.id === 'pozo')).toBe(true);
    expect(robledo.objetos.some((o) => o.id === 'tablon-anuncios')).toBe(true);
    expect(robledo.campos.length).toBeGreaterThanOrEqual(4);
    expect(M.PUENTES.some((p) => p.camino === 'camino-real' && p.rio === 'arroyo-robles')).toBe(true);
  });

  it('los otros 6 pueblos tienen entre 6 y 14 edificios de su estilo', () => {
    const estilo: Record<string, string> = {
      vadoclaro: 'aldea',
      norhelm: 'norteno',
      escarcha: 'norteno',
      lunargenta: 'elfico',
      hojaverde: 'elfico',
      grakhar: 'orco',
    };
    for (const [id, est] of Object.entries(estilo)) {
      const p = M.PUEBLO_POR_ID[id]!;
      expect(p.edificios.length, id).toBeGreaterThanOrEqual(6);
      expect(p.edificios.length, id).toBeLessThanOrEqual(14);
      expect(p.edificios.every((e) => EDIFICIOS[e.id].estilo === est), id).toBe(true);
      expect(p.plazas.length, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('nada se solapa: edificios entre sí, con calles, plazas, caminos y muralla', () => {
    for (const p of M.PUEBLOS) {
      const rs = rectsDe(p);
      for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
          expect(seSolapan(rs[i]!.r, rs[j]!.r), `${p.id}: ${rs[i]!.e.nombre ?? rs[i]!.e.id} × ${rs[j]!.e.nombre ?? rs[j]!.e.id}`).toBe(false);
        }
      }
      for (const { e, r } of rs) {
        const pts = M.esquinas(r).concat([{ x: r.x, z: r.z }], muestras(r, 1.5));
        for (const k of p.calles) {
          const d = Math.min(...pts.map((q) => distLinea(k.linea, q.x, q.z)));
          expect(d, `${p.id}: ${e.nombre ?? e.id} pisa ${k.id}`).toBeGreaterThan(k.ancho / 2);
        }
        for (const c of M.RECORRIDOS) {
          const d = Math.min(...pts.map((q) => distLinea(c.linea, q.x, q.z)));
          expect(d, `${p.id}: ${e.nombre ?? e.id} pisa ${c.id}`).toBeGreaterThan(c.ancho / 2);
        }
        for (const pz of p.plazas) {
          const dentro = pts.some((q) =>
            pz.zona.forma === 'circulo' ? Math.hypot(q.x - pz.zona.x, q.z - pz.zona.z) < pz.zona.radio : M.puntoEnRect(q.x, q.z, pz.zona.rect),
          );
          expect(dentro, `${p.id}: ${e.nombre ?? e.id} pisa ${pz.id}`).toBe(false);
        }
        if (p.muralla && e.barrio !== 'fuera') {
          const m = p.muralla;
          const margen = m.grueso / 2 + 1;
          for (const q of M.esquinas(r)) {
            const v = ((q.x - m.cx) / (m.radioX - margen)) ** 2 + ((q.z - m.cz) / (m.radioZ - margen)) ** 2;
            expect(v, `${p.id}: ${e.nombre ?? e.id} toca la muralla`).toBeLessThan(1);
          }
        }
      }
    }
  });

  it('los campos de Robledo no pisan casas ni el agua', () => {
    for (const c of robledo.campos) {
      for (const q of c.poligono) expect(M.aguaEn(q.x, q.z), c.id).toBeNull();
      for (const { e, r } of rectsDe(robledo)) {
        const dentro = M.esquinas(r).some((q) => puntoEnPoligono(q, c.poligono));
        expect(dentro, `${c.id} × ${e.nombre ?? e.id}`).toBe(false);
      }
    }
  });

  it('edificios fuera del agua (salvo el molino, que apoya la rueda en el arroyo)', () => {
    for (const p of M.PUEBLOS) {
      for (const { e, r } of rectsDe(p)) {
        if (e.sobreAgua) continue;
        for (const q of muestras(r, 1)) expect(M.aguaEn(q.x, q.z), `${p.id}: ${e.nombre ?? e.id}`).toBeNull();
      }
    }
    const molino = M.PUEBLO_POR_ID.robledo!.edificios.find((e) => e.id === 'molino')!;
    expect(M.distanciaAgua(molino.x, molino.z)).toBeLessThan(6);
  });
});

function puntoEnPoligono(p: M.P2, poli: readonly M.P2[]): boolean {
  let dentro = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i]!;
    const b = poli[j]!;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) dentro = !dentro;
  }
  return dentro;
}

describe('límites y celdas', () => {
  const dentro = (x: number, z: number): boolean =>
    x >= LIMITES_MUNDO.xMin && x <= LIMITES_MUNDO.xMax && z >= LIMITES_MUNDO.zMin && z <= LIMITES_MUNDO.zMax;

  it('todo lo colocable está dentro de LIMITES_MUNDO', () => {
    for (const e of M.ELEMENTOS) expect(dentro(e.x, e.z), `${e.clase} ${e.origen} (${e.x}, ${e.z})`).toBe(true);
    for (const r of M.RECORRIDOS) for (const q of r.linea.puntos) expect(dentro(q.x, q.z), r.id).toBe(true);
    for (const l of M.LUGARES) expect(dentro(l.x, l.z), l.id).toBe(true);
    // El Pico queda fuera.
    expect(dentro(M.PICO_CENICIENTO.x, M.PICO_CENICIENTO.z)).toBe(false);
  });

  it('elementosEnCelda reparte todos los elementos sin perder ninguno', () => {
    let total = 0;
    const i0 = Math.floor(LIMITES_MUNDO.xMin / TAM_CELDA);
    const i1 = Math.floor(LIMITES_MUNDO.xMax / TAM_CELDA);
    const j0 = Math.floor(LIMITES_MUNDO.zMin / TAM_CELDA);
    const j1 = Math.floor(LIMITES_MUNDO.zMax / TAM_CELDA);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        for (const e of M.elementosEnCelda(i, j)) {
          const c = celdaDe(e.x, e.z);
          expect([c.i, c.j]).toEqual([i, j]);
          total++;
        }
      }
    }
    expect(total).toBe(M.ELEMENTOS.length);
    const c = celdaDe(0, 120);
    expect(M.elementosEnCelda(c.i, c.j).some((e) => e.clase === 'objeto' && e.id === 'fuente')).toBe(true);
    expect(M.caminosEnCelda(c.i, c.j + 1).some((k) => k.camino === 'camino-real')).toBe(true);
  });
});

describe('caminos', () => {
  const centro = (id: string): M.P2 => {
    const a = ASENTAMIENTOS.find((s) => s.id === id)!;
    return { x: a.x * 4, z: a.z * 4 };
  };

  it('cada camino de CAMINOS (incluido el Atajo del Robledal) tiene recorrido y conecta sus asentamientos', () => {
    expect(M.caminosSinRecorrido()).toEqual([]);
    expect(CAMINOS.some((c) => c.desde === 'robledo' && c.hasta === 'grakhar')).toBe(true);
    expect(M.RECORRIDOS).toHaveLength(10);
    for (const r of M.RECORRIDOS) {
      const a = r.linea.puntos[0]!;
      const b = r.linea.puntos[r.linea.puntos.length - 1]!;
      const pa = M.PUEBLO_POR_ID[r.desde]!;
      const pb = M.PUEBLO_POR_ID[r.hasta]!;
      expect(Math.hypot(a.x - centro(r.desde).x, a.z - centro(r.desde).z), `${r.id} sale de ${r.desde}`).toBeLessThan(pa.radioDiseno + 10);
      expect(Math.hypot(b.x - centro(r.hasta).x, b.z - centro(r.hasta).z), `${r.id} llega a ${r.hasta}`).toBeLessThan(pb.radioDiseno + 10);
      // Puntos cada ≤ 100 m.
      for (let i = 1; i < r.linea.acum.length; i++) expect(r.linea.acum[i]! - r.linea.acum[i - 1]!).toBeLessThanOrEqual(100);
    }
  });

  it('el Atajo del Robledal pasa por la Torre Vigía Rota', () => {
    const r = M.RECORRIDO_POR_ID['atajo-robledal'];
    const torre = M.LUGARES.find((l) => l.id === 'torre-vigia')!;
    expect(distLinea(r.linea, torre.x, torre.z)).toBeLessThan(60);
  });

  it('el Camino de la Ceniza comparte firme con el Camino Real hasta el cruce del Altar', () => {
    const c = M.RECORRIDO_POR_ID['camino-ceniza'];
    expect(c.comparteCon).toBe('camino-real');
    expect(c.sPropio).toBeGreaterThan(100);
    const ini = M.lineaPropia(c).puntos[0]!;
    expect(distLinea(M.RECORRIDO_POR_ID['camino-real'].linea, ini.x, ini.z)).toBeLessThan(1);
    expect(M.crucesDeCaminos().some((k) => k.caminos.includes('camino-ceniza') && k.caminos.includes('camino-real'))).toBe(true);
  });

  it('hitos cada 100 m, al lado del firme', () => {
    for (const r of M.RECORRIDOS) {
      const h = M.hitosDe(r);
      expect(h.length, r.id).toBeGreaterThan(0);
      for (const k of h) {
        expect(k.s % 100).toBe(0);
        const d = distLinea(r.linea, k.x, k.z);
        expect(d).toBeGreaterThan(r.ancho / 2);
        expect(d).toBeLessThan(r.ancho / 2 + 2);
      }
      for (let i = 1; i < h.length; i++) expect(h[i]!.s - h[i - 1]!.s).toBe(100);
      // Ninguno falta en la parte propia.
      const esperados = Math.floor((r.linea.largo - 20 - 1) / 100) - Math.floor((r.sPropio + 20) / 100);
      expect(Math.abs(h.length - esperados), r.id).toBeLessThanOrEqual(1);
    }
  });

  it('cruces con carteles que apuntan a destinos reales', () => {
    const cruces = M.crucesDeCaminos();
    expect(cruces.length).toBeGreaterThanOrEqual(3);
    for (const c of cruces) {
      expect(c.caminos.length).toBeGreaterThanOrEqual(2);
      expect(c.destinos.length).toBeGreaterThanOrEqual(2);
      for (const d of c.destinos) expect(ASENTAMIENTOS.some((s) => s.id === d.asentamiento)).toBe(true);
    }
  });

  it('los caminos solo pisan agua en puentes y vados', () => {
    for (const r of M.RECORRIDOS) {
      const pl = M.lineaPropia(r);
      for (let s = 0; s < pl.largo; s += 2) {
        const p = M.puntoEnPolilinea(pl, s);
        if (M.aguaEn(p.x, p.z) === null) continue;
        const cerca = M.PUENTES.some((q) => q.camino === r.id && Math.hypot(q.x - p.x, q.z - p.z) <= q.largo / 2 + 1);
        expect(cerca, `${r.id} moja en (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`).toBe(true);
      }
    }
    const nombres = M.PUENTES.map((p) => p.nombre);
    expect(nombres).toContain('Puente de Piedra del Albo');
    expect(M.PUENTES.find((p) => p.camino === 'senda-juncal')?.tipo).toBe('vado');
  });
});

describe('agua', () => {
  it('el Albo pasa ~150 m al oeste de Castelvar, por el Puente de Piedra y el vado de Vadoclaro, y acaba en el lago', () => {
    const albo = M.RIO_ALBO;
    expect(distLinea(albo.linea, -150, 120)).toBeLessThan(15);
    expect(distLinea(albo.linea, -150, 80)).toBeLessThan(5);
    expect(distLinea(albo.linea, -415, 570)).toBeLessThan(5);
    const fin = albo.linea.puntos[albo.linea.puntos.length - 1]!;
    expect(Math.hypot(fin.x - M.LAGO.x, fin.z - M.LAGO.z)).toBeLessThan(M.LAGO.radio);
    // El agua siempre baja.
    for (let i = 1; i < albo.nivel.length; i++) expect(albo.nivel[i]!).toBeLessThanOrEqual(albo.nivel[i - 1]!);
    expect(albo.nivel[albo.nivel.length - 1]).toBe(M.LAGO.nivel);
  });

  it('el Arroyo de los Robles cruza Robledo por el oeste de la plaza', () => {
    expect(distLinea(M.ARROYO_ROBLES.linea, 520 - 42, 650)).toBeLessThan(6);
  });

  it('lago: agua dentro, isla seca, orilla seca', () => {
    expect(M.aguaEn(-460, 760)).toBe(M.LAGO.nivel);
    expect(M.aguaEn(M.LAGO.isla.x, M.LAGO.isla.z)).toBeNull();
    expect(M.aguaEn(-460, 560)).toBeNull();
    expect(M.alturaBase(-460, 760)).toBeLessThan(M.LAGO.nivel - 4);
    expect(M.alturaBase(M.LAGO.isla.x, M.LAGO.isla.z)).toBeGreaterThan(M.LAGO.nivel);
  });

  it('el fondo siempre está bajo el agua y las orillas por encima', () => {
    for (let x = -700; x <= 700; x += 7) {
      for (let z = -1300; z <= 1040; z += 7) {
        const a = M.aguaEn(x, z);
        if (a !== null) expect(M.alturaBase(x, z), `(${x}, ${z})`).toBeLessThanOrEqual(a + 1e-6);
      }
    }
  });
});

describe('regiones y biomas', () => {
  it('regiones en puntos conocidos', () => {
    expect(M.regionEn(0, 120)).toBe('valle');
    expect(M.regionEn(520, 660)).toBe('valle');
    expect(M.regionEn(-460, 760)).toBe('lago');
    expect(M.regionEn(120, -1000)).toBe('norte');
    expect(M.regionEn(-500, -780)).toBe('norte');
    expect(M.regionEn(-1140, -80)).toBe('sylvaren');
    expect(M.regionEn(-1000, 780)).toBe('sylvaren');
    expect(M.regionEn(1080, 300)).toBe('marca');
    expect(M.regionEn(1200, -240)).toBe('marca');
    for (const r of M.REGIONES) {
      const suma = r.clima.cambios.reduce((s, c) => s + c.prob, 0);
      expect(suma).toBeLessThan(1);
    }
  });

  it('biomas: nieve desde Z −700, taiga entre −400 y −700, bosque antiguo, ceniza, orilla y montaña', () => {
    expect(M.biomaEn(120, -1000)).toBe('nieve');
    expect(M.biomaEn(300, -800)).toBe('nieve');
    expect(M.biomaEn(300, -550)).toBe('taiga');
    expect(M.biomaEn(-1140, -80)).toBe('bosqueAntiguo');
    expect(M.biomaEn(1080, 300)).toBe('ceniza');
    expect(M.biomaEn(-150, 80)).toBe('orilla');
    expect(M.biomaEn(0, -1500)).toBe('montana');
    expect(M.biomaEn(1450, -450)).toBe('montana');
    expect(['prado', 'bosque']).toContain(M.biomaEn(0, 120));
    // Hay manchas de bosque en el Valle, pero no ocupan todo.
    let bosque = 0;
    let total = 0;
    for (let x = -500; x <= 700; x += 20) {
      for (let z = -300; z <= 950; z += 20) {
        if (M.regionEn(x, z) !== 'valle') continue;
        const b = M.biomaEn(x, z);
        total++;
        if (b === 'bosque') bosque++;
      }
    }
    expect(bosque / total).toBeGreaterThan(0.1);
    expect(bosque / total).toBeLessThan(0.5);
  });
});

describe('relieve', () => {
  it('plano en las explanadas de los pueblos y lugares', () => {
    const tapada = (k: number, x: number, z: number): boolean =>
      M.EXPLANADAS.slice(k + 1).some((o) => Math.hypot((x - o.x) / (o.radioX + o.borde), (z - o.z) / (o.radioZ + o.borde)) < 1);
    for (const [k, e] of M.EXPLANADAS.entries()) {
      for (const [fx, fz] of [
        [0, 0],
        [0.5, 0],
        [0, -0.5],
        [-0.4, 0.4],
      ] as const) {
        const x = e.x + fx * e.radioX;
        const z = e.z + fz * e.radioZ;
        if (M.aguaEn(x, z) !== null || M.distanciaAgua(x, z) < 50 || tapada(k, x, z)) continue;
        if (M.RECORRIDOS.some((r) => distLinea(M.lineaPropia(r), x, z) < r.ancho / 2 + 7)) continue;
        const esperado = e.altura + (e.pendiente ? e.pendiente.x * (x - e.x) + e.pendiente.z * (z - e.z) : 0);
        expect(Math.abs(M.alturaBase(x, z) - esperado), `${e.id} en (${x}, ${z})`).toBeLessThan(0.05);
      }
    }
    // Castelvar sube hacia la ciudadela (~+14 m entre la Puerta Sur y el palacio).
    const sube = M.alturaBase(0, 40) - M.alturaBase(0, 225);
    expect(sube).toBeGreaterThan(11);
    expect(sube).toBeLessThan(17);
  });

  it('continuo: sin saltos grandes entre puntos a 1 m', () => {
    let peor = 0;
    let donde = '';
    for (let x = -1400; x <= 1500; x += 13.7) {
      for (let z = -1450; z <= 1150; z += 13.7) {
        const h = M.alturaBase(x, z);
        const dx = Math.abs(M.alturaBase(x + 1, z) - h);
        const dz = Math.abs(M.alturaBase(x, z + 1) - h);
        const dentro = x > LIMITES_MUNDO.xMin && x < LIMITES_MUNDO.xMax && z > LIMITES_MUNDO.zMin && z < LIMITES_MUNDO.zMax;
        const lim = dentro && Math.hypot(x - M.PICO_CENICIENTO.x, z - M.PICO_CENICIENTO.z) > 450 ? 1.6 : 5;
        const v = Math.max(dx, dz) / lim;
        if (v > peor) {
          peor = v;
          donde = `(${x.toFixed(0)}, ${z.toFixed(0)}) Δ ${Math.max(dx, dz).toFixed(2)}`;
        }
      }
    }
    expect(peor, donde).toBeLessThanOrEqual(1);
  });

  it('montañas infranqueables al norte y al oeste, Pico de ~900 m al este', () => {
    expect(M.alturaBase(0, LIMITES_MUNDO.zMin - 250) - M.alturaBase(0, -1250)).toBeGreaterThan(100);
    expect(M.alturaBase(LIMITES_MUNDO.xMin - 250, 0) - M.alturaBase(-1200, 0)).toBeGreaterThan(100);
    const pico = M.alturaBase(M.PICO_CENICIENTO.x + 30, M.PICO_CENICIENTO.z);
    expect(pico).toBeGreaterThan(800);
    expect(pico).toBeLessThan(1150);
  });

  it('determinista', () => {
    expect(M.alturaBase(123.4, -567.8)).toBe(M.alturaBase(123.4, -567.8));
    expect(M.biomaEn(-321, 456)).toBe(M.biomaEn(-321, 456));
  });
});

describe('inicio y lugares', () => {
  it('el jugador empieza en la plaza de Robledo mirando hacia la granja', () => {
    const i = M.INICIO;
    expect(Math.hypot(i.x - 520, i.z - 660)).toBeLessThan(30);
    const dir = { x: Math.sin(i.rotY), z: Math.cos(i.rotY) };
    const aGranja = { x: 560 - i.x, z: 700 - i.z };
    const l = Math.hypot(aGranja.x, aGranja.z);
    expect((dir.x * aGranja.x + dir.z * aGranja.z) / l).toBeGreaterThan(0.99);
    expect(M.aguaEn(i.x, i.z)).toBeNull();
    for (const e of M.PUEBLO_POR_ID.robledo!.edificios) expect(M.puntoEnRect(i.x, i.z, M.rectDeEdificio(e))).toBe(false);
  });

  it('los 12 lugares de interés de 00_MAPA.md con escena', () => {
    expect(M.LUGARES).toHaveLength(12);
    for (const l of M.LUGARES) {
      expect(l.escena.length, l.id).toBeGreaterThan(0);
      for (const p of l.escena) expect(Math.hypot(p.dx, p.dz), l.id).toBeLessThanOrEqual(l.radio);
    }
  });
});

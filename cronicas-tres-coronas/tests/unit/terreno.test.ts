// Terreno del mundo abierto (src/world/terreno/): alturas deterministas y continuas, explanadas planas, celdas que
// cargan y liberan sin fugas (con la física Rapier real) y vegetación fuera de caminos, agua y edificios.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { LIMITES_MUNDO, TAM_CELDA } from '../../src/core/mundo';
import { Rng } from '../../src/core/rng';
import { GameClock } from '../../src/core/time';
import {
  EXPLANADAS,
  INICIO,
  PUEBLOS,
  RECORRIDOS,
  aguaEn,
  alturaBase,
  elementosEnCelda,
  lineaPropia,
  rectDeEdificio,
  type Rect,
} from '../../src/content/mundo';
import { crearFisica, type FisicaRapier } from '../../src/physics/world';
import { crearConsulta } from '../../src/world/terreno/alturas';
import { alturaEnRejilla, generarCelda, type DatosCelda } from '../../src/world/terreno/celda';
import { colocarVegetacion } from '../../src/world/terreno/colocacion';
import { crearMundoAbierto } from '../../src/world/terreno';

const consulta = crearConsulta(1);

function completar<T>(g: Generator<void, T, void>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

describe('alturas', () => {
  it('son deterministas: misma semilla, mismo mundo; otra semilla, otro detalle', () => {
    const otra = crearConsulta(1);
    const distinta = crearConsulta(2);
    let difiere = 0;
    for (let k = 0; k < 400; k++) {
      const x = -1200 + ((k * 677) % 2500);
      const z = -1300 + ((k * 389) % 2300);
      expect(otra.altura(x, z)).toBe(consulta.altura(x, z));
      if (Math.abs(distinta.altura(x, z) - consulta.altura(x, z)) > 0.05) difiere++;
    }
    expect(difiere).toBeGreaterThan(100);
  });

  it('son continuas: sin saltos entre puntos a 10 cm en la zona caminable', () => {
    let peor = 0;
    for (let linea = 0; linea < 12; linea++) {
      const z = LIMITES_MUNDO.zMin + 60 + linea * 190;
      for (let x = LIMITES_MUNDO.xMin + 20; x < LIMITES_MUNDO.xMax - 20; x += 0.7) {
        const d = Math.abs(consulta.altura(x + 0.1, z) - consulta.altura(x, z)) / 0.1;
        if (d > peor) peor = d;
      }
    }
    // Pendiente máxima (m/m): las laderas del Pico y de las montañas son empinadas, pero sin escalones.
    expect(peor).toBeLessThan(6);
  });

  it('el suelo no es plano: el detalle añade relieve fuera de pueblos y caminos', () => {
    let suma = 0;
    for (let k = 0; k < 300; k++)
      suma += Math.abs(consulta.detalle(200 + (k % 20) * 13.7, 300 + Math.floor(k / 20) * 11.3));
    expect(suma / 300).toBeGreaterThan(0.25);
  });

  it('las explanadas de pueblos y lugares quedan planas (sin ruido de detalle)', () => {
    for (const e of EXPLANADAS) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const r = 0.8 * Math.min(e.radioX, e.radioZ) * ((k % 3) / 3);
        const x = e.x + Math.cos(a) * r;
        const z = e.z + Math.sin(a) * r;
        expect(Math.abs(consulta.detalle(x, z))).toBeLessThan(1e-6);
        // La guía de mundo.ts manda: la altura es la de alturaBase (plano del pueblo o su pendiente).
        if (aguaEn(x, z) === null) expect(Math.abs(consulta.altura(x, z) - alturaBase(x, z))).toBeLessThan(0.06);
      }
    }
  });

  it('los firmes de los caminos siguen la guía de mundo.ts (sin baches)', () => {
    for (const r of RECORRIDOS)
      for (const p of lineaPropia(r).puntos)
        expect(Math.abs(consulta.altura(p.x, p.z) - alturaBase(p.x, p.z))).toBeLessThan(0.02);
  });
});

describe('celdas: datos', () => {
  it('las vecinas comparten bordes (mismas alturas) y detalle y lejos coinciden en la rejilla gruesa', () => {
    const a = completar(generarCelda(consulta, 3, 4, 'detalle'));
    const b = completar(generarCelda(consulta, 4, 4, 'detalle'));
    const c = completar(generarCelda(consulta, 4, 4, 'lejos'));
    for (let f = 0; f <= a.n; f++) expect(a.alturas[f * (a.n + 1) + a.n]).toBe(b.alturas[f * (b.n + 1)]);
    for (let f = 0; f <= c.n; f++) {
      const z = c.z0 + f * c.paso;
      expect(alturaEnRejilla(c, c.x0, z)).toBeCloseTo(alturaEnRejilla(b, b.x0, z), 4);
    }
  });
});

describe('MundoAbierto con física Rapier', () => {
  let fisica: FisicaRapier;
  beforeAll(async () => {
    fisica = crearFisica({ terrenoDePrueba: false, altura: () => -1000 });
    await fisica.init({} as never);
  });

  it('carga 3×3 con detalle + 5×5 lejos, la física coincide con la malla y libera sin fugas', async () => {
    const escena = new THREE.Scene();
    const bus = new EventBus();
    const s = { bus, clock: new GameClock(bus), rng: new Rng(1) };
    const mundo = crearMundoAbierto({
      escena,
      fisica,
      bus,
      base: null,
      calidad: 'low',
      inicio: INICIO,
    });
    let cargadas = 0;
    let liberadas = 0;
    bus.on('celdaCargada', () => cargadas++);
    bus.on('celdaLiberada', () => liberadas++);
    const regiones: string[] = [];
    bus.on('regionCambiada', (e) => regiones.push(e.region));
    const vivas = new Set<string>();
    mundo.registrar({
      id: 'prueba',
      cargar: (c) => void vivas.add(`${c.i},${c.j}`),
      cambiarNivel: () => undefined,
      liberar: (c) => void vivas.delete(`${c.i},${c.j}`),
    });
    await mundo.init(s);
    mundo.update!(1);
    const e0 = mundo.estadisticas();
    expect(e0.celdas.detalle).toBe(9);
    expect(e0.celdas.lejos).toBe(16);
    expect(vivas.size).toBe(25);
    expect(regiones).toEqual(['valle']);

    // Física = malla visual en las 3×3 (misma rejilla y misma diagonal que el heightfield).
    let peor = 0;
    const ci = Math.floor(INICIO.x / TAM_CELDA);
    const cj = Math.floor(INICIO.z / TAM_CELDA);
    for (let k = 0; k < 600; k++) {
      const x = (ci - 1) * TAM_CELDA + 0.5 + ((k * 7.31) % (3 * TAM_CELDA - 1));
      const z = (cj - 1) * TAM_CELDA + 0.5 + ((k * 13.7) % (3 * TAM_CELDA - 1));
      peor = Math.max(peor, Math.abs(fisica.alturaSuelo(x, z) - mundo.alturaVisual(x, z)));
    }
    expect(peor).toBeLessThan(0.01);

    // Ida y vuelta Robledo → Castelvar → Robledo dos veces: mismos objetos y colisionadores al volver.
    const contar = (): number => {
      let n = 0;
      escena.traverse(() => n++);
      return n;
    };
    const objetos0 = contar();
    const estaticos0 = fisica.numEstaticos;
    expect(estaticos0).toBeGreaterThan(9);
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      await mundo.prepararEn(0, 140);
      mundo.update!(1);
      expect(mundo.estadisticas().celdas.detalle).toBe(9);
      await mundo.prepararEn(INICIO.x, INICIO.z);
      mundo.update!(1);
    }
    expect(contar()).toBe(objetos0);
    expect(fisica.numEstaticos).toBe(estaticos0);
    expect(vivas.size).toBe(25);
    expect(liberadas).toBeGreaterThan(0);
    expect(cargadas).toBeGreaterThan(liberadas);
    expect(regiones.length).toBeGreaterThanOrEqual(1);

    // Streaming repartido al andar: los trabajos se cortan en trozos pequeños.
    mundo.picoCargaMs(true);
    for (let f = 0; f < 900; f++) {
      mundo.foco.x = INICIO.x - f * 0.4;
      mundo.update!(1 / 60);
      mundo.render!(1 / 60, 0);
    }
    expect(mundo.estadisticas().celdas.detalle + mundo.estadisticas().celdas.enCola).toBeGreaterThan(0);
    expect(mundo.picoCargaMs()).toBeLessThan(40);

    mundo.dispose!();
    expect(escena.children.length).toBe(0);
    expect(fisica.numEstaticos).toBe(0);
  }, 90000);
});

describe('vegetación', () => {
  const celdas: DatosCelda[] = [];
  beforeAll(() => {
    // Robledo, borde de Castelvar, bosque del Valle, Sylvaren, la Marca, el lago y el Puente de Piedra.
    for (const [x, z] of [
      [520, 660],
      [130, 230],
      [-420, -160],
      [-950, 150],
      [1100, 200],
      [-330, 700],
      [-150, 80],
    ] as const)
      celdas.push(completar(generarCelda(consulta, Math.floor(x / TAM_CELDA), Math.floor(z / TAM_CELDA), 'detalle')));
  });

  it('nada sobre caminos, calles, agua ni dentro de edificios', () => {
    const lineas = [
      ...RECORRIDOS.map((r) => ({ pl: lineaPropia(r), mitad: r.ancho / 2 })),
      ...PUEBLOS.flatMap((p) => p.calles.map((c) => ({ pl: c.linea, mitad: c.ancho / 2 }))),
    ];
    const enRect = (x: number, z: number, r: Rect): boolean => {
      const c = Math.cos(r.rot);
      const s = Math.sin(r.rot);
      const lx = (x - r.x) * c - (z - r.z) * s;
      const lz = (x - r.x) * s + (z - r.z) * c;
      return Math.abs(lx) <= r.ancho / 2 && Math.abs(lz) <= r.fondo / 2;
    };
    let total = 0;
    for (const d of celdas) {
      const lista = colocarVegetacion(d, 1, {
        grandes: true,
        pequenas: true,
        conElementos: false,
      });
      total += lista.length;
      const edificios: Rect[] = [];
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++)
          for (const e of elementosEnCelda(d.i + di, d.j + dj))
            if (e.clase === 'edificio') edificios.push(rectDeEdificio(e));
      for (const it of lista) {
        for (const r of edificios) expect(enRect(it.x, it.z, r), `${it.especie} dentro de un edificio`).toBe(false);
        for (const { pl, mitad } of lineas) {
          for (let k = 1; k < pl.puntos.length; k++) {
            const a = pl.puntos[k - 1]!;
            const b = pl.puntos[k]!;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((it.x - a.x) * dx + (it.z - a.z) * dz) / (dx * dx + dz * dz)));
            expect(
              Math.hypot(a.x + dx * t - it.x, a.z + dz * t - it.z),
              `${it.especie} sobre un camino`,
            ).toBeGreaterThan(mitad);
          }
        }
        if (it.especie !== 'junco') expect(aguaEn(it.x, it.z), `${it.especie} en el agua`).toBeNull();
        // Apoyado en la malla (ni flotando ni enterrado más de lo previsto).
        expect(Math.abs(it.y - alturaEnRejilla(d, it.x, it.z))).toBeLessThan(0.6);
      }
    }
    expect(total).toBeGreaterThan(500);
  });

  it('cada bioma tiene sus especies', () => {
    const especies = (k: number): Set<string> =>
      new Set(
        colocarVegetacion(celdas[k]!, 1, {
          grandes: true,
          pequenas: true,
          conElementos: false,
        }).map((i) => i.especie),
      );
    const sylvaren = especies(3);
    expect(sylvaren.has('arbol-palido') || sylvaren.has('retorcido')).toBe(true);
    expect(especies(4).has('seco')).toBe(true);
    expect(especies(2).has('roble')).toBe(true);
  });

  it('es determinista', () => {
    const a = colocarVegetacion(celdas[2]!, 1, {
      grandes: true,
      pequenas: true,
      conElementos: false,
    });
    const b = colocarVegetacion(celdas[2]!, 1, {
      grandes: true,
      pequenas: true,
      conElementos: false,
    });
    expect(b).toEqual(a);
  });
});

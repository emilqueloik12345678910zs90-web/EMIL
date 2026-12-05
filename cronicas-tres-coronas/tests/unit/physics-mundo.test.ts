// Físicas (Rapier en node): heightfield, controlador de personaje, gravedad y rayos de cámara.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MOVIMIENTO } from '../../src/content/feel';
import { EventBus } from '../../src/core/events';
import type { Services } from '../../src/core/modules';
import { Rng } from '../../src/core/rng';
import { GameClock } from '../../src/core/time';
import { crearFisica, type FisicaRapier } from '../../src/physics/world';
import { alturaTerreno, obstaculosTerreno } from '../../src/world/test-terrain';

const DT = 1 / 30;
let fisica: FisicaRapier;
const TORRE = { x: 16, z: -16, radioBase: 2.6, radioArriba: 2.2, alto: 9 };

beforeAll(async () => {
  const bus = new EventBus();
  const s: Services = { bus, clock: new GameClock(bus), rng: new Rng(1) };
  fisica = crearFisica();
  await fisica.init(s);
}, 30_000);

/** Anda `segundos` en la dirección (dx, dz) a `velocidad` m/s. */
function andar(c: ReturnType<FisicaRapier['crearPersonaje']>, dx: number, dz: number, velocidad: number, segundos: number): void {
  const d = new THREE.Vector3();
  const len = Math.hypot(dx, dz);
  for (let t = 0; t < segundos; t += DT) {
    d.set((dx / len) * velocidad * DT, 0, (dz / len) * velocidad * DT);
    c.mover(d, DT);
    fisica.update?.(DT);
  }
}

describe('físicas: escenario', () => {
  it('está listo y tiene terreno, troncos, rocas y torre', () => {
    expect(fisica.listo).toBe(true);
    // heightfield + 4 muros + 220 troncos + 70 rocas + torre + tejado
    // terreno + 4 muros + 220 troncos + 220 copas (solo cámara) + 70 rocas + torre y tejado
    expect(fisica.numEstaticos).toBe(1 + 4 + 220 + 220 + 70 + 2);
  });

  it('el heightfield coincide con alturaTerreno (rayos verticales en 20 puntos)', () => {
    const rng = new Rng(99);
    const origen = new THREE.Vector3();
    const abajo = new THREE.Vector3(0, -1, 0);
    const obs = obstaculosTerreno();
    let probados = 0;
    while (probados < 20) {
      const x = (rng.next() - 0.5) * 220;
      const z = (rng.next() - 0.5) * 220;
      // Lejos de troncos/rocas/torre para que el rayo dé en el suelo.
      if (obs.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
      const h = alturaTerreno(x, z);
      const t = fisica.rayo(origen.set(x, h + 50, z), abajo, 100);
      expect(t).not.toBeNull();
      expect(Math.abs(h + 50 - (t ?? 0) - h)).toBeLessThan(0.15);
      expect(Math.abs(fisica.alturaSuelo(x, z) - h)).toBeLessThan(0.15);
      probados++;
    }
  });

  it('el rayo de cámara contra la torre devuelve la distancia a su pared', () => {
    const hT = alturaTerreno(TORRE.x, TORRE.z);
    const alto = 2;
    const origen = new THREE.Vector3(TORRE.x, hT + alto, TORRE.z + 10);
    const t = fisica.rayo(origen, new THREE.Vector3(0, 0, -1), 20);
    // Radio de la torre a esa altura (tronco de cono, casco de 16 lados: entre el apotema y el radio).
    const r = TORRE.radioBase + ((TORRE.radioArriba - TORRE.radioBase) * alto) / TORRE.alto;
    expect(t).not.toBeNull();
    expect(Math.abs((t ?? 0) - (10 - r))).toBeLessThan(0.15);
    // Sin obstáculo, null; y la dirección no tiene que venir normalizada.
    expect(fisica.rayo(origen, new THREE.Vector3(0, 0, -5), 5)).toBeNull();
    expect(fisica.rayo(origen, new THREE.Vector3(0, 0, -5), 20)).toBeCloseTo(t ?? 0, 3);
  });

  it('los rayos no ven a los personajes', () => {
    const c = fisica.crearPersonaje('fantasma', 0, 0);
    const t = fisica.rayo(new THREE.Vector3(0, 1, 5), new THREE.Vector3(0, 0, -1), 10);
    expect(t).toBeNull();
    fisica.quitarPersonaje(c);
  });
});

describe('físicas: personaje', () => {
  it('nace con los pies en el suelo', () => {
    const c = fisica.crearPersonaje('p0', 3, 2);
    andar(c, 1, 0, 0, 0.2);
    expect(c.enSuelo).toBe(true);
    expect(Math.abs(c.posicion.y - alturaTerreno(3, 2))).toBeLessThan(0.1);
    fisica.quitarPersonaje(c);
  });

  it('al andar hacia la torre se detiene en su pared', () => {
    const c = fisica.crearPersonaje('p1', TORRE.x + 0.3, TORRE.z + 10);
    const d = new THREE.Vector3();
    let minimo = Infinity;
    // 4 s corriendo siempre hacia el centro (25 m: la atravesaría de sobra).
    for (let t = 0; t < 4; t += DT) {
      d.set(TORRE.x - c.posicion.x, 0, TORRE.z - c.posicion.z).setLength(MOVIMIENTO.correr * DT);
      c.mover(d, DT);
      minimo = Math.min(minimo, Math.hypot(c.posicion.x - TORRE.x, c.posicion.z - TORRE.z));
    }
    const dist = Math.hypot(c.posicion.x - TORRE.x, c.posicion.z - TORRE.z);
    expect(minimo).toBeGreaterThan(TORRE.radioBase + MOVIMIENTO.radio - 0.15);
    expect(dist).toBeLessThan(TORRE.radioBase + MOVIMIENTO.radio + 0.3);
    expect(c.posicion.z).toBeGreaterThan(TORRE.z);
    expect(c.enSuelo).toBe(true);
    fisica.quitarPersonaje(c);
  });

  it('desliza a lo largo de la pared y rodea la torre', () => {
    const c = fisica.crearPersonaje('p1b', TORRE.x + 0.8, TORRE.z + 6);
    const d = new THREE.Vector3(0, 0, -MOVIMIENTO.andar * DT);
    let minimo = Infinity;
    for (let t = 0; t < 5; t += DT) {
      c.mover(d, DT);
      minimo = Math.min(minimo, Math.hypot(c.posicion.x - TORRE.x, c.posicion.z - TORRE.z));
    }
    // Empujando de lado contra una pared curva se escurre y acaba detrás, sin meterse dentro.
    expect(c.posicion.z).toBeLessThan(TORRE.z - 1);
    expect(minimo).toBeGreaterThan(TORRE.radioBase + MOVIMIENTO.radio - 0.15);
    fisica.quitarPersonaje(c);
  });

  it('sube una pendiente suave pegado al terreno', () => {
    // Busca (de forma determinista) una cuesta de 7–17° con 10 m libres de obstáculos.
    const obs = obstaculosTerreno();
    let inicio: [number, number, number, number] | null = null;
    let mejorSubida = 0;
    for (let x = -100; x <= 100 && !inicio; x += 5) {
      for (let z = -100; z <= 100; z += 5) {
        const gx = alturaTerreno(x + 0.5, z) - alturaTerreno(x - 0.5, z);
        const gz = alturaTerreno(x, z + 0.5) - alturaTerreno(x, z - 0.5);
        const g = Math.hypot(gx, gz);
        if (g < 0.12 || g > 0.3) continue;
        const dx = gx / g;
        const dz = gz / g;
        let libre = true;
        for (let t = 0; t <= 10 && libre; t += 0.5) {
          if (obs.some((o) => Math.hypot(o.x - (x + dx * t), o.z - (z + dz * t)) < 3)) libre = false;
        }
        const subida = alturaTerreno(x + dx * 10, z + dz * 10) - alturaTerreno(x, z);
        if (libre && subida > 1.5 && subida > mejorSubida) {
          mejorSubida = subida;
          inicio = [x, z, dx, dz];
        }
      }
    }
    expect(inicio).not.toBeNull();
    const [x, z, dx, dz] = inicio ?? [0, 0, 1, 0];
    const c = fisica.crearPersonaje('p2', x, z);
    const y0 = c.posicion.y;
    andar(c, dx, dz, MOVIMIENTO.andar, 2.5); // 8 m cuesta arriba
    const recorrido = Math.hypot(c.posicion.x - x, c.posicion.z - z);
    expect(recorrido).toBeGreaterThan(7);
    expect(c.posicion.y - y0).toBeGreaterThan(1);
    expect(Math.abs(c.posicion.y - alturaTerreno(c.posicion.x, c.posicion.z))).toBeLessThan(0.15);
    expect(c.enSuelo).toBe(true);
    // Y baja la misma cuesta sin despegarse (snap-to-ground).
    let despegado = 0;
    const d = new THREE.Vector3(-dx * MOVIMIENTO.correr * DT, 0, -dz * MOVIMIENTO.correr * DT);
    for (let i = 0; i < 30; i++) {
      c.mover(d, DT);
      if (!c.enSuelo) despegado++;
    }
    expect(despegado).toBeLessThan(3);
    fisica.quitarPersonaje(c);
  });

  it('la gravedad lo deja en el suelo tras teletransportarlo en el aire', () => {
    const c = fisica.crearPersonaje('p3', 5, 8);
    const suelo = alturaTerreno(5, 8);
    c.teletransportar(5, suelo + 6, 8);
    expect(c.enSuelo).toBe(false);
    andar(c, 1, 0, 0, 0.3);
    expect(c.posicion.y).toBeLessThan(suelo + 6 - 0.5); // ya está cayendo
    expect(c.posicion.y).toBeGreaterThan(suelo + 0.5);
    andar(c, 1, 0, 0, 1.5);
    expect(c.enSuelo).toBe(true);
    expect(Math.abs(c.posicion.y - suelo)).toBeLessThan(0.1);
    fisica.quitarPersonaje(c);
  });

  it('los personajes no se empujan entre sí', () => {
    const a = fisica.crearPersonaje('a', -6, 7);
    const b = fisica.crearPersonaje('b', -6, 9);
    andar(a, 0, 1, MOVIMIENTO.andar, 1); // pasa a través de b
    expect(a.posicion.z).toBeGreaterThan(9.5);
    expect(b.posicion.z).toBeCloseTo(9, 1);
    fisica.quitarPersonaje(a);
    fisica.quitarPersonaje(b);
  });

  it('desactivado no choca con la torre', () => {
    const c = fisica.crearPersonaje('p4', TORRE.x, TORRE.z + 8);
    c.activo = false;
    andar(c, 0, -1, MOVIMIENTO.andar, 2.5);
    expect(Math.hypot(c.posicion.x - TORRE.x, c.posicion.z - TORRE.z)).toBeLessThan(TORRE.radioBase);
    fisica.quitarPersonaje(c);
  });

  it('rendimiento: un paso con 10 personajes', () => {
    const cuerpos = Array.from({ length: 10 }, (_, i) => fisica.crearPersonaje(`r${i}`, -20 + i * 4, 20));
    const d = new THREE.Vector3(0.1, 0, 0.05);
    for (let i = 0; i < 30; i++) for (const c of cuerpos) c.mover(d, DT); // calentar
    const N = 300;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      for (const c of cuerpos) c.mover(d, DT);
      fisica.update?.(DT);
    }
    const ms = (performance.now() - t0) / N;
    console.log(`[físicas] paso con 10 personajes: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(5);
    for (const c of cuerpos) fisica.quitarPersonaje(c);
  });
});

describe('cámara: esfera contra escenario y copas', () => {
  it('la esfera de cámara choca con una copa que el personaje atraviesa', async () => {
    const { crearFisica, cargarRapier } = await import('../../src/physics/world');
    const { obstaculosTerreno } = await import('../../src/world/test-terrain');
    const THREE = await import('three');
    await cargarRapier();
    const f = crearFisica();
    await f.init({} as never);
    const copa = obstaculosTerreno().find((o) => o.tipo === 'cono' && o.soloCamara);
    if (!copa || copa.tipo !== 'cono') throw new Error('sin copas');
    // Desde 6 m al lado de la copa, a su altura, hacia ella: la esfera choca antes de llegar al eje.
    const origen = new THREE.Vector3(copa.x + 6, copa.y, copa.z);
    const t = f.esfera(origen, new THREE.Vector3(-1, 0, 0), 8, 0.4);
    expect(t).not.toBeNull();
    expect(t!).toBeLessThan(6);
    // El rayo del escenario (el que usan los personajes) no la ve.
    const r = f.rayo(origen, new THREE.Vector3(-1, 0, 0), 5.5);
    expect(r === null || r > 5.5 - 1e-3).toBe(true);
  });
});

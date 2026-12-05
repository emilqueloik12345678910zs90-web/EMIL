// Los obstáculos de física del terreno de prueba coinciden con lo que se dibuja (misma colocación determinista).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { GameClock } from '../../src/core/time';
import { crearTerreno, obstaculosTerreno } from '../../src/world/test-terrain';

describe('obstáculos del terreno de prueba', () => {
  it('troncos, rocas y torre están donde los dibuja crearTerreno', () => {
    const scene = new THREE.Scene();
    const t = crearTerreno(scene);
    const bus = new EventBus();
    void t.init({ bus, clock: new GameClock(bus), rng: new Rng(1) });
    const instancias = t.mallas.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh);
    const [troncos, , piedras] = instancias;
    expect(troncos?.count).toBe(220);
    expect(piedras?.count).toBe(70);
    const obs = obstaculosTerreno();
    const cil = obs.filter((o) => o.tipo === 'cilindro');
    const rocas = obs.filter((o) => o.tipo === 'roca');
    expect(cil.length).toBe(221);
    expect(rocas.length).toBe(70);

    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    for (let i = 0; i < 220; i++) {
      troncos?.getMatrixAt(i, m);
      m.decompose(p, q, s);
      const o = cil[i];
      expect(o).toBeDefined();
      if (!o) continue;
      expect(o.x).toBeCloseTo(p.x, 4);
      expect(o.y).toBeCloseTo(p.y, 4);
      expect(o.z).toBeCloseTo(p.z, 4);
      expect(o.mediaAltura).toBeCloseTo(s.y, 4);
    }
    for (let i = 0; i < 70; i++) {
      piedras?.getMatrixAt(i, m);
      m.decompose(p, q, s);
      const o = rocas[i];
      if (!o) continue;
      expect(o.x).toBeCloseTo(p.x, 4);
      expect(o.y).toBeCloseTo(p.y, 4);
      expect(o.z).toBeCloseTo(p.z, 4);
      expect(o.escala[1]).toBeCloseTo(s.y, 3);
      // Mismo giro (q y −q son el mismo).
      expect(Math.abs(q.dot(new THREE.Quaternion(...o.cuaternion)))).toBeCloseTo(1, 4);
    }
    const torre = t.mallas.find((x) => x instanceof THREE.Mesh && !(x instanceof THREE.InstancedMesh) && x.geometry instanceof THREE.CylinderGeometry);
    const oTorre = cil[220];
    expect(torre).toBeDefined();
    expect(oTorre?.x).toBeCloseTo(torre?.position.x ?? NaN, 4);
    expect(oTorre?.y).toBeCloseTo(torre?.position.y ?? NaN, 4);
    expect(oTorre?.z).toBeCloseTo(torre?.position.z ?? NaN, 4);
    t.dispose?.();
  });
});

// Recursos de naturaleza (entrega 2): un .glb por especie de NATURALEZA con sus variantes, LOD e impostor, y las
// texturas de suelo. Los genera `npm run assets:naturaleza` (tools/mundo-naturaleza.ts).
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { NATURALEZA, SUELOS, type IdEspecie } from '../../src/core/catalogo-mundo';

const DIR = 'public/assets/mundo/naturaleza';
const SUELO = 'public/assets/mundo/suelo';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const docs = new Map<IdEspecie, Document>();

beforeAll(async () => {
  await MeshoptDecoder.ready;
  for (const id of Object.keys(NATURALEZA) as IdEspecie[]) {
    const ruta = join(DIR, `${NATURALEZA[id].archivo}.glb`);
    if (existsSync(ruta)) docs.set(id, await io.read(ruta));
  }
}, 60_000);

describe('naturaleza: un .glb por especie', () => {
  for (const id of Object.keys(NATURALEZA) as IdEspecie[]) {
    const cat = NATURALEZA[id];
    it(`${id}: ${cat.variantes} variantes${cat.lod ? ', LOD e impostor' : ''}`, () => {
      const doc = docs.get(id);
      expect(doc, `falta ${cat.archivo}.glb`).toBeDefined();
      const nodos = doc!.getRoot().getDefaultScene()!.listChildren();
      const nombres = nodos.map((n) => n.getName());
      for (let v = 0; v < cat.variantes; v++) {
        expect(nombres).toContain(`v${v}`);
        if (cat.lod) expect(nombres).toContain(`v${v}_lod`);
      }
      expect(nombres).not.toContain(`v${cat.variantes}`);
      if (cat.lod) expect(nombres).toContain('impostor');
      else expect(nombres.some((n) => n.endsWith('_lod') || n === 'impostor')).toBe(false);

      // Nodos sin transformación: la geometría ya está en metros (para InstancedMesh).
      for (const n of nodos) {
        expect(n.getTranslation()).toEqual([0, 0, 0]);
        expect(n.getScale()).toEqual([1, 1, 1]);
      }
      // Pocos materiales (corteza + hojas, más el impostor).
      expect(doc!.getRoot().listMaterials().length).toBeLessThanOrEqual(cat.lod ? 3 : 2);

      // Altura de v0 cerca de la del catálogo y LOD con bastantes menos triángulos.
      const malla = (nombre: string) => nodos.find((n) => n.getName() === nombre)!.getMesh()!;
      let ymax = 0;
      let tri = 0;
      for (const p of malla('v0').listPrimitives()) {
        ymax = Math.max(ymax, p.getAttribute('POSITION')!.getMax([])[1]!);
        tri += p.getIndices()!.getCount() / 3;
      }
      expect(ymax).toBeGreaterThan(cat.alto * 0.6);
      expect(ymax).toBeLessThan(cat.alto * 1.5);
      if (cat.lod) {
        let triLod = 0;
        for (const p of malla('v0_lod').listPrimitives()) triLod += p.getIndices()!.getCount() / 3;
        expect(triLod).toBeLessThan(tri * 0.5);
      }
    });
  }

  it('la carpeta pesa 12 MB o menos', () => {
    let total = 0;
    for (const f of readdirSync(DIR)) total += statSync(join(DIR, f)).size;
    expect(total / 1048576).toBeLessThanOrEqual(12);
  });
});

describe('suelos', () => {
  for (const id of SUELOS)
    it(`${id}: color y normal`, () => {
      for (const t of ['color', 'normal']) {
        const ruta = join(SUELO, `${id}_${t}.webp`);
        expect(existsSync(ruta), ruta).toBe(true);
        expect(statSync(ruta).size).toBeGreaterThan(1000);
      }
    });
});

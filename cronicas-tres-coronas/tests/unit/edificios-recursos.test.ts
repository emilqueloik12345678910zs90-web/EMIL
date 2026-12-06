// Recursos de edificios, muralla y objetos (npm run assets:edificios): un .glb por id del catálogo, planta y alto
// dentro del ±10 %, materiales con nombre de la lista compartida, `Ventana` en las casas y presupuestos de triángulos.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { type Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { EDIFICIOS, MURALLA, OBJETOS } from '../../src/core/catalogo-mundo';
import { MATERIALES } from '../../tools/mundo-edificios-texturas';

const RAIZ = join(__dirname, '../../public/assets/mundo');
const TOLERANCIA = 0.1;
/** Materiales de muro: con ellos se mide la planta construida (sin aleros, toldos, bancos ni barriles). */
const MUROS = ['Plaster', 'UnevenBrick', 'Caliza', 'Brick', 'RedBrick', 'Cuero'];

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

interface Caja {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
interface Medida {
  muros: Caja;
  suelo: Caja;
  todo: Caja;
  alto: number;
  triangulos: number;
  materiales: string[];
}

const cajaVacia = (): Caja => ({ minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
function ampliar(c: Caja, x: number, z: number): void {
  c.minX = Math.min(c.minX, x);
  c.maxX = Math.max(c.maxX, x);
  c.minZ = Math.min(c.minZ, z);
  c.maxZ = Math.max(c.maxZ, z);
}
const ancho = (c: Caja): number => c.maxX - c.minX;
const fondo = (c: Caja): number => c.maxZ - c.minZ;

function medir(doc: Document): Medida {
  const m: Medida = { muros: cajaVacia(), suelo: cajaVacia(), todo: cajaVacia(), alto: 0, triangulos: 0, materiales: [] };
  const v = [0, 0, 0];
  for (const nodo of doc.getRoot().listNodes()) {
    const malla = nodo.getMesh();
    if (!malla) continue;
    const M = nodo.getWorldMatrix();
    for (const prim of malla.listPrimitives()) {
      const mat = prim.getMaterial()?.getName() ?? '';
      m.materiales.push(mat);
      const indices = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      m.triangulos += (indices ? indices.getCount() : pos.getCount()) / 3;
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const x = M[0] * v[0]! + M[4] * v[1]! + M[8] * v[2]! + M[12];
        const y = M[1] * v[0]! + M[5] * v[1]! + M[9] * v[2]! + M[13];
        const z = M[2] * v[0]! + M[6] * v[1]! + M[10] * v[2]! + M[14];
        m.alto = Math.max(m.alto, y);
        ampliar(m.todo, x, z);
        if (y < 2.5) ampliar(m.suelo, x, z);
        if (MUROS.includes(mat) && y > 0.4) ampliar(m.muros, x, z);
      }
    }
  }
  return m;
}

async function leer(carpeta: string, archivo: string): Promise<Medida> {
  const ruta = join(RAIZ, carpeta, `${archivo}.glb`);
  expect(existsSync(ruta), ruta).toBe(true);
  return medir(await io.read(ruta));
}

function cerca(valor: number, objetivo: number, que: string): void {
  expect(Math.abs(valor / objetivo - 1), `${que}: ${valor.toFixed(2)} frente a ${objetivo}`).toBeLessThanOrEqual(TOLERANCIA);
}

function materialesValidos(m: Medida, id: string): void {
  for (const nombre of m.materiales) {
    expect(nombre, `${id}: material sin nombre`).not.toBe('');
    expect(Object.keys(MATERIALES), `${id}: material «${nombre}» fuera de la lista compartida`).toContain(nombre);
  }
  // Una malla por material.
  expect(new Set(m.materiales).size, `${id}: materiales repetidos`).toBe(m.materiales.length);
}

describe('edificios', () => {
  for (const [id, def] of Object.entries(EDIFICIOS)) {
    it(id, async () => {
      const m = await leer('edificios', def.archivo);
      materialesValidos(m, id);
      if (def.instanciado) {
        expect(m.triangulos, `${id}: triángulos`).toBeLessThanOrEqual(6000);
        expect(m.materiales, `${id}: casa sin Ventana`).toContain('Ventana');
      } else expect(m.triangulos, `${id}: triángulos`).toBeLessThanOrEqual(40000);
      const [px, pz] = def.planta;
      // Los muros no se salen de la planta (+10 %)…
      expect(ancho(m.muros), `${id}: ancho de muros`).toBeLessThanOrEqual(px * (1 + TOLERANCIA));
      expect(fondo(m.muros), `${id}: fondo de muros`).toBeLessThanOrEqual(pz * (1 + TOLERANCIA));
      // …y lo construido a ras de suelo la cubre (−10 %; la granja quemada solo conserva el esqueleto del granero).
      expect(ancho(m.suelo), `${id}: ancho a ras de suelo`).toBeGreaterThanOrEqual(px * (1 - TOLERANCIA));
      expect(fondo(m.suelo), `${id}: fondo a ras de suelo`).toBeGreaterThanOrEqual(pz * (1 - TOLERANCIA));
      cerca(m.alto, def.alto, `${id}: alto`);
      // Origen en el centro de la planta: lo está la caja de los muros o la de lo construido a ras de suelo (la granja
      // quemada conserva muros solo en la casa; el granero es un esqueleto de vigas).
      const centro = (c: Caja): [number, number] => [Math.abs((c.minX + c.maxX) / 2), Math.abs((c.minZ + c.maxZ) / 2)];
      const [mx, mz] = centro(m.muros);
      const [sx, sz] = centro(m.suelo);
      expect(Math.min(mx, sx), `${id}: centro X`).toBeLessThanOrEqual(px * TOLERANCIA);
      expect(Math.min(mz, sz), `${id}: centro Z`).toBeLessThanOrEqual(pz * TOLERANCIA);
    });
  }
});

describe('muralla', () => {
  it('tramo', async () => {
    const m = await leer('muralla', MURALLA.tramo.archivo);
    materialesValidos(m, 'tramo');
    cerca(ancho(m.todo), MURALLA.tramo.largo, 'tramo: largo');
    cerca(fondo(m.suelo), MURALLA.tramo.grueso, 'tramo: grueso');
    cerca(m.alto, MURALLA.tramo.alto, 'tramo: alto');
  });
  it('torre', async () => {
    const m = await leer('muralla', MURALLA.torre.archivo);
    materialesValidos(m, 'torre');
    cerca(ancho(m.suelo), MURALLA.torre.diametro, 'torre: diámetro X');
    cerca(fondo(m.suelo), MURALLA.torre.diametro, 'torre: diámetro Z');
    cerca(m.alto, MURALLA.torre.alto, 'torre: alto');
  });
  it('puerta', async () => {
    const m = await leer('muralla', MURALLA.puerta.archivo);
    materialesValidos(m, 'puerta');
    cerca(ancho(m.suelo), MURALLA.puerta.ancho, 'puerta: ancho');
    cerca(fondo(m.suelo), MURALLA.puerta.fondo, 'puerta: fondo');
    cerca(m.alto, MURALLA.puerta.alto, 'puerta: alto');
    expect(m.triangulos).toBeLessThanOrEqual(8000);
  });
});

describe('objetos', () => {
  for (const id of OBJETOS) {
    it(id, async () => {
      const m = await leer('objetos', id);
      materialesValidos(m, id);
      expect(m.triangulos, `${id}: triángulos`).toBeLessThanOrEqual(id === 'fuente' ? 12000 : 4000);
      if (id === 'farol') expect(m.materiales).toContain('Ventana');
      if (id === 'fuente') cerca(ancho(m.todo), 8, 'fuente: diámetro');
    });
  }
});

describe('texturas', () => {
  it('cada material apunta a texturas WebP que existen', () => {
    for (const [nombre, def] of Object.entries(MATERIALES)) {
      for (const t of [def.color, def.normal, def.orm]) {
        if (!t) continue;
        expect(existsSync(join(RAIZ, 'texturas', `${t}.webp`)), `${nombre}: ${t}.webp`).toBe(true);
      }
    }
  });
});

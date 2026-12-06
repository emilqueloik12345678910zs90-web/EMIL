// Tubería de vegetación, rocas y suelos (entrega 2). `npm run assets:naturaleza [id…|suelos|modelos]`
//
// Lee el Stylized Nature MegaKit de Quaternius (CC0, `assets-raw/quaternius/stylized-nature/glTF`) y escribe un .glb por
// especie de `NATURALEZA` (src/core/catalogo-mundo.ts) en `public/assets/mundo/naturaleza/`:
//   - nodos `v0…vN` (variantes), `vN_lod` (LOD bajo, ~25 % de triángulos) e `impostor` (dos planos en cruz con una
//     textura renderizada del árbol, con alfa) si la especie lleva `lod`;
//   - origen en la base del tronco a ras de suelo, altura según el catálogo; los nodos no llevan transformación (la
//     geometría ya está en metros), así que `pueblos`/`terreno` pueden tomar la geometría tal cual para InstancedMesh;
//   - 1–2 materiales por especie (`<id>_corteza`, `<id>_hojas`, …) compartidos por todas las variantes y sus LOD;
//   - hojas y plantas con alphaTest y «doble cara» por geometría (cada carta se duplica con el orden invertido y la
//     misma normal hacia fuera de la copa: así la luz no se invierte en la cara de atrás);
//   - colores de vértice (lineales) con el degradado de la copa según la paleta de la Biblia: oscuro dentro y abajo,
//     claro fuera y arriba, y una pizca de variación por carta. La corteza conserva la oclusión del kit.
// Las especies que el kit no trae se derivan (roble-grande, pino-nevado, arbol-palido, junco; ver RECETAS).
//
// Suelos: texturas CC0 de AmbientCG (1K-JPG) descargadas con curl en `assets-raw/ambientcg/`, pasadas a la paleta,
// en mosaico sin costuras a 512 px: `public/assets/mundo/suelo/<id>_color.webp` y `<id>_normal.webp`.
import { type Document as Doc, Document, type Material, type Primitive, type Texture, TextureInfo } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NATURALEZA, SUELOS, type IdEspecie, type IdSuelo } from '../src/core/catalogo-mundo';
import {
  aLineal,
  crudoAPng,
  crudoAWebp,
  dilatar,
  escribirGlb,
  hex,
  io,
  leerCrudo,
  mezclar,
  pesoCarpeta,
  sat,
  suave,
  type Crudo,
  type RGB,
} from './mundo-comun';

const KIT = 'assets-raw/quaternius/stylized-nature/glTF';
const SALIDA = 'public/assets/mundo/naturaleza';
const SALIDA_SUELO = 'public/assets/mundo/suelo';
const CRUDO_ACG = 'assets-raw/ambientcg';

// ---------------------------------------------------------------------------------------------------------------
// Geometría del kit

interface PrimKit {
  mat: string;
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  /** Color de vértice del kit (luminancia 0..1): oclusión en cortezas, degradado base→punta en hierbas. */
  vc: Float32Array | null;
  idx: Uint32Array;
}

const cacheKit = new Map<string, Promise<PrimKit[]>>();
function leerKit(nombre: string): Promise<PrimKit[]> {
  let p = cacheKit.get(nombre);
  if (!p) {
    p = (async () => {
      const doc = await io.read(join(KIT, `${nombre}.gltf`));
      const prims: PrimKit[] = [];
      for (const m of doc.getRoot().listMeshes())
        for (const pr of m.listPrimitives()) {
          const pos = pr.getAttribute('POSITION')!;
          const n = pos.getCount();
          const vcA = pr.getAttribute('COLOR_0');
          let vc: Float32Array | null = null;
          if (vcA) {
            vc = new Float32Array(n);
            const e: number[] = [];
            for (let i = 0; i < n; i++) {
              vcA.getElement(i, e);
              vc[i] = 0.2126 * e[0]! + 0.7152 * e[1]! + 0.0722 * e[2]!;
            }
          }
          const plano = (nombreAttr: string, k: number): Float32Array => {
            const a = pr.getAttribute(nombreAttr)!;
            const out = new Float32Array(n * k);
            const e: number[] = [];
            for (let i = 0; i < n; i++) {
              a.getElement(i, e);
              for (let j = 0; j < k; j++) out[i * k + j] = e[j]!;
            }
            return out;
          };
          prims.push({
            mat: pr.getMaterial()?.getName() ?? '?',
            pos: plano('POSITION', 3),
            nor: plano('NORMAL', 3),
            uv: plano('TEXCOORD_0', 2),
            vc,
            idx: Uint32Array.from(pr.getIndices()!.getArray()!),
          });
        }
      return prims;
    })();
    cacheKit.set(nombre, p);
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Recetas

type TipoMat = 'corteza' | 'copa' | 'planta' | 'neutro';

interface DefMat {
  tipo: TipoMat;
  /** Degradado de color de vértice (sRGB): oscuro → medio → claro. */
  paleta?: readonly [string, string, string];
  /** Nieve en lo alto de la copa (pino-nevado). */
  nieve?: boolean;
  rugosidad: number;
  /** Textura de color (y normal). Sin textura = color solo por vértice (hierba, junco). */
  textura?: () => Promise<{ color: Buffer; normal?: Buffer }>;
  /** Suavizar normales entre caras con menos de este ángulo (grados): rocas sin facetas planas. */
  suavizar?: number;
  /** Atlas: material del kit → rectángulo [u0, v0, ancho, alto] (UV recortadas a 0..1). */
  atlas?: Record<string, readonly [number, number, number, number]>;
}

interface Pieza {
  kit: string;
  /** Altura final (m) de la pieza; si no, `escala`. */
  alto?: number;
  escala?: number;
  /** Multiplicador horizontal (X y Z). */
  ancho?: number;
  pos?: readonly [number, number];
  y?: number;
  rotY?: number;
  /** Inclinación (rad) alrededor de X antes de girar. */
  incl?: number;
  /** Engrosar el tronco: factor en la base que se desvanece hasta `hasta` × altura. */
  engrosar?: { factor: number; hasta: number };
}

interface Receta {
  variantes: Pieza[][];
  /** Material del kit → clave de material de salida. Con `blanco`, sin degradado (pétalos). */
  materiales: Record<string, { mat: string; blanco?: boolean }>;
  mats: Record<string, DefMat>;
}

const K5 = [1, 0.9, 1.1, 0.95, 1.05];
const arboles = (base: string, nums: number[], alto: number, extra: Partial<Pieza> = {}): Pieza[][] =>
  nums.map((n, i) => [{ kit: `${base}_${n}`, alto: alto * K5[i % 5]!, rotY: i * 1.3, ...extra }]);

// --- Texturas del kit -------------------------------------------------------------------------------------------

const RUTA = (f: string): string => join(KIT, f);

/** Lleva el color medio de una imagen a `objetivo` (sRGB) conservando la variación (luminancia y algo de croma). */
function aPaleta(c: Crudo, objetivo: string, retener = 0.35, contraste = 1, umbral = 128): void {
  const t = hex(objetivo).map((x) => x * 255) as RGB;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < c.w * c.h; i++) {
    if (c.data[i * 4 + 3]! < umbral) continue;
    r += c.data[i * 4]!;
    g += c.data[i * 4 + 1]!;
    b += c.data[i * 4 + 2]!;
    n++;
  }
  const m: RGB = [r / n, g / n, b / n];
  const lm = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  for (let i = 0; i < c.w * c.h; i++) {
    const p: RGB = [c.data[i * 4]!, c.data[i * 4 + 1]!, c.data[i * 4 + 2]!];
    const l = (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / Math.max(1, lm);
    const k = Math.pow(Math.max(0, l), contraste);
    for (let j = 0; j < 3; j++) {
      const base = t[j]! * k;
      const desplazado = (p[j]! - m[j]!) * contraste + t[j]!;
      c.data[i * 4 + j] = Math.max(0, Math.min(255, base * (1 - retener) + desplazado * retener));
    }
  }
}

async function corteza(fuente: string, tono: string, retener = 0.45): Promise<{ color: Buffer; normal: Buffer }> {
  const c = await leerCrudo(RUTA(`${fuente}.png`), 1024);
  aPaleta(c, tono, retener, 1.1);
  for (let i = 0; i < c.w * c.h; i++) c.data[i * 4 + 3] = 255;
  const normal = await sharp(RUTA(`${fuente}_Normal.png`)).removeAlpha().resize(512, 512).webp({ quality: 85 }).toBuffer();
  return { color: await crudoAWebp(c, 86, false), normal };
}

/**
 * Máscara de hojas del kit (blanca con alfa) → gris con sombreado pintado: borde de cada hoja más oscuro y un ruido
 * suave, para que la copa no se vea plana. El color lo ponen los colores de vértice.
 */
async function mascaraHojas(fuente: string, lado = 512): Promise<Buffer> {
  const c = await leerCrudo(RUTA(fuente), lado);
  const alfa = Buffer.alloc(lado * lado);
  for (let i = 0; i < lado * lado; i++) alfa[i] = c.data[i * 4 + 3]!;
  const borrosa = await sharp(alfa, { raw: { width: lado, height: lado, channels: 1 } })
    .blur(lado / 96)
    .raw()
    .toBuffer();
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      const i = y * lado + x;
      const b = borrosa[i]! / 255;
      const ruido = 0.93 + 0.07 * Math.sin(x * 0.045 + Math.sin(y * 0.031) * 2.1) * Math.cos(y * 0.039 + x * 0.012);
      const v = 255 * (0.58 + 0.42 * Math.pow(b, 0.8)) * ruido;
      c.data[i * 4] = v;
      c.data[i * 4 + 1] = v;
      c.data[i * 4 + 2] = v * 0.97;
    }
  return crudoAWebp(c, 88);
}

/** Textura de color con alfa (Leaves.png, Flowers.png…): dilatada bajo el alfa. */
async function conAlfa(fuente: string, lado: number): Promise<Crudo> {
  const c = await leerCrudo(RUTA(fuente), lado);
  dilatar(c);
  return c;
}

/** Atlas horizontal o en rejilla: celdas cuadradas de `lado` px colocadas en (col, fila). */
async function atlas(celdas: { img: Crudo; col: number; fila: number }[], cols: number, filas: number, lado: number): Promise<Buffer> {
  const capas = await Promise.all(celdas.map(async (c) => ({ input: await crudoAPng(c.img), left: c.col * lado, top: c.fila * lado })));
  const png = await sharp({ create: { width: cols * lado, height: filas * lado, channels: 4, background: { r: 90, g: 110, b: 60, alpha: 0 } } })
    .composite(capas)
    .png()
    .toBuffer();
  const c = await leerCrudo(png);
  dilatar(c, 128, 4);
  return crudoAWebp(c, 88);
}

/** Normal a partir de la luminancia (rocas: el kit no trae mapa normal). */
async function normalDeLuminancia(fuente: string, lado: number, fuerza: number): Promise<Buffer> {
  const gris = await sharp(RUTA(fuente)).removeAlpha().greyscale().resize(lado, lado).blur(1.2).raw().toBuffer();
  const out = Buffer.alloc(lado * lado * 3);
  const h = (x: number, y: number): number => gris[((y + lado) % lado) * lado + ((x + lado) % lado)]! / 255;
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza;
      const dy = (h(x, y + 1) - h(x, y - 1)) * fuerza;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * lado + x) * 3;
      out[i] = (0.5 - (0.5 * dx) / l) * 255;
      out[i + 1] = (0.5 + (0.5 * dy) / l) * 255;
      out[i + 2] = (0.5 + 0.5 / l) * 255;
    }
  return sharp(out, { raw: { width: lado, height: lado, channels: 3 } }).webp({ quality: 85 }).toBuffer();
}

async function colorOpaco(fuente: string, lado: number, tono?: string, retener = 0.6, contraste = 1): Promise<Buffer> {
  const c = await leerCrudo(RUTA(fuente), lado);
  if (tono) aPaleta(c, tono, retener, contraste);
  for (let i = 0; i < c.w * c.h; i++) c.data[i * 4 + 3] = 255;
  return crudoAWebp(c, 86, false);
}

// --- Paletas (Biblia: Valle cálido, Norhelm frío, Sylvaren jade y plata, Marca de Ceniza) ------------------------

const NEUTRA_PLANTA = ['#5C6048', '#C2C6AE', '#FFFFF2'] as const;
const NEUTRA = ['#FFFFFF', '#FFFFFF', '#FFFFFF'] as const;

const hojasComun = (paleta: readonly [string, string, string], nieve = false): DefMat => ({
  tipo: 'copa',
  paleta,
  nieve,
  rugosidad: 0.78,
  textura: async () => ({ color: await mascaraHojas('Leaves_NormalTree.png') }),
});
const hojasPino = (paleta: readonly [string, string, string], nieve = false): DefMat => ({
  tipo: 'copa',
  paleta,
  nieve,
  rugosidad: 0.8,
  textura: async () => ({ color: await mascaraHojas('Leaf_Pine.png') }),
});
const hojasRetorcido = (paleta: readonly [string, string, string]): DefMat => ({
  tipo: 'copa',
  paleta,
  rugosidad: 0.78,
  textura: async () => ({ color: await mascaraHojas('Leaves_TwistedTree.png') }),
});
const cortezaDe = (fuente: string, tono: string, retener = 0.45): DefMat => ({
  tipo: 'corteza',
  rugosidad: 0.93,
  textura: () => corteza(fuente, tono, retener),
});
const rocas = (): DefMat => ({
  tipo: 'neutro',
  paleta: NEUTRA,
  suavizar: 65,
  rugosidad: 0.88,
  textura: async () => ({
    color: await colorOpaco('Rocks_Diffuse.png', 1024, '#878272', 0.6, 1.25),
    normal: await normalDeLuminancia('Rocks_Diffuse.png', 512, 5),
  }),
});

const RECETAS: Record<IdEspecie, Receta> = {
  roble: {
    variantes: arboles('CommonTree', [1, 2, 3, 4, 5], NATURALEZA.roble.alto),
    materiales: { Bark_NormalTree: { mat: 'corteza' }, Leaves_NormalTree: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_NormalTree', '#7A5233'), hojas: hojasComun(['#3D5E24', '#6A8F30', '#B4C455']) },
  },
  'roble-grande': {
    variantes: [[{ kit: 'CommonTree_1', alto: 22, ancho: 1.3, engrosar: { factor: 0.3, hasta: 0.1 } }]],
    materiales: { Bark_NormalTree: { mat: 'corteza' }, Leaves_NormalTree: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_NormalTree', '#6A4A33'), hojas: hojasComun(['#3B5A22', '#668A2E', '#BEC65C']) },
  },
  pino: {
    variantes: arboles('Pine', [1, 2, 3, 4, 5], NATURALEZA.pino.alto),
    materiales: { Bark_NormalTree: { mat: 'corteza' }, Leaves_Pine: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_NormalTree', '#5A3E2C'), hojas: hojasPino(['#3E6440', '#62885A', '#9CB874']) },
  },
  'pino-nevado': {
    variantes: arboles('Pine', [1, 2, 4], NATURALEZA['pino-nevado'].alto),
    materiales: { Bark_NormalTree: { mat: 'corteza' }, Leaves_Pine: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_NormalTree', '#45332A'), hojas: hojasPino(['#41604E', '#62826E', '#93AC9C'], true) },
  },
  retorcido: {
    variantes: arboles('TwistedTree', [1, 2, 3, 4, 5], NATURALEZA.retorcido.alto),
    materiales: { Bark_TwistedTree: { mat: 'corteza' }, Leaves_TwistedTree: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_TwistedTree', '#5E5040'), hojas: hojasRetorcido(['#3E5226', '#6E8A32', '#B8B050']) },
  },
  'arbol-palido': {
    variantes: arboles('TwistedTree', [1, 3, 5], NATURALEZA['arbol-palido'].alto, { ancho: 1.1 }),
    materiales: { Bark_TwistedTree: { mat: 'corteza' }, Leaves_TwistedTree: { mat: 'hojas' } },
    mats: { corteza: cortezaDe('Bark_TwistedTree', '#B8AC92', 0.45), hojas: hojasRetorcido(['#3E7C68', '#7AC4A6', '#E0F2E8']) },
  },
  seco: {
    variantes: arboles('DeadTree', [1, 2, 3, 4, 5], NATURALEZA.seco.alto),
    materiales: { Bark_DeadTree: { mat: 'corteza' } },
    mats: { corteza: cortezaDe('Bark_DeadTree', '#4A4440', 0.5) },
  },
  arbusto: {
    variantes: [[{ kit: 'Bush_Common', alto: 1.4 }], [{ kit: 'Bush_Common_Flowers', alto: 1.3, rotY: 1 }]],
    materiales: {
      Leaves_TwistedTree: { mat: 'hojas' },
      Leaves_NormalTree: { mat: 'hojas' },
      Flowers: { mat: 'hojas', blanco: true },
    },
    mats: {
      hojas: {
        tipo: 'copa',
        paleta: ['#365A24', '#5F8A32', '#A0BA50'],
        rugosidad: 0.8,
        atlas: { Leaves_TwistedTree: [0, 0, 0.5, 0.5], Leaves_NormalTree: [0.5, 0, 0.5, 0.5], Flowers: [0, 0.5, 0.5, 0.5] },
        textura: async () => {
          const m1 = await leerCrudo(await mascaraHojas('Leaves_TwistedTree.png'));
          const m2 = await leerCrudo(await mascaraHojas('Leaves_NormalTree.png'));
          const fl = await conAlfa('Flowers.png', 512);
          return { color: await atlas([{ img: m1, col: 0, fila: 0 }, { img: m2, col: 1, fila: 0 }, { img: fl, col: 0, fila: 1 }], 2, 2, 512) };
        },
      },
    },
  },
  helecho: {
    variantes: [[{ kit: 'Fern_1', alto: 0.9, ancho: 0.65 }]],
    materiales: { Leaves: { mat: 'hojas' } },
    mats: {
      hojas: {
        tipo: 'planta',
        paleta: NEUTRA_PLANTA,
        rugosidad: 0.75,
        // Solo la fronda del atlas Leaves.png (u 0..0.3, v 0.44..1).
        atlas: { Leaves: [0, -901 / 1147, 2048 / 615, 2048 / 1147] },
        textura: async () => {
          const c = await leerCrudo(
            await sharp(RUTA('Leaves.png')).extract({ left: 0, top: 901, width: 615, height: 1147 }).resize(256, 512).png().toBuffer(),
          );
          aPaleta(c, '#5E8A2E', 0.6);
          dilatar(c);
          return { color: await crudoAWebp(c, 88) };
        },
      },
    },
  },
  flores: {
    variantes: [
      [{ kit: 'Flower_3_Group', alto: 0.5 }],
      [{ kit: 'Flower_4_Group', alto: 0.55, rotY: 2 }],
      [{ kit: 'Flower_3_Single', alto: 0.42, rotY: 1 }],
      [{ kit: 'Flower_4_Single', alto: 0.45, rotY: 4 }],
    ],
    materiales: { Leaves: { mat: 'hojas' }, Flowers: { mat: 'hojas', blanco: true } },
    mats: {
      hojas: {
        tipo: 'planta',
        paleta: NEUTRA_PLANTA,
        rugosidad: 0.75,
        atlas: { Leaves: [0, 0, 0.5, 1], Flowers: [0.5, 0, 0.5, 1] },
        textura: async () => {
          const h = await conAlfa('Leaves.png', 512);
          aPaleta(h, '#5F8A30', 0.7);
          const f = await conAlfa('Flowers.png', 512);
          return { color: await atlas([{ img: h, col: 0, fila: 0 }, { img: f, col: 1, fila: 0 }], 2, 1, 512) };
        },
      },
    },
  },
  hierba: {
    variantes: [
      matojo('Grass_Common_Short', 3, 0.5, 0.4, 1),
      matojo('Grass_Common_Tall', 2, 0.62, 0.35, 2),
      [...matojo('Grass_Wispy_Short', 1, 0.5, 0, 3), ...matojo('Grass_Common_Short', 2, 0.45, 0.45, 6)],
      [...matojo('Grass_Wispy_Tall', 1, 0.65, 0, 4), ...matojo('Grass_Common_Short', 2, 0.45, 0.5, 5)],
    ],
    materiales: { Grass: { mat: 'hierba' } },
    mats: { hierba: { tipo: 'planta', paleta: ['#2B4416', '#5A7C26', '#A8BC52'], rugosidad: 0.82 } },
  },
  setas: {
    variantes: [[{ kit: 'Mushroom_Common', alto: 0.3 }], [{ kit: 'Mushroom_Laetiporus', alto: 0.3, rotY: 1.5 }]],
    materiales: { Mushrooms: { mat: 'setas' } },
    mats: { setas: { tipo: 'neutro', paleta: NEUTRA, rugosidad: 0.7, textura: async () => ({ color: await colorOpaco('Mushrooms.png', 512) }) } },
  },
  roca: {
    variantes: [
      [{ kit: 'Rock_Medium_1', alto: 2 }],
      [{ kit: 'Rock_Medium_2', alto: 1.75, rotY: 1.2 }],
      [{ kit: 'Rock_Medium_3', alto: 2.25, rotY: 2.5 }],
    ],
    materiales: { Rocks: { mat: 'roca' } },
    mats: { roca: rocas() },
  },
  'roca-grande': {
    variantes: [
      [
        { kit: 'Rock_Medium_3', alto: 6, ancho: 1.15 },
        { kit: 'Rock_Medium_2', alto: 3.3, pos: [4.2, 1.6], rotY: 1.2, incl: 0.15 },
        { kit: 'Rock_Medium_1', alto: 2, pos: [-3.6, -2.4], rotY: 2.2 },
      ],
      [
        { kit: 'Rock_Medium_1', alto: 6.2, ancho: 1.25, rotY: 0.7 },
        { kit: 'Rock_Medium_3', alto: 3.4, pos: [-4.4, 1.4], rotY: 3.1, incl: -0.12 },
      ],
    ],
    materiales: { Rocks: { mat: 'roca' } },
    mats: { roca: rocas() },
  },
  piedras: {
    variantes: [
      grupo(['Pebble_Round_1', 'Pebble_Round_2', 'Pebble_Round_3'], 11),
      grupo(['Pebble_Square_1', 'Pebble_Square_2', 'Pebble_Square_4'], 12),
      grupo(['Pebble_Round_4', 'Pebble_Round_5', 'Pebble_Square_3', 'Pebble_Square_6'], 13),
      grupo(['Pebble_Square_5', 'Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2', 'Pebble_Round_2'], 14),
    ],
    materiales: { PathRocks: { mat: 'piedras' } },
    mats: {
      piedras: { tipo: 'neutro', paleta: NEUTRA, rugosidad: 0.85, textura: async () => ({ color: await colorOpaco('PathRocks_Diffuse.png', 512, '#77736A', 0.7) }) },
    },
  },
  junco: {
    variantes: [
      [...matojo('Grass_Wispy_Tall', 1, 1.6, 0, 21, 0.5), ...matojo('Grass_Common_Tall', 3, 1.35, 0.4, 22, 0.55)],
      matojo('Grass_Common_Tall', 4, 1.5, 0.4, 23, 0.5),
    ],
    materiales: { Grass: { mat: 'junco' } },
    mats: { junco: { tipo: 'planta', paleta: ['#3E5424', '#6F8A34', '#B9B060'], rugosidad: 0.8 } },
  },
};

/** Generador determinista (mulberry32). */
function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Matojo: `n` copias de una hierba en un círculo de radio `r`, con alturas ±15 %. */
function matojo(kit: string, n: number, alto: number, r: number, semilla: number, ancho = 1): Pieza[] {
  const a = azar(semilla);
  return Array.from({ length: n }, (_, i) => {
    const ang = (i / n) * Math.PI * 2 + a() * 0.8;
    const d = i === 0 ? 0 : r * (0.45 + 0.55 * a());
    return { kit, alto: alto * (0.85 + 0.3 * a()), ancho, pos: [Math.cos(ang) * d, Math.sin(ang) * d] as const, rotY: a() * 6.28, incl: (a() - 0.5) * 0.2 };
  });
}

/** Grupo de guijarros (piedras): escala ×2–2,6 y repartidos en ~0,7 m. */
function grupo(kits: string[], semilla: number): Pieza[] {
  const a = azar(semilla);
  return kits.map((kit, i) => {
    const ang = (i / kits.length) * Math.PI * 2 + a();
    const d = i === 0 ? 0 : 0.36 + 0.3 * a();
    return { kit, escala: 2 + 0.6 * a(), pos: [Math.cos(ang) * d, Math.sin(ang) * d] as const, rotY: a() * 6.28, y: -0.01 };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Montaje de variantes

interface Geo {
  pos: number[];
  nor: number[];
  uv: number[];
  col: number[];
  /** Luminancia del color de vértice del kit (1 si no trae). */
  vc: number[];
  /** Normal original (para la nieve). */
  nOrig: number[];
  blanco: number[];
  idx: number[];
}
const geoVacia = (): Geo => ({ pos: [], nor: [], uv: [], col: [], vc: [], nOrig: [], blanco: [], idx: [] });

async function montarVariante(receta: Receta, piezas: Pieza[]): Promise<Map<string, Geo>> {
  const salida = new Map<string, Geo>();
  for (const pz of piezas) {
    const prims = await leerKit(pz.kit);
    let ymax = 0;
    for (const p of prims) for (let i = 1; i < p.pos.length; i += 3) ymax = Math.max(ymax, p.pos[i]!);
    const s = pz.alto ? pz.alto / ymax : (pz.escala ?? 1);
    const sx = s * (pz.ancho ?? 1);
    const cy = Math.cos(pz.rotY ?? 0), sy = Math.sin(pz.rotY ?? 0);
    const ci = Math.cos(pz.incl ?? 0), si = Math.sin(pz.incl ?? 0);
    const [tx, tz] = pz.pos ?? [0, 0];
    const ty = pz.y ?? 0;
    // Eje del tronco (para engrosar): centro de la corteza cerca del suelo.
    let ax = 0, az = 0;
    if (pz.engrosar) {
      let n = 0;
      for (const p of prims) {
        if (receta.materiales[p.mat]?.mat !== 'corteza') continue;
        for (let i = 0; i < p.pos.length; i += 3)
          if (p.pos[i + 1]! < ymax * 0.06) {
            ax += p.pos[i]!;
            az += p.pos[i + 2]!;
            n++;
          }
      }
      ax /= n || 1;
      az /= n || 1;
    }
    for (const p of prims) {
      const ref = receta.materiales[p.mat];
      if (!ref) throw new Error(`${pz.kit}: material del kit sin asignar ${p.mat}`);
      const def = receta.mats[ref.mat]!;
      let g = salida.get(ref.mat);
      if (!g) salida.set(ref.mat, (g = geoVacia()));
      const base = g.pos.length / 3;
      const rect = def.atlas?.[p.mat];
      const n = p.pos.length / 3;
      for (let i = 0; i < n; i++) {
        let x = p.pos[i * 3]!, y = p.pos[i * 3 + 1]!, z = p.pos[i * 3 + 2]!;
        let nx = p.nor[i * 3]!, ny = p.nor[i * 3 + 1]!, nz = p.nor[i * 3 + 2]!;
        if (pz.engrosar && def.tipo === 'corteza') {
          const h = pz.engrosar.hasta * ymax;
          if (y < h) {
            const f = 1 + pz.engrosar.factor * Math.pow(1 - Math.max(0, y) / h, 1.6);
            x = ax + (x - ax) * f;
            z = az + (z - az) * f;
          }
        }
        x *= sx;
        y *= s;
        z *= sx;
        // Normal con escala no uniforme.
        nx /= pz.ancho ?? 1;
        nz /= pz.ancho ?? 1;
        // Inclinación (X) y giro (Y).
        const y1 = y * ci - z * si, z1 = y * si + z * ci;
        const ny1 = ny * ci - nz * si, nz1 = ny * si + nz * ci;
        const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
        const nx2 = nx * cy + nz1 * sy, nz2 = -nx * sy + nz1 * cy;
        const ln = Math.hypot(nx2, ny1, nz2) || 1;
        g.pos.push(x2 + tx, y1 + ty, z2 + tz);
        g.nor.push(nx2 / ln, ny1 / ln, nz2 / ln);
        g.nOrig.push(nx2 / ln, ny1 / ln, nz2 / ln);
        let u = p.uv[i * 2]!, v = p.uv[i * 2 + 1]!;
        if (rect) {
          u = rect[0] + sat(u) * rect[2];
          v = rect[1] + sat(v) * rect[3];
        }
        g.uv.push(u, v);
        g.vc.push(p.vc ? p.vc[i]! : 1);
        g.blanco.push(ref.blanco ? 1 : 0);
      }
      for (const k of p.idx) g.idx.push(base + k);
    }
  }
  return salida;
}

/** Componentes conexas (cartas de hojas) por índices compartidos. */
function cartas(g: Geo): Int32Array {
  const n = g.pos.length / 3;
  const padre = new Int32Array(n).map((_, i) => i);
  const raiz = (i: number): number => {
    while (padre[i] !== i) {
      padre[i] = padre[padre[i]!]!;
      i = padre[i]!;
    }
    return i;
  };
  for (let t = 0; t < g.idx.length; t += 3) {
    const a = raiz(g.idx[t]!), b = raiz(g.idx[t + 1]!), c = raiz(g.idx[t + 2]!);
    padre[b] = a;
    padre[raiz(c)] = a;
  }
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) out[i] = raiz(i);
  return out;
}

function caja(g: Geo): { min: RGB; max: RGB } {
  const min: RGB = [Infinity, Infinity, Infinity], max: RGB = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.pos.length; i += 3)
    for (let j = 0; j < 3; j++) {
      min[j] = Math.min(min[j]!, g.pos[i + j]!);
      max[j] = Math.max(max[j]!, g.pos[i + j]!);
    }
  return { min, max };
}

function degradado(p: readonly [string, string, string], t: number): RGB {
  const a = hex(p[0]), b = hex(p[1]), c = hex(p[2]);
  return t < 0.5 ? mezclar(a, b, t * 2) : mezclar(b, c, (t - 0.5) * 2);
}

const NIEVE = hex('#F2F5F8');
const NIEVE_SOMBRA = hex('#C2D2E4');

/** Normales suavizadas entre vértices de la misma posición cuyas normales difieren menos de `grados`. */
function suavizarNormales(g: Geo, grados: number): void {
  const umbral = Math.cos((grados * Math.PI) / 180);
  const grupos = new Map<string, number[]>();
  const n = g.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(g.pos[i * 3]! * 1000)},${Math.round(g.pos[i * 3 + 1]! * 1000)},${Math.round(g.pos[i * 3 + 2]! * 1000)}`;
    const l = grupos.get(k);
    if (l) l.push(i);
    else grupos.set(k, [i]);
  }
  const nueva = g.nor.slice();
  for (const l of grupos.values()) {
    for (const i of l) {
      let x = 0, y = 0, z = 0;
      for (const j of l) {
        const d = g.nor[i * 3]! * g.nor[j * 3]! + g.nor[i * 3 + 1]! * g.nor[j * 3 + 1]! + g.nor[i * 3 + 2]! * g.nor[j * 3 + 2]!;
        if (d >= umbral) {
          x += g.nor[j * 3]!;
          y += g.nor[j * 3 + 1]!;
          z += g.nor[j * 3 + 2]!;
        }
      }
      const ln = Math.hypot(x, y, z) || 1;
      nueva[i * 3] = x / ln;
      nueva[i * 3 + 1] = y / ln;
      nueva[i * 3 + 2] = z / ln;
    }
  }
  g.nor = nueva;
}

/** Colores de vértice y normales según el tipo de material. */
function sombrear(g: Geo, def: DefMat, semilla: number): void {
  const n = g.pos.length / 3;
  const { min, max } = caja(g);
  const alto = Math.max(1e-3, max[1] - min[1]);
  const az = azar(semilla);
  g.col = new Array(n * 3);
  if (def.tipo === 'copa') {
    const c: RGB = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const R: RGB = [Math.max(0.2, (max[0] - min[0]) / 2), Math.max(0.2, alto / 2), Math.max(0.2, (max[2] - min[2]) / 2)];
    const carta = cartas(g);
    const jit = new Map<number, [number, number, number]>();
    const ymedia = new Map<number, [number, number]>();
    for (let i = 0; i < n; i++) {
      const k = carta[i]!;
      const m = ymedia.get(k) ?? [0, 0];
      m[0] += g.pos[i * 3 + 1]!;
      m[1]++;
      ymedia.set(k, m);
    }
    for (let i = 0; i < n; i++) {
      const k = carta[i]!;
      let j = jit.get(k);
      if (!j) jit.set(k, (j = [az(), az(), az()]));
      const d: RGB = [(g.pos[i * 3]! - c[0]) / R[0], (g.pos[i * 3 + 1]! - c[1]) / R[1], (g.pos[i * 3 + 2]! - c[2]) / R[2]];
      const o = Math.hypot(...d);
      const t = (g.pos[i * 3 + 1]! - min[1]) / alto;
      const e = sat(0.1 + 0.55 * o + 0.4 * t - 0.1 + (j[0] - 0.5) * 0.22);
      let col = degradado(def.paleta!, e);
      const brillo = 0.9 + 0.18 * j[1];
      col = [col[0] * brillo, col[1] * brillo, col[2] * brillo];
      if (g.blanco[i]) col = [1, 1, 1];
      // Normal: hacia fuera de la copa (elipsoide) con algo de la original y un poco hacia arriba.
      const ld = o || 1;
      let nx = g.nor[i * 3]!, ny = g.nor[i * 3 + 1]!, nz = g.nor[i * 3 + 2]!;
      if (nx * d[0] + ny * d[1] + nz * d[2] < 0) [nx, ny, nz] = [-nx, -ny, -nz];
      // Las de abajo no miran al suelo (la luz del hemisferio de abajo es oscura): «hojas negras».
      const dy = Math.max(d[1] / ld, -0.15);
      const mx = 0.3 * nx + (0.7 * d[0]) / ld, my = 0.3 * Math.max(ny, -0.2) + 0.7 * dy + 0.45, mz = 0.3 * nz + (0.7 * d[2]) / ld;
      const lm = Math.hypot(mx, my, mz) || 1;
      g.nor[i * 3] = mx / lm;
      g.nor[i * 3 + 1] = my / lm;
      g.nor[i * 3 + 2] = mz / lm;
      if (def.nieve) {
        const arriba = Math.abs(g.nOrig[i * 3 + 1]!);
        const ym = ymedia.get(k)!;
        const encima = g.pos[i * 3 + 1]! >= ym[0] / ym[1] ? 1 : 0.55;
        const s = sat((arriba - 0.45) / 0.4) * sat(0.2 + t * 0.9) * encima * (0.55 + 0.4 * j[2]);
        const blanco = mezclar(NIEVE_SOMBRA, NIEVE, sat(o));
        col = mezclar(col, blanco, sat(s * 1.1));
      }
      const lin = aLineal(col);
      g.col[i * 3] = lin[0];
      g.col[i * 3 + 1] = lin[1];
      g.col[i * 3 + 2] = lin[2];
    }
  } else if (def.tipo === 'planta') {
    for (let i = 0; i < n; i++) {
      const t = sat((g.pos[i * 3 + 1]! - min[1]) / alto);
      const e = sat(0.55 * g.vc[i]! + 0.55 * t);
      let col = g.blanco[i] ? hex('#FFFFFF') : degradado(def.paleta!, e);
      if (!g.blanco[i]) {
        const b = 0.92 + 0.12 * az();
        col = [col[0] * b, col[1] * b, col[2] * b];
      }
      let nx = g.nor[i * 3]!, ny = g.nor[i * 3 + 1]!, nz = g.nor[i * 3 + 2]!;
      if (ny < 0) [nx, ny, nz] = [-nx, -ny, -nz];
      const mx = nx * 0.3, my = ny * 0.3 + 0.7, mz = nz * 0.3;
      const lm = Math.hypot(mx, my, mz);
      g.nor[i * 3] = mx / lm;
      g.nor[i * 3 + 1] = my / lm;
      g.nor[i * 3 + 2] = mz / lm;
      const lin = aLineal(col);
      g.col.splice(i * 3, 3, lin[0], lin[1], lin[2]);
    }
  } else if (def.tipo === 'corteza') {
    for (let i = 0; i < n; i++) {
      const ao = 0.42 + 0.58 * g.vc[i]!;
      // Contacto con el suelo: el pie del tronco algo más oscuro.
      const pie = 0.75 + 0.25 * suave(0, 0.8, g.pos[i * 3 + 1]!);
      const v = aLineal([ao * pie, ao * pie, ao * pie])[0];
      g.col[i * 3] = v;
      g.col[i * 3 + 1] = v;
      g.col[i * 3 + 2] = v;
    }
  } else {
    for (let i = 0; i < n; i++) {
      const f = 0.62 + 0.38 * suave(min[1], min[1] + Math.max(0.05, alto * 0.35), g.pos[i * 3 + 1]!);
      const v = aLineal([f, f, f])[0];
      g.col[i * 3] = v;
      g.col[i * 3 + 1] = v;
      g.col[i * 3 + 2] = v;
    }
  }
}

/** Duplica los triángulos con el orden invertido (doble cara con la misma normal). */
function dobleCara(idx: number[]): number[] {
  const out = idx.slice();
  for (let t = 0; t < idx.length; t += 3) out.push(idx[t]!, idx[t + 2]!, idx[t + 1]!);
  return out;
}

/** LOD de una malla opaca: simplificación de meshoptimizer al ~25 %. */
function lodOpaco(g: Geo): Geo {
  const objetivo = Math.max(36, Math.floor((g.idx.length * 0.25) / 3) * 3);
  const pos = new Float32Array(g.pos);
  let [ind] = MeshoptSimplifier.simplify(Uint32Array.from(g.idx), pos, 3, objetivo, 0.04, ['Permissive']);
  if (ind.length > objetivo * 1.5) [ind] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(g.idx), pos, 3, null, objetivo, 0.08);
  return { ...g, idx: Array.from(ind) };
}

/** LOD de hojas: se queda ~38 % de las cartas, agrandadas para conservar el volumen. */
function lodCartas(g: Geo, semilla: number, quedan = 0.38): Geo {
  const carta = cartas(g);
  const az = azar(semilla);
  const quedar = new Map<number, boolean>();
  const centro = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < carta.length; i++) {
    const k = carta[i]!;
    if (!quedar.has(k)) quedar.set(k, az() < quedan);
    const c = centro.get(k) ?? [0, 0, 0, 0];
    c[0] += g.pos[i * 3]!;
    c[1] += g.pos[i * 3 + 1]!;
    c[2] += g.pos[i * 3 + 2]!;
    c[3]++;
    centro.set(k, c);
  }
  const esc = 1 / Math.sqrt(quedan) * 0.85;
  const pos = g.pos.slice();
  for (let i = 0; i < carta.length; i++) {
    const c = centro.get(carta[i]!)!;
    for (let j = 0; j < 3; j++) pos[i * 3 + j] = c[j]! / c[3] + (g.pos[i * 3 + j]! - c[j]! / c[3]) * esc;
  }
  const idx: number[] = [];
  for (let t = 0; t < g.idx.length; t += 3) if (quedar.get(carta[g.idx[t]!]!)) idx.push(g.idx[t]!, g.idx[t + 1]!, g.idx[t + 2]!);
  return { ...g, pos, idx };
}

// ---------------------------------------------------------------------------------------------------------------
// Impostor: dos vistas ortográficas del v0 renderizadas con three en Chromium (Playwright), en un atlas 2 × 1.

interface DatosImpostor {
  prims: { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[]; tex: string | null; alfa: boolean }[];
  cx: number;
  cz: number;
  ancho: number;
  y0: number;
  y1: number;
  px: [number, number];
}

const HTML_IMPOSTOR = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"http://impostor.local/three.module.js"}}</script>
<script type="module">
import * as THREE from 'three';
window.renderizar = async (d) => {
  const [W, H] = d.px;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NoToneMapping;
  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight(0xffffff, 0x9a9488, 2.4));
  const luz = new THREE.DirectionalLight(0xffffff, 0.5);
  luz.position.set(0.3, 1, 0.4);
  escena.add(luz);
  const cargar = (url) => new Promise((ok) => new THREE.TextureLoader().load(url, (t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }));
  for (const p of d.prims) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
    g.setIndex(p.idx);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaTest: p.alfa ? 0.45 : 0, side: THREE.FrontSide });
    if (p.tex) m.map = await cargar(p.tex);
    escena.add(new THREE.Mesh(g, m));
  }
  const media = d.ancho / 2;
  const cam = new THREE.OrthographicCamera(-media, media, d.y1, d.y0, 0.1, 1000);
  const salida = [];
  for (const vista of ['frente', 'lado']) {
    if (vista === 'frente') { cam.position.set(d.cx, 0, 500); cam.lookAt(d.cx, 0, 0); }
    else { cam.position.set(500, 0, d.cz); cam.lookAt(0, 0, d.cz); }
    cam.updateProjectionMatrix();
    r.render(escena, cam);
    salida.push(r.domElement.toDataURL('image/png'));
  }
  r.dispose();
  return salida;
};
window.listo = true;
</script></body></html>`;

type Navegador = { renderizar(d: DatosImpostor): Promise<[Buffer, Buffer]>; cerrar(): Promise<void> };

async function abrirNavegador(): Promise<Navegador> {
  const { chromium } = await import('playwright');
  const nav = await chromium.launch();
  const pagina = await nav.newPage();
  await pagina.route('http://impostor.local/**', async (ruta) => {
    const url = new URL(ruta.request().url());
    if (url.pathname === '/index.html') return ruta.fulfill({ body: HTML_IMPOSTOR, contentType: 'text/html' });
    const f = join('node_modules/three/build', url.pathname.slice(1));
    if (!existsSync(f)) return ruta.fulfill({ status: 404 });
    return ruta.fulfill({ body: readFileSync(f), contentType: 'text/javascript' });
  });
  pagina.on('console', (m) => {
    if (m.type() === 'error') console.error('  [impostor]', m.text());
  });
  await pagina.goto('http://impostor.local/index.html');
  await pagina.waitForFunction(() => (window as unknown as { listo?: boolean }).listo === true);
  return {
    async renderizar(d) {
      const urls = await pagina.evaluate(
        (datos) => (window as unknown as { renderizar(x: unknown): Promise<string[]> }).renderizar(datos),
        d as unknown as Record<string, unknown>,
      );
      return urls.map((u) => Buffer.from(u.split(',')[1]!, 'base64')) as [Buffer, Buffer];
    },
    cerrar: () => nav.close(),
  };
}

async function impostor(
  nav: Navegador,
  v0: Map<string, Geo>,
  recetas: Receta,
  texturas: Map<string, { color: Buffer; normal?: Buffer }>,
): Promise<{ atlas: Buffer; cx: number; cz: number; ancho: number; y0: number; y1: number }> {
  let min: RGB = [Infinity, Infinity, Infinity], max: RGB = [-Infinity, -Infinity, -Infinity];
  for (const g of v0.values()) {
    const c = caja(g);
    min = [Math.min(min[0], c.min[0]), Math.min(min[1], c.min[1]), Math.min(min[2], c.min[2])];
    max = [Math.max(max[0], c.max[0]), Math.max(max[1], c.max[1]), Math.max(max[2], c.max[2])];
  }
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  // Margen transparente alrededor: con RepeatWrapping el borde de arriba no muestrea el pie del tronco.
  const ancho = Math.max(max[0] - min[0], max[2] - min[2]) * 1.08;
  const margen = (max[1] - Math.max(0, min[1])) * 0.04;
  const y0 = Math.max(0, min[1]) - margen, y1 = max[1] + margen;
  const alto = y1 - y0;
  // Celda de 512 px en el lado mayor; se renderiza al doble y se reduce (bordes suaves para el alphaTest).
  const H = alto >= ancho ? 512 : Math.max(128, Math.round((512 * alto) / ancho / 4) * 4);
  const W = alto >= ancho ? Math.max(128, Math.round((512 * ancho) / alto / 4) * 4) : 512;
  const prims: DatosImpostor['prims'] = [];
  for (const [clave, g] of v0) {
    const def = recetas.mats[clave]!;
    const t = texturas.get(clave);
    prims.push({
      pos: g.pos,
      nor: g.nor,
      uv: g.uv,
      col: g.col,
      idx: def.tipo === 'copa' || def.tipo === 'planta' ? dobleCara(g.idx) : g.idx,
      tex: t ? `data:image/webp;base64,${t.color.toString('base64')}` : null,
      alfa: def.tipo === 'copa' || def.tipo === 'planta',
    });
  }
  const [frente, lado] = await nav.renderizar({ prims, cx, cz, ancho, y0, y1, px: [W * 2, H * 2] });
  const red = async (b: Buffer): Promise<Buffer> => sharp(b).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
  const png = await sharp({ create: { width: W * 2, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: await red(frente), left: 0, top: 0 },
      { input: await red(lado), left: W, top: 0 },
    ])
    .png()
    .toBuffer();
  const c = await leerCrudo(png);
  dilatar(c, 100, 16);
  return { atlas: await crudoAWebp(c, 85), cx, cz, ancho, y0, y1 };
}

// ---------------------------------------------------------------------------------------------------------------
// Documento

interface Resumen {
  id: string;
  variantes: number[];
  lod: number[];
  impostor: number;
  materiales: number;
  kb: number;
  tronco: string;
}

async function especie(id: IdEspecie, nav: Navegador | null): Promise<Resumen> {
  const cat = NATURALEZA[id];
  const receta = RECETAS[id];
  if (receta.variantes.length !== cat.variantes) throw new Error(`${id}: ${receta.variantes.length} variantes ≠ catálogo ${cat.variantes}`);
  const doc = new Document();
  const buf = doc.createBuffer();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const escena = doc.createScene(id).setExtras({ especie: id, alto: cat.alto, tronco: cat.tronco, variantes: cat.variantes, lod: cat.lod });
  doc.getRoot().setDefaultScene(escena);

  // Materiales (uno por clave, compartidos por variantes y LOD).
  const texturas = new Map<string, { color: Buffer; normal?: Buffer }>();
  const mats = new Map<string, Material>();
  const tex = (nombre: string, img: Buffer): Texture => doc.createTexture(nombre).setImage(img).setMimeType('image/webp').setURI(`${nombre}.webp`);
  for (const [clave, def] of Object.entries(receta.mats)) {
    const t = def.textura ? await def.textura() : undefined;
    if (t) texturas.set(clave, t);
    const m = doc
      .createMaterial(`${id}_${clave}`)
      .setBaseColorFactor([1, 1, 1, 1])
      .setMetallicFactor(0)
      .setRoughnessFactor(def.rugosidad)
      .setDoubleSided(false);
    if (t) m.setBaseColorTexture(tex(`${id}_${clave}`, t.color));
    if (t?.normal) m.setNormalTexture(tex(`${id}_${clave}_normal`, t.normal));
    if (t && (def.tipo === 'copa' || def.tipo === 'planta')) m.setAlphaMode('MASK').setAlphaCutoff(0.45);
    m.setExtras({ tipo: def.tipo, dobleCara: def.tipo === 'copa' || def.tipo === 'planta' ? 'geometría duplicada' : false });
    mats.set(clave, m);
  }

  const crearPrim = (g: Geo, clave: string, doble: boolean): Primitive => {
    const n = g.pos.length / 3;
    const idx = doble ? dobleCara(g.idx) : g.idx;
    const p = doc.createPrimitive().setMaterial(mats.get(clave)!);
    p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.pos)).setBuffer(buf));
    p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.nor)).setBuffer(buf));
    p.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(g.uv)).setBuffer(buf));
    p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.col)).setBuffer(buf));
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)).setBuffer(buf));
    return p;
  };
  const esDoble = (clave: string): boolean => {
    const t = receta.mats[clave]!.tipo;
    return t === 'copa' || t === 'planta';
  };

  const tri: number[] = [], triLod: number[] = [];
  let v0: Map<string, Geo> | null = null;
  const lods: { nombre: string; partes: [string, Geo][] }[] = [];
  let tronco = '';
  for (let vi = 0; vi < receta.variantes.length; vi++) {
    const partes = await montarVariante(receta, receta.variantes[vi]!);
    for (const [clave, g] of partes) {
      const def = receta.mats[clave]!;
      if (def.suavizar) suavizarNormales(g, def.suavizar);
      sombrear(g, def, vi * 97 + id.length);
    }
    if (vi === 0) v0 = partes;
    const malla = doc.createMesh(`v${vi}`);
    let t = 0;
    for (const [clave, g] of partes) {
      malla.addPrimitive(crearPrim(g, clave, esDoble(clave)));
      t += ((esDoble(clave) ? 2 : 1) * g.idx.length) / 3;
    }
    tri.push(t);
    escena.addChild(doc.createNode(`v${vi}`).setMesh(malla).setExtras({ triangulos: t }));
    // Radio del tronco medido a 1 m (para comprobar `tronco` del catálogo).
    const cort = partes.get('corteza');
    if (cort && vi === 0) {
      // Eje = centro de los vértices a esa altura; radio = percentil 85 de la distancia al eje.
      const sel: number[] = [];
      for (let i = 0; i < cort.pos.length; i += 3) if (Math.abs(cort.pos[i + 1]! - 1) < 0.25) sel.push(i);
      let ex = 0, ez = 0;
      for (const i of sel) {
        ex += cort.pos[i]! / sel.length;
        ez += cort.pos[i + 2]! / sel.length;
      }
      const d = sel.map((i) => Math.hypot(cort.pos[i]! - ex, cort.pos[i + 2]! - ez)).sort((x, y) => x - y);
      tronco = (d[Math.floor(d.length * 0.85)] ?? 0).toFixed(2);
    }
    if (cat.lod) {
      const pl: [string, Geo][] = [];
      for (const [clave, g] of partes) pl.push([clave, esDoble(clave) ? lodCartas(g, vi * 31 + 7) : lodOpaco(g)]);
      lods.push({ nombre: `v${vi}_lod`, partes: pl });
    }
  }
  for (const l of lods) {
    const malla = doc.createMesh(l.nombre);
    let t = 0;
    for (const [clave, g] of l.partes) {
      malla.addPrimitive(crearPrim(g, clave, esDoble(clave)));
      t += ((esDoble(clave) ? 2 : 1) * g.idx.length) / 3;
    }
    triLod.push(t);
    escena.addChild(doc.createNode(l.nombre).setMesh(malla).setExtras({ triangulos: t }));
  }

  let triImp = 0;
  if (cat.lod && nav && v0) {
    const imp = await impostor(nav, v0, receta, texturas);
    const m = doc
      .createMaterial(`${id}_impostor`)
      .setBaseColorTexture(tex(`${id}_impostor`, imp.atlas))
      .setMetallicFactor(0)
      .setRoughnessFactor(0.9)
      .setAlphaMode('MASK')
      .setAlphaCutoff(0.5)
      .setDoubleSided(false)
      .setExtras({ tipo: 'impostor', dobleCara: 'geometría duplicada' });
    // Sin repetición: el borde de arriba no debe muestrear la fila de abajo (pie del tronco o base de la roca).
    m.getBaseColorTextureInfo()!.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE!).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE!);
    // Dos planos en cruz (frente en XY, lado en ZY), cada uno con su cara trasera; normales casi hacia arriba para
    // que la luz no cambie al girar la cámara.
    const h = imp.ancho / 2;
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const plano = (esq: [number, number, number][], uvs: [number, number][], n: RGB): void => {
      for (const s of [1, -1]) {
        const b = pos.length / 3;
        for (let i = 0; i < 4; i++) {
          pos.push(...esq[i]!);
          const nx = n[0] * s * 0.25, ny = 0.9, nz = n[2] * s * 0.25;
          const l = Math.hypot(nx, ny, nz);
          nor.push(nx / l, ny / l, nz / l);
          uv.push(...uvs[i]!);
          col.push(1, 1, 1);
        }
        if (s === 1) idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        else idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      }
    };
    const { cx, cz, y0, y1 } = imp;
    plano([[cx - h, y0, 0], [cx + h, y0, 0], [cx + h, y1, 0], [cx - h, y1, 0]], [[0, 1], [0.5, 1], [0.5, 0], [0, 0]], [0, 0, 1]);
    plano([[0, y0, cz + h], [0, y0, cz - h], [0, y1, cz - h], [0, y1, cz + h]], [[0.5, 1], [1, 1], [1, 0], [0.5, 0]], [1, 0, 0]);
    const p = doc.createPrimitive().setMaterial(m);
    p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf));
    p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buf));
    p.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf));
    p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(col)).setBuffer(buf));
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(idx)).setBuffer(buf));
    triImp = idx.length / 3;
    escena.addChild(doc.createNode('impostor').setMesh(doc.createMesh('impostor').addPrimitive(p)).setExtras({ triangulos: triImp }));
  }

  // Sin `meshopt()`: cuantiza también POSITION y mete escala y traslación en el nodo. Aquí solo se cuantizan normales
  // y colores; las posiciones quedan en float (con el filtro de meshopt) y los nodos sin transformación.
  await doc.transform(
    prune({ keepLeaves: true, keepAttributes: true }),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ pattern: /^(NORMAL|COLOR_0)$/, quantizeNormal: 10, quantizeColor: 8 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const bytes = await escribirGlb(doc as Doc, join(SALIDA, `${cat.archivo}.glb`));
  return { id, variantes: tri, lod: triLod, impostor: triImp, materiales: mats.size + (triImp ? 1 : 0), kb: bytes / 1024, tronco };
}

// ---------------------------------------------------------------------------------------------------------------
// Suelos (AmbientCG, CC0)

/** Fuente y tono de cada suelo. Paleta: pradera templada verde cálida, nieve azulada, ceniza gris… */
export const FUENTES_SUELO: Record<IdSuelo, { asset: string; tono: string; retener: number; contraste: number; metros: number }> = {
  hierba: { asset: 'Grass004', tono: '#58702F', retener: 0.3, contraste: 1.0, metros: 4 },
  tierra: { asset: 'Ground103', tono: '#5E4B3A', retener: 0.35, contraste: 1.05, metros: 4 },
  camino: { asset: 'Ground079S', tono: '#8C7656', retener: 0.45, contraste: 1.1, metros: 3 },
  adoquin: { asset: 'PavingStones070', tono: '#968C7A', retener: 0.45, contraste: 1.1, metros: 3 },
  roca: { asset: 'Rock030', tono: '#6E6A62', retener: 0.4, contraste: 1.05, metros: 6 },
  nieve: { asset: 'Snow006', tono: '#E3EAF3', retener: 0.4, contraste: 1.3, metros: 6 },
  ceniza: { asset: 'Ground110', tono: '#4E4A47', retener: 0.25, contraste: 1.0, metros: 4 },
  arena: { asset: 'Ground093C', tono: '#C8B28A', retener: 0.4, contraste: 1.15, metros: 4 },
  musgo: { asset: 'Ground037', tono: '#4A6230', retener: 0.4, contraste: 1.0, metros: 4 },
};

function descargarAcg(asset: string): string {
  const dir = join(CRUDO_ACG, asset);
  const color = join(dir, `${asset}_1K-JPG_Color.jpg`);
  if (existsSync(color)) return dir;
  mkdirSync(dir, { recursive: true });
  const zip = join(CRUDO_ACG, `${asset}_1K-JPG.zip`);
  console.log(`  descargando ${asset} de AmbientCG…`);
  execFileSync('curl', ['-sSfL', '--retry', '3', '-o', zip, `https://ambientcg.com/get?file=${asset}_1K-JPG.zip`], { stdio: 'inherit' });
  execFileSync('unzip', ['-o', '-q', zip, '-d', dir], { stdio: 'inherit' });
  rmSync(zip);
  return dir;
}

/**
 * Quita la variación de gran escala (manchas de varios metros) dividiendo por una versión muy desenfocada y en
 * mosaico: al repetir la textura cientos de veces, esas manchas son las que dibujan bandas y cuadrícula a lo lejos.
 */
async function aplanarGrande(c: Crudo, fuerza = 0.8): Promise<void> {
  const { w, h } = c;
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let j = 0; j < 3; j++) rgb[i * 3 + j] = c.data[i * 4 + j]!;
  // Desenfoque sobre un mosaico 3 × 3 para que el borde también sea periódico.
  const capas = [];
  const base = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) capas.push({ input: base, left: x * w, top: y * h });
  const borrosa = await sharp({ create: { width: w * 3, height: h * 3, channels: 3, background: '#000' } })
    .composite(capas)
    .png()
    .toBuffer()
    .then((b) => sharp(b).removeAlpha().blur(w / 10).extract({ left: w, top: h, width: w, height: h }).raw().toBuffer());
  const medio = [0, 0, 0];
  for (let i = 0; i < w * h; i++) for (let j = 0; j < 3; j++) medio[j]! += borrosa[i * 3 + j]! / (w * h);
  for (let i = 0; i < w * h; i++)
    for (let j = 0; j < 3; j++) {
      const k = medio[j]! / Math.max(4, borrosa[i * 3 + j]!);
      c.data[i * 4 + j] = Math.min(255, c.data[i * 4 + j]! * (1 + (k - 1) * fuerza));
    }
}

/** Mosaico 3 × 3 → reducido → centro: la textura reducida sigue sin costuras. */
async function reducirMosaico(ruta: string, lado: number): Promise<Buffer> {
  const img = sharp(ruta).removeAlpha();
  const { width = 1024, height = 1024 } = await img.metadata();
  const base = await img.png().toBuffer();
  const capas = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) capas.push({ input: base, left: x * width, top: y * height });
  const grande = await sharp({ create: { width: width * 3, height: height * 3, channels: 3, background: '#000' } }).composite(capas).png().toBuffer();
  return sharp(grande)
    .resize(lado * 3, lado * 3, { kernel: 'lanczos3' })
    .extract({ left: lado, top: lado, width: lado, height: lado })
    .png()
    .toBuffer();
}

async function suelos(): Promise<{ id: string; asset: string; kb: number }[]> {
  mkdirSync(SALIDA_SUELO, { recursive: true });
  const out = [];
  for (const id of SUELOS) {
    const f = FUENTES_SUELO[id];
    const dir = descargarAcg(f.asset);
    const color = await leerCrudo(await reducirMosaico(join(dir, `${f.asset}_1K-JPG_Color.jpg`), 512));
    await aplanarGrande(color);
    aPaleta(color, f.tono, f.retener, f.contraste, 0);
    for (let i = 0; i < color.w * color.h; i++) color.data[i * 4 + 3] = 255;
    const rc = join(SALIDA_SUELO, `${id}_color.webp`);
    writeFileSync(rc, await crudoAWebp(color, 85, false));
    const rn = join(SALIDA_SUELO, `${id}_normal.webp`);
    writeFileSync(rn, await sharp(await reducirMosaico(join(dir, `${f.asset}_1K-JPG_NormalGL.jpg`), 512)).webp({ quality: 85 }).toBuffer());
    out.push({ id, asset: f.asset, kb: (statSync(rc).size + statSync(rn).size) / 1024 });
  }
  // Fuente, licencia y metros por repetición recomendados, para quien pinte el terreno.
  const meta = Object.fromEntries(
    SUELOS.map((id) => [id, { fuente: `https://ambientcg.com/a/${FUENTES_SUELO[id].asset}`, licencia: 'CC0 1.0', metros: FUENTES_SUELO[id].metros }]),
  );
  writeFileSync(join(SALIDA_SUELO, 'suelos.json'), `${JSON.stringify(meta, null, 2)}\n`);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------

async function principal(): Promise<void> {
  const args = process.argv.slice(2);
  const todas = Object.keys(NATURALEZA) as IdEspecie[];
  const soloSuelos = args.includes('suelos');
  const ids = args.filter((a) => a !== 'suelos' && a !== 'modelos') as IdEspecie[];
  for (const id of ids) if (!(id in NATURALEZA)) throw new Error(`Especie desconocida: ${id}`);
  const hacerModelos = !soloSuelos || args.includes('modelos') || ids.length > 0;
  const hacerSuelos = soloSuelos || args.length === 0;
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  mkdirSync(SALIDA, { recursive: true });
  const lineas: string[] = [];
  if (hacerModelos) {
    const lista = ids.length ? ids : todas;
    const nav = lista.some((i) => NATURALEZA[i].lod) ? await abrirNavegador() : null;
    try {
      for (const id of lista) {
        const r = await especie(id, nav);
        const l = `${r.id.padEnd(13)} ${r.kb.toFixed(0).padStart(5)} KB · mat ${r.materiales} · tri ${r.variantes.join('/')}${r.lod.length ? ` · lod ${r.lod.join('/')}` : ''}${r.impostor ? ` · impostor ${r.impostor}` : ''}${r.tronco ? ` · tronco a 1 m r=${r.tronco}` : ''}`;
        console.log(l);
        lineas.push(l);
      }
    } finally {
      await nav?.cerrar();
    }
  }
  if (hacerSuelos) {
    for (const s of await suelos()) {
      const l = `suelo ${s.id.padEnd(8)} ${s.kb.toFixed(0).padStart(4)} KB (AmbientCG ${s.asset}, CC0)`;
      console.log(l);
      lineas.push(l);
    }
  }
  const total = (pesoCarpeta(SALIDA) / 1048576).toFixed(2);
  const totalSuelo = existsSync(SALIDA_SUELO) ? (pesoCarpeta(SALIDA_SUELO) / 1048576).toFixed(2) : '0';
  console.log(`Total naturaleza: ${total} MB · suelos: ${totalSuelo} MB`);
  if (!args.length) writeFileSync(join(SALIDA, 'TAMANOS.txt'), `${lineas.join('\n')}\nTotal naturaleza: ${total} MB · suelos: ${totalSuelo} MB\n`);
}

principal().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});

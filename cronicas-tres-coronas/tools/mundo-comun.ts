// Utilidades compartidas por las tuberías del mundo (entrega 2): E/S de glTF con meshopt, imágenes WebP con sharp,
// dilatación de color bajo el alfa (evita bordes negros con mipmaps), conversión de color y medición de mallas.
// Lo escribe y mantiene la tubería de naturaleza (`tools/mundo-naturaleza.ts`); las demás tuberías pueden importarlo.
import { NodeIO, type Document, type Mesh } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

export type RGB = [number, number, number];

/** «#RRGGBB» → [r, g, b] en 0..1 (sRGB). */
export function hex(c: string): RGB {
  const n = parseInt(c.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** sRGB (0..1) → lineal (los colores de vértice de glTF son lineales). */
export function aLineal(c: RGB): RGB {
  const f = (x: number): number => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return [f(c[0]), f(c[1]), f(c[2])];
}

export function mezclar(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const suave = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Imagen RGBA en crudo. */
export interface Crudo {
  data: Buffer;
  w: number;
  h: number;
}

export async function leerCrudo(fuente: string | Buffer, w?: number, h?: number): Promise<Crudo> {
  let img = sharp(fuente).ensureAlpha();
  if (w) img = img.resize(w, h ?? w, { fit: 'fill', kernel: 'lanczos3' });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

export function crudoAPng(c: Crudo): Promise<Buffer> {
  return sharp(c.data, { raw: { width: c.w, height: c.h, channels: 4 } }).png().toBuffer();
}

export function crudoAWebp(c: Crudo, calidad = 86, conAlfa = true): Promise<Buffer> {
  let img = sharp(c.data, { raw: { width: c.w, height: c.h, channels: 4 } });
  if (!conAlfa) img = img.removeAlpha();
  return img.webp({ quality: calidad, alphaQuality: 90, effort: 5 }).toBuffer();
}

/**
 * Rellena el color de los píxeles transparentes con el de sus vecinos opacos (varias pasadas) y el resto con el color
 * medio. Sin esto, los mipmaps mezclan el negro/gris de debajo del alfa y las hojas salen con borde oscuro.
 */
export function dilatar(c: Crudo, umbral = 128, pasadas = 12): void {
  const { data, w, h } = c;
  const lleno = new Uint8Array(w * h);
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3]! >= umbral) {
      lleno[i] = 1;
      sr += data[i * 4]!;
      sg += data[i * 4 + 1]!;
      sb += data[i * 4 + 2]!;
      n++;
    }
  }
  const medio = n ? [sr / n, sg / n, sb / n] : [128, 128, 128];
  for (let p = 0; p < pasadas; p++) {
    const nuevos: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (lleno[i]) continue;
        let r = 0, g = 0, b = 0, k = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = (x + dx + w) % w;
            const yy = (y + dy + h) % h;
            const j = yy * w + xx;
            if (lleno[j] === 1) {
              r += data[j * 4]!;
              g += data[j * 4 + 1]!;
              b += data[j * 4 + 2]!;
              k++;
            }
          }
        if (k) {
          data[i * 4] = r / k;
          data[i * 4 + 1] = g / k;
          data[i * 4 + 2] = b / k;
          nuevos.push(i);
        }
      }
    if (!nuevos.length) break;
    for (const i of nuevos) lleno[i] = 1;
  }
  for (let i = 0; i < w * h; i++)
    if (!lleno[i]) {
      data[i * 4] = medio[0]!;
      data[i * 4 + 1] = medio[1]!;
      data[i * 4 + 2] = medio[2]!;
    }
}

/** Triángulos de una malla (suma de primitivas). */
export function triangulosMalla(m: Mesh): number {
  let t = 0;
  for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? 0) / 3;
  return t | 0;
}

/** Peso de una carpeta (bytes, sin recursión). */
export function pesoCarpeta(dir: string): number {
  let s = 0;
  for (const f of readdirSync(dir)) s += statSync(join(dir, f)).size;
  return s;
}

export async function escribirGlb(doc: Document, ruta: string): Promise<number> {
  await io.write(ruta, doc);
  return statSync(ruta).size;
}

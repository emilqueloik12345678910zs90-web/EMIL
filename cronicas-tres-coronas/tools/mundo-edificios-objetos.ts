/**
 * Muralla (MURALLA) y objetos sueltos (OBJETOS) de src/core/catalogo-mundo.ts. Los objetos que trae el Fantasy
 * Props MegaKit o el Medieval Village MegaKit se colocan tal cual (escalados si hace falta); el resto se genera por
 * código con las texturas del kit y UV en metros.
 *
 * Anclas (nodos vacíos dentro del .glb, para `pueblos`, `luz` y `clima`): `luz` (llama, farol, mano de la
 * estatua), `humo` (chimeneas, hoguera), `estandarte` (mástiles de torre y puerta), `eje` (rueda del molino).
 */
import type { IdObjeto, MURALLA } from '../src/core/catalogo-mundo';
import { Rng } from '../src/core/rng';
import { BANDA, type Constructor, type Color, type V3 } from './mundo-edificios-geo';
import { K } from './mundo-edificios-piezas';
import { estatuaSantaLumen } from './mundo-edificios-estatua';

type Receta = (c: Constructor) => void | Promise<void>;

/** Las piedras de la muralla ya usan la textura `Caliza` (caliza clara #CFC4AE); el tinte queda neutro. */
export const CALIZA: Color = [1, 1, 1];
export const HIERRO: Color = [0.35, 0.35, 0.38];
const GASTADA: Color = [0.85, 0.83, 0.78];

/** Losa vertical con remate semicircular (hitos, lápidas): ancho en X, grueso en Z, base en `b`. */
export function losa(c: Constructor, mat: string, b: V3, ancho: number, recto: number, grueso: number, op: { banda?: readonly [number, number]; tinte?: Color } = {}): void {
  const r = ancho / 2;
  const n = 8;
  const perfil: [number, number][] = [[r, 0], [r, recto]];
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    perfil.push([Math.cos(a) * r, recto + Math.sin(a) * r]);
  }
  perfil.push([-r, recto], [-r, 0]);
  const g = grueso / 2;
  const P = (x: number, y: number, z: number): V3 => [b[0] + x, b[1] + y, b[2] + z];
  c.poligono(mat, perfil.map(([x, y]) => P(x, y, g)), { ...op, dens: 0.5 });
  c.poligono(mat, perfil.map(([x, y]) => P(x, y, -g)).reverse(), { ...op, dens: 0.5 });
  for (let i = 0; i < perfil.length - 1; i++) {
    const [x0, y0] = perfil[i]!, [x1, y1] = perfil[i + 1]!;
    c.poligono(mat, [P(x0, y0, g), P(x0, y0, -g), P(x1, y1, -g), P(x1, y1, g)], op);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Muralla

/**
 * Tramo de 1 m a lo largo de +X (x ∈ [−0,5, 0,5]); exterior hacia +Z. Cuerpo hasta 6,8 m, paseo de ronda a 6,8 m,
 * parapeto con una almena por metro. Al repetirlo cada metro no hay costuras (UV horizontal: 1 repetición por metro).
 */
function tramo(c: Constructor): void {
  const d = 1;
  c.caja('Caliza', [0, 0, 0], [1, 6.8, 3], { dens: d, tinte: CALIZA, sin: ['x+', 'x-', 'abajo', 'arriba'] });
  // Zarpa (base ataludada) por fuera.
  c.poligono('Caliza', [[-0.5, 0, 1.75], [0.5, 0, 1.75], [0.5, 1.6, 1.5], [-0.5, 1.6, 1.5]], { dens: d, tinte: CALIZA });
  // Cornisa bajo el parapeto.
  c.caja('RockTrim', [0, 6.5, 1.55], [1, 0.3, 0.25], { banda: BANDA.piedraBloques, tinte: CALIZA, sin: ['x+', 'x-'] });
  // Parapeto exterior y almena.
  c.caja('Caliza', [0, 6.8, 1.25], [1, 0.6, 0.5], { dens: d, tinte: CALIZA, sin: ['x+', 'x-', 'abajo'] });
  c.caja('Caliza', [0.25, 7.4, 1.25], [0.5, 0.6, 0.5], { dens: d, tinte: CALIZA, sin: ['abajo'] });
  // Pretil interior bajo.
  c.caja('Caliza', [0, 6.8, -1.35], [1, 0.4, 0.3], { dens: d, tinte: CALIZA, sin: ['x+', 'x-', 'abajo'] });
  // Suelo del paseo de ronda.
  c.poligono('Brick', [[-0.5, 6.8, 1.0], [0.5, 6.8, 1.0], [0.5, 6.8, -1.2], [-0.5, 6.8, -1.2]], { dens: 1 });
}

function almenasCirculo(c: Constructor, r: number, y: number, n: number, grueso = 0.6, alto = 0.9): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    c.en([Math.sin(a) * (r - grueso / 2), y, Math.cos(a) * (r - grueso / 2)], (a * 180) / Math.PI, () => {
      c.caja('Caliza', [0, 0, 0], [((Math.PI * 2 * r) / n) * 0.5, alto, grueso], { tinte: CALIZA, sin: ['abajo'] });
    });
  }
}

/** Torre redonda: ∅ 8 m, 12 m con almenas, terraza transitable a 11 m. */
function torre(c: Constructor): void {
  c.cilindro('Caliza', [0, 0, 0], 4.25, 1.2, 24, { r2: 4, tapa: false, tinte: CALIZA, dens: 0.47 });
  c.cilindro('Caliza', [0, 1.2, 0], 4, 9.0, 24, { tapa: false, tinte: CALIZA, dens: 0.47 });
  // Cornisa volada.
  c.revolucion('RockTrim', [0, 10.2, 0], [[4, 0], [4.35, 0.35], [4.35, 0.6]], 24, { banda: BANDA.piedraBloques, tinte: CALIZA });
  c.cilindro('Caliza', [0, 10.8, 0], 4.35, 0.5, 24, { tapa: false, tinte: CALIZA });
  c.cilindro('Brick', [0, 10.8, 0], 3.75, 0.5, 24, { tapa: true, tinte: CALIZA, dens: 0.5 });
  almenasCirculo(c, 4.35, 11.3, 16, 0.6, 0.75);
  // Saeteras: rendijas oscuras.
  for (const [a, y] of [[0, 4], [Math.PI / 2, 6.5], [Math.PI, 4], [-Math.PI / 2, 6.5], [Math.PI / 4, 8.3], [-Math.PI * 0.75, 8.3]] as const)
    c.en([Math.sin(a) * 4.0, y, Math.cos(a) * 4.0], (a * 180) / Math.PI, () => c.caja('Ventana', [0, 0, 0], [0.18, 1.1, 0.06]));
  c.ancla('estandarte', [0, 11.3, 0]);
}

/** Puerta de la muralla: 12 × 6 m, 11 m de alto, paso transitable de 4 × 5 m a lo largo de Z, rastrillo medio alzado. */
function puerta(c: Constructor): void {
  const W = 6, F = 3, H = 9.6, h = 3; // h = arranque del arco (radio 2 → clave a 5 m)
  for (const s of [-1, 1]) c.caja('Caliza', [s * 4, 0, 0], [4, H, 2 * F], { tinte: CALIZA, sin: ['abajo', 'arriba', s > 0 ? 'x-' : 'x+'] });
  c.caja('Caliza', [0, 5, 0], [4, H - 5, 2 * F], { tinte: CALIZA, sin: ['abajo', 'x+', 'x-', 'arriba'] });
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
    const x0 = Math.cos(a0) * 2, y0 = h + Math.sin(a0) * 2, x1 = Math.cos(a1) * 2, y1 = h + Math.sin(a1) * 2;
    for (const s of [1, -1]) {
      const q: V3[] = [[x0, y0, s * F], [x1, y1, s * F], [x1, 5, s * F], [x0, 5, s * F]];
      c.poligono('Caliza', s > 0 ? (q.slice().reverse() as V3[]) : q, { tinte: CALIZA, dens: 0.47 });
    }
    c.poligono('Caliza', [[x1, y1, F], [x1, y1, -F], [x0, y0, -F], [x0, y0, F]], { tinte: CALIZA, dens: 0.47 });
  }
  for (const s of [1, -1])
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI;
      c.en([Math.cos(a) * 2.25, h + Math.sin(a) * 2.25, s * (F + 0.06)], 0, () => c.caja('RockTrim', [0, -0.25, 0], [0.62, 0.5, 0.14], { banda: BANDA.piedraBloques, tinte: CALIZA }));
    }
  // Caras interiores del paso.
  c.poligono('Caliza', [[2, h, F], [2, h, -F], [2, 0, -F], [2, 0, F]], { tinte: CALIZA, dens: 0.47 });
  c.poligono('Caliza', [[-2, h, -F], [-2, h, F], [-2, 0, F], [-2, 0, -F]], { tinte: CALIZA, dens: 0.47 });
  // Cornisa, terraza y almenas.
  c.caja('RockTrim', [0, H - 0.4, 0], [2 * W + 0.4, 0.35, 2 * F + 0.4], { banda: BANDA.piedraBloques, tinte: CALIZA, sin: ['abajo'] });
  c.caja('Brick', [0, H - 0.05, 0], [2 * W - 0.4, 0.06, 2 * F - 0.4], { tinte: CALIZA, sin: ['abajo', 'x+', 'x-', 'z+', 'z-'] });
  for (const s of [1, -1]) {
    c.caja('Caliza', [0, H - 0.05, s * (F - 0.1)], [2 * W, 0.6, 0.5], { tinte: CALIZA, sin: ['abajo'] });
    for (let i = 0; i < 8; i++) c.caja('Caliza', [-W + 0.75 + i * 1.5, H + 0.55, s * (F - 0.1)], [0.75, 0.85, 0.5], { tinte: CALIZA, sin: ['abajo'] });
    c.caja('Caliza', [s * (W - 0.1), H - 0.05, 0], [0.5, 0.6, 2 * F - 1], { tinte: CALIZA, sin: ['abajo'] });
    for (let i = 0; i < 3; i++) c.caja('Caliza', [s * (W - 0.1), H + 0.55, -1.5 + i * 1.5], [0.5, 0.85, 0.75], { tinte: CALIZA, sin: ['abajo'] });
  }
  // Rastrillo de hierro, medio alzado (borde inferior a 3,6 m): no estorba el paso.
  const zR = F - 0.5;
  for (let i = 0; i < 7; i++) {
    c.caja('Trim_Metal', [-1.8 + i * 0.6, 3.6, zR], [0.09, 1.4, 0.09], { tinte: HIERRO, dens: 1 });
    c.revolucion('Trim_Metal', [-1.8 + i * 0.6, 3.35, zR], [[0.005, 0], [0.06, 0.25]], 4, { tinte: HIERRO });
  }
  for (let j = 0; j < 3; j++) c.caja('Trim_Metal', [0, 3.75 + j * 0.45, zR], [3.9, 0.08, 0.1], { tinte: HIERRO, dens: 1 });
  // Escudo de piedra sobre el arco.
  c.en([0, 6.3, F + 0.02], 0, () => losa(c, 'RockTrim', [0, 0, 0.08], 1.4, 0.6, 0.16, { banda: BANDA.piedraBloques, tinte: CALIZA }));
  c.ancla('estandarte', [-4.5, H + 0.55, F]);
  c.ancla('estandarte', [4.5, H + 0.55, F]);
}

export const RECETAS_MURALLA: Record<keyof typeof MURALLA, Receta> = { tramo, torre, puerta };

// ---------------------------------------------------------------------------------------------------------------
// Objetos

function kit(nombre: string, op: { esc?: number; en?: V3; giro?: number; tinte?: Color } = {}): Receta {
  return (c) => c.colocar(K(nombre), op);
}

async function fuente(c: Constructor): Promise<void> {
  // Estanque de 8 m: pretil de piedra, agua y pedestal con la estatua (figura de 4 m).
  c.revolucion('Caliza', [0, 0, 0], [[4, 0], [4, 0.55]], 40, { tinte: CALIZA });
  c.revolucion('RockTrim', [0, 0.55, 0], [[4.08, 0], [4.08, 0.12], [3.45, 0.12], [3.45, 0]], 40, { banda: BANDA.piedraBloques, tinte: CALIZA });
  c.revolucion('Caliza', [0, 0, 0], [[3.45, 0.55], [3.45, 0.3]], 40, { tinte: CALIZA });
  c.cilindro('Agua', [0, 0, 0], 3.45, 0.38, 40, { tapa: true });
  c.cilindro('Caliza', [0, 0, 0], 1.1, 0.9, 16, { tinte: CALIZA });
  c.revolucion('RockTrim', [0, 0.9, 0], [[1.25, 0], [1.25, 0.15], [0.7, 0.2], [0.6, 1.2], [0.85, 1.35], [0.85, 1.5], [0.01, 1.5]], 16, { banda: BANDA.piedraBloques, tinte: CALIZA });
  await estatuaSantaLumen(c, [0, 2.4, 0], 4);
}

function pozo(c: Constructor): void {
  c.revolucion('UnevenBrick', [0, 0, 0], [[0.95, 0], [0.95, 0.85]], 16);
  c.revolucion('RockTrim', [0, 0.85, 0], [[0.98, 0], [0.98, 0.1], [0.72, 0.1], [0.72, 0]], 16, { banda: BANDA.piedraLisa });
  c.revolucion('UnevenBrick', [0, 0, 0], [[0.72, 0.85], [0.72, 0.2]], 16);
  c.cilindro('Agua', [0, 0, 0], 0.72, 0.25, 16);
  for (const s of [-1, 1]) c.caja('WoodTrim', [s * 0.85, 0.6, 0], [0.16, 1.9, 0.16], { banda: BANDA.maderaOscura });
  c.viga('WoodTrim', [-1.0, 2.2, 0], [1.0, 2.2, 0], 0.12, { banda: BANDA.maderaClara });
  for (const s of [-1, 1]) c.poligono('RoundTiles', s > 0 ? [[-1.2, 2.45, 0.9], [1.2, 2.45, 0.9], [1.2, 3.05, 0], [-1.2, 3.05, 0]] : [[1.2, 2.45, -0.9], [-1.2, 2.45, -0.9], [-1.2, 3.05, 0], [1.2, 3.05, 0]]);
  for (const s of [-1, 1]) c.viga('WoodTrim', [s * 0.85, 2.42, -0.95], [s * 0.85, 2.42, 0.95], 0.1);
  c.viga('WoodTrim', [0, 3.07, -1.0], [0, 3.07, 1.0], 0.12, { banda: BANDA.maderaOscura });
  c.colocar(K('Bucket_Wooden_1'), { en: [0.3, 1.25, 0] });
  c.viga('Trim_Furniture', [0.3, 1.52, 0], [0.3, 2.2, 0], 0.025, { banda: [0.55, 0.56] });
}

function puestoMercado(c: Constructor): void {
  c.colocar(K('Stall_Empty'), { esc: 1.15 });
  c.colocar(K('FarmCrate_Apple'), { en: [-0.45, 0.83, 0.1] });
  c.colocar(K('Crate_Wooden'), { en: [0.45, 0.83, 0.1], esc: 0.6 });
  c.colocar(K('Barrel'), { en: [1.45, 0, 0.35], esc: 0.9 });
  c.colocar(K('Bag'), { en: [-1.4, 0, 0.4], giro: 20 });
}

function carro(c: Constructor): void {
  c.colocar(K('Prop_Wagon'), { en: [0, 0, 1.14] });
}

function farol(c: Constructor): void {
  c.cilindro('Trim_Metal', [0, 0, 0], 0.16, 0.35, 8, { tinte: HIERRO, r2: 0.1 });
  c.cilindro('Trim_Metal', [0, 0.35, 0], 0.06, 2.75, 8, { tinte: HIERRO });
  c.colocar(K('Lantern_Wall'), { en: [0, 1.75, -0.06] });
  c.caja('Ventana', [0, 2.29, 0.97], [0.2, 0.34, 0.2]);
  c.ancla('luz', [0, 2.45, 0.97]);
}

/** Llama sencilla de material `Fuego` (emisivo). */
function llama(c: Constructor, p: V3, alto: number): void {
  c.revolucion('Fuego', p, [[alto * 0.25, 0], [alto * 0.3, alto * 0.3], [alto * 0.12, alto * 0.75], [0.005, alto]], 6);
}

function antorcha(c: Constructor): void {
  c.cilindro('WoodTrim', [0, 0, 0], 0.05, 1.7, 6, { banda: BANDA.maderaOscura, r2: 0.04 });
  c.colocar(K('Torch_Metal'), { en: [0, 1.75, -0.2] });
  llama(c, [0, 2.0, 0.02], 0.35);
  c.ancla('luz', [0, 2.25, 0]);
}

function estandarte(c: Constructor): void {
  // Mástil de 6 m con travesaño, paño de 1,6 × 3 m (azul real y oro de Castelvar) ondulado y remate dorado.
  c.cilindro('WoodTrim', [0, 0, 0], 0.08, 6, 8, { banda: BANDA.maderaOscura, r2: 0.06 });
  c.viga('WoodTrim', [-0.95, 5.7, 0.08], [0.95, 5.7, 0.08], 0.08, { banda: BANDA.maderaOscura });
  c.revolucion('MetalOrnaments', [0, 6, 0], [[0.1, 0], [0.13, 0.1], [0.07, 0.25], [0.005, 0.45]], 8);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const y0 = 5.65 - (3 * i) / n, y1 = 5.65 - (3 * (i + 1)) / n;
    const z0 = 0.14 + Math.sin(i * 0.9) * 0.06, z1 = 0.14 + Math.sin((i + 1) * 0.9) * 0.06;
    const p: V3[] = [[-0.8, y1, z1], [0.8, y1, z1], [0.8, y0, z0], [-0.8, y0, z0]];
    c.anadirArrays('Estandarte', p.flat(), [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, (i + 1) / n, 1, (i + 1) / n, 1, i / n, 0, i / n], null, [0, 1, 2, 0, 2, 3], c.grupo);
  }
}

function muroPiedraSeca(c: Constructor): void {
  c.poligono('UnevenBrick', [[-1, 0, 0.32], [1, 0, 0.32], [1, 0.8, 0.2], [-1, 0.8, 0.2]], { dens: 0.9 });
  c.poligono('UnevenBrick', [[1, 0, -0.32], [-1, 0, -0.32], [-1, 0.8, -0.2], [1, 0.8, -0.2]], { dens: 0.9 });
  c.poligono('UnevenBrick', [[-1, 0.8, 0.2], [1, 0.8, 0.2], [1, 0.8, -0.2], [-1, 0.8, -0.2]], { dens: 0.9 });
  const r = new Rng(7);
  for (let i = 0; i < 5; i++) c.colocar(K(`Prop_Brick${1 + (i % 4)}`), { en: [-0.8 + i * 0.4, 0.86, (r.next() - 0.5) * 0.1], giro: r.next() * 360, esc: [1.1, 0.9, 1.3] });
}

function hito(c: Constructor): void {
  c.caja('Caliza', [0, -0.2, 0], [0.6, 0.35, 0.45], { tinte: CALIZA });
  losa(c, 'RockTrim', [0, 0.15, 0], 0.42, 0.7, 0.3, { banda: BANDA.piedraBloques, tinte: CALIZA });
  c.caja('Brick', [0, 0.62, 0.15], [0.3, 0.1, 0.012], { tinte: [0.55, 0.5, 0.45] });
}

function cartel(c: Constructor): void {
  c.cilindro('WoodTrim', [0, 0, 0], 0.08, 2.5, 6, { banda: BANDA.maderaOscura });
  const tablilla = (y: number, giro: number, largo: number) =>
    c.en([0, y, 0], giro, () => {
      const g = 0.04;
      const pts: [number, number][] = [[0.1, -0.12], [largo, -0.12], [largo + 0.18, 0], [largo, 0.12], [0.1, 0.12]];
      c.poligono('WoodTrim', pts.map(([x, yy]) => [x, yy, g] as V3), { banda: BANDA.maderaClara });
      c.poligono('WoodTrim', pts.slice().reverse().map(([x, yy]) => [x, yy, -g] as V3), { banda: BANDA.maderaClara });
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
        c.poligono('WoodTrim', [[a[0], a[1], -g], [a[0], a[1], g], [b[0], b[1], g], [b[0], b[1], -g]], { banda: BANDA.maderaOscura });
      }
    });
  tablilla(2.15, 0, 0.9);
  tablilla(1.8, 140, 0.8);
  tablilla(1.45, -60, 0.75);
}

function puenteMadera(c: Constructor): void {
  // 6 m a lo largo de X, 3 m de ancho; tablero algo arqueado (0,5 m en el centro), barandillas.
  const n = 14;
  const altura = (x: number) => 0.35 * (1 - (x / 3) ** 2) + 0.15;
  for (let i = 0; i < n; i++) {
    const x = -3 + (6 * (i + 0.5)) / n;
    c.caja('WoodTrim', [x, altura(x) - 0.08, 0], [6 / n - 0.03, 0.08, 2.8], { banda: BANDA.maderaTablas });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x0 = -3 + i * 1.5, x1 = x0 + 1.5;
      c.viga('WoodTrim', [x0, altura(x0) - 0.2, s * 1.25], [x1, altura(x1) - 0.2, s * 1.25], 0.2, { banda: BANDA.maderaOscura });
      c.viga('WoodTrim', [x0, altura(x0) + 0.85, s * 1.4], [x1, altura(x1) + 0.85, s * 1.4], 0.1);
    }
    for (let i = 0; i <= 4; i++) {
      const x = -3 + i * 1.5;
      c.caja('WoodTrim', [x, altura(x) - 0.3, s * 1.4], [0.14, 1.25, 0.14], { banda: BANDA.maderaOscura });
    }
  }
}

function embarcadero(c: Constructor): void {
  // 8 m a lo largo de Z (hacia el agua, +Z), 3 m de ancho; tablero a 0,6 m, pilotes que bajan 2 m bajo el suelo.
  for (let i = 0; i < 20; i++) c.caja('WoodTrim', [0, 0.52, -4 + 0.2 + i * 0.4], [3, 0.08, 0.37], { banda: BANDA.maderaTablas });
  for (const s of [-1, 1]) {
    c.viga('WoodTrim', [s * 1.35, 0.42, -4], [s * 1.35, 0.42, 4], 0.18, { banda: BANDA.maderaOscura });
    for (let i = 0; i < 4; i++) c.cilindro('WoodTrim', [s * 1.4, -2, -3.5 + i * 2.3], 0.13, 2.9, 7, { banda: BANDA.maderaOscura });
  }
  c.colocar(K('Rope_2'), { en: [1.0, 0.6, 3.4] });
  c.colocar(K('Barrel'), { en: [-0.9, 0.6, -2.8], esc: 0.9 });
}

function tablonAnuncios(c: Constructor): void {
  for (const s of [-1, 1]) c.caja('WoodTrim', [s * 0.9, 0, 0], [0.14, 2.3, 0.14], { banda: BANDA.maderaOscura });
  c.caja('WoodTrim', [0, 0.9, 0], [1.9, 1.1, 0.08], { banda: BANDA.maderaTablas });
  const r = new Rng(5);
  for (let i = 0; i < 6; i++) c.caja('Plaster', [-0.6 + (i % 3) * 0.6 + (r.next() - 0.5) * 0.1, 1.05 + Math.floor(i / 3) * 0.45, 0.045], [0.32, 0.38, 0.01], { tinte: [1, 0.93, 0.8] });
  for (const s of [-1, 1]) c.poligono('RoundTiles', s > 0 ? [[-1.15, 2.2, 0.45], [1.15, 2.2, 0.45], [1.15, 2.55, 0], [-1.15, 2.55, 0]] : [[1.15, 2.2, -0.45], [-1.15, 2.2, -0.45], [-1.15, 2.55, 0], [1.15, 2.55, 0]]);
  c.viga('WoodTrim', [-1.2, 2.56, 0], [1.2, 2.56, 0], 0.1, { banda: BANDA.maderaOscura });
}

function ruedaMolino(c: Constructor): void {
  // Rueda de 6 m de diámetro y 1,2 m de ancho. Origen EN EL EJE: gira alrededor de X local. `pueblos` la coloca en
  // el ancla `rueda` del molino.
  const R = 3, n = 16;
  const p = (r: number, a: number, x: number): V3 => [x, Math.sin(a) * r, Math.cos(a) * r];
  for (const s of [-0.55, 0.55]) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      c.viga('WoodTrim', p(R * 0.94, a0, s), p(R * 0.94, a1, s), 0.16, { banda: BANDA.maderaOscura });
      c.viga('WoodTrim', p(R * 0.7, a0, s), p(R * 0.7, a1, s), 0.12, { banda: BANDA.maderaOscura });
    }
    for (let i = 0; i < 8; i++) c.viga('WoodTrim', p(0.2, (i / 8) * Math.PI * 2, s), p(R * 0.94, (i / 8) * Math.PI * 2, s), 0.12, { banda: BANDA.maderaOscura });
  }
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    c.poligono('WoodTrim', [p(R * 0.7, a, -0.6), p(R * 0.7, a, 0.6), p(R, a, 0.6), p(R, a, -0.6)], { banda: BANDA.maderaTablas });
  }
  c.viga('WoodTrim', [-0.95, 0, 0], [0.95, 0, 0], 0.3, { banda: BANDA.maderaOscura });
  c.viga('Trim_Metal', [-0.66, 0, 0], [0.66, 0, 0], 0.42, { tinte: HIERRO });
  c.ancla('eje', [0, 0, 0]);
}

function ruinasArco(c: Constructor): void {
  const r = new Rng(3);
  c.caja('UnevenBrick', [-2.7, 0, 0], [1.0, 4.4, 1.0], { tinte: GASTADA });
  c.caja('UnevenBrick', [2.7, 0, 0], [1.0, 3.3, 1.0], { tinte: GASTADA });
  for (let i = 0; i < 11; i++) {
    if (i >= 6) continue; // la mitad derecha del arco se cayó
    const a = Math.PI - ((i + 0.5) / 11) * Math.PI;
    c.en([Math.cos(a) * 2.45, 4.4 + Math.sin(a) * 2.2, 0], 90 - (a * 180) / Math.PI + (r.next() - 0.5) * 6, () =>
      c.caja('UnevenBrick', [0, -0.3, 0], [0.62, 0.62, 0.95], { tinte: GASTADA }));
  }
  for (let i = 0; i < 6; i++) c.colocar(K(`Prop_Brick${1 + (i % 4)}`), { en: [1 + r.next() * 2.5, 0.1, (r.next() - 0.5) * 2.5], giro: r.next() * 360, esc: 1.8 });
  c.caja('UnevenBrick', [2.4, 0, 1.4], [0.62, 0.62, 0.95], { tinte: GASTADA, giro: 25 });
  c.caja('UnevenBrick', [1.6, 0, -1.2], [0.62, 0.62, 0.95], { tinte: GASTADA, giro: -40 });
}

function ruinasMuro(c: Constructor): void {
  const alturas = [2.6, 2.9, 2.2, 1.6, 1.1, 1.4, 0.8, 0.5];
  alturas.forEach((h, i) => c.caja('UnevenBrick', [-3 + 0.375 + i * 0.75, 0, 0], [0.75, h, 0.8], { tinte: GASTADA, sin: i > 0 && alturas[i - 1]! >= h ? ['x-'] : [] }));
  const r = new Rng(9);
  for (let i = 0; i < 6; i++) c.colocar(K(`Prop_Brick${1 + (i % 4)}`), { en: [-1 + r.next() * 4, 0.1, 0.8 + r.next() * 1.2], giro: r.next() * 360, esc: 1.8 });
}

function tumba(c: Constructor): void {
  c.caja('UnevenBrick', [0, 0, 0.15], [1.1, 0.25, 2.1], { tinte: [0.8, 0.78, 0.74] });
  losa(c, 'RockTrim', [0, 0, -1.0], 0.8, 0.85, 0.18, { banda: BANDA.piedraBloques, tinte: CALIZA });
  // Sol de siete rayos en relieve (sin texto).
  c.cilindro('RockTrim', [0, 0.82, -0.9], 0.14, 0.02, 7, { banda: BANDA.piedraLisa, tinte: [0.95, 0.88, 0.7] });
}

function hoguera(c: Constructor): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    c.colocar(K(`Prop_Brick${1 + (i % 4)}`), { en: [Math.sin(a) * 0.75, 0.08, Math.cos(a) * 0.75], giro: (a * 180) / Math.PI, esc: 1.3, tinte: [0.6, 0.58, 0.55] });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.viga('WoodTrim', [Math.sin(a) * 0.55, 0.05, Math.cos(a) * 0.55], [Math.sin(a) * 0.05, 0.75, Math.cos(a) * 0.05], 0.12, { banda: BANDA.maderaOscura, tinte: [0.35, 0.3, 0.28] });
  }
  c.cilindro('Fuego', [0, 0, 0], 0.45, 0.06, 10);
  llama(c, [0, 0.05, 0], 1.1);
  llama(c, [0.15, 0.05, 0.1], 0.7);
  c.ancla('luz', [0, 0.8, 0]);
  c.ancla('humo', [0, 1.4, 0]);
}

export const RECETAS_OBJETOS: Record<IdObjeto, Receta> = {
  fuente,
  pozo,
  'puesto-mercado': puestoMercado,
  barril: kit('Barrel'),
  caja: kit('Crate_Wooden', { en: [0, 0.05, 0] }),
  saco: kit('Bag'),
  carro,
  banco: kit('Bench'),
  farol,
  antorcha,
  'estandarte-castelvar': estandarte,
  yunque: kit('Anvil_Log'),
  valla: kit('Prop_WoodenFence_Single', { en: [0, 0.03, 0] }),
  'muro-piedra-seca': muroPiedraSeca,
  hito,
  cartel,
  'puente-madera': puenteMadera,
  embarcadero,
  'tablon-anuncios': tablonAnuncios,
  'rueda-molino': ruedaMolino,
  'ruinas-arco': ruinasArco,
  'ruinas-muro': ruinasMuro,
  tumba,
  hoguera,
};

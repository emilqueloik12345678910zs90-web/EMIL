/**
 * Recetas de casas y edificios (EDIFICIOS de src/core/catalogo-mundo.ts), montadas con piezas del Medieval
 * Village MegaKit en su rejilla (tramos de ~2 m, plantas de 3 m) y completadas con piezas generadas.
 *
 * Origen: centro de la planta a ras de suelo; puerta principal a +Z. Anclas: `puerta` (umbral de la puerta
 * principal), `humo` (bocas de chimenea), `luz` (fuegos y faroles), `rueda` (eje de la rueda del molino).
 */
import type { IdEdificio } from '../src/core/catalogo-mundo';
import { Rng } from '../src/core/rng';
import { BANDA, type Color, type Constructor, type Tinte, type V3 } from './mundo-edificios-geo';
import { ALTO_PISO, K, chimenea, cuerpo, sinInterior, tejadoGen, tejadoKit, tejadoTorre, zocalo } from './mundo-edificios-piezas';
import { CALIZA, HIERRO, losa } from './mundo-edificios-objetos';

type Receta = (c: Constructor) => void | Promise<void>;

const P = ALTO_PISO;
/** Holgura para que el tejado tape el remate de las paredes. */
const T = 0.12;

// ---------------------------------------------------------------------------------------------------------------
// Detalles

/** Toldo inclinado a rayas sobre una fachada a +Z (en coordenadas del grupo actual). */
function toldo(c: Constructor, x: number, z: number, ancho: number, y: number, vuelo: number): void {
  const caida = 0.55;
  c.poligono('Toldo', [[x - ancho / 2, y - caida, z + vuelo], [x + ancho / 2, y - caida, z + vuelo], [x + ancho / 2, y, z], [x - ancho / 2, y, z]], { dens: 0.5 });
  // Faldón delantero con picos.
  const n = Math.round(ancho / 0.5);
  for (let i = 0; i < n; i++) {
    const x0 = x - ancho / 2 + (ancho * i) / n, x1 = x0 + ancho / n;
    c.poligono('Toldo', [[x0, y - caida - 0.3, z + vuelo], [x1, y - caida - 0.3, z + vuelo], [x1, y - caida, z + vuelo], [x0, y - caida, z + vuelo]], { dens: 0.5, uv0: [i % 2 === 0 ? 0 : 0.25, 0] });
    c.poligono('Toldo', [[x0, y - caida - 0.3, z + vuelo], [(x0 + x1) / 2, y - caida - 0.42, z + vuelo], [x1, y - caida - 0.3, z + vuelo]], { dens: 0.5 });
  }
  for (const s of [-1, 1]) c.viga('Trim_Metal', [x + (s * ancho) / 2, y - 0.05, z], [x + (s * ancho) / 2, y - caida, z + vuelo], 0.04, { tinte: HIERRO });
}

/** Balcón de madera de un tramo (2 m) en la fachada +Z del grupo actual, a la altura `y`. */
function balcon(c: Constructor, x: number, z: number, y: number, tramos = 1): void {
  c.caja('WoodTrim', [x, y - 0.12, z + 0.55], [2 * tramos, 0.12, 1.1], { banda: BANDA.maderaTablas });
  for (let i = 0; i < tramos; i++) c.colocar(K('Balcony_Cross_Straight'), { en: [x - tramos + 1 + 2 * i, y, z] });
  for (const s of [-1, 1]) c.colocar(K('Balcony_Cross_Straight'), { en: [x + s * tramos, y, z + 0.55], giro: s * 90, esc: [0.55, 1, 1] });
  for (const s of [-1, 1]) c.colocar(K('Roof_Support2'), { en: [x + s * (tramos - 0.2), y - 0.1, z] });
}

/** Cartel colgante de taberna o tienda: brazo de hierro y tabla con el emblema del estandarte. */
function cartelColgante(c: Constructor, x: number, y: number, z: number): void {
  c.viga('Trim_Metal', [x, y, z], [x, y, z + 1.2], 0.06, { tinte: HIERRO });
  c.viga('Trim_Metal', [x, y - 0.5, z], [x, y, z + 0.8], 0.04, { tinte: HIERRO });
  for (const s of [0.35, 1.05]) c.viga('Trim_Metal', [x, y, z + s], [x, y - 0.18, z + s], 0.02, { tinte: HIERRO });
  c.en([x, y - 0.18, z + 0.7], 90, () => {
    c.caja('WoodTrim', [0, -0.9, 0], [0.95, 0.9, 0.06], { banda: BANDA.maderaOscura, sin: ['z+', 'z-'] });
    for (const s of [1, -1]) {
      const q: V3[] = [[-0.44, -0.86, 0.032 * s], [0.44, -0.86, 0.032 * s], [0.44, -0.04, 0.032 * s], [-0.44, -0.04, 0.032 * s]];
      c.anadirArrays('Estandarte', (s > 0 ? q : q.slice().reverse()).flat(), Array(12).fill(0).map((_, i) => (i % 3 === 2 ? s : 0)), s > 0 ? [0.08, 0.92, 0.92, 0.92, 0.92, 0.08, 0.08, 0.08] : [0.08, 0.08, 0.92, 0.08, 0.92, 0.92, 0.08, 0.92], null, [0, 1, 2, 0, 2, 3], c.grupo);
    }
  });
}

/** Pilar de piedra cuadrado (soportales, porches). */
function pilar(c: Constructor, x: number, z: number, alto: number, mat = 'Caliza', g = 0.45): void {
  c.caja(mat, [x, 0, z], [g + 0.1, 0.35, g + 0.1], { sin: ['abajo'] });
  c.caja(mat, [x, 0.35, z], [g, alto - 0.6, g], { sin: ['abajo', 'arriba'] });
  c.caja('RockTrim', [x, alto - 0.25, z], [g + 0.14, 0.25, g + 0.14], { banda: BANDA.piedraBloques, sin: ['abajo'] });
}

/** Almenas rectas a lo largo de X (en z), del grueso dado. */
function almenasRecta(c: Constructor, x0: number, x1: number, z: number, y: number, mat = 'Caliza', g = 0.5): void {
  c.caja(mat, [(x0 + x1) / 2, y, z], [x1 - x0, 0.6, g], { sin: ['abajo'] });
  const n = Math.max(1, Math.round((x1 - x0) / 1.5));
  for (let i = 0; i < n; i++) c.caja(mat, [x0 + ((x1 - x0) * (i + 0.25)) / n + (x1 - x0) / n / 4, y + 0.6, z], [(x1 - x0) / n / 2, 0.7, g], { sin: ['abajo'] });
}

/** Torre redonda con cuerpo de mampostería y tejado cónico del kit escalado. */
function torreRedonda(c: Constructor, x: number, z: number, r: number, alto: number, altoTejado: number, mat = 'UnevenBrick', mats?: Record<string, string>, barata = false): void {
  c.cilindro(mat, [x, 0, z], r, alto, 16, { tapa: false });
  c.revolucion('RockTrim', [x, alto - 0.3, z], [[r, 0], [r + 0.15, 0.15], [r + 0.15, 0.3]], 16, { banda: BANDA.piedraBloques });
  const e = (r + 0.35) / 2.8;
  if (barata) {
    // Cono generado (pocas caras) con remate de metal, para las casas instanciadas.
    tejadoTorre(c, [x, alto - 0.25, z], r + 0.45, altoTejado, 14);
    c.revolucion('MetalOrnaments', [x, alto - 0.25 + altoTejado - 0.1, z], [[0.08, 0], [0.04, 0.5], [0.005, 0.9]], 6);
  } else c.colocar(K('Roof_Tower_RoundTiles'), { en: [x, alto + 0.5 * e, z], esc: [e, altoTejado / 6.8, e], mats });
  // Ventanas estrechas alrededor.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    c.en([x + Math.sin(a) * r, alto * 0.5 + i * 1.2 - 1.2, z + Math.cos(a) * r], (a * 180) / Math.PI, () => c.caja('Ventana', [0, 0, 0], [0.35, 0.9, 0.08]));
  }
}

/** Contrafuerte de piedra contra una fachada (x, z en el pie; sale hacia `dir` grados). */
function contrafuerte(c: Constructor, x: number, z: number, giro: number, alto: number, mat = 'Caliza', f = 1.0): void {
  c.en([x, 0, z], giro, () => {
    c.caja(mat, [0, 0, f / 2], [0.8, alto * 0.65, f], { sin: ['abajo', 'z-'] });
    c.poligono(mat, [[-0.4, alto * 0.65, f], [0.4, alto * 0.65, f], [0.4, alto, 0], [-0.4, alto, 0]]);
    for (const s of [-1, 1]) c.poligono(mat, s > 0 ? [[0.4, alto * 0.65, f], [0.4, alto * 0.65, 0], [0.4, alto, 0]] : [[-0.4, alto * 0.65, 0], [-0.4, alto * 0.65, f], [-0.4, alto, 0]]);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Castelvar: 6 casas

function casaEstrecha(c: Constructor): void {
  // 6 × 8, dos plantas: piedra abajo, yeso con entramado arriba, hastial a la calle.
  cuerpo(c, { ventanasSimples: true, ancho: 6, fondo: 8, y: 0, muro: 'piedra', lados: { frente: 'VP-', dcha: 'V-V-', fondo: '-V-', izda: '-V--' } });
  cuerpo(c, { ventanasSimples: true, ancho: 6, fondo: 8, y: P, muro: 'entramado', postigos: true, lados: { frente: 'RVR', dcha: 'G-VG', fondo: 'GVG', izda: 'GV-G' } });
  tejadoKit(c, { ancho: 6, largo: 8, y: 2 * P, alto: 3, eje: 'z' });
  chimenea(c, -1.6, 2 * P + 1, -2.5, 2.4);
  c.ancla('puerta', [0, 0, 4]);
}

function casaAncha(c: Constructor): void {
  // 10 × 8, dos plantas, cumbrera paralela a la calle, dos chimeneas y balcón corrido.
  cuerpo(c, { ventanasSimples: true, ancho: 10, fondo: 8, y: 0, muro: 'piedra', lados: { frente: 'V-P-V', fondo: '-V-V-', dcha: '-V-V', izda: 'V--V' } });
  cuerpo(c, { ventanasSimples: true, ancho: 10, fondo: 8, y: P, muro: 'entramado', postigos: true, lados: { frente: 'VGRGV', fondo: 'G-V-G', dcha: 'GVVG', izda: 'G-VG' } });
  balcon(c, 0, 4, P, 1);
  tejadoKit(c, { ancho: 8, largo: 10, y: 2 * P, alto: 3.5, eje: 'x' });
  chimenea(c, -3.6, 2 * P + 0.8, -1.2, 3);
  chimenea(c, 3.6, 2 * P + 0.8, -1.2, 3);
  c.ancla('puerta', [0, 0, 4]);
}

function casaSoportal(c: Constructor): void {
  // 8 × 10: planta baja retranqueada 2 m con soportal de pilares de piedra; dos plantas de yeso encima.
  c.en([0, 0, -1], 0, () => cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 8, y: 0, muro: 'yeso', lados: { frente: 'VPTV', dcha: '-V-V', fondo: 'V--V', izda: '-V--' } }));
  for (const x of [-3.75, -1.25, 1.25, 3.75]) pilar(c, x, 4.75, P);
  c.caja('WoodTrim', [0, P - 0.25, 4], [8.2, 0.25, 2.1], { banda: BANDA.maderaTablas, sin: ['arriba'] });
  for (const x of [-3.75, -1.25, 1.25, 3.75]) c.viga('WoodTrim', [x, P - 0.3, 3], [x, P - 0.3, 5], 0.2, { banda: BANDA.maderaOscura });
  cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 10, y: P, muro: 'entramado', postigos: true, lados: { frente: 'RVVR', dcha: 'GV-VG', fondo: '-VV-', izda: 'G-V-G' } });
  tejadoKit(c, { ancho: 8, largo: 10, y: 2 * P, alto: 3.5, eje: 'z' });
  chimenea(c, 2.5, 2 * P + 1.6, -3.2, 2.6);
  c.ancla('puerta', [0, 0, 3]);
}

function casaTienda(c: Constructor): void {
  // 8 × 8: tienda abajo con escaparates y toldo a rayas; arriba entramado volado 0,4 m; cumbrera paralela a la calle.
  cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 8, y: 0, muro: 'yeso', puerta: 'Door_1_Flat', lados: { frente: 'TPTT', dcha: '-V-V', fondo: 'V--V', izda: '-V--' } });
  toldo(c, 0, 4.05, 8.2, 2.85, 1.6);
  c.caja('WoodTrim', [0, P - 0.22, 4.05], [8.3, 0.22, 0.6], { banda: BANDA.maderaOscura });
  c.en([0, 0, 0.2], 0, () => cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 8.4, y: P, muro: 'entramado', postigos: true, lados: { frente: 'VRRV', dcha: 'G-VG', fondo: '-VV-', izda: 'GV-G' } }));
  tejadoKit(c, { ancho: 8.4, largo: 8, y: 2 * P, alto: 3, eje: 'x', en: [0, 0, 0.2] });
  chimenea(c, -2.6, 2 * P + 0.5, -2, 2.6);
  c.colocar(K('Barrel'), { en: [3.4, 0, 4.6] });
  c.colocar(K('Crate_Wooden'), { en: [-3.4, 0, 4.6], giro: 15 });
  c.ancla('puerta', [-1, 0, 4]);
}

function casaEsquina(c: Constructor): void {
  // 9 × 9 con tejado en cruz (dos hastiales: a la calle y al costado), puertas en las dos fachadas.
  cuerpo(c, { ventanasSimples: true, ancho: 9, fondo: 9, y: 0, muro: 'piedra', lados: { frente: 'VP-V', dcha: 'V-PV', fondo: '-V--', izda: '--V-' } });
  cuerpo(c, { ventanasSimples: true, ancho: 9, fondo: 9, y: P, muro: 'entramado', lados: { frente: 'RVVR', dcha: 'RVVR', fondo: 'G-VG', izda: 'GV-G' } });
  tejadoKit(c, { ancho: 9, largo: 9, y: 2 * P, alto: 4, eje: 'z' });
  tejadoKit(c, { ancho: 9, largo: 9, y: 2 * P, alto: 4, eje: 'x' });
  chimenea(c, -3, 2 * P + 1.2, -3, 2.8);
  c.ancla('luz', [5.2, 2.3, 5.2]);
  c.ancla('puerta', [-0.6, 0, 4.5]);
}

function casaNoble(c: Constructor): void {
  // 12 × 10, tres plantas, puerta redonda, balcones, cumbrera paralela y torrecilla redonda en la esquina delantera.
  zocalo(c, 12, 10, 0.3, 'Caliza');
  cuerpo(c, { ventanasSimples: true, ancho: 12, fondo: 10, y: 0, muro: 'piedra', puerta: 'Door_1_Round', lados: { frente: 'R-QQ-R', dcha: 'V---V', fondo: '------', izda: 'V---V' } });
  cuerpo(c, { ventanasSimples: true, ancho: 12, fondo: 10, y: P, muro: 'yeso', lados: { frente: 'RRVVRR', dcha: '-V-V-', fondo: '-V--V-', izda: '-V-V-' } });
  cuerpo(c, { ventanasSimples: true, ancho: 12, fondo: 10, y: 2 * P, muro: 'entramado', lados: { frente: 'G-RR-G', dcha: 'G---G', fondo: 'G----G', izda: 'G---G' } });
  balcon(c, -0.5, 5, P, 1);
  tejadoKit(c, { ancho: 10, largo: 12, y: 3 * P, alto: 3.8, eje: 'x' });
  torreRedonda(c, 5.3, 4.0, 1.5, 10.6, 3.4, 'UnevenBrick', undefined, true);
  chimenea(c, -4.5, 3 * P + 1, -2, 2.8);
  chimenea(c, 4.5, 3 * P + 1, -2, 2.8);
  c.ancla('puerta', [0, 0, 5]);
}

// ---------------------------------------------------------------------------------------------------------------
// Robledo y aldeas

function casaAldeaTeja(c: Constructor): void {
  zocalo(c, 7, 6, 0.3);
  cuerpo(c, { ancho: 7, fondo: 6, y: 0, muro: 'entramado', postigos: true, lados: { frente: 'VPV', dcha: '-V-', fondo: '-V-', izda: 'V--' } });
  tejadoKit(c, { ancho: 6, largo: 7, y: P, alto: 2.9, eje: 'x' });
  chimenea(c, -2.4, P + 0.8, -1.2, 2.2);
  c.ancla('puerta', [0, 0, 3]);
}

function casaAldeaPaja(c: Constructor): void {
  zocalo(c, 7, 6, 0.3);
  cuerpo(c, { ancho: 7, fondo: 6, y: 0, muro: 'entramado', lados: { frente: 'VPV', dcha: '-V-', fondo: '-V-', izda: '-V-' } });
  tejadoGen(c, { ancho: 6, largo: 7, y: P + T, alto: 2.8, eje: 'x', mat: 'Paja', vuelo: 0.7, grosor: 0.35 });
  chimenea(c, 2, P + 0.5, -1.2, 2.3);
  c.ancla('puerta', [0, 0, 3]);
}

function casaAldeaLarga(c: Constructor): void {
  // 10 × 6: vivienda y cuadra bajo el mismo tejado; la parte de la cuadra en piedra con portón.
  zocalo(c, 10, 6, 0.3);
  c.en([-2, 0, 0], 0, () => cuerpo(c, { ancho: 6, fondo: 6, y: 0, muro: 'entramado', postigos: true, sinLados: ['dcha'], lados: { frente: 'VPV', fondo: '-V-', izda: '-V-' } }));
  c.en([3, 0, 0], 0, () => cuerpo(c, { ancho: 4, fondo: 6, y: 0, muro: 'piedra', puerta: 'Door_8_Flat', sinLados: ['izda'], lados: { frente: '-P', fondo: '--', dcha: 'v--' } }));
  tejadoKit(c, { ancho: 6, largo: 10, y: P, alto: 3.4, eje: 'x' });
  chimenea(c, -3.5, P + 0.8, 0.8, 2.4);
  c.colocar(K('Prop_WoodenFence_Single'), { en: [3, 0, 4.2] });
  c.ancla('puerta', [-2, 0, 3]);
}

// ---------------------------------------------------------------------------------------------------------------
// Estilos básicos de otros reinos

const PINO_OSCURO: Color = [0.42, 0.33, 0.27];
const GRANITO: Color = [0.5, 0.52, 0.56];

function casaNortena(c: Constructor): void {
  // Casa larga de troncos oscuros (8 × 10) sobre zócalo de granito, tejado de turba cubierto de nieve y cabezas de
  // dragón en los cruces de los aleros.
  const W = 4, D = 5, H = 2.7, r = 0.16;
  c.caja('UnevenBrick', [0, 0, 0], [8.3, 0.45, 10.3], { tinte: GRANITO, sin: ['abajo'] });
  const n = Math.round(H / (r * 1.85));
  for (let i = 0; i < n; i++) {
    const y = 0.45 + r + i * r * 1.85;
    const desfase = i % 2 === 0;
    // Troncos a lo largo de Z (lados) y de X (frente y fondo), cruzados en las esquinas.
    for (const s of [-1, 1]) {
      c.viga('WoodTrim', [s * W, y + (desfase ? 0 : r * 0.9), -D - 0.35], [s * W, y + (desfase ? 0 : r * 0.9), D + 0.35], r * 2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
      const zz = s * D;
      if (s > 0 && y < 2.4) {
        // Hueco de puerta en el frente.
        c.viga('WoodTrim', [-W - 0.35, y + (desfase ? r * 0.9 : 0), zz], [-0.7, y + (desfase ? r * 0.9 : 0), zz], r * 2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
        c.viga('WoodTrim', [0.7, y + (desfase ? r * 0.9 : 0), zz], [W + 0.35, y + (desfase ? r * 0.9 : 0), zz], r * 2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
      } else c.viga('WoodTrim', [-W - 0.35, y + (desfase ? r * 0.9 : 0), zz], [W + 0.35, y + (desfase ? r * 0.9 : 0), zz], r * 2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
    }
  }
  c.colocar(K('Door_4_Flat'), { en: [-0.53, 0.45, D + 0.05], tinte: PINO_OSCURO });
  c.caja('WoodTrim', [0, 2.6, D + 0.12], [1.6, 0.25, 0.25], { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
  for (const z of [-2.5, 1.5]) for (const s of [-1, 1]) c.en([s * (W + r), 1.7, z], s * 90, () => c.colocar(K('Window_Thin_Flat1'), { en: [0, -1.0, 0], tinte: PINO_OSCURO }));
  // Tejado de turba (empinado) y capa de nieve encima.
  const yT = 0.45 + H + 0.1;
  tejadoGen(c, { ancho: 8.6, largo: 10.6, y: yT, alto: 3.4, eje: 'z', mat: 'Turba', vuelo: 0.5, grosor: 0.4, matHastial: 'WoodTrim', tinte: PINO_OSCURO });
  tejadoGen(c, { ancho: 8.0, largo: 10.4, y: yT + 0.55, alto: 3.05, eje: 'z', mat: 'Nieve', vuelo: 0.4, grosor: 0.12, hastiales: false });
  // Cabezas de dragón: los barbales se cruzan en la cumbrera y se prolongan.
  for (const s of [1, -1]) {
    const z = s * 5.75;
    c.viga('WoodTrim', [-4.9, yT - 0.4, z], [0.7, yT + 3.5, z], 0.2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
    c.viga('WoodTrim', [4.9, yT - 0.4, z], [-0.7, yT + 3.5, z], 0.2, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
    for (const x of [-1, 1]) c.revolucion('WoodTrim', [x * 0.8, yT + 3.55, z], [[0.16, 0], [0.12, 0.2], [0.04, 0.4]], 5, { banda: BANDA.maderaOscura, tinte: PINO_OSCURO });
  }
  c.cilindro('UnevenBrick', [2, yT + 1.5, -2.5], 0.45, 2.5, 8, { tinte: GRANITO });
  c.ancla('humo', [2, yT + 4.1, -2.5]);
  c.ancla('puerta', [0, 0, 5]);
}

const MARFIL: Color = [1, 0.99, 0.95];

function casaElfica(c: Constructor): void {
  // Yeso marfil, dos plantas con ventanas altas de arco, tejado de cuatro aguas de cobre verdín curvado con pináculo.
  c.caja('Caliza', [0, -0.2, 0], [8.5, 0.6, 8.5], { sin: ['abajo'] });
  const mats = { UnevenBrick: 'Plaster', Brick: 'Plaster' };
  cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 8, y: 0.4, muro: 'yeso', puerta: 'Door_8_Round', tinte: MARFIL, mats, lados: { frente: 'vQQv', dcha: 'v-v-', fondo: '-vv-', izda: '-v-v' } });
  cuerpo(c, { ventanasSimples: true, ancho: 8, fondo: 8, y: 0.4 + P, muro: 'yeso', tinte: MARFIL, mats, lados: { frente: 'vvvv', dcha: '-vv-', fondo: 'v--v', izda: '-vv-' } });
  c.caja('Caliza', [0, 0.4 + 2 * P, 0], [8.5, 0.3, 8.5]);
  tejadoGen(c, { ancho: 9, largo: 9, y: 0.4 + 2 * P + 0.3, alto: 2.0, eje: 'z', mat: 'RoundTiles_Verdin', vuelo: 0.6, cadera: 4.5, curva: 1.2, grosor: 0.12 });
  c.revolucion('MetalOrnaments', [0, 0.4 + 2 * P + 2.3, 0], [[0.18, 0], [0.12, 0.2], [0.03, 0.5], [0.005, 0.7]], 8);
  // Arco ojival de entrada (marco de piedra).
  for (const s of [-1, 1]) c.viga('Caliza', [s * 1.9, 0.4, 4.15], [s * 1.9, 3.2, 4.15], 0.3);
  c.viga('Caliza', [-1.9, 3.2, 4.15], [0, 4.0, 4.15], 0.3);
  c.viga('Caliza', [1.9, 3.2, 4.15], [0, 4.0, 4.15], 0.3);
  for (let i = 0; i < 4; i++) c.colocar(K(`Prop_Vine${[1, 2, 4, 5][i]}`), { en: [-3.9 + i * 2.6, 0.4 + 2 * P - 0.3, 4.05] });
  c.ancla('puerta', [0, 0.4, 4]);
}

function tiendaOrca(c: Constructor): void {
  // Tienda de cuero (7 × 7) sobre costillas gigantes de hueso que se cruzan en lo alto; entrada a +Z.
  const R = 3.3;
  const perfil: [number, number][] = [[R, 0], [R * 1.02, 0.8], [R * 0.95, 1.7], [R * 0.78, 2.7], [R * 0.52, 3.6], [R * 0.22, 4.25], [0.05, 4.45]];
  // Cuero: revolución abierta por la entrada (±25°) más un tejadillo de entrada.
  c.revolucion('Cuero', [0, 0, 0], perfil, 14, { arco: [0.45, Math.PI * 2 - 0.45] });
  c.revolucion('Cuero', [0, 0, 0], perfil.slice(2), 4, { arco: [-0.45, 0.45] });
  // Cortina de la entrada, recogida.
  c.poligono('Cuero', [[-0.85, 0, 3.0], [-0.4, 0, 3.15], [-0.3, 1.75, 3.05], [-0.8, 1.75, 2.85]]);
  c.poligono('Cuero', [[0.4, 0, 3.15], [0.85, 0, 3.0], [0.8, 1.75, 2.85], [0.3, 1.75, 3.05]]);
  // Resplandor del fuego del hogar visto por la entrada (material `Ventana`: se enciende de noche).
  c.poligono('Ventana', [[-0.45, 0, 2.2], [0.45, 0, 2.2], [0.4, 1.5, 2.15], [-0.4, 1.5, 2.15]]);
  // Costillas: arcos de hueso que pasan por encima del cuero y se cruzan arriba (sobresalen hasta 5 m).
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + Math.PI / 8;
    const pts: V3[] = [];
    for (let k = -8; k <= 8; k++) {
      const t = k / 8;
      const ang = t * Math.PI * 0.52;
      const rr = Math.sin(Math.abs(ang)) * (R + 0.25);
      const y = Math.cos(ang) * 4.95 - 0.15;
      pts.push([Math.sign(t) * rr * Math.sin(a), Math.max(-0.2, y), Math.sign(t) * rr * Math.cos(a)]);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const g = 0.24 - Math.abs(k - 8) * 0.012;
      c.viga('Hueso', pts[k]!, pts[k + 1]!, g, { banda: [0, 1], dens: 0.6 });
    }
    // Puntas que asoman por arriba.
    c.viga('Hueso', [Math.sin(a) * 0.3, 4.7, Math.cos(a) * 0.3], [Math.sin(a) * 0.8, 5.05, Math.cos(a) * 0.8], 0.12, { banda: [0, 1] });
  }
  // Colmillos a los lados de la entrada y tótem.
  for (const s of [-1, 1]) {
    const p0: V3 = [s * 1.3, 0, 3.4];
    c.viga('Hueso', p0, [s * 1.25, 1.4, 3.7], 0.2, { banda: [0, 1] });
    c.viga('Hueso', [s * 1.25, 1.4, 3.7], [s * 0.95, 2.2, 3.55], 0.12, { banda: [0, 1] });
  }
  c.cilindro('WoodTrim', [-2.4, 0, 2.9], 0.12, 2.8, 6, { banda: BANDA.maderaOscura, tinte: [0.5, 0.35, 0.28] });
  c.caja('Cuero', [-2.4, 1.9, 3.05], [0.7, 0.9, 0.04]);
  c.ancla('humo', [0, 4.6, 0]);
  c.ancla('puerta', [0, 0, 3.3]);
}

// ---------------------------------------------------------------------------------------------------------------
// Edificios con nombre de Castelvar

function palacio(c: Constructor): void {
  // 44 × 30: cuerpo central de tres plantas de piedra, dos alas de dos plantas, torres redondas en las esquinas
  // delanteras, escalinata y torre del homenaje detrás (26 m).
  const mats = { UnevenBrick: 'Caliza' };
  zocalo(c, 44, 30, 0.4, 'Caliza');
  // Cuerpo central 24 × 20.
  c.en([0, 0, 2], 0, () => {
    cuerpo(c, { ancho: 24, fondo: 20, y: 0, muro: 'piedra', mats, puerta: 'Door_8_Round', lados: { frente: 'R-R-RQQR-R-R', fondo: 'R-R-R--R-R-R', dcha: 'R-R--R-R-R', izda: 'R-R-R--R-R' } });
    cuerpo(c, { ancho: 24, fondo: 20, y: P, muro: 'piedra', mats, lados: { frente: 'RRRRRRRRRRRR', fondo: 'R-R-RR-R-R-R', dcha: 'R-RR-RR-RR', izda: 'R-RR-RR-RR' } });
    cuerpo(c, { ancho: 24, fondo: 20, y: 2 * P, muro: 'piedra', mats, lados: { frente: 'vRvRvRRvRvRv', fondo: 'v-v-vv-v-v-v', dcha: 'v-vv-vv-vv', izda: 'v-vv-vv-vv' } });
    balcon(c, 0, 10, P, 2);
    tejadoGen(c, { ancho: 20, largo: 24, y: 3 * P + T, alto: 6, eje: 'x', mat: 'RoundTiles', vuelo: 0.7, cadera: 6, grosor: 0.3 });
    for (const x of [-9, 9]) chimenea(c, x, 3 * P + 3, -3, 3);
  });
  // Alas 10 × 26 a los lados.
  for (const s of [-1, 1])
    c.en([s * 17, 0, 0], 0, () => {
      cuerpo(c, { ancho: 10, fondo: 26, y: 0, muro: 'piedra', mats, lados: { frente: 'R-R-R', fondo: 'R-R-R', dcha: 'R-R-RR-R-R-R', izda: 'R-R-RR-R-R-R' }, sinLados: [s > 0 ? 'izda' : 'dcha'] });
      cuerpo(c, { ancho: 10, fondo: 26, y: P, muro: 'piedra', mats, lados: { frente: 'RRvRR', fondo: 'R-v-R', dcha: 'RvRvRRvRvRvR', izda: 'RvRvRRvRvRvR' }, sinLados: [s > 0 ? 'izda' : 'dcha'] });
      tejadoGen(c, { ancho: 10, largo: 26, y: 2 * P + T, alto: 4, eje: 'z', mat: 'RoundTiles', vuelo: 0.6, cadera: 5, grosor: 0.25 });
    });
  // Torres redondas en las esquinas delanteras de las alas.
  for (const s of [-1, 1]) torreRedonda(c, s * 21, 12.5, 2.6, 13, 6, 'Caliza');
  // Escalinata delantera.
  for (let i = 0; i < 4; i++) c.caja('Caliza', [0, 0, 13.4 + 0.45 * (3 - i)], [8 - i * 0.4, 0.2 * (i + 1), 0.5], { sin: ['abajo'] });
  // Torre del homenaje (8 × 8) detrás del cuerpo central.
  c.en([0, 0, -12], 0, () => {
    cuerpo(c, { ancho: 8, fondo: 8, y: 0, muro: 'piedra', mats, lados: { frente: '----', fondo: '-vv-', dcha: '-v--', izda: '--v-' } });
    for (let p = 1; p < 8; p++) cuerpo(c, { ancho: 8, fondo: 8, y: p * P, muro: 'piedra', mats, lados: { frente: p > 3 ? '-vv-' : '----', fondo: '-vv-', dcha: '-v--', izda: '--v-' } });
    c.caja('RockTrim', [0, 24, 0], [8.8, 0.4, 8.8], { banda: BANDA.piedraBloques });
    for (const s of [1, -1]) {
      almenasRecta(c, -4.4, 4.4, s * 4.15, 24.4);
      c.en([0, 0, 0], 90, () => almenasRecta(c, -3.9, 3.9, s * 4.15, 24.4));
    }
    c.caja('Brick', [0, 24.3, 0], [8, 0.1, 8], { tinte: CALIZA });
    c.cilindro('WoodTrim', [0, 24.4, 0], 0.12, 0.6, 6, { banda: BANDA.maderaOscura });
    c.ancla('estandarte', [0, 24.4, 0]);
  });
  for (const x of [-6, 6]) c.ancla('estandarte', [x, 3 * P + 0.5, 12.2]);
  c.ancla('puerta', [0, 0, 15]);
}

function grifoDorado(c: Constructor): void {
  // Taberna de 14 × 12: piedra abajo con puerta redonda, entramado con balcón corrido, gran tejado y cartel colgante.
  zocalo(c, 14, 12, 0.3);
  cuerpo(c, { ancho: 14, fondo: 12, y: 0, muro: 'piedra', puerta: 'Door_8_Round', lados: { frente: 'V-RQR-V', fondo: 'V-V-V-V', dcha: 'V-RR-V', izda: 'V-P-V-' } });
  cuerpo(c, { ancho: 14, fondo: 12, y: P, muro: 'entramado', postigos: true, lados: { frente: 'GRVRVRG', fondo: 'G-V-V-G', dcha: 'GV--VG', izda: 'GVRRVG' } });
  balcon(c, 0, 6, P, 3);
  tejadoKit(c, { ancho: 12, largo: 14, y: 2 * P, alto: 4.8, eje: 'x' });
  chimenea(c, -5.5, 2 * P + 1.3, -2.5, 3.4);
  chimenea(c, 4.5, 2 * P + 1.3, -2.5, 3.4);
  cartelColgante(c, 3.4, 2.75, 6.05);
  for (const x of [-5.4, 5.4]) {
    c.colocar(K('Lantern_Wall'), { en: [x, 1.5, 5.95] });
    c.ancla('luz', [x, 2.05, 7]);
  }
  c.colocar(K('Barrel'), { en: [-6.2, 0, 6.6] });
  c.colocar(K('Barrel'), { en: [-5.5, 0, 6.9] });
  c.colocar(K('Bench'), { en: [-3.0, 0, 6.6] });
  c.ancla('puerta', [0, 0, 6]);
}

function botica(c: Constructor): void {
  // 9 × 8: planta baja de ladrillo rojo con escaparate, arriba entramado con hiedra; cartel y macetas.
  const mats = { UnevenBrick: 'RedBrick' };
  cuerpo(c, { ancho: 9, fondo: 8, y: 0, muro: 'piedra', mats, puerta: 'Door_1_Round', lados: { frente: 'TQ-T', dcha: '-V-V', fondo: 'V--V', izda: '-V--' } });
  cuerpo(c, { ancho: 9, fondo: 8, y: P, muro: 'entramado', postigos: true, lados: { frente: 'RVVR', dcha: 'G-VG', fondo: '-VV-', izda: 'GV-G' } });
  tejadoKit(c, { ancho: 9, largo: 8, y: 2 * P, alto: 3, eje: 'z' });
  toldo(c, -3.3, 4.05, 2.2, 2.8, 1.0);
  toldo(c, 3.3, 4.05, 2.2, 2.8, 1.0);
  cartelColgante(c, 0.9, 2.8, 4.05);
  c.colocar(K('Prop_Vine6'), { en: [2.4, 4.8, 4.1] });
  c.colocar(K('Prop_Vine1'), { en: [-2.6, 5.6, 4.1] });
  chimenea(c, 2.8, 2 * P + 1, -2.6, 2.4);
  c.colocar(K('Vase_2'), { en: [-4.2, 0, 4.5] });
  c.ancla('puerta', [-1.1, 0, 4]);
}

function templo(c: Constructor): void {
  // Templo del Alba: nave de 18 × 22 de caliza con contrafuertes, rosetón en la fachada y campanario de 22 m.
  const mats = { UnevenBrick: 'Caliza' };
  zocalo(c, 18, 30, 0.4, 'Caliza');
  const zN = -4; // centro de la nave
  c.en([0, 0, zN], 0, () => {
    for (let p = 0; p < 3; p++)
      cuerpo(c, { ancho: 18, fondo: 22, y: p * P, muro: 'piedra', mats, lados: { frente: p === 0 ? '----Q----' : '---------', fondo: '---v-v---', dcha: p === 1 ? '-v-v-v-v-v-' : '-----------', izda: p === 1 ? '-v-v-v-v-v-' : '-----------' } });
    tejadoGen(c, { ancho: 18, largo: 22, y: 3 * P + T, alto: 7, eje: 'z', mat: 'RoundTiles', vuelo: 0.6, matHastial: 'Caliza', grosor: 0.3 });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) contrafuerte(c, s * 9, -8.8 + i * 4.4, s * 90, 7.5, 'Caliza', 0.7);
    // Rosetón en el hastial delantero: anillo de piedra, vidriera (Ventana) y radios.
    const yR = 3 * P + 2.4;
    c.en([0, yR, 11.05], 0, () => {
      c.en([0, 0, 0], 0, () => {
        const n = 24;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
          c.poligono('Ventana', [[0, 0, 0.02], [Math.sin(a1) * 1.7, Math.cos(a1) * 1.7, 0.02], [Math.sin(a0) * 1.7, Math.cos(a0) * 1.7, 0.02]]);
          c.viga('RockTrim', [Math.sin(a0) * 1.85, Math.cos(a0) * 1.85, 0.1], [Math.sin(a1) * 1.85, Math.cos(a1) * 1.85, 0.1], 0.32, { banda: BANDA.piedraBloques });
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          c.viga('RockTrim', [0, 0, 0.08], [Math.sin(a) * 1.7, Math.cos(a) * 1.7, 0.08], 0.1, { banda: BANDA.piedraBloques });
        }
        c.cilindro('RockTrim', [0, 0, 0], 0.3, 0.12, 8, { banda: BANDA.piedraBloques });
      });
    });
    // Portada: marco redondo grande.
    c.colocar(K('DoorFrame_Round_Brick'), { en: [0, 0, 11.05], esc: [1.4, 1.35, 1], mats: { RockTrim: 'RockTrim' } });
  });
  // Campanario 6 × 6 delante a la derecha (fachada a +Z), 22 m con tejado piramidal.
  c.en([6, 0, 10], 0, () => {
    for (let p = 0; p < 5; p++) cuerpo(c, { ancho: 6, fondo: 6, y: p * P, muro: 'piedra', mats, lados: { frente: p === 0 ? '-P-' : p % 2 ? '-v-' : '---', dcha: '-v-', fondo: '---', izda: '---' } });
    // Campanas: huecos de arco abiertos en lo alto.
    c.caja('RockTrim', [0, 5 * P, 0], [6.4, 0.3, 6.4], { banda: BANDA.piedraBloques });
    c.en([0, 5 * P + 0.3, 0], 0, () => {
      for (const [x, z] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]] as const) c.caja('Caliza', [x, 0, z], [0.7, 2.9, 0.7]);
      c.caja('Caliza', [0, 2.9, 0], [6.2, 0.6, 6.2]);
      c.revolucion('Trim_Metal', [0, 0.9, 0], [[0.05, 1.7], [0.45, 1.5], [0.6, 0.7], [0.8, 0.5]], 12, { tinte: [0.75, 0.6, 0.35] });
    });
    tejadoGen(c, { ancho: 6.2, largo: 6.2, y: 5 * P + 3.8, alto: 3.6, eje: 'z', mat: 'RoundTiles', vuelo: 0.4, cadera: 3.5, grosor: 0.2 });
    c.revolucion('MetalOrnaments', [0, 5 * P + 7.3, 0], [[0.1, 0], [0.06, 0.4], [0.005, 0.9]], 6);
  });
  c.ancla('puerta', [0, 0, 7.1]);
}

function forja(c: Constructor): void {
  // Forja de Durgan: 12 × 10, abierta por delante (pilares de madera), gran chimenea de piedra, fragua y yunque.
  zocalo(c, 12, 10, 0.2);
  cuerpo(c, { ancho: 12, fondo: 10, y: 0, muro: 'piedra', interior: true, sinLados: ['frente'], lados: { fondo: '--V---', dcha: '-V-V-', izda: '-V-V-' } });
  for (const x of [-5.9, -2, 2, 5.9]) c.caja('WoodTrim', [x, 0, 4.9], [0.32, P, 0.32], { banda: BANDA.maderaOscura });
  c.caja('WoodTrim', [0, P - 0.3, 4.9], [12.2, 0.32, 0.36], { banda: BANDA.maderaOscura });
  for (const x of [-4, 0, 4]) c.colocar(K('Prop_Support'), { en: [x, 0.05, 3.0], esc: [1, 1, 0.95] });
  tejadoKit(c, { ancho: 10, largo: 12, y: P, alto: 3.6, eje: 'x' });
  // Fragua (hogar de piedra con brasas) y chimenea grande.
  c.caja('Caliza', [-3, 0, -3.4], [3, 1.0, 2.4], { sin: ['abajo'] });
  c.caja('Fuego', [-3, 1.0, -3.4], [2.2, 0.06, 1.6]);
  c.caja('Caliza', [-3, 1.8, -4.1], [3, 2.4, 1.2], { sin: ['abajo'] });
  c.revolucion('Caliza', [-3, 4.2, -4.3], [[1.4, 0], [0.9, 1.0], [0.85, 3.6]], 4);
  c.cilindro('RockTrim', [-3, 7.8, -4.3], 1.0, 0.4, 4, { banda: BANDA.piedraBloques });
  c.ancla('humo', [-3, 8.4, -4.3]);
  c.ancla('luz', [-3, 1.4, -3.2]);
  c.colocar(K('Anvil_Log'), { en: [0.5, 0, -0.5], giro: 20 });
  c.colocar(K('Workbench'), { en: [3.5, 0, -4.1], giro: 180 });
  c.colocar(K('WeaponStand'), { en: [4.6, 0, 1], giro: -90 });
  c.colocar(K('Whetstone'), { en: [-4.8, 0, 2.6], giro: 90 });
  c.colocar(K('Barrel'), { en: [2.0, 0, -4.2] });
  c.ancla('puerta', [0, 0, 5]);
}

function cuartel(c: Constructor): void {
  // Cuartel de la Guardia: 22 × 14, dos plantas de piedra, tejado a cuatro aguas y torre cuadrada almenada.
  const mats = { UnevenBrick: 'Caliza' };
  zocalo(c, 22, 14, 0.3, 'Caliza');
  cuerpo(c, { ancho: 22, fondo: 14, y: 0, muro: 'piedra', mats, puerta: 'Door_8_Round', lados: { frente: 'v-v-vQQv-v-', fondo: '-v-v-v-v-v-', dcha: 'v-v-v-v', izda: 'v-v-v-v' } });
  cuerpo(c, { ancho: 22, fondo: 14, y: P, muro: 'piedra', mats, lados: { frente: 'vRvRvRRvRvR', fondo: 'v-v-v-v-v-v', dcha: 'vRv-vRv', izda: 'vRv-vRv' } });
  tejadoGen(c, { ancho: 14, largo: 22, y: 2 * P + T, alto: 3.2, eje: 'x', mat: 'RoundTiles', vuelo: 0.5, cadera: 5, grosor: 0.25 });
  // Torre cuadrada de 5 × 5 en la esquina delantera izquierda.
  c.en([-9, 0, 5], 0, () => {
    for (let p = 0; p < 3; p++) cuerpo(c, { ancho: 5, fondo: 5, y: p * P, muro: 'piedra', mats, lados: { frente: '-v', dcha: 'v-', fondo: '--', izda: '-v' } });
    c.caja('RockTrim', [0, 3 * P - 0.1, 0], [5.6, 0.35, 5.6], { banda: BANDA.piedraBloques });
    for (const s of [1, -1]) {
      almenasRecta(c, -2.8, 2.8, s * 2.55, 3 * P + 0.25);
      c.en([0, 0, 0], 90, () => almenasRecta(c, -2.3, 2.3, s * 2.55, 3 * P + 0.25));
    }
    c.caja('Brick', [0, 3 * P + 0.2, 0], [5, 0.06, 5]);
    c.ancla('estandarte', [0, 3 * P + 0.3, 0]);
  });
  for (const x of [3, 7]) c.ancla('estandarte', [x, 2 * P - 0.5, 7.2]);
  c.colocar(K('WeaponStand'), { en: [6, 0, 7.8] });
  c.colocar(K('Dummy'), { en: [9, 0, 8.4] });
  c.ancla('puerta', [1, 0, 7]);
}

function casaConsejo(c: Constructor): void {
  // Casa del Consejo: 16 × 12, tres plantas simétricas (piedra, yeso, yeso), balcón central y linterna en la cumbrera.
  const mats = { UnevenBrick: 'Caliza' };
  zocalo(c, 16, 12, 0.3, 'Caliza');
  cuerpo(c, { ancho: 16, fondo: 12, y: 0, muro: 'piedra', mats, puerta: 'Door_8_Round', lados: { frente: 'R-RQQR-R', fondo: 'R-R--R-R', dcha: 'R-RR-R', izda: 'R-RR-R' } });
  cuerpo(c, { ancho: 16, fondo: 12, y: P, muro: 'yeso', postigos: false, lados: { frente: 'RRRVVRRR', fondo: 'R-RR-R-R', dcha: 'RR--RR', izda: 'RR--RR' } });
  cuerpo(c, { ancho: 16, fondo: 12, y: 2 * P, muro: 'entramado', lados: { frente: 'GvvRRvvG', fondo: 'G-vv-v-G', dcha: 'Gv--vG', izda: 'Gv--vG' } });
  balcon(c, 0, 6, P, 2);
  tejadoGen(c, { ancho: 12, largo: 16, y: 3 * P + T, alto: 2.8, eje: 'x', mat: 'RoundTiles', vuelo: 0.5, cadera: 4, grosor: 0.25 });
  // Linterna (torrecilla de madera con cúpula) en el centro de la cumbrera.
  c.caja('WoodTrim', [0, 3 * P + 2.6, 0], [1.8, 0.2, 1.8], { banda: BANDA.maderaOscura });
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]] as const) c.caja('WoodTrim', [x, 3 * P + 2.8, z], [0.18, 1.0, 0.18], { banda: BANDA.maderaOscura });
  c.revolucion('RoundTiles_Verdin', [0, 3 * P + 3.8, 0], [[1.3, 0], [1.1, 0.4], [0.4, 0.8], [0.02, 0.95]], 8);
  c.cilindro('MetalOrnaments', [0, 3 * P + 4.7, 0], 0.04, 0.4, 4);
  for (const x of [-6, 6]) chimenea(c, x, 3 * P + 0.6, -2, 2.4);
  c.ancla('puerta', [0, 0, 6]);
}

function orfanato(c: Constructor): void {
  // Orfanato del Alba: 14 × 10, dos plantas de yeso cálido con muchas ventanas, dos chimeneas, hiedra y patio vallado.
  zocalo(c, 14, 10, 0.3);
  cuerpo(c, { ancho: 14, fondo: 10, y: 0, muro: 'yeso', postigos: true, lados: { frente: 'V-VPV-V', fondo: 'V-V-V-V', dcha: '-V-V-', izda: '-V-V-' } });
  cuerpo(c, { ancho: 14, fondo: 10, y: P, muro: 'entramado', postigos: true, lados: { frente: 'VRVRVRV', fondo: 'GV-V-VG', dcha: 'GV-VG', izda: 'GV-VG' } });
  tejadoKit(c, { ancho: 10, largo: 14, y: 2 * P, alto: 3, eje: 'x' });
  for (const x of [-5, 5]) chimenea(c, x, 2 * P + 0.7, -1.8, 2.4);
  c.colocar(K('Prop_Vine5'), { en: [-4.5, 4.2, 5.1] });
  c.colocar(K('Prop_Vine2'), { en: [4.2, 4.6, 5.1] });
  for (const x of [-6, -4, 4, 6]) c.colocar(K('Prop_WoodenFence_Single'), { en: [x, 0, 7.2] });
  c.ancla('puerta', [0, 0, 5]);
}

function establos(c: Constructor): void {
  // Establos y posada de carreteros: 20 × 10, una planta; cuadras abiertas al frente con portillos, heno y carro.
  zocalo(c, 20, 10, 0.2);
  c.en([-6, 0, 0], 0, () => cuerpo(c, { ancho: 8, fondo: 10, y: 0, muro: 'entramado', postigos: true, sinLados: ['dcha'], lados: { frente: 'VPV-', fondo: '-V-V', izda: '-V-V-' } }));
  c.en([4, 0, 0], 0, () => cuerpo(c, { ancho: 12, fondo: 10, y: 0, muro: 'piedra', interior: true, sinLados: ['frente', 'izda'], lados: { fondo: '------', dcha: '-v-v-' } }));
  for (let i = 0; i <= 6; i++) c.caja('WoodTrim', [-2 + i * 2, 0, 4.9], [0.25, P, 0.25], { banda: BANDA.maderaOscura });
  c.caja('WoodTrim', [4, P - 0.3, 4.9], [12.2, 0.3, 0.3], { banda: BANDA.maderaOscura });
  for (let i = 0; i < 5; i++) c.colocar(K('Prop_WoodenFence_Single'), { en: [-1 + i * 2 + 0.0, 0, 4.9], esc: [0.85, 1.1, 1] });
  for (let i = 0; i < 5; i++) c.caja('WoodTrim', [-1 + i * 2 + 1, 0, 0.5], [0.12, 1.6, 8], { banda: BANDA.maderaTablas });
  c.caja('Paja', [8, 0, -3.2], [2.4, 1.2, 1.6], { dens: 0.8 });
  c.caja('Paja', [7.6, 1.2, -3.2], [1.6, 0.8, 1.4], { dens: 0.8 });
  tejadoKit(c, { ancho: 10, largo: 20, y: P, alto: 3, eje: 'x' });
  chimenea(c, -8.5, P + 0.6, -1.5, 2.2);
  c.colocar(K('Prop_Wagon'), { en: [-0.5, 0, 8.6], giro: 100 });
  c.colocar(K('Lantern_Wall'), { en: [-2.1, 1.6, 4.9] });
  c.ancla('luz', [-2.1, 2.2, 6.0]);
  c.ancla('puerta', [-6, 0, 5]);
}

function rosaVientos(c: Constructor): void {
  // La Rosa de los Vientos (Gremio de Aventureros): 12 × 12, dos plantas, hastial a la plaza con una rosa de los
  // vientos de bronce de 4 m y veleta.
  zocalo(c, 12, 12, 0.3);
  cuerpo(c, { ancho: 12, fondo: 12, y: 0, muro: 'piedra', puerta: 'Door_8_Round', lados: { frente: 'V-QQ-V', fondo: '-V--V-', dcha: 'V-VV-V', izda: 'V-VV-V' } });
  cuerpo(c, { ancho: 12, fondo: 12, y: P, muro: 'entramado', postigos: true, lados: { frente: 'GV--VG', fondo: 'GVRRVG', dcha: 'GVRRVG', izda: 'GVRRVG' } });
  tejadoKit(c, { ancho: 12, largo: 12, y: 2 * P, alto: 4.6, eje: 'z' });
  // Rosa de los vientos de bronce en la fachada (estrella de 8 puntas + anillo).
  c.en([0, P + 1.75, 6.25], 0, () => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = i % 4 === 0 ? 2.0 : i % 2 === 0 ? 1.35 : 0.75;
      const a0 = a - Math.PI / n, a1 = a + Math.PI / n;
      const ri = 0.35;
      c.poligono('MetalOrnaments', [[Math.sin(a1) * ri, Math.cos(a1) * ri, 0.06], [Math.sin(a) * r, Math.cos(a) * r, 0.02], [Math.sin(a0) * ri, Math.cos(a0) * ri, 0.06]]);
    }
    for (let i = 0; i < 24; i++) {
      const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
      c.viga('MetalOrnaments', [Math.sin(a0) * 1.55, Math.cos(a0) * 1.55, 0.05], [Math.sin(a1) * 1.55, Math.cos(a1) * 1.55, 0.05], 0.12);
    }
    c.cilindro('MetalOrnaments', [0, 0, 0], 0.32, 0.1, 8);
  });
  c.cilindro('MetalOrnaments', [0, 2 * P + 4.6, 5.5], 0.04, 1.3, 4);
  c.poligono('MetalOrnaments', [[0, 2 * P + 5.6, 5.5], [0.7, 2 * P + 5.6, 5.5], [0.5, 2 * P + 5.85, 5.5], [0, 2 * P + 5.8, 5.5]]);
  chimenea(c, -4, 2 * P + 1.0, -3.5, 3);
  c.colocar(K('Banner_1'), { en: [-5.9, 4.2, 6.05] });
  c.ancla('puerta', [0, 0, 6]);
}

// ---------------------------------------------------------------------------------------------------------------
// Robledo

function jabaliTuerto(c: Constructor): void {
  // El Jabalí Tuerto: 12 × 10, planta de piedra y buhardilla bajo un gran tejado de paja, chimenea lateral grande.
  zocalo(c, 12, 10, 0.3);
  cuerpo(c, { ancho: 12, fondo: 10, y: 0, muro: 'piedra', puerta: 'Door_4_Round', postigos: true, lados: { frente: 'V-RQ-V', fondo: '-V--V-', dcha: 'V-V-V', izda: '-V-V-' } });
  tejadoGen(c, { ancho: 10, largo: 12, y: P + T, alto: 4.7, eje: 'x', mat: 'Paja', vuelo: 0.8, grosor: 0.4 });
  // Chimenea grande de piedra en el costal izquierdo.
  c.caja('UnevenBrick', [-6.15, 0, -1], [0.7, 2.6, 2.0], { sin: ['abajo'] });
  c.revolucion('UnevenBrick', [-6.15, 2.6, -1], [[0.7, 0], [0.5, 1.0], [0.45, 4.9]], 4);
  c.ancla('humo', [-6.15, 7.7, -1]);
  cartelColgante(c, 2.5, 2.8, 5.05);
  for (const x of [-4.2, 4.2]) {
    c.colocar(K('Lantern_Wall'), { en: [x, 1.4, 4.95] });
    c.ancla('luz', [x, 2.0, 6]);
  }
  c.colocar(K('Barrel'), { en: [-5.2, 0, 5.6] });
  c.colocar(K('Bench'), { en: [4.0, 0, 5.9] });
  c.ancla('puerta', [1, 0, 5]);
}

function casaAlcaldesa(c: Constructor): void {
  // 10 × 8, dos plantas (la de arriba algo más baja), teja, porche con banco y macetas.
  zocalo(c, 10, 8, 0.3);
  cuerpo(c, { ancho: 10, fondo: 8, y: 0, muro: 'piedra', postigos: true, lados: { frente: 'V-P-V', fondo: '-V-V-', dcha: 'V--V', izda: '-V-V' } });
  cuerpo(c, { ancho: 10, fondo: 8, y: P, alto: 2.6, muro: 'entramado', postigos: true, lados: { frente: 'VG-GV', fondo: 'G-V-G', dcha: 'GVVG', izda: 'G-VG' } });
  tejadoKit(c, { ancho: 8, largo: 10, y: P + 2.6, alto: 2.4, eje: 'x' });
  c.poligono('RoundTiles', [[-2, 2.4, 5.4], [2, 2.4, 5.4], [2, 3.05, 4.05], [-2, 3.05, 4.05]]);
  for (const s of [-1, 1]) c.caja('WoodTrim', [s * 1.9, 0, 5.25], [0.18, 2.4, 0.18], { banda: BANDA.maderaOscura });
  c.colocar(K('Bench'), { en: [-3, 0, 4.7] });
  chimenea(c, 3.5, P + 2.6 + 0.4, -1.5, 2.2);
  c.ancla('puerta', [0, 0, 4]);
}

function molino(c: Constructor): void {
  // Molino de agua de Garet: 8 × 8, dos plantas de piedra, tejado de teja; la rueda (`rueda-molino`) se cuelga del
  // ancla `rueda` en el costado +X, con su caz de madera por encima.
  zocalo(c, 8, 8, 0.3);
  cuerpo(c, { ancho: 8, fondo: 8, y: 0, muro: 'piedra', puerta: 'Door_8_Flat', lados: { frente: 'VP-V', fondo: '-V--', dcha: '-v--', izda: '-V-V' } });
  cuerpo(c, { ancho: 8, fondo: 8, y: P, muro: 'piedra', postigos: true, lados: { frente: '-RR-', fondo: '-V--', dcha: '-v-v', izda: 'V--V' } });
  tejadoKit(c, { ancho: 8, largo: 8, y: 2 * P, alto: 3.6, eje: 'z' });
  // Eje y cojinete de la rueda en el costado +X; caz (canal) que llega por arriba.
  c.viga('WoodTrim', [4.0, 3.2, 0.5], [5.2, 3.2, 0.5], 0.35, { banda: BANDA.maderaOscura });
  c.caja('RockTrim', [6.9, 0, 0.5], [0.6, 3.0, 0.8], { sin: ['abajo'], banda: BANDA.piedraBloques });
  c.caja('WoodTrim', [5.7, 6.35, -2.2], [1.0, 0.12, 5.6], { banda: BANDA.maderaTablas });
  for (const s of [-1, 1]) c.caja('WoodTrim', [5.7 + s * 0.5, 6.35, -2.2], [0.08, 0.4, 5.6], { banda: BANDA.maderaTablas });
  for (const z of [-4.4, -2]) c.caja('WoodTrim', [5.7, 0, z], [0.2, 6.35, 0.2], { banda: BANDA.maderaOscura });
  chimenea(c, -2.5, 2 * P + 1.1, -2.2, 2.2);
  c.ancla('rueda', [5.9, 3.2, 0.5]);
  c.ancla('puerta', [0, 0, 4]);
}

/** Hollín: más negro arriba y en manchas (posición del mundo). */
function hollin(x: number, y: number, z: number): Color {
  const ruido = Math.sin(x * 1.7 + z * 0.9) * Math.sin(z * 2.3 - x * 0.7) * 0.5 + 0.5;
  const k = Math.max(0.12, 0.75 - y * 0.13 - ruido * 0.35);
  return [k, k * 0.93, k * 0.88];
}

function granjaFerran(c: Constructor): void {
  // Granja de los Ferrán, QUEMADA: casa de 8 × 10 con paredes ennegrecidas, tejado medio hundido con las vigas a la
  // vista, y el esqueleto carbonizado del granero (6 × 10). Anclas `humo` para la columna negra.
  const r = new Rng(13);
  const tinte: Tinte = hollin;
  c.en([-3, 0, 0], 0, () => {
    zocalo(c, 8, 10, 0.3, 'UnevenBrick', tinte);
    cuerpo(c, { ancho: 8, fondo: 10, y: 0, muro: 'entramado', tinte, interior: true, lados: { frente: 'V_PV', dcha: '-V_-V', fondo: 'V-_-', izda: '-V-V-' } });
    // Tejado: falta un buen trozo de la mitad derecha (agujero) y la zona del fondo se ha hundido.
    tejadoKit(c, { ancho: 8, largo: 10, y: P, alto: 3.2, eje: 'z', tinte, filtro: (p) => !(p.x > 0.4 && p.z > -3.2 && p.z < 2.6) && !(p.x < -0.4 && p.z > 0.5 && p.z < 2.2) });
    // Vigas carbonizadas a la vista y alguna caída.
    for (let i = 0; i < 5; i++) {
      const z = -3.6 + i * 1.8;
      c.viga('WoodTrim', [0, P + 3.1, z], [3.9, P + 0.05, z + (r.next() - 0.5) * 0.4], 0.2, { tinte: [0.12, 0.1, 0.09], banda: BANDA.maderaOscura });
    }
    c.viga('WoodTrim', [0, P + 3.15, -5], [0, P + 3.15, 5], 0.25, { tinte: [0.12, 0.1, 0.09], banda: BANDA.maderaOscura });
    c.viga('WoodTrim', [1.5, 0.2, 2], [3.6, 2.4, -1.5], 0.22, { tinte: [0.1, 0.09, 0.08], banda: BANDA.maderaOscura });
    chimenea(c, -2.5, P + 0.8, -2.5, 2.2, tinte);
    for (let i = 0; i < 8; i++) c.colocar(K(`Prop_Brick${1 + (i % 4)}`), { en: [r.next() * 3 - 0.5, 0.05, 5.4 + r.next() * 1.2], giro: r.next() * 360, esc: 1.6, tinte: [0.3, 0.28, 0.27] });
    c.ancla('humo', [2, P + 1.5, 0]);
  });
  // Granero: esqueleto de postes y vigas quemados, con restos de tablas.
  c.en([4, 0, 0], 0, () => {
    const negro: Color = [0.13, 0.11, 0.1];
    for (const x of [-2.8, 2.8]) for (const z of [-4.8, -1.6, 1.6, 4.8]) {
      const alto = 3.4 - r.next() * (x > 0 ? 2.2 : 0.6);
      c.caja('WoodTrim', [x, 0, z], [0.3, alto, 0.3], { tinte: negro, banda: BANDA.maderaOscura });
    }
    c.viga('WoodTrim', [-2.8, 3.3, -4.8], [-2.8, 3.1, 4.8], 0.28, { tinte: negro, banda: BANDA.maderaOscura });
    c.viga('WoodTrim', [-2.8, 3.3, -4.8], [0, 5.3, -4.8], 0.24, { tinte: negro, banda: BANDA.maderaOscura });
    c.viga('WoodTrim', [-2.8, 3.2, 1.6], [-0.3, 5.0, 1.6], 0.24, { tinte: negro, banda: BANDA.maderaOscura });
    c.viga('WoodTrim', [2.8, 1.2, -1.6], [-0.5, 0.15, 3.5], 0.26, { tinte: negro, banda: BANDA.maderaOscura });
    for (let i = 0; i < 6; i++) c.caja('WoodTrim', [-2.85, 0, -4.2 + i * 0.5], [0.08, 1.2 + r.next() * 1.4, 0.45], { tinte: negro, banda: BANDA.maderaTablas });
    c.caja('Paja', [1, 0, -3], [2.5, 0.35, 2.2], { tinte: [0.22, 0.2, 0.18], dens: 0.8 });
    c.ancla('humo', [0, 2, -2]);
  });
  c.ancla('puerta', [-3, 0, 5]);
}

function capilla(c: Constructor): void {
  // Capilla vieja del Alba: 8 × 12 de piedra gastada, espadaña con campana sobre la fachada, tejado del fondo caído.
  const tinte: Color = [0.82, 0.8, 0.76];
  zocalo(c, 8, 12, 0.3, 'UnevenBrick', tinte);
  cuerpo(c, { ancho: 8, fondo: 12, y: 0, muro: 'piedra', tinte, puerta: 'Door_8_Round', lados: { frente: '-Q--', fondo: '-v--', dcha: '-v-v-v', izda: '-v-v-v' } });
  cuerpo(c, { ancho: 8, fondo: 12, y: P, alto: 1.8, muro: 'piedra', tinte, lados: { frente: '----', fondo: '----', dcha: '------', izda: '------' } });
  // Tejado solo sobre la parte delantera (la trasera se derrumbó): vigas sueltas detrás.
  tejadoGen(c, { ancho: 8, largo: 7, y: P + 1.8 + T, alto: 3, eje: 'z', mat: 'RoundTiles', vuelo: 0.4, en: [0, 0, 2.5], tinte, matHastial: 'UnevenBrick' });
  for (let i = 0; i < 3; i++) c.viga('WoodTrim', [-3.8, P + 1.9, -1.5 - i * 1.5], [0, P + 4.6 - i * 0.6, -1.5 - i * 1.5], 0.18, { tinte: [0.45, 0.4, 0.36], banda: BANDA.maderaOscura });
  // Espadaña: muro sobre el hastial delantero con hueco y campana.
  c.en([0, P + 1.8, 6.0], 0, () => {
    c.caja('UnevenBrick', [0, 0, 0], [3.0, 5.2, 0.6], { tinte });
    c.caja('Ventana', [0, 3.0, 0], [1.0, 1.4, 0.62]);
    c.revolucion('Trim_Metal', [0, 3.2, 0.0], [[0.05, 1.0], [0.3, 0.85], [0.42, 0.25], [0.5, 0.1]], 10, { tinte: [0.6, 0.5, 0.3] });
    c.revolucion('UnevenBrick', [0, 5.2, 0], [[0.9, 0], [0.005, 0.8]], 4, { tinte });
  });
  c.colocar(K('Prop_Vine6'), { en: [-2, 3.2, 6.1] });
  c.ancla('puerta', [-1, 0, 6]);
}

export const RECETAS_EDIFICIOS: Record<IdEdificio, Receta> = {
  'casa-estrecha': casaEstrecha,
  'casa-ancha': casaAncha,
  'casa-soportal': casaSoportal,
  'casa-tienda': casaTienda,
  'casa-esquina': casaEsquina,
  'casa-noble': casaNoble,
  'casa-aldea-teja': casaAldeaTeja,
  'casa-aldea-paja': casaAldeaPaja,
  'casa-aldea-larga': casaAldeaLarga,
  'casa-nortena': casaNortena,
  'casa-elfica': casaElfica,
  'tienda-orca': tiendaOrca,
  palacio,
  'grifo-dorado': grifoDorado,
  botica,
  templo,
  forja,
  cuartel,
  'casa-consejo': casaConsejo,
  orfanato,
  establos,
  'rosa-vientos': rosaVientos,
  'jabali-tuerto': jabaliTuerto,
  'casa-alcaldesa': casaAlcaldesa,
  molino,
  'granja-ferran': granjaFerran,
  capilla,
};

void sinInterior;
void losa;

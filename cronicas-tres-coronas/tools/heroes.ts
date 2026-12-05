/**
 * Tubería de personajes heroicos (entrega 1b): monta héroes y NPC con los packs CC0 de Quaternius.
 *
 *   npm run assets:heroes      (lee assets-raw/quaternius/, escribe public/assets/personajes/heroes/)
 *
 * assets-raw/ no se sube al repo (~550 MB). Para regenerar, descomprimir en assets-raw/quaternius/ las versiones
 * «Standard» (gratuitas, CC0) de itch.io/quaternius:
 *   ubc/       Universal Base Characters[Standard].zip
 *   outfits/   Modular Character Outfits - Fantasy[Standard].zip
 *   anims/     Universal Animation Library[Standard].zip
 *   anims2/    Universal Animation Library 2[Standard].zip
 *
 * Por cada receta de src/content/personajes-heroicos.ts:
 * - Esqueleto maestro: el del traje (cuerpo «Regular» del pack, 65 huesos). Toda malla se «rehornea» a ese
 *   esqueleto (v' = Σ w·inv(IBMmaestro)·IBMorigen·v), así comparten una sola piel.
 * - Cabeza: del cuerpo «superhéroe» se quedan solo los triángulos de la cabeza y el cuello (el traje tapa el
 *   resto; el pack lo recomienda así). Las razas deforman la cabeza (orejas, mandíbula, hocico) y añaden piezas
 *   propias (colmillos, cuernos) pegadas al hueso Head.
 * - Una sola malla y un solo material por personaje: todas las texturas van a un atlas (color 1024, normales y
 *   ORM 512), con tintes por receta y raza. → 1 llamada de dibujo por personaje.
 * - LOD: segunda malla simplificada (meshoptimizer) para ~25 m o más, en el mismo archivo.
 * - Animaciones: subconjunto de UAL1 + UAL2 en `animaciones-heroicas.glb`, solo rotaciones (más la traslación de
 *   la pelvis), para poder escalar huesos por raza.
 */
import { NodeIO, Document, type Node as GNode, type Primitive, type Skin, type Animation, type Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, quantize, meshopt, resample, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp, { type OverlayOptions } from 'sharp';
import * as THREE from 'three';
import { mkdirSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  RECETAS_HEROICAS,
  PIEL_POR_RAZA,
  type IdHeroico,
  type PiezaTraje,
  type RecetaHeroica,
  type RazaHeroica,
  type Tinte,
} from '../src/content/personajes-heroicos';
import { CLIPS_HEROICOS } from '../src/actors/clips-heroicos';
import { capaProcedural, esqueletoProcedural, type PiezaProcedural } from './piezas-procedurales';

const RAW = 'assets-raw/quaternius';
const UBC = `${RAW}/ubc/Universal Base Characters[Standard]`;
const CUERPOS = `${UBC}/Base Characters/Godot - UE`;
const PELOS = `${UBC}/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)`;
const TRAJES = `${RAW}/outfits/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits`;
const ANIMS = [
  `${RAW}/anims/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb`,
  `${RAW}/anims2/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb`,
];
const SALIDA = 'public/assets/personajes/heroes';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// ---------------------------------------------------------------------------------------------------------------
// Fuentes

const cache = new Map<string, Promise<Document>>();
function leer(ruta: string): Promise<Document> {
  let p = cache.get(ruta);
  if (!p) {
    p = io.read(ruta);
    cache.set(ruta, p);
  }
  return p;
}

const PREFIJO = { hombre: 'Male', mujer: 'Female' } as const;

/** Mallas del pack para cada pieza (los nombres de hombre y mujer no siempre coinciden). */
function mallasDePieza(p: PiezaTraje, cuerpo: 'hombre' | 'mujer'): { archivo: string; mallas: string[] } {
  const G = PREFIJO[cuerpo];
  const [traje, parte] = p.split('.') as [string, string];
  const T = traje === 'explorador' ? 'Ranger' : 'Peasant';
  const archivo = `${TRAJES}/${G}_${T}.gltf`;
  const m = (s: string): string => `${G}_${T}_${s}`;
  switch (parte) {
    case 'brazos': return { archivo, mallas: [m('Arms')] };
    case 'brazales': return { archivo, mallas: [m('Arms_Bracer')] };
    case 'torso': return { archivo, mallas: [m('Body')] };
    case 'cinturones':
      return { archivo, mallas: cuerpo === 'hombre' ? [m('Body_Belt_1'), m('Body_Belt_1.001')] : [m('Body_Belt_1'), m('Body_Belt_2')] };
    case 'piernas': return { archivo, mallas: [m('Legs')] };
    case 'botas': return { archivo, mallas: [cuerpo === 'hombre' ? m('Feet_Boots') : m('Feet')] };
    case 'pies': return { archivo, mallas: [m('Feet')] };
    case 'capucha': return { archivo, mallas: [m('Head_Hood')] };
    case 'hombreras': return { archivo, mallas: [cuerpo === 'hombre' ? m('Acc_Pauldron') : m('Acc_Pauldrons')] };
  }
  throw new Error(`Pieza desconocida: ${p}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Atlas

type Celda = 'explorador' | 'campesino' | 'cara' | 'manos' | 'pelo1' | 'pelo2' | 'ojos' | 'cuerno' | 'colmillo' | 'hueso' | 'cuenca' | 'capa';
/** Celdas en fracciones del atlas (x, y, ancho, alto); origen arriba a la izquierda, como las UV de glTF. */
const CELDAS: Record<Celda, [number, number, number, number]> = {
  explorador: [0, 0, 0.5, 0.5],
  campesino: [0.5, 0, 0.5, 0.5],
  cara: [0, 0.5, 0.5, 0.5],
  manos: [0.5, 0.5, 0.25, 0.25],
  pelo1: [0.75, 0.5, 0.25, 0.25],
  pelo2: [0.5, 0.75, 0.25, 0.25],
  ojos: [0.75, 0.75, 0.125, 0.125],
  cuerno: [0.875, 0.75, 0.0625, 0.0625],
  colmillo: [0.9375, 0.75, 0.0625, 0.0625],
  cuenca: [0.875, 0.8125, 0.0625, 0.0625],
  hueso: [0.75, 0.875, 0.125, 0.125],
  capa: [0.875, 0.875, 0.125, 0.125],
};
const COLORES_PLANOS: Partial<Record<Celda, readonly [number, number, number]>> = {
  cuerno: [58, 44, 36],
  colmillo: [226, 214, 182],
  hueso: [206, 196, 170],
  cuenca: [22, 18, 16],
};

function celdaDeMaterial(nombre: string): Celda {
  if (nombre === 'MI_Ranger') return 'explorador';
  if (nombre === 'MI_Peasant') return 'campesino';
  if (nombre.startsWith('MI_Superhero')) return 'cara';
  if (nombre.startsWith('MI_Regular')) return 'manos';
  if (nombre === 'MI_Hair_1') return 'pelo1';
  if (nombre === 'MI_Hair_2') return 'pelo2';
  if (nombre === 'MI_Eyes') return 'ojos';
  throw new Error(`Material sin celda: ${nombre}`);
}

interface FuenteCelda {
  color?: string;
  normal?: string;
  rugosidad?: string;
  /** El ORM del traje trae oclusión en R, rugosidad en G y metal en B. */
  orm?: boolean;
  metal: number;
  rugoso: number;
}

/** Rutas absolutas de las texturas de cada material (se leen del propio glTF). */
async function fuenteDeMaterial(ruta: string, nombre: string): Promise<FuenteCelda> {
  const doc = await leer(ruta);
  const mat = doc.getRoot().listMaterials().find((m) => m.getName() === nombre);
  if (!mat) throw new Error(`${nombre} no está en ${ruta}`);
  const dir = ruta.slice(0, ruta.lastIndexOf('/'));
  const uri = (t: ReturnType<typeof mat.getBaseColorTexture>): string | undefined => (t ? join(dir, t.getURI()) : undefined);
  const mr = uri(mat.getMetallicRoughnessTexture());
  return {
    color: uri(mat.getBaseColorTexture()),
    normal: uri(mat.getNormalTexture()),
    rugosidad: mr,
    orm: mr?.includes('_ORM') ?? false,
    metal: mat.getMetallicFactor(),
    rugoso: mat.getRoughnessFactor(),
  };
}

const PIXEL_MARGEN = 2;
const MAX_TRIANGULOS = 20000;

const TEXTURA_CLARA = {
  hombre: `${UBC}/Base Characters/Textures/T_Superhero_Male_Ligh.png`,
  mujer: `${UBC}/Base Characters/Textures/T_Superhero_Female_Light_BaseColor.png`,
} as const;

/** Color medio (RGB) de la zona central de una textura de piel (la cara). */
async function colorMedio(ruta: string): Promise<[number, number, number]> {
  const st = await sharp(ruta).removeAlpha().resize(64, 64).extract({ left: 16, top: 16, width: 32, height: 32 }).stats();
  return [st.channels[0]!.mean, st.channels[1]!.mean, st.channels[2]!.mean];
}
async function razonColor(clara: string, oscura: string): Promise<[number, number, number]> {
  const [a, b] = await Promise.all([colorMedio(clara), colorMedio(oscura)]);
  return [a[0] / b[0], a[1] / b[1], a[2] / b[2]];
}

/** Tinte de una celda: el de la receta más, opcionalmente, un multiplicador por canal (igualar manos y cara). */
type TinteCelda = Tinte & { lineal?: readonly [number, number, number]; escamas?: boolean };

/** Patrón de escamas (SVG) que se multiplica sobre la piel dracónida. */
function svgEscamas(w: number, h: number): Buffer {
  const r = Math.max(3, Math.round(w / 110));
  let c = '';
  for (let y = 0, fila = 0; y < h + r; y += r * 0.8, fila++)
    for (let x = fila % 2 ? r : 0; x < w + r; x += r * 2)
      c += `<circle cx="${x}" cy="${y.toFixed(1)}" r="${r}" fill="url(#g)" stroke="#9a8f86" stroke-width="${Math.max(0.6, r / 9).toFixed(1)}"/>`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><radialGradient id="g" cx="0.5" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfc8c0"/></radialGradient></defs><rect width="100%" height="100%" fill="#ffffff"/>${c}</svg>`,
  );
}
const SIN_TINTE: Tinte = { matiz: 0, saturacion: 1, brillo: 1 };

async function celdaImagen(
  fuente: string | undefined,
  w: number,
  h: number,
  relleno: readonly [number, number, number],
  tinte?: TinteCelda | null,
): Promise<Buffer> {
  if (!fuente || !existsSync(fuente)) {
    return sharp({ create: { width: w, height: h, channels: 3, background: { r: relleno[0], g: relleno[1], b: relleno[2] } } })
      .png()
      .toBuffer();
  }
  let img = sharp(fuente).removeAlpha().resize(w, h, { fit: 'fill', kernel: 'lanczos3' });
  if (tinte?.color) img = sharp(await img.png().toBuffer()).tint({ r: tinte.color[0], g: tinte.color[1], b: tinte.color[2] });
  if (tinte?.lineal) img = sharp(await img.png().toBuffer()).linear([...tinte.lineal], [0, 0, 0]);
  if (tinte) img = img.modulate({ hue: Math.round(tinte.matiz), saturation: tinte.saturacion, brightness: tinte.brillo });
  if (tinte?.escamas) img = sharp(await img.png().toBuffer()).composite([{ input: await sharp(svgEscamas(w, h)).png().toBuffer(), blend: 'multiply' }]);
  return img.png().toBuffer();
}

/** ORM de una celda: R oclusión, G rugosidad, B metal (glTF). */
async function celdaORM(f: FuenteCelda, w: number, h: number): Promise<Buffer> {
  if (f.rugosidad && existsSync(f.rugosidad)) {
    const { data, info } = await sharp(f.rugosidad).removeAlpha().resize(w, h, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
    const c = info.channels;
    const out = Buffer.alloc(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      const r = data[i * c] ?? 255;
      const g = data[i * c + 1] ?? 255;
      const b = data[i * c + 2] ?? 0;
      out[i * 3] = f.orm ? r : 255;
      out[i * 3 + 1] = Math.round(g * f.rugoso);
      out[i * 3 + 2] = f.orm ? Math.round(b * f.metal) : 0;
    }
    return sharp(out, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  }
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: 255, g: Math.round(255 * f.rugoso), b: 0 } } })
    .png()
    .toBuffer();
}

async function construirAtlas(
  usadas: Map<Celda, FuenteCelda>,
  tintes: Partial<Record<Celda, TinteCelda | null>>,
  lado: number,
  tipo: 'color' | 'normal' | 'orm',
  planos: Partial<Record<Celda, readonly [number, number, number]>> = {},
): Promise<Buffer> {
  const capas: OverlayOptions[] = [];
  for (const [celda, f] of usadas) {
    const [x, y, w, h] = CELDAS[celda];
    const W = Math.round(w * lado);
    const H = Math.round(h * lado);
    let buf: Buffer;
    if (tipo === 'color') buf = await celdaImagen(f.color, W, H, planos[celda] ?? COLORES_PLANOS[celda] ?? [128, 128, 128], tintes[celda]);
    else if (tipo === 'normal') buf = await celdaImagen(f.normal, W, H, [128, 128, 255]);
    else buf = await celdaORM(f, W, H);
    capas.push({ input: buf, left: Math.round(x * lado), top: Math.round(y * lado) });
  }
  const fondo = tipo === 'normal' ? { r: 128, g: 128, b: 255 } : tipo === 'orm' ? { r: 255, g: 230, b: 0 } : { r: 90, g: 90, b: 90 };
  return sharp({ create: { width: lado, height: lado, channels: 3, background: fondo } })
    .composite(capas)
    .webp({ quality: tipo === 'color' ? 86 : 82 })
    .toBuffer();
}

// ---------------------------------------------------------------------------------------------------------------
// Geometría

interface Acumulado {
  pos: number[];
  nor: number[];
  uv: number[];
  jnt: number[];
  wgt: number[];
  idx: number[];
}

interface Maestro {
  nombres: string[];
  porNombre: Map<string, number>;
  /** inv(IBM) de cada hueso: matriz de reposo en mundo. */
  reposo: THREE.Matrix4[];
  ibm: THREE.Matrix4[];
  /** Posición de reposo de la cabeza (mundo) y su matriz inversa, para deformar en el espacio de la cabeza. */
  cabeza: THREE.Vector3;
}

function maestroDe(skin: Skin): Maestro {
  const joints = skin.listJoints();
  const arr = skin.getInverseBindMatrices()!.getArray()!;
  const ibm = joints.map((_, i) => new THREE.Matrix4().fromArray(Array.from(arr.slice(i * 16, i * 16 + 16))));
  const reposo = ibm.map((m) => m.clone().invert());
  const nombres = joints.map((j) => j.getName());
  const iHead = nombres.indexOf('Head');
  return {
    nombres,
    porNombre: new Map(nombres.map((n, i) => [n, i])),
    reposo,
    ibm,
    cabeza: new THREE.Vector3().setFromMatrixPosition(reposo[iHead]!),
  };
}

/** Deformación de cabeza por raza, en coordenadas de mundo de reposo (y arriba, +Z hacia la cara). `p` relativo a la cabeza. */
type Deformar = (p: THREE.Vector3) => void;

const suave = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Medidas de la cabeza del pack (relativas al hueso Head en reposo): ojos y ≈ 0,10; punta de la nariz
// (0, 0,06, 0,135); boca y ≈ 0,02; barbilla y ≈ −0,02; orejas |x| ≈ 0,08–0,09, y 0,05–0,13; coronilla y ≈ 0,21.
// Las funciones solo tocan la cara (y > −0,06), así el cuello sigue encajando con el traje.
const DEFORMACIONES: Partial<Record<RazaHeroica, Deformar>> = {
  elfo(p) {
    // Orejas largas: la parte exterior de la oreja sube y va hacia atrás en punta.
    const lado = Math.abs(p.x);
    const f = suave(0.07, 0.088, lado) * suave(0.04, 0.07, p.y) * (1 - suave(0.12, 0.15, p.y)) * (1 - suave(0.03, 0.07, p.z));
    if (f <= 0) return;
    const fuera = lado - 0.07;
    p.y += f * fuera * 4.5;
    p.z -= f * fuera * 2.2;
    p.x += Math.sign(p.x) * f * fuera * 0.8;
  },
  orco(p) {
    const cara = suave(-0.08, -0.04, p.y);
    // Mandíbula ancha y adelantada (por debajo de la nariz).
    const bajo = (1 - suave(0.03, 0.07, p.y)) * cara;
    const delante = suave(-0.04, 0.06, p.z);
    p.x *= 1 + 0.45 * bajo;
    p.z += 0.03 * bajo * delante;
    p.y -= 0.016 * bajo * delante;
    // Nariz chata y ancha.
    const nariz = suave(0.03, 0.05, p.y) * (1 - suave(0.075, 0.095, p.y)) * suave(0.1, 0.125, p.z);
    p.x *= 1 + 0.6 * nariz;
    p.z -= 0.016 * nariz;
    // Arco de las cejas abultado y bajo.
    const ceja = suave(0.105, 0.12, p.y) * (1 - suave(0.14, 0.16, p.y)) * suave(0.07, 0.1, p.z);
    p.z += 0.026 * ceja;
    p.y -= 0.016 * ceja;
    // Frente más baja e inclinada hacia atrás.
    const frente = suave(0.14, 0.19, p.y) * suave(0.0, 0.08, p.z);
    p.z -= 0.022 * frente;
    p.y -= 0.012 * frente;
    // Orejas algo puntiagudas.
    const lado = Math.abs(p.x);
    const oreja = suave(0.075, 0.09, lado) * suave(0.04, 0.07, p.y) * (1 - suave(0.12, 0.15, p.y)) * (1 - suave(0.03, 0.07, p.z));
    p.y += oreja * (lado - 0.075) * 2.2;
    p.z -= oreja * (lado - 0.075) * 1.5;
  },
  draconido(p) {
    const cara = suave(-0.08, -0.03, p.y);
    // Hocico: boca y nariz hacia delante, más estrecho.
    const bajo = (1 - suave(0.075, 0.105, p.y)) * cara;
    const delante = suave(0.02, 0.11, p.z);
    // Más largo en el centro que en los lados: hocico redondeado, no una tabla.
    const centro = 1 - suave(0.0, 0.06, Math.abs(p.x)) * 0.55;
    const empuje = 0.085 * bajo * delante * centro;
    p.z += empuje;
    p.x *= 1 - 0.2 * bajo * delante;
    p.y += 0.01 * bajo * delante;
    // Sin nariz ni labios humanos: se aplanan contra el hocico.
    const nariz = suave(0.035, 0.05, p.y) * (1 - suave(0.075, 0.09, p.y)) * suave(0.11, 0.135, p.z - empuje);
    p.z -= 0.022 * nariz;
    p.x *= 1 - 0.3 * nariz;
    const labios = (1 - suave(0.0, 0.035, p.y)) * suave(-0.03, 0.0, p.y) * suave(0.1, 0.12, p.z - empuje);
    p.z -= 0.012 * labios;
    // Arcos de las cejas marcados (sin cejas de pelo).
    const ceja = suave(0.105, 0.12, p.y) * (1 - suave(0.14, 0.16, p.y)) * suave(0.07, 0.1, p.z);
    p.z += 0.02 * ceja;
    p.y -= 0.006 * ceja;
    // Cráneo algo más largo hacia atrás.
    const atras = 1 - suave(-0.07, -0.01, p.z);
    p.z -= 0.028 * atras * suave(0.08, 0.17, p.y);
    // Sin orejas: se pegan al cráneo.
    const lado = Math.abs(p.x);
    const oreja = suave(0.07, 0.09, lado) * suave(0.04, 0.07, p.y) * (1 - suave(0.12, 0.15, p.y)) * (1 - suave(0.03, 0.07, p.z));
    p.x -= Math.sign(p.x) * oreja * (lado - 0.07) * 1.1;
  },
};

/** Cono (colmillo o cuerno) curvado, pegado al hueso Head. Devuelve triángulos en coordenadas relativas a la cabeza. */
function cono(
  base: THREE.Vector3,
  dir: THREE.Vector3,
  curva: THREE.Vector3,
  largo: number,
  radio: number,
  segmentos = 6,
  anillos = 4,
): { pos: THREE.Vector3[]; nor: THREE.Vector3[]; idx: number[] } {
  const pos: THREE.Vector3[] = [];
  const nor: THREE.Vector3[] = [];
  const idx: number[] = [];
  const centros: THREE.Vector3[] = [];
  for (let a = 0; a <= anillos; a++) {
    const t = a / anillos;
    centros.push(base.clone().addScaledVector(dir, largo * t).addScaledVector(curva, largo * t * t));
  }
  for (let a = 0; a <= anillos; a++) {
    const t = a / anillos;
    const c = centros[a]!;
    const sig = centros[Math.min(anillos, a + 1)]!;
    const ant = centros[Math.max(0, a - 1)]!;
    const eje = sig.clone().sub(ant).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(eje);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    const v = eje.clone().cross(u).normalize();
    const r = radio * (1 - t) + 0.0008;
    for (let s = 0; s < segmentos; s++) {
      const ang = (s / segmentos) * Math.PI * 2;
      const n = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
      pos.push(c.clone().addScaledVector(n, r));
      nor.push(n);
    }
  }
  for (let a = 0; a < anillos; a++)
    for (let s = 0; s < segmentos; s++) {
      const i0 = a * segmentos + s;
      const i1 = a * segmentos + ((s + 1) % segmentos);
      const j0 = i0 + segmentos;
      const j1 = i1 + segmentos;
      idx.push(i0, i1, j1, i0, j1, j0);
    }
  return { pos, nor, idx };
}

/** Piezas propias por raza (posiciones relativas al hueso Head en reposo). */
function piezasDeRaza(raza: RazaHeroica): { celda: Celda; pos: THREE.Vector3[]; nor: THREE.Vector3[]; idx: number[] }[] {
  const out: { celda: Celda; pos: THREE.Vector3[]; nor: THREE.Vector3[]; idx: number[] }[] = [];
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  if (raza === 'orco') {
    // Colmillos inferiores: salen del labio de abajo hacia arriba, por fuera de la boca.
    for (const s of [-1, 1]) {
      out.push({ celda: 'colmillo', ...cono(V(0.03 * s, 0.012, 0.128), V(0.25 * s, 1, 0.3).normalize(), V(0, 0, 0.2), 0.05, 0.0105) });
    }
  }
  if (raza === 'draconido') {
    for (const s of [-1, 1]) {
      // Par grande desde la frente hacia atrás y arriba; par pequeño detrás de las sienes.
      out.push({ celda: 'cuerno', ...cono(V(0.045 * s, 0.17, 0.05), V(0.2 * s, 0.35, -1).normalize(), V(0, 0.55, 0), 0.15, 0.019, 7, 6) });
      out.push({ celda: 'cuerno', ...cono(V(0.072 * s, 0.13, -0.02), V(0.45 * s, 0.05, -1).normalize(), V(0, 0.35, 0), 0.08, 0.011) });
      // Púas en las mejillas, hacia atrás.
      out.push({ celda: 'cuerno', ...cono(V(0.075 * s, 0.05, 0.03), V(0.6 * s, 0.1, -1).normalize(), V(0, 0, 0), 0.045, 0.008) });
    }
    // Cresta: púas por la línea media, de la frente a la nuca.
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const ang = 0.35 + t * 2.1;
      const base = V(0, 0.1 + Math.sin(ang) * 0.115, 0.0 + Math.cos(ang) * 0.1);
      const fuera = V(0, Math.sin(ang), Math.cos(ang)).normalize();
      out.push({ celda: 'cuerno', ...cono(base, fuera.lerp(V(0, 0.2, -1), 0.45).normalize(), V(0, 0, -0.3), 0.045 - t * 0.015, 0.009, 5, 3) });
    }
  }
  return out;
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _acc = new THREE.Vector3();
const _accN = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _m3 = new THREE.Matrix3();

/**
 * Añade una primitiva al acumulado, rehorneada al esqueleto maestro y con las UV llevadas a su celda del atlas.
 * `filtro` decide qué triángulos se quedan (por pesos de sus vértices).
 */
function anadirPrimitiva(
  acc: Acumulado,
  prim: Primitive,
  skin: Skin,
  maestro: Maestro,
  celda: Celda,
  deformar: Deformar | undefined,
  filtro?: (pesoCabeza: number) => boolean,
  cuerpoEntero = false,
): void {
  const P = prim.getAttribute('POSITION')!;
  const N = prim.getAttribute('NORMAL')!;
  const UV = prim.getAttribute('TEXCOORD_0')!;
  const J = prim.getAttribute('JOINTS_0')!;
  const W = prim.getAttribute('WEIGHTS_0')!;
  const I = prim.getIndices();
  const joints = skin.listJoints();
  const arr = skin.getInverseBindMatrices()!.getArray()!;
  const mapa = joints.map((j) => maestro.porNombre.get(j.getName()));
  // Matriz de rehorneado por hueso: reposo maestro · IBM origen.
  const rehorno = joints.map((_, i) => {
    const ibmO = new THREE.Matrix4().fromArray(Array.from(arr.slice(i * 16, i * 16 + 16)));
    const k = mapa[i];
    if (k === undefined) throw new Error(`Hueso ${joints[i]!.getName()} no está en el maestro`);
    return maestro.reposo[k]!.clone().multiply(ibmO);
  });
  const iHead = maestro.porNombre.get('Head')!;
  const iNeck = maestro.porNombre.get('neck_01')!;
  const [cx, cy, cw, ch] = CELDAS[celda];
  const margen = PIXEL_MARGEN / 1024;
  const base = acc.pos.length / 3;
  const n = P.getCount();
  const pesoCabeza: number[] = new Array<number>(n);
  const e4 = [0, 0, 0, 0];
  const w4 = [0, 0, 0, 0];
  const e3 = [0, 0, 0];
  const e2 = [0, 0];
  for (let i = 0; i < n; i++) {
    P.getElement(i, e3);
    _v.set(e3[0]!, e3[1]!, e3[2]!);
    N.getElement(i, e3);
    _n.set(e3[0]!, e3[1]!, e3[2]!);
    J.getElement(i, e4);
    W.getElement(i, w4);
    _acc.set(0, 0, 0);
    _accN.set(0, 0, 0);
    let suma = 0;
    let cabeza = 0;
    const jm = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const w = w4[k]!;
      const jo = e4[k]!;
      const jmK = mapa[jo] ?? 0;
      jm[k] = jmK;
      if (w <= 0) continue;
      suma += w;
      if (jmK === iHead) cabeza += w;
      if (jmK === iNeck) cabeza += w * 0.5;
      _m.copy(rehorno[jo]!);
      _acc.addScaledVector(_v.clone().applyMatrix4(_m), w);
      _m3.getNormalMatrix(_m);
      _accN.addScaledVector(_n.clone().applyMatrix3(_m3), w);
    }
    if (suma > 0) {
      _acc.multiplyScalar(1 / suma);
      _accN.normalize();
    } else {
      _acc.copy(_v);
      _accN.copy(_n);
    }
    pesoCabeza[i] = cabeza / (suma || 1);
    if (deformar) {
      // Deformación en el espacio de la cabeza, ponderada por cuánto sigue el vértice al hueso Head.
      let wHead = 0;
      for (let k = 0; k < 4; k++) if (jm[k] === iHead) wHead += w4[k]!;
      wHead /= suma || 1;
      if (cuerpoEntero) wHead = 1;
      if (wHead > 0.01) {
        const rel = _acc.clone().sub(maestro.cabeza);
        const def = rel.clone();
        deformar(def);
        _acc.addScaledVector(def.sub(rel), wHead);
        // Normales: aproximación por diferencias finitas.
        const r2 = rel.clone().addScaledVector(_accN, 0.004);
        const d2 = r2.clone();
        deformar(d2);
        const nueva = d2.sub(def.add(rel)).normalize();
        if (nueva.lengthSq() > 0.5) _accN.lerp(nueva, wHead).normalize();
      }
    }
    acc.pos.push(_acc.x, _acc.y, _acc.z);
    acc.nor.push(_accN.x, _accN.y, _accN.z);
    UV.getElement(i, e2);
    const u = Math.min(1 - margen / cw, Math.max(margen / cw, e2[0]!));
    const v = Math.min(1 - margen / ch, Math.max(margen / ch, e2[1]!));
    acc.uv.push(cx + u * cw, cy + v * ch);
    acc.jnt.push(jm[0]!, jm[1]!, jm[2]!, jm[3]!);
    const s = suma || 1;
    acc.wgt.push(w4[0]! / s, w4[1]! / s, w4[2]! / s, w4[3]! / s);
  }
  const tris = I ? I.getCount() : n;
  for (let t = 0; t < tris; t += 3) {
    const a = I ? I.getScalar(t) : t;
    const b = I ? I.getScalar(t + 1) : t + 1;
    const c = I ? I.getScalar(t + 2) : t + 2;
    if (filtro && !(filtro(pesoCabeza[a]!) && filtro(pesoCabeza[b]!) && filtro(pesoCabeza[c]!))) continue;
    acc.idx.push(base + a, base + b, base + c);
  }
}

function anadirPieza(acc: Acumulado, maestro: Maestro, pieza: ReturnType<typeof piezasDeRaza>[number]): void {
  const iHead = maestro.porNombre.get('Head')!;
  const [cx, cy, cw, ch] = CELDAS[pieza.celda];
  const base = acc.pos.length / 3;
  for (let i = 0; i < pieza.pos.length; i++) {
    const p = pieza.pos[i]!.clone().add(maestro.cabeza);
    const nn = pieza.nor[i]!;
    acc.pos.push(p.x, p.y, p.z);
    acc.nor.push(nn.x, nn.y, nn.z);
    acc.uv.push(cx + cw * 0.5, cy + ch * 0.5);
    acc.jnt.push(iHead, 0, 0, 0);
    acc.wgt.push(1, 0, 0, 0);
  }
  for (const k of pieza.idx) acc.idx.push(base + k);
}

/** Pieza generada por código (huesos, capa): ya está en el espacio de reposo del maestro. */
function anadirProcedural(acc: Acumulado, maestro: Maestro, pieza: PiezaProcedural): void {
  const [cx, cy, cw, ch] = CELDAS[pieza.celda];
  const base = acc.pos.length / 3;
  for (let i = 0; i < pieza.pos.length; i++) {
    const p = pieza.pos[i]!;
    const nn = pieza.nor[i]!;
    acc.pos.push(p.x, p.y, p.z);
    acc.nor.push(nn.x, nn.y, nn.z);
    acc.uv.push(cx + cw * 0.5, cy + ch * 0.5);
    const pesos = pieza.pesos[i]!;
    const j = [0, 0, 0, 0];
    const w = [0, 0, 0, 0];
    pesos.forEach(([nombre, peso], k) => {
      const idx = maestro.porNombre.get(nombre);
      if (idx === undefined) throw new Error(`Hueso ${nombre} no está en el maestro`);
      j[k] = idx;
      w[k] = peso;
    });
    acc.jnt.push(...j);
    acc.wgt.push(...w);
  }
  // Orientación: cada triángulo mira hacia donde apuntan sus normales (el material es de doble cara y, si el orden
  // estuviera al revés, three invertiría la normal y la pieza se vería iluminada desde dentro).
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let t = 0; t < pieza.idx.length; t += 3) {
    const [a, b, c] = [pieza.idx[t]!, pieza.idx[t + 1]!, pieza.idx[t + 2]!];
    e1.subVectors(pieza.pos[b]!, pieza.pos[a]!);
    e2.subVectors(pieza.pos[c]!, pieza.pos[a]!);
    const geo = e1.cross(e2);
    const media = pieza.nor[a]!.clone().add(pieza.nor[b]!).add(pieza.nor[c]!);
    if (geo.dot(media) < 0) acc.idx.push(base + a, base + c, base + b);
    else acc.idx.push(base + a, base + b, base + c);
  }
}

/** Primitivas con piel de un documento, con su piel y su celda. */
function primitivasDe(doc: Document, mallas?: string[]): { prim: Primitive; skin: Skin; malla: string; material: string }[] {
  const out: { prim: Primitive; skin: Skin; malla: string; material: string }[] = [];
  for (const nodo of doc.getRoot().listNodes()) {
    const mesh = nodo.getMesh();
    const skin = nodo.getSkin();
    if (!mesh || !skin) continue;
    if (mallas && !mallas.includes(mesh.getName())) continue;
    for (const prim of mesh.listPrimitives()) out.push({ prim, skin, malla: mesh.getName(), material: prim.getMaterial()?.getName() ?? '' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Personaje

interface Medidas {
  id: string;
  triangulos: number;
  trianglesLod: number;
  kb: number;
}

async function exportarHeroe(id: IdHeroico, receta: RecetaHeroica): Promise<Medidas> {
  const G = PREFIJO[receta.cuerpo];
  // Esqueleto maestro: el del traje (cualquier traje del mismo cuerpo comparte esqueleto).
  const docMaestro = await leer(`${TRAJES}/${G}_Peasant.gltf`);
  const skinMaestro = docMaestro.getRoot().listSkins()[0]!;
  const maestro = maestroDe(skinMaestro);
  const deformar = DEFORMACIONES[receta.raza];

  const acc: Acumulado = { pos: [], nor: [], uv: [], jnt: [], wgt: [], idx: [] };
  const usadas = new Map<Celda, FuenteCelda>();
  const piel = receta.piel ?? 'clara';
  const usar = async (ruta: string, material: string): Promise<Celda> => {
    const c = celdaDeMaterial(material);
    if (!usadas.has(c)) usadas.set(c, await fuenteDeMaterial(ruta, material));
    return c;
  };

  // Cabeza (y cuello) del cuerpo superhéroe; cejas y ojos enteros.
  const rutaCuerpo = `${CUERPOS}/Superhero_${G}_FullBody.gltf`;
  const docCuerpo = await leer(rutaCuerpo);
  const sinCejas = receta.raza === 'draconido';
  const huesos = receta.raza === 'esqueleto';
  const reposo = (n: string): THREE.Vector3 => {
    const i = maestro.porNombre.get(n);
    if (i === undefined) throw new Error(`Hueso ${n} no está en el maestro`);
    return new THREE.Vector3().setFromMatrixPosition(maestro.reposo[i]!);
  };
  if (huesos) {
    // No-muerto: sin carne; huesos generados sobre el esqueleto de animación.
    for (const pz of esqueletoProcedural(reposo)) {
      if (!usadas.has(pz.celda)) usadas.set(pz.celda, { metal: 0, rugoso: pz.celda === 'hueso' ? 0.7 : 1 });
      anadirProcedural(acc, maestro, pz);
    }
  }
  for (const { prim, skin, material } of huesos ? [] : primitivasDe(docCuerpo)) {
    if (sinCejas && material.startsWith('MI_Hair')) continue;
    const celda = await usar(rutaCuerpo, material);
    const esPiel = celda === 'cara';
    anadirPrimitiva(acc, prim, skin, maestro, celda, deformar, esPiel ? (w) => w >= 0.45 : undefined, true);
  }
  // Traje.
  for (const pieza of receta.piezas) {
    const { archivo, mallas } = mallasDePieza(pieza, receta.cuerpo);
    const doc = await leer(archivo);
    const prims = primitivasDe(doc, mallas);
    if (prims.length === 0) throw new Error(`${id}: la pieza ${pieza} no tiene mallas (${mallas.join(', ')})`);
    for (const { prim, skin, material } of prims) anadirPrimitiva(acc, prim, skin, maestro, await usar(archivo, material), undefined);
  }
  // Pelo.
  for (const p of receta.pelo) {
    const ruta = `${PELOS}/${p}.gltf`;
    const doc = await leer(ruta);
    for (const { prim, skin, material } of primitivasDe(doc)) anadirPrimitiva(acc, prim, skin, maestro, await usar(ruta, material), undefined);
  }
  // Capa.
  if (receta.capa) {
    usadas.set('capa', { metal: 0, rugoso: 0.9 });
    anadirProcedural(acc, maestro, capaProcedural(reposo));
  }
  // Piezas de raza.
  for (const pz of piezasDeRaza(receta.raza)) {
    if (!usadas.has(pz.celda)) usadas.set(pz.celda, { metal: 0, rugoso: pz.celda === 'cuerno' ? 0.55 : 0.4 });
    anadirPieza(acc, maestro, pz);
  }

  // Documento de salida: esqueleto del maestro (copiado) + una malla + un material.
  const doc = new Document();
  const buf = doc.createBuffer();
  const escena = doc.createScene(id);
  const copias = new Map<GNode, GNode>();
  const copiar = (n: GNode): GNode => {
    const c = doc.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
    copias.set(n, c);
    for (const h of n.listChildren()) c.addChild(copiar(h));
    return c;
  };
  const raizEsq = docMaestro.getRoot().listScenes()[0]!.listChildren().find((n) => n.listChildren().length > 0 && !n.getMesh());
  if (!raizEsq) throw new Error('No encuentro la armadura del traje');
  const armadura = copiar(raizEsq);
  escena.addChild(armadura);
  const skin = doc.createSkin('piel');
  const ibmArr = new Float32Array(maestro.ibm.length * 16);
  maestro.ibm.forEach((m, i) => ibmArr.set(m.elements, i * 16));
  skin.setInverseBindMatrices(doc.createAccessor('ibm').setType('MAT4').setArray(ibmArr).setBuffer(buf));
  for (const j of skinMaestro.listJoints()) skin.addJoint(copias.get(j)!);
  skin.setSkeleton(copias.get(skinMaestro.listJoints()[0]!)!);

  // Piel clara: la cara usa la textura «Light» del pack; las manos (solo vienen oscuras) se multiplican por la
  // razón de colores medios clara/oscura de la cara.
  let lineal: [number, number, number] | undefined;
  const cara = usadas.get('cara');
  if (piel === 'clara' && cara?.color) {
    const clara = TEXTURA_CLARA[receta.cuerpo];
    lineal = await razonColor(clara, cara.color);
    cara.color = clara;
  }
  const raza = PIEL_POR_RAZA[receta.raza];
  const tintes: Partial<Record<Celda, TinteCelda | null>> = {
    explorador: receta.tintes?.explorador ?? null,
    campesino: receta.tintes?.campesino ?? null,
    pelo1: receta.tintes?.pelo ?? null,
    pelo2: receta.tintes?.pelo ?? null,
    // Ojos de reptil para el dracónido.
    ojos: receta.raza === 'draconido' ? { matiz: 0, saturacion: 1.3, brillo: 1.2, color: [226, 182, 46] } : null,
    cara: raza ? { ...raza, escamas: receta.raza === 'draconido' } : null,
    manos: lineal ? { ...(raza ?? SIN_TINTE), lineal, escamas: receta.raza === 'draconido' } : raza,
  };
  const [color, normal, orm] = await Promise.all([
    construirAtlas(usadas, tintes, 1024, 'color', receta.capa ? { capa: receta.capa } : {}),
    construirAtlas(usadas, tintes, 512, 'normal'),
    construirAtlas(usadas, tintes, 512, 'orm'),
  ]);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const tex = (nombre: string, img: Buffer) => doc.createTexture(nombre).setImage(img).setMimeType('image/webp').setURI(`${nombre}.webp`);
  const tOrm = tex(`${id}-orm`, orm);
  const mat = doc
    .createMaterial(id)
    .setBaseColorTexture(tex(`${id}-color`, color))
    .setNormalTexture(tex(`${id}-normal`, normal))
    .setMetallicRoughnessTexture(tOrm)
    .setOcclusionTexture(tOrm)
    .setMetallicFactor(1)
    .setRoughnessFactor(1)
    .setDoubleSided(true);

  const nV = acc.pos.length / 3;
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  // LOD: mismos vértices, índices simplificados (~4.000 triángulos) con meshoptimizer.
  let indices: Uint32Array = new Uint32Array(acc.idx);
  // Presupuesto: héroe ≤ 20.000 triángulos (las botas y brazales del pack son densos).
  if (indices.length > MAX_TRIANGULOS * 3) {
    [indices] = MeshoptSimplifier.simplify(indices, new Float32Array(acc.pos), 3, MAX_TRIANGULOS * 3, 0.01, []);
  }
  const objetivo = Math.min(indices.length, 4000 * 3);
  const [indicesLod] = MeshoptSimplifier.simplify(indices, new Float32Array(acc.pos), 3, objetivo, 0.08, []);
  const A = {
    POSITION: doc.createAccessor().setType('VEC3').setArray(new Float32Array(acc.pos)).setBuffer(buf),
    NORMAL: doc.createAccessor().setType('VEC3').setArray(new Float32Array(acc.nor)).setBuffer(buf),
    TEXCOORD_0: doc.createAccessor().setType('VEC2').setArray(new Float32Array(acc.uv)).setBuffer(buf),
    JOINTS_0: doc.createAccessor().setType('VEC4').setArray(new Uint8Array(acc.jnt)).setBuffer(buf),
    WEIGHTS_0: doc.createAccessor().setType('VEC4').setArray(new Float32Array(acc.wgt)).setBuffer(buf),
  };
  const crearPrim = (ind: Uint32Array): Primitive => {
    const p = doc.createPrimitive().setMaterial(mat);
    for (const [k, v] of Object.entries(A)) p.setAttribute(k, v);
    return p.setIndices(doc.createAccessor().setType('SCALAR').setArray(nV > 65535 ? ind : new Uint16Array(ind)).setBuffer(buf));
  };
  const malla = doc.createMesh(id).addPrimitive(crearPrim(indices));
  escena.addChild(doc.createNode(id).setMesh(malla).setSkin(skin));
  // Nodo «<id>_lod»: el cargador lo oculta y lo alterna con el principal según la distancia.
  const mallaLod = doc.createMesh(`${id}_lod`).addPrimitive(crearPrim(indicesLod));
  escena.addChild(doc.createNode(`${id}_lod`).setMesh(mallaLod).setSkin(skin));
  doc.getRoot().setDefaultScene(escena);
  await doc.transform(
    prune({ keepLeaves: true, keepAttributes: false }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const ruta = join(SALIDA, `${id}.glb`);
  await io.write(ruta, doc);
  const tri = (m: typeof malla): number => (m.listPrimitives()[0]!.getIndices()!.getCount() / 3) | 0;
  return { id, triangulos: tri(malla), trianglesLod: tri(mallaLod), kb: statSync(ruta).size / 1024 };
}

// ---------------------------------------------------------------------------------------------------------------
// Animaciones

function borrarAnimacion(a: Animation): void {
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}

async function exportarAnimaciones(): Promise<{ clips: number; kb: number }> {
  const doc = await io.read(ANIMS[0]!);
  const root = doc.getRoot();
  const quiero = new Set<string>(CLIPS_HEROICOS);
  for (const a of root.listAnimations()) if (!quiero.has(a.getName())) borrarAnimacion(a);
  const nodos = new Map(root.listNodes().map((n) => [n.getName(), n] as const));
  const buf = root.listBuffers()[0]!;
  const copia = (a: Accessor): Accessor => doc.createAccessor(a.getName()).setType(a.getType()).setArray(a.getArray()!.slice()).setBuffer(buf);
  for (const ruta of ANIMS.slice(1)) {
    const otro = await io.read(ruta);
    for (const a of otro.getRoot().listAnimations()) {
      if (!quiero.has(a.getName()) || root.listAnimations().some((x) => x.getName() === a.getName())) continue;
      const anim = doc.createAnimation(a.getName());
      for (const canal of a.listChannels()) {
        const n = canal.getTargetNode();
        const dest = n ? nodos.get(n.getName()) : undefined;
        const s = canal.getSampler();
        const path = canal.getTargetPath();
        if (!dest || !s || !path) continue;
        const ns = doc.createAnimationSampler().setInterpolation(s.getInterpolation()).setInput(copia(s.getInput()!)).setOutput(copia(s.getOutput()!));
        anim.addSampler(ns);
        anim.addChannel(doc.createAnimationChannel().setTargetNode(dest).setTargetPath(path).setSampler(ns));
      }
    }
  }
  // Solo rotaciones (más la traslación de la pelvis): así se pueden escalar huesos por raza.
  for (const a of root.listAnimations())
    for (const c of a.listChannels()) {
      const nombre = c.getTargetNode()?.getName();
      const p = c.getTargetPath();
      if (p === 'rotation' || (p === 'translation' && nombre === 'pelvis')) continue;
      const s = c.getSampler();
      c.dispose();
      s?.dispose();
    }
  const faltan = CLIPS_HEROICOS.filter((c) => !root.listAnimations().some((a) => a.getName() === c));
  if (faltan.length) throw new Error(`Faltan clips: ${faltan.join(', ')}`);
  for (const n of root.listNodes()) {
    n.setMesh(null);
    n.setSkin(null);
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const m of root.listMaterials()) m.dispose();
  for (const t of root.listTextures()) t.dispose();
  await MeshoptEncoder.ready;
  await doc.transform(
    dedup(),
    resample({ tolerance: 1e-4 }),
    prune({ keepLeaves: true, keepAttributes: false }),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const ruta = join(SALIDA, 'animaciones-heroicas.glb');
  await io.write(ruta, doc);
  return { clips: root.listAnimations().length, kb: statSync(ruta).size / 1024 };
}

// ---------------------------------------------------------------------------------------------------------------
// Armas: las de los héroes KayKit (CC0) ya publicados, sacadas de sus manos a un archivo propio. Cada arma es un
// nodo raíz con su nombre y la transformación que tenía respecto a su `handslot`, en metros del juego (×0,8).

const FUENTES_ARMAS = ['caballero', 'barbaro', 'maga', 'picaro', 'encapuchado'];
const ESCALA_KAYKIT = 0.8;

async function exportarArmas(): Promise<{ armas: string[]; kb: number }> {
  const doc = new Document();
  const escena = doc.createScene('armas');
  const vistas = new Set<string>();
  for (const f of FUENTES_ARMAS) {
    const otro = await io.read(`public/assets/personajes/${f}.glb`);
    for (const a of otro.getRoot().listAnimations()) a.dispose();
    for (const s of otro.getRoot().listSkins()) s.dispose();
    const mapa = mergeDocuments(doc, otro);
    for (const n of otro.getRoot().listNodes()) {
      const padre = n.getParentNode();
      if (!padre || !/^handslot\.[lr]$/.test(padre.getName())) continue;
      if (vistas.has(n.getName())) continue;
      vistas.add(n.getName());
      const c = mapa.get(n) as GNode;
      c.getParentNode()?.removeChild(c);
      c.setTranslation(c.getTranslation().map((x) => x * ESCALA_KAYKIT) as [number, number, number]);
      c.setScale(c.getScale().map((x) => x * ESCALA_KAYKIT) as [number, number, number]);
      escena.addChild(c);
    }
    for (const s of otro.getRoot().listScenes()) (mapa.get(s) as ReturnType<Document['createScene']>).dispose();
  }
  // Armas de los esqueletos KayKit (ya extraídas por `npm run assets`): cada raíz es un arma en el espacio del
  // `handslot`, en unidades KayKit.
  const esq = await io.read('public/assets/personajes/armas-esqueleto.glb');
  const mapaEsq = mergeDocuments(doc, esq);
  for (const n of esq.getRoot().listScenes()[0]!.listChildren()) {
    if (vistas.has(n.getName())) continue;
    vistas.add(n.getName());
    const c = mapaEsq.get(n) as GNode;
    c.setTranslation(c.getTranslation().map((x) => x * ESCALA_KAYKIT) as [number, number, number]);
    c.setScale(c.getScale().map((x) => x * ESCALA_KAYKIT) as [number, number, number]);
    escena.addChild(c);
  }
  for (const s of esq.getRoot().listScenes()) (mapaEsq.get(s) as ReturnType<Document['createScene']>).dispose();
  doc.getRoot().setDefaultScene(escena);
  await doc.transform(unpartition(), prune({ keepLeaves: false }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const ruta = join(SALIDA, 'armas-heroicas.glb');
  await io.write(ruta, doc);
  return { armas: [...vistas], kb: statSync(ruta).size / 1024 };
}

// ---------------------------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  if (!existsSync(UBC)) throw new Error(`Faltan los packs de Quaternius en ${RAW} (ver la cabecera de tools/heroes.ts)`);
  mkdirSync(SALIDA, { recursive: true });
  const solo = process.argv.slice(2);
  const ids = (Object.keys(RECETAS_HEROICAS) as IdHeroico[]).filter((i) => solo.length === 0 || solo.includes(i));
  const filas: string[] = [];
  for (const id of ids) {
    const m = await exportarHeroe(id, RECETAS_HEROICAS[id]);
    filas.push(`  ${m.id.padEnd(24)} ${String(m.triangulos).padStart(6)} tri  LOD ${String(m.trianglesLod).padStart(5)} tri  ${m.kb.toFixed(0).padStart(5)} KB`);
    console.log(filas[filas.length - 1]);
  }
  if (solo.length === 0 || solo.includes('animaciones')) {
    const a = await exportarAnimaciones();
    filas.push(`  animaciones-heroicas.glb ${a.clips} clips ${a.kb.toFixed(0).padStart(5)} KB`);
    console.log(filas[filas.length - 1]);
  }
  if (solo.length === 0 || solo.includes('armas')) {
    const a = await exportarArmas();
    filas.push(`  armas-heroicas.glb ${a.armas.length} armas ${a.kb.toFixed(0).padStart(5)} KB (${a.armas.join(', ')})`);
    console.log(filas[filas.length - 1]);
  }
  let total = 0;
  for (const f of readdirSync(SALIDA)) if (f.endsWith('.glb')) total += statSync(join(SALIDA, f)).size;
  const resumen = `${filas.join('\n')}\n  TOTAL carpeta heroes: ${(total / 1024 / 1024).toFixed(2)} MB`;
  console.log(`  TOTAL carpeta heroes: ${(total / 1024 / 1024).toFixed(2)} MB`);
  if (solo.length === 0) writeFileSync(join(SALIDA, 'TAMANOS.txt'), `${resumen}\n`);
  if (total > 8 * 1024 * 1024) {
    console.error('Supera el presupuesto de 8 MB para personajes heroicos');
    process.exit(1);
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});

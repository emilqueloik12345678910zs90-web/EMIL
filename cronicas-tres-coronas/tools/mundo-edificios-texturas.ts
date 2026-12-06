/**
 * Texturas compartidas de edificios, muralla y objetos: se escriben UNA vez en public/assets/mundo/texturas/ (WebP)
 * y todos los .glb las referencian por la misma URI (`../texturas/<nombre>.webp`). También define los materiales
 * (mismo nombre = mismo material en todos los archivos) y genera las texturas que el kit no trae (paja, turba,
 * nieve, cuero, hueso, toldo, estandarte, tejas de verdín).
 */
import sharp, { type Sharp } from 'sharp';
import { mkdirSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Rng } from '../src/core/rng';
import type { DefMaterial } from './mundo-edificios-geo';

const ALDEA = 'assets-raw/quaternius/medieval-village/Medieval Village MegaKit[Standard]/Textures';
const NORMALES_ALDEA = `${ALDEA}/Normals Godot-Unity`;
const PROPS = 'assets-raw/quaternius/fantasy-props/Textures';
export const SALIDA_TEX = 'public/assets/mundo/texturas';

const LADO_COLOR = 1024;
const LADO_NORMAL = 512;
const LADO_ORM = 256;

type Tipo = 'color' | 'normal' | 'orm';

async function guardar(img: Sharp, nombre: string, tipo: Tipo): Promise<void> {
  const lado = tipo === 'color' ? LADO_COLOR : tipo === 'normal' ? LADO_NORMAL : LADO_ORM;
  await img
    .resize(lado, lado, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality: tipo === 'color' ? 80 : tipo === 'normal' ? 82 : 70, effort: 5 })
    .toFile(join(SALIDA_TEX, `${nombre}.webp`));
}

/** Rugosidad en gris → ORM de glTF (R = oclusión 1, G = rugosidad, B = metal 0). */
async function ormDesdeRugosidad(ruta: string): Promise<Sharp> {
  const { data, info } = await sharp(ruta).removeAlpha().greyscale().resize(LADO_ORM, LADO_ORM).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < info.width * info.height; i++) {
    out[i * 3] = 255;
    out[i * 3 + 1] = data[i * info.channels]!;
    out[i * 3 + 2] = 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } });
}

/** Mapa de normales a partir de una altura (luminancia), tileable. */
async function normalDesdeAltura(img: Buffer, fuerza: number): Promise<Sharp> {
  const L = LADO_NORMAL;
  const { data } = await sharp(img).removeAlpha().greyscale().resize(L, L).raw().toBuffer({ resolveWithObject: true });
  const h = (x: number, y: number) => data[((y + L) % L) * L + ((x + L) % L)]! / 255;
  const out = Buffer.alloc(L * L * 3);
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza;
      const dy = (h(x, y + 1) - h(x, y - 1)) * fuerza;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * L + x) * 3;
      out[i] = Math.round((-dx / l) * 127 + 128);
      out[i + 1] = Math.round((dy / l) * 127 + 128);
      out[i + 2] = Math.round((1 / l) * 127 + 128);
    }
  return sharp(out, { raw: { width: L, height: L, channels: 3 } });
}

function ormPlano(rugosidad: number, metal = 0): Sharp {
  return sharp({ create: { width: 16, height: 16, channels: 3, background: { r: 255, g: Math.round(rugosidad * 255), b: Math.round(metal * 255) } } });
}

// ---------------------------------------------------------------------------------------------------------------
// Texturas generadas (SVG tileable → PNG)

const T = 512;

/** Repite un trazo en las 9 copias desplazadas para que la textura sea continua en los bordes. */
function envolver(f: (dx: number, dy: number) => string): string {
  let s = '';
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) s += f(dx, dy);
  return s;
}

function svgPaja(): string {
  const r = new Rng(11);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#8a6a34"/>`;
  // Hileras de haces (de arriba abajo, como el tejado) con briznas.
  for (let i = 0; i < 1400; i++) {
    const x = r.next() * T;
    const y = r.next() * T;
    const largo = 40 + r.next() * 60;
    const ang = (r.next() - 0.5) * 0.25;
    const c = ['#c9a456', '#b48d42', '#d8b968', '#9c7a3a', '#e0c47c'][r.entero(0, 4)];
    const g = 1.5 + r.next() * 2.5;
    s += envolver((dx, dy) => `<line x1="${x + dx}" y1="${y + dy}" x2="${x + dx + Math.sin(ang) * largo}" y2="${y + dy + Math.cos(ang) * largo}" stroke="${c}" stroke-width="${g}" stroke-linecap="round"/>`);
  }
  // Sombras de las hileras.
  for (let k = 0; k < 4; k++) s += `<rect x="0" y="${k * 128 + 112}" width="${T}" height="16" fill="#3d2c14" opacity="0.35"/>`;
  return s + '</svg>';
}

function svgTurba(): string {
  const r = new Rng(23);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#5b5a3e"/>`;
  for (let i = 0; i < 900; i++) {
    const x = r.next() * T, y = r.next() * T, rr = 4 + r.next() * 16;
    const c = ['#6b6a45', '#4c4a32', '#707a44', '#57502f', '#7d7f4c'][r.entero(0, 4)];
    s += envolver((dx, dy) => `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${rr}" ry="${rr * 0.6}" fill="${c}" opacity="0.8"/>`);
  }
  for (let i = 0; i < 700; i++) {
    const x = r.next() * T, y = r.next() * T;
    s += envolver((dx, dy) => `<line x1="${x + dx}" y1="${y + dy}" x2="${x + dx + (r.next() - 0.5) * 6}" y2="${y + dy - 10 - r.next() * 8}" stroke="#8b8f55" stroke-width="1.5"/>`);
  }
  return s + '</svg>';
}

function svgNieve(): string {
  const r = new Rng(31);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#eef2f6"/>`;
  for (let i = 0; i < 500; i++) {
    const x = r.next() * T, y = r.next() * T, rr = 10 + r.next() * 40;
    const c = ['#dfe7ef', '#f7f9fb', '#d3dde8', '#e8eef4'][r.entero(0, 3)];
    s += envolver((dx, dy) => `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${rr}" ry="${rr * 0.5}" fill="${c}" opacity="0.7"/>`);
  }
  return s + '</svg>';
}

function svgCuero(): string {
  const r = new Rng(41);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#8c6a4a"/>`;
  // Retales cosidos: rectángulos irregulares de tonos ocre / óxido / pardo, con costuras.
  const tonos = ['#8c6a4a', '#9a7552', '#7b5a3c', '#a5764a', '#8a3b22', '#b5793a', '#6e5038'];
  for (let fy = 0; fy < 4; fy++)
    for (let fx = 0; fx < 3; fx++) {
      const x = fx * 171 + (fy % 2) * 85, y = fy * 128;
      const c = tonos[r.entero(0, tonos.length - 1)];
      s += envolver((dx, dy) => `<rect x="${x + dx + 3}" y="${y + dy + 3}" width="165" height="122" rx="10" fill="${c}"/>` +
        `<rect x="${x + dx + 9}" y="${y + dy + 9}" width="153" height="110" rx="8" fill="none" stroke="#3b2a1c" stroke-width="2" stroke-dasharray="7 5"/>`);
    }
  for (let i = 0; i < 400; i++) {
    const x = r.next() * T, y = r.next() * T;
    s += `<circle cx="${x}" cy="${y}" r="${2 + r.next() * 6}" fill="#000" opacity="0.08"/>`;
  }
  return s + '</svg>';
}

function svgHueso(): string {
  const r = new Rng(53);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#dccdb0"/>`;
  for (let i = 0; i < 260; i++) {
    const y = r.next() * T;
    s += envolver((dx, dy) => `<line x1="${dx}" y1="${y + dy}" x2="${T + dx}" y2="${y + dy + (r.next() - 0.5) * 30}" stroke="${r.next() < 0.5 ? '#c4b28f' : '#ebe0c8'}" stroke-width="${1 + r.next() * 3}" opacity="0.7"/>`);
  }
  for (let i = 0; i < 120; i++) s += `<circle cx="${r.next() * T}" cy="${r.next() * T}" r="${1 + r.next() * 3}" fill="#8f7d5e" opacity="0.5"/>`;
  return s + '</svg>';
}

function svgToldo(): string {
  // Rayas verticales carmesí y blanco cal (paleta de Castelvar). u = a lo ancho del toldo.
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><rect width="${T}" height="${T}" fill="#ede6d6"/>`;
  for (let i = 0; i < 4; i++) s += `<rect x="${i * 128}" y="0" width="64" height="${T}" fill="#9e2b25"/>`;
  for (let i = 0; i < 300; i++) s += `<rect x="${(i * 97) % T}" y="${(i * 53) % T}" width="3" height="${20 + (i % 7) * 6}" fill="#000" opacity="0.05"/>`;
  return s + '</svg>';
}

function svgEstandarte(): string {
  // Azul real con orla y emblema de grifo estilizado en oro (sin texto). Ocupa toda la textura: u 0..1, v 0..1.
  const oro = '#e0bc5a';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}">
  <rect width="${T}" height="${T}" fill="#1f3f8f"/>
  <rect x="18" y="18" width="${T - 36}" height="${T - 36}" fill="none" stroke="${oro}" stroke-width="16"/>
  <rect x="44" y="44" width="${T - 88}" height="${T - 88}" fill="none" stroke="${oro}" stroke-width="4"/>
  <g fill="${oro}" transform="translate(256 250)">
    <path d="M-20 -110 L0 -150 L20 -110 L60 -130 L40 -90 Q90 -60 70 0 Q60 60 0 110 Q-60 60 -70 0 Q-90 -60 -40 -90 L-60 -130 Z" opacity="0.25"/>
    <path d="M-10 -120 Q30 -130 40 -95 L75 -105 L55 -80 Q70 -60 55 -35 L95 -60 Q110 -20 80 10 Q100 15 95 40 Q70 25 50 40 L60 95 L35 95 L25 55 L-15 60 L-25 100 L-50 100 L-38 45 Q-70 20 -60 -20 Q-45 -60 -20 -75 Q-35 -100 -10 -120 Z"/>
    <circle cx="10" cy="-102" r="7" fill="#1f3f8f"/>
  </g>
  <path d="M0 ${T - 60} L${T / 4} ${T - 20} L${T / 2} ${T - 60} L${(3 * T) / 4} ${T - 20} L${T} ${T - 60}" stroke="${oro}" stroke-width="10" fill="none"/>
</svg>`;
}

/** Tejas de cobre verdín: recolorea las tejas rojas del kit a #6FA58E conservando el relieve. */
async function tejasVerdin(): Promise<Sharp> {
  const { data, info } = await sharp(`${ALDEA}/T_RoundTiles_BaseColor.png`).removeAlpha().resize(LADO_COLOR, LADO_COLOR).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < info.width * info.height; i++) {
    const r = data[i * 3]!, g = data[i * 3 + 1]!, b = data[i * 3 + 2]!;
    const l = (0.5 * r + 0.35 * g + 0.15 * b) / 200;
    out[i * 3] = Math.min(255, Math.round(0x6f * l * 1.05));
    out[i * 3 + 1] = Math.min(255, Math.round(0xa5 * l * 1.05));
    out[i * 3 + 2] = Math.min(255, Math.round(0x8e * l * 1.05));
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } });
}

/** Caliza clara de Castelvar (#CFC4AE): la mampostería del kit aclarada y con la junta menos parda. */
async function caliza(): Promise<Sharp> {
  const { data, info } = await sharp(`${ALDEA}/T_UnevenBrick_BaseColor.png`).removeAlpha().resize(LADO_COLOR, LADO_COLOR).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  const obj = [0xcf, 0xc4, 0xae];
  for (let i = 0; i < info.width * info.height; i++) {
    const r = data[i * 3]!, g = data[i * 3 + 1]!, b = data[i * 3 + 2]!;
    const l = (0.3 * r + 0.55 * g + 0.15 * b) / 160;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.min(255, Math.round(obj[k]! * (0.35 + 0.75 * l)));
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } });
}

/** Yeso más claro (encalado #EDE6D6 de Castelvar) a partir del yeso beige del kit. */
async function yesoEncalado(): Promise<Sharp> {
  return sharp(await sharp(`${ALDEA}/T_Plaster_BaseColor.png`).removeAlpha().linear([1.12, 1.12, 1.1], [18, 16, 12]).png().toBuffer());
}

// ---------------------------------------------------------------------------------------------------------------

export async function prepararTexturas(): Promise<{ archivos: number; kb: number }> {
  mkdirSync(SALIDA_TEX, { recursive: true });
  const trabajos: Promise<void>[] = [];
  const kit = (n: string, conNormal: boolean, orm: 'orm' | 'rug' | null, color = true): void => {
    if (color) trabajos.push(guardar(sharp(`${ALDEA}/T_${n}_BaseColor.png`).removeAlpha(), `T_${n}_BaseColor`, 'color'));
    if (conNormal) trabajos.push(guardar(sharp(`${NORMALES_ALDEA}/T_${n}_Normal.png`).removeAlpha(), `T_${n}_Normal`, 'normal'));
    if (orm === 'orm') trabajos.push(guardar(sharp(`${ALDEA}/T_${n}_ORM.png`).removeAlpha(), `T_${n}_ORM`, 'orm'));
    if (orm === 'rug') trabajos.push(ormDesdeRugosidad(`${ALDEA}/T_${n}_Roughness.png`).then((s) => guardar(s, `T_${n}_ORM`, 'orm')));
  };
  kit('Plaster', true, 'orm', false);
  trabajos.push(yesoEncalado().then((s) => guardar(s, 'T_Plaster_BaseColor', 'color')));
  kit('WoodTrim', true, 'rug');
  kit('UnevenBrick', true, 'rug');
  kit('RoundTiles', true, 'rug');
  kit('RockTrim', true, 'orm');
  kit('Brick', true, 'rug');
  trabajos.push(guardar(sharp(`${ALDEA}/T_RedBrick_BaseColor.png`).removeAlpha(), 'T_RedBrick_BaseColor', 'color'));
  trabajos.push(guardar(sharp(`assets-raw/quaternius/medieval-village/Medieval Village MegaKit[Standard]/glTF/T_MetalOrnaments_BaseColor.png`).removeAlpha(), 'T_MetalOrnaments_BaseColor', 'color'));
  trabajos.push(guardar(sharp(`${ALDEA}/T_VineLeaf.png`).resize(512, 512), 'T_VineLeaf', 'orm').then(() => guardar(sharp(`${ALDEA}/T_VineLeaf.png`), 'T_VineLeaf', 'color')));
  trabajos.push(caliza().then((s) => guardar(s, 'T_Caliza_BaseColor', 'color')));
  trabajos.push(tejasVerdin().then((s) => guardar(s, 'T_RoundTiles_Verdin_BaseColor', 'color')));
  for (const n of ['Furniture', 'Metal', 'Props', 'Cloth']) {
    trabajos.push(guardar(sharp(`${PROPS}/T_Trim_${n}_BaseColor.png`).removeAlpha(), `T_Trim_${n}_BaseColor`, 'color'));
    trabajos.push(guardar(sharp(`${PROPS}/T_Trim_${n}_Normal.png`).removeAlpha(), `T_Trim_${n}_Normal`, 'normal'));
    trabajos.push(guardar(sharp(`${PROPS}/T_Trim_${n}_ORM.png`).removeAlpha(), `T_Trim_${n}_ORM`, 'orm'));
  }
  const generada = async (nombre: string, svg: string, normal: number | null): Promise<void> => {
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    await guardar(sharp(png), `T_${nombre}_BaseColor`, 'color');
    if (normal !== null) await guardar(await normalDesdeAltura(png, normal), `T_${nombre}_Normal`, 'normal');
  };
  trabajos.push(generada('Paja', svgPaja(), 3));
  trabajos.push(generada('Turba', svgTurba(), 2.5));
  trabajos.push(generada('Nieve', svgNieve(), 1));
  trabajos.push(generada('Cuero', svgCuero(), 2));
  trabajos.push(generada('Hueso', svgHueso(), 1.5));
  trabajos.push(generada('Toldo', svgToldo(), null));
  trabajos.push(generada('Estandarte', svgEstandarte(), null));
  await Promise.all(trabajos);
  let kb = 0;
  const lista = readdirSync(SALIDA_TEX);
  for (const f of lista) kb += statSync(join(SALIDA_TEX, f)).size / 1024;
  return { archivos: lista.length, kb: Math.round(kb) };
}

/** Materiales compartidos: el mismo nombre significa lo mismo en todos los .glb de edificios, muralla y objetos. */
export const MATERIALES: Readonly<Record<string, DefMaterial>> = {
  Plaster: { color: 'T_Plaster_BaseColor', normal: 'T_Plaster_Normal', orm: 'T_Plaster_ORM' },
  WoodTrim: { color: 'T_WoodTrim_BaseColor', normal: 'T_WoodTrim_Normal', orm: 'T_WoodTrim_ORM', dobleCara: true },
  UnevenBrick: { color: 'T_UnevenBrick_BaseColor', normal: 'T_UnevenBrick_Normal', orm: 'T_UnevenBrick_ORM' },
  RoundTiles: { color: 'T_RoundTiles_BaseColor', normal: 'T_RoundTiles_Normal', orm: 'T_RoundTiles_ORM', dobleCara: true },
  RoundTiles_Verdin: { color: 'T_RoundTiles_Verdin_BaseColor', normal: 'T_RoundTiles_Normal', orm: 'T_RoundTiles_ORM', dobleCara: true, metal: 0.2 },
  Caliza: { color: 'T_Caliza_BaseColor', normal: 'T_UnevenBrick_Normal', orm: 'T_UnevenBrick_ORM' },
  RockTrim: { color: 'T_RockTrim_BaseColor', normal: 'T_RockTrim_Normal', orm: 'T_RockTrim_ORM' },
  Brick: { color: 'T_Brick_BaseColor', normal: 'T_Brick_Normal', orm: 'T_Brick_ORM' },
  RedBrick: { color: 'T_RedBrick_BaseColor', normal: 'T_Brick_Normal', orm: 'T_Brick_ORM' },
  MetalOrnaments: { color: 'T_MetalOrnaments_BaseColor', metal: 0.8, rugosidad: 0.5, dobleCara: true },
  Trim_Furniture: { color: 'T_Trim_Furniture_BaseColor', normal: 'T_Trim_Furniture_Normal', orm: 'T_Trim_Furniture_ORM', metal: 1, dobleCara: true },
  Trim_Metal: { color: 'T_Trim_Metal_BaseColor', normal: 'T_Trim_Metal_Normal', orm: 'T_Trim_Metal_ORM', metal: 1, dobleCara: true },
  Trim_Props: { color: 'T_Trim_Props_BaseColor', normal: 'T_Trim_Props_Normal', orm: 'T_Trim_Props_ORM', metal: 1, dobleCara: true },
  Trim_Cloth: { color: 'T_Trim_Cloth_BaseColor', normal: 'T_Trim_Cloth_Normal', orm: 'T_Trim_Cloth_ORM', metal: 1, dobleCara: true },
  // Cristal opaco: de día oscuro y azulado; de noche `pueblos` sube emissiveIntensity (el color ya es el cálido #FFB060).
  Ventana: { factor: [0.16, 0.19, 0.24, 1], rugosidad: 0.25, emisivo: [1, 0.69, 0.38], emisivoFuerza: 0, dobleCara: true },
  Paja: { color: 'T_Paja_BaseColor', normal: 'T_Paja_Normal', rugosidad: 0.95, dobleCara: true },
  Turba: { color: 'T_Turba_BaseColor', normal: 'T_Turba_Normal', rugosidad: 1, dobleCara: true },
  Nieve: { color: 'T_Nieve_BaseColor', normal: 'T_Nieve_Normal', rugosidad: 0.7, dobleCara: true },
  Cuero: { color: 'T_Cuero_BaseColor', normal: 'T_Cuero_Normal', rugosidad: 0.75, dobleCara: true },
  Hueso: { color: 'T_Hueso_BaseColor', normal: 'T_Hueso_Normal', rugosidad: 0.6 },
  Toldo: { color: 'T_Toldo_BaseColor', rugosidad: 0.9, dobleCara: true },
  Estandarte: { color: 'T_Estandarte_BaseColor', rugosidad: 0.85, dobleCara: true },
  // Piedra de la estatua: el yeso del kit, gris claro.
  Estatua: { color: 'T_Plaster_BaseColor', normal: 'T_Plaster_Normal', factor: [0.8, 0.79, 0.76, 1], rugosidad: 0.85 },
  // Hiedra del kit (hojas recortadas con alfa).
  Vine: { color: 'T_VineLeaf', factor: [0.25, 0.5, 0.12, 1], alfa: 0.5, dobleCara: true, rugosidad: 0.8 },
  Agua: { factor: [0.22, 0.38, 0.42, 1], rugosidad: 0.08, metal: 0.1 },
  // Brasas / llama de antorchas, hogueras y faroles: mismo trato que `Ventana` pero visible siempre (fuerza 1).
  Fuego: { factor: [1, 0.55, 0.15, 1], emisivo: [1, 0.54, 0.17], emisivoFuerza: 2, dobleCara: true },
};

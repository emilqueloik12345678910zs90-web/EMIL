/**
 * Bloques de montaje con piezas del Medieval Village MegaKit (rejilla de 2 m de ancho y 3 m de alto por planta) y
 * del Fantasy Props MegaKit: cuerpos de planta con fachadas, tejados del kit escalados, tejados generados (cuatro
 * aguas, paja, turba), chimeneas y detalles.
 */
import { readdirSync } from 'node:fs';
import * as THREE from 'three';
import { Constructor, BANDA, leerPieza, type Pieza, type Tinte, type V3 } from './mundo-edificios-geo';

export const ALDEA_GLTF = 'assets-raw/quaternius/medieval-village/Medieval Village MegaKit[Standard]/glTF';
export const PROPS_GLTF = 'assets-raw/quaternius/fantasy-props/Exports/glTF';

const kit = new Map<string, Pieza>();

export async function cargarKit(): Promise<number> {
  for (const dir of [ALDEA_GLTF, PROPS_GLTF])
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.gltf'))) kit.set(f.replace(/\.gltf$/, ''), await leerPieza(`${dir}/${f}`));
  return kit.size;
}

export function K(nombre: string): Pieza {
  const p = kit.get(nombre);
  if (!p) throw new Error(`Pieza del kit no encontrada: ${nombre}`);
  return p;
}

/** Quita las caras interiores de una pared del kit (los interiores van en escenas aparte). */
export const sinInterior = (c: THREE.Vector3, n: THREE.Vector3): boolean => !(c.z < -0.08 && n.z < -0.4) && c.z > -0.12;

export const ALTO_PISO = 3;

export type Muro = 'yeso' | 'piedra' | 'entramado';
export type Lado = 'frente' | 'fondo' | 'dcha' | 'izda';

/**
 * Segmentos de fachada (un carácter = un tramo de ~2 m):
 *  `-` liso · `V` ventana ancha · `R` ventana ancha redonda · `v` ventana estrecha · `P` puerta · `Q` puerta redonda
 *  `G` rejilla de entramado · `T` escaparate (ventana ancha doble) · `A` arco abierto (soportal) · `_` nada (hueco)
 */
const PAREDES: Record<Muro, Record<string, string>> = {
  yeso: {
    '-': 'Wall_Plaster_Straight', V: 'Wall_Plaster_Window_Wide_Flat', R: 'Wall_Plaster_Window_Wide_Round', v: 'Wall_Plaster_Window_Thin_Round',
    P: 'Wall_Plaster_Door_Flat', Q: 'Wall_Plaster_Door_Round', G: 'Wall_Plaster_Straight_L', T: 'Wall_Plaster_Window_Wide_Flat2',
  },
  entramado: {
    '-': 'Wall_Plaster_Straight', V: 'Wall_Plaster_Window_Wide_Flat', R: 'Wall_Plaster_Window_Wide_Round', v: 'Wall_Plaster_Window_Thin_Round',
    P: 'Wall_Plaster_Door_Flat', Q: 'Wall_Plaster_Door_Round', G: 'Wall_Plaster_Straight_R', T: 'Wall_Plaster_Window_Wide_Flat2',
  },
  piedra: {
    '-': 'Wall_UnevenBrick_Straight', V: 'Wall_UnevenBrick_Window_Wide_Flat', R: 'Wall_UnevenBrick_Window_Wide_Round', v: 'Wall_UnevenBrick_Window_Thin_Round',
    P: 'Wall_UnevenBrick_Door_Flat', Q: 'Wall_UnevenBrick_Door_Round', G: 'Wall_UnevenBrick_Straight', T: 'Wall_UnevenBrick_Window_Wide_Flat',
  },
};
const VENTANAS: Record<string, string> = { V: 'Window_Wide_Flat1', R: 'Window_Wide_Round1', v: 'Window_Thin_Round1', T: 'Window_Wide_Flat1' };
const POSTIGOS: Record<string, string> = { V: 'WindowShutters_Wide_Flat_Open', R: 'WindowShutters_Wide_Round_Open', v: 'WindowShutters_Thin_Round_Open' };

export interface OpCuerpo {
  readonly ancho: number;
  readonly fondo: number;
  readonly y: number;
  readonly muro: Muro;
  readonly alto?: number;
  /** Fachadas: si falta, se rellena con `-` y ventanas alternas. */
  readonly lados?: Partial<Record<Lado, string>>;
  readonly tinte?: Tinte;
  readonly mats?: Readonly<Record<string, string>>;
  readonly postigos?: boolean;
  readonly puerta?: 'Door_1_Flat' | 'Door_4_Flat' | 'Door_8_Flat' | 'Door_8_Round' | 'Door_4_Round' | 'Door_1_Round';
  readonly esquinas?: boolean;
  /** Mantener caras interiores (edificios abiertos). */
  readonly interior?: boolean;
  readonly sinLados?: readonly Lado[];
  /** Ventanas sin parteluces de madera (solo el cristal y el marco de la pared): ahorra ~250 triángulos por ventana. */
  readonly ventanasSimples?: boolean;
}

export function nTramos(largo: number): number {
  return Math.max(1, Math.round(largo / 2));
}

function patronPorDefecto(n: number, i0: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += (i + i0) % 2 === 0 ? '-' : 'V';
  return s;
}

/** Una planta rectangular de paredes del kit centrada en el origen, de `y` a `y + alto`. */
export function cuerpo(c: Constructor, op: OpCuerpo): void {
  const alto = op.alto ?? ALTO_PISO;
  const sy = alto / ALTO_PISO;
  const lados: [Lado, number, number][] = [
    ['frente', op.ancho, 0],
    ['dcha', op.fondo, 90],
    ['fondo', op.ancho, 180],
    ['izda', op.fondo, -90],
  ];
  for (const [lado, largo, giro] of lados) {
    if (op.sinLados?.includes(lado)) continue;
    const n = nTramos(largo);
    const sx = largo / (2 * n);
    const patron = (op.lados?.[lado] ?? patronPorDefecto(n, lado === 'frente' || lado === 'fondo' ? 1 : 0)).padEnd(n, '-').slice(0, n);
    const ox = lado === 'frente' || lado === 'fondo' ? 0 : op.ancho / 2;
    const oz = lado === 'frente' || lado === 'fondo' ? op.fondo / 2 : 0;
    // Centro del lado en el mundo y eje local x.
    const centro: V3 = lado === 'frente' ? [0, op.y, oz] : lado === 'fondo' ? [0, op.y, -oz] : lado === 'dcha' ? [ox, op.y, 0] : [-ox, op.y, 0];
    c.en(centro, giro, () => {
      for (let i = 0; i < n; i++) {
        const ch = patron[i]!;
        const x = -largo / 2 + sx * (2 * i + 1);
        if (ch === '_') continue;
        c.en([x, 0, 0], 0, () => {
          if (ch === 'A') {
            c.colocar(K('Wall_Arch'), { tinte: op.tinte, mats: op.mats });
            return;
          }
          const pared = PAREDES[op.muro][ch] ?? PAREDES[op.muro]['-']!;
          c.colocar(K(pared), { tinte: op.tinte, mats: op.mats, filtro: op.interior ? undefined : sinInterior });
          const ven = VENTANAS[ch];
          if (ven) {
            c.colocar(K(ven), { tinte: op.tinte, mats: op.ventanasSimples ? { ...op.mats, WoodTrim_Wear: '-', WoodTrim: '-' } : op.mats, filtro: op.interior ? undefined : sinInterior });
            if (op.postigos && POSTIGOS[ch] && (i + giro / 90) % 2 === 0) c.colocar(K(POSTIGOS[ch]!), { tinte: op.tinte, mats: op.mats });
          }
          if (ch === 'P' || ch === 'Q') {
            const puerta = op.puerta ?? (op.ventanasSimples ? (ch === 'Q' ? 'Door_1_Round' : 'Door_1_Flat') : ch === 'Q' ? 'Door_8_Round' : 'Door_4_Flat');
            c.colocar(K(ch === 'Q' && !puerta.endsWith('Round') ? 'Door_1_Round' : puerta), { en: [-0.51, 0, 0.02], tinte: op.tinte, mats: op.mats });
          }
        }, [sx, sy, 1]);
      }
    });
    if (op.esquinas !== false) {
      // Poste de esquina al final de cada lado (esquina exterior).
      c.en(centro, giro, () => c.colocar(K('Corner_Exterior_Wood'), { en: [largo / 2, 0, 0], esc: [1, sy, 1], tinte: op.tinte, mats: op.mats }));
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Tejados

const ANCHOS_TEJADO = [4, 6, 8] as const;
const LARGOS_TEJADO: Record<number, number[]> = { 4: [4, 6, 8], 6: [6, 8, 10, 12, 14], 8: [8, 10, 12, 14] };
const ALTO_TEJADO: Record<number, number> = { 4: 3.72, 6: 4.89, 8: 6.0 };

export interface OpTejado {
  /** Luz del tejado (perpendicular a la cumbrera). */
  readonly ancho: number;
  /** Largo a lo largo de la cumbrera. */
  readonly largo: number;
  readonly y: number;
  /** Altura de la cumbrera sobre `y`. */
  readonly alto: number;
  /** Cumbrera a lo largo de Z (hastial al frente) o de X. */
  readonly eje: 'z' | 'x';
  readonly tinte?: Tinte;
  readonly mats?: Readonly<Record<string, string>>;
  readonly hastiales?: boolean;
  readonly en?: V3;
  /** Quita triángulos del tejado del kit (coordenadas locales de la pieza): tejados rotos o quemados. */
  readonly filtro?: (centro: THREE.Vector3, normal: THREE.Vector3) => boolean;
}

/** Tejado a dos aguas del kit (tejas curvas), escalado para cubrir ancho × largo con la altura pedida. */
export function tejadoKit(c: Constructor, op: OpTejado): void {
  const a = ANCHOS_TEJADO.reduce((m, x) => (Math.abs(x - op.ancho) < Math.abs(m - op.ancho) ? x : m), 6 as number);
  const l = LARGOS_TEJADO[a]!.reduce((m, x) => (Math.abs(x - op.largo) < Math.abs(m - op.largo) ? x : m), LARGOS_TEJADO[a]![0]!);
  const sx = op.ancho / a;
  const sz = op.largo / l;
  const sy = op.alto / ALTO_TEJADO[a]!;
  const [ex, ey, ez] = op.en ?? [0, 0, 0];
  c.en([ex, op.y + ey, ez], op.eje === 'z' ? 0 : 90, () => {
    c.colocar(K(`Roof_RoundTiles_${a}x${l}`), { esc: [sx, sy, sz], tinte: op.tinte, mats: op.mats, filtro: op.filtro });
    if (op.hastiales !== false) {
      for (const s of [1, -1]) c.colocar(K(`Roof_Front_Brick${a}`), { en: [0, 0, (s * op.largo) / 2], giro: s > 0 ? 0 : 180, esc: [sx, sy, 1], tinte: op.tinte, mats: op.mats, filtro: sinInterior });
    }
  });
}

/**
 * Tejado generado (dos aguas o cuatro aguas) con UV en metros: para paja, turba, verdín, o tamaños que el kit no
 * tiene. `cadera` = 0 → dos aguas con hastiales; > 0 → retranqueo de los faldones de los extremos (cuatro aguas).
 */
export function tejadoGen(
  c: Constructor,
  op: OpTejado & { mat: string; vuelo?: number; grosor?: number; cadera?: number; matHastial?: string; curva?: number },
): void {
  const v = op.vuelo ?? 0.5;
  const g = op.grosor ?? 0.18;
  const W = op.ancho / 2 + v;
  const L = op.largo / 2 + v;
  const caida = (v * op.alto) / (op.ancho / 2);
  const y0 = -caida;
  const H = op.alto;
  const cad = Math.min(op.cadera ?? 0, L);
  const R = L - cad; // media cumbrera
  const [ex, ey, ez] = op.en ?? [0, 0, 0];
  c.en([ex, op.y + ey, ez], op.eje === 'z' ? 0 : 90, () => {
    // Faldones (vistos desde fuera; el primer lado es el alero → v sube por el faldón).
    const curva = op.curva ?? 0;
    const pasos = curva > 0 ? 4 : 1;
    for (const s of [1, -1]) {
      // Perfil del faldón, del alero a la cumbrera (con curva opcional, estilo élfico).
      const perfil: [number, number][] = [];
      for (let k = 0; k <= pasos; k++) {
        const t = k / pasos;
        const x = W * (1 - t);
        const y = y0 + (H - y0) * (curva > 0 ? Math.pow(t, 1 + curva) : t);
        perfil.push([x, y]);
      }
      for (let k = 0; k < pasos; k++) {
        const [x1, y1] = perfil[k]!;
        const [x2, y2] = perfil[k + 1]!;
        const z1 = cad > 0 ? L - (cad * (W - x1)) / W : L;
        const z2 = cad > 0 ? L - (cad * (W - x2)) / W : L;
        const pts: V3[] = [
          [s * x1, y1, s * z1], [s * x1, y1, -s * z1], [s * x2, y2, -s * z2], [s * x2, y2, s * z2],
        ];
        c.poligono(op.mat, pts, { tinte: op.tinte });
      }
      // Canto del alero (grosor).
      c.poligono(op.mat, ([[s * W, y0 - g, -s * L], [s * W, y0, -s * L], [s * W, y0, s * L], [s * W, y0 - g, s * L]] as V3[]), { tinte: op.tinte });
    }
    if (cad > 0) {
      for (const s of [1, -1]) {
        const tri: V3[] = [[-s * W, y0, s * L], [s * W, y0, s * L], [0, H, s * R]];
        c.poligono(op.mat, tri, { tinte: op.tinte });
      }
    } else if (op.hastiales !== false) {
      // Hastiales (triángulos de pared) y canto del vuelo en los extremos.
      for (const s of [1, -1]) {
        const zH = s * (op.largo / 2);
        const yA = 0;
        const xA = op.ancho / 2;
        const tri: V3[] = [[-s * xA, yA, zH], [s * xA, yA, zH], [0, H - g * 1.5, zH]];
        c.poligono(op.matHastial ?? 'Plaster', tri, { tinte: op.tinte });
        // Tablas de remate bajo el borde del tejado.
        c.viga('WoodTrim', [-W, y0 - g * 0.5, s * L], [0, H - g * 0.5, s * L], 0.16, { tinte: op.tinte, banda: BANDA.maderaOscura });
        c.viga('WoodTrim', [W, y0 - g * 0.5, s * L], [0, H - g * 0.5, s * L], 0.16, { tinte: op.tinte, banda: BANDA.maderaOscura });
      }
    }
    // Cumbrera.
    if (R > 0.05) c.viga(op.mat === 'Paja' || op.mat === 'Turba' ? op.mat : 'WoodTrim', [0, H + 0.02, -R - (cad > 0 ? 0 : 0)], [0, H + 0.02, R], 0.22, { tinte: op.tinte, banda: BANDA.maderaOscura });
  });
}

/** Tejado piramidal / cónico de torre (generado). */
export function tejadoTorre(c: Constructor, base: V3, radio: number, alto: number, lados: number, mat = 'RoundTiles', tinte?: Tinte): void {
  c.revolucion(mat, base, [[radio, 0], [radio * 0.55, alto * 0.45], [0.05, alto]], lados, { tinte });
}

export function chimenea(c: Constructor, x: number, y: number, z: number, alto = 3, tinte?: Tinte): void {
  c.colocar(K('Prop_Chimney2'), { en: [x, y, z], esc: [1, alto / 3, 1], tinte });
  c.ancla('humo', [x, y + alto + 0.2, z]);
}

/** Viga horizontal de la línea de forjado entre dos plantas (oculta la junta). */
export function cinturon(c: Constructor, ancho: number, fondo: number, y: number, tinte?: Tinte): void {
  const w = ancho / 2 + 0.06;
  const f = fondo / 2 + 0.06;
  c.viga('WoodTrim', [-w - 0.1, y, f], [w + 0.1, y, f], 0.22, { tinte, banda: BANDA.maderaOscura });
  c.viga('WoodTrim', [-w - 0.1, y, -f], [w + 0.1, y, -f], 0.22, { tinte, banda: BANDA.maderaOscura });
  c.viga('WoodTrim', [w, y, -f], [w, y, f], 0.22, { tinte, banda: BANDA.maderaOscura });
  c.viga('WoodTrim', [-w, y, -f], [-w, y, f], 0.22, { tinte, banda: BANDA.maderaOscura });
}

/** Zócalo de piedra bajo una planta (para asentar el edificio en terreno con algo de pendiente). */
export function zocalo(c: Constructor, ancho: number, fondo: number, alto = 0.4, mat = 'UnevenBrick', tinte?: Tinte): void {
  c.caja(mat, [0, -0.3, 0], [ancho + 0.3, alto + 0.3, fondo + 0.3], { tinte, sin: ['abajo'] });
}

/** Suelo-tapa entre plantas cuando la planta superior es más grande (voladizo): tablero visto desde abajo. */
export function voladizo(c: Constructor, x0: number, x1: number, z0: number, z1: number, y: number, tinte?: Tinte): void {
  c.caja('WoodTrim', [(x0 + x1) / 2, y - 0.2, (z0 + z1) / 2], [x1 - x0, 0.2, z1 - z0], { tinte, banda: BANDA.maderaTablas });
}

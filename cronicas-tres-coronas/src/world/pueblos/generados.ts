// Modelos generados por código con los materiales del kit: empalizada (Norhelm y Grakhar), puente de piedra en
// arco, vado de piedras planas y postes de cruce con tablillas de destino (texto pintado en canvas, en un atlas
// compartido). Todas las geometrías salen normalizadas (posición, normal, uv, color, índice Uint32) para caber en
// los BatchedMesh de los lotes.
import * as THREE from 'three';
import type { Cruce, Puente } from '../../content/mundo';
import { juntar, type Parte } from './modelos';
import type { Altura } from './plan';

/** Bandas de las hojas de trim del kit (v de la textura), como en tools/mundo-edificios-geo.ts. */
const BANDA = { maderaOscura: [0.34, 0.56], maderaClara: [0.02, 0.27], piedraBloques: [0.02, 0.3] } as const;
/** Densidad de UV por metro de la caliza (tools/mundo-edificios-geo.ts). */
const DENS_CALIZA = 0.47;

/** Normaliza una geometría de three (BoxGeometry, CylinderGeometry…) con una matriz y una función de UV. */
function prep(g: THREE.BufferGeometry, m: THREE.Matrix4, uvDe?: (u: number, v: number, p: THREE.Vector3, n: THREE.Vector3) => [number, number]): THREE.BufferGeometry {
  const ng = g;
  ng.applyMatrix4(m);
  const pos = ng.getAttribute('position');
  const nor = ng.getAttribute('normal');
  const uv = ng.getAttribute('uv');
  const n = pos.count;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.array as ArrayLike<number>), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor.array as ArrayLike<number>), 3));
  const uvs = new Float32Array(n * 2);
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u0 = uv ? uv.getX(i) : 0;
    const v0 = uv ? uv.getY(i) : 0;
    if (uvDe) {
      p.fromBufferAttribute(pos, i);
      q.fromBufferAttribute(nor, i);
      const [u, v] = uvDe(u0, v0, p, q);
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = v;
    } else {
      uvs[i * 2] = u0;
      uvs[i * 2 + 1] = v0;
    }
  }
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const idx = new Uint32Array(ng.index ? ng.index.count : n);
  if (ng.index) for (let i = 0; i < ng.index.count; i++) idx[i] = ng.index.getX(i);
  else for (let i = 0; i < n; i++) idx[i] = i;
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  g.dispose();
  return out;
}

const M = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));

/** UV triplanar en metros × densidad (piedra, caliza). */
const uvTriplanar = (dens: number) => (_u: number, _v: number, p: THREE.Vector3, n: THREE.Vector3): [number, number] => {
  const ax = Math.abs(n.x);
  const ay = Math.abs(n.y);
  const az = Math.abs(n.z);
  if (ay >= ax && ay >= az) return [p.x * dens, p.z * dens];
  if (ax >= az) return [p.z * dens, p.y * dens];
  return [p.x * dens, p.y * dens];
};

/** UV de tronco en la banda de madera: u a lo largo (m × 0,5), v alrededor dentro de la banda. */
const uvTronco = (largo: number, banda: readonly [number, number]) => (u: number, v: number): [number, number] => [v * largo * 0.5, banda[0] + u * (banda[1] - banda[0])];

/**
 * Pieza de empalizada de 1 m a lo largo de X (como `muralla/tramo`, 8 m de alto para escalar igual): zócalo de
 * piedra y tres troncos afilados.
 */
export function empalizada(): Parte[] {
  const madera: THREE.BufferGeometry[] = [];
  const xs = [-0.33, 0, 0.33];
  const altos = [7.6, 8, 7.8];
  xs.forEach((x, k) => {
    const h = altos[k]!;
    madera.push(prep(new THREE.CylinderGeometry(0.18, 0.2, h, 7, 1, true), M(x, h / 2, 0), uvTronco(h, BANDA.maderaOscura)));
    madera.push(prep(new THREE.ConeGeometry(0.18, 0.7, 7, 1, true), M(x, h + 0.35, 0), uvTronco(0.7, BANDA.maderaClara)));
  });
  // Travesaño por dentro.
  madera.push(prep(new THREE.BoxGeometry(1.02, 0.22, 0.14), M(0, 5.5, -0.28), (u, v) => [u, BANDA.maderaClara[0] + v * 0.2]));
  const piedra = prep(new THREE.BoxGeometry(1.02, 1.4, 1.2), M(0, 0.5, 0), uvTriplanar(0.5));
  return [
    { material: 'WoodTrim', geometria: juntar(madera) },
    { material: 'RockTrim', geometria: piedra },
  ];
}

/**
 * Puente de piedra en arco a lo largo de su Z local, tablero a y = 0 (la instancia va a `p.altura`). Las rampas
 * bajan hasta el suelo de las orillas.
 */
export function puentePiedra(p: Puente, altura: Altura): Parte[] {
  const L = p.largo;
  const W = p.ancho;
  const dx = Math.sin(p.rot);
  const dz = Math.cos(p.rot);
  const rampa = 4;
  const hA = Math.min(0, altura(p.x - dx * (L / 2 + rampa), p.z - dz * (L / 2 + rampa)) - p.altura);
  const hB = Math.min(0, altura(p.x + dx * (L / 2 + rampa), p.z + dz * (L / 2 + rampa)) - p.altura);
  const fondo = Math.min(hA, hB, -4.5) - 1.5;
  const R = Math.min(L / 2 - 1.5, Math.max(2, -fondo - 1.2));
  // Perfil en (z, y): forma con el hueco del arco.
  const s = new THREE.Shape();
  s.moveTo(-L / 2 - rampa, fondo);
  s.lineTo(-L / 2 - rampa, hA);
  s.lineTo(-L / 2, 0);
  s.lineTo(L / 2, 0);
  s.lineTo(L / 2 + rampa, hB);
  s.lineTo(L / 2 + rampa, fondo);
  s.lineTo(R, fondo);
  s.absarc(0, fondo, R, 0, Math.PI, false);
  s.lineTo(-L / 2 - rampa, fondo);
  const cuerpo = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false, curveSegments: 14 });
  // La forma está en (x = z local, y); extruida a lo largo de +Z → girar para que el largo vaya por Z local.
  const giro = new THREE.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(W / 2, 0, 0));
  const g1 = prep(cuerpo, giro, uvTriplanar(DENS_CALIZA));
  // Pretiles.
  const pretiles: THREE.BufferGeometry[] = [];
  for (const lado of [-1, 1]) {
    pretiles.push(prep(new THREE.BoxGeometry(0.45, 0.9, L), M(lado * (W / 2 - 0.22), 0.45, 0), uvTriplanar(DENS_CALIZA)));
    for (const k of [-1, 1]) {
      const ang = Math.atan2((k < 0 ? hA : hB) - 0, rampa);
      const g = new THREE.BoxGeometry(0.45, 0.9, Math.hypot(rampa, k < 0 ? hA : hB));
      const m = new THREE.Matrix4()
        .makeRotationX(k < 0 ? ang : -ang)
        .premultiply(new THREE.Matrix4().makeTranslation(lado * (W / 2 - 0.22), 0.45 + (k < 0 ? hA : hB) / 2, k * (L / 2 + rampa / 2)));
      pretiles.push(prep(g, m, uvTriplanar(DENS_CALIZA)));
    }
  }
  // Cornisa de bloques bajo el pretil.
  const cornisa: THREE.BufferGeometry[] = [];
  for (const lado of [-1, 1]) cornisa.push(prep(new THREE.BoxGeometry(0.25, 0.3, L + 0.4), M(lado * (W / 2 + 0.05), -0.2, 0), (u, v) => [u * L * 0.5, BANDA.piedraBloques[0] + v * 0.28]));
  return [
    { material: 'Caliza', geometria: juntar([g1, ...pretiles]) },
    { material: 'RockTrim', geometria: juntar(cornisa) },
  ];
}

/** Vado: dos hileras de piedras planas a lo largo de Z local; y = 0 es el nivel del agua. */
export function vado(p: Puente): Parte[] {
  const piedras: THREE.BufferGeometry[] = [];
  let s = 11;
  const azar = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = Math.ceil(p.largo / 0.95);
  for (let i = 0; i <= n; i++) {
    const z = -p.largo / 2 + (p.largo * i) / n;
    for (const lado of [-0.55, 0.55]) {
      if (azar() < 0.2) continue;
      const r = 0.42 + azar() * 0.18;
      piedras.push(prep(new THREE.CylinderGeometry(r, r * 1.15, 0.55, 7), M(lado + (azar() - 0.5) * 0.3, 0.02, z + (azar() - 0.5) * 0.3, azar() * 3, 1, 1, 0.8 + azar() * 0.4), uvTriplanar(0.6)));
    }
  }
  return [{ material: 'RockTrim', geometria: juntar(piedras) }];
}

// ── Carteles de cruce ──────────────────────────────────────────────────────────────────────────────────────────

const ATLAS_COLS = 4;
const ATLAS_FILAS = 16;
const CELDA_W = 256;
const CELDA_H = 64;

/** Atlas de tablillas: cada destino ocupa dos huecos (flecha a la derecha y a la izquierda). */
export class AtlasCarteles {
  readonly textura: THREE.CanvasTexture;
  readonly material: THREE.MeshStandardMaterial;
  private readonly huecos = new Map<string, number>();
  private readonly ctx: CanvasRenderingContext2D;
  private siguiente = 0;

  constructor() {
    const c = document.createElement('canvas');
    c.width = ATLAS_COLS * CELDA_W;
    c.height = ATLAS_FILAS * CELDA_H;
    this.ctx = c.getContext('2d')!;
    this.textura = new THREE.CanvasTexture(c);
    this.textura.colorSpace = THREE.SRGBColorSpace;
    this.textura.anisotropy = 4;
    this.material = new THREE.MeshStandardMaterial({ name: 'Cartel', map: this.textura, alphaTest: 0.5, roughness: 0.9, vertexColors: true, side: THREE.FrontSide });
  }

  /** Hueco (0..63) con el texto pintado; `derecha` = la flecha apunta a la derecha del texto. */
  hueco(texto: string, derecha: boolean): number {
    const k = `${texto}|${derecha ? 'd' : 'i'}`;
    const ya = this.huecos.get(k);
    if (ya !== undefined) return ya;
    const n = this.siguiente++ % (ATLAS_COLS * ATLAS_FILAS);
    const x0 = (n % ATLAS_COLS) * CELDA_W;
    const y0 = Math.floor(n / ATLAS_COLS) * CELDA_H;
    const g = this.ctx;
    g.save();
    g.translate(x0, y0);
    g.clearRect(0, 0, CELDA_W, CELDA_H);
    // Tablilla con punta de flecha.
    const punta = 34;
    g.beginPath();
    if (derecha) {
      g.moveTo(4, 6);
      g.lineTo(CELDA_W - punta, 6);
      g.lineTo(CELDA_W - 3, CELDA_H / 2);
      g.lineTo(CELDA_W - punta, CELDA_H - 6);
      g.lineTo(4, CELDA_H - 6);
    } else {
      g.moveTo(CELDA_W - 4, 6);
      g.lineTo(punta, 6);
      g.lineTo(3, CELDA_H / 2);
      g.lineTo(punta, CELDA_H - 6);
      g.lineTo(CELDA_W - 4, CELDA_H - 6);
    }
    g.closePath();
    const madera = g.createLinearGradient(0, 6, 0, CELDA_H - 6);
    madera.addColorStop(0, '#8d6a43');
    madera.addColorStop(0.5, '#7a5735');
    madera.addColorStop(1, '#5e4127');
    g.fillStyle = madera;
    g.fill();
    // Vetas.
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(40,25,12,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      const y = 10 + i * 7.5;
      g.moveTo(0, y);
      g.bezierCurveTo(70, y + 2, 160, y - 2, CELDA_W, y + 1);
      g.stroke();
    }
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = '#3b2716';
    g.stroke();
    // Texto tallado y pintado en crema.
    let tam = 30;
    g.font = `bold ${tam}px Georgia, 'Times New Roman', serif`;
    const ancho = CELDA_W - punta - 18;
    while (g.measureText(texto).width > ancho && tam > 14) g.font = `bold ${--tam}px Georgia, 'Times New Roman', serif`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    const cx = derecha ? (CELDA_W - punta + 4) / 2 + 2 : (CELDA_W + punta - 4) / 2 - 2;
    g.fillStyle = '#2a1a0c';
    g.fillText(texto, cx + 1.5, CELDA_H / 2 + 2.5);
    g.fillStyle = '#f1e3c2';
    g.fillText(texto, cx, CELDA_H / 2 + 1);
    g.restore();
    this.textura.needsUpdate = true;
    this.huecos.set(k, n);
    return n;
  }

  /** Rectángulo UV [u0, v0, u1, v1] del hueco (v hacia arriba, como en three). */
  uv(n: number): [number, number, number, number] {
    const c = n % ATLAS_COLS;
    const f = Math.floor(n / ATLAS_COLS);
    const u0 = c / ATLAS_COLS;
    const u1 = (c + 1) / ATLAS_COLS;
    const v1 = 1 - f / ATLAS_FILAS;
    const v0 = 1 - (f + 1) / ATLAS_FILAS;
    return [u0, v0, u1, v1];
  }

  dispose(): void {
    this.textura.dispose();
    this.material.dispose();
  }
}

/** Texto de una tablilla: «Castelvar · 680 m» (km a partir de 1.000 m). */
export function textoDestino(nombre: string, metros: number): string {
  const d = metros >= 1000 ? `${(metros / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(metros / 10) * 10} m`;
  return `${nombre} · ${d}`;
}

/**
 * Poste con tablillas (sin giro: las tablillas apuntan en coordenadas de mundo). Origen al pie del poste.
 * Material `Cartel` para las tablillas (atlas) y `WoodTrim` para el poste.
 */
export function cartel(c: Cruce, atlas: AtlasCarteles): Parte[] {
  const poste = prep(new THREE.CylinderGeometry(0.09, 0.11, 2.9, 8), M(0, 1.45, 0), uvTronco(2.9, BANDA.maderaOscura));
  const remate = prep(new THREE.ConeGeometry(0.13, 0.22, 8), M(0, 3.0, 0), uvTronco(0.3, BANDA.maderaOscura));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const largo = 1.55;
  const alto = largo * (CELDA_H / CELDA_W);
  c.destinos.slice(0, 4).forEach((d, k) => {
    const dx = Math.sin(d.rot);
    const dz = Math.cos(d.rot);
    const y = 2.55 - k * 0.48;
    const texto = textoDestino(d.nombre, d.metros);
    for (const cara of [1, -1]) {
      // Cara delantera: normal (−dz, dx) → al mirarla, el destino queda a la derecha (flecha a la derecha).
      const nx = -dz * cara;
      const nz = dx * cara;
      const off = 0.025;
      const [u0, v0, u1, v1] = atlas.uv(atlas.hueco(texto, cara > 0));
      const b = pos.length / 3;
      const x0 = dx * 0.08 + nx * off;
      const z0 = dz * 0.08 + nz * off;
      const x1 = dx * (0.08 + largo) + nx * off;
      const z1 = dz * (0.08 + largo) + nz * off;
      pos.push(x0, y - alto / 2, z0, x1, y - alto / 2, z1, x1, y + alto / 2, z1, x0, y + alto / 2, z0);
      for (let i = 0; i < 4; i++) nor.push(nx, 0, nz);
      // Delante: u crece hacia el destino. Detrás: u crece hacia el poste (para no ver el texto al revés).
      if (cara > 0) uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      else uv.push(u1, v0, u0, v0, u0, v1, u1, v1);
      // Orden según la cara para que la normal geométrica coincida.
      if (cara > 0) idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      else idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  });
  const tablas = new THREE.BufferGeometry();
  tablas.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tablas.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  tablas.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tablas.setAttribute('color', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 3).fill(1), 3));
  tablas.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return [
    { material: 'WoodTrim', geometria: juntar([poste, remate]) },
    { material: 'Cartel', geometria: tablas },
  ];
}

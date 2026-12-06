// Texturas de partícula pintadas en canvas al arrancar (sin archivos).
//
// Atlas 2 × 2 (256 px): 0 mancha suave redonda · 1 bocanada de humo · 2 hoja · 3 copo irregular (ceniza/nieve).
// El índice 0 es la casilla de arriba a la izquierda (así lo lee three.quarks con uTileCount = vTileCount = 2).
import * as THREE from 'three';

export const TESELA = { mancha: 0, humo: 1, hoja: 2, copo: 3 } as const;

const LADO = 128;

function lienzo(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('clima: sin contexto 2D');
  return [c, ctx];
}

/** Generador simple con semilla para que el atlas salga siempre igual. */
function aleatorio(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mancha(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  const r = LADO / 2;
  const g = ctx.createRadialGradient(ox + r, oy + r, 0, ox + r, oy + r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, LADO, LADO);
}

function humo(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  const azar = aleatorio(7);
  // Varias manchas blandas superpuestas dentro de un círculo: borde irregular, centro denso.
  for (let i = 0; i < 26; i++) {
    const a = azar() * Math.PI * 2;
    const d = Math.sqrt(azar()) * 26;
    const cx = ox + 64 + Math.cos(a) * d;
    const cy = oy + 64 + Math.sin(a) * d;
    const r = 18 + azar() * 22;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hoja(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  ctx.save();
  ctx.translate(ox + 64, oy + 64);
  ctx.rotate(-0.6);
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(30, -10, 0, 46);
  ctx.quadraticCurveTo(-30, -10, 0, -46);
  ctx.fill();
  // Nervio central más oscuro (el color lo pone la partícula).
  ctx.strokeStyle = 'rgba(150,150,150,1)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(0, 50);
  ctx.stroke();
  ctx.restore();
}

function copo(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  const azar = aleatorio(31);
  ctx.save();
  ctx.translate(ox + 64, oy + 64);
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 22 + azar() * 22;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Bordes suaves: un velo radial encima.
  const g = ctx.createRadialGradient(ox + 64, oy + 64, 20, ox + 64, oy + 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, LADO, LADO);
  ctx.globalCompositeOperation = 'source-over';
}

/** Atlas común de los dos lotes de billboards (normal y aditivo). */
export function crearAtlas(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(LADO * 2, LADO * 2);
  mancha(ctx, 0, 0);
  humo(ctx, LADO, 0);
  hoja(ctx, 0, LADO);
  copo(ctx, LADO, LADO);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Gota estirada: u a lo largo de la velocidad (0 = cabeza), v a lo ancho. Cabeza más opaca, cola que se apaga y
 * bordes laterales suaves: así la gota se lee como un hilo fino y no como una raya dura.
 */
export function crearTexturaGota(): THREE.CanvasTexture {
  const [c, ctx] = lienzo(64, 16);
  const img = ctx.createImageData(64, 16);
  for (let y = 0; y < 16; y++) {
    const v = (y + 0.5) / 16;
    const lado = Math.max(0, 1 - Math.abs(v * 2 - 1));
    for (let x = 0; x < 64; x++) {
      const u = (x + 0.5) / 64;
      const largo = Math.min(1, u * 6) * (1 - u) ** 0.6;
      const a = largo * lado * lado;
      const i = (y * 64 + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

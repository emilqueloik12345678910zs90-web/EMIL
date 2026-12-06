// Banco: vista cenital 2D de los datos de src/content/mundo.ts (regiones, relieve, agua, caminos, pueblos, lugares).
// ?vista=mundo|castelvar|robledo|… · solo para `npm run dev`.
import * as M from '../src/content/mundo';
import { LIMITES_MUNDO } from '../src/core/mundo';

const lienzo = document.getElementById('lienzo') as HTMLCanvasElement;
const ctx = lienzo.getContext('2d')!;
const info = document.getElementById('info')!;

const COLOR_BIOMA: Record<string, [number, number, number]> = {
  prado: [120, 150, 80],
  bosque: [66, 104, 56],
  taiga: [70, 96, 82],
  nieve: [226, 232, 238],
  bosqueAntiguo: [60, 90, 70],
  ceniza: [96, 90, 86],
  orilla: [170, 160, 120],
  montana: [120, 112, 104],
};

interface Vista {
  cx: number;
  cz: number;
  ancho: number;
}

function vistaDe(id: string): Vista {
  if (id === 'mundo') return { cx: 50, cz: -150, ancho: 3400 };
  const p = M.PUEBLO_POR_ID[id];
  if (!p) return { cx: 0, cz: 0, ancho: 3000 };
  return { cx: p.x, cz: p.z, ancho: id === 'robledo' ? 420 : p.radioDiseno * 2.8 };
}

function dibujar(id: string): void {
  const W = (lienzo.width = window.innerWidth);
  const H = (lienzo.height = window.innerHeight);
  const v = vistaDe(id);
  const esc = W / v.ancho;
  const aPx = (x: number, z: number): [number, number] => [(x - v.cx) * esc + W / 2, (z - v.cz) * esc + H / 2];
  const aMundo = (px: number, py: number): [number, number] => [(px - W / 2) / esc + v.cx, (py - H / 2) / esc + v.cz];
  const t0 = performance.now();
  // Fondo: bioma + sombreado del relieve + agua.
  const paso = id === 'mundo' ? 3 : 2;
  const img = ctx.createImageData(W, H);
  for (let py = 0; py < H; py += paso) {
    for (let px = 0; px < W; px += paso) {
      const [x, z] = aMundo(px, py);
      const h = M.alturaBase(x, z);
      const hx = M.alturaBase(x + 2, z);
      const hz = M.alturaBase(x, z + 2);
      const luz = Math.max(0.45, Math.min(1.25, 1 + ((h - hx) * 0.7 + (h - hz) * 0.5) / 2));
      let [r, g, b] = COLOR_BIOMA[M.biomaEn(x, z)] ?? [255, 0, 255];
      const agua = M.aguaEn(x, z);
      if (agua !== null) [r, g, b] = [60, 110, 150];
      const fuera = x < LIMITES_MUNDO.xMin || x > LIMITES_MUNDO.xMax || z < LIMITES_MUNDO.zMin || z > LIMITES_MUNDO.zMax;
      const k = (fuera ? 0.7 : 1) * (agua !== null ? 1 : luz);
      for (let dy = 0; dy < paso && py + dy < H; dy++) {
        for (let dx = 0; dx < paso && px + dx < W; dx++) {
          const o = ((py + dy) * W + px + dx) * 4;
          img.data[o] = r * k;
          img.data[o + 1] = g * k;
          img.data[o + 2] = b * k;
          img.data[o + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  // Límites.
  ctx.strokeStyle = '#ffffff88';
  ctx.setLineDash([6, 6]);
  const [l0x, l0y] = aPx(LIMITES_MUNDO.xMin, LIMITES_MUNDO.zMin);
  const [l1x, l1y] = aPx(LIMITES_MUNDO.xMax, LIMITES_MUNDO.zMax);
  ctx.strokeRect(l0x, l0y, l1x - l0x, l1y - l0y);
  ctx.setLineDash([]);
  // Caminos.
  for (const r of M.RECORRIDOS) {
    const pl = M.lineaPropia(r);
    ctx.strokeStyle = '#d9c08a';
    ctx.lineWidth = Math.max(1.5, r.ancho * esc);
    ctx.beginPath();
    pl.puntos.forEach((p, i) => (i ? ctx.lineTo(...aPx(p.x, p.z)) : ctx.moveTo(...aPx(p.x, p.z))));
    ctx.stroke();
    for (const h of M.hitosDe(r)) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(aPx(h.x, h.z)[0] - 1.5, aPx(h.x, h.z)[1] - 1.5, 3, 3);
    }
  }
  // Pueblos: calles, plazas, edificios.
  for (const p of M.PUEBLOS) {
    for (const k of p.calles) {
      ctx.strokeStyle = '#b8b0a0';
      ctx.lineWidth = Math.max(1, k.ancho * esc);
      ctx.beginPath();
      k.linea.puntos.forEach((q, i) => (i ? ctx.lineTo(...aPx(q.x, q.z)) : ctx.moveTo(...aPx(q.x, q.z))));
      ctx.stroke();
    }
    for (const pz of p.plazas) {
      ctx.fillStyle = '#c9b88f88';
      if (pz.zona.forma === 'circulo') {
        const [x, y] = aPx(pz.zona.x, pz.zona.z);
        ctx.beginPath();
        ctx.arc(x, y, pz.zona.radio * esc, 0, Math.PI * 2);
        ctx.fill();
      } else poligono(M.esquinas(pz.zona.rect), aPx, true);
    }
    for (const c of p.campos) {
      ctx.fillStyle = c.cultivo === 'trigo' ? '#d8c25a99' : '#6fa04a99';
      poligono(c.poligono, aPx, true);
    }
    if (p.muralla) {
      const m = p.muralla;
      ctx.strokeStyle = '#e8e0d0';
      ctx.lineWidth = Math.max(1.5, m.grueso * esc);
      for (const t of m.tramos) {
        ctx.beginPath();
        for (let k = 0; k <= 20; k++) {
          const a = t.t0 + ((t.t1 - t.t0) * k) / 20;
          const [x, y] = aPx(m.cx + m.radioX * Math.cos(a), m.cz + m.radioZ * Math.sin(a));
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      for (const t of m.torres) {
        const [x, y] = aPx(t.x, t.z);
        ctx.fillStyle = '#e8e0d0';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, (t.diametro / 2) * esc), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const e of p.edificios) {
      ctx.fillStyle = e.quemada ? '#222' : e.casa ? '#c0473a' : '#e0a030';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      const r = M.rectDeEdificio(e);
      poligono(M.esquinas(r), aPx, true, true);
      // Fachada.
      const [fx, fy] = aPx(e.x + Math.sin(e.rot) * (r.fondo / 2), e.z + Math.cos(e.rot) * (r.fondo / 2));
      ctx.fillStyle = '#fff';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
      if (e.nombre && id !== 'mundo') {
        ctx.fillStyle = '#fff';
        ctx.font = '11px system-ui';
        ctx.fillText(e.nombre, ...aPx(e.x, e.z));
      }
    }
    for (const o of p.objetos) {
      const [x, y] = aPx(o.x, o.z);
      ctx.fillStyle = '#7fd0ff';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    if (id === 'mundo') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui';
      ctx.fillText(p.nombre, ...aPx(p.x + 20, p.z));
    }
  }
  for (const pu of M.PUENTES) {
    const r = { x: pu.x, z: pu.z, rot: pu.rot, ancho: pu.ancho, fondo: pu.largo };
    ctx.fillStyle = pu.tipo === 'vado' ? '#9ab' : '#8b5a2b';
    poligono(M.esquinas(r), aPx, true);
  }
  for (const l of M.LUGARES) {
    const [x, y] = aPx(l.x, l.z);
    ctx.strokeStyle = '#ff6';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, l.radio * esc), 0, Math.PI * 2);
    ctx.stroke();
    if (id === 'mundo') {
      ctx.fillStyle = '#ff6';
      ctx.font = '11px system-ui';
      ctx.fillText(l.nombre, x + 6, y - 6);
    }
  }
  for (const c of M.crucesDeCaminos()) {
    const [x, y] = aPx(c.poste.x, c.poste.z);
    ctx.fillStyle = '#f0f';
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  const [ix, iy] = aPx(M.INICIO.x, M.INICIO.z);
  ctx.fillStyle = '#0ff';
  ctx.beginPath();
  ctx.arc(ix, iy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0ff';
  ctx.beginPath();
  ctx.moveTo(ix, iy);
  ctx.lineTo(ix + Math.sin(M.INICIO.rotY) * 30, iy + Math.cos(M.INICIO.rotY) * 30);
  ctx.stroke();
  const p = M.PUEBLO_POR_ID[id];
  info.textContent = [
    `vista ${id}  ·  ${Math.round(performance.now() - t0)} ms`,
    p ? `${p.edificios.length} edificios (${p.edificios.filter((e) => e.casa).length} casas)` : `${M.ELEMENTOS.length} elementos`,
    'rojo casa · naranja con nombre · negro quemada',
    'amarillo lugares · magenta carteles · cian inicio',
  ].join('\n');
  (window as unknown as { __mapaListo: boolean }).__mapaListo = true;
}

function poligono(pts: readonly M.P2[], aPx: (x: number, z: number) => [number, number], relleno: boolean, borde = false): void {
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(...aPx(q.x, q.z)) : ctx.moveTo(...aPx(q.x, q.z))));
  ctx.closePath();
  if (relleno) ctx.fill();
  if (borde) ctx.stroke();
}

const inicial = new URLSearchParams(location.search).get('vista') ?? 'mundo';
for (const b of document.querySelectorAll<HTMLButtonElement>('#botones button')) {
  b.classList.toggle('activo', b.dataset.vista === inicial);
  b.onclick = () => {
    for (const o of document.querySelectorAll('#botones button')) o.classList.remove('activo');
    b.classList.add('activo');
    dibujar(b.dataset.vista!);
  };
}
dibujar(inicial);

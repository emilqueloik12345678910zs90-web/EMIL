// Suelos propios de los pueblos: calles y plazas (malla fina pegada al suelo con la textura de `SUELOS`, UV en
// coordenadas de mundo para que los trozos solapados no se noten) y campos de cultivo (textura de surcos pintada en
// canvas). Una malla por (celda × suelo); las geometrías son de la celda y se liberan con ella; los materiales son
// compartidos.
import * as THREE from 'three';
import type { Campo } from '../../content/mundo';
import type { Altura, TramoCalle } from './plan';
import type { Plaza } from '../../content/mundo';

/** Altura sobre el suelo (m) de calles, plazas y campos; con polygonOffset para ganar al terreno. */
const SOBRE = { calle: 0.06, plaza: 0.08, campo: 0.05 } as const;

const METROS_POR_DEFECTO: Record<string, number> = { adoquin: 3, tierra: 4, camino: 3, ceniza: 4, musgo: 4, hierba: 4, nieve: 6, roca: 6, arena: 4 };

class Acumulador {
  pos: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  v(x: number, y: number, z: number, u: number, w: number): number {
    this.pos.push(x, y, z);
    this.uv.push(u, w);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void {
    // a-b-c-d en sentido antihorario visto desde arriba (+Y).
    this.idx.push(a, b, c, a, c, d);
  }
  geometria(): THREE.BufferGeometry | null {
    if (this.idx.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** Rejilla conformada al suelo sobre un cuadrilátero (a, b, c, d en orden), con UV de mundo / metros. */
function rejilla(acc: Acumulador, q: readonly { x: number; z: number }[], paso: number, altura: Altura, sobre: number, uvDe: (x: number, z: number) => [number, number]): void {
  const [a, b, c, d] = q as [{ x: number; z: number }, { x: number; z: number }, { x: number; z: number }, { x: number; z: number }];
  const nu = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / paso));
  const nv = Math.max(1, Math.ceil(Math.hypot(d.x - a.x, d.z - a.z) / paso));
  const base = acc.pos.length / 3;
  for (let j = 0; j <= nv; j++) {
    const t = j / nv;
    for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const x0 = a.x + (b.x - a.x) * s;
      const z0 = a.z + (b.z - a.z) * s;
      const x1 = d.x + (c.x - d.x) * s;
      const z1 = d.z + (c.z - d.z) * s;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const [u, w] = uvDe(x, z);
      acc.v(x, altura(x, z) + sobre, z, u, w);
    }
  }
  // Orientación: comprobar si (a→b)×(a→d) apunta hacia arriba.
  const arriba = (b.x - a.x) * (d.z - a.z) - (b.z - a.z) * (d.x - a.x) > 0;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const p = base + j * (nu + 1) + i;
      if (arriba) acc.quad(p, p + nu + 1, p + nu + 2, p + 1);
      else acc.quad(p, p + 1, p + nu + 2, p + nu + 1);
    }
  }
}

export class Suelos {
  private readonly materiales = new Map<string, THREE.MeshStandardMaterial>();
  private metros: Record<string, number> = { ...METROS_POR_DEFECTO };
  private readonly texturas = new THREE.TextureLoader();

  constructor(private readonly base: string) {
    fetch(`${base}suelo/suelos.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, { metros?: number }>>) : ({} as Record<string, { metros?: number }>)))
      .then((j) => {
        for (const [k, v] of Object.entries(j)) if (v?.metros) this.metros[k] = v.metros;
      })
      .catch(() => undefined);
  }

  private material(suelo: string): THREE.MeshStandardMaterial {
    let m = this.materiales.get(suelo);
    if (m) return m;
    if (suelo.startsWith('campo:')) {
      m = new THREE.MeshStandardMaterial({ map: texturaCampo(suelo.slice(6) as Campo['cultivo']), roughness: 1 });
    } else {
      const carga = (sufijo: string, color: boolean): THREE.Texture => {
        const t = this.texturas.load(`${this.base}suelo/${suelo}_${sufijo}.webp`);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (color) t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      m = new THREE.MeshStandardMaterial({ map: carga('color', true), normalMap: carga('normal', false), roughness: 0.95 });
    }
    m.name = `suelo:${suelo}`;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    this.materiales.set(suelo, m);
    return m;
  }

  /** Mallas de una celda (una por suelo). Las geometrías son nuevas: hay que liberarlas con la celda. */
  construir(calles: readonly TramoCalle[], plazas: readonly Plaza[], campos: readonly Campo[], altura: Altura): THREE.Mesh[] {
    const porSuelo = new Map<string, Acumulador>();
    const acc = (s: string): Acumulador => {
      let a = porSuelo.get(s);
      if (!a) porSuelo.set(s, (a = new Acumulador()));
      return a;
    };
    const uvMundo = (s: string) => {
      const m = this.metros[s] ?? 4;
      return (x: number, z: number): [number, number] => [x / m, -z / m];
    };
    for (const c of calles) {
      const l = Math.hypot(c.bx - c.ax, c.bz - c.az) || 1;
      const dx = (c.bx - c.ax) / l;
      const dz = (c.bz - c.az) / l;
      // Se alarga medio ancho por cada lado para cerrar las curvas (el solape no se ve: UV de mundo).
      const e = c.ancho * 0.35;
      const ax = c.ax - dx * e;
      const az = c.az - dz * e;
      const bx = c.bx + dx * e;
      const bz = c.bz + dz * e;
      const nx = -dz * (c.ancho / 2);
      const nz = dx * (c.ancho / 2);
      rejilla(acc(c.suelo), [{ x: ax - nx, z: az - nz }, { x: bx - nx, z: bz - nz }, { x: bx + nx, z: bz + nz }, { x: ax + nx, z: az + nz }], 2, altura, SOBRE.calle, uvMundo(c.suelo));
    }
    for (const p of plazas) {
      const a = acc(p.suelo);
      const uv = uvMundo(p.suelo);
      if (p.zona.forma === 'rect') {
        const r = p.zona.rect;
        const c = Math.cos(r.rot);
        const s = Math.sin(r.rot);
        const L = (lx: number, lz: number) => ({ x: r.x + lx * c + lz * s, z: r.z - lx * s + lz * c });
        const w = r.ancho / 2;
        const f = r.fondo / 2;
        rejilla(a, [L(-w, -f), L(w, -f), L(w, f), L(-w, f)], 3, altura, SOBRE.plaza, uv);
      } else {
        const { x, z, radio } = p.zona;
        const anillos = Math.max(2, Math.ceil(radio / 3));
        const lados = 32;
        const centro = a.v(x, altura(x, z) + SOBRE.plaza, z, ...uv(x, z));
        let previo: number[] = [];
        for (let k = 1; k <= anillos; k++) {
          const rr = (radio * k) / anillos;
          const fila: number[] = [];
          for (let i = 0; i < lados; i++) {
            const ang = (i / lados) * Math.PI * 2;
            const px = x + Math.cos(ang) * rr;
            const pz = z + Math.sin(ang) * rr;
            fila.push(a.v(px, altura(px, pz) + SOBRE.plaza, pz, ...uv(px, pz)));
          }
          for (let i = 0; i < lados; i++) {
            const i2 = (i + 1) % lados;
            // Ángulo creciente en (x, z) gira de +X hacia +Z: visto desde arriba es horario → invertir.
            if (k === 1) a.idx.push(centro, fila[i2]!, fila[i]!);
            else a.quad(previo[i]!, previo[i2]!, fila[i2]!, fila[i]!);
          }
          previo = fila;
        }
      }
    }
    for (const c of campos) {
      const q = c.poligono;
      if (q.length < 4) continue;
      const a = q[0]!;
      const b = q[1]!;
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ux = (b.x - a.x) / l;
      const uz = (b.z - a.z) / l;
      // Surcos a lo largo del primer lado: u = metros a lo largo / 4, v = metros a lo ancho / 1,2 (un surco).
      rejilla(acc(`campo:${c.cultivo}`), q.slice(0, 4), 3, altura, SOBRE.campo, (x, z) => {
        const dx = x - a.x;
        const dz = z - a.z;
        return [(dx * ux + dz * uz) / 4, (-dx * uz + dz * ux) / 1.2];
      });
    }
    const out: THREE.Mesh[] = [];
    for (const [s, a] of porSuelo) {
      const g = a.geometria();
      if (!g) continue;
      const m = new THREE.Mesh(g, this.material(s));
      m.name = `suelo:${s}`;
      m.receiveShadow = true;
      out.push(m);
    }
    return out;
  }

  dispose(): void {
    for (const m of this.materiales.values()) {
      m.map?.dispose();
      m.normalMap?.dispose();
      m.dispose();
    }
    this.materiales.clear();
  }
}

/** Textura de un surco (se repite): trigo dorado, coles en hileras o barbecho. */
function texturaCampo(cultivo: Campo['cultivo']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  const tierra = cultivo === 'barbecho' ? '#6b5238' : '#5a4330';
  g.fillStyle = tierra;
  g.fillRect(0, 0, 128, 64);
  // Lomo del surco (centro más claro) y su sombra.
  const lomo = g.createLinearGradient(0, 0, 0, 64);
  lomo.addColorStop(0, 'rgba(0,0,0,0.25)');
  lomo.addColorStop(0.5, 'rgba(255,230,190,0.12)');
  lomo.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = lomo;
  g.fillRect(0, 0, 128, 64);
  let semilla = 7;
  const azar = (): number => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  if (cultivo === 'trigo') {
    // Espigas: trazos verticales dorados y verdosos que llenan el lomo.
    for (let i = 0; i < 420; i++) {
      const x = azar() * 128;
      const y = 6 + azar() * 52;
      g.strokeStyle = azar() < 0.7 ? `hsl(${44 + azar() * 8}, ${55 + azar() * 15}%, ${48 + azar() * 14}%)` : `hsl(${70 + azar() * 15}, 35%, 38%)`;
      g.lineWidth = 1 + azar();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (azar() - 0.5) * 3, y - 4 - azar() * 5);
      g.stroke();
    }
  } else if (cultivo === 'coles') {
    for (let k = 0; k < 4; k++) {
      const x = 16 + k * 32 + (azar() - 0.5) * 4;
      const y = 32 + (azar() - 0.5) * 4;
      const r = 11 + azar() * 3;
      const grad = g.createRadialGradient(x - 2, y - 3, 1, x, y, r);
      grad.addColorStop(0, '#9cc26a');
      grad.addColorStop(0.6, '#4f7a3a');
      grad.addColorStop(1, '#2f4a24');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${azar() < 0.5 ? '120,140,70' : '40,30,20'},0.5)`;
      g.fillRect(azar() * 128, azar() * 64, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

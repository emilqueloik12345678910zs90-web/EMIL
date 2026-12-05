// Terreno de prueba de la entrega 0: colinas suaves por función de altura y algunos bloques de referencia.
// En la entrega 2 se sustituye por terreno por celdas con streaming.
import * as THREE from 'three';
import type { GameModule } from '../core/modules';

export const TAMANO = 240;

/** Altura del terreno en (x, z). Pura: la usa también la cápsula. */
export function alturaTerreno(x: number, z: number): number {
  const colinas = Math.sin(x * 0.045) * Math.cos(z * 0.04) * 3.2 + Math.sin((x + z) * 0.018) * 2.4;
  const detalle = Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.17) * 0.25;
  // Llano central para que la cápsula arranque en suelo tranquilo.
  const llano = Math.min(1, Math.hypot(x, z) / 30);
  return (colinas + detalle) * llano;
}

const PRADO = new THREE.Color(0x6f8f4a);
const PRADO_ALTO = new THREE.Color(0x9aa860);
const TIERRA = new THREE.Color(0x8a7454);

export function crearTerreno(scene: THREE.Scene): GameModule & { mallas: THREE.Object3D[] } {
  const mallas: THREE.Object3D[] = [];
  return {
    id: 'world',
    mallas,
    init() {
      const seg = 160;
      const geo = new THREE.PlaneGeometry(TAMANO, TAMANO, seg, seg);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colores = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const h = alturaTerreno(x, z);
        pos.setY(i, h);
        const t = THREE.MathUtils.clamp((h + 3) / 8, 0, 1);
        c.copy(PRADO).lerp(PRADO_ALTO, t);
        // Camino de tierra en cruz para orientarse.
        if (Math.abs(x) < 2.2 || Math.abs(z) < 2.2) c.lerp(TIERRA, 0.75);
        colores.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
      geo.computeVertexNormals();
      const suelo = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
      suelo.receiveShadow = true;
      suelo.name = 'terreno';
      scene.add(suelo);
      mallas.push(suelo);

      // Bloques de referencia (piedras) y «árboles» instanciados: dan escala y sensación de movimiento.
      const piedraGeo = new THREE.DodecahedronGeometry(1, 0);
      const piedraMat = new THREE.MeshStandardMaterial({ color: 0x8c8678, roughness: 0.9, flatShading: true });
      const troncoGeo = new THREE.CylinderGeometry(0.25, 0.35, 2, 6);
      const copaGeo = new THREE.ConeGeometry(1.6, 4, 7);
      const troncoMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 });
      const copaMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.9, flatShading: true });
      const N_ARBOLES = 220;
      const N_PIEDRAS = 70;
      const troncos = new THREE.InstancedMesh(troncoGeo, troncoMat, N_ARBOLES);
      const copas = new THREE.InstancedMesh(copaGeo, copaMat, N_ARBOLES);
      const piedras = new THREE.InstancedMesh(piedraGeo, piedraMat, N_PIEDRAS);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      const p = new THREE.Vector3();
      let semilla = 12345;
      const azar = (): number => {
        semilla = (semilla * 16807) % 2147483647;
        return semilla / 2147483647;
      };
      const lugarLibre = (): [number, number] => {
        for (;;) {
          const x = (azar() - 0.5) * (TAMANO - 20);
          const z = (azar() - 0.5) * (TAMANO - 20);
          if (Math.hypot(x, z) > 14 && Math.abs(x) > 4 && Math.abs(z) > 4) return [x, z];
        }
      };
      for (let i = 0; i < N_ARBOLES; i++) {
        const [x, z] = lugarLibre();
        const e = 0.8 + azar() * 0.7;
        const y = alturaTerreno(x, z);
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, azar() * 6.28);
        troncos.setMatrixAt(i, m.compose(p.set(x, y + 1 * e, z), q, s.set(e, e, e)));
        copas.setMatrixAt(i, m.compose(p.set(x, y + 3.8 * e, z), q, s.set(e, e, e)));
      }
      for (let i = 0; i < N_PIEDRAS; i++) {
        const [x, z] = lugarLibre();
        const e = 0.4 + azar() * 1.4;
        q.setFromEuler(new THREE.Euler(azar() * 3, azar() * 3, azar() * 3));
        piedras.setMatrixAt(i, m.compose(p.set(x, alturaTerreno(x, z) + e * 0.3, z), q, s.set(e, e * 0.7, e)));
      }
      for (const im of [troncos, copas, piedras]) {
        im.castShadow = true;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        scene.add(im);
        mallas.push(im);
      }

      // Hito central: una torre de piedra para orientarse (referencia de escala humana: 1,8 m).
      const torre = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.6, 9, 10),
        new THREE.MeshStandardMaterial({ color: 0xc9c2b0, roughness: 0.85 }),
      );
      torre.position.set(16, alturaTerreno(16, -16) + 4.5, -16);
      torre.castShadow = true;
      torre.receiveShadow = true;
      const tejado = new THREE.Mesh(
        new THREE.ConeGeometry(3, 3.5, 10),
        new THREE.MeshStandardMaterial({ color: 0xa8432f, roughness: 0.7 }),
      );
      tejado.position.y = 6.2;
      tejado.castShadow = true;
      torre.add(tejado);
      scene.add(torre);
      mallas.push(torre);
    },
    dispose() {
      for (const o of mallas) {
        o.removeFromParent();
        o.traverse((x) => {
          if (x instanceof THREE.Mesh) {
            x.geometry.dispose();
            (x.material as THREE.Material).dispose();
          }
        });
      }
    },
  };
}

// ---- Datos de obstáculos para las físicas (src/physics/world.ts) ----
// Repite la misma colocación determinista que `crearTerreno` (misma semilla y mismo orden de tiradas), sin dibujar.
// Si cambia la colocación de arriba, hay que cambiar esto igual (lo comprueba tests/unit/physics-terreno.test.ts).

export type ObstaculoTerreno =
  /** Cilindro vertical (troncos). Si `radioSuperior` difiere de `radio`, es un tronco de cono (torre). */
  | { tipo: 'cilindro'; x: number; y: number; z: number; radio: number; radioSuperior?: number; mediaAltura: number }
  /** Cono vertical (tejado de la torre). `y` es el centro. */
  | { tipo: 'cono'; x: number; y: number; z: number; radio: number; mediaAltura: number; soloCamara?: boolean }
  /** Caja orientada en Y. */
  | { tipo: 'caja'; x: number; y: number; z: number; medias: [number, number, number]; rotacionY: number }
  /** Roca: dodecaedro de radio 1 con escala y giro (cuaternión x, y, z, w), como la InstancedMesh de piedras. */
  | { tipo: 'roca'; x: number; y: number; z: number; escala: [number, number, number]; cuaternion: [number, number, number, number] };

/** Obstáculos estáticos del terreno de prueba: troncos, piedras y la torre (con su tejado). */
export function obstaculosTerreno(): ObstaculoTerreno[] {
  const lista: ObstaculoTerreno[] = [];
  let semilla = 12345;
  const azar = (): number => {
    semilla = (semilla * 16807) % 2147483647;
    return semilla / 2147483647;
  };
  const lugarLibre = (): [number, number] => {
    for (;;) {
      const x = (azar() - 0.5) * (TAMANO - 20);
      const z = (azar() - 0.5) * (TAMANO - 20);
      if (Math.hypot(x, z) > 14 && Math.abs(x) > 4 && Math.abs(z) > 4) return [x, z];
    }
  };
  // Árboles: tronco CylinderGeometry(0.25, 0.35, 2) escalado por e, centrado a y + e. Copa ConeGeometry(1.6, 4)
  // escalada por e a y + 3.8e: solo la ve la cámara (los personajes pasan por debajo).
  for (let i = 0; i < 220; i++) {
    const [x, z] = lugarLibre();
    const e = 0.8 + azar() * 0.7;
    azar(); // giro del árbol (no afecta al cilindro)
    lista.push({ tipo: 'cilindro', x, y: alturaTerreno(x, z) + e, z, radio: 0.32 * e, mediaAltura: e });
    lista.push({ tipo: 'cono', x, y: alturaTerreno(x, z) + 3.8 * e, z, radio: 1.6 * e, mediaAltura: 2 * e, soloCamara: true });
  }
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  for (let i = 0; i < 70; i++) {
    const [x, z] = lugarLibre();
    const e = 0.4 + azar() * 1.4;
    const ex = azar() * 3;
    const ey = azar() * 3;
    const ez = azar() * 3;
    q.setFromEuler(eu.set(ex, ey, ez));
    lista.push({
      tipo: 'roca',
      x,
      y: alturaTerreno(x, z) + e * 0.3,
      z,
      escala: [e, e * 0.7, e],
      cuaternion: [q.x, q.y, q.z, q.w],
    });
  }
  // Torre: CylinderGeometry(2.2, 2.6, 9) en (16, h + 4.5, −16) y tejado ConeGeometry(3, 3.5) 6,2 m más arriba.
  const hTorre = alturaTerreno(16, -16);
  lista.push({ tipo: 'cilindro', x: 16, y: hTorre + 4.5, z: -16, radio: 2.6, radioSuperior: 2.2, mediaAltura: 4.5 });
  lista.push({ tipo: 'cono', x: 16, y: hTorre + 4.5 + 6.2, z: -16, radio: 3, mediaAltura: 1.75 });
  return lista;
}

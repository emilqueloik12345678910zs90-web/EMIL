// Módulo de físicas (Rapier 0.21, WASM embebido). Escenario estático (terreno heightfield, troncos, rocas, torre,
// muros del borde) + personajes cinemáticos con KinematicCharacterController. No hay cuerpos dinámicos todavía:
// el mundo solo hace `step()` cuando cambia el escenario, para que las consultas (rayos, movimiento) lo vean.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { CuerpoPersonaje, Fisica } from './types';
import { crearControlador, crearCuerpoPersonaje, type CuerpoInterno } from './character';
import { CONSULTA_CAMARA, CONSULTA_ESCENARIO, GRUPOS_ESCENARIO, GRUPOS_FOLLAJE } from './grupos';
import { alturaTerreno, obstaculosTerreno, TAMANO, type ObstaculoTerreno } from '../world/test-terrain';

/** Subdivisiones del heightfield: las mismas que la malla visual (160 → 1,5 m), así los pies pisan lo que se ve. */
const SUBDIVISIONES = 160;
const ALTO_RAYO = 500;

export interface OpcionesFisica {
  /** Crea el terreno de prueba y sus obstáculos en `init` (por defecto true). */
  terrenoDePrueba?: boolean;
  /** Altura de respaldo donde todavía no hay celda de terreno cargada (la función pura del mundo). */
  altura?: (x: number, z: number) => number;
}

/** Fisica con extras para bancos y pruebas. */
export interface FisicaRapier extends Fisica {
  /** Mundo de Rapier (solo para depuración: no guardar referencias a sus objetos). */
  readonly mundo: RAPIER.World | null;
  /** Número de colisionadores estáticos del escenario. */
  readonly numEstaticos: number;
  /** Fuerza la actualización de las consultas tras añadir colisionadores (lo hace `update` y `rayo` solos). */
  sincronizar(): void;
}

let cargaRapier: Promise<void> | null = null;
/** Carga el WASM de Rapier una sola vez por página (o por proceso en las pruebas). */
export function cargarRapier(): Promise<void> {
  cargaRapier ??= RAPIER.init();
  return cargaRapier;
}

export function crearFisica(opciones: OpcionesFisica = {}): FisicaRapier {
  let mundo: RAPIER.World | null = null;
  let terreno: RAPIER.Collider | null = null;
  let controlador: RAPIER.KinematicCharacterController | null = null;
  let sucio = false;
  let numEstaticos = 0;
  const personajes = new Set<CuerpoInterno>();
  /** Celdas de terreno (heightfield por celda, entrega 2) y colisionadores agrupados para poder quitarlos. */
  const celdas = new Map<string, { c: RAPIER.Collider; x0: number; z0: number; tam: number }>();
  const grupos = new Map<string, RAPIER.Collider[]>();
  const alturaRespaldo = opciones.altura ?? alturaTerreno;
  const enGrupo = (grupo: string | undefined, c: RAPIER.Collider): void => {
    if (!grupo) return;
    let l = grupos.get(grupo);
    if (!l) grupos.set(grupo, (l = []));
    l.push(c);
  };
  // Temporales reutilizados (cero asignaciones por consulta).
  const bola = new RAPIER.Ball(0.4);
  const ROT_NULA = { x: 0, y: 0, z: 0, w: 1 };
  const rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const tmp = new THREE.Vector3();

  const necesitaMundo = (): RAPIER.World => {
    if (!mundo) throw new Error('Físicas sin iniciar: espera a init() antes de usarlas');
    return mundo;
  };

  const anadirEstatico = (desc: RAPIER.ColliderDesc, follaje = false): RAPIER.Collider => {
    const c = necesitaMundo().createCollider(desc.setCollisionGroups(follaje ? GRUPOS_FOLLAJE : GRUPOS_ESCENARIO));
    numEstaticos++;
    sucio = true;
    return c;
  };

  const sincronizar = (): void => {
    if (!mundo || !sucio) return;
    // En Rapier 0.21 no hay QueryPipeline aparte: las consultas usan la fase amplia, que se pone al día en step().
    // Sin cuerpos dinámicos el paso es casi gratis.
    mundo.step();
    sucio = false;
  };

  const crearHeightfield = (): void => {
    const n = SUBDIVISIONES;
    const filas = n + 1;
    // Convención de Rapier (comprobada con rayos): filas a lo largo de Z, columnas a lo largo de X,
    // orden por columnas (índice = fila + columna · (n + 1)), centrado en el origen y escalado a TAMANO.
    const alturas = new Float32Array(filas * filas);
    for (let col = 0; col <= n; col++) {
      const x = -TAMANO / 2 + (col / n) * TAMANO;
      for (let fila = 0; fila <= n; fila++) {
        const z = -TAMANO / 2 + (fila / n) * TAMANO;
        alturas[fila + col * filas] = alturaTerreno(x, z);
      }
    }
    terreno = anadirEstatico(RAPIER.ColliderDesc.heightfield(n, n, alturas, { x: TAMANO, y: 1, z: TAMANO }));
    // Muros invisibles en el borde (el terreno acaba en ±TAMANO/2).
    const b = TAMANO / 2 - 2;
    for (const [x, z, mx, mz] of [
      [b + 1, 0, 1, TAMANO / 2],
      [-b - 1, 0, 1, TAMANO / 2],
      [0, b + 1, TAMANO / 2, 1],
      [0, -b - 1, TAMANO / 2, 1],
    ] as const) {
      anadirEstatico(RAPIER.ColliderDesc.cuboid(mx, 40, mz).setTranslation(x, 0, z));
    }
  };

  const verticesDodecaedro = (() => {
    // Vértices únicos de DodecahedronGeometry(1, 0).
    const pos = new THREE.DodecahedronGeometry(1, 0).getAttribute('position') as THREE.BufferAttribute;
    const unicos: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (!unicos.some((u) => u.distanceToSquared(v) < 1e-6)) unicos.push(v);
    }
    return unicos;
  })();

  const anadirObstaculo = (o: ObstaculoTerreno): void => {
    switch (o.tipo) {
      case 'cilindro': {
        if (o.radioSuperior !== undefined && Math.abs(o.radioSuperior - o.radio) > 1e-3) {
          // Tronco de cono: casco convexo de dos anillos de 16 puntos.
          const p = new Float32Array(32 * 3);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            p.set([Math.cos(a) * o.radio, -o.mediaAltura, Math.sin(a) * o.radio], i * 3);
            p.set([Math.cos(a) * o.radioSuperior, o.mediaAltura, Math.sin(a) * o.radioSuperior], (16 + i) * 3);
          }
          const desc = RAPIER.ColliderDesc.convexHull(p);
          if (desc) anadirEstatico(desc.setTranslation(o.x, o.y, o.z));
        } else {
          anadirEstatico(RAPIER.ColliderDesc.cylinder(o.mediaAltura, o.radio).setTranslation(o.x, o.y, o.z));
        }
        break;
      }
      case 'cono':
        anadirEstatico(RAPIER.ColliderDesc.cone(o.mediaAltura, o.radio).setTranslation(o.x, o.y, o.z), o.soloCamara === true);
        break;
      case 'caja': {
        const desc = RAPIER.ColliderDesc.cuboid(o.medias[0], o.medias[1], o.medias[2]).setTranslation(o.x, o.y, o.z);
        const s = Math.sin(o.rotacionY / 2);
        anadirEstatico(desc.setRotation({ x: 0, y: s, z: 0, w: Math.cos(o.rotacionY / 2) }));
        break;
      }
      case 'roca': {
        const q = new THREE.Quaternion(...o.cuaternion);
        const escala = new THREE.Vector3(...o.escala);
        const p = new Float32Array(verticesDodecaedro.length * 3);
        verticesDodecaedro.forEach((v, i) => {
          tmp.copy(v).multiply(escala).applyQuaternion(q);
          p.set([tmp.x, tmp.y, tmp.z], i * 3);
        });
        const desc = RAPIER.ColliderDesc.convexHull(p);
        if (desc) anadirEstatico(desc.setTranslation(o.x, o.y, o.z));
        break;
      }
    }
  };

  const fisica: FisicaRapier = {
    id: 'physics',
    listo: false,
    get mundo() {
      return mundo;
    },
    get numEstaticos() {
      return numEstaticos;
    },
    async init() {
      await cargarRapier();
      // Sin gravedad global: los personajes son cinemáticos y aplican la suya (MOVIMIENTO.gravedad).
      mundo = new RAPIER.World({ x: 0, y: 0, z: 0 });
      controlador = crearControlador(mundo);
      if (opciones.terrenoDePrueba !== false) {
        crearHeightfield();
        for (const o of obstaculosTerreno()) anadirObstaculo(o);
      }
      sincronizar();
      (fisica as { listo: boolean }).listo = true;
    },
    update() {
      sincronizar();
    },
    crearPersonaje(id, x, z, op) {
      const m = necesitaMundo();
      if (!controlador) throw new Error('Físicas sin iniciar');
      sincronizar();
      const y = fisica.alturaSuelo(x, z);
      const c = crearCuerpoPersonaje(m, controlador, id, x, y, z, op?.radio, op?.altura, (px, pz) => fisica.alturaSuelo(px, pz));
      personajes.add(c);
      return c;
    },
    quitarPersonaje(c: CuerpoPersonaje) {
      for (const p of personajes) {
        if (p !== c) continue;
        if (mundo) p.liberar(mundo);
        personajes.delete(p);
        return;
      }
    },
    rayo(origen, direccion, maximo) {
      if (!mundo) return null;
      sincronizar();
      tmp.copy(direccion);
      const len = tmp.length();
      if (len < 1e-9 || maximo <= 0) return null;
      tmp.divideScalar(len);
      const o = rayo.origin;
      o.x = origen.x;
      o.y = origen.y;
      o.z = origen.z;
      const d = rayo.dir;
      d.x = tmp.x;
      d.y = tmp.y;
      d.z = tmp.z;
      const hit = mundo.castRay(rayo, maximo, true, undefined, CONSULTA_ESCENARIO);
      return hit ? hit.timeOfImpact : null;
    },
    esfera(origen, direccion, maximo, radio) {
      if (!mundo) return null;
      sincronizar();
      tmp.copy(direccion);
      const len = tmp.length();
      if (len < 1e-9 || maximo <= 0) return null;
      tmp.divideScalar(len);
      bola.radius = radio;
      const hit = mundo.castShape(origen, ROT_NULA, tmp, bola, 0, maximo, false, undefined, CONSULTA_CAMARA);
      return hit ? hit.time_of_impact : null;
    },
    alturaSuelo(x, z) {
      let col: RAPIER.Collider | null = terreno;
      if (celdas.size) {
        col = null;
        for (const t of celdas.values())
          if (x >= t.x0 && x <= t.x0 + t.tam && z >= t.z0 && z <= t.z0 + t.tam) {
            col = t.c;
            break;
          }
      }
      if (!col) return alturaRespaldo(x, z);
      const o = rayo.origin;
      o.x = x;
      o.y = ALTO_RAYO;
      o.z = z;
      const d = rayo.dir;
      d.x = 0;
      d.y = -1;
      d.z = 0;
      // Directo contra el colisionador del terreno: no depende de la fase amplia.
      const t = col.castRay(rayo, ALTO_RAYO * 2, true);
      return t >= 0 ? ALTO_RAYO - t : alturaRespaldo(x, z);
    },
    anadirTerrenoCelda(clave, x0, z0, tam, n, alturas) {
      fisica.quitarGrupo(clave);
      const c = anadirEstatico(RAPIER.ColliderDesc.heightfield(n, n, alturas, { x: tam, y: 1, z: tam }).setTranslation(x0 + tam / 2, 0, z0 + tam / 2));
      celdas.set(clave, { c, x0, z0, tam });
      enGrupo(clave, c);
    },
    anadirMalla(vertices, indices, grupo) {
      enGrupo(grupo, anadirEstatico(RAPIER.ColliderDesc.trimesh(vertices, indices)));
    },
    quitarGrupo(grupo) {
      const l = grupos.get(grupo);
      if (!l) return;
      for (const c of l) if (mundo) mundo.removeCollider(c, false);
      numEstaticos -= l.length;
      grupos.delete(grupo);
      celdas.delete(grupo);
      sucio = true;
    },
    anadirCaja(centro, medias, rotacionY = 0, grupo) {
      const desc = RAPIER.ColliderDesc.cuboid(medias.x, medias.y, medias.z).setTranslation(centro.x, centro.y, centro.z);
      if (rotacionY !== 0) {
        const s = Math.sin(rotacionY / 2);
        desc.setRotation({ x: 0, y: s, z: 0, w: Math.cos(rotacionY / 2) });
      }
      enGrupo(grupo, anadirEstatico(desc));
    },
    anadirCilindro(centro, radio, mediaAltura, grupo) {
      enGrupo(grupo, anadirEstatico(RAPIER.ColliderDesc.cylinder(mediaAltura, radio).setTranslation(centro.x, centro.y, centro.z)));
    },
    sincronizar,
    dispose() {
      for (const p of personajes) if (mundo) p.liberar(mundo);
      personajes.clear();
      if (mundo && controlador) mundo.removeCharacterController(controlador);
      mundo?.free();
      mundo = null;
      terreno = null;
      celdas.clear();
      grupos.clear();
      controlador = null;
      numEstaticos = 0;
      (fisica as { listo: boolean }).listo = false;
    },
  };
  return fisica;
}

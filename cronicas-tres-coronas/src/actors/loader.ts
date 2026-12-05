// Cargador de personajes: KayKit (esqueletos; modelos sin animaciones + animaciones.glb + armas de esqueleto) y
// heroicos de Quaternius (entrega 1b; heroes/<id>.glb + animaciones-heroicas.glb + armas-heroicas.glb).
// Cada `crear` clona con SkeletonUtils, gira el modelo para que mire a −Z, deja visible solo el equipo pedido y
// monta su animador. El resto del juego no distingue unos de otros: usa el contrato `ModeloActor`.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as clonarEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { crearAnimador } from './animator';
import { quitarCaderaEn, quitarDesplazamiento, UMBRAL_MOVIMIENTO_RAIZ } from './clips';
import { AGARRE, GIRO_ARMA, aplicarRaza, clipsHeroicos, escalaDe, esHeroico, medirPierna, vaALaIzquierda, type ReposoPierna } from './heroicos';
import type { CargadorPersonajes, IdModelo, ModeloActor, OpcionesModelo } from './types';

/**
 * Escala aplicada al modelo KayKit. Medido en el banco (mallas con piel, pose de reposo): héroes 2,19–2,31 u y
 * esqueletos 2,16 u (estilo chibi, cabeza grande). Con 0,8 quedan en 1,73–1,85 m, a juego con la cápsula del
 * jugador (MOVIMIENTO.altura = 1,7). Ver docs/progress/actores.md.
 */
export const ESCALA_KAYKIT = 0.8;
/** Los modelos KayKit miran a +Z; el juego usa rumbo 0 = −Z. */
const GIRO_MODELO = Math.PI;

export interface CargadorPersonajesKayKit extends CargadorPersonajes {
  /** Actores creados y aún no liberados (presupuesto: ≤ 25 animados cerca). */
  readonly activos: number;
  /** Altura del modelo ya escalado (m), medida en la pose de reposo del archivo. */
  altura(id: IdModelo): number;
}

export interface OpcionesCargador {
  /** Carpeta de los .glb. Por defecto `${BASE_URL}assets/personajes/`. */
  ruta?: string;
}

interface Plantilla {
  escena: THREE.Object3D;
  /** Escala del modelo (KayKit 0,8; heroicos: la total de su raza). */
  escala: number;
  heroico: boolean;
  /** Clips filtrados a los huesos que existen en este modelo. */
  clips: Map<string, THREE.AnimationClip>;
  altura: number;
}

const ES_ESQUELETO = (id: IdModelo): boolean => id.startsWith('esqueleto-');
/** Archivo de cada modelo dentro de la carpeta de personajes. */
const archivoDe = (id: IdModelo): string => (esHeroico(id) ? `heroes/${id}.glb` : `${id}.glb`);
const ANIM_HEROICAS = 'heroes/animaciones-heroicas.glb';
const ARMAS_HEROICAS = 'heroes/armas-heroicas.glb';

/**
 * GLTFLoader limpia los nombres de nodo con PropertyBinding.sanitizeNodeName (quita los puntos):
 * 'handslot.r' → 'handslotr'. Buscamos siempre por el nombre limpio.
 */
const limpio = (n: string): string => THREE.PropertyBinding.sanitizeNodeName(n);
const MANO_D = limpio('handslot.r');
const MANO_I = limpio('handslot.l');

/** Hijos directos de las manos = equipo (armas, escudos, libros, jarra). Sombreros, cascos y capas, siempre. */
function esEquipo(o: THREE.Object3D): boolean {
  const p = o.parent;
  return p !== null && (p.name === MANO_D || p.name === MANO_I);
}

/** Quita el movimiento raíz horizontal de los clips (ver clips.ts). Devuelve un informe para la consola de depuración. */
function limpiarMovimientoRaiz(clips: THREE.AnimationClip[]): string[] {
  const informe: string[] = [];
  for (const clip of clips) {
    let quitado = 0;
    for (const pista of clip.tracks) {
      if (!pista.name.endsWith('.position')) continue;
      const nodo = pista.name.slice(0, -'.position'.length);
      if (nodo !== 'root' && nodo !== 'hips') continue;
      if (nodo === 'hips' && !quitarCaderaEn(clip.name)) continue;
      // Comprobamos el neto antes de tocar: solo si supera el umbral (root) o es esquiva (hips).
      const n = pista.times.length;
      const v = pista.values;
      const dx = (v[(n - 1) * 3] ?? 0) - (v[0] ?? 0);
      const dz = (v[(n - 1) * 3 + 2] ?? 0) - (v[2] ?? 0);
      if (nodo === 'root' && Math.hypot(dx, dz) < UMBRAL_MOVIMIENTO_RAIZ) continue;
      quitado = Math.max(quitado, quitarDesplazamiento(pista.times, pista.values));
    }
    if (quitado > 0) informe.push(`${clip.name} (${quitado.toFixed(2)} m)`);
  }
  return informe;
}

export function crearCargadorPersonajes(opciones: OpcionesCargador = {}): CargadorPersonajesKayKit {
  const ruta = opciones.ruta ?? `${import.meta.env.BASE_URL}assets/personajes/`;
  const cargador = new GLTFLoader();
  cargador.setMeshoptDecoder(MeshoptDecoder);

  const descargas = new Map<string, Promise<GLTF>>();
  const plantillas = new Map<IdModelo, Plantilla>();
  let clipsBase: THREE.AnimationClip[] | null = null;
  let armas: THREE.Object3D | null = null;
  let clipsHeroicosBase: THREE.AnimationClip[] | null = null;
  let piernaAnim: ReposoPierna | null = null;
  let armasHeroicas: THREE.Object3D | null = null;
  let activos = 0;

  function descargar(archivo: string): Promise<GLTF> {
    let p = descargas.get(archivo);
    if (!p) {
      p = cargador.loadAsync(`${ruta}${archivo}`);
      descargas.set(archivo, p);
    }
    return p;
  }

  function prepararPlantilla(id: IdModelo, gltf: GLTF, base: THREE.AnimationClip[]): Plantilla {
    const escena = gltf.scene;
    const heroico = esHeroico(id);
    const escala = heroico ? escalaDe(id).total : ESCALA_KAYKIT;
    if (heroico) {
      aplicarRaza(escena, escalaDe(id));
      // LOD oculto de entrada.
      escena.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.name.endsWith('_lod')) o.visible = false;
      });
      base = [...clipsHeroicos(base, piernaAnim, medirPierna(escena)).values()];
    }
    const nombres = new Set<string>();
    escena.traverse((o) => {
      nombres.add(o.name);
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // Filtra pistas de nodos que este modelo no tiene (si no, PropertyBinding avisa por cada clon).
    const clips = new Map<string, THREE.AnimationClip>();
    for (const c of base) {
      const pistas = c.tracks.filter((t) => nombres.has(t.name.slice(0, t.name.lastIndexOf('.'))));
      clips.set(c.name, pistas.length === c.tracks.length ? c : new THREE.AnimationClip(c.name, c.duration, pistas));
    }
    escena.updateMatrixWorld(true);
    const caja = new THREE.Box3();
    escena.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        const m = o as THREE.SkinnedMesh;
        m.computeBoundingBox();
        if (m.boundingBox) caja.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
      }
    });
    const altura = (caja.isEmpty() ? 2.5 : caja.max.y - Math.min(0, caja.min.y)) * escala;
    return { escena, clips, altura, escala, heroico };
  }

  const api: CargadorPersonajesKayKit = {
    get activos() {
      return activos;
    },
    altura(id) {
      return plantillas.get(id)?.altura ?? 0;
    },

    async precargar(ids, progreso) {
      const kaykit = ids.filter((i) => !esHeroico(i));
      const heroicos = ids.filter((i) => esHeroico(i));
      const archivos: string[] = ids.map(archivoDe);
      if (kaykit.length) archivos.push('animaciones.glb');
      if (kaykit.some(ES_ESQUELETO)) archivos.push('armas-esqueleto.glb');
      if (heroicos.length) archivos.push(ANIM_HEROICAS, ARMAS_HEROICAS);
      let hechos = 0;
      progreso?.(0);
      const res = new Map<string, GLTF>();
      await Promise.all(
        archivos.map((a) =>
          descargar(a).then((g) => {
            hechos++;
            progreso?.(hechos / archivos.length);
            res.set(a, g);
          }),
        ),
      );
      if (!clipsBase && res.has('animaciones.glb')) {
        clipsBase = res.get('animaciones.glb')!.animations;
        const informe = limpiarMovimientoRaiz(clipsBase);
        if (informe.length) console.info(`[actores] movimiento raíz quitado: ${informe.join(', ')}`);
      }
      if (!armas && res.has('armas-esqueleto.glb')) armas = res.get('armas-esqueleto.glb')!.scene;
      if (!clipsHeroicosBase && res.has(ANIM_HEROICAS)) {
        const g = res.get(ANIM_HEROICAS)!;
        clipsHeroicosBase = g.animations;
        piernaAnim = medirPierna(g.scene);
      }
      if (!armasHeroicas && res.has(ARMAS_HEROICAS)) armasHeroicas = res.get(ARMAS_HEROICAS)!.scene;
      for (const id of ids) {
        if (plantillas.has(id)) continue;
        const base = esHeroico(id) ? clipsHeroicosBase! : clipsBase!;
        plantillas.set(id, prepararPlantilla(id, res.get(archivoDe(id))!, base));
      }
    },

    crear(id, op) {
      const pl = plantillas.get(id);
      if (!pl) throw new Error(`[actores] modelo «${id}» sin precargar`);
      return crearActor(id, pl, op);
    },
  };

  function crearActor(id: IdModelo, pl: Plantilla, op: OpcionesModelo): ModeloActor {
    const modelo = clonarEsqueleto(pl.escena);
    modelo.rotation.y = GIRO_MODELO;
    modelo.scale.setScalar(pl.escala);
    const raiz = new THREE.Group();
    raiz.name = `actor:${id}`;
    raiz.add(modelo);

    const huesos = new Map<string, THREE.Object3D>();
    if (pl.heroico) {
      // Agarre: un grupo en cada mano que reproduce el espacio de `handslot` KayKit (donde se exportaron las armas).
      for (const lado of ['r', 'l'] as const) {
        const mano = modelo.getObjectByName(`hand_${lado}`);
        if (!mano) continue;
        const agarre = new THREE.Group();
        agarre.name = `handslot${lado}`;
        agarre.position.set(...AGARRE[lado].posicion);
        agarre.rotation.set(...AGARRE[lado].rotacion);
        agarre.scale.setScalar(AGARRE.escala);
        mano.add(agarre);
        huesos.set(`handslot.${lado}`, agarre);
      }
      const cabeza = modelo.getObjectByName('Head');
      const pecho = modelo.getObjectByName('spine_03');
      if (cabeza) huesos.set('head', cabeza);
      if (pecho) huesos.set('chest', pecho);
      // `equipo` decide la mano por el nombre; `armaDerecha`/`armaIzquierda` (enemigos) la fijan.
      const lista: [string, boolean][] = (op.equipo ?? []).map((a) => [a, vaALaIzquierda(a)]);
      if (op.armaDerecha) lista.push([op.armaDerecha, false]);
      if (op.armaIzquierda) lista.push([op.armaIzquierda, true]);
      for (const [arma, izquierda] of lista) {
        const origen = armasHeroicas?.getObjectByName(limpio(arma));
        const destino = huesos.get(izquierda ? 'handslot.l' : 'handslot.r');
        if (!origen || !destino) {
          console.warn(`[actores] arma heroica «${arma}» no encontrada`);
          continue;
        }
        const copia = origen.clone(true);
        copia.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = true;
        });
        const giro = GIRO_ARMA[arma];
        if (giro) {
          const g = new THREE.Group();
          g.rotation.set(...giro);
          g.add(copia);
          destino.add(g);
        } else destino.add(copia);
      }
    } else {
      for (const n of ['handslot.r', 'handslot.l', 'head', 'chest']) {
        const h = modelo.getObjectByName(limpio(n));
        if (h) huesos.set(n, h);
      }
    }

    // Equipo visible.
    const equipo = new Set(op.equipo ?? []);
    if (!pl.heroico)
      modelo.traverse((o) => {
        if (esEquipo(o)) o.visible = equipo.has(o.name) || equipo.has(limpio(o.name));
      });
    // Armas de esqueleto (se clonan del archivo de armas; su transformación local se respeta: lleva la
    // descuantización de KHR_mesh_quantization).
    const colgar = (nombre: string | null | undefined, mano: 'handslot.r' | 'handslot.l'): void => {
      if (!nombre) return;
      const origen = armas?.getObjectByName(limpio(nombre));
      const destino = huesos.get(mano);
      if (!origen || !destino) {
        console.warn(`[actores] no se pudo colgar «${nombre}» en ${mano}`);
        return;
      }
      const copia = origen.clone(true);
      copia.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      destino.add(copia);
    };
    if (!pl.heroico) {
      colgar(op.armaDerecha, 'handslot.r');
      colgar(op.armaIzquierda, 'handslot.l');
    }

    // Mallas, materiales compartidos y caja de culling holgada (las muertes desplazan el cuerpo ~1 m).
    const mallas: THREE.Mesh[] = [];
    const mallasLod: THREE.Mesh[] = [];
    const mallasCerca: THREE.Mesh[] = [];
    modelo.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const m = o as THREE.Mesh;
      mallas.push(m);
      if (pl.heroico && (m as THREE.SkinnedMesh).isSkinnedMesh) (m.name.endsWith('_lod') ? mallasLod : mallasCerca).push(m);
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
        const s = m as THREE.SkinnedMesh;
        s.computeBoundingSphere();
        if (s.boundingSphere) s.boundingSphere.radius += 1.2;
      }
    });

    // Punta del arma derecha, precalculada en el espacio local de handslot.r.
    modelo.updateMatrixWorld(true);
    const manoR = huesos.get('handslot.r');
    let puntaLocal: THREE.Vector3 | null = null;
    if (manoR) {
      const inv = new THREE.Matrix4().copy(manoR.matrixWorld).invert();
      const caja = new THREE.Box3();
      const tmp = new THREE.Box3();
      const rel = new THREE.Matrix4();
      for (const hijo of manoR.children) {
        if (!hijo.visible) continue;
        hijo.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          const bb = m.geometry.boundingBox;
          if (!bb) return;
          rel.multiplyMatrices(inv, m.matrixWorld);
          caja.union(tmp.copy(bb).applyMatrix4(rel));
        });
      }
      if (!caja.isEmpty()) {
        const tam = caja.getSize(new THREE.Vector3());
        const centro = caja.getCenter(new THREE.Vector3());
        const eje = tam.x >= tam.y && tam.x >= tam.z ? 'x' : tam.y >= tam.z ? 'y' : 'z';
        // Extremo del eje largo más alejado de la empuñadura (origen de la mano).
        const a = caja.min[eje];
        const b = caja.max[eje];
        puntaLocal = centro.clone();
        puntaLocal[eje] = Math.abs(a) > Math.abs(b) ? a : b;
      }
    }

    const animador = crearAnimador(modelo, pl.clips, {
      estilo: op.estilo,
      esqueleto: ES_ESQUELETO(id),
      clipHabilidad: op.clipHabilidad,
    });

    // Materiales propios solo si se pide brillo (la mayoría de actores nunca lo usa).
    let propios: Map<THREE.Material, THREE.MeshStandardMaterial> | null = null;
    const colorBrillo = new THREE.Color();
    function materialesPropios(): Map<THREE.Material, THREE.MeshStandardMaterial> {
      if (propios) return propios;
      const mapa = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      for (const m of mallas) {
        const mat = m.material;
        if (Array.isArray(mat) || !(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        let c = mapa.get(mat);
        if (!c) {
          c = (mat as THREE.MeshStandardMaterial).clone();
          mapa.set(mat, c);
        }
        m.material = c;
      }
      propios = mapa;
      return mapa;
    }
    let brilloActual = 0;

    activos++;
    let liberado = false;

    const actor: ModeloActor = {
      raiz,
      animador,
      estilo: op.estilo,
      hueso(nombre) {
        return huesos.get(nombre);
      },
      puntaArma(destino) {
        const mano = manoR;
        if (!mano) return destino.setFromMatrixPosition(raiz.matrixWorld);
        mano.updateWorldMatrix(true, false);
        if (!puntaLocal) return destino.setFromMatrixPosition(mano.matrixWorld);
        return destino.copy(puntaLocal).applyMatrix4(mano.matrixWorld);
      },
      brillo(intensidad, color = 0xff3a1a) {
        const i = intensidad < 0 ? 0 : intensidad > 1 ? 1 : intensidad;
        if (i === 0 && brilloActual === 0) return;
        brilloActual = i;
        colorBrillo.setHex(color).multiplyScalar(i);
        for (const mat of materialesPropios().values()) {
          // El material Glow de los ojos de esqueleto ya es emisivo: no lo tocamos.
          if (mat.name === 'Glow') continue;
          mat.emissive.copy(colorBrillo);
        }
      },
      nivelDetalle(lejos) {
        if (!mallasLod.length) return;
        for (const m of mallasLod) m.visible = lejos;
        for (const m of mallasCerca) m.visible = !lejos;
      },
      sombras(activar) {
        for (const m of mallas) m.castShadow = activar;
      },
      dispose() {
        if (liberado) return;
        liberado = true;
        activos--;
        animador.dispose();
        raiz.removeFromParent();
        if (propios) for (const m of propios.values()) m.dispose();
      },
    };
    return actor;
  }

  return api;
}

// `MundoAbierto` (src/core/mundo.ts): streaming de celdas de 128 m alrededor del foco (3×3 con detalle y física, 5×5
// con LOD bajo), anillo del horizonte con el Pico Ceniciento siempre cargado, agua, vegetación y hierba. La carga se
// reparte en fotogramas con un presupuesto de ms (cada celda es un generador que cede el control a menudo).
//
// Uso (ver docs/progress/terreno.md):
//   const mundo = crearMundoAbierto({ escena, fisica, bus, calidad, semilla, camara: () => cam, cielo });
//   registro.register(mundo);            // init carga texturas y modelos y prepara el foco
//   mundo.foco.x = …; mundo.foco.z = …;  // cada paso, desde main (posición del jugador)
//   mundo.registrar(proveedorPueblos);
// El brillo del Pico se copia solo si se pasa `cielo`; si no, llamar a `actualizarPico(color, intensidad)`.
import * as THREE from 'three';
import { NATURALEZA, SUELOS, type IdEspecie } from '../../core/catalogo-mundo';
import type { EventBus, QualityLevel } from '../../core/events';
import type { Services } from '../../core/modules';
import {
  TAM_CELDA,
  claveCelda,
  type IdCelda,
  type MundoAbierto,
  type NivelCelda,
  type ProveedorCelda,
} from '../../core/mundo';
import type { QualityManager } from '../../core/quality';
import { PICO_CENICIENTO, elementosEnCelda } from '../../content/mundo';
import type { Fisica } from '../../physics/types';
import type { Cielo } from '../../render/sky';
import { aplicarNieblaPico } from '../../render/sky';
import { crearMaterialAgua, crearMallaAgua } from './agua';
import { crearConsulta, type ConsultaTerreno } from './alturas';
import { alturaEnRejilla, alturasRapier, biomaEnRejilla, generarCelda, pesoCapa, type DatosCelda } from './celda';
import { colocarCapa, esGrande, type Instancia } from './colocacion';
import { crearHierba, type MuestraHierba } from './hierba';
import {
  COLOR_RESPALDO,
  cargarTexturasSuelo,
  crearMascara,
  crearMaterialCelda,
  crearMaterialLejano,
  crearTexturaControl,
  type TexturasSuelo,
} from './material';
import {
  DOMINIO_HORIZONTE,
  RADIO_PICO,
  geometriaCelda,
  geometriaHorizonte,
  geometriaPico,
  mapaLavaPico,
} from './malla';
import { crearVegetacion } from './vegetacion';
import { enPlanta, firme } from './zonas';

export interface OpcionesMundoAbierto {
  escena: THREE.Scene;
  /** Física (Rapier): heightfield y troncos por celda con detalle. Sin ella, solo se dibuja. */
  fisica?: Pick<Fisica, 'anadirTerrenoCelda' | 'anadirCilindro' | 'quitarGrupo'> | null;
  bus?: EventBus | null;
  calidad?: QualityManager | QualityLevel;
  semilla?: number;
  /** Cámara para el LOD de la vegetación y la hierba (si no, el foco). */
  camara?: THREE.Camera | (() => THREE.Camera | null | undefined) | null;
  /** Cielo de sky.ts: se copia el brillo del Pico y la luz del agua cada fotograma. */
  cielo?: Cielo | null;
  /** URL base de `assets/mundo/` (por defecto la de Vite). null = sin texturas ni modelos (pruebas). */
  base?: string | null;
  /** Vegetación instanciada (por defecto true). */
  vegetacion?: boolean;
  /**
   * Dibuja también los árboles «clase: arbol» de `elementosEnCelda` (pueblos y lugares). Por defecto false: los pone
   * `pueblos` (con el árbol partido inclinado). Ponlo a true solo si `pueblos` no está activo (bancos).
   */
  arbolesDeElementos?: boolean;
  /** ms de carga por fotograma (por defecto 6). */
  presupuestoMs?: number;
  /** Punto inicial del foco. */
  inicio?: { x: number; z: number };
}

export interface EstadisticasMundo {
  celdas: { detalle: number; lejos: number; enCola: number };
  /** Objetos de dibujo por sistema (aprox. llamadas antes de recortar por frustum; sin sombras). */
  objetos: {
    suelo: number;
    agua: number;
    vegetacion: number;
    hierba: number;
    horizonte: number;
  };
  instancias: { vegetacion: number; hierba: number };
  /** Triángulos de las mallas de suelo cargadas (sin vegetación). */
  triangulosSuelo: number;
  /** Peor ms de carga en un fotograma desde el último reinicio, último ms y ms medio por celda. */
  cargaMs: {
    pico: number;
    ultimo: number;
    mediaCelda: number;
    pasos: Record<string, number>;
  };
}

export interface MundoAbiertoTerreno extends MundoAbierto {
  readonly consulta: ConsultaTerreno;
  /** Grupos de la escena por sistema (para medir llamadas por sistema en los bancos). */
  readonly grupos: {
    raiz: THREE.Group;
    suelo: THREE.Group;
    agua: THREE.Group;
    vegetacion: THREE.Group;
    hierba: THREE.Object3D;
    horizonte: THREE.Group;
  };
  /** Copia el brillo del Pico (contrato de sky.ts) si no se pasó `cielo`. */
  actualizarPico(color: THREE.Color, intensidad: number): void;
  /** Altura de la malla visual cargada en (x, z) (o la de la consulta si no hay celda). */
  alturaVisual(x: number, z: number): number;
  /** Datos de la celda cargada en (x, z), si la hay. */
  datosEn(x: number, z: number): DatosCelda | null;
  estadisticas(): EstadisticasMundo;
  /** La vegetación de los modelos ya está lista (init la espera). */
  readonly listo: boolean;
}

interface EstadoCelda {
  id: IdCelda;
  clave: string;
  nivel: NivelCelda;
  datos: DatosCelda;
  malla: THREE.Mesh;
  agua: THREE.Mesh | null;
  texturas: THREE.Texture[];
  vegetacion: number[];
  fisica: boolean;
}

interface Trabajo {
  id: IdCelda;
  clave: string;
  nivel: NivelCelda;
  gen: Generator<void, void, void>;
}

const ESPECIES_TODAS = Object.keys(NATURALEZA) as IdEspecie[];
/** Celdas que no se cargan: la cumbre del Pico (la dibuja su malla propia con la lava). */
const RADIO_SIN_CELDAS = 150;

function cargable(i: number, j: number): boolean {
  const x0 = i * TAM_CELDA;
  const z0 = j * TAM_CELDA;
  const P = PICO_CENICIENTO;
  const cx = Math.max(x0, Math.min(P.x, x0 + TAM_CELDA));
  const cz = Math.max(z0, Math.min(P.z, z0 + TAM_CELDA));
  return Math.hypot(cx - P.x, cz - P.z) > RADIO_SIN_CELDAS;
}

const ahora = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const COLOR_HIERBA: Record<string, number> = {
  prado: 0x6f9a3e,
  bosque: 0x587f34,
  taiga: 0x7f8c4c,
  nieve: 0x8a9168,
  bosqueAntiguo: 0x4f7a3a,
  ceniza: 0x6b6a4a,
  orilla: 0x6c9746,
  montana: 0x7c8a50,
};

/** Instancias de vegetación que se añaden por tanda (entre tanda y tanda se cede el fotograma). */
const TANDA_VEG = 120;

export function crearMundoAbierto(o: OpcionesMundoAbierto): MundoAbiertoTerreno {
  const consulta = crearConsulta(o.semilla ?? 1);
  const presupuesto = o.presupuestoMs ?? 6;
  const base =
    o.base === undefined
      ? `${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'}assets/mundo/`
      : o.base;
  const conVegetacion = o.vegetacion !== false;
  const arbolesDeElementos = o.arbolesDeElementos === true;
  const nivelCalidad = (): QualityLevel => (typeof o.calidad === 'string' ? o.calidad : (o.calidad?.nivel ?? 'med'));

  const raiz = new THREE.Group();
  raiz.name = 'mundo-abierto';
  const gSuelo = new THREE.Group();
  gSuelo.name = 'suelo';
  const gAgua = new THREE.Group();
  gAgua.name = 'agua';
  const gHorizonte = new THREE.Group();
  gHorizonte.name = 'horizonte';
  const veg = crearVegetacion();
  const hierba = crearHierba(consulta.semilla);
  raiz.add(gHorizonte, gSuelo, gAgua, veg.grupo, hierba.malla);

  const D = DOMINIO_HORIZONTE;
  const i0 = Math.floor(D.xMin / TAM_CELDA);
  const j0 = Math.floor(D.zMin / TAM_CELDA);
  const mascara = crearMascara(i0, j0, Math.ceil(D.xMax / TAM_CELDA) - i0 + 1, Math.ceil(D.zMax / TAM_CELDA) - j0 + 1);
  const agua = crearMaterialAgua();
  let texturas: TexturasSuelo | null = null;
  let matPico: THREE.MeshStandardMaterial | null = null;
  let bus: EventBus | null = o.bus ?? null;

  const celdas = new Map<string, EstadoCelda>();
  const cargadas = new Map<string, NivelCelda>();
  const trabajos = new Map<string, Trabajo>();
  const proveedores: ProveedorCelda[] = [];
  const promesas = new Set<Promise<void>>();
  const foco = { x: o.inicio?.x ?? 0, y: 0, z: o.inicio?.z ?? 0 };
  let centro: IdCelda | null = null;
  let pico = 0;
  let ultimoMs = 0;
  let sumaCelda = 0;
  let numCeldas = 0;
  let listo = false;
  let regionActual = '';
  let relojRegion = 0;
  let tiempo = 0;
  const desuscribir: (() => void)[] = [];
  /** Peor ms de cada paso del pipeline de una celda (para encontrar tirones). */
  const pasos = new Map<string, number>();
  let paso = '';

  const camaraActual = (): THREE.Camera | null => {
    const c = o.camara;
    if (!c) return null;
    return typeof c === 'function' ? (c() ?? null) : c;
  };

  // ---- Celdas ----

  const idCelda = (i: number, j: number): IdCelda => ({ i, j });

  const deseadas = (c: IdCelda): Map<string, { id: IdCelda; nivel: NivelCelda; prioridad: number }> => {
    const out = new Map<string, { id: IdCelda; nivel: NivelCelda; prioridad: number }>();
    for (let dj = -2; dj <= 2; dj++)
      for (let di = -2; di <= 2; di++) {
        const i = c.i + di;
        const j = c.j + dj;
        if (!cargable(i, j)) continue;
        const cerca = Math.abs(di) <= 1 && Math.abs(dj) <= 1;
        out.set(`${i},${j}`, {
          id: idCelda(i, j),
          nivel: cerca ? 'detalle' : 'lejos',
          prioridad: (cerca ? 0 : 10) + Math.abs(di) + Math.abs(dj),
        });
      }
    return out;
  };

  /** Quita un trabajo pendiente; `return()` ejecuta el `finally` de `cargarCelda` y suelta lo ya creado. */
  const soltarTrabajo = (clave: string): void => {
    const tr = trabajos.get(clave);
    if (!tr) return;
    trabajos.delete(clave);
    tr.gen.return();
  };

  const liberar = (clave: string): void => {
    const c = celdas.get(clave);
    soltarTrabajo(clave);
    if (!c) return;
    c.malla.removeFromParent();
    c.malla.geometry.dispose();
    (c.malla.material as THREE.Material).dispose();
    if (c.agua) {
      c.agua.removeFromParent();
      c.agua.geometry.dispose();
    }
    for (const t of c.texturas) t.dispose();
    veg.quitar(c.vegetacion);
    if (c.fisica) o.fisica?.quitarGrupo(`celda:${clave}`);
    celdas.delete(clave);
    cargadas.delete(clave);
    mascara.fijar(c.id.i, c.id.j, false);
    hierba.invalidar(c.datos.x0, c.datos.z0, c.datos.x0 + c.datos.tam, c.datos.z0 + c.datos.tam);
    for (const p of proveedores) p.liberar(c.id);
    bus?.emit('celdaLiberada', { i: c.id.i, j: c.id.j });
  };

  /** Pipeline completo de una celda (generador: cede el control entre pasos). */
  function* cargarCelda(id: IdCelda, nivel: NivelCelda): Generator<void, void, void> {
    const clave = claveCelda(id);
    const t0 = ahora();
    let msPropios = 0;
    let t = t0;
    const medir = (): void => {
      msPropios += ahora() - t;
    };
    paso = 'generar';
    const datos = yield* generarCelda(consulta, id.i, id.j, nivel);
    paso = 'arboles';
    t = ahora();
    // Vegetación (repartida por capas).
    const lista: Instancia[] = [];
    if (conVegetacion) {
      colocarCapa(datos, 'arboles', consulta.semilla, lista);
      medir();
      yield;
      paso = 'medios';
      t = ahora();
      if (nivel === 'detalle') colocarCapa(datos, 'medios', consulta.semilla, lista);
      else {
        const tmp: Instancia[] = [];
        colocarCapa(datos, 'medios', consulta.semilla, tmp);
        for (const it of tmp) if (esGrande(it.especie)) lista.push(it);
      }
      medir();
      yield;
      paso = 'pequenas';
      t = ahora();
      if (nivel === 'detalle') {
        colocarCapa(datos, 'pequenas', consulta.semilla, lista);
        medir();
        yield;
        paso = 'malla';
        t = ahora();
      }
    }
    // Malla y material.
    const geo = geometriaCelda(datos);
    const tA = crearTexturaControl(datos.controlA, datos.m);
    const tB = crearTexturaControl(datos.controlB, datos.m);
    const mat = texturas
      ? crearMaterialCelda(texturas, tA, tB, datos.x0, datos.z0, datos.m)
      : new THREE.MeshStandardMaterial({ color: 0x6d8a45, roughness: 0.95 });
    const malla = new THREE.Mesh(geo, mat);
    malla.name = `celda:${clave}`;
    malla.position.set(datos.x0, 0, datos.z0);
    malla.receiveShadow = true;
    malla.updateMatrixWorld();
    const mAgua = datos.agua ? crearMallaAgua(datos.agua, agua.material) : null;
    // Si el trabajo se abandona antes de entrar en escena (gen.return()), se suelta lo creado hasta ahí.
    const manejadores: number[] = [];
    let completado = false;
    try {
      medir();
      yield;
      paso = 'vegetacion';
      t = ahora();
      // En tandas: addInstance y, sobre todo, el crecimiento de los BatchedMesh cuestan; así ninguna tanda pasa de ~2 ms.
      for (let k = 0; k < lista.length; k += TANDA_VEG) {
        if (k > 0) {
          medir();
          yield;
          t = ahora();
        }
        const tanda = veg.anadir(lista.slice(k, k + TANDA_VEG));
        for (const h of tanda) manejadores.push(h);
      }
      medir();
      yield;
      completado = true;
    } finally {
      if (!completado) {
        veg.quitar(manejadores);
        geo.dispose();
        mat.dispose();
        tA.dispose();
        tB.dispose();
        mAgua?.geometry.dispose();
      }
    }
    paso = 'fisica';
    t = ahora();
    // Sustituye a la celda anterior (si cambia de nivel) sin dejar hueco.
    const previa = celdas.get(clave);
    if (previa) {
      previa.malla.removeFromParent();
      previa.malla.geometry.dispose();
      (previa.malla.material as THREE.Material).dispose();
      if (previa.agua) {
        previa.agua.removeFromParent();
        previa.agua.geometry.dispose();
      }
      for (const tx of previa.texturas) tx.dispose();
      veg.quitar(previa.vegetacion);
      if (previa.fisica && nivel !== 'detalle') o.fisica?.quitarGrupo(`celda:${clave}`);
    }
    gSuelo.add(malla);
    if (mAgua) gAgua.add(mAgua);
    let conFisica = false;
    if (nivel === 'detalle' && o.fisica) {
      const g = `celda:${clave}`;
      o.fisica.anadirTerrenoCelda(g, datos.x0, datos.z0, datos.tam, datos.n, alturasRapier(datos));
      // Troncos y rocas con colisión, en el mismo grupo que el suelo.
      for (const it of lista) {
        const tr = NATURALEZA[it.especie].tronco;
        if (tr <= 0) continue;
        const r = tr * it.escala * (it.especie.startsWith('roca') ? 0.75 : 1);
        const media = it.especie.startsWith('roca')
          ? Math.max(0.5, NATURALEZA[it.especie].alto * it.escala * 0.4)
          : 2.5 * it.escala;
        o.fisica.anadirCilindro(new THREE.Vector3(it.x, it.y + media, it.z), r, media, g);
      }
      conFisica = true;
    }
    // Árboles puestos a mano en los datos (plaza de Robledo, lugares…).
    if (conVegetacion && arbolesDeElementos) {
      const extra: Instancia[] = [];
      for (const el of elementosArboles(id.i, id.j)) {
        if (nivel !== 'detalle' && !esGrande(el.id)) continue;
        extra.push({
          especie: el.id,
          variante: 0,
          x: el.x,
          y: alturaEnRejilla(datos, el.x, el.z) - 0.1,
          z: el.z,
          rot: el.rot,
          escala: el.escala,
        });
        if (nivel === 'detalle' && o.fisica && NATURALEZA[el.id].tronco > 0) {
          const media = 2.5 * el.escala;
          o.fisica.anadirCilindro(
            new THREE.Vector3(el.x, extra[extra.length - 1]!.y + media, el.z),
            NATURALEZA[el.id].tronco * el.escala,
            media,
            `celda:${clave}`,
          );
        }
      }
      for (const h of veg.anadir(extra)) manejadores.push(h);
    }
    celdas.set(clave, {
      id,
      clave,
      nivel,
      datos,
      malla,
      agua: mAgua,
      texturas: [tA, tB],
      vegetacion: manejadores,
      fisica: conFisica || (previa?.fisica === true && nivel === 'detalle'),
    });
    cargadas.set(clave, nivel);
    mascara.fijar(id.i, id.j, true);
    hierba.invalidar(datos.x0, datos.z0, datos.x0 + datos.tam, datos.z0 + datos.tam);
    for (const p of proveedores) {
      if (previa && p.cambiarNivel) p.cambiarNivel(id, nivel);
      else {
        if (previa) p.liberar(id);
        seguir(p.cargar(id, nivel));
      }
    }
    medir();
    sumaCelda += msPropios + datos.ms;
    numCeldas++;
    bus?.emit('celdaCargada', { i: id.i, j: id.j, nivel });
  }

  const seguir = (r: void | Promise<void>): void => {
    if (!r) return;
    const p = r.catch((err: unknown) => console.error('[terreno] proveedor', err)).finally(() => promesas.delete(p));
    promesas.add(p);
  };

  /** Recalcula qué celdas hacen falta y encola los trabajos. */
  const planificar = (forzar = false): void => {
    const c = {
      i: Math.floor(foco.x / TAM_CELDA),
      j: Math.floor(foco.z / TAM_CELDA),
    };
    if (centro && !forzar) {
      // Histéresis: solo cambia el centro al salir 12 m de la celda central.
      const x0 = centro.i * TAM_CELDA - 12;
      const z0 = centro.j * TAM_CELDA - 12;
      if (foco.x >= x0 && foco.x < x0 + TAM_CELDA + 24 && foco.z >= z0 && foco.z < z0 + TAM_CELDA + 24) return;
    }
    centro = c;
    const quiero = deseadas(c);
    for (const clave of [...celdas.keys()]) if (!quiero.has(clave)) liberar(clave);
    for (const clave of [...trabajos.keys()]) if (!quiero.has(clave)) soltarTrabajo(clave);
    for (const [clave, d] of quiero) {
      const actual = celdas.get(clave);
      if (actual?.nivel === d.nivel) {
        soltarTrabajo(clave);
        continue;
      }
      const tr = trabajos.get(clave);
      if (tr?.nivel === d.nivel) continue;
      soltarTrabajo(clave);
      trabajos.set(clave, {
        id: d.id,
        clave,
        nivel: d.nivel,
        gen: cargarCelda(d.id, d.nivel),
      });
    }
  };

  const prioridad = (t: Trabajo): number => {
    const cx = (t.id.i + 0.5) * TAM_CELDA - foco.x;
    const cz = (t.id.j + 0.5) * TAM_CELDA - foco.z;
    return (t.nivel === 'detalle' ? 0 : 1e6) + cx * cx + cz * cz;
  };

  /** Avanza los trabajos hasta gastar `ms` (Infinity = hasta terminar). Devuelve ms gastados. */
  const trabajar = (ms: number): number => {
    const t0 = ahora();
    while (trabajos.size) {
      let mejor: Trabajo | null = null;
      let pm = Infinity;
      for (const t of trabajos.values()) {
        const p = prioridad(t);
        if (p < pm) {
          pm = p;
          mejor = t;
        }
      }
      if (!mejor) break;
      const tp = ahora();
      const r = mejor.gen.next();
      const dur = ahora() - tp;
      if (dur > (pasos.get(paso) ?? 0)) pasos.set(paso, dur);
      if (r.done) trabajos.delete(mejor.clave);
      // No empieza otro paso pasado el 60 % del presupuesto: el último paso (≤ ~3 ms) cabe en el resto.
      if (ahora() - t0 >= ms * 0.6) break;
    }
    return ahora() - t0;
  };

  // ---- Horizonte y Pico ----

  const construirHorizonte = (): void => {
    const medios = texturas?.medios ?? [];
    const g = geometriaHorizonte(consulta, medios.length ? medios : COLORES_RESPALDO());
    const matH = crearMaterialLejano({
      mascara,
      hueco: new THREE.Vector3(PICO_CENICIENTO.x, PICO_CENICIENTO.z, RADIO_PICO),
    });
    const h = new THREE.Mesh(g, matH);
    h.name = 'horizonte';
    h.frustumCulled = false;
    h.renderOrder = -0.5;
    matPico = crearMaterialLejano({
      mascara,
      emissiveMap: mapaLavaPico(),
      nieblaAltura: false,
    });
    // Contrato de sky.ts: el Pico lleva la mitad de niebla. Aquí, además, la falda lleva la niebla normal (igual
    // que el terreno de alrededor, sin «disco» visible) y la mitad solo desde ~400 m de altura.
    aplicarNieblaPico(matPico);
    const conNieblaPico = matPico.onBeforeCompile.bind(matPico);
    matPico.onBeforeCompile = (sh, r) => {
      conNieblaPico(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace(
        /fogFactor \*= ([0-9.]+);/,
        'fogFactor *= mix(1.0, $1, smoothstep(60.0, 420.0, vMundo.y));',
      );
    };
    const clavePico = matPico.customProgramCacheKey.bind(matPico);
    matPico.customProgramCacheKey = () => `${clavePico()}|altura`;
    const p = new THREE.Mesh(geometriaPico(consulta, texturas?.medios), matPico);
    p.name = 'pico-ceniciento';
    p.frustumCulled = false;
    gHorizonte.add(h, p);
  };

  // ---- Hierba: muestra del suelo cargado ----

  const muestraTmp: MuestraHierba = {
    y: 0,
    hierba: 0,
    color: new THREE.Color(),
  };
  const datosEn = (x: number, z: number): DatosCelda | null => {
    const c = celdas.get(`${Math.floor(x / TAM_CELDA)},${Math.floor(z / TAM_CELDA)}`);
    return c ? c.datos : null;
  };
  const muestra = (x: number, z: number): MuestraHierba | null => {
    const d = datosEn(x, z);
    if (!d) return null;
    if (d.nivel !== 'detalle') return null;
    muestraTmp.y = alturaEnRejilla(d, x, z);
    let w = pesoCapa(d, 'hierba', x, z) + 0.55 * pesoCapa(d, 'musgo', x, z) + 0.25 * pesoCapa(d, 'tierra', x, z);
    if (w > 0.3) {
      if (firme(x, z).exceso < 0.5 || enPlanta(x, z, 0.4) || consulta.agua(x, z) !== null) w = 0;
    }
    muestraTmp.hierba = w;
    const b = biomaEnRejilla(d, x, z);
    muestraTmp.color.setHex(COLOR_HIERBA[b] ?? 0x6f9a3e, THREE.SRGBColorSpace);
    // Hierba más seca donde el suelo es tierra.
    const seca = pesoCapa(d, 'tierra', x, z);
    if (seca > 0.15)
      muestraTmp.color.lerp(new THREE.Color().setHex(0x9a9150, THREE.SRGBColorSpace), Math.min(0.6, seca));
    return muestraTmp;
  };

  // ---- Módulo ----

  const vTmp = new THREE.Vector3();
  const vDir = new THREE.Vector3();
  const solDir = new THREE.Vector3();
  const solColor = new THREE.Color();
  const cenit = new THREE.Color();
  const horizonte = new THREE.Color();

  const mundo: MundoAbiertoTerreno = {
    id: 'world',
    consulta,
    foco,
    cargadas,
    grupos: {
      raiz,
      suelo: gSuelo,
      agua: gAgua,
      vegetacion: veg.grupo,
      hierba: hierba.malla,
      horizonte: gHorizonte,
    },
    get listo() {
      return listo;
    },
    async init(s?: Services) {
      if (s?.bus) bus = s.bus;
      if (bus) desuscribir.push(bus.on('calidadCambiada', () => aplicarCalidad()));
      aplicarCalidad();
      o.escena.add(raiz);
      const tareas: Promise<unknown>[] = [cargarTexturasSuelo(base).then((t) => (texturas = t))];
      if (conVegetacion && base) tareas.push(veg.cargar(base, ESPECIES_TODAS));
      await Promise.all(tareas);
      construirHorizonte();
      listo = true;
      await mundo.prepararEn(foco.x, foco.z);
    },
    registrar(p) {
      proveedores.push(p);
      for (const c of celdas.values()) seguir(p.cargar(c.id, c.nivel));
    },
    async prepararEn(x, z) {
      foco.x = x;
      foco.z = z;
      planificar(true);
      const t0 = ahora();
      trabajar(Infinity);
      ultimoMs = ahora() - t0;
      actualizarVisibles(true);
      while (promesas.size) await Promise.all([...promesas]);
    },
    picoCargaMs(reiniciar = false) {
      const v = pico;
      if (reiniciar) pico = 0;
      return v;
    },
    update(dt) {
      relojRegion -= dt;
      if (relojRegion <= 0) {
        relojRegion = 0.25;
        const r = consulta.region(foco.x, foco.z);
        if (r !== regionActual) {
          regionActual = r;
          bus?.emit('regionCambiada', {
            region: r,
            bioma: consulta.bioma(foco.x, foco.z),
          });
        }
      }
    },
    render(dt) {
      tiempo += dt;
      planificar();
      ultimoMs = 0;
      if (trabajos.size) {
        ultimoMs = trabajar(presupuesto);
        if (ultimoMs > pico) pico = ultimoMs;
      }
      actualizarVisibles(false);
      // Luz del agua y brillo del Pico.
      const cielo = o.cielo;
      if (cielo) {
        mundo.actualizarPico(cielo.pico.color, cielo.pico.intensidad);
        solDir.copy(cielo.sol.position).sub(cielo.sol.target.position).normalize();
        solColor.copy(cielo.sol.color).multiplyScalar(Math.min(1.4, cielo.sol.intensity / 2.5));
        const l = cielo.luz;
        cenit.setRGB(l.cieloCenit.r, l.cieloCenit.g, l.cieloCenit.b, THREE.SRGBColorSpace);
        const niebla = o.escena.fog as THREE.Fog | null;
        if (niebla) horizonte.copy(niebla.color);
        else horizonte.setRGB(l.cieloHorizonte.r, l.cieloHorizonte.g, l.cieloHorizonte.b, THREE.SRGBColorSpace);
        agua.actualizar(tiempo, solDir, solColor, cenit, horizonte);
      } else
        agua.actualizar(
          tiempo,
          solDir.set(0.4, 0.8, 0.3).normalize(),
          solColor.setRGB(1, 0.95, 0.85),
          cenit.setRGB(0.25, 0.45, 0.75),
          horizonte.setRGB(0.7, 0.8, 0.88),
        );
      hierba.tiempo(tiempo);
    },
    actualizarPico(color, intensidad) {
      if (!matPico) return;
      matPico.emissive.copy(color);
      matPico.emissiveIntensity = intensidad;
    },
    alturaVisual(x, z) {
      const d = datosEn(x, z);
      return d ? alturaEnRejilla(d, x, z) : consulta.altura(x, z);
    },
    datosEn,
    estadisticas() {
      let det = 0;
      let lej = 0;
      let tri = 0;
      for (const c of celdas.values()) {
        if (c.nivel === 'detalle') det++;
        else lej++;
        tri += (c.malla.geometry.getIndex()?.count ?? 0) / 3;
      }
      return {
        celdas: { detalle: det, lejos: lej, enCola: trabajos.size },
        objetos: {
          suelo: celdas.size,
          agua: gAgua.children.length,
          vegetacion: veg.lotesActivos(),
          hierba: hierba.malla.count > 0 ? 1 : 0,
          horizonte: gHorizonte.children.length,
        },
        instancias: {
          vegetacion: veg.numInstancias,
          hierba: hierba.malla.count,
        },
        triangulosSuelo: Math.round(tri),
        cargaMs: {
          pico,
          ultimo: ultimoMs,
          mediaCelda: numCeldas ? sumaCelda / numCeldas : 0,
          pasos: Object.fromEntries(pasos),
        },
      };
    },
    dispose() {
      for (const d of desuscribir) d();
      for (const clave of [...celdas.keys()]) liberar(clave);
      for (const clave of [...trabajos.keys()]) soltarTrabajo(clave);
      veg.dispose();
      hierba.dispose();
      for (const m of gHorizonte.children as THREE.Mesh[]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      gHorizonte.clear();
      agua.material.dispose();
      raiz.removeFromParent();
    },
  };

  function aplicarCalidad(): void {
    const n = nivelCalidad();
    veg.calidad = n;
    hierba.calidad = n;
    hierba.invalidar();
  }

  /** Niveles de la vegetación y hierba alrededor de la cámara (o del foco). */
  function actualizarVisibles(todo: boolean): void {
    const cam = camaraActual();
    if (cam) cam.getWorldPosition(vTmp);
    else vTmp.set(foco.x, foco.y, foco.z);
    veg.actualizarNiveles(vTmp.x, vTmp.z, todo ? Infinity : 3000);
    if (veg.numInstancias && todo) veg.actualizarNiveles(vTmp.x, vTmp.z, Infinity);
    if (cam) cam.getWorldDirection(vDir);
    else vDir.set(0, 0, 0);
    hierba.actualizar(vTmp.x, vTmp.z, muestra, vDir.x, vDir.z);
  }

  return mundo;
}

// Árboles de los datos del mundo (pueblos y lugares).

function elementosArboles(
  i: number,
  j: number,
): { id: IdEspecie; x: number; z: number; rot: number; escala: number }[] {
  const out: {
    id: IdEspecie;
    x: number;
    z: number;
    rot: number;
    escala: number;
  }[] = [];
  for (const e of elementosEnCelda(i, j)) if (e.clase === 'arbol') out.push(e);
  return out;
}

function COLORES_RESPALDO(): THREE.Color[] {
  return SUELOS.map((s) => new THREE.Color().setHex(COLOR_RESPALDO[s], THREE.SRGBColorSpace));
}

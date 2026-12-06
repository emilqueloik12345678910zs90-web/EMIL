// Pueblos, caminos y lugares de interés del mundo abierto (entrega 2). Proveedor de celdas del `MundoAbierto`:
// al cargar una celda coloca sus edificios, casas, muralla, objetos, árboles de pueblo, hitos, carteles, puentes,
// calles, plazas y campos (todo desde `src/content/mundo.ts`), sus colisiones (grupo `pueblos:celda:i,j`) y su humo;
// al liberarla lo quita todo sin fugas.
//
// Dibujo: un BatchedMesh por (lote × material), donde lote = pueblo, lugar o «caminos» (ver lotes.ts). Las ventanas
// (material `Ventana`) y los fuegos (`Fuego`) son materiales compartidos que se encienden con `horaCambiada`.
//
// Uso:
//   const pueblos = crearPueblos({ escena, fisica, mundo, bus, calidad, clima });
//   registry.register(pueblos); // render(dt): LOD por instancia y rueda del molino
import * as THREE from 'three';
import { EDIFICIOS, MURALLA, NATURALEZA } from '../../core/catalogo-mundo';
import type { EventBus } from '../../core/events';
import type { Services } from '../../core/modules';
import { claveCelda, type IdCelda, type MundoAbierto, type NivelCelda, type ProveedorCelda } from '../../core/mundo';
import type { QualityManager } from '../../core/quality';
import { PUEBLO_POR_ID, PUEBLOS, crucesDeCaminos, rectDeEdificio, type ElementoMundo } from '../../content/mundo';
import type { Fisica } from '../../physics/types';
import { AtlasCarteles, cartel, empalizada, puentePiedra, vado } from './generados';
import { Lote } from './lotes';
import { CatalogoModelos, type Modelo } from './modelos';
import {
  MEDIDAS_OBJETO,
  aMundo,
  baseCirculo,
  baseRect,
  brilloFuego,
  brilloVentanas,
  chimeneasDe,
  colisionesDe,
  contenidoDeCelda,
  elementosPorLote,
  escalaMuralla,
  loteDe,
  murallaDe,
  piezasTramo,
  type Altura,
  type TipoHumo,
} from './plan';
import { Suelos } from './suelos';

export * from './plan';

/** Lo que `pueblos` necesita del clima (src/render/vfx/clima). */
export interface ClimaHumo {
  anadirHumo(x: number, y: number, z: number, tipo: TipoHumo): number;
  quitar(id: number): void;
}

export interface OpcionesPueblos {
  escena: THREE.Scene;
  /** Física (colisiones por celda). null = sin colisiones (bancos). */
  fisica: Fisica | null;
  mundo: MundoAbierto;
  bus: EventBus;
  calidad: QualityManager;
  /** Si se da, `pueblos` añade y quita el humo de chimeneas, la granja y los lugares. */
  clima?: ClimaHumo | null;
  /** Dibujar calles, plazas y campos con mallas propias (false si el terreno ya los pinta). Por defecto true. */
  suelos?: boolean;
  /** Ruta base de `assets/mundo/` (por defecto la de Vite). */
  base?: string;
  /**
   * Capa (1..31) para proyectores de sombra baratos (geometría lejana). Quien crea el sol debe activarla:
   * `cielo.sol.shadow.camera.layers.enable(capa)`. Sin ella, proyectan las mallas visibles (más triángulos).
   */
  capaSombra?: number;
  /** No registrarse solo en `mundo` (el banco lo hace a mano). */
  sinRegistro?: boolean;
}

export interface PuntoHumo {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly tipo: TipoHumo;
  readonly celda: string;
}

export interface EstadisticasPueblos {
  celdas: number;
  lotes: number;
  instancias: number;
  colisiones: number;
  humos: number;
  mallasSuelo: number;
}

export interface Pueblos extends ProveedorCelda {
  readonly id: 'pueblos';
  init(s: Services): void;
  render(dt: number, alpha?: number): void;
  dispose(): void;
  /** Fuerza la hora para las luces (bancos); null = la de `horaCambiada`. */
  fijarHora(hora: number | null): void;
  /** Humo activo (si no hay `clima`, la integración puede encenderlo con estos puntos). */
  puntosHumo(): PuntoHumo[];
  estadisticas(): EstadisticasPueblos;
  /** Grupo raíz de todo lo dibujado (bancos). */
  readonly raiz: THREE.Group;
  readonly catalogo: CatalogoModelos;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

interface Pieza {
  readonly modelo: string;
  readonly matriz: THREE.Matrix4;
  readonly color?: THREE.Color;
  readonly radio?: number;
}

interface Colocacion {
  readonly piezas: readonly Pieza[];
  /** Altura de apoyo (la misma para el dibujo y la colisión). */
  readonly y0: number;
  readonly humo: { x: number; y: number; z: number } | null;
}

interface RegistroLote {
  readonly lote: Lote;
  readonly colocacion: Map<ElementoMundo, Colocacion>;
}

interface RegistroCelda {
  nivel: NivelCelda;
  readonly claves: Set<string>;
  readonly mallas: THREE.Mesh[];
  readonly humos: { id: number | null; punto: PuntoHumo }[];
  readonly ruedas: THREE.Object3D[];
  colisiones: number;
  listo: boolean;
}

const COLOR_QUEMADO = new THREE.Color(0.22, 0.19, 0.17);
const Y = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Vector3();
const _m = new THREE.Vector3();

function matriz(x: number, y: number, z: number, rot: number, sx: number, sy = sx, sz = sx, inclinar = 0): THREE.Matrix4 {
  _q.setFromAxisAngle(Y, rot);
  if (inclinar) _q.multiply(_q2.setFromAxisAngle(new THREE.Vector3(0, 0, 1), inclinar));
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

function variante(x: number, z: number, n: number): number {
  const h = Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663);
  return Math.abs(h) % n;
}

const esCastelvar = (origen: string): boolean => PUEBLO_POR_ID[origen]?.estilo === 'castelvar';

/** Rutas de .glb (y nodo) que necesita un elemento. */
function rutasDe(e: ElementoMundo): { ruta: string; nodo?: string }[] {
  switch (e.clase) {
    case 'edificio':
      return [{ ruta: `edificios/${EDIFICIOS[e.id].archivo}` }, ...(esCastelvar(e.origen) ? [{ ruta: 'objetos/estandarte-castelvar' }] : [])];
    case 'objeto':
      return e.id === 'cartel' ? [] : [{ ruta: `objetos/${e.id}` }];
    case 'arbol': {
      const n = NATURALEZA[e.id];
      return [{ ruta: `naturaleza/${n.archivo}`, nodo: `v${variante(e.x, e.z, n.variantes)}` }];
    }
    case 'muralla': {
      const m = murallaDe(e.origen);
      const extra = esCastelvar(e.origen) ? [{ ruta: 'objetos/estandarte-castelvar' }] : [];
      if (e.pieza === 'tramo' && m?.tipo === 'empalizada') return [];
      return [{ ruta: `muralla/${e.pieza}` }, ...extra];
    }
    case 'puente':
      return e.puente.material === 'madera' || e.puente.material === 'troncos' ? [{ ruta: 'objetos/puente-madera' }] : [];
  }
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

export function crearPueblos(op: OpcionesPueblos): Pueblos {
  const { escena, mundo, calidad, bus } = op;
  const base = op.base ?? `${import.meta.env?.BASE_URL ?? '/'}assets/mundo/`;
  const catalogo = new CatalogoModelos({ base });
  const suelos = op.suelos === false ? null : new Suelos(base);
  const atlas = new AtlasCarteles();
  catalogo.material('Cartel', () => atlas.material);
  const raiz = new THREE.Group();
  raiz.name = 'pueblos';
  escena.add(raiz);
  const altura: Altura = (x, z) => mundo.consulta.altura(x, z);
  const sombras = calidad.ajustes.sombras;

  const lotes = new Map<string, RegistroLote>();
  const lotesPendientes = new Map<string, Promise<RegistroLote>>();
  const celdas = new Map<string, RegistroCelda>();
  const crucePorPoste = new Map<string, number>();
  crucesDeCaminos().forEach((c, k) => crucePorPoste.set(`${c.poste.x},${c.poste.z}`, k));
  catalogo.registrar('gen:empalizada', empalizada());
  // Casas cuya chimenea humea: clave «origen|x,z».
  const chimeneas = new Set<string>();
  for (const p of PUEBLOS) for (const k of chimeneasDe(p)) chimeneas.add(`${p.id}|${p.edificios[k]!.x},${p.edificios[k]!.z}`);

  let horaFija: number | null = null;
  let horaBus = 12;
  const aplicarHora = (): void => {
    const h = horaFija ?? horaBus;
    catalogo.ventana.emissiveIntensity = brilloVentanas(h);
    catalogo.fuego.emissiveIntensity = brilloFuego(h);
  };
  aplicarHora();
  const quitarHora = bus.on('horaCambiada', ({ hora }) => {
    horaBus = hora;
    aplicarHora();
  });

  /** Piezas de dibujo de un elemento (modelos ya cargados). */
  function colocar(e: ElementoMundo): Colocacion {
    const mod = (id: string): Modelo => {
      const m = catalogo.get(id);
      if (!m) throw new Error(`[pueblos] modelo sin cargar: ${id}`);
      return m;
    };
    const estandartes = (piezas: Pieza[], m: Modelo, mat: THREE.Matrix4, escala: number): void => {
      if (!esCastelvar(e.origen)) return;
      for (const a of m.anclas.get('estandarte') ?? []) {
        _c.copy(a).applyMatrix4(mat);
        // El estandarte mira hacia fuera del edificio (hacia su ancla desde el centro).
        _m.setFromMatrixPosition(mat);
        const rot = Math.atan2(_c.x - _m.x, _c.z - _m.z);
        piezas.push({ modelo: 'objetos/estandarte-castelvar', matriz: matriz(_c.x, _c.y - 0.2, _c.z, rot, 0.62 * escala) });
      }
    };
    switch (e.clase) {
      case 'edificio': {
        const r = rectDeEdificio(e);
        const y0 = baseRect(e.x, e.z, e.rot, r.ancho, r.fondo, altura);
        const id = `edificios/${EDIFICIOS[e.id].archivo}`;
        const m = mod(id);
        const mat = matriz(e.x, y0, e.z, e.rot, e.escala);
        const piezas: Pieza[] = [{ modelo: id, matriz: mat, ...(e.quemada ? { color: COLOR_QUEMADO } : {}), radio: Math.max(r.ancho, r.fondo) / 2 }];
        if (!e.casa) estandartes(piezas, m, mat, 1);
        let humo: Colocacion['humo'] = null;
        const ancla = m.anclas.get('humo')?.[0];
        if (ancla && chimeneas.has(`${e.origen}|${e.x},${e.z}`)) {
          _c.copy(ancla).applyMatrix4(mat);
          humo = { x: _c.x, y: _c.y, z: _c.z };
        }
        return { piezas, y0, humo };
      }
      case 'objeto': {
        const [w, f] = MEDIDAS_OBJETO[e.id];
        if (e.id === 'cartel') {
          const k = crucePorPoste.get(`${e.x},${e.z}`) ?? -1;
          const y0 = altura(e.x, e.z) - 0.1;
          return { piezas: k >= 0 ? [{ modelo: `gen:cartel:${k}`, matriz: matriz(e.x, y0, e.z, 0, 1) }] : [], y0, humo: null };
        }
        if (e.id === 'rueda-molino') return { piezas: [], y0: altura(e.x, e.z), humo: null };
        let y0: number;
        if (e.id === 'embarcadero') {
          const agua = mundo.consulta.agua(e.x, e.z);
          y0 = agua !== null ? Math.max(agua - 0.45, altura(e.x, e.z) - 0.6) : altura(e.x, e.z) - 0.1;
        } else if (e.id === 'valla' || e.id === 'hito' || e.id === 'farol' || e.id === 'antorcha' || e.id === 'barril' || e.id === 'saco' || e.id === 'caja') {
          y0 = altura(e.x, e.z) - 0.05;
        } else {
          y0 = baseRect(e.x, e.z, e.rot, w * e.escala, f * e.escala, altura);
        }
        return { piezas: [{ modelo: `objetos/${e.id}`, matriz: matriz(e.x, y0, e.z, e.rot, e.escala), radio: Math.max(w, f) / 2 }], y0, humo: null };
      }
      case 'arbol': {
        const n = NATURALEZA[e.id];
        const id = `naturaleza/${n.archivo}#v${variante(e.x, e.z, n.variantes)}`;
        const y0 = altura(e.x, e.z) - 0.1;
        const inclinar = e.origen === 'lugar:arbol-partido' && e.id === 'arbol-palido' ? 0.22 : 0;
        return { piezas: [{ modelo: id, matriz: matriz(e.x, y0, e.z, e.rot, e.escala, e.escala, e.escala, inclinar), radio: n.alto * e.escala * 0.3 }], y0, humo: null };
      }
      case 'muralla': {
        const [sx, sy, sz] = escalaMuralla(e);
        const m = murallaDe(e.origen);
        if (e.pieza === 'tramo') {
          const id = m?.tipo === 'empalizada' ? 'gen:empalizada' : 'muralla/tramo';
          const grueso = MURALLA.tramo.grueso * sz;
          let y0 = Infinity;
          const piezas: Pieza[] = piezasTramo(e).map((p) => {
            const y = baseRect(p.x, p.z, p.rot, p.escalaX, grueso, altura) - 0.2;
            y0 = Math.min(y0, y);
            return { modelo: id, matriz: matriz(p.x, y, p.z, p.rot, p.escalaX, sy, sz) };
          });
          return { piezas, y0, humo: null };
        }
        if (e.pieza === 'torre') {
          const y0 = baseCirculo(e.x, e.z, (MURALLA.torre.diametro / 2) * sx, altura) - 0.2;
          const mat = matriz(e.x, y0, e.z, e.rot, sx, sy, sz);
          const piezas: Pieza[] = [{ modelo: 'muralla/torre', matriz: mat, radio: 6 }];
          estandartes(piezas, mod('muralla/torre'), mat, 1);
          return { piezas, y0, humo: null };
        }
        const y0 = baseRect(e.x, e.z, e.rot, MURALLA.puerta.ancho * sx, MURALLA.puerta.fondo * sz, altura);
        const mat = matriz(e.x, y0, e.z, e.rot, sx, sy, sz);
        const piezas: Pieza[] = [{ modelo: 'muralla/puerta', matriz: mat, radio: 6 }];
        estandartes(piezas, mod('muralla/puerta'), mat, 1);
        return { piezas, y0, humo: null };
      }
      case 'puente': {
        const p = e.puente;
        if (p.material === 'piedra') return { piezas: [{ modelo: `gen:puente:${p.id}`, matriz: matriz(p.x, p.altura, p.z, p.rot, 1), radio: p.largo / 2 }], y0: p.altura, humo: null };
        if (p.tipo === 'vado') return { piezas: [{ modelo: `gen:vado:${p.id}`, matriz: matriz(p.x, p.altura, p.z, p.rot, 1), radio: p.largo / 2 }], y0: p.altura, humo: null };
        const [w, f, h] = MEDIDAS_OBJETO['puente-madera'];
        const n = Math.max(1, Math.ceil(p.largo / w));
        const piezas: Pieza[] = [];
        for (let k = 0; k < n; k++) {
          const q = aMundo(p.x, p.z, p.rot, 0, -p.largo / 2 + ((k + 0.5) * p.largo) / n);
          piezas.push({ modelo: 'objetos/puente-madera', matriz: matriz(q.x, p.altura - h + 0.05, q.z, p.rot + Math.PI / 2, (p.largo / n / w) * 1.02, 1, p.ancho / f) });
        }
        return { piezas, y0: p.altura, humo: null };
      }
    }
  }

  async function crearLote(clave: string): Promise<RegistroLote> {
    const elems = elementosPorLote().get(clave) ?? [];
    const rutas = new Map<string, { ruta: string; nodo?: string }>();
    // Materiales base para lo generado (Caliza, RockTrim, Brick, WoodTrim).
    rutas.set('muralla/tramo', { ruta: 'muralla/tramo' });
    rutas.set('objetos/valla', { ruta: 'objetos/valla' });
    for (const e of elems) for (const r of rutasDe(e)) rutas.set(r.nodo ? `${r.ruta}#${r.nodo}` : r.ruta, r);
    await Promise.all([...rutas.values()].map((r) => catalogo.cargar(r.ruta, r.nodo)));
    for (const e of elems) {
      if (e.clase === 'puente') {
        const p = e.puente;
        const id = p.material === 'piedra' ? `gen:puente:${p.id}` : p.tipo === 'vado' ? `gen:vado:${p.id}` : null;
        if (id && !catalogo.get(id)) catalogo.registrar(id, p.material === 'piedra' ? puentePiedra(p, altura) : vado(p));
      } else if (e.clase === 'objeto' && e.id === 'cartel') {
        const k = crucePorPoste.get(`${e.x},${e.z}`);
        const c = k !== undefined ? crucesDeCaminos()[k] : undefined;
        if (c && !catalogo.get(`gen:cartel:${k}`)) catalogo.registrar(`gen:cartel:${k}`, cartel(c, atlas));
      }
    }
    const colocacion = new Map<ElementoMundo, Colocacion>();
    const usos = new Map<Modelo, number>();
    for (const e of elems) {
      const c = colocar(e);
      colocacion.set(e, c);
      for (const p of c.piezas) {
        const m = catalogo.get(p.modelo)!;
        usos.set(m, (usos.get(m) ?? 0) + 1);
      }
    }
    const lote = new Lote(clave, { usos }, catalogo, sombras, op.capaSombra ?? null);
    raiz.add(lote.grupo);
    return { lote, colocacion };
  }

  function obtenerLote(clave: string): Promise<RegistroLote> {
    const ya = lotes.get(clave);
    if (ya) return Promise.resolve(ya);
    let p = lotesPendientes.get(clave);
    if (!p) {
      p = crearLote(clave).then((r) => {
        lotes.set(clave, r);
        lotesPendientes.delete(clave);
        return r;
      });
      lotesPendientes.set(clave, p);
    }
    return p;
  }

  /** Libera un lote que nadie usa (p. ej. si su celda se liberó mientras se creaba). */
  function soltarSiVacio(clave: string): void {
    const r = lotes.get(clave);
    if (!r || r.lote.celdas.size > 0) return;
    for (const c of celdas.values()) if (c.claves.has(clave)) return;
    r.lote.dispose();
    lotes.delete(clave);
  }

  function crearRueda(e: Extract<ElementoMundo, { clase: 'objeto' }>): THREE.Object3D | null {
    const m = catalogo.get('objetos/rueda-molino');
    if (!m) return null;
    const exterior = new THREE.Group();
    const giro = new THREE.Group();
    giro.name = 'rueda';
    for (const p of m.partes) {
      const malla = new THREE.Mesh(p.geometria, catalogo.material(p.material));
      malla.castShadow = sombras;
      malla.receiveShadow = sombras;
      giro.add(malla);
    }
    exterior.add(giro);
    // Altura: la del ancla `rueda` del molino del mismo pueblo; si no, el eje a 3,2 m del suelo.
    let y = altura(e.x, e.z) + 2.6;
    const molino = PUEBLO_POR_ID[e.origen]?.edificios.find((b) => b.id === 'molino');
    const mm = catalogo.get('edificios/molino');
    if (molino && mm) {
      const r = rectDeEdificio(molino);
      const y0 = baseRect(molino.x, molino.z, molino.rot, r.ancho, r.fondo, altura);
      y = y0 + (mm.anclas.get('rueda')?.[0]?.y ?? 3.2) * molino.escala;
    }
    exterior.position.set(e.x, y, e.z);
    exterior.rotation.y = e.rot;
    exterior.scale.setScalar(e.escala);
    return exterior;
  }

  function anadirColisiones(k: string, reg: RegistroCelda, i: number, j: number): void {
    const f = op.fisica;
    if (!f || reg.colisiones > 0) return;
    const grupo = `pueblos:celda:${k}`;
    let n = 0;
    for (const e of contenidoDeCelda(i, j).elementos) {
      const r = lotes.get(loteDe(e.origen));
      const c = r?.colocacion.get(e);
      if (!c) continue;
      for (const col of colisionesDe(e, c.y0)) {
        if (col.tipo === 'caja') f.anadirCaja(_p.set(col.x, col.y, col.z), _s.set(col.mx, col.my, col.mz), col.rot, grupo);
        else f.anadirCilindro(_p.set(col.x, col.y, col.z), col.r, col.mh, grupo);
        n++;
      }
    }
    reg.colisiones = n;
  }

  function quitarColisiones(k: string, reg: RegistroCelda): void {
    if (op.fisica && reg.colisiones > 0) op.fisica.quitarGrupo(`pueblos:celda:${k}`);
    reg.colisiones = 0;
  }

  async function cargar(celda: IdCelda, nivel: NivelCelda): Promise<void> {
    const k = claveCelda(celda);
    const previo = celdas.get(k);
    if (previo) {
      if (previo.nivel !== nivel) cambiarNivel(celda, nivel);
      return;
    }
    const c = contenidoDeCelda(celda.i, celda.j);
    const reg: RegistroCelda = { nivel, claves: new Set(c.elementos.map((e) => loteDe(e.origen))), mallas: [], humos: [], ruedas: [], colisiones: 0, listo: false };
    celdas.set(k, reg);
    if (c.elementos.length === 0 && c.calles.length === 0 && c.plazas.length === 0 && c.campos.length === 0 && c.humos.length === 0) {
      reg.listo = true;
      return;
    }
    const registros = new Map<string, RegistroLote>();
    for (const clave of reg.claves) registros.set(clave, await obtenerLote(clave));
    if (celdas.get(k) !== reg) {
      for (const clave of reg.claves) soltarSiVacio(clave);
      return;
    }
    // Instancias.
    for (const e of c.elementos) {
      const r = registros.get(loteDe(e.origen))!;
      const col = r.colocacion.get(e)!;
      for (const p of col.piezas) r.lote.anadir(k, catalogo.get(p.modelo)!, p.matriz, { ...(p.color ? { color: p.color } : {}), ...(p.radio ? { radio: p.radio } : {}) });
      if (col.humo) reg.humos.push({ id: null, punto: { ...col.humo, tipo: 'chimenea', celda: k } });
      if (e.clase === 'objeto' && e.id === 'rueda-molino') {
        const rueda = crearRueda(e);
        if (rueda) {
          raiz.add(rueda);
          reg.ruedas.push(rueda);
        }
      }
    }
    // Para que una celda sin elementos propios de un lote no lo deje vivo.
    for (const clave of reg.claves) {
      const r = registros.get(clave)!;
      if (!r.lote.celdas.has(k)) r.lote.celdas.add(k);
    }
    // Suelos.
    if (suelos) {
      for (const m of suelos.construir(c.calles, c.plazas, c.campos, altura)) {
        raiz.add(m);
        reg.mallas.push(m);
      }
    }
    // Humo de los datos (granja, chimeneas de pueblos básicos, lugares).
    for (const h of c.humos) reg.humos.push({ id: null, punto: { x: h.x, y: altura(h.x, h.z) + h.y, z: h.z, tipo: h.tipo, celda: k } });
    if (op.clima) for (const h of reg.humos) h.id = op.clima.anadirHumo(h.punto.x, h.punto.y, h.punto.z, h.punto.tipo);
    if (nivel === 'detalle') anadirColisiones(k, reg, celda.i, celda.j);
    reg.listo = true;
    lodSucio = true;
  }

  function cambiarNivel(celda: IdCelda, nivel: NivelCelda): void {
    const k = claveCelda(celda);
    const reg = celdas.get(k);
    if (!reg) return;
    reg.nivel = nivel;
    if (!reg.listo) return;
    if (nivel === 'detalle') anadirColisiones(k, reg, celda.i, celda.j);
    else quitarColisiones(k, reg);
  }

  function liberar(celda: IdCelda): void {
    const k = claveCelda(celda);
    const reg = celdas.get(k);
    if (!reg) return;
    celdas.delete(k);
    for (const clave of reg.claves) {
      const r = lotes.get(clave);
      if (r && r.lote.quitarCelda(k)) soltarSiVacio(clave);
    }
    for (const m of reg.mallas) {
      m.removeFromParent();
      m.geometry.dispose(); // el material es compartido
    }
    for (const r of reg.ruedas) r.removeFromParent(); // geometría y material del catálogo
    if (op.clima) for (const h of reg.humos) if (h.id !== null) op.clima.quitar(h.id);
    quitarColisiones(k, reg);
  }

  let tLod = 0;
  let lodSucio = true;
  const ultimoFoco = new THREE.Vector2(Infinity, Infinity);

  const pueblos: Pueblos = {
    id: 'pueblos',
    raiz,
    catalogo,
    cargar,
    cambiarNivel,
    liberar,
    init() {
      /* el bus y el mundo llegan en las opciones */
    },
    render(dt) {
      for (const c of celdas.values()) for (const r of c.ruedas) r.children[0]!.rotation.x -= dt * 0.7;
      tLod += dt;
      const f = mundo.foco;
      const movido = Math.hypot(f.x - ultimoFoco.x, f.z - ultimoFoco.y) > 3;
      if (lodSucio || (tLod > 0.25 && movido)) {
        tLod = 0;
        lodSucio = false;
        ultimoFoco.set(f.x, f.z);
        const dOculto = calidad.ajustes.distanciaVision + 60;
        for (const r of lotes.values()) r.lote.actualizarLod(f.x, f.z, dOculto);
      }
    },
    fijarHora(h) {
      horaFija = h;
      aplicarHora();
    },
    puntosHumo() {
      const out: PuntoHumo[] = [];
      for (const c of celdas.values()) for (const h of c.humos) out.push(h.punto);
      return out;
    },
    estadisticas() {
      let instancias = 0;
      for (const r of lotes.values()) instancias += r.lote.instancias;
      let colisiones = 0;
      let humos = 0;
      let mallasSuelo = 0;
      for (const c of celdas.values()) {
        colisiones += c.colisiones;
        humos += c.humos.length;
        mallasSuelo += c.mallas.length;
      }
      return { celdas: celdas.size, lotes: lotes.size, instancias, colisiones, humos, mallasSuelo };
    },
    dispose() {
      quitarHora();
      for (const k of [...celdas.keys()]) {
        const [i, j] = k.split(',').map(Number) as [number, number];
        liberar({ i, j });
      }
      for (const r of lotes.values()) r.lote.dispose();
      lotes.clear();
      raiz.removeFromParent();
      suelos?.dispose();
      atlas.dispose();
      catalogo.materiales.delete('Cartel');
      catalogo.dispose();
    },
  };
  if (!op.sinRegistro) mundo.registrar(pueblos);
  return pueblos;
}

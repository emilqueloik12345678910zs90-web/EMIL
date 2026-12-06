// Módulo de clima (entrega 2): partículas con three.quarks en un único BatchedRenderer.
//
// - Clima alrededor de la cámara: lluvia (gotas estiradas), nieve (copos con vaivén), ceniza (copos grises + brasas
//   que brillan) y niebla (pocas tarjetas grandes). Los emisores son cajas que siguen a la cámara; las partículas
//   viven en coordenadas del mundo (no se arrastran al girar ni al correr). Fundidos suaves al cambiar.
// - Decide el clima por región (docs/lore/01_MUNDO.md) cada tramo de 3 h de juego, con semilla (ver `logica.ts`),
//   y emite `climaCambiado`. También obedece a `climaCambiado` de fuera y a `forzar()` desde __dbg.
// - Emisores fijos: humo de chimenea, la columna negra de la granja Ferrán, hojas, polen y luciérnagas (de noche).
//   Se pausan a más de 300 m y se ocultan fuera de la vista.
//
// Llamadas de dibujo: 3 lotes como mucho (gotas estiradas · tarjetas normales · tarjetas aditivas), porque todos los
// sistemas de un lote comparten material, textura (atlas 2×2) y modo. Un lote vacío no dibuja.
// Sin `new` por fotograma: vectores temporales del módulo, tasas como `ConstantValue` que se reescriben.
import * as THREE from 'three';
import {
  BatchedRenderer,
  ColorRange,
  ConstantColor,
  ConstantValue,
  IntervalValue,
  ParticleSystem,
  RenderMode,
  Vector4,
  type Behavior,
  type EmitterShape,
} from 'three.quarks';
import type { EventBus } from '../../../core/events';
import type { GameModule, Services } from '../../../core/modules';
import type { QualityManager } from '../../../core/quality';
import type { GameClock } from '../../../core/time';
import { CajaEmisor, VidaClima, type OpcionesCaja, type Viento } from './comportamientos';
import {
  DISTANCIA_PAUSA,
  Fundido,
  brilloDe,
  decidirClima,
  esClima,
  factorPresupuesto,
  grupoDeRegion,
  nocheDe,
  particulasObjetivo,
  tasaPara,
  tramoDe,
  vientoDe,
  HORAS_POR_TRAMO,
  VIDA,
  type Clima,
  type EfectoClima,
  type EstadoClima,
  type GrupoClima,
  type CapaClima,
} from './logica';
import { TESELA, crearAtlas, crearTexturaGota } from './texturas';

export type TipoHumo = 'chimenea' | 'granja';
export type TipoAmbiente = 'hojas' | 'polen' | 'luciernagas';

export interface OpcionesClima {
  escena: THREE.Scene;
  /** La cámara del juego o una función que la devuelve (si cambia). */
  camara: THREE.Camera | (() => THREE.Camera);
  bus: EventBus;
  calidad: QualityManager;
  /** Altura del suelo para `anadirAmbiente` (p. ej. `mundo.consulta.altura`). Por defecto 0. */
  alturaSuelo?: (x: number, z: number) => number;
  /** Decidir el clima por región y tramo de tiempo (por defecto true). */
  automatico?: boolean;
  /** Semilla de las tiradas de clima. Por defecto, el estado del `Rng` del motor al iniciar (sin consumirlo). */
  semilla?: number;
  /** Clima al arrancar, sin fundido. */
  inicial?: EstadoClima;
}

export interface EstadisticasClima {
  clima: Clima;
  intensidad: number;
  /** Partículas vivas en sistemas visibles. */
  particulas: number;
  /** Lotes que dibujan este fotograma (= llamadas de dibujo del clima). */
  llamadas: number;
  /** Sistemas creados / pausados por distancia. */
  sistemas: number;
  pausados: number;
  /** Peso actual de cada capa (fundido). */
  capas: Record<CapaClima, number>;
}

export interface ModuloClima extends GameModule {
  /** Fuerza un clima (desactiva la decisión automática) o `null` para volver a la automática. */
  forzar(clima: Clima | null, intensidad?: number): void;
  /** Humo fijo en el mundo. Devuelve un id para `quitar`. */
  anadirHumo(x: number, y: number, z: number, tipo: TipoHumo): number;
  /** Ambiente fijo (zona de ~16 m) sobre el suelo en (x, z). Las luciérnagas solo salen de noche. */
  anadirAmbiente(x: number, z: number, tipo: TipoAmbiente): number;
  quitar(id: number): void;
  /** Hora fija para las luciérnagas y el brillo (bancos); `null` = la del reloj del juego. */
  fijarHora(hora: number | null): void;
  readonly estado: Readonly<EstadoClima>;
  estadisticas(): EstadisticasClima;
  readonly renderizador: BatchedRenderer;
}

type Lote = 'gotas' | 'normal' | 'aditivo';

interface Entrada {
  id: number;
  sistema: ParticleSystem;
  tasa: ConstantValue;
  efecto: EfectoClima;
  lote: Lote;
  /** Capa de clima a la que pertenece (sistemas de cámara). */
  capa: CapaClima | null;
  caja: CajaEmisor | null;
  /** Distancia hacia delante de la cámara a la que se centra la caja. */
  adelante: number;
  /** Fijos: posición y esfera de visibilidad. */
  centro: THREE.Vector3;
  radio: number;
  /** Colores de nacimiento y su color base (para el brillo por hora). */
  colores: { v: Vector4; r: number; g: number; b: number }[];
  /** Peso por hora: 'dia' (polen), 'noche' (luciérnagas) o fijo. */
  horario: 'siempre' | 'dia' | 'noche';
  pausado: boolean;
}

/** Saltos de cámara mayores que esto (m en un fotograma) rellenan otra vez el clima (teletransportes). */
const SALTO_CAMARA = 40;

export function crearClima(opciones: OpcionesClima): ModuloClima {
  const { escena, bus, calidad } = opciones;
  const obtenerCamara = typeof opciones.camara === 'function' ? opciones.camara : (): THREE.Camera => opciones.camara as THREE.Camera;
  const alturaSuelo = opciones.alturaSuelo ?? ((): number => 0);

  // ---- Recursos compartidos ----
  const atlas = crearAtlas();
  const texGota = crearTexturaGota();
  const matGotas = new THREE.MeshBasicMaterial({ map: texGota, transparent: true, depthWrite: false, blending: THREE.NormalBlending });
  const matNormal = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, blending: THREE.NormalBlending });
  const matAditivo = new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const MATERIAL: Record<Lote, THREE.MeshBasicMaterial> = { gotas: matGotas, normal: matNormal, aditivo: matAditivo };

  const renderizador = new BatchedRenderer();
  renderizador.name = 'clima';
  escena.add(renderizador);

  const viento: Viento = { x: 0.6, z: 0.2 };
  const fundido = new Fundido();
  const estado: EstadoClima = opciones.inicial ? { ...opciones.inicial } : { clima: 'despejado', intensidad: 0 };
  fundido.fijar(estado, true);

  const entradas: Entrada[] = [];
  let siguienteId = 1;

  // ---- Temporales ----
  const posCam = new THREE.Vector3();
  const dirCam = new THREE.Vector3();
  const ultimaCam = new THREE.Vector3(Number.NaN, 0, 0);
  const proyeccion = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const esfera = new THREE.Sphere();

  interface Receta {
    lote: Lote;
    efecto: EfectoClima;
    forma: EmitterShape;
    vida: [number, number];
    tam: [number, number];
    color: [number, number, number, number];
    color2?: [number, number, number, number];
    velocidad?: [number, number];
    tesela?: number;
    rotacion?: [number, number];
    comportamiento: Behavior;
    estirado?: { speedFactor: number; lengthFactor: number };
  }

  function crearSistema(r: Receta): { sistema: ParticleSystem; tasa: ConstantValue; colores: Entrada['colores'] } {
    const tasa = new ConstantValue(0);
    const c1 = new Vector4(...r.color);
    const colores: Entrada['colores'] = [{ v: c1, r: r.color[0], g: r.color[1], b: r.color[2] }];
    let startColor;
    if (r.color2) {
      // Color al azar entre dos (hojas).
      const c2 = new Vector4(...r.color2);
      colores.push({ v: c2, r: r.color2[0], g: r.color2[1], b: r.color2[2] });
      startColor = new ColorRange(c1, c2);
    } else startColor = new ConstantColor(c1);
    const sistema = new ParticleSystem({
      looping: true,
      duration: 10,
      worldSpace: true,
      shape: r.forma,
      startLife: new IntervalValue(r.vida[0], r.vida[1]),
      startSpeed: new IntervalValue(r.velocidad?.[0] ?? 0.8, r.velocidad?.[1] ?? 1.2),
      startSize: new IntervalValue(r.tam[0], r.tam[1]),
      startColor,
      startRotation: new IntervalValue(r.rotacion?.[0] ?? 0, r.rotacion?.[1] ?? 0),
      emissionOverTime: tasa,
      behaviors: [r.comportamiento],
      material: MATERIAL[r.lote],
      renderMode: r.lote === 'gotas' ? RenderMode.StretchedBillBoard : RenderMode.BillBoard,
      rendererEmitterSettings: r.estirado,
      uTileCount: r.lote === 'gotas' ? 1 : 2,
      vTileCount: r.lote === 'gotas' ? 1 : 2,
      startTileIndex: new ConstantValue(r.tesela ?? 0),
    });
    escena.add(sistema.emitter);
    renderizador.addSystem(sistema);
    return { sistema, tasa, colores };
  }

  function registrar(
    r: Receta,
    extra: Pick<Entrada, 'capa' | 'adelante' | 'radio' | 'horario'> & { centro?: THREE.Vector3 },
  ): Entrada {
    const { sistema, tasa, colores } = crearSistema(r);
    const e: Entrada = {
      id: siguienteId++,
      sistema,
      tasa,
      efecto: r.efecto,
      lote: r.lote,
      capa: extra.capa,
      caja: r.forma instanceof CajaEmisor ? r.forma : null,
      adelante: extra.adelante,
      centro: extra.centro ?? new THREE.Vector3(),
      radio: extra.radio,
      colores,
      horario: extra.horario,
      pausado: false,
    };
    if (extra.centro) {
      sistema.emitter.position.copy(extra.centro);
      sistema.emitter.updateMatrixWorld(true);
    }
    entradas.push(e);
    return e;
  }

  function caja(o: Partial<OpcionesCaja>, conViento = true, factor = 1): CajaEmisor {
    return new CajaEmisor(
      { mx: 1, mz: 1, y0: 0, y1: 0, vx: 0, vy: 0, vz: 0, dispersion: 0, ...o },
      conViento ? viento : null,
      factor,
    );
  }

  // ---- Clima alrededor de la cámara ----
  const capaLluvia = registrar(
    {
      lote: 'gotas',
      efecto: 'lluvia',
      forma: caja({ mx: 16, mz: 16, y0: -2, y1: 13, vy: -15, dispersion: 0.3 }),
      vida: [VIDA.lluvia * 0.8, VIDA.lluvia * 1.2],
      tam: [0.022, 0.03],
      color: [0.74, 0.8, 0.88, 0.55],
      comportamiento: new VidaClima({ entrada: 0.08, salida: 0.15 }),
      estirado: { speedFactor: 1.8, lengthFactor: 0 },
    },
    { capa: 'lluvia', adelante: 9, radio: 0, horario: 'siempre' },
  );
  const capaNieve = registrar(
    {
      lote: 'normal',
      efecto: 'nieve',
      forma: caja({ mx: 18, mz: 18, y0: -4, y1: 11, vy: -1.3, dispersion: 0.2 }),
      vida: [VIDA.nieve * 0.8, VIDA.nieve * 1.2],
      tam: [0.11, 0.19],
      color: [0.95, 0.97, 1, 0.95],
      tesela: TESELA.mancha,
      comportamiento: new VidaClima({ entrada: 0.12, salida: 0.15, vaiven: 0.45, frecVaiven: 1.3, arrastre: 0.6 }, viento),
    },
    { capa: 'nieve', adelante: 10, radio: 0, horario: 'siempre' },
  );
  const capaCeniza = registrar(
    {
      lote: 'normal',
      efecto: 'ceniza',
      forma: caja({ mx: 18, mz: 18, y0: -4, y1: 11, vy: -0.6, dispersion: 0.3 }),
      vida: [VIDA.ceniza * 0.8, VIDA.ceniza * 1.2],
      tam: [0.1, 0.18],
      color: [0.2, 0.19, 0.185, 0.9],
      tesela: TESELA.copo,
      rotacion: [0, Math.PI * 2],
      comportamiento: new VidaClima({ entrada: 0.12, salida: 0.15, vaiven: 0.35, frecVaiven: 0.9, arrastre: 0.5, giro: 1.2 }, viento),
    },
    { capa: 'ceniza', adelante: 10, radio: 0, horario: 'siempre' },
  );
  const capaBrasas = registrar(
    {
      lote: 'aditivo',
      efecto: 'brasas',
      forma: caja({ mx: 14, mz: 14, y0: -4, y1: 6, vy: 0.35, dispersion: 0.3 }),
      vida: [VIDA.brasas * 0.7, VIDA.brasas * 1.3],
      tam: [0.07, 0.12],
      color: [1, 0.42, 0.1, 1],
      tesela: TESELA.mancha,
      comportamiento: new VidaClima({ entrada: 0.15, salida: 0.4, parpadeo: 5, vaiven: 0.4, frecVaiven: 2, arrastre: 0.4 }, viento),
    },
    { capa: 'ceniza', adelante: 8, radio: 0, horario: 'siempre' },
  );
  const capaNiebla = registrar(
    {
      lote: 'normal',
      efecto: 'niebla',
      forma: caja({ mx: 30, mz: 30, y0: 1.5, y1: 3.5, vx: 0.4, dispersion: 0.3 }),
      vida: [VIDA.niebla * 0.8, VIDA.niebla * 1.2],
      tam: [15, 21],
      color: [0.8, 0.83, 0.86, 0.3],
      tesela: TESELA.mancha,
      rotacion: [0, Math.PI * 2],
      comportamiento: new VidaClima({ entrada: 0.3, salida: 0.3, tam0: 0.85, tam1: 1.15, giro: 0.03 }),
    },
    { capa: 'niebla', adelante: 12, radio: 0, horario: 'siempre' },
  );
  for (const e of [capaLluvia, capaNieve, capaCeniza, capaBrasas, capaNiebla]) {
    if (e.caja) e.caja.huecoR = e.capa === 'lluvia' ? 2.2 : e.capa === 'niebla' ? 14 : 1.2;
  }

  // ---- Estado del módulo ----
  let reloj: GameClock | null = null;
  let semilla = opciones.semilla ?? 0;
  let automatico = opciones.automatico ?? true;
  let forzado = false;
  let grupo: GrupoClima | null = null;
  let tramo = Number.NaN;
  let pendienteDecidir = false;
  let primeraDecision = true;
  let horaFija: number | null = null;
  let brilloAplicado = -1;
  const quitarEscuchas: (() => void)[] = [];

  function aplicar(e: EstadoClima, inmediato: boolean, emitir: boolean): void {
    const igual = e.clima === estado.clima && Math.abs(e.intensidad - estado.intensidad) < 1e-3;
    estado.clima = e.clima;
    estado.intensidad = e.intensidad;
    fundido.fijar(estado, inmediato);
    if (inmediato) prellenarTodo = true;
    if (emitir && !igual) bus.emit('climaCambiado', { clima: e.clima, intensidad: e.intensidad });
  }
  let prellenarTodo = opciones.inicial !== undefined;

  function decidir(): void {
    if (!automatico || forzado || grupo === null || !reloj) return;
    const t = tramoDe(reloj.dia, reloj.hora);
    if (t === tramo && !pendienteDecidir) return;
    tramo = t;
    pendienteDecidir = false;
    const horaTramo = (((t * HORAS_POR_TRAMO) % 24) + 24) % 24;
    aplicar(decidirClima(semilla, grupo, t, horaTramo), primeraDecision, true);
    primeraDecision = false;
  }

  function horaActual(): number {
    return horaFija ?? reloj?.hora ?? 12;
  }

  function actualizarBrillo(hora: number): void {
    const b = brilloDe(hora);
    if (Math.abs(b - brilloAplicado) < 0.01) return;
    brilloAplicado = b;
    for (const e of entradas) {
      if (e.lote === 'aditivo') continue;
      for (const c of e.colores) {
        c.v.x = c.r * b;
        c.v.y = c.g * b;
        c.v.z = c.b * b;
      }
    }
  }

  /** Simula unos segundos de golpe para que el volumen de clima aparezca lleno (arranque, teletransporte). */
  function prellenar(e: Entrada): void {
    const sis = e.sistema as unknown as { update(dt: number): void };
    e.sistema.restart();
    e.sistema.emitter.updateMatrixWorld(true);
    const pasos = Math.ceil(VIDA[e.efecto] * 10);
    for (let i = 0; i < pasos; i++) sis.update(0.1);
  }

  function ponerPausa(e: Entrada, pausa: boolean): void {
    if (pausa === e.pausado) return;
    e.pausado = pausa;
    if (pausa) e.sistema.pause();
    else e.sistema.play();
  }

  function demandaDe(e: Entrada, noche: number): number {
    if (e.capa) return particulasObjetivo(e.efecto, fundido.actual[e.capa], calidad.nivel);
    const peso = e.horario === 'noche' ? noche : e.horario === 'dia' ? 1 - noche : 1;
    return particulasObjetivo(e.efecto, peso, calidad.nivel);
  }

  // ---- Emisores fijos ----
  function anadirHumo(x: number, y: number, z: number, tipo: TipoHumo): number {
    const granja = tipo === 'granja';
    const e = registrar(
      granja
        ? {
            lote: 'normal',
            efecto: 'granja',
            forma: caja({ mx: 2.2, mz: 2.2, y0: 0, y1: 1.5, vy: 4.2, dispersion: 0.4 }, false),
            vida: [VIDA.granja * 0.85, VIDA.granja * 1.15],
            velocidad: [0.85, 1.15],
            tam: [4.5, 6.5],
            color: [0.09, 0.08, 0.075, 0.85],
            tesela: TESELA.humo,
            rotacion: [0, Math.PI * 2],
            comportamiento: new VidaClima(
              { entrada: 0.04, salida: 0.35, tam0: 0.75, tam1: 2.8, arrastre: 0.12, giro: 0.15, empuje: -0.04 },
              viento,
            ),
          }
        : {
            lote: 'normal',
            efecto: 'chimenea',
            forma: caja({ mx: 0.25, mz: 0.25, y0: 0, y1: 0.2, vy: 1.1, dispersion: 0.1 }, false),
            vida: [VIDA.chimenea * 0.8, VIDA.chimenea * 1.2],
            tam: [0.9, 1.3],
            color: [0.78, 0.78, 0.8, 0.42],
            tesela: TESELA.humo,
            rotacion: [0, Math.PI * 2],
            comportamiento: new VidaClima({ entrada: 0.08, salida: 0.45, tam0: 0.7, tam1: 3.5, arrastre: 0.25, giro: 0.2 }, viento),
          },
      {
        capa: null,
        adelante: 0,
        // Esfera de visibilidad centrada a media altura de la columna.
        radio: granja ? 40 : 10,
        horario: 'siempre',
        centro: new THREE.Vector3(x, y, z),
      },
    );
    brilloAplicado = -1;
    return e.id;
  }

  function anadirAmbiente(x: number, z: number, tipo: TipoAmbiente): number {
    const y = alturaSuelo(x, z);
    const centro = new THREE.Vector3(x, y, z);
    let e: Entrada;
    if (tipo === 'hojas') {
      e = registrar(
        {
          lote: 'normal',
          efecto: 'hojas',
          forma: caja({ mx: 8, mz: 8, y0: 3, y1: 8, vy: -0.9, dispersion: 0.2 }),
          vida: [VIDA.hojas * 0.8, VIDA.hojas * 1.2],
          tam: [0.16, 0.26],
          color: [0.55, 0.5, 0.2, 1],
          color2: [0.72, 0.42, 0.16, 1],
          tesela: TESELA.hoja,
          rotacion: [0, Math.PI * 2],
          comportamiento: new VidaClima({ entrada: 0.08, salida: 0.12, vaiven: 0.9, frecVaiven: 1.6, arrastre: 0.3, giro: 2.2 }, viento),
        },
        { capa: null, adelante: 0, radio: 12, horario: 'siempre', centro },
      );
    } else if (tipo === 'polen') {
      e = registrar(
        {
          lote: 'aditivo',
          efecto: 'polen',
          forma: caja({ mx: 8, mz: 8, y0: 0.4, y1: 4, vy: 0.05, dispersion: 0.15 }),
          vida: [VIDA.polen * 0.7, VIDA.polen * 1.3],
          tam: [0.05, 0.08],
          color: [0.55, 0.5, 0.32, 1],
          tesela: TESELA.mancha,
          comportamiento: new VidaClima({ entrada: 0.25, salida: 0.3, vaiven: 0.25, frecVaiven: 0.8, arrastre: 0.2 }, viento),
        },
        { capa: null, adelante: 0, radio: 10, horario: 'dia', centro },
      );
    } else {
      e = registrar(
        {
          lote: 'aditivo',
          efecto: 'luciernagas',
          forma: caja({ mx: 8, mz: 8, y0: 0.3, y1: 2.6, dispersion: 0.2 }, false),
          vida: [VIDA.luciernagas * 0.7, VIDA.luciernagas * 1.3],
          tam: [0.2, 0.3],
          color: [0.75, 1, 0.3, 1],
          tesela: TESELA.mancha,
          comportamiento: new VidaClima({ entrada: 0.2, salida: 0.25, parpadeo: 2.6, vaiven: 0.5, frecVaiven: 1.1 }),
        },
        { capa: null, adelante: 0, radio: 10, horario: 'noche', centro },
      );
    }
    brilloAplicado = -1;
    return e.id;
  }

  function quitar(id: number): void {
    const i = entradas.findIndex((e) => e.id === id && e.capa === null);
    if (i < 0) return;
    const e = entradas[i]!;
    entradas.splice(i, 1);
    e.sistema.dispose();
  }

  function contarLlamadas(): number {
    let n = 0;
    for (const b of renderizador.batches) {
      const g = b.geometry as THREE.InstancedBufferGeometry;
      if (b.visible && g.instanceCount > 0) n++;
    }
    return n;
  }

  const modulo: ModuloClima = {
    id: 'clima',
    renderizador,
    get estado() {
      return estado;
    },

    init(s: Services) {
      reloj = s.clock;
      if (opciones.semilla === undefined) semilla = s.rng.estado;
      quitarEscuchas.push(
        bus.on('climaCambiado', (p) => {
          if (!esClima(p.clima)) return;
          if (p.clima === estado.clima && Math.abs(p.intensidad - estado.intensidad) < 1e-3) return;
          aplicar({ clima: p.clima, intensidad: p.intensidad }, false, false);
        }),
        bus.on('regionCambiada', (p) => {
          const g = grupoDeRegion(p.region, p.bioma);
          if (g === grupo) return;
          grupo = g;
          pendienteDecidir = true;
          decidir();
        }),
        bus.on('horaCambiada', () => decidir()),
      );
    },

    update(dt: number) {
      decidir();
      fundido.avanzar(dt);
      const objetivo = vientoDe(estado);
      const k = Math.min(1, dt * 0.5);
      viento.x += (objetivo.x - viento.x) * k;
      viento.z += (objetivo.z - viento.z) * k;
    },

    render(dt: number) {
      const camara = obtenerCamara();
      posCam.setFromMatrixPosition(camara.matrixWorld);
      camara.getWorldDirection(dirCam);
      dirCam.y = 0;
      if (dirCam.lengthSq() < 1e-6) dirCam.set(0, 0, -1);
      dirCam.normalize();
      proyeccion.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse);
      frustum.setFromProjectionMatrix(proyeccion);

      const salto = Number.isNaN(ultimaCam.x) || posCam.distanceToSquared(ultimaCam) > SALTO_CAMARA * SALTO_CAMARA;
      ultimaCam.copy(posCam);

      const hora = horaActual();
      const noche = nocheDe(hora);
      actualizarBrillo(hora);

      // Presupuesto: lo fijo y cercano se respeta; el clima de cámara se recorta si hiciera falta.
      let demandaCamara = 0;
      let demandaFija = 0;
      for (const e of entradas) {
        if (e.capa) demandaCamara += demandaDe(e, noche);
        else if (!e.pausado) demandaFija += demandaDe(e, noche);
      }
      const factor = factorPresupuesto(demandaCamara, demandaFija, calidad.nivel);

      for (const e of entradas) {
        const em = e.sistema.emitter;
        if (e.capa) {
          const n = demandaDe(e, noche) * factor;
          e.tasa.value = tasaPara(e.efecto, n);
          em.position.set(posCam.x + dirCam.x * e.adelante, posCam.y, posCam.z + dirCam.z * e.adelante);
          if (e.caja) {
            e.caja.huecoX = -dirCam.x * e.adelante;
            e.caja.huecoZ = -dirCam.z * e.adelante;
          }
          em.updateMatrixWorld(true);
          const activo = n > 0.5 || e.sistema.particleNum > 0;
          if (activo && (salto || prellenarTodo) && n > 0.5) prellenar(e);
          ponerPausa(e, !activo);
          em.visible = activo;
        } else {
          const lejos = e.centro.distanceTo(posCam) > DISTANCIA_PAUSA;
          ponerPausa(e, lejos);
          e.tasa.value = tasaPara(e.efecto, demandaDe(e, noche));
          esfera.center.copy(e.centro);
          esfera.center.y += e.efecto === 'granja' ? 28 : 3;
          esfera.radius = e.radio;
          em.visible = !lejos && e.sistema.particleNum > 0 && frustum.intersectsSphere(esfera);
        }
      }
      prellenarTodo = false;
      renderizador.update(dt);
    },

    dispose() {
      for (const q of quitarEscuchas) q();
      quitarEscuchas.length = 0;
      for (const e of entradas) e.sistema.dispose();
      entradas.length = 0;
      for (const b of renderizador.batches) b.dispose();
      escena.remove(renderizador);
      atlas.dispose();
      texGota.dispose();
      matGotas.dispose();
      matNormal.dispose();
      matAditivo.dispose();
    },

    forzar(clima: Clima | null, intensidad = 1) {
      if (clima === null) {
        forzado = false;
        pendienteDecidir = true;
        decidir();
        return;
      }
      forzado = true;
      aplicar({ clima, intensidad }, false, true);
    },

    anadirHumo,
    anadirAmbiente,
    quitar,

    fijarHora(h: number | null) {
      horaFija = h;
    },

    estadisticas(): EstadisticasClima {
      let particulas = 0;
      let pausados = 0;
      for (const e of entradas) {
        if (e.sistema.emitter.visible) particulas += e.sistema.particleNum;
        if (e.pausado && e.capa === null) pausados++;
      }
      return {
        clima: estado.clima,
        intensidad: estado.intensidad,
        particulas,
        llamadas: contarLlamadas(),
        sistemas: entradas.length,
        pausados,
        capas: { ...fundido.actual },
      };
    },
  };
  return modulo;
}

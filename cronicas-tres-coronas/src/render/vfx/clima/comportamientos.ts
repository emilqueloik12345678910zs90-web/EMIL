// Piezas propias para three.quarks: una forma de emisión en caja (los emisores de serie emiten por el borde o en
// radial) y un comportamiento único y barato que hace fundido de entrada/salida, crecimiento, parpadeo y vaivén
// con viento. Ninguno asigna memoria por partícula ni por fotograma (los de serie como `Noise` sí lo hacen).
import type { Behavior, EmissionState, EmitterShape, IParticleSystem, Particle, ShapeJSON } from 'three.quarks';

/** Viento compartido (m/s); lo actualiza el módulo y lo leen todos los comportamientos. */
export interface Viento {
  x: number;
  z: number;
}

export interface OpcionesCaja {
  /** Medio ancho en X y medio fondo en Z (m). */
  mx: number;
  mz: number;
  /** Altura de salida (m, local al emisor): de `y0` a `y1`. */
  y0: number;
  y1: number;
  /** Velocidad inicial (m/s) que se multiplica por la `startSpeed` de la partícula (0,8–1,2 típico). */
  vx: number;
  vy: number;
  vz: number;
  /** Desorden lateral (m/s) al nacer. */
  dispersion: number;
}

/**
 * Emite en un volumen de caja con una velocidad dada. Sumando el viento al nacer (`viento`), la lluvia cae
 * inclinada sin coste por fotograma.
 */
export class CajaEmisor implements EmitterShape {
  type = 'caja-clima';
  /** Hueco cilíndrico (local al emisor) donde no nace nada: evita gotas enormes pegadas a la cámara. */
  huecoX = 0;
  huecoZ = 0;
  huecoR = 0;
  constructor(
    readonly o: OpcionesCaja,
    private readonly viento: Viento | null = null,
    /** Cuánto empuja el viento al nacer (1 = la partícula ya lleva la velocidad del viento). */
    private readonly factorViento = 1,
  ) {}

  initialize(p: Particle, _e: EmissionState): void {
    const o = this.o;
    let x = 0;
    let z = 0;
    for (let intento = 0; intento < 4; intento++) {
      x = (Math.random() * 2 - 1) * o.mx;
      z = (Math.random() * 2 - 1) * o.mz;
      const dx = x - this.huecoX;
      const dz = z - this.huecoZ;
      if (dx * dx + dz * dz >= this.huecoR * this.huecoR) break;
    }
    p.position.set(x, o.y0 + Math.random() * (o.y1 - o.y0), z);
    const s = p.startSpeed;
    const wx = this.viento ? this.viento.x * this.factorViento : 0;
    const wz = this.viento ? this.viento.z * this.factorViento : 0;
    p.velocity.set(
      o.vx * s + wx + (Math.random() * 2 - 1) * o.dispersion,
      o.vy * s,
      o.vz * s + wz + (Math.random() * 2 - 1) * o.dispersion,
    );
  }

  update(_s: IParticleSystem, _dt: number): void {}

  toJSON(): ShapeJSON {
    return { type: this.type };
  }

  clone(): EmitterShape {
    return new CajaEmisor({ ...this.o }, this.viento, this.factorViento);
  }
}

export interface OpcionesVida {
  /** Fracción de la vida para aparecer y para apagarse. */
  entrada: number;
  salida: number;
  /** Tamaño al nacer y al morir (× tamaño inicial). */
  tam0: number;
  tam1: number;
  /** Parpadeo (luciérnagas, brasas): 0 = nada; frecuencia en rad/s. */
  parpadeo: number;
  /** Vaivén lateral (m/s) y su frecuencia (rad/s): copos y hojas. */
  vaiven: number;
  frecVaiven: number;
  /** Cuánto arrastra el viento (0–1): la velocidad horizontal tiende a la del viento. */
  arrastre: number;
  /** Giro (rad/s) de la tarjeta; se usa el signo de la semilla para alternar sentido. */
  giro: number;
  /** Aceleración vertical (m/s²): + sube (humo caliente), − cae. */
  empuje: number;
}

const POR_DEFECTO: OpcionesVida = {
  entrada: 0.1,
  salida: 0.25,
  tam0: 1,
  tam1: 1,
  parpadeo: 0,
  vaiven: 0,
  frecVaiven: 1,
  arrastre: 0,
  giro: 0,
  empuje: 0,
};

function suave(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/**
 * Comportamiento único de las partículas del clima. Toma el color de nacimiento (`startColor`) como base y lo
 * modula por vida; la «semilla» de cada partícula es su `startSpeed` (por eso las formas la dan en un intervalo).
 */
export class VidaClima implements Behavior {
  type = 'VidaClima';
  readonly o: OpcionesVida;

  constructor(
    o: Partial<OpcionesVida>,
    private readonly viento: Viento | null = null,
  ) {
    this.o = { ...POR_DEFECTO, ...o };
  }

  initialize(p: Particle, _s: IParticleSystem): void {
    p.color.copy(p.startColor);
    p.color.w = 0;
  }

  update(p: Particle, dt: number): void {
    const o = this.o;
    const t = p.age / p.life;
    let a = suave(t / Math.max(1e-3, o.entrada)) * suave((1 - t) / Math.max(1e-3, o.salida));
    const semilla = p.startSpeed * 17.31;
    if (o.parpadeo > 0) {
      const b = 0.5 + 0.5 * Math.sin(p.age * o.parpadeo + semilla * 5);
      a *= b * b;
    }
    p.color.x = p.startColor.x;
    p.color.y = p.startColor.y;
    p.color.z = p.startColor.z;
    p.color.w = p.startColor.w * a;
    const k = o.tam0 + (o.tam1 - o.tam0) * t;
    p.size.x = p.startSize.x * k;
    p.size.y = p.startSize.y * k;
    p.size.z = p.startSize.z * k;
    if (o.arrastre > 0 && this.viento) {
      const f = Math.min(1, o.arrastre * dt);
      p.velocity.x += (this.viento.x - p.velocity.x) * f;
      p.velocity.z += (this.viento.z - p.velocity.z) * f;
    }
    if (o.vaiven > 0) {
      // Derivada de un seno: la posición oscila sin acumular deriva.
      const w = o.frecVaiven * (0.7 + 0.6 * (semilla % 1));
      p.velocity.x += Math.cos(p.age * w + semilla) * o.vaiven * w * dt;
      p.velocity.z += Math.sin(p.age * w * 0.8 + semilla * 1.7) * o.vaiven * w * dt;
    }
    if (o.empuje !== 0) p.velocity.y += o.empuje * dt;
    if (o.giro !== 0 && typeof p.rotation === 'number') {
      p.rotation += o.giro * dt * (semilla % 2 < 1 ? 1 : -1);
    }
  }

  frameUpdate(_dt: number): void {}

  toJSON(): unknown {
    return { type: this.type };
  }

  clone(): Behavior {
    return new VidaClima({ ...this.o }, this.viento);
  }

  reset(): void {}
}

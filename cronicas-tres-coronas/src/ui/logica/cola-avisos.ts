// Cola de avisos flotantes («¡Nivel 3!», «Armas cortas 12»): se muestran de uno en uno, cada uno `duracion` s.
// Lógica pura (sin DOM).

export type TipoAviso = 'nivel' | 'habilidad' | 'info';

export interface Aviso {
  texto: string;
  tipo: TipoAviso;
  /** Línea secundaria opcional («+1 punto de atributo»). */
  detalle?: string;
}

export class ColaAvisos {
  private readonly cola: Aviso[] = [];
  private actualAviso: Aviso | null = null;
  private restante = 0;

  constructor(
    /** Segundos que se ve cada aviso. */
    readonly duracion: number,
    /** Máximo en espera; si se pasa, se descartan los más viejos de tipo menos importante. */
    readonly maximo = 6,
  ) {}

  get actual(): Aviso | null {
    return this.actualAviso;
  }

  get enEspera(): number {
    return this.cola.length;
  }

  /** Fracción [0,1] de vida que le queda al aviso actual (para animar la salida). */
  get progreso(): number {
    return this.actualAviso ? 1 - this.restante / this.duracion : 0;
  }

  encolar(a: Aviso): void {
    // Si ya espera un aviso de la misma habilidad, se sustituye por el rango nuevo (no repetir «Espadas 11, 12»).
    if (a.tipo === 'habilidad') {
      const nombre = a.texto.replace(/\s+\d+$/, '');
      const i = this.cola.findIndex((x) => x.tipo === 'habilidad' && x.texto.replace(/\s+\d+$/, '') === nombre);
      if (i >= 0) {
        this.cola[i] = a;
        return;
      }
    }
    // Subir de nivel tiene prioridad: se cuela delante de los avisos de habilidad.
    if (a.tipo === 'nivel') {
      const i = this.cola.findIndex((x) => x.tipo !== 'nivel');
      if (i >= 0) this.cola.splice(i, 0, a);
      else this.cola.push(a);
    } else {
      this.cola.push(a);
    }
    while (this.cola.length > this.maximo) {
      const i = this.cola.findIndex((x) => x.tipo !== 'nivel');
      this.cola.splice(i >= 0 ? i : 0, 1);
    }
  }

  /**
   * Avanza el tiempo. Devuelve el aviso que acaba de empezar a verse (para pintarlo) o null si no cambió.
   * Cuando el actual caduca y no hay más, `actual` pasa a null.
   */
  paso(dt: number): Aviso | null {
    if (this.actualAviso) {
      this.restante -= dt;
      if (this.restante > 0) return null;
      this.actualAviso = null;
    }
    const sig = this.cola.shift();
    if (!sig) return null;
    this.actualAviso = sig;
    this.restante = this.duracion;
    return sig;
  }

  vaciar(): void {
    this.cola.length = 0;
    this.actualAviso = null;
    this.restante = 0;
  }
}

// Pool de tamaño fijo, sin DOM ni Three.js (se prueba en node).
// Los objetos se crean todos al principio; si el pool se llena, se recicla el más viejo: NUNCA crece.

export class PoolFijo<T> {
  readonly items: readonly T[];
  private readonly activos: boolean[];
  private readonly nacimiento: number[];
  private contador = 0;
  private nActivos = 0;

  constructor(
    readonly capacidad: number,
    crear: (indice: number) => T,
  ) {
    const items: T[] = [];
    for (let i = 0; i < capacidad; i++) items.push(crear(i));
    this.items = items;
    this.activos = new Array<boolean>(capacidad).fill(false);
    this.nacimiento = new Array<number>(capacidad).fill(0);
  }

  /** Cuántos hay en uso. */
  get enUso(): number {
    return this.nActivos;
  }

  /**
   * Devuelve el índice de un hueco libre (o del más viejo, reciclado) y lo marca activo.
   * `limite` permite usar solo parte de la capacidad (calidad baja).
   */
  adquirir(limite = this.capacidad): number {
    const tope = Math.min(limite, this.capacidad);
    let libre = -1;
    let viejo = 0;
    let nacViejo = Infinity;
    for (let i = 0; i < tope; i++) {
      if (!this.activos[i]) {
        libre = i;
        break;
      }
      const n = this.nacimiento[i] ?? 0;
      if (n < nacViejo) {
        nacViejo = n;
        viejo = i;
      }
    }
    const i = libre >= 0 ? libre : viejo;
    if (!this.activos[i]) this.nActivos++;
    this.activos[i] = true;
    this.nacimiento[i] = ++this.contador;
    return i;
  }

  liberar(i: number): void {
    if (i < 0 || i >= this.capacidad || !this.activos[i]) return;
    this.activos[i] = false;
    this.nActivos--;
  }

  activo(i: number): boolean {
    return this.activos[i] === true;
  }

  /** Libera todo lo que esté por encima de `limite` (al bajar la calidad). */
  recortar(limite: number): void {
    for (let i = limite; i < this.capacidad; i++) this.liberar(i);
  }

  liberarTodo(): void {
    for (let i = 0; i < this.capacidad; i++) this.liberar(i);
  }
}

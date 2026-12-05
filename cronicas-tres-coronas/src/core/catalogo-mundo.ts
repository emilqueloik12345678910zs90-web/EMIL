// Catálogo compartido de modelos del mundo (entrega 2). Es el contrato entre las tuberías de recursos
// (`tools/mundo-*.ts`, que fabrican los .glb) y quien los coloca (`src/world/pueblos/`, `src/world/terreno/`).
//
// Reglas:
// - Cada id sale como `public/assets/mundo/<carpeta>/<archivo>.glb`.
// - Origen del modelo: centro de la planta, a ras de suelo (y = 0). Fachada principal (puerta) mirando a +Z.
// - `planta` = [ancho X, fondo Z] en metros; la tubería escala o monta la pieza para que encaje (±10 %).
// - `alto` = altura total aproximada (para sombras, colisión y cámara).
// - Una malla por material compartido dentro del .glb, con el NOMBRE de material del kit (Plaster, WoodTrim,
//   RoundTiles…), para que `pueblos` agrupe por material en BatchedMesh/InstancedMesh sin romper el mosaico.
// - Ventanas: material emisivo aparte llamado `Ventana` (intensidad 0 de día; la sube `pueblos` de noche).

export type EstiloEdificio = 'castelvar' | 'aldea' | 'norteno' | 'elfico' | 'orco';

export interface ModeloEdificio {
  readonly archivo: string;
  readonly estilo: EstiloEdificio;
  readonly planta: readonly [number, number];
  readonly alto: number;
  /** Se dibuja con InstancedMesh (casas repetidas) o fusionado una sola vez (edificios con nombre). */
  readonly instanciado: boolean;
}

/** Casas y edificios. Carpeta `public/assets/mundo/edificios/`. */
export const EDIFICIOS = {
  // Castelvar: 6 variantes para las 48 casas (01_CASTELVAR.md).
  'casa-estrecha': { archivo: 'casa-estrecha', estilo: 'castelvar', planta: [6, 8], alto: 9, instanciado: true },
  'casa-ancha': { archivo: 'casa-ancha', estilo: 'castelvar', planta: [10, 8], alto: 9.5, instanciado: true },
  'casa-soportal': { archivo: 'casa-soportal', estilo: 'castelvar', planta: [8, 10], alto: 9.5, instanciado: true },
  'casa-tienda': { archivo: 'casa-tienda', estilo: 'castelvar', planta: [8, 8], alto: 9, instanciado: true },
  'casa-esquina': { archivo: 'casa-esquina', estilo: 'castelvar', planta: [9, 9], alto: 10, instanciado: true },
  'casa-noble': { archivo: 'casa-noble', estilo: 'castelvar', planta: [12, 10], alto: 14, instanciado: true },
  // Robledo y aldeas del Valle: 3 variantes de una planta.
  'casa-aldea-teja': { archivo: 'casa-aldea-teja', estilo: 'aldea', planta: [7, 6], alto: 6, instanciado: true },
  'casa-aldea-paja': { archivo: 'casa-aldea-paja', estilo: 'aldea', planta: [7, 6], alto: 6, instanciado: true },
  'casa-aldea-larga': { archivo: 'casa-aldea-larga', estilo: 'aldea', planta: [10, 6], alto: 6.5, instanciado: true },
  // Versiones básicas de otros estilos.
  'casa-nortena': { archivo: 'casa-nortena', estilo: 'norteno', planta: [8, 10], alto: 7, instanciado: true },
  'casa-elfica': { archivo: 'casa-elfica', estilo: 'elfico', planta: [8, 8], alto: 9, instanciado: true },
  'tienda-orca': { archivo: 'tienda-orca', estilo: 'orco', planta: [7, 7], alto: 5, instanciado: true },
  // Edificios con nombre de Castelvar.
  palacio: { archivo: 'palacio', estilo: 'castelvar', planta: [44, 30], alto: 26, instanciado: false },
  'grifo-dorado': { archivo: 'grifo-dorado', estilo: 'castelvar', planta: [14, 12], alto: 11, instanciado: false },
  botica: { archivo: 'botica', estilo: 'castelvar', planta: [9, 8], alto: 9, instanciado: false },
  templo: { archivo: 'templo', estilo: 'castelvar', planta: [18, 30], alto: 22, instanciado: false },
  forja: { archivo: 'forja', estilo: 'castelvar', planta: [12, 10], alto: 8, instanciado: false },
  cuartel: { archivo: 'cuartel', estilo: 'castelvar', planta: [22, 14], alto: 10, instanciado: false },
  'casa-consejo': { archivo: 'casa-consejo', estilo: 'castelvar', planta: [16, 12], alto: 13, instanciado: false },
  orfanato: { archivo: 'orfanato', estilo: 'castelvar', planta: [14, 10], alto: 9, instanciado: false },
  establos: { archivo: 'establos', estilo: 'castelvar', planta: [20, 10], alto: 6, instanciado: false },
  'rosa-vientos': { archivo: 'rosa-vientos', estilo: 'castelvar', planta: [12, 12], alto: 12, instanciado: false },
  // Robledo.
  'jabali-tuerto': { archivo: 'jabali-tuerto', estilo: 'aldea', planta: [12, 10], alto: 8, instanciado: false },
  'casa-alcaldesa': { archivo: 'casa-alcaldesa', estilo: 'aldea', planta: [10, 8], alto: 8, instanciado: false },
  molino: { archivo: 'molino', estilo: 'aldea', planta: [8, 8], alto: 10, instanciado: false },
  'granja-ferran': { archivo: 'granja-ferran', estilo: 'aldea', planta: [14, 10], alto: 6, instanciado: false },
  capilla: { archivo: 'capilla', estilo: 'aldea', planta: [8, 12], alto: 10, instanciado: false },
} as const satisfies Record<string, ModeloEdificio>;
export type IdEdificio = keyof typeof EDIFICIOS;

/**
 * Piezas de muralla generadas por código con texturas del kit. Carpeta `public/assets/mundo/muralla/`.
 * `tramo` mide 1 m de largo a lo largo de +X para estirarse por escala (las texturas en coordenadas de mundo
 * no dependen de la escala: la tubería usa UV en metros y `pueblos` corrige repetición si hace falta).
 */
export const MURALLA = {
  tramo: { archivo: 'tramo', largo: 1, alto: 8, grueso: 3 },
  torre: { archivo: 'torre', diametro: 8, alto: 12 },
  puerta: { archivo: 'puerta', ancho: 12, alto: 11, fondo: 6, hueco: [4, 5] },
} as const;

/** Objetos sueltos (Fantasy Props + Medieval Village + generados). Carpeta `public/assets/mundo/objetos/`. */
export const OBJETOS = [
  'fuente', // fuente de la plaza de Castelvar, 8 m de diámetro, con la estatua de Santa Lumen
  'pozo',
  'puesto-mercado',
  'barril',
  'caja',
  'saco',
  'carro',
  'banco',
  'farol', // con material `Ventana` para la luz de noche
  'antorcha',
  'estandarte-castelvar',
  'yunque',
  'valla', // 2 m de largo
  'muro-piedra-seca', // 2 m de largo
  'hito', // hito de camino cada 100 m
  'cartel', // poste con 1–3 tablillas
  'puente-madera', // 6 m de largo, 3 de ancho
  'embarcadero', // 8 × 3 m
  'tablon-anuncios',
  'rueda-molino', // aparte para girarla
  'ruinas-arco',
  'ruinas-muro',
  'tumba',
  'hoguera',
] as const;
export type IdObjeto = (typeof OBJETOS)[number];

/** Vegetación y rocas (Stylized Nature MegaKit). Carpeta `public/assets/mundo/naturaleza/`. */
export interface EspecieNaturaleza {
  readonly archivo: string;
  /** Variantes dentro del .glb (nodos hijo `v0`, `v1`…). */
  readonly variantes: number;
  /** Altura típica (m) para escala y LOD. */
  readonly alto: number;
  /** Lleva LOD bajo (nodo `<v>_lod`) e impostor (nodo `impostor`, un plano en cruz). */
  readonly lod: boolean;
  /** Radio de colisión del tronco (m); 0 = sin colisión. */
  readonly tronco: number;
}

export const NATURALEZA = {
  roble: { archivo: 'roble', variantes: 5, alto: 11, lod: true, tronco: 0.45 },
  'roble-grande': { archivo: 'roble-grande', variantes: 1, alto: 22, lod: true, tronco: 1.4 }, // plaza de Robledo
  pino: { archivo: 'pino', variantes: 5, alto: 14, lod: true, tronco: 0.4 },
  'pino-nevado': { archivo: 'pino-nevado', variantes: 3, alto: 13, lod: true, tronco: 0.4 },
  retorcido: { archivo: 'retorcido', variantes: 5, alto: 9, lod: true, tronco: 0.4 },
  'arbol-palido': { archivo: 'arbol-palido', variantes: 3, alto: 24, lod: true, tronco: 1.1 }, // Sylvaren, corteza clara
  seco: { archivo: 'seco', variantes: 5, alto: 8, lod: true, tronco: 0.35 }, // Marca de Ceniza
  arbusto: { archivo: 'arbusto', variantes: 2, alto: 1.4, lod: true, tronco: 0 },
  helecho: { archivo: 'helecho', variantes: 1, alto: 0.9, lod: false, tronco: 0 },
  flores: { archivo: 'flores', variantes: 4, alto: 0.5, lod: false, tronco: 0 },
  hierba: { archivo: 'hierba', variantes: 4, alto: 0.6, lod: false, tronco: 0 },
  setas: { archivo: 'setas', variantes: 2, alto: 0.3, lod: false, tronco: 0 },
  roca: { archivo: 'roca', variantes: 3, alto: 2, lod: true, tronco: 1 },
  'roca-grande': { archivo: 'roca-grande', variantes: 2, alto: 6, lod: true, tronco: 3 },
  piedras: { archivo: 'piedras', variantes: 4, alto: 0.3, lod: false, tronco: 0 },
  junco: { archivo: 'junco', variantes: 2, alto: 1.6, lod: false, tronco: 0 }, // orillas del lago y río
} as const satisfies Record<string, EspecieNaturaleza>;
export type IdEspecie = keyof typeof NATURALEZA;

/** Texturas de suelo (AmbientCG, pasadas a la paleta). Carpeta `public/assets/mundo/suelo/<id>_{color,normal}.webp`. */
export const SUELOS = ['hierba', 'tierra', 'camino', 'adoquin', 'roca', 'nieve', 'ceniza', 'arena', 'musgo'] as const;
export type IdSuelo = (typeof SUELOS)[number];

export const RUTA_MUNDO = 'assets/mundo';

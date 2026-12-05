// Contrato de actores (modelos KayKit y heroicos de Quaternius, animados). Lo implementa src/actors/; lo usan
// combate, IA y héroe.
import type * as THREE from 'three';
import type { IdHeroico } from '../content/personajes-heroicos';

/** Modelos KayKit de `npm run assets` (public/assets/personajes/<id>.glb). */
export type IdKayKit =
  | 'caballero'
  | 'barbaro'
  | 'maga'
  | 'picaro'
  | 'encapuchado'
  | 'esqueleto-guerrero'
  | 'esqueleto-picaro'
  | 'esqueleto-mago'
  | 'esqueleto-esbirro';

/** Cualquier modelo: KayKit o heroico (`npm run assets:heroes`, public/assets/personajes/heroes/<id>.glb). */
export type IdModelo = IdKayKit | IdHeroico;

/** Estados de animación de alto nivel. El animador elige el clip concreto según el estilo de arma. */
export type EstadoAnim =
  | 'reposo'
  | 'andar'
  | 'correr'
  | 'atacar'
  | 'habilidad'
  | 'disparar'
  | 'esquivar'
  | 'bloquear'
  | 'golpeado'
  | 'morir'
  | 'pocion'
  | 'despertar'
  | 'burla'
  | 'celebrar';

/** Estilo de combate: decide qué clips de ataque y reposo se usan. */
export type EstiloArma = '1H' | '2H' | 'doble' | 'magia' | 'ballesta' | 'escudo';

export type Direccion = 'adelante' | 'atras' | 'izquierda' | 'derecha';

export interface OpcionesAnim {
  /** Índice del golpe dentro del combo (0, 1, 2…). */
  indice?: number;
  /** Multiplicador de velocidad de reproducción. */
  velocidad?: number;
  direccion?: Direccion;
  /** Duración del fundido de entrada (s). Por defecto ~0,12. */
  fundido?: number;
  /** (Opcional, añadido por actores) Fuerza un clip concreto por nombre (p. ej. 'Spellcast_Raise'). */
  clip?: string;
}

export interface Animador {
  /**
   * Cambia de estado. Los estados de una vez (atacar, esquivar, golpeado, morir…) se reproducen una sola vez y
   * se quedan en el último fotograma; los de bucle (reposo, andar, correr, bloquear) repiten.
   * Devuelve la duración real del clip en segundos, ya aplicada la velocidad.
   */
  reproducir(estado: EstadoAnim, opciones?: OpcionesAnim): number;
  /**
   * Mezcla de locomoción: 0 = quieto, 1 = andar, 2 = correr (interpola pesos, sin saltos).
   * Estando ya en locomoción solo ajusta pesos (no reinicia clips): se puede llamar cada fotograma.
   * Desde un estado de una vez (atacar, golpeado, esquivar…) vuelve a la locomoción con fundido ~0,15 s y
   * `estado` pasa a 'reposo'/'andar'/'correr' según v. Excepciones: 'morir' (se queda muerto) y 'bloquear'
   * (bucle que se sale con `reproducir('reposo')` u otro estado).
   * `reproducir('reposo'|'andar'|'correr')` equivale a esto; `reproducir` de un bucle que ya suena no lo reinicia.
   */
  locomocion(velocidadNormalizada: number): void;
  /**
   * (Añadido por petición de integración) Cambia la velocidad de reproducción del clip en marcha sin reiniciarlo
   * (en locomoción, la de la mezcla). `progreso` sigue siendo correcto: se mide sobre el tiempo del clip.
   */
  velocidad(v: number): void;
  readonly estado: EstadoAnim;
  /** Fracción 0–1 del clip actual (para ventanas de golpe). */
  readonly progreso: number;
  /** true si el clip actual (de una vez) ha terminado. */
  readonly terminado: boolean;
  /** Avanza la animación. Llamar en render con el dt del fotograma. */
  update(dt: number): void;
  /** Frecuencia reducida a distancia: 1 = cada fotograma, 2 = uno de cada dos… */
  intervalo: number;
}

export interface ModeloActor {
  /** Raíz del modelo; se coloca en el mundo con position/rotation.y. Mira hacia +Z del modelo → se corrige dentro. */
  readonly raiz: THREE.Object3D;
  readonly animador: Animador;
  readonly estilo: EstiloArma;
  /** Huesos útiles: manos (para armas y estela), cabeza (números de daño), pecho (impactos). */
  hueso(nombre: 'handslot.r' | 'handslot.l' | 'head' | 'chest'): THREE.Object3D | undefined;
  /** Punta del arma de la mano derecha en coordenadas de mundo (para la estela). Escribe en `destino`. */
  puntaArma(destino: THREE.Vector3): THREE.Vector3;
  /** Brillo de aviso (0 = nada, 1 = máximo) para la preparación de ataque de los enemigos, o al recibir golpe. */
  brillo(intensidad: number, color?: number): void;
  /** (Entrega 1b) Malla simplificada a distancia: true = LOD (~4.000 triángulos). Sin efecto en KayKit. */
  nivelDetalle(lejos: boolean): void;
  /** Muestra u oculta las sombras del modelo (calidad baja / lejos). */
  sombras(activar: boolean): void;
  dispose(): void;
}

export interface OpcionesModelo {
  /**
   * Nombres de los nodos de arma/accesorio que se dejan visibles (el resto de armas del modelo se ocultan).
   * En modelos heroicos: armas de `armas-heroicas.glb` que se cuelgan (escudos, libros y *_Offhand a la izquierda).
   */
  equipo?: string[];
  /** Armas extra de `armas-esqueleto.glb` a colgar en las manos. */
  armaDerecha?: string | null;
  armaIzquierda?: string | null;
  estilo: EstiloArma;
  /** (Opcional, añadido por actores) Clip de `habilidad` (ver HABILIDAD_POR_CLASE en src/actors/clips.ts). */
  clipHabilidad?: string;
}

export interface CargadorPersonajes {
  /** Descarga modelos y animaciones (una vez). Llama a `progreso` con 0–1. */
  precargar(ids: IdModelo[], progreso?: (f: number) => void): Promise<void>;
  /** Clona un modelo ya precargado (SkeletonUtils.clone) con su propio animador. */
  crear(id: IdModelo, opciones: OpcionesModelo): ModeloActor;
}

/** Algo que se puede fijar como objetivo y golpear (enemigos). */
export interface Objetivo {
  readonly id: string;
  readonly posicion: THREE.Vector3;
  readonly vivo: boolean;
  /** Altura del centro del cuerpo sobre `posicion` (para encuadrar y para los números de daño). */
  readonly altura: number;
}

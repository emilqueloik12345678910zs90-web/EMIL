// Bus de eventos tipado. Ningún sistema conoce a otro: se hablan por aquí.
// Para añadir un evento: decláralo en EventMap y documéntalo en ENGINE_CONTRACT.md.

import type { AttributeId } from '../content/types';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface EventMap {
  // Mundo y tiempo
  horaCambiada: { hora: number; dia: number };
  jugadorMovido: { x: number; z: number };
  zonaEntrada: { zona: string; tipo: 'asentamiento' | 'mazmorra' | 'region' | 'campamento' };
  /** Streaming del mundo abierto (entrega 2). */
  celdaCargada: { i: number; j: number; nivel: 'detalle' | 'lejos' };
  celdaLiberada: { i: number; j: number };
  /** El jugador cruza a otra región o bioma (luz y clima se ajustan). */
  regionCambiada: { region: string; bioma: string };
  climaCambiado: { clima: string; intensidad: number };
  // NPC
  npcLlego: { npc: string; lugar: string };
  npcHablo: { npc: string; texto: string };
  hablarCon: { npc: string };
  // Combate
  jugadorCerca: { enemigo: string; distancia: number };
  ataque: { atacante: string; objetivo: string; dano: number; critico: boolean };
  habilidadUsada: { quien: string; habilidad: string };
  danoRecibido: { objetivo: string; dano: number; vidaRestante: number };
  /** `jefeDe` = id de la mazmorra si el muerto es su jefe. */
  enemigoMuerto: { id: string; tipo: string; etiqueta: string; posicion: Vec2; jefeDe?: string };
  nivelSubido: { nivel: number; puntos: number };
  /** Un golpe tocó a alguien en el mundo 3D (para efectos, sonido, sacudida). `tipo` = resultado de la tirada. */
  golpeConectado: {
    atacante: string;
    objetivo: string;
    dano: number;
    critico: boolean;
    tipo: 'golpe' | 'bloqueo' | 'esquiva';
    posicion: Vec3;
    /** true si el golpeado es el jugador. */
    alJugador: boolean;
  };
  /** Un enemigo empieza a preparar un ataque: hay `tiempo` segundos para esquivar o bloquear. */
  avisoAtaque: { atacante: string; tiempo: number; posicion: Vec3 };
  esquivaIniciada: { quien: string; direccion: 'adelante' | 'atras' | 'izquierda' | 'derecha' };
  /** `id` null = se suelta el objetivo. */
  objetivoFijado: { id: string | null };
  jugadorMuerto: { posicion: Vec3 };
  jugadorReaparecio: { posicion: Vec3 };
  /** Cambian vida, maná o aguante del jugador (la interfaz pinta las barras). */
  recursosJugador: { vida: number; vidaMax: number; mana: number; manaMax: number; aguante: number; aguanteMax: number };
  xpGanada: { cantidad: number; total: number; siguiente: number; motivo: string };
  habilidadMejorada: { habilidad: string; rango: number };
  // Misiones, diálogo y banderas
  dialogoElegido: { npc: string; mision?: string; opcion: number };
  misionAvanzada: { mision: string; etapa: number; terminada: boolean };
  banderaPuesta: { bandera: string };
  tiradaHecha: { atributo: AttributeId; dado: number; total: number; cd: number; exito: boolean };
  // Inventario, comercio y facciones
  botinSoltado: { objetos: string[]; oro: number; posicion: Vec2 };
  comprar: { objeto: string; precio: number; tienda: string };
  objetoObtenido: { objeto: string; cantidad: number };
  crimen: { tipo: 'robo' | 'agresion' | 'asesinato'; zona: string };
  reputacionCambiada: { faccion: string; valor: number; delta: number };
  // Guardado y motor
  partidaGuardada: { ranura: string };
  calidadCambiada: { nivel: QualityLevel };
}

export type QualityLevel = 'low' | 'med' | 'high';
export type EventName = keyof EventMap;
export type Handler<K extends EventName> = (payload: EventMap[K]) => void;

export class EventBus {
  private handlers = new Map<EventName, Set<Handler<never>>>();
  private anyHandlers = new Set<(name: EventName, payload: unknown) => void>();

  on<K extends EventName>(name: K, handler: Handler<K>): () => void {
    let set = this.handlers.get(name);
    if (!set) {
      set = new Set();
      this.handlers.set(name, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(name, handler);
  }

  once<K extends EventName>(name: K, handler: Handler<K>): () => void {
    const off = this.on(name, (p) => {
      off();
      handler(p);
    });
    return off;
  }

  off<K extends EventName>(name: K, handler: Handler<K>): void {
    this.handlers.get(name)?.delete(handler as Handler<never>);
  }

  /** Escucha todos los eventos (guardado, depuración, registro). */
  onAny(handler: (name: EventName, payload: unknown) => void): () => void {
    this.anyHandlers.add(handler);
    return () => this.anyHandlers.delete(handler);
  }

  emit<K extends EventName>(name: K, payload: EventMap[K]): void {
    const set = this.handlers.get(name);
    if (set) {
      // Copia para que un manejador pueda desuscribirse durante el envío.
      for (const h of [...set]) (h as Handler<K>)(payload);
    }
    for (const h of this.anyHandlers) h(name, payload);
  }

  clear(): void {
    this.handlers.clear();
    this.anyHandlers.clear();
  }
}

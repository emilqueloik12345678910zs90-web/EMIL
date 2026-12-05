// Motor de misiones: máquina de etapas (hablar, matar, limpiar, objeto, entregar, ir, decisión).
// Reproduce el comportamiento del prototipo (startQ/advance/complete/dlgOpts/qKill/qItemCheck/dgBossDown).
import { POR_ID, type Etapa, type Mision, type OpcionDecision } from '../content';
import type { EventBus, EventMap } from '../core/events';
import type { Rng } from '../core/rng';
import { aplicarEfectos, darObjeto, quitarObjeto } from './effects';
import { tirada, type ResultadoTirada } from './checks';
import { tieneBandera, tieneObjeto, type Personaje } from './state';
import { entrenarHabilidad } from './progression';

export interface EstadoMision {
  etapa: number;
  progreso: number;
  terminada: boolean;
  /** Índices de opciones de decisión ya falladas en la etapa actual (no se repiten). */
  fallos: number[];
}

export type AccionDialogo =
  | { tipo: 'iniciar'; mision: string; texto: string }
  | { tipo: 'hablar' | 'entregar' | 'decision'; mision: string; texto: string };

export interface OpcionVisible {
  indice: number;
  texto: string;
}

export interface RespuestaDialogo {
  respuesta: string;
  /** Si es una decisión, las opciones que puede elegir el jugador. */
  opciones?: OpcionVisible[];
  tirada?: ResultadoTirada;
  resumen?: string;
}

const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);

export class MotorMisiones {
  readonly estado: Record<string, EstadoMision> = {};
  /** Misiones extra (radiantes) que no están en el contenido fijo. */
  readonly extra = new Map<string, Mision>();
  /** Registro de mensajes («Nueva misión…», «Objetivo…»). */
  readonly registro: string[] = [];

  constructor(
    private readonly p: Personaje,
    private readonly rng: Rng,
    private readonly bus?: EventBus,
  ) {}

  mision(id: string): Mision | undefined {
    return POR_ID.mision.get(id) ?? this.extra.get(id);
  }

  etapaActual(id: string): Etapa | undefined {
    const s = this.estado[id];
    if (!s || s.terminada) return undefined;
    return this.mision(id)?.etapas[s.etapa];
  }

  activas(): string[] {
    return Object.keys(this.estado).filter((id) => !this.estado[id]!.terminada && this.mision(id));
  }

  terminada(id: string): boolean {
    return this.estado[id]?.terminada === true;
  }

  requisitosCumplidos(m: Mision): boolean {
    return !m.requiere || this.terminada(m.requiere);
  }

  iniciar(id: string): boolean {
    const m = this.mision(id);
    if (!m || this.estado[id]) return false;
    this.estado[id] = { etapa: 0, progreso: 0, terminada: false, fallos: [] };
    this.log(`Nueva misión: ${m.nombre}`);
    this.entrarEtapa(id);
    return true;
  }

  /** Lo que el jugador puede decirle a un NPC relacionado con misiones. */
  accionesCon(npc: string): AccionDialogo[] {
    const out: AccionDialogo[] = [];
    for (const id of this.activas()) {
      const e = this.etapaActual(id);
      if (!e || !('npc' in e) || e.npc !== npc) continue;
      if (e.tipo === 'hablar') out.push({ tipo: 'hablar', mision: id, texto: e.opcion });
      if (e.tipo === 'entregar' && tieneObjeto(this.p, e.objeto)) out.push({ tipo: 'entregar', mision: id, texto: e.opcion });
      if (e.tipo === 'decision') out.push({ tipo: 'decision', mision: id, texto: e.opcion });
    }
    for (const m of [...POR_ID.mision.values()]) {
      if (m.inicio?.npc === npc && !this.estado[m.id] && this.requisitosCumplidos(m)) {
        out.push({ tipo: 'iniciar', mision: m.id, texto: m.inicio.opcion });
      }
    }
    return out;
  }

  /** Ejecuta una acción de diálogo devuelta por accionesCon. */
  ejecutar(a: AccionDialogo): RespuestaDialogo {
    const m = this.mision(a.mision);
    if (!m) throw new Error(`Misión desconocida: ${a.mision}`);
    this.bus?.emit('dialogoElegido', { npc: this.npcDe(a), mision: a.mision, opcion: -1 });
    if (a.tipo === 'iniciar') {
      if (!m.inicio) throw new Error(`${m.id} no tiene inicio`);
      const resumen = aplicarEfectos(this.p, m.inicio.efectos, this.bus);
      this.iniciar(m.id);
      return { respuesta: m.inicio.respuesta, resumen };
    }
    const e = this.etapaActual(a.mision);
    if (!e) throw new Error(`${a.mision} no tiene etapa activa`);
    if (e.tipo === 'hablar') {
      const resumen = aplicarEfectos(this.p, e.efectos, this.bus);
      this.avanzar(a.mision);
      return { respuesta: e.respuesta, resumen };
    }
    if (e.tipo === 'entregar') {
      if (!tieneObjeto(this.p, e.objeto)) return { respuesta: 'No tienes lo que te piden.' };
      if (!e.conservar) quitarObjeto(this.p, e.objeto);
      const resumen = aplicarEfectos(this.p, e.efectos, this.bus);
      this.avanzar(a.mision);
      return { respuesta: e.respuesta, resumen };
    }
    if (e.tipo === 'decision') return { respuesta: e.respuesta, opciones: this.opcionesDecision(a.mision) };
    throw new Error(`Acción ${a.tipo} no válida para etapa ${e.tipo}`);
  }

  /** Opciones de la decisión actual que el jugador puede ver. */
  opcionesDecision(id: string): OpcionVisible[] {
    const e = this.etapaActual(id);
    const s = this.estado[id];
    if (!e || e.tipo !== 'decision' || !s) return [];
    return e.opciones
      .map((o, indice) => ({ o, indice }))
      .filter(({ o, indice }) => this.opcionVisible(o) && !s.fallos.includes(indice))
      .map(({ o, indice }) => ({ indice, texto: this.textoOpcion(o) }));
  }

  /** Elige una opción de la decisión actual. */
  elegir(id: string, indice: number): RespuestaDialogo {
    const e = this.etapaActual(id);
    const s = this.estado[id];
    if (!e || e.tipo !== 'decision' || !s) throw new Error(`${id} no está en una decisión`);
    const o = e.opciones[indice];
    if (!o || !this.opcionVisible(o) || s.fallos.includes(indice)) throw new Error(`Opción ${indice} no disponible`);
    this.bus?.emit('dialogoElegido', { npc: e.npc, mision: id, opcion: indice });
    if (o.coste) {
      if (this.p.oro < o.coste) return { respuesta: 'No tienes suficiente oro.' };
      this.p.oro -= o.coste;
    }
    if (o.tirada) {
      const t = tirada(this.p, o.tirada.atributo, o.tirada.cd, this.rng);
      this.bus?.emit('tiradaHecha', { atributo: t.atributo, dado: t.dado, total: t.total, cd: t.cd, exito: t.exito });
      if (t.exito) {
        if (t.atributo === 'car') entrenarHabilidad(this.p, 'elocuencia', 3, this.bus);
        if (t.atributo === 'agi') entrenarHabilidad(this.p, 'sigilo', 3, this.bus);
      }
      const r = t.exito ? o.tirada.exito : o.tirada.fallo;
      const resumen = aplicarEfectos(this.p, r.efectos, this.bus);
      if (t.exito || r.avanzaIgual) {
        if (o.final) this.completar(id);
        else this.avanzar(id, r.siguiente);
      } else {
        s.fallos.push(indice);
      }
      return { respuesta: r.respuesta, tirada: t, resumen };
    }
    const r = o.resultado ?? { respuesta: '' };
    const resumen = aplicarEfectos(this.p, r.efectos, this.bus);
    if (o.final) this.completar(id);
    else this.avanzar(id, r.siguiente);
    return { respuesta: r.respuesta, resumen };
  }

  // ---------- Eventos del mundo ----------

  enemigoMuerto(ev: EventMap['enemigoMuerto']): void {
    for (const id of this.activas()) {
      const e = this.etapaActual(id);
      if (!e) continue;
      if (e.tipo === 'matar') {
        const coincide = e.enemigo ? ev.tipo === e.enemigo : ev.etiqueta === e.etiqueta;
        if (coincide && dist(ev.posicion.x, ev.posicion.z, e.zona.x, e.zona.z) < e.zona.radio + 25) {
          const s = this.estado[id]!;
          s.progreso++;
          if (s.progreso < e.cantidad) this.log(`${this.mision(id)!.nombre}: ${s.progreso}/${e.cantidad}`);
          else {
            aplicarEfectos(this.p, e.efectos, this.bus);
            this.avanzar(id);
          }
        }
      }
      if (ev.jefeDe && 'mazmorra' in e && e.mazmorra === ev.jefeDe) {
        if (e.tipo === 'limpiar') {
          aplicarEfectos(this.p, e.efectos, this.bus);
          this.avanzar(id);
        } else if (e.tipo === 'objeto') {
          darObjeto(this.p, e.objeto, this.bus);
        }
      }
    }
    this.comprobarObjetos();
  }

  /** Avanza las etapas «objeto» cuyo objeto ya se tiene. */
  comprobarObjetos(): void {
    for (const id of this.activas()) {
      const e = this.etapaActual(id);
      if (e?.tipo === 'objeto' && tieneObjeto(this.p, e.objeto)) {
        aplicarEfectos(this.p, e.efectos, this.bus);
        this.avanzar(id);
      }
    }
  }

  jugadorEn(x: number, z: number): void {
    for (const id of this.activas()) {
      const e = this.etapaActual(id);
      if (e?.tipo === 'ir' && dist(x, z, e.zona.x, e.zona.z) < e.zona.radio) this.avanzar(id);
    }
  }

  /** Conecta el motor al bus para que reaccione solo. Devuelve la función para desconectar. */
  conectar(bus: EventBus): () => void {
    const offs = [
      bus.on('enemigoMuerto', (ev) => this.enemigoMuerto(ev)),
      bus.on('jugadorMovido', (ev) => this.jugadorEn(ev.x, ev.z)),
    ];
    return () => offs.forEach((f) => f());
  }

  // ---------- Internos ----------

  avanzar(id: string, a?: number): void {
    const s = this.estado[id];
    const m = this.mision(id);
    if (!s || !m || s.terminada) return;
    s.progreso = 0;
    s.fallos = [];
    s.etapa = a ?? s.etapa + 1;
    if (s.etapa >= m.etapas.length) {
      this.completar(id);
      return;
    }
    this.bus?.emit('misionAvanzada', { mision: id, etapa: s.etapa, terminada: false });
    this.entrarEtapa(id);
  }

  completar(id: string): void {
    const s = this.estado[id];
    const m = this.mision(id);
    if (!s || !m || s.terminada) return;
    s.terminada = true;
    this.log(`Misión completada: ${m.nombre}`);
    const resumen = aplicarEfectos(this.p, m.recompensa, this.bus);
    if (resumen) this.log(resumen);
    if (m.textoFinal) this.log(m.textoFinal);
    this.bus?.emit('misionAvanzada', { mision: id, etapa: s.etapa, terminada: true });
  }

  private entrarEtapa(id: string): void {
    const e = this.etapaActual(id);
    if (!e) return;
    this.log(`Objetivo: ${e.objetivo}`);
    if (e.tipo === 'objeto' && tieneObjeto(this.p, e.objeto)) this.avanzar(id);
  }

  private opcionVisible(o: OpcionDecision): boolean {
    return !o.requiere || tieneBandera(this.p, o.requiere) || tieneObjeto(this.p, o.requiere);
  }

  private textoOpcion(o: OpcionDecision): string {
    let t = o.texto;
    if (o.tirada) t += ` [${POR_ID.atributo.get(o.tirada.atributo)?.nombre ?? o.tirada.atributo} CD ${o.tirada.cd}]`;
    if (o.coste) t += ` [${o.coste} oro]`;
    return t;
  }

  private npcDe(a: AccionDialogo): string {
    const m = this.mision(a.mision);
    if (a.tipo === 'iniciar') return m?.inicio?.npc ?? '';
    const e = this.etapaActual(a.mision);
    return e && 'npc' in e ? e.npc : '';
  }

  private log(t: string): void {
    this.registro.push(t);
    if (this.registro.length > 200) this.registro.shift();
  }
}

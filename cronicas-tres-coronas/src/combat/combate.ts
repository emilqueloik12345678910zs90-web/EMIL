// Módulo de combate: une héroe, enemigos, físicas, efectos y sonido con las reglas puras de src/sim/.
// Decide quién recibe cada golpe (alcance, cono, área), aplica daños y progresión, y avisa por el bus.
import * as THREE from 'three';
import { COMBO, ENEMIGO_IA, IMPACTO, type VarianteEnemigo } from '../content/feel';
import { POR_ID, type ClassId } from '../content';
import type { EventBus, EventMap } from '../core/events';
import type { GameModule, Services } from '../core/modules';
import type { Rng } from '../core/rng';
import type { CargadorPersonajes, Objetivo } from '../actors/types';
import type { Fisica } from '../physics/types';
import type { Efectos } from '../render/vfx/types';
import type { Sfx } from '../audio/types';
import { ataqueEnemigo, danoJugador, type Golpe } from '../sim/combat';
import { golpeAlcanza, golpear, matar, type Percepcion } from '../sim/enemy-ai';
import {
  curacionLuz,
  danoBolaDeFuego,
  danoHabilidad,
  ENTRENAMIENTO,
  HABILIDAD_CLASE,
  habilidadDeAtaque,
  multAtaqueBasico,
  recibirDano,
  revivir,
} from '../sim/fighter';
import { entrenarHabilidad, ganarXp, xpParaSubir } from '../sim/progression';
import { crearPersonaje, type Personaje } from '../sim/state';
import { aguanteMax, manaMax, restaurar, vidaMax } from '../sim/stats';
import type { Entrada } from '../ui/input';
import { crearEnemigo, type Enemigo } from './enemigo';
import { crearHeroe, type Heroe } from './heroe';

/** Lo mínimo que el combate necesita de la cámara. */
export interface CamaraCombate {
  fijar(o: Objetivo | null): void;
  readonly fijado: Objetivo | null;
  sacudir(amplitud: number, duracion: number): void;
}

export interface DepsCombate {
  scene: THREE.Scene;
  entrada: Entrada;
  fisica: Fisica;
  cargador: CargadorPersonajes;
  personaje: Personaje;
  camara: CamaraCombate;
  efectos: Efectos;
  /** Pausa al golpear del bucle principal. */
  pausaGolpe(segundos: number): void;
  /** Punto de aparición del héroe. */
  inicio: { x: number; z: number };
  /** Lo que sigue la cámara: el combate copia aquí la posición del héroe y lee el giro de la cámara. */
  seguible: { readonly visual: THREE.Vector3; yawCamara: number };
  /** Interfaz y sonido (opcionales: el combate funciona sin ellos, p. ej. en pruebas). */
  sfx?: Sfx | null;
  botones?: { habilidad(nombre: string, coste: number, disponible: boolean, enfriamiento0a1: number): void; pociones(n: number): void } | null;
  barras?: { objetivo(nombre: string | null, vida: number, vidaMax: number): void } | null;
}

export interface Combate extends GameModule {
  readonly heroe: Heroe;
  readonly enemigos: readonly Enemigo[];
  /** Posición de un actor por id ('jugador' o un enemigo), para efectos. */
  posicionDe(id: string): THREE.Vector3 | null;
  /** Pasa a la siguiente clase (botón de pruebas «Cambiar héroe»). */
  siguienteClase(): void;
  aparecer(variante: VarianteEnemigo, x: number, z: number, nivel?: number, dormido?: boolean): Enemigo;
  /** Coloca el grupo de prueba de la entrega 1 (cuatro esqueletos) cerca de (x, z). */
  campoDePractica(x: number, z: number): void;
  reaparecer(): void;
  /** Quita todos los enemigos (autotests, cambio de escena). */
  limpiar(): void;
  cambiarClase(clase: ClassId): void;
  /** Se llama cuando el héroe golpea o es golpeado (para autotests y depuración). */
  readonly registro: { golpesDados: number; golpesRecibidos: number; esquivas: number; muertes: number };
}

/** Distancia máxima a la que se buscan blancos para ataques a distancia. */
const ALCANCE_DISTANCIA = 26;
/** Segundos que un enemigo muerto sigue en escena; en el campo de práctica reaparece después. */
const RETIRAR_MUERTO = 6;
const REAPARECER_PRACTICA = 10;

export function crearCombate(d: DepsCombate): Combate {
  const { personaje: p, efectos, camara, entrada } = d;
  let s: Services;
  let bus: EventBus;
  let rng: Rng;
  let heroe: Heroe;
  const enemigos: Enemigo[] = [];
  const pendientesPractica: { variante: VarianteEnemigo; x: number; z: number; t: number }[] = [];
  let contador = 0;
  let muertoAvisado = false;
  let pasos = 0;

  // Vectores de trabajo (cero asignaciones por paso).
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const percepcion: Percepcion = { dx: 0, dz: 0, distancia: 0, jugadorVivo: true, permisoAtacar: false, x: 0, z: 0 };
  const recursos: EventMap['recursosJugador'] = { vida: 0, vidaMax: 0, mana: 0, manaMax: 0, aguante: 0, aguanteMax: 0 };
  const ultimos = { vida: -1, mana: -1, aguante: -1, vidaMax: -1 };
  const cercanos: Enemigo[] = [];
  const posEvento = { x: 0, y: 0, z: 0 };
  const registro = { golpesDados: 0, golpesRecibidos: 0, esquivas: 0, muertes: 0 };

  const distancia2D = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
  const centro = (o: Objetivo, out: THREE.Vector3): THREE.Vector3 => out.copy(o.posicion).setY(o.posicion.y + o.altura);
  const aEvento = (v: THREE.Vector3): { x: number; y: number; z: number } => {
    posEvento.x = v.x;
    posEvento.y = v.y;
    posEvento.z = v.z;
    return posEvento;
  };

  /** Enemigos vivos ordenados por distancia al héroe, dentro de `max` m (escribe en `cercanos`). */
  function vivosCerca(max: number): Enemigo[] {
    cercanos.length = 0;
    for (const e of enemigos) if (e.vivo && distancia2D(e.posicion, heroe.pos) <= max) cercanos.push(e);
    cercanos.sort((a, b) => distancia2D(a.posicion, heroe.pos) - distancia2D(b.posicion, heroe.pos));
    return cercanos;
  }

  /** Blanco preferido: el fijado si está a tiro; si no, el más cercano (dando preferencia a los de delante). */
  function elegirBlanco(max: number): Enemigo | null {
    const f = heroe.fijado;
    if (f?.vivo && distancia2D(f.posicion, heroe.pos) <= max) return f as Enemigo;
    let mejor: Enemigo | null = null;
    let mejorPuntos = Infinity;
    const fx = -Math.sin(heroe.rumbo);
    const fz = -Math.cos(heroe.rumbo);
    for (const e of enemigos) {
      if (!e.vivo) continue;
      const dx = e.posicion.x - heroe.pos.x;
      const dz = e.posicion.z - heroe.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > max) continue;
      const delante = dist > 0 ? (dx * fx + dz * fz) / dist : 1;
      const puntos = dist * (1.6 - delante * 0.6);
      if (puntos < mejorPuntos) {
        mejorPuntos = puntos;
        mejor = e;
      }
    }
    return mejor;
  }

  function sacudidaYPausa(critico: boolean, alJugador: boolean): void {
    const sac = alJugador ? IMPACTO.sacudidaRecibido : critico ? IMPACTO.sacudidaCritico : IMPACTO.sacudidaGolpe;
    camara.sacudir(sac.amplitud, sac.duracion);
    d.pausaGolpe(alJugador ? IMPACTO.pausaRecibido : critico ? IMPACTO.pausaCritico : IMPACTO.pausaGolpe);
  }

  /** El héroe daña a un enemigo. */
  function danarEnemigo(e: Enemigo, g: Golpe, entrena: Parameters<typeof entrenarHabilidad>[1] | null): void {
    if (!e.vivo) return;
    e.vida -= g.dano;
    registro.golpesDados++;
    centro(e, v2);
    bus.emit('golpeConectado', {
      atacante: 'jugador',
      objetivo: e.id,
      dano: g.dano,
      critico: g.critico,
      tipo: 'golpe',
      posicion: aEvento(v2),
      alJugador: false,
    });
    bus.emit('ataque', { atacante: 'jugador', objetivo: e.id, dano: g.dano, critico: g.critico });
    sacudidaYPausa(g.critico, false);
    // Empuje: aleja al enemigo del héroe.
    v1.set(e.posicion.x - heroe.pos.x, 0, e.posicion.z - heroe.pos.z);
    if (v1.lengthSq() > 1e-4 && e.cuerpo.activo) e.cuerpo.mover(v1.normalize().multiplyScalar(IMPACTO.empuje), 1 / 30);
    if (entrena) entrenarHabilidad(p, entrena, ENTRENAMIENTO.golpe, bus);

    if (e.vida <= 0) {
      matar(e.mente);
      e.morir();
      if (heroe.fijado === e) fijar(null);
      bus.emit('enemigoMuerto', {
        id: e.id,
        tipo: e.stats.tipo.id,
        etiqueta: e.stats.tipo.etiqueta,
        posicion: { x: e.posicion.x, z: e.posicion.z },
      });
      ganarXp(p, e.stats.xp, bus);
      bus.emit('xpGanada', { cantidad: e.stats.xp, total: p.xp, siguiente: xpParaSubir(p.nivel), motivo: e.nombre });
      efectos.numero(v2, `+${e.stats.xp} XP`, 'xp');
    } else {
      golpear(e.mente);
      e.reaccionar();
    }
  }

  /** Un enemigo intenta dañar al héroe (cuerpo a cuerpo o proyectil que llega). */
  function atacarAlHeroe(e: Enemigo): void {
    const l = heroe.luchador;
    if (l.accion === 'muerto') return;
    const imp = ataqueEnemigo(p, e.stats, rng, l.invulnerable > 0);
    centro({ posicion: heroe.pos, altura: 1.1, id: 'jugador', vivo: true }, v2);
    bus.emit('golpeConectado', {
      atacante: e.id,
      objetivo: 'jugador',
      dano: imp.dano,
      critico: imp.critico,
      tipo: imp.tipo,
      posicion: aEvento(v2),
      alJugador: true,
    });
    if (imp.tipo === 'esquiva') {
      registro.esquivas++;
      entrenarHabilidad(p, 'defensa', ENTRENAMIENTO.esquivaLimpia, bus);
      return;
    }
    if (imp.tipo === 'bloqueo') {
      entrenarHabilidad(p, 'defensa', ENTRENAMIENTO.bloqueo, bus);
      return;
    }
    registro.golpesRecibidos++;
    sacudidaYPausa(imp.critico, true);
    const muere = recibirDano(l, p, imp.dano);
    bus.emit('danoRecibido', { objetivo: 'jugador', dano: imp.dano, vidaRestante: p.vida });
    if (muere) heroe.modelo.animador.reproducir('morir', { fundido: 0.08 });
    else if (l.accion === 'golpeado') heroe.modelo.animador.reproducir('golpeado', { fundido: 0.05 });
  }

  // ------------------------------------------------------------------------------------------------------------
  // Ataques del héroe

  function origenDisparo(out: THREE.Vector3): THREE.Vector3 {
    return out.set(heroe.pos.x - Math.sin(heroe.rumbo) * 0.5, heroe.pos.y + 1.35, heroe.pos.z - Math.cos(heroe.rumbo) * 0.5);
  }

  function ataqueBasico(): void {
    const clase = POR_ID.clase.get(p.clase);
    d.sfx?.tocar(clase?.aDistancia ? (p.clase === 'mago' ? 'fuego' : 'flecha') : 'tajo', { volumen: clase?.aDistancia ? 0.6 : 1 });
    if (clase?.aDistancia) {
      const blanco = elegirBlanco(ALCANCE_DISTANCIA);
      if (blanco) heroe.encarar(blanco.posicion.x, blanco.posicion.z);
      const desde = origenDisparo(new THREE.Vector3());
      const hasta = blanco
        ? centro(blanco, new THREE.Vector3())
        : desde.clone().add(new THREE.Vector3(-Math.sin(heroe.rumbo) * 18, 0, -Math.cos(heroe.rumbo) * 18));
      efectos.proyectil(desde, hasta, p.clase === 'mago' ? 'magia' : 'flecha', () => {
        if (blanco?.vivo) danarEnemigo(blanco, danoJugador(p, rng, multAtaqueBasico(p)), habilidadDeAtaque(p));
      });
      return;
    }
    // Cuerpo a cuerpo: cono delante del héroe.
    const fx = -Math.sin(heroe.rumbo);
    const fz = -Math.cos(heroe.rumbo);
    const cos = Math.cos(COMBO.angulo);
    for (const e of enemigos) {
      if (!e.vivo) continue;
      const dx = e.posicion.x - heroe.pos.x;
      const dz = e.posicion.z - heroe.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > COMBO.alcance + 0.4) continue;
      if (dist > 0.8 && (dx * fx + dz * fz) / dist < cos) continue;
      danarEnemigo(e, danoJugador(p, rng), 'armasCortas');
    }
  }

  function habilidadDeClase(): void {
    const def = HABILIDAD_CLASE[p.clase];
    const pos = heroe.pos;
    switch (def.forma) {
      case 'circulo': {
        d.sfx?.tocar('tajo', { tono: 0.8 });
        efectos.onda(pos, def.alcance, def.color, 0.45);
        for (const e of vivosCerca(def.alcance + 0.4).slice()) danarEnemigo(e, danoHabilidad(p, rng), def.entrena);
        break;
      }
      case 'proyectilArea': {
        const blanco = elegirBlanco(def.alcance);
        if (blanco) heroe.encarar(blanco.posicion.x, blanco.posicion.z);
        const desde = origenDisparo(new THREE.Vector3());
        const hasta = blanco
          ? centro(blanco, new THREE.Vector3())
          : new THREE.Vector3(pos.x - Math.sin(heroe.rumbo) * 12, pos.y + 0.5, pos.z - Math.cos(heroe.rumbo) * 12);
        d.sfx?.tocar('fuego');
        efectos.proyectil(desde, hasta, 'fuego', () => {
          d.sfx?.tocar('fuego', { tono: 0.6 });
          const suelo = new THREE.Vector3(hasta.x, d.fisica.alturaSuelo(hasta.x, hasta.z), hasta.z);
          efectos.onda(suelo, def.area ?? 3, def.color, 0.5);
          for (const e of enemigos) {
            if (e.vivo && distancia2D(e.posicion, suelo) <= (def.area ?? 3)) danarEnemigo(e, danoBolaDeFuego(p, rng), def.entrena);
          }
        });
        break;
      }
      case 'salto': {
        const blanco = elegirBlanco(def.alcance);
        if (!blanco) {
          // Como en el prototipo: sin enemigo cerca no se gasta nada.
          p.mana = Math.min(manaMax(p), p.mana + (POR_ID.clase.get(p.clase)?.habilidad.coste ?? 0));
          heroe.luchador.enfriamientoHabilidad = 0;
          efectos.numero(v1.copy(pos).setY(pos.y + 2), 'Nadie cerca', 'bloqueo');
          break;
        }
        // Aparece a la espalda del enemigo y le apuñala.
        const a = Math.atan2(heroe.pos.x - blanco.posicion.x, heroe.pos.z - blanco.posicion.z) + Math.PI;
        heroe.teletransportar(blanco.posicion.x + Math.sin(a) * 1.2, blanco.posicion.z + Math.cos(a) * 1.2);
        heroe.encarar(blanco.posicion.x, blanco.posicion.z);
        efectos.onda(heroe.pos, 2, def.color, 0.35);
        d.sfx?.tocar('esquiva');
        danarEnemigo(blanco, danoHabilidad(p, rng), def.entrena);
        break;
      }
      case 'curacion': {
        const cura = Math.min(vidaMax(p) - p.vida, curacionLuz(p));
        p.vida += cura;
        efectos.onda(pos, def.alcance, def.color, 0.6);
        d.sfx?.tocar('curacion');
        efectos.numero(v1.copy(pos).setY(pos.y + 2), `+${Math.round(cura)}`, 'curacion');
        if (cura > 0) entrenarHabilidad(p, 'restauracion', cura * ENTRENAMIENTO.curacionPorPunto, bus);
        break;
      }
      case 'multiDisparo': {
        const blancos = vivosCerca(def.alcance).slice(0, def.objetivos ?? 3);
        if (blancos[0]) heroe.encarar(blancos[0].posicion.x, blancos[0].posicion.z);
        d.sfx?.tocar('flecha');
        for (const b of blancos) {
          const desde = origenDisparo(new THREE.Vector3());
          efectos.proyectil(desde, centro(b, new THREE.Vector3()), 'flecha', () => {
            if (b.vivo) danarEnemigo(b, danoHabilidad(p, rng), def.entrena);
          });
        }
        break;
      }
    }
  }

  function nuevoEnemigo(id: string, variante: VarianteEnemigo, x: number, z: number, nivel: number, dormido: boolean): Enemigo {
    const e = crearEnemigo(id, variante, x, z, nivel, { scene: d.scene, fisica: d.fisica, cargador: d.cargador, rng }, dormido);
    enemigos.push(e);
    return e;
  }

  // ------------------------------------------------------------------------------------------------------------

  function fijar(o: Enemigo | null): void {
    heroe.fijado = o;
    camara.fijar(o);
    efectos.marcarObjetivo(o ? o.posicion : null);
    bus.emit('objetivoFijado', { id: o?.id ?? null });
  }

  function alternarFijado(): void {
    if (heroe.fijado?.vivo) {
      fijar(null);
      return;
    }
    fijar(elegirBlanco(ENEMIGO_IA.vision));
  }

  function emitirRecursos(): void {
    const vida = Math.round(p.vida);
    const mana = Math.round(p.mana);
    const aguante = Math.round(p.aguante);
    const vm = vidaMax(p);
    if (vida === ultimos.vida && mana === ultimos.mana && aguante === ultimos.aguante && vm === ultimos.vidaMax) return;
    ultimos.vida = vida;
    ultimos.mana = mana;
    ultimos.aguante = aguante;
    ultimos.vidaMax = vm;
    recursos.vida = p.vida;
    recursos.vidaMax = vm;
    recursos.mana = p.mana;
    recursos.manaMax = manaMax(p);
    recursos.aguante = p.aguante;
    recursos.aguanteMax = aguanteMax(p);
    bus.emit('recursosJugador', recursos);
  }

  /** Cuántos enemigos están ya preparando o lanzando un ataque. */
  function atacando(): number {
    let n = 0;
    for (const e of enemigos) {
      const st = e.mente.estado;
      if (st === 'preparar' || st === 'atacar') n++;
    }
    return n;
  }

  const combate: Combate = {
    id: 'combat',
    get heroe() {
      return heroe;
    },
    enemigos,
    registro,

    init(serv) {
      s = serv;
      bus = s.bus;
      rng = s.rng;
      heroe = crearHeroe({
        scene: d.scene,
        entrada,
        fisica: d.fisica,
        cargador: d.cargador,
        personaje: p,
        bus,
        x: d.inicio.x,
        z: d.inicio.z,
      });
      heroe.teletransportar(d.inicio.x, d.inicio.z);
      emitirRecursos();
    },

    update(dt) {
      heroe.yawCamara = d.seguible.yawCamara;
      const l = heroe.luchador;
      const accionAntes = l.accion;
      const recorridoAntes = heroe.recorrido;
      const impacto = heroe.update(dt);

      // Al empezar un golpe, el héroe se encara con su blanco (imantación suave).
      if ((l.accion === 'atacar' || l.accion === 'habilidad') && (accionAntes !== l.accion || l.t <= dt)) {
        const blanco = elegirBlanco(POR_ID.clase.get(p.clase)?.aDistancia ? ALCANCE_DISTANCIA : COMBO.radioImantar);
        if (blanco) heroe.encarar(blanco.posicion.x, blanco.posicion.z);
      }
      if (impacto === 'ataque') ataqueBasico();
      else if (impacto === 'habilidad') habilidadDeClase();

      if (entrada.consumir('fijar')) alternarFijado();
      if (heroe.fijado && (!heroe.fijado.vivo || distancia2D(heroe.fijado.posicion, heroe.pos) > ENEMIGO_IA.abandono)) fijar(null);
      if (heroe.fijado) efectos.marcarObjetivo(heroe.fijado.posicion);

      if (heroe.ultimaPocion > 0) {
        d.sfx?.tocar('pocion');
        efectos.numero(v1.copy(heroe.pos).setY(heroe.pos.y + 2), `+${heroe.ultimaPocion}`, 'curacion');
        heroe.ultimaPocion = 0;
      }
      if (heroe.ultimaHabilidad === 'sinMana') efectos.numero(v1.copy(heroe.pos).setY(heroe.pos.y + 2.1), 'Sin maná', 'bloqueo');
      heroe.ultimaHabilidad = null;

      // ---- Enemigos ----
      let libres = ENEMIGO_IA.atacantesSimultaneos - atacando();
      // Los permisos se reparten por cercanía (los más cercanos atacan; los demás rodean).
      const ordenados = vivosCerca(ENEMIGO_IA.abandono + 4);
      const vivoJugador = l.accion !== 'muerto';
      for (const e of enemigos) {
        if (!e.vivo) {
          e.muertoHace += dt;
          continue;
        }
        percepcion.dx = heroe.pos.x - e.posicion.x;
        percepcion.dz = heroe.pos.z - e.posicion.z;
        percepcion.distancia = Math.hypot(percepcion.dx, percepcion.dz);
        percepcion.jugadorVivo = vivoJugador;
        percepcion.x = e.posicion.x;
        percepcion.z = e.posicion.z;
        const yaAtaca = e.mente.estado === 'preparar' || e.mente.estado === 'atacar';
        const turno = ordenados.indexOf(e) < ENEMIGO_IA.atacantesSimultaneos;
        percepcion.permisoAtacar = yaAtaca || (libres > 0 && turno);
        const dec = e.pensar(percepcion, dt);
        if (dec.evento === 'preparar') {
          libres--;
          centro(e, v2);
          bus.emit('avisoAtaque', {
            atacante: e.id,
            tiempo: e.mente.aDistancia ? ENEMIGO_IA.preparacionDistancia : ENEMIGO_IA.preparacion,
            posicion: aEvento(v2),
          });
        } else if (dec.evento === 'impacto') {
          if (vivoJugador && golpeAlcanza(heroe.pos.x - e.posicion.x, heroe.pos.z - e.posicion.z, e.rumbo)) atacarAlHeroe(e);
          else if (l.accion === 'esquivar') {
            // Se apartó a tiempo: cuenta como esquiva limpia.
            registro.esquivas++;
            entrenarHabilidad(p, 'defensa', ENTRENAMIENTO.esquivaLimpia, bus);
            efectos.numero(centro({ posicion: heroe.pos, altura: 1.6, id: 'jugador', vivo: true }, v2), 'Esquiva', 'esquiva');
          }
        } else if (dec.evento === 'disparo') {
          const desde = centro(e, new THREE.Vector3());
          const hasta = new THREE.Vector3(heroe.pos.x, heroe.pos.y + 1.1, heroe.pos.z);
          efectos.proyectil(desde, hasta, 'magia', () => {
            // Acierta si el héroe sigue cerca del punto al que se apuntó.
            if (distancia2D(heroe.pos, hasta) < 1.3) atacarAlHeroe(e);
          });
        }
      }

      // Separación entre enemigos (n pequeño: O(n²) sin problema).
      for (let i = 0; i < enemigos.length; i++) {
        const a = enemigos[i]!;
        if (!a.vivo) continue;
        for (let j = i + 1; j < enemigos.length; j++) {
          const b = enemigos[j]!;
          if (!b.vivo) continue;
          const dx = b.posicion.x - a.posicion.x;
          const dz = b.posicion.z - a.posicion.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.01 && dist < 1.1) {
            const emp = (1.1 - dist) * 0.5;
            v1.set((-dx / dist) * emp, 0, (-dz / dist) * emp);
            a.cuerpo.mover(v1, dt);
            v1.negate();
            b.cuerpo.mover(v1, dt);
          }
        }
        // Ni encima del héroe.
        const hx = a.posicion.x - heroe.pos.x;
        const hz = a.posicion.z - heroe.pos.z;
        const hd = Math.hypot(hx, hz);
        if (hd > 0.01 && hd < 0.9) {
          v1.set((hx / hd) * (0.9 - hd), 0, (hz / hd) * (0.9 - hd));
          a.cuerpo.mover(v1, dt);
        }
      }

      // Retirar muertos; en el campo de práctica vuelven a salir.
      for (let i = enemigos.length - 1; i >= 0; i--) {
        const e = enemigos[i]!;
        if (!e.vivo && e.muertoHace > RETIRAR_MUERTO) {
          enemigos.splice(i, 1);
          if (e.id.startsWith('practica-')) pendientesPractica.push({ variante: e.variante, x: e.mente.casaX, z: e.mente.casaZ, t: 0 });
          e.dispose();
        }
      }
      for (let i = pendientesPractica.length - 1; i >= 0; i--) {
        const pp = pendientesPractica[i]!;
        pp.t += dt;
        if (pp.t > REAPARECER_PRACTICA && distancia2D(v1.set(pp.x, 0, pp.z), heroe.pos) > 12) {
          pendientesPractica.splice(i, 1);
          nuevoEnemigo(`practica-${pp.variante}-${++contador}`, pp.variante, pp.x, pp.z, 1, true);
        }
      }

      // ---- Muerte del héroe ----
      if (l.accion === 'muerto' && !muertoAvisado) {
        muertoAvisado = true;
        registro.muertes++;
        if (heroe.fijado) fijar(null);
        bus.emit('jugadorMuerto', { posicion: aEvento(heroe.pos) });
      }
      // Pasos (cada ~1,6 m andando).
      pasos += heroe.recorrido - recorridoAntes;
      if (pasos > 1.6) {
        pasos = 0;
        d.sfx?.tocar('paso', { volumen: 0.35 });
      }
      emitirRecursos();
    },

    render(dt, alpha) {
      heroe.render(dt, alpha);
      d.seguible.visual.copy(heroe.visual);
      // Interfaz: habilidad, pociones y vida del objetivo fijado (los componentes solo tocan el DOM si cambia algo).
      const hab = POR_ID.clase.get(p.clase)?.habilidad;
      if (hab && d.botones) {
        const l = heroe.luchador;
        d.botones.habilidad(hab.nombre, hab.coste, p.mana >= hab.coste || p.pocionesMana > 0, l.enfriamientoHabilidad / 1.2);
        d.botones.pociones(p.pociones);
      }
      const fij = heroe.fijado as Enemigo | null;
      d.barras?.objetivo(fij ? fij.nombre : null, fij ? Math.max(0, fij.vida) : 0, fij ? fij.stats.vida : 1);
      for (const e of enemigos) {
        // Animación a menor frecuencia lejos del héroe.
        const dist = distancia2D(e.posicion, heroe.pos);
        e.modelo.animador.intervalo = dist > 30 ? 3 : dist > 15 ? 2 : 1;
        // Malla simplificada (LOD) a partir de ~25 m (solo modelos heroicos; en KayKit no hace nada).
        e.modelo.nivelDetalle(dist > 25);
        e.render(dt, alpha);
      }
      // Estela del arma durante la parte activa de un golpe cuerpo a cuerpo.
      const l = heroe.luchador;
      const f = l.duracion > 0 ? l.t / l.duracion : 0;
      const activa = (l.accion === 'atacar' || (l.accion === 'habilidad' && p.clase === 'guerrero')) && f > 0.15 && f < 0.75 && !POR_ID.clase.get(p.clase)?.aDistancia;
      efectos.estela('jugador', activa, activa ? heroe.modelo.puntaArma(v1) : undefined, 0xfff1c8);
    },

    aparecer(variante, x, z, nivel = 1, dormido = true) {
      return nuevoEnemigo(`${variante}-${++contador}`, variante, x, z, nivel, dormido);
    },

    campoDePractica(x, z) {
      const puestos: [VarianteEnemigo, number, number][] = [
        ['guerrero', 0, 0],
        ['esbirro', 2.5, 1.5],
        ['picaro', -2.5, 1.5],
        ['mago', 0, 5],
        ['bandido', -5, 4],
        ['orco', 5, 4],
      ];
      for (const [v, ox, oz] of puestos) nuevoEnemigo(`practica-${v}-${++contador}`, v, x + ox, z + oz, 1, true);
    },

    reaparecer() {
      revivir(heroe.luchador, p);
      heroe.teletransportar(d.inicio.x, d.inicio.z);
      heroe.modelo.animador.locomocion(0);
      muertoAvisado = false;
      bus.emit('jugadorReaparecio', { posicion: aEvento(heroe.pos) });
      emitirRecursos();
    },

    posicionDe(id) {
      if (id === 'jugador') return heroe.pos;
      return enemigos.find((e) => e.id === id)?.posicion ?? null;
    },

    siguienteClase() {
      const orden: ClassId[] = ['guerrero', 'mago', 'picaro', 'clerigo', 'explorador'];
      combate.cambiarClase(orden[(orden.indexOf(p.clase) + 1) % orden.length] ?? 'guerrero');
    },

    limpiar() {
      if (heroe.fijado) fijar(null);
      for (const e of enemigos) e.dispose();
      enemigos.length = 0;
      pendientesPractica.length = 0;
    },

    cambiarClase(clase) {
      const nuevo = crearPersonaje(p.nombre, p.raza, clase, p.origen);
      restaurar(nuevo);
      // Conserva progreso de misión y bolsa; cambian atributos, habilidades y recursos.
      p.clase = nuevo.clase;
      p.atributos = nuevo.atributos;
      p.habilidades = nuevo.habilidades;
      restaurar(p);
      heroe.cambiarModelo(clase);
      ultimos.vida = -1;
      emitirRecursos();
    },

    dispose() {
      for (const e of enemigos) e.dispose();
      enemigos.length = 0;
      heroe.dispose();
    },
  };
  return combate;
}

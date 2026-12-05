import { describe, expect, it } from 'vitest';
import { COMBO, ENEMIGO_IA } from '../../src/content/feel';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { ataqueEnemigo, ESQUIVA, statsEnemigo } from '../../src/sim/combat';
import {
  crearMente,
  golpeAlcanza,
  golpear,
  pensar,
  type DecisionIA,
  type Percepcion,
} from '../../src/sim/enemy-ai';
import {
  avanzarLuchador,
  beberPocion,
  crearLuchador,
  curacionLuz,
  danoHabilidad,
  iniciarAtaque,
  iniciarEsquiva,
  iniciarHabilidad,
  puedeAtacar,
  recibirDano,
  revivir,
  type PasoLuchador,
} from '../../src/sim/fighter';
import { entrenarHabilidad } from '../../src/sim/progression';
import { crearPersonaje, type Personaje } from '../../src/sim/state';
import { aguanteMax, restaurar, vidaMax } from '../../src/sim/stats';

const heroe = (clase: Personaje['clase'] = 'guerrero'): Personaje => {
  const p = crearPersonaje('Prueba', 'humano', clase, 'soldado');
  restaurar(p);
  return p;
};
const paso = (): PasoLuchador => ({ impacto: false, termino: false });

describe('luchador: combo', () => {
  it('cada golpe abre una sola ventana de impacto y el combo encadena 0 → 1 → 2 → 0', () => {
    const p = heroe();
    const l = crearLuchador();
    const out = paso();
    const indices: number[] = [];
    let impactos = 0;
    for (let g = 0; g < 4; g++) {
      expect(puedeAtacar(l)).toBe(true);
      indices.push(iniciarAtaque(l, 0.6));
      // Avanza hasta el final de la ventana de impacto (donde se puede encadenar).
      while (l.t / l.duracion < COMBO.ventanaImpacto[1]) {
        avanzarLuchador(l, p, SIM_DT, out);
        if (out.impacto) impactos++;
      }
    }
    expect(indices).toEqual([0, 1, 2, 0]);
    expect(impactos).toBe(4);
  });

  it('si se tarda en volver a atacar, el combo empieza de cero', () => {
    const p = heroe();
    const l = crearLuchador();
    const out = paso();
    iniciarAtaque(l, 0.5);
    for (let i = 0; i < 60; i++) avanzarLuchador(l, p, SIM_DT, out); // 2 s
    expect(l.accion).toBe('libre');
    expect(iniciarAtaque(l, 0.5)).toBe(0);
  });

  it('no se puede atacar a mitad de un golpe (antes de su ventana)', () => {
    const p = heroe();
    const l = crearLuchador();
    iniciarAtaque(l, 0.6);
    avanzarLuchador(l, p, SIM_DT, paso());
    expect(puedeAtacar(l)).toBe(false);
  });
});

describe('luchador: esquiva y aguante', () => {
  it('esquivar cuesta aguante, da invulnerabilidad y un golpe durante ella no hace daño', () => {
    const p = heroe();
    const l = crearLuchador();
    const antes = p.aguante;
    expect(iniciarEsquiva(l, p)).toBe(true);
    expect(p.aguante).toBeLessThan(antes);
    expect(l.invulnerable).toBeCloseTo(ESQUIVA.invulnerabilidad);
    const e = statsEnemigo('Esqueleto', 3);
    const rng = new Rng(1);
    for (let i = 0; i < 50; i++) expect(ataqueEnemigo(p, e, rng, l.invulnerable > 0).tipo).toBe('esquiva');
  });

  it('sin aguante no se esquiva; el aguante se regenera (22/s) salvo esquivando', () => {
    const p = heroe();
    const l = crearLuchador();
    p.aguante = 5;
    expect(iniciarEsquiva(l, p)).toBe(false);
    const out = paso();
    for (let i = 0; i < 30; i++) avanzarLuchador(l, p, SIM_DT, out);
    expect(p.aguante).toBeCloseTo(Math.min(aguanteMax(p), 5 + 22), 0);
  });

  it('se puede cancelar el final de un ataque con una esquiva, pero no el principio', () => {
    const p = heroe();
    const l = crearLuchador();
    iniciarAtaque(l, 0.6);
    avanzarLuchador(l, p, SIM_DT, paso());
    expect(iniciarEsquiva(l, p)).toBe(false);
    for (let i = 0; i < 10; i++) avanzarLuchador(l, p, SIM_DT, paso());
    expect(iniciarEsquiva(l, p)).toBe(true);
  });
});

describe('luchador: habilidades, poción, daño y muerte', () => {
  it('la habilidad gasta maná y tiene enfriamiento', () => {
    const p = heroe('guerrero');
    const l = crearLuchador();
    const mana = p.mana;
    expect(iniciarHabilidad(l, p, 1)).toBe('ok');
    expect(p.mana).toBe(mana - 3);
    for (let i = 0; i < 31; i++) avanzarLuchador(l, p, SIM_DT, paso());
    expect(iniciarHabilidad(l, p, 1)).toBe('enfriamiento');
    p.mana = 0;
    p.pocionesMana = 0;
    for (let i = 0; i < 30; i++) avanzarLuchador(l, p, SIM_DT, paso());
    expect(iniciarHabilidad(l, p, 1)).toBe('sinMana');
  });

  it('las cinco habilidades de clase hacen algo con cifras del prototipo', () => {
    const rng = new Rng(3);
    for (const c of ['guerrero', 'mago', 'picaro', 'explorador'] as const) {
      expect(danoHabilidad(heroe(c), rng).dano).toBeGreaterThan(0);
    }
    const cl = heroe('clerigo');
    // Base del prototipo, aumentada por los rangos de Restauración con los que empieza el clérigo.
    const base = 8 + cl.atributos.int * 2 + cl.nivel * 2;
    expect(curacionLuz(cl)).toBeGreaterThanOrEqual(base);
    expect(curacionLuz(cl)).toBeLessThan(base * 1.2);
  });

  it('la poción cura (20 + 4·nivel) sin pasar del máximo', () => {
    const p = heroe();
    const l = crearLuchador();
    p.pociones = 2;
    p.vida = vidaMax(p) - 10;
    expect(beberPocion(l, p, 1)).toBe(10);
    expect(p.pociones).toBe(1);
    expect(beberPocion(crearLuchador(), p, 1)).toBe(0); // vida llena
  });

  it('morir y revivir deja al héroe lleno y libre', () => {
    const p = heroe();
    const l = crearLuchador();
    expect(recibirDano(l, p, 9999)).toBe(true);
    expect(l.accion).toBe('muerto');
    revivir(l, p);
    expect(l.accion).toBe('libre');
    expect(p.vida).toBe(vidaMax(p));
  });

  it('golpear entrena Armas cortas y al final sube de rango con aviso por el bus', () => {
    const p = heroe();
    const bus = new EventBus();
    const subidas: number[] = [];
    bus.on('habilidadMejorada', (e) => subidas.push(e.rango));
    const r0 = p.habilidades.armasCortas.rango;
    for (let i = 0; i < 20; i++) entrenarHabilidad(p, 'armasCortas', 1, bus);
    expect(p.habilidades.armasCortas.rango).toBeGreaterThan(r0);
    expect(subidas.length).toBeGreaterThan(0);
  });
});

describe('IA de esqueleto', () => {
  const percibir = (dist: number, permiso = true): Percepcion => ({
    dx: 0,
    dz: -dist,
    distancia: dist,
    jugadorVivo: true,
    permisoAtacar: permiso,
    x: 0,
    z: 0,
  });
  const decision = (): DecisionIA => ({ vx: 0, vz: 0, mirar: 0, evento: 'ninguno' });

  it('despierta al ver al jugador, se acerca, AVISA y solo después golpea', () => {
    const rng = new Rng(5);
    const m = crearMente(0, 0, false, rng);
    const out = decision();
    const eventos: string[] = [];
    let tPreparar = -1;
    let tImpacto = -1;
    let t = 0;
    let dist = ENEMIGO_IA.despertar - 0.5;
    for (let i = 0; i < 300; i++) {
      pensar(m, percibir(dist), SIM_DT, rng, out);
      t += SIM_DT;
      dist = Math.max(1.2, dist + out.vz * SIM_DT); // dz < 0: acercarse es vz < 0
      if (out.evento !== 'ninguno') eventos.push(out.evento);
      if (out.evento === 'preparar' && tPreparar < 0) tPreparar = t;
      if (out.evento === 'impacto' && tImpacto < 0) tImpacto = t;
    }
    expect(eventos.slice(0, 3)).toEqual(['despierta', 'preparar', 'impacto']);
    // El aviso dura lo que dice feel.ts: tiempo para esquivar en el móvil.
    expect(tImpacto - tPreparar).toBeGreaterThanOrEqual(ENEMIGO_IA.preparacion - SIM_DT);
  });

  it('dormido, no despierta ni ataca si el jugador no se acerca', () => {
    const rng = new Rng(4);
    const m = crearMente(0, 0, true, rng);
    const out = decision();
    for (let i = 0; i < 300; i++) {
      pensar(m, percibir(ENEMIGO_IA.despertar + 3), SIM_DT, rng, out);
      expect(out.evento).toBe('ninguno');
    }
    expect(m.estado).toBe('inactivo');
    // …pero si le pegan, despierta.
    golpear(m);
    expect(m.estado).toBe('golpeado');
  });

  it('sin permiso para atacar, rodea en lugar de golpear', () => {
    const rng = new Rng(9);
    const m = crearMente(0, 0, false, rng, false);
    const out = decision();
    const eventos = new Set<string>();
    for (let i = 0; i < 200; i++) {
      pensar(m, percibir(ENEMIGO_IA.radioRodear, false), SIM_DT, rng, out);
      eventos.add(out.evento);
    }
    expect(eventos.has('preparar')).toBe(false);
    expect(m.estado).toBe('rodear');
  });

  it('golpearlo durante la preparación la interrumpe', () => {
    const rng = new Rng(2);
    const m = crearMente(0, 0, false, rng, false);
    m.enfriamiento = 0;
    const out = decision();
    pensar(m, percibir(1.2), SIM_DT, rng, out);
    expect(m.estado).toBe('preparar');
    golpear(m);
    expect(m.estado).toBe('golpeado');
  });

  it('el golpe solo alcanza si el jugador sigue delante y cerca', () => {
    // El enemigo mira a −Z (rumbo 0).
    expect(golpeAlcanza(0, -1.5, 0)).toBe(true);
    expect(golpeAlcanza(0, 1.5, 0)).toBe(false); // detrás
    expect(golpeAlcanza(0, -4, 0)).toBe(false); // lejos (esquivó hacia atrás)
  });
});

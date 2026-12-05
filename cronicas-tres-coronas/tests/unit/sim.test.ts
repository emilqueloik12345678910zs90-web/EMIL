import { describe, expect, it } from 'vitest';
import { NPCS, POR_ID } from '../../src/content';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { ataqueEnemigo, costeEsquiva, danoJugador, statsEnemigo } from '../../src/sim/combat';
import { tirada } from '../../src/sim/checks';
import { aplicarEfectos } from '../../src/sim/effects';
import { entrenarHabilidad, factorHabilidad, gastarPunto, ganarXp, xpParaSubir } from '../../src/sim/progression';
import { rumoresDisponibles } from '../../src/sim/rumors';
import { lugarALaHora } from '../../src/sim/schedule';
import { crearPersonaje } from '../../src/sim/state';
import { aguanteMax, defensa, manaMax, restaurar, vidaMax } from '../../src/sim/stats';

describe('creación y estadísticas', () => {
  it('suma base 2 + raza + clase + origen como el prototipo', () => {
    const p = crearPersonaje('Ana', 'enano', 'guerrero', 'soldado');
    // fue: 2 + 2 (enano) + 3 (guerrero) + 1 (soldado)
    expect(p.atributos).toEqual({ fue: 8, agi: 1, int: 2, car: 1, vit: 7 });
    expect(p.reputacion.castelvar).toBe(10);
    expect(p.reputacion.norhelm).toBe(5);
    expect(p.armaduraNivel).toBe(1);
    expect(p.oro).toBe(25);
    restaurar(p);
    expect(vidaMax(p)).toBe(20 + 7 * 5 + 7);
    expect(p.vida).toBe(vidaMax(p));
    expect(manaMax(p)).toBe(6 + 4 + 2);
    expect(aguanteMax(p)).toBe(60 + 28 + 2);
    expect(defensa(p)).toBe(10 + 0 + 2 + 1);
  });

  it('el nombre vacío pasa a «Viajero»', () => {
    expect(crearPersonaje('  ', 'humano', 'mago', 'erudito').nombre).toBe('Viajero');
  });

  it('la clase da rangos iniciales de habilidad', () => {
    const p = crearPersonaje('X', 'elfo', 'mago', 'erudito');
    expect(p.habilidades.destruccion.rango).toBe(15);
    expect(p.habilidades.arqueria.rango).toBe(5);
  });
});

describe('progresión mixta', () => {
  it('sube de nivel con nivel × 30 de XP y da un punto', () => {
    const bus = new EventBus();
    const niveles: number[] = [];
    bus.on('nivelSubido', (e) => niveles.push(e.nivel));
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    expect(ganarXp(p, 29, bus)).toBe(0);
    expect(ganarXp(p, 1 + 60, bus)).toBe(2); // 30 para 1→2, 60 para 2→3
    expect(p.nivel).toBe(3);
    expect(niveles).toEqual([2, 3]);
    expect(p.puntos).toBe(2);
    expect(xpParaSubir(3)).toBe(90);
    expect(gastarPunto(p, 'fue')).toBe(true);
    expect(p.atributos.fue).toBe(2 + 1 + 3 + 1 + 1);
  });

  it('las habilidades suben con el uso y dan algo de XP de nivel', () => {
    const p = crearPersonaje('X', 'humano', 'explorador', 'nomada');
    const antes = p.habilidades.arqueria.rango;
    let ganados = 0;
    for (let i = 0; i < 200; i++) ganados += entrenarHabilidad(p, 'arqueria', 1);
    expect(p.habilidades.arqueria.rango).toBe(antes + ganados);
    expect(ganados).toBeGreaterThan(5);
    expect(p.nivel > 1 || p.xp > 0).toBe(true);
    expect(factorHabilidad(p, 'arqueria')).toBeCloseTo(1 + (p.habilidades.arqueria.rango - 5) * 0.01);
  });

  it('el atributo asociado acelera el aprendizaje', () => {
    const lento = crearPersonaje('A', 'humano', 'guerrero', 'soldado');
    const rapido = crearPersonaje('B', 'humano', 'guerrero', 'soldado');
    rapido.atributos.car = 20;
    for (let i = 0; i < 50; i++) {
      entrenarHabilidad(lento, 'elocuencia', 1);
      entrenarHabilidad(rapido, 'elocuencia', 1);
    }
    expect(rapido.habilidades.elocuencia.rango).toBeGreaterThan(lento.habilidades.elocuencia.rango);
  });

  it('las habilidades no pasan de 100', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    entrenarHabilidad(p, 'defensa', 1e7);
    expect(p.habilidades.defensa.rango).toBe(100);
  });
});

describe('combate', () => {
  it('estadísticas de enemigo con las fórmulas del prototipo', () => {
    const lobo = statsEnemigo('Lobo', 1);
    expect(lobo).toMatchObject({ vida: Math.round(26 * 0.7), ataque: 4, dano: 5, xp: Math.round(7 * 0.7), oro: Math.round(7 * 0.7) });
    const garra = statsEnemigo('Garra el Bandido', 1);
    expect(garra.vida).toBe(Math.round(26 * 2.6 * 1.4));
    expect(garra.ataque).toBe(2 + 2 + 1 + 2);
  });

  it('el daño del jugador es determinista con semilla y crece con la habilidad', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    const a = danoJugador(p, new Rng(1));
    const b = danoJugador(p, new Rng(1));
    expect(a).toEqual(b);
    p.habilidades.armasCortas.rango = 100;
    const c = danoJugador(p, new Rng(1));
    expect(c.dano).toBeGreaterThan(a.dano);
  });

  it('esquivar da invulnerabilidad total', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    const e = statsEnemigo('Oso', 3);
    for (let i = 0; i < 50; i++) expect(ataqueEnemigo(p, e, new Rng(i), true).tipo).toBe('esquiva');
  });

  it('sin esquivar, a veces bloquea y a veces recibe golpe', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    const e = statsEnemigo('Bandido', 2);
    const rng = new Rng(3);
    const tipos = new Set(Array.from({ length: 200 }, () => ataqueEnemigo(p, e, rng, false).tipo));
    expect(tipos).toEqual(new Set(['bloqueo', 'golpe']));
  });

  it('la esquiva cuesta menos aguante con más rango de defensa', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    const antes = costeEsquiva(p);
    p.habilidades.defensa.rango = 100;
    expect(costeEsquiva(p)).toBeLessThan(antes);
    expect(costeEsquiva(p)).toBeGreaterThanOrEqual(12);
  });
});

describe('tiradas, efectos, horarios y rumores', () => {
  it('tirada d20 + atributo contra CD', () => {
    const p = crearPersonaje('X', 'mediano', 'picaro', 'ladron');
    const t = tirada(p, 'car', 13, new Rng(9));
    expect(t.total).toBe(t.dado + p.atributos.car);
    expect(t.exito).toBe(t.total >= 13);
  });

  it('aplica efectos con límites de reputación y oro', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    aplicarEfectos(p, { reputacion: { norhelm: 500 }, oro: -1000, banderas: ['a', 'b'], dar: 'amuleto', unirse: 'lobo', equipo: 4 });
    expect(p.reputacion.norhelm).toBe(100);
    expect(p.oro).toBe(0);
    expect(p.banderas).toMatchObject({ a: true, b: true });
    expect(p.inventario).toEqual(['amuleto']);
    expect(p.gremios).toEqual(['lobo']);
    expect(p.armaNivel).toBe(4);
  });

  it('horarios explícitos y derivados', () => {
    const morvan = POR_ID.npc.get('morvan')!;
    expect(lugarALaHora(morvan, 10)).toBe('palacio');
    expect(lugarALaHora(morvan, 21.5)).toBe('plaza');
    const durgan = POR_ID.npc.get('durgan')!; // herrero sin horario
    expect(lugarALaHora(durgan, 9)).toBe('forja');
    expect(lugarALaHora(durgan, 20)).toBe('taberna');
    expect(lugarALaHora(durgan, 2)).toBe('home');
    expect(lugarALaHora(POR_ID.npc.get('odo')!, 12)).toBe('ruta');
    for (const n of NPCS) for (let h = 0; h < 24; h++) expect(lugarALaHora(n, h)).toBeTruthy();
  });

  it('rumores reactivos a banderas y reino', () => {
    const p = crearPersonaje('X', 'humano', 'guerrero', 'soldado');
    const brena = POR_ID.npc.get('brena')!; // Castelvar
    const bjarn = POR_ID.npc.get('bjarn')!; // Norhelm
    const textos = (n: typeof brena) => rumoresDisponibles(p, n).map((r) => r.texto);
    expect(textos(brena).some((t) => t.includes('banda de Garra asalta'))).toBe(true);
    expect(textos(brena).some((t) => t.includes('Duque Morvan dobló'))).toBe(true);
    expect(textos(bjarn).some((t) => t.includes('Duque Morvan dobló'))).toBe(false);
    p.banderas.garra = true;
    expect(textos(brena).some((t) => t.includes('banda de Garra asalta'))).toBe(false);
    expect(textos(brena).some((t) => t.includes('acabó con Garra'))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { MISIONES } from '../../src/content';
import { jugarMision, partida, resolverEtapa } from './helpers';

const opcion = (texto: string) => (e: { opciones: { texto: string }[] }, visibles: number[]) => {
  const i = e.opciones.findIndex((o) => o.texto.startsWith(texto));
  if (!visibles.includes(i)) throw new Error(`Opción «${texto}» no visible`);
  return i;
};

describe('Acto I — La Ceniza Despierta', () => {
  it('se juega entero por la prueba del troll y termina entregando el fragmento a Isolde', () => {
    const m = partida();
    m.p.atributos.car = -50; // la persuasión a Bjarn fallará
    jugarMision(m, 'main1', (e, v) => {
      if (e.npc === 'bjarn') return opcion('Aceptar su prueba')(e, v);
      return opcion('Entregárselo a la reina Isolde')(e, v);
    });
    const b = m.p.banderas;
    expect(b.acto1 && b.garra && b.amuleto && b.fragmento && b.acto1b && b.fr_isolde).toBe(true);
    expect(m.p.inventario).not.toContain('fragmento');
    expect(m.p.reputacion.castelvar).toBeGreaterThanOrEqual(30); // +10 soldado +20 Isolde
    expect(m.p.reputacion.norhelm).toBe(10); // matar a Colmillo Blanco
    expect(m.motor.registro.at(-1)).toContain('Fin del Acto I');
  });

  it('persuadir a Bjarn salta la prueba del troll', () => {
    const m = partida();
    m.p.atributos.car = 50;
    jugarMision(m, 'main1', (e, v) => (e.npc === 'bjarn' ? 0 : opcion('Quedártelo')(e, v)));
    expect(m.p.reputacion.norhelm).toBe(0);
    expect(m.p.banderas.fr_propio).toBe(true);
  });

  it('un fallo de persuasión retira esa opción y deja la otra', () => {
    const m = partida();
    m.p.atributos.car = -50;
    m.motor.iniciar('main1');
    for (let i = 0; i < 4; i++) resolverEtapa(m, 'main1');
    resolverEtapa(m, 'main1', () => 0); // persuadir y fallar
    expect(m.motor.estado.main1!.etapa).toBe(4);
    expect(m.motor.opcionesDecision('main1').map((o) => o.indice)).toEqual([1]);
  });

  it('final de Morvan: da oro y mancha el honor', () => {
    const m = partida();
    m.p.atributos.car = 50;
    const oro0 = m.p.oro;
    jugarMision(m, 'main1', (e, v) => (e.npc === 'bjarn' ? 0 : opcion('Entregárselo al Duque')(e, v)));
    expect(m.p.banderas.fr_morvan).toBe(true);
    expect(m.p.honor).toBe(-2);
    expect(m.p.oro).toBe(oro0 + 200 + 150);
  });

  it('final oculto: con las cartas del Duque se puede acusar a Morvan', () => {
    const m = partida();
    m.p.atributos.car = 50;
    jugarMision(m, 'som1');
    jugarMision(m, 'som2'); // persuade a Aldo
    expect(m.p.banderas.libro_morvan).toBe(true);
    jugarMision(m, 'main1', (e, v) => (e.npc === 'bjarn' ? 0 : opcion('Acusar a Morvan')(e, v)));
    expect(m.p.banderas.morvan_expuesto).toBe(true);
  });

  it('sin las cartas, la opción de acusar no aparece', () => {
    const m = partida();
    m.p.atributos.car = 50;
    m.motor.iniciar('main1');
    for (let i = 0; i < 6; i++) resolverEtapa(m, 'main1', (e, v) => (e.npc === 'bjarn' ? 0 : v[0]!));
    const textos = m.motor.opcionesDecision('main1').map((o) => o.texto);
    expect(textos.some((t) => t.startsWith('Acusar'))).toBe(false);
    expect(textos).toHaveLength(3);
  });
});

describe('misiones de facción y personales', () => {
  const noPrincipales = MISIONES.filter((m) => m.tipo !== 'principal');

  it.each(noPrincipales.map((m) => m.id))('%s se puede completar', (id) => {
    const m = partida();
    m.p.atributos.car = 50;
    m.p.atributos.agi = 50;
    const q = MISIONES.find((x) => x.id === id)!;
    if (q.requiere) jugarMision(m, q.requiere);
    jugarMision(m, id);
    expect(m.motor.terminada(id)).toBe(true);
  });

  it('las misiones con requisito no se ofrecen antes de tiempo', () => {
    const m = partida();
    expect(m.motor.accionesCon('hilde').map((a) => a.mision)).toEqual(['lobo1']);
    jugarMision(m, 'lobo1');
    expect(m.p.gremios).toContain('lobo');
    expect(m.motor.accionesCon('hilde').map((a) => a.mision)).toEqual(['lobo2']);
  });

  it('las muertes fuera de la zona no cuentan', () => {
    const m = partida();
    jugarMision(m, 'lobo1', undefined, 0 + 30);
    const m2 = partida();
    m2.motor.iniciar('hijo');
    m2.bus.emit('enemigoMuerto', { id: 'x', tipo: 'Lobo', etiqueta: 'lobo', posicion: { x: -300, z: -300 } });
    expect(m2.motor.estado.hijo!.progreso).toBe(0);
  });

  it('el soborno sin oro suficiente no avanza', () => {
    const m = partida();
    jugarMision(m, 'som1');
    const a = m.motor.accionesCon('varo').find((x) => x.mision === 'som2')!;
    m.motor.ejecutar(a);
    m.p.oro = 10;
    resolverEtapa(m, 'som2', () => 1);
    expect(m.motor.estado.som2!.etapa).toBe(0);
  });

  it('la Hermandad Sombría cobra un 20 % más', () => {
    const m = partida();
    jugarMision(m, 'som1');
    const oro = m.p.oro;
    m.motor.iniciar('mina1');
    jugarMision(m, 'mina1');
    expect(m.p.oro - oro).toBe(Math.round(70 * 1.2));
  });
});

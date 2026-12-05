import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { FixedLoop, MAX_STEPS, SIM_DT } from '../../src/core/loop';
import { ModuleRegistry, type Services } from '../../src/core/modules';
import { parseParams } from '../../src/core/params';
import { QualityManager } from '../../src/core/quality';
import { Rng, semillaDeTexto } from '../../src/core/rng';
import { GameClock } from '../../src/core/time';

describe('bus de eventos', () => {
  it('entrega, desuscribe y once', () => {
    const bus = new EventBus();
    const f = vi.fn();
    const off = bus.on('banderaPuesta', f);
    bus.emit('banderaPuesta', { bandera: 'garra' });
    off();
    bus.emit('banderaPuesta', { bandera: 'x' });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith({ bandera: 'garra' });
    const g = vi.fn();
    bus.once('nivelSubido', g);
    bus.emit('nivelSubido', { nivel: 2, puntos: 1 });
    bus.emit('nivelSubido', { nivel: 3, puntos: 2 });
    expect(g).toHaveBeenCalledTimes(1);
  });

  it('onAny ve todos los eventos y un manejador puede quitarse durante el envío', () => {
    const bus = new EventBus();
    const vistos: string[] = [];
    bus.onAny((n) => vistos.push(n));
    const off = bus.on('jugadorMovido', () => off());
    const h = vi.fn();
    bus.on('jugadorMovido', h);
    bus.emit('jugadorMovido', { x: 1, z: 2 });
    bus.emit('jugadorMovido', { x: 1, z: 2 });
    expect(h).toHaveBeenCalledTimes(2);
    expect(vistos).toEqual(['jugadorMovido', 'jugadorMovido']);
  });
});

describe('bucle de paso fijo', () => {
  it('da los pasos de simulación que corresponden al tiempo', () => {
    const step = vi.fn();
    const render = vi.fn();
    const loop = new FixedLoop({ step, render });
    loop.tick(0);
    loop.tick(1000); // 1 s = 30 pasos, pero el tope es MAX_STEPS
    expect(step).toHaveBeenCalledTimes(MAX_STEPS);
    expect(loop.droppedTime).toBeGreaterThan(0);
    step.mockClear();
    for (let t = 1000; t <= 2000; t += 1000 / 60) loop.tick(t);
    expect(step.mock.calls.length).toBeGreaterThanOrEqual(29);
    expect(step.mock.calls.length).toBeLessThanOrEqual(31);
    expect(step.mock.calls[0]![0]).toBe(SIM_DT);
  });

  it('alpha queda en [0,1)', () => {
    const alphas: number[] = [];
    const loop = new FixedLoop({ step: () => {}, render: (_d, a) => alphas.push(a) });
    for (let t = 0; t < 500; t += 7) loop.tick(t);
    expect(alphas.every((a) => a >= 0 && a < 1)).toBe(true);
  });
});

describe('reloj de juego', () => {
  it('avanza, emite horaCambiada y salta a una hora', () => {
    const bus = new EventBus();
    const horas: number[] = [];
    bus.on('horaCambiada', (e) => horas.push(e.hora));
    const c = new GameClock(bus, { horaInicial: 8, minutosRealesPorDia: 24 }); // 1 hora = 60 s
    c.update(60);
    expect(Math.round(c.hora * 1000) / 1000).toBe(9);
    expect(horas).toEqual([9]);
    c.setHora(6); // ya pasó → mañana
    expect(c.dia).toBe(2);
    expect(Math.floor(c.hora)).toBe(6);
    expect(c.texto()).toBe('Día 2 · 06:00');
    c.avanzar(20);
    expect(c.dia).toBe(3);
  });
});

describe('rng', () => {
  it('es determinista y los dados quedan en rango', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const xs = Array.from({ length: 100 }, () => a.dado(20));
    expect(xs).toEqual(Array.from({ length: 100 }, () => b.dado(20)));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(20);
    expect(new Set(xs).size).toBeGreaterThan(10);
    expect(semillaDeTexto('castelvar')).toBe(semillaDeTexto('castelvar'));
    expect(semillaDeTexto('castelvar')).not.toBe(semillaDeTexto('norhelm'));
  });
});

describe('módulos y parámetros', () => {
  it('respeta ?systems= salvo los esenciales y libera en orden inverso', async () => {
    const orden: string[] = [];
    const mk = (id: string, esencial = false) => ({
      id,
      esencial,
      init: () => void orden.push(`init:${id}`),
      update: () => void orden.push(`upd:${id}`),
      dispose: () => void orden.push(`fin:${id}`),
    });
    const reg = new ModuleRegistry(parseParams('?systems=world').systems);
    reg.register(mk('core', true)).register(mk('world')).register(mk('ui'));
    const bus = new EventBus();
    await reg.initAll({ bus, clock: new GameClock(bus), rng: new Rng(1) } satisfies Services);
    reg.update(SIM_DT);
    reg.disposeAll();
    expect(orden).toEqual(['init:core', 'init:world', 'upd:core', 'upd:world', 'fin:world', 'fin:core']);
    expect(() => reg.register(mk('ui'))).toThrow();
  });

  it('lee la URL', () => {
    const p = parseParams('?q=low&demo=1&seed=99');
    expect(p).toMatchObject({ quality: 'low', demo: true, seed: 99, systems: null });
    expect(parseParams('?q=ultra').quality).toBeNull();
  });
});

describe('calidad', () => {
  it('baja un escalón tras 3 s lentos y sube tras 8 s holgados', () => {
    const q = new QualityManager(new EventBus(), 'med');
    expect(q.pixelRatio(3)).toBe(1.5);
    let cambio = false;
    for (let i = 0; i < 20 * 4; i++) cambio = q.muestra(1 / 20) || cambio; // 4 s a 20 fps
    expect(cambio).toBe(true);
    expect(q.escala).toBe(0.9);
    for (let i = 0; i < 60 * 9; i++) q.muestra(1 / 60);
    expect(q.escala).toBe(1);
  });

  it('cambiar de nivel emite calidadCambiada', () => {
    const bus = new EventBus();
    const f = vi.fn();
    bus.on('calidadCambiada', f);
    const q = new QualityManager(bus, 'med');
    q.setNivel('low');
    expect(f).toHaveBeenCalledWith({ nivel: 'low' });
    expect(q.ajustes.bloom).toBe(false);
  });
});

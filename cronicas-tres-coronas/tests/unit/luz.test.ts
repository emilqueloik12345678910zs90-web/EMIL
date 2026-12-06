// Tabla de luz (src/content/luz.ts): cubre las 24 h, interpola sin saltos, valores en rango, regiones y clima.
import { describe, expect, it } from 'vitest';
import {
  AJUSTES_REGION,
  AJUSTE_NEUTRO,
  FACTORES_CLIMA,
  FACTOR_DESPEJADO,
  TABLA_LUZ,
  ajusteDeRegion,
  calcularLuz,
  crearEstadoLuz,
  factorDeClima,
  hexARgb,
  luzBase,
  mezclarAjuste,
  mezclarClima,
  tramoDe,
  type EstadoLuz,
  type Rgb,
} from '../../src/content/luz';

const COLORES = ['sol', 'cieloHorizonte', 'cieloCenit', 'ambienteCielo', 'ambienteSuelo', 'niebla'] as const;
const NUMEROS = ['intensidadSol', 'elevacionSol', 'luna', 'intensidadAmbiente', 'densidadNiebla', 'relleno', 'borde', 'brilloPico', 'disco'] as const;

const lum = (c: Rgb): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const sat = (c: Rgb): number => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
const luz = (h: number, region = 'valle', clima = 'despejado', k = 1): EstadoLuz =>
  calcularLuz(h, ajusteDeRegion(region), factorDeClima(clima), k, crearEstadoLuz());

/** Mayor diferencia entre dos estados (colores y números normalizados). */
function distancia(a: EstadoLuz, b: EstadoLuz): number {
  let d = 0;
  for (const k of COLORES) d = Math.max(d, Math.abs(a[k].r - b[k].r), Math.abs(a[k].g - b[k].g), Math.abs(a[k].b - b[k].b));
  for (const k of NUMEROS) d = Math.max(d, Math.abs(a[k] - b[k]) / (k === 'elevacionSol' ? 90 : k === 'relleno' ? 6 : 3));
  return d;
}

describe('tabla de luz', () => {
  it('está ordenada y cubre las 24 h con las cuatro fases de la Biblia', () => {
    for (let i = 1; i < TABLA_LUZ.length; i++) expect(TABLA_LUZ[i]!.hora).toBeGreaterThan(TABLA_LUZ[i - 1]!.hora);
    expect(TABLA_LUZ[0]!.hora).toBe(0);
    expect(TABLA_LUZ.at(-1)!.hora).toBeLessThan(24);
    expect(new Set(TABLA_LUZ.map((c) => c.fase))).toEqual(new Set(['noche', 'amanecer', 'dia', 'atardecer']));
    for (let h = 0; h < 24; h += 0.25) {
      const { a, b, t } = tramoDe(h);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(TABLA_LUZ.length);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(1);
    }
  });

  it('usa los colores exactos de la Biblia en cada fase', () => {
    const e = crearEstadoLuz();
    const hex = (h: number): Rgb => hexARgb(h, { r: 0, g: 0, b: 0 });
    luzBase(12.5, e);
    expect(e.cieloHorizonte).toEqual(hex(0xcfe3f2));
    expect(e.cieloCenit).toEqual(hex(0x4e86c2));
    expect(e.sol).toEqual(hex(0xfff1d6));
    luzBase(19, e);
    expect(e.sol).toEqual(hex(0xffc46b));
    expect(e.cieloHorizonte).toEqual(hex(0xf4a15a));
    luzBase(7.25, e);
    expect(e.sol).toEqual(hex(0xffb07a));
    expect(e.cieloCenit).toEqual(hex(0x7fa3c8));
    luzBase(23, e);
    expect(e.sol).toEqual(hex(0x9db4d9));
    expect(e.cieloHorizonte).toEqual(hex(0x1c2440));
    expect(e.cieloCenit).toEqual(hex(0x070a14));
  });

  it('interpola sin saltos, también al pasar de 23:59 a 00:00', () => {
    const paso = 1 / 60; // un minuto de juego
    let previo = luz(0);
    let peor = 0;
    for (let h = paso; h <= 24 + 1e-9; h += paso) {
      const actual = luz(h);
      peor = Math.max(peor, distancia(previo, actual));
      previo = actual;
    }
    // Un minuto de juego nunca cambia más de un 2 % de un color o número.
    expect(peor).toBeLessThan(0.02);
    expect(distancia(luz(0), luz(24))).toBeLessThan(1e-9);
    expect(distancia(luz(23.999), luz(0))).toBeLessThan(0.01);
  });

  it('da valores en rango a cualquier hora, región y clima', () => {
    for (const region of Object.keys(AJUSTES_REGION))
      for (const clima of Object.keys(FACTORES_CLIMA))
        for (let h = 0; h < 24; h += 0.5) {
          const e = luz(h, region, clima);
          for (const k of COLORES)
            for (const v of [e[k].r, e[k].g, e[k].b]) {
              expect(v).toBeGreaterThanOrEqual(0);
              expect(v).toBeLessThanOrEqual(1);
            }
          expect(e.intensidadSol).toBeGreaterThan(0);
          expect(e.intensidadAmbiente).toBeGreaterThan(0.5); // nunca negro sobre negro
          expect(e.luna).toBeGreaterThanOrEqual(0);
          expect(e.luna).toBeLessThanOrEqual(1);
          expect(e.brilloPico).toBeGreaterThanOrEqual(0);
          expect(e.brilloPico).toBeLessThanOrEqual(1);
          expect(e.densidadNiebla).toBeGreaterThan(0);
          expect(e.relleno).toBeGreaterThanOrEqual(0);
          expect(e.elevacionSol).toBeGreaterThanOrEqual(-90);
          expect(e.elevacionSol).toBeLessThanOrEqual(90);
        }
  });

  it('de noche: luna, relleno sobre el jugador, ambiente alto y el Pico encendido; de día, sin relleno', () => {
    const n = luz(23);
    expect(n.luna).toBe(1);
    expect(n.relleno).toBeGreaterThan(3);
    expect(n.intensidadAmbiente).toBeGreaterThanOrEqual(0.8);
    expect(n.brilloPico).toBe(1);
    const d = luz(12.5);
    expect(d.relleno).toBe(0);
    expect(d.brilloPico).toBe(0);
    expect(d.luna).toBe(0);
    expect(lum(d.cieloHorizonte)).toBeGreaterThan(lum(n.cieloHorizonte));
    // Al atardecer el Pico ya empieza a brillar (postal 1).
    expect(luz(19).brilloPico).toBeGreaterThan(0.5);
  });
});

describe('regiones', () => {
  it('el Valle es neutro y las ids desconocidas usan el Valle', () => {
    expect(distancia(luz(10, 'valle'), luz(10, 'lugar-que-no-existe'))).toBe(0);
    expect(ajusteDeRegion('valle')).toBe(AJUSTE_NEUTRO);
  });

  it('cada región cambia la luz', () => {
    for (const r of ['lago', 'norte', 'sylvaren', 'marca']) expect(distancia(luz(10), luz(10, r))).toBeGreaterThan(0.02);
  });

  it('el norte es más frío y menos saturado; Sylvaren, más verde; la Marca, cielo naranja y más bruma', () => {
    const v = luz(11);
    const n = luz(11, 'norte');
    expect(n.ambienteCielo.b - n.ambienteCielo.r).toBeGreaterThan(v.ambienteCielo.b - v.ambienteCielo.r - 1e-9);
    expect(n.sol.b - n.sol.r).toBeGreaterThan(v.sol.b - v.sol.r);
    expect(sat(n.cieloHorizonte)).toBeLessThan(sat(v.cieloHorizonte) + 1e-9);
    const s = luz(11, 'sylvaren');
    expect(s.ambienteCielo.g - s.ambienteCielo.r).toBeGreaterThan(v.ambienteCielo.g - v.ambienteCielo.r);
    const m = luz(11, 'marca');
    expect(m.cieloHorizonte.r - m.cieloHorizonte.b).toBeGreaterThan(0.2);
    expect(m.densidadNiebla).toBeGreaterThan(v.densidadNiebla);
    expect(m.brilloPico).toBeGreaterThan(0);
    // El lago tiene más niebla al amanecer que a mediodía (respecto al Valle).
    expect(luz(6.5, 'lago').densidadNiebla / luz(6.5).densidadNiebla).toBeGreaterThan(luz(12.5, 'lago').densidadNiebla / luz(12.5).densidadNiebla);
  });

  it('la transición entre regiones es continua', () => {
    const out = { ...AJUSTE_NEUTRO };
    const a = AJUSTES_REGION.valle;
    const b = AJUSTES_REGION.marca;
    let previo = calcularLuz(16, mezclarAjuste(a, b, 0, out), FACTOR_DESPEJADO, 1, crearEstadoLuz());
    expect(distancia(previo, luz(16))).toBeLessThan(1e-9);
    for (let t = 0.02; t <= 1.0001; t += 0.02) {
      const e = calcularLuz(16, mezclarAjuste(a, b, Math.min(1, t), out), FACTOR_DESPEJADO, 1, crearEstadoLuz());
      expect(distancia(previo, e)).toBeLessThan(0.05);
      previo = e;
    }
    expect(distancia(previo, luz(16, 'marca'))).toBeLessThan(0.01);
  });
});

describe('clima', () => {
  it('despejado no cambia nada y la intensidad 0 equivale a despejado', () => {
    expect(distancia(luz(14, 'valle', 'despejado'), luz(14))).toBe(0);
    expect(distancia(luz(14, 'valle', 'lluvia', 0), luz(14))).toBeLessThan(1e-9);
  });

  it('nublado, lluvia, nieve, ceniza y niebla oscurecen el sol, desaturan y cierran la niebla', () => {
    const base = luz(14);
    for (const c of ['nublado', 'lluvia', 'nieve', 'ceniza', 'niebla']) {
      const e = luz(14, 'valle', c);
      expect(e.intensidadSol, c).toBeLessThan(base.intensidadSol);
      expect(sat(e.cieloCenit), c).toBeLessThan(sat(base.cieloCenit));
      expect(e.densidadNiebla, c).toBeGreaterThan(base.densidadNiebla);
      expect(e.disco, c).toBeLessThan(1);
    }
    expect(luz(14, 'valle', 'lluvia').intensidadSol).toBeLessThan(luz(14, 'valle', 'nublado').intensidadSol);
  });

  it('el clima de noche no apaga el relleno del jugador', () => {
    expect(luz(23, 'valle', 'lluvia').relleno).toBe(luz(23).relleno);
  });

  it('mezclarClima va de un clima a otro sin saltos', () => {
    const out = { ...FACTOR_DESPEJADO };
    const a = FACTORES_CLIMA.despejado;
    const b = FACTORES_CLIMA.lluvia;
    expect(mezclarClima(a, b, 0, out).sol).toBe(1);
    expect(mezclarClima(a, b, 1, out).sol).toBeCloseTo(b.sol);
    expect(mezclarClima(a, b, 0.5, out).sol).toBeCloseTo((1 + b.sol) / 2);
  });
});

describe('cielo (src/render/sky.ts) sin pantalla', () => {
  it('el relleno está siempre en la escena; región y clima llegan por el bus con transición', async () => {
    const THREE = await import('three');
    const { crearCielo } = await import('../../src/render/sky');
    const { EventBus } = await import('../../src/core/events');
    const { QualityManager } = await import('../../src/core/quality');
    const { GameClock } = await import('../../src/core/time');
    const { Rng } = await import('../../src/core/rng');
    const bus = new EventBus();
    const clock = new GameClock(bus, { horaInicial: 12.5 });
    const escena = new THREE.Scene();
    const cielo = crearCielo(escena, new QualityManager(bus, 'med'));
    cielo.init({ bus, clock, rng: new Rng(1) });
    cielo.render!(0.1, 0);
    expect(escena.children).toContain(cielo.relleno);
    expect(cielo.relleno.intensity).toBe(0);
    expect(cielo.pico.intensidad).toBe(0);
    expect(cielo.sol.castShadow).toBe(true);
    const cam = cielo.sol.shadow.camera;
    expect(cam.right - cam.left).toBeGreaterThanOrEqual(60);
    expect(cam.right - cam.left).toBeLessThanOrEqual(80);

    bus.emit('regionCambiada', { region: 'marca', bioma: 'ceniza' });
    cielo.render!(0.1, 0);
    const aMedias = cielo.luz.cieloHorizonte.b;
    cielo.render!(30, 0);
    expect(cielo.region).toBe('marca');
    expect(cielo.luz.cieloHorizonte.b).toBeLessThan(aMedias); // sigue avanzando: no salta de golpe
    expect(cielo.pico.brillo).toBeGreaterThan(0);

    bus.emit('climaCambiado', { clima: 'lluvia', intensidad: 1 });
    cielo.render!(30, 0);
    expect(cielo.clima).toBe('lluvia');
    expect(cielo.sol.shadow.intensity).toBeLessThan(0.6);

    clock.setHora(23);
    cielo.render!(0.1, 0);
    expect(cielo.relleno.intensity).toBeGreaterThan(3);
    expect(cielo.pico.intensidad).toBeGreaterThan(1);
    cielo.dispose!();
    expect(escena.children).not.toContain(cielo.relleno);
  });
});

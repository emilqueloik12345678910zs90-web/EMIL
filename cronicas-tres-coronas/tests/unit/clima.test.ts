import { describe, expect, it } from 'vitest';
import {
  FACTOR_CALIDAD,
  Fundido,
  HORAS_POR_TRAMO,
  PRESUPUESTO_TOTAL,
  TABLA_CLIMA,
  brilloDe,
  decidirClima,
  factorPresupuesto,
  grupoDeRegion,
  nocheDe,
  particulasObjetivo,
  peorCaso,
  tasaPara,
  tramoDe,
  vientoDe,
  type GrupoClima,
} from '../../src/render/vfx/clima/logica';

function frecuencias(grupo: GrupoClima, hora: number, n = 4000): Record<string, number> {
  const f: Record<string, number> = {};
  for (let t = 0; t < n; t++) {
    const e = decidirClima(1234, grupo, t, hora);
    const k = `${e.clima}:${e.intensidad}`;
    f[k] = (f[k] ?? 0) + 1 / n;
  }
  return f;
}

describe('clima: decisión por región', () => {
  it('es determinista: misma semilla, región y tramo dan el mismo clima', () => {
    for (let t = 0; t < 50; t++) {
      expect(decidirClima(7, 'valle', t, 12)).toEqual(decidirClima(7, 'valle', t, 12));
    }
    // Otra semilla cambia la secuencia.
    const a = Array.from({ length: 40 }, (_, t) => decidirClima(7, 'norte', t, 12).intensidad).join();
    const b = Array.from({ length: 40 }, (_, t) => decidirClima(8, 'norte', t, 12).intensidad).join();
    expect(a).not.toBe(b);
  });

  it('respeta las probabilidades de 01_MUNDO.md', () => {
    const valle = frecuencias('valle', 12);
    expect(valle['lluvia:0.8']).toBeCloseTo(0.2, 1);
    expect(valle['niebla:0.6']).toBeUndefined(); // la niebla del Valle es matinal
    const valleManana = frecuencias('valle', 6);
    expect(valleManana['niebla:0.6']).toBeCloseTo(0.15, 1);
    const norte = frecuencias('norte', 12);
    expect(norte['nieve:0.7']).toBeCloseTo(0.45, 1);
    expect(norte['nieve:1']).toBeCloseTo(0.1, 1);
    expect(norte['nublado:0.5']).toBeCloseTo(0.45, 1);
    const marca = frecuencias('marca', 12);
    expect(marca['ceniza:1']).toBeCloseTo(0.4, 1);
    expect(marca['ceniza:0.35']).toBeCloseTo(0.6, 1);
    expect(frecuencias('sylvaren', 12)['lluvia:0.4']).toBeCloseTo(0.3, 1);
    expect(frecuencias('lago', 12)['lluvia:0.8']).toBeCloseTo(0.25, 1);
  });

  it('el lago amanece con neblina si no llueve', () => {
    const f = frecuencias('lago', 6);
    expect(f['niebla:0.7']).toBeCloseTo(0.75, 1);
  });

  it('la Marca nunca está despejada y Norhelm nunca llueve', () => {
    for (let t = 0; t < 500; t++) {
      expect(decidirClima(3, 'marca', t, 12).clima).toBe('ceniza');
      expect(decidirClima(3, 'norte', t, 12).clima).not.toBe('lluvia');
    }
  });

  it('traduce regiones y biomas a su tabla', () => {
    expect(grupoDeRegion('norte')).toBe('norte');
    expect(grupoDeRegion('Norhelm')).toBe('norte');
    expect(grupoDeRegion('marca')).toBe('marca');
    expect(grupoDeRegion('sylvaren')).toBe('sylvaren');
    expect(grupoDeRegion('lago')).toBe('lago');
    expect(grupoDeRegion('valle')).toBe('valle');
    expect(grupoDeRegion('desconocida', 'nieve')).toBe('norte');
    expect(grupoDeRegion('desconocida', 'ceniza')).toBe('marca');
    expect(grupoDeRegion('desconocida', 'orilla')).toBe('lago');
    expect(grupoDeRegion('desconocida', 'prado')).toBe('valle');
    for (const g of Object.keys(TABLA_CLIMA) as GrupoClima[]) {
      const suma = TABLA_CLIMA[g].opciones.reduce((s, o) => s + o.p, 0);
      expect(suma).toBeLessThanOrEqual(1);
    }
  });

  it('los tramos duran 3 horas de juego', () => {
    expect(HORAS_POR_TRAMO).toBe(3);
    expect(tramoDe(1, 0)).toBe(0);
    expect(tramoDe(1, 2.99)).toBe(0);
    expect(tramoDe(1, 3)).toBe(1);
    expect(tramoDe(2, 0)).toBe(8);
  });
});

describe('clima: fundidos', () => {
  it('pasa de lluvia a nieve de forma gradual y simultánea', () => {
    const f = new Fundido(6);
    f.fijar({ clima: 'lluvia', intensidad: 1 }, true);
    expect(f.actual.lluvia).toBe(1);
    f.fijar({ clima: 'nieve', intensidad: 1 });
    f.avanzar(3);
    expect(f.actual.lluvia).toBeCloseTo(0.5);
    expect(f.actual.nieve).toBeCloseTo(0.5);
    // Durante el fundido la suma no pasa de 1 (no se duplica el presupuesto).
    expect(f.actual.lluvia + f.actual.nieve).toBeLessThanOrEqual(1 + 1e-9);
    f.avanzar(10);
    expect(f.actual.lluvia).toBe(0);
    expect(f.actual.nieve).toBe(1);
    expect(f.estable).toBe(true);
  });

  it('despejado y nublado apagan todas las capas', () => {
    const f = new Fundido(2);
    f.fijar({ clima: 'ceniza', intensidad: 0.4 }, true);
    f.fijar({ clima: 'nublado', intensidad: 0.5 });
    expect(f.avanzar(5)).toBe(true);
    expect(f.actual.ceniza).toBe(0);
    expect(f.avanzar(1)).toBe(false);
  });

  it('cambiar la intensidad baja o sube sin saltos', () => {
    const f = new Fundido(4);
    f.fijar({ clima: 'nieve', intensidad: 1 }, true);
    f.fijar({ clima: 'nieve', intensidad: 0.5 });
    f.avanzar(1);
    expect(f.actual.nieve).toBeCloseTo(0.75);
  });
});

describe('clima: presupuesto', () => {
  it('nunca pasa de 2.000 partículas en alta, y la baja es la mitad o menos', () => {
    expect(peorCaso('high')).toBeLessThanOrEqual(PRESUPUESTO_TOTAL);
    expect(peorCaso('low')).toBeLessThanOrEqual(peorCaso('high') / 2);
    expect(peorCaso('med')).toBeLessThan(peorCaso('high'));
    expect(FACTOR_CALIDAD.low).toBeLessThanOrEqual(0.5);
  });

  it('la lluvia en alta son ~1.500 gotas', () => {
    expect(particulasObjetivo('lluvia', 1, 'high')).toBe(1500);
    expect(particulasObjetivo('lluvia', 1, 'low')).toBeLessThanOrEqual(750);
    expect(particulasObjetivo('lluvia', 0, 'high')).toBe(0);
    expect(tasaPara('lluvia', 1100)).toBeCloseTo(1000);
  });

  it('recorta el clima de cámara si hay muchos emisores fijos', () => {
    expect(factorPresupuesto(1500, 300, 'high')).toBe(1);
    const f = factorPresupuesto(1500, 1000, 'high');
    expect(1500 * f + 1000).toBeCloseTo(2000);
    expect(factorPresupuesto(1500, 5000, 'high')).toBe(0);
  });
});

describe('clima: hora, luz y viento', () => {
  it('noche y brillo', () => {
    expect(nocheDe(12)).toBe(0);
    expect(nocheDe(23)).toBe(1);
    expect(nocheDe(2)).toBe(1);
    expect(nocheDe(20)).toBeGreaterThan(0);
    expect(nocheDe(20)).toBeLessThan(1);
    expect(brilloDe(12)).toBe(1);
    expect(brilloDe(0)).toBeCloseTo(0.15);
  });

  it('la ventisca sopla más que la nevada', () => {
    const v1 = vientoDe({ clima: 'nieve', intensidad: 1 });
    const v2 = vientoDe({ clima: 'nieve', intensidad: 0.7 });
    expect(Math.hypot(v1.x, v1.z)).toBeGreaterThan(3 * Math.hypot(v2.x, v2.z));
  });
});

import { describe, expect, it } from 'vitest';
import { PoolFijo } from '../../src/render/vfx/pool';
import { ESTILOS_NUMERO, estadoNumero, textoNumero, type EstadoNumero } from '../../src/render/vfx/numeros-logica';
import { BarraFantasma, FANTASMA } from '../../src/ui/logica/fantasma';
import { ColaAvisos } from '../../src/ui/logica/cola-avisos';

describe('PoolFijo', () => {
  it('crea todo al principio y reutiliza los huecos liberados', () => {
    let creados = 0;
    const pool = new PoolFijo(4, (i) => {
      creados++;
      return { i };
    });
    expect(creados).toBe(4);
    const a = pool.adquirir();
    const b = pool.adquirir();
    expect(a).not.toBe(b);
    expect(pool.enUso).toBe(2);
    pool.liberar(a);
    expect(pool.enUso).toBe(1);
    expect(pool.adquirir()).toBe(a);
    expect(creados).toBe(4);
  });

  it('nunca crece: lleno, recicla el más viejo', () => {
    const pool = new PoolFijo(3, () => ({}));
    const usados = [pool.adquirir(), pool.adquirir(), pool.adquirir()];
    expect(pool.enUso).toBe(3);
    const reciclado = pool.adquirir();
    expect(reciclado).toBe(usados[0]);
    expect(pool.enUso).toBe(3);
    expect(pool.items.length).toBe(3);
    // El siguiente más viejo es ahora el segundo.
    expect(pool.adquirir()).toBe(usados[1]);
    for (let i = 0; i < 100; i++) pool.adquirir();
    expect(pool.items.length).toBe(3);
    expect(pool.enUso).toBe(3);
  });

  it('respeta un límite menor (calidad baja) y recorta', () => {
    const pool = new PoolFijo(8, () => ({}));
    for (let i = 0; i < 20; i++) expect(pool.adquirir(4)).toBeLessThan(4);
    expect(pool.enUso).toBe(4);
    for (let i = 0; i < 8; i++) pool.adquirir();
    pool.recortar(4);
    for (let i = 4; i < 8; i++) expect(pool.activo(i)).toBe(false);
    pool.liberarTodo();
    expect(pool.enUso).toBe(0);
  });

  it('liberar dos veces o fuera de rango no descuadra la cuenta', () => {
    const pool = new PoolFijo(2, () => ({}));
    const a = pool.adquirir();
    pool.liberar(a);
    pool.liberar(a);
    pool.liberar(-1);
    pool.liberar(99);
    expect(pool.enUso).toBe(0);
  });
});

describe('números de daño', () => {
  const out: EstadoNumero = { alpha: 0, altura: 0, escala: 1, caducado: false };

  it('nacen opacos con «pop», suben y caducan al final de su vida', () => {
    const e = ESTILOS_NUMERO.dano;
    estadoNumero(0, e, out);
    expect(out.alpha).toBe(1);
    expect(out.escala).toBeGreaterThan(1.3);
    expect(out.caducado).toBe(false);
    const alturaMitad = estadoNumero(e.vida / 2, e, out).altura;
    expect(alturaMitad).toBeGreaterThan(0);
    expect(alturaMitad).toBeLessThan(e.subida);
    expect(estadoNumero(e.vida * 0.9, e, out).alpha).toBeLessThan(0.5);
    expect(estadoNumero(e.vida, e, out).caducado).toBe(true);
    expect(out.alpha).toBe(0);
  });

  it('la altura no baja nunca y el alpha no sube nunca', () => {
    for (const estilo of Object.values(ESTILOS_NUMERO)) {
      let h = -1;
      let a = 2;
      for (let t = 0; t < estilo.vida; t += 0.01) {
        estadoNumero(t, estilo, out);
        expect(out.altura).toBeGreaterThanOrEqual(h);
        expect(out.alpha).toBeLessThanOrEqual(a);
        h = out.altura;
        a = out.alpha;
      }
    }
  });

  it('los críticos son más grandes y duran más', () => {
    expect(ESTILOS_NUMERO.critico.tamano).toBeGreaterThan(ESTILOS_NUMERO.dano.tamano);
    expect(ESTILOS_NUMERO.critico.vida).toBeGreaterThan(ESTILOS_NUMERO.dano.vida);
  });

  it('textos', () => {
    expect(textoNumero(12.4, 'dano')).toBe('12');
    expect(textoNumero(8, 'curacion')).toBe('+8');
    expect(textoNumero(25, 'xp')).toBe('+25 XP');
    expect(textoNumero('Bloqueo', 'bloqueo')).toBe('Bloqueo');
  });
});

describe('barra fantasma', () => {
  it('al bajar, el fantasma espera y luego se vacía hasta el valor real', () => {
    const b = new BarraFantasma(1);
    b.fijar(0.6);
    expect(b.valor).toBeCloseTo(0.6);
    expect(b.fantasma).toBe(1);
    // Durante el retraso no se mueve.
    expect(b.paso(FANTASMA.retraso * 0.9)).toBe(false);
    expect(b.fantasma).toBe(1);
    // Luego baja a la velocidad configurada.
    b.paso(FANTASMA.retraso * 0.2);
    b.paso(0.1);
    expect(b.fantasma).toBeLessThan(1);
    expect(b.fantasma).toBeGreaterThan(0.6);
    for (let i = 0; i < 100; i++) b.paso(1 / 30);
    expect(b.fantasma).toBeCloseTo(0.6);
    expect(b.paso(1 / 30)).toBe(false);
  });

  it('al subir (curación) el fantasma acompaña al instante', () => {
    const b = new BarraFantasma(0.3);
    b.fijar(0.8);
    expect(b.fantasma).toBeCloseTo(0.8);
  });

  it('golpes seguidos acumulan el tramo perdido y reinician la espera', () => {
    const b = new BarraFantasma(1);
    b.fijar(0.8);
    b.paso(FANTASMA.retraso * 0.8);
    b.fijar(0.5);
    b.paso(FANTASMA.retraso * 0.8);
    expect(b.fantasma).toBe(1);
  });

  it('limita a [0,1] y tolera valores raros', () => {
    const b = new BarraFantasma(2);
    expect(b.valor).toBe(1);
    b.fijar(-5);
    expect(b.valor).toBe(0);
    b.fijar(Number.NaN);
    expect(b.valor).toBe(0);
    b.reiniciar(0.4);
    expect(b.fantasma).toBe(0.4);
  });
});

describe('cola de avisos', () => {
  it('muestra de uno en uno durante su duración', () => {
    const c = new ColaAvisos(2.5);
    c.encolar({ texto: 'Armas cortas 12', tipo: 'habilidad' });
    c.encolar({ texto: 'Arquería 5', tipo: 'habilidad' });
    expect(c.paso(0.016)?.texto).toBe('Armas cortas 12');
    expect(c.paso(1)).toBeNull();
    expect(c.actual?.texto).toBe('Armas cortas 12');
    expect(c.paso(1.6)?.texto).toBe('Arquería 5');
    expect(c.paso(2.6)).toBeNull();
    expect(c.actual).toBeNull();
  });

  it('subir de nivel se cuela delante de los avisos de habilidad', () => {
    const c = new ColaAvisos(1);
    c.encolar({ texto: 'Armas cortas 12', tipo: 'habilidad' });
    c.encolar({ texto: 'Defensa 3', tipo: 'habilidad' });
    c.encolar({ texto: '¡Nivel 3!', tipo: 'nivel' });
    expect(c.paso(0)?.texto).toBe('¡Nivel 3!');
    expect(c.paso(1.01)?.texto).toBe('Armas cortas 12');
  });

  it('la misma habilidad en espera se sustituye por el rango nuevo', () => {
    const c = new ColaAvisos(1);
    c.encolar({ texto: 'Armas cortas 11', tipo: 'habilidad' });
    c.encolar({ texto: 'Armas cortas 12', tipo: 'habilidad' });
    expect(c.enEspera).toBe(1);
    expect(c.paso(0)?.texto).toBe('Armas cortas 12');
  });

  it('no crece sin límite: descarta antes los avisos menos importantes', () => {
    const c = new ColaAvisos(1, 3);
    c.encolar({ texto: '¡Nivel 2!', tipo: 'nivel' });
    for (let i = 0; i < 10; i++) c.encolar({ texto: `Aviso ${i}`, tipo: 'info' });
    expect(c.enEspera).toBe(3);
    expect(c.paso(0)?.texto).toBe('¡Nivel 2!');
  });
});

// Entrega 1b: recetas heroicas, equivalencias de clips y escalas de raza.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMBOS, clipPara, clipsDelPerfil, HABILIDAD_POR_CLASE } from '../../src/actors/clips';
import { CLIPS_HEROICOS, EQUIVALENCIAS_HEROICAS, clipHeroico } from '../../src/actors/clips-heroicos';
import { adaptarPelvis, vaALaIzquierda } from '../../src/actors/heroicos';
import { EQUIPO_HEROICO } from '../../src/content/feel';
import { CLASES, RAZAS } from '../../src/content';
import { ESCALAS_RAZA, PIEL_POR_RAZA, RECETAS_HEROICAS, IDS_HEROICOS, type RecetaHeroica } from '../../src/content/personajes-heroicos';
import { ENEMIGOS } from '../../src/content/feel';
import { statsEnemigo } from '../../src/sim/combat';
import type { EstiloArma } from '../../src/actors/types';

const ESTILOS: EstiloArma[] = ['1H', '2H', 'doble', 'magia', 'ballesta', 'escudo'];

describe('recetas heroicas', () => {
  it('cada receta (salvo esqueletos) tiene piezas de traje, sin repetir, y una raza conocida', () => {
    for (const id of IDS_HEROICOS) {
      const r = RECETAS_HEROICAS[id];
      if (r.raza !== 'esqueleto') expect(r.piezas.length, id).toBeGreaterThan(0);
      expect(new Set(r.piezas).size, id).toBe(r.piezas.length);
      expect(ESCALAS_RAZA[r.raza], id).toBeDefined();
    }
  });
  it('no mezcla pies y botas (se solaparían); los esqueletos van descalzos', () => {
    for (const id of IDS_HEROICOS) {
      const r: RecetaHeroica = RECETAS_HEROICAS[id];
      const calzado = r.piezas.filter((x) => x.endsWith('.pies') || x.endsWith('.botas'));
      expect(calzado.length, id).toBe(r.raza === 'esqueleto' ? 0 : 1);
    }
  });
  it('hay héroe para cada clase y su .glb está generado', () => {
    for (const c of CLASES) {
      const e = EQUIPO_HEROICO[c.id as keyof typeof EQUIPO_HEROICO];
      expect(e, c.id).toBeDefined();
      expect(IDS_HEROICOS).toContain(e.modelo);
      expect(existsSync(`public/assets/personajes/heroes/${e.modelo}.glb`), e.modelo).toBe(true);
    }
    expect(existsSync('public/assets/personajes/heroes/animaciones-heroicas.glb')).toBe(true);
    expect(existsSync('public/assets/personajes/heroes/armas-heroicas.glb')).toBe(true);
  });
  it('escudos, libros y armas secundarias van a la mano izquierda', () => {
    expect(vaALaIzquierda('Round_Shield')).toBe(true);
    expect(vaALaIzquierda('Knife_Offhand')).toBe(true);
    expect(vaALaIzquierda('1H_Sword')).toBe(false);
  });
});

describe('enemigos', () => {
  it('cada enemigo usa un modelo heroico generado, armas guardadas y un tipo con estadísticas', () => {
    for (const [v, e] of Object.entries(ENEMIGOS)) {
      expect(IDS_HEROICOS, v).toContain(e.modelo);
      expect(existsSync(`public/assets/personajes/heroes/${e.modelo}.glb`), e.modelo).toBe(true);
      expect(() => statsEnemigo(e.tipo, 1), v).not.toThrow();
    }
  });
  it('los héroes de clase llevan capa (se reconocen de lejos)', () => {
    for (const e of Object.values(EQUIPO_HEROICO)) expect(RECETAS_HEROICAS[e.modelo].capa, e.modelo).toBeDefined();
  });
});

describe('escalas de raza', () => {
  it('toda raza del contenido salvo mediano-sin-modelo tiene escala y tinte declarados', () => {
    for (const r of RAZAS) {
      expect(ESCALAS_RAZA[r.id as keyof typeof ESCALAS_RAZA], r.id).toBeDefined();
      expect(r.id in PIEL_POR_RAZA, r.id).toBe(true);
    }
  });
  it('escalas razonables y orden de tallas: mediano < enano < humano < orco', () => {
    for (const e of Object.values(ESCALAS_RAZA)) for (const v of Object.values(e)) expect(v).toBeGreaterThan(0.5), expect(v).toBeLessThan(1.5);
    const alto = (r: keyof typeof ESCALAS_RAZA): number => ESCALAS_RAZA[r].total * (0.5 + 0.5 * ESCALAS_RAZA[r].piernas);
    expect(alto('mediano')).toBeLessThan(alto('enano'));
    expect(alto('enano')).toBeLessThan(alto('humano'));
    expect(alto('humano')).toBeLessThan(alto('orco'));
  });
  it('adaptarPelvis escala la altura sobre el tobillo por la razón de piernas', () => {
    const v = [0.1, 0.0, 0.92];
    adaptarPelvis(v, { pelvis: 0.92, tobillo: 0.1, eje: 2 }, { pelvis: 0.7, tobillo: 0.08, eje: 2 });
    const r = (0.7 - 0.08) / (0.92 - 0.1);
    expect(v[2]).toBeCloseTo(0.7, 5);
    expect(v[0]).toBeCloseTo(0.1 * r, 5);
  });
});

describe('equivalencias de clips', () => {
  it('todo clip que puede pedir un héroe tiene equivalente Quaternius guardado', () => {
    const guardados = new Set<string>(CLIPS_HEROICOS);
    const pedidos = new Set<string>();
    for (const estilo of ESTILOS) {
      for (const c of clipsDelPerfil({ estilo, esqueleto: false })) pedidos.add(c);
      for (const c of COMBOS[estilo]) pedidos.add(c);
      pedidos.add(clipPara('reposo', { estilo, esqueleto: false }));
    }
    for (const c of Object.values(HABILIDAD_POR_CLASE)) pedidos.add(c);
    pedidos.add('Idle');
    for (const p of pedidos) {
      expect(EQUIVALENCIAS_HEROICAS[p], `falta equivalencia de ${p}`).toBeDefined();
      expect(guardados.has(clipHeroico(p)), `${p} → ${clipHeroico(p)} no está en animaciones-heroicas`).toBe(true);
    }
  });
  it('el combo de cada estilo no repite el mismo clip seguido', () => {
    for (const estilo of ['1H', 'escudo', '2H', 'doble'] as const) {
      const c = COMBOS[estilo].map(clipHeroico);
      for (let i = 1; i < c.length; i++) expect(c[i], estilo).not.toBe(c[i - 1]);
    }
  });
});

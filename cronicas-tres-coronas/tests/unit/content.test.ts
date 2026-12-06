import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/content';
import { validarContenido } from '../../tools/content-validator';

const RAIZ = join(__dirname, '..', '..');

describe('contenido portado del prototipo', () => {
  it('tiene todas las piezas', () => {
    expect(C.RAZAS).toHaveLength(6);
    expect(C.CLASES).toHaveLength(5);
    expect(C.ORIGENES).toHaveLength(6);
    expect(C.FACCIONES).toHaveLength(8);
    expect(C.REINOS.map((r) => r.id)).toEqual(['castelvar', 'norhelm', 'sylvaren', 'grakhar']);
    expect(C.ASENTAMIENTOS).toHaveLength(8);
    expect(C.CAMINOS).toHaveLength(10); // 9 del prototipo + Atajo del Robledal (entrega 2)
    expect(C.NPCS).toHaveLength(30);
    expect(C.NPCS.filter((n) => n.ruta)).toHaveLength(2);
    expect(C.RUMORES).toHaveLength(13);
    expect(C.CONVERSACIONES).toHaveLength(12);
    expect(C.MISIONES.filter((m) => m.tipo === 'principal')).toHaveLength(1);
    expect(C.MISIONES.find((m) => m.id === 'main1')!.etapas).toHaveLength(8);
    expect(C.MISIONES.filter((m) => m.tipo === 'faccion')).toHaveLength(7);
    expect(C.MISIONES.filter((m) => m.tipo === 'personal')).toHaveLength(6);
    expect(C.PLANTILLAS_RADIANTES).toHaveLength(4);
    expect(C.ENEMIGOS).toHaveLength(50); // 27 del prototipo + 23 nuevos (entrega 2)
    expect(C.ENEMIGOS.filter((e) => e.jefe)).toHaveLength(22);
    expect(C.CAMPAMENTOS).toHaveLength(4);
    expect(C.MAZMORRAS).toHaveLength(6);
    expect(C.OBJETOS_MISION).toHaveLength(18); // 8 del prototipo + 10 nuevos (entrega 2)
    expect(C.ARMADURAS).toHaveLength(6);
    for (const lista of Object.values(C.ARMAS)) expect(lista).toHaveLength(6);
  });

  it('el Acto I tiene cuatro finales', () => {
    const ultima = C.MISIONES.find((m) => m.id === 'main1')!.etapas.at(-1)!;
    expect(ultima.tipo).toBe('decision');
    if (ultima.tipo === 'decision') expect(ultima.opciones.filter((o) => o.final)).toHaveLength(4);
  });

  it('no se ha perdido ningún texto del prototipo (con Valdoria → Castelvar)', async () => {
    const ruta = join(RAIZ, 'docs/prototipo/js/data.js');
    const D = (await import(ruta)) as Record<string, unknown>;
    const textos = new Set<string>();
    const recoger = (v: unknown): void => {
      if (typeof v === 'string') {
        if (v.length > 2) textos.add(v.replaceAll('Valdoria', 'Castelvar'));
      } else if (Array.isArray(v)) v.forEach(recoger);
      else if (v && typeof v === 'object') Object.values(v).forEach(recoger);
    };
    recoger(D);
    const nuestro = JSON.stringify(C);
    // Códigos internos que se tradujeron a propósito (modelo, arma, rasgo, tipo de etapa…).
    const CODIGOS = new Set(['valdoria', 'elf', 'beard', 'tusk', 'snout', 'sword', 'staff', 'dagger', 'mace', 'bow', 'beast', 'hum', 'spider', 'talk', 'kill', 'clear', 'item', 'deliver', 'goto', 'choice', 'main', 'fac', 'per', 'val', 'nor', 'orc']);
    const perdidos = [...textos].filter((t) => !CODIGOS.has(t) && !nuestro.includes(JSON.stringify(t).slice(1, -1)));
    expect(perdidos).toEqual([]);
    expect(textos.size).toBeGreaterThan(400);
  });

  it('el validador no encuentra errores', () => {
    const { errores } = validarContenido();
    expect(errores).toEqual([]);
  });

  it('cada NPC cumple las reglas de contenido', () => {
    for (const n of C.NPCS) {
      expect(n.biografia.length, n.id).toBeGreaterThan(10);
      expect(n.saludos.length, n.id).toBeGreaterThanOrEqual(2);
      expect(n.rumores.length, n.id).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('arquitectura', () => {
  const archivos = (dir: string): string[] =>
    readdirSync(join(RAIZ, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? archivos(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
    );

  it('src/sim y src/content no importan Three.js ni usan el DOM', () => {
    for (const f of [...archivos('src/sim'), ...archivos('src/content')]) {
      const s = readFileSync(join(RAIZ, f), 'utf8');
      expect(s, f).not.toMatch(/from ['"]three/);
      expect(s, f).not.toMatch(/\b(document|window|requestAnimationFrame)\b/);
      expect(s, f).not.toMatch(/Math\.random/);
    }
  });

  it('src/core no importa Three.js', () => {
    for (const f of archivos('src/core')) expect(readFileSync(join(RAIZ, f), 'utf8'), f).not.toMatch(/from ['"]three/);
  });
});

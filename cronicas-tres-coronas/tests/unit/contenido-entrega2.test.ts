// Contenido nuevo de la entrega 2: gremio, misiones ave1–ave6, NPC, mazmorras, enemigos, conversaciones, afinidad y
// el Atajo del Robledal. Comprueba los datos y que el validador detecta los errores típicos.
import { afterEach, describe, expect, it } from 'vitest';
import * as C from '../../src/content';
import type { CharlaNpc, Mision } from '../../src/content';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { aplicarEfectos } from '../../src/sim/effects';
import { MotorMisiones } from '../../src/sim/quests';
import { crearPersonaje } from '../../src/sim/state';
import { restaurar } from '../../src/sim/stats';
import { contarFrases, MAX_FRASES, validarContenido } from '../../tools/content-validator';

const NPC_NUEVOS = ['valeria', 'tobias', 'nessa', 'kael', 'mirta', 'fenn', 'gruk'];
const MAZMORRAS = ['grieta', 'catacumbas', 'bodegas', 'torre_hundida', 'raices', 'templo_lago', 'fuerte', 'trolls', 'boveda', 'azufre', 'paso_rojo', 'nido_wyvern'];
const JEFES_NUEVOS = [
  'Madre de las Ratas',
  'Cultista Infiltrado Serlo',
  'El Alcalde Ceniciento',
  'El Aprendiz Eterno',
  'Dríade Marchita',
  'Guardián de Lodo',
  'Capitán sin Bandera',
  'Madre Troll',
  'El Rey de Piedra',
  'Kurg el Quemado',
  'Campeón Escamado',
  'Wyvern Viejo',
];
const ENEMIGOS_NUEVOS = [
  'Rata gigante',
  'Esqueleto quemado',
  'Constructo de piedra',
  'Fuego fatuo',
  'Hongo andante',
  'Ahogado',
  'Cangrejo gigante',
  'Soldado espectral',
  'Guardián rúnico',
  'Elemental de ceniza',
  'Cría de wyvern',
];

describe('entrega 2 · datos', () => {
  it('el gremio aventureros tiene sede, 6 rangos crecientes y no está aún en FACCIONES', () => {
    const G = C.GREMIO_AVENTUREROS;
    expect(G.id).toBe('aventureros');
    expect(G.gremio).toBe(true);
    expect(G.sede).toEqual({ asentamiento: 'castelvar', edificio: 'La Rosa de los Vientos' });
    expect(G.lider).toBe('valeria');
    expect(G.rangos.map((r) => r.nombre)).toEqual(['Cobre', 'Hierro', 'Bronce', 'Plata', 'Oro', 'Adamante']);
    expect(G.rangos.map((r) => r.puntos)).toEqual([0, 5, 15, 30, 50, 80]);
    expect(G.rangos.at(-1)!.requiereCadena).toBe(true);
    expect(G.puntos).toEqual({ contrato: 1, mazmorra: 3, jefe: 5 });
    expect(C.FACCIONES.some((f) => f.id === 'aventureros')).toBe(false);
  });

  it('las misiones ave1–ave6 son del gremio, en cadena y con rango creciente', () => {
    expect(C.MISIONES_GREMIO.map((m) => m.id)).toEqual(['ave1', 'ave2', 'ave3', 'ave4', 'ave5', 'ave6']);
    C.MISIONES_GREMIO.forEach((m, i) => {
      expect(m.faccion).toBe('aventureros');
      expect(m.requiere).toBe(i === 0 ? undefined : `ave${i}`);
    });
    expect(C.MISIONES_GREMIO.map((m) => m.rangoMinimo)).toEqual([1, 2, 2, 3, 4, 5]);
    expect(C.MISIONES_GREMIO.find((m) => m.id === 'ave4')!.plazo).toEqual({ dias: 2, siVence: { banderas: ['fenn_muerto'] } });
    // No entran en el juego todavía.
    for (const m of C.MISIONES_GREMIO) expect(C.POR_ID.mision.has(m.id)).toBe(false);
  });

  it('los 7 NPC nuevos existen fuera de NPCS y la Compañía Azul viaja por caminos reales', () => {
    expect(C.NPCS_NUEVOS.map((n) => n.id)).toEqual(NPC_NUEVOS);
    for (const id of NPC_NUEVOS) expect(C.POR_ID.npc.has(id)).toBe(false);
    for (const id of ['kael', 'mirta', 'fenn', 'gruk']) expect(C.NPCS_NUEVOS.find((n) => n.id === id)!.ruta).toContain('grakhar');
  });

  it('las 12 mazmorras nuevas, en la escala del contenido, con jefes nuevos', () => {
    expect(C.MAZMORRAS_NUEVAS.map((m) => m.id)).toEqual(MAZMORRAS);
    expect(C.MAZMORRAS_NUEVAS.map((m) => m.jefe)).toEqual(JEFES_NUEVOS);
    const grieta = C.MAZMORRAS_NUEVAS.find((m) => m.id === 'grieta')!;
    expect([grieta.x * 4, grieta.z * 4]).toEqual([-170, 60]); // 10_MAZMORRAS_NUEVAS.md
    const cat = C.MAZMORRAS_NUEVAS.find((m) => m.id === 'catacumbas')!;
    expect(cat.bajo).toBe('castelvar');
    // «torre» ya es el id de un campamento: la Torre Hundida es torre_hundida.
    expect(C.CAMPAMENTOS.some((c) => c.id === 'torre')).toBe(true);
  });

  it('los 23 enemigos nuevos están en ENEMIGOS y los jefes marcados', () => {
    for (const id of [...ENEMIGOS_NUEVOS, ...JEFES_NUEVOS]) expect(C.POR_ID.enemigo.has(id), id).toBe(true);
    for (const id of JEFES_NUEVOS) expect(C.POR_ID.enemigo.get(id)!.jefe, id).toBe(true);
    for (const id of ENEMIGOS_NUEVOS) expect(C.POR_ID.enemigo.get(id)!.jefe, id).toBeUndefined();
  });

  it('el Atajo del Robledal une Robledo y Grakhar', () => {
    expect(C.CAMINOS).toContainEqual({ desde: 'robledo', hasta: 'grakhar', nombre: 'Atajo del Robledal' });
  });

  it('hay conversación de 3 opciones para los 37 NPC con nombre', () => {
    const conCharla = C.CHARLAS.map((c) => c.npc).sort();
    expect(conCharla).toEqual([...C.NPCS, ...C.NPCS_NUEVOS].map((n) => n.id).sort());
    for (const c of C.CHARLAS) expect(c.opciones.map((o) => o.numero), c.npc).toEqual([1, 2, 3]);
  });

  it('afinidad de −10 a +10 y todas las respuestas en 4 frases como máximo', () => {
    expect(C.AFINIDAD).toMatchObject({ min: -10, max: 10, inicial: 0, umbralAmistad: 5 });
    for (const c of C.CHARLAS)
      for (const o of c.opciones) {
        expect(contarFrases(o.respuesta.texto), `${c.npc} ${o.numero}`).toBeLessThanOrEqual(MAX_FRASES);
        if (o.tirada) expect(contarFrases(o.tirada.fallo.texto)).toBeLessThanOrEqual(MAX_FRASES);
      }
    expect(C.CONSEJOS_TOBIAS).toHaveLength(10);
  });

  it('el contador de frases no corta en puntos suspensivos ni en iniciales', () => {
    expect(contarFrases('Una. Dos. Tres.')).toBe(3);
    expect(contarFrases('Hasta que la reina esté… preparada.')).toBe(1);
    expect(contarFrases('Escribía a un tal V. en la Marca.')).toBe(1);
    expect(contarFrases('¡¿FEAS?! ¡Las bonitas se rompen!')).toBe(2);
    expect(contarFrases('Dijo «basta.» Y se fue.')).toBe(2);
  });

  it('el validador no encuentra errores', () => {
    expect(validarContenido().errores).toEqual([]);
  });
});

describe('entrega 2 · el validador detecta', () => {
  const deshacer: (() => void)[] = [];
  afterEach(() => {
    while (deshacer.length) deshacer.pop()!();
  });
  const conCharla = (cambiar: (c: CharlaNpc) => void): string[] => {
    const original = C.CHARLAS[0]!;
    const copia = structuredClone(original);
    cambiar(copia);
    C.CHARLAS[0] = copia;
    deshacer.push(() => void (C.CHARLAS[0] = original));
    return validarContenido().errores;
  };

  it('una bandera que no existe en una condición', () => {
    const e = conCharla((c) => void (c.opciones[2].requiere = [{ tipo: 'bandera', bandera: 'inventada' }]));
    expect(e.some((x) => x.includes('inventada'))).toBe(true);
  });

  it('un objeto que no existe en un efecto', () => {
    const e = conCharla((c) => void (c.opciones[2].respuesta.efectos = { dar: 'espada_de_humo' }));
    expect(e.some((x) => x.includes('espada_de_humo'))).toBe(true);
  });

  it('una afinidad fuera de −10…+10', () => {
    const e = conCharla((c) => void (c.opciones[2].requiere = [{ tipo: 'afinidad', minimo: 11 }]));
    expect(e.some((x) => x.includes('afinidad mínima 11'))).toBe(true);
  });

  it('una respuesta de más de 4 frases', () => {
    const e = conCharla((c) => void (c.opciones[0].respuesta.texto = 'Uno. Dos. Tres. Cuatro. Cinco.'));
    expect(e.some((x) => x.includes('5 frases'))).toBe(true);
  });

  it('una charla de un NPC que no existe y un NPC sin charla', () => {
    const e = conCharla((c) => void (c.npc = 'nadie'));
    expect(e.some((x) => x.includes('Charla nadie'))).toBe(true);
    expect(e.some((x) => x.includes('NPC isolde: sin conversación'))).toBe(true);
  });

  it('una misión del gremio que empieza con un NPC inexistente', () => {
    const original = C.MISIONES_GREMIO[0]!;
    const copia: Mision = structuredClone(original);
    copia.inicio!.npc = 'fantasma';
    C.MISIONES_GREMIO[0] = copia;
    deshacer.push(() => void (C.MISIONES_GREMIO[0] = original));
    expect(validarContenido().errores.some((x) => x.includes('fantasma'))).toBe(true);
  });
});

describe('entrega 2 · las misiones del gremio se juegan en el motor', () => {
  it('ave1 → ave6 de principio a fin', () => {
    const bus = new EventBus();
    const p = crearPersonaje('Prueba', 'humano', 'guerrero', 'soldado');
    restaurar(p);
    const motor = new MotorMisiones(p, new Rng(3), bus);
    motor.conectar(bus);
    const mazmorras = new Map(C.MAZMORRAS_NUEVAS.map((m) => [m.id, m]));
    for (const m of C.MISIONES_GREMIO) motor.extra.set(m.id, m);

    for (const m of C.MISIONES_GREMIO) {
      // El motor solo ofrece las misiones de POR_ID: estas se inician a mano y se aplica su inicio.
      expect(motor.iniciar(m.id)).toBe(true);
      aplicarEfectos(p, m.inicio?.efectos);
      let pasos = 0;
      while (!motor.terminada(m.id)) {
        if (++pasos > 20) throw new Error(`${m.id} no termina`);
        const e = motor.etapaActual(m.id)!;
        switch (e.tipo) {
          case 'hablar':
          case 'entregar': {
            const a = motor.accionesCon(e.npc).find((x) => x.mision === m.id);
            expect(a, `${m.id}: ${e.npc}`).toBeDefined();
            motor.ejecutar(a!);
            break;
          }
          case 'matar': {
            const tipo = e.enemigo ?? e.aparicion.enemigo;
            const etiqueta = C.POR_ID.enemigo.get(tipo)!.etiqueta;
            for (let i = 0; i < e.cantidad; i++) bus.emit('enemigoMuerto', { id: `e${i}`, tipo, etiqueta, posicion: { x: e.zona.x, z: e.zona.z } });
            break;
          }
          case 'limpiar':
          case 'objeto': {
            const d = mazmorras.get(e.mazmorra)!;
            const etiqueta = C.POR_ID.enemigo.get(d.jefe)!.etiqueta;
            bus.emit('enemigoMuerto', { id: 'jefe', tipo: d.jefe, etiqueta, posicion: { x: 0, z: 0 }, jefeDe: d.id });
            break;
          }
          case 'ir':
            bus.emit('jugadorMovido', { x: e.zona.x, z: e.zona.z });
            break;
          case 'decision':
            throw new Error('las misiones del gremio no tienen decisiones');
        }
      }
    }
    expect(p.gremios).toContain('aventureros');
    for (const b of ['gremio_registrado', 'mapa_orrin', 'compania_azul_salvada', 'mapa_robado', 'boveda_abierta']) expect(p.banderas[b], b).toBe(true);
    for (const o of ['placa_cobre', 'botas_explorador', 'hacha_pequena', 'brujula_viva', 'hierro_boveda']) expect(p.inventario, o).toContain(o);
    expect(p.inventario).not.toContain('gran_mapa'); // se devuelve a Valeria
  });
});

// Lógica pura del animador de actores: tabla estado→clip, combo cíclico, pesos de locomoción y movimiento raíz.
import { describe, expect, it } from 'vitest';
import {
  acercar,
  ciclico,
  clipAtaque,
  clipPara,
  clipsDelPerfil,
  COMBOS,
  esBucle,
  estadoLocomocion,
  HABILIDAD_POR_CLASE,
  periodoMezcla,
  pesosLocomocion,
  quitarDesplazamiento,
  type PerfilClips,
} from '../../src/actors/clips';
import type { EstadoAnim, EstiloArma } from '../../src/actors/types';

/** Clips reales de animaciones.glb (tools/assets.ts: CLIPS_AVENTURERO + CLIPS_ESQUELETO). */
const CLIPS_REALES = new Set([
  'Idle', '2H_Melee_Idle', 'Unarmed_Idle', 'Walking_A', 'Walking_Backwards', 'Running_A', 'Running_Strafe_Left',
  'Running_Strafe_Right', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal',
  '1H_Melee_Attack_Stab', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Spin',
  'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Stab', '1H_Ranged_Shoot',
  '2H_Ranged_Shoot', '2H_Ranged_Aiming', 'Spellcast_Shoot', 'Spellcast_Long', 'Spellcast_Raise', 'Block', 'Blocking',
  'Block_Hit', 'Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right', 'Hit_A', 'Hit_B', 'Death_A',
  'Death_A_Pose', 'Death_B', 'Death_B_Pose', 'Use_Item', 'Cheer', 'Interact', 'Jump_Full_Short',
  'Skeletons_Awaken_Standing', 'Idle_Combat', 'Walking_D_Skeletons', 'Running_C', 'Taunt', '1H_Melee_Attack_Jump_Chop',
  'Death_C_Skeletons', 'Spawn_Ground',
]);

const ESTILOS: EstiloArma[] = ['1H', '2H', 'doble', 'magia', 'ballesta', 'escudo'];
const ESTADOS: EstadoAnim[] = [
  'reposo', 'andar', 'correr', 'atacar', 'habilidad', 'disparar', 'esquivar', 'bloquear', 'golpeado', 'morir',
  'pocion', 'despertar', 'burla', 'celebrar',
];
const heroe = (estilo: EstiloArma): PerfilClips => ({ estilo, esqueleto: false });
const esqueleto = (estilo: EstiloArma): PerfilClips => ({ estilo, esqueleto: true });

describe('tabla estado → clip', () => {
  it('todo estado de todo estilo (héroe y esqueleto) da un clip que existe en animaciones.glb', () => {
    for (const estilo of ESTILOS)
      for (const perfil of [heroe(estilo), esqueleto(estilo)]) {
        for (const e of ESTADOS) for (let i = 0; i < 4; i++) expect(CLIPS_REALES.has(clipPara(e, perfil, { indice: i, golpe: i }))).toBe(true);
        for (const c of clipsDelPerfil(perfil)) expect(CLIPS_REALES.has(c)).toBe(true);
      }
    for (const c of Object.values(HABILIDAD_POR_CLASE)) expect(CLIPS_REALES.has(c)).toBe(true);
  });

  it('reposo, andar, correr y morir según estilo y tipo', () => {
    expect(clipPara('reposo', heroe('1H'))).toBe('Idle');
    expect(clipPara('reposo', heroe('2H'))).toBe('2H_Melee_Idle');
    expect(clipPara('andar', heroe('1H'))).toBe('Walking_A');
    expect(clipPara('correr', heroe('magia'))).toBe('Running_A');
    expect(clipPara('andar', esqueleto('1H'))).toBe('Walking_D_Skeletons');
    expect(clipPara('correr', esqueleto('1H'))).toBe('Running_C');
    expect(clipPara('morir', heroe('doble'))).toBe('Death_A');
    expect(clipPara('morir', esqueleto('magia'))).toBe('Death_C_Skeletons');
  });

  it('esquiva por dirección, golpeado alterna, estados sueltos', () => {
    expect(clipPara('esquivar', heroe('1H'))).toBe('Dodge_Forward');
    expect(clipPara('esquivar', heroe('1H'), { direccion: 'atras' })).toBe('Dodge_Backward');
    expect(clipPara('esquivar', heroe('1H'), { direccion: 'izquierda' })).toBe('Dodge_Left');
    expect(clipPara('esquivar', heroe('1H'), { direccion: 'derecha' })).toBe('Dodge_Right');
    expect(clipPara('golpeado', heroe('1H'), { golpe: 0 })).toBe('Hit_A');
    expect(clipPara('golpeado', heroe('1H'), { golpe: 1 })).toBe('Hit_B');
    expect(clipPara('golpeado', heroe('1H'), { golpe: 2 })).toBe('Hit_A');
    expect(clipPara('bloquear', heroe('escudo'))).toBe('Blocking');
    expect(clipPara('pocion', heroe('1H'))).toBe('Use_Item');
    expect(clipPara('despertar', esqueleto('1H'))).toBe('Skeletons_Awaken_Standing');
    expect(clipPara('burla', esqueleto('1H'))).toBe('Taunt');
    expect(clipPara('celebrar', heroe('1H'))).toBe('Cheer');
  });

  it('habilidad: por estilo, por esqueleto y forzada por clase', () => {
    expect(clipPara('habilidad', heroe('2H'))).toBe('2H_Melee_Attack_Spin');
    expect(clipPara('habilidad', heroe('magia'))).toBe('Spellcast_Long');
    expect(clipPara('habilidad', heroe('ballesta'))).toBe('2H_Ranged_Shoot');
    expect(clipPara('habilidad', heroe('doble'))).toBe('Dualwield_Melee_Attack_Stab');
    expect(clipPara('habilidad', esqueleto('1H'))).toBe('1H_Melee_Attack_Jump_Chop');
    expect(clipPara('habilidad', { ...heroe('1H'), clipHabilidad: HABILIDAD_POR_CLASE.clerigo })).toBe('Spellcast_Raise');
  });

  it('disparar según estilo', () => {
    expect(clipPara('disparar', heroe('magia'))).toBe('Spellcast_Shoot');
    expect(clipPara('disparar', heroe('ballesta'))).toBe('1H_Ranged_Shoot');
    expect(clipPara('disparar', heroe('2H'))).toBe('2H_Ranged_Shoot');
  });

  it('bucles y una vez', () => {
    expect(['reposo', 'andar', 'correr', 'bloquear'].every((e) => esBucle(e as EstadoAnim))).toBe(true);
    expect(['atacar', 'esquivar', 'morir', 'golpeado'].some((e) => esBucle(e as EstadoAnim))).toBe(false);
  });
});

describe('combo cíclico', () => {
  it('1H y escudo: diagonal → horizontal → chop → vuelve a empezar', () => {
    for (const estilo of ['1H', 'escudo'] as const) {
      expect([0, 1, 2, 3, 4].map((i) => clipAtaque(estilo, i))).toEqual([
        '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop',
        '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal',
      ]);
    }
  });
  it('2H, doble, magia y ballesta', () => {
    expect([0, 1, 2].map((i) => clipPara('atacar', heroe('2H'), { indice: i }))).toEqual([
      '2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin',
    ]);
    expect(clipAtaque('doble', 5)).toBe('Dualwield_Melee_Attack_Stab');
    expect(clipAtaque('magia', 7)).toBe('Spellcast_Shoot');
    expect(clipAtaque('ballesta', 2)).toBe('1H_Ranged_Shoot');
    for (const e of ESTILOS) expect(COMBOS[e].length).toBeGreaterThan(0);
  });
  it('índices negativos o no enteros no rompen', () => {
    expect(ciclico(-1, 3)).toBe(2);
    expect(ciclico(4.7, 3)).toBe(1);
    expect(ciclico(3, 0)).toBe(0);
  });
});

describe('pesos de locomoción', () => {
  const p: [number, number, number] = [0, 0, 0];
  const casos: [number, [number, number, number]][] = [
    [0, [1, 0, 0]], [0.25, [0.75, 0.25, 0]], [1, [0, 1, 0]], [1.5, [0, 0.5, 0.5]], [2, [0, 0, 1]],
    [-3, [1, 0, 0]], [9, [0, 0, 1]], [Number.NaN, [1, 0, 0]],
  ];
  for (const [v, esperado] of casos)
    it(`v = ${v}`, () => {
      const r = pesosLocomocion(v, p);
      expect(r).toBe(p); // escribe en la salida, sin crear arrays
      r.forEach((x, i) => expect(x).toBeCloseTo(esperado[i]!, 6));
      expect(r[0] + r[1] + r[2]).toBeCloseTo(1, 6);
    });

  it('estado según velocidad', () => {
    expect(estadoLocomocion(0.2)).toBe('reposo');
    expect(estadoLocomocion(1)).toBe('andar');
    expect(estadoLocomocion(1.8)).toBe('correr');
  });

  it('periodo común andar/correr', () => {
    expect(periodoMezcla(1, 0, 1.07, 0.8)).toBeCloseTo(1.07);
    expect(periodoMezcla(0, 1, 1.07, 0.8)).toBeCloseTo(0.8);
    expect(periodoMezcla(0.5, 0.5, 1.0, 0.8)).toBeCloseTo(0.9);
    expect(periodoMezcla(0, 0, 1.07, 0.8)).toBeCloseTo(1.07);
  });

  it('acercar a velocidad constante', () => {
    expect(acercar(0, 1, 10, 0.05)).toBeCloseTo(0.5);
    expect(acercar(0.9, 1, 10, 0.05)).toBe(1);
    expect(acercar(1, 0, 10, 0.05)).toBeCloseTo(0.5);
  });
});

describe('movimiento raíz', () => {
  it('quita el neto horizontal, conserva la forma y la altura', () => {
    const t = [0, 0.2, 0.4];
    const v = [0, 1, 0, 0.1, 1.2, -0.4, 0.5, 1, -0.65];
    const quitado = quitarDesplazamiento(t, v);
    expect(quitado).toBeCloseTo(Math.hypot(0.5, 0.65));
    expect(v[6]).toBeCloseTo(0);
    expect(v[8]).toBeCloseTo(0);
    expect(v[1]).toBe(1);
    expect(v[4]).toBe(1.2);
    expect(v[3]).toBeCloseTo(0.1 - 0.25);
    expect(v[5]).toBeCloseTo(-0.4 + 0.325);
  });
  it('pistas cortas o sin duración no se tocan', () => {
    const v = [1, 2, 3];
    expect(quitarDesplazamiento([0], v)).toBe(0);
    expect(v).toEqual([1, 2, 3]);
  });
});

describe('animador sobre AnimationMixer (clips sintéticos)', async () => {
  const THREE = await import('three');
  const { crearAnimador } = await import('../../src/actors/animator');
  function montar() {
    const raiz = new THREE.Object3D();
    const hips = new THREE.Object3D();
    hips.name = 'hips';
    raiz.add(hips);
    const clips = new Map<string, InstanceType<typeof THREE.AnimationClip>>();
    const dur: Record<string, number> = { Idle: 1, Walking_A: 1, Running_A: 0.8, '1H_Melee_Attack_Slice_Diagonal': 1, Hit_A: 0.5 };
    for (const [n, d] of Object.entries(dur))
      clips.set(n, new THREE.AnimationClip(n, d, [new THREE.NumberKeyframeTrack('hips.position[x]', [0, d], [0, 1])]));
    return crearAnimador(raiz, clips, { estilo: '1H', esqueleto: false });
  }

  it('progreso y terminado de un clip de una vez, también tras cambiar la velocidad', () => {
    const a = montar();
    const d = a.reproducir('atacar', { velocidad: 0.5 });
    expect(d).toBeCloseTo(2);
    for (let i = 0; i < 10; i++) a.update(0.05); // 0,5 s a velocidad 0,5 → 0,25 del clip
    expect(a.progreso).toBeCloseTo(0.25, 2);
    a.velocidad(2);
    for (let i = 0; i < 5; i++) a.update(0.05); // 0,25 s a velocidad 2 → +0,5
    expect(a.progreso).toBeCloseTo(0.75, 2);
    expect(a.terminado).toBe(false);
    for (let i = 0; i < 10; i++) a.update(0.05);
    expect(a.terminado).toBe(true);
    expect(a.progreso).toBe(1);
    expect(a.estado).toBe('atacar');
  });

  it('locomocion() desde un estado de una vez vuelve a la mezcla; cada fotograma solo ajusta pesos', () => {
    const a = montar();
    a.reproducir('golpeado');
    a.update(0.1);
    a.locomocion(1.2);
    expect(a.estado).toBe('andar');
    expect(a.terminado).toBe(false);
    a.update(0.1);
    a.locomocion(1.8);
    expect(a.estado).toBe('correr');
    a.reproducir('morir'); // falta Death_A en los sintéticos → Idle, con aviso
    a.locomocion(1);
    expect(a.estado).toBe('morir');
  });

  it('intervalo acumula dt y actualiza uno de cada N', () => {
    const a = montar();
    a.intervalo = 3;
    a.reproducir('atacar');
    a.update(0.1);
    a.update(0.1);
    expect(a.progreso).toBe(0);
    a.update(0.1);
    expect(a.progreso).toBeCloseTo(0.3, 2);
  });
});

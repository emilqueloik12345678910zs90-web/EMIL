// Clips de la Universal Animation Library 1 y 2 de Quaternius (CC0) que usan los personajes heroicos, y su
// correspondencia con los nombres de clip KayKit que pide el animador (clips.ts). Así el animador, el combate y la
// IA no cambian: piden «Running_A» y un héroe Quaternius reproduce «Jog_Fwd_Loop». Lógica pura, sin three.

/** Clips que se guardan en animaciones-heroicas.glb (tools/heroes.ts). */
export const CLIPS_HEROICOS = [
  'Idle_Loop',
  'Sword_Idle',
  'Idle_Shield_Loop',
  'Spell_Simple_Idle_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Sword_Regular_A',
  'Sword_Regular_B',
  'Sword_Regular_C',
  'Sword_Attack',
  'Sword_Heavy_Combo',
  'Sword_Dash',
  'Sword_Block',
  'Shield_OneShot',
  'Melee_Hook',
  'Punch_Cross',
  'Punch_Jab',
  'Spell_Simple_Shoot',
  'Spell_Simple_Enter',
  'OverhandThrow',
  'Pistol_Shoot',
  'Roll',
  'Hit_Chest',
  'Hit_Head',
  'Hit_Knockback',
  'Death01',
  'Consume',
  'Interact',
  'Yes',
  'Dance_Loop',
  'Idle_Talking_Loop',
  'Idle_FoldArms_Loop',
  'Sitting_Idle_Loop',
  'Jump_Start',
] as const;

export type ClipHeroico = (typeof CLIPS_HEROICOS)[number];

/**
 * Nombre KayKit (el que pide el animador) → clip Quaternius. Todo nombre que pueda devolver `clipPara` o los
 * combos/habilidades de clips.ts para un perfil no esqueleto debe estar aquí (lo comprueba una prueba).
 */
export const EQUIVALENCIAS_HEROICAS: Readonly<Record<string, ClipHeroico>> = {
  Idle: 'Idle_Loop',
  '2H_Melee_Idle': 'Sword_Idle',
  Unarmed_Idle: 'Idle_Loop',
  Walking_A: 'Walk_Loop',
  Running_A: 'Jog_Fwd_Loop',
  // Ataques: combo de espada A/B/C para una mano, escudo y dos manos; ganchos y estocadas para el pícaro.
  '1H_Melee_Attack_Slice_Diagonal': 'Sword_Regular_A',
  '1H_Melee_Attack_Slice_Horizontal': 'Sword_Regular_B',
  '1H_Melee_Attack_Chop': 'Sword_Regular_C',
  '1H_Melee_Attack_Stab': 'Sword_Attack',
  '2H_Melee_Attack_Slice': 'Sword_Regular_A',
  '2H_Melee_Attack_Chop': 'Sword_Attack',
  '2H_Melee_Attack_Spin': 'Sword_Heavy_Combo',
  Dualwield_Melee_Attack_Slice: 'Sword_Regular_B',
  Dualwield_Melee_Attack_Chop: 'Melee_Hook',
  Dualwield_Melee_Attack_Stab: 'Sword_Dash',
  '1H_Ranged_Shoot': 'OverhandThrow',
  '2H_Ranged_Shoot': 'Spell_Simple_Shoot',
  '2H_Ranged_Aiming': 'Spell_Simple_Enter',
  Spellcast_Shoot: 'Spell_Simple_Shoot',
  Spellcast_Long: 'Spell_Simple_Enter',
  Spellcast_Raise: 'Spell_Simple_Enter',
  Block: 'Sword_Block',
  Blocking: 'Idle_Shield_Loop',
  Block_Hit: 'Shield_OneShot',
  Dodge_Forward: 'Roll',
  Dodge_Backward: 'Roll',
  Dodge_Left: 'Roll',
  Dodge_Right: 'Roll',
  Hit_A: 'Hit_Chest',
  Hit_B: 'Hit_Head',
  Death_A: 'Death01',
  Use_Item: 'Consume',
  Cheer: 'Yes',
  Interact: 'Interact',
  Jump_Full_Short: 'Jump_Start',
  // Los héroes no usan los de esqueleto, pero si se piden caen en algo razonable.
  Skeletons_Awaken_Standing: 'Idle_Loop',
  Taunt: 'Idle_FoldArms_Loop',
};

/** Clip real para un nombre KayKit (si ya es un clip Quaternius, se devuelve tal cual). */
export function clipHeroico(nombre: string): string {
  return EQUIVALENCIAS_HEROICAS[nombre] ?? nombre;
}

/**
 * Duración (s) a la que se reajusta cada clip de una vez: la del clip KayKit equivalente, con la que Emil aprobó la
 * sensación del combate en el S25 (las esquivas, 0,5 s: la voltereta de Quaternius dura 1,47 s). Los bucles de
 * locomoción no se tocan (su ritmo va con la velocidad de marcha).
 */
export const DURACION_KAYKIT: Readonly<Record<string, number>> = {
  '1H_Melee_Attack_Slice_Diagonal': 1.00,
  '1H_Melee_Attack_Slice_Horizontal': 1.07,
  '1H_Melee_Attack_Chop': 1.07,
  '1H_Melee_Attack_Stab': 1.60,
  '2H_Melee_Attack_Slice': 1.10,
  '2H_Melee_Attack_Chop': 1.63,
  '2H_Melee_Attack_Spin': 2.40,
  Dualwield_Melee_Attack_Slice: 1.17,
  Dualwield_Melee_Attack_Chop: 1.27,
  Dualwield_Melee_Attack_Stab: 1.60,
  '1H_Ranged_Shoot': 1.07,
  '2H_Ranged_Shoot': 1.07,
  Spellcast_Shoot: 0.93,
  Spellcast_Long: 2.53,
  Spellcast_Raise: 2.10,
  Block: 1.07,
  Block_Hit: 1.07,
  Dodge_Forward: 0.50,
  Dodge_Backward: 0.50,
  Dodge_Left: 0.50,
  Dodge_Right: 0.50,
  Hit_A: 0.67,
  Hit_B: 0.87,
  Death_A: 0.80,
  Use_Item: 1.60,
  Cheer: 1.67,
  Interact: 1.30,
  Jump_Full_Short: 1.17,
  Skeletons_Awaken_Standing: 1.00,
  Taunt: 1.03,
};

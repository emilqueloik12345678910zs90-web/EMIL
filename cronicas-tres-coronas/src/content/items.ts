// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.
import type { Armadura, ObjetoMision, WeaponFamily } from './types';

export const OBJETOS_MISION: ObjetoMision[] = [
  { id: 'amuleto', nombre: 'Amuleto de la Llama Negra' },
  { id: 'fragmento', nombre: 'Fragmento de la Corona (Norhelm)' },
  { id: 'seda', nombre: 'Seda de la Reina Araña' },
  { id: 'paquete', nombre: 'Paquete sellado' },
  { id: 'libro_morvan', nombre: 'Cartas secretas del Duque' },
  { id: 'martillo', nombre: 'Martillo del clan Barbapétrea' },
  { id: 'reliquia', nombre: 'Reliquia de Santa Lumen' },
  { id: 'carta_fennick', nombre: 'Carta de Fennick' },
  // Entrega 2: Gremio de Aventureros (07_GREMIO_DE_AVENTUREROS.md) y conversaciones (docs/lore/npc/).
  { id: 'placa_cobre', nombre: 'Placa de cobre de la Brújula' },
  { id: 'gran_mapa', nombre: 'Gran Mapa de Orrin' },
  { id: 'botas_explorador', nombre: 'Botas de explorador' },
  { id: 'hacha_pequena', nombre: '«Pequeña», el hacha de Gruk' },
  { id: 'brujula_viva', nombre: 'Brújula Viva' },
  { id: 'espada_capitan', nombre: 'Espada del Capitán' },
  { id: 'cronica_paso_rojo', nombre: 'Crónica de la Batalla del Paso Rojo' },
  { id: 'flor_iliana', nombre: 'Flor iliana' },
  { id: 'carta_torvald', nombre: 'Carta de Torvald para Durgan' },
  { id: 'hierro_boveda', nombre: 'Hierro de la Bóveda Enana' },
];

/** Nombres de arma por familia y nivel (0–5). */
export const ARMAS: Record<WeaponFamily, string[]> = {
  espada: [
    'Espada corta',
    'Espada de hierro',
    'Espada de acero',
    'Espada élfica',
    'Espada de mithril',
    'Hoja dracónica',
  ],
  baston: [
    'Vara de aprendiz',
    'Bastón de roble',
    'Bastón rúnico',
    'Bastón élfico',
    'Bastón de mithril',
    'Bastón dracónico',
  ],
  dagas: [
    'Dagas oxidadas',
    'Dagas de hierro',
    'Dagas de acero',
    'Dagas élficas',
    'Dagas de mithril',
    'Colmillos dracónicos',
  ],
  maza: ['Maza de madera', 'Maza de hierro', 'Maza de acero', 'Maza élfica', 'Maza de mithril', 'Maza dracónica'],
  arco: ['Arco corto', 'Arco de caza', 'Arco largo', 'Arco élfico', 'Arco de mithril', 'Arco dracónico'],
};

/** Daño base del arma por nivel (0–5). */
export const DANO_ARMA: number[] = [2, 3, 5, 7, 9, 12];

export const ARMADURAS: Armadura[] = [
  { nivel: 0, nombre: 'Ropa de viaje', defensa: 0, color: 0x6a5a4a },
  { nivel: 1, nombre: 'Armadura de cuero', defensa: 2, color: 0x6b4423 },
  { nivel: 2, nombre: 'Cota de malla', defensa: 4, color: 0x8a8f99 },
  { nivel: 3, nombre: 'Armadura de placas', defensa: 6, color: 0xb8bcc4 },
  { nivel: 4, nombre: 'Armadura élfica', defensa: 7, color: 0x3f8a7a },
  { nivel: 5, nombre: 'Armadura de escamas', defensa: 9, color: 0x8a2a22 },
];

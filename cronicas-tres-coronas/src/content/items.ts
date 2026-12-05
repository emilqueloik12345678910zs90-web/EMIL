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

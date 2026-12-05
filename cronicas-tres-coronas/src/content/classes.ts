// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.
import type { Clase } from './types';

export const CLASES: Clase[] = [
  {
    id: 'guerrero',
    nombre: 'Guerrero',
    atributoPrincipal: 'fue',
    bonos: { fue: 3, vit: 2 },
    habilidad: { nombre: 'Torbellino', coste: 3, descripcion: 'Golpea a todos a tu alrededor (×1.6)' },
    arma: 'espada',
    aDistancia: false,
  },
  {
    id: 'mago',
    nombre: 'Mago',
    atributoPrincipal: 'int',
    bonos: { int: 4, vit: -1, car: 1 },
    habilidad: { nombre: 'Bola de fuego', coste: 4, descripcion: 'Proyectil que explota en área' },
    arma: 'baston',
    aDistancia: true,
  },
  {
    id: 'picaro',
    nombre: 'Pícaro',
    atributoPrincipal: 'agi',
    bonos: { agi: 3, car: 1 },
    habilidad: { nombre: 'Puñalada', coste: 3, descripcion: 'Saltas sobre el enemigo (×2.2)' },
    arma: 'dagas',
    aDistancia: false,
  },
  {
    id: 'clerigo',
    nombre: 'Clérigo',
    atributoPrincipal: 'fue',
    bonos: { int: 2, vit: 2, fue: 1 },
    habilidad: { nombre: 'Luz sanadora', coste: 3, descripcion: 'Te cura según tu Intelecto' },
    arma: 'maza',
    aDistancia: false,
  },
  {
    id: 'explorador',
    nombre: 'Explorador',
    atributoPrincipal: 'agi',
    bonos: { agi: 2, fue: 1, vit: 1 },
    habilidad: { nombre: 'Ráfaga', coste: 3, descripcion: 'Flechas a 3 enemigos cercanos' },
    arma: 'arco',
    aDistancia: true,
  },
];

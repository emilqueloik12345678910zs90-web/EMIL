// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.
import type { Faccion, Reino } from './types';

export const FACCIONES: Faccion[] = [
  { id: 'castelvar', nombre: 'Corona de Castelvar', color: '#e0bc5a', gremio: false },
  { id: 'norhelm', nombre: 'Reino de Norhelm', color: '#9fc3e0', gremio: false },
  { id: 'sylvaren', nombre: 'Reino de Sylvaren', color: '#7fd0b0', gremio: false },
  { id: 'grakhar', nombre: 'Clanes de Grakhar', color: '#9fbe5a', gremio: false },
  {
    id: 'lobo',
    nombre: 'Compañía del Lobo',
    color: '#c0c6cc',
    gremio: true,
    ventaja: '+2 de daño en todos tus golpes',
  },
  { id: 'colegio', nombre: 'Colegio Arcano', color: '#8c9cff', gremio: true, ventaja: '+8 de maná máximo' },
  {
    id: 'sombra',
    nombre: 'Hermandad Sombría',
    color: '#b080d8',
    gremio: true,
    ventaja: '15 % de crítico y +20 % de oro',
  },
  {
    id: 'alba',
    nombre: 'Orden del Alba',
    color: '#f0c64a',
    gremio: true,
    ventaja: 'Tus pociones curan un 40 % más',
  },
];

export const REINOS: Reino[] = [
  { id: 'castelvar', nombre: 'Reino de Castelvar' },
  { id: 'norhelm', nombre: 'Reino de Norhelm' },
  { id: 'sylvaren', nombre: 'Reino de Sylvaren' },
  { id: 'grakhar', nombre: 'Marca de Ceniza' },
];

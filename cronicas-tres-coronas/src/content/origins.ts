// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.
import type { Origen } from './types';

export const ORIGENES: Origen[] = [
  {
    id: 'soldado',
    nombre: 'Soldado veterano',
    descripcion: 'Serviste diez años en la guardia de Castelvar.',
    bonos: { fue: 1 },
    reputacion: { castelvar: 10 },
    oro: 25,
    armadura: 1,
  },
  {
    id: 'erudito',
    nombre: 'Erudito errante',
    descripcion: 'Viajas de biblioteca en biblioteca buscando la verdad.',
    bonos: { int: 1 },
    reputacion: { colegio: 10 },
    oro: 35,
  },
  {
    id: 'ladron',
    nombre: 'Ladronzuelo de callejón',
    descripcion: 'Creciste robando bolsas en los mercados.',
    bonos: { agi: 1 },
    reputacion: { sombra: 10 },
    oro: 70,
  },
  {
    id: 'peregrino',
    nombre: 'Peregrino del Alba',
    descripcion: 'Caminas de templo en templo cumpliendo una promesa.',
    bonos: { vit: 1 },
    reputacion: { alba: 10 },
    oro: 20,
    pociones: 2,
  },
  {
    id: 'mercenario',
    nombre: 'Mercenario del norte',
    descripcion: 'Has vendido tu espada en tres guerras.',
    bonos: { fue: 1 },
    reputacion: { lobo: 10, norhelm: 5 },
    oro: 40,
  },
  {
    id: 'nomada',
    nombre: 'Nómada de la Marca',
    descripcion: 'Creciste entre las cenizas y los clanes orcos.',
    bonos: { car: 1 },
    reputacion: { grakhar: 15 },
    oro: 30,
  },
];

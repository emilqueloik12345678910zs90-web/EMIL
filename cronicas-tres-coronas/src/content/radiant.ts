// Plantillas de encargos radiantes (portadas de genRad en docs/prototipo/js/main.js).
// Marcadores: {asentamiento} {direccion} {presa} {cantidad} {mazmorra} {npc} {destino}
import type { PlantillaRadiante } from './types';

export const PLANTILLAS_RADIANTES: PlantillaRadiante[] = [
  {
    id: 'caza',
    nombre: 'Caza',
    peso: 2,
    titulo: 'Caza: {presa}s al {direccion} de {asentamiento}',
    descripcion: 'Los vecinos de {asentamiento} piden ayuda contra {presa}s que rondan los caminos.',
    objetivo: 'Mata {cantidad} × {presa} al {direccion} de {asentamiento}',
    presasPorBioma: {
      pradera: ['Lobo'],
      bosque: ['Araña gigante', 'Oso'],
      nieve: ['Lobo de escarcha', 'Troll de escarcha'],
      ceniza: ['Orco renegado'],
    },
  },
  {
    id: 'recompensa',
    nombre: 'Recompensa',
    peso: 1,
    titulo: 'Recompensa: cabecilla bandido al {direccion} de {asentamiento}',
    descripcion: 'Un cabecilla bandido ha montado un campamento junto al camino.',
    objetivo: 'Mata al cabecilla bandido al {direccion} de {asentamiento}',
  },
  {
    id: 'limpieza',
    nombre: 'Limpieza',
    peso: 1,
    titulo: 'Limpieza: {mazmorra}',
    descripcion: 'Algo se ha instalado de nuevo en {mazmorra}. Hay que acabar con su señor.',
    objetivo: 'Derrota al jefe de {mazmorra}',
  },
  {
    id: 'correo',
    nombre: 'Correo',
    peso: 1,
    titulo: 'Correo: carta para {npc}',
    descripcion: 'Un vecino de {asentamiento} necesita que alguien lleve una carta a {npc}, en {destino}.',
    objetivo: 'Entrega la carta a {npc} en {destino}',
    respuestas: [
      '¡Por fin noticias! Gracias, viajero.',
      '¿Una carta? ¿De quién…? Ah. Gracias.',
      'Llevaba semanas esperando esto. Toma, por las molestias.',
    ],
  },
];

/** Recompensas de los encargos (fórmulas del prototipo). `nivel` = nivel de amenaza de la zona. */
export const RECOMPENSA_RADIANTE = {
  caza: { oroBase: 20, oroPorNivel: 18, oroPorPresa: 4, xpBase: 15, xpPorNivel: 12 },
  recompensa: { oroBase: 50, oroPorNivel: 25, xpBase: 30, xpPorNivel: 14, reputacion: 5 },
  limpieza: { oroBase: 60, oroPorNivel: 35, xpBase: 40, xpPorNivel: 20 },
  correo: { oroBase: 25, unidadesDistanciaPorOro: 6, xp: 20 },
} as const;

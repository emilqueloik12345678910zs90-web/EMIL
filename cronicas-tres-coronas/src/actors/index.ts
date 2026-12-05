// API pública de actores (modelos KayKit animados).
export type {
  Animador,
  CargadorPersonajes,
  Direccion,
  EstadoAnim,
  EstiloArma,
  IdModelo,
  ModeloActor,
  Objetivo,
  OpcionesAnim,
  OpcionesModelo,
} from './types';
export { crearCargadorPersonajes, ESCALA_KAYKIT } from './loader';
export type { CargadorPersonajesKayKit, OpcionesCargador } from './loader';
export { crearAnimador, FUNDIDO, FUNDIDO_ESQUIVA, FUNDIDO_VUELTA } from './animator';
export type { AnimadorKayKit } from './animator';
export { clipPara, COMBOS, HABILIDAD_POR_CLASE, HABILIDAD_POR_ESTILO, pesosLocomocion } from './clips';
export type { PerfilClips } from './clips';

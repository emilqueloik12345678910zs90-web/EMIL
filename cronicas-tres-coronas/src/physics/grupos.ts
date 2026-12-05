// Grupos de colisión de Rapier (16 bits de pertenencia << 16 | 16 bits de filtro).
// Escenario: pertenece a 0x0001. Personajes: pertenecen a 0x0002 y solo chocan con el escenario.
const GRUPO_ESCENARIO = 0x0001;
const GRUPO_PERSONAJE = 0x0002;
/** Follaje (copas de árbol): no frena a nadie, pero la cámara no lo atraviesa. */
const GRUPO_FOLLAJE = 0x0004;
export const GRUPOS_FOLLAJE = (GRUPO_FOLLAJE << 16) | 0xffff;
/** Consultas de la cámara: escenario + follaje. */
export const CONSULTA_CAMARA = (0xffff << 16) | GRUPO_ESCENARIO | GRUPO_FOLLAJE;
export const GRUPOS_ESCENARIO = (GRUPO_ESCENARIO << 16) | 0xffff;
export const GRUPOS_PERSONAJE = (GRUPO_PERSONAJE << 16) | GRUPO_ESCENARIO;
/** Filtro de consultas que solo ve el escenario (los personajes quedan fuera). */
export const CONSULTA_ESCENARIO = (0xffff << 16) | GRUPO_ESCENARIO;

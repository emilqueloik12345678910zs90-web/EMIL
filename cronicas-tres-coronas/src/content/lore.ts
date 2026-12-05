// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.

export const LORE = 'Hace trescientos años, los reinos de Castelvar, Norhelm y Sylvaren unieron sus ejércitos en la Guerra de las Escamas y sellaron al dragón Ignaroth bajo el Pico Ceniciento. Para que nadie pudiera romper el sello, la Corona de las Tres Escamas se partió en tres fragmentos y cada reino guardó el suyo. Hoy el viejo rey de Castelvar ha muerto, su hija Isolde aún no ha sido coronada, el Duque Morvan gobierna como regente… y los wyverns han vuelto a volar sobre las aldeas.';

/** Escena de apertura de una partida nueva (de main.js del prototipo). */
export const INTRO = {
  titulo: 'Robledo, al amanecer',
  texto:
    'El humo todavía sube de la casa de los Ferrán. Llegaste anoche, justo cuando una sombra alada cruzaba el cielo escupiendo fuego. Ahora los vecinos te miran con desconfianza y esperanza a la vez. La alcaldesa Marta está en la plaza. Quizá deberías hablar con ella.',
  asentamiento: 'robledo',
  hora: 7.25,
  misionInicial: 'main1',
} as const;

/** Precios fijos de servicios (prototipo). */
export const SERVICIOS = {
  cama: 10,
  bendicion: 15,
  pocionVida: 15,
  pocionMana: 18,
} as const;

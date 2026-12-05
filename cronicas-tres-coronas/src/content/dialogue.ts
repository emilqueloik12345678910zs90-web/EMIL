// Portado de docs/prototipo/js/data.js (Valdoria pasa a llamarse Castelvar). Se edita a mano a partir de aquí.
import type { Conversacion, RoleId, Rumor } from './types';

/** Frases genéricas por oficio (vecinos y relleno). */
export const FRASES_POR_OFICIO: Partial<Record<RoleId, string[]>> = {
  guardia: [
    'Mantente fuera de problemas, viajero.',
    'Si ves a alguien con amuletos negros, avísanos.',
    'Las calles están tranquilas… por ahora.',
    'Hice guardia toda la noche. No me hagas hablar.',
  ],
  aldeano: [
    'Buen día.',
    '¿Eres nuevo por aquí?',
    'No hables muy alto, que el Duque tiene oídos en todas partes.',
    'Mi primo vio un wyvern. Bueno, eso dice él.',
  ],
  granjero: ['La cosecha viene floja este año.', '¿Has visto lobos por el camino?', 'Trabajo de sol a sol, ¿y tú?'],
  pescador: ['El lago anda revuelto.', 'Hoy no pica nada.'],
  minero: ['La mina era nuestra vida.', 'Malditos goblins.'],
  mercader: ['¡Precios justos para gente honrada!', 'Los caminos están peligrosos; los precios suben.'],
  guerrero: ['¿Me miras, pielblanda?', 'La fuerza manda. Siempre.', 'Urza nos guía.'],
  cazador: ['El bosque habla, si sabes escuchar.', 'Hay rastros de bestias por todas partes.'],
  mago: ['Silencio, estoy calculando.', 'La magia no es un juego.'],
  sacerdote: ['Que la luz te acompañe.'],
  herrero: ['El acero no se forja solo.'],
  tabernero: ['¿Qué te pongo?'],
  noble: ['¿Sí?'],
  bardo: ['♪'],
  ladron: ['…'],
  viajero: ['¡Buen camino!'],
  alcalde: ['¿Sí?'],
};

/** Rumores reactivos a las banderas del mundo. */
export const RUMORES: Rumor[] = [
  { texto: 'Dicen que un wyvern quemó una casa en Robledo. ¡Un wyvern, en pleno reino!', invalida: 'acto1' },
  { texto: 'La banda de Garra asalta caravanas en el camino del sur.', invalida: 'garra' },
  {
    texto: '¿Te enteraste? Alguien acabó con Garra el Bandido. Los caminos están más seguros.',
    requiere: 'garra',
  },
  { texto: 'El Duque Morvan dobló los impuestos otra vez.', reino: 'castelvar' },
  { texto: 'La reina Isolde aún no ha sido coronada. Hay quien dice que nunca lo será.', reino: 'castelvar' },
  { texto: 'El rey Bjarn no confía en Castelvar desde que murió el viejo rey.', reino: 'norhelm' },
  { texto: 'Los trolls bajan de las montañas cada invierno, pero este año son más.', reino: 'norhelm' },
  { texto: 'Los elfos del Colegio no paran de estudiar el cielo del este.', reino: 'sylvaren' },
  { texto: 'Los cultistas de la Llama Negra rondan la Marca. Visten de rojo y queman lo que tocan.' },
  { texto: 'Los muertos del Túmulo de Escarcha se han despertado.', requiere: 'acto1b' },
  { texto: 'Se habla de un aventurero que cruza los reinos con un amuleto maldito.', requiere: 'amuleto' },
  { texto: 'Dicen que el fragmento de la Corona del norte ha sido recuperado.', requiere: 'fragmento' },
  { texto: 'Han visto wyverns sobre la Marca de Ceniza. Algunos dicen que algo más grande vuela con ellas.' },
];

/** Conversaciones entre dos NPC que el jugador puede oír. */
export const CONVERSACIONES: Conversacion[] = [
  {
    lineas: [
      '¿Oíste lo de Robledo? Un wyvern quemó la casa de los Ferrán.',
      'Dragones otra vez… mi abuela decía que volverían.',
    ],
  },
  { lineas: ['El pan está carísimo este mes.', 'Culpa del Duque y sus impuestos.'] },
  { lineas: ['¿Vas a ir a la coronación?', '¿Qué coronación? Llevan meses aplazándola.'] },
  { lineas: ['Anoche oí lobos muy cerca de la muralla.', 'Cierra bien la puerta, entonces.'] },
  {
    lineas: [
      'Mi hijo quiere unirse a la Compañía del Lobo.',
      'Mejor que aprenda un oficio. Los mercenarios mueren jóvenes.',
    ],
  },
  { lineas: ['¿Has visto al encapuchado del mercado?', 'Sí. No me gusta nada su mirada.'] },
  { lineas: ['Los elfos se creen mejores que nadie.', 'Bueno… viven quinientos años. Algo sabrán.'] },
  { lineas: ['La cerveza de la taberna está aguada.', 'Siempre lo ha estado. Por eso es barata.'] },
  {
    lineas: ['Dicen que en la Marca los orcos pelean con osos por diversión.', 'Y que los osos a veces ganan.'],
  },
  { lineas: ['¿Crees que la reina Isolde gobernará bien?', 'Mejor que el Duque, seguro.'] },
  { lineas: ['Mañana voy al lago a pescar.', 'Ten cuidado con la bestia de la orilla.'] },
  { lineas: ['La mina sigue cerrada.', 'Sin la mina, Escarcha morirá este invierno.'] },
];

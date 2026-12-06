// Entrega 2 · NPC nuevos del Gremio de Aventureros y la Compañía Azul (07_GREMIO_DE_AVENTUREROS.md y docs/lore/npc/).
// Datos validados que el juego aún no usa: al activarlos, pasarlos a NPCS.
import type { Npc } from './types';

/** Ruta de mundo vivo de la Compañía Azul (usa el Atajo del Robledal). */
const RUTA_COMPANIA_AZUL = ['castelvar', 'robledo', 'grakhar', 'castelvar', 'norhelm', 'escarcha', 'lunargenta', 'castelvar'];

export const NPCS_NUEVOS: Npc[] = [
  {
    id: 'valeria',
    nombre: 'Maestra Valeria Cruzcaminos',
    raza: 'humano',
    oficio: 'aventurero',
    asentamiento: 'castelvar',
    trabajo: 'gremio',
    color: 0x7a4a2a,
    horario: [
      { desde: 0, lugar: 'home' },
      { desde: 8, lugar: 'gremio' },
      { desde: 20, lugar: 'taberna' },
      { desde: 23, lugar: 'home' },
    ],
    biografia:
      'Líder de la Brújula. Exploró ruinas en los cuatro reinos durante veinte años hasta que la Reina Araña le arrancó la pierna izquierda.',
    saludos: ['Otro valiente. Mira el tablón y vuelve vivo.', 'Los muertos no pagan la comisión, así que no te mueras.'],
    rumores: ['Con tanto wyvern, el gremio nunca ha tenido tanto trabajo ni tan pocos aventureros vivos.'],
    encargos: true,
  },
  {
    id: 'tobias',
    nombre: 'Tobías Tinta',
    raza: 'mediano',
    oficio: 'escriba',
    asentamiento: 'castelvar',
    trabajo: 'gremio',
    color: 0x3a4a6a,
    horario: [
      { desde: 0, lugar: 'home' },
      { desde: 8, lugar: 'gremio' },
      { desde: 19, lugar: 'taberna' },
      { desde: 22, lugar: 'home' },
    ],
    biografia:
      'Registrador de la Brújula desde hace doce años. Ha registrado a más de dos mil aventureros y apunta en un cuaderno aparte cuántos vuelven.',
    saludos: ['¿Vienes a registrarte o a cobrar? Las dos cosas me alegran.', '¡Cuidado con los pergaminos! Están ordenados. Más o menos.'],
    rumores: ['Vuelven siete de cada diez. Quiero que vuelvan ocho.'],
  },
  {
    id: 'nessa',
    nombre: 'Nessa Ojo de Halcón',
    raza: 'elfo',
    oficio: 'aventurero',
    asentamiento: 'lunargenta',
    trabajo: 'gremio',
    color: 0x8a6a3a,
    biografia:
      'Jefa de la oficina de la Brújula en Lunargenta. Fue compañera de Orrin Pasolargo durante cuarenta años y es la única que lee parte de su Gran Mapa.',
    saludos: ['La Brújula de Lunargenta está abierta. Las arañas, por desgracia, también.', 'No miro con los dos ojos, pero te veo bien.'],
    rumores: ['Las arañas del este cantan más fuerte cada noche, y nadie quiere ir a las Raíces.'],
    encargos: true,
  },
  {
    id: 'kael',
    nombre: 'Kael Dorna',
    raza: 'humano',
    oficio: 'aventurero',
    asentamiento: 'castelvar',
    color: 0x2a4a8a,
    ruta: RUTA_COMPANIA_AZUL,
    biografia:
      'Líder de la Compañía Azul, hijo de un caballero arruinado de Castelvar. Quiere devolver el honor a su apellido a base de contratos.',
    saludos: ['La Compañía Azul saluda a la competencia.', 'Si buscas el contrato de jefe, llegas tarde.'],
    rumores: ['Somos rango Plata. Tobías dice que hay mejores. Tobías se equivoca.'],
  },
  {
    id: 'mirta',
    nombre: 'Mirta',
    raza: 'enano',
    oficio: 'aventurero',
    asentamiento: 'castelvar',
    color: 0x6a3a2a,
    ruta: RUTA_COMPANIA_AZUL,
    biografia: 'Enana de Escarcha, ballestera de la Compañía Azul. Dejó la mina antes de la caída y no se lo perdona.',
    saludos: ['Abuela y yo te estamos mirando.', 'Habla rápido, que tenemos camino.'],
    rumores: ['Mientras haya goblins en Hondaroca, Escarcha no es un pueblo: es una espera.'],
  },
  {
    id: 'fenn',
    nombre: 'Fenn',
    raza: 'elfo',
    oficio: 'aventurero',
    asentamiento: 'castelvar',
    color: 0x4a6ab0,
    ruta: RUTA_COMPANIA_AZUL,
    biografia: 'Mago elfo de solo cuarenta años, expulsado del Colegio por impaciente. El más joven y el más temerario de la Compañía Azul.',
    saludos: ['¡Hola! No toques nada que eche humo.', '¿Quieres ver un hechizo? No, mejor no.'],
    rumores: ['En el Colegio hay libros que arden solos. Lo sé por experiencia.'],
  },
  {
    id: 'gruk',
    nombre: 'Gruk',
    raza: 'orco',
    oficio: 'aventurero',
    asentamiento: 'castelvar',
    color: 0x5a7a3a,
    ruta: RUTA_COMPANIA_AZUL,
    biografia: 'Orco de Grakhar que se fue a ver mundo. Cocina, cuenta chistes y lleva un hacha enorme llamada «Pequeña».',
    saludos: ['¡Amigo! ¿Has comido? Tienes cara de no haber comido.', 'Pequeña te saluda. Pequeña es mi hacha.'],
    rumores: ['En la Hoguera Grande de Grakhar asan la mejor carne del valle. Di que vas de parte de Gruk.'],
  },
];

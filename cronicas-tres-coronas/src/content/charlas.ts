// Entrega 2 · Conversaciones de los NPC con nombre (docs/lore/npc/, formato en 00_FORMATO.md): tres opciones por NPC
// (1 Conocerle, 2 El mundo, 3 Lo personal) con condición, tirada y efecto, y la afinidad (−10…+10).
// Datos validados que el juego aún no usa. Respuestas de 4 frases como máximo (lo comprueba el validador).
// Las del Acto II (06_ACTO_II.md) quedan fuera hasta que existan sus NPC.
import type { CharlaNpc, ReglasAfinidad, Requisito } from './types';

export const AFINIDAD: ReglasAfinidad = { min: -10, max: 10, inicial: 0, umbralAmistad: 5, descuento: 0.05 };

// Atajos para escribir condiciones.
const bandera = (b: string): Requisito => ({ tipo: 'bandera', bandera: b });
const no = (r: Requisito): Requisito => ({ tipo: 'no', requisito: r });
const algunoDe = (...opciones: Requisito[]): Requisito => ({ tipo: 'algunoDe', opciones });
const afinidad = (minimo: number, npc?: string): Requisito => (npc ? { tipo: 'afinidad', minimo, npc } : { tipo: 'afinidad', minimo });
const mision = (m: string, estado: 'empezada' | 'noEmpezada' | 'terminada' | 'noTerminada'): Requisito => ({ tipo: 'mision', mision: m, estado });
const minaLiberada = algunoDe(mision('mina1', 'terminada'), mision('lobo2', 'terminada'));

/** Consejos de Tobías (opción 2), uno al azar. */
export const CONSEJOS_TOBIAS = [
  'Las arañas odian el fuego.',
  'Esquiva cuando brillen los ojos de los muertos.',
  'Nunca entres en una cripta de noche si puedes ir de día.',
  'Los lobos se agachan antes de saltar. Tú no te agaches: apártate.',
  'Lleva siempre una poción más de las que crees que necesitas.',
  'Los trolls se curan solos, salvo con fuego.',
  'Si un bandido levanta el arma por encima del hombro, ya vas tarde.',
  'Un contrato fácil que paga mucho no es un contrato fácil.',
  'Cuando el culto enciende las manos de negro, no esperes a ver qué pasa.',
  'Vuelve a cobrar. Los muertos no cobran, y a mí me estropean la media.',
];

export const CHARLAS: CharlaNpc[] = [
  // ---------------- Castelvar (01_CASTELVAR.md) ----------------
  {
    npc: 'isolde',
    historia:
      'Nació en el 279 DS y su madre murió en el parto. Se negó dos veces a casarse con un príncipe del norte y de joven se escapaba a Robledo. Rodrik le enseña a pelear de noche en secreto. Vio las uñas ennegrecidas de su padre muerto y sabe que Morvan ha comprado a cuatro de los siete consejeros.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo es ser reina sin corona?',
        respuesta: {
          texto:
            'Es firmar decretos que otro decide. Es sonreír al consejo mientras me explican mi propio reino. Pero el pueblo me saluda por la calle, y eso no lo compra nadie.',
          efectos: { afinidad: { isolde: 1 } },
        },
        limite: 'unaVez',
      },
      {
        numero: 2,
        pregunta: '¿Qué pensáis del Duque Morvan?',
        respuesta: {
          texto: 'Mi tío lejano es elegante, generoso y paciente. Demasiado paciente. Un hombre que espera tanto tiempo, ¿qué está esperando?',
        },
        variantes: [{ si: bandera('morvan_expuesto'), texto: 'Ya sabemos lo que esperaba. Y yo no pienso esperar más.' }],
      },
      {
        numero: 3,
        pregunta: 'Vi vuestras manos. Tenéis callos de espada.',
        requiere: [afinidad(3)],
        tirada: { atributo: 'agi', cd: 12, fallo: { texto: 'Tengo muchas cosas en las manos. Plumas, sobre todo.' } },
        respuesta: {
          texto:
            '…Nadie se había dado cuenta. Rodrik me enseña de noche. Si alguna vez quieren quitarme el trono a la fuerza, no lo tendrán fácil. Guárdame el secreto.',
          efectos: { banderas: ['isolde_espada'], afinidad: { isolde: 2 } },
        },
      },
    ],
  },
  {
    npc: 'morvan',
    historia:
      'Nació en una rama pobre de la familia real y aprendió que todo el mundo tiene un precio. Hizo fortuna prestando a nobles arruinados. Hace veinte años conoció a Vharek y vio en Ignaroth el arma definitiva. Mató a Aldric III con lágrima de ceniza a través de un criado y lleva un broche de llama negra pulida.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Quién sois, exactamente?',
        respuesta: {
          texto:
            'Un servidor de la Corona, nada más. Primo lejano del difunto rey, administrador de sus bienes hasta que la reina esté… preparada. ¿Y vos? Los forasteros siempre tenéis historias interesantes.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Cómo va el reino?',
        respuesta: {
          texto:
            'Como una partida de ajedrez: cada pieza en su sitio, aunque los peones no lo entiendan. Hay bandidos, wyverns, miedo. El miedo, bien administrado, mantiene el orden.',
        },
      },
      {
        numero: 3,
        pregunta: 'Bonito broche. ¿De qué piedra es?',
        requiere: [bandera('amuleto')],
        respuesta: {
          accion: 'Morvan cubre el broche con la mano y sonríe sin alegría.',
          texto: 'Ónice del sur. Un regalo de familia. Hay preguntas que un viajero prudente no hace dos veces.',
          efectos: { banderas: ['morvan_sospecha'], nota: 'Morvan vigila al jugador: aparece un espía en la siguiente ciudad.' },
        },
      },
    ],
  },
  {
    npc: 'aldo',
    historia:
      'Entró en palacio a los trece años y ha servido a dos reyes. Le llevó la leche al rey la noche antes de enfermar y teme que lo culpen. En la luna de Niebla vio a Morvan abrir la poterna del jardín a un encapuchado con un amuleto negro, y no lo ha contado.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto tiempo lleváis en palacio?',
        respuesta: {
          texto:
            'Treinta años, señor… o señora. Treinta años y cuatrocientas doce llaves. Las cuento cada noche. Es lo único que me deja dormir.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué se dice en la corte?',
        respuesta: {
          texto:
            'Se dice poco y se calla mucho. El consejo se reúne sin la reina. Hay criados nuevos que nadie contrató… Perdonad, no debería hablar.',
        },
      },
      {
        numero: 3,
        pregunta: 'Visteis algo, ¿verdad? Podéis confiar en mí.',
        requiere: [algunoDe({ tipo: 'reputacion', faccion: 'castelvar', minimo: 20 }, bandera('fr_isolde'))],
        tirada: { atributo: 'car', cd: 13, fallo: { texto: 'No vi nada. Nunca veo nada.' } },
        respuesta: {
          accion: 'Aldo cierra la puerta.',
          texto:
            'En la luna de Niebla, el Duque abrió la poterna del jardín a un encapuchado. Llevaba un amuleto que brillaba en negro. Hablaron de «la tercera escama». Por la reina, no digáis que fui yo.',
          efectos: { banderas: ['aldo_testigo'] },
        },
      },
    ],
  },
  {
    npc: 'rodrik',
    historia:
      'Hijo de un herrero de Vadoclaro, ganó la capitanía por pura terquedad tras veinte años en la frontera. Su hermano menor, Lenn, cabalga con la banda de Garra y Rodrik lo sabe desde hace un mes. Es leal a Isolde, la única de la familia real que le preguntó el nombre de sus hijos, Maela y Corin.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo llegasteis a capitán?',
        respuesta: {
          texto:
            'Diciendo que sí cuando todos decían que no. Veinte años en la frontera, tres flechas en el cuerpo y un Duque que me paga tarde. Así se llega.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Cómo están los caminos?',
        respuesta: {
          texto: 'Peor cada semana. Bandidos en el sur, wyverns en el este, y mis hombres pidiendo permiso para cada patrulla.',
        },
        variantes: [{ si: bandera('garra'), texto: 'Desde que cayó Garra, el camino del sur respira. Te debo una.' }],
      },
      {
        numero: 3,
        pregunta: 'Hay un hombre en la banda de Garra que se parece a vos.',
        requiere: [algunoDe(bandera('garra'), bandera('lenn_visto'))],
        respuesta: {
          accion: 'Rodrik baja la voz.',
          texto:
            'Lenn. Mi hermano pequeño. Si sigue vivo… gracias por decírmelo. Si lo mataste, no quiero saberlo hoy.',
        },
        variantes: [
          { si: bandera('lenn_vivo'), efectos: { dar: 'espada_capitan', afinidad: { rodrik: 4 } } },
          {
            si: bandera('lenn_muerto'),
            efectos: { afinidad: { rodrik: -2 }, nota: 'Rodrik no vuelve a pedir ayuda personal al jugador.' },
          },
        ],
      },
    ],
  },
  {
    npc: 'durgan',
    historia:
      'Nació en Escarcha hace 142 años, tercer hijo del jefe del clan Barbapétrea. La noche en que cayó Hondaroca debía vigilar la galería del martillo y estaba en La Pala Rota ganando una apuesta. Se exilió a Castelvar por vergüenza y cada noche golpea un yunque vacío.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Un enano tan lejos de su mina?',
        respuesta: {
          texto:
            '¡Por mis barbas, qué pregunta! Un enano va donde le lleva el hierro. Y a veces donde le lleva la vergüenza. Hoy no quiero hablar de la segunda.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué tal el negocio?',
        respuesta: {
          texto:
            '¡Bueno! Demasiado bueno. Con los wyverns todos quieren espadas y nadie quiere esperar a que se enfríen. Si quieres filo de verdad, vuelve con hierro de Norhelm.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Qué pasó la noche que cayó la mina?',
        requiere: [algunoDe(afinidad(4), mision('martillo', 'empezada'))],
        respuesta: {
          accion: 'Durgan deja el martillo.',
          texto:
            'Estaba borracho, muchacho. Borracho y ganando una apuesta, mientras mis primos morían. Si me traes el martillo del clan, no me devuelves solo un martillo: me devuelves el nombre.',
          efectos: { afinidad: { durgan: 2 }, nota: 'Al completar «martillo», forja gratis un arma de nivel superior.' },
        },
      },
    ],
  },
  {
    npc: 'mirela',
    historia:
      'Hija de una curandera expulsada de Robledo por bruja. Abrió la botica hace catorce años y media corte le compra en secreto. Tres semanas antes de la muerte del rey vendió lágrima de ceniza a un chico de recados de palacio, y al ver las uñas negras del rey lo supo.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo aprendiste alquimia?',
        respuesta: {
          texto:
            'De mi madre, que sabía más que cualquier sacerdote. La echaron de Robledo por bruja. Ahora los mismos que la echaron me compran a mí. Qué cosas, ¿eh?',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué se cuenta en la ciudad?',
        respuesta: {
          texto:
            'La mitad de la corte está enferma de miedo y la otra mitad de ambición. Las dos cosas se curan con valeriana, si te interesa.',
          efectos: { rumorDelDia: true },
        },
      },
      {
        numero: 3,
        pregunta: 'Hablemos de la muerte del rey.',
        requiere: [algunoDe(bandera('fragmento'), bandera('aldo_testigo'))],
        tirada: { atributo: 'int', cd: 13, fallo: { texto: 'Murió de fiebre. Como todo el mundo.' } },
        respuesta: {
          accion: 'Mirela palidece.',
          texto:
            'Vendí lágrima de ceniza tres semanas antes, a un chico de recados con librea de palacio. Pagó el triple. Las uñas del rey… estaban negras. Ayúdame a encontrar al chico.',
          efectos: { banderas: ['mirela_confiesa'], nota: 'Abre la misión del Acto II «El veneno del rey».' },
        },
      },
    ],
  },
  {
    npc: 'teodora',
    historia:
      'Novicia huérfana que llegó a Custodia del Archivo del Alba. Allí encontró la crónica real de la Batalla del Paso Rojo: los orcos de Grakh arrancaron la segunda escama y el Templo lo ocultó. Lleva veinte años dudando entre su Orden y la verdad. Es madrina de Isolde.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo llegasteis a ser Madre del Alba?',
        respuesta: {
          texto:
            'Por no saber decir que no a nadie que llamara a la puerta. Primero fueron huérfanos, luego enfermos, luego obispos. Santa Lumen decía que la luz no elige a quién alumbra.',
        },
      },
      {
        numero: 2,
        pregunta: 'Habladme de la Guerra de las Escamas.',
        respuesta: {
          texto:
            'Tres reinos se unieron contra el dragón. Santa Lumen arrancó la tercera escama y murió en el intento. Así se cuenta.',
        },
        variantes: [{ si: bandera('verdad_publica'), texto: 'Cuatro pueblos lucharon. Ahora lo sabe todo el mundo. Ya era hora.' }],
      },
      {
        numero: 3,
        pregunta: '«Así se cuenta». ¿Y cómo fue en realidad?',
        requiere: [algunoDe({ tipo: 'reputacion', faccion: 'alba', minimo: 15 }, bandera('grakh_rescatado'))],
        respuesta: {
          accion: 'Teodora suspira.',
          texto:
            'Los orcos de Grakh arrancaron la segunda escama. Los reyes no les dieron nada y el Templo lo calló. Tengo la crónica. Si la verdad sale, el Templo sangrará… y quizá el valle sane.',
          efectos: { dar: 'cronica_paso_rojo', nota: 'La crónica sirve para la decisión «verdad_publica» del Acto II.' },
        },
      },
    ],
  },
  {
    npc: 'fennick',
    historia:
      'Hijo de un cocinero mediano, recorrió los cuatro reinos con su laúd. Hace siete años vio a Sylwen acertar a una manzana a cien pasos y se enamoró. Le ha escrito ochenta y tres cartas en verso sin respuesta. En las tabernas es un genio; con Sylwen se queda sin palabras.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Siempre has sido bardo?',
        respuesta: {
          texto:
            'Desde que mi primera canción me salvó de una paliza en una taberna orca. Dicen que la música amansa a las fieras; a esa fiera la hizo llorar. ¡Ochenta monedas de propina!',
        },
      },
      {
        numero: 2,
        pregunta: 'Cántame algo.',
        respuesta: {
          accion: 'Fennick toca quince segundos de la «Balada de las tres reinas».',
          texto: 'Ilunë, Edda, Isolde… Las reinas mueren jóvenes en las canciones. Espero equivocarme con la tercera.',
          efectos: { mejora: { tipo: 'xp', porcentaje: 5, minutos: 60 }, nota: 'Suena la balada (audio).' },
        },
        limite: 'unaVezAlDia',
      },
      {
        numero: 3,
        pregunta: 'Háblame de Sylwen.',
        requiere: [mision('carta', 'noEmpezada')],
        respuesta: {
          texto:
            'Sylwen. Ojos de bosque, flechas de verdad. No me contesta, pero tampoco me devuelve las cartas, ¿lo entiendes? ¡Eso es esperanza!',
          efectos: { empiezaMision: 'carta' },
        },
      },
    ],
  },
  {
    npc: 'varo',
    historia:
      'Creció en el Callejón de los Ratones y aprendió que los secretos valen más que el oro. A los veinticinco unió la Hermandad Sombría con tres reglas. Un criado le pasa copias de la correspondencia de Morvan, que escribe a alguien en el este, y necesita a alguien de fuera para robar los originales.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿A qué te dedicas?',
        respuesta: {
          texto:
            'A preguntar a qué se dedica la gente. ¿Y tú? No contestes, ya lo sé: llevas barro de Robledo en las botas y la mirada de alguien que necesita dinero.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué pasa en la ciudad que nadie cuenta?',
        respuesta: {
          texto:
            'Que los guardias cobran dos sueldos, que el consejo vota antes de reunirse y que alguien compra piedras negras en el puerto del lago. ¿Cuál de las tres te interesa?',
        },
      },
      {
        numero: 3,
        pregunta: 'Quiero entrar en la Hermandad.',
        requiere: [
          { tipo: 'reputacion', faccion: 'sombra', minimo: 0 },
          // «No ser enemigo de Castelvar»: reputación de −20 o más.
          { tipo: 'reputacion', faccion: 'castelvar', minimo: -20 },
        ],
        respuesta: {
          texto:
            'Tres reglas: no matamos por encargo, no robamos a los pobres y no traicionamos a un hermano. Rompe una y desapareces. Empieza llevando un paquete sin preguntar.',
          efectos: { empiezaMision: 'som1' },
        },
      },
    ],
  },
  {
    npc: 'brena',
    historia:
      'Heredó El Grifo Dorado de su marido Hal, que murió riéndose de un chiste malo. Conoce a todos los clientes, sus deudas y sus amoríos. Desde que Varo la libró de los matones del Duque, le pasa todo lo que oye. Su hijo Pip quiere ser aventurero de la Brújula.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto llevas con la taberna?',
        respuesta: {
          texto:
            'Veinte años, cielo, diez de ellos sola. Mi Hal se murió riéndose de un chiste de enanos. Al menos se fue contento. El chiste era malísimo.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué se oye últimamente?',
        respuesta: { texto: 'Y no te lo he dicho yo.', efectos: { rumorDelDia: true } },
      },
      {
        numero: 3,
        pregunta: 'Tu hijo Pip quiere unirse a la Brújula, ¿no?',
        requiere: [bandera('gremio_registrado')],
        respuesta: {
          texto:
            '¡No me lo recuerdes! Si te lo encuentras en el gremio, cuídamelo. Si vuelve entero, aquí no pagas una jarra en tu vida.',
          efectos: {
            banderas: ['pip_gremio'],
            nota: 'Pip aparece en La Rosa de los Vientos; un contrato con él da cerveza gratis para siempre en el Grifo.',
          },
        },
      },
    ],
  },
  {
    npc: 'valeria',
    historia:
      'Hija de pescadores de Vadoclaro, se escapó a los dieciséis con una compañía de aventureros. En el 288 DS la Reina Araña le arrancó la pierna izquierda y Nessa la sacó a rastras. Dirige la Brújula y guarda el Gran Mapa de Orrin en una caja con tres cerraduras; alguien ha forzado la primera dos veces.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo perdisteis la pierna?',
        respuesta: {
          texto:
            'La Reina Araña. Me la arrancó de un mordisco y se la comió delante de mí. Desde entonces no como arañas fritas, y eso que en el sur son una delicia.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué trabajo hay?',
        respuesta: {
          texto:
            'Más del que puedo pagar. Wyverns, bandidos, criptas que despiertan. Mira el tablón y habla con Tobías. Y vuelve vivo: los muertos no pagan la comisión.',
        },
      },
      {
        numero: 3,
        pregunta: 'Habladme del Gran Mapa.',
        requiere: [{ tipo: 'rangoGremio', minimo: 2 }],
        respuesta: {
          texto:
            'Orrin pasó treinta años dibujando túneles que nadie más veía. Todos bajan hacia el este, hacia el Pico. Alguien quiere ese mapa. Ayúdame a entender las marcas antes de que se lo lleven.',
          efectos: { empiezaMision: 'ave2' },
        },
      },
    ],
  },
  {
    npc: 'tobias',
    historia:
      'Llegó a Castelvar como aprendiz de escriba y entró en la Brújula «solo por un mes», hace doce años. Apunta cuántos aventureros vuelven: el 71 %. Apuesta en secreto qué novato llegará a Plata y siempre pierde, porque apuesta por los simpáticos.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo funciona el gremio?',
        respuesta: {
          texto:
            'Firmas aquí, te doy una placa de cobre y escoges contratos del tablón. Cumples, cobras y subes de rango. Si mueres, la placa vuelve conmigo y tu nombre va al libro azul. Intenta no ir al libro azul.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Algún consejo para un novato?',
        respuesta: { texto: 'Escucha bien, que esto no lo enseñan en el Colegio.' },
        alAzar: CONSEJOS_TOBIAS,
      },
      {
        numero: 3,
        pregunta: '¿Quién crees que llegará lejos?',
        requiere: [{ tipo: 'rangoGremio', minimo: 3 }],
        respuesta: {
          texto: '¿Sinceramente? Tú. He apostado diez coronas por ti. No me hagas perderlas, que llevo una racha horrible.',
          efectos: { nota: 'Si el jugador llega a rango Plata, Tobías le da 10 de oro «de comisión».' },
        },
      },
    ],
  },

  // ---------------- Robledo y Vadoclaro (02_ROBLEDO_VADOCLARO.md) ----------------
  {
    npc: 'marta',
    historia:
      'Nació en Robledo y la eligieron alcaldesa hace doce años por ir a Castelvar a exigir que bajaran el impuesto del trigo. Desde que murió el rey, el Duque lo ha subido dos veces y ha retirado la patrulla. La noche del wyvern sacó niños del humo y tiene las manos vendadas.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto tiempo lleváis de alcaldesa?',
        respuesta: {
          texto:
            'Doce años. Me eligieron porque grité más fuerte que el recaudador. Ahora grito a un wyvern y no me hace caso. Algo es algo.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué necesita Robledo?',
        respuesta: { texto: 'Soldados, tejas y que alguien en Castelvar recuerde que el pan sale de aquí.' },
        variantes: [{ si: bandera('garra'), texto: 'Desde que cayó Garra, las carretas llegan enteras. Gracias, forastero.' }],
      },
      {
        numero: 3,
        pregunta: 'Tus manos están quemadas. Déjame ayudarte.',
        requiere: [algunoDe({ tipo: 'pociones', minimo: 1 }, { tipo: 'clase', clase: 'clerigo' })],
        respuesta: {
          accion: 'Marta duda y extiende las manos.',
          texto:
            '…Gracias. Los Ferrán tienen un niño de tres años. Lo saqué yo. No se lo digas a nadie, que luego me piden más heroicidades.',
          efectos: { afinidad: { marta: 3 }, reputacion: { castelvar: 3 } },
        },
        variantes: [
          { si: { tipo: 'clase', clase: 'clerigo' }, efectos: { mana: 10 } },
          { si: no({ tipo: 'clase', clase: 'clerigo' }), efectos: { pociones: -1 } },
        ],
        limite: 'unaVez',
      },
    ],
  },
  {
    npc: 'garet',
    historia:
      'Heredó el molino de su padre. Viudo desde hace cinco años, crió solo a su hijo Tomás, de 17 años, que sueña con la guardia. Hace dos días Tomás salió con el arco del abuelo a cazar lobos y no ha vuelto.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Hace mucho que tienes el molino?',
        respuesta: {
          texto: 'Tres generaciones. Mi abuelo, mi padre, yo… y Tomás, si vuelve. Si vuelve. Perdona, no hablo de otra cosa.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Cómo va la cosecha?',
        respuesta: {
          texto: 'Buena, si el wyvern no la quema. El trigo no sabe que hay un dragón despertando. Ojalá yo tampoco lo supiera.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Dónde viste a Tomás por última vez?',
        requiere: [mision('hijo', 'noTerminada')],
        respuesta: {
          texto:
            'Salió al norte, hacia el robledal viejo. Llevaba el arco de mi padre y su capa verde. Por favor, tráemelo. Vivo o… tráemelo.',
          efectos: { empiezaMision: 'hijo', nota: 'Marca en el mapa la zona del robledal.' },
        },
      },
    ],
  },
  {
    npc: 'pell',
    historia:
      'Llegó hace cuarenta años como cocinero de caravana y se quedó por el agua del arroyo. Compró El Jabalí Tuerto y lo sabe todo porque todo el mundo come. La noche del ataque vio a un encapuchado con un amuleto negro justo antes del wyvern, y cree que lo llamó.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué se llama El Jabalí Tuerto?',
        respuesta: {
          texto:
            '¡Porque le saqué un ojo con este cucharón! El jabalí quería mi estofado, yo no quería compartir, y ganó el cucharón. Desde entonces lo cuelgo encima de la barra. El cucharón, no el jabalí.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué hay de comer?',
        coste: 2,
        respuesta: {
          texto: 'Estofado de jabalí con setas, como siempre. Dos coronas. Te dejará más fuerte que una poción.',
          efectos: { mejora: { tipo: 'vidaMax', porcentaje: 10, minutos: 60 } },
        },
      },
      {
        numero: 3,
        pregunta: 'Cuéntame más del encapuchado.',
        requiere: [bandera('acto1')],
        respuesta: {
          texto:
            'Delgado, cojeaba de la izquierda, olía a hierro quemado. Silbó tres veces mirando al este. Al rato bajó el wyvern. No me digas que no tiene que ver, que yo de recetas sé mucho.',
          efectos: { banderas: ['pista_silbido'], nota: 'Aparece un cultista cojo en el Santuario (Acto II).' },
        },
      },
    ],
  },
  {
    npc: 'lia',
    historia:
      'Hija de Bram el Arponero, que hace veinte años clavó un arpón a una bestia enorme y nunca volvió a pescar: decía que tenía ojos tristes. Bram murió el invierno pasado y desde entonces algo destroza las redes de Lia cada noche. Guarda el arpón roto de su padre.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Desde cuándo pescas?',
        respuesta: {
          texto:
            'Desde que sé andar. Mi padre me ataba a la barca con una cuerda para que no me cayera. Me caí igual, varias veces. Así se aprende a nadar.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué pasa con tus redes?',
        respuesta: {
          texto:
            'Algo enorme las rompe cada noche. No es un lucio, no es un pez gato. Es algo con dientes y paciencia. Y viene del Juncal de los Ahogados.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Y si la bestia no es mala, solo vieja y herida?',
        requiere: [mision('bestia', 'empezada')],
        tirada: { atributo: 'car', cd: 12, fallo: { texto: 'Una bestia es una bestia. Mátala y que mi padre descanse.' } },
        respuesta: {
          accion: 'Lia se queda callada.',
          texto:
            'Mi padre decía que tenía ojos tristes. Si encuentras el arpón que le clavó… sácaselo. Si después de eso sigue atacando, mátala.',
          efectos: {
            banderas: ['lia_arpon'],
            nota: 'Opción nueva en «bestia»: sacar el arpón en lugar de matarla (pone bestia_libre; Lia te lleva gratis al Templo Sumergido).',
          },
        },
      },
    ],
  },

  // ---------------- Norhelm y Escarcha (03_NORTE.md) ----------------
  {
    npc: 'bjarn',
    historia:
      'Cuarto hijo de un jefe menor, perdió dos dedos defendiendo una aldea de trolls y los clanes lo eligieron rey hace 31 años. Su hijo Ulf murió en un duelo por el insulto de un noble de Castelvar. Desprecia a los sureños, pero cumple siempre su palabra.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo llegasteis a rey?',
        respuesta: {
          texto:
            'Con dos dedos menos y un hacha rota. Los clanes eligen a quien sangra por ellos, no a quien tiene buen apellido. Eso deberíais aprenderlo en el sur.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué pensáis del sur?',
        respuesta: { texto: 'Que habla mucho y lucha poco. Mi hijo murió por las palabras de un noble de Castelvar.' },
        variantes: [
          {
            si: { tipo: 'reputacion', faccion: 'norhelm', minimo: 40 },
            texto:
              'Que habla mucho y lucha poco. Mi hijo murió por las palabras de un noble de Castelvar. Pero tú no eres como ellos. Tú has sangrado por el norte.',
          },
        ],
      },
      {
        numero: 3,
        pregunta: 'Hablemos de vuestro hijo Ulf.',
        requiere: [{ tipo: 'reputacion', faccion: 'norhelm', minimo: 25 }],
        respuesta: {
          accion: 'Bjarn calla mucho rato.',
          texto:
            'Ulf tenía veinte años. Un noble del sur le llamó salvaje y él exigió un duelo. Murió con honor, dicen. El honor no calienta la casa en invierno.',
          efectos: { afinidad: { bjarn: 3 }, nota: 'Bjarn ya no insulta a los sureños delante del jugador.' },
        },
        limite: 'unaVez',
      },
    ],
  },
  {
    npc: 'hilde',
    historia:
      'Hija de una granjera de las Tierras Altas, siguió a la Compañía del Lobo a pie tras la quema de su granja. A los treinta ya era Alfa. El pelo se le volvió gris la noche en que perdieron a once hermanos en el Fuerte del Paso Helado, en una emboscada que no vio venir.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo llegaste a liderar la Compañía?',
        respuesta: {
          texto:
            'Cocinando para ellos. Luego luchando a su lado. Luego enterrándolos. Al final eres Alfa porque eres la que queda.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Hay trabajo?',
        respuesta: {
          texto:
            'Siempre. Trolls, goblins, nobles que no pagan. Si eres de la Compañía, mira la mesa de contratos. Si no, demuéstralo primero.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Qué pasó en el Fuerte del Paso Helado?',
        requiere: [{ tipo: 'miembro', gremio: 'lobo' }],
        tirada: { atributo: 'car', cd: 12, fallo: { texto: 'No es una historia para la mesa de contratos.' } },
        respuesta: {
          texto:
            'Once hermanos, por un contrato de Castelvar para limpiar el fuerte. Nos esperaban: alguien vendió la ruta. Nunca supe quién.',
          efectos: {
            revelaMazmorra: 'fuerte',
            nota: 'Hilde paga 150 de oro extra si el jugador limpia el fuerte y trae «la verdad».',
          },
        },
      },
    ],
  },
  {
    npc: 'torvald',
    historia:
      'Herrero real desde los veintiocho años, hijo de herrero de un clan menor. Lleva años intentando forjar acero enano como Durgan sin conseguirlo: lo envidia y lo admira, y nunca lo dirá. Su mujer, Ása, hace el mejor pan de Norhelm.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Siempre fuiste herrero?',
        respuesta: { texto: 'Sí. Mi padre también, y su padre. Fuego, hierro, martillo: no hay más que contar.' },
      },
      {
        numero: 2,
        pregunta: '¿Qué forjas ahora?',
        respuesta: { texto: 'Hachas para la guardia. Muchas. El rey huele guerra.' },
        variantes: [
          {
            si: { tipo: 'objeto', objeto: 'hierro_boveda' },
            texto: 'Hachas para la guardia. …¿Eso es acero enano? ¿Dónde lo has encontrado?',
          },
        ],
      },
      {
        numero: 3,
        pregunta: 'Conozco a un herrero enano en Castelvar, Durgan.',
        requiere: [afinidad(3, 'durgan')],
        respuesta: {
          accion: 'Torvald deja de golpear.',
          texto:
            'Durgan Barbapétrea. Su acero canta. El mío solo corta. Si le llevas una carta mía… quizá me diga qué hago mal.',
          efectos: {
            dar: 'carta_torvald',
            nota: 'Encargo pequeño: llevar la carta a Durgan. Al terminarlo, Torvald vende armas de un nivel más.',
          },
        },
        limite: 'unaVez',
      },
    ],
  },
  {
    npc: 'ketil',
    historia:
      'Nació en un barco mercante, habla seis idiomas mal y mil precios perfectamente. Desde hace un año un comprador del este le paga en oro nuevo por pieles, sal y jaulas grandes, y le vende cristales negros. No sabe que trabaja para el culto.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿De dónde eres?',
        respuesta: {
          texto:
            'De todas partes, amigo. Nací en un barco, crecí en diez puertos y ahora vendo en el norte. Si algo tiene precio, Ketil lo sabe.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué vendes?',
        respuesta: {
          texto: 'Pieles, ámbar, remedios, objetos con historia. No preguntes por la historia, que sube el precio.',
          efectos: { abreTienda: true },
        },
      },
      {
        numero: 3,
        pregunta: '¿Quién te compra jaulas grandes?',
        requiere: [bandera('amuleto')],
        tirada: {
          atributo: 'int',
          cd: 13,
          evitar: { coste: 50 },
          fallo: { texto: 'Clientes hay muchos, amigo. Nombres, pocos.' },
        },
        respuesta: {
          texto:
            'Un tal Serlo, criado de buena casa, paga en coronas recién acuñadas. Pide jaulas para «bestias». ¿Por qué me miras así? ¿Qué meten en las jaulas?',
          efectos: { banderas: ['pista_jaulas'], nota: 'Ketil pasa a ser informante si el jugador se lo pide.' },
        },
      },
    ],
  },
  {
    npc: 'sigrun',
    historia:
      'A los siete años estuvo tres días perdida en el Túmulo y salió diciendo que «el rey grande» le había cantado. Desde entonces oye a los muertos. Desde la luna de Escarcha, los muertos del Túmulo ya no cantan: gritan. Solo Eyra la cree.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿De verdad hablas con los muertos?',
        respuesta: {
          accion: 'Sonríe.',
          texto:
            'Hablo, y ellos a veces contestan. La mayoría solo quiere que alguien recuerde su nombre. ¿Quieres saber el tuyo, cuando llegue la hora? Era broma… casi.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué dicen los Ancestros?',
        respuesta: {
          texto: 'Que la montaña roja respira. Que alguien profana tumbas con fuego negro. Que el rey grande no descansa.',
        },
        variantes: [{ si: bandera('fragmento'), texto: 'Ahora el rey grande calla. Le quitaste algo.' }],
      },
      {
        numero: 3,
        pregunta: 'Llévame con el rey grande.',
        requiere: [bandera('fragmento')],
        respuesta: {
          texto:
            'Hrolf no quería el fragmento. Quería que el sur dijera la verdad. Busca a los que el sur olvidó. Él te lo agradecerá desde donde esté.',
          efectos: { afinidad: { sigrun: 2 }, nota: 'Pista hacia los orcos y «verdad_publica».' },
        },
        limite: 'unaVez',
      },
    ],
  },
  {
    npc: 'eyra',
    historia:
      'Fue escudera de Hilde doce años, hasta que una flecha en el cuello en el Fuerte del Paso Helado le dejó la voz ronca. Compró El Cuerno Helado, una taberna neutral donde rompe las peleas con una mano y un barril. Es la única que cree a Sigrun.',
    opciones: [
      {
        numero: 1,
        pregunta: 'Tienes cicatriz de guerrera.',
        respuesta: {
          texto:
            'Flecha en el cuello, Fuerte del Paso Helado. Doce años de escudera y lo que me llevé fue esta voz de cuervo. Al menos ahora nadie me pide que cante.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué se cuece en Norhelm?',
        respuesta: { texto: 'Y si alguien se pelea, al hielo de fuera.', efectos: { rumorDelDia: true } },
      },
      {
        numero: 3,
        pregunta: '¿Tú crees a Sigrun?',
        requiere: [{ tipo: 'hablado', npc: 'sigrun' }],
        respuesta: {
          texto:
            'La creo. En el Paso Helado oí cosas que no eran viento. Si vas al Túmulo, lleva fuego y no le des la espalda a ningún escudo.',
          efectos: { banderas: ['consejo_eyra'] },
        },
      },
    ],
  },
  {
    npc: 'ragnar',
    historia:
      'Capataz de Hondaroca durante noventa años. Sabe que los goblins no excavaron el túnel nuevo: lo encontraron sellado con runas enanas antiguas, rotas desde dentro, desde el este. Ha pedido hachas a Norhelm tres veces y el rey le manda palabras.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto llevas en la mina?',
        respuesta: {
          texto:
            'Noventa años de capataz y ciento ochenta de enano. Conozco esa mina mejor que mi barba. Y ahora está llena de goblins. Por mis antepasados.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué pasó en Hondaroca?',
        respuesta: {
          texto: 'Salieron de un túnel que nadie había visto. Muchos, rápidos, armados con chatarra. Nos echaron en una noche.',
        },
        variantes: [{ si: minaLiberada, texto: 'Las vagonetas vuelven a sonar. Eso es música, forastero.' }],
      },
      {
        numero: 3,
        pregunta: '¿De dónde salió ese túnel?',
        requiere: [minaLiberada],
        respuesta: {
          texto:
            'No lo cavaron. Estaba sellado con runas de mis abuelos, rotas desde el otro lado. Baja hacia el este, hacia la montaña roja. Algo empujó a esos goblins hacia arriba.',
          efectos: { banderas: ['tunel_hondaroca'], nota: 'Si el jugador es de la Brújula, cuenta como una marca del Gran Mapa.' },
        },
      },
    ],
  },

  // ---------------- Lunargenta y Hojaverde (04_SYLVAREN.md) ----------------
  {
    npc: 'aelithra',
    historia:
      'Con treinta años siguió a su madre, la reina Ilunë, a la Guerra de las Escamas. Vio a Grakh el Viejo arrancar una escama y a su madre morir al ponerse la Corona. Firmó el Tratado que excluyó a los orcos y es lo único de lo que se arrepiente en voz alta.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Es cierto que luchasteis contra el dragón?',
        respuesta: {
          texto:
            'Tenía treinta años y una flecha que no tembló. Vi caer el cielo en llamas. Vi a mi madre subir a la bestia dormida, y no volvió a bajar. Para vosotros es una canción; para mí, fue el martes pasado.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Cómo está Sylvaren?',
        respuesta: {
          texto:
            'El bosque está inquieto. Las arañas cantan más fuerte y los árboles viejos sueñan con fuego. Los elfos esperamos. Esperar es lo que mejor sabemos hacer, y lo que peor nos sale.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Os arrepentís del Tratado?',
        requiere: [algunoDe({ tipo: 'reputacion', faccion: 'sylvaren', minimo: 20 }, { tipo: 'objeto', objeto: 'cronica_paso_rojo' })],
        respuesta: {
          texto:
            'Cada día. Grakh arrancó la segunda escama y le dimos las gracias con un portazo. Si hay forma de reparar eso antes de que el dragón despierte, Sylvaren la apoyará.',
          efectos: { banderas: ['aelithra_apoya_orcos'] },
        },
      },
    ],
  },
  {
    npc: 'thalior',
    historia:
      'Uno de los primeros maestros del Colegio Arcano y archimago desde el 150 DS. Hace cuarenta años expulsó a su mejor alumno, Vharek, y quemó sus estudios, pero guardó una copia sellada. No pudo destruir lo único que quedaba de su amigo.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto tiempo lleváis en el Colegio?',
        respuesta: {
          texto:
            'Desde que se fundó: doscientos sesenta años. Suficiente para ver a cien alumnos creerse genios y a tres serlo. Uno de ellos me decepcionó para siempre. No preguntéis cuál.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué se estudia aquí?',
        respuesta: {
          texto: 'Orden. La magia es fuego dentro de una lámpara; sin cristal, quema la casa. Aquí enseñamos a fabricar cristal.',
        },
        variantes: [
          {
            si: { tipo: 'miembro', gremio: 'colegio' },
            texto:
              'Orden. La magia es fuego dentro de una lámpara; sin cristal, quema la casa. Aquí enseñamos a fabricar cristal. Y tú, aprendiz, llegas tarde a clase.',
          },
        ],
      },
      {
        numero: 3,
        pregunta: 'Seraphine dice que el sello se rompe. ¿Por qué no la creéis?',
        requiere: [bandera('amuleto')],
        tirada: {
          atributo: 'int',
          cd: 14,
          fallo: { texto: 'El Colegio estudia el sello desde hace siglos. Dejad la ciencia a quien la entiende.' },
        },
        respuesta: {
          accion: 'Thalior cierra la puerta con un gesto.',
          texto:
            'La creo, pero no puedo decirlo en voz alta sin desatar el pánico. Y hay algo más: conozco al hombre que dirige ese culto. Fue mi alumno. Vharek.',
          efectos: {
            banderas: ['thalior_vharek'],
            nota: 'En el Acto II entrega la copia de los estudios de Vharek: su debilidad es el agua bendecida del Alba.',
          },
        },
      },
    ],
  },
  {
    npc: 'seraphine',
    historia:
      'Obsesionada con los dragones desde niña, estudió dos años con Vharek antes de su expulsión: fue el único profesor que no se reía de ella. Desde el 296 DS publica que el sello se debilita y el Colegio la ha apartado a una torre con goteras.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué estudias dragones?',
        respuesta: {
          texto:
            '¡Porque son lo más bonito y lo más terrible del mundo! Mira, mira este dibujo: la articulación del ala de un wyvern. ¿No es perfecta? Perdona, me pasa siempre.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué sabes del sello?',
        respuesta: {
          texto:
            'Que sangra. Las crías del dragón despiertan cuando el sello se debilita: los wyverns. Si vuelven, el sello está fallando. Y han vuelto.',
        },
      },
      {
        numero: 3,
        pregunta: '¿Conoces la letra de quien hizo este amuleto?',
        requiere: [bandera('amuleto'), afinidad(2)],
        respuesta: {
          accion: 'Seraphine palidece.',
          texto:
            'El grabado de la base… esta curva en las runas… Es Vharek, mi profesor. El único que me tomaba en serio. Por la luna, ¿qué ha hecho?',
          efectos: { banderas: ['seraphine_vharek'], nota: 'En el Acto II acompaña al jugador al Santuario como apoyo mágico.' },
        },
      },
    ],
  },
  {
    npc: 'ilyra',
    historia:
      'Perdió a su gemelo Ilian por una poción mal hecha de un charlatán humano hace 150 años. Desde entonces prueba todo tres veces antes de venderlo. Es cara, fría y perfecta, y cultiva flores raras a las que pone el nombre de su hermano.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué son tan caras tus pociones?',
        respuesta: {
          texto: 'Porque funcionan. Las baratas a veces también. Y a veces matan. Yo prefiero que mis clientes vuelvan.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué tienes hoy?',
        respuesta: {
          texto: 'Lo de siempre, y una poción especial que mañana no tendré.',
          efectos: { abreTienda: true, nota: 'Una poción especial distinta cada día.' },
        },
      },
      {
        numero: 3,
        pregunta: '¿Para quién son esas flores?',
        requiere: [afinidad(4)],
        respuesta: {
          texto:
            'Se llaman ilianas, por mi hermano, que murió por una poción falsa de un charlatán. Desde entonces pruebo todo tres veces. Toma una; cura el veneno de araña.',
          efectos: {
            dar: 'flor_iliana',
            afinidad: { ilyra: 2 },
            mejora: { tipo: 'inmunidadVeneno', porcentaje: 0, minutos: 10 },
          },
        },
        limite: 'unaVez',
      },
    ],
  },
  {
    npc: 'sylwen',
    historia:
      'La mejor arquera de Hojaverde y la más callada. Perdió a su compañero de caza, Aren, en las Raíces Huecas. Lee todas las cartas de Fennick y las guarda en una caja de madera de luna; no contesta porque escribe mal la lengua común y le da vergüenza.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Siempre has sido cazadora?',
        respuesta: {
          accion: 'Tensa una flecha sin mirar.',
          texto: 'Sí. El bosque no habla, no miente y no hace preguntas. Me gusta.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué caza hay?',
        respuesta: { texto: 'Ciervos al norte. Arañas al este, cerca del Árbol Partido. No vayas a las Raíces Huecas sola.' },
      },
      {
        numero: 3,
        pregunta: 'Fennick te sigue escribiendo.',
        requiere: [mision('carta', 'empezada')],
        respuesta: {
          accion: 'Sylwen se sonroja por primera vez.',
          texto: '…Lo sé. Las leo. No sé escribir bien su lengua. Si le contestara con faltas, pensaría que soy tonta.',
          efectos: {
            banderas: ['sylwen_confiesa'],
            nota: 'Opción nueva en «carta»: escribir por ella. Final feliz: Fennick y Sylwen juntos en el Grifo Dorado a los 7 días.',
          },
        },
      },
    ],
  },
  {
    npc: 'nessa',
    historia:
      'Compañera de exploración de Orrin Pasolargo durante cuarenta años. Estaba a su lado cuando murió en el 254 DS en una bóveda enana del norte y sacó su mapa a rastras. Treinta y cuatro años después sacó a Valeria del Nido de Telaraña. No ha vuelto a entrar en una mazmorra.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo perdiste el ojo?',
        respuesta: {
          texto:
            'Un dardo envenenado en una tumba del oeste. Orrin me sacó el veneno chupándolo. Luego pasó tres días vomitando. Era un mediano muy valiente y con muy mal estómago.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué contratos hay en Sylvaren?',
        respuesta: {
          texto: 'Arañas, sobre todo. Y nadie quiere ir a las Raíces.',
          efectos: { nota: 'Abre el tablón local de la Brújula.' },
        },
      },
      {
        numero: 3,
        pregunta: '¿Sabes leer el Gran Mapa?',
        requiere: [mision('ave2', 'empezada')],
        respuesta: {
          texto:
            'Parte. Orrin marcaba con espirales las puertas enanas. La espiral más grande está en el noroeste, donde murió. Si vas, dile que Nessa no se olvidó.',
          efectos: { revelaMazmorra: 'boveda' },
        },
      },
    ],
  },

  // ---------------- Grakhar, viajeros y la Compañía Azul (05_GRAKHAR_Y_VIAJEROS.md) ----------------
  {
    npc: 'urza',
    historia:
      'Descendiente directa de Grakh el Viejo. A los veinte ganó el combate ritual contra tres jefes seguidos, uno de ellos su tío. Hace seis años empezaron a desaparecer jóvenes del campamento, ya veintitrés, entre ellos su sobrino Grakh el Joven. Encontró a Kurg el Quemado trabajando para las túnicas carmesí.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cómo llegaste a jefa?',
        respuesta: {
          texto:
            'Rompiendo tres cráneos en una noche. Uno era de mi tío. No lo maté; los orcos no matamos en el círculo. Pero no volvió a mirarme por encima del hombro.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué piensan los orcos de los reinos?',
        respuesta: {
          texto:
            'Que somos útiles para morir y molestos para vivir. Mi antepasado arrancó una escama al dragón. ¿Sabías eso? No: nadie lo sabe, y esa es la respuesta.',
        },
        variantes: [
          { si: bandera('verdad_publica'), texto: 'Ahora lo sabe todo el valle. Grakhar no olvida a quien dice la verdad.' },
        ],
      },
      {
        numero: 3,
        pregunta: 'Te ayudaré a encontrar a los desaparecidos.',
        requiere: [algunoDe({ tipo: 'reputacion', faccion: 'grakhar', minimo: 15 }, mision('orc1', 'terminada'))],
        respuesta: {
          accion: 'Urza te mira largo rato.',
          texto:
            'Veintitrés manos negras en la tienda de las madres. Una es de mi sobrino, Grakh. Los llevan al este, a la montaña. Trae a uno vivo y Grakhar será tu clan.',
          efectos: { banderas: ['ayuda_urza'], nota: 'Empieza la misión del Acto II «Los jóvenes de Grakhar».' },
        },
      },
    ],
  },
  {
    npc: 'brakk',
    historia:
      'Lleva cuarenta años forjando en la Marca. Medio sordo desde los treinta, habla gritando aunque nunca se enfada. Hace armas «feas pero eternas». Fue amigo del padre de Kurg el Quemado y le duele que el hijo se uniera al culto.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué tus armas son tan feas?',
        respuesta: {
          accion: 'Se ríe.',
          texto: '¡¿FEAS?! ¡Las bonitas se rompen! ¡Las mías te entierran a ti y a tu nieto! ¡La belleza es para las flores!',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué vendes?',
        respuesta: {
          texto: '¡Armas feas y eternas! ¡Más baratas para orcos y para los amigos de Grakhar!',
          efectos: { abreTienda: true },
        },
      },
      {
        numero: 3,
        pregunta: '¿Conociste a Kurg el Quemado?',
        requiere: [bandera('ayuda_urza')],
        respuesta: {
          accion: 'Brakk baja la voz, por primera vez.',
          texto:
            'Hijo de mi mejor amigo. Se quemó media cara en las minas de azufre por desafiar a Urza. Creyó a los de las túnicas cuando le prometieron poder. Si lo matas, que sea rápido.',
          efectos: {
            revelaMazmorra: 'azufre',
            nota: 'Con la prueba de la muerte de Kurg, Brakk forja el arma única «Martillo del Padre Ceniza».',
          },
        },
      },
    ],
  },
  {
    npc: 'odo',
    historia:
      'Mercader rico de Castelvar hasta que su socio le robó todo. Cargó una mula con cacharros y se echó al camino; un lobo se comió la mula y ahora habla con «Paciencia», su mula imaginaria. Conoce todos los atajos y nadie lo toma en serio, así que oye de todo.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Con quién hablas?',
        respuesta: {
          texto: 'Con Paciencia, mi mula. ¿No la ves? Pues ella a ti sí. Dice que tienes cara de comprador.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué llevas?',
        respuesta: {
          texto: 'Hoy traigo algo que mañana no tendré. Paciencia dice que lo compres.',
          efectos: { abreTienda: true, nota: 'Un objeto raro distinto cada día y precios variables.' },
        },
      },
      {
        numero: 3,
        pregunta: 'Tú recorres todos los caminos. ¿Has visto algo raro?',
        tirada: {
          atributo: 'car',
          cd: 10,
          evitar: { requisito: { tipo: 'comproHoy' } },
          fallo: { texto: 'Paciencia dice que hoy no hablamos con desconocidos.' },
        },
        respuesta: {
          texto:
            'Carretas con jaulas tapadas por el Camino de la Ceniza, de noche. Y un señor muy elegante que paga el peaje del Puente de Piedra con un broche negro. Paciencia dice que ese broche huele mal.',
          efectos: { banderas: ['pista_broche'] },
        },
      },
    ],
  },
  {
    npc: 'kelda',
    historia:
      'La mensajera real más veloz de los cuatro reinos: 120 años de caminos sin perder una carta. Nunca lee, «casi nunca». Desde hace dos años lleva cartas del Duque a un apartado sin dueño en la Marca; una tenía el sello torcido, la leyó y no está tranquila.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Cuánto llevas de mensajera?',
        respuesta: {
          texto:
            'Ciento veinte años, dos pares de piernas de recambio y ni una carta perdida. El secreto es no pararse a charlar. Así que tengo prisa.',
        },
      },
      {
        numero: 2,
        pregunta: '¿Qué noticias traes?',
        respuesta: { texto: 'Noticias frescas de otra ciudad. Te las cuento andando.', efectos: { rumorDelDia: true } },
      },
      {
        numero: 3,
        pregunta: '¿Lees las cartas que llevas?',
        requiere: [algunoDe(afinidad(3), bandera('morvan_sospecha'))],
        respuesta: {
          accion: 'Kelda mira a los lados.',
          texto:
            'Una vez, porque el sello estaba mal puesto. El Duque escribía a un tal V. en la Marca. Hablaba de «la tercera escama» y de «la noche de los cinco días». No te lo he dicho.',
          efectos: {
            banderas: ['kelda_testigo'],
            nota: 'Suma a la acusación de Morvan en el Acto II («la noche de los cinco días» son las fiestas del Alba).',
          },
        },
      },
    ],
  },
  {
    npc: 'kael',
    historia:
      'Hijo de un caballero arruinado de Castelvar. Fundó la Compañía Azul hace cinco años con tres desconocidos de una pelea de taberna en Norhelm. Quiere devolver el honor a su apellido a base de contratos: mucho orgullo, mucho corazón.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Quién sois vosotros?',
        respuesta: { texto: 'La Compañía Azul. Rango Plata. El mejor grupo de la Brújula, aunque Tobías diga otra cosa.' },
      },
      {
        numero: 2,
        pregunta: '¿Algún contrato bueno?',
        respuesta: {
          texto: 'Ese es nuestro, que lo sepas.',
          efectos: { nota: 'Comenta el contrato de jefe activo del tablón.' },
        },
      },
      {
        numero: 3,
        pregunta: 'Hagamos una apuesta: el primero que mate al jefe.',
        requiere: [{ tipo: 'rangoGremio', minimo: 3 }],
        respuesta: {
          texto: '¡Hecho! 100 coronas.',
          efectos: {
            banderas: ['apuesta_kael'],
            nota: 'Carrera por el contrato de jefe. Si gana el jugador: +100 de oro y respeto de Kael.',
          },
        },
      },
    ],
  },
  {
    npc: 'mirta',
    historia: 'Enana de Escarcha. Dejó la mina antes de la caída y no se lo perdona. Su ballesta se llama «Abuela».',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué te fuiste de Escarcha?',
        respuesta: { texto: 'Porque quería ver el sol. Lo vi. Luego mi pueblo cayó. El sol no compensa.' },
      },
      {
        numero: 2,
        pregunta: '¿Esa ballesta tiene nombre?',
        respuesta: { texto: 'Abuela. Porque nunca falla y siempre se queja.' },
      },
      {
        numero: 3,
        pregunta: 'Puedo ayudarte a volver a Escarcha.',
        requiere: [minaLiberada],
        respuesta: {
          texto: '…Entonces volveré. Contigo de testigo.',
          efectos: { banderas: ['mirta_escarcha'], nota: 'Mirta deja la Compañía y abre una armería en Escarcha.' },
        },
      },
    ],
  },
  {
    npc: 'fenn',
    historia: 'Elfo de solo cuarenta años, expulsado del Colegio por impaciente. Es el más joven y el más temerario de la Compañía Azul.',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué te echaron del Colegio?',
        respuesta: { texto: '¡Por quemar una biblioteca! Bueno, media. Thalior no tiene sentido del humor.' },
      },
      {
        numero: 2,
        pregunta: '¿Algún hechizo nuevo?',
        respuesta: { texto: '¡Una bola de fuego azul! Aún no sé apagarla.' },
      },
      {
        numero: 3,
        pregunta: 'Ten cuidado ahí dentro.',
        // Solo antes de ave4; si muere, la opción desaparece (y el grupo lleva una cinta negra).
        requiere: [mision('ave4', 'noEmpezada'), no(bandera('fenn_muerto'))],
        respuesta: { texto: 'Siempre lo tengo. Bueno, casi.' },
      },
    ],
  },
  {
    npc: 'gruk',
    historia:
      'Orco de Grakhar que se fue a ver mundo. El más simpático de la Compañía Azul: cocina, cuenta chistes y lleva un hacha enorme llamada «Pequeña».',
    opciones: [
      {
        numero: 1,
        pregunta: '¿Por qué un orco con aventureros humanos?',
        respuesta: { texto: '¡Porque cocinan fatal! Alguien tenía que salvarlos.' },
      },
      {
        numero: 2,
        pregunta: '¿Cómo es Grakhar?',
        respuesta: {
          texto:
            'Ruidoso, ceniciento y lleno de gente que te quiere aunque te pegue. Ve a la Hoguera Grande y di que te manda Gruk.',
          efectos: { reputacion: { grakhar: 3 } },
        },
        limite: 'unaVez',
      },
      {
        numero: 3,
        pregunta: '¿Sabes algo de los jóvenes desaparecidos?',
        requiere: [bandera('ayuda_urza')],
        respuesta: {
          accion: 'Gruk se pone serio.',
          texto: 'Mi primo pequeño es uno de ellos. Si vas al este, llévame. Pequeña quiere hablar con esa gente.',
          efectos: { nota: 'Gruk se une como compañero temporal en el Santuario (Acto II).' },
        },
      },
    ],
  },
];

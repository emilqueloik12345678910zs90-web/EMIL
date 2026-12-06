// Entrega 2 · Gremio de Aventureros del Valle, «la Brújula» (docs/lore/07_GREMIO_DE_AVENTUREROS.md).
// Datos validados que el juego aún no usa: al activarlo, añadir GREMIO_AVENTUREROS a FACCIONES y MISIONES_GREMIO a
// MISIONES (y los NPC de npcs-nuevos.ts a NPCS).
import type { GremioAventureros, Mision } from './types';

export const GREMIO_AVENTUREROS: GremioAventureros = {
  id: 'aventureros',
  nombre: 'Gremio de Aventureros del Valle',
  apodo: 'la Brújula',
  color: '#c9853a',
  gremio: true,
  ventaja:
    '+25 % de oro y experiencia en contratos del gremio, y la Brújula del Gremio señala la mazmorra no explorada más cercana',
  emblema: 'Brújula de bronce con una espada como aguja',
  sede: { asentamiento: 'castelvar', edificio: 'La Rosa de los Vientos' },
  oficinas: ['norhelm', 'lunargenta'],
  lider: 'valeria',
  miembros: 400,
  compatibleConOtros: true,
  puntos: { contrato: 1, mazmorra: 3, jefe: 5 },
  rangos: [
    { rango: 1, nombre: 'Cobre', placa: 'Placa de cobre', puntos: 0, desbloquea: 'Contratos de caza y recolección de nivel 1–2' },
    {
      rango: 2,
      nombre: 'Hierro',
      placa: 'Placa de hierro',
      puntos: 5,
      desbloquea: 'Contratos de mazmorra de nivel 1–3; 10 % de descuento en el almacén del gremio',
    },
    {
      rango: 3,
      nombre: 'Bronce',
      placa: 'Placa de bronce',
      puntos: 15,
      desbloquea: 'Contratos de jefe; un cofre personal en cada sede',
    },
    {
      rango: 4,
      nombre: 'Plata',
      placa: 'Placa de plata',
      puntos: 30,
      desbloquea: 'Contratos de nivel 4–5; compañero temporal del gremio para una mazmorra (después de la alfa)',
    },
    {
      rango: 5,
      nombre: 'Oro',
      placa: 'Placa de oro',
      puntos: 50,
      desbloquea: 'Misiones de élite; título «Explorador del Valle» en los saludos de los NPC',
    },
    {
      rango: 6,
      nombre: 'Adamante',
      placa: 'Placa negra con brújula dorada',
      puntos: 80,
      requiereCadena: true,
      desbloquea: 'Leyenda: la Brújula Viva y una estatua en La Rosa de los Vientos',
    },
  ],
  contratos: [
    { tipo: 'caza', ejemplo: 'Mata 5 lobos que atacan los rebaños de Robledo', plantilla: 'Enemigo + cantidad + zona' },
    { tipo: 'limpieza', ejemplo: 'Despeja la Grieta del Puente', plantilla: 'Mazmorra + jefe' },
    { tipo: 'jefe', ejemplo: 'Se busca: Capitán sin Bandera, 300 coronas', plantilla: 'Jefe único + bonificación' },
    {
      tipo: 'recuperacion',
      ejemplo: 'Recupera el anillo de la viuda Hessa en las Bodegas Quemadas',
      plantilla: 'Objeto + mazmorra',
    },
    { tipo: 'exploracion', ejemplo: 'Descubre y marca 3 lugares del Gran Mapa', plantilla: 'Lugares sin descubrir' },
    { tipo: 'recoleccion', ejemplo: '8 setas de luna para Ilyra', plantilla: 'Objeto + cantidad + bioma' },
    {
      tipo: 'escolta',
      ejemplo: 'Lleva a la mensajera Kelda hasta Norhelm',
      plantilla: 'NPC + ruta',
      despuesDeAlfa: true,
    },
  ],
  diasAntesDeRival: 3,
};

/** Cadena de misiones del gremio (ave1–ave6). Lugares del Gran Mapa en escala del contenido (00_MAPA.md ÷ 4). */
export const MISIONES_GREMIO: Mision[] = [
  {
    id: 'ave1',
    nombre: 'Placa de cobre',
    tipo: 'faccion',
    faccion: 'aventureros',
    rangoMinimo: 1,
    descripcion: 'Registrarse en la Brújula con Tobías y cumplir un primer contrato de caza cerca de Castelvar.',
    inicio: {
      npc: 'tobias',
      opcion: 'Quiero registrarme en el gremio.',
      respuesta:
        'Firma aquí y toma tu placa de cobre. Tu primer contrato: cuatro lobos rondan los huertos al sur de la muralla. Vuelve vivo, que el libro azul ya está bastante lleno.',
      efectos: { dar: 'placa_cobre', banderas: ['gremio_registrado'], unirse: 'aventureros' },
    },
    etapas: [
      {
        tipo: 'matar',
        objetivo: 'Mata 4 lobos en los huertos al sur de Castelvar',
        etiqueta: 'lobo',
        cantidad: 4,
        zona: { x: 20, z: 70, radio: 30 },
        aparicion: { enemigo: 'Lobo', cantidad: 4 },
      },
      {
        tipo: 'hablar',
        objetivo: 'Cobra el contrato con Tobías en La Rosa de los Vientos',
        npc: 'tobias',
        opcion: 'Contrato cumplido: los lobos ya no molestarán.',
        respuesta: '¡Y entero! Apunto un punto en tu ficha y te pago lo acordado. Ya he ganado una apuesta contigo.',
      },
    ],
    recompensa: { oro: 40, xp: 30, puntosGremio: 1 },
  },
  {
    id: 'ave2',
    nombre: 'Las marcas de Orrin',
    tipo: 'faccion',
    faccion: 'aventureros',
    requiere: 'ave1',
    rangoMinimo: 2,
    descripcion: 'Valeria enseña el Gran Mapa de Orrin: hay que descubrir tres de los lugares marcados.',
    inicio: {
      npc: 'valeria',
      opcion: 'Habladme del Gran Mapa.',
      respuesta:
        'Orrin pasó treinta años dibujando túneles que nadie más veía. Todos bajan hacia el este, hacia el Pico. Alguien quiere ese mapa. Ayúdame a entender las marcas antes de que se lo lleven.',
    },
    etapas: [
      { tipo: 'ir', objetivo: 'Descubre la marca del Puente de Piedra', zona: { x: -37.5, z: 20, radio: 8 } },
      { tipo: 'ir', objetivo: 'Descubre la marca de la Torre Vigía Rota', zona: { x: 205, z: 130, radio: 8 } },
      { tipo: 'ir', objetivo: 'Descubre la marca del Círculo de los Ancestros', zona: { x: -50, z: -175, radio: 8 } },
      {
        tipo: 'hablar',
        objetivo: 'Cuéntale a Valeria lo que has encontrado',
        npc: 'valeria',
        opcion: 'He visto las tres marcas. Bajo el puente hay una grieta.',
        respuesta:
          'Lo sabía: Orrin no dibujaba adornos. Pásame el carboncillo, que corrijo el mapa con lo que has visto. Esa grieta merece una visita.',
        efectos: { banderas: ['mapa_orrin'] },
      },
    ],
    recompensa: { xp: 60, puntosGremio: 3 },
  },
  {
    id: 'ave3',
    nombre: 'La grieta bajo el puente',
    tipo: 'faccion',
    faccion: 'aventureros',
    requiere: 'ave2',
    rangoMinimo: 2,
    descripcion: 'Una marca del Gran Mapa lleva a la Grieta del Puente. Hay que limpiarla.',
    inicio: {
      npc: 'valeria',
      opcion: '¿Qué hay en la grieta del puente?',
      respuesta:
        'Contrabandistas, hasta hace poco. Ahora solo salen ratas, y del tamaño de un perro. Límpiala y mira qué escondían.',
    },
    etapas: [
      { tipo: 'limpiar', objetivo: 'Derrota a la Madre de las Ratas en la Grieta del Puente', mazmorra: 'grieta' },
      {
        tipo: 'hablar',
        objetivo: 'Vuelve con Valeria',
        npc: 'valeria',
        opcion: 'La grieta está limpia. Había piedras de llama negra para Castelvar.',
        respuesta:
          'Piedras negras camino de la capital. Eso no me gusta nada. Toma estas botas: me llevaron más lejos que mis piernas.',
      },
    ],
    recompensa: { oro: 100, xp: 80, dar: 'botas_explorador', puntosGremio: 3 },
  },
  {
    id: 'ave4',
    nombre: 'La Compañía Azul no vuelve',
    tipo: 'faccion',
    faccion: 'aventureros',
    requiere: 'ave3',
    rangoMinimo: 3,
    descripcion: 'La Compañía Azul entró en la Torre Hundida hace 3 días y no ha vuelto. Si tardas más de 2 días, Fenn no sobrevive.',
    plazo: { dias: 2, siVence: { banderas: ['fenn_muerto'] } },
    inicio: {
      npc: 'tobias',
      opcion: '¿Por qué tienes esa cara?',
      respuesta:
        'La Compañía Azul entró en la Torre Hundida hace tres días. Nunca tardan tanto. Si alguien puede sacarlos, eres tú. Date prisa.',
    },
    etapas: [
      { tipo: 'limpiar', objetivo: 'Derrota al Aprendiz Eterno en la Torre Hundida', mazmorra: 'torre_hundida' },
      {
        tipo: 'hablar',
        objetivo: 'Saca a la Compañía Azul y habla con Kael',
        npc: 'kael',
        opcion: 'Arriba, Kael. Nos vamos de aquí.',
        respuesta:
          'Creía que no volveríamos a ver el sol. Te debemos la vida, y la Compañía Azul paga sus deudas. Gruk, dale tu hacha.',
        efectos: { banderas: ['compania_azul_salvada'], afinidad: { kael: 3, mirta: 3, fenn: 3, gruk: 3 } },
      },
    ],
    recompensa: { xp: 120, dar: 'hacha_pequena', puntosGremio: 3 },
  },
  {
    id: 'ave5',
    nombre: 'Ladrones de mapas',
    tipo: 'faccion',
    faccion: 'aventureros',
    requiere: 'ave4',
    rangoMinimo: 4,
    descripcion: 'Alguien ha robado el Gran Mapa. El rastro lleva a un cultista y luego a las Catacumbas de Castelvar.',
    inicio: {
      npc: 'valeria',
      opcion: 'Os veo pálida, maestra.',
      respuesta:
        'Han forzado las tres cerraduras. El Gran Mapa ha desaparecido. Un cultista huyó por la Puerta Oeste esta noche. Encuéntralo.',
      efectos: { banderas: ['mapa_robado'] },
    },
    etapas: [
      {
        tipo: 'matar',
        objetivo: 'Alcanza al cultista que huyó por la Puerta Oeste',
        enemigo: 'Cultista',
        cantidad: 1,
        zona: { x: -45, z: 30, radio: 25 },
        aparicion: { enemigo: 'Cultista', cantidad: 1 },
      },
      {
        tipo: 'objeto',
        objetivo: 'Sigue el rastro hasta las Catacumbas de Castelvar y recupera el Gran Mapa',
        objeto: 'gran_mapa',
        mazmorra: 'catacumbas',
      },
      {
        tipo: 'entregar',
        objetivo: 'Devuelve el Gran Mapa a Valeria',
        npc: 'valeria',
        objeto: 'gran_mapa',
        opcion: 'Aquí está vuestro mapa. Lo tenía Serlo, un criado del palacio.',
        respuesta:
          'Un criado del palacio con las llaves del culto. Entonces el enemigo duerme bajo el mismo techo que la reina. Gracias: ahora el mapa está completo.',
      },
    ],
    recompensa: { oro: 200, xp: 150, puntosGremio: 5 },
  },
  {
    id: 'ave6',
    nombre: 'Donde terminan los mapas',
    tipo: 'faccion',
    faccion: 'aventureros',
    requiere: 'ave5',
    rangoMinimo: 5,
    descripcion: 'Con el mapa completo, bajar a la Bóveda Enana Perdida y descubrir el túnel que lleva al Pico.',
    inicio: {
      npc: 'valeria',
      opcion: '¿Adónde lleva la última marca?',
      respuesta:
        'A la espiral más grande, en el noroeste. Allí murió Orrin. Nessa sabe leerla mejor que yo: ve a verla a Lunargenta.',
    },
    etapas: [
      {
        tipo: 'hablar',
        objetivo: 'Pide a Nessa que lea la última marca en Lunargenta',
        npc: 'nessa',
        opcion: 'Valeria me manda. ¿Dónde está la Bóveda?',
        respuesta:
          'En los montes del noroeste, tras una puerta enana sellada. Orrin murió delante de ella. Si entras, dile que Nessa no se olvidó.',
      },
      {
        tipo: 'limpiar',
        objetivo: 'Derrota al Rey de Piedra en la Bóveda Enana Perdida',
        mazmorra: 'boveda',
        efectos: { banderas: ['boveda_abierta'], dar: 'hierro_boveda' },
      },
      {
        tipo: 'hablar',
        objetivo: 'Cuéntale a Valeria lo que hay al final del mapa',
        npc: 'valeria',
        opcion: 'Bajo la Bóveda hay un túnel que baja al Pico.',
        respuesta:
          'Entonces el mapa de Orrin era un aviso, no un tesoro. Desde hoy eres leyenda de la Brújula. Toma la Brújula Viva: señala lo que nadie ha visto todavía.',
      },
    ],
    recompensa: { xp: 300, dar: 'brujula_viva', rangoGremio: 6, puntosGremio: 5 },
  },
];

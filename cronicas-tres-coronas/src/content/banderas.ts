// Entrega 2 · Banderas nuevas (gremio, mazmorras y conversaciones). Las del prototipo no se declaran aquí: el
// validador las deduce de los efectos de MISIONES. Una bandera `pendiente` aún no la pone ningún contenido.
import type { Bandera } from './types';

const ACTO_II = 'Acto II';

export const BANDERAS: Bandera[] = [
  // Gremio de Aventureros (07_GREMIO_DE_AVENTUREROS.md)
  { id: 'gremio_registrado', descripcion: 'El jugador se ha registrado en la Brújula (ave1).' },
  { id: 'mapa_orrin', descripcion: 'Valeria ha corregido el Gran Mapa con las marcas descubiertas (ave2).' },
  { id: 'compania_azul_salvada', descripcion: 'La Compañía Azul salió viva de la Torre Hundida (ave4).' },
  { id: 'fenn_muerto', descripcion: 'Fenn murió en la Torre Hundida por llegar tarde (plazo de ave4).' },
  { id: 'mapa_robado', descripcion: 'El culto ha robado el Gran Mapa (ave5).' },
  { id: 'boveda_abierta', descripcion: 'La Bóveda Enana Perdida está abierta (ave6).' },
  { id: 'nido_destruido', descripcion: 'Los huevos del Nido de los Wyverns están destruidos: menos ataques de wyverns.' },
  // Conversaciones (docs/lore/npc/)
  { id: 'isolde_espada', descripcion: 'Sabes que Isolde entrena con espada de noche.' },
  { id: 'morvan_sospecha', descripcion: 'Morvan sabe que te fijaste en su broche y te vigila.' },
  { id: 'aldo_testigo', descripcion: 'Aldo vio a Morvan abrir la poterna a un encapuchado.' },
  { id: 'mirela_confiesa', descripcion: 'Mirela confesó que vendió lágrima de ceniza (abre «El veneno del rey»).' },
  { id: 'pip_gremio', descripcion: 'Pip, el hijo de Brena, aparece en La Rosa de los Vientos.' },
  { id: 'pista_silbido', descripcion: 'Pell vio al encapuchado silbar tres veces antes del wyvern.' },
  { id: 'lia_arpon', descripcion: 'Lia acepta que se saque el arpón a la Bestia en vez de matarla.' },
  { id: 'consejo_eyra', descripcion: 'Consejo de Eyra: los aparecidos del Túmulo hacen −10 % de daño.' },
  { id: 'pista_jaulas', descripcion: 'Ketil contó quién le compra jaulas grandes.' },
  { id: 'tunel_hondaroca', descripcion: 'Ragnar contó que el túnel de Hondaroca estaba sellado y baja al este.' },
  { id: 'thalior_vharek', descripcion: 'Thalior confesó que Vharek fue su alumno.' },
  { id: 'seraphine_vharek', descripcion: 'Seraphine reconoció la letra de Vharek en el amuleto.' },
  { id: 'aelithra_apoya_orcos', descripcion: 'Aelithra apoyará reparar la deuda con los orcos (final «La Corona de los Cuatro»).' },
  { id: 'sylwen_confiesa', descripcion: 'Sylwen admite que lee las cartas: opción de escribir por ella en «carta».' },
  { id: 'ayuda_urza', descripcion: 'Prometiste a Urza buscar a los jóvenes desaparecidos.' },
  { id: 'pista_broche', descripcion: 'Odo vio a un señor elegante pagar con un broche negro.' },
  { id: 'kelda_testigo', descripcion: 'Kelda leyó una carta del Duque a «V.» en la Marca.' },
  { id: 'apuesta_kael', descripcion: 'Apuesta con Kael: el primero que mate al jefe del contrato.' },
  { id: 'mirta_escarcha', descripcion: 'Mirta deja la Compañía Azul y abre una armería en Escarcha.' },
  // Las ponen misiones o sistemas que todavía no existen.
  { id: 'lenn_visto', descripcion: 'Has visto a Lenn en la Cueva de los Colmillos.', pendiente: ACTO_II },
  { id: 'lenn_vivo', descripcion: 'Lenn, el hermano de Rodrik, sigue vivo y libre.', pendiente: ACTO_II },
  { id: 'lenn_muerto', descripcion: 'Lenn murió a manos del jugador.', pendiente: ACTO_II },
  { id: 'verdad_publica', descripcion: 'El valle sabe que los orcos arrancaron la segunda escama.', pendiente: ACTO_II },
  { id: 'grakh_rescatado', descripcion: 'Los jóvenes de Grakhar han sido liberados.', pendiente: ACTO_II },
  {
    id: 'bestia_libre',
    descripcion: 'Se sacó el arpón a la Bestia del lago: deja de atacar y Lia te lleva al Templo Sumergido.',
    pendiente: 'opción nueva en la misión «bestia» (motor de misiones)',
  },
];

// npm run validate-content — falla (código 1) si hay errores; los avisos solo se muestran.
import * as C from '../src/content';
import { validarContenido } from './content-validator';

const { errores, avisos } = validarContenido();

console.log('Contenido de Crónicas de las Tres Coronas');
console.log(
  `  ${C.RAZAS.length} razas · ${C.CLASES.length} clases · ${C.ORIGENES.length} orígenes · ${C.FACCIONES.length} facciones · ` +
    `${C.ASENTAMIENTOS.length} asentamientos · ${C.CAMINOS.length} caminos`,
);
console.log(
  `  ${C.NPCS.length} NPC · ${C.RUMORES.length} rumores · ${C.CONVERSACIONES.length} conversaciones · ${C.MISIONES.length} misiones · ` +
    `${C.PLANTILLAS_RADIANTES.length} plantillas radiantes`,
);
console.log(
  `  ${C.ENEMIGOS.length} enemigos (${C.ENEMIGOS.filter((e) => e.jefe).length} jefes) · ${C.CAMPAMENTOS.length} campamentos · ` +
    `${C.MAZMORRAS.length} mazmorras · ${C.OBJETOS_MISION.length} objetos de misión · ${C.HABILIDADES.length} habilidades`,
);

console.log(
  `  Entrega 2 (validado, aún sin usar): gremio «${C.GREMIO_AVENTUREROS.apodo}» con ${C.GREMIO_AVENTUREROS.rangos.length} rangos · ` +
    `${C.MISIONES_GREMIO.length} misiones del gremio · ${C.NPCS_NUEVOS.length} NPC · ${C.MAZMORRAS_NUEVAS.length} mazmorras · ` +
    `${C.CHARLAS.length} conversaciones · ${C.BANDERAS.length} banderas nuevas`,
);

for (const a of avisos) console.log(`AVISO  ${a}`);
for (const e of errores) console.log(`ERROR  ${e}`);
console.log(`\n${errores.length} errores, ${avisos.length} avisos.`);
process.exit(errores.length > 0 ? 1 : 0);

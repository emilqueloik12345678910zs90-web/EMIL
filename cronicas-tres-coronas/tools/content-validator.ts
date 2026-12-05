// Validador de contenido: ids rotos, referencias a cosas inexistentes, diálogos sin salida y reglas de contenido.
// Lo usan `npm run validate-content` y las pruebas.
import * as C from '../src/content';
import type { Efectos, Etapa, Mision } from '../src/content';

export interface Informe {
  errores: string[];
  avisos: string[];
}

/** Banderas que el motor pone por su cuenta (no las declara ningún efecto de contenido). */
const BANDERAS_DEL_MOTOR = new Set<string>([]);

export function validarContenido(): Informe {
  const errores: string[] = [];
  const avisos: string[] = [];
  const err = (m: string): void => void errores.push(m);
  const aviso = (m: string): void => void avisos.push(m);

  // ---- Ids únicos ----
  const listas: [string, { id: string }[]][] = [
    ['atributo', C.ATRIBUTOS],
    ['raza', C.RAZAS],
    ['clase', C.CLASES],
    ['origen', C.ORIGENES],
    ['facción', C.FACCIONES],
    ['reino', C.REINOS],
    ['asentamiento', C.ASENTAMIENTOS],
    ['mazmorra', C.MAZMORRAS],
    ['enemigo', C.ENEMIGOS],
    ['campamento', C.CAMPAMENTOS],
    ['NPC', C.NPCS],
    ['misión', C.MISIONES],
    ['objeto', C.OBJETOS_MISION],
    ['habilidad', C.HABILIDADES],
  ];
  for (const [nombre, lista] of listas) {
    const vistos = new Set<string>();
    for (const x of lista) {
      if (vistos.has(x.id)) err(`${nombre} duplicado: ${x.id}`);
      vistos.add(x.id);
    }
  }

  const P = C.POR_ID;
  const existe = {
    npc: (id: string) => P.npc.has(id),
    asentamiento: (id: string) => P.asentamiento.has(id),
    mazmorra: (id: string) => P.mazmorra.has(id),
    enemigo: (id: string) => P.enemigo.has(id),
    objeto: (id: string) => P.objeto.has(id),
    faccion: (id: string) => P.faccion.has(id),
    mision: (id: string) => P.mision.has(id),
  };
  const etiquetas = new Set(C.ENEMIGOS.map((e) => e.etiqueta));

  // ---- Reinos, razas, orígenes ----
  for (const r of C.REINOS) if (!existe.faccion(r.id)) err(`Reino ${r.id} sin facción`);
  for (const r of C.RAZAS) for (const f of Object.keys(r.reputacion ?? {})) if (!existe.faccion(f)) err(`Raza ${r.id}: facción ${f} no existe`);
  for (const o of C.ORIGENES) for (const f of Object.keys(o.reputacion)) if (!existe.faccion(f)) err(`Origen ${o.id}: facción ${f} no existe`);

  // ---- Asentamientos y caminos ----
  for (const s of C.ASENTAMIENTOS) if (!C.REINOS.some((r) => r.id === s.reino)) err(`Asentamiento ${s.id}: reino ${s.reino} no existe`);
  for (const c of C.CAMINOS) {
    if (!existe.asentamiento(c.desde)) err(`Camino: ${c.desde} no existe`);
    if (!existe.asentamiento(c.hasta)) err(`Camino: ${c.hasta} no existe`);
  }

  // ---- Mazmorras y campamentos ----
  for (const m of C.MAZMORRAS) {
    for (const e of [...m.enemigos, m.jefe]) if (!existe.enemigo(e)) err(`Mazmorra ${m.id}: enemigo «${e}» no existe`);
    if (!P.enemigo.get(m.jefe)?.jefe) err(`Mazmorra ${m.id}: «${m.jefe}» no está marcado como jefe`);
  }
  for (const c of C.CAMPAMENTOS) {
    for (const e of c.enemigos) if (!existe.enemigo(e)) err(`Campamento ${c.id}: enemigo «${e}» no existe`);
    if (c.lider && !existe.enemigo(c.lider)) err(`Campamento ${c.id}: líder «${c.lider}» no existe`);
  }

  // ---- NPC ----
  for (const n of C.NPCS) {
    const q = `NPC ${n.id}`;
    if (!existe.asentamiento(n.asentamiento)) err(`${q}: asentamiento ${n.asentamiento} no existe`);
    if (!P.raza.has(n.raza)) err(`${q}: raza ${n.raza} no existe`);
    if (!n.biografia.trim()) err(`${q}: sin biografía`);
    if (n.saludos.length === 0) err(`${q}: sin saludos`);
    else if (n.saludos.length < 2) aviso(`${q}: solo ${n.saludos.length} saludo (la regla pide 2)`);
    if (n.rumores.length === 0) err(`${q}: sin rumor propio`);
    if (!n.horario && !n.trabajo && !n.ruta) err(`${q}: sin horario, lugar de trabajo ni ruta`);
    for (const s of n.ruta ?? []) if (!existe.asentamiento(s)) err(`${q}: ruta pasa por ${s}, que no existe`);
    for (const t of n.horario ?? []) if (t.desde < 0 || t.desde > 23) err(`${q}: hora de horario fuera de rango (${t.desde})`);
  }

  // ---- Rumores ----
  const banderasPuestas = new Set<string>(BANDERAS_DEL_MOTOR);
  const recoger = (e?: Efectos): void => {
    for (const b of e?.banderas ?? []) banderasPuestas.add(b);
  };
  for (const m of C.MISIONES) {
    recoger(m.recompensa);
    recoger(m.inicio?.efectos);
    for (const e of m.etapas) {
      recoger(e.efectos);
      if (e.tipo === 'decision')
        for (const o of e.opciones) {
          recoger(o.resultado?.efectos);
          recoger(o.tirada?.exito.efectos);
          recoger(o.tirada?.fallo.efectos);
        }
    }
  }
  for (const r of C.RUMORES) {
    for (const b of [r.requiere, r.invalida]) if (b && !banderasPuestas.has(b)) err(`Rumor «${r.texto.slice(0, 30)}…»: la bandera ${b} nunca se pone`);
    if (r.reino && !C.REINOS.some((k) => k.id === r.reino)) err(`Rumor: reino ${r.reino} no existe`);
  }

  // ---- Misiones ----
  const validarEfectos = (q: string, e?: Efectos): void => {
    if (!e) return;
    for (const f of Object.keys(e.reputacion ?? {})) if (!existe.faccion(f)) err(`${q}: facción ${f} no existe`);
    for (const o of [e.dar, e.quitar]) if (o && !existe.objeto(o)) err(`${q}: objeto ${o} no existe`);
    if (e.unirse && !P.faccion.get(e.unirse)?.gremio) err(`${q}: ${e.unirse} no es un gremio`);
    if (e.equipo !== undefined && (e.equipo < 0 || e.equipo > 5)) err(`${q}: nivel de equipo ${e.equipo} fuera de 0–5`);
  };
  const validarEtapa = (m: Mision, e: Etapa, i: number): void => {
    const q = `Misión ${m.id} etapa ${i + 1}`;
    if (!e.objetivo.trim()) err(`${q}: sin texto de objetivo`);
    validarEfectos(q, e.efectos);
    if ('npc' in e && !existe.npc(e.npc)) err(`${q}: NPC ${e.npc} no existe`);
    if ('mazmorra' in e && !existe.mazmorra(e.mazmorra)) err(`${q}: mazmorra ${e.mazmorra} no existe`);
    if ('objeto' in e && !existe.objeto(e.objeto)) err(`${q}: objeto ${e.objeto} no existe`);
    switch (e.tipo) {
      case 'hablar':
      case 'entregar':
        if (!e.respuesta.trim() || !e.opcion.trim()) err(`${q}: diálogo vacío`);
        break;
      case 'matar':
        if (!e.enemigo && !e.etiqueta) err(`${q}: no dice qué matar`);
        if (e.enemigo && !existe.enemigo(e.enemigo)) err(`${q}: enemigo «${e.enemigo}» no existe`);
        if (e.etiqueta && !etiquetas.has(e.etiqueta)) err(`${q}: etiqueta ${e.etiqueta} no existe`);
        if (!existe.enemigo(e.aparicion.enemigo)) err(`${q}: aparece «${e.aparicion.enemigo}», que no existe`);
        if (e.aparicion.lider && !existe.enemigo(e.aparicion.lider)) err(`${q}: líder «${e.aparicion.lider}» no existe`);
        if (e.cantidad < 1) err(`${q}: cantidad < 1`);
        {
          const ap = P.enemigo.get(e.aparicion.enemigo);
          const coincide = e.enemigo ? e.aparicion.enemigo === e.enemigo || e.aparicion.lider === e.enemigo : ap?.etiqueta === e.etiqueta;
          if (!coincide) err(`${q}: lo que aparece no cuenta para el objetivo`);
          if (e.aparicion.cantidad + (e.aparicion.lider ? 1 : 0) < e.cantidad && !e.aparicion.lider)
            err(`${q}: aparecen menos enemigos (${e.aparicion.cantidad}) de los que hay que matar (${e.cantidad})`);
        }
        break;
      case 'objeto':
        if (!existe.mazmorra(e.mazmorra)) err(`${q}: el objeto no tiene de dónde salir`);
        break;
      case 'decision': {
        if (e.opciones.length === 0) err(`${q}: decisión sin opciones (diálogo sin salida)`);
        // Siempre debe quedar alguna opción que no pueda fallar ni dependa de requisitos/oro.
        // Una opción que solo cuesta oro cuenta como salida (el oro siempre se puede ganar con encargos).
        const segura = e.opciones.some((o) => !o.tirada && !o.requiere);
        const sinCoste = e.opciones.some((o) => !o.tirada && !o.requiere && !o.coste);
        const fallosAvanzan = e.opciones.every((o) => !o.tirada || o.tirada.fallo.avanzaIgual);
        if (!segura && !fallosAvanzan) err(`${q}: todas las opciones pueden fallar o estar bloqueadas (callejón sin salida)`);
        else if (!sinCoste && !fallosAvanzan) aviso(`${q}: si fallan las tiradas, la única salida cuesta oro`);
        e.opciones.forEach((o, j) => {
          const qo = `${q} opción ${j + 1}`;
          if (!o.texto.trim()) err(`${qo}: sin texto`);
          if (!o.tirada && !o.resultado) err(`${qo}: sin resultado`);
          if (o.tirada) {
            if (!P.atributo.has(o.tirada.atributo)) err(`${qo}: atributo ${o.tirada.atributo} no existe`);
            if (o.tirada.cd < 2 || o.tirada.cd > 30) err(`${qo}: CD ${o.tirada.cd} fuera de rango`);
          }
          for (const r of [o.resultado, o.tirada?.exito, o.tirada?.fallo]) {
            if (!r) continue;
            if (!r.respuesta.trim()) err(`${qo}: respuesta vacía`);
            validarEfectos(qo, r.efectos);
            if (r.siguiente !== undefined && (r.siguiente < 0 || r.siguiente >= m.etapas.length)) err(`${qo}: salta a la etapa ${r.siguiente}, que no existe`);
          }
          if (o.requiere && !banderasPuestas.has(o.requiere) && !existe.objeto(o.requiere)) err(`${qo}: requiere «${o.requiere}», que nunca se consigue`);
          // Regla: cada decisión dice qué deja (bandera, efecto, salto o fin).
          const deja = [o.resultado, o.tirada?.exito].some((r) => r && (r.efectos || r.siguiente !== undefined)) || o.final;
          if (!deja && !o.tirada) aviso(`${qo}: no deja bandera ni efecto (solo avanza)`);
        });
        break;
      }
    }
  };
  for (const m of C.MISIONES) {
    const q = `Misión ${m.id}`;
    if (m.etapas.length === 0) err(`${q}: sin etapas`);
    if (m.requiere && !existe.mision(m.requiere)) err(`${q}: requiere la misión ${m.requiere}, que no existe`);
    if (m.faccion && !existe.faccion(m.faccion)) err(`${q}: facción ${m.faccion} no existe`);
    if (m.tipo !== 'principal' && !m.inicio) err(`${q}: no es principal y nadie la ofrece`);
    if (m.inicio) {
      if (!existe.npc(m.inicio.npc)) err(`${q}: la ofrece ${m.inicio.npc}, que no existe`);
      validarEfectos(q, m.inicio.efectos);
    }
    const r = m.recompensa;
    if (!r || (!r.oro && !r.xp && !r.unirse && !r.equipo)) err(`${q}: sin recompensa`);
    validarEfectos(`${q} recompensa`, r);
    m.etapas.forEach((e, i) => validarEtapa(m, e, i));
  }
  if (!C.MISIONES.some((m) => m.id === C.INTRO.misionInicial)) err(`INTRO: la misión ${C.INTRO.misionInicial} no existe`);
  if (!existe.asentamiento(C.INTRO.asentamiento)) err(`INTRO: el asentamiento ${C.INTRO.asentamiento} no existe`);

  // ---- Radiantes ----
  for (const t of C.PLANTILLAS_RADIANTES)
    for (const lista of Object.values(t.presasPorBioma ?? {})) for (const e of lista) if (!existe.enemigo(e)) err(`Radiante ${t.id}: presa «${e}» no existe`);

  // ---- Clases y armas ----
  for (const c of C.CLASES) if ((C.ARMAS[c.arma]?.length ?? 0) !== C.DANO_ARMA.length) err(`Clase ${c.id}: el arma ${c.arma} no tiene ${C.DANO_ARMA.length} niveles`);
  for (const o of C.ORIGENES) if (o.armadura !== undefined && !C.ARMADURAS[o.armadura]) err(`Origen ${o.id}: armadura ${o.armadura} no existe`);

  // ---- Nombre prohibido (SPEC §1: Valdoria pasa a ser Castelvar) ----
  const texto = JSON.stringify(C);
  if (/valdoria/i.test(texto)) err('Aparece «Valdoria» en el contenido: el reino se llama Castelvar');

  return { errores, avisos };
}

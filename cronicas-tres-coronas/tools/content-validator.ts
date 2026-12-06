// Validador de contenido: ids rotos, referencias a cosas inexistentes, diálogos sin salida y reglas de contenido.
// Lo usan `npm run validate-content` y las pruebas.
import * as C from '../src/content';
import type { Efectos, EfectosCharla, Etapa, Mision, Requisito } from '../src/content';
import { LIMITES_MUNDO } from '../src/core/mundo';

/** Máximo de frases por respuesta de NPC (00_FORMATO.md: se leen en el móvil). */
export const MAX_FRASES = 4;

/**
 * Cuenta las frases de un texto: corta tras «.», «!», «?» o «…» (con comillas de cierre) cuando sigue un espacio y una
 * mayúscula, un número o un signo de apertura. «esté… preparada» o «un tal V. en» siguen siendo una sola frase.
 */
export function contarFrases(texto: string): number {
  const t = texto.trim();
  if (!t) return 0;
  return t.split(/(?<=[.!?…])[»"”’)]*\s+(?=[«"“¿¡(]?[A-ZÁÉÍÓÚÜÑ0-9])/u).filter((x) => x.trim()).length;
}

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
    esGremio: (id: string) => P.faccion.get(id)?.gremio === true,
    enemigoDef: (id: string) => P.enemigo.get(id),
    bandera: (id: string) => banderasPuestas.has(id),
    etiqueta: (id: string) => etiquetas.has(id),
  };
  type Existe = typeof existe;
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
  const validarEfectos = (q: string, e: Efectos | undefined, ex: Existe): void => {
    if (!e) return;
    for (const f of Object.keys(e.reputacion ?? {})) if (!ex.faccion(f)) err(`${q}: facción ${f} no existe`);
    for (const o of [e.dar, e.quitar]) if (o && !ex.objeto(o)) err(`${q}: objeto ${o} no existe`);
    if (e.unirse && !ex.esGremio(e.unirse)) err(`${q}: ${e.unirse} no es un gremio`);
    if (e.equipo !== undefined && (e.equipo < 0 || e.equipo > 5)) err(`${q}: nivel de equipo ${e.equipo} fuera de 0–5`);
  };
  const validarEtapa = (m: Mision, e: Etapa, i: number, ex: Existe): void => {
    const q = `Misión ${m.id} etapa ${i + 1}`;
    if (!e.objetivo.trim()) err(`${q}: sin texto de objetivo`);
    validarEfectos(q, e.efectos, ex);
    if ('npc' in e && !ex.npc(e.npc)) err(`${q}: NPC ${e.npc} no existe`);
    if ('mazmorra' in e && !ex.mazmorra(e.mazmorra)) err(`${q}: mazmorra ${e.mazmorra} no existe`);
    if ('objeto' in e && !ex.objeto(e.objeto)) err(`${q}: objeto ${e.objeto} no existe`);
    switch (e.tipo) {
      case 'hablar':
      case 'entregar':
        if (!e.respuesta.trim() || !e.opcion.trim()) err(`${q}: diálogo vacío`);
        break;
      case 'matar':
        if (!e.enemigo && !e.etiqueta) err(`${q}: no dice qué matar`);
        if (e.enemigo && !ex.enemigo(e.enemigo)) err(`${q}: enemigo «${e.enemigo}» no existe`);
        if (e.etiqueta && !ex.etiqueta(e.etiqueta)) err(`${q}: etiqueta ${e.etiqueta} no existe`);
        if (!ex.enemigo(e.aparicion.enemigo)) err(`${q}: aparece «${e.aparicion.enemigo}», que no existe`);
        if (e.aparicion.lider && !ex.enemigo(e.aparicion.lider)) err(`${q}: líder «${e.aparicion.lider}» no existe`);
        if (e.cantidad < 1) err(`${q}: cantidad < 1`);
        {
          const ap = ex.enemigoDef(e.aparicion.enemigo);
          const coincide = e.enemigo ? e.aparicion.enemigo === e.enemigo || e.aparicion.lider === e.enemigo : ap?.etiqueta === e.etiqueta;
          if (!coincide) err(`${q}: lo que aparece no cuenta para el objetivo`);
          if (e.aparicion.cantidad + (e.aparicion.lider ? 1 : 0) < e.cantidad && !e.aparicion.lider)
            err(`${q}: aparecen menos enemigos (${e.aparicion.cantidad}) de los que hay que matar (${e.cantidad})`);
        }
        break;
      case 'objeto':
        if (!ex.mazmorra(e.mazmorra)) err(`${q}: el objeto no tiene de dónde salir`);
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
            validarEfectos(qo, r.efectos, ex);
            if (r.siguiente !== undefined && (r.siguiente < 0 || r.siguiente >= m.etapas.length)) err(`${qo}: salta a la etapa ${r.siguiente}, que no existe`);
          }
          if (o.requiere && !ex.bandera(o.requiere) && !ex.objeto(o.requiere)) err(`${qo}: requiere «${o.requiere}», que nunca se consigue`);
          // Regla: cada decisión dice qué deja (bandera, efecto, salto o fin).
          const deja = [o.resultado, o.tirada?.exito].some((r) => r && (r.efectos || r.siguiente !== undefined)) || o.final;
          if (!deja && !o.tirada) aviso(`${qo}: no deja bandera ni efecto (solo avanza)`);
        });
        break;
      }
    }
  };
  const validarMisiones = (lista: Mision[], ex: Existe): void => {
  for (const m of lista) {
    const q = `Misión ${m.id}`;
    if (m.etapas.length === 0) err(`${q}: sin etapas`);
    if (m.requiere && !ex.mision(m.requiere)) err(`${q}: requiere la misión ${m.requiere}, que no existe`);
    if (m.faccion && !ex.faccion(m.faccion)) err(`${q}: facción ${m.faccion} no existe`);
    if (m.tipo !== 'principal' && !m.inicio) err(`${q}: no es principal y nadie la ofrece`);
    if (m.inicio) {
      if (!ex.npc(m.inicio.npc)) err(`${q}: la ofrece ${m.inicio.npc}, que no existe`);
      validarEfectos(q, m.inicio.efectos, ex);
    }
    const r = m.recompensa;
    if (!r || (!r.oro && !r.xp && !r.unirse && !r.equipo)) err(`${q}: sin recompensa`);
    validarEfectos(`${q} recompensa`, r, ex);
    m.etapas.forEach((e, i) => validarEtapa(m, e, i, ex));
  }
  };
  validarMisiones(C.MISIONES, existe);

  if (!C.MISIONES.some((m) => m.id === C.INTRO.misionInicial)) err(`INTRO: la misión ${C.INTRO.misionInicial} no existe`);
  if (!existe.asentamiento(C.INTRO.asentamiento)) err(`INTRO: el asentamiento ${C.INTRO.asentamiento} no existe`);

  // ---- Entrega 2: gremio, misiones ave, NPC, mazmorras nuevas, banderas, conversaciones y afinidad ----
  {
    const npcsTodos = new Map([...C.NPCS, ...C.NPCS_NUEVOS].map((n) => [n.id, n]));
    const mazmorrasTodas = new Map([...C.MAZMORRAS, ...C.MAZMORRAS_NUEVAS].map((m) => [m.id, m]));
    const misionesTodas = new Map([...C.MISIONES, ...C.MISIONES_GREMIO].map((m) => [m.id, m]));
    const faccionesTodas = new Map<string, { gremio: boolean }>([...C.FACCIONES, C.GREMIO_AVENTUREROS].map((f) => [f.id, f]));
    const registro = new Map(C.BANDERAS.map((b) => [b.id, b]));
    /** Banderas reales: las que ponen las misiones del prototipo y las declaradas en banderas.ts. */
    const banderaReal = (b: string): boolean => banderasPuestas.has(b) || registro.has(b);
    const ex2: Existe = {
      ...existe,
      npc: (id) => npcsTodos.has(id),
      mazmorra: (id) => mazmorrasTodas.has(id),
      mision: (id) => misionesTodas.has(id),
      faccion: (id) => faccionesTodas.has(id),
      esGremio: (id) => faccionesTodas.get(id)?.gremio === true,
      bandera: banderaReal,
    };

    // Ids únicos y sin chocar con lo que ya existe.
    const unicos = (nombre: string, viejos: { id: string }[], nuevos: { id: string }[]): void => {
      const vistos = new Set(viejos.map((x) => x.id));
      for (const x of nuevos) {
        if (vistos.has(x.id)) err(`${nombre} nuevo con id repetido: ${x.id}`);
        vistos.add(x.id);
      }
    };
    unicos('NPC', C.NPCS, C.NPCS_NUEVOS);
    unicos('Mazmorra', [...C.MAZMORRAS, ...C.CAMPAMENTOS], C.MAZMORRAS_NUEVAS);
    unicos('Misión', C.MISIONES, C.MISIONES_GREMIO);
    unicos('Facción', C.FACCIONES, [C.GREMIO_AVENTUREROS]);
    unicos('Bandera', [], C.BANDERAS);
    for (const b of C.BANDERAS) if (banderasPuestas.has(b.id)) err(`Bandera ${b.id}: ya la pone una misión del prototipo, no se declara`);

    // Caminos: sin pares repetidos.
    const pares = new Set<string>();
    for (const c of C.CAMINOS) {
      const k = [c.desde, c.hasta].sort().join('–');
      if (pares.has(k)) err(`Camino repetido: ${k}`);
      pares.add(k);
    }
    const conectados = (a: string, b: string): boolean => pares.has([a, b].sort().join('–'));

    // Gremio de Aventureros.
    const G = C.GREMIO_AVENTUREROS;
    if (!existe.asentamiento(G.sede.asentamiento)) err(`Gremio: sede en ${G.sede.asentamiento}, que no existe`);
    for (const o of G.oficinas) if (!existe.asentamiento(o)) err(`Gremio: oficina en ${o}, que no existe`);
    if (!npcsTodos.has(G.lider)) err(`Gremio: líder ${G.lider} no existe`);
    G.rangos.forEach((r, i) => {
      if (r.rango !== i + 1) err(`Gremio: el rango ${r.nombre} debería ser el ${i + 1}`);
      if (i > 0 && r.puntos <= G.rangos[i - 1]!.puntos) err(`Gremio: el rango ${r.nombre} no pide más puntos que el anterior`);
    });
    if (G.rangos.length !== 6) err(`Gremio: tiene ${G.rangos.length} rangos (son 6)`);
    const rangoValido = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= G.rangos.length;

    // NPC nuevos.
    for (const n of C.NPCS_NUEVOS) {
      const q = `NPC nuevo ${n.id}`;
      if (!existe.asentamiento(n.asentamiento)) err(`${q}: asentamiento ${n.asentamiento} no existe`);
      if (!P.raza.has(n.raza)) err(`${q}: raza ${n.raza} no existe`);
      if (!n.biografia.trim()) err(`${q}: sin biografía`);
      if (n.saludos.length < 2) err(`${q}: necesita 2 saludos`);
      if (n.rumores.length === 0) err(`${q}: sin rumor propio`);
      if (!n.horario && !n.trabajo && !n.ruta) err(`${q}: sin horario, lugar de trabajo ni ruta`);
      for (const t of n.horario ?? []) if (t.desde < 0 || t.desde > 23) err(`${q}: hora de horario fuera de rango (${t.desde})`);
      const ruta = n.ruta ?? [];
      for (const s of ruta) if (!existe.asentamiento(s)) err(`${q}: ruta pasa por ${s}, que no existe`);
      for (let i = 1; i < ruta.length; i++)
        if (!conectados(ruta[i - 1]!, ruta[i]!)) err(`${q}: no hay camino entre ${ruta[i - 1]} y ${ruta[i]}`);
      if (!C.OFICIOS[n.oficio]) err(`${q}: oficio ${n.oficio} sin nombre visible`);
    }

    // Mazmorras nuevas (escala del contenido: límites del mundo ÷ 4).
    for (const m of C.MAZMORRAS_NUEVAS) {
      const q = `Mazmorra nueva ${m.id}`;
      for (const e of [...m.enemigos, m.jefe]) if (!existe.enemigo(e)) err(`${q}: enemigo «${e}» no existe`);
      if (!P.enemigo.get(m.jefe)?.jefe) err(`${q}: «${m.jefe}» no está marcado como jefe`);
      if (m.nivel < 1 || m.nivel > 7) err(`${q}: nivel ${m.nivel} fuera de 1–7`);
      if (m.nivelMax !== undefined && (m.nivelMax < m.nivel || m.nivelMax > 7)) err(`${q}: nivel máximo ${m.nivelMax} incoherente`);
      if (m.x < LIMITES_MUNDO.xMin / 4 || m.x > LIMITES_MUNDO.xMax / 4 || m.z < LIMITES_MUNDO.zMin / 4 || m.z > LIMITES_MUNDO.zMax / 4)
        err(`${q}: entrada (${m.x}, ${m.z}) fuera de la zona caminable`);
      if (m.bajo) {
        const s = P.asentamiento.get(m.bajo);
        if (!s) err(`${q}: está bajo ${m.bajo}, que no existe`);
        else if (s.x !== m.x || s.z !== m.z) err(`${q}: está bajo ${m.bajo} pero sus coordenadas no son las del asentamiento`);
      }
      for (const id of m.misiones ?? []) {
        const mi = misionesTodas.get(id);
        if (!mi) err(`${q}: misión ${id} no existe`);
        else if (!mi.etapas.some((e) => 'mazmorra' in e && e.mazmorra === m.id)) err(`${q}: la misión ${id} no pasa por aquí`);
      }
      if (m.banderaAlLimpiar && !banderaReal(m.banderaAlLimpiar)) err(`${q}: bandera ${m.banderaAlLimpiar} no declarada`);
    }

    // Misiones del gremio: mismas reglas que las demás, con los ids nuevos, más las del gremio.
    validarMisiones(C.MISIONES_GREMIO, ex2);
    const textosDeMision: [string, string][] = [];
    for (const m of C.MISIONES_GREMIO) {
      const q = `Misión ${m.id}`;
      if (m.faccion !== 'aventureros') err(`${q}: no es del gremio aventureros`);
      if (m.rangoMinimo !== undefined && !rangoValido(m.rangoMinimo)) err(`${q}: rango mínimo ${m.rangoMinimo} no existe`);
      if (m.plazo) {
        if (m.plazo.dias <= 0) err(`${q}: plazo de ${m.plazo.dias} días`);
        validarEfectos(`${q} plazo`, m.plazo.siVence, ex2);
      }
      if (m.inicio) textosDeMision.push([`${q} inicio`, m.inicio.respuesta]);
      m.etapas.forEach((e, i) => {
        if ('respuesta' in e) textosDeMision.push([`${q} etapa ${i + 1}`, e.respuesta]);
      });
    }
    for (const [q, t] of textosDeMision) if (contarFrases(t) > MAX_FRASES) err(`${q}: ${contarFrases(t)} frases (máximo ${MAX_FRASES})`);

    // Banderas y efectos de todo lo nuevo.
    const banderasNuevasPuestas = new Set<string>();
    const anotar = (e?: Efectos): void => {
      for (const b of e?.banderas ?? []) banderasNuevasPuestas.add(b);
    };
    const efectoBanderas = (q: string, e?: Efectos): void => {
      for (const b of e?.banderas ?? []) if (!banderaReal(b)) err(`${q}: bandera ${b} no existe (declárala en banderas.ts)`);
      anotar(e);
    };
    const validarAfinidades = (q: string, e?: Efectos): void => {
      for (const [npc, d] of Object.entries(e?.afinidad ?? {})) {
        if (!npcsTodos.has(npc)) err(`${q}: afinidad con ${npc}, que no existe`);
        const rango = C.AFINIDAD.max - C.AFINIDAD.min;
        if (!Number.isInteger(d) || d === 0 || Math.abs(d) > rango) err(`${q}: cambio de afinidad ${d} no válido`);
      }
      if (e?.puntosGremio !== undefined && e.puntosGremio <= 0) err(`${q}: puntos de gremio ${e.puntosGremio}`);
      if (e?.rangoGremio !== undefined && !rangoValido(e.rangoGremio)) err(`${q}: rango de gremio ${e.rangoGremio} no existe`);
    };
    for (const m of C.MISIONES_GREMIO) {
      const todos: [string, Efectos | undefined][] = [
        [`Misión ${m.id} recompensa`, m.recompensa],
        [`Misión ${m.id} inicio`, m.inicio?.efectos],
        [`Misión ${m.id} plazo`, m.plazo?.siVence],
        ...m.etapas.map((e, i): [string, Efectos | undefined] => [`Misión ${m.id} etapa ${i + 1}`, e.efectos]),
      ];
      for (const [q, e] of todos) {
        efectoBanderas(q, e);
        validarAfinidades(q, e);
      }
    }
    for (const m of C.MAZMORRAS_NUEVAS) if (m.banderaAlLimpiar) banderasNuevasPuestas.add(m.banderaAlLimpiar);

    // Requisitos de las conversaciones.
    const validarRequisito = (q: string, r: Requisito, npcPropio: string): void => {
      switch (r.tipo) {
        case 'bandera':
          if (!banderaReal(r.bandera)) err(`${q}: requiere la bandera ${r.bandera}, que no existe`);
          break;
        case 'objeto':
          if (!existe.objeto(r.objeto)) err(`${q}: requiere el objeto ${r.objeto}, que no existe`);
          break;
        case 'reputacion':
          if (!faccionesTodas.has(r.faccion)) err(`${q}: facción ${r.faccion} no existe`);
          if (r.minimo < -100 || r.minimo > 100) err(`${q}: reputación mínima ${r.minimo} fuera de rango`);
          break;
        case 'afinidad':
          if (r.npc && !npcsTodos.has(r.npc)) err(`${q}: afinidad con ${r.npc}, que no existe`);
          if (!Number.isInteger(r.minimo) || r.minimo < C.AFINIDAD.min || r.minimo > C.AFINIDAD.max)
            err(`${q}: afinidad mínima ${r.minimo} fuera de ${C.AFINIDAD.min}…${C.AFINIDAD.max}`);
          if (r.npc === npcPropio) aviso(`${q}: la afinidad con el propio NPC no necesita npc`);
          break;
        case 'mision':
          if (!misionesTodas.has(r.mision)) err(`${q}: misión ${r.mision} no existe`);
          break;
        case 'miembro':
          if (!faccionesTodas.get(r.gremio)?.gremio) err(`${q}: ${r.gremio} no es un gremio`);
          break;
        case 'rangoGremio':
          if (!rangoValido(r.minimo)) err(`${q}: rango de gremio ${r.minimo} no existe`);
          break;
        case 'clase':
          if (!P.clase.has(r.clase)) err(`${q}: clase ${r.clase} no existe`);
          break;
        case 'pociones':
          if (r.minimo < 1) err(`${q}: pociones mínimas ${r.minimo}`);
          break;
        case 'hablado':
          if (!npcsTodos.has(r.npc)) err(`${q}: haber hablado con ${r.npc}, que no existe`);
          break;
        case 'comproHoy':
          break;
        case 'no':
          validarRequisito(q, r.requisito, npcPropio);
          break;
        case 'algunoDe':
          if (r.opciones.length < 2) err(`${q}: «algunoDe» con menos de 2 opciones`);
          for (const o of r.opciones) validarRequisito(q, o, npcPropio);
          break;
      }
    };
    const validarEfectosCharla = (q: string, e?: EfectosCharla): void => {
      if (!e) return;
      validarEfectos(q, e, ex2);
      efectoBanderas(q, e);
      validarAfinidades(q, e);
      if (e.empiezaMision && !misionesTodas.has(e.empiezaMision)) err(`${q}: empieza la misión ${e.empiezaMision}, que no existe`);
      if (e.revelaMazmorra && !mazmorrasTodas.has(e.revelaMazmorra)) err(`${q}: revela la mazmorra ${e.revelaMazmorra}, que no existe`);
      if (e.mejora && (e.mejora.minutos <= 0 || e.mejora.porcentaje < 0)) err(`${q}: mejora temporal no válida`);
      if (e.mana !== undefined && e.mana <= 0) err(`${q}: maná ${e.mana}`);
    };
    const frases = (q: string, t: string): void => {
      if (!t.trim()) err(`${q}: respuesta vacía`);
      const n = contarFrases(t);
      if (n > MAX_FRASES) err(`${q}: ${n} frases (máximo ${MAX_FRASES})`);
    };
    const conCharla = new Set<string>();
    for (const ch of C.CHARLAS) {
      const qn = `Charla ${ch.npc}`;
      if (!npcsTodos.has(ch.npc)) err(`${qn}: el NPC no existe`);
      if (conCharla.has(ch.npc)) err(`${qn}: repetida`);
      conCharla.add(ch.npc);
      if (!ch.historia.trim()) err(`${qn}: sin historia`);
      if (ch.opciones.length !== 3) err(`${qn}: tiene ${ch.opciones.length} opciones (son 3)`);
      ch.opciones.forEach((o, i) => {
        const q = `${qn} opción ${i + 1}`;
        if (o.numero !== i + 1) err(`${q}: numerada como ${o.numero}`);
        if (!o.pregunta.trim()) err(`${q}: sin pregunta`);
        if (o.numero < 3 && (o.requiere?.length || o.tirada)) err(`${q}: las opciones 1 y 2 están siempre disponibles`);
        if (o.numero === 3 && !o.requiere?.length && !o.tirada) err(`${q}: la opción personal necesita condición o tirada`);
        for (const r of o.requiere ?? []) validarRequisito(q, r, ch.npc);
        if (o.coste !== undefined && o.coste <= 0) err(`${q}: coste ${o.coste}`);
        if (o.tirada) {
          if (!P.atributo.has(o.tirada.atributo)) err(`${q}: atributo ${o.tirada.atributo} no existe`);
          if (o.tirada.cd < 2 || o.tirada.cd > 30) err(`${q}: CD ${o.tirada.cd} fuera de rango`);
          if (o.tirada.evitar?.coste !== undefined && o.tirada.evitar.coste <= 0) err(`${q}: soborno de ${o.tirada.evitar.coste}`);
          if (o.tirada.evitar?.requisito) validarRequisito(q, o.tirada.evitar.requisito, ch.npc);
          if (!o.tirada.evitar?.coste && !o.tirada.evitar?.requisito && o.tirada.evitar) err(`${q}: «evitar» vacío`);
          frases(`${q} fallo`, o.tirada.fallo.texto);
          validarEfectosCharla(`${q} fallo`, o.tirada.fallo.efectos);
        }
        frases(q, o.respuesta.texto);
        validarEfectosCharla(q, o.respuesta.efectos);
        for (const v of o.variantes ?? []) {
          validarRequisito(`${q} variante`, v.si, ch.npc);
          if (!v.texto && !v.efectos) err(`${q}: variante sin texto ni efectos`);
          if (v.texto) frases(`${q} variante`, v.texto);
          validarEfectosCharla(`${q} variante`, v.efectos);
        }
        for (const t of o.alAzar ?? []) frases(`${q} al azar`, t);
      });
    }
    for (const id of npcsTodos.keys()) if (!conCharla.has(id)) err(`NPC ${id}: sin conversación (docs/lore/npc/)`);

    // Afinidad.
    const A = C.AFINIDAD;
    if (A.min !== -10 || A.max !== 10) err(`Afinidad: el rango es −10…+10 (está en ${A.min}…${A.max})`);
    if (A.inicial < A.min || A.inicial > A.max || A.umbralAmistad < A.min || A.umbralAmistad > A.max) err('Afinidad: valores fuera de rango');

    // Registro de banderas: las no pendientes se ponen en algún sitio; las pendientes todavía no.
    for (const b of C.BANDERAS) {
      if (!b.descripcion.trim()) err(`Bandera ${b.id}: sin descripción`);
      if (b.pendiente && banderasNuevasPuestas.has(b.id)) aviso(`Bandera ${b.id}: marcada pendiente pero ya se pone`);
      if (!b.pendiente && !banderasNuevasPuestas.has(b.id)) err(`Bandera ${b.id}: nadie la pone (márcala pendiente o ponla en un efecto)`);
    }

    // Objetos nuevos: cada uno se puede conseguir (lo da algo o lo suelta un jefe).
    const obtenibles = new Set<string>();
    const dar = (e?: Efectos): void => void (e?.dar && obtenibles.add(e.dar));
    for (const m of [...C.MISIONES, ...C.MISIONES_GREMIO]) {
      dar(m.recompensa);
      dar(m.inicio?.efectos);
      for (const e of m.etapas) {
        dar(e.efectos);
        if (e.tipo === 'objeto') obtenibles.add(e.objeto);
        if (e.tipo === 'decision') for (const o of e.opciones) [o.resultado, o.tirada?.exito, o.tirada?.fallo].forEach((r) => dar(r?.efectos));
      }
    }
    for (const ch of C.CHARLAS)
      for (const o of ch.opciones) [o.respuesta.efectos, o.tirada?.fallo.efectos, ...(o.variantes ?? []).map((v) => v.efectos)].forEach(dar);
    for (const o of C.OBJETOS_MISION) if (!obtenibles.has(o.id)) err(`Objeto ${o.id}: no hay forma de conseguirlo`);
  }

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

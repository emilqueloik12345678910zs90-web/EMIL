# 07 · El Gremio de Aventureros

**Contenido nuevo.** Es el quinto gremio y hay que añadirlo a `src/content/` con id **`aventureros`**. Es el gremio
pensado para el jugador que quiere explorar mazmorras, cazar monstruos y subir de rango.

## Resumen

| Campo | Valor |
| --- | --- |
| Nombre | **Gremio de Aventureros del Valle**, conocido como **«la Brújula»** |
| Id | `aventureros` |
| Color | Bronce #C9853A |
| Emblema | Brújula de bronce con una espada como aguja |
| Sede | **La Rosa de los Vientos**, en Castelvar (`01_CASTELVAR.md`) |
| Delegaciones | Un tablón y un registrador en cada asentamiento; oficinas pequeñas en Norhelm y Lunargenta |
| Líder | **Maestra Valeria Cruzcaminos** |
| Miembros (lore) | Unos 400 aventureros registrados en el valle |
| Ventaja de miembro | **+25 % de oro y experiencia en contratos del gremio** y la **Brújula del Gremio**, que señala en la brújula del HUD la mazmorra no explorada más cercana |
| Compatible con | Todos los demás gremios: se puede pertenecer a la Brújula y a otro gremio a la vez |

## Historia

- **207 DS.** Tras el Invierno Rojo, los caminos se llenan de bandidos y bestias hambrientas, y ningún reino tiene
  soldados para todo. El cartógrafo mediano **Orrin Pasolargo** abre en Castelvar una mesa donde cualquiera puede
  ofrecer un trabajo y cualquiera puede aceptarlo por un precio justo, a cambio de una comisión del 10 %.
- **215 DS.** El Consejo de Castelvar reconoce a la Brújula como gremio. Norhelm y Sylvaren permiten sus tablones,
  aunque la Compañía del Lobo se burla de ellos («aficionados con mapa»).
- **254 DS.** Orrin muere dentro de una mazmorra y deja su **Gran Mapa** incompleto, con marcas que nadie entiende.
- **288 DS.** **Valeria Cruzcaminos** pierde la pierna izquierda en el Nido de Telaraña y deja las aventuras para
  dirigir el gremio.
- **300 DS.** Con los wyverns y los ataques, el gremio nunca ha tenido tanto trabajo ni tan pocos aventureros vivos.

**Relación con la trama:** las marcas del Gran Mapa de Orrin señalan túneles antiguos que bajan hacia el Pico
Ceniciento: el mismo túnel por el que subieron los goblins a Hondaroca. El culto quiere el mapa (cadena de misiones del
gremio).

## Rangos

El jugador sube de rango con **puntos de gremio**: 1 punto por contrato normal, 3 por mazmorra limpiada y 5 por
contrato de jefe.

| Rango | Placa | Puntos | Qué desbloquea |
| --- | --- | --- | --- |
| 1 · Cobre | Placa de cobre | 0 (al registrarse) | Contratos de caza y recolección de nivel 1–2 |
| 2 · Hierro | Placa de hierro | 5 | Contratos de mazmorra de nivel 1–3; 10 % de descuento en el almacén del gremio |
| 3 · Bronce | Placa de bronce | 15 | Contratos de jefe; un **cofre personal** en cada sede (almacenamiento) |
| 4 · Plata | Placa de plata | 30 | Contratos de nivel 4–5; **compañero temporal** del gremio para una mazmorra (después de la alfa) |
| 5 · Oro | Placa de oro | 50 | Misiones de élite; título «Explorador del Valle» en los saludos de los NPC |
| 6 · Adamante | Placa negra con brújula dorada | 80 + completar la cadena del gremio | Leyenda: la Brújula Viva (objeto único) y una estatua en La Rosa de los Vientos |

La placa se ve en el cinturón del personaje: es una pieza visual pequeña que cambia de metal.

## Tipos de contrato (tablón)

Los **encargos radiantes del tablón** que ya existen pasan a ser **contratos del gremio**. Antes de registrarse, el
jugador solo ve los de rango Cobre, y no ganan puntos.

| Tipo | Ejemplo | Plantilla |
| --- | --- | --- |
| Caza | «Mata 5 lobos que atacan los rebaños de Robledo» | Enemigo + cantidad + zona |
| Limpieza de mazmorra | «Despeja la Grieta del Puente» | Mazmorra + jefe |
| Jefe con recompensa | «Se busca: Capitán sin Bandera, 300 coronas» | Jefe único + bonificación |
| Recuperación | «Recupera el anillo de la viuda Hessa en las Bodegas Quemadas» | Objeto + mazmorra |
| Exploración | «Descubre y marca 3 lugares del Gran Mapa» | Lugares sin descubrir |
| Recolección | «8 setas de luna para Ilyra» | Objeto + cantidad + bioma |
| Escolta (después de la alfa) | «Lleva a la mensajera Kelda hasta Norhelm» | NPC + ruta |

**Regla de mundo vivo:** si el jugador no acepta un contrato de jefe en 3 días de juego, la **Compañía Azul** lo
cumple. El contrato desaparece y aparece un rumor nuevo.

## Personajes del gremio

**Maestra Valeria Cruzcaminos**, humana, 48 años. Líder.
- **Aspecto:** alta, pelo cobrizo corto con canas, pierna izquierda de madera y bronce tallada con runas de mapa,
  chaqueta larga de cuero marrón con la brújula al pecho y un bastón que es también una espada.
- **Personalidad:** práctica, irónica y protectora con los novatos. **Quiere** que vuelvan vivos.
- **Secreto:** guarda el Gran Mapa de Orrin y sabe que alguien ha intentado robarlo dos veces.
- **Horario:** La Rosa de los Vientos 8–20, El Grifo Dorado 20–23.

**Tobías Tinta**, mediano, 34 años. Registrador en la sede.
- **Aspecto:** gafas redondas, manos manchadas de tinta, montañas de pergaminos.
- **Personalidad:** pedante, encantador, apuesta a qué aventurero vuelve. Da las placas y explica los rangos.

**Nessa Ojo de Halcón**, elfa, 260 años. Jefa de la oficina de Lunargenta.
- **Aspecto:** cicatriz sobre un ojo blanco, arco corto y capa de bronce gastado.
- Fue la compañera de Orrin y sabe leer parte del Gran Mapa.

**La Compañía Azul**, grupo rival de 4 aventureros que recorre el mundo por su cuenta (mundo vivo):
- **Kael Dorna** (humano, líder, espada y escudo azul).
- **Mirta** (enana, ballesta).
- **Fenn** (elfo, mago, muy joven).
- **Gruk** (orco, hacha, el más simpático).

Aparecen en caminos y tabernas, compiten por contratos y pueden desaparecer en una mazmorra (misión ave4).

## Cadena de misiones del gremio (6)

| Id | Nombre | Rango | Resumen | Recompensa |
| --- | --- | --- | --- | --- |
| `ave1` | Placa de cobre | 1 | Registrarse con Tobías y cumplir un contrato de caza cerca de Castelvar | Placa de cobre, 40 oro |
| `ave2` | Las marcas de Orrin | 2 | Valeria enseña el Gran Mapa: descubrir 3 lugares marcados (Puente de Piedra, Torre Vigía Rota, Círculo de los Ancestros) | 3 puntos, mapa mejorado |
| `ave3` | La grieta bajo el puente | 2 | Una marca lleva a la **Grieta del Puente**: limpiarla | 100 oro, botas de explorador |
| `ave4` | La Compañía Azul no vuelve | 3 | La Compañía Azul entró en la **Torre Hundida** hace 3 días. Rescatarlos; Fenn no sobrevive si el jugador tarda más de 2 días | Amistad de la Compañía; Gruk te regala su hacha |
| `ave5` | Ladrones de mapas | 4 | Alguien roba el Gran Mapa: seguir el rastro hasta un cultista y luego hasta las **Catacumbas de Castelvar** | Recuperar el mapa, 200 oro |
| `ave6` | Donde terminan los mapas | 5 | Con el mapa completo, bajar a la **Bóveda Enana Perdida** y descubrir el túnel que lleva al Pico (enlaza con el Acto III) | Rango Adamante, Brújula Viva |

**Banderas:** `gremio_registrado`, `mapa_orrin`, `compania_azul_salvada`, `fenn_muerto`, `mapa_robado`, `boveda_abierta`.

## Lo que dice la gente

- Guardias: «Otro de la Brújula. Si mueres, ¿a quién mandamos la placa?»
- Compañía del Lobo: «Nosotros peleamos guerras. Ellos persiguen ratas.» Desde el rango Plata: «Bueno… algunos valen.»
- Pueblo: «La Brújula vino cuando los soldados no vinieron.»

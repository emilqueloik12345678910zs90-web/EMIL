# 03 · Reinos, gremios y el culto

Los ids, colores y ventajas son los de `src/content/` y no cambian.

## Los cuatro reinos

### Corona de Castelvar (`castelvar`, #e0bc5a)

- **Capital:** Castelvar. **Otros asentamientos:** Robledo y Vadoclaro.
- **Gobierno:** monarquía hereditaria con un **Consejo de los Siete** (nobles, el Templo y los gremios de mercaderes).
  Hoy hay una **reina sin coronar** (Isolde) y un **regente** (el Duque Morvan) hasta la coronación, que el consejo
  aplaza «hasta que pase el peligro».
- **Población:** unos 48.000 (12.000 en la capital).
- **Ejército:** 2.000 soldados de la Guardia Real, 600 jinetes y levas campesinas. El Capitán Rodrik manda la guardia
  de la capital, pero Morvan controla la paga.
- **Cultura:** orgullosa, comerciante, devota del Alba. Ferias, justas y tabernas ruidosas. Valoran la palabra dada y
  los apellidos.
- **Heráldica:** **grifo dorado rampante sobre campo carmesí**. Paleta oro, carmesí y blanco de cal.
- **Lo que quiere:** coronar a Isolde (el pueblo) o mantener la regencia (la nobleza comprada por Morvan).
- **Tensión interna:** pueblo contra corte; el campo (Robledo) se siente abandonado.

### Reino de Norhelm (`norhelm`, #9fc3e0)

- **Capital:** Norhelm. **Otros asentamientos:** Escarcha (enana, vasalla).
- **Gobierno:** el **rey elegido** por los jefes de los clanes en la Asamblea de Invierno. Bjarn lleva 31 años reinando.
- **Población:** unos 22.000 (6.000 en la capital), con unos 1.500 enanos en Escarcha.
- **Ejército:** cada hombre y mujer libre sabe usar el hacha. Hay 900 huscarles fijos, y la Compañía del Lobo se alquila
  aparte.
- **Cultura:** honor, sagas, banquetes y muertos honrados. Desconfían del sur desde la Guerra del Paso Helado, y de
  los elfos «porque nunca envejecen y nunca olvidan».
- **Heráldica:** **hacha de plata sobre campo azul de hielo, con tres estrellas**. Paleta azul glaciar, gris piedra y
  madera oscura.
- **Lo que quiere:** que el sur no le diga cómo cuidar a sus muertos.

### Reino de Sylvaren (`sylvaren`, #7fd0b0)

- **Capital:** Lunargenta. **Otros asentamientos:** Hojaverde.
- **Gobierno:** la **Dama de la Luna** gobierna de por vida, aconsejada por el Círculo de Ancianos. Aelithra reina desde
  la muerte de su madre en el Sellado, hace 300 años.
- **Población:** unos 9.000 elfos y unos 1.000 humanos y medianos.
- **Ejército:** 400 Guardianes del Bosque (arqueros) y los magos del Colegio.
- **Cultura:** memoria, canto, paciencia. Desprecian la prisa. Hospitalarios con quien respeta el bosque y sin
  piedad con quien tala sin permiso.
- **Heráldica:** **luna creciente de plata sobre una hoja verde**. Paleta verde jade, plata y piedra marfil.
- **Lo que quiere:** que nadie toque su fragmento, que esconden incluso de sus aliados.

### Clanes de Grakhar (`grakhar`, #9fbe5a)

- **Capital:** el campamento de Grakhar (se mueve unos cientos de metros cada década, siempre lejos del Pico).
- **Gobierno:** la jefa de jefes la eligen los combates rituales y los tambores. Urza Rompecráneos manda sobre 7 clanes.
- **Población:** unos 7.000 orcos repartidos por la Marca.
- **Ejército:** todos los adultos. Hay 300 «rompecráneos» de élite.
- **Cultura:** pruebas, forja, música de tambor, deudas de sangre que se pagan. No mienten: callan.
- **Heráldica:** **mano abierta pintada en ceniza sobre cuero rojo**. Paleta ocre, rojo óxido y negro de obsidiana.
- **Lo que quiere:** que les devuelvan a sus jóvenes y el reconocimiento que el Tratado les negó.

## Relaciones entre reinos

| | Castelvar | Norhelm | Sylvaren | Grakhar |
| --- | --- | --- | --- | --- |
| **Castelvar** | — | Tensa (Paso Helado) | Cordial y fría | Desprecio |
| **Norhelm** | Desconfianza | — | Desconfianza | Respeto guerrero |
| **Sylvaren** | Cordial | Paciencia | — | Culpa (el Tratado) |
| **Grakhar** | Rencor | Respeto | Rencor | — |

## Los cinco gremios

Los cuatro primeros son canon. El quinto, el **Gremio de Aventureros** (`aventureros`), es nuevo y tiene su propio documento: `07_GREMIO_DE_AVENTUREROS.md`.

| Gremio | Id | Sede | Líder | Ventaja (canon) | Misiones (canon) |
| --- | --- | --- | --- | --- | --- |
| **Compañía del Lobo** | `lobo` | Salón de la Compañía, Norhelm | Hilde Melena Gris | +2 de daño en todos tus golpes | lobo1, lobo2 |
| **Colegio Arcano** | `colegio` | Colegio Arcano, Lunargenta | Archimago Thalior | +8 de maná máximo | arc1, arc2 |
| **Hermandad Sombría** | `sombra` | Cloacas viejas de Castelvar (entrada tras El Grifo Dorado) | Varo «el Zorro» | 15 % de crítico y +20 % de oro | som1, som2 |
| **Orden del Alba** | `alba` | Templo del Alba, Castelvar | Madre Teodora | Tus pociones curan un 40 % más | reliquia |
| **Gremio de Aventureros** (nuevo) | `aventureros` | La Rosa de los Vientos, Castelvar | Maestra Valeria Cruzcaminos | +25 % de oro y XP en contratos; Brújula del Gremio | ave1–ave6 |

### Compañía del Lobo

Mercenarios con código: no matan niños, no rompen contratos y nunca dejan un hermano atrás. Pelean por dinero, pero
eligen a quién se lo cobran. Llevan una **piel de lobo gris al hombro** y escudos redondos pintados con un colmillo.
Rangos: Cachorro, Colmillo, Aullido, Manada (oficial) y Alfa (Hilde).

### Colegio Arcano

Torre blanca en Lunargenta con 60 magos y 200 aprendices. Thalior lo dirige con normas estrictas. Seraphine es la
voz incómoda que advierte del sello. Visten **túnicas largas azul índigo con bordes plateados** y el grado se distingue
por el color del fajín. Rangos: Aprendiz, Adepto, Magíster y Archimago.

### Hermandad Sombría

Ladrones, peristas y espías. No matan por encargo: «el muerto no paga dos veces». Saben más de la corte que la corte
misma, y Varo tiene pruebas de la traición de Morvan (som2, «Las cartas del Duque»). Visten **capas oscuras de capucha
honda y pañuelo granate**. Rangos: Ratón, Zorro, Sombra y Maestro.

### Orden del Alba

Sacerdotes, sanadores y unos pocos caballeros. Cuidan huérfanos y enfermos y guardan la verdad de la Guerra de las
Escamas. Visten **túnica blanca con tabardo dorado y el sol de siete rayos**. Rangos: Novicio, Hermano o Hermana,
Custodio y Madre o Padre.

## La Llama Negra (enemigo)

- **Quiénes son:** unos 300 fieles. Muchos son nobles aburridos, eruditos expulsados y desesperados; los jóvenes orcos
  raptados sirven como sacrificio y como mano de obra.
- **Líder visible:** el **Sumo Sacerdote Vharek** (jefe del Santuario). **Aliado en la corte:** el **Duque Morvan**.
- **Señales:** amuletos de piedra negra que brillan sin luz, túnicas carmesí oscuro con capucha y la marca de una llama
  quemada en la muñeca.
- **Plan:** reunir los tres fragmentos, llevarlos al corazón del Pico Ceniciento y bautizarlos en fuego negro para
  liberar a Ignaroth (`01_MUNDO.md`).
- **Brazos armados:** la banda de Garra (bandidos pagados), los wyverns (que obedecen a quien lleva una piedra grande)
  y los cultistas del Santuario.

## Reputación: qué cambia en el juego

| Valor | Trato | Efecto |
| --- | --- | --- |
| −50 o menos | Enemigo | Los guardias atacan; las tiendas no venden |
| −49 a −10 | Hostil | Precios +30 %; comentarios desagradables |
| −9 a 9 | Neutral | Trato normal |
| 10 a 39 | Amigo | Precios −10 %; rumores extra |
| 40 o más | Héroe del reino | Precios −20 %; misiones especiales; saludos con tu nombre |

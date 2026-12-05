# NPC de Castelvar

## Reina Isolde (`isolde`)

**Historia.** Isolde nació en el año 279 DS y su madre, la reina Edda, murió en el parto. Creció entre preceptores,
caballos y un padre que la quería mucho y la escuchaba poco. Aldric III quería casarla con un príncipe del norte para
sellar la paz con Norhelm, pero ella se negó dos veces y pasó su adolescencia escapándose del palacio para cabalgar
hasta Robledo, donde aprendió los nombres de los campesinos. A los dieciséis le pidió al Capitán Rodrik que le enseñara
a pelear; él aceptó con la condición de que nadie lo supiera, y desde entonces practican de noche en el patio de armas.
Cuando su padre murió «de fiebre» en solo tres días, Isolde vio sus uñas ennegrecidas y no lo ha olvidado. El consejo
dice que es demasiado joven y que no tiene esposo. Ella sabe que la verdad es otra: Morvan ya ha comprado a cuatro de
los siete consejeros.

**Conversación**
1. **«¿Cómo es ser reina sin corona?»** → «Es firmar decretos que otro decide. Es sonreír al consejo mientras me
   explican mi propio reino. Pero el pueblo me saluda por la calle, y eso no lo compra nadie.» *Efecto:* afinidad +1.
2. **«¿Qué pensáis del Duque Morvan?»** → «Mi tío lejano es elegante, generoso y paciente. Demasiado paciente. Un hombre
   que espera tanto tiempo, ¿qué está esperando?» Si `morvan_expuesto`: «Ya sabemos lo que esperaba. Y yo no pienso
   esperar más.»
3. **«Vi vuestras manos. Tenéis callos de espada.»** · *Requiere:* afinidad ≥ 3 · **Tirada:** Agilidad 12 (fijarse) →
   «…Nadie se había dado cuenta. Rodrik me enseña de noche. Si alguna vez quieren quitarme el trono a la fuerza, no lo
   tendrán fácil. Guárdame el secreto.» *Efecto:* bandera `isolde_espada`, afinidad +2. *Fallo:* «Tengo muchas cosas en
   las manos. Plumas, sobre todo.»

## Duque Morvan (`morvan`)

**Historia.** Morvan nació en una rama pobre de la familia real, en una mansión húmeda del sur del reino. Su padre
murió endeudado y Morvan, a los doce años, aprendió dos cosas: que el apellido no da de comer y que todo el mundo tiene
un precio. Hizo fortuna prestando dinero a nobles arruinados y cobrándolo en favores. Hace veinte años conoció a Vharek
en una subasta de libros prohibidos; el erudito le habló de una «era de fuego» en la que los débiles arderían y los
pacientes heredarían el mundo. Morvan no cree en dioses, pero sí en el poder, y vio en Ignaroth el arma definitiva.
Llegó a Castelvar en el 289 DS, se ganó a la corte en cinco años y fue nombrado Canciller. Compró la *lágrima de ceniza*
con la que mató a Aldric III a través de un criado. Lleva siempre un broche de ónice: es una piedra de llama negra
pulida.

**Conversación**
1. **«¿Quién sois, exactamente?»** → «Un servidor de la Corona, nada más. Primo lejano del difunto rey, administrador de
   sus bienes hasta que la reina esté… preparada. ¿Y vos? Los forasteros siempre tenéis historias interesantes.»
2. **«¿Cómo va el reino?»** → «Como una partida de ajedrez: cada pieza en su sitio, aunque los peones no lo entiendan.
   Hay bandidos, wyverns, miedo. El miedo, bien administrado, mantiene el orden.»
3. **«Bonito broche. ¿De qué piedra es?»** · *Requiere:* bandera `amuleto` → Morvan cubre el broche con la mano:
   «Ónice del sur. Un regalo de familia.» Sonríe sin alegría. «Hay preguntas que un viajero prudente no hace dos veces.»
   *Efecto:* bandera `morvan_sospecha`. Morvan empieza a vigilar al jugador: aparece un espía en la siguiente ciudad.

## Mayordomo Aldo (`aldo`)

**Historia.** Aldo entró en palacio a los trece años como mozo de cocinas y en treinta años ha servido a dos reyes.
Nunca se casó: «el palacio ya es una esposa celosa». Conoce cada pasillo, cada puerta falsa y cada llave. Le llevó la
leche caliente a Aldric III la noche antes de que enfermara, y vive con miedo a que alguien piense que fue él. Una noche
de la luna de Niebla vio a Morvan abrir la poterna del jardín a un hombre encapuchado con un amuleto que brillaba en
negro. No se lo ha contado a nadie porque los que hablan de más en palacio acaban «jubilados en el campo», y nadie los
vuelve a ver.

**Conversación**
1. **«¿Cuánto tiempo lleváis en palacio?»** → «Treinta años, señor… o señora. Treinta años y cuatrocientas doce llaves.
   Las cuento cada noche. Es lo único que me deja dormir.»
2. **«¿Qué se dice en la corte?»** → «Se dice poco y se calla mucho. El consejo se reúne sin la reina. Hay criados nuevos
   que nadie contrató… Perdonad, no debería hablar.»
3. **«Visteis algo, ¿verdad? Podéis confiar en mí.»** · *Requiere:* reputación con Castelvar ≥ 20 o bandera `fr_isolde`
   · **Tirada:** Carisma 13 → Aldo cierra la puerta. «En la luna de Niebla, el Duque abrió la poterna del jardín a un
   encapuchado. Llevaba un amuleto que brillaba en negro. Hablaron de “la tercera escama”. Por la reina, no digáis que
   fui yo.» *Efecto:* bandera `aldo_testigo` (sirve en el Acto II). *Fallo:* «No vi nada. Nunca veo nada.»

## Capitán Rodrik (`rodrik`)

**Historia.** Rodrik es hijo de un herrero de Vadoclaro y entró en la guardia a los quince años para no ser herrero.
Sirvió en la frontera, en el Fuerte del Paso Helado y en las escoltas de caravanas, hasta ganarse la capitanía por
pura terquedad. Su hermano menor, Lenn, era el listo de la familia: aprendió a leer y llevaba las cuentas de un
mercader hasta que el mercader se arruinó y Lenn desapareció. Rodrik sabe desde hace un mes, por un explorador, que
Lenn cabalga con la banda de Garra. No ha dicho nada. Es leal a Isolde porque la vio crecer y porque fue la única de la
familia real que le preguntó el nombre de sus hijos (tiene dos, Maela y Corin).

**Conversación**
1. **«¿Cómo llegasteis a capitán?»** → «Diciendo que sí cuando todos decían que no. Veinte años en la frontera, tres
   flechas en el cuerpo y un Duque que me paga tarde. Así se llega.»
2. **«¿Cómo están los caminos?»** → «Peor cada semana. Bandidos en el sur, wyverns en el este, y mis hombres pidiendo
   permiso para cada patrulla.» Si `garra`: «Desde que cayó Garra, el camino del sur respira. Te debo una.»
3. **«Hay un hombre en la banda de Garra que se parece a vos.»** · *Requiere:* bandera `garra` o haber visto a Lenn en
   la cueva → Rodrik baja la voz. «Lenn. Mi hermano pequeño. Si sigue vivo… gracias por decírmelo. Si lo mataste, no
   quiero saberlo hoy.» *Efecto:* si `lenn_vivo`: Rodrik te da la **Espada del Capitán** y afinidad +4. Si
   `lenn_muerto`: afinidad −2 y Rodrik no vuelve a pedirte ayuda personal.

## Durgan Barbapétrea (`durgan`)

**Historia.** Durgan nació en Escarcha hace 142 años, tercer hijo del jefe del clan Barbapétrea. Era el mejor herrero
de su generación y el peor guardián: le gustaban más la cerveza y las canciones que las rondas. La noche en que los
goblins salieron por un túnel nuevo de Hondaroca, él debía vigilar la galería del martillo y estaba en La Pala Rota
ganando una apuesta. Cuando volvió, la mina estaba perdida, el martillo del clan robado y dos primos suyos muertos. Se
exilió él solo a Castelvar por vergüenza. Ahora forja para humanos que no saben distinguir el buen acero, y cada noche
golpea un yunque vacío por cada día que el martillo sigue en manos goblins.

**Conversación**
1. **«¿Un enano tan lejos de su mina?»** → «¡Por mis barbas, qué pregunta! Un enano va donde le lleva el hierro. Y a
   veces donde le lleva la vergüenza. Hoy no quiero hablar de la segunda.»
2. **«¿Qué tal el negocio?»** → «¡Bueno! Demasiado bueno. Con los wyverns todos quieren espadas y nadie quiere esperar
   a que se enfríen. Si quieres filo de verdad, vuelve con hierro de Norhelm.»
3. **«¿Qué pasó la noche que cayó la mina?»** · *Requiere:* afinidad ≥ 4 o haber aceptado `martillo` → Durgan deja el
   martillo. «Estaba borracho, muchacho. Borracho y ganando una apuesta, mientras mis primos morían. Si me traes el
   martillo del clan, no me devuelves solo un martillo: me devuelves el nombre.» *Efecto:* afinidad +2. Al completar
   `martillo`, forja gratis un arma de nivel superior.

## Mirela (`mirela`)

**Historia.** Mirela es hija de una curandera de aldea que fue acusada de bruja y expulsada de Robledo. Aprendió de
ella las hierbas y de la vida a no fiarse de nadie. Abrió la botica en Castelvar hace catorce años y hoy media corte le
compra en secreto remedios para la tos, para el amor y para cosas peores. Tres semanas antes de la muerte del rey, un
chico de recados le compró *lágrima de ceniza*, un veneno lento que ennegrece las uñas, «para las ratas del palacio».
Ella lo vendió porque el chico pagó el triple. Cuando vio las manos del rey muerto en el velatorio, lo supo. No duerme
bien desde entonces y se ha propuesto descubrir quién envió al chico.

**Conversación**
1. **«¿Cómo aprendiste alquimia?»** → «De mi madre, que sabía más que cualquier sacerdote. La echaron de Robledo por
   bruja. Ahora los mismos que la echaron me compran a mí. Qué cosas, ¿eh?»
2. **«¿Qué se cuenta en la ciudad?»** → «La mitad de la corte está enferma de miedo y la otra mitad de ambición. Las dos
   cosas se curan con valeriana, si te interesa.» Siempre añade un rumor nuevo del día.
3. **«Hablemos de la muerte del rey.»** · *Requiere:* bandera `fragmento` o `aldo_testigo` · **Tirada:** Intelecto 13
   (detectar sus nervios) → Mirela palidece. «Vendí *lágrima de ceniza*. Tres semanas antes. A un chico de recados con
   librea de palacio. Pagó el triple. Las uñas del rey… estaban negras. Ayúdame a encontrar al chico.» *Efecto:* bandera
   `mirela_confiesa` (abre la misión del Acto II «El veneno del rey»). *Fallo:* «Murió de fiebre. Como todo el mundo.»

## Madre Teodora (`teodora`)

**Historia.** Teodora era una novicia huérfana cuando el Invierno Rojo ya era leyenda, criada en el mismo orfanato que
ahora dirige. A los cuarenta años se convirtió en Custodia del Archivo del Alba, y allí encontró un documento sellado
con la letra del primer Padre del Alba: la crónica real de la Batalla del Paso Rojo, donde consta que los orcos de
Grakh arrancaron la segunda escama. El Templo lo ocultó en el 1 DS para no avergonzar a los reyes que excluyeron a los
orcos del Tratado. Teodora lleva veinte años dudando entre la lealtad a su Orden y la verdad. Fue madrina de Isolde y
la quiere como a una hija.

**Conversación**
1. **«¿Cómo llegasteis a ser Madre del Alba?»** → «Por no saber decir que no a nadie que llamara a la puerta. Primero
   fueron huérfanos, luego enfermos, luego obispos. Santa Lumen decía que la luz no elige a quién alumbra.»
2. **«Habladme de la Guerra de las Escamas.»** → «Tres reinos se unieron contra el dragón. Santa Lumen arrancó la
   tercera escama y murió en el intento. Así se cuenta.» Si `verdad_publica`: «Cuatro pueblos lucharon. Ahora lo sabe
   todo el mundo. Ya era hora.»
3. **«“Así se cuenta”. ¿Y cómo fue en realidad?»** · *Requiere:* reputación con Alba ≥ 15 o bandera `grakh_rescatado`
   → Teodora suspira. «Los orcos de Grakh arrancaron la segunda escama. Los reyes no les dieron nada y el Templo lo
   calló. Tengo la crónica. Si la verdad sale, el Templo sangrará… y quizá el valle sane.» *Efecto:* objeto
   `cronica_paso_rojo` (para la decisión `verdad_publica`).

## Fennick el Bardo (`fennick`)

**Historia.** Fennick nació en un mesón del camino del sur, hijo de un cocinero mediano y de una madre que cantaba
mejor que nadie. Recorrió los cuatro reinos con su laúd y aprendió canciones en élfico, enano y hasta orco. Hace siete
años, en un festival de Hojaverde, vio a la cazadora Sylwen acertar a una manzana a cien pasos y se enamoró en el acto.
Le ha escrito ochenta y tres cartas en verso y no ha recibido ninguna respuesta. Ha pensado en dejarlo muchas veces,
pero cada luna escribe otra. En las tabernas es un genio; con Sylwen se queda sin palabras.

**Conversación**
1. **«¿Siempre has sido bardo?»** → «Desde que mi primera canción me salvó de una paliza en una taberna orca. Dicen que
   la música amansa a las fieras; a esa fiera la hizo llorar. ¡Ochenta monedas de propina!»
2. **«Cántame algo.»** → Fennick toca 15 segundos de la *Balada de las tres reinas* (sonido). «Ilunë, Edda, Isolde… Las
   reinas mueren jóvenes en las canciones. Espero equivocarme con la tercera.» *Efecto:* +5 % de experiencia durante 1
   hora de juego (una vez al día).
3. **«Háblame de Sylwen.»** · *Requiere:* misión `carta` no empezada → «Sylwen. Ojos de bosque, flechas de verdad. No
   me contesta, pero tampoco me devuelve las cartas, ¿lo entiendes? ¡Eso es esperanza!» *Efecto:* empieza la misión
   `carta`.

## Varo «el Zorro» (`varo`)

**Historia.** Varo creció en el Callejón de los Ratones, hijo de nadie, criado por una banda de rateros. A los quince
años robó la bolsa de un juez y descubrió dentro una carta que probaba un soborno. No vendió la bolsa, sino la carta, y
aprendió que los secretos valen más que el oro. A los veinticinco tomó el mando de la Hermandad Sombría, que llevaba veinte años dividida en bandas rivales, y le
impuso tres reglas: no se mata por encargo, no se roba a los pobres y nunca se traiciona a un hermano. Desde hace un año un
criado le pasa copias de la correspondencia de Morvan. Varo sabe que el Duque escribe a alguien en el este, pero
necesita a alguien de fuera para robar los originales sin que la Hermandad quede expuesta.

**Conversación**
1. **«¿A qué te dedicas?»** → «A preguntar a qué se dedica la gente. ¿Y tú? No contestes. Ya lo sé. Llevas barro de
   Robledo en las botas y la mirada de alguien que necesita dinero.»
2. **«¿Qué pasa en la ciudad que nadie cuenta?»** → «Que los guardias cobran dos sueldos, que el consejo vota antes de
   reunirse y que alguien compra piedras negras en el puerto del lago. ¿Cuál de las tres te interesa?»
3. **«Quiero entrar en la Hermandad.»** · *Requiere:* reputación con Sombra ≥ 0 y no ser enemigo de Castelvar →
   «Tres reglas: no matamos por encargo, no robamos a los pobres y no traicionamos a un hermano. Rompe una y desapareces.
   Empieza llevando un paquete sin preguntar.» *Efecto:* empieza `som1`.

## Brena (`brena`)

**Historia.** Brena heredó El Grifo Dorado de su marido, Hal, que murió hace diez años de un infarto mientras se reía
de un chiste malo. Desde entonces lleva la taberna sola y mejor que él. Conoce a todos los clientes, sus deudas y sus
amoríos. Hace cinco años, cuando unos matones del Duque intentaron cobrarle «protección», Varo los hizo desaparecer;
desde entonces Brena le pasa todo lo que oye. Tiene un hijo, Pip, que quiere ser aventurero de la Brújula, y eso la
tiene de los nervios.

**Conversación**
1. **«¿Cuánto llevas con la taberna?»** → «Veinte años, cielo, diez de ellos sola. Mi Hal se murió riéndose de un chiste
   de enanos. Al menos se fue contento. El chiste era malísimo.»
2. **«¿Qué se oye últimamente?»** → Rumor del día, sacado de los rumores de toda la ciudad. «Y no te lo he dicho yo.»
3. **«Tu hijo Pip quiere unirse a la Brújula, ¿no?»** · *Requiere:* bandera `gremio_registrado` → «¡No me lo
   recuerdes! Si te lo encuentras en el gremio, cuídamelo. Si vuelve entero, aquí no pagas una jarra en tu vida.»
   *Efecto:* a partir de ahí Pip aparece en La Rosa de los Vientos. Un contrato con él da cerveza gratis para siempre
   en el Grifo.

## Maestra Valeria Cruzcaminos (`valeria`, nuevo)

**Historia.** Valeria nació en Vadoclaro, hija de pescadores, y se escapó a los dieciséis con una compañía de
aventureros que pasaba por el lago. Durante veinte años exploró ruinas en los cuatro reinos, mató a una mantícora en
la Marca y perdió a tres compañeros de grupo. En el 288 DS, en el Nido de Telaraña, la Reina Araña le arrancó la pierna
izquierda; su compañera Nessa la sacó a rastras. Con una pierna de madera y bronce que le tallaron los artesanos enanos de Escarcha, aceptó dirigir
la Brújula «para que los novatos no hagan las tonterías que hice yo». Guarda el Gran Mapa de Orrin en una caja con tres
cerraduras. Dos veces este año alguien ha forzado la primera.

**Conversación**
1. **«¿Cómo perdisteis la pierna?»** → «La Reina Araña. Me la arrancó de un mordisco y se la comió delante de mí.
   Desde entonces no como arañas fritas, y eso que en el sur son una delicia.»
2. **«¿Qué trabajo hay?»** → «Más del que puedo pagar. Wyverns, bandidos, criptas que despiertan. Mira el tablón y
   habla con Tobías. Y vuelve vivo: los muertos no pagan la comisión.»
3. **«Habladme del Gran Mapa.»** · *Requiere:* rango de gremio 2 (Hierro) → «Orrin pasó treinta años dibujando túneles
   que nadie más veía. Todos bajan hacia el este, hacia el Pico. Alguien quiere ese mapa. Ayúdame a entender las marcas
   antes de que se lo lleven.» *Efecto:* empieza `ave2`.

## Tobías Tinta (`tobias`, nuevo)

**Historia.** Tobías llegó a Castelvar como aprendiz de escriba y entró en la Brújula «solo por un mes», hace doce años.
Ha registrado a más de dos mil aventureros y apunta en un cuaderno aparte cuántos vuelven. La media es del 71 %, y él
cree que puede mejorarla con buenos consejos y peores chistes. Apuesta en secreto con los aventureros veteranos sobre
qué novato llegará a rango Plata. Siempre pierde, porque apuesta por los simpáticos.

**Conversación**
1. **«¿Cómo funciona el gremio?»** → «Firmas aquí, te doy una placa de cobre y escoges contratos del tablón. Cumples,
   cobras y subes de rango. Si mueres, la placa vuelve conmigo y tu nombre va al libro azul. Intenta no ir al libro
   azul.»
2. **«¿Algún consejo para un novato?»** → Consejo aleatorio útil (de una lista de 10): «Las arañas odian el fuego»,
   «Esquiva cuando brillen los ojos de los muertos», «Nunca entres en una cripta de noche si puedes ir de día»…
3. **«¿Quién crees que llegará lejos?»** · *Requiere:* rango de gremio ≥ 3 → «¿Sinceramente? Tú. He apostado diez
   coronas por ti. No me hagas perderlas, que llevo una racha horrible.» *Efecto:* si el jugador llega a rango Plata,
   Tobías le da las 10 coronas «de comisión».

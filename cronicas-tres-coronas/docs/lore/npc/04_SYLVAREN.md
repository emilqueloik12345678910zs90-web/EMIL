# NPC de Lunargenta y Hojaverde

## Dama Aelithra (`aelithra`)

**Historia.** Aelithra tenía 30 años, muy joven para una elfa, cuando siguió a su madre, la reina Ilunë, a la Guerra de
las Escamas. Combatió en el Paso Rojo como arquera y vio a Grakh el Viejo arrancar una escama con las manos desnudas.
Luego vio a su madre subir al cuerpo dormido del dragón con la Corona y caer muerta en cuanto la puso. Heredó un reino
en duelo y gobierna desde hace tres siglos con una calma que es sobre todo cansancio. Firmó el Tratado que excluyó a
los orcos porque los reyes humanos lo exigieron, y es lo único de lo que se arrepiente en voz alta. Su fragmento duerme
en las raíces del Árbol de la Luna; ni siquiera Thalior sabe exactamente dónde.

**Conversación**
1. **«¿Es cierto que luchasteis contra el dragón?»** → «Tenía treinta años y una flecha que no tembló. Vi caer el cielo
   en llamas. Vi a mi madre subir a la bestia dormida. No volvió a bajar. Para vosotros es una canción; para mí, fue el
   martes pasado.»
2. **«¿Cómo está Sylvaren?»** → «El bosque está inquieto. Las arañas cantan más fuerte y los árboles viejos sueñan con
   fuego. Los elfos esperamos. Esperar es lo que mejor sabemos hacer, y lo que peor nos sale.»
3. **«¿Os arrepentís del Tratado?»** · *Requiere:* reputación con Sylvaren ≥ 20 o el objeto `cronica_paso_rojo` → «Cada
   día. Grakh arrancó la segunda escama y le dimos las gracias con un portazo. Si hay forma de reparar eso antes de que
   el dragón despierte, Sylvaren la apoyará.» *Efecto:* bandera `aelithra_apoya_orcos`, que cuenta para el final «La
   Corona de los Cuatro».

## Archimago Thalior (`thalior`)

**Historia.** Thalior ya era un mago respetado cuando se fundó el Colegio Arcano en el 40 DS, y fue de sus primeros maestros; es archimago desde el 150 DS.
Cree en el método, en la paciencia y en las normas, porque ha visto lo que pasa sin ellas. Hace cuarenta años su mejor
alumno, Vharek, un humano brillante y hambriento, le enseñó un cristal de sangre de dragón que no ardía. Thalior lo
expulsó, quemó sus estudios… y guardó una copia en una caja con un sello que solo él puede abrir. Se dice que fue para
estudiarla «si algún día hacía falta». En realidad no pudo destruir lo único que quedaba de su amigo.

**Conversación**
1. **«¿Cuánto tiempo lleváis en el Colegio?»** → «Desde que se fundó: doscientos sesenta años. Suficiente para ver a cien alumnos creerse
   genios y a tres serlo. Uno de ellos me decepcionó para siempre. No preguntéis cuál.»
2. **«¿Qué se estudia aquí?»** → «Orden. La magia es fuego dentro de una lámpara; sin cristal, quema la casa. Aquí
   enseñamos a fabricar cristal.» Si es miembro del Colegio: «Y tú, aprendiz, llegas tarde a clase.»
3. **«Seraphine dice que el sello se rompe. ¿Por qué no la creéis?»** · *Requiere:* bandera `amuleto` · **Tirada:**
   Intelecto 14 → Thalior cierra la puerta con un gesto. «La creo. No puedo decirlo en voz alta sin desatar el pánico.
   Y hay algo más. Conozco al hombre que dirige ese culto. Fue mi alumno. Vharek.» *Efecto:* bandera `thalior_vharek`.
   Thalior entrega en el Acto II la copia de los estudios de Vharek, que revela su debilidad: el agua bendecida del
   Alba.

## Seraphine (`seraphine`)

**Historia.** Seraphine creció obsesionada con los dragones: su primer dibujo, a los veinte años, fue una escama.
Entró en el Colegio con setenta y estudió dos años con Vharek antes de su expulsión. Él fue el único profesor que no
se reía de sus teorías. Desde el 296 DS publica que el sello se debilita, y el Colegio la ha apartado a una torre fría
con goteras. Cuando ve el amuleto de llama negra, reconoce el estilo de su viejo profesor y se asusta de verdad por
primera vez.

**Conversación**
1. **«¿Por qué estudias dragones?»** → «¡Porque son lo más bonito y lo más terrible del mundo! Mira, mira este dibujo:
   la articulación del ala de un wyvern. ¿No es perfecta? Perdona. Me pasa siempre.»
2. **«¿Qué sabes del sello?»** → «Que sangra. Las crías del dragón despiertan cuando el sello se debilita: los wyverns.
   Si vuelven, el sello está fallando. Y han vuelto.»
3. **«¿Conoces la letra de quien hizo este amuleto?»** · *Requiere:* bandera `amuleto` y afinidad ≥ 2 → Seraphine
   palidece. «El grabado de la base… esta curva en las runas… Es Vharek. Mi profesor. El único que me tomaba en serio.
   Por la luna, ¿qué ha hecho?» *Efecto:* bandera `seraphine_vharek`. En el Acto II acompaña al jugador al Santuario
   como apoyo mágico.

## Ilyra (`ilyra`)

**Historia.** Ilyra perdió a su hermano gemelo, Ilian, por una poción mal hecha que le vendió un charlatán humano hace
150 años. Desde entonces nunca vende algo que no haya probado ella misma tres veces. Es cara, fría y perfecta. Bajo la
frialdad hay una elfa que cultiva flores raras en su invernadero y les pone el nombre de su hermano.

**Conversación**
1. **«¿Por qué son tan caras tus pociones?»** → «Porque funcionan. Las baratas a veces también. Y a veces matan. Yo
   prefiero que mis clientes vuelvan.»
2. **«¿Qué tienes hoy?»** → Abre la tienda, con 1 poción especial distinta cada día.
3. **«¿Para quién son esas flores?»** · *Requiere:* afinidad ≥ 4 → «Se llaman *ilianas*. Por mi hermano. Murió por una
   poción falsa de un charlatán. Desde entonces pruebo todo tres veces. Toma una; cura el veneno de araña.» *Efecto:*
   objeto `flor_iliana` (inmunidad al veneno durante 10 minutos de juego) y afinidad +2.

## Sylwen (`sylwen`)

**Historia.** Sylwen es la mejor arquera de Hojaverde y la más callada. A los cincuenta años perdió a su compañero de
caza, Aren, en las Raíces Huecas, y desde entonces no deja que nadie se acerque demasiado. Las cartas de Fennick le
llegan cada luna. Las lee todas, varias veces, y las guarda en una caja de madera de luna. No contesta porque no sabe
escribir bien en la lengua común y le da vergüenza.

**Conversación**
1. **«¿Siempre has sido cazadora?»** → «Sí.» Tensa una flecha sin mirar. «El bosque no habla. No miente. No hace
   preguntas. Me gusta.»
2. **«¿Qué caza hay?»** → «Ciervos al norte. Arañas al este, cerca del Árbol Partido. No vayas a las Raíces Huecas
   sola.»
3. **«Fennick te sigue escribiendo.»** · *Requiere:* misión `carta` empezada → Sylwen se sonroja por primera vez.
   «…Lo sé. Las leo. No sé escribir bien su lengua. Si le contestara con faltas, pensaría que soy tonta.» *Efecto:*
   opción nueva en `carta`: ofrecerte a escribir por ella. Si se acepta, final feliz: Fennick y Sylwen juntos en el
   Grifo Dorado después de 7 días de juego.

## Nessa Ojo de Halcón (`nessa`, nuevo)

**Historia.** Nessa fue la compañera de exploración de Orrin Pasolargo durante cuarenta años. Perdió el ojo derecho por
un dardo envenenado en unas ruinas del oeste. Estaba a su lado cuando Orrin murió en el 254 DS, en una bóveda enana
del norte, y sacó su mapa a rastras junto con su cuerpo. Treinta y cuatro años después hizo lo mismo con Valeria en el
Nido de Telaraña. Dirige la oficina de la Brújula en Lunargenta y es la única que lee parte de las marcas de Orrin. No
ha vuelto a entrar en una mazmorra desde lo de Valeria.

**Conversación**
1. **«¿Cómo perdiste el ojo?»** → «Un dardo envenenado en una tumba del oeste. Orrin me sacó el veneno chupándolo. Luego
   pasó tres días vomitando. Era un mediano muy valiente y con muy mal estómago.»
2. **«¿Qué contratos hay en Sylvaren?»** → Abre el tablón local de la Brújula. «Arañas, sobre todo. Y nadie quiere ir a
   las Raíces.»
3. **«¿Sabes leer el Gran Mapa?»** · *Requiere:* misión `ave2` empezada → «Parte. Orrin marcaba con espirales las
   puertas enanas. La espiral más grande está en el noroeste. Allí murió. Si vas, dile que Nessa no se olvidó.»
   *Efecto:* revela la ubicación de la Bóveda Enana Perdida.

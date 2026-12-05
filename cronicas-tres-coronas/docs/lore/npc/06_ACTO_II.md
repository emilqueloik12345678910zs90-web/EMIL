# Personajes del Acto II

Aparecen después del Acto I o en mazmorras concretas. Sus conversaciones pasan en momentos de misión.

## Sumo Sacerdote Vharek

**Historia.** Vharek nació en una aldea pobre del sur y su madre murió de una fiebre que ningún sacerdote del Alba quiso
curar sin cobrar. Llegó al Colegio Arcano por becas y talento, y fue el alumno favorito de Thalior. Obsesionado con el
poder de la sangre de dragón, encontró en las ruinas de los Años de Fuego cristales de sangre de Ignaroth que no ardían.
Los estudió hasta que Thalior lo expulsó en el 262 DS. Montó un laboratorio en la Torre Hundida, bebió una gota de
sangre cristalizada y empezó a crecer: hoy mide 2,2 m y tiene vetas rojas bajo la piel. Cree sinceramente que Ignaroth
es un dios y que el fuego limpiará un mundo injusto. No es un loco que grita; es un profesor que explica con calma por
qué todos deben arder.

**Conversación** (antes del combate, en el altar del Santuario)
1. **«¿Por qué haces esto?»** → «Mi madre murió porque un sacerdote quería tres monedas. El mundo está podrido por
   arriba. El fuego no distingue entre reyes y campesinos. Por eso es justo.»
2. **«Thalior te recuerda.»** · *Requiere:* `thalior_vharek` → Vharek duda un instante. «Thalior quemó mi obra y lloró
   haciéndolo. Dile que le perdono. Dile que no importará.» *Efecto:* Vharek pierde su escudo de fuego negro la primera
   fase del combate.
3. **«Seraphine fue tu alumna. Está aquí.»** · *Requiere:* `seraphine_vharek` y Seraphine presente · **Tirada:**
   Carisma 16 → Vharek baja el báculo. «Seraphine… dibujabas escamas.» Seraphine: «Y tú me decías que eran bonitas.
   Para, por favor.» *Efecto:* Vharek se rinde (final alternativo del jefe: prisionero, bandera `vharek_preso`). *Fallo:*
   combate normal.

## Lenn (hermano de Rodrik)

**Historia.** Lenn era el listo de la familia, el que leía y contaba. Llevaba las cuentas de un mercader que se arruinó
por las deudas que le compró Morvan. Sin trabajo y con vergüenza de pedir ayuda a su hermano capitán, se unió a la banda
de Garra «solo por un tiempo». Lleva las cuentas de la banda y sabe que los pagos vienen en coronas recién acuñadas
del tesoro real.

**Conversación** (atado en el calabozo de la Cueva de los Colmillos)
1. **«¿Quién eres?»** → «Lenn. Contable. Bueno, contable de bandidos. No es lo que mi madre soñaba.»
2. **«¿Quién paga a Garra?»** → «Coronas nuevas, sin circular, del tesoro real. Alguien en palacio paga a los bandidos
   para que haya miedo en los caminos. Las cuentas no mienten.» *Efecto:* objeto `libro_cuentas_garra`, prueba contra
   Morvan.
3. **«Tu hermano es el Capitán Rodrik.»** → «…No le digas que me has visto así. O díselo. No sé. Llévame con él y que
   decida.» *Efecto:* elegir **liberarlo** (`lenn_vivo`) o **dejarlo a la guardia** (`lenn_preso`). Matarlo pone
   `lenn_muerto`.

## Tomás (hijo de Garet)

**Historia.** Tomás tiene 17 años y quiere ser guardia. Salió a cazar lobos con el arco de su abuelo, se cayó a un
barranco del robledal y se rompió el tobillo. Lleva dos días escondido en un tronco hueco mientras los lobos rondan, y
ha visto a un hombre cojo con un amuleto negro pasar dos veces hacia el este.

**Conversación** (en el tronco hueco)
1. **«¿Estás bien?»** → «Tengo el tobillo roto y hambre de dos días, pero sí. ¿Te manda mi padre? Seguro que está
   gritando.»
2. **«¿Qué has visto?»** → «Un hombre cojo con un amuleto que brillaba negro. Pasó dos veces hacia el este, silbando
   tres veces.» *Efecto:* refuerza la pista `pista_silbido`.
3. **«Tu padre quiere que vuelvas al molino.»** → «Y yo quiero ser guardia. ¿Hablarías con el Capitán Rodrik por mí?»
   *Efecto:* misión pequeña. Si el jugador habla con Rodrik, Tomás aparece como guardia en Castelvar 10 días después.

## Grakh el Joven (sobrino de Urza)

**Historia.** Grakh tiene 16 años y lleva el nombre de su antepasado legendario. Le pesa mucho. Lo raptaron mientras
practicaba con la honda junto al arroyo caliente. En el Santuario ha visto cómo el culto saca sangre a los jóvenes orcos
para alimentar cristales negros, y ha ayudado en secreto a los más pequeños a esconder comida.

**Conversación** (en las jaulas del Santuario)
1. **«¿Eres Grakh?»** → «El Joven. El Viejo arrancó una escama. Yo me he dejado raptar. La familia está decepcionada,
   supongo.»
2. **«¿Qué hacen con vosotros?»** → «Nos sacan sangre con agujas de obsidiana y la echan en cristales negros. Dicen que
   nuestra sangre recuerda a la montaña. Algunos no se despiertan.»
3. **«Te llevo con Urza.»** → «Primero los pequeños. Yo voy el último. Así se hace en mi familia.» *Efecto:* liberar a
   todos los jóvenes pone `grakh_rescatado` y reputación con Grakhar +40.

## El Eco de Hrolf

**Historia.** No es Hrolf, sino el eco de su voluntad, atado a su tumba con su fragmento. Cuando el culto quemó las runas
de la entrada con fuego negro, el eco despertó enfadado y confuso. Recuerda la batalla, recuerda a Grakh el Viejo
luchando a su lado y recuerda la vergüenza del Tratado.

**Conversación** (al vencerlo, antes de desaparecer)
1. **«¿Quién eres?»** → «Fui Hrolf. Ahora soy lo que quedó de él. Llévate lo que guardo. Ya pesaba demasiado.»
2. **«¿Qué pasó en la guerra?»** → «Tres reyes firmaron. Cuatro pueblos sangraron. El sur escribió la historia y se dejó
   un nombre: Grakh.»
3. **«¿Qué quieres que haga?»** → «El sur volverá a hablar por mí. Que esta vez diga la verdad.» *Efecto:* pista hacia
   `verdad_publica`; el eco desaparece en paz.

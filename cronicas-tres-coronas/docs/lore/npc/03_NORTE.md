# NPC de Norhelm y Escarcha

## Rey Bjarn Puño de Hielo (`bjarn`)

**Historia.** Bjarn era el cuarto hijo de un jefe de clan menor y nadie esperaba que reinara. A los veinte años perdió
dos dedos de la mano derecha defendiendo una aldea de trolls con un hacha rota, y los clanes empezaron a cantarlo. Fue
elegido rey en la Asamblea de Invierno hace 31 años, cuando el rey anterior murió sin herederos. Su esposa Gudrun murió
hace diez años y su único hijo, Ulf, cayó en un duelo de honor por un insulto de un noble de Castelvar. Desde entonces
desprecia «a los sureños» con una amargura que disfraza de orgullo. Es duro, pero cumple siempre su palabra, y se
arrodilla cada luna ante la tumba de Hrolf.

**Conversación**
1. **«¿Cómo llegasteis a rey?»** → «Con dos dedos menos y un hacha rota. Los clanes eligen a quien sangra por ellos, no
   a quien tiene buen apellido. Eso deberíais aprenderlo en el sur.»
2. **«¿Qué pensáis del sur?»** → «Que habla mucho y lucha poco. Mi hijo murió por las palabras de un noble de Castelvar.»
   Si reputación con Norhelm ≥ 40: «Pero tú no eres como ellos. Tú has sangrado por el norte.»
3. **«Hablemos de vuestro hijo Ulf.»** · *Requiere:* reputación con Norhelm ≥ 25 → Bjarn calla mucho rato. «Ulf tenía
   veinte años. Un noble del sur le llamó salvaje y él exigió un duelo. Murió con honor, dicen. El honor no calienta la
   casa en invierno.» *Efecto:* afinidad +3. Desde aquí Bjarn ya no insulta a los sureños delante del jugador.

## Hilde Melena Gris (`hilde`)

**Historia.** Hilde era la hija pequeña de una granjera viuda de las Tierras Altas. A los catorce años, unos bandidos
quemaron la granja y la Compañía del Lobo los cazó. Hilde los siguió a pie durante tres días hasta que el Alfa de
entonces la aceptó como cocinera. A los dieciocho ya era Colmillo; a los treinta, Alfa. El pelo se le volvió gris de
golpe la noche en que la Compañía perdió a once hermanos en el Fuerte del Paso Helado, en una emboscada que ella no vio
venir. Desde entonces revisa cada contrato dos veces y no deja que nadie la llame «heroína».

**Conversación**
1. **«¿Cómo llegaste a liderar la Compañía?»** → «Cocinando para ellos. Luego luchando a su lado. Luego enterrándolos.
   Al final eres Alfa porque eres la que queda.»
2. **«¿Hay trabajo?»** → «Siempre. Trolls, goblins, nobles que no pagan. Si eres de la Compañía, mira la mesa de
   contratos. Si no, demuéstralo primero.»
3. **«¿Qué pasó en el Fuerte del Paso Helado?»** · *Requiere:* ser miembro de la Compañía · **Tirada:** Carisma 12 →
   «Once hermanos. Un contrato de Castelvar para limpiar el fuerte. Nos esperaban. Alguien vendió la ruta. Nunca supe
   quién.» *Efecto:* marca el Fuerte del Paso Helado en el mapa. Hilde paga 150 oro extra si el jugador lo limpia y
   trae «la verdad».

## Torvald (`torvald`)

**Historia.** Torvald es herrero real desde los veintiocho años. Su padre fue herrero de un clan menor y él aprendió
soplando el fuelle con siete años. Su secreto no es un crimen: lleva años intentando forjar acero enano como Durgan y
no lo consigue. Envidia y admira al enano por igual, y nunca lo dirá en voz alta. Su mujer, Ása, hace el mejor pan de
Norhelm, y él lo dice a todas horas.

**Conversación**
1. **«¿Siempre fuiste herrero?»** → «Sí.» Pausa. «Mi padre también. Y su padre. Fuego, hierro, martillo. No hay más que
   contar.»
2. **«¿Qué forjas ahora?»** → «Hachas para la guardia. Muchas. El rey huele guerra.» Si hay hierro de la Bóveda en el
   inventario: «…¿Eso es acero enano? ¿Dónde lo has encontrado?»
3. **«Conozco a un herrero enano en Castelvar, Durgan.»** · *Requiere:* afinidad con Durgan ≥ 3 → Torvald deja de
   golpear. «Durgan Barbapétrea. Su acero canta. El mío solo corta. Si le llevas una carta mía… quizá me diga qué hago
   mal.» *Efecto:* misión pequeña de llevar la carta. Al terminarla, Torvald vende armas de un nivel más.

## Ketil Lenguaplata (`ketil`)

**Historia.** Ketil nació en un barco mercante y no ha tenido casa fija hasta hace diez años. Habla seis idiomas mal y
mil precios perfectamente. Compra lo que nadie pregunta de dónde viene. Hace un año un comprador del este empezó a
pagarle en oro nuevo por pieles, sal y jaulas grandes, y le vende a cambio cristales negros muy bonitos que se pagan
bien en Castelvar. Ketil no sabe que trabaja para el culto, y lo pasaría muy mal si lo supiera.

**Conversación**
1. **«¿De dónde eres?»** → «De todas partes, amigo. Nací en un barco, crecí en diez puertos y ahora vendo en el norte.
   Si algo tiene precio, Ketil lo sabe.»
2. **«¿Qué vendes?»** → «Pieles, ámbar, remedios, objetos con historia. No preguntes por la historia, que sube el
   precio.» Abre la tienda de objetos raros.
3. **«¿Quién te compra jaulas grandes?»** · *Requiere:* bandera `amuleto` · **Tirada:** Intelecto 13 o 50 oro de
   soborno → «Un tal Serlo, criado de buena casa, paga en coronas recién acuñadas. Pide jaulas para “bestias”. ¿Por
   qué me miras así? ¿Qué meten en las jaulas?» *Efecto:* bandera `pista_jaulas` (Acto II, los jóvenes orcos). Ketil
   pasa a ser informante si el jugador se lo pide.

## Sigrun (`sigrun`)

**Historia.** A los siete años Sigrun estuvo tres días perdida en el Túmulo de Escarcha y salió diciendo que «el rey
grande» le había cantado para que no tuviera miedo. Desde entonces oye a los muertos, o eso dice. La hicieron
sacerdotisa de los Ancestros a los diecinueve. Desde la luna de Escarcha, los muertos del Túmulo ya no cantan: gritan.
Sigrun lo ha dicho en la Asamblea, pero nadie la ha escuchado, salvo Eyra.

**Conversación**
1. **«¿De verdad hablas con los muertos?»** → «Hablo. Ellos a veces contestan. La mayoría solo quiere que alguien
   recuerde su nombre. ¿Quieres saber el tuyo, cuando llegue la hora?» Sonríe. «Era broma. Casi.»
2. **«¿Qué dicen los Ancestros?»** → «Que la montaña roja respira. Que alguien profana tumbas con fuego negro. Que el
   rey grande no descansa.» Si `fragmento`: «Ahora el rey grande calla. Le quitaste algo.»
3. **«Llévame con el rey grande.»** · *Requiere:* bandera `fragmento` → «Hrolf no quería el fragmento. Quería que el sur
   dijera la verdad. Busca a los que el sur olvidó. Él te lo agradecerá desde donde esté.» *Efecto:* pista hacia los
   orcos y `verdad_publica`; afinidad +2.

## Eyra (`eyra`)

**Historia.** Eyra fue escudera de Hilde durante doce años, hasta que una flecha le atravesó el cuello en el Fuerte del
Paso Helado y quedó con la voz ronca para siempre. Con lo que ahorró compró El Cuerno Helado. La taberna es neutral:
aquí beben huscarles, mercenarios y contrabandistas sin pelear, porque Eyra rompe las peleas con una mano y un barril.
Es la única que cree a Sigrun.

**Conversación**
1. **«Tienes cicatriz de guerrera.»** → «Flecha en el cuello, Fuerte del Paso Helado. Doce años de escudera y lo que me
   llevé fue esta voz de cuervo. Al menos ahora nadie me pide que cante.»
2. **«¿Qué se cuece en Norhelm?»** → Rumor del día del norte. «Y si alguien se pelea, al hielo de fuera.»
3. **«¿Tú crees a Sigrun?»** · *Requiere:* haber hablado con Sigrun → «La creo. En el Paso Helado oí cosas que no eran
   viento. Si vas al Túmulo, lleva fuego y no le des la espalda a ningún escudo.» *Efecto:* consejo útil; los aparecidos
   del Túmulo hacen −10 % de daño (bandera `consejo_eyra`).

## Ragnar el Minero (`ragnar`)

**Historia.** Ragnar ha sido capataz de Hondaroca durante noventa años. Conoce cada veta, cada viga y cada grieta, y
sabe que los goblins no excavaron el túnel nuevo: lo encontraron. Ese túnel ya existía, sellado con runas enanas muy
antiguas que alguien rompió desde dentro, desde el este. Ha pedido ayuda a Norhelm tres veces. El rey le manda
palabras. Él necesita hachas.

**Conversación**
1. **«¿Cuánto llevas en la mina?»** → «Noventa años de capataz y ciento ochenta de enano. Conozco esa mina mejor que mi
   barba. Y ahora está llena de goblins. Por mis antepasados.»
2. **«¿Qué pasó en Hondaroca?»** → «Salieron de un túnel que nadie había visto. Muchos, rápidos, armados con chatarra.
   Nos echaron en una noche.» Si la mina está liberada: «Las vagonetas vuelven a sonar. Eso es música, forastero.»
3. **«¿De dónde salió ese túnel?»** · *Requiere:* misión `mina1` o `lobo2` completada → «No lo cavaron. Estaba sellado
   con runas de mis abuelos, rotas desde el otro lado. Baja hacia el este, hacia la montaña roja. Algo empujó a esos
   goblins hacia arriba.» *Efecto:* bandera `tunel_hondaroca`. Si el jugador es de la Brújula, cuenta como una marca del
   Gran Mapa.

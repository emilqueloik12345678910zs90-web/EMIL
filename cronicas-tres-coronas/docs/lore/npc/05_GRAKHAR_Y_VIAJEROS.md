# NPC de Grakhar, viajeros y la Compañía Azul

## Urza Rompecráneos (`urza`)

**Historia.** Urza es descendiente directa de Grakh el Viejo, el orco que arrancó la segunda escama. Creció oyendo que su
pueblo había salvado el mundo y que el mundo les había dado un portazo. A los veinte ganó el combate ritual contra tres
jefes de clan seguidos, uno de ellos su propio tío. Hace seis años empezaron a desaparecer jóvenes del campamento: ya
son veintitrés. Siguió el rastro hasta la Marca y encontró a Kurg el Quemado, su antiguo rival, trabajando para gente
con túnicas carmesí. Desde entonces duerme con el mazo al lado. Su sobrino, Grakh el Joven, desapareció hace dos lunas.

**Conversación**
1. **«¿Cómo llegaste a jefa?»** → «Rompiendo tres cráneos en una noche. Uno era de mi tío. No lo maté; los orcos no
   matamos en el círculo. Pero no volvió a mirarme por encima del hombro.»
2. **«¿Qué piensan los orcos de los reinos?»** → «Que somos útiles para morir y molestos para vivir. Mi antepasado
   arrancó una escama al dragón. ¿Sabías eso? No. Nadie lo sabe. Esa es la respuesta.» Si `verdad_publica`: «Ahora lo
   sabe todo el valle. Grakhar no olvida a quien dice la verdad.»
3. **«Te ayudaré a encontrar a los desaparecidos.»** · *Requiere:* reputación con Grakhar ≥ 15 o misión `orc1`
   completada → Urza te mira largo rato. «Veintitrés manos negras en la tienda de las madres. Una es de mi sobrino,
   Grakh. Los llevan al este, a la montaña. Trae a uno vivo y Grakhar será tu clan.» *Efecto:* empieza la misión del
   Acto II «Los jóvenes de Grakhar» (bandera `ayuda_urza`).

## Brakk (`brakk`)

**Historia.** Brakk lleva cuarenta años forjando en la Marca. Se quedó medio sordo a los treinta y desde entonces
habla gritando, aunque nunca se enfada. Hace armas «feas pero eternas» porque cree que la belleza es una mentira que el
acero no necesita. Fue amigo del padre de Kurg el Quemado y le duele que el hijo se uniera al culto.

**Conversación**
1. **«¿Por qué tus armas son tan feas?»** → «¡¿FEAS?!» Se ríe. «¡Las bonitas se rompen! ¡Las mías te entierran a ti y
   a tu nieto! ¡La belleza es para las flores!»
2. **«¿Qué vendes?»** → Abre la tienda: armas pesadas de alta durabilidad, más baratas para orcos y para miembros de
   Grakhar.
3. **«¿Conociste a Kurg el Quemado?»** · *Requiere:* bandera `ayuda_urza` → Brakk baja la voz, por primera vez. «Hijo
   de mi mejor amigo. Se quemó media cara en las minas de azufre por desafiar a Urza. Creyó a los de las túnicas cuando
   le prometieron poder. Si lo matas, que sea rápido.» *Efecto:* marca los Pozos de Azufre. Si el jugador vuelve con la
   prueba de la muerte de Kurg, Brakk le forja un arma única («Martillo del Padre Ceniza»).

## Odo el Buhonero (`odo`)

**Historia.** Odo fue un mercader rico en Castelvar hasta que su socio le robó todo y huyó al este. En lugar de amargarse
cargó una mula con cacharros y se echó al camino. Hace tres años un lobo se comió la mula, y desde entonces Odo camina
hablando con «Paciencia», su mula imaginaria, «porque es más fácil de alimentar». Recorre todos los caminos y conoce
todos los atajos. Nadie lo toma en serio, y por eso oye cosas que nadie más oye.

**Conversación**
1. **«¿Con quién hablas?»** → «Con Paciencia, mi mula. ¿No la ves? Pues ella a ti sí. Dice que tienes cara de
   comprador.»
2. **«¿Qué llevas?»** → Tienda ambulante con un objeto raro distinto cada día y precios variables.
3. **«Tú recorres todos los caminos. ¿Has visto algo raro?»** · **Tirada:** Carisma 10 o comprar algo ese día →
   «Carretas con jaulas tapadas por el Camino de la Ceniza, de noche. Y un señor muy elegante que paga el peaje del
   Puente de Piedra con un broche negro. Paciencia dice que ese broche huele mal.» *Efecto:* pista sobre Morvan
   (bandera `pista_broche`).

## Kelda la Mensajera (`kelda`)

**Historia.** Kelda es la mensajera real más veloz de los cuatro reinos: 120 años de caminos y nunca ha perdido una
carta. Tiene una regla, «nunca leer», que rompe «casi nunca», solo cuando el sello está mal puesto. Desde hace dos años
lleva cartas del Duque Morvan a un apartado de correos en la Marca de Ceniza que no tiene dueño conocido. Una de esas
cartas tenía el sello torcido. Kelda la leyó y desde entonces no está tranquila.

**Conversación**
1. **«¿Cuánto llevas de mensajera?»** → «Ciento veinte años, dos pares de piernas de recambio y ni una carta perdida.
   El secreto es no pararse a charlar. Así que tengo prisa.»
2. **«¿Qué noticias traes?»** → Noticia del día de otra ciudad, del sistema de noticias del contenido.
3. **«¿Lees las cartas que llevas?»** · *Requiere:* afinidad ≥ 3 o bandera `morvan_sospecha` → Kelda mira a los lados.
   «Una vez. El sello estaba mal puesto. El Duque escribía a un tal V. en la Marca. Hablaba de “la tercera escama” y
   de “la noche de los cinco días”. No te lo he dicho.» *Efecto:* bandera `kelda_testigo`, que suma a la acusación de
   Morvan en el Acto II («la noche de los cinco días» son las fiestas del Alba, cuando el culto planea atacar).

## La Compañía Azul (grupo rival del Gremio de Aventureros)

Viajan juntos por los caminos y las tabernas, siguiendo una ruta de mundo vivo. Se les habla como grupo o por
separado.

**Historia del grupo.** Kael fundó la Compañía Azul hace cinco años con tres desconocidos que conoció en una pelea de
taberna en Norhelm. Son rango Plata en la Brújula y compiten con el jugador por los contratos de jefe. Son buenos, no
villanos: rivales simpáticos que pueden acabar siendo amigos o morir (misión `ave4`).

### Kael Dorna (`kael`)
- **Historia:** hijo de un caballero arruinado de Castelvar. Quiere devolver el honor a su apellido a base de
  contratos. Mucho orgullo, mucho corazón.
- **1. «¿Quién sois vosotros?»** → «La Compañía Azul. Rango Plata. El mejor grupo de la Brújula, aunque Tobías diga
  otra cosa.»
- **2. «¿Algún contrato bueno?»** → Comenta el contrato de jefe activo: «Ese es nuestro, que lo sepas.»
- **3. «Hagamos una apuesta: el primero que mate al jefe.»** · *Requiere:* rango ≥ 3 → «¡Hecho! 100 coronas.» *Efecto:*
  carrera por el contrato. Si gana el jugador: +100 oro y respeto de Kael.

### Mirta (`mirta`)
- **Historia:** enana de Escarcha. Dejó la mina antes de la caída y no se lo perdona. Su ballesta se llama «Abuela».
- **1. «¿Por qué te fuiste de Escarcha?»** → «Porque quería ver el sol. Lo vi. Luego mi pueblo cayó. El sol no
  compensa.»
- **2. «¿Esa ballesta tiene nombre?»** → «Abuela. Porque nunca falla y siempre se queja.»
- **3. «Puedo ayudarte a volver a Escarcha.»** · *Requiere:* mina liberada → «…Entonces volveré. Contigo de testigo.»
  *Efecto:* Mirta deja la Compañía y abre una armería en Escarcha.

### Fenn (`fenn`)
- **Historia:** elfo de solo cuarenta años, expulsado del Colegio por impaciente. Es el más joven y el más temerario.
- **1. «¿Por qué te echaron del Colegio?»** → «¡Por quemar una biblioteca! Bueno, media. Thalior no tiene sentido del
  humor.»
- **2. «¿Algún hechizo nuevo?»** → «¡Una bola de fuego azul! Aún no sé apagarla.»
- **3. «Ten cuidado ahí dentro.»** · Solo antes de `ave4` → «Siempre lo tengo. Bueno, casi.» Si `fenn_muerto`, su
  opción desaparece y el grupo lleva una cinta negra.

### Gruk (`gruk`)
- **Historia:** orco de Grakhar que se fue a ver mundo. El más simpático del grupo: cocina, cuenta chistes y lleva un
  hacha enorme llamada «Pequeña».
- **1. «¿Por qué un orco con aventureros humanos?»** → «¡Porque cocinan fatal! Alguien tenía que salvarlos.»
- **2. «¿Cómo es Grakhar?»** → «Ruidoso, ceniciento y lleno de gente que te quiere aunque te pegue. Ve a la Hoguera
  Grande y di que te manda Gruk.» *Efecto:* reputación con Grakhar +3 (una vez).
- **3. «¿Sabes algo de los jóvenes desaparecidos?»** · *Requiere:* bandera `ayuda_urza` → Gruk se pone serio. «Mi primo
  pequeño es uno de ellos. Si vas al este, llévame. Pequeña quiere hablar con esa gente.» *Efecto:* Gruk se une como
  compañero temporal en el Santuario (Acto II).

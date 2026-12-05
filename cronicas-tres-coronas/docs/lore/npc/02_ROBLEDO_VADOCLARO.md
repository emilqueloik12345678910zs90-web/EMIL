# NPC de Robledo y Vadoclaro

## Alcaldesa Marta (`marta`)

**Historia.** Marta nació en Robledo y nunca ha vivido en otro sitio. Fue la primera mujer que araba sola su campo
después de que su marido, Jon, se rompiera la espalda al caer del granero. La eligieron alcaldesa hace doce años porque
fue la única que se atrevió a ir a Castelvar a exigir que bajaran el impuesto del trigo, y lo consiguió. Desde que
murió el rey, el Duque ha subido el impuesto dos veces y ha retirado la patrulla que protegía la aldea. Cuando el
wyvern quemó la casa de los Ferrán, Marta pasó la noche sacando niños del humo. Tiene las manos vendadas y no ha
dormido.

**Conversación**
1. **«¿Cuánto tiempo lleváis de alcaldesa?»** → «Doce años. Me eligieron porque grité más fuerte que el recaudador. Ahora
   grito a un wyvern y no me hace caso. Algo es algo.»
2. **«¿Qué necesita Robledo?»** → «Soldados, tejas y que alguien en Castelvar recuerde que el pan sale de aquí.» Si
   `garra`: «Desde que cayó Garra, las carretas llegan enteras. Gracias, forastero.»
3. **«Tus manos están quemadas. Déjame ayudarte.»** · *Requiere:* tener una poción o ser clérigo → Marta duda y extiende
   las manos. «…Gracias. Los Ferrán tienen un niño de tres años. Lo saqué yo. No se lo digas a nadie, que luego me
   piden más heroicidades.» *Efecto:* −1 poción (o maná si es clérigo), afinidad +3, reputación con Castelvar +3.

## Garet el Molinero (`garet`)

**Historia.** Garet heredó el molino de su padre y el carácter nervioso de su madre. Es viudo desde hace cinco años y
crió solo a su hijo **Tomás**, de 17 años, que sueña con unirse a la guardia de Castelvar. Hace dos días Tomás cogió el
arco de su abuelo para cazar a los lobos que atacaban las ovejas y no ha vuelto. Garet ha buscado por el robledal hasta
quedarse sin voz. Todos le dicen que espere, y él no sabe esperar.

**Conversación**
1. **«¿Hace mucho que tienes el molino?»** → «Tres generaciones. Mi abuelo, mi padre, yo… y Tomás, si vuelve. Si vuelve.
   Perdona, no hablo de otra cosa.»
2. **«¿Cómo va la cosecha?»** → «Buena, si el wyvern no la quema. El trigo no sabe que hay un dragón despertando. Ojalá
   yo tampoco lo supiera.»
3. **«¿Dónde viste a Tomás por última vez?»** · *Requiere:* misión `hijo` no completada → «Salió al norte, hacia el
   robledal viejo. Llevaba el arco de mi padre y su capa verde. Por favor, tráemelo. Vivo o… tráemelo.» *Efecto:*
   empieza `hijo` y marca en el mapa la zona del robledal.

## Pell (`pell`)

**Historia.** Pell llegó a Robledo hace cuarenta años como cocinero de una caravana, probó el agua del arroyo y decidió
que su estofado necesitaba esa agua. Se quedó, compró El Jabalí Tuerto (llamado así por un jabalí al que Pell le sacó
un ojo con un cucharón) y desde entonces es el corazón de la aldea. Lo sabe todo porque todo el mundo come. La noche
del ataque vio pasar a un encapuchado delgado con un amuleto que brillaba en negro, justo antes de que llegara el
wyvern. Cree que el encapuchado lo llamó.

**Conversación**
1. **«¿Por qué se llama El Jabalí Tuerto?»** → «¡Porque le saqué un ojo con este cucharón! El jabalí quería mi estofado,
   yo no quería compartir. Ganó el cucharón. Desde entonces lo cuelgo encima de la barra. El cucharón, no el jabalí.»
2. **«¿Qué hay de comer?»** → «Estofado de jabalí con setas, como siempre. Dos coronas. Te dejará más fuerte que una
   poción.» *Efecto:* pagar 2 oro da +10 % de vida máxima durante 1 hora de juego.
3. **«Cuéntame más del encapuchado.»** · *Requiere:* bandera `acto1` → «Delgado, cojeaba de la izquierda, olía a hierro
   quemado. Silbó tres veces mirando al este. Al rato bajó el wyvern. No me digas que no tiene que ver, que yo de
   recetas sé mucho.» *Efecto:* bandera `pista_silbido`. Aparece un cultista cojo en el Santuario (Acto II).

## Lia la Pescadora (`lia`)

**Historia.** Lia es hija de Bram el Arponero, el pescador más famoso del lago, que hace veinte años clavó un arpón en
el lomo de una bestia enorme y nunca volvió a pescar: decía que le había visto los ojos y que eran «como los de una
persona triste». Bram murió el invierno pasado. Desde entonces algo destroza las redes de Lia cada noche. Ella está
convencida de que es la misma bestia, que vuelve ahora que su padre ya no está. Guarda el arpón roto de su padre en la
pared de su casa.

**Conversación**
1. **«¿Desde cuándo pescas?»** → «Desde que sé andar. Mi padre me ataba a la barca con una cuerda para que no me cayera.
   Me caí igual. Varias veces. Así se aprende a nadar.»
2. **«¿Qué pasa con tus redes?»** → «Algo enorme las rompe cada noche. No es un lucio, no es un pez gato. Es algo con
   dientes y paciencia. Y viene del Juncal de los Ahogados.»
3. **«¿Y si la bestia no es mala, solo vieja y herida?»** · *Requiere:* misión `bestia` empezada · **Tirada:** Carisma
   12 → Lia se queda callada. «Mi padre decía que tenía ojos tristes. Si encuentras el arpón que le clavó… sácaselo. Si
   después de eso sigue atacando, mátala.» *Efecto:* opción nueva en `bestia`: sacar el arpón en lugar de matarla, que
   pone la bandera `bestia_libre`. Entonces la Bestia deja de atacar y Lia te lleva gratis al Templo Sumergido.

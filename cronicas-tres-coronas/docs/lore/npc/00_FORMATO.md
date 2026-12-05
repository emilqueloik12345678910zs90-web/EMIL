# Historias y conversaciones de los NPC — formato

Cada NPC con nombre tiene una **historia** (para escribir diálogos y libros) y **tres opciones de conversación** que
aparecen en el menú «Hablar», además de las opciones de misión que ya existen en `src/content/`.

## Archivos

| Archivo | NPC |
| --- | --- |
| `01_CASTELVAR.md` | Isolde, Morvan, Aldo, Rodrik, Durgan, Mirela, Teodora, Fennick, Varo, Brena, Valeria, Tobías |
| `02_ROBLEDO_VADOCLARO.md` | Marta, Garet, Pell, Lia |
| `03_NORTE.md` | Bjarn, Hilde, Torvald, Ketil, Sigrun, Eyra, Ragnar |
| `04_SYLVAREN.md` | Aelithra, Thalior, Seraphine, Ilyra, Sylwen, Nessa |
| `05_GRAKHAR_Y_VIAJEROS.md` | Urza, Brakk, Odo, Kelda, Compañía Azul (Kael, Mirta, Fenn, Gruk) |
| `06_ACTO_II.md` | Vharek, Lenn, Tomás, Grakh el Joven, el Eco de Hrolf |

## Cómo se leen las opciones

- **Opción 1 · Conocerle:** siempre disponible. El NPC cuenta algo de su vida. **Solo da información la primera vez**;
  luego responde con una versión corta.
- **Opción 2 · El mundo:** siempre disponible. El NPC habla de su ciudad, su oficio o lo que pasa en el valle. Puede
  cambiar con banderas.
- **Opción 3 · Lo personal:** tiene una **condición**: reputación, bandera, tirada de atributo o un objeto. Da una
  recompensa, una pista o un cambio de relación.

Notación:

- **Requiere:** condición para que aparezca la opción. Si no se cumple, la opción no se muestra.
- **Tirada:** atributo y dificultad, con el mismo sistema que la misión del rey Bjarn (1d20 + atributo ≥ dificultad).
  Si se falla, la opción queda bloqueada hasta el día siguiente.
- **Efecto:** banderas, reputación, oro, objetos o experiencia, con los mismos nombres que en `src/content/`.
- **Afinidad (nuevo):** un valor de −10 a +10 por NPC que empieza en 0. Con 5 o más, el NPC saluda por el nombre y hace
  un 5 % de descuento si comercia. Hay que añadirlo al guardado.

## Reglas de escritura

- Las respuestas tienen **como máximo 4 frases** para que se lean bien en el móvil.
- Los secretos de `05_PERSONAJES.md` **nunca** se dicen sin la condición que los desbloquea.
- Los nobles usan «vos»; el resto, «tú».
- El texto exacto se puede pulir, pero no se cambia el sentido ni la información que da.

# 06 · La trama

**Acto I = canon y entra en la alfa.** Los Actos II y III son un **esquema** para después de la alfa: se detallan
cuando Emil lo apruebe.

## Acto I · La Ceniza Despierta (`main1`, canon)

| Etapa | Objetivo | Dónde | Resultado |
| --- | --- | --- | --- |
| 0 | Hablar con la alcaldesa Marta | Robledo, plaza | Bandera `acto1` |
| 1 | Hablar con el Capitán Rodrik | Castelvar, cuartel | Pista de la banda de Garra |
| 2 | Derrotar a Garra y recuperar el amuleto | Cueva de los Colmillos | Bandera `garra` |
| 3 | Llevar el amuleto a Seraphine | Lunargenta, Colegio | Revela la Llama Negra y la Corona; bandera `amuleto` |
| 4 | Pedir permiso al rey Bjarn | Norhelm, Salón | Tirada de Carisma (dificultad 13) o prueba del troll |
| 5 | Matar al Troll Colmillo Blanco | Cerca de Escarcha | Reputación con Norhelm +10 |
| 6 | Recuperar el fragmento | Túmulo de Escarcha | Banderas `fragmento` y `acto1b` |
| 7 | Decidir el destino del fragmento | Castelvar, Palacio | Uno de los 4 finales |

### Los cuatro finales del Acto I

| Final | Bandera | Requisito | Consecuencia en el Acto II |
| --- | --- | --- | --- |
| Entregarlo a Isolde | `fr_isolde` | — | Isolde es tu aliada. Morvan acelera sus planes y el culto ataca el palacio |
| Entregarlo a Morvan | `fr_morvan` | — | Morvan entrega el fragmento al culto. Rodrik e Isolde te desprecian. Camino oscuro: puedes hacerte agente doble |
| Acusar a Morvan | `morvan_expuesto` | Objeto `libro_morvan` (misión som2) | Morvan huye al Santuario. Isolde es coronada al empezar el Acto II. Es el mejor final |
| Quedártelo | `fr_propio` | — | Todos te buscan: el culto manda asesinos y los reinos te piden el fragmento |

### Detalles del Acto I para añadir

- En la Cueva de los Colmillos está **Lenn**, el hermano de Rodrik. Perdonarlo pone la bandera `lenn_vivo` y Rodrik te
  regala su espada. Matarlo pone `lenn_muerto` y Rodrik no vuelve a sonreír.
- El **Eco de Hrolf** dice al morir: *«El sur volverá a hablar por mí. Que esta vez diga la verdad»*. Es una pista del
  agravio orco.
- Después del Acto I, los rumores cambian según la bandera del final (ver `02_HISTORIA.md`, «Lo que sabe cada uno»).

## Misiones secundarias (canon)

| Id | Nombre | Quién la da | Dónde | Resumen |
| --- | --- | --- | --- | --- |
| `lobo1` | Prueba de colmillo | Hilde | Norhelm | 3 lobos de escarcha; entrada a la Compañía |
| `lobo2` | Colmillos en la oscuridad | Hilde | Norhelm → Mina | Matar a Rasguño y liberar la mina |
| `arc1` | Seda que canta | Thalior | Lunargenta | 3 arañas gigantes; entrada al Colegio |
| `arc2` | La Reina de la Seda | Thalior | Nido de Telaraña | Seda de la Reina Araña |
| `som1` | Un paquete sin preguntas | Varo | Castelvar → Norhelm | Llevar un paquete a Ketil sin abrirlo |
| `som2` | Las cartas del Duque | Varo | Castelvar, palacio | Robar las cartas de Morvan → `libro_morvan` |
| `orc1` | Sangre de wyvern | Urza | Grakhar | Cazar wyverns para los clanes |
| `hijo` | El hijo del molinero | Garet | Robledo | Encontrar a Tomás |
| `martillo` | El martillo de Durgan | Durgan | Mina Hondaroca | Recuperar el martillo del clan |
| `bestia` | La bestia del lago | Lia | Vadoclaro | Matar a la Bestia del lago |
| `carta` | Versos para Sylwen | Fennick | Hojaverde | Llevar la carta (con decisión) |
| `reliquia` | La reliquia de Santa Lumen | Teodora | Cripta de Robledo | Recuperar la reliquia |
| `mina1` | Goblins en el camino | Ragnar | Escarcha | Despejar goblins del camino |

Más los **contratos del Gremio de Aventureros** en el tablón de cada asentamiento y su cadena de 6 misiones (`07_GREMIO_DE_AVENTUREROS.md`). La última, `ave6`, abre el túnel al Pico que se usa en el Acto III.

## Acto II · La Corona Rota (esquema)

**Pregunta central:** ¿quién merece guardar el poder?

1. **El veneno del rey:** Mirela confiesa la venta de la *lágrima de ceniza*; con Aldo y Kelda se demuestra que Morvan
   mató a Aldric III. Si Morvan sigue en la corte, el juicio lo hace huir.
2. **Los jóvenes de Grakhar:** Urza pide ayuda. Asalto al **Santuario de la Llama Negra**, rescate de Grakh el Joven y
   combate contra **Vharek**. Se descubre que Vharek usa la sangre de los orcos para cultivar piedras de llama negra.
3. **La verdad de la guerra:** Teodora entrega el documento que el Templo ocultó: **los orcos arrancaron una escama**. El
   jugador decide si lo hace público o no (bandera `verdad_publica`).
4. **El Árbol de la Luna:** el culto ataca Lunargenta para robar el fragmento de Sylvaren. Defensa de la ciudad con
   Aelithra, Thalior y Seraphine.
5. **Final del Acto II:** pase lo que pase, el culto se lleva **al menos un fragmento** al Pico Ceniciento, y los wyverns
   cubren el cielo.

## Acto III · El Pico Ceniciento (esquema)

**Pregunta central:** ¿se puede rehacer el sello y con quién?

- La gente se une al jugador según las banderas y la reputación: guardia de Castelvar, huscarles de Norhelm,
  Guardianes de Sylvaren y los rompecráneos de Grakhar (solo si `verdad_publica` o el rescate de Grakh).
- Ascenso por el Pico, con wyverns y cultistas. Combate final contra **Ignaroth**, medio liberado.

| Final | Requisito | Qué pasa |
| --- | --- | --- |
| **La Corona de los Cuatro** | Las 4 razas aliadas y la verdad pública | Se reforja la Corona con un cuarto engaste orco. El sello queda firme para siempre y Grakhar es reconocido como reino |
| **El Sello Renovado** | Al menos 3 aliados | Se reforja la Corona de las Tres Escamas. Paz por otros 300 años; los orcos siguen olvidados |
| **La Muerte del Dragón** | Alta reputación con la Compañía del Lobo y el Colegio | Se mata a Ignaroth. La magia del valle se debilita y los wyverns quedan sin amo |
| **La Era de Fuego** | `fr_morvan` y el camino oscuro | El jugador entrega la Corona a la Llama Negra. Final malo jugable |

## Banderas del mundo (lista)

`acto1`, `garra`, `amuleto`, `fragmento`, `acto1b`, `fr_isolde`, `fr_morvan`, `morvan_expuesto`, `fr_propio`
(canon) · `lenn_vivo`, `lenn_muerto`, `verdad_publica`, `grakh_rescatado`, `vharek_muerto`, `isolde_coronada` (nuevas,
para el Acto II).

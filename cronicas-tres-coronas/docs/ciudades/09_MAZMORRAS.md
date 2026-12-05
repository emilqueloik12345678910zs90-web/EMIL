# 09 · Las seis mazmorras

Enemigos, jefes y niveles son los de `src/content/`. Aquí se añade el diseño visual, la estructura y los detalles de
historia. Las mazmorras se construyen con el **kit modular** (Fantasy Props MegaKit + piezas propias), en salas
conectadas generadas con semilla. Son escenas aparte que se cargan al entrar.

## Reglas comunes

- **Tamaño:** de 5 a 9 salas más la sala del jefe. Recorrido de 6 a 12 minutos.
- **Sala del jefe:** siempre circular o cuadrada amplia (al menos 18 m) para que el combate táctil sea cómodo.
- **Un atajo de vuelta** al final (puerta que se abre desde dentro), al estilo Skyrim.
- **Un lugar de historia** por mazmorra: un diario, una inscripción o un cadáver con nota.
- **Luz:** antorchas cálidas más el color temático de la mazmorra, con el jugador siempre legible.

## Fichas

### Cueva de los Colmillos (`colmillos`) · nivel 1

- **Entrada:** (280, 420), una boca de cueva en una ladera con dos lobos muertos colgados como aviso.
- **Tema:** cueva natural adaptada por bandidos: tiendas, cajas robadas, empalizadas y hogueras.
- **Color temático:** naranja de hoguera.
- **Estructura:** entrada → almacén del botín → dormitorio → **calabozo** (Lenn atado, si se decide) → sala de Garra.
- **Jefe:** **Garra el Bandido**, con guantelete de garras de hierro y el amuleto negro al cuello.
- **Historia:** el libro de cuentas de Garra muestra pagos en coronas nuevas del tesoro real (pista de Morvan).

### Cripta de Robledo (`cripta`) · nivel 2

- **Entrada:** escalera bajo la capilla vieja de Robledo (la puerta del mundo está en (700, 940)).
- **Tema:** criptas del Alba con nichos, sarcófagos y frescos del sol de siete rayos.
- **Color temático:** azul frío de aparecido.
- **Estructura:** escalera → osario → galería de nichos → capilla subterránea → sala del Sacristán.
- **Jefe:** **Sacristán No-Muerto**, con incensario de cadena como arma.
- **Historia:** se encuentra la **reliquia de Santa Lumen** (misión `reliquia`). La profanación está hecha con fuego
  negro: el culto ya estuvo aquí.

### Nido de Telaraña (`nido`) · nivel 3

- **Entrada:** (−860, 300), una gruta bajo las raíces de un árbol colosal.
- **Tema:** cueva cubierta de seda blanca que canta con el viento; capullos con presas.
- **Color temático:** violeta y verde veneno.
- **Estructura:** túneles de seda → cámara de capullos → sima con puentes de seda → cámara de la Reina.
- **Jefe:** **Reina Araña**, de 4 m, con ojos violeta.
- **Historia:** dentro de un capullo hay un aprendiz del Colegio con su diario: «la seda vibra cuando el Pico ruge».

### Mina Hondaroca (`mina`) · nivel 3

- **Entrada:** (−640, −960), con raíles, la barricada y el letrero del clan Barbapétrea.
- **Tema:** mina enana con vigas, vagonetas, cristales y chatarra goblin, más un túnel nuevo que huele a azufre.
- **Color temático:** amarillo de cristal y antorchas.
- **Estructura:** galería principal → ascensor roto → campamento goblin → sala de las forjas enanas → trono de Rasguño.
- **Jefe:** **Rasguño, rey goblin**, con un casco abollado como corona y el **martillo de Durgan**.
- **Historia:** el túnel nuevo baja hacia el este y hace calor. Algo empujó a los goblins hacia arriba.

### Túmulo de Escarcha (`tumulo`) · nivel 4

- **Entrada:** (480, −1260), una colina con puerta de piedra rúnica en la tundra.
- **Tema:** tumba vikinga helada, con barcos funerarios de piedra, escudos y sarcófagos con runas.
- **Color temático:** azul hielo.
- **Estructura:** antecámara → sala de los huscarles → río helado → nave funeraria → cámara de Hrolf.
- **Jefe:** **Rey Aparecido Hrolf** (el Eco de Hrolf), de 2,6 m, con corona de hierro y hacha rúnica.
- **Historia:** el **fragmento de la Corona** está sobre el pecho de Hrolf. Las runas de la entrada están rotas con
  fuego negro: el culto intentó entrar y no pudo.

### Santuario de la Llama Negra (`santuario`) · nivel 5

- **Entrada:** (1200, −240), una grieta en la roca volcánica, oculta tras una fumarola.
- **Tema:** templo excavado en basalto, con braseros de fuego negro, altares, jaulas y vetas de lava.
- **Color temático:** violeta negro y rojo lava.
- **Estructura:** grieta → sala de los iniciados → **jaulas** (jóvenes orcos, Acto II) → biblioteca prohibida →
  altar mayor.
- **Jefe:** **Sumo Sacerdote Vharek**, de 2,2 m, con báculo de obsidiana y piel con vetas rojas.
- **Historia:** el tratado *Sobre la sangre que no arde* y cartas firmadas con la inicial «M».

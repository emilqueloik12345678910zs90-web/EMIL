// Crónicas de las Tres Coronas — datos del mundo (lore, reinos, asentamientos, NPC, mazmorras, enemigos, misiones)
export const ST=['fue','agi','int','car','vit'];
export const SN={fue:'Fuerza',agi:'Agilidad',int:'Intelecto',car:'Carisma',vit:'Vitalidad'};
export const LORE='Hace trescientos años, los reinos de Valdoria, Norhelm y Sylvaren unieron sus ejércitos en la Guerra de las Escamas y sellaron al dragón Ignaroth bajo el Pico Ceniciento. Para que nadie pudiera romper el sello, la Corona de las Tres Escamas se partió en tres fragmentos y cada reino guardó el suyo. Hoy el viejo rey de Valdoria ha muerto, su hija Isolde aún no ha sido coronada, el Duque Morvan gobierna como regente… y los wyverns han vuelto a volar sobre las aldeas.';
export const RACES={
 humano:{n:'Humano',d:'Versátiles y ambiciosos. +1 a todo.',b:{fue:1,agi:1,int:1,car:1,vit:1},skin:0xe0b08a,sc:1},
 elfo:{n:'Elfo',d:'Ágiles y sabios; frágiles de cuerpo.',b:{agi:2,int:2,vit:-1},skin:0xf2d6bc,sc:1.04,f:'elf',rep:{sylvaren:10}},
 enano:{n:'Enano',d:'Duros como la roca de sus minas.',b:{fue:2,vit:3,agi:-1,car:-1},skin:0xd39a72,sc:.8,f:'beard',rep:{norhelm:5}},
 orco:{n:'Orco',d:'Fuerza brutal; muchos desconfían de ellos.',b:{fue:3,vit:2,int:-1,car:-1},skin:0x6f9a4a,sc:1.1,f:'tusk',rep:{grakhar:10,valdoria:-5}},
 mediano:{n:'Mediano',d:'Pequeños, rápidos y encantadores.',b:{agi:3,car:2,fue:-2},skin:0xe8bc94,sc:.7},
 draconido:{n:'Dracónido',d:'Sangre de dragón; inspiran temor y respeto.',b:{fue:2,car:2,agi:-1},skin:0xb0402f,sc:1.08,f:'snout'}};
export const CLASSES={
 guerrero:{n:'Guerrero',m:'fue',b:{fue:3,vit:2},sn:'Torbellino',cost:3,sd:'Golpea a todos a tu alrededor (×1.6)',wp:'sword'},
 mago:{n:'Mago',m:'int',b:{int:4,vit:-1,car:1},sn:'Bola de fuego',cost:4,sd:'Proyectil que explota en área',wp:'staff',rng:1},
 picaro:{n:'Pícaro',m:'agi',b:{agi:3,car:1},sn:'Puñalada',cost:3,sd:'Saltas sobre el enemigo (×2.2)',wp:'dagger'},
 clerigo:{n:'Clérigo',m:'fue',b:{int:2,vit:2,fue:1},sn:'Luz sanadora',cost:3,sd:'Te cura según tu Intelecto',wp:'mace'},
 explorador:{n:'Explorador',m:'agi',b:{agi:2,fue:1,vit:1},sn:'Ráfaga',cost:3,sd:'Flechas a 3 enemigos cercanos',wp:'bow',rng:1}};
export const ORIGINS={
 soldado:{n:'Soldado veterano',d:'Serviste diez años en la guardia de Valdoria.',b:{fue:1},rep:{valdoria:10},oro:25,arm:1},
 erudito:{n:'Erudito errante',d:'Viajas de biblioteca en biblioteca buscando la verdad.',b:{int:1},rep:{colegio:10},oro:35},
 ladron:{n:'Ladronzuelo de callejón',d:'Creciste robando bolsas en los mercados.',b:{agi:1},rep:{sombra:10},oro:70},
 peregrino:{n:'Peregrino del Alba',d:'Caminas de templo en templo cumpliendo una promesa.',b:{vit:1},rep:{alba:10},oro:20,pot:2},
 mercenario:{n:'Mercenario del norte',d:'Has vendido tu espada en tres guerras.',b:{fue:1},rep:{lobo:10,norhelm:5},oro:40},
 nomada:{n:'Nómada de la Marca',d:'Creciste entre las cenizas y los clanes orcos.',b:{car:1},rep:{grakhar:15},oro:30}};
export const FACTIONS={
 valdoria:{n:'Corona de Valdoria',c:'#e0bc5a'},norhelm:{n:'Reino de Norhelm',c:'#9fc3e0'},sylvaren:{n:'Reino de Sylvaren',c:'#7fd0b0'},grakhar:{n:'Clanes de Grakhar',c:'#9fbe5a'},
 lobo:{n:'Compañía del Lobo',c:'#c0c6cc',g:1,pk:'+2 de daño en todos tus golpes'},colegio:{n:'Colegio Arcano',c:'#8c9cff',g:1,pk:'+8 de maná máximo'},
 sombra:{n:'Hermandad Sombría',c:'#b080d8',g:1,pk:'15 % de crítico y +20 % de oro'},alba:{n:'Orden del Alba',c:'#f0c64a',g:1,pk:'Tus pociones curan un 40 % más'}};
export const KINGDOMS={valdoria:'Reino de Valdoria',norhelm:'Reino de Norhelm',sylvaren:'Reino de Sylvaren',grakhar:'Marca de Ceniza'};
// Asentamientos: b = edificios clave [tipo, nombre]
export const SETTLEMENTS=[
 {id:'valdoria',n:'Valdoria',k:'valdoria',x:0,z:30,r:72,ty:'ciudad',st:'val',wall:1,b:[['palacio','Palacio Real'],['taberna','El Grifo Dorado'],['herreria','Forja de Durgan'],['tienda','Botica de Mirela'],['templo','Templo del Alba'],['cuartel','Cuartel de la Guardia']],casas:10,d:'Capital del reino, de murallas blancas y tejados rojos. Huele a pan, a caballo y a intriga.'},
 {id:'robledo',n:'Robledo',k:'valdoria',x:130,z:165,r:46,ty:'aldea',st:'val',b:[['taberna','El Jabalí Tuerto'],['salon','Casa de la Alcaldesa'],['molino','Molino de Garet']],casas:5,campo:1,d:'Aldea de granjeros entre robles. Una casa todavía humea tras el ataque del wyvern.'},
 {id:'vadoclaro',n:'Vadoclaro',k:'valdoria',x:-95,z:150,r:42,ty:'aldea',st:'val',b:[['taberna','La Red Llena'],['tienda','Pescadería de Lia']],casas:5,d:'Aldea de pescadores a orillas del lago Espejo.'},
 {id:'norhelm',n:'Norhelm',k:'norhelm',x:30,z:-250,r:66,ty:'ciudad',st:'nor',wall:1,b:[['palacio','Salón de Bjarn'],['taberna','El Cuerno Helado'],['herreria','Yunque de Torvald'],['gremio','Salón de la Compañía del Lobo'],['templo','Santuario de los Ancestros'],['tienda','Pieles y Remedios']],casas:8,d:'Fortaleza de piedra y madera oscura bajo la nieve eterna.'},
 {id:'escarcha',n:'Escarcha',k:'norhelm',x:-125,z:-195,r:42,ty:'aldea',st:'nor',b:[['taberna','La Pala Rota'],['salon','Casa del Capataz']],casas:5,d:'Pueblo minero junto a la Mina Hondaroca.'},
 {id:'lunargenta',n:'Lunargenta',k:'sylvaren',x:-285,z:-20,r:66,ty:'ciudad',st:'elf',wall:1,b:[['palacio','Palacio de la Luna'],['colegio','Colegio Arcano'],['taberna','La Hoja de Plata'],['tienda','Alquimia de Ilyra'],['herreria','Armería Élfica']],casas:7,d:'Ciudad élfica de piedra pálida entre árboles milenarios.'},
 {id:'hojaverde',n:'Hojaverde',k:'sylvaren',x:-250,z:195,r:40,ty:'aldea',st:'elf',b:[['taberna','El Roble Cantor']],casas:5,d:'Aldea de cazadores elfos en el linde del bosque.'},
 {id:'grakhar',n:'Grakhar',k:'grakhar',x:270,z:75,r:46,ty:'campamento',st:'orc',b:[['palacio','Tienda de Urza'],['herreria','Forja de Huesos'],['taberna','Hoguera Grande']],casas:6,d:'Campamento de los clanes orcos, siempre entre humo y tambores.'}];
export const ROADS=[['valdoria','robledo'],['valdoria','vadoclaro'],['valdoria','norhelm'],['norhelm','escarcha'],['valdoria','lunargenta'],['lunargenta','hojaverde'],['vadoclaro','hojaverde'],['valdoria','grakhar'],['escarcha','lunargenta']];
// Mazmorras interiores
export const DUNGEONS=[
 {id:'colmillos',n:'Cueva de los Colmillos',x:70,z:105,t:1,th:'cueva',en:['Bandido','Bandido','Lobo','Bandido arquero'],boss:'Garra el Bandido',d:'Guarida de la banda de Garra.'},
 {id:'cripta',n:'Cripta de Robledo',x:175,z:235,t:2,th:'cripta',en:['Esqueleto','Esqueleto','Aparecido'],boss:'Sacristán No-Muerto',d:'Antiguas tumbas bajo la capilla de Robledo.'},
 {id:'nido',n:'Nido de Telaraña',x:-215,z:75,t:3,th:'cueva',en:['Araña gigante','Araña gigante'],boss:'Reina Araña',d:'Una gruta cubierta de seda.'},
 {id:'mina',n:'Mina Hondaroca',x:-160,z:-240,t:3,th:'mina',en:['Goblin','Goblin','Goblin arquero','Troll joven'],boss:'Rasguño, rey goblin',d:'La mina de Escarcha, tomada por goblins.'},
 {id:'tumulo',n:'Túmulo de Escarcha',x:120,z:-315,t:4,th:'hielo',en:['Aparecido','Aparecido','Esqueleto'],boss:'Rey Aparecido Hrolf',d:'La tumba de los antiguos reyes del norte.'},
 {id:'santuario',n:'Santuario de la Llama Negra',x:300,z:-60,t:5,th:'culto',en:['Cultista','Cultista','Aparecido'],boss:'Sumo Sacerdote Vharek',d:'Templo oculto del culto que adora a Ignaroth.'}];
// Enemigos: [tipo de modelo, color, escala, mult. vida, +ataque, +daño, etiqueta, opciones]
export const ENT={
 'Lobo':['beast',0x77746f,.95,.7,0,0,'lobo'],'Lobo de escarcha':['beast',0xd8dee6,1,.8,1,0,'lobo'],'Oso':['beast',0x5a3d26,1.6,1.8,1,2,'oso'],'Bestia del lago':['beast',0x3d4a3a,2.1,2.6,1,3,'oso',{boss:1}],
 'Ciervo':['beast',0xa77b4a,1,.5,0,0,'ciervo',{passive:1}],
 'Bandido':['hum',0x6a4a2a,1,.9,0,1,'bandido'],'Bandido arquero':['hum',0x5a5a3a,1,.8,0,0,'bandido',{rng:1}],'Garra el Bandido':['hum',0x7a1f1f,1.3,2.6,1,1,'bandido',{boss:1}],'Cabecilla bandido':['hum',0x4a1f1f,1.25,2.2,1,1,'bandido',{boss:1}],
 'Goblin':['hum',0x5f8a3a,.7,.6,0,0,'goblin'],'Goblin arquero':['hum',0x6f9a4a,.7,.5,0,0,'goblin',{rng:1}],'Rasguño, rey goblin':['hum',0x8aa040,1.1,3,1,1,'goblin',{boss:1}],
 'Troll joven':['hum',0x9fb6c8,1.5,1.8,0,2,'troll'],'Troll de escarcha':['hum',0xc8d8e8,1.9,2.6,1,3,'troll'],'Troll Colmillo Blanco':['hum',0xeef4fa,2.2,2.6,1,3,'troll',{boss:1}],
 'Esqueleto':['hum',0xe8e2d0,1,.8,0,1,'nomuerto'],'Aparecido':['hum',0x2f4a4a,1.1,1.1,1,1,'nomuerto'],'Sacristán No-Muerto':['hum',0x3c2f4f,1.6,3,0,1,'nomuerto',{boss:1}],'Rey Aparecido Hrolf':['hum',0x1f3a40,1.8,3.4,1,2,'nomuerto',{boss:1}],
 'Araña gigante':['spider',0x2a2230,1,.9,1,0,'arana'],'Reina Araña':['spider',0x4a1a3a,2.2,3.2,1,2,'arana',{boss:1}],
 'Cultista':['hum',0x8a1a1a,1,.9,0,1,'culto',{rng:1}],'Sumo Sacerdote Vharek':['hum',0x2a0a0a,1.5,3.4,1,2,'culto',{boss:1,rng:1}],
 'Orco renegado':['hum',0x4f6a30,1.25,1.3,1,1,'orco'],'Wyvern':['dragon',0x6a2a2a,.9,1.6,1,2,'wyvern'],'Ignaroth el Rojo':['dragon',0xb0201a,3,6,2,4,'dragon',{boss:1,rng:1}],
 'Matón':['hum',0x7a5a3a,1.05,.8,0,0,'bandido']};
// Campamentos fijos del mundo abierto
export const CAMPS=[
 {id:'piedrarota',n:'Campamento Piedra Rota',x:-40,z:-95,t:1,en:['Bandido','Bandido','Bandido arquero'],leader:'Cabecilla bandido',tents:1},
 {id:'goblins',n:'Campamento goblin',x:205,z:230,t:2,en:['Goblin','Goblin','Goblin arquero'],tents:1},
 {id:'torre',n:'Torre de los cultistas',x:225,z:-130,t:4,en:['Cultista','Cultista','Orco renegado'],tents:1},
 {id:'guarida',n:'Pico de Ignaroth',x:320,z:-215,t:7,en:[],leader:'Ignaroth el Rojo'}];
export const NAMES={
 humano:['Aldo','Brena','Cora','Dario','Elsa','Fausto','Gilda','Hugo','Ines','Jorund','Lucan','Mara','Nilo','Odilia','Pedro','Quira','Ramiro','Sabela','Tobías','Ursula','Vito','Yolanda','Halvar','Ingrid','Brynja','Sven','Asgerd'],
 elfo:['Caelir','Faelan','Ilyra','Nimeriel','Vaeris','Lithiel','Aerandil','Sereth','Myrien','Taliesh'],enano:['Bramm','Kelda','Borin','Hegga','Dunmar','Grilda'],
 orco:['Brakk','Yazga','Ruk','Ogha','Murzak','Shagra','Krel','Ghorza'],mediano:['Pippo','Rosa','Tilo','Margarita','Bilo'],draconido:['Kaeth','Vyrra','Zorath']};
export const ROLE_N={guardia:'Guardia',mercader:'Mercader',aldeano:'Aldeano',granjero:'Granjero',pescador:'Pescador',minero:'Minero',herrero:'Herrero',tabernero:'Tabernero',noble:'Noble',sacerdote:'Sacerdote',mago:'Mago',bardo:'Bardo',ladron:'Ladrón',guerrero:'Guerrero',cazador:'Cazador',viajero:'Viajero',alcalde:'Alcaldesa'};
// NPC con nombre
export const NPCS=[
 {id:'isolde',n:'Reina Isolde',r:'humano',role:'noble',s:'valdoria',work:'palacio',col:0x2a3f8a,bio:'Hija del difunto rey Aldric III. Aún no ha sido coronada: el consejo duda de ella y el Duque Morvan gobierna en su nombre.',hola:['Bienvenido a mi corte, viajero.','El reino necesita manos firmes. ¿Las tuyas lo son?'],news:['Mi padre decía que los dragones nunca mueren; solo duermen.']},
 {id:'morvan',n:'Duque Morvan',r:'humano',role:'noble',s:'valdoria',work:'palacio',col:0x3a1a2a,sched:[[0,'palacio'],[21,'plaza'],[23,'palacio']],bio:'Regente de Valdoria hasta la coronación. Elegante, paciente y con amigos en todas partes.',hola:['¿Y tú quién eres? No recuerdo haberte convocado.','La regencia no tiene tiempo para aventureros.'],news:['Los rumores de dragones solo sirven para asustar a los campesinos.']},
 {id:'aldo',n:'Mayordomo Aldo',r:'humano',role:'noble',s:'valdoria',work:'palacio',col:0x4a4a5a,bio:'Lleva treinta años sirviendo en el palacio. Guarda las llaves de todos los aposentos… incluidos los del Duque.',hola:['El palacio está muy agitado últimamente.','¿Busca a alguien de la corte?'],news:['El Duque recibe cartas sin sello a altas horas de la noche.']},
 {id:'rodrik',n:'Capitán Rodrik',r:'humano',role:'guardia',s:'valdoria',work:'cuartel',col:0x8a8f99,sched:[[0,'cuartel'],[8,'cuartel'],[19,'patrulla'],[22,'cuartel']],bio:'Capitán de la Guardia de Valdoria. Leal a la reina Isolde y harto de la burocracia del Duque.',hola:['Si traes problemas, que sean pequeños.','Mis hombres no dan abasto con tantos bandidos en los caminos.'],news:['La banda de Garra asalta caravanas en el camino del sur.'],rad:1},
 {id:'durgan',n:'Durgan Barbapétrea',r:'enano',role:'herrero',s:'valdoria',work:'forja',col:0x5a3a22,bio:'Herrero enano exiliado de Escarcha. Perdió el martillo de su clan cuando los goblins tomaron la Mina Hondaroca.',hola:['¡El acero no se forja solo, muchacho!','Si necesitas filo, has venido al lugar correcto.'],news:['Los goblins tienen mi martillo. ¡Mi martillo!'],shop:'herreria'},
 {id:'mirela',n:'Mirela',r:'humano',role:'mercader',s:'valdoria',work:'tienda',col:0x6a8a4a,sched:[[0,'home'],[8,'tienda'],[20,'taberna'],[23,'home']],bio:'Alquimista y boticaria. Sabe de hierbas, venenos y de los secretos de media ciudad.',hola:['¿Pociones? Las mejores de Valdoria, y lo sabes.'],news:['Últimamente me piden mucho remedio para quemaduras… y nadie dice por qué.'],shop:'tienda'},
 {id:'teodora',n:'Madre Teodora',r:'humano',role:'sacerdote',s:'valdoria',work:'templo',col:0xeae2c8,bio:'Gran sacerdotisa del Templo del Alba. Su orden cuida enfermos, huérfanos y los secretos de la Guerra de las Escamas.',hola:['Que el sol guíe tus pasos.','El templo siempre tiene sitio para un alma cansada.'],news:['La reliquia de Santa Lumen fue sepultada en la Cripta de Robledo. Los muertos ya no descansan allí.']},
 {id:'fennick',n:'Fennick el Bardo',r:'mediano',role:'bardo',s:'valdoria',work:'plaza',col:0xb0402f,sched:[[0,'taberna'],[3,'home'],[10,'plaza'],[17,'taberna']],bio:'Bardo itinerante, enamorado perdido de una cazadora elfa de Hojaverde.',hola:['♪ Tra-la-lá… ¿Una moneda para el arte?','¿Conoces la balada del Rey Aldric? Yo me la invento cada noche.'],news:['Se dice que la Reina Isolde practica con la espada cada amanecer.']},
 {id:'varo',n:'Varo «el Zorro»',r:'humano',role:'ladron',s:'valdoria',work:'plaza',col:0x2c2c34,sched:[[0,'taberna'],[4,'home'],[11,'plaza'],[18,'home'],[20,'taberna']],bio:'Nadie sabe a qué se dedica. Todos saben que es mejor no preguntarlo.',hola:['Tienes cara de saber guardar secretos.','Cuidado con tu bolsa, amigo. No por mí, claro.'],news:['El Duque paga muy bien por silencio. Me pregunto qué esconde.']},
 {id:'brena',n:'Brena',r:'humano',role:'tabernero',s:'valdoria',work:'taberna',col:0x8a5a3a,bio:'Tabernera de El Grifo Dorado. Oye todo, recuerda todo y cobra todo.',hola:['¿Qué te sirvo, forastero?','Aquí no se pelea. Fuera, lo que quieras.'],news:['Un mercenario del norte estuvo aquí bebiendo y hablaba de trolls blancos.']},
 {id:'marta',n:'Alcaldesa Marta',r:'humano',role:'alcalde',s:'robledo',work:'plaza',col:0x6a5a8a,sched:[[0,'home'],[7,'plaza'],[19,'taberna'],[22,'home']],bio:'Alcaldesa de Robledo desde hace doce años. Firme, práctica y agotada tras el ataque del wyvern.',hola:['Robledo no se rinde, pase lo que pase.','Si buscas trabajo, aquí sobra.'],news:['El wyvern vino del este, de la Marca de Ceniza.']},
 {id:'garet',n:'Garet el Molinero',r:'humano',role:'granjero',s:'robledo',work:'molino',col:0x8a7a4a,sched:[[0,'home'],[6,'campo'],[18,'taberna'],[21,'home']],bio:'Molinero de Robledo. Su hijo Tomás salió a cazar lobos y no ha vuelto.',hola:['¿Has visto a mi hijo? ¿Un chico flaco con un arco?'],news:['Los lobos bajan del bosque cada vez más cerca.']},
 {id:'pell',n:'Pell',r:'mediano',role:'tabernero',s:'robledo',work:'taberna',col:0x7a5a3a,bio:'Tabernero de El Jabalí Tuerto. Cocina el mejor estofado de la región.',hola:['¡Estofado caliente y cerveza fría!'],news:['Vi pasar a un encapuchado la noche del ataque. Llevaba un amuleto que brillaba en negro.']},
 {id:'lia',n:'Lia la Pescadora',r:'humano',role:'pescador',s:'vadoclaro',work:'muelle',col:0x3a6a8a,bio:'La mejor pescadora del lago Espejo. Algo enorme le destroza las redes cada noche.',hola:['El lago da de comer… cuando quiere.'],news:['Una bestia ronda la orilla oeste del lago. Ya mató dos ovejas.'],shop:'tienda'},
 {id:'bjarn',n:'Rey Bjarn Puño de Hielo',r:'humano',role:'noble',s:'norhelm',work:'palacio',col:0x4a5a6a,bio:'Rey de Norhelm. Viejo guerrero que desconfía de los sureños y aún más de los elfos.',hola:['Habla rápido, sureño. El invierno no espera.','En Norhelm se respeta la fuerza, no los títulos.'],news:['El Túmulo de Escarcha guarda a mis antepasados. Nadie entra sin mi permiso.']},
 {id:'hilde',n:'Hilde Melena Gris',r:'humano',role:'guerrero',s:'norhelm',work:'gremio',col:0x8a8f99,sched:[[0,'home'],[7,'gremio'],[19,'taberna'],[23,'home']],bio:'Líder de la Compañía del Lobo, la hermandad de mercenarios más temida del norte.',hola:['¿Vienes a unirte o a hacerme perder el tiempo?'],news:['Los trolls bajan de las montañas. Hay trabajo para quien tenga agallas.']},
 {id:'torvald',n:'Torvald',r:'humano',role:'herrero',s:'norhelm',work:'forja',col:0x5a4030,bio:'Herrero real de Norhelm. Forja hachas que parten escudos.',hola:['Acero del norte. Nada se le compara.'],news:['El rey quiere más armas. Algo se avecina.'],shop:'herreria'},
 {id:'ketil',n:'Ketil Lenguaplata',r:'humano',role:'ladron',s:'norhelm',work:'taberna',sched:[[0,'taberna']],col:0x3a3a44,bio:'Perista y contrabandista. Si algo se puede vender, Ketil le pone precio.',hola:['¿Compras, vendes o solo miras?'],news:['Alguien en Valdoria compra mapas antiguos del Pico Ceniciento.']},
 {id:'sigrun',n:'Sigrun',r:'humano',role:'sacerdote',s:'norhelm',work:'templo',col:0xd8dee6,bio:'Sacerdotisa de los Ancestros. Habla con los muertos… o eso dicen.',hola:['Los ancestros observan.'],news:['Los muertos del Túmulo se agitan. Algo los ha despertado.']},
 {id:'eyra',n:'Eyra',r:'humano',role:'tabernero',s:'norhelm',work:'taberna',col:0x8a5a3a,bio:'Tabernera de El Cuerno Helado; antigua escudera de la Compañía del Lobo.',hola:['Hidromiel para el frío. Y otro para el alma.'],news:['Hilde busca reclutas. Paga bien si sobrevives.']},
 {id:'ragnar',n:'Ragnar el Minero',r:'enano',role:'minero',s:'escarcha',work:'mina',col:0x5a4a3a,bio:'Capataz de la Mina Hondaroca hasta que los goblins la tomaron.',hola:['Sin mina no hay oro, y sin oro no hay pan.'],news:['Los goblins tienen un rey ahora. Rasguño, lo llaman.']},
 {id:'aelithra',n:'Dama Aelithra',r:'elfo',role:'noble',s:'lunargenta',work:'palacio',col:0xd8e8e0,bio:'Soberana de Sylvaren. Recuerda la Guerra de las Escamas porque luchó en ella.',hola:['Los humanos olvidan rápido. Nosotros no.'],news:['Nuestro fragmento de la Corona está a salvo. Por ahora.']},
 {id:'thalior',n:'Archimago Thalior',r:'elfo',role:'mago',s:'lunargenta',work:'colegio',col:0x3d4fb0,bio:'Archimago del Colegio Arcano. Estricto, brillante y obsesionado con el orden.',hola:['El conocimiento es poder. El poder sin disciplina, desastre.'],news:['Las arañas del Nido producen una seda que canaliza magia. Muy valiosa.']},
 {id:'seraphine',n:'Seraphine',r:'elfo',role:'mago',s:'lunargenta',work:'colegio',col:0x6a3db0,sched:[[0,'colegio'],[20,'plaza'],[23,'colegio']],bio:'Maga experta en dracología. Lleva años advirtiendo que el sello de Ignaroth se debilita.',hola:['¿Has visto alguna vez un dragón de cerca? Yo tampoco. Todavía.'],news:['Las runas del sello del Pico Ceniciento brillan de noche. Mala señal.']},
 {id:'ilyra',n:'Ilyra',r:'elfo',role:'mercader',s:'lunargenta',work:'tienda',col:0x4a8a6a,bio:'Alquimista élfica. Sus pociones son caras y siempre funcionan.',hola:['Esencias puras, destiladas a la luz de la luna.'],news:['La seda de araña escasea desde que el Nido se volvió peligroso.'],shop:'tienda'},
 {id:'sylwen',n:'Sylwen',r:'elfo',role:'cazador',s:'hojaverde',work:'campo',col:0x3f6b3a,bio:'Cazadora de Hojaverde. Un bardo mediano le escribe cartas que nunca contesta.',hola:['Silencio. Asustas a las presas.'],news:['Hay arañas del tamaño de un caballo al norte de la aldea.']},
 {id:'urza',n:'Urza Rompecráneos',r:'orco',role:'noble',s:'grakhar',work:'palacio',col:0x5a3a22,bio:'Jefa de los clanes de Grakhar. Odia a los cultistas que roban jóvenes de su campamento.',hola:['Habla, pielblanda. Pero habla rápido.'],news:['Los de la Llama Negra se llevaron a tres de mis guerreros. Volverán como cenizas.']},
 {id:'brakk',n:'Brakk',r:'orco',role:'herrero',s:'grakhar',work:'forja',col:0x4a3a2a,bio:'Herrero de Grakhar. Sus armas son feas y no se rompen nunca.',hola:['Hierro orco. Pesa, corta, mata.'],news:['Las wyverns anidan en las rocas del este. Mal presagio.'],shop:'herreria'},
 {id:'odo',n:'Odo el Buhonero',r:'mediano',role:'viajero',s:'valdoria',col:0x8a6a3a,route:['valdoria','robledo','vadoclaro','hojaverde','lunargenta','valdoria'],bio:'Buhonero que recorre los caminos con una mula imaginaria (la de verdad se la comió un lobo).',hola:['¡Baratijas, remedios y noticias frescas!'],news:['En cada camino oigo lo mismo: dragones, bandidos y un Duque que no duerme.'],shop:'tienda'},
 {id:'kelda',n:'Kelda la Mensajera',r:'enano',role:'viajero',s:'valdoria',col:0x6a4a2a,route:['valdoria','norhelm','escarcha','lunargenta','valdoria','grakhar','valdoria'],bio:'Mensajera real. Lleva cartas entre reinos y nunca las lee. Casi nunca.',hola:['¡Correo real! No me entretengas.'],news:['Llevo cartas del Duque al norte cada semana. Pesan como si llevaran oro.']}];
// Diálogos genéricos por rol
export const GEN={
 guardia:['Mantente fuera de problemas, viajero.','Si ves a alguien con amuletos negros, avísanos.','Las calles están tranquilas… por ahora.','Hice guardia toda la noche. No me hagas hablar.'],
 aldeano:['Buen día.','¿Eres nuevo por aquí?','No hables muy alto, que el Duque tiene oídos en todas partes.','Mi primo vio un wyvern. Bueno, eso dice él.'],
 granjero:['La cosecha viene floja este año.','¿Has visto lobos por el camino?','Trabajo de sol a sol, ¿y tú?'],
 pescador:['El lago anda revuelto.','Hoy no pica nada.'],minero:['La mina era nuestra vida.','Malditos goblins.'],
 mercader:['¡Precios justos para gente honrada!','Los caminos están peligrosos; los precios suben.'],
 guerrero:['¿Me miras, pielblanda?','La fuerza manda. Siempre.','Urza nos guía.'],cazador:['El bosque habla, si sabes escuchar.','Hay rastros de bestias por todas partes.'],
 mago:['Silencio, estoy calculando.','La magia no es un juego.'],sacerdote:['Que la luz te acompañe.'],herrero:['El acero no se forja solo.'],tabernero:['¿Qué te pongo?'],noble:['¿Sí?'],bardo:['♪'],ladron:['…'],viajero:['¡Buen camino!'],alcalde:['¿Sí?']};
// Rumores reactivos (req = bandera necesaria, not = bandera que lo invalida)
export const NEWS=[
 {t:'Dicen que un wyvern quemó una casa en Robledo. ¡Un wyvern, en pleno reino!',not:'acto1'},
 {t:'La banda de Garra asalta caravanas en el camino del sur.',not:'garra'},
 {t:'¿Te enteraste? Alguien acabó con Garra el Bandido. Los caminos están más seguros.',req:'garra'},
 {t:'El Duque Morvan dobló los impuestos otra vez.',k:'valdoria'},
 {t:'La reina Isolde aún no ha sido coronada. Hay quien dice que nunca lo será.',k:'valdoria'},
 {t:'El rey Bjarn no confía en Valdoria desde que murió el viejo rey.',k:'norhelm'},
 {t:'Los trolls bajan de las montañas cada invierno, pero este año son más.',k:'norhelm'},
 {t:'Los elfos del Colegio no paran de estudiar el cielo del este.',k:'sylvaren'},
 {t:'Los cultistas de la Llama Negra rondan la Marca. Visten de rojo y queman lo que tocan.'},
 {t:'Los muertos del Túmulo de Escarcha se han despertado.',req:'acto1b'},
 {t:'Se habla de un aventurero que cruza los reinos con un amuleto maldito.',req:'amuleto'},
 {t:'Dicen que el fragmento de la Corona del norte ha sido recuperado.',req:'fragmento'},
 {t:'Han visto wyverns sobre la Marca de Ceniza. Algunos dicen que algo más grande vuela con ellas.'}];
export const CHAT=[
 ['¿Oíste lo de Robledo? Un wyvern quemó la casa de los Ferrán.','Dragones otra vez… mi abuela decía que volverían.'],
 ['El pan está carísimo este mes.','Culpa del Duque y sus impuestos.'],
 ['¿Vas a ir a la coronación?','¿Qué coronación? Llevan meses aplazándola.'],
 ['Anoche oí lobos muy cerca de la muralla.','Cierra bien la puerta, entonces.'],
 ['Mi hijo quiere unirse a la Compañía del Lobo.','Mejor que aprenda un oficio. Los mercenarios mueren jóvenes.'],
 ['¿Has visto al encapuchado del mercado?','Sí. No me gusta nada su mirada.'],
 ['Los elfos se creen mejores que nadie.','Bueno… viven quinientos años. Algo sabrán.'],
 ['La cerveza de la taberna está aguada.','Siempre lo ha estado. Por eso es barata.'],
 ['Dicen que en la Marca los orcos pelean con osos por diversión.','Y que los osos a veces ganan.'],
 ['¿Crees que la reina Isolde gobernará bien?','Mejor que el Duque, seguro.'],
 ['Mañana voy al lago a pescar.','Ten cuidado con la bestia de la orilla.'],
 ['La mina sigue cerrada.','Sin la mina, Escarcha morirá este invierno.']];
// Misiones. Etapas: talk | kill | clear | item | deliver | goto | choice
export const QUESTS={
 main1:{n:'La Ceniza Despierta',k:'main',d:'Un wyvern ha atacado Robledo y un encapuchado con un amuleto negro rondaba la aldea. Algo antiguo se está moviendo.',st:[
  {o:'Habla con la alcaldesa Marta en Robledo',t:'talk',npc:'marta',opt:'Vi el humo. ¿Qué ha pasado aquí?',say:'Un wyvern, forastero. Bajó del este, quemó la casa de los Ferrán y se llevó dos vacas. Y no fue lo único raro: Pell vio a un encapuchado con un amuleto que brillaba en negro. Necesito que alguien avise al Capitán Rodrik en Valdoria. Los soldados del Duque no vienen por aquí.',fx:{flag:'acto1'}},
  {o:'Ve a Valdoria y habla con el Capitán Rodrik en el cuartel',t:'talk',npc:'rodrik',opt:'Vengo de Robledo. Un wyvern atacó la aldea.',say:'¿Un wyvern? Por los dioses… Y eso de los amuletos negros encaja: la banda de Garra lleva semanas asaltando caravanas y mis exploradores juran que sus hombres llevan colgantes de fuego oscuro. Su guarida es la Cueva de los Colmillos, al sureste. Tráeme uno de esos amuletos y sabremos con qué tratamos.'},
  {o:'Derrota a Garra en la Cueva de los Colmillos y recupera el amuleto',t:'item',item:'amuleto',dg:'colmillos',fx:{flag:'garra'}},
  {o:'Lleva el amuleto a Seraphine en el Colegio Arcano de Lunargenta',t:'deliver',npc:'seraphine',item:'amuleto',opt:'El Capitán Rodrik me envía con este amuleto.',say:'Déjame ver… Es una piedra de la Llama Negra, el culto que adora a Ignaroth. Esto es grave. El dragón quedó sellado gracias a la Corona de las Tres Escamas, partida en tres fragmentos. Si el culto busca los fragmentos, quiere liberarlo. El de Norhelm descansa en el Túmulo de Escarcha. Habla con el rey Bjarn antes que ellos.',fx:{flag:'amuleto'}},
  {o:'Pide al rey Bjarn permiso para entrar en el Túmulo de Escarcha',t:'choice',npc:'bjarn',opt:'Majestad, el culto de la Llama Negra va tras el fragmento del Túmulo.',say:'¿Un sureño me dice cómo proteger a mis muertos? Demuestra que vales algo y quizá te escuche.',ch:[
   {l:'Persuadirlo: «El sello protege también a Norhelm»',chk:'car',dc:13,ok:{say:'…Tienes lengua de escaldo. Está bien. Entra en el Túmulo y no deshonres a mis antepasados.',next:6},ko:{say:'Palabras. Siempre palabras. Si quieres mi permiso, gánatelo con sangre.'}},
   {l:'Aceptar su prueba',say:'Bien. Un troll enorme, Colmillo Blanco, aterroriza los caminos cerca de Escarcha. Tráeme su cabeza.',next:5}]},
  {o:'Mata al Troll Colmillo Blanco cerca de Escarcha',t:'kill',name:'Troll Colmillo Blanco',n:1,x:-80,z:-165,r:35,spawn:{name:'Troll Colmillo Blanco',n:1},fx:{rep:{norhelm:10}}},
  {o:'Recupera el fragmento de la Corona en el Túmulo de Escarcha',t:'item',item:'fragmento',dg:'tumulo',fx:{flag:'fragmento',flag2:'acto1b'}},
  {o:'Lleva el fragmento al Palacio Real de Valdoria',t:'choice',npc:'isolde',opt:'Traigo el fragmento de la Corona de Norhelm.',say:'(La reina Isolde lo mira en silencio. A su lado, el Duque Morvan extiende la mano). Morvan: «Dádmelo. La regencia lo custodiará». Isolde: «No. Ese fragmento no pertenece a la regencia». ¿Qué haces?',ch:[
   {l:'Entregárselo a la reina Isolde',say:'Isolde: «Gracias. Desde hoy cuentas con la Corona». Morvan sonríe sin alegría y abandona la sala.',fx:{rep:{valdoria:20},flag:'fr_isolde',del:'fragmento'},end:1},
   {l:'Entregárselo al Duque Morvan',say:'Morvan: «Una decisión sabia». La reina te mira como si acabaras de traicionar a todo el reino.',fx:{oro:200,rep:{valdoria:-15},flag:'fr_morvan',del:'fragmento',al:-2},end:1},
   {l:'Acusar a Morvan con su correspondencia secreta',req:'libro_morvan',say:'Lees en voz alta las cartas del Duque a la Llama Negra. La guardia lo rodea, pero Morvan rompe un vial y desaparece en humo negro. Isolde: «Ya sabemos quién es el enemigo». Guarda el fragmento; confía en ti.',fx:{rep:{valdoria:30,sombra:10},flag:'morvan_expuesto',xp:80},end:1},
   {l:'Quedártelo y no confiar en nadie',say:'Guardas el fragmento. Isolde asiente con respeto; Morvan no dice nada, pero te observa.',fx:{flag:'fr_propio'},end:1}]}],
  rw:{oro:150,xp:120},end:'Fin del Acto I. El culto de la Llama Negra sigue buscando los otros dos fragmentos… y algo enorme se mueve bajo el Pico Ceniciento.'},
 lobo1:{n:'Prueba de colmillo',k:'fac',f:'lobo',start:{npc:'hilde',opt:'Quiero unirme a la Compañía del Lobo.',say:'Todos quieren. Pocos sirven. Hay una manada de lobos de escarcha al sur de la ciudad. Mata tres y hablamos.'},st:[
  {o:'Mata 3 lobos de escarcha al sur de Norhelm',t:'kill',tag:'lobo',n:3,x:40,z:-190,r:40,spawn:{name:'Lobo de escarcha',n:3}},
  {o:'Vuelve con Hilde Melena Gris',t:'talk',npc:'hilde',opt:'Los lobos están muertos.',say:'Lo sé; huelo la sangre. Bienvenido a la Compañía, hermano. Aquí cobras por pelear y peleas para cobrar.'}],rw:{oro:60,xp:40,join:'lobo',rep:{lobo:15}}},
 lobo2:{n:'Colmillos en la oscuridad',k:'fac',f:'lobo',req:{q:'lobo1'},start:{npc:'hilde',opt:'¿Hay trabajo para la Compañía?',say:'Los mineros de Escarcha pagan por recuperar la Mina Hondaroca. Mata a su rey goblin. Ragnar te dará los detalles.'},st:[
  {o:'Derrota a Rasguño en la Mina Hondaroca',t:'clear',dg:'mina'},
  {o:'Habla con Ragnar en Escarcha',t:'talk',npc:'ragnar',opt:'La mina es vuestra otra vez.',say:'¡Por mis barbas! Escarcha vivirá este invierno gracias a ti. La Compañía tendrá su pago, y tú una jarra eterna en La Pala Rota.'}],rw:{oro:150,xp:80,rep:{lobo:20,norhelm:10}}},
 arc1:{n:'Seda que canta',k:'fac',f:'colegio',start:{npc:'thalior',opt:'Quisiera estudiar en el Colegio.',say:'El Colegio no acepta a cualquiera. Tráeme pruebas de tu valía: mata tres arañas gigantes del bosque, al este de Lunargenta.'},st:[
  {o:'Mata 3 arañas gigantes al este de Lunargenta',t:'kill',tag:'arana',n:3,x:-225,z:30,r:40,spawn:{name:'Araña gigante',n:3}},
  {o:'Vuelve con el Archimago Thalior',t:'talk',npc:'thalior',opt:'Las arañas están muertas.',say:'Aceptable. Desde hoy eres aprendiz del Colegio. Tu mente se ensanchará… y tu maná también.'}],rw:{oro:40,xp:40,join:'colegio',rep:{colegio:15}}},
 arc2:{n:'La Reina de la Seda',k:'fac',f:'colegio',req:{q:'arc1'},start:{npc:'thalior',opt:'¿Puedo ayudar al Colegio?',say:'Necesitamos seda pura de la Reina Araña. Su nido está al este, junto al linde del bosque. Mátala y tráeme su seda.'},st:[
  {o:'Consigue la seda de la Reina Araña en el Nido de Telaraña',t:'item',item:'seda',dg:'nido'},
  {o:'Entrega la seda al Archimago Thalior',t:'deliver',npc:'thalior',item:'seda',opt:'Aquí está la seda de la Reina.',say:'Magnífica. Con esto podremos tejer guardas contra el fuego de dragón. Has hecho un servicio al reino élfico.'}],rw:{oro:140,xp:90,rep:{colegio:20,sylvaren:10}}},
 som1:{n:'Un paquete sin preguntas',k:'fac',f:'sombra',start:{npc:'varo',opt:'Me dijeron que buscas gente discreta.',say:'Te dijeron bien. Lleva este paquete a Ketil, en El Cuerno Helado de Norhelm. No lo abras. Nunca abras nada.',fx:{give:'paquete'}},st:[
  {o:'Entrega el paquete a Ketil en Norhelm',t:'deliver',npc:'ketil',item:'paquete',opt:'Varo te manda saludos.',say:'Puntual y con el sello intacto. Dile al Zorro que estamos en paz.'},
  {o:'Vuelve con Varo en Valdoria',t:'talk',npc:'varo',opt:'Ketil tiene su paquete.',say:'Bienvenido a la Hermandad, socio. Aquí no existimos, pero cobramos.'}],rw:{oro:80,xp:35,join:'sombra',rep:{sombra:15}}},
 som2:{n:'Las cartas del Duque',k:'fac',f:'sombra',req:{q:'som1'},start:{npc:'varo',opt:'¿Algún trabajo más fino?',say:'El Duque guarda cartas que valen un reino. El mayordomo Aldo tiene las llaves de su despacho. Convéncelo, sobórnalo o róbale. Tú eliges.'},st:[
  {o:'Consigue las cartas del Duque a través del mayordomo Aldo',t:'choice',npc:'aldo',opt:'Necesito ver el despacho del Duque.',say:'¿El despacho del Duque? ¿Está usted loco?',ch:[
   {l:'Persuadirlo: «El reino está en peligro, Aldo»',chk:'car',dc:14,ok:{say:'(Aldo duda, luego suspira). Treinta años sirviendo… y nunca me gustó ese hombre. Tome. Que no me vean.',fx:{give:'libro_morvan'}},ko:{say:'No, no y no. Váyase antes de que llame a la guardia.'}},
   {l:'Sobornarlo (60 oro)',cost:60,say:'(Aldo cuenta las monedas con manos temblorosas). Ni una palabra. A nadie.',fx:{give:'libro_morvan'}},
   {l:'Robarle las llaves',chk:'agi',dc:14,ok:{say:'Mientras Aldo habla, le quitas las llaves del cinto. Minutos después sales con un fajo de cartas.',fx:{give:'libro_morvan',al:-1}},ko:{say:'Aldo te pilla la mano. «¡Ladrón!» Te vas antes de que llegue la guardia.',fx:{rep:{valdoria:-5}}}}]},
  {o:'Lleva las cartas a Varo',t:'deliver',npc:'varo',item:'libro_morvan',keep:1,opt:'Tengo las cartas del Duque.',say:'(Varo lee y palidece). El Duque escribe a la Llama Negra. Les promete los fragmentos de la Corona a cambio del trono… Guárdalas. Llegará el día en que sirvan de algo.'}],rw:{oro:160,xp:90,rep:{sombra:20},flag:'libro_morvan'}},
 orc1:{n:'Sangre de wyvern',k:'fac',f:'grakhar',start:{npc:'urza',opt:'¿Qué hace falta para ganarse el respeto de Grakhar?',say:'Sangre. Mata una wyvern en la Marca y tráeme su colmillo. Entonces serás hermano de sangre.'},st:[
  {o:'Mata una wyvern en la Marca de Ceniza',t:'kill',tag:'wyvern',n:1,x:280,z:-40,r:50,spawn:{name:'Wyvern',n:1}},
  {o:'Vuelve con Urza en Grakhar',t:'talk',npc:'urza',opt:'La wyvern está muerta.',say:'¡JA! Hueles a fuego y a victoria. Desde hoy eres hermano de sangre de Grakhar.'}],rw:{oro:120,xp:90,rep:{grakhar:30}}},
 hijo:{n:'El hijo del molinero',k:'per',start:{npc:'garet',opt:'¿Qué le pasó a tu hijo?',say:'Tomás salió a cazar lobos hacia el noroeste hace dos días. Si los lobos lo rodearon… por favor, encuéntralo.'},st:[
  {o:'Busca a Tomás y acaba con los lobos al noroeste de Robledo',t:'kill',tag:'lobo',n:3,x:95,z:125,r:30,spawn:{name:'Lobo',n:3}},
  {o:'Vuelve con Garet en Robledo',t:'talk',npc:'garet',opt:'Tomás está vivo. Estaba escondido en un árbol.',say:'¡Gracias a los dioses! Toma, es todo lo que tengo. Y en Robledo siempre tendrás pan.'}],rw:{oro:40,xp:30,rep:{valdoria:5},al:1}},
 martillo:{n:'El martillo de Durgan',k:'per',start:{npc:'durgan',opt:'¿Por qué estás tan furioso?',say:'¡Los goblins de la Mina Hondaroca tienen el martillo de mi clan! Tráemelo y te forjaré la mejor arma de tu vida.'},st:[
  {o:'Recupera el martillo de Durgan en la Mina Hondaroca',t:'item',item:'martillo',dg:'mina'},
  {o:'Devuelve el martillo a Durgan en Valdoria',t:'deliver',npc:'durgan',item:'martillo',opt:'Aquí está tu martillo.',say:'¡Por la barba de mi padre! Toma esto. La forjé pensando en el día que volviera mi martillo.'}],rw:{oro:50,xp:70,gear:4}},
 bestia:{n:'La bestia del lago',k:'per',start:{npc:'lia',opt:'¿Qué destroza tus redes?',say:'Una bestia enorme. Ronda la orilla oeste del lago Espejo de noche. Ya mató dos ovejas. Si la matas, te pagaré bien.'},st:[
  {o:'Caza a la Bestia del lago en la orilla oeste',t:'kill',name:'Bestia del lago',n:1,x:-200,z:125,r:30,spawn:{name:'Bestia del lago',n:1}},
  {o:'Vuelve con Lia en Vadoclaro',t:'talk',npc:'lia',opt:'La bestia ha muerto.',say:'¡Por fin podré pescar en paz! Toma, y llévate también este pescado. Es broma. Bueno, no del todo.'}],rw:{oro:90,xp:60,pot:2}},
 carta:{n:'Versos para Sylwen',k:'per',start:{npc:'fennick',opt:'Pareces triste, bardo.',say:'Escribí mi mejor poema para Sylwen, en Hojaverde. Nunca contesta mis cartas. ¿Se la llevarías tú? Quizá así la lea.',fx:{give:'carta_fennick'}},st:[
  {o:'Entrega la carta de Fennick a Sylwen en Hojaverde',t:'choice',npc:'sylwen',opt:'Traigo una carta de Fennick el Bardo.',say:'(Sylwen suspira). ¿Otra? Ese mediano no se rinde…',ch:[
   {l:'«Al menos léela. Es sincero.»',chk:'car',dc:12,ok:{say:'(Lee en silencio. Sonríe un poco). Dile… dile que la próxima vez venga él en persona.',fx:{flag:'sylwen_si',del:'carta_fennick'}},ko:{say:'Lo siento. No siento lo mismo. Díselo con cuidado.',fx:{del:'carta_fennick'},adv:1}},
   {l:'«No tienes que contestar.»',say:'Gracias. Díselo con cuidado, por favor.',fx:{del:'carta_fennick'}}]},
  {o:'Cuéntale a Fennick la respuesta',t:'talk',npc:'fennick',opt:'Le entregué tu carta a Sylwen.',say:'¿Y? ¿Y? … Ya veo. Bueno, un bardo vive de amores imposibles. Gracias, amigo. Te dedicaré una balada.'}],rw:{oro:25,xp:35}},
 reliquia:{n:'La reliquia de Santa Lumen',k:'per',start:{npc:'teodora',opt:'¿Puedo ayudar al templo?',say:'La reliquia de Santa Lumen yace en la Cripta de Robledo, al este de la aldea. Los muertos se han levantado allí. Recupérala y devuélvela al templo.'},st:[
  {o:'Recupera la reliquia en la Cripta de Robledo',t:'item',item:'reliquia',dg:'cripta'},
  {o:'Entrega la reliquia a Madre Teodora',t:'deliver',npc:'teodora',item:'reliquia',opt:'Traigo la reliquia de Santa Lumen.',say:'La luz vuelve al templo. La Orden del Alba te recibe como hermano. Tus heridas sanarán mejor con nuestra bendición.'}],rw:{oro:60,xp:70,join:'alba',rep:{alba:20}}},
 mina1:{n:'Goblins en el camino',k:'per',start:{npc:'ragnar',opt:'¿Cómo ayudo a Escarcha?',say:'Los goblins saquean los carros al sur del pueblo. Mata a cuatro y quizá aprendan.'},st:[
  {o:'Mata 4 goblins al sur de Escarcha',t:'kill',tag:'goblin',n:4,x:-110,z:-150,r:35,spawn:{name:'Goblin',n:4}},
  {o:'Vuelve con Ragnar en Escarcha',t:'talk',npc:'ragnar',opt:'Los goblins del camino ya no molestarán.',say:'¡Así se hace! Toma, son ahorros de todo el pueblo.'}],rw:{oro:70,xp:45,rep:{norhelm:5}}}};
export const ITEMN={amuleto:'Amuleto de la Llama Negra',fragmento:'Fragmento de la Corona (Norhelm)',seda:'Seda de la Reina Araña',paquete:'Paquete sellado',libro_morvan:'Cartas secretas del Duque',martillo:'Martillo del clan Barbapétrea',reliquia:'Reliquia de Santa Lumen',carta_fennick:'Carta de Fennick'};
export const WEAP={sword:['Espada corta','Espada de hierro','Espada de acero','Espada élfica','Espada de mithril','Hoja dracónica'],staff:['Vara de aprendiz','Bastón de roble','Bastón rúnico','Bastón élfico','Bastón de mithril','Bastón dracónico'],dagger:['Dagas oxidadas','Dagas de hierro','Dagas de acero','Dagas élficas','Dagas de mithril','Colmillos dracónicos'],mace:['Maza de madera','Maza de hierro','Maza de acero','Maza élfica','Maza de mithril','Maza dracónica'],bow:['Arco corto','Arco de caza','Arco largo','Arco élfico','Arco de mithril','Arco dracónico']};
export const WV=[2,3,5,7,9,12];
export const ARM=[['Ropa de viaje',0,0x6a5a4a],['Armadura de cuero',2,0x6b4423],['Cota de malla',4,0x8a8f99],['Armadura de placas',6,0xb8bcc4],['Armadura élfica',7,0x3f8a7a],['Armadura de escamas',9,0x8a2a22]];

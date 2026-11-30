/* Cave Evil digital – in-app rules reference (own-words digest of the Rules of War 2012 + FAQ v1.1, plus notes on how this app applies them) */
(function (root) {
'use strict';
const R = [
{ id: 'vision', t: 'Visión general y objetivo', h: `
<p>Cave Evil es un juego de eliminación. Cada jugador es un <b>nigromante</b> que empieza en su <b>Guarida</b>, cerca del <b>Foso</b>. Con tres recursos (<b>Metales, Gore y Llama de Sombra</b>) invoca <b>criaturas</b>, <b>objetos</b> y <b>hechizos</b>, forma <b>escuadras</b>, excava túneles y combate.</p>
<p>La partida se juega en <b>ciclos</b>: en cada ciclo todos los jugadores hacen un turno. Al terminar el ciclo el <b>Ojo de Sangre</b> avanza una casilla por la pista del Despertar. Cuando llega a la marca de revelación se muestra el <b>Mal Despertado</b> y, más adelante, despierta y cambia las reglas.</p>
<p><b>Se gana</b> siendo el último nigromante en pie, o cumpliendo la condición del Mal Despertado de esa partida (llegar al Foso, matar a la Diosa, matar al Cabrón, matar al Emperador, devolver los ojos de la Estatua a tu cristal…).</p>
<p><b>Se pierde</b> si tu nigromante muere en combate o si destruyen tu <b>Cristal Ctónico</b> (está en tu Guarida): en cualquiera de los dos casos quedas eliminado.</p>` },

{ id: 'conceptos', t: 'Conceptos básicos: mapa, escuadras y cartas', h: `
<p><b>El mapa</b> representa roca sin excavar, que no se puede atravesar. Solo se puede transitar por casillas cubiertas con <b>losetas de excavación</b> (y el cuarto del Foso). Las losetas deben encajar en la cuadrícula hexagonal, incluso fuera del tablero.</p>
<p><b>Escuadras.</b> Tus criaturas se agrupan en pilas llamadas escuadras: la <b>N</b> (nigromante) y las <b>I a V</b>. Como máximo tienes 6. Una escuadra ocupa una casilla del mapa y solo puede actuar si tiene al menos una criatura. Nunca puede haber dos escuadras en la misma casilla, salvo que se fusionen.</p>
<p><b>Capacidad de una escuadra:</b> 3 criaturas Pequeñas, o 1 Mediana + 1 Pequeña, o 1 Grande. Los <b>Trinkets</b> (diminutos) no ocupan sitio. El nigromante cuenta como una Pequeña. Los recursos no tienen límite.</p>
<p><b>Una criatura</b> muestra: nombre, movimiento, tamaño, cuántos objetos puede llevar (solo llevar, o llevar y usar), velocidad de excavación, si lanza hechizos, seis atributos (<b>Fuerza, Especial, Esquiva, Sed de sangre, Armadura, Arma</b>), texto de habilidad, mazo de origen, coste en recursos y especies.</p>
<p><b>Mazos de conjuración:</b> <b>Soborno</b> (mercenarios, siempre cuestan Metales), <b>Construcción</b> (criaturas de gore y no-muertos, cuestan Gore), <b>Invocación</b> (demonios de sombra, cuestan Llama) y <b>Abismo</b> (caos: de todo, con muchos Eventos). Hay además un mazo de <b>Excavación</b> y los <b>Eventos</b> (cartas horizontales) que aparecen mezclados en los mazos.</p>
<p><b>Dados:</b> D12 para combates y colocaciones, D4 para apariciones y duraciones.</p>` },

{ id: 'preparacion', t: 'Preparación de la partida', h: `
<p>Cada nigromante recibe una carta de nigromante al azar, una <b>Necromonk</b> y una mano inicial: 2 cartas de Soborno, 1 de Construcción y 1 de Invocación (los Eventos se retiran y se roba otra). Al empezar toma <b>3 recursos de valor 1</b> a su elección, que lleva su escuadra N.</p>
<p>Se construye la cueva por turnos: cada jugador coloca un <b>Gran Salón</b> pegado al Foso y su <b>Guarida</b> al fondo del salón (con una única entrada de 3 casillas; el resto es acero corrupto que no se puede excavar), y después un <b>Túnel</b> y una <b>Sala del Trono</b>. En partidas de 2 jugadores cada uno coloca 2 túneles y 2 salas del trono; en la de 3 se añade un túnel hacia el cuarto asiento. Los salones deben quedar a distancia mínima del salón rival (6 casillas con 2 jugadores, 3 con 3-4).</p>
<p>Después se hace una tirada de aparición en cada <b>Foso generador</b> (cada Sala del Trono y el Foso central). Se elige en secreto el <b>Mal Despertado</b> de la partida, y el Ojo de Sangre empieza en la casilla inicial.</p>
<p>En la primera partida se recomienda quitar las cartas «Black Diamond» (Demonic Wind, Necrotic Devil, templos y santuarios, Protectores) y algunas cartas confusas. En esta app esas opciones se eligen al crear la partida (reglas avanzadas, Protectores, cartas Black Diamond y partida larga) y el mapa se prepara solo siguiendo estas reglas.</p>` },

{ id: 'turno', t: 'Estructura del turno', h: `
<p>El turno tiene cuatro fases, siempre en este orden:</p>
<ol>
<li><b>Combate obligatorio</b> contra enemigos o monstruos errantes adyacentes (solo si empiezas el turno junto a alguno).</li>
<li><b>Conjuración de conocimiento prohibido</b> (obligatoria): robas una carta.</li>
<li><b>Acciones de escuadra.</b></li>
<li><b>Resultado de los Eventos</b> que hayas robado.</li>
</ol>
<p>Cuando todos han jugado su turno termina el <b>ciclo</b>: el Ojo de Sangre avanza una casilla (se tienen en cuenta las losetas que tapen la pista) y empieza un ciclo nuevo con el primer jugador.</p>` },

{ id: 'fase1', t: 'Fase 1 · Combate obligatorio', h: `
<p>Si al empezar tu turno alguna escuadra tuya está <b>adyacente</b> a una escuadra enemiga, esa escuadra <b>debe combatir</b> antes de seguir con el turno. Si está junto a monstruos errantes puede combatirlos, <b>contratarlos</b> o <b>someterlos</b>.</p>
<p>Las escuadras que combaten, contratan o someten en esta fase <b>quedan agotadas</b>: no pueden moverse ni hacer acciones en la fase 3 (sí pueden recoger y pasar recursos, objetos y hechizos). Aquí no puedes mover otras escuadras para flanquear, pero el flanqueo ocurre si el enemigo o el monstruo está adyacente a varias escuadras tuyas.</p>` },

{ id: 'fase2', t: 'Fase 2 · Conjuración', h: `
<p>Roba la carta superior de <b>uno</b> de los cuatro mazos. Luego decides:</p>
<ul>
<li><b>Conservarla</b> en la mano (sin límite de cartas).</li>
<li><b>Descartarla por recursos:</b> tomas el <b>total de uno solo</b> de los recursos del coste de la carta (a tu elección). Nunca los dos.</li>
</ul>
<p>En lugar de robar de un mazo puedes tomar la carta superior de cualquier <b>pila de descartes</b>; entonces <b>debes quedártela</b> y no obtienes recursos.</p>
<p><b>Eventos:</b> si robas un Evento, lo dejas boca arriba junto a ti y robas otra vez del mismo mazo, hasta conseguir una carta con coste (criatura, objeto o hechizo). Los Eventos se resuelven en la fase 4, en el orden en que salieron.</p>` },

{ id: 'fase3', t: 'Fase 3 · Acciones de escuadra', h: `
<p>Cada escuadra puede hacer <b>una acción</b> por turno (o ninguna). Las escuadras se activan en el orden que quieras, y se puede intercalar movimiento, recogida y pase entre ellas.</p>
<p><b>Acciones posibles:</b></p>
<ul>
<li><b>Invocar</b> y <b>Conjuración secundaria</b> (solo la escuadra del nigromante).</li>
<li><b>Lanzar hechizos</b> (criaturas con capacidad de lanzar).</li>
<li><b>Excavar / Derrumbar</b> (criaturas con pala).</li>
<li><b>Combate</b>, <b>Combate de flanco</b>, <b>Combate a distancia</b>, <b>Contratar</b> y <b>Someter</b>.</li>
<li>En reglas avanzadas: <b>Sacrificar</b> (solo el nigromante).</li>
</ul>
<p><b>Actividades libres (no son acciones):</b> mover, recoger y pasar recursos (todas las criaturas), recoger y pasar objetos y hechizos (las que puedan llevarlos) y las habilidades que no exijan acción. Se pueden hacer antes, durante o después de la acción, incluso durante la acción de otra escuadra.</p>` },

{ id: 'invocar', t: 'Invocar', h: `
<p>Solo el nigromante invoca. Cualquier carta de tu mano entra en juego pagando su coste. <b>Solo cuentan los recursos que lleva la escuadra del nigromante</b>; las escuadras adyacentes pueden pasárselos antes de invocar. Los recursos gastados vuelven a la reserva. Puedes invocar tantas cartas como puedas pagar y colocar.</p>
<p><b>Cada criatura invocada hace avanzar el Ojo de Sangre una casilla.</b> Invocar objetos o hechizos no lo mueve (ni contratar ni someter).</p>
<p><b>Dónde van las cartas:</b> en la escuadra del nigromante, en una escuadra <b>adyacente</b> a él (en el mapa) o en una Escuadra nueva (carta de control vacía, con su ficha colocada junto al marcador del nigromante). Hay que respetar la capacidad de cada escuadra.</p>
<p><b>Movimiento tras invocar:</b> si el nigromante se movió antes o después de invocar, la escuadra que recibió la carta no puede moverse (la nueva sí puede actuar). Si el nigromante no se movió, la escuadra nueva o la que recibió la carta sí puede moverse. Si solo invocas en su propia escuadra, esta puede moverse pero no separarse.</p>
<p><b>Hechizos invocados:</b> no puedes invocar un hechizo y lanzarlo desde la misma escuadra el mismo turno con la misma acción; sí puedes invocarlo y pasarlo a otra escuadra con lanzador que aún no haya actuado.</p>` },

{ id: 'secundaria', t: 'Conjuración secundaria', h: `
<p>Si la escuadra del nigromante <b>no se mueve en toda la fase 3</b>, puede «meditar» como acción: roba una carta de cualquier mazo y <b>debe quedársela</b> (no hay recursos). Los Eventos se apartan y se sigue robando hasta tener criatura, objeto o hechizo.</p>` },

{ id: 'hechizos', t: 'Lanzar hechizos', h: `
<p>Una escuadra con un <b>lanzador</b> y un hechizo puede lanzarlo como acción. El hechizo debe estar ya invocado y en la escuadra. Los hechizos encontrados en la cueva o en un Foso pueden recogerlos criaturas que los puedan llevar, y los lanza cualquier lanzador.</p>
<p>Todos los nigromantes lanzan hechizos y pueden llevar/usar 2 objetos o hechizos. Algunos hechizos se pueden lanzar <b>durante un combate</b> sin necesidad de lanzador. Los hechizos ocupan un hueco de objeto y normalmente se descartan tras usarse.</p>` },

{ id: 'excavar', t: 'Excavar y derrumbar', h: `
<p>Una escuadra con un excavador puede <b>excavar</b> (abrir roca sin explorar, junto a la escuadra) o <b>derrumbar</b> (enterrar túneles existentes). La <b>velocidad</b> es el número bajo el icono de pala; las velocidades de la escuadra se suman.</p>
<p><b>Tres pasos:</b></p>
<ol>
<li><b>Declarar y empezar:</b> robas la carta superior del mazo de Excavación y la pones <b>boca abajo</b> sobre la carta de control, con <b>3 rocas</b> encima. Fin de la acción de ese turno. Si es un Evento, se aparta y se roba otra.</li>
<li><b>Continuar:</b> en cada turno siguiente quitas tantas rocas como velocidad total. Si no excavas ese turno, se descarta la carta y las rocas.</li>
<li><b>Terminar:</b> al quitar la última roca se gira la carta, y se coloca la loseta indicada: <b>cara de túnel</b> si excavas, <b>cara negra</b> si derrumbas.</li>
</ol>
<p><b>Colocar la loseta:</b> su primera casilla debe empezar en roca sin excavar adyacente a la escuadra (en un derrumbe, en un túnel abierto adyacente). Debe respetar la cuadrícula, puede solaparse con otras losetas, y <b>nunca</b> cubrir Guaridas, acero corrupto ni Fosos generadores. Si no hay forma legal de colocarla, la excavación falla y hay que empezar de nuevo. Lo que hubiera debajo (escuadras, monstruos, objetos, recursos) queda encima de la nueva loseta.</p>
<p><b>Mientras excava</b> la escuadra no puede moverse ni hacer otra acción (si lo hace se pierde el progreso). Sus criaturas sí pueden irse a otra escuadra, pero debe quedar al menos un excavador. Si la atacan y sobrevive, sigue excavando. Al terminar puede moverse <b>una casilla</b> hacia la loseta nueva.</p>
<p><b>Excavación rápida:</b> con velocidad 4 o más se declara y se termina en el mismo turno (puede moverse antes y avanzar su casilla extra solo si no agotó su movimiento).</p>
<p><b>Texto de la carta de excavación:</b> normalmente pide una <b>tirada de aparición de excavación</b> (ver Apariciones). Si la carta sale por un Evento o hechizo, su texto se ignora y solo se usa la loseta.</p>
<p><b>Derrumbe:</b> los atrapados no pueden moverse ni hacer acciones salvo invocar, excavar y lanzar hechizos (usar objetos sí), no pueden combatir ni pasarse nada con los adyacentes. Las escuadras ajenas pueden pasar junto a enemigos atrapados. En reglas avanzadas, cada criatura aplastada tira D12 y con 1 muere.</p>` },

{ id: 'movimiento', t: 'Movimiento, unir, separar, recoger y pasar', h: `
<p>El <b>movimiento</b> de una criatura es el número del icono: casillas por turno por túneles abiertos (no por roca sin excavar). La escuadra se mueve al ritmo de su criatura <b>más lenta</b>. El nigromante nunca abandona su carta de control N.</p>
<p><b>Una escuadra debe detenerse</b> en cuanto queda adyacente a un enemigo o a monstruos errantes. Además termina su movimiento al hacer combate/contratar/someter, al empezar o continuar una excavación, al agotar su movimiento o si el nigromante hace conjuración secundaria. Nunca puede <b>detenerse</b> sobre un Foso generador (sí cruzarlo para recoger cosas).</p>
<p><b>Separar y unir:</b> puedes dividir una escuadra para que una criatura rápida siga sola (necesitas una carta de control libre), y unir escuadras adyacentes si caben. Al unir, el movimiento restante es el de la criatura más lenta descontando lo ya recorrido. Las criaturas que ya hicieron una acción no pueden hacer otra al cambiar de escuadra, y la escuadra que las recibe tampoco.</p>
<p><b>Recoger y pasar:</b> es gratis y no afecta al movimiento. Todas las criaturas llevan recursos sin límite (se colocan en la carta de control). Los objetos y hechizos se recogen y pasan a escuadras adyacentes solo si alguien puede llevarlos.</p>
<p><b>Túneles abarrotados (avanzadas):</b> se puede atravesar una escuadra amiga solo si, sumando ambas, cabrían en una casilla.</p>` },

{ id: 'combate', t: 'Combate', h: `
<p>El que actúa es el <b>atacante</b>; el otro, el <b>defensor</b>. Contra monstruos errantes siempre atacas tú. El combate se gana con <b>2 de 3 rondas</b> y no se puede interrumpir.</p>
<ol>
<li><b>Primera ronda:</b> el atacante elige uno de los seis atributos. Cada bando suma el atributo elegido de <b>cada criatura</b> de su escuadra, más un <b>D12</b>, más los ajustes de objetos, hechizos y habilidades. Gana el total mayor; los empates se repiten.</li>
<li><b>Segunda ronda:</b> el defensor elige uno de los dos atributos <b>contiguos</b> al primero en el círculo (Fuerza–Especial–Esquiva–Sed de sangre–Armadura–Arma).</li>
<li><b>Tercera ronda</b> (si cada uno ganó una): se usa el atributo contiguo restante, el que no se jugó.</li>
</ol>
<p><b>Muerte:</b> la escuadra perdedora entera muere. El vencedor se queda con las criaturas como <b>puntos de muerte</b>. Los objetos y hechizos de los muertos quedan en la casilla; cada criatura deja Gore (<b>1 Pequeña, 2 Mediana, 3 Grande</b>) y lo que llevara. Tras combatir, la escuadra termina su acción y no puede mover más.</p>
<p><b>Habilidades y objetos:</b> los bonos nunca bajan un atributo de 0. Aunque solo una criatura tenga una habilidad, afecta a todo su bando. Las habilidades de <b>Atadura</b> (Binding) afectan a cada criatura de la escuadra afectada (suman o restan por criatura). Si dos objetos se anulan por naturaleza (por ejemplo una Maza de la Cara Doliente contra un Espejo de Oposición), ninguno funciona. Una criatura puede ser atacada varias veces por distintas escuadras.</p>
<p><b>Si te mueves junto a un enemigo después de haber actuado:</b> te detienes, pero no puedes combatir; el combate llegará en la fase 1 del turno de uno de los dos.</p>` },

{ id: 'flanco', t: 'Combate de flanco', h: `
<p>Antes de resolver un combate, el jugador activo puede mover otras escuadras para que queden adyacentes al mismo objetivo. Todas las escuadras que flanquean <b>suman sus atributos</b> y pueden usar sus habilidades, objetos y hechizos juntas. Si el combate se pierde, mueren todas.</p>
<p><b>Flanqueo defensivo:</b> si atacas con una escuadra adyacente a varias escuadras del mismo enemigo (o a monstruos errantes que ayuden), esas escuadras defienden juntas y suman sus atributos. Los monstruos errantes también pueden ayudar al defensor, o a ti si atacas a un enemigo que está pegado a uno. Si dos escuadras tuyas están pegadas a distintos enemigos, cada una combate contra el suyo cuando es posible.</p>
<p>Las escuadras que flanquean no participan en la habilidad de una criatura salvo que la carta lo indique.</p>` },

{ id: 'distancia', t: 'Combate a distancia', h: `
<p>Solo las criaturas con <b>habilidad a distancia</b> participan, y atacan a la distancia indicada con <b>línea de visión</b>: ninguna otra escuadra (amiga, enemiga o errante), roca sin excavar ni objetos grandes pueden bloquear la línea recta entre los centros de casilla.</p>
<p>Se combate como siempre, pero la mayoría de habilidades a distancia obligan a un atributo concreto en la primera ronda. El atacante solo suma lo de sus criaturas a distancia; el defensor suma todo. Si el atacante pierde, <b>no muere</b>: simplemente falla.</p>
<p>Si el defensor tiene criaturas a distancia en alcance, puede defender solo con ellas y, si gana, <b>sí mata</b> al atacante. Las escuadras a distancia pueden usarse para flanquear. Los monstruos errantes solo usan su alcance para defenderse.</p>` },

{ id: 'contratar', t: 'Contratar', h: `
<p>En vez de combatir, una escuadra adyacente a monstruos errantes puede <b>contratarlos</b> pagando el coste de sus cartas con recursos de esa escuadra. Necesitas una <b>carta de control libre</b>. Se retira su marcador errante y quedan en tu mando; puedes recoger lo que hubiera en su casilla.</p>
<p>Si estaban sobre un Foso deben moverse a una casilla adyacente, pudiendo unirse a la escuadra que los contrató si caben. Una escuadra contratada puede moverse y actuar normalmente.</p>
<p>Si estaban en un grupo errante con varios, en reglas avanzadas puedes contratar a uno solo: sale adyacente y debes combatir, contratar o someter al resto.</p>` },

{ id: 'someter', t: 'Someter', h: `
<p>Alternativa a combatir: la escuadra «golpea» a los monstruos hasta que se rinden. Se resuelve como un combate. Si <b>pierdes</b>, tu escuadra muere y sale del juego. Si <b>ganas</b>, los monstruos pasan a tu control en una carta de control libre y recoges lo que hubiera con ellos.</p>
<p>Los sometidos <b>no pueden moverse ni actuar</b> ese turno (esa fue su acción), salvo salir de un Foso (una casilla, pudiendo unirse a una escuadra adyacente). Si no pueden salir por falta de sitio, se consideran muertos.</p>` },

{ id: 'errantes', t: 'Monstruos errantes', h: `
<p>Los monstruos errantes aparecen por tiradas de aparición y Eventos y <b>no son leales a nadie</b>. Cualquier escuadra que se coloque junto a ellos debe combatirlos, contratarlos o someterlos. Pueden quedarse sobre un Foso, pero si lo abandonan no pueden volver a detenerse en él.</p>
<p>Al moverse se separan según su velocidad. Usan sus habilidades, objetos y hechizos en combate. Cuando un jugador combate con un monstruo, el rival lanza los dados por él. Los puntos de muerte de errantes valen menos que los de enemigos.</p>
<p>Al morir un nigromante, todas sus criaturas se vuelven monstruos errantes.</p>` },

{ id: 'objetos', t: 'Objetos, hechizos, trinkets, efectos permanentes y bombas', h: `
<p><b>Objetos:</b> solo los pueden llevar criaturas con capacidad de llevar; solo los usan las que pueden «llevar/usar». Se llevan en la escuadra, y un objeto lo usa <b>una sola criatura por turno</b>. En combate se consideran usados a la vez.</p>
<p><b>Iconos de objeto:</b> «siempre usar» (siempre activo, una criatura por turno), «pagar por usar» (hay que pagar cada uso; uno encontrado en la cueva no está activo hasta pagarlo) y «descartar tras usar».</p>
<p><b>Trinkets:</b> las criaturas trinket (minúsculas o de sombra) se apilan con cualquier escuadra sin límite y sin ocupar sitio; los objetos trinket los llevan y usan todas las criaturas, sin límite.</p>
<p><b>Efectos permanentes:</b> algunas cartas, al usarse contra un enemigo, se unen a una criatura concreta de la escuadra objetivo y duran hasta que esa criatura muere, moviéndose con ella. Los monstruos errantes, Protectores y Bestias también pueden sufrirlos o causarlos. Si sometes a un monstruo que causaba un efecto, no lo sufres.</p>
<p><b>Bombas:</b> matan todo lo que diga su carta, incluida la escuadra que la detona y las amigas. Las criaturas atrapadas en un derrumbe adyacente a la explosión son inmunes.</p>
<p><b>Marcadores de turno (1 a 4):</b> sirven para llevar la cuenta de efectos que duran D4 turnos.</p>` },

{ id: 'eventos', t: 'Fase 4 · Eventos y tiradas de aparición', h: `
<p>Al terminar tus acciones, resuelves tus Eventos en el orden en que los robaste, leyendo su texto y siguiendo las instrucciones; después se retiran a la caja. Los Eventos robados durante esta fase se ignoran y se roba otra carta. Los recursos que colocan los Eventos van siempre en casillas excavadas.</p>
<p>Cuando un Evento pide contar casillas, cada una debe estar más lejos del punto de origen. Si hay que mover monstruos errantes, el jugador actual elige sus caminos (por la ruta más corta si van a un destino). Si pide una loseta, el jugador activo decide dónde, siempre adyacente a zonas exploradas y nunca sobre Fosos o Guaridas; en estos casos se ignora el texto de la carta de excavación.</p>
<p><b>Tirada de aparición normal:</b> D4 por tipo (1 Metales, 2 Gore, 3 Llama, 4 carta) y otro D4 por cantidad (o por mazo: 1 Soborno, 2 Construcción, 3 Invocación, 4 Abismo). Los Eventos que salgan se ignoran y se roba otra carta hasta tener criatura, objeto o hechizo.</p>
<p><b>Tirada de recurso:</b> D4 de tipo (con 4 se repite) y D4 de cantidad. <b>Tirada de carta:</b> D4 para elegir mazo.</p>
<p><b>Tirada de aparición de excavación:</b> igual, pero los recursos van a la carta de control de la escuadra excavadora, y las criaturas, objetos y hechizos se colocan en la casilla más lejana de la loseta nueva.</p>
<p><b>Colocación:</b> las apariciones en un Foso van sobre él. Una criatura que debe aparecer sobre una escuadra se coloca adyacente. Si cae junto a una escuadra tuya que aún no actuó, esa escuadra debe combatir, contratar o someter; si ya actuó o es de un rival, se resuelve al empezar el siguiente turno de quien corresponda. Un espacio acepta objetos y recursos sin límite.</p>` },

{ id: 'ojo', t: 'El Ojo de Sangre y los puntos de muerte', h: `
<p>El Ojo de Sangre avanza <b>una casilla por cada criatura invocada</b> y <b>una al final de cada ciclo</b>. A mitad de la pista está el icono de <b>revelación</b> (algo antes en partidas de 2-3 jugadores): al final del turno en que el Ojo lo alcanza o pasa se gira la carta del Mal Despertado. Cuando llega al icono de <b>despertar</b>, el Mal está activo. Si muere algún nigromante, los iconos se ajustan al número de jugadores vivos.</p>
<p><b>Si el Ojo llega por segunda vez al icono de revelación</b>, todos los nigromantes mueren (salvo cuando el Mal se indique distinto, como el Emperador).</p>
<p><b>Puntos de muerte:</b> las criaturas que matas se apilan junto a ti en dos montones. Matar a un enemigo vale: Grande 3, Mediana 2, Pequeña 1, Trinket 0,5. Matar a monstruos errantes (o Protectores) vale: 1, 0,5, 0,25 y 0,125. Cuando un nigromante muere, su carta cuenta como un punto de muerte más.</p>` },

{ id: 'nigro', t: 'Muerte del nigromante y habilidades de nigromante', h: `
<p>Un nigromante muere en combate o cuando su <b>Cristal Ctónico</b> es destruido (esté donde esté). Para destruirlo hay que moverse junto al cristal (o estar a alcance) y atacarlo: combates contra la forma astral del nigromante, que defiende <b>solo con sus propios atributos</b> (sin objetos, hechizos, criaturas ni habilidades). Las escuadras amigas adyacentes al cristal pueden ayudar como flanco defensivo.</p>
<p>Al morir, sus objetos caen como en cualquier combate y sus criaturas se vuelven errantes. (En reglas avanzadas de 3-4 jugadores, quien mata al nigromante puede quedarse con sus escuadras I-V.)</p>
<p><b>Habilidades «una vez por partida»</b> (se pueden usar en cualquier momento, incluso en el turno de otro si te amenaza; no valen para completar un Mal Despertado en ese mismo turno, y contra el Emperador no se pueden usar):</p>
<ul>
<li><b>Black Wizard:</b> se divide en dos magos menores (necesita carta de control libre o escuadra adyacente) que ya no se vuelven a unir; entre los dos solo hacen una acción de nigromante por turno.</li>
<li><b>The Rotten Magi:</b> teletransporta a toda su escuadra hasta 5 casillas, incluso a través de roca, aterrizando en cueva excavada y nunca sobre un Foso.</li>
<li><b>Blood Sorcerer:</b> puede llevar y usar hasta 4 objetos (permanente, no es «una vez»).</li>
<li><b>Psychomancer of Fire:</b> mata todo lo que esté a 1 casilla (amigos y enemigos, incluso nigromantes), salvo a sí mismo y su escuadra; no destruye objetos ni recursos.</li>
<li><b>Ice Dead Sorceress:</b> toma el control permanente de una escuadra enemiga a 3 casillas (no nigromantes). Puede usarla si la atacan para quedarse con el atacante.</li>
</ul>` },

{ id: 'males', t: 'Los Males Despertados', h: `
<p><b>Pozo de la Sombra Infinita.</b> Al despertar se coloca el marcador sobre el Foso. El <b>primer nigromante que entre en la casilla del Foso gana</b>, aunque haya enemigos adyacentes (no se detiene a combatir). Si el Ojo llega por segunda vez a revelación sin que nadie haya saltado, todos mueren.</p>
<p><b>Maldita Diosa (Darkest Evil Bitch).</b> Al principio de cada ciclo aparece adyacente al nigromante con <b>menos puntos de muerte de enemigos</b> (empates: D12) y combate a toda su escuadra N. No se puede flanquear; las demás escuadras del jugador se niegan a pelear. Su belleza impone a la escuadra N −3 en Esquiva, Armadura y Fuerza, y no se pueden usar objetos, hechizos ni habilidades «una vez». Quien la derrota <b>gana</b>. Si el Ojo llega por segunda vez a revelación, todos mueren.</p>
<p><b>Cabrón Negro (Evil Black Old Goat).</b> Al revelarse se coloca sobre el Foso (lo que hubiera se aparta) y no combate. Con <b>9 puntos de muerte de enemigos</b> un nigromante puede ir junto a él y arrodillarse para ganar su bendición. Al despertar, ya no importan los puntos: al inicio de cada ciclo el primer jugador tira D4 (1 norte, 2 este, 3 sur, 4 oeste) y el Cabrón avanza 3 casillas en esa dirección, destripando sin combate cualquier escuadra que quede adyacente a él (menos nigromantes) y excavando si choca con roca. Solo un nigromante adyacente puede combatirlo (su escuadra se destripa antes, sin objetos ni hechizos). Quien lo mata <b>gana</b>.</p>
<p><b>Estatua de los Ojos (solo avanzadas).</b> Al revelarse se coloca sobre el Foso. Un nigromante adyacente con <b>6 puntos de muerte</b> puede «bañarla» (gasta esos puntos) para que la estatua dispare su mirada a alcance 8 contra la primera escuadra o monstruo en la dirección elegida (ataca con Arma; no da puntos). Al despertar, ya no se puede bañar y puede combatirse con todo, incluso poderes «una vez». Tras matarla, los Ojos y 3 Gore se colocan en el Foso y <b>gana la primera escuadra que lleve los Ojos a la casilla del Cristal de su nigromante</b>. Si se mata a quien los lleva, caen en su casilla.</p>
<p><b>Emperador.</b> Al despertar el Ojo deja de avanzar. Al principio de cada ciclo, quien tenga más puntos de muerte de enemigos (empates: D12) declara un nigromante objetivo, y el Emperador avanza hacia él, hacia su escuadra N o hacia su cristal (lo más cercano). Combate cualquier escuadra o monstruo en su camino y excava si encuentra roca o derrumbes (incluso sobre Fosos o Guaridas). Solo se le puede matar en combate, sin objetos, hechizos, habilidades mentales ni poderes «una vez». Quien lo mata <b>gana</b>.</p>` },

{ id: 'avanzadas', t: 'Reglas avanzadas', h: `
<ol>
<li><b>Descartar cartas por recursos:</b> en la fase 3 y sin gastar acción, puedes descartar cartas de tu mano a la caja: Soborno da 1 Metal, Construcción 1 Gore, Invocación 1 Llama, Abismo 1 recurso a elegir. Los recursos van a la escuadra N y se pueden pasar.</li>
<li><b>Sacrificar:</b> acción solo del nigromante. Una criatura, objeto o hechizo amigo en su escuadra o junto a ella se retira del juego y el nigromante recibe su coste en recursos (solo si tiene coste). Se puede sacrificar todo lo que quieras, pero es su única acción.</li>
<li><b>Excavación de flanco:</b> las escuadras con picos adyacentes a la que excava suman su velocidad. La loseta se coloca junto a los excavadores iniciales.</li>
<li><b>Contratar a uno</b> de un grupo errante (ver Contratar).</li>
<li><b>Abandonar:</b> en tu turno puedes abandonar una criatura, una escuadra o un objeto. Una criatura abandonada gasta su movimiento alejándose y se vuelve errante; si ya no le quedaba movimiento, queda adyacente y combatiréis cuando toque. Los Protectores no se pueden abandonar.</li>
<li><b>Túneles abarrotados:</b> atravesar escuadras amigas si juntas caben en una casilla.</li>
<li><b>Partida larga:</b> el Ojo solo avanza por invocar criaturas y al final de los ciclos en que nadie invocó ninguna.</li>
<li><b>Cartas Black Diamond:</b> se pueden añadir cuando ya se conoce el juego.</li>
<li><b>Derrumbes mortales:</b> los aplastados tiran D12; con 1 mueren.</li>
</ol>` },

{ id: 'protectores', t: 'Protectores (miniexpansión)', h: `
<p>Los Protectores son criaturas que guardan <b>Templos y Santuarios</b>, que aparecen al excavar con cartas de loseta grande. Al colocar la loseta, se hacen 2-3 tiradas de aparición cuyo resultado va sobre el Foso del templo, y se roba una carta de Protector cuyo marcador se pone sobre ese Foso.</p>
<p>A diferencia de los errantes, los Protectores <b>se activan</b> por distintos motivos (según su carta) y se lanzan a atacar a quien se acerca. Pueden ser flanqueados incluso si se movieron. Si vencen, vuelven a su Foso. No siguen los Eventos de errantes. Se pueden <b>someter</b> (se vuelven criaturas normales sin su habilidad de protector; algunos tienen una habilidad al ser sometidos) pero no <b>contratar</b>, ni abandonar ni sacrificar una vez sometidos.</p>` },

{ id: 'app', t: 'Cómo funciona esta app', h: `
<p><b>Controles.</b> Toca una escuadra y luego una casilla verde para mover. Toca cartas de la escuadra para mover solo esas. Toca una carta para ver su ficha y sus botones (usar, lanzar, soltar, sacrificar…). Las cartas de tu mano se invocan desde su ficha. En el panel inferior verás las acciones disponibles y el botón de fin de turno. «Deshacer» revierte movimientos y pases hasta que ocurre otra acción.</p>
<p><b>Botones de la barra superior:</b> ☰ menú (tutorial, reglas, sonido, confirmar acciones, salir), ☷ registro de la partida (permite revisar cada acción), 👁 sombreado de la última jugada del rival, 🗺 mapa sin fichas (para ver el terreno limpio) y ⌖ encuadrar todo.</p>
<p><b>Botón ❓ (FAQ).</b> Púlsalo en la barra superior y, al elegir tu próxima acción, verás un resumen con el botón «❓ Reglas de esta acción»: abre un popup con las reglas y habilidades de cartas que se le aplican, y puedes volver y confirmar o cancelar. También aparece ese botón en la confirmación si tienes activada la opción siguiente.</p>
<p><b>Confirmar mis acciones.</b> En el menú puedes activar una confirmación antes de ejecutar cada acción (mover, atacar, invocar…). Está desactivada por defecto y se aplica a todos los jugadores humanos.</p>
<p><b>Modos.</b> Contra la <b>IA</b> (fácil, media o difícil; aprende con tus partidas), <b>en el mismo dispositivo</b> (cada asiento puede ser una persona o una IA) y <b>a distancia</b> intercambiando códigos o por conexión directa: cada jugador ve la misma partida.</p>
<p><b>2 o 3 jugadores.</b> Elige el número al crear la partida. Los asientos van en el sentido del reloj y el turno pasa al siguiente jugador vivo; siempre hay cuatro Salas del Trono (con 3 jugadores se añade un túnel y una sala hacia el asiento vacío) y la Sala 1 es la más cercana al primer jugador. Puedes atacar el Cristal de cualquier rival; cuando un nigromante muere, su gente se vuelve errante y los demás siguen hasta que quede uno. La pista del Ojo es la de 2-3 jugadores (revelación en la casilla 12 y despertar en la 23). Con varias IAs, el sombreado y la lista 📜 muestran las jugadas de todos los rivales desde tu último turno, cada uno con su color. En el modo a distancia hay dos personas y la IA restante la juega el anfitrión.</p>
<p><b>Opciones de partida:</b> reglas avanzadas, Protectores, cartas Black Diamond y partida larga.</p>
<p><b>Floating Eye (objeto móvil).</b> Pulsa «Usar» en la carta para soltarlo en una casilla a 3 pasos o menos (atraviesa escuadras, pero termina en una casilla vacía). Ocupa un marcador de escuadra, no se apila y solo lo destruye una bomba. Toca el ojo en el mapa para moverlo (3 casillas por turno) o recogerlo en una escuadra adyacente. Si queda junto a un nigromante enemigo ves la mano de su jugador (la IA también lo usa así y tiene en cuenta las criaturas de esa mano que el nigromante podría pagar e invocar). Soltar, mover o recoger solo se puede una vez por turno.</p>
<p><b>Bombas y defensa.</b> Si te atacan en combate y tu escuadra lleva una bomba (Disfigure, Shrapnel o Astral), antes de la pelea puedes detonarla (FAQ: una bomba solo se usa en el turno del rival si estás en combate). Afecta a todos los que estén en su radio, también a los tuyos.</p>
<p><b>Lich Knight.</b> Refleja contra la escuadra que los lanza cualquier hechizo u objeto enemigo: Freeze, Banishment, Corrosive Spray, Sap Strength, Black Death, Mind Control, Override Lord, Peon Mind y Chain Lightning. Al lanzar Mind Control, Override Lord o Peon Mind con un Lich Knight a tu alcance, la app te deja elegir entre objetivo automático o apuntarle a propósito (se reflejará contra ti). <b>Chain Lightning:</b> al lanzarlo puedes trazar tú los 6 espacios enlazados (el primero adyacente a tu escuadra, cada uno adyacente al anterior) tocándolos en el mapa, o dejar el camino automático; se refleja si el rayo pasa por la escuadra de un Lich Knight.</p>
<p><b>IA con autoaprendizaje.</b> La IA viene preentrenada y, tras cada partida contra ti, ajusta sus pesos y los guarda en este dispositivo. En el menú, «Entrenar jugando contra sí misma» la deja jugar 20, 40 o 100 partidas contra sí misma; al terminar la enfrenta a la versión anterior y solo adopta lo aprendido si gana con claridad. «Reiniciar aprendizaje» vuelve a la versión preentrenada.</p>
<p><b>Tutorial.</b> En el menú, «Tutorial jugable (primer turno)» te guía paso a paso por tu primer turno.</p>
<p><b>Escenario tutorial.</b> «Escenario tutorial: la primera escaramuza» te coloca a mitad de partida con dos escuadras, un monstruo errante y una escuadra enemiga, y te guía en 14 pasos por someter a un monstruo, acercarte y atacar, y elegir atributos en combate.</p>
<p><b>Escenario tutorial: cerco en la guarida.</b> Una escuadra enemiga ha entrado en tu guarida y tus dos escuadras deben <b>flanquearla</b>: moverlas juntas junto al mismo enemigo y atacar a la vez, sumando sus atributos. Son 11 pasos guiados.</p>
<p><b>Escenario tutorial: el Ojo y la bomba.</b> Te enseña a soltar el Floating Eye junto al nigromante rival para ver su mano y a detonar una Shrapnel Bomb (que también puede destruir a los tuyos y a cualquier Floating Eye en el radio).</p>
<p><b>Escenario tutorial: un Hellion contra todos.</b> Te enseña los combates encadenados: el High Hellion ataca por separado a todas las escuadras enemigas pegadas, con una pelea (y una elección de atributo) por cada una.</p>
<p><b>Escenario tutorial: asalto al Cristal.</b> Una escuadra fuerte pegada al Cristal rival lo ataca para ganar la partida: al caer el Cristal muere su nigromante.</p>
<p><b>Escenario tutorial: el Caballero Lich.</b> Te enseña a lanzar Mind Control con una escuadra Lich Knight cerca: apunta a otra escuadra para evitar el reflejo.</p>
<p><b>Escenario tutorial: Attacktite.</b> Te enseña a pelear por separado contra cada criatura de la escuadra defensora.</p>
<p><b>Escenario tutorial: Chain Lightning.</b> Trazas a mano las 6 casillas enlazadas del rayo sobre tres escuadras enemigas en fila.</p>
<p><b>Escenario tutorial: contratar y excavar.</b> Te enseña a pagar con los recursos de una escuadra para contratar a un monstruo errante y a empezar una excavación con un Caveling.</p>
<p><b>Guía de modo a distancia.</b> En el menú, «Guía: cómo jugar a distancia» explica paso a paso las dos formas de conectar.</p>
<p><b>La IA se adapta a ti.</b> En las partidas contra la IA, esta observa si atacas mucho o poco, si presionas su guarida, y ajusta su estrategia (más cauta y con más defensas contra un rival agresivo, más ofensiva contra uno pasivo). Guarda tu perfil por nombre en este dispositivo; puedes desactivarlo o borrarlo en el menú, en «IA con autoaprendizaje».</p>
<p><b>Conexión directa (partida a distancia).</b> En el modo a distancia puedes pulsar «Conexión directa» (menú de pausa o panel de espera). Quien invita crea un código de oferta, el rival lo pega y devuelve un código de respuesta; tras esto las jugadas viajan solas en tiempo real entre los dos navegadores. Solo hay que hacerlo una vez; si la red no lo permite, el intercambio manual de códigos sigue funcionando igual.</p>
<p><b>Cartas.</b> Cada ficha indica si su efecto es automático o parcial. Los bonos de atributos y las habilidades reconocidas se aplican solos; en varias habilidades que exigen elegir objetivo o atributo (por ejemplo ciertos hechizos o la Esencia Pútrida) la app elige por ti con un criterio razonable.</p>
<p><b>Invocación y recursos.</b> La app toma automáticamente los recursos de la escuadra del nigromante y de las escuadras adyacentes para pagar una invocación, lo que equivale a pasarlos antes como permite el reglamento.</p>
<p><b>Preguntas frecuentes de la FAQ oficial</b> se han aplicado donde el reglamento deja dudas. Cuando algo queda ambiguo, la app sigue el espíritu del diseño del juego.</p>` },

{ id: 'glosario', t: 'Glosario rápido', h: `
<dl class="gl">
<dt>Atributos</dt><dd>Fuerza (st), Especial (sp), Esquiva (dd), Sed de sangre (bt), Armadura (ar), Arma (wp). En el círculo de combate están en ese orden.</dd>
<dt>Binding / Atadura</dt><dd>Habilidad que modifica a cada criatura de una escuadra.</dd>
<dt>Carry / Use</dt><dd>Llevar solo / llevar y usar objetos y hechizos.</dd>
<dt>Cristal Ctónico</dt><dd>Fuente de poder del nigromante; si lo destruyen, muere.</dd>
<dt>D12 / D4</dt><dd>Dados de 12 y de 4 caras.</dd>
<dt>Foso generador</dt><dd>Casilla de aparición (Salas del Trono, Templos, Santuarios y el Foso). No se puede cubrir ni detenerse en ella.</dd>
<dt>Gore / Metales / Llama</dt><dd>Los tres recursos (rojo / amarillo / violeta).</dd>
<dt>Kill points</dt><dd>Puntos de muerte: criaturas muertas por ti.</dd>
<dt>Escuadra</dt><dd>Pila de criaturas con sus objetos y recursos, una ficha en el mapa.</dd>
<dt>Trinket</dt><dd>Criatura u objeto diminuto que no ocupa sitio.</dd>
</dl>` }
];
root.CE_RULES = R;
})(typeof window !== 'undefined' ? window : globalThis);

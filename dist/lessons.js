(() => {
  'use strict';

  const videos = {
    driver: ['aQhEE6DIfRw', 'Jason Baile · Titleist', 'Preparación con el driver'],
    longGame: ['8I5LsBHRAU0', 'Cameron McCormick · Titleist', 'Posición y extensión para el juego largo'],
    wood3: ['z5EJrMbUjMU', 'Chris Ryan', 'Madera 3 desde el fairway'],
    wood5: ['0zV19jsN-8o', 'Danny Maude', 'Contacto con las maderas de fairway'],
    fairwayTee: ['TEVjLBLYacI', 'Chris Ryan', 'Madera de fairway desde el tee'],
    longIron: ['2BQjWIiwVj8', 'Danny Maude', 'Giro y contacto con hierros largos'],
    address: ['TKId5GjBdho', 'Justin Parsons · Titleist', 'Postura y posición de la bola'],
    backswing: ['cwAJ9URTKME', 'Justin Parsons · Titleist', 'Cómo revisar la subida con un espejo'],
    impact: ['B7pX2QVku2k', 'Justin Parsons · Titleist', 'Posición de impacto y salida'],
    iron6: ['VK3alX-5Lrs', 'Alex Fortey · The Art of Simple Golf', 'Ejercicio de contacto con hierro 6'],
    iron7: ['z9zZMT22PE0', 'Joe Plecker · Titleist', 'Ritmo y presión con hierro 7'],
    iron8: ['VGZdS4NFBbQ', 'BB Sports Training', 'Contacto bola–césped con hierro 8'],
    finish: ['F09dPSisW_M', 'Jennifer Hudson · Titleist', 'Ejercicio para completar el swing'],
    stock: ['a-BJyJz67uA', 'Joanna Coe · Titleist', 'Cómo medir vuelo y dispersión'],
    chipClubs: ['7rM-pS3YpJU', 'Claire Batista', 'Chip rodado con hierro 9, PW y SW'],
    chipChoice: ['powdVtbtPk8', 'Dan Grieve', 'Elección del palo para chipear'],
    chipContact: ['8bVNxSl9UVk', 'James Sieckmann · Titleist', 'Contacto según cómo repose la bola'],
    shortRhythm: ['YmHtapMO8-Q', 'James Sieckmann · Titleist', 'Ritmo y rutina de juego corto'],
    wedgePractice: ['2uUHXf2T1PQ', 'Jason Baile y Bud Cauley · Titleist', 'Práctica de distancias parciales con wedges'],
    pitch: ['YI2joq9dBtU', 'Trillium Rose y Rob Neal · Titleist', 'Técnica de medio wedge'],
    bounce: ['2oma553pNJo', 'Titleist', 'Cómo usar la suela del wedge'],
    bunker: ['4hHgAtBDiZo', 'Joanna Coe · Titleist', 'Distancia y técnica en arena'],
    bunkerEs: ['ijpIPOm_qQI', 'Óscar Garzón · Clases de Golf Español', 'Salida de búnker en español'],
    fairbunker: ['DYnQ1-pNnYk', 'Trillium Rose · Titleist', 'Preparación y contacto en búnker de fairway'],
    rough: ['eRx3FF9BrJ0', 'Trillium Rose · Titleist', 'Juego corto según cómo repose la bola'],
    punch: ['-xnBjlH01wo', 'Todd Kolb · US Golf TV', 'Golpe bajo con hierro debajo de árboles'],
    slope: ['kL2OFrkCxHw', 'Sharon Fletcher · PGA of America', 'Ajustes de postura en pendientes'],
    puttSetup: ['0ofAp2uO8yU', 'Brad Faxon · Titleist', 'Postura y alineación del putt'],
    puttSpeed: ['PckDowDswJU', 'Brad Faxon · Titleist', 'Lectura y velocidad del putt largo']
  };

  const sourcePages={
    longGame:'https://www.titleist.com/videos/instruction/long-game-core-concepts',
    longIron:'https://www.dannymaude.com/blog/this-is-how-to-strike-your-fairway-woods-and-long-irons',
    address:'https://www.titleist.com/videos/instruction/indoor-training-ball-position',
    impact:'https://www.titleist.com/videos/instruction/indoor-training-impact',
    bunker:'https://www.titleist.com/videos/instruction/pro-bunker-technique',
    fairbunker:'https://www.titleist.com/videos/instruction/proper-setup-fairway-bunker-shot',
    rough:'https://www.titleist.com/videos/instruction/chipping-different-lies',
    punch:'https://www.pga.com/story/golf-tips-need-to-escape-the-trees-try-these-four-recovery-shots',
    slope:'https://www.pga.com/story/balance-is-key-when-hitting-from-uneven-lies',
    puttSpeed:'https://www.titleist.com/videos/instruction/long-distance-putting'
  };
  // Chapter times refer to the original lesson on YouTube.
  function ref(key, start, end, topic){
    const [id,teacher,title]=videos[key];
    return {id,teacher,title,start,end,topic,source:sourcePages[key]};
  }
  function videoUrl({id,start}){
    return 'https://www.youtube.com/watch?v='+id+'&hl=es-419&gl=CO'+(start?'&t='+start+'s':'');
  }
  const preparation=ref('address');
  const takeaway=ref('backswing');
  const strike=ref('impact');
  const balancedFinish=ref('finish',15,49,'Final hasta la pared');
  const rhythm=ref('shortRhythm');
  const wedgeDistance=ref('wedgePractice',740,804,'Práctica de distancias con wedges');
  const openFace=ref('bounce',9,48,'Cómo exponer la suela');
  const pitchContact=ref('bounce',48,undefined,'Cómo deslizar la suela');
  const woodImpact=ref('longGame');

  const lessons = {
    driver: [
      ['Bola en el talón delantero','Usa una base amplia y alinea la bola con la cara interna del talón delantero. Inclina el torso un poco hacia el lado trasero.','La cara del driver apunta al objetivo y los brazos cuelgan sin tensión.',ref('driver',14,51,'Postura, torso y brazos')],
      ['Giro amplio y en equilibrio','Deja que el pecho acompañe al palo en la salida. Completa el giro hasta donde puedas mantener el equilibrio.','Conserva espacio entre el pecho y las manos. Siente presión en el interior del pie trasero.',takeaway],
      ['Barrer la bola del tee','Busca el centro de la cara. Deja que el arco llegue a la bola elevada con un movimiento nivelado o ascendente.','Revisa la marca de la bola en la cara. En la cancha de práctica, repite el mismo tee y la misma posición para comparar.',woodImpact],
      ['Giro completo hacia el objetivo','Deja salir los brazos y termina con el pecho mirando al objetivo y el talón trasero liberado.','Mantén la postura final mientras observas el vuelo.',balancedFinish]
    ],
    m3: [
      ['Bola adelantada y lie limpio','En calle, coloca la bola un poco por delante del centro. Usa una base amplia y elige una zona con césped limpio bajo la bola.','La distancia a la bola te permite estirar los brazos con comodidad.',ref('wood3',74,148,'Colocación para madera 3')],
      ['Radio amplio, ritmo continuo','Deja que torso y brazos se muevan juntos al iniciar la subida. Haz un giro cómodo con una transición gradual.','Ensaya una subida controlada que puedas repetir sin perder la altura del cuerpo.',ref('wood3',74,148,'Preparación y movimiento con madera 3')],
      ['Contacto raso desde el suelo','Busca primero la bola y luego un roce ligero con el césped. Deja que el loft de la cara produzca la altura.','Una marca superficial cerca de la bola es una mejor señal que una chuleta profunda.',ref('wood3',148,312,'Clave para el contacto')],
      ['Extensión tras el golpe','Deja que el palo siga bajo durante los primeros instantes de salida y completa el giro de pecho.','El agarre se aleja del cuerpo tras el contacto y acabas estable sobre el pie delantero.',ref('wood3',422,undefined,'Ejercicio de contacto')]
    ],
    m5: [
      ['Base amplia con bola algo adelantada','Coloca la bola ligeramente por delante del centro. Ajusta la distancia al palo y usa un lie que permita barrer el césped.','Compara tu vuelo real con la madera 3 desde la misma superficie.',ref('wood5')],
      ['Subida fluida al ancho del arco','Gira el tronco y conserva la longitud cómoda del brazo delantero, con rodillas suaves.','La presión cambia hacia el lado trasero sin que todo el torso se desplace.',ref('wood5')],
      ['Rozar el césped','Busca un contacto nivelado o ligeramente descendente. Empieza con swings cortos si golpeas con el borde inferior de la cara.','La cabeza roza el suelo cerca de donde estaba la bola. Aumenta la amplitud cuando repitas el contacto.',ref('wood5')],
      ['Salir largo y en balance','Deja viajar las manos hacia adelante después del contacto. Termina con el pecho y las caderas orientados al objetivo.','Compara el vuelo y la dispersión de varios golpes desde calle.',ref('wood5')]
    ],
    i5: [
      ['Base estable y bola un poco adelantada','Desde césped limpio, lleva la bola algo hacia el pie delantero respecto a un hierro 7. Colócate a la distancia que pide el palo largo.','Las manos cuelgan bajo los hombros y la cara apunta a una zona amplia.',preparation],
      ['Giro libre para un hierro largo','Deja que el cuerpo ayude a mover el palo. Gira el pecho y deja que las muñecas se articulen naturalmente.','Ensaya despacio hasta notar un giro amplio sin perder el centro.',ref('longIron')],
      ['Bola primero y césped después','Busca una entrada descendente moderada con el punto bajo después de la bola. Deja que la cara genere el vuelo.','La marca de césped empieza del lado del objetivo.',ref('longIron')],
      ['Extensión sin perder la postura','Deja que el pecho continúe y el palo suba después del impacto. El pie delantero sostiene la mayor parte de la presión al final.','Si pierdes el equilibrio al insistir en más velocidad, repite con un ritmo cómodo.',balancedFinish]
    ],
    i6: [
      ['Bola apenas adelante del centro','Empieza con una base media y una flexión suave de rodillas. Revisa dónde queda la bola vista de frente.','Haz dos posturas iguales antes de cambiar la posición por el resultado de un solo golpe.',preparation],
      ['Cuerpo y palo arrancan juntos','Inicia la subida con un giro del pecho, manteniendo las manos delante del torso al principio.','La cabeza del palo no desaparece detrás del cuerpo al arrancar.',takeaway],
      ['Comprueba dónde roza el palo','Contacta primero la bola y después el césped. Empieza con velocidad moderada para sentir dónde llega el arco a su punto más bajo.','En una serie de práctica, identifica cuántas veces la primera marca queda delante de la bola.',ref('iron6',122,undefined,'Demostración con hierro 6')],
      ['Suelta el palo hacia el objetivo','Gira a través del golpe hasta que el palo termine alto si el swing es completo.','Puedes sostener el final sin levantar por completo el pie delantero.',balancedFinish]
    ],
    i7: [
      ['Bola cerca del centro','Ajusta una base media, con brazos sueltos. Alinea la cara antes de acomodar los pies.','En video frontal puedes ver la bola apenas avanzada dentro de la base.',preparation],
      ['Ritmo y cambio de apoyo','Gira y deja que la presión vuelva hacia el lado delantero al iniciar la bajada. Practica el cambio sin tratar de acelerar desde arriba.','Un ensayo lento debe sentirse como un solo movimiento.',ref('iron7',175,233,'Aplicación del ejercicio al hierro')],
      ['Razona el punto bajo','En el césped, busca que el arco descienda a la bola antes del punto de contacto con el suelo.','Practica con una línea de referencia en el suelo. El roce debería empezar del lado del objetivo.',strike],
      ['Final repetible','Gira al objetivo y conserva el equilibrio. Compara varios vuelos con la misma rutina.','Registra distancia de vuelo y dirección de salida para reconocer tu resultado habitual.',ref('stock',381,429,'Ejemplo con hierro 7')]
    ],
    i8: [
      ['Bola centrada y base cómoda','Coloca la bola cerca del centro y deja que el palo corto determine la distancia a los pies.','Inclina el torso desde la cadera y deja caer los brazos.',preparation],
      ['Subida de amplitud cómoda','Deja que hombros y brazos giren juntos. Conserva la sensación del mismo ritmo que usas con hierro 7.','En un tiro de control, ensaya una subida algo más corta.',takeaway],
      ['Contacto limpio antes del césped','Pega a la bola primero dejando que el pecho siga girando. Observa un roce ligero después.','Marca una línea y compara los puntos de contacto de varios golpes.',ref('iron8')],
      ['Control de equilibrio y dirección','Continúa el giro hasta quedar estable. Evalúa la dirección inicial y el punto de caída por separado.','Repite el golpe con una amplitud que puedas mantener en varias bolas.',balancedFinish]
    ],
    i9: [
      ['Bola al centro para la aproximación','Para el swing de aproximación, usa una base cómoda y centra la bola. En el borde del green, selecciona el escenario Chip rodado.','Decide si necesitas vuelo de aproximación o una bola que corra.',preparation],
      ['Amplitud acorde al tiro','Gira el tronco con los brazos delante del pecho en el arranque. Reduce la longitud si buscas un tiro de control.','Ensaya la misma amplitud que quieres ejecutar.',takeaway],
      ['Bola primero en césped limpio','Entrega la cara a la bola y deja que el punto bajo del swing quede después.','Fíjate en la dirección inicial y en la marca de césped.',strike],
      ['Final acorde a la amplitud','Deja que el pecho termine el giro. En un parcial, el palo puede acabar más bajo que en un swing completo.','Practica con un destino de caída concreto y comprueba la dispersión.',balancedFinish]
    ],
    pw: [
      ['Bola centrada para pitch parcial','Acerca algo los pies, con los brazos colgando y una presión cómoda en el lado delantero.','Escoge el lugar donde quieres que bote la bola.',rhythm],
      ['Subida según el vuelo elegido','Ensaya un recorrido de manos que puedas repetir. Para un parcial comienza con un giro compacto.','Usa una referencia propia para la altura de las manos y conserva el ritmo.',ref('pitch')],
      ['Roce limpio con amplitud corta','Deja que la cara contacte la bola y la suela roce el césped. En un lie limpio, evita forzar la inclinación del mango.','Evalúa el primer bote. Ajusta la amplitud en la siguiente repetición si la distancia se queda corta o larga.',ref('chipContact')],
      ['Termina el recorrido previsto','Deja que el pecho y las manos continúen después del contacto. Repite varios swings con ese final.','Compara la distancia de vuelo entre repeticiones antes de cambiar de palo.',ref('stock',283,324,'Medición del pitching wedge')]
    ],
    gw: [
      ['Define un vuelo intermedio','Usa una base algo estrecha y bola centrada para un pitch parcial. Elige el GW cuando su vuelo útil encaje con el objetivo.','Compara con el PW y el 56° usando tus mediciones.',wedgeDistance],
      ['Ensaya dos longitudes de subida','Prueba dos alturas de manos fáciles de reconocer con el mismo ritmo. Conserva cada una como referencia de práctica.','Haz varias repeticiones con la primera longitud antes de cambiar a la segunda.',ref('pitch')],
      ['Repite el contacto al cambiar amplitud','Usa un giro fluido y conserva profundidad en el arco. Busca un roce discreto tras la bola en césped limpio.','Cambia la amplitud de forma gradual y evalúa el vuelo de cada intento.',ref('chipContact')],
      ['Anota el vuelo por tipo de swing','Mantén el movimiento de pecho y brazos hasta un final compacto. Registra el vuelo de cada amplitud por separado.','Conserva la distancia que puedes repetir al elegir palo en el campo.',wedgeDistance]
    ],
    w56: [
      ['Pitch elevado con base estable','En césped limpio, empieza con bola centrada y manos cerca de una posición neutra. Si la situación permite abrir la cara, usa una apertura moderada.','Comprueba cuánto césped hay debajo de la bola y escoge un punto de caída.',openFace],
      ['Giro corto y fluido','Deja que el pecho acompañe a los brazos. Ajusta el recorrido al vuelo que necesitas.','Ensaya el roce que quieres oír y sentir en ese tipo de césped.',rhythm],
      ['Deja que la suela deslice','Usa el rebote de la suela cuando el lie lo permita. En superficie muy firme, mantén una cara más neutra y comprueba el contacto.','Un roce superficial permite que el loft haga su trabajo. Si entras en arena, selecciona el escenario Búnker cercano.',pitchContact],
      ['Continúa el giro con suavidad','Deja pasar la cabeza del palo manteniendo el ritmo. El final puede ser corto si el pitch es corto.','Mide el primer bote y dónde se detiene la bola para elegir la amplitud.',ref('pitch')]
    ],
    sw: [
      ['Prepara el golpe según la superficie','En césped usa una base cómoda y coloca la bola cerca del centro. En arena selecciona Búnker cercano para ver la técnica de salida.','La suela y el estado del lie orientan cuánto abrir la cara.',openFace],
      ['Usa una subida compacta','Para un pitch desde césped, gira pecho y brazos juntos y deja que el palo suba a una altura que puedas repetir.','Comprueba la amplitud sin acelerar al principio.',rhythm],
      ['Controla cómo entra la suela','En césped limpio, busca un contacto suave y deja que la suela roce. Si la bola está hundida, ajusta la entrada según el lie.','En la arena cercana, el objetivo es que el palo mueva arena debajo de la bola.',ref('chipContact')],
      ['Mantén el ritmo después del contacto','Completa el giro necesario para el alcance elegido. Compara el primer bote y la rodada.','Escoge el vuelo que deja margen para que la bola se detenga.',ref('pitch')]
    ],
    putter: [
      ['Cara hacia la línea de salida','Coloca la bola apenas adelante del centro. Deja los ojos sobre la línea o un poco por dentro según tu postura natural.','Alinea la cara antes de colocar los pies y usa un punto cercano como referencia.',ref('puttSetup',22,135,'Postura frontal y posición de bola')],
      ['Recorrido de subida según distancia','Deja que hombros y brazos muevan el putter a un ritmo cómodo. Usa un recorrido menor para putts cortos.','Haz dos ensayos mirando la distancia que debe recorrer la bola.',ref('puttSpeed',124,146,'Practicar el control de distancia')],
      ['Punto inicial y velocidad','Golpea con el centro de la cara orientado a la línea elegida. Mantén la vista estable en el momento del contacto.','Usa una puerta de tees en práctica para observar la dirección inicial.',ref('puttSetup',135,214,'Alineación y antebrazos')],
      ['Acaba el movimiento y lee la rodada','Mantén un final natural y observa la bola cuando el movimiento haya terminado.','Evalúa si falló la velocidad, la línea de salida o la lectura de la caída.',ref('puttSpeed',146,193,'Comparar dos intentos')]
    ]
  };

  const bunker = [
    ['Base amplia y cara abierta','En arena blanda con una bola bien apoyada, afirma los pies y abre algo la cara antes de tomar el grip. Juega la bola adelantada.','Siente presión hacia el pie delantero y ubica dónde entrará el palo en la arena.',ref('bunker',12,43,'Colocación para una salida alta')],
    ['Subida con la cara preparada','Deja que las muñecas se articulen con libertad, conservando la sensación de la cara abierta.','Ensaya la subida con un giro cómodo y apoyo estable.',ref('bunker',43,59,'Cara del palo durante la subida')],
    ['Arena antes de la bola','Golpea la arena un poco detrás de la bola y deja que la suela deslice por debajo. En arena firme ajusta la apertura y la profundidad.','En práctica, dibuja una línea: intenta entrar en ella y desplazar arena hacia el objetivo.',ref('bunker',59,92,'Ejercicio de arena')],
    ['Deja salir el palo de la arena','Continúa el giro después de entrar en la arena. Deja que los brazos y el palo avancen con una salida proporcionada.','Comprueba primero que superaste el labio y luego dónde cae la bola.',ref('bunker',92,122,'Apoyo y continuación del swing')]
  ];
  const chip = [
    ['Base estrecha y punto de caída','Acorta un poco el agarre y carga suavemente el pie delantero. Coloca la bola cerca del centro y decide dónde debe botar.','Elige un palo que permita aterrizar en terreno predecible.',ref('chipChoice',175,undefined,'Elección del palo para el chip')],
    ['Subida corta guiada por el pecho','Deja que el pecho mueva brazos y palo como una unidad. Ajusta el recorrido a la distancia de vuelo que quieres.','Un ensayo corto debe reproducir el contacto que deseas y la amplitud del golpe.',rhythm],
    ['Contacto bajo y limpio','Con césped corto, deja que la cara contacte primero la bola y la suela siga por la superficie.','Revisa dónde se apoyaba la bola. Un lie hundido puede requerir otro palo o un contacto distinto.',ref('chipContact')],
    ['Palo bajo, bola en rodadura','Termina con un recorrido corto y continuo hacia el punto de caída. Observa cuánto rueda la bola.','Compara el mismo punto de caída con hierro 9, PW o SW para elegir.',ref('chipClubs')]
  ];
  const punch = [
    ['Bola algo atrás y salida despejada','Escoge un pasillo para volver al juego. Toma el palo un poco más abajo y lleva la bola atrás respecto a tu golpe habitual.','Comprueba que el palo y el cuerpo tienen espacio para moverse.',preparation],
    ['Subida corta y controlada','Gira solo lo necesario. Ensaya a una velocidad que te permita mantener el control del arco.','Conserva la base y el equilibrio durante la subida.',takeaway],
    ['Impacto limpio y vuelo bajo','Busca bola primero y deja que el giro controle la altura. Mantén el recorrido previsto.','Observa el vuelo bajo antes de intentar alargar la distancia.',strike],
    ['Final corto hacia el pasillo','Continúa con manos bajas y giro compacto. Apunta a volver a una zona desde donde puedas jugar el siguiente golpe.','El final en equilibrio permite repetir la altura.',balancedFinish]
  ];

  function baseShot(club, scene, compatible){
    if (compatible && scene==='bunker') return {type:'Salida de arena blanda',phases:bunker,extra:ref('bunkerEs')};
    if (compatible && scene==='fringe' && club.id!=='putter') return {type:'Chip rodado',phases:chip,extra:ref('chipClubs')};
    if (compatible && scene==='tree') return {type:'Recuperación baja',phases:punch.map(phase=>[...phase.slice(0,3),ref('punch')])};
    const selected=[...lessons[club.id]];
    if (compatible && scene==='fringe' && club.id==='putter'){
      selected[0]=['Lee el borde antes del green','Usa el putter si puedes rodar por un paso firme y sin obstáculos. Escoge una línea de salida que tenga en cuenta el césped del borde.','Comprueba si hay un cambio de altura o una franja que pueda frenar la bola.',ref('puttSetup')];
      selected[2]=['Contacto centrado para cruzar el borde','Centra el impacto y regula la velocidad para cruzar el tramo más lento antes de llegar al green.','Observa si la bola sale por la línea elegida y llega al green con velocidad controlable.',ref('puttSpeed')];
      return {type:'Putt desde el borde',phases:selected};
    }
    if (compatible && scene==='tee' && ['m3','m5'].includes(club.id)){
      const tee=ref('fairwayTee',589,undefined,'Ajustes desde el tee');
      selected[0]=['Tee bajo y bola adelantada','Eleva la bola apenas por encima del césped. Ponla algo por delante del centro y alinea la cara al objetivo.','Ajusta la altura a tu contacto y al diseño de la madera.',tee];
      selected[2]=['Contacto centrado desde tee bajo','Deja pasar la cabeza con un arco raso. Busca un contacto centrado en la cara y haz un giro fluido.','Compara la marca de impacto y la salida de la bola con un tee de altura constante.',tee];
      return {type:'Madera desde el tee',phases:selected.map(phase=>[...phase.slice(0,3),tee])};
    }
    if (compatible && scene==='fairbunker'){
      const reference=ref('fairbunker');
      return {type:'Aproximación desde arena',phases:[
        ['Base firme y loft para el labio','Elige suficiente loft para superar el borde. Asienta los pies y acorta algo el agarre.','Comprueba que el borde te deja una salida practicable con '+club.name+'.',reference],
        ['Subida controlada desde una base firme','Gira con una amplitud que puedas sostener con los pies asentados.','Comprueba que la altura del torso apenas cambie durante la subida.',reference],
        ['Bola antes que arena','Desde un búnker de fairway, prioriza contactar directamente con la bola. Usa un swing controlado.','Si la bola está bien apoyada, la suela debe llegar a la bola antes de remover la arena.',reference],
        ['Giro final sin perder la base','Continúa el giro después del impacto y observa si la bola supera el labio por el pasillo elegido.','Repite con menor amplitud si acabas inestable.',reference]
      ]};
    }
    if(compatible&&scene==='tee'&&['Hierros','Wedges'].includes(club.group)){
      selected[0]=['Tee bajo con '+club.name,'Eleva la bola apenas sobre la hierba. Conserva la postura de aproximación y ajusta los pies a la línea elegida.','Observa desde el frente que la bola quede en tu posición habitual para este palo.',preparation];
      selected[2]=['Centro de la cara desde el tee','Deja que el palo llegue con un descenso suave y contacta la bola elevada en el centro de la cara.','Usa la misma altura de tee al comparar la salida de varias bolas.',strike];
    }
    return {
      type:club.id==='putter'?'Putt de control':club.group==='Wedges'?'Pitch parcial':club.id==='driver'?'Driver desde el tee':club.group==='Maderas'?'Madera desde el fairway':'Aproximación con hierro',
      phases:selected,
      extra:undefined
    };
  }


  const swingPhases=['Preparación','Subida','Bajada','Impacto','Terminación'];
  const phaseTerms=['Stance y setup','Backswing','Downswing','Contacto','Follow-through'];
  const gripNotes={
    driver:'Apoya el mango en los dedos con presión ligera; alinea la cara antes de completar el agarre.',
    m3:'Toma el grip con presión suave. Si necesitas control, baja un poco las manos sobre el mango.',
    m5:'Sujeta el palo con las manos relajadas y deja que los brazos cuelguen.',
    i5:'Usa un agarre neutro y deja los brazos extendidos con naturalidad.',
    i6:'Acomoda ambas manos como una unidad y mantén presión moderada.',
    i7:'Presenta la cara al objetivo y cierra las manos alrededor del mango sin apretar.',
    i8:'Agarra con los dedos y deja el mango a una distancia natural del cuerpo.',
    i9:'Para control, puedes tomar el grip un poco más abajo sin encorvar los hombros.',
    pw:'Para un pitch corto, baja un poco las manos y deja las muñecas disponibles para moverse.',
    gw:'Prueba el mismo agarre para comparar tus dos amplitudes de swing.',
    w56:'Si abres la cara, ajusta la cara primero y toma el grip después.',
    sw:'Afirma la orientación de la cara antes de tomar el grip, sobre todo si lo abres en arena.',
    putter:'Usa un agarre cómodo y repetible que mantenga ambas manos conectadas al mango.'
  };
  const transition=[
    ['driver','Inicia desde el apoyo delantero','Deja que la presión empiece a volver al pie delantero mientras las manos bajan. Conserva la inclinación necesaria para un golpe con bola elevada.','Busca continuidad entre giro y brazos; evita lanzar las manos desde lo alto.'],
    ['m3','Bajada progresiva para rozar el césped','Cambia el apoyo hacia el lado delantero y deja que los brazos bajen con el pecho en movimiento.','Mantén espacio para el palo y una entrada poco profunda.'],
    ['m5','Deja caer los brazos con el giro','Vuelve al lado delantero con suavidad. Deja que brazos y torso aceleren juntos.','El ritmo debe permitir que el palo llegue cerca del suelo sin levantar el pecho de golpe.'],
    ['i5','Coordina el apoyo y la bajada','Inicia el retorno con el apoyo delantero y deja que el palo baje frente al cuerpo al girar.','Evita forzar velocidad si desordena la secuencia.'],
    ['i6','Gira mientras bajan las manos','Lleva la presión hacia el pie delantero e inicia el giro de caderas. Los brazos acompañan el movimiento.','En cámara lenta, observa que el pecho y las manos sigan moviéndose hasta el contacto.'],
    ['i7','Apoyo delantero antes del contacto','Deja que las manos bajen al tiempo que el apoyo avanza. Conserva la altura aproximada del torso.','Compara la pantalla entre subida y bajada, y revisa si desaparece la flexión antes de tiempo.'],
    ['i8','Mantén la amplitud elegida','Inicia con un cambio de apoyo moderado y gira hacia el objetivo. Deja que las manos mantengan su ritmo.','Con una subida corta, busca una bajada igual de controlada.'],
    ['i9','Bajada compacta con pecho activo','Deja que el pecho siga girando mientras el palo vuelve a la bola.','Observa que las manos bajen delante del cuerpo sin un tirón.'],
    ['pw','Baja con el tamaño del pitch','Con apoyo estable, gira hacia el objetivo a un ritmo proporcional a la amplitud que ensayaste.','Compara el movimiento de pecho y manos con el del ensayo.'],
    ['gw','Conserva el ritmo del parcial','Vuelve a la bola con el mismo ritmo del ensayo y deja que los brazos acompañen el giro.','Usa la amplitud para variar el vuelo; mantén una bajada repetible.'],
    ['w56','Prepara la suela para el contacto','Lleva el palo hacia la bola con un giro fluido y una inclinación de mango compatible con el lie.','Comprueba que el recorrido deja pasar la suela cerca del suelo.'],
    ['sw','Baja con apoyo estable','En césped, deja que el giro lleve el wedge a la bola; en arena, conserva la intención de entrar detrás de ella.','Distingue el punto de entrada que corresponde al escenario.'],
    ['putter','Regreso del putter hacia la bola','Mueve hombros y brazos juntos, con piernas estables y velocidad acorde a la distancia.','Observa que la longitud del recorrido sea coherente con el putt que quieres jugar.']
  ];
  const transitionByClub=Object.fromEntries(transition.map(([club,...phase])=>[club,phase]));

  const scenarioSetups={
    tee:{
      terrain:'Bola levantada sobre un tee.',
      posture:'Tee bajo para que puedas repetir un contacto centrado.',
      grip:null,
      alignment:'Escoge una zona amplia de salida. Apunta la cara del palo antes de colocar los pies.',
      contact:'Haz pasar la cara por la bola elevada. Si usas hierro, conserva un contacto descendente suave.'
    },
    fairway:{
      terrain:'Bola sobre césped corto y con espacio para la suela del palo.',
      posture:null,grip:null,
      alignment:'Apunta la cara al objetivo y coloca los pies en una línea aproximadamente paralela.',
      contact:'Busca bola primero y un roce de césped después.'
    },
    rough:{
      terrain:'Césped alto. Comprueba si la bola está hundida o sostenida por la hierba.',
      posture:'Asegura la base y deja las rodillas flexibles.',
      grip:'Acorta un poco el agarre si necesitas controlar la cabeza del palo.',
      alignment:'Elige una línea despejada. Si la bola está hundida, usa loft suficiente para volver a la calle.',
      contact:'Con la bola hundida, prioriza el contacto y la salida. Si está alta sobre la hierba, evita pasar el palo por debajo.'
    },
    fringe:{
      terrain:'Transición entre césped corto y green. Decide dónde quieres que bote la bola.',
      posture:'Acerca los pies y haz un movimiento compacto.',
      grip:'Acorta ligeramente el agarre para controlar el recorrido.',
      alignment:'Escoge un punto de caída cerca del comienzo del green y alinea la cara con él.',
      contact:'En el chip, toca primero la bola y deja que empiece a rodar tras un vuelo corto.'
    },
    bunker:{
      terrain:'Búnker cercano con bola bien apoyada en arena blanda.',
      posture:'Asienta los pies. La base amplia y ligeramente abierta ayuda a mantener el equilibrio.',
      grip:'Abre un poco la cara antes de agarrar. Ajusta la apertura si la arena está firme.',
      alignment:'Orienta la cara hacia la salida prevista. Asegúrate de que el vuelo pueda superar el borde.',
      contact:'En arena blanda, entra un poco detrás de la bola y deja que la suela deslice por debajo.'
    },
    fairbunker:{
      terrain:'Búnker de calle. La altura del borde decide qué palo usar.',
      posture:'Asienta los pies y mantén la altura del cuerpo. Si el borde es alto, prioriza volver al fairway.',
      grip:'Toma el mango un poco más abajo para compensar lo que se hunden los pies.',
      alignment:'Apunta por donde el labio deje una salida despejada.',
      contact:'Si la bola está bien apoyada y el borde lo permite, busca bola primero con un swing controlado.'
    },
    up:{
      terrain:'El objetivo queda cuesta arriba. El pie trasero queda más bajo.',
      posture:'Acompaña la pendiente con los hombros y coloca la bola hacia el pie alto.',
      grip:null,alignment:'Escoge margen de vuelo. La pendiente añade loft y la bola puede salir más alta.',
      contact:'Haz que el palo siga la subida. Si te falta distancia, considera un palo con menos loft.'
    },
    down:{
      terrain:'El objetivo queda cuesta abajo. El pie delantero queda más bajo.',
      posture:'Acompaña la pendiente con los hombros y coloca la bola algo atrás.',
      grip:null,alignment:'Escoge un punto de caída amplio y cuenta con una salida más baja.',
      contact:'Deja que el palo siga la bajada. Si necesitas altura, elige un palo con más loft.'
    },
    above:{
      terrain:'Pendiente transversal. La bola queda más alta que los pies.',
      posture:'Acércate lo necesario sin encogerte. Flexiona las rodillas ligeramente hacia la ladera.',
      grip:'Toma el mango más abajo para compensar que la bola está más cerca.',
      alignment:'Observa la tendencia de tu vuelo. Para un diestro puede curvar a la izquierda, y para un zurdo, a la derecha.',
      contact:'Gira con amplitud controlada y comprueba la altura del arco antes de golpear.'
    },
    below:{
      terrain:'Pendiente transversal. La bola queda más baja que los pies.',
      posture:'Amplía la base y baja con rodillas y caderas para alcanzar la bola con equilibrio.',
      grip:'Sujeta el mango con normalidad. Ajusta primero la altura del cuerpo.',
      alignment:'Observa la tendencia del vuelo. Para un diestro puede curvar a la derecha, y para un zurdo, a la izquierda.',
      contact:'Mantén la flexión durante el golpe y deja que el giro termine de forma equilibrada.'
    },
    tree:{
      terrain:'Hay ramas en la línea de vuelo. Busca una salida despejada hacia la calle.',
      posture:'Usa una base compacta con la bola algo atrasada.',
      grip:'Acorta el agarre para controlar el recorrido.',
      alignment:'Alinea la cara hacia el pasillo despejado que elegiste.',
      contact:'Bola primero, recorrido corto y salida baja. Prioriza dejar un siguiente golpe jugable.'
    },
    green:{
      terrain:'Césped de green. Lee la pendiente y estima la velocidad.',
      posture:'Inclínate desde la cadera y deja los ojos sobre la línea o ligeramente por dentro.',
      grip:null,
      alignment:'Orienta la cara del putter a la línea de salida antes de acomodar los pies.',
      contact:'Busca el centro de la cara y ajusta el recorrido al ritmo que requiere el putt.'
    }
  };

  function courseSetup(club,scene){
    const setup={...scenarioSetups[scene]};
    if(scene==='tee'&&club.id==='driver'){
      setup.posture='Usa base amplia, bola frente al talón delantero y hombro trasero ligeramente más bajo.';
      setup.contact='Busca el centro de la cara con un arco nivelado o ligeramente ascendente.';
    }else if(scene==='tee'){
      setup.posture=club.stance+' Usa un tee bajo para repetir la altura del contacto.';
    }
    if(club.id!=='driver'&&club.group==='Maderas'&&(scene==='tee'||scene==='fairway')){
      if(scene==='fairway')setup.posture='Coloca la bola un poco por delante del centro y conserva una base amplia y estable.';
      setup.contact=scene==='tee'?'Usa tee bajo y busca un contacto centrado con un arco poco profundo.':'Barre el césped con una entrada poco profunda. Escoge una bola que esté bien apoyada.';
    }else if(scene==='fringe'&&club.id==='putter'){
      setup.terrain='Paso firme y despejado entre la bola y el green.';
      setup.posture='Usa una base compacta y conserva las piernas estables.';
      setup.grip=null;
      setup.alignment='Alinea la cara con la línea de salida y ten en cuenta cuánto frena la bola al pasar el borde.';
      setup.contact='Haz rodar la bola con un movimiento del putter que cubra el tramo de césped más largo.';
    }else if(scene==='fairway'&&club.group==='Wedges'){
      setup.posture=club.stance;
      setup.contact='En un pitch parcial busca contacto limpio y deja que la suela roce el césped. Ajusta el vuelo con la amplitud.';
    }
    return {...setup,grip:setup.grip??gripNotes[club.id],posture:setup.posture??club.stance};
  }

  function forShot(club,scene,compatible){
    const typical=club.id==='driver'?'tee':club.id==='putter'?'green':'fairway';
    const setup=courseSetup(club,compatible?scene:typical);
    const lesson=baseShot(club,scene,compatible);
    const wood=club.id==='m3'?ref('wood3',148,312,'Bajada y contacto con madera 3'):club.id==='m5'?ref('wood5'):null;
    let third=[...transitionByClub[club.id],wood??(club.id==='putter'?ref('puttSpeed',124,146):club.group==='Wedges'?ref('pitch'):strike)];
    if(compatible&&scene==='bunker')third=['Entrada hacia la arena','Mantén apoyo estable hacia el pie delantero y deja que el palo baje detrás de la bola sin frenar el giro.','Identifica el punto de entrada antes de ejecutar y compáralo a cámara lenta.',ref('bunker',59,92,'Ejercicio de arena')];
    if(compatible&&scene==='fringe'&&club.id!=='putter')third=['Volver con un recorrido corto','Conserva un apoyo ligeramente delantero y acompaña el palo con pecho y brazos.','Mira si el recorrido se mantiene corto y continuo hasta la bola.',rhythm];
    if(compatible&&scene==='fringe'&&club.id==='putter')third=['Acompaña la rodada desde el borde','Mantén las piernas estables mientras hombros y brazos llevan el putter a la bola.','Ajusta el recorrido para pasar el tramo de césped que frena más.',ref('puttSpeed')];
    if(compatible&&scene==='fairbunker')third=['Conserva la altura al bajar','Deja que los brazos vuelvan a la bola con un giro controlado. Mantén la altura de la postura para evitar tocar arena antes.','Ubica la entrada de la suela respecto de la bola.',ref('fairbunker')];
    if(compatible&&scene==='tree')third=['Vuelve sin aumentar la amplitud','Mantén la base estable y usa un giro corto que conserve el vuelo bajo.','Comprueba que puedes hacer el mismo recorrido en una repetición de práctica.',ref('punch')];
    if(compatible&&scene==='tee'&&club.group==='Maderas'&&club.id!=='driver')third=['Baja de forma fluida hacia el tee','Con el tee bajo, regresa a la bola con un ritmo continuo y un arco raso.','Comprueba si la bola sale del centro de la cara.',ref('fairwayTee',589)];
    if(compatible&&scene==='tee'&&club.group==='Wedges')third=['Conserva la altura en la bajada','Gira hacia el objetivo y deja que el wedge llegue a la bola elevada con un descenso suave.','Mantén el ritmo del swing que elegiste al preparar el golpe.',strike];
    let [first,second,impactPhase,last]=lesson.phases;
    if(compatible&&['up','down'].includes(scene)){
      const up=scene==='up', reference=ref('slope');
      const foot=up?'trasero':'delantero', ball=up?'adelantada':'atrasada';
      const direction=up?'subida':'bajada';
      first=['Hombros en paralelo al terreno',
        'Busca algo más de apoyo sobre el pie '+foot+', el que queda más bajo. Coloca la bola algo '+ball+' y alinea los hombros con la pendiente.',
        'Comprueba que el tronco y las rodillas se acomodan al terreno y puedes mantener el equilibrio.',reference];
      second=['Subida de amplitud controlada','Gira con una amplitud que puedas repetir sin perder estabilidad. Conserva la inclinación de partida.','Observa si mantienes los pies firmes durante la subida.',reference];
      third=['Bajada que sigue la ladera','Deja que el palo vuelva con ritmo suave y recorra la '+direction+' del terreno. Mantén la inclinación que preparaste.','Comprueba con un swing de ensayo dónde roza el palo el césped.',reference];
      impactPhase=['Contacto que acompaña la pendiente',up?'Busca contactar la bola y deja que el palo suba con el terreno. La bola puede salir más alta.':'Busca contactar la bola y deja que el palo siga la ladera. La bola puede salir más baja.', 'Ubica el roce después de la bola al ensayar y ajusta según el terreno.',reference];
      last=['Final estable en la ladera','Completa un giro cómodo y acorta el final si la inclinación dificulta mantener la postura.','Sostén el equilibrio al terminar.',reference];
    }
    const special=compatible&&['rough','above','below'].includes(scene);
    if(special){
      const rough=scene==='rough',clinic=rough?ref('rough'):ref('slope');
      first=[rough?'Comprueba cómo reposa la bola':'Adapta la altura del cuerpo',setup.posture,'Localiza dónde está la bola respecto al suelo y confirma que mantienes el equilibrio.',clinic];
      second=[rough?'Subida compacta':'Giro con una base estable','Gira con una amplitud que te permita conservar la postura.', 'Ensaya la altura del arco antes de golpear.',clinic];
      third=[rough?'Deja bajar el palo con el giro':'Mantén la altura que preparaste',rough?'Si la bola está hundida, inicia un descenso decidido y mantén el giro.':'Mantén la flexión elegida mientras el cuerpo y los brazos vuelven a la bola.', 'Comprueba el punto de roce en una zona equivalente al ensayar.',clinic];
      impactPhase=[rough?'Contacto según el lie':'Contacto en la ladera',setup.contact,'Comprueba en cámara lenta qué parte del terreno toca primero la suela.',clinic];
      last=['Termina en equilibrio','Completa un giro cómodo y observa la salida de la bola.', 'Si el final te desequilibra, repite con menos amplitud.',clinic];
    }
    const type=special?(scene==='rough'?'Salida del rough':'Golpe en ladera transversal'):
      compatible&&['up','down'].includes(scene)?'Golpe en pendiente':
      compatible&&scene==='tee'&&club.group==='Hierros'?'Hierro desde el tee':
      compatible&&scene==='tee'&&club.group==='Wedges'?'Wedge desde el tee':lesson.type;
    const phases=[first,second,third,impactPhase,last];
    if(compatible&&scene==='fringe'&&club.id!=='putter'){
      const loft=club.id==='i9'?'Con el hierro 9, prueba una caída cercana y deja más espacio para la rodada.':
        ['pw','gw'].includes(club.id)?'Con '+club.name+', comprueba cuánto rueda tras el primer bote y ajusta el punto de caída.':
        'Con '+club.name+', espera una salida más alta y, en condiciones similares, menos rodada. Ensaya primero el punto de caída.';
      phases[0]=[first[0],first[1],loft,first[3]];
    }
    return {...lesson,type,phases,setup};
  }

  globalThis.SwingLessons={forShot,swingPhases,phaseTerms,videoUrl};
})();

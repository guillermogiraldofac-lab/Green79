/* Green79 · Animaciones técnicas del swing (SwingAnim).
 * Figura esquemática en 3D simple proyectada a dos cámaras (de frente y desde la línea de juego),
 * con poses clave por palo y por escenario. Sin dependencias: SVG en línea y requestAnimationFrame.
 * Codificación de color (manual de marca, sección 6): lima = cabeza del palo y su trayectoria,
 * agua = referencias, arcilla = error común, arena = terreno, esmeralda = cuerpo, ink = articulaciones.
 */
(() => {
  'use strict';

  /* ---------- Vectores ---------- */
  const DEG=Math.PI/180;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const len=a=>Math.hypot(a[0],a[1],a[2]);
  const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
  const lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function rot(v,k,ang){
    const c=Math.cos(ang),s=Math.sin(ang);
    return add(add(mul(v,c),mul(cross(k,v),s)),mul(k,dot(k,v)*(1-c)));
  }
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];

  /* ---------- Cuerpo: adulto de 1,75 m (cabeza ≈ 1/7,5 de la altura) ---------- */
  const BODY={thigh:.43,shin:.42,ankle:.075,hipHalf:.095,torso:.50,shoulderHalf:.19,upper:.29,fore:.31,headRx:.094,headRy:.117,neck:.10,foot:.26};
  const ARM=BODY.upper+BODY.fore;
  const PROTRACT=.06;
  // Alcance hombro–mango con el brazo casi recto (brazo de la figura 3D más la mano hasta el mango).
  const REACH=.575, SH_TILT=8;
  // Con los hombros adelantados la distancia entre las articulaciones se acorta vista de frente.
  const SH_HALF=.16, TRAIL_X=.015, TRAIL_FWD=.035; // el hombro trasero baja y se adelanta para llegar al mango
  const BALL_R=.0214;

  /* ---------- Palos (longitud estándar en pulgadas → m, lie típico) ---------- */
  const inch=x=>x*.0254;
  const CLUBS={
    driver:{name:'Driver',kind:'driver',L:inch(45.5),lie:58,ball:.88,head:[.118,.060]},
    m3:{name:'Madera 3',kind:'wood',L:inch(43),lie:57,ball:.69,head:[.100,.042]},
    m5:{name:'Madera 5',kind:'wood',L:inch(42),lie:58,ball:.63,head:[.096,.040]},
    i5:{name:'Hierro 5',kind:'iron',n:5,L:inch(38),lie:61,ball:.64,head:[.078,.046]},
    i6:{name:'Hierro 6',kind:'iron',n:6,L:inch(37.5),lie:61.5,ball:.61,head:[.078,.047]},
    i7:{name:'Hierro 7',kind:'iron',n:7,L:inch(37),lie:62.5,ball:.58,head:[.077,.048]},
    i8:{name:'Hierro 8',kind:'iron',n:8,L:inch(36.5),lie:63,ball:.55,head:[.077,.049]},
    i9:{name:'Hierro 9',kind:'iron',n:9,L:inch(36),lie:63.5,ball:.53,head:[.076,.050]},
    pw:{name:'Pitch (PW)',kind:'wedge',L:inch(35.75),lie:64,ball:.51,head:[.076,.052]},
    gw:{name:'Gap wedge',kind:'wedge',L:inch(35.5),lie:64,ball:.50,head:[.076,.053]},
    w56:{name:'Wedge 56°',kind:'wedge',L:inch(35.25),lie:64,ball:.50,head:[.076,.055]},
    sw:{name:'Sand wedge',kind:'wedge',L:inch(35.25),lie:64,ball:.52,head:[.076,.055]},
    putter:{name:'Putter',kind:'putter',L:inch(34),lie:70,ball:.57,head:[.105,.028]}
  };
  const SCENES={
    tee:'Salida (tee)',fairway:'Fairway',rough:'Rough',fringe:'Borde del green',bunker:'Búnker de green',
    fairbunker:'Búnker de calle',up:'Pendiente en subida',down:'Pendiente en bajada',above:'Bola por encima de los pies',
    below:'Bola por debajo de los pies',tree:'Debajo de árboles',green:'Green'
  };
  // Posición de bola por escenario: mismas fracciones que SwingGraphics (0,5 = centro de la base, 1 = pie delantero).
  const SCENE_BALL={bunker:.70,fairbunker:.51,up:.68,down:.40,above:.43,below:.62,rough:.47,tree:.39,fringe:.50};
  const PHASES=['Preparación','Subida','Parte alta','Impacto','Terminación'];
  const SLOPE=10*DEG, CROSS=.24;

  /* ---------- Estilos de golpe: poses clave ----------
   * px: desplazamiento lateral de la pelvis (m, + hacia el objetivo) · dy/dz: altura/profundidad de pelvis
   * hip/turn: giro de caderas y de hombros (°, + hacia atrás) · bendD/sideD: cambio de inclinación del tronco
   * alpha: ángulo de las manos en su plano · beta: ángulo del palo en el plano del palo ('auto' = cabeza en la bola)
   * rf: radio de las manos · th/lh: talón trasero/delantero levantado (0–1)
   */
  const STYLES={
    full:{name:'Swing completo',keys:[
      {},
      {px:-.015,hip:16,turn:46,alpha:80,beta:170,rf:.99,sideD:2,ext:.995},
      {px:-.025,hip:45,turn:92,alpha:124,beta:262,rf:.95,sideD:3,ext:.995},
      {px:.05,hip:-14,turn:32,alpha:74,beta:150,rf:.98,sideD:6,dy:-.012,ext:.995},
      {px:.075,hip:-42,turn:-22,alpha:-5,beta:'auto',rf:'auto',sideD:12,th:.25,dy:.025,bendD:7},
      {px:.10,hip:-66,turn:-70,alpha:-80,beta:-172,rf:1,sideD:8,th:.7,bendD:-12},
      {px:.12,hip:-90,turn:-108,alpha:-150,beta:-292,rf:.86,sideD:-2,th:1,bendD:-32,dy:.04}
    ],phase:[0,1,2,4,6]},
    pitch:{name:'Pitch parcial',keys:[
      {},
      {hip:8,turn:28,alpha:44,beta:96,rf:1},
      {hip:22,turn:56,alpha:90,beta:186,rf:.97,sideD:1},
      {px:.015,hip:0,turn:22,alpha:46,beta:100,rf:1},
      {px:.03,hip:-30,turn:-14,alpha:-6,beta:'auto',rf:'auto',sideD:6,dy:.015,bendD:5},
      {px:.04,hip:-46,turn:-46,alpha:-56,beta:-104,rf:1,th:.2,bendD:-4},
      {px:.05,hip:-62,turn:-72,alpha:-92,beta:-182,rf:.96,th:.4,bendD:-12,dy:.01}
    ],phase:[0,1,2,4,6]},
    chip:{name:'Chip rodado',keys:[
      {},
      {turn:9,hip:2,alpha:12,beta:15},
      {turn:19,hip:4,alpha:25,beta:33},
      {turn:8,hip:1,alpha:11,beta:13},
      {turn:-6,hip:-8,alpha:-5,beta:'auto',rf:'auto'},
      {turn:-15,hip:-12,alpha:-18,beta:-21},
      {turn:-24,hip:-15,alpha:-29,beta:-33}
    ],phase:[0,1,2,4,6]},
    putt:{name:'Putt',keys:[
      {},
      {turn:3,alpha:5,beta:'lock'},
      {turn:6,alpha:10,beta:'lock'},
      {turn:3,alpha:5,beta:'lock'},
      {turn:0,alpha:0,beta:'lock'},
      {turn:-4,alpha:-7,beta:'lock'},
      {turn:-7,alpha:-12,beta:'lock'}
    ],phase:[0,1,2,4,6]},
    bunker:{name:'Salida de búnker',keys:[
      {},
      {hip:12,turn:40,alpha:60,beta:150},
      {hip:30,turn:76,alpha:118,beta:238,rf:.93,sideD:1},
      {px:.015,hip:-6,turn:26,alpha:60,beta:140,rf:.99},
      {px:.03,hip:-32,turn:-16,alpha:-3,beta:'auto',rf:'auto',sideD:2,bendD:9},
      {px:.04,hip:-56,turn:-60,alpha:-76,beta:-162,rf:1,th:.3,bendD:-6},
      {px:.05,hip:-76,turn:-92,alpha:-126,beta:-236,rf:.9,th:.7,bendD:-16,dy:.015}
    ],phase:[0,1,2,4,6]},
    punch:{name:'Golpe bajo de recuperación',keys:[
      {},
      {hip:12,turn:38,alpha:54,beta:128},
      {hip:30,turn:70,alpha:106,beta:204,rf:.96,sideD:1},
      {px:.03,hip:-6,turn:26,alpha:56,beta:120},
      {px:.035,hip:-34,turn:-12,alpha:-7,beta:'auto',rf:'auto',sideD:1,bendD:8},
      {px:.07,hip:-46,turn:-44,alpha:-48,beta:-72,rf:1,th:.3},
      {px:.08,hip:-56,turn:-60,alpha:-68,beta:-104,rf:.98,th:.45,bendD:-8}
    ],phase:[0,1,2,4,6]}
  };
  const PARAMS=['px','dy','dz','hip','bendD','sideD','turn','alpha','rf','beta','th','lh','gx','gy','gz','ext'];
  const DEFAULTS={px:0,dy:0,dz:0,hip:0,bendD:0,sideD:0,turn:0,alpha:0,rf:1,beta:0,th:0,lh:0,gx:0,gy:0,gz:0,ext:0};

  /* ---------- Contenido pedagógico (una idea + un control por fase) ---------- */
  function side(left,word){
    if(!left)return word;
    return word==='izquierda'?'derecha':word==='derecha'?'izquierda':word;
  }
  function textsFor(setup){
    const {style,club,scene,left}=setup, kind=club.kind;
    const T=[];
    if(style==='full'){
      const prep=kind==='driver'?['Bola frente al talón delantero y base amplia.','Hombro trasero un poco más bajo que el delantero.']:
        kind==='wood'?['Bola un poco por delante del centro y base amplia.','Brazos estirados con comodidad, sin alcanzar la bola.']:
        club.n<=6?['Bola apenas por delante del centro.','Manos sobre el muslo delantero y brazos colgando bajo los hombros.']:
        ['Bola cerca del centro de tu base.','Manos sobre el muslo delantero y brazos colgando bajo los hombros.'];
      T.push(prep);
      T.push(['Pecho, brazos y palo arrancan juntos.','Con el brazo delantero paralelo al suelo, el palo apunta al cielo y forma una L.']);
      T.push(kind==='driver'||kind==='wood'?['Giro completo de hombros, con la cadera estable.','Palo cerca de paralelo al suelo y apuntando al objetivo.']:
        ['Espalda hacia el objetivo y brazo delantero firme.','El palo no pasa de paralelo al suelo.']);
      T.push(kind==='driver'?['Barre la bola del tee con un arco nivelado o ascendente.','Cabeza detrás de la bola y manos a la altura de ella.']:
        kind==='wood'?['Barre el césped con una entrada poco profunda.','Manos a la altura de la bola o apenas delante.']:
        ['Bola primero y césped después.','Manos por delante de la bola y más apoyo en el pie delantero.']);
      T.push(['Gira hasta que el pecho mire al objetivo.','Peso en el pie delantero y talón trasero levantado; sostén el final.']);
    }else if(style==='pitch'){
      T.push(['Base algo estrecha y bola cerca del centro.','Algo más de apoyo en el pie delantero.'],
        ['Pecho y brazos giran juntos.','Las muñecas se articulan sin prisa.'],
        ['La amplitud de la subida decide la distancia.','Brazo delantero cerca de paralelo al suelo (las 9 del reloj).'],
        ['Contacta la bola y deja que la suela roce el césped.','Manos apenas por delante de la bola.'],
        ['Termina con la misma amplitud que la subida.','Pecho mirando al objetivo y manos a la altura del pecho.']);
    }else if(style==='chip'){
      T.push(['Base estrecha, bola al centro y peso delante.','Mango inclinado hacia el objetivo.'],
        ['Pecho y brazos mueven el palo como una unidad.','Muñecas casi quietas.'],
        ['Subida corta, del tamaño del vuelo que buscas.','Las manos no pasan de la rodilla trasera.'],
        ['Bola primero; la suela sigue por la superficie.','Manos por delante de la cabeza del palo.'],
        ['Final corto y bajo hacia el punto de caída.','La cabeza del palo no adelanta a las manos.']);
    }else if(style==='putt'){
      T.push([scene==='fringe'?'Bola apenas adelante del centro; lee el borde antes del green.':'Ojos sobre la línea o un poco por dentro.','Bola apenas adelante del centro y brazos colgando.'],
        ['Hombros y brazos mueven el putter como un péndulo.','Muñecas quietas: el triángulo de brazos no cambia.'],
        ['La longitud de la subida regula la velocidad.','Subida y final de longitud parecida.'],
        ['Centro de la cara hacia la línea de salida.','Cabeza y piernas quietas en el contacto.'],
        ['Acompaña la bola con un final natural.','Mira abajo un instante después del golpe.']);
    }else if(style==='bunker'){
      T.push(['Base amplia y abierta, cara abierta y bola adelantada.','Pies asentados en la arena, más apoyo delante.'],
        ['Las muñecas se articulan con libertad.','Conserva la cara abierta durante la subida.'],
        ['Subida amplia: la arena frena el palo.','Más amplitud que en un pitch de la misma distancia.'],
        ['Arena antes que bola: la suela desliza por debajo.','El palo entra un poco detrás de la bola.'],
        ['Sigue el giro y saca el palo de la arena.','Final completo, sin frenar en la arena.']);
    }else if(style==='punch'){
      T.push(['Bola algo atrás y agarre un poco más abajo.','Manos por delante de la bola.'],
        ['Subida corta y controlada.','Base quieta mientras giran pecho y brazos.'],
        ['Tres cuartos de swing como máximo.','Manos a la altura del hombro trasero.'],
        ['Bola primero con las manos delante: vuelo bajo.','Mango inclinado hacia el objetivo.'],
        ['Final corto y bajo, por debajo de las ramas.','Las manos terminan a la altura del pecho.']);
    }
    // Ajustes por escenario
    const s=scene;
    if(s==='tee'&&kind!=='driver'&&style==='full')T[0]=[T[0][0].replace('.',' sobre un tee bajo.'),'La bola apenas sobresale de la hierba.'];
    if(s==='fairbunker'&&style==='full'){
      T[0]=['Pies asentados, agarre más abajo y bola cerca del centro.','Mantén la altura del cuerpo.'];
      T[2]=['Tres cuartos de swing para conservar la base.','La cadera no se desplaza hacia atrás.'];
      T[3]=['Bola antes que arena.','La altura del cuerpo no baja en la bajada.'];
    }
    if(s==='up'||s==='down'){
      const up=s==='up';
      T[0]=[up?'Hombros paralelos a la pendiente y bola hacia el pie alto.':'Hombros paralelos a la pendiente y bola algo atrás.',
        up?'Más apoyo en el pie trasero, el que queda más bajo.':'Más apoyo en el pie delantero, el que queda más bajo.'];
      T[2]=['Amplitud controlada para no perder el equilibrio.','Tres cuartos de swing y pies firmes.'];
      T[3]=[up?'El palo sigue la subida del terreno.':'El palo sigue la bajada del terreno.','El roce empieza después de la bola.'];
      T[4]=['Final estable; acórtalo si la ladera lo pide.','Sostén el equilibrio al terminar.'];
    }
    if(s==='above'){
      T[0]=['Agarre más abajo y postura más erguida.','Peso hacia la parte delantera de las plantas.'];
      T[2]=['Swing más plano, alrededor del cuerpo.','Tres cuartos de swing y base firme.'];
      T[3]=['Mantén la altura del cuerpo en el impacto.','Apunta un poco a la '+side(left,'derecha')+' del objetivo.'];
    }
    if(s==='below'){
      T[0]=['Base más amplia, más flexión de rodillas y cadera atrás.','Peso en el centro de las plantas, sin irte hacia la bola.'];
      T[2]=['Giro controlado desde una base baja.','Tres cuartos de swing y rodillas flexionadas.'];
      T[3]=['Mantén la flexión hasta después del contacto.','Apunta un poco a la '+side(left,'izquierda')+' del objetivo.'];
    }
    if(s==='rough'&&(style==='full'||style==='pitch')){
      T[0]=['Bola algo atrás y agarre firme.','Más apoyo en el pie delantero.'];
      T[1]=['Las muñecas se articulan antes: subida más vertical.','El palo apunta al cielo antes que en un swing normal.'];
      T[3]=['Entrada más descendente para atravesar menos hierba.','Manos por delante de la bola en el impacto.'];
    }
    return T;
  }
  function errorsFor(setup){
    const {style,club,scene,slopeSign}=setup;
    const auto={beta:'auto'};
    let E;
    if(style==='full')E=[
      club.kind==='driver'?['Hombros nivelados: sin inclinación hacia el lado trasero.',{sideD:-12,px:.04}]:['Encorvarte y alejar las manos del cuerpo.',{bendD:14,dy:-.02,gz:.09,gy:-.03}],
      ['Desplazar la cadera hacia atrás en lugar de girar.',{px:-.13,hip:-8,turn:-12,sideD:-7}],
      ['Pasarte de paralelo y doblar el brazo delantero.',{beta:52,alpha:10,rf:-.24}],
      ['Manos detrás de la bola y peso atrás.',{alpha:15,px:-.10,sideD:11,hip:20,...auto}],
      ['Quedarte sobre el pie trasero sin terminar el giro.',{px:-.13,hip:40,turn:38,sideD:14,th:-.85,bendD:16,dy:-.02}]
    ];
    else if(style==='pitch')E=[
      ['Bola adelantada y peso atrás.',{px:-.06,sideD:9}],
      ['Subir solo con las manos, sin girar el pecho.',{turn:-22,hip:-8,beta:34}],
      ['Subida más larga que la distancia que necesitas.',{alpha:42,beta:66,turn:26,hip:14}],
      ['Intentar levantar la bola con las muñecas.',{alpha:13,px:-.05,sideD:10,...auto}],
      ['Frenar el cuerpo después del contacto.',{turn:48,hip:34,alpha:44,beta:84,th:-.4}]
    ];
    else if(style==='chip')E=[
      ['Mango inclinado hacia atrás y peso atrás.',{gx:-.09,px:-.04,sideD:6}],
      ['Quebrar las muñecas al iniciar la subida.',{beta:40}],
      ['Subida demasiado larga para un golpe corto.',{alpha:32,beta:54,turn:16}],
      ['La cabeza del palo adelanta a las manos.',{alpha:11,px:-.03,...auto}],
      ['Final alto que voltea la cara del palo.',{beta:-58,alpha:-8}]
    ];
    else if(style==='putt')E=[
      ['Manos bajas y muñecas arqueadas.',{gy:-.07,gz:.04}],
      ['Quebrar las muñecas en la subida.',{beta:24}],
      ['Subida muy larga que obliga a frenar.',{alpha:16,turn:7}],
      ['Muñecas que adelantan la cabeza del putter.',{beta:-22}],
      ['Levantar el cuerpo para mirar la bola.',{bendD:-16,dy:.03}]
    ];
    else if(style==='bunker')E=[
      ['Base estrecha y peso atrás.',{px:-.06,sideD:9}],
      ['Subida rígida, sin articular las muñecas.',{beta:-52}],
      ['Subida corta: el palo se frena en la arena.',{alpha:-46,beta:-84,turn:-26,hip:-10}],
      ['Peso atrás y palo que llega levantándose.',{alpha:12,px:-.07,sideD:11,...auto}],
      ['Frenar el palo dentro de la arena.',{alpha:112,beta:200,turn:76,hip:44,th:-.7,bendD:14}]
    ];
    else E=[
      ['Bola adelantada: el vuelo sube hacia las ramas.',{px:-.04,gx:-.06,sideD:6}],
      ['Subida amplia que complica controlar la altura.',{alpha:40,beta:62,turn:20}],
      ['Subida completa: el palo puede tocar las ramas.',{alpha:34,beta:58,turn:22}],
      ['Manos atrás: la bola sale alta.',{alpha:14,px:-.06,sideD:8,...auto}],
      ['Final alto: la bola sube hacia las ramas.',{alpha:-72,beta:-140,turn:-40,hip:-26,th:.5}]
    ];
    if(scene==='up'||scene==='down')E[0]=['Quedarte vertical: el palo choca con la ladera.',{sideD:-slopeSign*SLOPE/DEG*.9,px:.05*slopeSign}];
    if(scene==='above')E[0]=['Encorvarte como en terreno llano.',{bendD:11,dy:-.03}];
    if(scene==='below'){E[0]=['Piernas rectas: no alcanzas la bola.',{dy:.05,bendD:-6}];E[3]=['Levantarte en el impacto: golpe fino.',{dy:.05,bendD:-11,...auto}];}
    return E;
  }
  function sceneNote(setup){
    const {scene,left,style}=setup;
    const notes={
      up:['Subida','Hombros paralelos a la pendiente. La bola sale más alta y vuela menos: considera un palo con menos loft.'],
      down:['Bajada','Hombros paralelos a la pendiente. La bola sale más baja y rueda más: considera un palo con más loft.'],
      above:['Bola por encima de los pies','El swing se aplana y la bola tiende a curvar a la '+side(left,'izquierda')+'.'],
      below:['Bola por debajo de los pies','El swing se vuelve más vertical y la bola tiende a curvar a la '+side(left,'derecha')+'.'],
      rough:['Rough','Con hierba entre la cara y la bola, sale con menos efecto y rueda más.'],
      bunker:['Búnker de green','La arena saca la bola: vuelo alto y corto, con poca rodada.'],
      fairbunker:['Búnker de calle','Bola primero y loft suficiente para superar el labio.'],
      tree:['Debajo de árboles','Vuelo bajo por debajo de las ramas; prioriza volver a la calle.'],
      fringe:style==='putt'?['Borde del green','Rueda la bola por el paso firme y calcula cuánto frena el borde.']:['Borde del green','Vuelo corto hasta el punto de caída y luego rodada.'],
      tee:['Salida','Tee '+(setup.club.kind==='driver'?'alto: la mitad de la bola por encima de la cara.':'bajo para repetir el contacto.')],
      green:['Green','La bola rueda desde el primer instante; controla la velocidad con la longitud del movimiento.']
    };
    return notes[scene]||null;
  }

  /* ---------- Configuración de la preparación ---------- */
  function resolveClub(club){
    const id=typeof club==='string'?club:club?.id;
    const base=CLUBS[id]||CLUBS.i7;
    return {id:CLUBS[id]?id:'i7',...base,name:typeof club==='object'&&club?.name||base.name};
  }
  function resolveScene(scene){
    const id=typeof scene==='string'?scene:scene?.id;
    return SCENES[id]?id:'fairway';
  }
  function styleFor(club,scene){
    if(club.kind==='putter')return 'putt';
    if(scene==='bunker'&&club.kind==='wedge')return 'bunker';
    if(scene==='fringe')return 'chip';
    if(scene==='tree')return 'punch';
    if(club.kind==='wedge')return 'pitch';
    return 'full';
  }

  function configFor(club,scene,style){
    const k=club.kind;
    const cfg={
      halfW:k==='driver'?.235:k==='wood'?.22:k==='iron'?.19-(club.n-5)*.006:k==='wedge'?.15:.15,
      ballFrac:club.ball, handsX:k==='driver'?.07:k==='wood'?.07:k==='putter'?.035:.085,
      out:k==='driver'?.12:k==='wood'?.10:k==='putter'?.0:k==='wedge'?.05:.075,
      reach:k==='putter'?.84:.99,
      side:k==='driver'?14:k==='wood'?11:k==='iron'?9:k==='wedge'?7:0,
      drop:k==='putter'?.035:.012, px0:k==='driver'?-.02:k==='wedge'?.02:0,
      phiTarget:club.lie-(k==='driver'?8:k==='putter'?0:k==='wood'?6:4),
      choke:k==='putter'?.06:.10, teeH:0, open:0, flare:[18,6], openFeet:0, bendD:0, ballY:0,
      plane:k==='putter'?0:14, crossK:0, sandSink:0
    };
    if(style==='pitch'){cfg.halfW=.14;cfg.px0=.025;cfg.handsX=.07;}
    if(style==='chip'){cfg.halfW=.10;cfg.px0=.045;cfg.handsX=.075;cfg.side=-1;cfg.reach=.93;cfg.out=.03;cfg.choke=.14;}
    if(style==='bunker'){cfg.halfW=.21;cfg.px0=.03;cfg.handsX=.075;cfg.openFeet=.07;cfg.open=28;cfg.sandSink=.02;cfg.drop=.04;}
    if(style==='punch'){cfg.halfW=.16;cfg.px0=.03;cfg.handsX=.065;cfg.choke=.13;}
    if(SCENE_BALL[scene]!==undefined&&style!=='putt')cfg.ballFrac=SCENE_BALL[scene];
    if(scene==='fringe'&&style==='putt'){cfg.halfW=.12;}
    if(scene==='tee')cfg.teeH=k==='driver'?.032:.006;
    if(scene==='fairbunker'){cfg.choke=.13;cfg.sandSink=.015;}
    if(scene==='rough'){cfg.choke=.12;cfg.plane=20;cfg.px0+=.02;}
    if(scene==='above'){cfg.crossK=CROSS;cfg.choke=.15;cfg.bendD=-7;cfg.drop=.03;cfg.plane=10;}
    if(scene==='below'){cfg.crossK=-CROSS;cfg.halfW+=.04;cfg.bendD=12;cfg.drop=.04;cfg.plane=18;}
    return cfg;
  }

  function spineAxis(bend,sideBend){
    const b=bend*DEG,s=sideBend*DEG;
    return norm([-Math.cos(b)*Math.sin(s),Math.cos(b)*Math.cos(s),Math.sin(b)]);
  }

  // Calcula manos, bola y plano para una inclinación del tronco dada.
  function addressFor(club,cfg,bend){
    const P=[cfg.px0,.91-cfg.drop-cfg.sandSink,-.04-.15*Math.sin(bend*DEG)];
    const a=spineAxis(bend,cfg.side);
    const S=add(P,mul(a,BODY.torso));
    const e=norm(sub(X,mul(a,dot(X,a))));
    // Hombros adelantados (protracción escapular): los brazos cuelgan por delante del pecho.
    const nC=norm(cross(e,a)), eT=rot(e,nC,SH_TILT*DEG);
    const LS=add(add(S,mul(eT,SH_HALF)),mul(nC,PROTRACT));
    const hx=cfg.handsX, hz=S[2]+cfg.out;
    const r=REACH*cfg.reach+.03; // el centro del agarre queda 3 cm más allá de la mano delantera
    const h2=r*r-(hx-LS[0])**2-(hz-LS[2])**2;
    const Hd=[hx,LS[1]-Math.sqrt(Math.max(h2,.01)),hz];
    const Lg=club.L-cfg.choke;
    const [hl,hh]=club.head;
    const ground=z=>cfg.crossK*z-cfg.sandSink*0;
    const bx=(cfg.ballFrac-.5)*2*cfg.halfW;
    const driverBack=club.kind==='driver'?.035:0;
    const sweetX=bx-BALL_R-.006-driverBack;
    // la cabeza (punto dulce) reposa detrás de la bola; resolvemos la distancia de la bola
    let lo=Hd[2],hi=Hd[2]+Lg,hosel=null;
    for(let i=0;i<40;i++){
      const z=(lo+hi)/2;
      const zb=z+hl/2;
      const hy=ground(zb)+hh*.45;
      const cand=[sweetX,hy,z];
      if(len(sub(cand,Hd))>Lg)hi=z;else lo=z;
      hosel=cand;
    }
    const ballZ=hosel[2]+hl/2;
    const ball=[bx,ground(ballZ)+BALL_R+cfg.teeH,ballZ];
    const yz=[0,Hd[1]-hosel[1],hosel[2]-Hd[2]];
    const phi=Math.atan2(yz[1],yz[2])/DEG;
    return {P,a,S,Hd,Lg,hosel,ball,phi,bend};
  }

  // Distancia entre el extremo del mango y el frente del muslo delantero en la preparación.
  // Convención (GOLF.com, 2018; Stenzel, 2018): una mano abierta, la misma con todos los palos.
  const HAND_GAP=.13;
  function buttGap(pose){
    const y=Math.min(pose.butt[1],pose.LH[1]);
    const t=clamp((pose.LH[1]-y)/((pose.LH[1]-pose.LK[1])||1),0,1);
    const thighZ=pose.LH[2]+(pose.LK[2]-pose.LH[2])*t;
    return pose.butt[2]-(thighZ+.075);
  }
  const gapCache=new Map();
  function buildSetup(clubIn,sceneIn,hand){
    const club=resolveClub(clubIn), scene=resolveScene(sceneIn);
    const style=styleFor(club,scene);
    if(style==='putt'||style==='chip')return buildSetupCore(clubIn,sceneIn,hand,0);
    const key=club.id+':'+scene;
    if(gapCache.has(key))return buildSetupCore(clubIn,sceneIn,hand,gapCache.get(key));
    let d0=0, s0=buildSetupCore(clubIn,sceneIn,hand,d0), g0=buttGap(poseAt(s0,0));
    let d1=HAND_GAP-g0, s1=s0, g1=g0;
    for(let i=0;i<6;i++){
      s1=buildSetupCore(clubIn,sceneIn,hand,d1); g1=buttGap(poseAt(s1,0));
      if(Math.abs(g1-HAND_GAP)<.004)break;
      const slope=(g1-g0)/((d1-d0)||1e-6);
      const next=d1+(HAND_GAP-g1)/(Math.abs(slope)>.05?slope:1);
      d0=d1;g0=g1;d1=clamp(next,-.25,.25);
    }
    gapCache.set(key,d1);
    return s1;
  }
  function buildSetupCore(clubIn,sceneIn,hand,dOut=0){
    const club=resolveClub(clubIn), scene=resolveScene(sceneIn);
    const style=styleFor(club,scene);
    const cfg=configFor(club,scene,style);
    cfg.out+=dOut;
    // Inclinación del tronco resuelta para que el palo repose con un lie plausible en terreno llano.
    const flat={...cfg,crossK:0,bendD:0};
    let lo=12,hi=60;
    for(let i=0;i<30;i++){
      const mid=(lo+hi)/2, ad=addressFor(club,flat,mid);
      if(ad.phi>flat.phiTarget)lo=mid;else hi=mid;
    }
    // Con driver y maderas el ajuste del lie llevaba el tronco a su tope (12°), más erguido de lo que se mide.
    // Piso de inclinación: el driver queda con algo menos de flexión que los hierros largos (Kim et al., 2018;
    // Severin et al., 2019); el valor exacto es una estimación del modelo.
    const minBend=club.kind==='driver'?26:club.kind==='wood'?27:0;
    const bend=Math.max((lo+hi)/2,minBend)+cfg.bendD;
    const ad=addressFor(club,cfg,bend);
    const d=norm([0,ad.Hd[1]-ad.hosel[1],-(ad.hosel[2]-ad.Hd[2])]); // del palo hacia arriba, hacia el jugador
    const phiH=Math.atan2(d[1],-d[2])+cfg.plane*DEG;
    const dh=[0,Math.sin(phiH),-Math.cos(phiH)];
    const rh=clamp(dot(sub(ad.S,ad.Hd),dh),.38,.62);
    const C=add(ad.Hd,mul(dh,rh));
    const slopeSign=scene==='up'?1:scene==='down'?-1:0;
    const setup={club,scene,style,cfg,ad,d,dh,rh,C,bend,left:hand==='left',slopeSign,
      slope:slopeSign*SLOPE, hl:club.head[0], hh:club.head[1]};
    setup.feet=feetFor(cfg);
    // β de preparación: la cabeza llega a la bola
    setup.beta0=Math.asin(clamp((ad.Hd[0]-ad.hosel[0])/ad.Lg,-1,1))/DEG;
    // Poses clave con amplitud según palo/escenario
    const st=STYLES[style];
    let keys=st.keys.map(k=>({...k}));
    const amp=(scene==='up'||scene==='down'||scene==='above'||scene==='below')?.86:scene==='fairbunker'?.88:1;
    const clubAmp=club.kind==='driver'?1.03:club.kind==='wood'?1.01:club.kind==='iron'?1-(club.n-5)*.012:1;
    keys=keys.map((k,i)=>{
      const out={...k};
      const f=(i===1||i===2)?amp*clubAmp:(i===5||i===6)?(amp<1?.92:1):1;
      for(const p of ['alpha','turn','hip'])if(typeof out[p]==='number')out[p]*=f;
      if(typeof out.beta==='number')out.beta*=f;
      // brazo delantero casi recto de la subida a la bajada en los golpes con swing
      if(i>=1&&i<=3&&out.ext===undefined&&style!=='putt'&&style!=='chip')out.ext=.99;
      return out;
    });
    if(style==='full'&&club.kind==='driver'){keys[4]={...keys[4],alpha:0,sideD:7};keys[2]={...keys[2],lh:.25};keys[0]={...keys[0]};}
    if(style==='full'&&club.kind==='wood'){keys[4]={...keys[4],alpha:-2,sideD:5};}
    if(scene==='rough'&&(style==='full'||style==='pitch')){keys[1]={...keys[1],beta:keys[1].beta+22};keys[4]={...keys[4],alpha:-9};}
    if(scene==='above'||scene==='below')keys=keys.map(k=>k);
    setup.phaseKeys=st.phase;
    setup.keys=keys.map((k,i)=>resolveKey(setup,k,i));
    setup.spline=PARAMS.map(p=>monotone(setup.keys.map(k=>k[p])));
    setup.texts=textsFor(setup);
    setup.errors=errorsFor(setup);
    setup.note=sceneNote(setup);
    setup.impactTarget=impactTarget(setup);
    // muestras de la trayectoria de la cabeza
    const n=setup.keys.length-1, samples=[];
    for(let i=0;i<=n*48;i++){const k=i/48;samples.push({k,p:poseAt(setup,k).sweet});}
    setup.trace=samples;
    setup.flight=flightPath(setup);
    return setup;
  }

  function feetFor(cfg){
    const ankleY=BODY.ankle-cfg.sandSink;
    return {
      lead:{a:[cfg.halfW,ankleY,-cfg.openFeet],flare:cfg.flare[0]+(cfg.openFeet?12:0)},
      trail:{a:[-cfg.halfW,ankleY,cfg.openFeet*.4],flare:-cfg.flare[1]}
    };
  }

  function impactTarget(setup){
    const b=setup.ad.ball;
    if(setup.style==='bunker')return [b[0]-.075,b[1]-BALL_R-.012,null];
    return [b[0]-BALL_R-.006,b[1]-(setup.cfg.teeH?0:BALL_R*.25),null];
  }

  // Convierte 'auto'/'lock' en números resolviendo la geometría.
  function resolveKey(setup,k,i){
    const out={...DEFAULTS,...k};
    if(i===0){out.beta=setup.beta0;out.rf=1;return out;}
    if(out.beta==='lock'){out.beta=setup.beta0+out.alpha;}
    if(out.beta==='auto'||out.rf==='auto'){
      const tgt=impactTarget(setup);
      let rf=out.rf==='auto'?1:out.rf, beta=0;
      let dy=out.dy;
      for(let it=0;it<60;it++){
        const pre=bodyAndHands(setup,{...out,dy,rf,beta:0});
        beta=Math.asin(clamp((pre.G[0]-tgt[0])/setup.ad.Lg,-1,1))/DEG;
        const p=fullPose(setup,{...out,dy,rf,beta});
        if(out.rf!=='auto')break;
        const err=p.sweet[1]-tgt[1];
        if(Math.abs(err)<.0005)break;
        if(p.clamped||rf>1.06){dy-=err*.8;rf=Math.min(rf,1.06);}else rf+=err/setup.rh*.9;
      }
      out.rf=rf;out.beta=beta;out.dy=dy;
    }
    return out;
  }

  /* ---------- Interpolación monotónica (sin rebotes) ---------- */
  function monotone(ys){
    const n=ys.length, d=[], m=new Array(n).fill(0);
    for(let i=0;i<n-1;i++)d.push(ys[i+1]-ys[i]);
    for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
    m[0]=0;m[n-1]=0;
    for(let i=0;i<n-1;i++){
      if(d[i]===0){m[i]=0;m[i+1]=0;continue;}
      const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;
      if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i];}
    }
    return k=>{
      k=clamp(k,0,n-1);
      const i=Math.min(Math.floor(k),n-2), t=k-i, t2=t*t, t3=t2*t;
      return (2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*m[i+1];
    };
  }
  function paramsAt(setup,k){
    const o={};PARAMS.forEach((p,i)=>{o[p]=setup.spline[i](k);});return o;
  }

  /* ---------- Cinemática ---------- */
  function ik(A,T,l1,l2,pole){
    let dv=sub(T,A), dist=len(dv);
    const max=(l1+l2)*.999;
    if(dist>max){dv=mul(dv,max/dist);dist=max;}
    const dir=norm(dv);
    const a=(l1*l1-l2*l2+dist*dist)/(2*dist);
    const h=Math.sqrt(Math.max(l1*l1-a*a,0));
    const perp=norm(sub(pole,mul(dir,dot(pole,dir))));
    return {joint:add(add(A,mul(dir,a)),mul(perp,h)),end:add(A,dv)};
  }
  const uPlane=(ang,d)=>add(mul(X,-Math.sin(ang*DEG)),mul(d,-Math.cos(ang*DEG)));

  function bodyAndHands(setup,q){
    const {ad,cfg}=setup;
    const P=[ad.P[0]+q.px,ad.P[1]+q.dy,ad.P[2]+q.dz];
    const bend=setup.bend+q.bendD, sideB=cfg.side+q.sideD;
    const a=spineAxis(bend,sideB);
    const S=add(P,mul(a,BODY.torso));
    const e0=norm(sub(X,mul(a,dot(X,a))));
    const e=rot(e0,a,-q.turn*DEG);
    const nC=norm(cross(e,a)), eT=rot(e,nC,SH_TILT*DEG), fwd=mul(nC,PROTRACT);
    const LS=add(add(S,mul(eT,SH_HALF)),fwd), TS=add(add(sub(S,mul(eT,SH_HALF)),fwd),add(mul(nC,TRAIL_FWD),mul(a,-TRAIL_FWD)));
    const eh=rot(X,Y,-q.hip*DEG);
    const LH=add(P,mul(eh,BODY.hipHalf)), TH=sub(P,mul(eh,BODY.hipHalf));
    const s=uPlane(q.beta,setup.d);
    let G=add(add(setup.C,[q.px*.5+q.gx,q.gy,q.gz]),mul(uPlane(q.alpha,setup.dh),setup.rh*q.rf));
    let clamped=false;
    for(let i=0;i<3;i++){
      // brazo delantero extendido en la subida y la bajada (ext = fracción del alcance)
      if(q.ext>0){const lh0=sub(G,mul(s,.035)), dl0=len(sub(lh0,LS)), want=REACH*Math.min(q.ext,.995);
        if(dl0<want)G=add(G,mul(norm(sub(lh0,LS)),want-dl0));}
      const lh=sub(G,mul(s,.035));
      const dl=len(sub(lh,LS)); if(dl>REACH){G=add(G,mul(norm(sub(LS,lh)),dl-REACH));clamped=true;}
      const th=add(G,mul(s,.035));
      const dt=len(sub(th,TS)); if(dt>REACH+TRAIL_X){G=add(G,mul(norm(sub(TS,th)),dt-REACH-TRAIL_X));clamped=true;}
    }
    return {P,a,S,LS,TS,LH,TH,G,s,e,eh,clamped};
  }

  function footPose(f,lift){
    const dir=rot(Z,Y,f.flare*DEG);
    const ground=[f.a[0],f.a[1]-BODY.ankle,f.a[2]];
    const heel0=sub(ground,mul(dir,.06));
    const toe=add(heel0,mul(dir,BODY.foot));
    const p=clamp(lift,0,1)*80*DEG;
    const ft=add(mul(dir,-Math.cos(p)),mul(Y,Math.sin(p)));
    const heel=add(toe,mul(ft,BODY.foot));
    const n=add(mul(dir,Math.sin(p)),mul(Y,Math.cos(p)));
    const ankle=add(add(heel,mul(ft,-.06)),mul(n,BODY.ankle));
    return {heel,toe,ankle};
  }

  function fullPose(setup,q){
    const b=bodyAndHands(setup,q);
    const {s,G}=b;
    const Lg=setup.ad.Lg;
    const leadHand=sub(G,mul(s,.035)), trailHand=add(G,mul(s,.035));
    const pole=norm([0,-1,-.35]);
    const le=ik(b.LS,leadHand,BODY.upper,BODY.fore,add(pole,[.25,0,0]));
    const te=ik(b.TS,trailHand,BODY.upper,BODY.fore,add(pole,[-.25,0,0]));
    const lf=footPose(setup.feet.lead,q.lh), tf=footPose(setup.feet.trail,q.th);
    const kneeDir=w=>norm(add(rot(Z,Y,-q.hip*DEG*.55),[w,.1,0]));
    const lk=ik(b.LH,lf.ankle,BODY.thigh,BODY.shin,kneeDir(.18));
    const tk=ik(b.TH,tf.ankle,BODY.thigh,BODY.shin,kneeDir(-.12));
    // cabeza: sigue la columna pero se mantiene más erguida
    const neckDir=norm(add(mul(b.a,1),[0,.55,.12]));
    const head=add(b.S,mul(neckDir,BODY.neck+BODY.headRy*.92));
    const neckBase=add(b.S,mul(neckDir,.02));
    // palo
    const butt=sub(G,mul(s,.10));
    const hosel=add(G,mul(s,Lg));
    const f=add(mul(X,Math.cos(q.beta*DEG)),mul(setup.d,-Math.sin(q.beta*DEG)));
    const bb=norm(cross(s,f));
    const phi=setup.ad.phi*DEG;
    let toe=norm(add(mul(s,Math.cos(phi)),mul(bb,Math.sin(phi))));
    if(setup.cfg.open)toe=rot(toe,s,setup.cfg.open*DEG*.6);
    const tip=add(hosel,mul(toe,setup.hl));
    const sweet=add(hosel,mul(toe,setup.hl*.5));
    return {...b,leadHand:le.end,trailHand:te.end,LE:le.joint,TE:te.joint,LK:lk.joint,TK:tk.joint,
      LA:lk.end,TA:tk.end,lf,tf,head,neckBase,butt,hosel,tip,sweet,q};
  }
  function poseAt(setup,k,delta){
    let q=paramsAt(setup,k);
    if(delta)q=applyDelta(setup,q,delta);
    return fullPose(setup,q);
  }
  function applyDelta(setup,q,delta){
    const o={...q};
    for(const [p,v] of Object.entries(delta))if(p!=='beta'||v!=='auto')o[p]=(o[p]||0)+v;
    if(delta.beta==='auto'){
      const tgt=setup.impactTarget;
      const pre=bodyAndHands(setup,{...o,beta:0});
      o.beta=Math.asin(clamp((pre.G[0]-tgt[0])/setup.ad.Lg,-1,1))/DEG;
    }
    o.th=clamp(o.th,0,1);
    return o;
  }

  /* ---------- Vuelo de bola orientativo ---------- */
  function flightPath(setup){
    const {scene,style,club}=setup, b=setup.ad.ball;
    // f: lámina de frente (estilizada y corta) · d: desde atrás (en perspectiva, hacia el objetivo)
    let dist=1.3, apex=.8, curve=0, roll=0, ground=false, far=60, farApex=3.2;
    if(style==='putt'){dist=1.2;apex=0;ground=true;far=4;farApex=0;}
    else if(style==='chip'){dist=.7;apex=.28;roll=1.0;far=5;farApex=.5;}
    else if(style==='bunker'){dist=1.0;apex=1.05;roll=.12;far=10;farApex=2.2;}
    else if(style==='punch'){dist=1.4;apex=.3;roll=.3;far=45;farApex=1.2;}
    else if(style==='pitch'){dist=1.1;apex=.9;far=28;farApex=2.6;}
    else if(club.kind==='driver'){dist=1.45;apex=.75;far=80;farApex=3.6;}
    else if(club.kind==='wood'){dist=1.4;apex=.7;far=75;farApex=3.4;}
    if(scene==='up'){apex*=1.3;dist*=.85;farApex*=1.3;far*=.85;}
    if(scene==='down'){apex*=.62;roll=.5;farApex*=.62;}
    if(scene==='rough'){apex*=.85;roll=.45;farApex*=.85;}
    if(scene==='above')curve=-1;
    if(scene==='below')curve=1;
    const make=(D,A,C,R)=>{
      const pts=[];
      for(let i=0;i<=28;i++){
        const t=i/28;
        pts.push([b[0]+D*t,ground?b[1]:b[1]+A*4*t*(1-t)*(1-.18*t),b[2]+C*t*t]);
      }
      if(R){const end=pts[pts.length-1];for(let i=1;i<=6;i++)pts.push([end[0]+R*i/6,b[1],end[2]+C*.12*i/6]);}
      return pts;
    };
    return {pts:make(dist,apex,curve*.5,roll),far:make(far,farApex,curve*far*.14,roll*far/dist*.4),ground};
  }

  /* ---------- Cámaras ---------- */
  // Cámara orbital: az = giro alrededor del jugador (0 de frente, 90 línea de tiro, 180 por detrás,
  // 270 desde el objetivo) y el = altura de la cámara sobre el horizonte (0–85°).
  const VIEWS={
    'face-on':{az:0,el:4,name:'De frente'},
    'down-the-line':{az:90,el:5,name:'Línea de tiro'},
    'behind':{az:180,el:8,name:'Por detrás'},
    'target':{az:270,el:6,name:'Desde el objetivo'},
    'top':{az:20,el:78,name:'Cenital'}
  };
  const wrap=a=>((a%360)+360)%360;
  function toCam(view){
    if(typeof view==='string'&&VIEWS[view])return {az:VIEWS[view].az,el:VIEWS[view].el};
    if(view&&typeof view==='object'&&Number.isFinite(+view.az))
      return {az:wrap(+view.az),el:clamp(Number.isFinite(+view.el)?+view.el:6,0,85)};
    return {az:0,el:4};
  }
  function viewName(view){
    const c=toCam(view);
    for(const [k,v] of Object.entries(VIEWS))if(Math.abs(v.az-c.az)<.5&&Math.abs(v.el-c.el)<.5)return k;
    return 'custom';
  }
  function camera(setup,view){
    const c=toCam(view), a=c.az*DEG, p=c.el*DEG, b=setup.ad.ball;
    const F=[Math.sin(a),0,-Math.cos(a)], R=[Math.cos(a),0,Math.sin(a)];
    const U=norm(add(mul(Y,Math.cos(p)),mul(F,Math.sin(p))));
    const F2=norm(cross(U,R));
    const dist=6.2, target=[0,.92,b[2]*.42];
    const pos=sub(target,mul(F2,dist));
    return {R,U,F:F2,pos,dist,az:c.az,el:c.el,
      side:Math.abs(Math.sin(a))>.7,front:Math.cos(a)>=.7&&c.el<55,top:c.el>=55};
  }

  /* ---------- Escena 2D ---------- */
  const W=360,H=300,NEAR=.45;
  // Escala fija por altura de cámara: la figura no cambia de tamaño mientras se gira.
  function frameScale(setup,el,rawWith){
    const key=Math.round(el/5);
    setup.frames??={};
    if(setup.frames[key])return setup.frames[key];
    const n=setup.keys.length-1, pts=[setup.ad.ball];
    for(let i=0;i<=n*3;i++){
      const p=poseAt(setup,i/3);
      pts.push(p.head,add(p.head,[0,BODY.headRy,0]),p.LS,p.TS,p.LE,p.TE,p.G,p.butt,p.hosel,p.tip,p.lf.toe,p.tf.toe,p.lf.heel,p.tf.heel);
    }
    let best=150;
    for(let az=0;az<360;az+=30){
      const cm=camera(setup,{az,el:key*5});
      let mx=1e-3,my=1e-3;
      pts.forEach(q=>{const r=rawWith(cm,q);mx=Math.max(mx,Math.abs(r[0]));my=Math.max(my,Math.abs(r[1]));});
      best=Math.min(best,(W/2-14)/mx,((H-14)/2-10)/my);
    }
    return setup.frames[key]=best;
  }
  function makeProjector(setup,view){
    const cam=camera(setup,view);
    const c=Math.cos(setup.slope),s=Math.sin(setup.slope);
    const world=p=>setup.slope?[p[0]*c-p[1]*s,p[0]*s+p[1]*c,p[2]]:p;
    const rawWith=(cm,p)=>{
      const q=sub(world(p),cm.pos), dz=Math.max(dot(q,cm.F),.3);
      return [dot(q,cm.R)/dz*cm.dist,dot(q,cm.U)/dz*cm.dist,-dz];
    };
    const raw=p=>rawWith(cam,p);
    const depth=p=>dot(sub(world(p),cam.pos),cam.F);
    let scale=frameScale(setup,cam.el,rawWith);
    let ox=W/2, oy=(H-14)/2+2;
    if(view&&view.zoom&&Array.isArray(view.focus)){
      const rc=raw(view.focus); scale*=view.zoom;
      ox=W/2-rc[0]*scale; oy=H/2+rc[1]*scale;
    }
    const proj=p=>{const r=raw(p);return [ox+r[0]*scale,oy-r[1]*scale,r[2]];};
    const mixP=(A,B,t)=>[lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t)];
    // Recorte contra el plano cercano: lo que queda detrás de la cámara no se dibuja.
    const clipPoly=pts=>{
      const out=[];
      for(let i=0;i<pts.length;i++){
        const A=pts[i],B=pts[(i+1)%pts.length],da=depth(A)-NEAR,db=depth(B)-NEAR;
        if(da>=0)out.push(A);
        if((da>=0)!==(db>=0))out.push(mixP(A,B,da/(da-db)));
      }
      return out;
    };
    const clipLine=pts=>{
      const out=[];
      for(let i=0;i<pts.length;i++){
        const d=depth(pts[i])-NEAR;
        if(d>=0){out.push(pts[i]);continue;}
        if(out.length){const A=pts[i-1],da=depth(A)-NEAR;out.push(mixP(A,pts[i],da/(da-d)));}
        break;
      }
      return out;
    };
    const visible=p=>depth(p)>=NEAR;
    return {proj,scale,ox,oy,raw,cam,world,view:cam,depth,clipPoly,clipLine,visible,side:cam.side,front:cam.front,top:cam.top};
  }

  const f1=x=>Math.round(x*10)/10;
  const pt=p=>f1(p[0])+' '+f1(p[1]);

  function segment(pr,a,b,w,cls,extra=''){
    const A=pr.proj(a),B=pr.proj(b);
    return {z:(A[2]+B[2])/2,svg:`<path class="${cls}" d="M${pt(A)}L${pt(B)}" stroke-width="${f1(w)}"${extra}/>`};
  }

  function figure(setup,pose,pr,mode){
    const s=pr.scale, items=[];
    const ghost=mode==='ghost';
    const near=(a,b)=>pr.proj(a)[2]>=pr.proj(b)[2];
    const leadArmNear=near(add(pose.LE,pose.leadHand),add(pose.TE,pose.trailHand));
    const leadLegNear=near(pose.LK,pose.TK);
    const cls=(isLead,isArm)=>{
      if(ghost)return 'g79-ghost';
      const nearSide=isArm?(isLead===leadArmNear):(isLead===leadLegNear);
      return nearSide?'g79-body':'g79-body g79-far';
    };
    const W2=v=>Math.max(v*s,ghost?2.6:3);
    const limb=(a,b,w,c)=>{
      if(ghost){items.push(segment(pr,a,b,2.4,c));return;}
      const it=segment(pr,a,b,W2(w),c), halo=segment(pr,a,b,W2(w)+3,'g79-halo');
      items.push({z:it.z,svg:halo.svg+it.svg});
    };
    // piernas
    [[pose.LH,pose.LK,pose.LA,true],[pose.TH,pose.TK,pose.TA,false]].forEach(([h,k,an,lead])=>{
      limb(h,k,.135,cls(lead,false));limb(k,an,.10,cls(lead,false));
    });
    // pies
    if(!ghost)[[pose.lf,true],[pose.tf,false]].forEach(([f,lead])=>{
      const it=segment(pr,f.heel,f.toe,Math.max(.058*s,3.5),'g79-shoe');
      it.z-=.001; items.push(it);
    });
    // tronco: cuadrilátero hombros-caderas + volumen
    const quad=[pose.LS,pose.TS,pose.TH,pose.LH].map(p=>pr.proj(p));
    const zq=quad.reduce((t,p)=>t+p[2],0)/4;
    if(ghost)items.push({z:zq,svg:`<path class="g79-ghost" d="M${quad.map(pt).join('L')}Z" stroke-width="2.4"/>`});
    else{
      const chest=add(pose.S,mul(pose.a,-.14)), pelvis=add(pose.P,mul(pose.a,.06));
      items.push({z:zq,svg:`<path class="g79-torso" d="M${quad.map(pt).join('L')}Z" stroke-width="${f1(Math.max(.085*s,6))}"/>`+
        `<path class="g79-torso" d="M${pt(pr.proj(pelvis))}L${pt(pr.proj(chest))}" stroke-width="${f1(.2*s)}"/>`});
    }
    // cuello y cabeza
    const hd=pr.proj(pose.head);
    items.push(segment(pr,pose.neckBase,pose.head,ghost?2.4:W2(.075),ghost?'g79-ghost':'g79-body'));
    items.push({z:hd[2]+.01,svg:`<ellipse class="${ghost?'g79-ghost':'g79-head'}" cx="${f1(hd[0])}" cy="${f1(hd[1])}" rx="${f1(BODY.headRx*s)}" ry="${f1(BODY.headRy*s)}" ${ghost?'stroke-width="2.4"':''}/>`});
    // brazos
    limb(pose.LS,pose.LE,.088,cls(true,true));limb(pose.LE,pose.leadHand,.072,cls(true,true));
    limb(pose.TS,pose.TE,.088,cls(false,true));limb(pose.TE,pose.trailHand,.072,cls(false,true));
    // palo
    const shaft=segment(pr,pose.butt,pose.hosel,ghost?2:Math.max(.014*s,1.8),ghost?'g79-ghost g79-ghost-club':'g79-shaft');
    const grip=segment(pr,pose.butt,add(pose.butt,mul(pose.s,.26)),ghost?2:Math.max(.03*s,3.2),ghost?'g79-ghost':'g79-grip');
    const headZ=pr.proj(pose.sweet)[2];
    const headW=Math.max(setup.hh*s*1.1,ghost?4:6.5);
    const headSvg=ghost?`<path class="g79-ghost g79-ghost-club" d="M${pt(pr.proj(pose.hosel))}L${pt(pr.proj(pose.tip))}" stroke-width="${f1(headW)}" stroke-linecap="round" fill="none"/>`:
      `<path class="g79-head-case" d="M${pt(pr.proj(pose.hosel))}L${pt(pr.proj(pose.tip))}" stroke-width="${f1(headW+3)}"/><path class="g79-clubhead" d="M${pt(pr.proj(pose.hosel))}L${pt(pr.proj(pose.tip))}" stroke-width="${f1(headW)}"/>`;
    items.push(shaft,grip,{z:headZ,svg:headSvg});
    // manos
    const hp=pr.proj(pose.G);
    items.push({z:hp[2]+.005,svg:`<circle class="${ghost?'g79-ghost':'g79-hand'}" cx="${f1(hp[0])}" cy="${f1(hp[1])}" r="${f1(Math.max(.045*s,4))}"/>`});
    // articulaciones
    if(!ghost){
      const jr=Math.max(.018*s,2);
      [pose.LS,pose.TS,pose.LE,pose.TE,pose.LH,pose.TH,pose.LK,pose.TK,pose.LA,pose.TA].forEach(j=>{
        const p=pr.proj(j);
        items.push({z:p[2]+.02,svg:`<circle class="g79-joint" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(jr)}"/>`});
      });
    }
    items.sort((a,b)=>a.z-b.z);
    return items.map(i=>i.svg).join('');
  }

  /* ---------- Terreno, referencias y vuelo ---------- */
  function groundY(setup,x,z){return setup.cfg.crossK*z;}
  function terrain(setup,pr){
    const {scene}=setup;
    const sand=scene==='bunker'||scene==='fairbunker';
    const gy=(x,z)=>groundY(setup,x,z);
    const side=pr.side;
    const quad=box=>pr.clipPoly(box.map(([x,z])=>[x,gy(x,z),z])).map(q=>pr.proj(q));
    const poly=(cls,box)=>{const q=quad(box);return q.length>2?`<path class="${cls}" d="M${q.map(pt).join('L')}Z"/>`:'';};
    // césped amplio con horizonte y, en arena, un parche de búnker alrededor del jugador
    let out=poly('g79-ground',[[-40,-30],[170,-30],[170,30],[-40,30]]);
    if(sand)out+=poly('g79-sand',scene==='bunker'?[[-2.6,-1.6],[1.6,-1.6],[1.6,2.2],[-2.6,2.2]]:[[-3.2,-2],[9,-2],[9,2.6],[-3.2,2.6]]);
    if(side&&setup.cfg.crossK){
      // perfil de la ladera entre los pies y la bola
      const prof=[-1.2,-.6,0,.4,.8,1.2,1.8].map(z=>pr.proj([.05,gy(0,z),z]));
      const ba=prof.concat([[prof[prof.length-1][0],H+20],[prof[0][0],H+20]]);
      out+=`<path class="${sand?'g79-sand':'g79-ground'} g79-slope-fill" d="M${ba.map(pt).join('L')}Z"/><path class="g79-ground-line g79-profile" d="M${prof.map(pt).join('L')}"/>`;
    }
    // sombra bajo los pies
    const c=pr.proj([0,0,.04]), rx=Math.abs(pr.proj([.4,0,.04])[0]-pr.proj([-.4,0,.04])[0])/2;
    const rz=Math.abs(pr.proj([0,0,.34])[0]-pr.proj([0,0,-.26])[0])/2;
    out+=`<ellipse class="g79-shadow" cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(Math.max(rx,rz,.2*pr.scale))}" ry="${f1(Math.max(.06*pr.scale,4))}"/>`;
    if(sand){
      let dots='';
      for(let i=0;i<90;i++){
        const x=-2.4+((i*37)%97)/97*(scene==='bunker'?3.9:9), z=-1+((i*53)%89)/89*3;
        const q=[x,gy(x,z),z];
        if(!pr.visible(q))continue;
        dots+=`M${pt(pr.proj(q))}h.1`;
      }
      out+=`<path class="g79-sand-dots" d="${dots}"/>`;
      // labio del búnker hacia el objetivo
      const b=setup.ad.ball, h=scene==='bunker'?.36:.22;
      if(pr.front){
        const lx=b[0]+(scene==='bunker'?.9:1.1), lip=[];
        for(let i=0;i<=10;i++){const t=i/10;lip.push([lx+t*.5,h*Math.sin(t*Math.PI/2),b[2]+.4]);}
        lip.push([lx+3,h,b[2]+.4],[lx+3,0,b[2]+.4]);
        const q=pr.clipPoly(lip).map(v=>pr.proj(v));
        if(q.length>2)out+=`<path class="g79-lip" d="M${q.map(pt).join('L')}Z"/>`;
      }else{
        const X0=scene==='bunker'?1.6:9;
        const q=pr.clipPoly([[X0,0,-1.6],[X0,0,2.6],[X0+.5,h*2,2.6],[X0+.5,h*2,-1.6]]).map(v=>pr.proj(v));
        if(q.length>2)out+=`<path class="g79-lip" d="M${q.map(pt).join('L')}Z"/>`;
      }
    }
    if(scene==='green'||scene==='fringe'){
      const fl=side?setup.flight.far:setup.flight.pts, end=fl[fl.length-1];
      const hp=[end[0]+(side?.4:.12),end[1]-BALL_R,end[2]];
      if(pr.visible(hp)){
        const hole=pr.proj(hp);
        const hx=Math.abs(pr.proj([hp[0]+.054,hp[1],hp[2]])[0]-pr.proj([hp[0]-.054,hp[1],hp[2]])[0]);
        const hz=Math.abs(pr.proj([hp[0],hp[1],hp[2]+.054])[0]-pr.proj([hp[0],hp[1],hp[2]-.054])[0]);
        const hr=Math.max(hx,hz);
        out+=`<ellipse class="g79-hole" cx="${f1(hole[0])}" cy="${f1(hole[1])}" rx="${f1(Math.max(hr,4))}" ry="${f1(Math.max(hr*(pr.top?.9:.35),2))}"/>`;
      }
    }
    return out;
  }
  function decorations(setup,pr,front){
    const {scene}=setup, b=setup.ad.ball;
    let out='';
    if(scene==='rough'){
      let d='';
      for(let i=0;i<26;i++){
        const x=b[0]-.32+i*.026, z=b[2]+(front?.03:-.03)+((i*7)%5)*.01;
        const h=.045+((i*13)%7)*.008;
        const p=pr.proj([x,0,z]),q=pr.proj([x+(i%2?.012:-.012),h,z]);
        d+=`M${pt(p)}L${pt(q)}`;
      }
      out+=`<path class="g79-grass" d="${d}"/>`;
    }
    if(scene==='tree'&&!front){
      const z=b[2]+.3;
      const lobes=[[.95,1.62,.22],[1.3,1.55,.26],[1.7,1.6,.25],[2.1,1.56,.27],[2.5,1.62,.25],[1.2,1.9,.3],[1.75,1.95,.34],[2.35,1.95,.32],[1.5,2.25,.3],[2.1,2.3,.3],[2.8,2.2,.3]];
      out+=lobes.map(([x,y,r])=>{const c=pr.proj([x,y,z]);return `<circle class="g79-canopy" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(r*pr.scale)}"/>`;}).join('');
      const t0=pr.proj([2.75,0,z+.6]),t1=pr.proj([2.7,1.7,z+.6]);
      out+=`<path class="g79-trunk" d="M${pt(t0)}L${pt(t1)}" stroke-width="${f1(.12*pr.scale)}"/>`;
    }
    return out;
  }
  function references(setup,pr,poseAddress){
    const b=setup.ad.ball;
    let out='';
    // línea de objetivo sobre el terreno
    const gz=groundY(setup,0,b[2]);
    const line=(pr.side||!pr.front?[-.6,0,2,5,12,40]:[-.6,1.7]).map(x=>[b[0]+x,gz,b[2]]);
    const tl=pr.clipLine(line).map(q=>pr.proj(q));
    if(tl.length>1)out+=`<path class="g79-ref" d="M${tl.map(pt).join('L')}" marker-end="url(#g79-arrow-ref)"/>`;
    // columna en la preparación (referencia fija)
    const sp0=add(poseAddress.P,mul(poseAddress.a,-.12)), sp1=add(poseAddress.S,mul(poseAddress.a,.34));
    out+=`<path class="g79-ref g79-ref-spine" d="M${pt(pr.proj(sp0))}L${pt(pr.proj(sp1))}"/>`;
    if(pr.side){
      const hd=setup.ad.Hd, dir=norm(sub(hd,setup.ad.hosel));
      const p0=sub(setup.ad.hosel,mul(dir,.1)), p1=add(hd,mul(dir,.75));
      out+=`<path class="g79-ref" d="M${pt(pr.proj(p0))}L${pt(pr.proj(p1))}"/>`;
    }else if(!pr.top){
      const top=pr.proj([b[0],1.05,b[2]]),bot=pr.proj([b[0],0,b[2]]);
      out+=`<path class="g79-ref g79-ref-faint" d="M${pt(bot)}L${pt(top)}"/>`;
    }
    if(pr.top){
      // línea de pies, paralela a la línea de objetivo
      const pf=pr.clipLine([[-.7,0,-.02],[.9,0,-.02]]).map(q=>pr.proj(q));
      if(pf.length>1)out+=`<path class="g79-ref g79-ref-faint" d="M${pf.map(pt).join('L')}"/>`;
    }
    if(setup.slope){
      // hombros paralelos a la pendiente
      const sp=poseAddress, mid=sp.S, dir=norm(sub(sp.LS,sp.TS));
      out+=`<path class="g79-ref g79-ref-strong" d="M${pt(pr.proj(sub(mid,mul(dir,.42))))}L${pt(pr.proj(add(mid,mul(dir,.42))))}"/>`;
    }
    return out;
  }
  function ballAndFlight(setup,pr,k,showFlight){
    const b=setup.ad.ball, imp=setup.phaseKeys[3], fin=setup.phaseKeys[4];
    const fl=pr.side?setup.flight.far:setup.flight.pts;
    const prog=clamp((k-imp)/((fin-imp)*.9),0,1);
    const eased=1-Math.pow(1-prog,2);
    let out='';
    if(setup.cfg.teeH){
      const top=pr.proj([b[0],b[1]-BALL_R,b[2]]),bot=pr.proj([b[0],-.035,b[2]]);
      out+=`<path class="g79-tee" d="M${pt(top)}L${pt(bot)}" stroke-width="${f1(Math.max(.012*pr.scale,2.4))}"/>`;
    }
    const r=Math.max(BALL_R*pr.scale,4.6);
    let pos=b;
    if(showFlight&&prog>0){
      const idx=eased*(fl.length-1), i=Math.floor(idx), t=idx-i;
      pos=i>=fl.length-1?fl[fl.length-1]:[lerp(fl[i][0],fl[i+1][0],t),lerp(fl[i][1],fl[i+1][1],t),lerp(fl[i][2],fl[i+1][2],t)];
      const upto=pr.clipLine(fl.slice(0,i+1).concat([pos])).map(p=>pr.proj(p));
      if(upto.length>1)out+=`<path class="g79-flight" d="M${upto.map(pt).join('L')}"${prog>=1?' marker-end="url(#g79-arrow-flight)"':''}/>`;
    }
    if(!pr.visible(pos))return out;
    const bp=pr.proj(pos);
    const shrink=clamp((pr.proj(b)[2])/bp[2],.35,1);
    out+=`<circle class="g79-ball" cx="${f1(bp[0])}" cy="${f1(bp[1])}" r="${f1(Math.max(r*shrink,2.4))}"/>`;
    // salpicadura de arena
    if(setup.style==='bunker'&&k>imp-.15){
      const t=clamp((k-imp+.15)/1.6,0,1);
      let d='';
      for(let i=0;i<34;i++){
        const vx=.35+((i*29)%17)/17*.9, vy=.4+((i*41)%13)/13*1.1, vz=((i*17)%11)/11*.5-.25;
        const T=t*1.1, x=b[0]-.06+vx*T, y=Math.max(0,vy*T-1.6*T*T), z=b[2]+vz*T;
        if(y<=0&&T>.1)continue;
        const p=pr.proj([x,y,z]);
        d+=`M${pt(p)}h.1`;
      }
      out+=`<path class="g79-splash" d="${d}" stroke-width="${f1(Math.max(.03*pr.scale,4.2))}" opacity="${f1(1-t*.6)}"/>`;
    }
    return out;
  }
  function traceSvg(setup,pr,k){
    const pts=setup.trace.filter(s=>s.k<=k+1e-6).map(s=>pr.proj(s.p));
    if(pts.length<2)return '';
    const d='M'+pts.map(pt).join('L');
    return `<path class="g79-trace-case" d="${d}"/><path class="g79-trace" d="${d}"/>`;
  }
  function insetOpenFace(left){
    // vista superior: línea de objetivo, línea de pies abierta y cara abierta
    return `<g class="g79-inset" transform="translate(12 12)">
      <rect width="96" height="92" rx="10" class="g79-inset-bg"/>
      <path class="g79-ref" d="M10 40H72" marker-end="url(#g79-arrow-ref)"/>
      <path class="g79-inset-feet" d="M14 22L66 14"/>
      <path class="g79-head-case" d="M40 48l13-9" stroke-width="9"/><path class="g79-clubhead" d="M40 48l13-9" stroke-width="6"/>
      <circle class="g79-ball" cx="58" cy="50" r="4"/>
    </g>`;
  }

  const DEFS=`<defs>
    <marker id="g79-arrow-ref" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5 1 9Z" class="g79-ref-head"/></marker>
    <marker id="g79-arrow-flight" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1 1L9 5 1 9Z" class="g79-flight-head"/></marker>
  </defs>`;

  // Reglas SVG (con valores de reserva) para que una lámina funcione también fuera de la aplicación.
  const SVG_STYLE=`<style>
    .g79-svg{font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
    .g79-bg{fill:var(--g79-stage,#E9F0E6)}
    .g79-ground{fill:var(--g79-ground,#DCE6D3)}
    .g79-sand{fill:var(--g79-sand-fill,#E6DBBE)}
    .g79-sand-dots{stroke:var(--g79-sand,#7A6A44);stroke-width:2.2;stroke-linecap:round;opacity:.5;fill:none}
    .g79-lip{fill:var(--g79-ground,#DCE6D3);stroke:var(--g79-sand,#7A6A44);stroke-width:2}
    .g79-shadow{fill:var(--g79-ink,#0E2A20);opacity:.1}
    .g79-ground-line{stroke:var(--g79-sand,#7A6A44);stroke-width:2.5;fill:none}
    .g79-hole{fill:var(--g79-ink,#0E2A20)}
    .g79-fringe-line{stroke:var(--g79-sand,#7A6A44);stroke-width:2;stroke-linecap:round}
    .g79-grass{stroke:var(--g79-ink-muted,#4E6358);stroke-width:1.6;stroke-linecap:round;fill:none}
    .g79-canopy{fill:var(--g79-ink-muted,#4E6358);opacity:.28}
    .g79-trunk{stroke:var(--g79-ink-muted,#4E6358);opacity:.45;stroke-linecap:round}
    .g79-body,.g79-torso{stroke:var(--g79-emerald,#1F6B4A);stroke-linecap:round;stroke-linejoin:round;fill:none}
    .g79-torso{fill:var(--g79-emerald,#1F6B4A)}
    .g79-far{stroke:var(--g79-body-far,#5B9479)}
    .g79-halo{stroke:var(--g79-stage,#E9F0E6);stroke-linecap:round;fill:none}
    .g79-head{fill:var(--g79-emerald,#1F6B4A)}
    .g79-shoe{stroke:var(--g79-ink,#0E2A20);stroke-linecap:round;fill:none}
    .g79-joint{fill:var(--g79-joint,#0E2A20)}
    .g79-hand{fill:var(--g79-emerald,#1F6B4A);stroke:var(--g79-joint,#0E2A20);stroke-width:1.6}
    .g79-shaft{stroke:var(--g79-shaft,#0E2A20);stroke-linecap:round;fill:none}
    .g79-grip{stroke:var(--g79-shaft,#0E2A20);stroke-linecap:round;fill:none}
    .g79-clubhead{stroke:var(--g79-lime,#C6F25E);stroke-linecap:round;fill:none}
    .g79-head-case{stroke:var(--g79-lime-case,#0E2A20);stroke-linecap:round;fill:none}
    .g79-trace{stroke:var(--g79-lime,#C6F25E);stroke-width:3.4;fill:none;stroke-linecap:round;stroke-linejoin:round}
    .g79-trace-case{stroke:var(--g79-lime-case,#0E2A20);stroke-width:6;fill:none;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
    .g79-ref{stroke:var(--g79-water,#2B6592);stroke-width:2;stroke-dasharray:7 5;fill:none;stroke-linecap:round}
    .g79-ref-faint{opacity:.55}
    .g79-ref-strong{stroke-width:2.6;stroke-dasharray:none}
    .g79-ref-head{fill:var(--g79-water,#2B6592)}
    .g79-ghost{stroke:var(--g79-clay,#A8452A);fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:5 4}
    .g79-ghost-club{stroke-dasharray:none}
    ellipse.g79-ghost{stroke-dasharray:none}
    circle.g79-ghost{fill:var(--g79-clay,#A8452A);stroke:none}
    .g79-ball{fill:var(--g79-ball,#FFFFFF);stroke:var(--g79-ink,#0E2A20);stroke-width:1.6}
    .g79-tee{stroke:var(--g79-sand,#7A6A44);stroke-linecap:round}
    .g79-flight{stroke:var(--g79-ink,#0E2A20);stroke-width:2;stroke-dasharray:2 5;stroke-linecap:round;fill:none}
    .g79-flight-head{fill:var(--g79-ink,#0E2A20)}
    .g79-splash{stroke:var(--g79-sand,#7A6A44);stroke-linecap:round;fill:none}
    .g79-label{fill:var(--g79-ink,#0E2A20);font-size:14px;font-weight:600}
    .g79-label-ref{fill:var(--g79-water,#2B6592)}
    .g79-label-clay{fill:var(--g79-clay,#A8452A)}
    .g79-inset-bg{fill:var(--g79-card,#FFFFFF);stroke:var(--g79-line,#C9D6C5)}
    .g79-inset-feet{stroke:var(--g79-ink,#0E2A20);stroke-width:5;stroke-linecap:round;stroke-dasharray:1 9}
  </style>`;

  function sceneSvg(setup,view,k,opts={}){
    const pr=makeProjector(setup,view);
    const pose=poseAt(setup,k);
    const addr=poseAt(setup,0);
    const left=setup.left;
    const phase=opts.phase;
    let g='';
    g+=terrain(setup,pr);
    g+=decorations(setup,pr,false);
    if(opts.refs!==false)g+=references(setup,pr,addr);
    g+=traceSvg(setup,pr,k);
    g+=ballAndFlight(setup,pr,k,true);
    if(opts.layer!=='back'&&!opts.noFigure)g+=figure(setup,pose,pr,'body');
    if(opts.layer==='back')return `${SVG_STYLE}${DEFS}<rect class="g79-bg" width="${W}" height="${H}" rx="0"/><g${left?` transform="matrix(-1 0 0 1 ${W} 0)"`:''}>${g}</g>`;
    if(opts.layer==='front')g='';
    g+=decorations(setup,pr,true);
    if(opts.error&&phase!==undefined){
      const key=setup.phaseKeys[phase];
      const gp=poseAt(setup,key,setup.errors[phase][1]);
      g+=`<g class="g79-ghost-layer">${figure(setup,gp,pr,'ghost')}</g>`;
    }
    if(setup.style==='bunker'&&phase!==undefined&&phase<=1&&pr.front)g+=insetOpenFace(left);
    const mirror=left?` transform="matrix(-1 0 0 1 ${W} 0)"`:'';
    let labels='';
    if(opts.labels!==false){
      const b=setup.ad.ball;
      const gz=groundY(setup,0,b[2]);
      const tq=[b[0]+(pr.front?1.7:5),gz,b[2]];
      if(pr.visible(tq)){
        const tp=pr.proj(tq);
        const x=clamp(left?W-tp[0]:tp[0],40,W-40), y=clamp(tp[1]+(pr.front?22:-8),14,H-8);
        if(tp[0]>-40&&tp[0]<W+40&&tp[1]>-20&&tp[1]<H+20)
          labels+=`<text class="g79-label g79-label-ref" x="${f1(x)}" y="${f1(y)}" text-anchor="middle">Objetivo</text>`;
      }
      if(setup.style==='bunker'&&phase!==undefined&&phase<=1&&pr.front)
        labels+=`<text class="g79-label" x="${left?W-60:60}" y="94" text-anchor="middle">Cara abierta</text>`;
    }
    if(opts.layer==='front')return `<g${mirror}>${g}</g>${opts.overlay||''}${labels}`;
    return `${SVG_STYLE}${DEFS}<rect class="g79-bg" width="${W}" height="${H}" rx="0"/><g${mirror}>${g}</g>${opts.overlay||''}${labels}`;
  }

  /* ---------- Datos para el golfista 3D (Golfer3D) ---------- */
  const r4=v=>Array.isArray(v)?v.map(x=>Math.round(x*1e4)/1e4):Math.round(v*1e4)/1e4;
  function rigPayload(setup,pose,view){
    const pr=makeProjector(setup,view), c=pr.cam;
    const toe=norm(sub(pose.tip,pose.hosel));
    const faceN=norm(cross(toe,pose.s));
    const o={cam:{pos:r4(c.pos),R:r4(c.R),U:r4(c.U),F:r4(c.F),f:r4(c.dist*pr.scale),ox:r4(pr.ox),oy:r4(pr.oy),W,H},
      left:setup.left,slope:r4(setup.slope),crossK:r4(setup.cfg.crossK||0),groundY0:r4(-(setup.cfg.sandSink||0)*.6),
      kind:setup.club.kind,hl:setup.hl,hh:setup.hh,torso:r4(len(sub(pose.S,pose.P))),toe:r4(toe),faceN:r4(faceN),
      lf:{heel:r4(pose.lf.heel),toe:r4(pose.lf.toe)},tf:{heel:r4(pose.tf.heel),toe:r4(pose.tf.toe)}};
    for(const k of ['P','a','e','eh','S','LS','TS','LE','TE','leadHand','trailHand','LH','TH','LK','TK','LA','TA','head','neckBase','butt','hosel','s','G'])o[k]=r4(pose[k]);
    return o;
  }
  const has3D=()=>!!globalThis.Golfer3D?.supported;
  // Herramientas para dibujar medidas encima de la lámina (coordenadas ya espejadas para zurdos).
  function overlayApi(setup,view,k){
    const pr=makeProjector(setup,view);
    const project=p=>{const q=pr.proj(p);return setup.left?[W-q[0],q[1],q[2]]:q;};
    return {project,pose:()=>poseAt(setup,k),addr:()=>poseAt(setup,0),setup,cam:pr.cam,front:pr.front,side:pr.side,top:pr.top,W,H,
      model:()=>globalThis.SwingAnim.model(setup.club,setup.scene,setup.left?'left':'right'),ground:(x,z)=>groundY(setup,x,z)};
  }

  /* ---------- Etiquetas accesibles ---------- */
  const describeView=view=>{
    const name=viewName(view);
    if(name!=='custom')return VIEWS[name].name.toLowerCase();
    const c=toCam(view);
    return `girada ${Math.round(c.az)}° y a ${Math.round(c.el)}° de altura`;
  };
  function ariaLabel(setup,view,phase,error){
    const t=setup.texts[phase];
    return `${setup.club.name}, ${SCENES[setup.scene].toLowerCase()}, vista ${describeView(view)}${setup.left?', zurdo':''}. Fase ${phase+1} de 5, ${PHASES[phase]}: ${t[0]} Control: ${t[1]}${error?' Error común en arcilla: '+setup.errors[phase][0]:''}`;
  }
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* ---------- Lámina estática ---------- */
  function defaultView(scene){return scene==='above'||scene==='below'?'down-the-line':'face-on';}
  function still(club,scene,phase=0,view,opts={}){
    const sc=resolveScene(scene);
    const setup=buildSetup(club,sc,opts.hand);
    const v=(typeof view==='string'&&VIEWS[view])||(view&&typeof view==='object')?toCam(view):toCam(defaultView(sc));
    const ph=clamp(phase|0,0,4);
    const k=setup.phaseKeys[ph];
    const k2=opts.k??k;
    if(view&&typeof view==='object'&&view.zoom){
      const fp=typeof view.focus==='string'?poseAt(setup,k2)[view.focus]:view.focus;
      Object.assign(v,{zoom:view.zoom,focus:Array.isArray(view.focus)||!view.focus?view.focus:fp});
      if(view.offset&&Array.isArray(v.focus))v.focus=add(v.focus,view.offset);
    }
    const o={phase:ph,labels:opts.labels===true,error:!!opts.error,overlay:opts.overlay?.(overlayApi(setup,v,k2),ph)};
    const open=`<svg class="g79-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria??ariaLabel(setup,v,ph,opts.error))}">`;
    if(has3D()&&opts.realistic!==false){
      const pose=poseAt(setup,k2), pr=makeProjector(setup,v);
      const payload=esc(JSON.stringify(rigPayload(setup,pose,v)));
      const fb=`<g class="g79-fallback"${setup.left?` transform="matrix(-1 0 0 1 ${W} 0)"`:''}>${figure(setup,pose,pr,'body')}</g>`;
      const img=`<image data-g79-3d="${payload}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"${setup.left?` transform="matrix(-1 0 0 1 ${W} 0)"`:''}/>`;
      return open+sceneSvg(setup,v,k2,{...o,layer:'back'})+fb+img+sceneSvg(setup,v,k2,{...o,layer:'front'})+'</svg>';
    }
    return open+sceneSvg(setup,v,k2,o)+'</svg>';
  }

  /* ---------- Reproductor interactivo ---------- */
  const ICONS={
    prev:'<path d="M15 6l-6 6 6 6"/>',next:'<path d="M9 6l6 6-6 6"/>',
    play:'<path d="M8 5.5v13l10.5-6.5z" class="g79-icon-fill"/>',pause:'<path d="M8 5.5v13M16 5.5v13"/>'
  };
  const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
  const SEG_MS=[1000,800,620,820];
  const HOLD_MS=[900,900,900,1000,1700];
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function render(container,options={}){
    if(!container)throw new Error('SwingAnim.render: falta el contenedor');
    const st={
      club:options.club??'i7', scene:resolveScene(options.scene), hand:options.hand==='left'?'left':'right',
      cam:toCam(options.view??defaultView(resolveScene(options.scene))), spin:false,
      phase:clamp(options.phase|0,0,4), k:0, speed:1, playing:false, error:false
    };
    let setup=buildSetup(st.club,st.scene,st.hand);
    st.k=setup.phaseKeys[st.phase];
    let raf=0,timer=0,tween=null,alive=true,drawQueued=0,spinRaf=0,drag=null;
    const uid='g79a-'+Math.random().toString(36).slice(2,8);

    container.innerHTML=`<section class="g79-anim" aria-label="Animación técnica del swing">
      <header class="g79-anim__top">
        <div class="g79-anim__title"><strong data-ref="club"></strong><span data-ref="scene"></span></div>
      </header>
      <div class="g79-anim__seg g79-anim__views" role="group" aria-label="Ángulo de cámara">
        ${Object.entries(VIEWS).map(([id,v])=>`<button type="button" data-view="${id}">${v.name}</button>`).join('')}
      </div>
      <div class="g79-anim__stage" data-ref="stage"><svg class="g79-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" data-ref="svg"></svg>
        <span class="g79-anim__hint" aria-hidden="true">Arrastra para girar 360°</span></div>
      <div class="g79-anim__orbit">
        <label><span>Giro <output data-ref="az-out"></output></span><input type="range" min="0" max="359" step="1" data-ref="az" aria-label="Giro de la cámara alrededor del jugador, en grados"></label>
        <label><span>Altura <output data-ref="el-out"></output></span><input type="range" min="0" max="85" step="1" data-ref="el" aria-label="Altura de la cámara, en grados"></label>
        <button type="button" class="g79-btn g79-btn--spin" data-act="spin" aria-pressed="false">Giro automático</button>
      </div>
      <ul class="g79-anim__legend" aria-label="Clave de colores">
        <li><i class="g79-key g79-key--lime" aria-hidden="true"></i>Cabeza del palo</li>
        <li><i class="g79-key g79-key--water" aria-hidden="true"></i>Referencias</li>
        <li data-ref="legend-error" hidden><i class="g79-key g79-key--clay" aria-hidden="true"></i>Error común</li>
      </ul>
      <div class="g79-anim__phases" role="group" aria-label="Fases del swing">
        ${PHASES.map((p,i)=>`<button type="button" class="g79-chip" data-phase="${i}" aria-label="Fase ${i+1}: ${p}"><b>${i+1}</b><span>${p}</span></button>`).join('')}
      </div>
      <div class="g79-anim__controls">
        <button type="button" class="g79-btn g79-btn--icon" data-act="prev" aria-label="Fase anterior">${icon('prev')}</button>
        <button type="button" class="g79-btn g79-btn--play" data-act="play" aria-label="Reproducir" aria-pressed="false">${icon('play')}</button>
        <button type="button" class="g79-btn g79-btn--icon" data-act="next" aria-label="Fase siguiente">${icon('next')}</button>
        <button type="button" class="g79-btn g79-btn--speed" data-act="speed" aria-label="Velocidad 1×, cambiar a 0,5×">1×</button>
        <button type="button" class="g79-btn g79-btn--error" data-act="error" aria-pressed="false" aria-label="Ver error común">Error común</button>
      </div>
      <div class="g79-anim__text" id="${uid}-text" aria-live="polite">
        <p class="g79-anim__phase" data-ref="phase"></p>
        <p class="g79-anim__idea" data-ref="idea"></p>
        <p class="g79-anim__check"><span class="g79-anim__tag">Control</span><span data-ref="check"></span></p>
        <p class="g79-anim__error" data-ref="error" hidden><span class="g79-anim__tag g79-anim__tag--clay">Evita</span><span data-ref="error-text"></span></p>
      </div>
      <p class="g79-anim__note" data-ref="note" hidden></p>
    </section>`;
    const root=container.querySelector('.g79-anim');
    const ref=n=>root.querySelector(`[data-ref="${n}"]`);
    const svg=ref('svg');
    let g3d=null, front=null;
    if(has3D()&&options.realistic!==false){
      front=document.createElementNS('http://www.w3.org/2000/svg','svg');
      front.setAttribute('class','g79-svg g79-front');front.setAttribute('viewBox',`0 0 ${W} ${H}`);front.setAttribute('aria-hidden','true');
      ref('stage').appendChild(front);
      g3d=globalThis.Golfer3D.attach(ref('stage'));
      ref('stage').insertBefore(front,null);
    }

    function draw(){
      if(!alive)return;
      const atPhase=Math.abs(st.k-setup.phaseKeys[st.phase])<1e-3;
      const o={phase:atPhase?st.phase:undefined,error:st.error&&atPhase&&!tween,overlay:options.overlay?.(overlayApi(setup,st.cam,st.k),atPhase?st.phase:undefined)};
      if(g3d){
        svg.innerHTML=sceneSvg(setup,st.cam,st.k,{...o,layer:'back'});
        front.innerHTML=sceneSvg(setup,st.cam,st.k,{...o,layer:'front'});
        g3d.draw(rigPayload(setup,poseAt(setup,st.k),st.cam));
      }else svg.innerHTML=sceneSvg(setup,st.cam,st.k,o);
      svg.setAttribute('aria-label',ariaLabel(setup,st.cam,st.phase,st.error));
    }
    function updateText(){
      const [idea,check]=setup.texts[st.phase];
      ref('club').textContent=setup.club.name;
      ref('scene').textContent=SCENES[setup.scene]+' · '+STYLES[setup.style].name+(setup.left?' · Zurdo':'');
      ref('phase').textContent=`${st.phase+1} de 5 · ${PHASES[st.phase]}`;
      ref('idea').textContent=idea;
      ref('check').textContent=check;
      ref('error').hidden=!st.error;
      ref('legend-error').hidden=!st.error;
      ref('error-text').textContent=setup.errors[st.phase][0];
      const note=setup.note;
      ref('note').hidden=!note;
      if(note)ref('note').innerHTML=`<strong>${esc(note[0])}.</strong> ${esc(note[1])}`;
      root.querySelectorAll('[data-phase]').forEach(b=>{
        const on=+b.dataset.phase===st.phase;
        b.setAttribute('aria-current',on?'step':'false');
        b.classList.toggle('is-active',on);
      });
      updateOrbit();
      const play=root.querySelector('[data-act="play"]');
      play.innerHTML=icon(st.playing?'pause':'play');
      play.setAttribute('aria-label',st.playing?'Pausar':'Reproducir');
      play.setAttribute('aria-pressed',String(st.playing));
      const sp=root.querySelector('[data-act="speed"]');
      sp.textContent=st.speed===1?'1×':'0,5×';
      sp.setAttribute('aria-label',st.speed===1?'Velocidad 1×, cambiar a 0,5×':'Velocidad 0,5×, cambiar a 1×');
      const er=root.querySelector('[data-act="error"]');
      er.setAttribute('aria-pressed',String(st.error));
      er.setAttribute('aria-label',st.error?'Ocultar error común':'Ver error común');
    }
    function updateOrbit(){
      const name=viewName(st.cam);
      root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
      ref('az').value=String(Math.round(st.cam.az));ref('el').value=String(Math.round(st.cam.el));
      ref('az-out').textContent=Math.round(st.cam.az)+'°';ref('el-out').textContent=Math.round(st.cam.el)+'°';
      const sp=root.querySelector('[data-act="spin"]');
      sp.setAttribute('aria-pressed',String(st.spin));
      sp.textContent=st.spin?'Detener giro':'Giro automático';
    }
    function queueDraw(){
      if(drawQueued)return;
      drawQueued=requestAnimationFrame(()=>{drawQueued=0;draw();});
    }
    function setCam(cam,quiet){
      st.cam=toCam(cam);
      if(!quiet)updateOrbit();
      if(!raf)queueDraw();
    }
    function spinStep(last){
      spinRaf=requestAnimationFrame(now=>{
        if(!alive||!st.spin)return;
        const dt=last?Math.min(now-last,80):16;
        st.cam={az:wrap(st.cam.az+dt*.024),el:st.cam.el};
        updateOrbit();
        if(!raf)draw();
        spinStep(now);
      });
    }
    function setSpin(on){
      st.spin=on&&!reduced();
      cancelAnimationFrame(spinRaf);spinRaf=0;
      updateOrbit();
      if(st.spin)spinStep(0);
    }
    function onInput(ev){
      if(ev.target===ref('az')||ev.target===ref('el')){
        if(st.spin)setSpin(false);
        setCam({az:+ref('az').value,el:+ref('el').value});
      }
    }
    function onPointerDown(ev){
      if(ev.button!==undefined&&ev.button!==0)return;
      drag={x:ev.clientX,y:ev.clientY,az:st.cam.az,el:st.cam.el,id:ev.pointerId,moved:false,type:ev.pointerType};
      if(st.spin)setSpin(false);
    }
    function onPointerMove(ev){
      if(!drag||ev.pointerId!==drag.id)return;
      const dx=ev.clientX-drag.x, dy=ev.clientY-drag.y;
      if(!drag.moved){
        if(Math.abs(dx)<6&&Math.abs(dy)<6)return;
        // en pantallas táctiles el desplazamiento vertical sigue moviendo la página
        if(drag.type==='touch'&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
        drag.moved=true;
        try{ref('stage').setPointerCapture(ev.pointerId);}catch{}
        root.classList.add('is-dragging');
      }
      const w=ref('stage').clientWidth||W;
      const turn=dx/w*240*(setup.left?1:-1);
      const lift=drag.type==='touch'?0:dy/w*120;
      setCam({az:drag.az+turn,el:clamp(drag.el+lift,0,85)});
    }
    function onPointerUp(ev){
      if(!drag||ev.pointerId!==drag.id)return;
      drag=null;root.classList.remove('is-dragging');
    }
    function stopTimers(){cancelAnimationFrame(raf);clearTimeout(timer);raf=0;timer=0;tween=null;}
    function tweenTo(phase,ms,done){
      const to=setup.phaseKeys[phase], from=st.k;
      if(reduced()||ms<=0||from===to){st.k=to;st.phase=phase;updateText();draw();done&&done();return;}
      tween={from,to,start:performance.now(),ms:ms/st.speed};
      const stepPhase=phase;
      const frame=now=>{
        if(!alive||!tween)return;
        const t=clamp((now-tween.start)/tween.ms,0,1);
        st.k=lerp(tween.from,tween.to,ease(t));
        // la fase mostrada cambia cuando la animación cruza la mitad del tramo
        if(t>=1){tween=null;st.k=to;st.phase=stepPhase;updateText();draw();done&&done();return;}
        draw();
        raf=requestAnimationFrame(frame);
      };
      raf=requestAnimationFrame(frame);
    }
    function goTo(phase,animate=true){
      phase=clamp(phase,0,4);
      stopTimers();
      const dist=Math.abs(setup.phaseKeys[phase]-st.k);
      tweenTo(phase,animate?Math.min(900,260+dist*260):0);
    }
    function loop(){
      if(!st.playing||!alive)return;
      const hold=HOLD_MS[st.phase]/st.speed;
      timer=setTimeout(()=>{
        if(!st.playing)return;
        if(st.phase===4){st.k=0;st.phase=0;updateText();draw();loop();return;}
        const next=st.phase+1;
        if(reduced()){st.phase=next;st.k=setup.phaseKeys[next];updateText();draw();loop();return;}
        tweenTo(next,SEG_MS[st.phase],loop);
      },reduced()?Math.max(hold,2200):hold);
    }
    function play(){
      if(st.playing)return;
      stopTimers();
      st.playing=true;
      if(st.error){st.error=false;}
      if(st.phase===4){st.phase=0;st.k=0;draw();}
      updateText();
      loop();
    }
    function pause(){
      st.playing=false;stopTimers();
      st.k=setup.phaseKeys[st.phase];
      updateText();draw();
    }
    function onClick(ev){
      const b=ev.target.closest('button');
      if(!b||!root.contains(b))return;
      if(b.dataset.phase!==undefined){pause();goTo(+b.dataset.phase);return;}
      if(b.dataset.view){setSpin(false);setCam(b.dataset.view);draw();return;}
      const act=b.dataset.act;
      if(act==='play'){st.playing?pause():play();}
      else if(act==='prev'){pause();goTo(st.phase-1);}
      else if(act==='next'){pause();goTo(st.phase+1);}
      else if(act==='speed'){st.speed=st.speed===1?.5:1;updateText();}
      else if(act==='spin'){setSpin(!st.spin);}
      else if(act==='error'){if(st.playing)pause();st.error=!st.error;updateText();draw();}
    }
    function onKey(ev){
      if(ev.target.closest?.('button')&&(ev.key===' '||ev.key==='Enter'))return;
      if(ev.target.matches?.('input[type="range"]'))return;
      if(ev.key==='ArrowRight'){ev.preventDefault();pause();goTo(st.phase+1);}
      else if(ev.key==='ArrowLeft'){ev.preventDefault();pause();goTo(st.phase-1);}
    }
    function onVisibility(){if(document.hidden){if(st.playing)pause();if(st.spin)setSpin(false);}}
    root.addEventListener('click',onClick);
    root.addEventListener('keydown',onKey);
    root.addEventListener('input',onInput);
    const stageEl=ref('stage');
    stageEl.addEventListener('pointerdown',onPointerDown);
    stageEl.addEventListener('pointermove',onPointerMove);
    stageEl.addEventListener('pointerup',onPointerUp);
    stageEl.addEventListener('pointercancel',onPointerUp);
    document.addEventListener('visibilitychange',onVisibility);
    updateText();draw();
    if(options.autoplay&&!reduced())play();

    return {
      get phase(){return st.phase;},
      get view(){return viewName(st.cam);},
      get camera(){return {...st.cam};},
      setView:v=>{setSpin(false);setCam(v);draw();},
      play,pause,
      setPhase:i=>{pause();goTo(i,false);},
      redraw:()=>draw(),
      update(o={}){
        const wasPlaying=st.playing; pause();
        if(o.club!==undefined)st.club=o.club;
        if(o.scene!==undefined)st.scene=resolveScene(o.scene);
        if(o.hand!==undefined)st.hand=o.hand==='left'?'left':'right';
        if(o.view!==undefined)st.cam=toCam(o.view);
        setup=buildSetup(st.club,st.scene,st.hand);
        st.k=setup.phaseKeys[st.phase];
        updateText();draw();
        if(wasPlaying)play();
      },
      destroy(){
        g3d?.destroy();
        alive=false;stopTimers();cancelAnimationFrame(spinRaf);cancelAnimationFrame(drawQueued);
        root.removeEventListener('click',onClick);
        root.removeEventListener('keydown',onKey);
        root.removeEventListener('input',onInput);
        document.removeEventListener('visibilitychange',onVisibility);
        container.innerHTML='';
      }
    };
  }

  globalThis.SwingAnim={
    render,still,phases:PHASES.slice(),
    views:Object.fromEntries(Object.entries(VIEWS).map(([id,v])=>[id,{...v}])),
    clubs:Object.fromEntries(Object.entries(CLUBS).map(([id,c])=>[id,c.name])),
    scenes:{...SCENES},
    styleFor:(club,scene)=>styleFor(resolveClub(club),resolveScene(scene)),
    // Medidas del modelo de la animación (metros y grados), para la ficha técnica.
    model:(club,scene,hand)=>{
      const s=buildSetup(club,scene,hand), c=s.cfg, top=s.keys[s.phaseKeys[2]]??{};
      return {style:s.style,styleName:STYLES[s.style].name,stanceWidth:2*c.halfW,ballFromCenter:(c.ballFrac-.5)*2*c.halfW,
        ballFrac:c.ballFrac,ballDistance:s.ad.ball[2],handsForward:c.handsX,spineBend:s.bend,sideTilt:c.side,choke:c.choke,
        openFeet:c.openFeet,faceOpen:c.open,topHip:top.hip,topTurn:top.turn,slope:s.slopeSign,
        phases:s.phaseKeys.map(i=>({hip:s.keys[i]?.hip??0,turn:s.keys[i]?.turn??0,trailHeel:s.keys[i]?.th??0}))};
    },
    lesson:(club,scene,hand)=>{const s=buildSetup(club,scene,hand);return s.texts.map((t,i)=>({phase:PHASES[i],idea:t[0],check:t[1],error:s.errors[i][0]}));}
  };
})();

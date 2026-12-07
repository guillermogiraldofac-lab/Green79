(() => {
  'use strict';

  const ballPositions={bunker:.70,fairbunker:.51,up:.68,down:.40,above:.43,below:.62,rough:.47,tree:.39,fringe:.50};
  const spreads={estrecha:84,media:119,amplia:151};
  function supportFor(club,scene,compatible){
    const balance={side:'even',title:'Apoyo repartido'};
    const front={side:'front',title:'Más apoyo delante'};
    if(compatible){
      switch(scene.id){
        case 'up':
          return {side:'rear',title:'Más apoyo detrás',note:'En subida, el pie trasero queda más bajo. Apóyate un poco más en él y acompaña la pendiente con los hombros.'};
        case 'down':
          return {...front,note:'En bajada, el pie delantero queda más bajo. Lleva algo más de apoyo a ese pie y acompaña la pendiente con los hombros.'};
        case 'bunker':
          return {...front,note:'En un búnker cercano con arena blanda, afirma ambos pies y mantén algo más de apoyo en el delantero.'};
        case 'fairbunker':
          return {...balance,note:'En un búnker de calle, busca un apoyo estable en ambos pies y conserva la altura de tu postura para pegar primero la bola.'};
        case 'above':
          return {...balance,note:'Con la bola por encima de los pies, flexiona suavemente las rodillas hacia la ladera y acorta el agarre para mantener el equilibrio.'};
        case 'below':
          return {...balance,note:'Con la bola por debajo de los pies, separa un poco más la base y lleva la cadera hacia atrás sin quedarte sobre los talones.'};
        case 'rough':
          return {...front,note:'Si la bola está hundida, empieza con una base firme y algo más de apoyo en el pie delantero para controlar la entrada del palo.'};
        case 'fringe':
          if(club.id!=='putter')return {...front,note:'Para un chip rodado, estrecha la base y deja algo más de apoyo en el pie delantero.'};
          break;
        case 'tree':
          return {...front,note:'Para un golpe bajo de recuperación, usa una base compacta y un apoyo ligeramente delantero.'};
      }
    }
    if(club.id==='driver')return {...balance,note:'Reparte el apoyo en ambos pies y deja el hombro trasero un poco más bajo. Esa inclinación no exige cargar todo el peso atrás.'};
    if(club.id==='putter')return {...balance,note:'Reparte el apoyo y deja las piernas tranquilas para que se muevan los hombros y los brazos.'};
    if(club.group==='Wedges'&&scene.id!=='tee')return {...front,note:'Para el pitch parcial, deja algo más de apoyo en el pie delantero y conserva el equilibrio al girar.'};
    return {...balance,note:'Empieza con apoyo estable en ambos pies, rodillas suaves y presión repartida entre la parte delantera y trasera de cada planta.'};
  }

  function stanceFor(club,scene,compatible){
    const chip=scene.id==='fringe'&&club.id!=='putter';
    const adjusted=compatible && !(scene.id==='fringe'&&club.id==='putter');
    const ball=(adjusted?ballPositions[scene.id]:undefined)??club.ball;
    let width=scene.id==='fringe'&&club.id==='putter'?'estrecha':club.width;
    if (adjusted){
      if (['below','bunker'].includes(scene.id)) width='amplia';
      if (chip || scene.id==='tree' || (scene.id==='fringe'&&club.id==='putter')) width='estrecha';
      if (scene.id==='fairway'&&club.group==='Wedges') width='estrecha';
    }
    const open=adjusted&&scene.id==='bunker';
    const position=ball>.80?'En el talón delantero':ball>.60?'Adelantada':ball<.46?'Algo atrasada':'Cerca del centro';
    return {ball,width,open,position,slope:adjusted&&['up','down'].includes(scene.id)?scene.id:null,support:supportFor(club,scene,compatible),terrain:open||(compatible&&scene.id==='fairbunker')?'sand':'grass'};
  }

  function shoe(x,y,rotation,flip,lead){
    return '<g transform="translate('+x+' '+y+') rotate('+rotation+') scale('+flip+' 1)">'+
      '<path d="M-22 20C-29 5-31-12-25-25c4-12 17-16 30-11 10 4 19 12 21 27l1 24c0 9-4 18-14 20l-17 1c-9 0-15-6-18-16Z" transform="translate(0 4)" fill="#17382b" opacity=".20"/>'+
      '<path d="M-22 20C-29 5-31-12-25-25c4-12 17-16 30-11 10 4 19 12 21 27l1 24c0 9-4 18-14 20l-17 1c-9 0-15-6-18-16Z" fill="'+(lead?'#fbfdef':'#f6f9f4')+'" stroke="#335c45" stroke-width="2.2"/>'+
      '<path d="M-25-15c15 6 33 4 49-2M-20 21c13-5 29-4 44 0" fill="none" stroke="#8ba491" stroke-width="2"/>'+
      '<path d="M-12-13C-4-10 4-10 13-13L12 9C4 12-4 12-10 9Z" fill="'+(lead?'#c7e06f':'#d9e7d8')+'" stroke="#6b8c70" stroke-width="1.3"/>'+
      '<path d="m-9-8 18 0m-17 6 16 0m-15 6 14 0" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round"/></g>';
  }

  function supportHalo(x,y,level){
    const [radius,fill,border]=level==='more'?[43,'#d1e776','#54833c']:
      level==='less'?[29,'#dce7d7','#768e78']:[36,'#cedeaf','#648852'];
    return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+radius+'" ry="43" fill="'+fill+'" stroke="'+border+'" stroke-width="1.8" stroke-dasharray="5 4"/>';
  }

  function feet(stance,left){
    const sign=left?1:-1;
    const spread=spreads[stance.width];
    const front=280+sign*spread;
    const rear=280-sign*spread;
    const bx=280+sign*(stance.ball-.5)*2*spread;
    const fy=stance.open?174:161;
    const ground=stance.terrain==='sand'?'#f2e7cd':'#e7f0e2';
    const side=stance.support.side;
    const frontLevel=side==='front'?'more':side==='rear'?'less':'even';
    const rearLevel=side==='rear'?'more':side==='front'?'less':'even';
    const weightLabels={even:'Apoyo similar',more:'Más apoyo',less:'Menos apoyo'};
    const title='Vista superior. '+stance.position+'. Base '+stance.width+'. '+stance.support.title+'. '+(left?'Zurdo.':'Diestro.');

    return '<svg class="feet-illustration" viewBox="0 0 560 281" role="img" aria-label="'+title+'" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><pattern id="stance-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0h20" fill="none" stroke="#4e715a" opacity=".13"/></pattern></defs>'+
      '<rect width="560" height="281" fill="'+ground+'"/><rect width="560" height="281" fill="url(#stance-grid)"/>'+
      '<rect x="20" y="17" width="520" height="245" rx="17" fill="none" stroke="#79947c" opacity=".45"/>'+
      '<path d="M60 76H500" stroke="#2e5c44" stroke-width="2.7" stroke-linecap="round"/>'+
      '<path d="'+(left?'m489 67 12 9-12 9':'m71 67-12 9 12 9')+'" fill="none" stroke="#2e5c44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<text x="'+(left?493:67)+'" y="49" text-anchor="'+(left?'end':'start')+'" class="svg-label">Objetivo</text>'+
      '<text x="'+(left?'67':'493')+'" y="39" text-anchor="'+(left?'start':'end')+'" class="svg-center">Vista superior</text>'+
      '<path d="M280 94v105" stroke="#66816b" stroke-width="1.5" stroke-dasharray="5 5"/>'+
      '<path d="M'+front+' '+fy+'L'+rear+' 161" stroke="#63836c" stroke-width="2" stroke-dasharray="7 5"/>'+
      '<path d="M'+bx+' 114v11" stroke="#9d633f" stroke-width="2" stroke-dasharray="4 3"/>'+
      '<circle cx="'+bx+'" cy="76" r="19" fill="#cfdf90" opacity=".54"/><circle cx="'+bx+'" cy="76" r="11" fill="#fff" stroke="#315a41" stroke-width="2.2"/>'+
      '<path d="M'+(bx-4)+' 75h1m4-3h1m-3 8h1" stroke="#a9bdab" stroke-width="2" stroke-linecap="round"/>'+
      '<text x="'+bx+'" y="109" text-anchor="middle" class="svg-label">Bola</text>'+
      supportHalo(front,fy,frontLevel)+supportHalo(rear,161,rearLevel)+
      shoe(front,fy,left?17:-17,left?-1:1,true)+shoe(rear,161,left?-7:7,left?1:-1,false)+
      '<text x="'+front+'" y="226" text-anchor="middle" class="svg-label">Pie delantero</text>'+
      '<text x="'+rear+'" y="226" text-anchor="middle" class="svg-label">Pie trasero</text>'+
      '<text x="'+front+'" y="247" text-anchor="middle" class="svg-support">'+weightLabels[frontLevel]+'</text>'+
      '<text x="'+rear+'" y="247" text-anchor="middle" class="svg-support">'+weightLabels[rearLevel]+'</text>'+
      '<text x="280" y="228" text-anchor="middle" class="svg-center">Centro</text></svg>';
  }

  function slope(stance,left){
    const up=stance.slope==='up';
    const target=left?1:-1;
    const rise=up?target:-target;
    const shoulder=rise===1?'M164 129 365 71':'M164 71 365 129';
    const groundY=x=>Math.round(232-(x-280)*rise*.29);
    const spread=spreads[stance.width]*.88;
    const lowX=Math.round(280-spread*rise),highX=Math.round(280+spread*rise);
    const ballX=Math.round(280+2*spread*(stance.ball-.5)*target);
    const lowY=groundY(lowX),highY=groundY(highX),ballY=groundY(ballX)-8;
    const leftFoot=280-spread,rightFoot=280+spread;
    const [leftFootY,rightFootY]=[groundY(leftFoot),groundY(rightFoot)];
    const label=up?'Subida':'Bajada';
    const objectiveX=left?447:113;
    const arrow=left?'M484 49h35m-10-8 10 8-10 8':'M76 49H41m10-8-10 8 10 8';
    return `<svg class="feet-illustration slope-illustration" viewBox="0 0 560 340" role="img" aria-label="${label}. Hombros paralelos al terreno. Más apoyo en el pie inferior y bola cerca del pie alto." xmlns="http://www.w3.org/2000/svg">
      <rect width="560" height="340" fill="#eef4e8"/>
      <path d="M20 ${groundY(20)} 540 ${groundY(540)}V296H20Z" fill="#bdcfa3"/>
      <path d="M20 ${groundY(20)} 540 ${groundY(540)}" fill="none" stroke="#43694c" stroke-width="3"/>
      <text x="280" y="52" text-anchor="middle" class="svg-label">${label}</text>
      <text x="${objectiveX}" y="55" text-anchor="middle" class="svg-center">Objetivo</text>
      <path d="${arrow}" fill="none" stroke="#2e5c44" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="${lowX}" cy="${lowY-3}" rx="36" ry="9" fill="#d2e86d" stroke="#3b6944" stroke-width="2"/>
      <ellipse cx="${highX}" cy="${highY-3}" rx="27" ry="7" fill="#dce7d3" stroke="#6a896a" stroke-width="2"/>
      <circle cx="${280-rise*18}" cy="74" r="22" fill="#315841"/>
      <path d="M${280-rise*28} 112 280 169 238 ${leftFootY-60} ${leftFoot} ${leftFootY-8}M280 169 324 ${rightFootY-60} ${rightFoot} ${rightFootY-8}" fill="none" stroke="#315841" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${280-rise*28} 110l${45*rise} 35 3 24" fill="none" stroke="#638754" stroke-width="9" stroke-linecap="round"/>
      <path d="M${283+17*rise} 168 ${ballX} ${ballY-3}" fill="none" stroke="#4a6351" stroke-width="3"/>
      <path d="${shoulder}" fill="none" stroke="#426e50" stroke-width="2.5" stroke-dasharray="6 5"/>
      <circle cx="${ballX}" cy="${ballY}" r="6" fill="white" stroke="#345840" stroke-width="2"/>
      <text x="${ballX+rise*37}" y="${ballY-12}" text-anchor="middle" class="svg-center">Bola</text>
      <path d="M${lowX} ${lowY+8}V302M${highX} ${highY+8}V302" fill="none" stroke="#4a7152" stroke-width="2" stroke-dasharray="4 4"/>
      <text x="${lowX}" y="326" text-anchor="middle" class="svg-label">Pie bajo · más apoyo</text>
      <text x="${highX}" y="326" text-anchor="middle" class="svg-center">Pie alto</text>
    </svg>`;
  }


  function crossSlope(above){
    const feetY=above?197:150, ballY=above?128:214;
    const hipY=feetY-68, shouldersY=hipY-39;
    const handsY=above?122:148;
    const hipX=above?204:213;
    const groundAt=x=>feetY+3+(ballY+10-(feetY+3))*(x-167)/214;
    const leftGround=Math.round(groundAt(20)),rightGround=Math.round(groundAt(540));
    const label=above?'Bola al nivel de terreno más alto':'Bola al nivel de terreno más bajo';
    return `<svg class="feet-illustration scene-diagram" viewBox="0 0 560 278" role="img" aria-label="${label}. Vista desde detrás, hacia la bola." xmlns="http://www.w3.org/2000/svg">
      <rect width="560" height="278" rx="16" fill="#eef4e8"/>
      <text x="28" y="41" class="scene-text">Vista desde detrás</text>
      <path d="M20 ${leftGround}L540 ${rightGround}V278H20Z" fill="#bbcfac"/>
      <path d="M20 ${leftGround}L540 ${rightGround}" stroke="#477451" stroke-width="4"/>
      <path d="M164 ${feetY-4}l31-6M142 ${feetY-1}l29-4" stroke="#315844" stroke-width="8" stroke-linecap="round"/>
      <path d="M167 ${feetY-14} 198 ${feetY-44} ${hipX} ${hipY} 247 ${shouldersY}" fill="none" stroke="#315844" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M245 ${shouldersY}l31 9 22 ${handsY-shouldersY-9}" fill="none" stroke="#638754" stroke-width="11" stroke-linecap="round"/>
      <circle cx="260" cy="${shouldersY-17}" r="15" fill="#315844"/>
      <path d="M298 ${handsY}L370 ${ballY+6}" fill="none" stroke="#4c5c50" stroke-width="4"/>
      <circle cx="381" cy="${ballY}" r="10" fill="#fff" stroke="#244e37" stroke-width="3"/>
      <path d="M396 ${ballY}h66M207 ${feetY}h255" stroke="#426b4c" stroke-width="2" stroke-dasharray="6 5"/>
      <path d="M450 ${Math.min(ballY,feetY)+3}V${Math.max(ballY,feetY)-3}" stroke="#456348" stroke-width="2"/>
      <text x="467" y="${ballY+6}" class="scene-text">Bola</text>
      <text x="467" y="${feetY+6}" class="scene-text">Pies</text>
    </svg>`;
  }

  const fieldShapes={
    tee:'M0 182H560V261H0Z',
    fairway:'M0 189Q120 185 267 189T560 187V261H0Z',
    rough:'M0 202Q180 195 280 198T560 199V261H0Z',
    fringe:'M0 183H222L252 189H560V261H0Z',
    bunker:'M0 124Q82 118 132 153L168 178Q187 192 238 193H560V261H0Z',
    fairbunker:'M0 151Q81 155 148 174L174 186Q196 194 236 194H560V261H0Z',
    tree:'M0 187Q120 186 267 186T560 190V261H0Z',
    green:'M0 188H560V261H0Z'
  };
  const overhang='<path d="M0 4H122Q231 3 250 58Q292 67 268 101Q238 121 181 93Q141 114 105 97Q73 115 29 80L0 88Z" fill="#739b69"/><path d="M38 191 53 74l22-16 12 12-16 30-12 90Z" fill="#76664c"/>';
  const grasses=Array.from({length:30},(_,i)=>{
    const x=7+i*19,y=183+(i%3)*3;
    return `M${x} 202q5-11 8-${202-y}m-8 ${202-y}q-3-12-8-${202-y+5}`;
  }).join(' ');
  function contact(scene,club,stance,left){
    const id=scene.id;
    if(id==='up'||id==='down')return slope(stance,left);
    if(id==='above'||id==='below')return crossSlope(id==='above');
    const shape=fieldShapes[id],mirror=left?'translate(560 0) scale(-1 1)':'';
    const roll=club.id==='putter',near=id==='bunker',sand=stance.terrain==='sand';
    const raised=id==='tee';
    const ballY=raised?(club.id==='driver'?150:169):({rough:188,bunker:183,fairbunker:184,tree:177}[id]??179);
    const impact=near?335:300;
    const travel=roll?`M289 ${ballY+1}H120`:near?`M300 ${ballY}Q235 68 104 93`:
      id==='fringe'?`M300 ${ballY}Q263 ${ballY-22} 226 ${ballY+3}H113`:
      id==='tree'?`M300 ${ballY}Q204 133 114 153`:`M300 ${ballY}Q206 ${raised?99:92} 102 105`;
    const approach=roll?`M444 ${ballY}H314`:near?'M440 113Q375 126 335 191':
      club.id==='driver'?'M444 174Q363 189 305 152':`M447 ${ballY-59}Q365 ${ballY-33} 310 ${ballY-5}`;
    const pin=near||['fringe','green'].includes(id);
    const grass=id==='rough'?`<path d="${grasses}" fill="none" stroke="#527541" stroke-width="3" stroke-linecap="round"/>`:'';
    const edge=near||id==='fairbunker'?'<path d="M0 182 160 182 185 204 0 218Z" fill="#91ab70" opacity=".42"/>':'';
    return `<svg class="feet-illustration scene-diagram" viewBox="0 0 560 261" role="img" aria-label="${scene.name}. Trayectoria orientativa y punto de contacto." xmlns="http://www.w3.org/2000/svg">
      <rect width="560" height="261" rx="16" fill="#edf4e8"/>
      <g transform="${mirror}">
        <path d="${shape}" fill="${sand?'#e7d5ad':'#b8d0a5'}" stroke="${sand?'#9b835c':'#547651'}" stroke-width="3"/>
        <path d="M0 222H560M0 242H560" stroke="${sand?'#b9a072':'#8fab86'}" stroke-width="2" stroke-dasharray="5 7" opacity=".55"/>
        ${edge}${grass}${id==='tree'?overhang:''}
        ${id==='fringe'?'<path d="M224 183l28 7 11 71h-31Z" fill="#86ac71"/>':''}
        ${id==='green'?'<path d="M0 201h560M0 214h560" stroke="#7d9e71" stroke-width="2" opacity=".45"/>':''}
        ${pin?'<path d="M90 184V93l40 10-40 16" fill="#537451" stroke="#34543d" stroke-width="3"/><ellipse cx="90" cy="186" rx="18" ry="5" fill="#587b52"/>':''}
        ${raised?`<path d="M300 ${ballY+9}V182m-11-1h22" stroke="#a37247" stroke-width="3"/>`:''}
        <path d="${approach}" fill="none" stroke="#637554" stroke-width="3" stroke-dasharray="5 6"/>
        <path d="${travel}" fill="none" stroke="#28664a" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${impact}" cy="${near?189:ballY}" r="18" fill="#d9e888" opacity=".85"/>
        <circle cx="300" cy="${ballY}" r="10" fill="#fff" stroke="#2d533a" stroke-width="3"/>
        ${near?'<path d="M338 189q-14-21-35-17m45 17q-9-30-24-30" fill="none" stroke="#976b46" stroke-width="2.5" stroke-dasharray="3 4"/>':''}
        <path d="M435 74H125m10-8-10 8 10 8" stroke="#55765a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
      <text x="280" y="60" text-anchor="middle" class="scene-text">Hacia el objetivo</text>
      <text x="${left?242:318}" y="${ballY-17}" text-anchor="${left?'end':'start'}" class="scene-label">Bola</text>
      ${near?`<text x="${left?202:358}" y="245" text-anchor="${left?'end':'start'}" class="scene-label">Arena primero</text>`:''}
    </svg>`;
  }

  globalThis.SwingGraphics={stanceFor,feet,slope,contact};
})();

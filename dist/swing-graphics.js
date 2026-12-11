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
    const [radius,fill,border]=level==='more'?[47,'#e9ed9b','#57743c']:
      level==='less'?[34,'#e1e9dc','#718778']:[39,'#d8e8c5','#5d805b'];
    return `<ellipse cx="${x}" cy="${y}" rx="${radius}" ry="45" fill="${fill}" stroke="${border}" stroke-width="2" stroke-dasharray="4 4"/>`;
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

    return `<svg class="feet-illustration" viewBox="0 0 560 274" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="stance-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24V0h24" fill="none" stroke="#355c49" opacity=".12"/></pattern>
        <linearGradient id="stance-plan" x2="0%" y2="100%"><stop stop-color="#fff" stop-opacity=".72"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <path d="M0 0H560V274H0Z" fill="${ground}"/>
      <path d="M0 0H560V274H0Z" fill="url(#stance-plan)"/>
      <rect x="18" y="13" width="524" height="246" rx="12" fill="url(#stance-grid)" stroke="#77917b" stroke-opacity=".32"/>
      <path d="M61 70H499" stroke="#365d47" stroke-width="2" stroke-dasharray="6 5"/>
      <path d="${left?'m487 61 13 9-13 9':'m73 61-13 9 13 9'}" fill="none" stroke="#234e3a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="${left?493:67}" y="43" text-anchor="${left?'end':'start'}" class="stance-svg-label">Objetivo</text>
      <path d="M280 90v120M${front} ${fy}L${rear} 161" stroke="#54735a" stroke-width="2" stroke-dasharray="5 6" opacity=".70"/>
      <path d="M${bx} 117V137" stroke="#8c591d" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="${bx}" cy="70" r="19" fill="#f3efb0" stroke="#8c782f" stroke-width="1.5"/>
      <circle cx="${bx}" cy="70" r="11" fill="#fff" stroke="#284d3d" stroke-width="2.2"/>
      <text x="${bx}" y="111" text-anchor="middle" class="stance-svg-label">Bola</text>
      ${supportHalo(front,fy,frontLevel)}${supportHalo(rear,161,rearLevel)}
      ${shoe(front,fy,left?17:-17,left?-1:1,true)}${shoe(rear,161,left?-7:7,left?1:-1,false)}
      <text x="${front}" y="225" text-anchor="middle" class="stance-svg-label">Pie delantero</text>
      <text x="${rear}" y="225" text-anchor="middle" class="stance-svg-label">Pie trasero</text>
      <text x="${front}" y="251" text-anchor="middle" class="stance-svg-note">${weightLabels[frontLevel]}</text>
      <text x="${rear}" y="251" text-anchor="middle" class="stance-svg-note">${weightLabels[rearLevel]}</text>
    </svg>`;
  }

  function landscape(height){
    return `<defs>
      <linearGradient id="stance-sky" x2="0%" y2="100%"><stop stop-color="#dfeae1"/><stop offset="1" stop-color="#f8f5e9"/></linearGradient>
      <linearGradient id="stance-turf" x2="0%" y2="100%"><stop stop-color="#bad09d"/><stop offset="1" stop-color="#87ad78"/></linearGradient>
      <linearGradient id="stance-sand" x2="0%" y2="100%"><stop stop-color="#f1dfb7"/><stop offset="1" stop-color="#d3b181"/></linearGradient>
      <pattern id="stance-grain" width="32" height="17" patternUnits="userSpaceOnUse">
        <path d="M3 4h2m17 1h4M12 13h3m12 2h2" stroke="#3d5340" stroke-width="1.2" stroke-linecap="round" opacity=".19"/>
        <path d="M8 6h2m8 8h3M30 9h2" stroke="#fffcf0" stroke-width="1.2" stroke-linecap="round" opacity=".49"/>
      </pattern>
    </defs>
    <path d="M0 0H560V${height}H0Z" fill="url(#stance-sky)"/>
    <path d="M0 128Q75 85 146 112T290 124Q378 120 425 91T560 119V${height}H0Z" fill="#c6d9c4"/>
    <path d="M0 151Q56 143 104 154T231 153Q320 134 390 154T560 137V${height}H0Z" fill="#b3caac"/>`;
  }

  function surface(shape,sand=false){
    return `<path d="${shape}" fill="url(#stance-${sand?'sand':'turf'})"/>
      <path d="${shape}" fill="url(#stance-grain)"/>`;
  }

  function slope(stance,left){
    const up=stance.slope==='up';
    const target=left?1:-1;
    const rise=up?target:-target;
    const groundY=x=>Math.round(231-(x-280)*rise*.21);
    const spread=spreads[stance.width]*.40;
    const lowX=Math.round(280-spread*rise),highX=Math.round(280+spread*rise);
    const ballX=Math.round(280+2*spread*(stance.ball-.5)*target);
    const lowY=groundY(lowX),highY=groundY(highX),ballY=groundY(ballX)-6;
    const leftFoot=Math.round(280-spread),rightFoot=Math.round(280+spread);
    const [leftY,rightY]=[groundY(leftFoot),groundY(rightFoot)];
    const shoulderY=x=>Math.round(113-(x-280)*rise*.21);
    const hips=280-rise*11;
    const head=280-rise*14;
    const leftKnee=Math.round((hips+leftFoot)/2-5);
    const rightKnee=Math.round((hips+rightFoot)/2+5);
    const heels=[leftFoot,rightFoot].map(x=>`M${x-13} ${groundY(x-13)-4}L${x+10} ${groundY(x+10)-4}`).join(' ');
    const side=rise===1?'scale(-1 1)':'';
    const lowLabel=up?'Pie trasero':'Pie delantero';
    const shoulderLine=`M180 ${shoulderY(180)}L380 ${shoulderY(380)}`;
    const grade=`M0 ${groundY(0)}L560 ${groundY(560)}`;
    const handsX=280+(ballX-280)*.55;
    return `<svg class="feet-illustration slope-illustration" viewBox="0 0 560 328" role="img" aria-label="${up?'Subida':'Bajada'}. Hombros paralelos al terreno. Más apoyo en el pie inferior y bola cerca del pie alto." xmlns="http://www.w3.org/2000/svg">
      ${landscape(328)}
      ${surface(grade+'V328H0Z')}
      <path d="${grade}" fill="none" stroke="#486e4d" stroke-width="3"/>
      <text x="${left?533:27}" y="34" text-anchor="${left?'end':'start'}" class="stance-svg-label">${left?'Objetivo →':'← Objetivo'}</text>
      <ellipse cx="${lowX}" cy="${lowY}" rx="30" ry="11" transform="rotate(${-16*rise} ${lowX} ${lowY})" fill="#f6ef9c" stroke="#655d23" stroke-width="2"/>
      <ellipse cx="${highX}" cy="${highY}" rx="22" ry="8" transform="rotate(${-16*rise} ${highX} ${highY})" fill="#dee9c8" stroke="#69865e" stroke-width="2"/>
      <path d="M${hips-11} ${shoulderY(hips-11)+44}L${leftKnee} ${groundY(leftKnee)-38} ${leftFoot} ${leftY-8}M${hips+11} ${shoulderY(hips+11)+44}L${rightKnee} ${groundY(rightKnee)-38} ${rightFoot} ${rightY-8}" fill="none" stroke="#24473c" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${heels}" fill="none" stroke="#f8f5e8" stroke-width="8" stroke-linecap="round"/>
      <path d="M${head} 86L${head} 103" stroke="#bd895f" stroke-width="14"/>
      <path d="M243 ${shoulderY(243)}Q${head} 92 317 ${shoulderY(317)}L${hips+20} ${shoulderY(hips+20)+47}Q${hips} 171 ${hips-20} ${shoulderY(hips-20)+47}Z" fill="#365f4c" stroke="#24473c" stroke-width="2"/>
      <circle cx="${head}" cy="80" r="17" fill="#bd895f" stroke="#375044" stroke-width="2"/>
      <path d="M-17 1Q-20-21 1-22Q16-22 18-4L30 1Q17 6 0 3Z" transform="translate(${head} 76) ${side}" fill="#f7f2e0" stroke="#365649" stroke-width="2"/>
      <path d="M252 ${shoulderY(252)+8}L${handsX-16} 146 ${handsX} 174M310 ${shoulderY(310)+8}L${handsX+13} 145 ${handsX} 174" fill="none" stroke="#bd895f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${handsX} 175L${ballX+10*rise} ${ballY+3}l${-7*rise} 2" fill="none" stroke="#304b3f" stroke-width="4" stroke-linecap="round"/>
      <path d="${shoulderLine}" fill="none" stroke="#fff9e7" stroke-width="7" opacity=".9"/>
      <path d="${shoulderLine}" fill="none" stroke="#235a46" stroke-width="3" stroke-dasharray="8 5"/>
      <circle cx="${ballX}" cy="${ballY}" r="6" fill="#fff" stroke="#294b3d" stroke-width="2"/>
      <path d="M${ballX} ${ballY+8}V${ballY+26}" stroke="#385844" stroke-width="2"/>
      <text x="${ballX}" y="${ballY+49}" text-anchor="middle" class="stance-svg-label">Bola</text>
      <path d="M${lowX} ${lowY+12}V286" fill="none" stroke="#605a2b" stroke-width="2" stroke-dasharray="4 4"/>
      <text x="${lowX}" y="311" text-anchor="middle" class="stance-svg-label">${lowLabel}</text>
    </svg>`;
  }

  function crossSlope(above){
    const feetY=above?197:150, ballY=above?128:214;
    const hipY=feetY-64, shouldersY=hipY-(above?47:35);
    const hipX=above?166:158;
    const shoulderX=above?213:210;
    const handsX=above?244:239;
    const handsY=above?shouldersY+27:shouldersY+50;
    const groundAt=x=>feetY+3+(ballY+10-(feetY+3))*(x-167)/214;
    const leftGround=Math.round(groundAt(20)),rightGround=Math.round(groundAt(540));
    const label=above?'Bola al nivel de terreno más alto':'Bola al nivel de terreno más bajo';
    const grade=`M20 ${leftGround}L540 ${rightGround}`;
    return `<svg class="feet-illustration scene-diagram" viewBox="0 0 560 266" role="img" aria-label="${label}. Vista desde detrás, hacia la bola." xmlns="http://www.w3.org/2000/svg">
      ${landscape(266)}
      <path d="${grade}L560 ${groundAt(560)}V266H0V${groundAt(0)}Z" fill="url(#stance-turf)"/>
      <path d="${grade}L560 ${groundAt(560)}V266H0V${groundAt(0)}Z" fill="url(#stance-grain)"/>
      <path d="M0 ${groundAt(0)}L20 ${leftGround}M540 ${rightGround}L560 ${groundAt(560)}" stroke="#486e4d" stroke-width="3"/>
      <path d="${grade}" stroke="#486e4d" stroke-width="3"/>
      <path d="M164 ${feetY-4}l31-6M144 ${feetY-1}l29-4" stroke="#375648" stroke-width="12" stroke-linecap="round"/>
      <path d="M164 ${feetY-5}l29-6M144 ${feetY-2}l29-4" stroke="#fcf8e6" stroke-width="7" stroke-linecap="round"/>
      <path d="M176 ${feetY-13}L187 ${feetY-36} ${hipX+10} ${hipY}" fill="none" stroke="#416655" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M157 ${feetY-13}L175 ${feetY-35} ${hipX} ${hipY}" fill="none" stroke="#23483c" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M${shoulderX+8} ${shouldersY-14}L${shoulderX-1} ${shouldersY+2}" stroke="#bf8d68" stroke-width="12" stroke-linecap="round"/>
      <path d="M${hipX-13} ${hipY-5}Q${hipX-4} ${shouldersY+10} ${shoulderX-10} ${shouldersY-6}Q${shoulderX+8} ${shouldersY-12} ${shoulderX+15} ${shouldersY+3}L${hipX+12} ${hipY+10}Z" fill="#39644e" stroke="#244b3c" stroke-width="2"/>
      <path d="M${shoulderX+4} ${shouldersY+6}L${shoulderX+15} ${shouldersY+22} ${handsX} ${handsY}" fill="none" stroke="#bf8d68" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${shoulderX+14}" cy="${shouldersY-16}" r="13" fill="#c19069" stroke="#3c5549" stroke-width="2"/>
      <path d="M${shoulderX+1} ${shouldersY-18}q-2-17 14-17 12 0 14 14l11 7-13 1Z" fill="#fcf7e8" stroke="#416150" stroke-width="2"/>
      <path d="M${handsX} ${handsY}L365 ${ballY+7}h8" fill="none" stroke="#314f40" stroke-width="4" stroke-linecap="round"/>
      <circle cx="381" cy="${ballY}" r="10" fill="#fff" stroke="#294b3d" stroke-width="2.5"/>
      <path d="M396 ${ballY}h62M204 ${feetY}h254M450 ${ballY}V${feetY}" fill="none" stroke="#345a46" stroke-width="2" stroke-dasharray="5 5"/>
      <text x="467" y="${ballY+6}" class="stance-svg-label">Bola</text>
      <text x="467" y="${feetY+6}" class="stance-svg-label">Pies</text>
    </svg>`;
  }

  const fieldShapes={
    tee:'M0 182H560V248H0Z',
    fairway:'M0 189Q120 185 267 189T560 187V248H0Z',
    rough:'M0 202Q180 195 280 198T560 199V248H0Z',
    fringe:'M0 183H222L252 189H560V248H0Z',
    bunker:'M0 124Q82 118 132 153L168 178Q187 192 238 193H560V248H0Z',
    fairbunker:'M0 151Q81 155 148 174L174 186Q196 194 236 194H560V248H0Z',
    tree:'M0 187Q120 186 267 186T560 190V248H0Z',
    green:'M0 188H560V248H0Z'
  };
  const overhang=`<path d="M0 0H242Q277 10 269 31Q292 48 261 66Q246 82 215 64Q194 89 162 72Q138 99 101 84Q92 108 55 98L0 112Z" fill="#527c60"/>
    <path d="M0 0H222Q252 9 236 27Q239 53 205 42Q174 68 143 52Q132 74 93 63Q74 86 40 77L0 92Z" fill="#325d48"/>
    <path d="M30 187Q39 133 35 83L13 53 28 49 52 74 80 51 96 56 56 99Q59 150 51 188Z" fill="#715e46"/>
    <path d="M38 184Q49 128 46 94L25 55" fill="none" stroke="#9c8460" stroke-width="3"/>`;
  const grasses=Array.from({length:35},(_,i)=>{
    const x=4+i*16, base=202+(i%3), blade=12+(i*7)%17;
    return `M${x} ${base}q2-12 7-${blade}m-7 ${blade}q-4-11-8-${blade-3}`;
  }).join(' ');

  function contact(scene,club,stance,left,motion){
    const id=scene.id;
    if(id==='up'||id==='down')return slope(stance,left);
    if(id==='above'||id==='below')return crossSlope(id==='above');
    const mirror=left?'translate(560 0) scale(-1 1)':'';
    const roll=club.id==='putter',near=id==='bunker',sand=stance.terrain==='sand';
    const raised=id==='tee';
    const ballY=raised?(club.id==='driver'?150:169):({rough:188,bunker:183,fairbunker:184,tree:177}[id]??179);
    const impactX=near?335:309, impactY=near?193:ballY+3;
    const travel=roll?`M289 ${ballY+5}H113`:near?`M300 ${ballY}Q236 47 107 82`:
      id==='fringe'?`M300 ${ballY}Q260 148 218 ${ballY+4}H113`:
      id==='tree'?`M300 ${ballY}Q205 133 106 156`:
      id==='fairbunker'?`M300 ${ballY}Q204 93 106 122`:
      `M300 ${ballY}Q206 ${raised?76:85} 107 104`;
    const approach=roll?`M474 ${ballY+3}H${impactX}`:near?`M470 106Q381 94 ${impactX} ${impactY}`:
      club.id==='driver'?`M473 176Q377 186 ${impactX} ${impactY}`:
      `M471 ${ballY-62}Q369 ${ballY-42} ${impactX} ${impactY}`;
    const pin=near||['fringe','green'].includes(id);
    const grass=id==='rough'?`<path d="${grasses}" fill="none" stroke="#517c4e" stroke-width="3" stroke-linecap="round"/>`:'';
    const lip=id==='bunker'?'M0 124Q82 118 132 153L168 178Q187 192 238 193Q187 203 153 186L117 162Q67 138 0 141Z':
      id==='fairbunker'?'M0 151Q81 155 148 174L174 186Q196 194 236 194Q191 200 168 193L137 183Q65 165 0 165Z':'';
    return `<svg class="feet-illustration scene-diagram" viewBox="0 0 560 248" role="img" aria-label="${scene.name}. Trayectoria orientativa y punto de contacto." xmlns="http://www.w3.org/2000/svg">
      ${landscape(248)}
      <defs>
        <marker id="stance-flight-arrow" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M1 1L11 6 1 11 3 6Z" fill="#195c43"/>
        </marker>
      </defs>
      <g transform="${mirror}">
        ${surface(fieldShapes[id],sand)}
        ${lip?`<path d="${lip}" fill="#6f935f"/>`:''}
        ${grass}${id==='tree'?overhang:''}
        ${id==='fringe'?'<path d="M222 184l31 5 12 59h-35Z" fill="#638e62" opacity=".72"/>':''}
        ${id==='green'?'<path d="M0 205H560M0 225H560" stroke="#eef6d9" stroke-width="2" opacity=".7"/>':''}
        ${id==='tee'?'<path d="M45 180l8-17h25l9 17Zm434 1 7-17h25l10 17Z" fill="#e3bd72" stroke="#947343" stroke-width="2"/>':''}
        ${pin?`<ellipse cx="76" cy="${near?124:184}" rx="15" ry="4" fill="#488263"/>
          <path d="M76 ${near?123:182}v-64" stroke="#3c6150" stroke-width="3"/>
          <path d="M76 ${near?59:118}l32 8-32 11z" fill="#f4edce" stroke="#597554" stroke-width="2"/>`:''}
        ${raised?`<path d="M300 ${ballY+8}V182m-7 0h14" fill="none" stroke="#815a38" stroke-width="3" stroke-linecap="round"/>`:''}
        <path d="${approach}" class="stance-path-halo"/>
        <path d="${approach}" class="stance-club-path"/>
        <path d="${travel}" class="stance-path-halo"/>
        <path d="${travel}" class="stance-ball-path" marker-end="url(#stance-flight-arrow)"/>
        ${near?'<path d="M337 188q-3-16-19-24m27 22q-1-18-10-27" fill="none" stroke="#8b612d" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 5"/>':''}
        <circle cx="${impactX}" cy="${impactY}" r="8" fill="#ffeaa2" stroke="#8b5d1d" stroke-width="2"/>
        <circle cx="300" cy="${ballY}" r="10" fill="#fff" stroke="#2d533a" stroke-width="2.5"/>
        <path d="M297 ${ballY-3}h.1m5 1h.1m-3 5h.1" stroke="#b4c4b7" stroke-width="2" stroke-linecap="round"/>
        <path d="M300 ${ballY+13}v18" stroke="#345743" stroke-width="2"/>
        ${motion==='down'||motion==='strike'?`<circle class="swing-clip-marker" r="7" fill="${motion==='down'?'#bb812c':'#fff'}" stroke="#194631" stroke-width="2">
          <animateMotion path="${motion==='down'?approach:travel}" dur="1.2s" fill="freeze"/>
        </circle>`:''}
      </g>
      <text x="${left?260:300}" y="${ballY+53}" text-anchor="middle" class="stance-svg-label">Bola</text>
      <text x="${left?534:26}" y="33" text-anchor="${left?'end':'start'}" class="stance-svg-label stance-target ${id==='tree'?'in-canopy':''}">${left?'Objetivo →':'← Objetivo'}</text>
    </svg>`;
  }

  function contactKey(scene,club,stance){
    if(scene.id==='up'||scene.id==='down')return [['level','Hombros paralelos'],['pressure','Más apoyo en el pie bajo']];
    if(scene.id==='above'||scene.id==='below')return [['level','Altura de pies y bola']];
    const movement=club.id==='putter'?'Rodada de la bola':scene.id==='fringe'?'Vuelo y rodada':'Vuelo de la bola';
    const contact=scene.id==='bunker'&&stance.terrain==='sand'?'Arena primero':club.id==='putter'?'Contacto con la bola':'Bola primero';
    return [['ball',movement],['club','Entrada del palo'],['pressure',contact]];
  }

  function swingPose(scene,club,stance,left,finish,type){
    const short=club.id==='putter'||type==='Chip rodado';
    const partial=type==='Pitch parcial'||scene.id==='bunker'||scene.id==='tree'||scene.id==='up'||scene.id==='down';
    const hands=short?[finish?226:330,150]:partial?[finish?226:333,95]:[finish?240:315,65];
    const clubHead=short?[finish?161:399,185]:partial?[finish?184:379,33]:[finish?355:418,finish?104:45];
    const y=x=>scene.id==='up'?205+(x-280)*.18:scene.id==='down'?205-(x-280)*.18:205;
    const base=spreads[stance.width]*.56;
    const targetFoot=Math.round(280-base),trailFoot=Math.round(280+base);
    const chest=short?286:finish?261:291;
    const bend=short?16:8;
    return `<svg class="feet-illustration" viewBox="0 0 560 248" role="img" aria-label="${finish?'Terminación':'Subida'} · ${club.name} · ${scene.name}. Diagrama de la amplitud y el equilibrio." xmlns="http://www.w3.org/2000/svg">
      ${landscape(248)}
      <g transform="${left?'translate(560 0) scale(-1 1)':''}">
        ${surface(`M0 ${y(0)}L560 ${y(560)}V248H0Z`,stance.terrain==='sand')}
        <path d="M${targetFoot-14} ${y(targetFoot)}h17M${trailFoot-13} ${y(trailFoot)}h17" stroke="#31574a" stroke-width="8" stroke-linecap="round"/>
        <path d="M${targetFoot} ${y(targetFoot)-4}L${targetFoot+13} 163 283 136 ${trailFoot-9} 165 ${trailFoot} ${y(trailFoot)-4}" stroke="#21483b" stroke-width="13" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M283 136L${chest} 86" stroke="#397658" stroke-width="25" stroke-linecap="round"/>
        <circle cx="${chest-bend}" cy="63" r="15" fill="#deaf85" stroke="#674b3a" stroke-width="2"/>
        <path d="M${chest-11} 89Q${(chest+hands[0])/2-8} ${hands[1]+12} ${hands.join(' ')}M${chest+10} 90Q${(chest+hands[0])/2+14} ${hands[1]+26} ${hands.join(' ')}" stroke="#ad7756" stroke-width="8" stroke-linecap="round" fill="none"/>
        <path d="M${hands.join(' ')}L${clubHead.join(' ')}" stroke="#334d45" stroke-width="4" stroke-linecap="round"/>
        <path d="M${clubHead[0]-4} ${clubHead[1]-3}l11 4" stroke="#24443a" stroke-width="${club.group==='Maderas'?10:7}" stroke-linecap="round"/>
        <circle cx="265" cy="${y(265)-6}" r="5" fill="#fff" stroke="#24443a" stroke-width="2"/>
      </g>
      <text x="${left?534:26}" y="33" text-anchor="${left?'end':'start'}" class="stance-svg-label">${left?'Objetivo →':'← Objetivo'}</text>
    </svg>`;
  }
  globalThis.SwingGraphics={stanceFor,feet,slope,contact,contactKey,swingPose};
})();

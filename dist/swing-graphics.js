(() => {
  'use strict';

  const ballPositions={bunker:.70,up:.68,down:.40,tree:.39,fringe:.50};
  function stanceFor(club,scene,compatible){
    const chip=scene.id==='fringe'&&club.id!=='putter';
    const adjusted=compatible && !(scene.id==='fringe'&&club.id==='putter');
    const ball=(adjusted?ballPositions[scene.id]:undefined)??club.ball;
    let width=club.width;
    if (adjusted){
      if (['below','bunker'].includes(scene.id)) width='amplia';
      if (chip || scene.id==='tree') width='estrecha';
      if (scene.id==='fairway'&&club.group==='Wedges') width='estrecha';
    }
    const open=adjusted&&scene.id==='bunker';
    const position=ball>.80?'En el talón delantero':ball>.60?'Adelantada':ball<.46?'Algo atrasada':'Cerca del centro';
    return {ball,width,open,position,terrain:open||(compatible&&scene.id==='fairbunker')?'sand':'grass'};
  }

  function shoe(x,y,rotation,flip,lead){
    return '<g transform="translate('+x+' '+y+') rotate('+rotation+') scale('+flip+' 1)">'+
      '<path d="M-22 20C-29 5-31-12-25-25c4-12 17-16 30-11 10 4 19 12 21 27l1 24c0 9-4 18-14 20l-17 1c-9 0-15-6-18-16Z" transform="translate(0 4)" fill="#17382b" opacity=".20"/>'+
      '<path d="M-22 20C-29 5-31-12-25-25c4-12 17-16 30-11 10 4 19 12 21 27l1 24c0 9-4 18-14 20l-17 1c-9 0-15-6-18-16Z" fill="'+(lead?'#fbfdef':'#f6f9f4')+'" stroke="#335c45" stroke-width="2.2"/>'+
      '<path d="M-25-15c15 6 33 4 49-2M-20 21c13-5 29-4 44 0" fill="none" stroke="#8ba491" stroke-width="2"/>'+
      '<path d="M-12-13C-4-10 4-10 13-13L12 9C4 12-4 12-10 9Z" fill="'+(lead?'#c7e06f':'#d9e7d8')+'" stroke="#6b8c70" stroke-width="1.3"/>'+
      '<path d="m-9-8 18 0m-17 6 16 0m-15 6 14 0" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round"/></g>';
  }

  function feet(stance,left){
    const sign=left?1:-1;
    const spread={estrecha:84,media:119,amplia:151}[stance.width];
    const front=280+sign*spread;
    const rear=280-sign*spread;
    const bx=280+sign*(stance.ball-.5)*2*spread;
    const fy=stance.open?174:161;
    const ground=stance.terrain==='sand'?'#f2e7cd':'#e7f0e2';
    const title='Vista superior. '+stance.position+'. Base '+stance.width+'. '+(left?'Zurdo.':'Diestro.');
    return '<svg class="feet-illustration" viewBox="0 0 560 263" role="img" aria-label="'+title+'" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><pattern id="stance-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0h20" fill="none" stroke="#4e715a" opacity=".13"/></pattern></defs>'+
      '<rect width="560" height="263" fill="'+ground+'"/><rect width="560" height="263" fill="url(#stance-grid)"/>'+
      '<rect x="20" y="17" width="520" height="229" rx="17" fill="none" stroke="#79947c" opacity=".45"/>'+
      '<path d="M60 76H500" stroke="#2e5c44" stroke-width="2.7" stroke-linecap="round"/>'+
      '<path d="'+(left?'m489 67 12 9-12 9':'m71 67-12 9 12 9')+'" fill="none" stroke="#2e5c44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<text x="'+(left?493:67)+'" y="49" text-anchor="'+(left?'end':'start')+'" class="svg-label">Objetivo</text>'+
      '<text x="'+(left?'67':'493')+'" y="39" text-anchor="'+(left?'start':'end')+'" class="svg-center">Vista superior</text>'+
      '<path d="M280 94v105" stroke="#66816b" stroke-width="1.5" stroke-dasharray="5 5"/>'+
      '<path d="M'+front+' '+fy+'L'+rear+' 161" stroke="#63836c" stroke-width="2" stroke-dasharray="7 5"/>'+
      '<path d="M'+bx+' 87v34" stroke="#9d633f" stroke-width="2" stroke-dasharray="4 3"/>'+
      '<circle cx="'+bx+'" cy="76" r="19" fill="#cfdf90" opacity=".54"/><circle cx="'+bx+'" cy="76" r="11" fill="#fff" stroke="#315a41" stroke-width="2.2"/>'+
      '<path d="M'+(bx-4)+' 75h1m4-3h1m-3 8h1" stroke="#a9bdab" stroke-width="2" stroke-linecap="round"/>'+
      '<text x="'+bx+'" y="49" text-anchor="middle" class="svg-label">Bola</text>'+
      shoe(front,fy,left?17:-17,left?-1:1,true)+shoe(rear,161,left?-7:7,left?1:-1,false)+
      '<text x="'+front+'" y="226" text-anchor="middle" class="svg-label">Pie delantero</text>'+
      '<text x="'+rear+'" y="226" text-anchor="middle" class="svg-label">Pie trasero</text>'+
      '<text x="280" y="239" text-anchor="middle" class="svg-center">Centro</text></svg>';
  }

  function swing(stance,left,club,scene,index,type){
    const shortMotion=club.id==='putter'||type==='Chip rodado';
    const compact=shortMotion||type==='Pitch parcial'||type==='Recuperación baja'||type==='Salida de arena blanda'||type==='Aproximación desde arena';
    const slope=scene.id==='up'?-.12:scene.id==='down'?.12:0;
    const ground=x=>223+(x-300)*slope;
    const gap={estrecha:40,media:56,amplia:66}[stance.width];
    const ball=300+(stance.ball-.5)*2*gap;
    const headX=[297,275,305,331][index];
    const hx=[307,272,316,342][index];
    const hand=[
      [303,164],
      shortMotion?[275,162]:compact?[241,118]:[244,74],
      [Math.round(ball+10),153],
      shortMotion?[331,161]:compact?[377,110]:[379,76]
    ][index];
    const sand=type==='Salida de arena blanda';
    const impactX=sand?ball-12:ball-2;
    const ballY=ground(ball)-(club.id==='driver'?15:6);
    const clubhead=[
      [ball-6,ballY+1],
      shortMotion?[245,ground(245)-9]:compact?[212,75]:[182,86],
      [impactX,sand?ground(impactX):ballY+1],
      shortMotion?[370,ground(370)-9]:compact?[411,56]:[316,101]
    ][index];
    const rearFoot=300-gap;
    const leadFoot=300+gap;
    const frontHip=hx+18;
    const backHip=hx-15;
    const rearShoulder=[274,253,281,307][index];
    const leadShoulder=[322,306,338,352][index];
    const shoulderY=[105,91,111,101][index];
    const rearElbow=[
      [283,137],[274,100],[301,137],[345,105]
    ][index];
    const leadElbow=[
      [315,136],[283,99],[329,136],[354,106]
    ][index];
    if(shortMotion&&index===1){rearElbow[0]=275;rearElbow[1]=137;leadElbow[0]=305;leadElbow[1]=135;}
    if(shortMotion&&index===3){rearElbow[0]=310;rearElbow[1]=143;leadElbow[0]=341;leadElbow[1]=137;}
    const aim=left?'Objetivo a la izquierda':'Objetivo a la derecha';
    const labels=['Preparación','Backswing','Impacto','Final'];
    const mirror=left?'translate(600 0) scale(-1 1)':'';
    const endX=496;
    const bounce=club.id==='putter'?0:sand?84:club.group==='Wedges'?91:club.group==='Hierros'?77:65;
    const foot=(x,lead)=>'<path d="M'+(x-16)+' '+(ground(x)-2)+'q-5 0-4-4l2-7 14 1 4 2 11 2q7 1 7 6v2z" fill="'+(lead?'#fff':'#e5eee5')+'" stroke="#244736" stroke-width="1.4"/>';
    const leg=(hip,knee,x)=>'<path d="M'+hip+' 145Q'+knee+' 181 '+x+' '+(ground(x)-11)+'" fill="none" stroke="#5c7760" stroke-width="20" stroke-linecap="round"/><path d="M'+hip+' 144Q'+knee+' 180 '+x+' '+(ground(x)-12)+'" fill="none" stroke="#c7d1b8" stroke-width="16" stroke-linecap="round"/>';
    const arm=(shoulder,elbow,color)=>'<path d="M'+shoulder+' '+(shoulderY+3)+'Q'+elbow[0]+' '+elbow[1]+' '+hand[0]+' '+hand[1]+'" fill="none" stroke="'+color+'" stroke-width="10" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 600 258" class="phase-illustration" role="img" aria-label="'+labels[index]+'. '+aim+'. Vista frontal esquemática." xmlns="http://www.w3.org/2000/svg">'+
      '<defs><pattern id="swing-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0h20" fill="none" stroke="#41674d" opacity=".10"/></pattern></defs>'+
      '<rect width="600" height="258" fill="'+(sand?'#f6efdf':'#edf4ea')+'"/><rect width="600" height="258" fill="url(#swing-grid)"/>'+
      '<g transform="'+mirror+'">'+
      '<path d="M16 '+ground(16)+'L584 '+ground(584)+'V258H16Z" fill="'+(sand?'#dfcca5':'#d2e1c9')+'" stroke="'+(sand?'#c0a776':'#9ab396')+'" stroke-width="1.2"/>'+
      '<path d="M419 38h87m-9-7 9 7-9 7" fill="none" stroke="#4b7657" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'+
      (index===3?'<path d="M'+ball+' '+ballY+'Q'+(ball+63)+' '+(ballY-bounce)+' '+endX+' '+(ground(endX)-5)+'" fill="none" stroke="#617d31" stroke-width="2.8" stroke-dasharray="7 5" stroke-linecap="round"/><circle cx="'+endX+'" cy="'+(ground(endX)-5)+'" r="5" fill="#7da34a"/>':'')+
      leg(backHip,rearFoot+2,rearFoot)+leg(frontHip,leadFoot-4,leadFoot)+foot(rearFoot,false)+foot(leadFoot,true)+
      arm(rearShoulder,rearElbow,'#ac8060')+
      '<path d="M'+(rearShoulder-2)+' '+(shoulderY-4)+'Q'+(headX+1)+' '+(shoulderY-17)+' '+(leadShoulder+7)+' '+(shoulderY-1)+'L'+(frontHip+1)+' 149Q'+hx+' 155 '+(backHip-4)+' 147Z" fill="#347252" stroke="#244f3b" stroke-width="2"/>'+
      '<path d="M'+(rearShoulder+3)+' '+(shoulderY+9)+'Q'+hx+' '+(shoulderY+20)+' '+(leadShoulder-1)+' '+(shoulderY+10)+'" fill="none" stroke="#6b9a7a" stroke-width="1.8"/>'+
      arm(leadShoulder,leadElbow,'#c99974')+
      '<path d="M'+(leadShoulder+1)+' '+(shoulderY-1)+'L'+(leadShoulder+9)+' '+(shoulderY+11)+'L'+(leadShoulder-5)+' '+(shoulderY+17)+'L'+(leadShoulder-10)+' '+(shoulderY+7)+'Z" fill="#2c6247"/>'+
      '<circle cx="'+headX+'" cy="'+(shoulderY-21)+'" r="16" fill="#c99974" stroke="#805f44" stroke-width="1.2"/>'+
      '<path d="M'+(headX-16)+' '+(shoulderY-24)+'q1-20 16-20 15 0 16 15l13 4-3 5z" fill="#254f3b"/><path d="M'+(headX-8)+' '+(shoulderY-19)+'q7 4 14 1" fill="none" stroke="#805f44" stroke-width="1.2"/>'+
      '<path d="M'+hand[0]+' '+hand[1]+'L'+clubhead[0]+' '+clubhead[1]+'" stroke="#244235" stroke-width="3.5" stroke-linecap="round"/>'+
      '<path d="M'+(clubhead[0]-6)+' '+clubhead[1]+'l11 0" stroke="#344c46" stroke-width="'+(club.group==='Maderas'?'8':'5')+'" stroke-linecap="round"/>'+
      '<circle cx="'+hand[0]+'" cy="'+hand[1]+'" r="6" fill="#e5ece2" stroke="#486452" stroke-width="1.1"/>'+
      (index!==3?(club.id==='driver'?'<path d="M'+ball+' '+(ballY+4)+'v9" stroke="#976345" stroke-width="2.5"/>':'')+
      '<circle cx="'+ball+'" cy="'+ballY+'" r="5.5" fill="#fff" stroke="#537352" stroke-width="1.6"/>':'')+
      (index===2&&sand?'<path d="M'+(ball-19)+' '+ground(ball)+'q32-28 58-10" fill="none" stroke="#a27443" stroke-width="2.2" stroke-dasharray="3 4"/>':'')+
      '</g><text x="'+(left?'570':'30')+'" y="22" text-anchor="'+(left?'end':'start')+'" class="svg-center">Vista frontal</text><text x="'+(left?'104':'516')+'" y="22" text-anchor="'+(left?'start':'end')+'" class="svg-center">Objetivo</text></svg>';
  }

  globalThis.SwingGraphics={stanceFor,feet,swing};
})();

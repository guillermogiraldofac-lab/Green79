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

  globalThis.SwingGraphics={stanceFor,feet};
})();

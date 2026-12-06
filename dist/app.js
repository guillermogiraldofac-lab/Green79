(() => {
  'use strict';
  const {clubs,scenes,results,contacts,swings,fairways,girs,bunkerResults,newRound,dateKey,uid,parseVoice,summarize,clubStats}=Golf;
  const paths={
    flag:'<path d="M6 21V4m0 1c5-4 8 3 13 0v9c-5 3-8-4-13 0"/><path d="M3 21h6"/>',
    grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 9v12m6-12v12M3 15h18"/>',
    target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    bag:'<path d="m8 8 1 13h8l2-13H8Zm0 2H5v5c0 2 1 3 3 3m1-10L6 3m7 5V2m4 6 2-4h3"/>',
    chart:'<path d="M3 18.5h18M6 15v-4m6 4V7m6 8V3"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',
    mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
    left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
    pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    edit:'<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4"/>',
    download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
    layers:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
    ball:'<circle cx="12" cy="11" r="7"/><path d="m9 11 1 1m4-3 1 1m-4 4 1 1m0 3v4"/>',
    activity:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    play:'<path d="m8 5 12 7-12 7V5Z"/>',
    wave:'<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
  };
  const icon=(name,cls='')=>`<svg class="icon ${cls}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]??''}</svg>`;
  const get = id => document.getElementById(id);
  const main = get('main'), dialog = get('dialog'), toastNode=get('toast');
  const key='green85-personal-v1';
  const empty=()=>({schema:1,active:null,selected:null,rounds:[],prefs:{unit:'m',hand:'right',bag:{}}});
  let storageProblem=false;
  function readState(){
    try{
      const raw=localStorage.getItem(key);
      if(raw) {
        const parsed=JSON.parse(raw);
        if(parsed.schema===1 && Array.isArray(parsed.rounds) && parsed.prefs) return parsed;
        storageProblem=true;
      }
    }catch{storageProblem=true;}
    return empty();
  }
  let state=readState();
  let view='card', sceneId='fairway', guideClub='', phase=0, playing=false, guideDistance=null, shotExpanded=false, recognition=null, voiceReview=null, toastTimer, toastUndo, phaseTimer;
  const nav=[['card','grid','Tarjeta'],['guide','target','Asistente de golpe'],['bag','bag','Mi bolsa'],['progress','chart','Progreso']];
  const headings={card:'Tarjeta de juego',guide:'Asistente de golpe',bag:'Mi bolsa',progress:'Mi progreso'};
  const subtitles={card:'Registra tu ronda y sigue tu juego hoyo a hoyo.',guide:'Elige el escenario para ver qué jugar y cómo colocarte.',bag:'Consulta tus palos y calibra tus distancias de vuelo.',progress:'Consulta tus rondas y los patrones de tus golpes.'};
  const selected=()=>state.rounds.find(r=>r.id===state.selected) ?? state.rounds.find(r=>r.id===state.active) ?? null;
  const isEditable=r=>!r || !r.complete;
  const activeHole=()=>{const r=selected();return r?.holes[r.current-1] ?? Golf.blankHole(1);};
  const ensureRound=()=>{
    if(selected()) return selected();
    const r=newRound(); state.rounds.push(r);state.active=r.id;state.selected=r.id;return r;
  };
  const allShots=()=>state.rounds.flatMap(r=>r.holes.filter(h=>h.saved).flatMap(h=>h.shots));
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(v);
  const signed=n=>n===0?'E':n>0?'+'+n:'−'+Math.abs(n);
  const pad=n=>String(n).padStart(2,'0');
  const localUnit=()=>state.prefs.unit;
  const fromMeters=m=>m===null || m===undefined?null:m/(localUnit()==='yd'?.9144:1);
  const toMeters=v=>v===null ? null : v*(localUnit()==='yd'?.9144:1);
  const displayDistance=d=>d===null || d===undefined?'—':num(fromMeters(d))+' '+localUnit();
  const inputDistance=d=>d===null || d===undefined?'':Math.round(fromMeters(d)*10)/10;
  const clubById=id=>clubs.find(c=>c.id===id);
  const sceneById=id=>scenes.find(s=>s.id===id);
  const prettyDate=d=>new Date(d+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'});
  const selectedAttr=value=>value?' selected':'';
  const disabled=value=>value?' disabled':'';
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(state));storageProblem=false;return true;}
    catch{storageProblem=true;message('El navegador no pudo guardar tus datos.');return false;}
  }
  function message(copy,undo){
    clearTimeout(toastTimer);toastUndo=undo;
    toastNode.innerHTML=`<span class="toast-icon">${icon('check')}</span><span>${esc(copy)}</span>${undo?'<button type="button" data-action="undo">Deshacer</button>':''}`;
    toastNode.hidden=false;toastTimer=setTimeout(()=>{toastNode.hidden=true;toastUndo=null;},undo?8000:4600);
  }
  function go(next){
    if(!headings[next])return;
    stopPlaying(); view=next; render();
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  }
  function switchHole(num){
    const r=ensureRound();
    if(num<1||num>r.size)return;
    r.current=num;persist();render();
    get('hole-'+num)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function updateHole(k,v){
    const r=ensureRound();
    if(!isEditable(r))return;
    const hole=r.holes[r.current-1];
    hole[k]=v;
    hole.saved=false;
    if(k==='par' && v===3)hole.fir='na';
    if(k==='par' && v!==3 && hole.fir==='na')hole.fir='';
    persist();
  }
  function optionList(options,value,placeholder='Selecciona'){
    return `<option value="">${placeholder}</option>`+Object.entries(options).map(([id,label])=>`<option value="${esc(id)}"${selectedAttr(value===id)}>${esc(label)}</option>`).join('');
  }
  function field(label,input){return `<label class="field"><span>${label}</span>${input}</label>`;}
  function numberField(name,value,min,max,step='1',required=false,placeholder='—'){
    return `<input type="number" name="${name}" inputmode="${step==='1'?'numeric':'decimal'}" min="${min}" max="${max}" step="${step}" value="${esc(value??'')}" placeholder="${placeholder}"${required?' required':''}>`;
  }
  function renderNav(){
    get('sidebar').innerHTML=`<a href="#card" data-view="card" class="brand"><span class="brand-mark">${icon('flag')}</span><span>Green<span class="brand-n">85</span><i></i></span></a>
      <div class="nav-label">MI JUEGO</div><nav aria-label="Navegación principal">${nav.map(([id,g,label])=>`<a href="#${id}" data-view="${id}" class="nav-item ${view===id?'active':''}"${view===id?' aria-current="page"':''}>${icon(g)}<span>${label}</span></a>`).join('')}</nav>
      <div class="sidebar-bottom"><button type="button" data-action="prefs" class="nav-item">${icon('settings')} <span>Preferencias</span></button><div class="sidebar-foot"><span></span>${storageProblem?'Guardado no disponible':'Datos en este dispositivo'}</div></div>`;
    get('mobile-nav').innerHTML=nav.map(([id,g,label])=>`<a href="#${id}" data-view="${id}" class="${view===id?'active':''}"${view===id?' aria-current="page"':''}>${icon(g)}<span>${id==='guide'?'Asistente':label}</span></a>`).join('');
  }
  function render(){
    renderNav();
    const top=`<header class="top"><div class="title-block"><div class="mobile-brand">${icon('flag')} Green<strong>85</strong></div><h1>${headings[view]}</h1><p>${subtitles[view]}</p></div>
      <div class="top-controls">${view==='card'?`<button class="button outline new-round" data-action="new-round">${icon('plus')} Nueva ronda</button>`:''}<button class="button icon-button profile" data-action="prefs" aria-label="Preferencias" title="Preferencias">${icon('settings')}</button></div></header>`;
    main.innerHTML=`<div class="content">${top}${({card:cardPage,guide:guidePage,bag:bagPage,progress:progressPage}[view])()}</div>`;
  }
  function stat(value,label,hint=''){
    return `<div class="stat"><span class="stat-value">${value}</span><span class="stat-label">${label}</span>${hint?`<small>${hint}</small>`:''}</div>`;
  }
  function percentage(value,total){return total ? Math.round(100*value/total)+'%' : '—';}
  function cardPage(){
    const r=selected(), h=activeHole(), sum=summarize(r?.holes??[]), total=r?.size??18;
    const locked=!isEditable(r);
    const hero=`<section class="hero" aria-label="Ronda de golf">
      <div class="hero-inner"><span class="hero-eyebrow"><span></span> ${locked?'RONDA FINALIZADA':r?'RONDA EN CURSO':'TU TARJETA EN CAMPO'}</span>
      <h2>Cada golpe cuenta<span>.</span></h2><p>${r?esc(r.course)+' · '+total+' hoyos':'Tu juego, hoyo a hoyo.'}</p></div>
      <div class="hero-progress"><span>HOYOS JUGADOS</span><strong>${pad(sum.played)}<small> / ${total}</small></strong><div class="bar" role="progressbar" aria-label="Hoyos jugados" aria-valuenow="${sum.played}" aria-valuemin="0" aria-valuemax="${total}"><div style="width:${100*sum.played/total}%"></div></div></div>
    </section>`;
    return hero+`<div class="dashboard">
      <section class="card score-card">
        <div class="section-top"><span class="vignette">${icon('flag')}</span><div><h2>Registro del hoyo</h2><p>${r?esc(r.course):'Mi campo'} · ${total} hoyos</p></div>
          <button class="icon-button details-button" data-action="hole-details" title="Datos del hoyo" aria-label="Datos del hoyo"${disabled(locked)}>${icon('edit')}</button>
        </div>
        <div class="hole-strip-wrap"><button class="icon-button hole-arrow" data-action="prev-hole" aria-label="Hoyo anterior"${disabled(h.num<=1)}>${icon('left')}</button>
          <div class="hole-strip" aria-label="Seleccionar hoyo">${Array.from({length:total},(_,i)=>{const j=i+1;return `<button id="hole-${j}" class="hole-dot ${j===h.num?'current':''} ${r?.holes[i].saved?'recorded':''}" data-action="hole" data-value="${j}" aria-label="Hoyo ${j}${r?.holes[i].saved?', guardado':''}"${j===h.num?' aria-current="step"':''}>${j}</button>`;}).join('')}</div>
          <button class="icon-button hole-arrow" data-action="next-hole" aria-label="Siguiente hoyo"${disabled(h.num>=total)}>${icon('right')}</button></div>
        <div class="current-hole">
          <div><h3>Hoyo <span>${pad(h.num)}</span></h3><span class="hole-sub">${h.distance!==null?esc(displayDistance(h.distance))+' de longitud':h.saved?'Marcador guardado':'Listo para registrar'}</span></div>
          <button class="pill par" data-action="hole-details"${disabled(locked)}>Par ${h.par} ${icon('down')}</button>
        </div>
        <div class="counters">${counter('strokes','Golpes',h.strokes,1,locked)}${counter('putts','Putts',h.putts,0,locked)}${counter('penalties','Penalidades',h.penalties,0,locked)}</div>
        <div class="quick-flags">
          <div><span class="metric-label">Fairway de salida</span>${h.par===3?'<span class="pill muted-pill">No aplica en par 3</span>':`<div class="segmented">${choice('fir','yes','Sí',h.fir,locked)}${choice('fir','other','No',h.fir,locked)}<button data-action="hole-details" class="seg extra" aria-label="Dirección del fallo de calle"${disabled(locked)}>${icon('down')}</button></div>`}</div>
          <div><span class="metric-label">Green en regulación</span><div class="segmented">${choice('gir','yes','Sí',h.gir,locked)}${choice('gir','no','No',h.gir,locked)}</div></div>
        </div>
        <div class="save-row">${locked?`<span class="readonly-label">${icon('check')} Ronda finalizada</span>`:`<button class="button voice-button mobile-dictate" data-action="voice" data-kind="score" aria-label="Dictar este hoyo">${icon('mic')} Dictar</button><button class="button primary" data-action="save-hole">${icon('check')} ${h.num===total?'Guardar hoyo':'Guardar y avanzar'}</button>`}</div>
        <button class="detail-toggle" data-action="toggle-shots" aria-expanded="${shotExpanded}">${icon('layers')} <span>Golpe a golpe</span><span class="count">${h.shots.length}</span>${icon(shotExpanded?'close':'down')}</button>
        ${shotExpanded?shotList(h,locked):''}
      </section>
      <div class="side-stack">
        <section class="card voice-card">
          <div class="section-top"><span class="vignette lime">${icon('mic')}</span><div><h2>Registro por voz</h2><p>Dicta el marcador de tu hoyo.</p></div></div>
          <button class="button voice-button" data-action="voice" data-kind="score"${disabled(locked)}>${icon('wave')} Dictar marcador</button>
          <p class="example">“Hoyo ${h.num}, cinco golpes, dos putts”.</p>
        </section>
        <section class="card coach-card">
          <div class="section-top"><span class="vignette">${icon('target')}</span><div><h2>Asistente de golpe</h2><p>Postura ilustrada y clases en video.</p></div></div>
          ${miniStance()}
          <button class="button outline coach-button" data-view="guide">Abrir asistente ${icon('right')}</button>
        </section>
      </div>
      <section class="card summary-card">
        <div class="section-top"><span class="vignette">${icon('activity')}</span><div><h2>Resumen de ronda</h2><p>${sum.played} de ${total} hoyos guardados</p></div></div>
        <div class="stats-grid">${stat(sum.played?sum.strokes:'—','Golpes')}${stat(sum.played?signed(sum.delta):'—','Sobre par')}${stat(sum.putting?sum.putts:'—','Putts')}${stat(percentage(sum.fir,sum.fairways),'Fairways')}${stat(percentage(sum.gir,sum.greens),'Green en regulación')}</div>
        ${r?`<div class="summary-actions"><button class="button outline" data-action="card-table">Ver tarjeta</button>${!locked&&sum.played?'<button class="button outline" data-action="finish">Finalizar ronda</button>':''}</div>`:''}
      </section>
      </div>`;
  }
  function counter(id,label,val,min,locked){
    return `<div class="counter"><span class="metric-label">${label}</span><div class="stepper">
      <button class="step" data-action="step" data-field="${id}" data-delta="-1" aria-label="Restar uno a ${label.toLowerCase()}"${disabled(locked)}>${icon('minus')}</button>
      <input aria-label="${label}" name="${id}" data-score="${id}" type="number" inputmode="numeric" min="${min}" max="99" placeholder="—" value="${val??''}"${disabled(locked)}>
      <button class="step" data-action="step" data-field="${id}" data-delta="1" aria-label="${id==='strokes'&&val===null?'Empezar en el par del hoyo':'Sumar uno a '+label.toLowerCase()}"${disabled(locked)}>${icon('plus')}</button></div></div>`;
  }
  function choice(fieldName,value,label,current,locked){
    const on=current===value || (fieldName==='fir'&&value==='other'&&current&&current!=='yes'&&current!=='na');
    return `<button class="seg ${on?'picked':''}" aria-pressed="${!!on}" data-action="metric" data-field="${fieldName}" data-value="${value}"${disabled(locked)}>${label}</button>`;
  }
  function miniStance(){
    return `<div class="mini-stance" aria-hidden="true">
      <div class="mini-lines"></div><div class="mini-axis"></div><div class="mini-foot mf1"></div><div class="mini-foot mf2"></div><div class="mini-line"></div><div class="mini-ball"></div><span>POSICIÓN DE LA BOLA</span></div>`;
  }
  function shotList(h,locked){
    return `<div class="shots">${h.shots.length?`<ol>${h.shots.map((s,i)=>`<li><span class="shot-order">${pad(i+1)}</span><div><strong>${esc(clubById(s.club)?.name??'Palo')}</strong><small>${[sceneById(s.lie)?.name,s.carry!==null&&s.carry!==undefined?'Vuelo '+displayDistance(s.carry):null,s.total!==null&&s.total!==undefined?'Total '+displayDistance(s.total):null,results[s.result]].filter(Boolean).map(esc).join(' · ')}</small></div>${locked?'':`<button class="icon-button" data-action="edit-shot" data-value="${esc(s.id)}" aria-label="Editar golpe ${i+1}">${icon('edit')}</button>`}</li>`).join('')}</ol>`:'<p class="soft">Anota los golpes que quieras analizar.</p>'}
      ${locked?'':`<div class="shot-actions"><button class="button outline" data-action="add-shot">${icon('plus')} Añadir golpe</button><button class="button outline" data-action="voice" data-kind="shot">${icon('mic')} Dictar golpe</button></div>`}</div>`;
  }

  function calibrated(club,shots){
    const known=state.prefs.bag[club.id];
    const measured=clubStats(shots,club.id);
    return known?{distance:known,label:'Distancia personal'}:{distance:measured.sample>=3?measured.carry:null,label:'Mediana registrada'};
  }
  function suggestion(scene){
    if(guideDistance===null)return null;
    const shots=allShots();
    const data=scene.options.map(id=>({club:clubById(id),...calibrated(clubById(id),shots)})).filter(c=>c.distance!==null);
    return data.sort((a,b)=>Math.abs(a.distance-guideDistance)-Math.abs(b.distance-guideDistance))[0]??null;
  }
  const phases=['Preparación','Backswing','Impacto','Final'];
  const stanceViews={feet:'Pies y bola',front:'Frontal',profile:'Perfil'};
  let stanceView='feet';

  function guideSelection(){
    const scene=sceneById(sceneId), recommended=suggestion(scene);
    const club=clubById(guideClub || recommended?.club.id || scene.options[0]);
    const compatible=scene.options.includes(club.id);
    const left=state.prefs.hand==='left';
    return {scene,recommended,club,compatible,left,stance:SwingGraphics.stanceFor(club,scene,compatible),lesson:SwingLessons.forShot(club,scene.id,compatible)};
  }

  function guidePage(){
    const selection=guideSelection();
    const {scene,recommended,club,compatible,left,lesson}=selection;
    return `<div class="guide-setup card">
      <div class="section-top"><span class="vignette">${icon('target')}</span><div><h2>Prepara tu golpe</h2><p>Escoge el escenario y el palo que quieres practicar.</p></div></div>
      <form class="guide-form" id="guide-form">
      ${field('Escenario',`<select id="guide-scene" name="scene">${scenes.map(s=>`<option value="${s.id}"${selectedAttr(s.id===scene.id)}>${s.name}</option>`).join('')}</select>`)}
      ${field('Distancia de vuelo ('+localUnit()+')',numberField('distance',inputDistance(guideDistance),1,650,'.1',false,'Opcional'))}
      ${field('Palo para la guía',`<select name="club" id="guide-club">${optionList(Object.fromEntries(clubs.map(x=>[x.id,x.name])),guideClub,'Selección automática')}</select>`)}
      <button class="button primary" type="submit">Consultar golpe</button>
      </form></div>
      <div class="guide-scenario card">
        <span class="club-token">${club.short}</span>
        <div><h2>${club.name} <span>· ${lesson.type}</span></h2><p>${scene.tip}</p>
        ${!compatible?`<p class="guide-qualifier">La técnica se muestra para el uso habitual de este palo. Para ${scene.name.toLowerCase()}, considera ${scene.options.slice(0,2).map(id=>clubById(id).name).join(' o ')}.</p>`:''}
        ${recommended?`<p class="guide-qualifier">Vuelo de referencia de ${recommended.club.name} · ${displayDistance(recommended.distance)}.</p>`:guideDistance!==null&&!['green','bunker','fringe'].includes(scene.id)?'<p class="guide-qualifier">Añade tu distancia en Mi bolsa o registra tres vuelos con swing completo para comparar por distancia.</p>':''}</div>
      </div>
      <div class="guide-workbench">
        <section class="card stance-section" aria-labelledby="stance-title">
          <div class="section-top"><span class="vignette">${icon('layers')}</span><div><h2 id="stance-title">Postura ilustrada</h2><p>Base, alineación y posición de la bola</p></div>
          <button class="button outline stance-hand" data-action="prefs" aria-label="Cambiar lateralidad, actual ${left?'zurdo':'diestro'}">${left?'Zurdo':'Diestro'}</button></div>
          <div class="stance-tabs" role="group" aria-label="Vistas de postura">${Object.entries(stanceViews).map(([id,name])=>`<button class="seg" data-action="stance-view" data-value="${id}" aria-pressed="${id===stanceView}">${name}</button>`).join('')}</div>
          <div id="stance-view">${stanceMarkup(selection)}</div>
        </section>
        <section class="card technique-section" aria-labelledby="technique-title">
          <div class="section-top"><span class="vignette lime">${icon('activity')}</span><div><h2 id="technique-title">Análisis del swing</h2><p>Cuatro fases · ${club.name}</p></div></div>
          <div class="phase-track" role="group" aria-label="Fases del swing">${phases.map((p,i)=>`<button data-action="phase" data-value="${i}" class="${phase===i?'picked':''}" aria-pressed="${phase===i}">${p}</button>`).join('')}</div>
          <div id="phase-content">${phaseMarkup(selection)}</div>
          <button data-action="play" class="button outline play-button">${icon(playing?'close':'play')} ${playing?'Detener secuencia':'Reproducir secuencia ilustrada'}</button>
        </section>
      </div>
      ${lesson.extra?`<div class="card extra-lesson"><div><h2>Otra clase para este golpe</h2><p>${esc(lesson.extra.title)} · ${esc(lesson.extra.teacher)}</p></div>${videoLink(lesson.extra)}</div>`:''}
      <details class="card sources"><summary>Fuentes de técnica y postura</summary><ul>
      <li><a href="https://www.titleist.com/videos/instruction/long-game-core-concepts" target="_blank" rel="noopener">Cameron McCormick · Juego largo y posición de la bola</a></li>
      <li><a href="https://www.titleist.com/videos/instruction/indoor-training-ball-position" target="_blank" rel="noopener">Justin Parsons · Postura y posición de la bola</a></li>
      <li><a href="https://www.titleist.com/videos/instruction/indoor-training-impact" target="_blank" rel="noopener">Justin Parsons · Impacto y extensión</a></li>
      <li><a href="https://www.dannymaude.com/blog/this-is-how-to-strike-your-fairway-woods-and-long-irons" target="_blank" rel="noopener">Danny Maude · Hierros largos y maderas</a></li>
      <li><a href="https://www.titleist.com/videos/instruction/bunker-technique-for-different-sand-conditions" target="_blank" rel="noopener">Joanna Coe · Arena blanda y firme</a></li>
      <li><a href="https://www.pga.com/story/all-you-need-to-know-to-handle-uphill-and-downhill-lies-on-the-golf-course" target="_blank" rel="noopener">PGA of America · Pendientes</a></li>
      <li><a href="https://www.pga.com/story/balance-is-key-when-hitting-from-uneven-lies" target="_blank" rel="noopener">PGA of America · Equilibrio en laderas</a></li>
      <li><a href="https://www.pga.com/story/how-to-find-your-way-out-of-fairway-bunkers" target="_blank" rel="noopener">PGA of America · Búnker de fairway</a></li>
      <li><a href="https://www.pga.com/story/step-by-step-guide-chipping-off-the-putting-green" target="_blank" rel="noopener">PGA of America · Chip desde el borde del green</a></li></ul></details>`;
  }

  function stanceMarkup({stance,left,club}){
    if(stanceView==='feet'){
      return `<div class="stance-art">${SwingGraphics.feet(stance,left)}</div>
        <dl class="stance-cues"><div><dt>Bola</dt><dd>${stance.position}</dd></div><div><dt>Base</dt><dd>${stance.width[0].toUpperCase()+stance.width.slice(1)}${stance.open?' y algo abierta':''}</dd></div></dl>`;
    }
    const front=stanceView==='front';
    const pins=front?[[50,26,'Hombros sueltos'],[58,65,'Rodillas suaves'],[50,93,'Bola cerca del centro']]:[[33,37,'Inclinación desde la cadera'],[44,45,'Brazos sueltos'],[40,62,'Flexión ligera de rodillas']];
    return `<figure class="stance-photo">
      <div class="photo-frame"><img class="${left?'mirrored':''}" src="./assets/stance-${stanceView}.jpg" width="960" height="640" alt="${front?'Vista frontal de un golfista en preparación con un hierro.':'Vista de perfil de un golfista con las caderas flexionadas y los brazos colgando.'}">
      ${pins.map(([x,y],i)=>`<span class="photo-pin" aria-hidden="true" style="--pin-x:${left?100-x:x}%;--pin-y:${y}%">${i+1}</span>`).join('')}</div>
      <ol>${pins.map(([, ,label])=>`<li>${label}</li>`).join('')}</ol>
      <figcaption>Referencia con hierro en terreno plano. La vista Pies y bola muestra los ajustes para ${club.name}.</figcaption>
    </figure>`;
  }

  function timecode(seconds){
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function videoLink(video){
    const link='https://www.youtube.com/watch?v='+video.id+(video.start?'&t='+video.start+'s':'');
    return `<a class="video-external" target="_blank" rel="noopener noreferrer" href="${esc(link)}">Abrir en YouTube</a>`;
  }
  function phaseMarkup({stance,left,club,scene,lesson,compatible}){
    const [title,cue,verify,video]=lesson.phases[phase];
    const chapter=video.start===undefined?'':`<span class="video-time">${timecode(video.start)}${video.end?'–'+timecode(video.end):''}</span>`;
    return `<div class="phase-art">${SwingGraphics.swing(stance,left,club,compatible?scene:{id:'fairway'},phase,lesson.type)}</div>
      <div class="phase-analysis" aria-live="polite"><h3>${title}</h3><p>${cue}</p>
      <p class="phase-check">${icon('check')} <span><strong>Qué observar</strong> ${verify}</span></p></div>
      <div id="lesson-media" class="lesson-media">
        <span class="lesson-playmark" aria-hidden="true">${icon('play')}</span>
        <div class="lesson-credit"><strong>${esc(video.topic??video.title)}</strong><small>${esc(video.teacher)} ${chapter}</small></div>
        <div class="video-actions"><button type="button" class="button outline" data-action="lesson-video">${video.start===undefined?'Ver clase':'Ver capítulo'}</button>${videoLink(video)}</div>
      </div>`;
  }
  function showLessonVideo(){
    const media=get('lesson-media');
    if(!media)return;
    const watchButton=media.querySelector('[data-action="lesson-video"]');
    const video=guideSelection().lesson.phases[phase][3];
    const player=media.querySelector('iframe');
    if(player){
      player.remove();
      watchButton.textContent=video.start===undefined?'Ver clase':'Ver capítulo';
      return;
    }
    stopPlaying();
    const toggle=main.querySelector('.play-button');
    toggle.innerHTML=`${icon('play')} Reproducir secuencia ilustrada`;
    const url=new URL('https://www.youtube-nocookie.com/embed/'+video.id);
    url.searchParams.set('playsinline','1');
    url.searchParams.set('rel','0');
    url.searchParams.set('hl','es');
    if(video.start!==undefined)url.searchParams.set('start',video.start);
    if(video.end!==undefined)url.searchParams.set('end',video.end);
    watchButton.textContent='Cerrar video';
    media.insertAdjacentHTML('beforeend',`<iframe class="lesson-player" src="${esc(url.href)}" title="${esc(video.title)} · ${esc(video.teacher)}" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`);
    media.querySelector('iframe').focus({preventScroll:true});
  }
  function changeStance(id){
    if(!Object.hasOwn(stanceViews,id))return;
    stanceView=id;
    main.querySelectorAll('[data-action="stance-view"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===id)));
    get('stance-view').innerHTML=stanceMarkup(guideSelection());
  }
  function stopPlaying(){
    clearInterval(phaseTimer);playing=false;
  }
  function play(){
    if(playing){stopPlaying();updatePhase();return;}
    phase=0;playing=true;updatePhase();
    phaseTimer=setInterval(()=>{
      if(phase===3){stopPlaying();updatePhase();return;}
      phase++;updatePhase();
    },2200);
  }
  function updatePhase(){
    for(const [i,button] of [...main.querySelectorAll('.phase-track button')].entries()){
      button.classList.toggle('picked',i===phase);
      button.setAttribute('aria-pressed',String(i===phase));
    }
    const toggle=main.querySelector('.play-button');
    if(!toggle)return;
    toggle.innerHTML=`${icon(playing?'close':'play')} ${playing?'Detener secuencia':'Reproducir secuencia ilustrada'}`;
    get('phase-content').innerHTML=phaseMarkup(guideSelection());
  }
  function bagPage(){
    const shots=allShots();
    return `<div class="bag-intro card"><span class="vignette lime">${icon('bag')}</span><div><h2>Tus palos</h2><p>Distancia de vuelo hasta el primer bote. Las mediciones corresponden a swings completos.</p></div></div>
    ${['Maderas','Hierros','Wedges','Putter'].map(group=>`<section class="bag-group"><h2>${group}</h2><div class="club-grid">${clubs.filter(c=>c.group===group).map(c=>{
      const s=clubStats(shots,c.id);
      const manual=state.prefs.bag[c.id]??null;
      return `<article class="card club-card"><div class="club-feature"><span class="club-token">${c.short}</span><div><h3>${c.name}</h3><small>${c.use}</small></div></div>
        <div class="club-data"><span>Mi vuelo</span><strong>${displayDistance(manual)}</strong><span>Mediana medida</span><strong>${displayDistance(s.carry)} ${s.sample?`<small>(${s.sample})</small>`:''}</strong></div>
        <div class="club-actions"><button class="button outline" data-action="guide-club" data-value="${c.id}">Ver técnica</button>${c.id==='putter'?'':`<button class="icon-button" data-action="bag-edit" data-value="${c.id}" aria-label="Editar distancia de ${c.name}">${icon('edit')}</button>`}</div></article>`;
    }).join('')}</div></section>`).join('')}`;
  }
  function progressPage(){
    const rounds=state.rounds.map(r=>({r,s:summarize(r.holes)})).sort((a,b)=>b.r.date.localeCompare(a.r.date)||state.rounds.indexOf(b.r)-state.rounds.indexOf(a.r));
    const all=summarize(state.rounds.flatMap(r=>r.holes));
    const comparable=rounds.filter(({r,s})=>r.complete&&r.size===s.played).slice(0,8).reverse();
    const metricTips=[];
    if(all.threePutts)metricTips.push('Practica el control de distancia del primer putt. Registraste '+all.threePutts+' hoyos con tres putts o más.');
    if(all.fairways>=3 && all.fir/all.fairways<.5)metricTips.push('Registra el lado de tus fallos de salida para ajustar la zona a la que apuntas.');
    const missed=all.shots.filter(s=>s.result==='left'||s.result==='right');
    if(missed.length>=3){
      const left=missed.filter(s=>s.result==='left').length;
      if(left!==missed.length-left) metricTips.push('Entre los '+missed.length+' fallos laterales registrados, '+Math.max(left,missed.length-left)+' fueron a la '+(left>missed.length-left?'izquierda.':'derecha.'));
    }
    const byClub=clubs.map(c=>({c,s:clubStats(all.shots,c.id)})).filter(({s})=>s.used);
    return `<section class="card progress-card"><div class="section-top"><span class="vignette lime">${icon('chart')}</span><div><h2>Estadísticas acumuladas</h2><p>${all.played} hoyos guardados</p></div></div>
      <div class="stats-grid">${stat(all.played?num(all.delta/all.played):'—','Golpes sobre par / hoyo')}${stat(all.putting?num(all.putts/all.putting):'—','Putts / hoyo',all.putting?all.putting+' hoyos':'')}${stat(percentage(all.fir,all.fairways),'Fairways',all.fairways?'De '+all.fairways+' salidas':'')}${stat(percentage(all.gir,all.greens),'Green en regulación',all.greens?'De '+all.greens+' hoyos':'')}${stat(percentage(all.sand,all.sandAttempts),'Salvar desde arena',all.sandAttempts?'De '+all.sandAttempts+' intentos':'')}</div></section>
      <div class="progress-grid"><section class="card progress-card"><h2>Evolución sobre par</h2>
      ${comparable.length?`<p class="soft">Promedio por hoyo de tus últimas rondas completas.</p><div class="trend">${comparable.map(({r,s})=>`<div class="trend-row"><span>${esc(prettyDate(r.date))} · ${r.size}h</span><span class="trend-bar"><i style="width:${Math.min(100,Math.max(4,Math.abs(s.delta/s.played)*20))}%"></i></span><strong>${s.delta>0?'+':''}${num(s.delta/s.played)}</strong></div>`).join('')}</div>`:'<p class="soft">Completa y finaliza una ronda para empezar a ver tu evolución.</p>'}
      </section><section class="card progress-card"><h2>En qué trabajar</h2>${metricTips.length?`<ul class="practice-tips">${metricTips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="soft">Registra putts, salidas y dirección de los golpes para detectar patrones en tu juego.</p>'}</section></div>
      <section class="card progress-card"><div class="section-top"><span class="vignette">${icon('bag')}</span><div><h2>Rendimiento por palo</h2><p>Solo se cuentan los golpes anotados en hoyos guardados.</p></div></div>
      ${byClub.length?`<div class="table-wrap"><table><thead><tr><th>Palo</th><th>Golpes registrados</th><th>En objetivo</th><th>Vuelo mediano</th></tr></thead><tbody>${byClub.map(({c,s})=>`<tr><th scope="row">${c.name}</th><td>${s.used}</td><td>${s.recorded?s.onTarget+' / '+s.recorded:'—'}</td><td>${displayDistance(s.carry)} ${s.sample?`<small>(${s.sample} vuelos)</small>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="soft">Abre Golpe a golpe en tu tarjeta para registrar un palo, su distancia y el resultado.</p>'}</section>
      <section class="card progress-card"><div class="section-top"><span class="vignette">${icon('clock')}</span><div><h2>Historial de rondas</h2><p>${rounds.length?rounds.length+' en este dispositivo':'Guarda tu primer hoyo para empezar.'}</p></div></div>
      ${rounds.length?`<div class="history">${rounds.map(({r,s})=>`<button data-action="open-round" data-value="${esc(r.id)}"><span class="vignette">${icon('flag')}</span><span><strong>${esc(r.course)}</strong><small>${esc(prettyDate(r.date))} · ${s.played}/${r.size} hoyos · ${r.complete?'Finalizada':'En curso'}</small></span><span class="history-score">${s.played?s.strokes+' golpes · '+signed(s.delta):'—'}</span>${icon('right')}</button>`).join('')}</div>`:''}</section>`;
  }
  function hasDraft(h){return h.saved||h.strokes!==null||h.putts!==null||h.penalties>0||h.shots.length||h.notes;}

  function modal(title,body,wide=false){
    dialog.classList.toggle('wide',wide);
    dialog.innerHTML=`<div class="modal-top"><h2 id="modal-title">${title}</h2><button class="icon-button" data-action="close" aria-label="Cerrar">${icon('close')}</button></div>${body}`;
    dialog.setAttribute('aria-labelledby','modal-title');
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus();
  }
  const formFooter=(label,extra='')=>`<div class="modal-actions">${extra}<button type="button" class="button outline" data-action="close">Cancelar</button><button type="submit" class="button primary">${label}</button></div>`;
  function newRoundDialog(){
    const existing=[...new Set(state.rounds.map(r=>r.course))];
    modal('Nueva ronda',`<form id="round-form"><div class="modal-body"><p class="soft">Los hoyos empiezan en par 4. Puedes ajustar el par y la longitud desde la tarjeta o reutilizar los datos de un campo anterior.</p>
      ${field('Campo',`<input name="course" maxlength="90" list="courses" required placeholder="Nombre del campo" autofocus><datalist id="courses">${existing.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`)}
      <div class="form-grid">${field('Fecha',`<input name="date" type="date" value="${esc(dateKey())}" required>`)}${field('Hoyos','<select name="size"><option value="18">18 hoyos</option><option value="9">9 hoyos</option></select>')}</div>
      </div>${formFooter('Iniciar ronda')}</form>`);
  }
  function detailsDialog(){
    const h=activeHole();
    modal('Datos del hoyo '+pad(h.num),`<form id="details-form"><div class="modal-body"><div class="form-grid">
      ${field('Par',`<select name="par">${[3,4,5,6].map(p=>`<option value="${p}"${selectedAttr(h.par===p)}>${p}</option>`).join('')}</select>`)}
      ${field('Longitud del hoyo ('+localUnit()+')',numberField('distance',inputDistance(h.distance),1,850,'.1'))}
      ${field('Fairway de salida',`<select name="fir">${optionList(fairways,h.fir,'Sin dato')}</select>`)}
      ${field('Green en regulación',`<select name="gir">${optionList(girs,h.gir,'Sin dato')}</select>`)}
      ${field('Salvamento desde búnker',`<select name="sand">${optionList(bunkerResults,h.sand,'Sin dato')}</select>`)}
      ${field('Longitud del primer putt ('+localUnit()+')',numberField('firstPutt',inputDistance(h.firstPutt),0,150,'.1'))}
      </div>
      ${field('Notas',`<textarea name="notes" rows="3" maxlength="600" placeholder="Ej. salí con madera 5 para evitar el obstáculo">${esc(h.notes)}</textarea>`)}
      </div>${formFooter('Guardar datos')}</form>`);
  }
  function shotDialog(id,prefill={}){
    const h=activeHole();
    const existing=h.shots.find(s=>s.id===id);
    const s=existing??prefill;
    const inferred=s.club==='putter'||s.lie==='green'?'putt':s.lie==='bunker'?'sand':s.lie==='fringe'?'chip':'full';
    const clubOptions=Object.fromEntries(clubs.map(c=>[c.id,c.name]));
    const lieOptions=Object.fromEntries(scenes.map(x=>[x.id,x.name]));
    modal(existing?'Editar golpe':'Añadir golpe',`<form id="shot-form" data-id="${esc(id??'')}"><div class="modal-body">
      ${Object.keys(prefill).length?'<p class="context-note">Revisa los datos detectados antes de guardar.</p>':''}
      <div class="form-grid">
      ${field('Palo',`<select name="club" required autofocus>${optionList(clubOptions,s.club)}</select>`)}
      ${field('Escenario',`<select name="lie">${optionList(lieOptions,s.lie??(h.shots.length===0?'tee':''),'Sin dato')}</select>`)}
      ${field('Tipo de golpe',`<select name="swing">${optionList(swings,s.swing??inferred,'Sin dato')}</select>`)}
      ${field('Resultado',`<select name="result">${optionList(results,s.result,'Sin dato')}</select>`)}
      ${field('Distancia al objetivo ('+localUnit()+')',numberField('remaining',inputDistance(s.remaining),0,650,'.1'))}
      ${field('Vuelo hasta el primer bote ('+localUnit()+')',numberField('carry',inputDistance(s.carry),0,650,'.1'))}
      ${field('Distancia total ('+localUnit()+')',numberField('total',inputDistance(s.total),0,650,'.1'))}
      ${field('Contacto',`<select name="contact">${optionList(contacts,s.contact,'Sin dato')}</select>`)}
      </div>${field('Notas',`<textarea name="notes" rows="2" maxlength="600">${esc(s.notes)}</textarea>`)}
      </div>${formFooter(existing?'Guardar cambios':'Añadir golpe',existing?`<button type="button" class="button remove-btn" data-action="remove-shot" data-value="${esc(id)}">Quitar golpe</button>`:'')}</form>`);
  }
  function preferences(){
    modal('Preferencias',`<form id="prefs-form"><div class="modal-body"><div class="form-grid">
      ${field('Unidad de distancia',`<select name="unit"><option value="m"${selectedAttr(localUnit()==='m')}>Metros</option><option value="yd"${selectedAttr(localUnit()==='yd')}>Yardas</option></select>`)}
      ${field('Lateralidad',`<select name="hand"><option value="right"${selectedAttr(state.prefs.hand==='right')}>Diestro</option><option value="left"${selectedAttr(state.prefs.hand==='left')}>Zurdo</option></select>`)}
      </div><p class="soft">Las rondas se guardan en este navegador. Puedes descargar la tarjeta y el registro de golpes como archivo CSV.</p>
      <button type="button" class="button outline" data-action="export">${icon('download')} Descargar mis datos</button>
      </div>${formFooter('Guardar preferencias')}</form>`);
  }
  function bagEditor(id){
    const c=clubById(id);
    modal('Distancia de '+c.name,`<form id="bag-form" data-id="${id}"><div class="modal-body"><p class="soft">Anota tu vuelo habitual con swing completo. Puedes dejar el campo vacío para usar la mediana de tus mediciones.</p>
    ${field('Distancia de vuelo ('+localUnit()+')',numberField('distance',inputDistance(state.prefs.bag[id]),1,650,'.1'))}</div>${formFooter('Guardar distancia')}</form>`);
  }
  function tableDialog(){
    const r=selected();
    if(!r)return;
    const sum=summarize(r.holes);
    modal('Tarjeta · '+esc(r.course),`<div class="modal-body"><p class="soft">${esc(prettyDate(r.date))} · ${sum.played}/${r.size} hoyos guardados</p>
    <div class="table-wrap"><table><thead><tr><th>Hoyo</th><th>Par</th><th>Golpes</th><th>Putts</th><th>Penal.</th><th>Fairway</th><th>Green</th></tr></thead><tbody>
    ${r.holes.map(h=>`<tr><th scope="row"><button class="table-hole" data-action="table-hole" data-value="${h.num}">${pad(h.num)}</button></th><td>${h.par}</td><td>${h.saved?h.strokes:'—'}</td><td>${h.saved?h.putts??'—':'—'}</td><td>${h.saved?h.penalties:'—'}</td><td>${h.saved?fairways[h.fir]??'—':'—'}</td><td>${h.saved?girs[h.gir]??'—':'—'}</td></tr>`).join('')}
    </tbody></table></div></div><div class="modal-actions">${r.complete?'<button class="button outline" data-action="reopen">Reabrir ronda</button>':''}<button class="button primary" data-action="close">Cerrar tarjeta</button></div>`,true);
  }
  function saveHole(){
    const r=selected(), h=activeHole();
    if(!isEditable(r))return;
    if(h.strokes===null){message('Registra el total de golpes del hoyo.');main.querySelector('[data-score="strokes"]')?.focus();return;}
    if((h.putts??0)+h.penalties>h.strokes){message('Los putts y las penalidades no pueden superar el total de golpes.');return;}
    h.saved=true;
    if(r.current<r.size)r.current++;
    else if(r.holes.every(x=>x.saved)){
      r.complete=true;
      if(state.active===r.id)state.active=null;
    }
    if(persist()) message(r.complete?'Ronda finalizada.':'Hoyo '+h.num+' guardado.');
    render();
    get('hole-'+r.current)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function finishRound(){
    const r=selected();
    const remaining=r.holes.filter(h=>!h.saved).length;
    modal('Finalizar ronda',`<div class="modal-body"><p>${remaining?`Quedarán ${remaining} hoyos sin marcador guardado. Puedes reabrir la ronda desde la tarjeta.`:'La ronda pasará a tu historial.'}</p></div><div class="modal-actions"><button class="button outline" data-action="close">Seguir jugando</button><button class="button primary" data-action="confirm-finish">Finalizar ronda</button></div>`);
  }
  function closeDialog(){
    if(recognition){const running=recognition;recognition=null;try{running.abort();}catch{}}
    if(dialog.open)dialog.close();
    voiceReview=null;
  }
  const examples={score:'Hoyo uno, cinco golpes, dos putts, calle sí, green en regulación, sin penalizaciones.',shot:'Hierro siete, vuelo ciento cuarenta metros, total ciento cincuenta metros, desde fairway, contacto limpio.'};
  function voice(kind){
    voiceReview=null;
    const canListen=Boolean(window.SpeechRecognition||window.webkitSpeechRecognition);
    modal(kind==='score'?'Dictar marcador':'Dictar golpe',`<form id="voice-form" data-kind="${kind}"><div class="modal-body">
      <p class="soft">Ejemplo: “${examples[kind]}”</p>
      <div class="voice-tools">${canListen?`<button type="button" class="button voice-button" data-action="listen" data-kind="${kind}">${icon('mic')} Escuchar</button>`:''}<span id="voice-status" role="status">${canListen?'Puedes editar la transcripción. El reconocimiento usa el servicio de voz de tu navegador.':'Usa el micrófono de tu teclado o escribe la frase.'}</span></div>
      ${field('Dictado',`<textarea id="voice-text" name="transcript" rows="3" maxlength="700" placeholder="Habla o escribe aquí" required></textarea>`)}
      <div id="voice-fields" aria-live="polite"></div></div>
      <div class="modal-actions"><button type="button" class="button outline" data-action="close">Cancelar</button><button type="submit" class="button primary">${kind==='score'?'Revisar marcador':'Revisar golpe'}</button></div></form>`);
    if(canListen)listen();
  }
  function listen(){
    const button=dialog.querySelector('[data-action="listen"]');
    const status=get('voice-status'), area=get('voice-text');
    if(recognition){
      try{recognition.stop();}catch{} return;
    }
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    const run=new Recognition();
    const existing=area.value.trim();
    recognition=run;run.lang='es-CO';run.interimResults=true;run.maxAlternatives=1;
    run.onstart=()=>{
      if(recognition!==run)return;
      status.textContent='Escuchando…';button.innerHTML=`${icon('wave')} Detener`;
    };
    run.onresult=e=>{
      if(recognition!==run)return;
      area.value=[existing,Array.from(e.results,x=>x[0].transcript).join(' ')].filter(Boolean).join(' · ');
      voiceReview=null;get('voice-fields').innerHTML='';
      dialog.querySelector('[type="submit"]').textContent=dialog.querySelector('form').dataset.kind==='score'?'Revisar marcador':'Revisar golpe';
    };
    run.onerror=e=>{
      if(recognition!==run)return;
      status.textContent=e.error==='not-allowed'?'El micrófono requiere permiso. Puedes escribir o usar el dictado del teclado.':'El navegador no pudo transcribir. Puedes escribir o usar el dictado del teclado.';
    };
    run.onend=()=>{
      if(recognition!==run)return;
      recognition=null;
      if(status.textContent==='Escuchando…')status.textContent=area.value?'Revisa la transcripción.':'Puedes volver a intentar o escribir.';
      button.innerHTML=`${icon('mic')} Escuchar`;
    };
    try{run.start();}catch{recognition=null;status.textContent='El micrófono no está disponible. Puedes escribir la frase.';}
  }
  const voiceLabels={hole:'Hoyo',strokes:'Golpes',putts:'Putts',penalties:'Penalidades',par:'Par',firstPutt:'Primer putt',fir:'Fairway',gir:'Green en regulación'};
  function reviewVoice(form,transcript){
    const result=parseVoice(transcript,form.dataset.kind,localUnit());
    const region=get('voice-fields');
    if(!Object.keys(result).some(k=>k!=='hole')){
      region.innerHTML='<p class="context-note">No se identificaron datos. Prueba con el ejemplo de arriba.</p>';return;
    }
    if(form.dataset.kind==='shot'){
      closeDialog();shotExpanded=true;shotDialog(null,result);return;
    }
    const r=selected(), requested=result.hole??activeHole().num;
    if(requested>(r?.size??18)){
      region.innerHTML='<p class="context-note">El número indicado está fuera de esta ronda.</p>';return;
    }
    if(voiceReview && voiceReview.transcript===transcript){
      const current=ensureRound();
      current.current=requested;
      const h=current.holes[requested-1],values={...result};delete values.hole;
      Object.assign(h,values);
      if(h.par===3)h.fir='na'; else if(h.fir==='na')h.fir='';
      h.saved=false;
      if(persist())message('Dictado aplicado al hoyo '+requested+'.');
      closeDialog();render();get('hole-'+requested)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;
    }
    voiceReview={transcript};
    region.innerHTML=`<div class="voice-preview"><strong>Revisa el hoyo ${requested}</strong><dl>${Object.entries(result).filter(([k])=>k!=='hole').map(([k,v])=>`<div><dt>${voiceLabels[k]}</dt><dd>${esc(k==='fir'?fairways[v]:k==='gir'?girs[v]:k==='firstPutt'?displayDistance(v):v)}</dd></div>`).join('')}</dl></div>`;
    form.querySelector('[type="submit"]').textContent='Aplicar al hoyo';
  }
  const readNum=(data,key)=>data.get(key)==='' || data.get(key)===null?null:Number(data.get(key));
  document.addEventListener('submit', event=>{
    const form=event.target;
    if(!(form instanceof HTMLFormElement))return;
    event.preventDefault();
    const d=new FormData(form);
    if(form.id==='round-form'){
      const course=String(d.get('course')).trim();
      if(!course){form.elements.course.focus();return;}
      const size=Number(d.get('size'));
      const prior=[...state.rounds].reverse().find(r=>r.course.toLocaleLowerCase()===course.toLocaleLowerCase()&&r.size===size);
      const r=newRound(course,size,String(d.get('date')),prior?.holes??[]);
      state.rounds.push(r);state.active=r.id;state.selected=r.id;shotExpanded=false;
    }else if(form.id==='details-form'){
      const round=ensureRound(), h=round.holes[round.current-1], par=Number(d.get('par'));
      Object.assign(h,{par,distance:toMeters(readNum(d,'distance')),fir:par===3?'na':String(d.get('fir')),gir:String(d.get('gir')),sand:String(d.get('sand')),firstPutt:toMeters(readNum(d,'firstPutt')),notes:String(d.get('notes')).trim()});
    }else if(form.id==='prefs-form'){
      state.prefs.unit=d.get('unit');state.prefs.hand=d.get('hand');
    }else if(form.id==='bag-form'){
      const value=toMeters(readNum(d,'distance'));
      if(value===null)delete state.prefs.bag[form.dataset.id];
      else state.prefs.bag[form.dataset.id]=value;
    }else if(form.id==='shot-form'){
      const r=ensureRound(),h=r.holes[r.current-1];
      const id=form.dataset.id||uid();
      const values={id,club:String(d.get('club')),lie:String(d.get('lie')),swing:String(d.get('swing')),result:String(d.get('result')),contact:String(d.get('contact')),notes:String(d.get('notes')).trim()};
      for(const k of ['remaining','carry','total'])values[k]=toMeters(readNum(d,k));
      const index=h.shots.findIndex(s=>s.id===id);
      if(index<0)h.shots.push(values);else h.shots[index]=values;
      shotExpanded=true;
    }else if(form.id==='voice-form'){
      reviewVoice(form,String(d.get('transcript')).trim());return;
    }else if(form.id==='guide-form'){
      stopPlaying();sceneId=String(d.get('scene'));guideClub=String(d.get('club'));guideDistance=toMeters(readNum(d,'distance'));phase=0;stanceView='feet';render();return;
    }else return;
    persist();closeDialog();render();
  });
  function exportData(){
    if(!state.rounds.length){message('Todavía no hay rondas para descargar.');return;}
    const rows=[['Tipo','Campo','Fecha','Ronda','Finalizada','Hoyo','Par','Longitud (m)','Guardado','Golpes','Putts','Penalidades','Fairway','Green en regulación','Salvamento búnker','Primer putt (m)','N.º de golpe','Palo','Escenario','Tipo de golpe','Distancia objetivo (m)','Vuelo (m)','Distancia total (m)','Resultado','Contacto','Notas']];
    const yn=value=>value?'Sí':'No';
    for(const r of state.rounds){
      for(const h of r.holes.filter(hasDraft)){
        const prefix=[r.course,r.date,r.id,yn(r.complete),h.num,h.par,h.distance,yn(h.saved)];
        rows.push(['Hoyo',...prefix,h.strokes,h.putts,h.penalties,fairways[h.fir],girs[h.gir],bunkerResults[h.sand],h.firstPutt,'','','','','','','','','',h.notes]);
        for(const [i,s] of h.shots.entries()){
          rows.push(['Golpe',...prefix,'','','','','','','',i+1,clubById(s.club)?.name,sceneById(s.lie)?.name,swings[s.swing],s.remaining,s.carry,s.total,results[s.result],contacts[s.contact],s.notes]);
        }
      }
    }
    const csvCell=v=>{
      const value=String(v??'');
      const neutralized=typeof v==='string'&&/^\s*[=+@-]/.test(value)?"'"+value:value;
      return '"'+neutralized.replaceAll('"','""')+'"';
    };
    const blob=new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    anchor.href=url;anchor.download='green85-rondas-'+dateKey()+'.csv';anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  document.addEventListener('input',e=>{
    const input=e.target;
    if(input.matches('[data-score]')){
      if(!input.validity.valid)return;
      updateHole(input.dataset.score,input.value===''?(input.dataset.score==='penalties'?0:null):Number(input.value));
      if(input.dataset.score==='strokes')input.nextElementSibling.setAttribute('aria-label',input.value===''?'Empezar en el par del hoyo':'Sumar uno a golpes');
      return;
    }
    if(input.id==='voice-text'){
      voiceReview=null;get('voice-fields').innerHTML='';
      input.form.querySelector('[type="submit"]').textContent=input.form.dataset.kind==='score'?'Revisar marcador':'Revisar golpe';
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='guide-scene'||e.target.id==='guide-club')e.target.form.requestSubmit();
    if(e.target.matches('#shot-form select[name="club"]')&&e.target.value==='putter')e.target.form.elements.swing.value='putt';
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-view],[data-action]');
    if(!button||button.disabled)return;
    if(button.dataset.view){e.preventDefault();go(button.dataset.view);return;}
    const v=button.dataset.value;
    const a=button.dataset.action;
    if(a==='close'){closeDialog();return;}
    if(a==='prefs'){preferences();return;}
    if(a==='new-round'){newRoundDialog();return;}
    if(a==='hole-details'){detailsDialog();return;}
    if(a==='hole'||a==='table-hole'){closeDialog();switchHole(Number(v));return;}
    if(a==='prev-hole'||a==='next-hole'){switchHole(activeHole().num+(a==='prev-hole'?-1:1));return;}
    if(a==='step'){
      const k=button.dataset.field,delta=Number(button.dataset.delta),h=activeHole();
      const min=k==='strokes'?1:0;
      const val=h[k]===null?(delta===1?min===0?1:h.par:null):Math.min(99,Math.max(min,h[k]+delta));
      if(val!==null)updateHole(k,val);
      const input=main.querySelector('[data-score="'+k+'"]');
      if(input)input.value=val??'';
      if(k==='strokes'&&delta===1&&val!==null)button.setAttribute('aria-label','Sumar uno a golpes');
      return;
    }
    if(a==='metric'){
      const k=button.dataset.field;
      const original=activeHole()[k];
      const chosen=button.getAttribute('aria-pressed')==='true'?'':v;
      if(chosen===original)return;
      updateHole(k,chosen);
      for(const b of button.parentElement.querySelectorAll('[data-field="'+k+'"]')){
        const on=b.dataset.value===chosen;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',String(on));
      }
      return;
    }
    if(a==='save-hole'){
      const invalid=[...main.querySelectorAll('[data-score]')].find(i=>!i.validity.valid);
      if(invalid)invalid.reportValidity();else saveHole();
      return;
    }
    if(a==='toggle-shots'){
      shotExpanded=!shotExpanded;render();main.querySelector('.detail-toggle').focus({preventScroll:true});return;
    }
    if(a==='add-shot'||a==='edit-shot'){shotDialog(a==='edit-shot'?v:null);return;}
    if(a==='remove-shot'){
      const h=activeHole(), index=h.shots.findIndex(s=>s.id===v);
      if(index<0)return;
      const [old]=h.shots.splice(index,1);
      closeDialog();if(persist())message('Golpe quitado.',()=>{h.shots.splice(index,0,old);persist();render();});render();return;
    }
    if(a==='undo'){const undo=toastUndo;if(undo){toastUndo=null;toastNode.hidden=true;undo();}return;}
    if(a==='voice'){voice(button.dataset.kind);return;}
    if(a==='listen'){listen();return;}
    if(a==='card-table'){tableDialog();return;}
    if(a==='finish'){finishRound();return;}
    if(a==='confirm-finish'){
      const r=selected();r.complete=true;if(state.active===r.id)state.active=null;
      persist();closeDialog();render();return;
    }
    if(a==='reopen'){const r=selected();r.complete=false;state.active=r.id;persist();closeDialog();render();return;}
    if(a==='guide-club'){guideClub=v;sceneId=v==='driver'?'tee':v==='putter'?'green':v==='sw'?'bunker':'fairway';phase=0;stanceView='feet';go('guide');return;}
    if(a==='bag-edit'){bagEditor(v);return;}
    if(a==='stance-view'){changeStance(v);return;}
    if(a==='lesson-video'){showLessonVideo();return;}
    if(a==='phase'){stopPlaying();phase=Number(v);updatePhase();return;}
    if(a==='play'){play();return;}
    if(a==='export'){exportData();return;}
    if(a==='open-round'){
      state.selected=v;shotExpanded=false;persist();go('card');
      get('hole-'+activeHole().num)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;
    }
  });
  render();
  if(storageProblem)message('Tu navegador no pudo leer los datos guardados.');
  if('serviceWorker' in navigator && location.protocol!=='file:'){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
})();

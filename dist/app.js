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
  const themeKey='green79-theme';
  const currentTheme=()=>{try{return localStorage.getItem(themeKey)||'auto';}catch{return 'auto';}};
  function applyTheme(theme=currentTheme()){
    const root=document.documentElement;
    if(root?.dataset){if(theme==='light'||theme==='dark')root.dataset.theme=theme;else delete root.dataset.theme;}
    const dark=theme==='dark'||(theme!=='light'&&window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content',dark?'#0B1F18':'#0E2A20');
  }
  applyTheme();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change',()=>applyTheme());
  const main = get('main'), dialog = get('dialog'), toastNode=get('toast');
  const nativeHost=window.Green79Host;
  const playerScope=get('green79-player')?.content||'';
  const guest=get('green79-local')?.content==='guest';
  const shareable=guest||Boolean(playerScope);
  const googleClientId=get('green79-google-client')?.content;
  const nativeDrive=nativeHost?.driveAvailable===true;
  // Only the Google account e-mail is remembered, per profile, to reconnect without the account picker.
  const driveMemory={
    get:()=>player?localStorage.getItem(playerKey()+':cuenta-google'):null,
    set:email=>{if(player)localStorage.setItem(playerKey()+':cuenta-google',email);},
    clear:()=>{if(player)localStorage.removeItem(playerKey()+':cuenta-google');}
  };
  const directDrive=nativeDrive||googleClientId?Green79Drive.create(googleClientId,nativeDrive?nativeHost:null,{memory:driveMemory}):null;
  let driveReady=nativeDrive,directFolderUrl='';
  const standalone=()=>window.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone===true;
  let installPrompt=null;
  const key='green79-personal-v1'+(playerScope?':'+playerScope:'');
  const legacyKey='green85-personal-v1';
  const profiles=Green79Profiles.create(playerScope,nativeHost);
  let player=null, signingIn=false, restarting=false;
  const playerKey=()=>player.archive?key:key+':perfil:'+player.id;
  const empty=()=>({schema:1,active:null,selected:null,rounds:[],courses:[],differentials:[],prefs:{unit:'m',hand:'right',bag:{}}});
  let storageProblem=false;
  function readState(){
    try{
      const raw=localStorage.getItem(playerKey())??(player.archive&&!playerScope?localStorage.getItem(legacyKey):null);
      if(raw) {
        const parsed=JSON.parse(raw);
        if(parsed.schema===1 && Array.isArray(parsed.rounds) && parsed.prefs) return {...empty(),...parsed,courses:Array.isArray(parsed.courses)?parsed.courses:[],differentials:Array.isArray(parsed.differentials)?parsed.differentials:[]};
        storageProblem=true;
      }
    }catch{storageProblem=true;}
    return empty();
  }
  let state=empty();
  let view='card', sceneId='fairway', guideClub='', phase=0, guideDistance=null, shotExpanded=false, recognition=null, voiceReview=null, toastTimer, toastUndo;
  const nav=[['card','grid','Tarjeta'],['guide','target','Asistente de golpe'],['bag','bag','Mi bolsa'],['progress','chart','Progreso'],['handicap','flag','Campos y hándicap']];
  const headings={card:'Tarjeta de juego',guide:'Asistente de golpe',bag:'Mi bolsa',progress:'Mi progreso',handicap:'Campos y hándicap'};
  const subtitles={card:'Registra tu ronda y sigue tu juego hoyo a hoyo.',guide:'Elige el escenario para ver qué jugar y cómo colocarte.',bag:'Compara las referencias con las distancias que registras.',progress:'Consulta tus rondas y los patrones de tus golpes.',handicap:'Estima tu índice y guarda las tarjetas de los campos que juegas.'};
  const selected=()=>state.rounds.find(r=>r.id===state.selected) ?? state.rounds.find(r=>r.id===state.active) ?? null;
  const isEditable=r=>!r || !r.complete;
  const activeHole=()=>{const r=selected();return r?.holes[r.current-1] ?? Golf.blankHole(1);};
  const ensureRound=()=>{
    if(selected()) return selected();
    const r=newRound(); state.rounds.push(r);state.active=r.id;state.selected=r.id;return r;
  };
  const savedHoles=()=>state.rounds.flatMap(r=>r.holes.filter(h=>h.saved));
  const allShots=()=>savedHoles().flatMap(h=>h.shots);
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
    if(!player||restarting)return false;
    try{localStorage.setItem(playerKey(),JSON.stringify(state));storageProblem=false;driveSync?.notifyChange(state);return true;}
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
  function profileEntry(registering,error=''){
    document.documentElement.classList.add('profile-locked');
    stopGuideClip();
    swingStudio.beforeRender();
    toastNode.hidden=true;
    const title=registering?'Crea tu perfil':'Inicia sesión';
    main.innerHTML=`<section class="profile-entry"><div class="profile-entry-photo"></div><div class="profile-entry-content">
      <div class="app-wordmark"><img src="./assets/green79-logo.svg" alt=""><span>Green<strong>79</strong></span></div>
      <h1>${title}</h1>
      <p class="profile-intro">${registering?'Guarda tus rondas, campos y preferencias en tu propio perfil de este dispositivo.':'Abre tu perfil de Green79 para continuar con tu juego.'}</p>
      <form id="profile-access" novalidate data-mode="${registering?'register':'login'}">
        ${registering?field('Nombre del jugador','<input name="name" autocomplete="name" maxlength="70" required>'):''}
        ${field('Usuario o correo','<input name="username" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required>')}
        ${field('Contraseña',`<input type="password" name="password" autocomplete="${registering?'new-password':'current-password'}" minlength="8" maxlength="128" required>`)}
        ${registering?field('Repite la contraseña','<input type="password" name="confirmation" autocomplete="new-password" minlength="8" maxlength="128" required>'):''}
        <label class="profile-password-toggle"><input type="checkbox" id="show-profile-password"> Mostrar contraseña</label>
        ${registering?'<p class="soft">Usa al menos 8 caracteres en la contraseña. El primer perfil conserva los registros que ya estén guardados aquí.</p>':''}
        <p id="profile-access-status" class="profile-status" role="status">${esc(error)}</p>
        <button class="button primary" type="submit">${registering?'Crear perfil':'Entrar'}</button>
        <button class="button outline" type="button" data-action="${registering?'profile-login':'profile-register'}">${registering?'Ya tengo un perfil':'Crear otro perfil'}</button>
      </form>
      <p class="profile-local">Puedes jugar sin conexión. Las copias en Google Drive se conectan desde tu perfil.</p>
    </div></section>`;
    main.focus({preventScroll:true});
  }

  function openPlayer(profile,offerDrive=false){
    player=profile;
    state=readState();
    document.documentElement.classList.remove('profile-locked');
    render();
    if(storageProblem)message('Tu navegador no pudo leer los datos guardados.');
    void restoreDrive();
    if(offerDrive&&directDrive)backupDialog(true);
    else if(shareable&&new URLSearchParams(location.search).has('instalar')&&!standalone())installDialog();
  }

  async function accessProfile(form,data){
    if(signingIn)return;
    signingIn=true;
    const status=get('profile-access-status');
    const submit=form.querySelector('[type="submit"]');
    submit.disabled=true;
    status.textContent='Abriendo tu perfil…';
    const password=data.get('password');
    try{
      const registering=form.dataset.mode==='register';
      const username=String(data.get('username')??'').trim();
      if(!username||!password)throw new Error('Escribe tu usuario o correo y tu contraseña.');
      if(registering&&password!==data.get('confirmation'))throw new Error('Las contraseñas no coinciden.');
      const profile=registering?await profiles.register({name:data.get('name'),username,password}):
        await profiles.login(username,password);
      openPlayer(profile,true);
    }catch(error){status.textContent=error.message;}
    finally{signingIn=false;submit.disabled=false;}
  }

  function playerDialog(){
    modal('Mi perfil',`<form id="profile-name-form"><div class="modal-body profile-details">
      ${field('Nombre del jugador',`<input name="name" autocomplete="name" maxlength="70" value="${esc(player.name)}" required>`)}
      <p class="soft">Usuario <strong>${esc(player.username)}</strong></p>
      <p id="profile-edit-status" class="profile-status" role="status"></p>
      <div class="backup-actions">
        <button type="button" class="button outline" data-action="prefs">Preferencias</button>
        <button type="button" class="button outline" data-action="backup-open">Copias de seguridad</button>
        <button type="button" class="button outline" data-action="profile-logout">Cerrar sesión</button>
      </div>
      </div>${formFooter('Guardar nombre')}</form>`);
  }

  async function renamePlayer(form,name){
    const submit=form.querySelector('[type="submit"]');
    const status=get('profile-edit-status');
    const id=player.id;
    submit.disabled=true;
    try{
      const profile=await profiles.rename(id,name);
      if(restarting||player?.id!==id)return;
      player=profile;
      closeDialog();
      render();
      message('Nombre del perfil guardado.');
    }catch(error){status.textContent=error.message;}
    finally{submit.disabled=false;}
  }

  function logOutPlayer(){
    if(backupBusy){message('Espera a que termine la operación con Drive.');return;}
    restarting=true;
    profiles.logout();
    directDrive?.disconnect(false);
    stopGuideClip();
    swingStudio.beforeRender();
    closeDialog();
    state=empty();
    player=null;
    main.innerHTML='';
    document.documentElement.classList.add('profile-locked');
    location.reload();
  }

  function renderNav(){
    get('sidebar').innerHTML=`<a href="#card" data-view="card" class="brand"><img src="./assets/green79-logo.svg" class="brand-mark" alt=""><span>Green<span class="brand-n">79</span><i></i></span></a>
      <div class="nav-label">MI JUEGO</div><nav aria-label="Navegación principal">${nav.map(([id,g,label])=>`<a href="#${id}" data-view="${id}" class="nav-item ${view===id?'active':''}"${view===id?' aria-current="page"':''}>${icon(g)}<span>${label}</span></a>`).join('')}</nav>
      <div class="sidebar-bottom"><button type="button" data-action="prefs" class="nav-item">${icon('settings')} <span>Preferencias</span></button><button type="button" data-action="backup-open" class="nav-item">${icon('download')} <span>Copias de seguridad</span></button><div class="sidebar-foot"><span></span>${storageProblem?'Guardado no disponible':'Datos en este dispositivo'}</div></div>`;
    get('mobile-nav').innerHTML=nav.map(([id,g,label])=>`<a href="#${id}" data-view="${id}" class="${view===id?'active':''}"${view===id?' aria-current="page"':''}>${icon(g)}<span>${id==='guide'?'Asistente':id==='handicap'?'Campos':label}</span></a>`).join('');
  }
  function render(){
    if(!player||restarting)return;
    stopGuideClip();
    swingStudio.beforeRender();
    if(guideCaptionUrl){URL.revokeObjectURL(guideCaptionUrl);guideCaptionUrl=null;}
    renderNav();
    const top=`<header class="top"><div class="title-block"><div class="app-wordmark"><img src="./assets/green79-logo.svg" alt=""><span>Green<strong>79</strong></span></div><h1>${headings[view]}</h1><p>${subtitles[view]}</p></div>
      <div class="top-controls">${view==='card'?`<button class="button outline new-round" data-action="new-round">${icon('plus')} Nueva ronda</button>`:''}<button class="button icon-button profile-avatar" data-action="profile-open" aria-label="Mi perfil" title="${esc(player.name)}">${esc(Array.from(player.name)[0].toUpperCase())}</button></div></header>`;
    const install=shareable&&view==='card'&&!standalone()?`<div class="install-strip">
      <p><strong>Lleva Green79 al campo</strong><span> Abre la app desde tu pantalla de inicio.</span></p>
      <button type="button" class="button outline" data-action="install-app">${icon('download')} Instalar</button></div>`:'';
    main.innerHTML=`<div class="content">${top}${install}${({card:cardPage,guide:guidePage,bag:bagPage,progress:progressPage,handicap:handicapPage}[view])()}</div>`;
    if(view==='guide'){swingStudio.mount(get('swing-studio'));mountGuideFilm();mountSwingAnim();}
    else{swingAnim?.destroy();swingAnim=null;}
  }
  function stat(value,label,hint=''){
    const cls=value==='—'?' empty':/^−/.test(String(value))?' under':/^\+/.test(String(value))?' over':'';
    return `<div class="stat"><span class="stat-value${cls}">${value}</span><span class="stat-label">${label}</span>${hint?`<small>${hint}</small>`:''}</div>`;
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
        ${clubSequence(h,locked)}
        ${r||!locked?companionsMarkup(r,h,locked):''}
        <div class="save-row">${locked?`<span class="readonly-label">${icon('check')} Ronda finalizada</span>`:`<button class="button voice-button mobile-dictate" data-action="voice" data-kind="score" aria-label="Dictar este hoyo">${icon('mic')} Dictar</button><button class="button primary" data-action="save-hole">${icon('check')} ${h.num===total?'Guardar hoyo':'Guardar y avanzar'}</button>`}</div>
        <button class="detail-toggle" data-action="toggle-shots" aria-expanded="${shotExpanded}">${icon('layers')} <span>Detalles de los golpes</span><span class="count">${h.shots.length}</span>${icon(shotExpanded?'close':'down')}</button>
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
        ${leaderboard(r)}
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

  const companionsOf=r=>Array.isArray(r?.players)?r.players:[];
  function companionTotals(r,c){
    let strokes=0,par=0,played=0,putts=0;
    for(const h of r.holes){const s=c.scores?.[h.num];if(s?.strokes){strokes+=s.strokes;par+=h.par;played++;putts+=s.putts??0;}}
    return {strokes,par,played,putts,delta:strokes-par};
  }
  function leaderboard(r){
    if(!r||!companionsOf(r).length)return '';
    const me=summarize(r.holes);
    const rows=[{name:player.name+' (tú)',played:me.played,strokes:me.strokes,delta:me.delta,me:true},...companionsOf(r).map(c=>({name:c.name,...companionTotals(r,c)}))]
      .sort((a,b)=>(b.played?0:1)-(a.played?0:1)||a.delta-b.delta||a.strokes-b.strokes);
    return `<div class="leaderboard" aria-label="Clasificación de la ronda"><h3>Clasificación</h3><ol>${rows.map(x=>`<li class="${x.me?'me':''}"><span>${esc(x.name)}</span><small>${x.played} ${x.played===1?'hoyo':'hoyos'}</small><strong class="${x.played?x.delta<0?'under':x.delta>0?'over':'':'empty'}">${x.played?signed(x.delta):'—'}</strong><em>${x.played?x.strokes:'—'}</em></li>`).join('')}</ol></div>`;
  }
  function companionsMarkup(r,h,locked){
    const list=companionsOf(r);
    return `<section class="companions" aria-labelledby="companions-title">
      <div class="companions-head"><h3 id="companions-title">Compañeros de juego</h3>${locked?'':`<button type="button" class="button outline small" data-action="player-add"${disabled(list.length>=7)}>${icon('plus')} Añadir jugador</button>`}</div>
      ${list.length?`<ul class="companion-list">${list.map(c=>{const s=c.scores?.[h.num]??{};const tot=companionTotals(r,c);return `<li class="companion">
        <button type="button" class="companion-name" data-action="player-edit" data-value="${esc(c.id)}"${disabled(locked)}><strong>${esc(c.name)}</strong><small>${tot.played?signed(tot.delta)+' · '+tot.played+(tot.played===1?' hoyo':' hoyos'):'Sin hoyos registrados'}</small></button>
        <div class="stepper compact" role="group" aria-label="Golpes de ${esc(c.name)} en el hoyo ${h.num}">
          <button class="step" data-action="cstep" data-player="${esc(c.id)}" data-delta="-1" aria-label="Restar un golpe a ${esc(c.name)}"${disabled(locked)}>${icon('minus')}</button>
          <input type="number" inputmode="numeric" min="1" max="99" placeholder="—" data-companion="${esc(c.id)}" aria-label="Golpes de ${esc(c.name)}" value="${s.strokes??''}"${disabled(locked)}>
          <button class="step" data-action="cstep" data-player="${esc(c.id)}" data-delta="1" aria-label="Sumar un golpe a ${esc(c.name)}"${disabled(locked)}>${icon('plus')}</button>
        </div></li>`;}).join('')}</ul>`:`<p class="soft companions-empty">Lleva también el marcador de quienes juegan contigo. Cada jugador se guarda solo en esta ronda.</p>`}
    </section>`;
  }
  function setCompanionStrokes(id,value){
    const r=ensureRound();
    if(!isEditable(r))return;
    const c=companionsOf(r).find(x=>x.id===id);if(!c)return;
    const num=r.holes[r.current-1].num;
    c.scores??={};
    if(value===null)delete c.scores[num];else c.scores[num]={...(c.scores[num]??{}),strokes:value};
    persist();
  }
  function companionDialog(id=''){
    const r=selected(),c=companionsOf(r).find(x=>x.id===id);
    modal(c?'Editar jugador':'Añadir jugador',`<form id="companion-form" data-id="${esc(id)}"><div class="modal-body"><div class="form-grid">
      ${field('Nombre',`<input name="name" maxlength="60" required autocomplete="off" value="${esc(c?.name??'')}">`)}
      ${field('Índice de hándicap (opcional)',`<input name="hcp" type="number" inputmode="decimal" step=".1" min="-10" max="54" value="${c?.hcp??''}">`)}
      </div><p class="soft">Anota los golpes de este jugador en cada hoyo desde la tarjeta. Aparece en la clasificación y en la hoja de cálculo de la ronda.</p></div>
      ${formFooter(c?'Guardar jugador':'Añadir jugador',c?'<button type="button" class="button outline danger" data-action="player-remove" data-value="'+esc(c.id)+'">Quitar de la ronda</button>':'')}</form>`);
  }
  const shotName=index=>index===0?'Salida':'Golpe '+(index+1);
  function shotCoverage(h){
    if(h.strokes===null)return h.shots.length?h.shots.length+' golpes registrados':'';
    const pending=h.strokes-h.penalties-h.shots.length;
    if(pending>0)return 'Faltan '+pending+' '+(pending===1?'palo':'palos')+' por anotar';
    if(pending<0)return 'Hay más palos anotados que golpes ejecutados';
    return h.shots.length?'Secuencia completa':'';
  }
  function updateClubStatus(){
    const target=get('club-coverage');
    if(target)target.textContent=shotCoverage(activeHole());
  }
  function clubSequence(h,locked){
    const grouped=['Maderas','Hierros','Wedges','Putter'].map(group=>`<optgroup label="${group}">${clubs.filter(c=>c.group===group).map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}</optgroup>`).join('');
    return `<section class="club-sequence" aria-labelledby="club-sequence-title">
      <div class="club-sequence-head"><div><h3 id="club-sequence-title">Palo de cada golpe</h3><p id="club-coverage" role="status">${esc(shotCoverage(h))}</p></div>${!locked&&h.shots.length?'<button type="button" class="button outline" data-action="use-shot-count">Usar total registrado</button>':''}</div>
      ${h.shots.length?`<ol class="club-sequence-list">${h.shots.map((shot,index)=>{
        const club=clubById(shot.club);
        const readable=shot.lie==='green'?'Putt · golpe '+(index+1):shotName(index);
        const content=`<span>${esc(readable)}</span><strong>${esc(club?.name??'Palo')}</strong>`;
        return `<li>${locked?`<span class="recorded-club">${content}</span>`:`<button type="button" class="recorded-club" data-action="edit-shot" data-value="${esc(shot.id)}" aria-label="Editar ${esc(readable)} con ${esc(club?.name??'palo')}">${content}</button>`}</li>`;
      }).join('')}</ol>`:''}
      ${locked?(!h.shots.length?'<p class="soft">Sin palos registrados para este hoyo.</p>':''):`<form id="quick-shot-form" class="quick-shot-form">
        ${field(h.shots.length?'Palo del golpe '+(h.shots.length+1):'Palo de salida',`<select name="club" id="quick-shot-club" required><option value="">Selecciona un palo</option>${grouped}</select>`)}
        <button class="button primary" type="submit">${icon('plus')} Añadir palo</button></form><button type="button" class="button outline dictar-palo" data-action="voice" data-kind="shot">${icon('mic')} Dictar golpe</button>`}
      </section>`;
  }
  function clubStroke(club,index){
    const lie=club==='putter'?'green':index===0?'tee':'';
    return {id:uid(),club,lie,swing:lie==='green'?'putt':lie==='tee'?'full':'',remaining:null,carry:null,total:null,result:'',contact:'',notes:''};
  }
  function shotList(h,locked){
    return `<div class="shots">${h.shots.length?`<ol>${h.shots.map((s,i)=>`<li><span class="shot-order">${pad(i+1)}</span><div><strong>${esc(clubById(s.club)?.name??'Palo')}</strong><small>${[sceneById(s.lie)?.name,s.carry!==null&&s.carry!==undefined?'Vuelo '+displayDistance(s.carry):null,s.total!==null&&s.total!==undefined?'Total '+displayDistance(s.total):null,results[s.result]].filter(Boolean).map(esc).join(' · ')}</small></div>${locked?'':`<button class="icon-button" data-action="edit-shot" data-value="${esc(s.id)}" aria-label="Editar golpe ${i+1}">${icon('edit')}</button>`}</li>`).join('')}</ol>`:'<p class="soft">Anota los golpes que quieras analizar.</p>'}
      ${locked?'':`<div class="shot-actions"><button class="button outline" data-action="add-shot">${icon('plus')} Añadir golpe</button></div>`}</div>`;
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
  const {swingPhases:phases,phaseTerms}=SwingLessons;
  const swingStudio=SwingStudio.create({phase:()=>phase,selectPhase,reference:index=>SwingPhotos.choose(guideSelection(),index),
    backupVideo:directDrive?backupSwingVideo:undefined});
  const stanceViews={front:'De frente',side:'De lado',grip:'Agarre',feet:'Desde arriba',terrain:'Contacto'};
  let stanceView='front';
  // Medidas sobre el golfista 3D en el análisis del swing (se pueden ocultar).
  let guideMeasures=true;
  const frameViews={'down-the-line':'De lado','face-on':'De frente'};
  let frameView='down-the-line';

  const practiceScene=id=>id==='driver'?'tee':id==='putter'?'green':id==='sw'?'bunker':'fairway';
  let guideChanged='';
  // Animated technical illustration (swing-anim.js) for the selected club and scenario.
  let swingAnim=null;
  function mountSwingAnim(){
    const host=get('swing-anim');
    if(!host||!globalThis.SwingAnim)return;
    const {club,scene,left}=guideSelection();
    swingAnim?.destroy();
    // The guide stays usable even if the animation cannot start (old WebView, minimal DOM).
    const overlay=(api,ph)=>guideMeasures&&globalThis.SwingMeasures?SwingMeasures.phaseOverlay(api,ph,{label:false}):'';
    try{swingAnim=SwingAnim.render(host,{club:club.id,scene:scene.id,hand:left?'left':'right',phase,overlay});}
    catch(error){swingAnim=null;console.warn('Green79: animación no disponible',error);}
  }
  function guideSelection(){
    const scene=sceneById(sceneId), recommended=suggestion(scene);
    const club=clubById(guideClub||recommended?.club.id||scene.options[0]);
    const left=state.prefs.hand==='left';
    return {scene,recommended,club,left,stance:SwingGraphics.stanceFor(club,scene,true),lesson:SwingLessons.forShot(club,scene.id,true)};
  }

  function guidePage(){
    const selection=guideSelection();
    const {scene,recommended,club,left,lesson}=selection;
    return `<div class="guide-setup card">
      <div class="section-top"><span class="vignette">${icon('target')}</span><div><h2>Prepara tu golpe</h2><p>Elige el escenario y luego uno de los palos disponibles para ese golpe.</p></div></div>
      <form class="guide-form" id="guide-form">
      ${field('Escenario',`<select id="guide-scene" name="scene">${scenes.map(s=>`<option value="${s.id}"${selectedAttr(s.id===scene.id)}>${s.name}</option>`).join('')}</select>`)}
      ${field('Distancia de vuelo ('+localUnit()+')',numberField('distance',inputDistance(guideDistance),1,650,'.1',false,'Opcional'))}
      ${field('Palo para la guía',`<select name="club" id="guide-club">${optionList(Object.fromEntries(scene.options.map(id=>[id,clubById(id).name])),guideClub,'Selección automática')}</select>`)}
      <button class="button primary" type="submit">Consultar golpe</button>
      </form><div class="guide-shortcuts"><button type="button" class="button primary studio-jump" data-action="studio-jump">Comparar con mi video</button><button type="button" class="button outline stance-jump" data-action="stance-jump">Ver postura</button><button type="button" class="button outline" data-action="technique-jump">Ver las cinco fases</button></div></div>
      <div class="guide-scenario card">
        <span class="club-token">${club.short}</span>
        <div><h2>${club.name} <span>· ${scene.name}</span></h2><p>${lesson.type}</p>
        ${recommended&&recommended.club.id===club.id?`<p class="guide-qualifier">Vuelo de referencia de ${club.name} · ${displayDistance(recommended.distance)}.</p>`:guideDistance!==null&&!guideClub&&!['green','bunker','fringe'].includes(scene.id)?'<p class="guide-qualifier">Añade tu distancia en Mi bolsa o registra tres vuelos con swing completo para comparar por distancia.</p>':''}</div>
      </div>
      ${scene.id==='tee'&&['driver','m3'].includes(club.id)?`<p class="guide-tee-note">Para elegir entre driver y madera 3, revisa la distancia hasta los obstáculos y el lado hacia el que sueles fallar. ${referenceLink(bagSources.teeVideo,'Ver comparación de LaMulligang')}</p>`:''}
      <div class="guide-workbench">
        <section class="card stance-section" aria-labelledby="stance-title">
          <div class="section-top"><span class="vignette">${icon('layers')}</span><div><h2 id="stance-title" tabindex="-1">Stance y setup</h2><p>${esc(club.name)} · ${esc(scene.name)}</p></div>
          <button class="button outline stance-hand" data-action="prefs" aria-label="Cambiar lateralidad, actual ${left?'zurdo':'diestro'}">${left?'Zurdo':'Diestro'}</button></div>
          <div class="stance-tabs" role="group" aria-label="Vistas de postura">${Object.entries(stanceViews).map(([id,name])=>`<button class="seg" data-action="stance-view" data-value="${id}" aria-pressed="${id===stanceView}">${name}</button>`).join('')}</div>
          <div id="stance-view">${stanceMarkup(selection)}</div>
        </section>
        <section class="card technique-section" aria-labelledby="technique-title">
          <div class="section-top"><span class="vignette lime">${icon('activity')}</span><div><h2 id="technique-title" tabindex="-1">Análisis del swing</h2><p>${esc(club.name)} · ${esc(scene.name)}</p></div></div>
          <div class="phase-track" role="group" aria-label="Fases del swing">${phases.map((p,i)=>`<button data-action="phase" data-value="${i}" class="${phase===i?'picked':''}" aria-pressed="${phase===i}">${p}</button>`).join('')}</div>
          <div class="measure-toggle"><button type="button" class="button outline small" data-action="guide-measures" aria-pressed="${guideMeasures}">${guideMeasures?'Ocultar medidas':'Mostrar medidas'}</button><small>Las medidas cambian con la etapa: base, bola y apoyo de frente; postura y distancias de lado; giros en la subida, la parte alta y el impacto.</small></div>
          <div id="swing-anim" class="swing-anim-host"></div>
          ${gapFigure(selection)}
          ${shotSpecMarkup(selection)}
          ${shotVideoMarkup(selection)}
          ${filmMarkup(selection)}
          <div id="phase-content">${phaseMarkup(selection)}</div>
        </section>
      </div>
      ${SwingStudio.markup()}
      ${lesson.extra?`<div class="card extra-lesson"><div><h2>Otra clase para este golpe</h2><p>${esc(lesson.extra.title)} · ${esc(lesson.extra.teacher)}</p></div>${videoLink(lesson.extra)}</div>`:''}
      <details class="card sources"><summary>Fuentes de técnica y postura</summary>
        <ul>
          <li>David Vanegas · <cite>Biblia del Golf – Diestros</cite>, p. 2. Apoyo en laderas, postura en arena y golpes de aproximación.</li>
          <li>Titleist · Justin Parsons, Joanna Coe, Trillium Rose y Brad Faxon. Postura, juego corto, arena y putt.</li>
          <li>PGA of America · Sharon Fletcher. Equilibrio con la bola en pendiente.</li>
          <li>US Golf TV · Todd Kolb. Golpes de recuperación por debajo de ramas.</li>
          <li>${referenceLink('https://www.dannymaude.com/blog/this-is-how-to-strike-your-fairway-woods-and-long-irons','Danny Maude · Hierros largos y maderas')}</li>
          <li>Figura 3D: malla humana, esqueleto y pesos de ${referenceLink('https://github.com/makehumancommunity/mpfb2','MakeHuman / MPFB2')} (CC0 1.0), dibujada con ${referenceLink('https://threejs.org','three.js')} (MIT). La pose sale del modelo de Green79 y es una referencia visual, no una captura de un jugador real.</li>
        </ul>
      </details>`;
  }

  function specFor(selection){
    try{return globalThis.ShotSpec?.forShot(selection.club.id,selection.scene.id,{hand:selection.left?'left':'right'})??null;}catch{return null;}
  }
  const specRowsFor=(spec,label)=>(spec?.setup??[]).filter(r=>r.label===label);
  function stanceCaption(spec,rows){
    return rows.map(r=>`<span>${esc(r.value)} ${basisTag(r.basis)}${citeMarks(spec,r.src)}</span>`).join(' ');
  }
  function still3D(selection,view,phaseIndex,overlay,aria){
    try{return SwingAnim.still(selection.club.id,selection.scene.id,phaseIndex,view,{hand:selection.left?'left':'right',overlay,aria});}
    catch(error){console.warn('Green79: lámina no disponible',error);return '';}
  }
  // Encuadre cercano para las láminas de preparación (el cuerpo ocupa casi toda la altura).
  const closeView=(id,zoom=1.6)=>({...SwingAnim.views[id],zoom,focus:'P',offset:[0,-.2,.12]});
  function stance3DMarkup(selection){
    const {club,scene,lesson,stance}=selection;
    const spec=specFor(selection);
    const sources=spec?`<p class="stance-3d-sources">Fuentes en «Ficha del golpe» → Preparación.</p>`:'';
    if(stanceView==='front'){
      const w=SwingMeasures.weight(club.id,scene.id);
      const img=still3D(selection,closeView('face-on',1.42),0,api=>SwingMeasures.front(api,w),`${club.name}, ${scene.name}: de frente, con la posición de los pies, la bola y el reparto del peso`);
      const wtxt=`<span>${esc(w.text)} ${basisTag(w.basis==='Modelo'?'modelo':'convención')}${spec?citeMarks(spec,w.src):''}</span>${w.note?`<small>${esc(w.note)}</small>`:''}`;
      return `<figure class="stance-3d">${img}<figcaption><strong>Pies, bola y apoyo</strong>
        <dl class="stance-3d-list"><div><dt>Apoyo</dt><dd>${wtxt}</dd></div>
        <div><dt>Bola</dt><dd>${stanceCaption(spec,specRowsFor(spec,'Posición de la bola'))||esc(stance.position)}</dd></div>
        <div><dt>Base</dt><dd>${stanceCaption(spec,specRowsFor(spec,'Ancho de base').concat(specRowsFor(spec,'Base')))||esc(stance.width)}</dd></div></dl></figcaption></figure>${sources}`;
    }
    if(stanceView==='side'){
      const img=still3D(selection,closeView('down-the-line',1.38),0,api=>SwingMeasures.side(api),`${club.name}, ${scene.name}: de lado, con la distancia a la bola y entre el mango y el cuerpo`);
      return `<figure class="stance-3d">${img}<figcaption><strong>Postura y distancia al palo</strong>
        <dl class="stance-3d-list"><div><dt>Mango y cuerpo</dt><dd>${stanceCaption(spec,specRowsFor(spec,'Manos y muslos'))||'Una mano abierta entre el extremo del mango y los muslos.'}</dd></div>
        ${specRowsFor(spec,'Distancia a la bola').length?`<div><dt>Distancia a la bola</dt><dd>${stanceCaption(spec,specRowsFor(spec,'Distancia a la bola'))}</dd></div>`:''}
        <div><dt>Cómo colocarte</dt><dd>${esc(lesson.setup.posture)}</dd></div></dl>
        <small class="stance-3d-note">Las distancias en centímetros salen de la figura (estatura media, 1,73 m): úsalas como orden de magnitud.</small></figcaption></figure>${sources}`;
    }
    return gripPhotosMarkup(selection,spec)+sources;
  }
  // Fotos reales de agarre con licencia libre (Wikimedia Commons), elegidas según el golpe.
  const GRIP_PHOTOS={
    superpuesto:{src:'assets/grips/superpuesto.jpg',title:'Agarre superpuesto (Vardon)',text:'El meñique de la mano de abajo descansa sobre el nudillo del índice de la mano de arriba; las dos manos trabajan como una.',credit:'Harry Vardon, How to Play Golf (1912). Dominio público.',url:'https://commons.wikimedia.org/wiki/File:How_to_play_golf_(Vardon_grip)_(page_111_crop).jpg'},
    diezDedos:{src:'assets/grips/diez-dedos.jpg',title:'Agarre de diez dedos',text:'Las manos se tocan pero no se cruzan: los diez dedos van sobre el mango.',credit:'Harry Vardon, How to Play Golf (1912). Dominio público.',url:'https://commons.wikimedia.org/wiki/File:How_to_play_golf_(Vardon_grip)_(page_107_crop).jpg'},
    pulgar:{src:'assets/grips/pulgar-evans.jpg',title:'Pulgar de la mano de arriba',text:'Pulgar e índice de cada mano forman una V sobre el mango; la posición del pulgar de la mano de arriba es clave.',credit:'Chick Evans, Chick Evans\u2019 Golf Book (1921). Dominio público.',url:"https://commons.wikimedia.org/wiki/File:Chick_Evans'_golf_book_(1921)_(14576613438).jpg"},
    dedos:{src:'assets/grips/dedos-izquierda.jpg',title:'Mango en los dedos',text:'Cómo se cierran los dedos de la mano de arriba sobre el mango.',credit:'Bobjgalindo (2010), Wikimedia Commons. CC BY 4.0.',url:'https://commons.wikimedia.org/wiki/File:Illustration_of_golf_grip_and_fingers.jpg'},
    putt:{src:'assets/grips/putt-evans.jpg',title:'Agarre de putt',text:'El putt lleva un agarre propio, distinto al de los demás golpes (agarre de putt de Chick Evans, 1921).',credit:'Chick Evans, Chick Evans\u2019 Golf Book (1921). Dominio público.',url:"https://commons.wikimedia.org/wiki/File:Chick_Evans'_golf_book_(1921)_(14576613438).jpg"}
  };
  function gripChokeCm(selection){
    try{const m=SwingAnim.model(selection.club.id,selection.scene.id,selection.left?'left':'right');
      return Math.max(0,Math.round(((m.choke??0)-(selection.club.id==='putter'?.06:.10))*100));}catch{return 0;}
  }
  function gripCard(photo,extra='',mirror=false){
    return `<figure class="grip-photo"><div class="grip-photo-img"><img src="${photo.src}" alt="${esc(photo.title)}" loading="lazy"${mirror?' style="transform:scaleX(-1)"':''}>${extra}</div>
      <figcaption><strong>${esc(photo.title)}</strong><span>${esc(photo.text)}</span><small><a href="${photo.url}" target="_blank" rel="noopener">${esc(photo.credit)}</a></small></figcaption></figure>`;
  }
  function gripPhotosMarkup(selection,spec){
    const {club,scene,lesson}=selection;
    const gripRows=specRowsFor(spec,'Agarre'), faceRows=specRowsFor(spec,'Cara del palo');
    const putt=club.id==='putter';
    const choke=putt?0:gripChokeCm(selection);
    const chokeMark=choke?`<svg class="grip-mark" viewBox="0 0 347 488" aria-hidden="true"><defs><marker id="gmA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#e8f45a"/></marker></defs><line x1="118" y1="212" x2="30" y2="212" stroke="#e8f45a" stroke-width="7" marker-end="url(#gmA)"/><rect x="18" y="150" width="232" height="40" rx="9" fill="#173c2b" opacity=".92"/><text x="134" y="177" text-anchor="middle" fill="#fff" font-size="21" font-weight="700">Manos ≈ ${choke} cm más abajo</text></svg>`:'';
    const notes=[];
    if(gripRows.length)notes.push(`<div><dt>En esta situación</dt><dd>${stanceCaption(spec,gripRows)}</dd></div>`);
    if(choke&&!gripRows.length)notes.push(`<div><dt>Altura en el mango</dt><dd><span>Baja las manos unos ${choke} cm para acortar el palo y ganar control ${basisTag('modelo')}</span></dd></div>`);
    if(faceRows.length)notes.push(`<div><dt>Cara del palo</dt><dd>${stanceCaption(spec,faceRows)}<span> Abre primero la cara y después toma el agarre.</span></dd></div>`);
    let cards, intro;
    if(putt){
      intro='Agarre de putt';
      cards=gripCard(GRIP_PHOTOS.putt,'',selection.left);
      notes.push(`<div><dt>Variantes</dt><dd><span>Superposición invertida (el índice de la mano de arriba descansa sobre los dedos de la de abajo; es la más usada), mano izquierda abajo y garra (los dedos de la mano de abajo sobre el mango y el pulgar debajo) ${basisTag('convención')}<sup class="cite"><a href="https://www.golfmonthly.com/videos/putting-tips/putting-technique-drills" target="_blank" rel="noopener">GM</a></sup></span></dd></div>`);
    }else{
      intro=scene.id==='bunker'?'Agarre en el búnker':choke?'Agarre más abajo en el mango':'Agarre para el swing completo';
      const bunker=scene.id==='bunker'?`<figure class="grip-photo grip-schema"><div class="grip-photo-img"><svg viewBox="0 0 320 220" role="img" aria-label="Esquema: cara del palo cuadrada y abierta vistas desde arriba"><rect width="320" height="220" fill="#efe3c4"/><line x1="10" y1="40" x2="310" y2="40" stroke="#173c2b" stroke-dasharray="6 5" stroke-width="2"/><text x="300" y="30" text-anchor="end" font-size="13" fill="#173c2b">Línea al objetivo →</text><g transform="translate(90,120)"><rect x="-40" y="-9" width="80" height="18" rx="9" fill="#9aa3a8"/><line x1="-40" y1="-9" x2="40" y2="-9" stroke="#173c2b" stroke-width="4"/><text y="62" text-anchor="middle" font-size="14" fill="#173c2b">Cuadrada</text></g><g transform="translate(230,120) rotate(-28)"><rect x="-40" y="-9" width="80" height="18" rx="9" fill="#9aa3a8"/><line x1="-40" y1="-9" x2="40" y2="-9" stroke="#b54708" stroke-width="4"/></g><text x="230" y="182" text-anchor="middle" font-size="14" font-weight="700" fill="#b54708">Abierta</text></svg></div><figcaption><strong>Cara abierta, luego el agarre</strong><span>Esquema visto desde arriba: gira la cara hacia el cielo y a la derecha (diestros) antes de colocar las manos.</span><small>Esquema de Green79.</small></figcaption></figure>`:'';
      cards=bunker+gripCard(GRIP_PHOTOS.superpuesto,chokeMark,selection.left)+gripCard(GRIP_PHOTOS.diezDedos,'',selection.left)+gripCard(GRIP_PHOTOS.pulgar,'',selection.left)+gripCard(GRIP_PHOTOS.dedos,'',selection.left);
      notes.push(`<div><dt>Tipos de agarre</dt><dd><span>Superpuesto (Vardon), entrelazado (el meñique de la mano de abajo se entrelaza con el índice de la de arriba) y diez dedos; elige el que te resulte cómodo ${basisTag('convención')}<sup class="cite"><a href="https://golf.com/instruction/how-to-hold-a-golf-club-the-proper-golf-grip/" target="_blank" rel="noopener">GOLF</a></sup></span></dd></div>`);
    }
    return `<section class="grip-photos" aria-label="${esc(intro)}"><h4>${esc(intro)}</h4>
      <div class="grip-strip">${cards}</div>
      <dl class="stance-3d-list"><div><dt>Agarre</dt><dd>${esc(lesson.setup.grip)}</dd></div>${notes.join('')}</dl>
      <small class="stance-3d-note">Fotos reales con licencia libre (Wikimedia Commons). ${selection.left?'Se muestran en espejo para zurdos. ':''}No encontré fotos libres del agarre entrelazado ni de la garra en el putt.</small></section>`;
  }
  function gapFigure(selection){
    if(!globalThis.SwingMeasures||selection.club.id==='putter')return '';
    const spec=specFor(selection);
    const img=still3D(selection,closeView('down-the-line',1.45),0,api=>SwingMeasures.side(api),`${selection.club.name}, ${selection.scene.name}: distancia entre el palo y el cuerpo en la preparación`);
    return `<figure class="gap-figure">${img}<figcaption><strong>Distancia del palo al cuerpo</strong>${stanceCaption(spec,specRowsFor(spec,'Manos y muslos'))}</figcaption></figure>`;
  }
  function stanceMarkup(selection){
    const {stance,left,club,scene,lesson}=selection;
    const {setup}=lesson;
    if(['front','side','grip'].includes(stanceView)&&globalThis.SwingMeasures&&globalThis.SwingAnim)return stance3DMarkup(selection)+`
      <dl class="scenario-technique"><div><dt>Cómo colocarte</dt><dd>${setup.posture}</dd></div>
        <div><dt>Alineación</dt><dd>${setup.alignment}</dd></div>
        <div><dt>Contacto</dt><dd>${setup.contact}</dd></div></dl>`;
    const planView=stanceView==='feet';
    const behindBall=['above','below'].includes(scene.id);
    const diagram=planView?SwingGraphics.feet(stance,left):SwingGraphics.contact(scene,club,stance,left);
    const key=planView?[]:SwingGraphics.contactKey(scene,club,stance);
    const photo=planView?'':SwingPhotos.terrain(selection);
    const legend=key.length?`<ul class="stance-legend" aria-label="Claves de la ilustración">${key.map(([symbol,label])=>`<li><i class="stance-key stance-key-${symbol}" aria-hidden="true"></i>${label}</li>`).join('')}</ul>`:'';
    const guide=`<div class="stance-art" data-scene="${scene.id}">${diagram}</div>${legend}`;
    return `<figure class="stance-figure">
      <div class="stance-plate">
        <div class="stance-plate-heading">
          <span>${esc(scene.name)}</span>
          <small>${planView?'Desde arriba':photo?'De frente':behindBall?'Desde detrás':'De lado'}</small>
        </div>
        ${photo?`${photo}<details class="stance-contact-details"><summary>Ver por dónde entra el palo</summary>${guide}</details>`:guide}
      </div>
      <figcaption>${planView?'La bola se muestra respecto al centro de tu base. Los contornos indican el reparto del apoyo.':setup.terrain}</figcaption>
      </figure>
      <dl class="stance-cues"><div><dt>Bola</dt><dd>${stance.position}</dd></div>
        <div><dt>Base</dt><dd>${stance.width[0].toUpperCase()+stance.width.slice(1)}${stance.open?' y algo abierta':''}</dd></div></dl>
      <div class="stance-support-note"><strong>${stance.support.title}</strong><p>${stance.support.note}</p></div>
      <dl class="scenario-technique"><div><dt>Cómo colocarte</dt><dd>${setup.posture}</dd></div>
        <div><dt>Agarre</dt><dd>${setup.grip}</dd></div>
        <div><dt>Alineación</dt><dd>${setup.alignment}</dd></div>
        <div><dt>Contacto</dt><dd>${setup.contact}</dd></div></dl>`;
  }

  function timecode(seconds){
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  const clipWindow=video=>{
    const own=state.prefs.clips?.[video.id];
    return own?{start:own.start,end:own.end??undefined,own:true}:{start:video.start??0,end:video.end,own:false};
  };
  // Reproductor oficial de YouTube. En las apps (Android/iOS) se carga a través de la página
  // publicada en GitHub Pages: YouTube exige un origen web identificable (error 152/153 si falta).
  const PAGES_PLAYER='https://guillermogiraldofac-lab.github.io/Green79/yt.html';
  const inApp=()=>!!globalThis.Green79Host||location.protocol==='green79:'||location.hostname==='appassets.androidplatform.net';
  const watchUrl=(id,start)=>`https://www.youtube.com/watch?v=${encodeURIComponent(id)}${start?`&t=${start|0}s`:''}`;
  function youtubeEmbed(id,start,end,title){
    let src;
    if(inApp()){
      const q=new URLSearchParams({id,start:String(start||0)});
      if(end)q.set('end',String(end));
      src=`${PAGES_PLAYER}?${q}`;
    }else{
      const params=new URLSearchParams({start:String(start||0),rel:'0',playsinline:'1',modestbranding:'1',hl:'es-419',enablejsapi:'1'});
      if(end)params.set('end',String(end));
      if(/^https?:$/.test(location.protocol))params.set('origin',location.origin);
      src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}`;
    }
    return `<div class="clip-frame" data-watch="${esc(watchUrl(id,start))}"><iframe src="${esc(src)}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
      <p class="clip-open"><span>Toca ▶ en el video para reproducir.</span><a class="video-external" target="_blank" rel="noopener noreferrer" href="${esc(watchUrl(id,start))}">¿No carga? Abrir en YouTube en el tramo</a></p>`;
  }
  // Vigila el reproductor: si YouTube rechaza el video o no arranca, ofrece abrirlo en YouTube.
  const players=new Map();
  const playerErrors={2:'El enlace o el tramo no son válidos.',5:'Este dispositivo no pudo reproducir el video dentro de Green79.',
    100:'El video no existe, es privado o fue retirado.',101:'El autor de este video no permite reproducirlo fuera de YouTube.',
    150:'El autor de este video no permite reproducirlo fuera de YouTube.',152:'YouTube rechazó el reproductor incrustado en esta app.',
    153:'YouTube rechazó el reproductor incrustado en esta app.'};
  function playerHint(box,text){
    if(!box?.isConnected)return;
    box.querySelector('.clip-hint')?.remove();
    box.insertAdjacentHTML('beforeend',`<div class="clip-hint" role="status"><span>${esc(text)}</span><a class="button small" target="_blank" rel="noopener noreferrer" href="${esc(box.dataset.watch)}">Abrir en YouTube en el tramo</a></div>`);
  }
  function watchPlayer(host){
    const box=host?.querySelector('.clip-frame:not([data-watched])'), frame=box?.querySelector('iframe');
    if(!frame)return;
    box.dataset.watched='1';
    const entry={box,ready:false};
    players.set(frame.contentWindow,entry);
    const hello=()=>{try{frame.contentWindow.postMessage(JSON.stringify({event:'listening',id:1,channel:'widget'}),'*');}catch{}};
    frame.addEventListener('load',()=>{hello();setTimeout(hello,700);setTimeout(hello,2000);});
    entry.timer=setTimeout(()=>{if(!entry.ready)playerHint(box,'¿El video no arranca? Ábrelo en YouTube en el mismo tramo.');},12000);
  }
  globalThis.addEventListener?.('message',event=>{
    const entry=players.get(event.source);
    if(!entry||!/^https:\/\/(www\.youtube-nocookie\.com|www\.youtube\.com|guillermogiraldofac-lab\.github\.io)$/.test(event.origin))return;
    let data=event.data;
    if(typeof data==='string'){try{data=JSON.parse(data);}catch{return;}}
    if(!data||typeof data!=='object')return;
    if(data.event==='onError'){
      entry.ready=true;clearTimeout(entry.timer);
      playerHint(entry.box,playerErrors[data.info]??`YouTube no pudo reproducir el video (código ${Number(data.info)||'desconocido'}).`);
    }else if(['onReady','initialDelivery','infoDelivery','onStateChange'].includes(data.event)&&!entry.ready){
      entry.ready=true;clearTimeout(entry.timer);
      if(!entry.box.querySelector('.clip-hint.error'))entry.box.querySelector('.clip-hint')?.remove();
    }
  });
  function clipPlayer(video){
    const w=clipWindow(video);
    return youtubeEmbed(video.id,w.start,w.end,`${video.topic??video.title} · ${video.teacher}`);
  }
  // Video propio de referencia por palo y situación (enlace público de YouTube y tramo elegido).
  const shotKey=selection=>selection.club.id+':'+selection.scene.id;
  function youtubeRef(text){
    const raw=String(text??'').trim();
    if(/^[\w-]{11}$/.test(raw))return {id:raw,start:null};
    let url;
    try{url=new URL(raw.includes('://')?raw:'https://'+raw);}catch{return null;}
    const host=url.hostname.replace(/^(www|m|music)\./,'');
    let id=null;
    if(host==='youtu.be')id=url.pathname.slice(1,12);
    else if(host==='youtube.com'||host==='youtube-nocookie.com'){
      id=url.searchParams.get('v')??(/^\/(shorts|embed|live)\/([\w-]{11})/.exec(url.pathname)?.[2]??null);
    }
    if(!id||!/^[\w-]{11}$/.test(id))return null;
    const t=url.searchParams.get('t')??url.searchParams.get('start');
    let start=null;
    if(t){const m=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);if(m)start=(+(m[1]??0))*3600+(+(m[2]??0))*60+(+(m[3]??0));}
    return {id,start};
  }
  // Referentes en español verificados (dic. 2026) para un palo y una situación exactos: título original
  // en español, nombre del palo y de la situación en el título e inserción permitida (oEmbed 200).
  const spanishRefs={
    'driver:tee':{id:'o-0Nz5G1ucM',title:'Golf 4. El driver y la salida',channel:'Iniciasport',url:'https://www.youtube.com/@Iniciasport'},
    'm3:tee':{id:'KRHte-v30JY',title:'Uso de la madera 3 desde el «tee» de salida',channel:'Araujo Golf Academy',url:'https://www.youtube.com/@araujogolfacademy1800'},
    'm3:fairway':{id:'0lOX1nuuU-g',title:'Madera 3 desde la calle en golf',channel:'Jorge Golf',url:'https://www.youtube.com/@JorgeGolf'},
    'i9:fringe':{id:'lQkQXhGzkkc',title:'Chips alrededor del green: qué palo usar (wedge de 58°, hierro 9 y hierro 7)',channel:'Andreu Golf',url:'https://www.youtube.com/@andreugolf'},
    'sw:fringe':{id:'cYYY6079wzQ',title:'Chip con el SW vs hierro 9',channel:'GOLF Q COACH',url:'https://www.youtube.com/@GOLFQCOACH'},
    'putter:fringe':{id:'AMXw66M_05g',title:'La Clase de Itziar 471: Putt desde el ante-green',channel:'Golflog TV',url:'https://www.youtube.com/@golflogtv'},
    'putter:green':{id:'pLNOh3aPWcs',title:'Putt: técnica, colocación, movimiento y ejercicios',channel:'Daniel Parrón Golf',url:'https://www.youtube.com/@danielparrongolf'},
    'sw:bunker':{id:'mnIuWRtQnpo',title:'Sand wedge: características y su uso en el búnker',channel:'academiadegolf',url:'https://www.youtube.com/@academiadegolf'}
  };
  const shotReference=selection=>{
    const own=state.prefs.shotVideos?.[shotKey(selection)];
    if(own)return {...own,own:true};
    const ref=spanishRefs[shotKey(selection)];
    return ref?{...ref,start:0,end:null,own:false}:null;
  };
  // Stance inicial por palo y situación: figura en posición de preparación (de frente y cenital)
  // y las medidas de la ficha agrupadas por concepto. Se muestra antes del video de referencia.
  const stanceOrder=['Ancho de base','Posición de la bola','Distancia a la bola','Reparto del peso','Alineación de pies','Cara del palo','Manos','Manos y varilla','Inclinación de hombros','Varilla','Entrada en la arena'];
  function stanceRows(spec){
    const groups=new Map();
    for(const r of spec.setup){
      const g=groups.get(r.label)??{label:r.label,rows:[]};
      g.rows.push(r);groups.set(r.label,g);
    }
    const rank=label=>{const i=stanceOrder.indexOf(label);return i<0?99:i;};
    return [...groups.values()].sort((a,b)=>rank(a.label)-rank(b.label));
  }
  function stanceFigure(selection,view,caption){
    try{return `<figure>${SwingAnim.still(selection.club.id,selection.scene.id,0,view,{hand:selection.left?'left':'right'})}<figcaption>${caption}</figcaption></figure>`;}
    catch(error){console.warn('Green79: figura de stance no disponible',error);return '';}
  }
  function stanceBlock(selection){
    let spec=null;
    try{spec=globalThis.ShotSpec?.forShot(selection.club.id,selection.scene.id,{hand:selection.left?'left':'right'});}catch{}
    const figures=globalThis.SwingAnim?stanceFigure(selection,'face-on','De frente')+stanceFigure(selection,'top','Cenital'):'';
    const rows=spec?stanceRows(spec).map(g=>`<div><dt>${esc(g.label)}</dt><dd>${g.rows.map(r=>`<span>${esc(r.value)} ${basisTag(r.basis)}${citeMarks(spec,r.src)}</span>`).join('')}</dd></div>`).join(''):'';
    return `<details class="shot-stance" id="shot-stance" open>
      <summary><span>Stance inicial</span><small>${esc(selection.club.name)} · ${esc(selection.scene.name)}${selection.left?' · zurdo':''}</small></summary>
      ${figures?`<div class="shot-stance-figs">${figures}</div>`:''}
      ${rows?`<dl class="shot-stance-list">${rows}</dl>`:''}
      <p class="shot-stance-foot">Toma este stance antes de mirar el tramo. Las medidas «Modelo» suponen una estatura media; las «Convención» vienen de instructores citados en la ficha.</p>
    </details>`;
  }
  function shotVideoMarkup(selection){
    const ref=shotReference(selection);
    const head=`<div class="shot-video-head"><div><strong>Stance y video de referencia</strong><small>${esc(selection.club.name)} · ${esc(selection.scene.name)}</small></div></div>`;
    if(!ref)return `<section class="shot-video" aria-label="Stance y video de referencia para este golpe">${head}
      <div id="shot-video-media" class="shot-media">${stanceBlock(selection)}</div>
      <p class="soft">No encontramos un video en español dedicado a ${esc(selection.club.name.toLowerCase())} en ${esc(selection.scene.name.toLowerCase())} que permita verse dentro de la app. Puedes enlazar uno público de YouTube y marcar el tramo; antes del tramo verás este stance.</p>
      <button type="button" class="button outline small" data-action="shot-video-edit">Añadir video de YouTube</button></section>`;
    const credit=ref.own?`<strong>${esc(ref.title||'Tu video de referencia')}</strong><small><span class="video-time">Tramo ${timecode(ref.start||0)}${ref.end?' – '+timecode(ref.end):''}</span></small>`
      :`<strong>${esc(ref.title)}</strong><small>Referente en español · <a class="video-external" target="_blank" rel="noopener noreferrer" href="${esc(ref.url)}">${esc(ref.channel)}</a></small>`;
    const actions=ref.own?`<button type="button" class="button outline small" data-action="shot-video-edit">Cambiar</button><button type="button" class="button outline small" data-action="shot-video-remove">Quitar</button>`
      :`<button type="button" class="button outline small" data-action="shot-video-edit">Usar otro video</button>`;
    return `<section class="shot-video" aria-label="Stance y video de referencia para este golpe">${head}
      <div id="shot-video-media" class="shot-media" data-key="${esc(shotKey(selection))}">
        ${stanceBlock(selection)}
        <div class="shot-video-bar">
          <button type="button" class="button primary" data-action="shot-video-play">${icon('play')} ${ref.own?'Reproducir tramo':'Ver video'}</button>
          <div class="lesson-credit">${credit}</div>
          <div class="video-actions">${actions}<a class="video-external" target="_blank" rel="noopener noreferrer" href="${esc(watchUrl(ref.id,ref.start))}">Abrir en YouTube</a></div>
        </div>
      </div></section>`;
  }
  // Cuenta regresiva con el stance a la vista; luego carga el tramo.
  let shotIntro=null;
  const reducedMotion=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const INTRO_SECONDS=6;
  function startShotVideo(now=false){
    const media=get('shot-video-media'), key=media?.dataset.key, own=key&&shotReference(guideSelection());
    if(!own||media.querySelector('.clip-frame'))return;
    clearInterval(shotIntro?.timer);
    const stance=get('shot-stance');
    const begin=()=>{
      clearInterval(shotIntro?.timer);shotIntro=null;
      const host=get('shot-video-media');
      if(!host||host.dataset.key!==key||host.querySelector('.clip-frame'))return;
      host.querySelector('.shot-countdown')?.remove();
      host.insertAdjacentHTML('afterbegin',youtubeEmbed(own.id,own.start,own.end,own.title||'Video de referencia'));
      host.classList.add('playing');
      const st=get('shot-stance');if(st)st.open=false;
      watchPlayer(host);
    };
    if(now||!stance){begin();return;}
    stance.open=true;
    let left=reducedMotion()?3:INTRO_SECONDS;
    stance.insertAdjacentHTML('beforebegin',`<div class="shot-countdown" role="status"><span>Adopta el stance. El tramo empieza en <b>${left}</b> s</span><button type="button" class="button small" data-action="shot-video-start">Empezar ya</button><i style="animation-duration:${left}s"></i></div>`);
    get('shot-video-media').querySelector('.shot-countdown')?.scrollIntoView({block:'start',behavior:reducedMotion()?'auto':'smooth'});
    shotIntro={timer:setInterval(()=>{
      left-=1;
      const out=get('shot-video-media')?.querySelector('.shot-countdown b');
      if(!out){clearInterval(shotIntro?.timer);shotIntro=null;return;}
      if(left<=0){begin();return;}
      out.textContent=String(left);
    },1000)};
  }
  /* ---------- Ficha técnica del golpe (shot-spec.js) ---------- */
  const specTabs={setup:'Preparación',phases:'Mecánica por etapa',flight:'Datos de vuelo',drills:'Práctica'};
  let specTab='setup';
  const basisNames={modelo:'Modelo',convención:'Convención','medición':'Medición'};
  const basisHelp={modelo:'Medida de la figura animada de Green79: referencia visual coherente con la animación, no una medición.',
    convención:'Recomendación habitual de instructores, con su fuente.','medición':'Dato medido (monitor de lanzamiento o estudio), con su fuente y año.'};
  function citeMarks(spec,src){
    return (src??[]).map(id=>{const i=spec.sources.findIndex(x=>x.id===id);return i<0?'':`<a class="spec-cite" href="#spec-src-${esc(id)}">[${i+1}]</a>`;}).join('');
  }
  const basisTag=b=>`<span class="spec-basis spec-basis-${b==='convención'?'conv':b==='medición'?'med':'model'}" title="${esc(basisHelp[b]??'')}">${basisNames[b]??b}</span>`;
  function specRow(spec,r){
    return `<div class="spec-row"><dt>${esc(r.label)}</dt><dd>${esc(r.value)}${r.detail?`<small>${esc(r.detail)}</small>`:''} ${basisTag(r.basis)}${citeMarks(spec,r.src)}</dd></div>`;
  }
  function flightValue(field,v){
    if(v===null||v===undefined||v==='')return '—';
    if(field.unit==='mph')return `${num(v)} mph <small>(${num(Math.round(v*1.609344))} km/h)</small>`;
    if(field.unit==='yd')return localUnit()==='yd'?`${num(v)} yd`:`${num(Math.round(v*.9144))} m <small>(${num(v)} yd)</small>`;
    if(field.unit==='deg')return `${num(v)}°`;
    if(field.unit==='rpm')return `${num(v)} rpm`;
    return new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
  }
  function specPanel(spec,selection){
    if(specTab==='setup')return `<dl class="spec-list">${spec.setup.map(r=>specRow(spec,r)).join('')}</dl>
      <p class="spec-foot">Las medidas del modelo suponen una persona de estatura media; ajústalas a tu cuerpo con el espejo o el video.</p>`;
    if(specTab==='phases')return `<ol class="spec-phases">${spec.phases.map((p,i)=>`<li class="${i===phase?'current':''}"${i===phase?' aria-current="step"':''}>
        <button type="button" class="spec-phase-name" data-action="phase" data-value="${i}"><b>${i+1}</b>${esc(p.name)}</button>
        <p class="spec-idea">${esc(p.idea)}</p>
        <p><strong>Control</strong> ${esc(p.check)}</p>
        <p class="spec-error"><strong>Error común</strong> ${esc(p.error)}</p>
        <p class="spec-fix"><strong>Corrección</strong> ${esc(p.fix)}</p>
        ${p.measures.length?`<dl class="spec-list compact">${p.measures.map(r=>specRow(spec,r)).join('')}</dl>`:''}
      </li>`).join('')}</ol>`;
    if(specTab==='flight'){
      const f=spec.flight;
      if(!f.available)return `<p class="spec-empty">${esc(f.reason)}</p>`;
      const mine=calibrated(selection.club,allShots());
      return `<div class="spec-table-wrap"><table class="spec-table"><thead><tr><th scope="col">Dato</th>${f.tours.map(t=>`<th scope="col">${esc(t.name)}${citeMarks(spec,[t.source])}</th>`).join('')}</tr></thead>
        <tbody>${f.fields.map(field=>`<tr><th scope="row">${esc(field.label)}</th>${f.tours.map(t=>`<td>${flightValue(field,t.values[field.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="spec-mine"><strong>Tu referencia con ${esc(selection.club.name)}:</strong> ${mine.distance!==null?`${displayDistance(mine.distance)} de vuelo (${esc(mine.label.toLowerCase())})`:'aún sin datos. Registra al menos tres vuelos con este palo o tu distancia en Mi bolsa.'}</p>
        ${f.fullSwing?'':'<p class="spec-foot">Las tablas corresponden a swing completo desde un lie limpio. En esta situación espera otra altura, otro efecto y menos distancia.</p>'}
        ${f.note?`<p class="spec-foot">${esc(f.note)}</p>`:''}`;
    }
    return `<ol class="spec-drills">${spec.drills.map(d=>`<li><strong>${esc(d.title)}</strong><p>${esc(d.how)}</p>
      <dl><div><dt>Dosis</dt><dd>${esc(d.dose)}</dd></div><div><dt>Éxito</dt><dd>${esc(d.success)}</dd></div></dl></li>`).join('')}</ol>
      <p class="spec-foot">Ejercicios sugeridos por Green79 para corregir el error común de cada etapa. Registra el resultado de cada serie para ver tu avance.</p>`;
  }
  function shotSpecMarkup(selection){
    let spec=null;
    try{spec=globalThis.ShotSpec?.forShot(selection.club.id,selection.scene.id,{hand:selection.left?'left':'right'});}catch(error){console.warn('Green79: ficha no disponible',error);}
    if(!spec)return '';
    return `<section class="shot-spec" id="shot-spec" aria-labelledby="spec-title">
      <div class="shot-spec-head"><h3 id="spec-title">Ficha del golpe</h3><small>${esc(selection.club.name)} · ${esc(selection.scene.name)} · ${esc(spec.styleName)}</small></div>
      <div class="spec-tabs" role="tablist" aria-label="Apartados de la ficha">${Object.entries(specTabs).map(([id,name])=>`<button type="button" role="tab" class="seg" data-action="spec-tab" data-value="${id}" aria-selected="${id===specTab}" aria-pressed="${id===specTab}">${name}</button>`).join('')}</div>
      <div class="spec-panel" role="tabpanel" aria-label="${specTabs[specTab]}">${specPanel(spec,selection)}</div>
      ${spec.sources.length?`<details class="spec-sources"><summary>Fuentes de la ficha (${spec.sources.length})</summary><ol>${spec.sources.map(x=>`<li id="spec-src-${esc(x.id)}">${esc(x.apa)} ${x.url?referenceLink(esc(x.url),esc(x.url)):''}</li>`).join('')}</ol></details>`:''}
    </section>`;
  }
  function refreshSpec(){
    const host=get('shot-spec');
    if(host)host.outerHTML=shotSpecMarkup(guideSelection());
  }
  function shotVideoDialog(selection){
    const key=shotKey(selection), own=state.prefs.shotVideos?.[key];
    modal('Video de referencia',`<form id="shot-video-form" data-key="${esc(key)}"><div class="modal-body">
      <p><strong>${esc(selection.club.name)} · ${esc(selection.scene.name)}</strong></p>
      ${field('Enlace de YouTube',`<input name="url" type="url" inputmode="url" autocomplete="off" required placeholder="https://youtu.be/…" value="${own?'https://youtu.be/'+esc(own.id):''}">`)}
      ${field('Título (opcional)',`<input name="title" maxlength="80" value="${esc(own?.title??'')}" placeholder="Ej.: Hierro 7 desde el fairway, vista lateral">`)}
      <div class="form-grid">${field('Inicio (min:seg)',`<input name="start" inputmode="numeric" pattern="\\d{1,3}:[0-5]\\d" placeholder="0:00" value="${own?timecode(own.start||0):''}">`)}
      ${field('Fin (min:seg, opcional)',`<input name="end" inputmode="numeric" pattern="\\d{1,3}:[0-5]\\d" placeholder="—" value="${own?.end?timecode(own.end):''}">`)}</div>
      <p class="soft">Si el enlace trae el minuto (por ejemplo «?t=95»), se usa como inicio cuando dejas el campo vacío. Solo se guarda el identificador del video y el tramo.</p></div>
      ${formFooter('Guardar video')}</form>`);
  }
  function clipDialog(video){
    const w=clipWindow(video);
    modal('Ajustar recorte',`<form id="clip-form" data-id="${esc(video.id)}"><div class="modal-body">
      <p><strong>${esc(video.topic??video.title)}</strong><br><span class="soft">${esc(video.teacher)}</span></p>
      <div class="form-grid">${field('Inicio (min:seg)',`<input name="start" inputmode="numeric" pattern="\\d{1,3}:[0-5]\\d" placeholder="0:00" value="${timecode(w.start||0)}" required>`)}
      ${field('Fin (min:seg, opcional)',`<input name="end" inputmode="numeric" pattern="\\d{1,3}:[0-5]\\d" placeholder="—" value="${w.end?timecode(w.end):''}">`)}</div>
      <p class="soft">El recorte se reproduce con el reproductor oficial de YouTube, desde el inicio hasta el fin que indiques. Se guarda en tu perfil y en tus copias.</p></div>
      ${formFooter('Guardar recorte',w.own?'<button type="button" class="button outline" data-action="clip-reset" data-value="'+esc(video.id)+'">Usar recorte sugerido</button>':'')}</form>`);
  }
  let clipVideo=null;
  function videoLink(video,label='Ver en YouTube'){
    return `<a class="video-external" target="_blank" rel="noopener noreferrer" href="${esc(SwingLessons.videoUrl(video))}">${label}</a>`;
  }
  function clipLabel(video){
    const w=clipWindow(video);
    if(!w.start&&!w.end)return '';
    return `<span class="video-time">${w.own?'Tu recorte':'Recorte'} ${timecode(w.start||0)}${w.end?' – '+timecode(w.end):''}</span>`;
  }
  function phaseMarkup(selection){
    const {lesson}=selection;
    clipVideo=lesson.phases[phase][3];
    const [title,cue,verify,video]=lesson.phases[phase];
    const chapter=video.start===undefined?'':`<span class="video-time">Desde ${timecode(video.start)}</span>`;
    return `${SwingPhotos.choose(selection,phase).picture}
      <div class="phase-analysis" aria-live="polite"><small>${phaseTerms[phase]}</small><h3>${title}</h3>
      <p>${esc(cue)}</p>${phase===0?`<button type="button" class="button outline phase-setup-link" data-action="stance-jump">Ver postura y apoyo</button>`:''}
      <p class="phase-check">${icon('check')} <span><strong>Qué observar</strong> ${verify}</span></p></div>
      <div id="lesson-media" class="lesson-media">
        <button type="button" class="lesson-playmark" data-action="clip-play" aria-label="Reproducir el recorte aquí">${icon('play')}</button>
        <div class="lesson-credit"><strong>${esc(video.topic??video.title)}</strong><small>${esc(video.teacher)} ${clipLabel(video)||chapter}</small></div>
        <div class="video-actions"><button type="button" class="button outline small" data-action="clip-edit">Ajustar recorte</button>${videoLink(video,'Abrir en YouTube')}</div>
      </div>`;
  }
  function changeStance(id){
    if(!Object.hasOwn(stanceViews,id))return;
    stanceView=id;
    main.querySelectorAll('[data-action="stance-view"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===id)));
    get('stance-view').innerHTML=stanceMarkup(guideSelection());
  }

  let guideCaptionUrl=null,clipTimer=null;
  const chapterSeconds=5;
  const clipSeconds=4;
  function guideClipMarkup(selection){
    return `<section class="guide-clip" aria-label="Corto ilustrado en cinco fases">
      <div class="guide-film-header"><div><strong>Corto ilustrado</strong><small id="clip-position">${phase+1} de ${phases.length} · ${phases[phase]}</small></div>
      <button type="button" class="button primary" id="clip-toggle" data-action="clip-toggle" aria-pressed="false">Reproducir</button></div>
      <div id="clip-phase">${SwingPhotos.illustration(selection,phase,'guide-clip')}</div>
    </section>`;
  }
  function stopGuideClip(){
    if(clipTimer===null)return;
    clearTimeout(clipTimer);
    clipTimer=null;
    const button=get('clip-toggle');
    if(button){button.textContent='Reproducir';button.setAttribute('aria-pressed','false');}
  }
  function scheduleClipFrame(){
    clipTimer=setTimeout(()=>{
      if(phase===phases.length-1){stopGuideClip();return;}
      selectPhase(phase+1);
      scheduleClipFrame();
    },clipSeconds*1000);
  }
  function toggleGuideClip(){
    if(clipTimer!==null){stopGuideClip();return;}
    get('guide-film')?.pause();
    const button=get('clip-toggle');
    button.textContent='Pausar';
    button.setAttribute('aria-pressed','true');
    if(phase===phases.length-1)selectPhase(0);
    scheduleClipFrame();
  }
  function filmMarkup(selection){
    const spec=specFor(selection);
    const frames=phases.map((name,i)=>{
      const img=globalThis.SwingMeasures?still3D(selection,{...SwingAnim.views[frameView],zoom:1.3,focus:'P',offset:[0,.02,.1]},i,(api,ph)=>SwingMeasures.phaseOverlay(api,ph),`${i+1}. ${name}, ${selection.club.name}, ${selection.scene.name}`):'';
      const items=(spec?.phases?.[i]?.measures??[]).map(m=>m.label).filter((l,k,a)=>a.indexOf(l)===k);
      return `<button type="button" class="frame-card${i===phase?' picked':''}" data-action="phase" data-value="${i}" aria-pressed="${i===phase}">
        ${img}<span class="frame-stage">${i+1} · ${esc(name)}</span>${items.length?`<small>${items.map(esc).join(' · ')}</small>`:''}</button>`;
    }).join('');
    const ref=SwingPhotos.choose(selection,0);
    const photos=ref.matches&&ref.photos?`<p class="guide-film-context">Fotos reales · ${esc(ref.example)}</p>
      <div class="frame-strip photo-strip">${ref.photos.map((src,i)=>`<figure class="frame-photo"><img src="${src}" class="${ref.mirrored?'mirrored':''}" alt="${i+1}. ${esc(phases[i])} · ${esc(ref.example)}" loading="lazy" decoding="async"><figcaption class="frame-stage">${i+1} · ${esc(phases[i])}</figcaption></figure>`).join('')}</div>`:'';
    return `<section class="guide-film" id="guide-frames" aria-label="Fotogramas de referencia por etapa">
      <div class="guide-film-header"><div><strong>Fotogramas de referencia</strong><small>${esc(selection.club.name)} · ${esc(selection.scene.name)} · cada fotograma muestra su etapa y las medidas de la ficha</small></div>
        <div class="stance-tabs" role="group" aria-label="Vista de los fotogramas">${Object.entries(frameViews).map(([id,n])=>`<button class="seg" data-action="frame-view" data-value="${id}" aria-pressed="${id===frameView}">${n}</button>`).join('')}</div></div>
      <div class="frame-strip">${frames}</div>${photos}
    </section>`;
  }
  function mountGuideFilm(){
    const player=get('guide-film');
    if(!player)return;
    const selection=guideSelection();
    const lesson=selection.lesson;
    const stamp=second=>'00:00:'+String(second).padStart(2,'0')+'.000';
    const subtitles=lesson.phases.map(([title],i)=>`${stamp(i*chapterSeconds)} --> ${stamp((i+1)*chapterSeconds)}
${phases[i]} · ${title}`).join('\n\n');
    guideCaptionUrl=URL.createObjectURL(new Blob(['WEBVTT\n\n'+subtitles+'\n'],{type:'text/vtt'}));
    const track=document.createElement('track');
    track.kind='captions';track.label='Español';track.srclang='es';track.src=guideCaptionUrl;track.default=!guideSelection().left;
    player.append(track);
    player.addEventListener('play',stopGuideClip);
    player.addEventListener('loadedmetadata',()=>{
      if(player!==get('guide-film'))return;
      if(phase>0 && player.currentTime===0)player.currentTime=phase*chapterSeconds;
    });
    player.addEventListener('timeupdate',()=>{
      if(player!==get('guide-film'))return;
      const end=player.dataset.lastChapter;
      if(!player.seeking&&end&&player.currentTime>=(Number(end)+1)*chapterSeconds){
        player.pause();player.currentTime=(Number(end)+1)*chapterSeconds-.06;return;
      }
      const index=Math.min(phases.length-1,Math.floor(player.currentTime/chapterSeconds));
      if(player.seeking||index===phase)return;
      phase=index;
      updatePhase();
    });
  }
  function playGuideFilm(chapterOnly=false){
    stopGuideClip();
    const player=get('guide-film');
    if(!player)return;
    player.dataset.lastChapter=chapterOnly?String(phase):'';
    if(player.readyState>=1&&(player.ended || Math.floor(player.currentTime/chapterSeconds)!==phase))player.currentTime=phase*chapterSeconds;
    void player.play().catch(()=>{player.focus();});
  }
  function stopPlaying(){
    stopGuideClip();
    get('guide-film')?.pause();
  }
  function updatePhase(){
    const selection=guideSelection();
    for(const [i,button] of [...main.querySelectorAll('.phase-track button')].entries()){
      button.classList.toggle('picked',i===phase);
      button.setAttribute('aria-pressed',String(i===phase));
    }
    const chapter=get('film-chapter');
    const detail=get('phase-content');
    main.querySelectorAll('.frame-card').forEach(b=>{const on=Number(b.dataset.value)===phase;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',String(on));});
    if(specTab==='phases')refreshSpec();
    const clip=get('clip-phase'),position=get('clip-position');
    if(clip)clip.innerHTML=SwingPhotos.illustration(selection,phase,'guide-clip');
    if(position)position.textContent=`${phase+1} de ${phases.length} · ${phases[phase]}`;
    if(chapter)chapter.textContent=phases[phase]+' · '+timecode(phase*chapterSeconds);
    if(detail)detail.innerHTML=phaseMarkup(selection);
    swingStudio.syncPhase();
  }
  function selectPhase(index){
    if(!Number.isInteger(index)||index<0||index>=phases.length)return;
    phase=index;
    if(swingAnim&&swingAnim.phase!==index)swingAnim.setPhase(index);
    const player=get('guide-film');
    if(player && player.readyState>=1)player.currentTime=phase*chapterSeconds;
    updatePhase();
  }
  const {groups:benchmarkGroups,sources:bagSources}=ClubBenchmarks;
  const benchmarkProfiles=benchmarkGroups.flatMap(group=>group.profiles);
  let bagProfile='hcp-15';
  const referenceLink=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const distanceSample=(distance,count)=>`${displayDistance(distance)}${count?` <small>(${count})</small>`:''}`;
  function putterData(benchmark){
    const first=savedHoles().map(h=>h.firstPutt).filter(m=>Number.isFinite(m)&&m>0);
    const total=first.reduce((sum,value)=>sum+value,0);
    const complete=state.rounds.filter(r=>r.complete&&r.size===18&&r.holes.length===18&&r.holes.every(h=>h.saved&&Number.isInteger(h.putts)));
    const count=complete.flatMap(r=>r.holes).filter(h=>h.putts>=3).length;
    const reference=benchmark.threePutts;
    return `<div class="club-reference putt-reference"><div><span>Referencia del putter</span><strong>Control de la rodada</strong></div>
      ${reference===undefined?'':`<small>${num(reference)} hoyos de 3+ putts por 18 · Shot Scope</small>`}</div>
      <dl class="bag-measurements">
      <dt>Mi primer putt · promedio</dt><dd>${distanceSample(first.length?total/first.length:null,first.length)}</dd>
      <dt>Mis hoyos de 3+ putts por 18</dt><dd>${complete.length?`${num(count/complete.length)} <small>(${complete.length} rondas)</small>`:'—'}</dd></dl>`;
  }
  function bagReferences(benchmark){
    const isArccos=benchmark.dataset==='arccos';
    return `<section class="card bag-reference-panel" aria-labelledby="bag-reference-title">
      <div class="bag-reference-top"><div><h2 id="bag-reference-title">Distancias de referencia</h2>
        <p>El vuelo termina en el primer bote. El total incluye la rodada.</p></div>
        ${field('Grupo de referencia',`<select id="bag-reference-profile">${benchmarkGroups.map(group=>`<optgroup label="${group.name}">${group.profiles.map(profile=>`<option value="${profile.id}"${selectedAttr(profile.id===benchmark.id)}>${profile.label}</option>`).join('')}</optgroup>`).join('')}</select>`)}</div>
      <p class="bag-method-note">${isArccos?'Arccos promedia golpes de campo, incluidos los mal pegados. Driver desde el tee y demás palos en aproximaciones desde el fairway.':'Shot Scope estima la distancia típica en campo con su promedio P-Avg, que excluye golpes atípicos.'}</p>
      <details class="bag-details"><summary>Fuentes y cómo comparar las distancias</summary>
        <p>Las distancias personales usan swings completos de hoyos guardados. Entre paréntesis se muestra cuántos golpes aportan al cálculo. El loft, el campo y las condiciones pueden cambiar el resultado.</p>
        <ul>
          <li>${referenceLink(bagSources.channel,'LaMulligang')}: ${referenceLink(bagSources.clubVideo,'distancias de hierros y wedges')} y ${referenceLink(bagSources.driverVideo,'distancia total con el driver')}</li>
          <li>${referenceLink(bagSources.shotScope,'Shot Scope · cifras por hándicap')}, ${referenceLink(bagSources.woods,'maderas de calle')} y ${referenceLink(bagSources.method,'método P-Avg')}</li>
          <li>${referenceLink(bagSources.arccos,'Arccos 2025–2026 · distancias totales por edad')}, incluye un dato separado para el wedge de 56°</li>
          <li>${referenceLink(bagSources.teeStudy,'Shot Scope · precisión con driver y madera 3')} y ${referenceLink(bagSources.putting,'referencias de putt')}</li>
        </ul>
      </details>
      <details class="bag-details"><summary>Consejos de LaMulligang para usar tus datos</summary>
        <ul class="bag-coaching">
          <li><strong>Aproximaciones.</strong> Usa tu vuelo habitual para superar el obstáculo y llegar a la zona amplia del green. ${referenceLink(bagSources.ironVideo,'Cómo medir el alcance real del hierro 7')}</li>
          <li><strong>Salida.</strong> Compara tus fallos y la distancia a los obstáculos con driver y madera 3. ${referenceLink(bagSources.teeVideo,'Qué cambia al salir con madera 3')}</li>
          <li><strong>Colocación.</strong> Juega a una zona que te deje una distancia de aproximación que ya hayas medido. ${referenceLink(bagSources.layupVideo,'Cómo jugar un lay-up')}</li>
          <li><strong>Wedges.</strong> Ensaya tres amplitudes al mismo ritmo y mide cada vuelo por separado. ${referenceLink(bagSources.wedgeVideo,'Ejercicio de distancias con wedges')}</li>
          <li><strong>Putt largo.</strong> Ajusta primero la velocidad y registra cuántas veces necesitas tres putts o más. ${referenceLink(bagSources.puttVideo,'Ejercicio de control de velocidad')}</li>
        </ul></details>
    </section>`;
  }
  function bagPage(){
    const shots=allShots();
    const benchmark=benchmarkProfiles.find(profile=>profile.id===bagProfile);
    const isArccos=benchmark.dataset==='arccos';
    const whole=new Intl.NumberFormat('es-CO',{maximumFractionDigits:0});
    return `${bagReferences(benchmark)}
    ${['Maderas','Hierros','Wedges','Putter'].map(group=>`<section class="bag-group"><h2>${group}</h2><div class="club-grid">${clubs.filter(c=>c.group===group).map(c=>{
      const s=clubStats(shots,c.id);
      const manual=state.prefs.bag[c.id]??null;
      const yards=benchmark.distances[c.id];
      const refDistance=Number.isFinite(yards)?whole.format(fromMeters(yards*.9144))+' '+localUnit():'Sin datos';
      const sourceNote=isArccos?'Arccos · promedio de campo':c.id==='w56'?'Shot Scope · referencia de la categoría SW':'Shot Scope · P-Avg';
      return `<article class="card club-card"><div class="club-feature"><span class="club-token">${c.short}</span><div><h3>${c.name}</h3><small>${c.use}</small></div></div>
        ${c.id==='putter'?putterData(benchmark):`<div class="club-reference"><div><span>Total de referencia</span><strong>${refDistance}</strong></div><small>${sourceNote}</small></div>
        <dl class="bag-measurements"><dt>Mi vuelo guardado</dt><dd>${displayDistance(manual)}</dd>
        <dt>Mi vuelo · mediana</dt><dd>${distanceSample(s.carry,s.sample)}</dd>
        <dt>Mi total · promedio</dt><dd>${distanceSample(s.total,s.totalSample)}</dd></dl>`}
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


  const courseById=id=>state.courses.find(course=>course.id===id)??Handicap.courseCatalog.find(course=>course.id===id);
  const courseLabel=course=>course.name+' · '+course.tee;
  const courseChoice=(name,value,placeholder,onlySize)=>`<select name="${name}">${optionList(Object.fromEntries(state.courses.filter(p=>!onlySize||p.holes.length===onlySize).map(p=>[p.id,courseLabel(p)])),value,placeholder)}</select>`;
  function handicapPage(){
    const entries=state.rounds.map((r,order)=>({r,date:r.date,order,...Handicap.fromRound(r)}));
    const external=state.differentials.map((d,i)=>({...d,order:state.rounds.length+i,method:'Diferencial oficial ingresado'}));
    const output=Handicap.estimate([...entries,...external]);
    const index=output.index===null?'—':Handicap.signedIndex(output.index,num);
    const remains=Math.max(0,3-output.sample);
    const ratings=state.courses.filter(c=>Handicap.hasRating(c)&&c.holes.length===18);
    return `<div class="handicap-overview">
      <section class="card handicap-index"><div><span>ÍNDICE ESTIMADO</span><strong>${index}</strong><p>${output.index===null?'Faltan '+remains+' diferenciales válidos':output.selected.length+' de '+output.sample+' diferenciales computados'}</p></div><span class="vignette lime">${icon('chart')}</span></section>
      <section class="card handicap-info"><h2>Cómo se calcula</h2><p>Usa hasta los 20 diferenciales más recientes. Green79 calcula los de rondas completas de 18 hoyos con valoración y también acepta diferenciales oficiales, incluidos los de 9 hoyos.</p>
      <p class="soft">Estimación personal con la tabla WHS. Los topes de evolución, los ajustes por resultados excepcionales y las decisiones de comité corresponden al índice oficial.</p>
      <div class="course-buttons"><a href="https://www.randa.org/roh/the-rules-of-handicapping/rule-5" rel="noopener noreferrer" target="_blank">Consultar regla 5 del WHS</a><button class="button outline" data-action="backup-open">Copias de seguridad</button></div></section></div>
    <section class="card course-panel"><div class="section-top"><span class="vignette">${icon('flag')}</span><div><h2>Mis campos</h2><p>Guarda el par, la longitud y el índice de golpes de cada hoyo por salida.</p></div></div>
      <div class="course-buttons"><button type="button" class="button primary" data-action="course-new">${icon('plus')} Añadir campo</button><button type="button" class="button outline" data-action="course-import">Importar campo</button><a href="https://ncrdb.usga.org/NCRListing" target="_blank" rel="noopener noreferrer">Consultar Course Rating y Slope</a></div>
      <input id="course-file" type="file" accept=".json,application/json" hidden>
      ${state.courses.length?`<div class="course-grid">${state.courses.map(c=>{
        const par=c.holes.reduce((sum,h)=>sum+h.par,0);
        const total=c.holes.every(h=>h.distance!==null)?displayDistance(c.holes.reduce((sum,h)=>sum+h.distance,0)):null;
        const fieldHandicap=output.index===null?null:Handicap.courseHandicap(output.index,c);
        return `<article class="course-tile"><div><strong>${esc(c.name)}</strong><span>${esc(c.tee)} · ${c.holes.length} hoyos · Par ${par}${total?' · '+total:''}</span></div>
          <p>${Handicap.hasRating(c)?'Rating '+num(c.rating)+' · Slope '+c.slope:'Valoración pendiente'}${fieldHandicap!==null?' · Hándicap de campo '+Handicap.signedIndex(fieldHandicap,num):''}</p>
          <div class="course-buttons"><button class="button outline" data-action="course-play" data-value="${esc(c.id)}">Jugar</button><button class="button outline" data-action="course-download" data-value="${esc(c.id)}">${icon('download')} Descargar</button><button class="icon-button" aria-label="Editar ${esc(courseLabel(c))}" data-action="course-edit" data-value="${esc(c.id)}">${icon('edit')}</button></div></article>`;
      }).join('')}</div>`:'<p class="soft course-empty">Añade una salida de tu campo y descarga su tarjeta para reutilizarla sin conexión.</p>'}
      ${ratings.length?'<p class="soft course-empty">El hándicap de campo usa tu índice estimado y corresponde a la salida guardada.</p>':''}
    </section>
    <section class="card course-panel"><div class="section-top"><span class="vignette">${icon('download')}</span><div><h2>Campos disponibles para descargar</h2><p>Tarjetas de la Federación Colombiana de Golf. Comprueba la salida y la modalidad antes de empezar.</p></div></div>
    <div class="catalog-grid">${Handicap.courseCatalog.map(c=>`<article class="catalog-item"><div><strong>${esc(c.name)}</strong><span>${esc(c.tee)} · Rating ${num(c.rating)} · Slope ${c.slope}</span></div>
      <div class="course-buttons"><button class="button outline" data-action="course-catalog-add" data-value="${c.id}"${disabled(state.courses.some(x=>x.id===c.id))}>${state.courses.some(x=>x.id===c.id)?'Guardado':'Guardar en mis campos'}</button><button class="button outline" data-action="course-download" data-value="${c.id}">Descargar</button><a href="${esc(c.source)}" target="_blank" rel="noopener noreferrer">Tarjeta Fedegolf</a></div></article>`).join('')}</div></section>
    <section class="card course-panel"><div class="section-top"><span class="vignette">${icon('clock')}</span><div><h2>Diferenciales de juego</h2><p>Revisa las rondas computadas y los datos pendientes.</p></div></div>
    <div class="course-buttons"><button class="button outline" data-action="external-diff">${icon('plus')} Agregar diferencial oficial</button></div>
    ${entries.length||external.length?`<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Campo o ronda</th><th>Diferencial</th><th>Detalle</th><th></th></tr></thead><tbody>
      ${[...entries,...external].sort((a,b)=>b.date.localeCompare(a.date)||b.order-a.order).map(entry=>`<tr><td>${esc(prettyDate(entry.date))}</td><td>${esc(entry.r?.course??entry.name)}</td>
        <td>${entry.value===undefined?'—':num(entry.value)}${output.selected.includes(entry)?'<span class="count-used">Incluido</span>':''}</td>
        <td>${esc(entry.reason??entry.method)}${entry.adjusted===undefined?'':' · Bruto ajustado '+entry.adjusted}</td>
        <td><button class="button outline" data-action="${entry.r?'round-rating':'external-diff'}" data-value="${esc(entry.r?.id??entry.id)}">${entry.r?'Valorar ronda':'Editar'}</button></td></tr>`).join('')}
      </tbody></table></div>`:'<p class="soft course-empty">Tus rondas aparecerán aquí cuando registres tu juego.</p>'}</section>`;
  }
  function courseRows(holes=[],size=18){
    return Array.from({length:size},(_,i)=>{
      const h=holes[i];
      return `<tr><th scope="row">${i+1}</th><td><input type="number" name="par-${i}" aria-label="Par hoyo ${i+1}" min="3" max="6" value="${h?.par??4}" required inputmode="numeric"></td>
        <td><input type="number" name="length-${i}" aria-label="Longitud hoyo ${i+1}" min="1" max="1000" step=".1" value="${inputDistance(h?.distance)}" inputmode="decimal"></td>
        <td><input type="number" name="si-${i}" aria-label="Índice de golpes hoyo ${i+1}" min="1" max="${size}" value="${h?.si??''}" inputmode="numeric"></td></tr>`;
    }).join('');
  }
  function courseEditor(id){
    const c=courseById(id);
    const holes=c?.holes??[];
    modal(c?'Editar campo':'Añadir campo',`<form id="course-form" data-id="${esc(c?.id??'')}"><div class="modal-body">
      <p class="soft">Copia los datos de la tarjeta del club. Guarda un perfil por salida o juego de tees.</p>
      <div class="form-grid">
      ${field('Nombre del campo',`<input name="name" required maxlength="90" value="${esc(c?.name??'')}" autofocus>`)}
      ${field('Salida o tees',`<input name="tee" required maxlength="60" value="${esc(c?.tee??'')}" placeholder="Ej. Blancas">`)}
      ${field('Course Rating',numberField('rating',c?.rating,20,100,'.1'))}
      ${field('Slope Rating',numberField('slope',c?.slope,55,155))}
      ${field('Hoyos',`<select name="size" id="course-size"><option value="18"${selectedAttr(holes.length!==9)}>18</option><option value="9"${selectedAttr(holes.length===9)}>9</option></select>`)}
      </div>
      <div class="table-wrap"><table class="course-edit-table"><thead><tr><th>Hoyo</th><th>Par</th><th>Longitud (${localUnit()})</th><th>Índice de golpes</th></tr></thead><tbody id="course-rows">${courseRows(holes,holes.length||18)}</tbody></table></div>
      <p id="course-form-error" class="form-alert" role="alert" hidden></p>
      </div>${formFooter('Guardar campo')}</form>`,true);
  }
  function courseHoles(data,size){
    return Array.from({length:size},(_,i)=>({num:i+1,par:readNum(data,'par-'+i)??4,distance:toMeters(readNum(data,'length-'+i)),si:readNum(data,'si-'+i)}));
  }
  function roundRating(id){
    const r=state.rounds.find(x=>x.id===id);
    if(!r)return;
    const profile=r.courseProfile;
    modal('Valorar ronda',`<form id="rating-form" data-id="${esc(r.id)}"><div class="modal-body">
      <p class="soft">${esc(r.course)} · ${esc(prettyDate(r.date))} · ${r.size} hoyos</p>
      ${state.courses.some(p=>p.holes.length===r.size)?field('Campo guardado',courseChoice('profile',profile?.id,'Mantener datos de esta ronda',r.size)):''}
      ${r.size===18?`<div class="form-grid">
        ${field('Course Rating',numberField('rating',profile?.rating,20,100,'.1'))}
        ${field('Slope Rating',numberField('slope',profile?.slope,55,155))}
        ${field('Índice oficial al jugar',numberField('index',r.indexAtPlay,-20,54,'.1'))}
        ${field('PCC oficial','<select name="pcc">'+[-1,0,1,2,3].map(p=>`<option value="${p}"${selectedAttr((r.pcc??0)===p)}>${p}</option>`).join('')+'</select>')}
        </div><p class="soft">Con un índice establecido se necesita el índice de golpes de cada hoyo. Deja el campo de índice personal vacío si todavía no tenías uno; el máximo inicial por hoyo será par + 5.</p>`:''}
      ${field('Diferencial oficial, si ya lo tienes',numberField('differential',r.manualDifferential,-60,150,'.1'))}
      <p class="soft">El diferencial oficial sustituye el cálculo de esta ronda. Si vinculas un campo, se conservan tus golpes y se aplica el par y la longitud de esa tarjeta.</p>
      </div>${formFooter('Guardar valoración')}</form>`);
  }
  function externalDifferential(id){
    const d=state.differentials.find(x=>x.id===id);
    modal(d?'Editar diferencial':'Diferencial oficial',`<form id="external-form" data-id="${esc(d?.id??'')}"><div class="modal-body">
      <p class="soft">Úsalo para una ronda que todavía no está en Green79. Para una ronda existente, abre Valorar ronda.</p>
      ${field('Campo o nombre de la ronda',`<input name="name" required maxlength="100" value="${esc(d?.name??'')}" autofocus>`)}
      <div class="form-grid">${field('Fecha',`<input type="date" name="date" value="${esc(d?.date??dateKey())}" required>`)}
      ${field('Diferencial oficial',numberField('value',d?.value,-60,150,'.1',true))}</div>
      </div>${formFooter('Guardar diferencial')}</form>`);
  }
  function courseDownload(id){
    const c=courseById(id);
    if(!c)return;
    const name=(c.name+'-'+c.tee).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    downloadFile(new File([Handicap.courseFile(c)],'green79-campo-'+(name||'golf')+'.json',{type:'application/json'}));
  }
  async function courseImport(file){
    if(!file)return;
    if(file.size>300000){message('El archivo de campo supera el tamaño esperado.');return;}
    try{
      const course=Handicap.readCourseFile(await file.text());
      if(!course){message('El archivo no contiene una tarjeta válida de Green79.');return;}
      course.id=uid();
      state.courses.push(course);
      if(persist())message('Campo importado.');
      render();
    }catch{message('No se pudo leer el archivo.');}
  }
  function updateRoundProfile(form,course){
    if(!form)return;
    const name=form.elements.course;
    const length=form.elements.size;
    if(course){name.value=course.name;length.value=course.holes.length;}
    name.readOnly=Boolean(course);
    length.disabled=Boolean(course);
  }
  function assignProfile(r,profile){
    r.courseProfile=structuredClone(profile);
    r.holes.forEach((h,i)=>{
      const config=profile.holes[i];
      h.par=config.par;h.distance=config.distance;
      if(h.par===3)h.fir='na';
      else if(h.fir==='na')h.fir='';
    });
  }

  function installDialog(){
    const platform=new URLSearchParams(location.search).get('instalar');
    if(standalone()){
      modal('Green79 instalado','<div class="modal-body"><p>Ya estás usando Green79 desde la pantalla de inicio.</p></div>');
      return;
    }
    modal('Instalar Green79',`<div class="modal-body install-guide">
      <p>Abre este enlace en el navegador de tu celular. Puedes jugar sin iniciar sesión.</p>
      ${platform==='iphone'?'':`<button type="button" class="button primary" id="install-now" data-action="install-now" ${installPrompt?'':'hidden'}>${icon('download')} Instalar ahora</button>
      <div><strong>Android · Chrome</strong><p>Abre el menú ⋮ y toca <b>Agregar a pantalla de inicio</b> o <b>Instalar</b>. Confirma para agregar el ícono de Green79.</p></div>`}
      ${platform==='android'?'':`<div><strong>iPhone · Safari</strong><p>Toca <b>Compartir</b>, luego <b>Agregar a Inicio</b>. Activa <b>Abrir como app web</b> si aparece y toca <b>Agregar</b>.</p></div>`}
    </div><div class="modal-actions"><button type="button" class="button outline" data-action="close">Cerrar</button></div>`);
  }
  async function installNow(){
    if(!installPrompt)return;
    const prompt=installPrompt;
    installPrompt=null;
    try{
      await prompt.prompt();
      if((await prompt.userChoice).outcome==='accepted')closeDialog();
      else installDialog();
    }catch{installDialog();}
  }
  window.addEventListener?.('beforeinstallprompt',event=>{
    if(!shareable)return;
    event.preventDefault();
    installPrompt=event;
    const button=get('install-now');
    if(button)button.hidden=false;
  });

  let pendingCopy=null, backupBusy=false;
  // Google Sheets workbook, coach sharing, swing videos and automatic backup (drive-sync.js).
  const driveSync=directDrive&&globalThis.Green79Sync?Green79Sync.use(Green79Sync.create({drive:directDrive,
    playerName:()=>player?.name||'Jugador',storage:localStorage,storageKey:()=>player?playerKey():'green79'})):null;
  let coachShares=null, coachOpen=false, coachDraft='', coachRole='reader';
  driveSync?.on(status=>{
    const line=get('drive-sync-status');
    if(line)line.textContent=Green79Sync.describe(status);
    const link=get('drive-sheet-link');
    if(link&&status.workbookUrl&&link.dataset?.action==='direct-sheet'){
      const anchor=document.createElement('a');
      Object.assign(anchor,{id:'drive-sheet-link',className:'button outline',href:status.workbookUrl,target:'_blank',rel:'noopener noreferrer',textContent:'Abrir hoja de cálculo'});
      link.replaceWith(anchor);
    }
  });
  directDrive?.onChange(()=>{
    const controls=get('direct-drive-controls');
    if(controls&&!backupBusy)controls.innerHTML=driveControls();
    if(!directDrive.currentAccount())coachShares=null;
  });

  async function restoreDrive(){
    if(!directDrive)return;
    try{
      const result=await directDrive.restore();
      if(result?.folderUrl)directFolderUrl=result.folderUrl;
      if(result)driveSync?.notifyChange(state);
    }catch{}
  }

  function backupSwingVideo(file,meta,onProgress){
    if(!driveSync||!directDrive.currentAccount())return Promise.reject(new Error('Conecta Google Drive en Copias de seguridad para guardar tus videos.'));
    const club=guideSelection().club?.id;
    return driveSync.uploadVideo(file,{...meta,club},onProgress)
      .then(saved=>({...saved,message:'Video guardado en Green79 · Videos de swing.'}));
  }

  function driveSyncControls(){
    if(!driveSync)return '';
    const sheet=driveSync.workbookUrl();
    const shares=coachShares===null?'<p class="soft">Comparte tu hoja de cálculo y tus videos de swing con tu entrenador.</p>':
      coachShares.length?`<ul class="coach-shares">${coachShares.map(share=>`<li><span>${esc(share.name?share.name+' · '+share.email:share.email)} · ${share.role==='commenter'?'Puede comentar':'Solo lectura'}</span> <button type="button" class="button outline" data-action="direct-uncoach" data-value="${esc(share.id)}"${disabled(backupBusy)}>Quitar acceso</button></li>`).join('')}</ul>`:
      '<p class="soft">Todavía no compartes tu registro con nadie.</p>';
    return `<section class="drive-sync" aria-label="Hoja de cálculo y copia automática">
        <label class="profile-password-toggle"><input type="checkbox" id="drive-autosync"${driveSync.auto()?' checked':''}> Copia y hoja de cálculo automáticas</label>
        <p id="drive-sync-status" class="soft" aria-live="polite">${esc(Green79Sync.describe(driveSync.status()))}</p>
        <div class="backup-actions">
          <button type="button" class="button outline" data-action="direct-sync"${disabled(backupBusy)}>Sincronizar ahora</button>
          ${sheet?`<a id="drive-sheet-link" class="button outline" href="${esc(sheet)}" target="_blank" rel="noopener noreferrer">Abrir hoja de cálculo</a>`:
            `<button type="button" id="drive-sheet-link" class="button outline" data-action="direct-sheet"${disabled(backupBusy)}>Abrir hoja de cálculo</button>`}
        </div>
      </section>
      <details class="legacy-drive coach-share"${coachOpen?' open':''}><summary>Compartir con tu entrenador</summary>
        ${field('Correo de tu entrenador','<input type="email" id="coach-email" autocomplete="off" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" value="${esc(coachDraft)}">')}
        ${field('Permiso',`<select id="coach-role"><option value="reader">Solo lectura</option><option value="commenter"${selectedAttr(coachRole==='commenter')}>Puede comentar</option></select>`)}
        <div class="backup-actions">
          <button type="button" class="button primary" data-action="direct-coach"${disabled(backupBusy)}>Compartir</button>
          <button type="button" class="button outline" data-action="direct-coaches"${disabled(backupBusy)}>Ver accesos</button>
        </div>
        ${shares}
      </details>`;
  }

  function driveControls(){
    if(!directDrive)return '';
    const account=directDrive.currentAccount();
    return account?`<p class="direct-drive-account"><strong>Cuenta conectada</strong> ${esc(account)}</p>
      <div class="backup-actions">
        <button type="button" class="button primary" data-action="direct-save"${disabled(backupBusy)}>${icon('download')} Guardar copia en Drive</button>
        <button type="button" class="button outline" data-action="direct-read"${disabled(backupBusy)}>Recuperar de Drive</button>
        <button type="button" class="button outline" data-action="direct-disconnect"${disabled(backupBusy)}>Cambiar cuenta</button>
      </div>${driveSyncControls()}`:`<div class="backup-actions">
        <button type="button" class="button primary" data-action="direct-connect"${disabled(!driveReady||backupBusy)}>Conectar Google Drive</button>
      </div>`;
  }

  function backupDialog(onboarding=false){
    pendingCopy=null;
    modal(onboarding?'Conecta tu Google Drive':'Copias de seguridad',`<div class="modal-body backup-panel">
      ${directDrive?`<section class="direct-drive" aria-label="Google Drive">
        <p>Conecta tu cuenta personal de Google. Green79 preparará su carpeta en Mi unidad y podrás guardar y recuperar tus copias desde aquí.</p>
        <div id="direct-drive-controls">${driveControls()}</div>
        <a id="direct-drive-folder" class="button outline" target="_blank" rel="noopener noreferrer"${directDrive.currentAccount()&&directFolderUrl?` href="${esc(directFolderUrl)}"`:' hidden'}>Abrir mi carpeta Green79</a>
      </section>`:''}
      <div id="backup-status" aria-live="polite"></div>
      ${nativeHost&&!nativeDrive?'<p class="soft">Tus datos se guardan en la app. Puedes guardar una copia con el selector de archivos del celular y abrirla después.</p>':''}
      ${guest&&!directDrive?`<p class="soft">Tus datos se guardan en este dispositivo. Comparte una copia con Drive o descárgala y súbela a tu carpeta Green79. Para recuperar, abre el archivo que guardaste.</p>`:''}
      ${guest||nativeHost||!player.archive?'':`${directDrive?'<details class="legacy-drive"><summary>Copias guardadas con la conexión anterior</summary>':'<p class="soft">Green79 guarda tus rondas, campos y preferencias en la cuenta de Google Drive que autorices.</p>'}
        <div class="backup-actions"><button class="button ${directDrive?'outline':'primary'}" data-action="backup-save">${icon('download')} Guardar copia en Drive</button><button class="button outline" data-action="backup-read">Recuperar de Drive</button><button class="button outline" data-action="backup-prepare">Preparar mi carpeta</button><a id="my-drive-folder" class="button outline" target="_blank" rel="noopener noreferrer" hidden>Abrir mi carpeta Green79</a></div>
        ${directDrive?'</details>':''}`}
      <div class="backup-actions">${guest&&navigator.share?'<button type="button" class="button outline" data-action="backup-share">Compartir copia como archivo</button>':''}<button class="button outline" data-action="backup-download">${nativeHost?'Guardar copia como archivo':'Descargar copia'}</button><button class="button outline" data-action="backup-file">Abrir una copia</button></div>
      <input type="file" id="backup-file" accept=".json,application/json" hidden>
      ${directDrive?'<a class="soft" href="./privacidad.html" target="_blank" rel="noopener noreferrer">Privacidad de la conexión con Google</a>':''}
      </div><div class="modal-actions"><button class="button outline" data-action="close">${onboarding?'Ahora no':'Cerrar'}</button></div>`);
    if(!directDrive||nativeDrive)return;
    const controls=get('direct-drive-controls');
    const driveReadyOnOpen=driveReady;
    if(!driveReadyOnOpen)backupNotice('Cargando la conexión con Google…');
    Green79Drive.load().then(()=>{
      driveReady=true;
      if(controls!==get('direct-drive-controls'))return;
      controls.innerHTML=driveControls();
      if(!backupBusy&&!driveReadyOnOpen)get('backup-status').innerHTML='';
    }).catch(error=>{
      if(controls===get('direct-drive-controls'))backupNotice(error.message);
    });
  }

  async function driveExtras(action,value){
    const controls=get('direct-drive-controls');
    if(!driveSync||!controls||backupBusy||!directDrive.currentAccount())return;
    const email=get('coach-email')?.value??'', role=get('coach-role')?.value==='commenter'?'commenter':'reader';
    coachDraft=email;coachRole=role;
    if(['coach','uncoach','coaches'].includes(action))coachOpen=true;
    backupBusy=true;
    controls.innerHTML=driveControls();
    backupNotice(action==='sync'?'Sincronizando tu copia y tu hoja de cálculo…':action==='sheet'?'Preparando tu hoja de cálculo en Drive…':
      action==='coach'?'Compartiendo tu registro…':action==='uncoach'?'Quitando el acceso…':'Buscando los accesos compartidos…');
    try{
      if(action==='sync'){await driveSync.flush(state);backupNotice('Tu copia y tu hoja de cálculo están al día.');}
      else if(action==='sheet'){await driveSync.ensureWorkbook();backupNotice('Tu hoja de cálculo está lista. Toca Abrir hoja de cálculo.');}
      else if(action==='coach'){
        const share=await driveSync.shareWithCoach(email,role);
        coachDraft='';
        backupNotice('Compartiste tu registro con '+share.email+'. Google le enviará un correo.');
      }else if(action==='uncoach'){await driveSync.removeShare(value);backupNotice('Quitaste el acceso.');}
      if(action==='coach'||action==='uncoach'||action==='coaches'){
        coachShares=await driveSync.listShares();
        if(action==='coaches')backupNotice(coachShares.length?'Estos son los accesos compartidos.':'Todavía no compartes tu registro con nadie.');
      }
    }catch(error){backupNotice(error.message);}
    finally{
      backupBusy=false;
      const current=get('direct-drive-controls');
      if(current)current.innerHTML=driveControls();
    }
  }

  async function directBackup(action,value){
    if(['sync','sheet','coach','uncoach','coaches'].includes(action)){await driveExtras(action,value);return;}
    if(!directDrive||!driveReady||backupBusy)return;
    const controls=get('direct-drive-controls');
    const folder=get('direct-drive-folder');
    if(action==='disconnect'){
      directDrive.disconnect();
      directFolderUrl='';
      if(folder)folder.hidden=true;
      pendingCopy=null;
      controls.innerHTML=driveControls();
      backupNotice('Elige la cuenta de Google que quieras usar.');
      return;
    }
    const connecting=action==='connect';
    const saving=action==='save';
    pendingCopy=null;
    backupBusy=true;
    if(connecting){
      directFolderUrl='';
      if(folder)folder.hidden=true;
    }
    controls.innerHTML=driveControls();
    backupNotice(connecting?'Elige tu cuenta de Google para preparar la carpeta Green79.':saving?'Guardando la copia en tu Google Drive…':'Buscando la última copia en tu Google Drive…');
    try{
      const result=await (connecting?directDrive.connect():saving?directDrive.save(Green79Database.snapshot(state)):directDrive.latest());
      if(result.folderUrl)directFolderUrl=result.folderUrl;
      if(controls!==get('direct-drive-controls'))return;
      if(folder&&result.folderUrl){folder.href=result.folderUrl;folder.hidden=false;}
      if(connecting)backupNotice('Tu carpeta Green79 está lista.');
      else if(saving)backupNotice(result.duplicate?'Esta copia ya está guardada en tu carpeta Green79.':'Copia guardada en tu carpeta Green79.');
      else if(result.copy)showRecovery(result.copy);
      else backupNotice('Todavía no hay copias de Green79 guardadas en esta cuenta.');
    }catch(error){
      if(controls!==get('direct-drive-controls'))return;
      if(folder&&!directDrive.currentAccount())folder.hidden=true;
      backupNotice(error.message);
    }finally{
      backupBusy=false;
      const current=get('direct-drive-controls');
      if(current)current.innerHTML=driveControls();
    }
  }
  function backupNotice(title,path){
    const panel=get('backup-status');
    if(!panel){message(title);return;}
    panel.innerHTML=`<p class="context-note">${esc(title)}</p>${path?`<a class="button outline" href="${esc(path)}" target="_top">Conectar Google Drive</a>`:''}`;
  }
  function showRecovery(copy){
    const panel=get('backup-status');
    if(!panel)return;
    pendingCopy=copy;
    const {rounds,courses,differentials}=copy.data;
    const date=copy.exportedAt?new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'}).format(new Date(copy.exportedAt)):'Fecha sin indicar';
    panel.innerHTML=`<div class="voice-preview"><strong>Copia · ${esc(date)}</strong><p>${rounds.length} rondas · ${courses.length} campos · ${differentials.length} diferenciales</p>
      <p>Se añadirán registros pendientes a este dispositivo. Los registros que ya existen conservan sus datos.</p>
      <button type="button" class="button primary" data-action="backup-restore">Recuperar registros</button></div>`;
  }
  async function requestBackup(action){
    if(backupBusy||!player?.archive)return;
    if(location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname)){
      backupNotice('Abre Green79 en su sitio web para guardar o recuperar desde Drive. Aquí puedes descargar o abrir una copia local.');return;
    }
    pendingCopy=null;backupBusy=true;
    const save=action==='save',preparing=action==='prepare';
    const buttons=[...dialog.querySelectorAll('[data-action="backup-save"],[data-action="backup-read"],[data-action="backup-prepare"]')];
    const headers={'Content-Type':'application/json'};
    if(playerScope)headers['X-Green79-Player']=playerScope;
    buttons.forEach(button=>{button.disabled=true;});
    backupNotice(save?'Guardando copia en Google Drive…':preparing?'Preparando tu carpeta Green79…':'Buscando la última copia en Google Drive…');
    try{
      const response=await fetch('./api/drive/'+action,{method:'POST',headers,body:JSON.stringify(save?Green79Database.snapshot(state):{})});
      const result=await response.json();
      const folder=get('my-drive-folder');
      if(folder&&/^https:\/\/drive\.google\.com\/drive\/folders\/[a-zA-Z0-9_-]{8,120}$/.test(result.folderUrl??'')){
        folder.href=result.folderUrl;folder.hidden=false;
      }
      if(result.status==='success'){
        if(save){backupNotice(result.duplicate?'Esta versión ya está guardada en Drive.':'Copia guardada en tu carpeta Green79.');}
        else if(preparing){backupNotice('Tu carpeta Green79 está lista. Puedes guardar una copia cuando quieras.');}
        else{
          const copy=Green79Database.parse(result.copy);
          if(copy)showRecovery(copy);else backupNotice('La copia devuelta por Drive no se pudo leer.');
        }
      }else{
        const path=result.status==='reauthentication_required'&&result.connectPath==='/signin-with-chatgpt?return_to=%2F%23handicap'?result.connectPath:null;
        backupNotice(result.message??'Drive no confirmó la operación.',path);
      }
    }catch{backupNotice('No se pudo confirmar la conexión con Drive. Revisa la carpeta o descarga una copia local.');}
    finally{backupBusy=false;buttons.forEach(button=>{button.disabled=false;});}
  }
  function backupFile(){
    return new File([JSON.stringify(Green79Database.snapshot(state),null,2)],'green79-base-de-datos-'+dateKey()+'.json',{type:'application/json'});
  }
  function downloadBackup(file=backupFile()){
    downloadFile(file);
  }
  function downloadFile(file){
    if(nativeHost){
      void file.text().then(text=>nativeHost.request('saveFile',{name:file.name,type:file.type,text}))
        .then(result=>{if(result.saved)message('Archivo guardado.');})
        .catch(error=>message(error.message||'No se pudo guardar el archivo.'));
      return;
    }
    const url=URL.createObjectURL(file);
    const a=document.createElement('a');
    a.href=url;a.download=file.name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function shareBackup(){
    const file=backupFile();
    try{
      if(navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file],title:'Copia de Green79'});
        return;
      }
    }catch(error){if(error.name==='AbortError')return;}
    downloadBackup(file);
    backupNotice('Copia descargada. Puedes subirla a Google Drive desde Archivos o Descargas.');
  }
  async function openBackup(file){
    if(!file)return;
    if(file.size>12_000_000){backupNotice('El archivo supera el tamaño admitido.');return;}
    try{
      const copy=Green79Database.parse(JSON.parse(await file.text()));
      if(copy)showRecovery(copy);else backupNotice('El archivo no es una copia de Green79 válida.');
    }catch{backupNotice('No se pudo leer el archivo de la copia.');}
  }
  function modal(title,body,wide=false){
    dialog.classList.toggle('wide',wide);
    dialog.innerHTML=`<div class="modal-top"><h2 id="modal-title">${title}</h2><button class="icon-button" data-action="close" aria-label="Cerrar">${icon('close')}</button></div>${body}`;
    dialog.setAttribute('aria-labelledby','modal-title');
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus();
  }
  const formFooter=(label,extra='')=>`<div class="modal-actions">${extra}<button type="button" class="button outline" data-action="close">Cancelar</button><button type="submit" class="button primary">${label}</button></div>`;
  function newRoundDialog(courseId=''){
    const existing=[...new Set(state.rounds.map(r=>r.course))];
    modal('Nueva ronda',`<form id="round-form"><div class="modal-body">
      ${state.courses.length?field('Campo guardado',courseChoice('profile',courseId,'Registrar otro campo')):''}
      ${field('Campo',`<input name="course" maxlength="90" list="courses" required placeholder="Nombre del campo" autofocus><datalist id="courses">${existing.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`)}
      <div class="form-grid">${field('Fecha',`<input name="date" type="date" value="${esc(dateKey())}" required>`)}${field('Hoyos','<select name="size"><option value="18">18 hoyos</option><option value="9">9 hoyos</option></select>')}</div>
      ${field('Índice oficial al jugar, si ya tienes uno',numberField('indexAtPlay',null,-20,54,'.1'))}
      <p class="soft">El campo guardado aporta los datos de la salida y los hoyos. Puedes ajustar par y longitud desde la tarjeta si juegas otro campo.</p>
      </div>${formFooter('Iniciar ronda')}</form>`);
    updateRoundProfile(get('round-form'),courseById(courseId));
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
  function shotDialog(id,prefill={},hole=activeHole().num){
    const h=selected()?.holes[hole-1]??Golf.blankHole(hole);
    const existing=h.shots.find(s=>s.id===id);
    const s=existing?{...existing,...prefill}:prefill;
    const position=existing?h.shots.indexOf(existing):Math.min(h.shots.length,(prefill.sequence??h.shots.length+1)-1);
    const inferred=s.club==='putter'||s.lie==='green'?'putt':s.lie==='bunker'?'sand':s.lie==='fringe'?'chip':'full';
    const clubOptions=Object.fromEntries(clubs.map(c=>[c.id,c.name]));
    const lieOptions=Object.fromEntries(scenes.map(x=>[x.id,x.name]));
    modal(existing?'Editar golpe':'Añadir golpe',`<form id="shot-form" data-id="${esc(id??'')}" data-hole="${hole}"><div class="modal-body">
      <p class="context-note">Hoyo ${hole}. ${Object.keys(prefill).length?'Revisa los datos detectados antes de guardar.':'Registra este golpe en la secuencia del hoyo.'}</p>
      <div class="form-grid">
      ${field('Palo',`<select name="club" required autofocus>${optionList(clubOptions,s.club)}</select>`)}
      ${field('Orden en el hoyo',`<select name="sequence">${Array.from({length:h.shots.length+(existing?0:1)},(_,i)=>`<option value="${i}"${selectedAttr(i===position)}>${shotName(i)}</option>`).join('')}</select>`)}
      ${field('Escenario',`<select name="lie">${optionList(lieOptions,s.lie??(s.club==='putter'?'green':h.shots.length===0?'tee':''),'Sin dato')}</select>`)}
      ${field('Tipo de golpe',`<select name="swing">${optionList(swings,s.swing??inferred,'Sin dato')}</select>`)}
      ${field('Resultado',`<select name="result">${optionList(results,s.result,'Sin dato')}</select>`)}
      ${field('Distancia al objetivo ('+localUnit()+')',numberField('remaining',inputDistance(s.remaining),0,650,'.1'))}
      ${field('Vuelo hasta el primer bote ('+localUnit()+')',numberField('carry',inputDistance(s.carry),0,650,'.1'))}
      ${field('Distancia total ('+localUnit()+')',numberField('total',inputDistance(s.total),0,650,'.1'))}
      ${field('Contacto',`<select name="contact">${optionList(contacts,s.contact,'Sin dato')}</select>`)}
      </div>${field('Notas',`<textarea name="notes" rows="2" maxlength="600">${esc(s.notes)}</textarea>`)}
      </div>${formFooter(existing?'Guardar cambios':'Añadir golpe',existing&&!Object.keys(prefill).length?`<button type="button" class="button remove-btn" data-action="remove-shot" data-value="${esc(id)}">Quitar golpe</button>`:'')}</form>`);
  }
  function preferences(){
    modal('Preferencias',`<form id="prefs-form"><div class="modal-body"><div class="form-grid">
      ${field('Unidad de distancia',`<select name="unit"><option value="m"${selectedAttr(localUnit()==='m')}>Metros</option><option value="yd"${selectedAttr(localUnit()==='yd')}>Yardas</option></select>`)}
      ${field('Lateralidad',`<select name="hand"><option value="right"${selectedAttr(state.prefs.hand==='right')}>Diestro</option><option value="left"${selectedAttr(state.prefs.hand==='left')}>Zurdo</option></select>`)}
      ${field('Apariencia',`<select name="theme"><option value="auto"${selectedAttr(currentTheme()==='auto')}>Según el teléfono</option><option value="light"${selectedAttr(currentTheme()==='light')}>Claro</option><option value="dark"${selectedAttr(currentTheme()==='dark')}>Oscuro</option></select>`)}
      </div><p class="soft">Las rondas se guardan en este navegador. Puedes descargar la tarjeta y el registro de golpes como archivo CSV.</p>
      <button type="button" class="button outline" data-action="export">${icon('download')} Descargar mis datos</button><button type="button" class="button outline" data-action="backup-open">Copias de seguridad</button>
      ${shareable?'<button type="button" class="button outline" data-action="install-app">Instalar Green79</button>':''}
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
    <div class="table-wrap"><table><thead><tr><th>Hoyo</th><th>Par</th><th>Golpes</th><th>Putts</th><th>Penal.</th><th>Fairway</th><th>Green</th><th>Palos en orden</th>${companionsOf(r).map(c=>`<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>
    ${r.holes.map(h=>`<tr><th scope="row"><button class="table-hole" data-action="table-hole" data-value="${h.num}">${pad(h.num)}</button></th><td>${h.par}</td><td>${h.saved?h.strokes:'—'}</td><td>${h.saved?h.putts??'—':'—'}</td><td>${h.saved?h.penalties:'—'}</td><td>${h.saved?fairways[h.fir]??'—':'—'}</td><td>${h.saved?girs[h.gir]??'—':'—'}</td><td>${h.shots.length?h.shots.map(x=>clubById(x.club)?.short??'—').join(' · '):'—'}</td>${companionsOf(r).map(c=>`<td>${c.scores?.[h.num]?.strokes??'—'}</td>`).join('')}</tr>`).join('')}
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
  const examples={score:'Hoyo uno, cinco golpes, dos putts. Palos: driver, hierro siete, pitch, putter, putter.',shot:'Hoyo uno, golpe uno, driver, vuelo doscientos metros, desde el tee.'};
  function voice(kind){
    voiceReview=null;
    const canListen=Boolean(nativeHost||window.SpeechRecognition||window.webkitSpeechRecognition);
    modal(kind==='score'?'Dictar marcador':'Dictar golpe',`<form id="voice-form" data-kind="${kind}"><div class="modal-body">
      <p class="soft">Ejemplo: “${examples[kind]}”</p>
      <div class="voice-tools">${canListen?`<button type="button" class="button voice-button" data-action="listen" data-kind="${kind}">${icon('mic')} Escuchar</button>`:''}<span id="voice-status" role="status">${canListen?'Puedes editar la transcripción antes de guardarla.':'Usa el micrófono de tu teclado o escribe la frase.'}</span></div>
      ${field('Dictado',`<textarea id="voice-text" name="transcript" rows="3" maxlength="700" placeholder="Habla o escribe aquí" required></textarea>`)}
      <div id="voice-fields" aria-live="polite"></div></div>
      <div class="modal-actions"><button type="button" class="button outline" data-action="close">Cancelar</button><button type="submit" class="button primary">${kind==='score'?'Revisar marcador':'Revisar golpe'}</button></div></form>`);
    if(canListen&&!nativeHost)listen();
  }
  function listen(){
    const button=dialog.querySelector('[data-action="listen"]');
    const status=get('voice-status'), area=get('voice-text');
    const existing=area.value.trim();
    function acceptTranscript(transcript){
      area.value=[existing,transcript].filter(Boolean).join(' · ').slice(0,700);
      voiceReview=null;get('voice-fields').innerHTML='';
      dialog.querySelector('[type="submit"]').textContent=dialog.querySelector('form').dataset.kind==='score'?'Revisar marcador':'Revisar golpe';
    }
    if(nativeHost){
      button.disabled=true;
      status.textContent='Escuchando…';
      void nativeHost.request('speech').then(result=>{
        if(get('voice-text')!==area||!dialog.open)return;
        if(result.text)acceptTranscript(result.text);
        status.textContent=result.text?'Revisa la transcripción.':'Puedes volver a intentar o escribir.';
      }).catch(error=>{
        if(get('voice-status')===status)status.textContent=error.message||'Puedes usar el dictado de tu teclado.';
      }).finally(()=>{button.disabled=false;});
      return;
    }
    if(recognition){
      try{recognition.stop();}catch{} return;
    }
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    const run=new Recognition();
    recognition=run;run.lang='es-CO';run.interimResults=true;run.maxAlternatives=1;
    run.onstart=()=>{
      if(recognition!==run)return;
      status.textContent='Escuchando…';button.innerHTML=`${icon('wave')} Detener`;
    };
    run.onresult=e=>{
      if(recognition!==run)return;
      acceptTranscript(Array.from(e.results,x=>x[0].transcript).join(' '));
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
    const r=selected(), requested=result.hole??activeHole().num;
    const warn=text=>{voiceReview=null;region.innerHTML=`<p class="context-note">${text}</p>`;};
    if(result.multiple){warn('Dicta un golpe por vez. Para anotar solo el orden de los palos, usa Dictar marcador y di «Palos» seguido de la lista.');return;}
    if(!isEditable(r)){warn('Reabre esta ronda para agregar golpes o cambiar el marcador.');return;}
    if(requested<1||requested>(r?.size??18)){warn('El número indicado está fuera de esta ronda.');return;}
    if(!Object.keys(result).some(k=>k!=='hole'&&k!=='sequence')){
      warn('No se identificaron datos. Prueba con el ejemplo de arriba.');return;
    }
    const target=r?.holes[requested-1]??Golf.blankHole(requested);
    if(form.dataset.kind==='shot'){
      if(result.sequence>target.shots.length+1){warn('Registra los golpes anteriores o corrige la posición antes de continuar.');return;}
      const recorded=result.sequence?target.shots[result.sequence-1]:null;
      closeDialog();shotExpanded=true;shotDialog(recorded?.id??null,result,requested);return;
    }
    const ordered=result.clubs;
    if(ordered){
      if(target.shots.some((shot,index)=>shot.club!==ordered[index])){
        warn('Los palos dictados no coinciden con la secuencia guardada. Revisa el orden antes de continuar.');return;
      }
      const strokes=result.strokes??target.strokes, penalties=result.penalties??target.penalties;
      if(strokes!==null&&ordered.length>strokes-penalties){
        warn('Hay más palos dictados que golpes ejecutados. Revisa el total y las penalidades.');return;
      }
    }
    if(voiceReview && voiceReview.transcript===transcript){
      const current=ensureRound();
      current.current=requested;
      const h=current.holes[requested-1],values={...result};delete values.hole;delete values.clubs;
      Object.assign(h,values);
      if(ordered)h.shots.push(...ordered.slice(h.shots.length).map((club,i)=>clubStroke(club,h.shots.length+i)));
      if(ordered)shotExpanded=true;
      if(h.par===3)h.fir='na'; else if(h.fir==='na')h.fir='';
      h.saved=false;
      if(persist())message('Dictado aplicado al hoyo '+requested+'.');
      closeDialog();render();get('hole-'+requested)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;
    }
    voiceReview={transcript};
    region.innerHTML=`<div class="voice-preview"><strong>Revisa el hoyo ${requested}</strong><dl>${Object.entries(result).filter(([k])=>k!=='hole'&&k!=='clubs').map(([k,v])=>`<div><dt>${voiceLabels[k]}</dt><dd>${esc(k==='fir'?fairways[v]:k==='gir'?girs[v]:k==='firstPutt'?displayDistance(v):v)}</dd></div>`).join('')}</dl>
      ${ordered?`<strong>Palos en orden</strong><ol>${ordered.map(id=>`<li>${esc(clubById(id)?.name)}</li>`).join('')}</ol>`:''}</div>`;
    form.querySelector('[type="submit"]').textContent='Aplicar al hoyo';
  }
  const readNum=(data,key)=>data.get(key)==='' || data.get(key)===null?null:Number(data.get(key));
  document.addEventListener('submit', event=>{
    const form=event.target;
    if(!(form instanceof HTMLFormElement))return;
    event.preventDefault();
    const d=new FormData(form);
    if(!player){
      if(!restarting&&form.id==='profile-access')void accessProfile(form,d);
      return;
    }
    if(form.id==='profile-name-form'){void renamePlayer(form,d.get('name'));return;}
    if(form.id==='round-form'){
      const profile=courseById(d.get('profile'));
      const course=profile?.name??String(d.get('course')).trim();
      if(!course){form.elements.course.focus();return;}
      const size=profile?.holes.length??Number(d.get('size'));
      const prior=[...state.rounds].reverse().find(r=>r.course.toLocaleLowerCase()===course.toLocaleLowerCase()&&r.size===size);
      const r=newRound(course,size,String(d.get('date')),profile?.holes??prior?.holes??[]);
      if(profile)assignProfile(r,profile);
      r.indexAtPlay=readNum(d,'indexAtPlay');
      state.rounds.push(r);state.active=r.id;state.selected=r.id;shotExpanded=false;
      persist();closeDialog();go('card');return;
    }else if(form.id==='clip-form'){
      const secs=value=>{const m=/^(\d{1,3}):([0-5]\d)$/.exec(String(value??'').trim());return m?Number(m[1])*60+Number(m[2]):null;};
      const start=secs(d.get('start')),end=String(d.get('end')??'').trim()?secs(d.get('end')):null;
      if(start===null){form.elements.start.focus();return;}
      if(end!==null&&end<=start){message('El fin del recorte debe ser posterior al inicio.');form.elements.end.focus();return;}
      state.prefs.clips??={};
      state.prefs.clips[form.dataset.id]={start,end};
    }else if(form.id==='shot-video-form'){
      const secs=value=>{const m=/^(\d{1,3}):([0-5]\d)$/.exec(String(value??'').trim());return m?Number(m[1])*60+Number(m[2]):null;};
      const ref=youtubeRef(d.get('url'));
      if(!ref){message('Pega un enlace de YouTube válido (youtube.com o youtu.be).');form.elements.url.focus();return;}
      const startText=String(d.get('start')??'').trim(), endText=String(d.get('end')??'').trim();
      const start=startText?secs(startText):(ref.start??0);
      const end=endText?secs(endText):null;
      if(start===null||start>36000){form.elements.start.focus();return;}
      if(endText&&(end===null||end<=start)){message('El fin del tramo debe ser posterior al inicio.');form.elements.end.focus();return;}
      if(!/^[a-z0-9]{2,8}:[a-z]{2,14}$/.test(form.dataset.key??''))return;
      state.prefs.shotVideos??={};
      state.prefs.shotVideos[form.dataset.key]={id:ref.id,start,end,title:String(d.get('title')??'').trim().slice(0,80)};
    }else if(form.id==='companion-form'){
      const name=String(d.get('name')??'').trim().slice(0,60);
      if(!name){form.elements.name.focus();return;}
      const hcp=readNum(d,'hcp');
      const r=ensureRound();
      r.players??=[];
      const existing=r.players.find(x=>x.id===form.dataset.id);
      if(existing){existing.name=name;existing.hcp=hcp;}
      else if(r.players.length<7)r.players.push({id:uid(),name,hcp,scores:{}});
    }else if(form.id==='course-form'){
      const profile=Handicap.normalizeCourse({id:form.dataset.id,name:d.get('name'),tee:d.get('tee'),rating:readNum(d,'rating'),slope:readNum(d,'slope'),holes:courseHoles(d,Number(d.get('size')))});
      if(!profile){
        const alert=get('course-form-error');alert.hidden=false;alert.textContent='Revisa el nombre, la salida y que los índices de golpes no se repitan.';return;
      }
      const index=state.courses.findIndex(c=>c.id===profile.id);
      if(index<0)state.courses.push(profile);else state.courses[index]=profile;
    }else if(form.id==='external-form'){
      const name=String(d.get('name')).trim();
      if(!name){form.elements.name.focus();return;}
      const entry={id:form.dataset.id||uid(),name,date:String(d.get('date')),value:Number(d.get('value'))};
      const index=state.differentials.findIndex(x=>x.id===entry.id);
      if(index<0)state.differentials.push(entry);else state.differentials[index]=entry;
    }else if(form.id==='rating-form'){
      const r=state.rounds.find(x=>x.id===form.dataset.id);
      if(!r)return;
      const profile=courseById(d.get('profile'));
      if(profile)assignProfile(r,profile);
      if(r.size===18){
        const valuation={rating:readNum(d,'rating'),slope:readNum(d,'slope')};
        r.courseProfile={...(r.courseProfile??{name:r.course,tee:'Salida de la ronda',holes:r.holes.map(h=>({par:h.par,distance:h.distance,si:null}))}),...valuation};
        r.indexAtPlay=readNum(d,'index');
        r.pcc=readNum(d,'pcc')??0;
      }
      r.manualDifferential=readNum(d,'differential');
    }else if(form.id==='details-form'){
      const round=ensureRound(), h=round.holes[round.current-1], par=Number(d.get('par'));
      Object.assign(h,{par,distance:toMeters(readNum(d,'distance')),fir:par===3?'na':String(d.get('fir')),gir:String(d.get('gir')),sand:String(d.get('sand')),firstPutt:toMeters(readNum(d,'firstPutt')),notes:String(d.get('notes')).trim()});
    }else if(form.id==='prefs-form'){
      state.prefs.unit=d.get('unit');state.prefs.hand=d.get('hand');
      const theme=['auto','light','dark'].includes(d.get('theme'))?d.get('theme'):'auto';
      try{localStorage.setItem(themeKey,theme);}catch{}
      applyTheme(theme);
    }else if(form.id==='bag-form'){
      const value=toMeters(readNum(d,'distance'));
      if(value===null)delete state.prefs.bag[form.dataset.id];
      else state.prefs.bag[form.dataset.id]=value;
    }else if(form.id==='quick-shot-form'){
      const club=clubById(d.get('club'));
      if(!club||!isEditable(selected()))return;
      const r=ensureRound(),h=r.holes[r.current-1];
      h.shots.push(clubStroke(club.id,h.shots.length));
      if(persist())message(club.name+' guardado como '+shotName(h.shots.length-1).toLowerCase()+'.');
      render();get('quick-shot-club')?.focus({preventScroll:true});return;
    }else if(form.id==='shot-form'){
      const club=clubById(d.get('club'));
      if(!club||!isEditable(selected()))return;
      const r=ensureRound(),hole=Number(form.dataset.hole??r.current),h=r.holes[hole-1];
      if(!h)return;
      const id=form.dataset.id||uid();
      const values={id,club:String(d.get('club')),lie:String(d.get('lie')),swing:String(d.get('swing')),result:String(d.get('result')),contact:String(d.get('contact')),notes:String(d.get('notes')).trim()};
      for(const k of ['remaining','carry','total'])values[k]=toMeters(readNum(d,k));
      const index=h.shots.findIndex(s=>s.id===id);
      const order=readNum(d,'sequence')??(index<0?h.shots.length:index);
      if(index>=0)h.shots.splice(index,1);
      h.shots.splice(order,0,values);
      r.current=hole;shotExpanded=true;
    }else if(form.id==='voice-form'){
      reviewVoice(form,String(d.get('transcript')).trim());return;
    }else if(form.id==='guide-form'){
      const focus=guideChanged||document.activeElement?.id;
      guideChanged='';
      stopPlaying();
      sceneId=sceneById(String(d.get('scene')))?.id??sceneId;
      const requestedClub=String(d.get('club'));
      guideClub=sceneById(sceneId).options.includes(requestedClub)?requestedClub:'';

      guideDistance=toMeters(readNum(d,'distance'));phase=0;stanceView='front';
      render();if(focus)get(focus)?.focus({preventScroll:true});
      return;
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
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
    downloadFile(new File([csv],'green79-rondas-'+dateKey()+'.csv',{type:'text/csv;charset=utf-8'}));
  }
  document.addEventListener('input',e=>{
    if(!player||restarting)return;
    const input=e.target;
    if(input.matches('[data-companion]')){
      if(!input.validity.valid)return;
      setCompanionStrokes(input.dataset.companion,input.value===''?null:Number(input.value));
      return;
    }
    if(input.matches('[data-score]')){
      if(!input.validity.valid)return;
      updateHole(input.dataset.score,input.value===''?(input.dataset.score==='penalties'?0:null):Number(input.value));
      updateClubStatus();
      if(input.dataset.score==='strokes')input.nextElementSibling.setAttribute('aria-label',input.value===''?'Empezar en el par del hoyo':'Sumar uno a golpes');
      return;
    }
    if(input.id==='voice-text'){
      voiceReview=null;get('voice-fields').innerHTML='';
      input.form.querySelector('[type="submit"]').textContent=input.form.dataset.kind==='score'?'Revisar marcador':'Revisar golpe';
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='show-profile-password'){
      for(const input of e.target.form.querySelectorAll('[name="password"],[name="confirmation"]')){
        input.type=e.target.checked?'text':'password';
      }
      return;
    }
    if(!player||restarting)return;
    if(e.target.id==='bag-reference-profile'){
      if(!benchmarkProfiles.some(profile=>profile.id===e.target.value))return;
      bagProfile=e.target.value;render();get('bag-reference-profile').focus({preventScroll:true});return;
    }
    if(e.target.id==='backup-file'){const file=e.target.files[0];e.target.value='';void openBackup(file);return;}
    if(e.target.id==='drive-autosync'){driveSync?.setAuto(e.target.checked);if(e.target.checked)driveSync?.notifyChange(state);return;}
    if(e.target.id==='course-file'){const file=e.target.files[0];e.target.value='';void courseImport(file);return;}
    if(e.target.id==='course-size'){
      const data=new FormData(e.target.form);
      const size=Number(e.target.value);
      get('course-rows').innerHTML=courseRows(courseHoles(data,size).map(h=>({...h,si:h.si>size?null:h.si})),size);
      return;
    }
    if(e.target.matches('#round-form select[name="profile"]')){updateRoundProfile(e.target.form,courseById(e.target.value));return;}
    if(e.target.matches('#rating-form select[name="profile"]')){
      const r=state.rounds.find(x=>x.id===e.target.form.dataset.id);
      const p=courseById(e.target.value)??r?.courseProfile;
      const f=e.target.form.elements;
      if(f.rating){f.rating.value=p?.rating??'';f.slope.value=p?.slope??'';}
      return;
    }
    if(e.target.id==='guide-scene'||e.target.id==='guide-club'){guideChanged=e.target.id;e.target.form.requestSubmit();}
    if(e.target.matches('#shot-form select[name="club"]')&&e.target.value==='putter'){
      e.target.form.elements.swing.value='putt';
      const lie=e.target.form.elements.lie;
      if(!lie.value||lie.value==='tee')lie.value='green';
    }
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-view],[data-action]');
    if(!button||button.disabled)return;
    const a=button.dataset.action;
    if(!player||restarting){
      if(!signingIn&&!restarting&&(a==='profile-login'||a==='profile-register'))profileEntry(a==='profile-register');
      return;
    }
    if(button.dataset.view){e.preventDefault();go(button.dataset.view);return;}
    const v=button.dataset.value;
    if(a==='close'){closeDialog();return;}
    if(a==='profile-open'){playerDialog();return;}
    if(a==='profile-logout'){logOutPlayer();return;}
    if(a==='prefs'){preferences();return;}
    if(a==='install-app'){installDialog();return;}
    if(a==='install-now'){void installNow();return;}
    if(a==='backup-open'){backupDialog();return;}
    if(a==='backup-share'){void shareBackup();return;}
    if(['direct-connect','direct-save','direct-read','direct-disconnect','direct-sync','direct-sheet','direct-coach','direct-uncoach','direct-coaches'].includes(a)){
      void directBackup(a.slice(7),v);return;
    }
    if(a==='backup-save'||a==='backup-read'||a==='backup-prepare'){void requestBackup(a==='backup-save'?'save':a==='backup-prepare'?'prepare':'latest');return;}
    if(a==='backup-download'){downloadBackup();return;}
    if(a==='backup-file'){get('backup-file')?.click();return;}
    if(a==='backup-restore'&&pendingCopy){
      const total=Green79Database.merge(state,pendingCopy);pendingCopy=null;
      if(persist())message(total?total+' registros recuperados.':'Tus registros ya estaban en este dispositivo.');
      closeDialog();render();return;
    }
    if(a==='new-round'){newRoundDialog();return;}
    if(a==='course-play'){newRoundDialog(v);return;}
    if(a==='course-new'||a==='course-edit'){courseEditor(v);return;}
    if(a==='course-download'){courseDownload(v);return;}
    if(a==='course-catalog-add'){
      const course=Handicap.courseCatalog.find(c=>c.id===v);
      if(course&&!state.courses.some(c=>c.id===v)){
        state.courses.push(structuredClone(course));
        if(persist())message('Campo guardado para usar sin conexión.');
        render();
      }
      return;
    }
    if(a==='course-import'){get('course-file')?.click();return;}
    if(a==='round-rating'){roundRating(v);return;}
    if(a==='external-diff'){externalDifferential(v);return;}
    if(a==='stance-jump'||a==='technique-jump'){
      const heading=get(a==='stance-jump'?'stance-title':'technique-title');
      heading?.scrollIntoView({block:'start',behavior:'instant'});heading?.focus({preventScroll:true});return;
    }
    if(a==='studio-jump'){get('swing-studio')?.scrollIntoView({behavior:'auto',block:'start'});get('swing-studio')?.querySelector('button')?.focus({preventScroll:true});return;}
    if(a==='hole-details'){detailsDialog();return;}
    if(a==='hole'||a==='table-hole'){closeDialog();switchHole(Number(v));return;}
    if(a==='prev-hole'||a==='next-hole'){switchHole(activeHole().num+(a==='prev-hole'?-1:1));return;}
    if(a==='clip-play'&&clipVideo){
      const media=get('lesson-media');
      if(media&&!media.querySelector('iframe')){media.classList.add('playing');media.insertAdjacentHTML('afterbegin',clipPlayer(clipVideo));media.querySelector('.lesson-playmark')?.remove();watchPlayer(media);}
      return;
    }
    if(a==='clip-edit'&&clipVideo){clipDialog(clipVideo);return;}
    if(a==='spec-tab'&&Object.hasOwn(specTabs,v)){specTab=v;refreshSpec();get('shot-spec')?.querySelector(`[data-value="${v}"]`)?.focus();return;}
    if(a==='shot-video-edit'){shotVideoDialog(guideSelection());return;}
    if(a==='shot-video-play'){startShotVideo();return;}
    if(a==='shot-video-start'){startShotVideo(true);return;}
    if(a==='shot-video-remove'){
      const key=shotKey(guideSelection()), prior=state.prefs.shotVideos?.[key];
      if(!prior)return;
      delete state.prefs.shotVideos[key];persist();render();
      message('Video quitado.',()=>{state.prefs.shotVideos??={};state.prefs.shotVideos[key]=prior;persist();render();});
      return;
    }
    if(a==='clip-reset'){if(state.prefs.clips)delete state.prefs.clips[v];persist();closeDialog();render();return;}
    if(a==='player-add'){companionDialog();return;}
    if(a==='player-edit'){companionDialog(v);return;}
    if(a==='player-remove'){
      const r=selected();if(!r||!isEditable(r))return;
      const c=companionsOf(r).find(x=>x.id===v);if(!c)return;
      const index=r.players.indexOf(c);r.players.splice(index,1);
      persist();closeDialog();render();
      message(c.name+' salió de la ronda.',()=>{r.players.splice(index,0,c);persist();render();});
      return;
    }
    if(a==='cstep'){
      const r=selected(),c=companionsOf(r).find(x=>x.id===button.dataset.player);if(!c)return;
      const h=activeHole(),cur=c.scores?.[h.num]?.strokes??null,delta=Number(button.dataset.delta);
      const val=cur===null?(delta===1?h.par:null):Math.min(99,Math.max(1,cur+delta));
      if(val===null)return;
      setCompanionStrokes(c.id,val);
      const input=main.querySelector('[data-companion="'+CSS.escape(c.id)+'"]');if(input)input.value=val;
      return;
    }
    if(a==='step'){
      const k=button.dataset.field,delta=Number(button.dataset.delta),h=activeHole();
      const min=k==='strokes'?1:0;
      const val=h[k]===null?(delta===1?min===0?1:h.par:null):Math.min(99,Math.max(min,h[k]+delta));
      if(val!==null)updateHole(k,val);
      const input=main.querySelector('[data-score="'+k+'"]');
      if(input)input.value=val??'';
      updateClubStatus();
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
    if(a==='use-shot-count'){
      const h=activeHole();
      const total=h.shots.length+h.penalties;
      if(!h.shots.length||total>99||!isEditable(selected()))return;
      updateHole('strokes',total);
      if(h.putts===null&&h.shots.every(shot=>shot.lie))updateHole('putts',h.shots.filter(shot=>shot.lie==='green').length);
      render();get('club-sequence-title')?.scrollIntoView({block:'nearest',behavior:'instant'});return;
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
    if(a==='guide-club'){guideClub=v;sceneId=practiceScene(v);phase=0;stanceView='front';go('guide');return;}
    if(a==='bag-edit'){bagEditor(v);return;}
    if(a==='stance-view'){changeStance(v);return;}
    if(a==='guide-measures'){guideMeasures=!guideMeasures;const b=main.querySelector('[data-action="guide-measures"]');if(b){b.setAttribute('aria-pressed',String(guideMeasures));b.textContent=guideMeasures?'Ocultar medidas':'Mostrar medidas';}swingAnim?.redraw?.();return;}
    if(a==='frame-view'){if(Object.hasOwn(frameViews,v)){frameView=v;const host=get('guide-frames');if(host)host.outerHTML=filmMarkup(guideSelection());}return;}
    if(a==='phase'){stopGuideClip();selectPhase(Number(v));playGuideFilm(true);return;}
    if(a==='clip-toggle'){toggleGuideClip();return;}
    if(a==='guide-film-play'){playGuideFilm();return;}
    if(a==='export'){exportData();return;}
    if(a==='open-round'){
      state.selected=v;shotExpanded=false;persist();go('card');
      get('hole-'+activeHole().num)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;
    }
  });
  const startupView=(location.hash||'').slice(1);
  if(Object.hasOwn(headings,startupView))view=startupView;
  try{
    const profile=profiles.active();
    if(profile)openPlayer(profile);
    else profileEntry(!profiles.hasProfiles());
  }catch(error){profileEntry(false,error.message);}
  if(!nativeHost&&!playerScope&&'serviceWorker' in navigator && location.protocol!=='file:'){
    navigator.serviceWorker.register(guest?'./sw.js?public=1':'./sw.js').catch(()=>{});
  }
})();

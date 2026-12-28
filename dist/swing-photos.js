(() => {
  'use strict';
  const series={
    driver:{name:'Salida con driver',maker:'Luke Yanko',url:'https://www.pexels.com/video/a-golfer-using-a-golf-club-driver-foe-the-tee-shot-5200681/'},
    iron:{name:'Swing en calle · número del hierro sin identificar',maker:'cottonbro studio',url:'https://www.pexels.com/video/man-hitting-a-golf-ball-on-the-golf-course-6256583/'},
    putt:{name:'Putt en el green',maker:'Ignacio Pereira',url:'https://www.pexels.com/video/golf-player-putting-on-a-sunny-day-36243907/'},
    sand:{name:'Salida de un búnker cercano · loft del wedge sin identificar',maker:'Gentayangan',url:'https://www.pexels.com/video/golfer-playing-from-sand-trap-on-green-course-37080177/'}
  };
  const terrainScenes={
    fairway:['flat','Terreno nivelado con postura de hierro'],
    up:['up','El terreno sube hacia el objetivo y el pie delantero queda más alto'],
    down:['down','El terreno baja hacia el objetivo y el pie delantero queda más bajo'],
    bunker:['sand','Base amplia con ambos pies sobre la arena']
  };
  function terrain({club,scene,left}){
    const reference=terrainScenes[scene.id];
    if(!reference||(scene.id==='fairway'&&club.group!=='Hierros'))return '';
    const [frame,label]=reference;
    return `<div class="stance-terrain-frame${left?' mirrored':''}" data-frame="${frame}" role="img" aria-label="${label}"></div>
      <p class="stance-photo-note">Ilustración de postura · objetivo ${left?'a la izquierda':'a la derecha'}</p>`;
  }
  function illustration({club,scene,stance,lesson,left},phase,id){
    const [title]=lesson.phases[phase];
    const cssPhase=['setup','up','down','strike','finish'][phase];
    let art;
    if(phase===0)art=SwingGraphics.feet(stance,left);
    else if(phase===1||phase===4)art=SwingGraphics.swingPose(scene,club,stance,left,phase===4,lesson.type);
    else art=SwingGraphics.contact(scene,club,stance,left,cssPhase);
    const ids=[...art.matchAll(/\bid="([^"]+)"/g)].map(([,name])=>name);
    const diagram=ids.reduce((html,name)=>html.replaceAll('id="'+name+'"','id="'+id+'-'+name+'"').replaceAll('#'+name+')','#'+id+'-'+name+')'),art);
    return `<figure class="swing-clip-frame" data-motion="${cssPhase}">
      <div class="swing-clip-art" data-scene="${scene.id}">${diagram}</div>
      <figcaption>${title}</figcaption>
    </figure>`;
  }
  function choose(selection,phase){
    const {club,scene,lesson,left}=selection;
    const {swingPhases}=SwingLessons;
    const type=lesson.type;
    const family=club.id==='putter'?'putt':type==='Salida de arena blanda'?'bunker':type==='Chip rodado'?'chip':type==='Pitch parcial'?'pitch':club.id==='driver'?'driver':'full';
    const key=family==='bunker'?'sand':family==='putt'?'putt':family==='driver'?'driver':'iron';
    const source=series[key];
    const matches=(key==='sand'&&scene.id==='bunker')||(key==='driver'&&scene.id==='tee')||(key==='putt'&&scene.id==='green')||
      (key==='iron'&&scene.id==='fairway'&&club.group==='Hierros');
    const file=`swing-${key}-${phase+1}.jpg`;
    const path=globalThis.Green79EmbeddedPhotos?.[file]??'./assets/'+file;
    const name=swingPhases[phase];
    const photoCaption=phase===3?'Momento cercano al contacto':name;
    const example=matches?source.name:'Ejemplo general · '+source.name;
    const picture=matches&&phase>0?`<figure class="swing-reference"><div class="swing-reference-image"><img src="${path}" class="${left?'mirrored':''}" alt="${photoCaption} · ${source.name}" decoding="async"></div>
      <figcaption><strong>${photoCaption}</strong><span>${source.name}</span><small>Fotograma${left?' reflejado':''} · <a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.maker} / Pexels</a></small></figcaption></figure>`:'';
    const filmFile='swing-film-'+key+'.mp4';
    const film=globalThis.Green79EmbeddedFilms?.[filmFile]??'./assets/'+filmFile;
    const [title,,check,classVideo]=lesson.phases[phase];
    const classUrl=SwingLessons.videoUrl(classVideo);
    const photos=Array.from({length:5},(_,i)=>{const f=`swing-${key}-${i+1}.jpg`;return globalThis.Green79EmbeddedPhotos?.[f]??'./assets/'+f;});
    return {picture,film,photos,example,mirrored:left,matches,family,left,check,
      stage:`<div class="studio-caption"><strong>Referencia de la guía</strong><span>${club.name} · ${scene.name}</span></div>
        <p class="studio-phase-cue">${name} · ${title}</p>
        ${matches&&['driver','putt'].includes(key)?'':`<p class="studio-video-label">Referencia ilustrada para este golpe</p>${illustration(selection,phase,'comparison-clip')}`}
        ${matches?`<p class="studio-video-label">${example}</p>
        <details class="studio-reference-film"><summary>Ver fotograma de referencia</summary>
          <video class="${left?'mirrored':''}" controls playsinline preload="none" data-src="${film}" data-start="${phase*5}" aria-label="Guía de ${name.toLowerCase()}"></video>
        </details>`:''}
        <a class="studio-class" href="${classUrl}" target="_blank" rel="noopener noreferrer">Clase de ${name.toLowerCase()} en YouTube</a>`};
  }
  globalThis.SwingPhotos={choose,illustration,terrain};
})();

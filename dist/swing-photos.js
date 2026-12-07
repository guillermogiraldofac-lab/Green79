(() => {
  'use strict';
  const series={
    driver:{name:'Salida con driver',maker:'Luke Yanko',url:'https://www.pexels.com/video/a-golfer-using-a-golf-club-driver-foe-the-tee-shot-5200681/'},
    iron:{name:'Swing con hierro en terreno plano',maker:'cottonbro studio',url:'https://www.pexels.com/video/man-hitting-a-golf-ball-on-the-golf-course-6256583/'},
    putt:{name:'Putt en el green',maker:'Ignacio Pereira',url:'https://www.pexels.com/video/golf-player-putting-on-a-sunny-day-36243907/'},
    sand:{name:'Salida de un búnker cercano',maker:'Gentayangan',url:'https://www.pexels.com/video/golfer-playing-from-sand-trap-on-green-course-37080177/'}
  };
  function choose({club,scene,lesson,left},phase){
    const {swingPhases}=SwingLessons;
    const type=lesson.type;
    const family=club.id==='putter'?'putt':type==='Salida de arena blanda'?'bunker':type==='Chip rodado'?'chip':type==='Pitch parcial'?'pitch':club.id==='driver'?'driver':'full';
    const key=family==='bunker'?'sand':family==='putt'?'putt':family==='driver'?'driver':'iron';
    const source=series[key];
    const matches=key==='sand'||(key==='driver'&&scene.id==='tee')||(key==='putt'&&scene.id==='green')||
      (key==='iron'&&scene.id==='fairway'&&club.group==='Hierros');
    const file=`swing-${key}-${phase+1}.jpg`;
    const path=globalThis.Green79EmbeddedPhotos?.[file]??'./assets/'+file;
    const name=swingPhases[phase];
    const example=matches?source.name:'Ejemplo general · '+source.name;
    const picture=matches&&phase>0?`<figure class="swing-reference"><div class="swing-reference-image"><img src="${path}" class="${left?'mirrored':''}" alt="${name} · ${source.name}" decoding="async"></div>
      <figcaption><strong>${name}</strong><span>${source.name}</span><small>Fotograma${left?' reflejado':''} · <a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.maker} / Pexels</a></small></figcaption></figure>`:'';
    const filmFile='swing-film-'+key+'.mp4';
    const film=globalThis.Green79EmbeddedFilms?.[filmFile]??'./assets/'+filmFile;
    const [title,,check,classVideo]=lesson.phases[phase];
    const classUrl='https://www.youtube.com/watch?v='+classVideo.id+(classVideo.start?'&t='+classVideo.start+'s':'');
    return {picture,film,example,mirrored:left,matches,family,left,check,
      stage:`<div class="studio-caption"><strong>Referencia de la guía</strong><span>${club.name} · ${scene.name}</span></div>
        <p class="studio-phase-cue">${name} · ${title}</p><p class="studio-video-label">${example}</p>
        <details class="studio-reference-film"><summary>Reproducir esta fase</summary>
          <video class="${left?'mirrored':''}" controls playsinline preload="none" data-src="${film}" data-start="${phase*5}" aria-label="Guía de ${name.toLowerCase()}"></video>
        </details><a class="studio-class" href="${classUrl}" target="_blank" rel="noopener noreferrer">Clase de ${name.toLowerCase()} en YouTube</a>`};
  }
  globalThis.SwingPhotos={choose};
})();

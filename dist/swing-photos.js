(() => {
  'use strict';
  const series={
    driver:{name:'Driver desde el tee',maker:'Luke Yanko',url:'https://www.pexels.com/video/a-golfer-using-a-golf-club-driver-foe-the-tee-shot-5200681/',orientation:'right'},
    iron:{name:'Swing completo con hierro',maker:'cottonbro studio',url:'https://www.pexels.com/video/man-hitting-a-golf-ball-on-the-golf-course-6256583/',orientation:'right'},
    putt:{name:'Putt en el green',maker:'Ignacio Pereira',url:'https://www.pexels.com/video/golf-player-putting-on-a-sunny-day-36243907/',orientation:'right'},
    sand:{name:'Salida desde el búnker',maker:'Gentayangan',url:'https://www.pexels.com/video/golfer-playing-from-sand-trap-on-green-course-37080177/',orientation:'right'}
  };
  function choose({club,lesson,left,stance},phase){
    const {swingPhases}=SwingLessons;
    const type=lesson.type;
    const family=club.id==='putter'?'putt':type==='Salida de arena blanda'?'bunker':type==='Chip rodado'?'chip':type==='Pitch parcial'?'pitch':club.id==='driver'?'driver':'full';
    const key=family==='bunker'?'sand':family==='putt'?'putt':family==='driver'?'driver':'iron';
    const source=series[key];
    const mirrored=(source.orientation==='left')!==left;
    const file=`swing-${key}-${phase+1}.jpg`;
    const path=globalThis.Green79EmbeddedPhotos?.[file]??'./assets/'+file;
    const name=swingPhases[phase];
    const classification=['chip','pitch'].includes(family)?'Referencia del giro con hierro en terreno plano. Abre la clase de esta fase para ver el golpe corto.':
      club.group==='Maderas'&&club.id!=='driver'?'Referencia del giro con hierro. Abre la clase de esta fase para ver la madera.':
      lesson.type==='Aproximación desde arena'||lesson.type==='Recuperación baja'?'Referencia del movimiento desde el césped. Sigue el ajuste para este golpe.':'';
    const contextual=classification || club.group==='Hierros';
    const example=contextual?'Referencia visual · '+source.name:source.name;
    const caption=`<figcaption><strong>${name}</strong><span>${source.name}</span>${classification?`<small>${classification}</small>`:''}<small>Fotograma recortado${mirrored?' y reflejado':''} · <a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.maker} / Pexels</a></small></figcaption>`;
    const picture=`<figure class="swing-reference"><div class="swing-reference-image"><img src="${path}" class="${mirrored?'mirrored':''}" alt="${name} · ${source.name}" decoding="async"></div>${caption}</figure>`;
    const filmFile='swing-film-'+key+'.mp4';
    const film=globalThis.Green79EmbeddedFilms?.[filmFile]??'./assets/'+filmFile;
    const chapter=phase*5;
    const [title,,,classVideo]=lesson.phases[phase];
    const classUrl='https://www.youtube.com/watch?v='+classVideo.id+(classVideo.start?'&t='+classVideo.start+'s':'');
    const visual=phase===0&&stance?.slope?
      `<div class="stance-art">${SwingGraphics.slope(stance,left)}</div>`:picture;
    return {picture,film,poster:path,example,mirrored,
      stage:`<div class="studio-caption"><strong>Referencia de la guía</strong><span>${club.name}</span></div>
        ${visual}<p class="studio-phase-cue">${title}</p>
        <details class="studio-reference-film"><summary>Ver video de ${name.toLowerCase()}</summary>
          <video class="${mirrored?'mirrored':''}" controls playsinline preload="none" data-src="${film}" data-start="${chapter}" poster="${path}" aria-label="Guía de ${name.toLowerCase()}"></video>
        </details><a class="studio-class" href="${classUrl}" target="_blank" rel="noopener noreferrer">Clase de ${name.toLowerCase()} en YouTube</a>`,family,left};
  }
  globalThis.SwingPhotos={choose};
})();

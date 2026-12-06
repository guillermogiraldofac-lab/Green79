(() => {
  'use strict';
  const series={
    driver:{name:'Driver desde el tee',maker:'Luke Yanko',url:'https://www.pexels.com/video/a-golfer-using-a-golf-club-driver-foe-the-tee-shot-5200681/',orientation:'right'},
    iron:{name:'Swing completo con hierro',maker:'cottonbro studio',url:'https://www.pexels.com/video/man-hitting-a-golf-ball-on-the-golf-course-6256583/',orientation:'right'},
    putt:{name:'Putt en el green',maker:'Ignacio Pereira',url:'https://www.pexels.com/video/golf-player-putting-on-a-sunny-day-36243907/',orientation:'right'},
    sand:{name:'Salida desde el búnker',maker:'Gentayangan',url:'https://www.pexels.com/video/golfer-playing-from-sand-trap-on-green-course-37080177/',orientation:'right'}
  };
  function choose({club,lesson,left},phase){
    const {swingPhases}=SwingLessons;
    const type=lesson.type;
    const family=club.id==='putter'?'putt':type==='Salida de arena blanda'?'bunker':type==='Chip rodado'?'chip':type==='Pitch parcial'?'pitch':club.id==='driver'?'driver':'full';
    const key=family==='bunker'?'sand':family==='putt'?'putt':family==='driver'?'driver':'iron';
    const source=series[key];
    const mirrored=(source.orientation==='left')!==left;
    const file=`swing-${key}-${phase+1}.jpg`;
    const path=globalThis.Green79EmbeddedPhotos?.[file]??'./assets/'+file;
    const name=swingPhases[phase];
    const classification=['chip','pitch'].includes(family)?'La foto muestra un swing completo. Para este golpe corto, sigue la técnica y el video de la fase.':club.group==='Maderas'&&club.id!=='driver'?'La foto muestra un hierro como referencia del giro. El contacto con madera se explica en esta fase.':'';
    const caption=`<figcaption><strong>${name}</strong><span>${source.name}</span>${classification?`<small>${classification}</small>`:''}<small>Fotograma recortado${mirrored?' y reflejado':''} · <a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.maker} / Pexels</a></small></figcaption>`;
    const picture=`<figure class="swing-reference"><div class="swing-reference-image"><img src="${path}" class="${mirrored?'mirrored':''}" alt="${name} · ${source.name}" decoding="async"></div>${caption}</figure>`;
    return {picture,stage:`<div class="studio-caption"><strong>Referencia de la guía</strong><span>${club.name}</span></div>${picture}`,family,left};
  }
  globalThis.SwingPhotos={choose};
})();

/* Green79 · Ficha técnica de cada golpe (palo × situación).
 * Combina tres orígenes y los distingue siempre en pantalla:
 *  - «Modelo»: medidas de la animación (SwingAnim.model), coherentes con la figura que se ve.
 *  - «Convención»: recomendaciones de instructores, con su fuente (Green79ShotData).
 *  - «Medición»: datos de monitores de lanzamiento o estudios, con su fuente y año (Green79ShotData).
 * Sin datos verificados para un apartado, la ficha lo dice en lugar de rellenarlo.
 */
(() => {
  'use strict';
  const D=()=>globalThis.Green79ShotData??{sources:{},flight:null,setup:{club:{},scene:{}},mechanics:{}};
  const cm=m=>Math.round(m*100);
  const deg=v=>Math.round(Math.abs(v));
  const kindOf=id=>id==='driver'?'driver':/^m\d$/.test(id)?'wood':/^i\d$/.test(id)?'iron':id==='putter'?'putter':'wedge';
  // Palo de la app → fila de la tabla de vuelo (cuando la fuente la publica).
  const FLIGHT_ROW={driver:'driver',m3:'3w',m5:'5w',i5:'5i',i6:'6i',i7:'7i',i8:'8i',i9:'9i',pw:'pw'};
  const FULL_SCENES=new Set(['tee','fairway']);

  /* ---------- Correcciones por estilo y fase (sugerencias de práctica de Green79) ---------- */
  const FIX={
    full:[
      'Revisa la preparación frente a un espejo o con el teléfono desde la línea de tiro antes de cada serie.',
      'Lleva el palo atrás con el pecho y los brazos juntos; pausa a media subida y comprueba que la cara mira al frente.',
      'Termina el giro de hombros sin que la cadera se desplace hacia atrás; la presión debe quedar dentro del pie trasero.',
      'Inicia la bajada con el cambio de apoyo hacia el pie delantero y deja que las manos lleguen por delante de la bola.',
      'Sostén la terminación tres segundos: pecho al objetivo y casi todo el apoyo en el pie delantero.'
    ],
    pitch:[
      'Base más estrecha y algo de apoyo extra en el pie delantero desde la preparación.',
      'Sube hasta que el brazo delantero quede paralelo al suelo (amplitud media).',
      'Pausa breve arriba para fijar la amplitud elegida.',
      'Gira el pecho hacia el objetivo; no frenes ni levantes la bola con las manos.',
      'Termina con la misma amplitud que la subida.'
    ],
    chip:[
      'Pies juntos, bola centrada, manos levemente adelante y apoyo en el pie delantero.',
      'Mueve hombros y brazos como un bloque, sin quiebre de muñecas.',
      'La amplitud corta es la norma: la distancia la decide el tamaño del movimiento.',
      'Mantén las manos por delante de la cabeza del palo hasta después del contacto.',
      'Termina bajo y corto, con la cara del palo mirando al objetivo.'
    ],
    putt:[
      'Ojos sobre la línea de la bola o un poco por dentro; brazos colgando relajados.',
      'Balancea con los hombros; las muñecas no cambian de ángulo.',
      'La subida y la terminación tienen la misma longitud para un ritmo constante.',
      'Golpea la bola en el centro de la cara del putter y en leve ascenso.',
      'Mantén la cabeza quieta hasta oír la bola caer o detenerse.'
    ],
    bunker:[
      'Abre la cara antes de tomar el agarre y afirma los pies en la arena.',
      'Arma las muñecas pronto; la subida es amplia.',
      'Completa el giro para tener velocidad suficiente.',
      'Entra en la arena por detrás de la bola y deja que el palo la atraviese.',
      'Termina el swing completo: la arena saca la bola, no un golpe corto.'
    ],
    punch:[
      'Bola atrás, manos adelante y bajadas en el mango.',
      'Subida a tres cuartos con el apoyo en el pie delantero.',
      'Corta la amplitud arriba para controlar la altura.',
      'Mantén las manos adelante en el impacto para un vuelo bajo.',
      'Termina corto y bajo, por debajo de la altura de las ramas.'
    ]
  };

  /* ---------- Ejercicios sugeridos por estilo y situación ---------- */
  const DRILLS={
    driverFull:[
      ['Tee alto y bola adelante','Coloca la bola frente al talón del pie delantero y el tee de modo que media bola sobresalga de la cara. Ensaya golpes al 70 % buscando contacto en ascenso.','3 series de 8 golpes','Al menos 6 de 8 con contacto centrado (marca con spray o cinta de impacto).'],
      ['Pausa en la parte alta','Sube, cuenta «uno» arriba y baja. Ayuda a no precipitar la transición.','2 series de 10 golpes','Mismo ritmo en las 10 repeticiones y terminación sostenida 3 segundos.']
    ],
    woodFull:[
      ['Barrido sin divot','Bola algo por delante del centro; busca rozar el césped después de la bola sin sacar tierra.','3 series de 6','La marca en el césped empieza en la bola o justo después.']
    ],
    ironFull:[
      ['Línea en el césped','Dibuja una línea (o pon una toalla fina 10 cm detrás de la bola) y golpea buscando que el divot empiece después de la línea.','3 series de 10','8 de 10 divots por delante de la línea.'],
      ['Golpes de tres cuartos','Swing con amplitud a tres cuartos y terminación completa; prioriza el centro de la cara sobre la distancia.','2 series de 10','Dispersión lateral dentro de un ancho de green.']
    ],
    pitch:[
      ['Reloj de amplitudes','Golpea con amplitudes de 8, 9 y 10 en punto y anota la distancia de vuelo de cada una.','5 golpes por amplitud','Distancias repetibles con menos de 5 m de diferencia dentro de cada amplitud.']
    ],
    chip:[
      ['Escalera de chips','Elige tres destinos en el green (cerca, medio, lejos) y cambia solo la amplitud.','3 bolas por destino, 3 rondas','7 de 9 bolas a menos de un palo del destino.'],
      ['Moneda delante de la bola','Pon una moneda 5 cm por delante de la bola y procura que el palo la toque tras el contacto.','2 series de 10','La moneda se mueve y no hay contacto con el suelo antes de la bola.']
    ],
    putt:[
      ['Puerta de tees','Dos tees un poco más anchos que el putter; la cabeza pasa sin tocarlos.','20 putts de 1,5 m','18 de 20 sin tocar los tees y dentro del hoyo.'],
      ['Control de distancia','Putts de 6, 9 y 12 m hacia el borde del green, sin hoyo.','3 bolas por distancia','Todas dentro de 1 m más allá del destino.']
    ],
    bunker:[
      ['Línea en la arena','Traza una línea y golpea la arena desde la línea hacia delante, sin bola; luego coloca la bola 5 cm por delante de la línea.','10 sin bola + 10 con bola','La arena sale desde la línea en 8 de 10 golpes.']
    ],
    punch:[
      ['Bajo la vara','Coloca un palo horizontal o una referencia a la altura de las ramas y busca que la bola pase por debajo.','10 golpes','8 de 10 con vuelo por debajo de la referencia.']
    ],
    slope:[
      ['Ensayo en la pendiente','Antes del golpe, haz dos swings de ensayo y observa dónde roza el palo; coloca la bola en ese punto.','En cada golpe en pendiente','La bola queda en el punto donde rozó el palo en el ensayo.']
    ],
    rough:[
      ['Entrada más vertical','Desde rough, arma las muñecas algo antes y busca un contacto descendente.','10 golpes','La bola sale sin que el césped frene la cara (vuelo recto y completo).']
    ],
    fairbunker:[
      ['Bola primero','Pies firmes, bola algo atrás y contacto limpio sin tocar arena antes de la bola.','10 golpes','La marca en la arena empieza después de la bola.']
    ]
  };
  function drillsFor(clubId,sceneId,style){
    const k=kindOf(clubId), out=[];
    if(style==='putt')out.push(...DRILLS.putt);
    else if(style==='bunker')out.push(...DRILLS.bunker);
    else if(style==='chip')out.push(...DRILLS.chip);
    else if(style==='punch')out.push(...DRILLS.punch);
    else if(style==='pitch')out.push(...DRILLS.pitch);
    else out.push(...(k==='driver'?DRILLS.driverFull:k==='wood'?DRILLS.woodFull:DRILLS.ironFull));
    if(['up','down','above','below'].includes(sceneId))out.push(...DRILLS.slope);
    if(sceneId==='rough')out.push(...DRILLS.rough);
    if(sceneId==='fairbunker')out.push(...DRILLS.fairbunker);
    return out.map(([title,how,dose,success])=>({title,how,dose,success}));
  }

  /* ---------- Preparación ---------- */
  function setupFor(clubId,sceneId,m){
    const items=[];
    const side=m.ballFromCenter>=.005?'hacia el pie delantero':m.ballFromCenter<=-.005?'hacia el pie trasero':'';
    items.push({label:'Ancho de base',value:`${cm(m.stanceWidth)} cm entre tobillos`,basis:'modelo'});
    items.push({label:'Posición de la bola',value:side?`${cm(Math.abs(m.ballFromCenter))} cm ${side} desde el centro de la base`:'En el centro de la base',basis:'modelo'});
    items.push({label:'Distancia a la bola',value:`${cm(m.ballDistance)} cm desde la línea de los pies`,basis:'modelo'});
    if(m.style!=='putt')items.push({label:'Manos',value:`${cm(m.handsForward)} cm por delante del centro del cuerpo`,basis:'modelo'});
    if(m.sideTilt>0)items.push({label:'Inclinación de hombros',value:`Hombro trasero ${deg(m.sideTilt)}° más bajo que el delantero`,basis:'modelo'});
    if(m.choke>.105)items.push({label:'Agarre',value:`Baja las manos unos ${cm(m.choke-.10)} cm en el mango`,basis:'modelo'});
    if(m.openFeet>0)items.push({label:'Alineación de pies',value:'Abierta respecto a la línea de objetivo',basis:'modelo'});
    if(m.faceOpen>0)items.push({label:'Cara del palo',value:`Abierta unos ${deg(m.faceOpen)}° antes de tomar el agarre`,basis:'modelo'});
    const data=D().setup??{};
    // Las convenciones por palo describen el swing completo desde un lie normal.
    if(FULL_SCENES.has(sceneId)||sceneId==='rough')
      for(const row of data.club?.[clubId]??data.club?.[kindOf(clubId)]??[])items.push({...row,basis:'convención'});
    for(const row of data.scene?.[sceneId]??[])items.push({...row,basis:'convención'});
    return items;
  }

  /* ---------- Mecánica por etapa ---------- */
  function phasesFor(clubId,sceneId,hand,m){
    const lesson=globalThis.SwingAnim.lesson(clubId,sceneId,hand);
    const mech=D().mechanics??{};
    const fix=FIX[m.style]??FIX.full;
    return lesson.map((p,i)=>{
      const ph=m.phases[i]??{hip:0,turn:0}, measures=[];
      if(i===1||i===2){
        measures.push({label:'Giro de hombros',value:`${deg(ph.turn)}°`,basis:'modelo'});
        measures.push({label:'Giro de caderas',value:`${deg(ph.hip)}°`,basis:'modelo'});
        if(i===2&&m.style==='full'){
          measures.push({label:'Separación hombros–caderas',value:`${deg(ph.turn-ph.hip)}°`,basis:'modelo'});
          for(const r of mech.top??[])measures.push({...r,basis:'medición'});
        }
      }
      if(i===3&&m.style!=='putt'){
        measures.push({label:'Caderas abiertas al objetivo',value:`${deg(ph.hip)}°`,basis:'modelo'});
        if(m.style==='full')for(const r of mech.impact??[])measures.push({...r,basis:'medición'});
      }
      if(i===4&&ph.trailHeel>.5)measures.push({label:'Talón trasero',value:'Levantado; apoyo casi total en el pie delantero',basis:'modelo'});
      if(i===2&&m.style==='full')for(const r of mech.tempo??[])measures.push({...r,basis:r.basis??'medición'});
      return {name:p.phase,idea:p.idea,check:p.check,error:p.error,fix:fix[i],measures};
    });
  }

  /* ---------- Vuelo ---------- */
  function flightFor(clubId,sceneId,m){
    const f=D().flight;
    const row=FLIGHT_ROW[clubId];
    if(!f||!row)return {available:false,reason:row?'Sin datos verificados de vuelo para este palo.':'Las tablas de vuelo publicadas cubren maderas, hierros y PW; no este palo.'};
    const tours=(f.tours??[]).map(t=>({name:t.name,source:t.source,year:t.year,values:t.clubs?.[row]??null})).filter(t=>t.values);
    if(!tours.length)return {available:false,reason:'Sin datos verificados de vuelo para este palo.'};
    return {available:true,fields:f.fields,tours,fullSwing:m.style==='full'&&FULL_SCENES.has(sceneId),note:f.note??''};
  }

  function forShot(clubId,sceneId,options={}){
    if(!globalThis.SwingAnim)return null;
    const hand=options.hand==='left'?'left':'right';
    const m=globalThis.SwingAnim.model(clubId,sceneId,hand);
    const used=new Set();
    const setup=setupFor(clubId,sceneId,m);
    const phases=phasesFor(clubId,sceneId,hand,m);
    const flight=flightFor(clubId,sceneId,m);
    const drills=drillsFor(clubId,sceneId,m.style);
    const mark=list=>list.forEach(r=>(r.src??[]).forEach(id=>used.add(id)));
    mark(setup);phases.forEach(p=>mark(p.measures));
    if(flight.available)flight.tours.forEach(t=>t.source&&used.add(t.source));
    const all=D().sources??{};
    const sources=[...used].filter(id=>all[id]).map(id=>({id,...all[id]}));
    return {style:m.style,styleName:m.styleName,setup,phases,flight,drills,sources};
  }

  globalThis.ShotSpec={forShot};
})();

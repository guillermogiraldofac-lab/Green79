import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';

const root=new URL('../',import.meta.url);
const dist=new URL('dist/',root);
const html=await readFile(new URL('index.html',dist),'utf8');
const scripts=await Promise.all([...html.matchAll(/<script defer src="\.\/([^"?]+)/g)]
  .map(async ([,name])=>[name,await readFile(new URL(name,dist),'utf8')]));
const asJSON=value=>JSON.parse(JSON.stringify(value));
const stateKey='green79-personal-v1';

function browserFixture({route='card',stored=new Map(),enableVideo=false}={}){
  const handlers=new Map(), blobs=new Map(), downloads=[], elements=new Map();
  const window={scrollTo(){}};
  const node=()=>({
    innerHTML:'', dataset:{}, classList:{toggle(){}}, open:false,
    addEventListener(){}, setAttribute(){}, querySelector(){return null;}, querySelectorAll(){return [];},
    close(){this.open=false;}, showModal(){this.open=true;}, focus(){}, scrollIntoView(){}
  });
  const element=id=>{
    if(!elements.has(id))elements.set(id,node());
    return elements.get(id);
  };
  class Form {
    constructor(id,entries={},dataset={}){
      this.id=id;
      this.entries=entries;
      this.dataset=dataset;
    }
    querySelector(){return element('submit-button');}
  }
  function filmPlayer(){
    const video=element('guide-film');
    if(!video.events)Object.assign(video,{
      currentTime:0, readyState:1, paused:true, events:new Map(), tracks:[],
      addEventListener(type,handler){this.events.set(type,handler);},
      append(track){this.tracks.push(track);},
      play(){this.paused=false;return Promise.resolve();}, pause(){this.paused=true;}
    });
    return video;
  }
  const doc={
    addEventListener(type,handler){handlers.set(type,handler);},
    getElementById(id){
      if(id==='guide-film')return enableVideo&&element('main').innerHTML.includes('id="guide-film"')?filmPlayer():null;
      if(['swing-studio','round-form'].includes(id))return null;
      return element(id);
    },
    createElement(tag){
      const created=node();
      if(tag==='a')created.click=()=>downloads.push({name:created.download,blob:blobs.get(created.href)});
      return created;
    },
    activeElement:null
  };
  class BlobURL extends URL {
    static createObjectURL(blob){const id='blob:judge:'+blobs.size;blobs.set(id,blob);return id;}
    static revokeObjectURL(id){blobs.delete(id);}
  }
  const globals=createContext({
    window, location:{hash:'#'+route, protocol:'https:',hostname:'green79.example'},
    navigator:{}, document:doc, Blob, URL:BlobURL, HTMLFormElement:Form,
    FormData:class {
      constructor(form){this.entries=form.entries;}
      get(key){return this.entries[key]??null;}
    },
    crypto, structuredClone, setTimeout(){}, clearTimeout(){},
    localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)}
  });
  for(const [name,script] of scripts)runInContext(script,globals,{filename:name});
  const emit=(type,target)=>handlers.get(type)({target,preventDefault(){}});
  const click=(action,value,other={})=>emit('click',{closest:()=>({dataset:{action,value,...other}})});
  const view=name=>emit('click',{closest:()=>({dataset:{view:name}})});
  const submit=(name,entries,dataset)=>emit('submit',new Form(name,entries,dataset));
  const input=(key,value)=>emit('input',{
    matches:selector=>selector==='[data-score]',value, validity:{valid:true},dataset:{score:key},
    nextElementSibling:node()
  });
  const rendered=()=>element('main').innerHTML;
  return {globals,stored,element,click,view,submit,input,emit,rendered,downloads,blobs,state:()=>JSON.parse(stored.get(stateKey))};
}

test('Tarjeta: ronda de 9, orden de golpes, penalidad, guardado, historial y CSV',async()=>{
  const b=browserFixture();
  b.click('new-round');
  assert.match(b.element('dialog').innerHTML,/Iniciar ronda/);
  b.submit('round-form',{course:'Campo de pruebas',date:'2026-12-05',size:'9'});
  b.submit('quick-shot-form',{club:'driver'});
  b.submit('shot-form',{club:'i7',lie:'fairway',swing:'full',carry:'129',total:'138',sequence:'1'});
  b.submit('quick-shot-form',{club:'putter'});
  b.input('penalties','1');
  b.click('use-shot-count');
  assert.equal(b.state().rounds[0].holes[0].strokes,4);
  assert.equal(b.state().rounds[0].holes[0].putts,1);
  b.click('save-hole');
  let round=b.state().rounds[0];
  assert.equal(round.current,2);
  assert.equal(round.holes[0].saved,true);
  assert.deepEqual(round.holes[0].shots.map(s=>s.club),['driver','i7','putter']);
  b.click('card-table');
  assert.match(b.element('dialog').innerHTML,/DRV · H7 · PT/);
  b.click('confirm-finish');
  round=b.state().rounds[0];
  assert.equal(round.complete,true);
  assert.equal(b.state().active,null);
  b.view('progress');
  assert.match(b.rendered(),/1\/9 hoyos · Finalizada/);
  assert.match(b.rendered(),/Campo de pruebas/);
  b.click('export');
  const csv=await b.downloads.at(-1).blob.text();
  assert.match(b.downloads.at(-1).name,/^green79-rondas-/);
  assert.match(csv,/"N.º de golpe"/);
  assert.ok(csv.indexOf('"Driver"')<csv.indexOf('"Hierro 7"'));
  assert.ok(csv.indexOf('"Hierro 7"')<csv.indexOf('"Putter"'));
  const reloaded=browserFixture({stored:b.stored});
  assert.match(reloaded.rendered(),/Campo de pruebas/);
});

test('Dictado: revisión del marcador, yardas, detección de golpe y trazabilidad',()=>{
  const b=browserFixture();
  const {Golf}=b.globals;
  const score='Hoyo tres, seis golpes, dos putts, sin penalizaciones, primer putt de cuatro yardas, green no.';
  const expected={hole:3,strokes:6,putts:2,penalties:0,firstPutt:3.6576,gir:'no'};
  assert.deepEqual(asJSON(Golf.parseVoice(score)),expected);
  b.click('voice',null,{kind:'score'});
  assert.match(b.element('dialog').innerHTML,/escribe la frase/);
  b.submit('voice-form',{transcript:score},{kind:'score'});
  assert.match(b.element('voice-fields').innerHTML,/Revisa el hoyo 3/);
  b.submit('voice-form',{transcript:score},{kind:'score'});
  const round=b.state().rounds[0];
  assert.equal(round.current,3);
  assert.equal(round.holes[2].strokes,6);
  assert.equal(round.holes[2].putts,2);
  assert.equal(round.holes[2].firstPutt,3.6576);
  assert.equal(round.holes[2].saved,false);
  const shot='Gap wedge, desde fairway, vuelo setenta yardas, total ochenta metros, contacto limpio, golpe parcial.';
  assert.deepEqual(asJSON(Golf.parseVoice(shot,'shot')),{club:'gw',carry:64.008,total:80,contact:'clean',lie:'fairway',swing:'partial'});
  for(const [spoken,club] of [['P W','pw'],['G W','gw'],['S W','sw']]){
    assert.equal(Golf.parseVoice(spoken+', vuelo noventa metros','shot').club,club);
  }
  b.click('voice',null,{kind:'shot'});
  b.submit('voice-form',{transcript:shot},{kind:'shot'});
  assert.match(b.element('dialog').innerHTML,/Revisa los datos detectados/);
  assert.match(b.element('dialog').innerHTML,/value="gw" selected/);
  assert.match(b.element('dialog').innerHTML,/value="64"/);
});

test('Mi bolsa: referencia de 13 palos, contraste de grupos y unidad, mediciones propias',()=>{
  const b=browserFixture({route:'bag'});
  assert.match(b.rendered(),/216 m/);
  assert.match(b.rendered(),/141 m/);
  assert.match(b.rendered(),/Wedge 56°/);
  assert.match(b.rendered(),/Control de la rodada/);
  const {Golf,ClubBenchmarks}=b.globals;
  assert.equal(Golf.clubs.length,13);
  assert.equal(ClubBenchmarks.groups.flatMap(g=>g.profiles).length,16);
  b.click('bag-edit','i7');
  b.submit('bag-form',{distance:'128'},{id:'i7'});
  b.emit('change',{id:'bag-reference-profile',value:'hcp-25'});
  assert.match(b.rendered(),/121 m/);
  assert.match(b.rendered(),/128 m/);
  b.submit('prefs-form',{unit:'yd',hand:'left'});
  assert.equal(b.state().prefs.bag.i7,128);
  assert.match(b.rendered(),/132 yd/);
  const summary=asJSON(Golf.clubStats([
    {club:'i7',swing:'full',carry:125,total:139,result:'target'},
    {club:'i7',swing:'full',carry:131,total:149}, {club:'i7',swing:'partial',carry:66,total:69}
  ],'i7'));
  assert.deepEqual(summary,{used:3,sample:2,carry:128,totalSample:2,total:144,onTarget:1,recorded:1});
});

test('Campos, hándicap automático y copia local recuperable',async()=>{
  const b=browserFixture({route:'handicap'});
  const {Golf,Handicap,Green79Database}=b.globals;
  const profile=asJSON(Handicap.courseCatalog[0]);
  assert.equal(profile.holes.length,18);
  assert.equal(new Set(profile.holes.map(h=>h.si)).size,18);
  b.click('course-catalog-add',profile.id);
  b.click('course-catalog-add',profile.id);
  assert.equal(b.state().courses.length,1);
  b.click('course-download',profile.id);
  const courseData=await b.downloads.at(-1).blob.text();
  assert.match(b.downloads.at(-1).name,/^green79-campo-/);
  assert.equal(Handicap.readCourseFile(courseData).rating,profile.rating);
  assert.equal(Handicap.readCourseFile('{mal formado'),null);
  for(const [i,value] of [14.6,18.2,12.4].entries()){
    b.submit('external-form',{name:'Ronda '+i,date:'2026-11-0'+(i+1),value:String(value)});
  }
  assert.match(b.rendered(),/10,4/);
  const round=Golf.newRound(profile.name,18,'2026-11-15',profile.holes);
  Object.assign(round,{complete:true,courseProfile:profile,indexAtPlay:null,pcc:0});
  round.holes.forEach(h=>Object.assign(h,{saved:true,strokes:h.par+1}));
  assert.equal(Handicap.fromRound(round).adjusted,round.holes.reduce((sum,h)=>sum+h.par+1,0));
  assert.equal(Handicap.fromRound({ ...round, size:9 }).reason,'9 hoyos. Ingresa el diferencial oficial');
  const paired={...profile,holes:profile.holes.map((h,i)=>({...h,si:i===1?profile.holes[0].si:h.si}))};
  assert.equal(Handicap.normalizeCourse(paired),null);
  b.click('backup-open');
  b.click('backup-download');
  const exported=await b.downloads.at(-1).blob.text();
  const copy=Green79Database.parse(JSON.parse(exported));
  assert.equal(copy.data.differentials.length,3);
  assert.equal(copy.data.courses.length,1);
  const target={rounds:[],courses:[],differentials:[],prefs:{unit:'m',hand:'right',bag:{}}};
  assert.equal(Green79Database.merge(target,copy),4);
  assert.equal(Green79Database.merge(target,copy),0);
});

test('Asistente: 13 palos por 12 escenarios, 5 fases y archivos accesibles',async()=>{
  const b=browserFixture({route:'guide'});
  const {Golf,SwingLessons,SwingGraphics,SwingPhotos}=b.globals;
  assert.equal(Golf.clubs.length,13);
  assert.equal(Golf.scenes.length,12);
  assert.equal(SwingLessons.swingPhases.length,5);
  const assets=new Set();
  for(const scene of Golf.scenes)for(const club of Golf.clubs){
    const compatible=scene.options.includes(club.id);
    const stance=SwingGraphics.stanceFor(club,scene,compatible);
    const lesson=SwingLessons.forShot(club,scene.id,compatible);
    assert.ok(stance.ball>=0&&stance.ball<=1,scene.id+'/'+club.id);
    assert.equal(lesson.phases.length,5);
    for(const left of [false,true]){
      assert.match(SwingGraphics.feet(stance,left),/Pie delantero|Apoyo en los pies|apoyo/i);
      lesson.phases.forEach((item,phase)=>{
        assert.match(item[3].id,/^[\w-]{11}$/);
        const example=SwingPhotos.choose({club,scene,stance,lesson,left},phase);
        assert.ok(example.film.includes('.mp4'));
        assets.add(example.film);
      });
    }
  }
  for(const asset of assets)await access(new URL(asset,dist));
  assert.match(b.rendered(),/Análisis del swing/);
  assert.match(b.rendered(),/Compara tu swing/);
  assert.equal((b.rendered().match(/data-action="phase"/g)??[]).length,5);
  const select=(club,scene)=>b.submit('guide-form',{club,scene,distance:''});
  select('sw','bunker');
  assert.match(b.rendered(),/Salida de arena blanda|Salida de arena cercana/);
  assert.match(b.rendered(),/swing-film-sand\.mp4/);
  select('i8','fairbunker');
  b.click('phase','3');
  assert.match(b.element('phase-content').innerHTML,/Bola antes que arena|bola antes de la arena/i);
  select('i7','up');
  assert.match(b.rendered(),/pie trasero|pie inferior/i);
  select('i7','down');
  assert.match(b.rendered(),/pie delantero|pie inferior/i);
  select('putter','green');
  assert.match(b.rendered(),/swing-film-putt\.mp4/);
});

test('Stance y setup: un diagrama por consulta, terreno diferenciado y club compatible',()=>{
  const b=browserFixture({route:'guide'});
  const {Golf,SwingGraphics,SwingPhotos,SwingLessons}=b.globals;
  const setupDiagrams=new Set();
  for(const scene of Golf.scenes){
    const club=Golf.clubs.find(c=>c.id===scene.options[0]);
    const stance=SwingGraphics.stanceFor(club,scene,true);
    const lesson=SwingLessons.forShot(club,scene.id,true);
    const diagram=SwingGraphics.contact(scene,club,stance,false);
    setupDiagrams.add(diagram.replace(/aria-label="[^"]+"/g,''));
    b.submit('guide-form',{club:club.id,scene:scene.id,distance:''});
    const markup=b.rendered();
    assert.match(markup,new RegExp('class="stance-art" data-scene="'+scene.id+'"'));
    assert.equal((markup.match(/class="stance-art"/g)??[]).length,1,scene.id);
    assert.doesNotMatch(markup,/<(img|video)[^>]*(swing-.*-1\.jpg|poster=)/,scene.id);
    assert.match(markup,/Ver postura y apoyo/);
    assert.match(markup,/Cómo colocarte/);
    b.click('stance-view','feet');
    const feet=b.element('stance-view').innerHTML;
    assert.match(feet,/Pie delantero/);
    assert.equal((feet.match(/class="stance-art"/g)??[]).length,1);
    assert.notEqual(feet,diagram);
    const sample=SwingPhotos.choose({club,scene,lesson,stance,left:false},0);
    assert.equal(sample.picture,'');
    assert.doesNotMatch(sample.stage,/<img|poster=/);
    if(['rough','fringe','above','below','up','down','fairbunker','tree'].includes(scene.id)){
      assert.match(sample.example,/Ejemplo general/);
      assert.equal(SwingPhotos.choose({club,scene,lesson,stance,left:false},3).picture,'');
    }
  }
  assert.equal(setupDiagrams.size,12,'Los dibujos deben distinguir cada escenario aunque se omita el texto alternativo');
  assert.match(b.rendered(),/Putter <span>· Green/);

  b.submit('guide-form',{club:'driver',scene:'bunker',distance:''});
  assert.match(b.rendered(),/Sand wedge <span>· Búnker cercano/);
  assert.match(b.rendered(),/Arena primero/);
  assert.match(b.rendered(),/entra un poco detrás de la bola/);
  assert.doesNotMatch(b.rendered(),/Driver <span>· Búnker cercano/);
  b.globals.document.activeElement={id:'guide-club'};
  b.submit('guide-form',{club:'driver',scene:'bunker',distance:''});
  assert.match(b.rendered(),/Driver <span>· Salida/);
  assert.match(b.rendered(),/arco nivelado o ligeramente ascendente/);
  assert.doesNotMatch(b.rendered(),/Arena primero/);
  b.globals.document.activeElement=null;
  b.submit('guide-form',{club:'i7',scene:'fairbunker',distance:''});
  assert.match(b.rendered(),/Hierro 7 <span>· Búnker de fairway/);
  assert.match(b.rendered(),/busca bola primero/);
  assert.doesNotMatch(b.rendered(),/Arena primero/);
  b.submit('guide-form',{club:'m3',scene:'fairway',distance:''});
  b.click('phase','3');
  assert.doesNotMatch(b.element('phase-content').innerHTML,/<img /);
  assert.match(b.rendered(),/Ejemplo general · Swing con hierro en terreno plano/);
});

test('Postura en pendientes: posición de la bola, apoyo e ilustración coherentes',()=>{
  const {Golf,SwingGraphics,SwingLessons}=browserFixture().globals;
  const club=Golf.clubs.find(c=>c.id==='i8');
  for(const [id,expectedSide,word] of [['up','rear','trasero'],['down','front','delantero']]){
    const scene=Golf.scenes.find(s=>s.id===id);
    const stance=SwingGraphics.stanceFor(club,scene,true);
    assert.equal(stance.support.side,expectedSide);
    assert.match(stance.support.note,new RegExp('pie '+word));
    const right=SwingGraphics.contact(scene,club,stance,false);
    const left=SwingGraphics.contact(scene,club,stance,true);
    const ballX=drawing=>Number(drawing.match(/<circle cx="(\d+)" cy="\d+" r="6"/)[1]);
    assert.equal(ballX(left)+ballX(right),560);
    assert.ok(id==='up'?ballX(right)<280:ballX(right)>280);
  }
  for(const [id,label,sign] of [['above','más alto',-1],['below','más bajo',1]]){
    const scene=Golf.scenes.find(s=>s.id===id);
    const stance=SwingGraphics.stanceFor(club,scene,true);
    const diagram=SwingGraphics.contact(scene,club,stance,false);
    const [,yStart,yEnd]=diagram.match(/<path d="M20 (\d+)L540 (\d+)"/).map(Number);
    const [,ballY]=diagram.match(/<circle cx="381" cy="(\d+)" r="10"/).map(Number);
    assert.match(diagram,new RegExp(label));
    assert.equal(Math.sign(yEnd-yStart),sign);
    const groundAtBall=yStart+(yEnd-yStart)*361/520;
    assert.ok(Math.abs(groundAtBall-(ballY+10))<=1,'La bola debe apoyarse en el plano transversal: '+id);
  }
  const rough=Golf.scenes.find(s=>s.id==='rough');
  const roughLesson=SwingLessons.forShot(club,rough.id,true);
  assert.match(roughLesson.setup.terrain,/Césped alto/);
  assert.match(roughLesson.setup.contact,/bola hundida/);
  const bunker=Golf.scenes.find(s=>s.id==='bunker');
  const sw=Golf.clubs.find(c=>c.id==='sw');
  assert.equal(SwingGraphics.stanceFor(sw,bunker,true).support.side,'front');
  assert.match(SwingLessons.forShot(sw,bunker.id,true).phases[3][1],/arena un poco detrás/);
});

test('Video guía: cinco saltos de reproducción y límite de un capítulo',async()=>{
  const b=browserFixture({route:'guide',enableVideo:true});
  const player=b.element('guide-film');
  const phases=['Preparación','Subida','Bajada','Impacto','Terminación'];
  const subtitles=await b.blobs.get(player.tracks.at(-1).src).text();
  for(const [index,name] of phases.entries()){
    assert.match(subtitles,new RegExp(name));
    b.click('phase',String(index));
    assert.equal(player.currentTime,index*5);
    assert.equal(player.paused,false);
    assert.equal(player.dataset.lastChapter,String(index));
    assert.match(b.element('film-chapter').textContent,new RegExp(name));
    player.currentTime=(index+1)*5;
    player.events.get('timeupdate')();
    assert.equal(player.paused,true);
    assert.ok(player.currentTime<(index+1)*5);
  }
  b.click('guide-film-play');
  assert.equal(player.dataset.lastChapter,'');
  assert.equal(player.paused,false);
});

test('Comparador: puntos corporales sintéticos, falta de imagen y apoyo del driver',()=>{
  const {SwingMetrics,SwingStudio}=browserFixture().globals;
  const phases=SwingStudio.markup();
  for(const text of ['Grabar swing','Cargar video','Marcar fase','Analizar postura','Ver líneas del cuerpo'])assert.ok(phases.includes(text));
  assert.equal((phases.match(/data-studio-phase=/g)??[]).length,5);
  assert.equal(SwingMetrics.assess({phase:0,poses:[],angle:'face'}),null);
  assert.equal(SwingMetrics.assess({phase:0,poses:[{points:null}],angle:'face'}).label,'Postura no detectable');
  const points=Array(33).fill(null);
  for(const [index,x,y] of [[11,.32,.25],[12,.68,.25],[27,.40,.80],[28,.60,.80]])points[index]={x,y,visibility:.99};
  const setup=SwingMetrics.assess({phase:0,poses:[{points,aspect:1.5}],angle:'face',direction:'right',reference:'driver'});
  assert.equal(setup.label,'Anchura de la base');
  assert.match(setup.practice,/base algo más amplia/);
  assert.equal(SwingMetrics.point([{x:.2,y:.3,visibility:.1}],0),null);
});

test('Comparador: carga local, marca de fases, navegación y sustitución del video',()=>{
  const {SwingStudio}=browserFixture().globals;
  const marks=Array.from({length:5},()=>({setAttribute(){},querySelector(){return this.caption??={};}}));
  const members=new Map(), events=new Map();
  const part=name=>{
    if(!members.has(name))members.set(name,{dataset:{},addEventListener(){},toggleAttribute(){},replaceChildren(){},click(){this.clicked=true;},
      querySelector:part, pause(){this.paused=true;}});
    return members.get(name);
  };
  const player=part('video');
  Object.assign(player,{duration:25,currentTime:0});
  let phase=0;
  const reference=i=>({stage:'<figure>Referencia '+i+'</figure>',family:'driver',left:false});
  const studio=SwingStudio.create({phase:()=>phase,selectPhase:i=>{phase=i;studio.syncPhase();},reference});
  const section={querySelector:part,querySelectorAll:()=>marks,
    addEventListener:(type,handler)=>events.set(type,handler)};
  const click=dataset=>events.get('click')({target:{closest:()=>({dataset})}});
  const load=filename=>events.get('change')({target:{id:'swing-file',files:[{name:filename,size:150,type:'video/mp4'}]}});
  studio.mount(section);
  assert.equal(part('.studio-body').hidden,true);
  click({studio:'upload'});
  assert.equal(part('#swing-file').clicked,true);
  load('swing-prueba.mp4');
  assert.equal(part('.studio-body').hidden,false);
  assert.match(player.src,/^blob:judge:/);
  assert.equal(part('.studio-filename').textContent,'swing-prueba.mp4');
  player.currentTime=2;
  click({studio:'mark'});
  assert.match(marks[0].caption.textContent,/^2,00 s/);
  assert.equal(part('[data-studio="analyze"]').disabled,false);
  click({studioPhase:'3'});
  player.currentTime=1;
  click({studio:'mark'});
  assert.match(part('.studio-status').textContent,/Revisa el orden/);
  player.currentTime=11;
  click({studio:'mark'});
  assert.match(marks[3].caption.textContent,/^11,00 s/);
  click({studioPhase:'0'});
  assert.equal(player.currentTime,2);
  assert.match(part('.studio-reference').innerHTML,/Referencia 0/);
  click({studioPhase:'3'});
  assert.equal(player.currentTime,11);
  assert.match(part('.studio-reference').innerHTML,/Referencia 3/);
  load('nuevo.mp4');
  assert.ok(marks.every(button=>button.caption.textContent==='Sin marcar'));
  assert.equal(part('[data-studio="analyze"]').disabled,true);
});

test('Worker: respaldo Drive simulado, confirmación de duplicado, permisos y archivo de video',async()=>{
  execFileSync(process.execPath,['scripts/build-worker.mjs'],{cwd:fileURLToPath(root),stdio:'pipe'});
  const { default:worker }=await import(new URL('server/index.js',dist));
  const running=browserFixture();
  const {Golf,Green79Database}=running.globals;
  const state={
    rounds:[],courses:[],differentials:[],
    prefs:{unit:'m',hand:'right',bag:{i7:124}}
  };
  state.rounds.push(Golf.newRound('Campo de pruebas',9,'2026-12-05'));
  const copy=Green79Database.snapshot(state);
  const origin='https://green79.example';
  const success=structuredContent=>({status:'success',result:{structuredContent}});
  let record;
  let account='guillermo.giraldofac@gmail.com';
  const binding={async invoke(_id,action,args){
    if(action==='get_profile')return success({email:account});
    if(action==='get_spreadsheet_metadata')return success({sheets:record?[{properties:record.properties}]:[]});
    if(action==='batch_update_spreadsheet'){
      const properties=args.requests[0].addSheet.properties;
      if(record?.properties.title===properties.title)return {status:'tool_error'};
      record={properties,values:args.requests[1].updateCells.rows.slice(6).map(row=>[row.values[0].userEnteredValue.stringValue])};
      return success({});
    }
    if(action==='get_spreadsheet_range')return success({values:record.values});
    throw new Error(action);
  }};
  const request=(action,payload={},headers={})=>worker.fetch(
    new Request(origin+'/api/drive/'+action,{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'test-user',...headers},body:JSON.stringify(payload)}),
    {},{props:{CONNECTORS:binding}}
  );
  assert.equal((await request('latest')).status,404);
  assert.equal((await request('save',{bad:true})).status,400);
  assert.equal((await (await request('save',copy)).json()).status,'success');
  assert.equal((await (await request('save',copy)).json()).duplicate,true);
  assert.deepEqual((await (await request('latest')).json()).copy.data,asJSON(copy.data));
  assert.equal((await request('status',{}, {origin:'https://another.example'})).status,403);
  assert.equal((await request('status',{}, {'oai-authenticated-user-id':''})).status,401);
  account='test@example.com';
  assert.equal((await (await request('status')).json()).status,'wrong_account');
  const mediaUrl=origin+'/assets/swing-film-driver.mp4';
  const first=await worker.fetch(new Request(mediaUrl,{headers:{range:'bytes=0-11'}}));
  assert.equal(first.status,206);
  assert.equal(first.headers.get('content-type'),'video/mp4');
  assert.equal((await first.arrayBuffer()).byteLength,12);
  assert.equal((await worker.fetch(new Request(mediaUrl,{headers:{range:'bytes=99999999-'}}))).status,416);
});

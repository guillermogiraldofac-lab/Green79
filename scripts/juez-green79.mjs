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
const fixtureProfile={id:'a'.repeat(32),username:'jugador',name:'Jugador de prueba',archive:true,salt:'b'.repeat(32),hash:'c'.repeat(64)};

function browserFixture({route='card',stored=new Map(),enableVideo=false,guest=false,install=false,googleClientId='',gateway=null,nativeHost=null}={}){
  const handlers=new Map(), blobs=new Map(), downloads=[], elements=new Map();
  stored.set('green79-profiles-v1',JSON.stringify([fixtureProfile]));
  const window={scrollTo(){},Green79Host:nativeHost};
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
    documentElement:{classList:{add(){},remove(){}}},
    addEventListener(type,handler){handlers.set(type,handler);},
    getElementById(id){
      if(id==='green79-local')return guest?{content:'guest'}:null;
      if(id==='green79-google-client')return googleClientId?{content:googleClientId}:null;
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
    window, location:{hash:'#'+route,search:install?'?instalar=1':'',protocol:'https:',hostname:'green79.example'},
    navigator:{}, document:doc, Blob, File, Response, TextEncoder, URL:BlobURL, URLSearchParams, HTMLFormElement:Form,
    ...gateway,
    FormData:class {
      constructor(form){this.entries=form.entries;}
      get(key){return this.entries[key]??null;}
    },
    crypto, structuredClone, setTimeout(){}, clearTimeout(){},
    localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},
    sessionStorage:{getItem:key=>key==='green79-profiles-v1:session'?fixtureProfile.id:null}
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

function voiceScore(browser,transcript){
  browser.click('voice',null,{kind:'score'});
  browser.submit('voice-form',{transcript},{kind:'score'});
  return ()=>browser.submit('voice-form',{transcript},{kind:'score'});
}
function voiceShot(browser,transcript){
  browser.click('voice',null,{kind:'shot'});
  browser.submit('voice-form',{transcript},{kind:'shot'});
  const html=browser.element('dialog').innerHTML;
  const match=html.match(/<form id="shot-form" data-id="([^"]*)" data-hole="(\d+)">/);
  if(!match)return null;
  const fields={notes:''};
  for(const name of ['club','lie','swing','result','contact','sequence']){
    const pattern=new RegExp(`<select name="${name}"[^>]*>([\\s\\S]*?)</select>`);
    const options=html.match(pattern)?.[1]??'';
    fields[name]=options.match(/<option value="([^"]*)" selected>/)?.[1]??options.match(/<option value="([^"]*)"/)?.[1]??'';
  }
  for(const name of ['carry','total','remaining']){
    fields[name]=html.match(new RegExp(`<input[^>]*name="${name}"[^>]*value="([^"]*)"`))?.[1]??'';
  }
  return {fields,dataset:{id:match[1],hole:match[2]}};
}

test('Dictado: marcador y tanda de palos, putters repetidos y persistencia',()=>{
  const b=browserFixture();
  b.submit('round-form',{course:'Prueba de voz',date:'2026-12-07',size:'9'});
  const spoken='Hoyo cuatro, cinco golpes, dos putts. Palos: driver, hierro siete, pitch, putter, putter.';
  const apply=voiceScore(b,spoken);
  assert.match(b.element('voice-fields').innerHTML,/Revisa el hoyo 4/);
  assert.match(b.element('voice-fields').innerHTML,/<li>Driver<\/li><li>Hierro 7<\/li><li>Pitch \(PW\)<\/li><li>Putter<\/li><li>Putter<\/li>/);
  assert.equal(b.state().rounds[0].holes[3].shots.length,0);
  apply();
  voiceScore(b,spoken)();
  b.click('save-hole');
  const r=browserFixture({stored:b.stored}).state().rounds[0];
  assert.equal(r.current,5);
  assert.equal(r.holes[3].saved,true);
  assert.equal(r.holes[3].strokes,5);
  assert.equal(r.holes[3].putts,2);
  assert.deepEqual(r.holes[3].shots.map(s=>s.club),['driver','i7','pw','putter','putter']);
  assert.deepEqual(r.holes[3].shots.slice(-2).map(s=>[s.lie,s.swing]),[['green','putt'],['green','putt']]);
  assert.ok(r.holes.filter(h=>h.num!==4).every(h=>!h.shots.length));
});

test('Dictado: confirma el hoyo y el orden del golpe, infiere putter y respeta una ronda de 9',()=>{
  const b=browserFixture();
  b.submit('round-form',{course:'Prueba de golpe',date:'2026-12-07',size:'9'});
  voiceScore(b,'Hoyo dos, cuatro golpes, un putt')();
  const emptyOrder=voiceShot(b,'Hoyo siete, segundo golpe, hierro siete desde fairway, vuelo ciento treinta metros.');
  assert.equal(emptyOrder,null);
  assert.match(b.element('voice-fields').innerHTML,/Registra los golpes anteriores/);
  const tee=voiceShot(b,'Hoyo siete, primer golpe, driver desde el tee, vuelo doscientos metros.');
  assert.equal(tee.dataset.hole,'7');
  assert.deepEqual([tee.fields.club,tee.fields.lie,tee.fields.sequence,tee.fields.carry],['driver','tee','0','200']);
  assert.equal(b.state().rounds[0].current,2);
  b.submit('shot-form',tee.fields,tee.dataset);
  const approach=voiceShot(b,'Hoyo siete, segundo golpe, hierro siete desde fairway, vuelo ciento treinta metros.');
  assert.equal(approach.fields.sequence,'1');
  b.submit('shot-form',approach.fields,approach.dataset);
  const putt=voiceShot(b,'Hoyo siete, tercer golpe, putt de cinco metros, embocado.');
  assert.deepEqual([putt.fields.club,putt.fields.lie,putt.fields.swing,putt.fields.result,putt.fields.total],['putter','green','putt','holed','5']);
  b.submit('shot-form',putt.fields,putt.dataset);
  assert.equal(voiceShot(b,'Hoyo diez, primer golpe, driver'),null);
  assert.match(b.element('voice-fields').innerHTML,/fuera de esta ronda/);
  b.click('hole','8');
  b.submit('quick-shot-form',{club:'putter'});
  const r=browserFixture({stored:b.stored}).state().rounds[0];
  assert.equal(r.holes[1].shots.length,0);
  assert.deepEqual(r.holes[6].shots.map(s=>s.club),['driver','i7','putter']);
  assert.deepEqual([r.holes[7].shots[0].lie,r.holes[7].shots[0].swing],['green','putt']);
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
        const frame=SwingPhotos.illustration({club,scene,stance,lesson,left},phase,'test');
        assert.match(frame,/data-motion="(?:setup|up|down|strike|finish)"/);
        assert.ok(frame.includes(item[0]));
        if(!example.matches)assert.doesNotMatch(example.stage,/<video/);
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

test('Stance y setup: ilustraciones diferenciadas y un diagrama de contacto por consulta',async()=>{
  const b=browserFixture({route:'guide'});
  const {Golf,SwingGraphics,SwingPhotos,SwingLessons}=b.globals;
  const setupDiagrams=new Set();
  await access(new URL('./assets/swing-stance-terrain.jpg',dist));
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
    assert.match(markup,/Claves de la ilustración/);
    if(['bunker','up','down'].includes(scene.id)){
      assert.match(markup,new RegExp('data-frame="'+(scene.id==='bunker'?'sand':scene.id)+'"'));
      assert.match(markup,/Ver por dónde entra el palo/);
    }
    if(scene.id==='bunker')assert.match(markup,/Arena primero/);
    if(scene.id==='fairbunker')assert.match(markup,/Bola primero/);
    if(scene.id==='fringe')assert.match(markup,/Vuelo y rodada/);
    if(scene.id==='green')assert.match(markup,/Rodada de la bola/);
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
  assert.match(b.rendered(),/Sand wedge <span>· Búnker cercano/);
  const options=b.rendered().match(/<select name="club" id="guide-club">([\s\S]*?)<\/select>/)[1];
  assert.match(options,/value="sw"|value="w56"/);
  assert.doesNotMatch(options,/value="driver"/);
  b.submit('guide-form',{club:'driver',scene:'tee',distance:''});
  assert.match(b.rendered(),/Driver <span>· Salida/);
  assert.match(b.rendered(),/arco nivelado o ligeramente ascendente/);
  b.globals.document.activeElement=null;
  b.submit('guide-form',{club:'i7',scene:'fairbunker',distance:''});
  assert.match(b.rendered(),/Hierro 7 <span>· Búnker de fairway/);
  assert.match(b.rendered(),/busca bola primero/);
  assert.doesNotMatch(b.rendered(),/Arena primero/);
  b.submit('guide-form',{club:'m3',scene:'fairway',distance:''});
  b.click('phase','3');
  assert.doesNotMatch(b.element('phase-content').innerHTML,/<img /);
  assert.doesNotMatch(b.rendered(),/id="guide-film"/);
});

test('App pública sin ChatGPT: instalación y copia portable',async()=>{
  const guest=browserFixture({guest:true,install:true});
  assert.match(guest.rendered(),/data-action="install-app"/);
  assert.match(guest.element('dialog').innerHTML,/Android · Chrome/);
  assert.match(guest.element('dialog').innerHTML,/iPhone · Safari/);
  guest.click('backup-open');
  assert.doesNotMatch(guest.element('dialog').innerHTML,/backup-prepare|backup-read/);
  guest.click('backup-download');
  const exported=guest.downloads.at(-1);
  assert.match(exported.name,/^green79-base-de-datos-/);
  assert.ok(guest.globals.Green79Database.parse(JSON.parse(await exported.blob.text())));
});

test('App instalada: guarda una copia local e inicia el dictado desde la app',async()=>{
  const calls=[];
  const host={request(method,options){
    calls.push({method,options});
    return Promise.resolve(method==='speech'?{text:'Cinco golpes, dos putts'}:{saved:true});
  }};
  const b=browserFixture({nativeHost:host});
  b.submit('round-form',{course:'Campo sin internet',date:'2026-12-07',size:'9'});
  b.click('backup-open');
  assert.match(b.element('dialog').innerHTML,/Guardar copia como archivo/);
  assert.doesNotMatch(b.element('dialog').innerHTML,/backup-prepare|direct-connect/);
  b.click('backup-download');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls[0].method,'saveFile');
  const copy=b.globals.Green79Database.parse(JSON.parse(calls[0].options.text));
  assert.equal(copy.data.rounds[0].course,'Campo sin internet');
  assert.equal(b.downloads.length,0);

  b.click('voice',undefined,{kind:'score'});
  const button={}, submit={};
  Object.assign(b.element('dialog'),{querySelector(selector){
    if(selector==='[data-action="listen"]')return button;
    if(selector==='[type="submit"]')return submit;
    if(selector==='form')return {dataset:{kind:'score'}};
    return null;
  }});
  b.element('voice-text').value='';
  assert.match(b.element('dialog').innerHTML,/Escuchar/);
  b.click('listen');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls[1].method,'speech');
  assert.equal(b.element('voice-text').value,'Cinco golpes, dos putts');
  assert.equal(button.disabled,false);
});

for(const native of [false,true])test(`Drive directo: dos cuentas y copia recuperable (${native?'app instalada':'web'})`,async()=>{
  const scope='https://www.googleapis.com/auth/drive.file';
  const cloud=new Map();
  let account='amigo-uno';
  let denied=false;
  let expires=false;
  let accountMismatch=false;
  let silentRequests=0, restoreRequests=0;
  const google={accounts:{oauth2:{
    hasGrantedAllScopes(response,value){return response.scope===value;},
    initTokenClient(options){
      assert.equal(options.scope,scope);
      assert.equal(options.include_granted_scopes,false);
      return {requestAccessToken({prompt}){
        // Without a remembered account Google shows the account picker; with one, Green79 asks
        // silently (prompt '') for that same account.
        if(options.login_hint)assert.equal(prompt,'');
        else assert.equal(prompt,'select_account');
        silentRequests+=prompt===''?1:0;
        options.callback({access_token:account,scope:denied?'':scope,expires_in:3600});
      }};
    }
  }}};
  async function fetch(url,options){
    const selected=options.headers.Authorization.split(' ')[1];
    assert.equal(options.credentials,'omit');
    if(expires)return Response.json({}, {status:401});
    const {pathname,searchParams}=new URL(url);
    if(!cloud.has(selected))cloud.set(selected,{folder:'',copies:[]});
    const storage=cloud.get(selected);
    if(pathname.endsWith('/about'))return Response.json({user:{permissionId:selected,emailAddress:selected+'@example.com'}});
    if(pathname.startsWith('/upload/')){
      const [,metadata,data]=options.body.split(/--green79-[0-9a-f-]+(?:--)?/);
      const file=JSON.parse(metadata.trim().split('\r\n\r\n')[1]);
      assert.deepEqual(file.parents,[storage.folder]);
      assert.equal(file.appProperties.green79Backup,'v1');
      const entry={id:selected+'-bak-'+storage.copies.length,size:String(data.length),parents:file.parents,digest:file.appProperties.green79Digest,data:JSON.parse(data.trim().split('\r\n\r\n')[1])};
      storage.copies.unshift(entry);
      return Response.json({id:entry.id});
    }
    if(pathname.endsWith('/files')&&options.method==='POST'){
      const metadata=JSON.parse(options.body);
      assert.equal(metadata.name,'Green79');
      assert.deepEqual(metadata.parents,['root']);
      assert.equal(metadata.mimeType,'application/vnd.google-apps.folder');
      assert.equal(storage.folder,'','Reutiliza la carpeta existente');
      storage.folder=selected+'-green79';
      return Response.json({id:storage.folder});
    }
    const q=searchParams.get('q');
    if(q?.includes('application/vnd.google-apps.folder')){
      assert.match(q,/'root' in parents/);
      return Response.json({files:storage.folder?[{id:storage.folder}]:[]});
    }
    if(q){
      assert.ok(q.includes(storage.folder));
      const digest=q.match(/key='green79Digest' and value='([a-f0-9]+)'/)?.[1];
      return Response.json({files:digest?storage.copies.filter(entry=>entry.digest===digest):storage.copies});
    }
    assert.equal(searchParams.get('alt'),'media');
    const file=storage.copies.find(entry=>pathname.endsWith('/'+entry.id));
    assert.ok(file,'No se debe descargar una copia ajena');
    return Response.json(file.data);
  }
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  const open=async()=>{
    let connected;
    const nativeHost={driveAvailable:true,async request(method,data){
      switch(method){
        case 'driveAuthorize':
          if(denied)throw new Error('Green79 requiere tu autorización.');
          connected=account;
          return {expires_in:3600,selectedAccount:(accountMismatch?'otra-cuenta':account)+'@example.com'};
        case 'driveRequest': {
          assert.ok(connected);
          assert.equal(data.Authorization,undefined);
          const response=await fetch(data.url,{method:data.httpMethod,body:data.body,credentials:'omit',headers:{Authorization:'Bearer '+connected}});
          return {status:response.status,body:await response.text()};
        }
        case 'driveHash': {
          const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.text)));
          return {uuid:crypto.randomUUID(),digest:Buffer.from(bytes).toString('hex')};
        }
        case 'driveDisconnect': connected=null;return {disconnected:true};
        case 'driveRestore':
          // Silent renewal after a 401: same account, but this mock keeps answering 401.
          assert.equal(data.account,account+'@example.com');
          restoreRequests++;
          return {restored:true,expires_in:3600,selectedAccount:data.account};
        default: assert.fail('Acción nativa inesperada '+method);
      }
    }};
    const b=native?browserFixture({nativeHost}):browserFixture({guest:true,googleClientId:'123-test.apps.googleusercontent.com',gateway:{google,fetch}});
    b.click('backup-open');
    await flush();
    return b;
  };
  const trigger=async(b,name,expected)=>{
    b.click(name);
    // SHA-256 runs on the thread pool, so a fixed number of turns was flaky; wait up to 3 s.
    for(const until=Date.now()+3000;Date.now()<until;){
      await flush();
      if(expected.test(b.element('backup-status').innerHTML))return;
    }
    assert.match(b.element('backup-status').innerHTML,expected);
  };
  const first=await open();
  await trigger(first,'direct-connect',/carpeta Green79 está lista/);
  assert.match(first.element('direct-drive-controls').innerHTML,/amigo-uno@example.com/);
  const synced=first.element('direct-drive-controls').innerHTML;
  assert.match(synced,/id="drive-autosync" checked/);
  assert.match(synced,/data-action="direct-sync"/);
  assert.match(synced,/data-action="direct-sheet"[^>]*>Abrir hoja de cálculo/);
  assert.match(synced,/Compartir con tu entrenador/);
  assert.equal(first.stored.get(stateKey+':cuenta-google'),'amigo-uno@example.com','Solo se recuerda el correo de la cuenta');
  assert.ok(![...first.stored.values()].some(value=>String(value).includes(native?'tok':'amigo-uno"')),'No se guarda ningún token');
  const firstFolder=new URL(first.element('direct-drive-folder').href);
  assert.equal(firstFolder.pathname,'/drive/folders/amigo-uno-green79');
  assert.equal(firstFolder.searchParams.get('authuser'),'amigo-uno@example.com');
  first.submit('round-form',{course:'Ronda de prueba',date:'2026-12-07',size:'9'});
  first.click('backup-open');
  await trigger(first,'direct-save',/Copia guardada/);
  await trigger(first,'direct-save',/Esta copia ya está guardada/);
  assert.equal(cloud.get('amigo-uno').copies.length,1);

  account='amigo-dos';
  const second=await open();
  denied=true;
  await trigger(second,'direct-connect',/requiere tu autorización/);
  assert.equal(cloud.has('amigo-dos'),false);
  denied=false;
  if(native){
    accountMismatch=true;
    await trigger(second,'direct-connect',/cuenta diferente de la elegida/);
    assert.equal(cloud.get('amigo-dos').folder,'');
    assert.match(second.element('direct-drive-controls').innerHTML,/Conectar Google Drive/);
    accountMismatch=false;
  }
  await trigger(second,'direct-connect',/carpeta Green79 está lista/);
  await trigger(second,'direct-read',/Todavía no hay copias/);
  assert.equal(cloud.get('amigo-dos').copies.length,0);

  const restored=await open();
  account='amigo-uno';
  await trigger(restored,'direct-connect',/carpeta Green79 está lista/);
  await trigger(restored,'direct-read',/1 rondas/);
  restored.click('backup-restore');
  assert.equal(restored.state().rounds[0].course,'Ronda de prueba');
  expires=true;
  restored.click('backup-open');
  await trigger(restored,'direct-read',/La autorización de Google venció/);
  assert.equal(native?restoreRequests:silentRequests,1,'Antes de pedir reconexión intenta renovar el token en silencio');
  assert.match(restored.element('direct-drive-controls').innerHTML,/Conectar Google Drive/);
});

test('Guía: clases del terreno y enlaces directos en las cinco fases',()=>{
  const b=browserFixture({route:'guide'});
  for(const [scene,club,id] of [['fairbunker','i8','DYnQ1-pNnYk'],['tree','i5','-xnBjlH01wo'],['up','i7','kL2OFrkCxHw'],['down','pw','kL2OFrkCxHw']]){
    b.submit('guide-form',{club,scene,distance:''});
    assert.doesNotMatch(b.rendered(),/id="guide-film"|<iframe/);
    assert.match(b.rendered(),new RegExp(id));
    for(let phase=0;phase<5;phase++){
      b.click('phase',String(phase));
      const detail=b.element('phase-content').innerHTML;
      assert.match(detail,new RegExp('youtube[.]com/watch[?]v='+id));
      assert.match(detail,/gl=CO/);
      assert.doesNotMatch(detail,/<iframe/);
    }
  }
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
  const phases=['Preparación','Subida','Parte alta','Impacto','Terminación'];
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

test('Corto ilustrado: reproduce las cinco fases y permite pausar o saltar',()=>{
  let timer;
  const b=browserFixture({route:'guide'});
  b.globals.setTimeout=callback=>{timer=callback;return 1;};
  b.globals.clearTimeout=()=>{timer=null;};
  b.click('clip-toggle');
  assert.equal(b.element('clip-toggle').textContent,'Pausar');
  for(const name of ['Subida','Parte alta','Impacto','Terminación']){
    timer();
    assert.match(b.element('clip-position').textContent,new RegExp(name));
  }
  timer();
  assert.equal(b.element('clip-toggle').textContent,'Reproducir');
  assert.equal(timer,null);
  b.click('clip-toggle');
  assert.match(b.element('clip-position').textContent,/Preparación/);
  b.click('phase','3');
  assert.equal(timer,null);
  assert.match(b.element('clip-position').textContent,/Impacto/);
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

test('Worker: copias antiguas, aislamiento de dos Drives, permisos y archivo de video',async()=>{
  execFileSync(process.execPath,['scripts/build-worker.mjs'],{cwd:fileURLToPath(root),stdio:'pipe'});
  const {default:worker}=await import(new URL('server/index.js',dist));
  const {Golf,Green79Database}=browserFixture().globals;
  const roundCopy=course=>Green79Database.snapshot({
    rounds:[Golf.newRound(course,9,'2026-12-05')],courses:[],differentials:[],
    prefs:{unit:'m',hand:'right',bag:{i7:124}}
  });
  const ada=roundCopy('Prueba Ada');
  const bea=roundCopy('Prueba Bea');
  const legacy=roundCopy('Copia anterior de Ada');
  const origin='https://green79.example';
  const success=structuredContent=>({status:'success',result:{structuredContent}});
  const folderType='application/vnd.google-apps.folder';
  const sheetType='application/vnd.google-apps.spreadsheet';
  const files=new Map();
  const invocations=[];
  const failures=[];
  const makeFile=({id,owner,kind,parent,title,shared=false})=>{
    const path=kind===folderType?'drive.google.com/drive/folders/':'docs.google.com/spreadsheets/d/';
    const file={id,owner,mime_type:kind,title,parent_ids:[parent],shared,created_at:'2026-11-01T10:00:00Z',
      url:'https://'+path+id, tabs:new Map()};
    if(kind===sheetType)file.tabs.set('Inicio',{properties:{title:'Inicio',sheetId:0,index:0},values:[]});
    files.set(id,file);
    return file;
  };
  const adaRoot='root:ada';
  const beaRoot='root:bea';
  makeFile({id:'folder-ada',owner:'ada',kind:folderType,parent:adaRoot,title:'Green79'});
  const adaDatabase=makeFile({id:'sheet-ada',owner:'ada',kind:sheetType,parent:'folder-ada',title:'Green79 · Base de datos'});
  const legacyDigest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(legacy.data)));
  const legacyTab='Copia '+Buffer.from(legacyDigest).toString('hex').slice(0,24);
  adaDatabase.tabs.set(legacyTab,{properties:{title:legacyTab,sheetId:123,index:1},values:[[JSON.stringify(legacy)]]});
  makeFile({id:'isolated-test',owner:'ada',kind:sheetType,parent:'folder-ada',title:'Green79 · Prueba aislada de respaldo'});
  makeFile({id:'nested-folder-bea',owner:'bea',kind:folderType,parent:'parent-elsewhere',title:'Green79'});
  makeFile({id:'shared-folder',owner:'third',kind:folderType,parent:beaRoot,title:'Green79',shared:true});
  makeFile({id:'shared-sheet',owner:'third',kind:sheetType,parent:'folder-ada',title:'Green79 · Base de datos',shared:true});

  function connector(owner){
    return {async invoke(_id,action,args){
      invocations.push({owner,action,args:asJSON(args)});
      try{
        if(action==='get_profile')return success({id:'drive-user-'+owner,email:owner+'@example.test'});
        if(action==='search'){
          const query=args.special_filter_query_str??'';
          assert.equal(args.best_effort_fetch,false);
          assert.match(query,/'me' in owners/);
          assert.match(query,/trashed = false/);
          const kind=args.item_type==='folder'?folderType:sheetType;
          const parent=query.match(/'([^']+)' in parents/)?.[1];
          const matchParent=parent==='root'?'root:'+owner:parent;
          const title=args.item_type==='folder'?'Green79':'Green79 · Base de datos';
          assert.ok(query.includes("name = '"+title+"'"));
          assert.ok(query.includes("mimeType = '"+kind+"'"));
          return success({results:[...files.values()].filter(file=>
            file.owner===owner&&file.mime_type===kind&&file.title===title&&file.parent_ids.includes(matchParent)
          ).map(({tabs,...metadata})=>metadata)});
        }
        if(action==='create_folder'){
          assert.deepEqual(args,{name:'Green79',parent_folder:'root'});
          const file=makeFile({id:'folder-'+owner,owner,kind:folderType,parent:'root:'+owner,title:args.name});
          return success({folderId:file.id,url:file.url});
        }
        if(action==='create_file'){
          const parent=files.get(args.parent_folder_id);
          assert.equal(parent?.owner,owner);
          assert.equal(args.mime_type,sheetType);
          assert.equal(args.title,'Green79 · Base de datos');
          const file=makeFile({id:'sheet-'+owner,owner,kind:sheetType,parent:parent.id,title:args.title});
          return success({fileId:file.id,url:file.url});
        }
        if(action==='get_file_metadata'){
          const file=files.get(args.fileId);
          if(!file)return {status:'tool_error'};
          assert.equal(file.owner,owner);
          const {tabs,...metadata}=file;
          return success(metadata);
        }

        const file=files.get(args.spreadsheet_id);
        assert.equal(file?.owner,owner);
        if(action==='get_spreadsheet_metadata')return success({sheets:[...file.tabs.values()].map(({properties})=>({properties}))});
        if(action==='get_spreadsheet_range'){
          const tab=file.tabs.get(args.sheet_name.replace(/^'|'$/g,''));
          if(!tab)return {status:'tool_error'};
          return success({values:tab.values});
        }
        if(action==='batch_update_spreadsheet'){
          const move=args.requests.find(entry=>entry.updateSheetProperties)?.updateSheetProperties;
          if(move){
            const target=[...file.tabs.values()].find(entry=>entry.properties.sheetId===move.properties.sheetId);
            assert.ok(target);
            assert.equal(move.fields,'index');
            const index=move.properties.index;
            for(const entry of file.tabs.values()){
              if(entry.properties.index>=index&&entry.properties.index<target.properties.index)entry.properties.index++;
            }
            target.properties.index=index;
            return success({});
          }
          const properties=args.requests.find(entry=>entry.addSheet).addSheet.properties;
          if(file.tabs.has(properties.title))return {status:'tool_error'};
          for(const entry of file.tabs.values())if(entry.properties.index>=properties.index)entry.properties.index++;
          const rows=args.requests.find(entry=>entry.updateCells).updateCells.rows;
          const values=rows.slice(6).map(row=>[row.values[0].userEnteredValue.stringValue]);
          file.tabs.set(properties.title,{properties,values});
          return success({});
        }
        throw new Error('Acción inesperada: '+action);
      }catch(error){
        failures.push(error);
        throw error;
      }
    }};
  }
  const request=(owner,action,payload={},headers={})=>worker.fetch(
    new Request(origin+'/api/drive/'+action,{
      method:'POST',
      headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'chat-session-'+owner,...headers},
      body:JSON.stringify(payload)
    }),
    {},{props:{CONNECTORS:connector(owner)}}
  );
  const mutate=entry=>['create_folder','create_file','batch_update_spreadsheet'].includes(entry.action);
  const adaLegacy=await (await request('ada','latest')).json();
  assert.deepEqual(adaLegacy.copy?.data,asJSON(legacy.data));
  const empty=await request('bea','latest',{folderId:'folder-ada',spreadsheet_id:'sheet-ada',driveEmail:'ada@example.test'});
  assert.equal(empty.status,404);
  assert.equal((await empty.json()).status,'empty');
  await request('bea','status',{spreadsheet_id:'sheet-ada'});
  assert.equal((await request('bea','save',{bad:true})).status,400);
  assert.equal(invocations.filter(mutate).length,0,'Las lecturas y los respaldos inválidos no deben crear recursos');
  assert.equal(files.has('folder-bea'),false);

  const [savedAda,savedBea]=await Promise.all([
    request('ada','save',ada).then(response=>response.json()),
    request('bea','save',{...bea,folderId:'folder-ada',spreadsheet_id:'sheet-ada',driveEmail:'ada@example.test'}).then(response=>response.json())
  ]);
  assert.equal(savedAda.status,'success');
  assert.equal(savedBea.status,'success');
  assert.equal(files.get('folder-bea')?.owner,'bea');
  assert.deepEqual(files.get('sheet-bea')?.parent_ids,['folder-bea']);
  assert.deepEqual(invocations.filter(e=>e.action==='create_file').map(e=>e.owner),['bea']);
  assert.deepEqual(invocations.filter(e=>e.action==='create_folder').map(e=>e.owner),['bea']);
  assert.equal((await (await request('ada','save',ada)).json()).duplicate,true);
  assert.equal((await (await request('bea','save',bea)).json()).duplicate,true);

  const restoredAda=(await (await request('ada','latest',{spreadsheet_id:'sheet-bea'})).json()).copy;
  const restoredBea=(await (await request('bea','latest',{folder_id:'folder-ada',spreadsheet_id:'sheet-ada'})).json()).copy;
  assert.deepEqual(restoredAda?.data,asJSON(ada.data));
  assert.deepEqual(restoredBea?.data,asJSON(bea.data));
  assert.equal(adaDatabase.tabs.has(legacyTab),true);
  assert.equal(files.get('isolated-test').tabs.size,1);
  assert.equal(files.get('shared-sheet').tabs.size,1);

  const savedOld=(await (await request('ada','save',legacy)).json());
  assert.equal(savedOld.duplicate,true);
  assert.deepEqual((await (await request('ada','latest')).json()).copy?.data,asJSON(legacy.data));

  const caraStatus=(await (await request('cara','status')).json());
  assert.equal(caraStatus.folderUrl,null);
  assert.equal(files.has('folder-cara'),false);
  const caraPrepared=(await (await request('cara','prepare')).json());
  assert.equal(caraPrepared.status,'success');
  assert.match(caraPrepared.folderUrl,/folder-cara$/);
  assert.deepEqual(files.get('sheet-cara')?.parent_ids,['folder-cara']);
  assert.equal((await request('cara','latest')).status,404);
  assert.equal(files.get('sheet-cara').tabs.size,1);

  assert.equal((await request('ada','status',{}, {origin:'https://another.example'})).status,403);
  assert.equal((await request('ada','status',{}, {'oai-authenticated-user-id':''})).status,401);
  assert.deepEqual(failures,[]);

  const mediaUrl=origin+'/assets/swing-film-driver.mp4';
  const first=await worker.fetch(new Request(mediaUrl,{headers:{range:'bytes=0-11'}}));
  assert.equal(first.status,206);
  assert.equal(first.headers.get('content-type'),'video/mp4');
  assert.equal((await first.arrayBuffer()).byteLength,12);
  assert.equal((await worker.fetch(new Request(mediaUrl,{headers:{range:'bytes=99999999-'}}))).status,416);
});

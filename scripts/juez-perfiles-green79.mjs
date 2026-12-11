import assert from 'node:assert/strict';
import { pbkdf2Sync, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';

const dist=new URL('../dist/',import.meta.url);
const html=await readFile(new URL('index.html',dist),'utf8');
const scripts=await Promise.all([...html.matchAll(/<script defer src="\.\/([^"?]+)/g)]
  .map(async ([,name])=>[name,await readFile(new URL(name,dist),'utf8')]));
const profilesKey='green79-profiles-v1';
const stateKey='green79-personal-v1';
const legacyKey='green85-personal-v1';
const samplePassword='Bola de prueba 79!';
const store=map=>({getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)});

async function eventually(check){
  const until=Date.now()+3000;
  for(;;){
    try{return check();}
    catch(error){if(Date.now()>=until)throw error;}
    await wait(10);
  }
}

function device({stored=new Map(),session=new Map(),host=null,scope='',cryptography=webcrypto}={}){
  const downloads=[], handlers=new Map(), elements=new Map(), blobs=new Map();
  let locked=false, reloaded=false;
  const node=()=>({innerHTML:'',textContent:'',dataset:{},open:false,
    classList:{toggle(){}}, setAttribute(){}, addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];},
    close(){this.open=false;}, showModal(){this.open=true;}, focus(){}, scrollIntoView(){}
  });
  const element=id=>{
    if(!elements.has(id))elements.set(id,node());
    return elements.get(id);
  };
  class Form {
    constructor(id,entries,dataset){this.id=id;this.entries=entries;this.dataset=dataset;}
    querySelector(){return element('submit-button');}
  }
  class BlobURL extends URL {
    static createObjectURL(blob){const id='blob:judge:'+blobs.size;blobs.set(id,blob);return id;}
    static revokeObjectURL(id){blobs.delete(id);}
  }
  const document={
    activeElement:null,
    documentElement:{classList:{add(){locked=true;},remove(){locked=false;}}},
    addEventListener(type,handler){handlers.set(type,handler);},
    getElementById(id){
      if(id==='green79-local')return {content:'guest'};
      if(id==='green79-player')return scope?{content:scope}:null;
      if(['green79-google-client','round-form','guide-film','swing-studio'].includes(id))return null;
      return element(id);
    },
    createElement(tag){
      const created=node();
      if(tag==='a')created.click=()=>downloads.push(blobs.get(created.href));
      return created;
    }
  };
  const globals=createContext({document,window:{Green79Host:host,scrollTo(){}},navigator:{},
    location:{hash:'#card',search:'',protocol:'https:',hostname:'green79.example',reload(){reloaded=true;}},
    crypto:cryptography,File,Blob,Response,TextEncoder,URL:BlobURL,URLSearchParams,HTMLFormElement:Form,
    FormData:class{constructor(form){this.entries=form.entries;}get(key){return this.entries[key]??null;}},
    structuredClone,setTimeout(){},clearTimeout(){},localStorage:store(stored),sessionStorage:store(session)
  });
  for(const [name,script] of scripts)runInContext(script,globals,{filename:name});
  const emit=(type,target)=>handlers.get(type)({target,preventDefault(){}});
  const click=(action,extra={})=>emit('click',{closest:()=>({dataset:{action,...extra}})});
  const submit=(id,fields,data={})=>emit('submit',new Form(id,fields,data));
  const rendered=()=>element('main').innerHTML;
  const register=(username,name,password=samplePassword,confirmation=password)=>submit('profile-access',{username,name,password,confirmation},{mode:'register'});
  const login=(username,password=samplePassword)=>submit('profile-access',{username,password},{mode:'login'});
  return {click,downloads,element,globals,login,register,rendered,stored,submit,session,locked:()=>locked,reloaded:()=>reloaded};
}

test('Perfiles: usuario normalizado, sal individual, contraseña, sesión, nombre y ámbito',async()=>{
  const b=device();
  const profiles=b.globals.Green79Profiles.create('judge');
  assert.equal(profiles.hasProfiles(),false);
  await assert.rejects(profiles.register({username:'¿',name:'Nombre',password:samplePassword}));
  await assert.rejects(profiles.register({username:'juez',name:'Nombre',password:'1234567'}));
  const a=await profiles.register({username:' Jugador.Uno ',name:'Jugador uno',password:samplePassword});
  assert.equal(a.username,'jugador.uno');
  assert.equal(a.archive,true);
  assert.deepEqual(Object.keys(a).sort(),['archive','id','name','username']);
  await assert.rejects(profiles.register({username:'JUGADOR.UNO',name:'Nombre alterno',password:samplePassword}),/ya existe/);
  const bProfile=await profiles.register({username:'jugador.dos',name:'Jugador dos',password:samplePassword});
  assert.equal(bProfile.archive,false);
  const rows=JSON.parse(b.stored.get(profilesKey+':judge'));
  assert.notEqual(rows[0].salt,rows[1].salt);
  assert.notEqual(rows[0].hash,rows[1].hash);
  for(const row of rows){
    assert.equal(row.hash,pbkdf2Sync(samplePassword,Buffer.from(row.salt,'hex'),600000,32,'sha256').toString('hex'));
  }
  assert.ok(![...b.stored.values(),...b.session.values()].some(value=>value.includes(samplePassword)));
  await assert.rejects(async()=>profiles.rename(a.id,'Nombre ajeno'),/iniciar sesión/);
  assert.equal((await profiles.rename(bProfile.id,'Nombre actualizado')).name,'Nombre actualizado');
  assert.equal(b.globals.Green79Profiles.create('judge').active().id,bProfile.id);
  assert.equal(b.globals.Green79Profiles.create('otro').active(),null);
  profiles.logout();
  assert.equal(b.globals.Green79Profiles.create('judge').active(),null);
  await assert.rejects(profiles.login(a.username,'contraseña incorrecta'),/no coinciden/);
  assert.equal(profiles.active(),null);
  assert.equal((await profiles.login('JUGADOR.UNO',samplePassword)).id,a.id);
});

test('Perfiles: conserva ronda previa para el primer perfil, aísla dictado, bolsa y exportación',async()=>{
  const start=device();
  const legacyRound={id:'ronda-preexistente',course:'Campo de la ronda previa',date:'2026-12-05',size:9,current:1,complete:false,
    holes:Array.from({length:9},(_,index)=>start.globals.Golf.blankHole(index+1))};
  const legacy={schema:1,active:legacyRound.id,selected:legacyRound.id,rounds:[legacyRound],
    courses:[],differentials:[],prefs:{unit:'m',hand:'right',bag:{}}};
  start.stored.set(legacyKey,JSON.stringify(legacy));
  const a=device({stored:start.stored});
  assert.equal(a.locked(),true);
  assert.match(a.rendered(),/Crea tu perfil/);
  assert.doesNotMatch(a.rendered(),/Campo de la ronda previa/);
  a.submit('round-form',{course:'Cambio bloqueado',date:'2026-12-09',size:'9'});
  assert.equal(a.stored.size,1);
  a.register('titular','Titular',samplePassword,'distinta');
  assert.match(a.element('profile-access-status').textContent,/no coinciden/);
  assert.equal(a.stored.has(profilesKey),false);
  a.register('titular','Titular');
  await eventually(()=>assert.match(a.rendered(),/Campo de la ronda previa/));
  assert.equal(a.locked(),false);
  assert.match(a.rendered(),/title="Titular"/);
  a.click('backup-download');
  let copy=await a.downloads.at(-1).text();
  assert.match(copy,/Campo de la ronda previa/);
  assert.ok(!copy.includes(samplePassword));
  a.click('profile-logout');
  assert.equal(a.locked(),true);
  assert.equal(a.reloaded(),true);
  assert.doesNotMatch(a.rendered(),/Campo de la ronda previa/);
  const b=device({stored:a.stored,session:a.session});
  assert.match(b.rendered(),/Inicia sesión/);
  b.click('profile-register');
  b.register('visita','Visita');
  await eventually(()=>assert.match(b.rendered(),/title="Visita"/));
  assert.doesNotMatch(b.rendered(),/Campo de la ronda previa/);
  b.submit('round-form',{course:'Campo de la visita',date:'2026-12-09',size:'9'});
  b.click('voice',{kind:'score'});
  const dictated='Hoyo uno, cinco golpes, dos putts. Palos: driver, hierro siete, pitch, putter, putter.';
  b.submit('voice-form',{transcript:dictated},{kind:'score'});
  assert.match(b.element('voice-fields').innerHTML,/Revisa el hoyo 1/);
  b.submit('voice-form',{transcript:dictated},{kind:'score'});
  b.click('save-hole');
  b.submit('prefs-form',{unit:'yd',hand:'left'});
  b.submit('bag-form',{distance:'153'},{id:'i7'});
  const rows=JSON.parse(b.stored.get(profilesKey));
  const bState=JSON.parse(b.stored.get(stateKey+':perfil:'+rows[1].id));
  assert.equal(bState.prefs.unit,'yd');
  assert.equal(bState.prefs.hand,'left');
  assert.ok(Math.abs(bState.prefs.bag.i7-139.9032)<0.001);
  assert.deepEqual(bState.rounds[0].holes[0].shots.map(shot=>shot.club),['driver','i7','pw','putter','putter']);
  assert.equal(bState.rounds[0].holes[0].saved,true);
  assert.equal(b.stored.get(legacyKey),JSON.stringify(legacy));
  b.click('backup-download');
  copy=await b.downloads.at(-1).text();
  assert.match(copy,/Campo de la visita/);
  for(const omitted of ['Campo de la ronda previa',rows[1].id,rows[1].salt,rows[1].hash,samplePassword]){
    assert.ok(!copy.includes(omitted));
  }
  assert.match(device({stored:b.stored,session:b.session}).rendered(),/Campo de la visita/);
  assert.match(device({stored:b.stored}).rendered(),/Inicia sesión/);
  b.click('profile-logout');
  const resumed=device({stored:b.stored,session:b.session});
  resumed.login('TITULAR');
  await eventually(()=>assert.match(resumed.rendered(),/Campo de la ronda previa/));
  assert.doesNotMatch(resumed.rendered(),/Campo de la visita/);
  resumed.click('bag-edit',{value:'i7'});
  assert.match(resumed.element('dialog').innerHTML,/Distancia de vuelo \(m\)/);
  assert.doesNotMatch(resumed.element('dialog').innerHTML,/139[,.]9|153/);
});

test('Perfiles: la app instalada ofrece Drive al entrar y libera su sesión al salir',async()=>{
  const calls=[];
  let authorize;
  const host={driveAvailable:true,async request(method,payload){
    calls.push({method,payload});
    if(method==='driveAuthorize')return new Promise(resolve=>{authorize=resolve;});
    if(method==='driveDisconnect')return {disconnected:true};
    if(method==='driveRequest'){
      const url=new URL(payload.url);
      const value=url.pathname.endsWith('/about')?{user:{permissionId:'fixture-id',emailAddress:'juez@example.test'}}:
        {files:[{id:'judge_folder_001',name:'Green79'}]};
      return {status:200,body:JSON.stringify(value)};
    }
    throw new Error('La prueba recibió un método inesperado: '+method);
  }};
  const a=device({host});
  assert.equal(a.element('dialog').open,false);
  a.register('juez','Juez');
  await eventually(()=>assert.match(a.element('dialog').innerHTML,/Conecta tu Google Drive/));
  assert.match(a.element('dialog').innerHTML,/Conectar Google Drive/);
  assert.equal(calls.length,0);
  a.click('direct-connect');
  a.click('profile-logout');
  assert.equal(a.reloaded(),false);
  assert.ok(!calls.some(call=>call.method==='driveDisconnect'));
  authorize({expires_in:3600});
  await eventually(()=>assert.match(a.element('direct-drive-controls').innerHTML,/juez@example\.test/));
  assert.equal(calls.filter(call=>call.method==='driveAuthorize').length,1);
  a.click('profile-logout');
  await eventually(()=>assert.ok(calls.some(call=>call.method==='driveDisconnect')));
  const b=device({host,stored:a.stored,session:a.session});
  assert.match(b.rendered(),/Inicia sesión/);
  b.login('juez');
  await eventually(()=>assert.match(b.element('dialog').innerHTML,/Conecta tu Google Drive/));
  assert.doesNotMatch(b.element('dialog').innerHTML,/juez@example\.test/);
  assert.equal(calls.filter(call=>call.method==='driveAuthorize').length,1);
});

test('Perfiles: usa el puente local cuando falta el cifrado del navegador integrado',async()=>{
  const calls=[];
  const host={async request(method,payload){
    calls.push(method);
    assert.equal(method,'profileHash');
    const {password,salt}=payload;
    return {hash:pbkdf2Sync(password,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex')};
  }};
  const cryptography={getRandomValues:values=>webcrypto.getRandomValues(values)};
  const a=device({host,cryptography});
  a.register('juez-nativo','Juez nativo');
  await eventually(()=>assert.match(a.rendered(),/title="Juez nativo"/));
  assert.deepEqual(calls,['profileHash']);
  a.click('profile-logout');
  const b=device({stored:a.stored});
  b.login('juez-nativo');
  await eventually(()=>assert.match(b.rendered(),/title="Juez nativo"/));
  assert.deepEqual(calls,['profileHash']);
});

test('Perfiles: acepta correo, explica errores y recurre a Android si falla Web Crypto',async()=>{
  const password='Árbol-Green79!';
  const host={async request(method,{password,salt}){
    assert.equal(method,'profileHash');
    return {hash:pbkdf2Sync(password,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex')};
  }};
  const cryptography={
    getRandomValues:values=>webcrypto.getRandomValues(values),
    subtle:{async importKey(){throw new Error('Primitiva no disponible en la vista integrada');}}
  };
  const a=device({host,cryptography});
  assert.match(a.rendered(),/Usuario o correo/);
  a.register('', 'Jugador',password);
  await eventually(()=>assert.match(a.element('profile-access-status').textContent,/Escribe tu usuario o correo/));
  a.register(' Jugador.Golf@Example.test ', 'Jugador por correo',password);
  await eventually(()=>assert.match(a.rendered(),/title="Jugador por correo"/));
  a.click('profile-logout');
  const b=device({stored:a.stored});
  b.login('jugador.golf@example.test',password);
  await eventually(()=>assert.match(b.rendered(),/title="Jugador por correo"/));
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';

// Valida que las copias acepten compañeros de juego y recortes de video, y rechacen datos fuera de rango.
const dist=new URL('../dist/',import.meta.url);
const context=createContext({});
for(const name of ['golf.js','database.js'])runInContext(await readFile(new URL(name,dist),'utf8'),context,{filename:name});
const {Golf,Green79Database:db}=context;

function copyWith(roundPatch={},prefs={}){
  const round={...Golf.newRound('Campo de prueba',9,'2026-12-01'),...roundPatch};
  return {format:'green79-backup',version:1,exportedAt:'2026-12-01T10:00:00.000Z',
    data:{rounds:[round],courses:[],differentials:[],prefs:{unit:'m',hand:'right',bag:{},...prefs}}};
}

test('acepta una ronda con compañeros y golpes por hoyo',()=>{
  const players=[{id:'p1',name:'Andrés',hcp:12.4,scores:{'1':{strokes:5},'2':{strokes:4,putts:2}}},{id:'p2',name:'Camila',scores:{}}];
  const parsed=db.parse(copyWith({players}));
  assert.ok(parsed);
  assert.equal(parsed.data.rounds[0].players.length,2);
});

test('rechaza golpes fuera de rango o hoyos inexistentes',()=>{
  assert.equal(db.parse(copyWith({players:[{id:'p1',name:'X',scores:{'1':{strokes:0}}}]})),null);
  assert.equal(db.parse(copyWith({players:[{id:'p1',name:'X',scores:{'10':{strokes:4}}}]})),null);
  assert.equal(db.parse(copyWith({players:[{id:'p1',name:'',scores:{}}]})),null);
});

test('limita a siete compañeros por ronda',()=>{
  const players=Array.from({length:8},(_,i)=>({id:'p'+i,name:'J'+i,scores:{}}));
  assert.equal(db.parse(copyWith({players})),null);
});

test('conserva recortes válidos y descarta los inválidos',()=>{
  const parsed=db.parse(copyWith({},{clips:{TKId5GjBdho:{start:72,end:98},badid:{start:1},'aQhEE6DIfRw':{start:50,end:10}}}));
  assert.equal(JSON.stringify(parsed.data.prefs.clips),JSON.stringify({TKId5GjBdho:{start:72,end:98}}));
});

test('las rondas antiguas sin compañeros siguen siendo válidas',()=>{
  assert.ok(db.parse(copyWith()));
});

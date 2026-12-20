// Ficha técnica: toda cifra con fuente la cita, y la tabla de vuelo respeta TrackMan 2023.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
const dist=new URL('../dist/',import.meta.url);
const ctx=createContext({console,Math,JSON});
for(const f of ['swing-anim.js','shot-data.js','shot-spec.js'])runInContext(await readFile(new URL(f,dist),'utf8'),ctx);
const {ShotSpec,Green79ShotData:D,SwingAnim}=ctx;
const clubs=Object.keys(SwingAnim.clubs), scenes=Object.keys(SwingAnim.scenes);

test('Cada dato con fuente cita una referencia completa',()=>{
  for(const c of clubs)for(const s of scenes){
    const spec=ShotSpec.forShot(c,s);
    const ids=new Set(spec.sources.map(x=>x.id));
    const rows=[...spec.setup,...spec.phases.flatMap(p=>p.measures)];
    for(const r of rows){
      assert.ok(['modelo','convención','medición'].includes(r.basis),`${c}/${s}: origen desconocido`);
      if(r.basis!=='modelo'){assert.ok(r.src?.length,`${c}/${s}: «${r.label}» sin fuente`);r.src.forEach(id=>assert.ok(ids.has(id),`${c}/${s}: falta ${id}`));}
    }
    for(const x of spec.sources){assert.ok(x.apa.length>20);assert.ok(!x.url||/^https:\/\//.test(x.url));}
  }
});

test('Vuelo: una sola versión (TrackMan 2023) y valores publicados',()=>{
  const [pga,lpga]=D.flight.tours;
  assert.equal(pga.year,2023);assert.equal(lpga.year,2023);
  assert.deepEqual({...pga.clubs.driver},{clubSpeed:115,attack:-0.9,ballSpeed:171,smash:1.49,launch:10.4,spin:2545,height:35,land:39,carry:282});
  assert.deepEqual({...pga.clubs['7i']},{clubSpeed:92,attack:-3.9,ballSpeed:123,smash:1.34,launch:16.1,spin:7124,height:34,land:51,carry:176});
  assert.deepEqual({...lpga.clubs.driver},{clubSpeed:96,attack:2.8,ballSpeed:143,smash:1.49,launch:12.6,spin:2506,height:26,land:36,carry:223});
  assert.equal(lpga.clubs.pw.carry,111);
  assert.equal(ShotSpec.forShot('sw','bunker').flight.available,false);
  assert.equal(ShotSpec.forShot('putter','green').flight.available,false);
});

test('Cada golpe tiene cinco etapas con corrección y al menos un ejercicio',()=>{
  for(const c of clubs)for(const s of scenes){
    const spec=ShotSpec.forShot(c,s);
    assert.equal(spec.phases.length,5);
    spec.phases.forEach(p=>{assert.ok(p.idea&&p.check&&p.error&&p.fix);});
    assert.ok(spec.drills.length>=1);
  }
});

test('Cámara 360°: todas las vistas y ángulos libres producen una lámina válida',()=>{
  for(const v of [...Object.keys(SwingAnim.views),{az:45,el:20},{az:315,el:60},{az:720,el:200}]){
    const svg=SwingAnim.still('i7','fairway',3,v);
    assert.match(svg,/^<svg/);assert.doesNotMatch(svg,/NaN|Infinity/);
  }
});

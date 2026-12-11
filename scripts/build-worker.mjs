import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist');
const assets={};
const retiredAssets=new Set(['stance-front.jpg','stance-profile.jpg']);
for(const folder of ['', 'assets']){
  for(const entry of await fs.readdir(path.join(dist,folder),{withFileTypes:true})){
    if(!entry.isFile() || folder==='assets'&&retiredAssets.has(entry.name))continue;
    const local=path.join(folder,entry.name);
    assets['/'+local]=(await fs.readFile(path.join(dist,local))).toString('base64');
  }
}
const runtime=await fs.readFile(path.join(root,'worker/index.mjs'),'utf8');
const database=await fs.readFile(path.join(dist,'database.js'),'utf8');
const shared=process.argv.includes('--shared');
const build='const green79Shared='+shared+';\nconst webAssets='+JSON.stringify(assets)+';\n'+database+'\n'+runtime;
const target=path.join(dist,'server/index.js');
await fs.mkdir(path.dirname(target),{recursive:true});
await fs.mkdir(path.join(dist,'.openai'),{recursive:true});
await fs.writeFile(target,build);
await fs.copyFile(path.join(root,'.openai/hosting.json'),path.join(dist,'.openai/hosting.json'));
const tested=await import('data:text/javascript;base64,'+Buffer.from(build).toString('base64'));
const origin='https://green79.example/';
const preview=await tested.default.fetch(new Request(origin));
if(shared){
  const guest=await preview.text();
  assert.match(guest,/<meta id="green79-local" content="guest">/);
  assert.match(guest,/id="main"/);
  assert.doesNotMatch(guest,/green79-player|Iniciar sesión para jugar/);
  const googleEnv={GREEN79_GOOGLE_CLIENT_ID:'123456-test.apps.googleusercontent.com'};
  const configured=await tested.default.fetch(new Request(origin),googleEnv);
  assert.equal(configured.headers.get('Cross-Origin-Opener-Policy'),'same-origin-allow-popups');
  assert.match(await configured.text(),/<meta id="green79-google-client" content="123456-test.apps.googleusercontent.com">/);
  const invalid=await tested.default.fetch(new Request(origin),{GREEN79_GOOGLE_CLIENT_ID:'<img onerror=x>'});
  assert.doesNotMatch(await invalid.text(),/green79-google-client|onerror=x/);
  const offline=await tested.default.fetch(new Request(origin+'offline.html',{
    headers:{'oai-authenticated-user-id':'juez-A'}
  }),googleEnv);
  const offlineMarkup=await offline.text();
  assert.match(offlineMarkup,/id="green79-local"/);
  assert.doesNotMatch(offlineMarkup,/green79-player|green79-google-client/);
  const guestDrive=await tested.default.fetch(new Request(origin+'api/drive/latest',{method:'POST',headers:{
    origin:'https://green79.example','Content-Type':'application/json'
  },body:'{}'}));
  assert.equal(guestDrive.status,401);
  const profile=async id=>{
    const response=await tested.default.fetch(new Request(origin,{headers:{'oai-authenticated-user-id':id}}));
    const markup=await response.text();
    assert.match(markup,/<title>Green79/);
    return markup.match(/id="green79-player" content="([a-f0-9]{32})"/)?.[1];
  };
  const first=await profile('juez-A'),second=await profile('juez-B');
  assert.ok(first);assert.ok(second);assert.notEqual(first,second);
  const cross=await tested.default.fetch(new Request(origin+'api/drive/save',{method:'POST',headers:{
    origin:'https://green79.example','oai-authenticated-user-id':'juez-B','x-green79-player':first,'Content-Type':'application/json'
  },body:'{}'}));
  assert.equal(cross.status,409);
}else assert.match(await preview.text(),/<title>Green79/);
assert.equal(preview.status,200);
const png=await tested.default.fetch(new Request('https://green79.example/assets/icon.png'));
assert.equal(png.headers.get('Content-Type'),'image/png');
for(const key of ['driver','iron','putt','sand']){
  const url='https://green79.example/assets/swing-film-'+key+'.mp4';
  const head=await tested.default.fetch(new Request(url,{method:'HEAD'}));
  const length=Number(head.headers.get('Content-Length'));
  assert.equal(head.headers.get('Content-Type'),'video/mp4');
  assert.equal(head.headers.get('Accept-Ranges'),'bytes');
  assert.ok(length>0);
  for(const range of ['bytes=0-1','bytes=-2']){
    const clip=await tested.default.fetch(new Request(url,{headers:{range}}));
    assert.equal(clip.status,206);
    assert.equal((await clip.arrayBuffer()).byteLength,2);
    assert.equal(clip.headers.get('Content-Range'),range==='bytes=0-1'?`bytes 0-1/${length}`:`bytes ${length-2}-${length-1}/${length}`);
  }
  const outside=await tested.default.fetch(new Request(url,{headers:{range:'bytes='+length+'-'}}));
  assert.equal(outside.status,416);
}
console.log('Green79 Worker build and video seeking verified.');

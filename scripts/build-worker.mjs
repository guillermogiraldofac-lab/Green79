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
const build='const webAssets='+JSON.stringify(assets)+';\n'+database+'\n'+runtime;
const target=path.join(dist,'server/index.js');
await fs.mkdir(path.dirname(target),{recursive:true});
await fs.mkdir(path.join(dist,'.openai'),{recursive:true});
await fs.writeFile(target,build);
await fs.copyFile(path.join(root,'.openai/hosting.json'),path.join(dist,'.openai/hosting.json'));
const tested=await import('data:text/javascript;base64,'+Buffer.from(build).toString('base64'));
const preview=await tested.default.fetch(new Request('https://green79.example/'));
assert.equal(preview.status,200);
assert.match(await preview.text(),/<title>Green79/);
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

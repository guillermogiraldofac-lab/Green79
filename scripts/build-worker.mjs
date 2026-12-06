import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist');
const assets={};
for(const folder of ['', 'assets']){
  for(const entry of await fs.readdir(path.join(dist,folder),{withFileTypes:true})){
    if(!entry.isFile())continue;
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
console.log('Green79 Worker build verified.');

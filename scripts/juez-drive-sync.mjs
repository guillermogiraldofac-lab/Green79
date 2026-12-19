// Pruebas de Green79Sync (hoja de cálculo, entrenador, videos y copia automática) con un
// Google Drive + Sheets simulado. No usa la red. Ejecuta: node scripts/juez-drive-sync.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { webcrypto } from 'node:crypto';
import { appendFileSync } from 'node:fs';

const plain=value=>JSON.parse(JSON.stringify(value));

const dist=new URL('../dist/',import.meta.url);
const sources=await Promise.all(['golf.js','database.js','drive-direct.js','drive-sync.js']
  .map(async name=>[name,await readFile(new URL(name,dist),'utf8')]));

/** In-memory Google: Drive files/permissions/resumable uploads and the Sheets calls Green79 uses. */
function fakeGoogle(){
  const files=new Map(), books=new Map(), uploads=new Map(), log=[];
  let nextId=0, failNext401=0;
  const id=prefix=>prefix+'-'+String(++nextId).padStart(8,'0');
  const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json',...headers}});
  const user={permissionId:'perm-owner-0001',emailAddress:'golfista@example.com',displayName:'Golfista'};

  function matches(file,q){
    if(q.includes('trashed = false')&&file.trashed)return false;
    const parents=[...q.matchAll(/'([\w-]+)' in parents/g)].map(m=>m[1]).filter(p=>p!=='root');
    if(q.includes("'root' in parents")&&!file.parents.includes('root'))return false;
    if(parents.length&&!parents.some(p=>file.parents.includes(p)))return false;
    const mime=q.match(/mimeType = '([^']+)'/)?.[1];
    if(mime&&file.mimeType!==mime)return false;
    const name=q.match(/name = '([^']+)'/)?.[1];
    if(name&&file.name!==name)return false;
    for(const [,key,value] of q.matchAll(/appProperties has \{ key='(\w+)' and value='([^']+)' \}/g)){
      if(file.appProperties?.[key]!==value)return false;
    }
    return true;
  }

  function cellValue(cell){
    const v=cell?.userEnteredValue;
    if(!v)return '';
    return v.numberValue??v.stringValue??'';
  }
  function grid(book,sheetId){
    const sheet=book.sheets.find(s=>s.properties.sheetId===sheetId);
    assert.ok(sheet,'Hoja inexistente '+sheetId);
    return sheet;
  }
  function lastDataRow(rows){
    for(let i=rows.length-1;i>=0;i--)if(rows[i]?.some(v=>v!==''))return i;
    return -1;
  }
  function batchUpdate(book,requests){
    for(const request of requests){
      const [kind,body]=Object.entries(request)[0];
      if(kind==='addSheet'){
        assert.ok(!book.sheets.some(s=>s.properties.sheetId===body.properties.sheetId),'sheetId repetido');
        book.sheets.push({properties:{...body.properties},rows:[],hidden:new Set()});
      }else if(kind==='deleteSheet'){
        book.sheets=book.sheets.filter(s=>s.properties.sheetId!==body.sheetId);
      }else if(kind==='updateCells'){
        assert.ok(body.fields.includes('userEnteredValue'));
        const sheetId=body.start?.sheetId??body.range.sheetId;
        const sheet=grid(book,sheetId);
        const start=body.start?.rowIndex??body.range.startRowIndex??0;
        if(body.range)sheet.rows.length=Math.min(sheet.rows.length,start); // range: cells not covered are cleared
        (body.rows??[]).forEach((row,i)=>{sheet.rows[start+i]=(row.values??[]).map(cellValue);});
        for(let i=0;i<sheet.rows.length;i++)sheet.rows[i]??=[];
      }else if(kind==='appendCells'){
        assert.equal(body.fields,'userEnteredValue');
        const sheet=grid(book,body.sheetId);
        const at=lastDataRow(sheet.rows)+1;
        sheet.rows.length=Math.max(sheet.rows.length,at);
        body.rows.forEach((row,i)=>{sheet.rows[at+i]=row.values.map(cellValue);});
      }else if(kind==='deleteDimension'){
        const {sheetId,dimension,startIndex,endIndex}=body.range;
        assert.equal(dimension,'ROWS');
        assert.ok(startIndex>=1&&endIndex>startIndex,'Nunca se borra el encabezado');
        grid(book,sheetId).rows.splice(startIndex,endIndex-startIndex);
      }else if(kind==='updateDimensionProperties'){
        assert.equal(body.range.dimension,'COLUMNS');
        grid(book,body.range.sheetId).hidden.add(body.range.startIndex);
      }else assert.fail('Solicitud de Sheets inesperada '+kind);
    }
  }

  async function handle(url,options){
    const method=options.method??'GET';
    const target=new URL(url);
    const auth=options.headers?.Authorization??'';
    log.push({method,url,headers:options.headers??{},body:options.body});
    if(failNext401>0){failNext401--;return json({error:{code:401}},401);}
    if(!auth.startsWith('Bearer tok-'))return json({error:{code:401}},401);
    const path=target.pathname;
    if(target.host==='www.googleapis.com'){
      if(path==='/drive/v3/about')return json({user});
      if(path==='/drive/v3/files'&&method==='GET'){
        const q=target.searchParams.get('q');
        return json({files:[...files.values()].filter(f=>matches(f,q))});
      }
      if(path==='/drive/v3/files'&&method==='POST'){
        const meta=JSON.parse(options.body);
        const file={id:id(meta.mimeType.endsWith('spreadsheet')?'book':'fold'),...meta,permissions:[{id:user.permissionId,type:'user',role:'owner',emailAddress:user.emailAddress}]};
        files.set(file.id,file);
        if(meta.mimeType==='application/vnd.google-apps.spreadsheet'){
          books.set(file.id,{sheets:[{properties:{sheetId:0,title:'Hoja 1'},rows:[],hidden:new Set()}]});
        }
        return json({id:file.id,webViewLink:'https://docs.google.com/spreadsheets/d/'+file.id+'/edit?usp=drivesdk'});
      }
      let m=path.match(/^\/drive\/v3\/files\/([\w-]+)\/permissions$/);
      if(m){
        const file=files.get(m[1]);
        if(!file)return json({},404);
        if(method==='GET')return json({permissions:file.permissions});
        const body=JSON.parse(options.body);
        if(!body.emailAddress.includes('@'))return json({},400);
        const permission={id:'perm-'+body.emailAddress.split('@')[0],type:body.type,role:body.role,emailAddress:body.emailAddress,displayName:'Coach'};
        file.permissions=file.permissions.filter(p=>p.id!==permission.id).concat(permission);
        return json(permission);
      }
      m=path.match(/^\/drive\/v3\/files\/([\w-]+)\/permissions\/([\w-]+)$/);
      if(m&&method==='DELETE'){
        const file=files.get(m[1]);
        if(!file?.permissions.some(p=>p.id===m[2]))return new Response(null,{status:404});
        file.permissions=file.permissions.filter(p=>p.id!==m[2]);
        return new Response(null,{status:204});
      }
      if(path==='/upload/drive/v3/files'&&method==='POST'&&target.searchParams.get('uploadType')==='multipart'){
        const [,metadata]=options.body.split(/--green79-[0-9a-f-]+(?:--)?/);
        const meta=JSON.parse(metadata.trim().split('\r\n\r\n')[1]);
        const file={id:id('copy'),...meta,permissions:[]};
        files.set(file.id,file);
        return json({id:file.id});
      }
      if(path==='/upload/drive/v3/files'&&method==='POST'&&target.searchParams.get('uploadType')==='resumable'){
        assert.equal(options.headers['Content-Type'],'application/json');
        const meta=JSON.parse(options.body);
        const upload='up_'+String(++nextId).padStart(10,'0');
        uploads.set(upload,{meta,received:0,chunks:[]});
        return new Response(null,{status:200,headers:{Location:'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id='+upload}});
      }
      if(path==='/upload/drive/v3/files'&&method==='PUT'){
        const session=uploads.get(target.searchParams.get('upload_id'));
        if(!session)return json({},404);
        const range=options.headers['Content-Range'];
        const total=Number(range.split('/')[1]);
        if(range.startsWith('bytes */')){
          return new Response(null,{status:308,headers:session.received?{Range:'bytes=0-'+(session.received-1)}:{}});
        }
        const [,start,end]=range.match(/^bytes (\d+)-(\d+)\/\d+$/).map(Number);
        const size=options.body?.size??options.body?.length??0;
        assert.equal(start,session.received,'El fragmento continúa donde terminó el anterior');
        assert.equal(end-start+1,size,'Content-Range coincide con el cuerpo');
        session.chunks.push(size);
        session.received=end+1;
        if(session.received<total)return new Response(null,{status:308,headers:{Range:'bytes=0-'+end}});
        const file={id:id('video'),...session.meta,size:total,permissions:[]};
        files.set(file.id,file);
        return json({kind:'drive#file',id:file.id,name:file.name,mimeType:file.mimeType});
      }
    }
    if(target.host==='sheets.googleapis.com'){
      let m=path.match(/^\/v4\/spreadsheets\/([\w-]+)$/);
      if(m&&method==='GET'){
        const book=books.get(m[1]);
        if(!book)return json({},404);
        assert.equal(target.searchParams.get('fields'),'sheets.properties(sheetId,title)');
        return json({sheets:book.sheets.map(s=>({properties:s.properties}))});
      }
      m=path.match(/^\/v4\/spreadsheets\/([\w-]+):batchUpdate$/);
      if(m&&method==='POST'){
        const book=books.get(m[1]);
        if(!book)return json({},404);
        batchUpdate(book,JSON.parse(options.body).requests);
        return json({spreadsheetId:m[1],replies:[]});
      }
      m=path.match(/^\/v4\/spreadsheets\/([\w-]+)\/values:batchGet$/);
      if(m&&method==='GET'){
        const book=books.get(m[1]);
        assert.equal(target.searchParams.get('majorDimension'),'COLUMNS');
        return json({spreadsheetId:m[1],valueRanges:target.searchParams.getAll('ranges').map(range=>{
          const title=range.match(/^'(.+)'!A2:A$/)[1];
          const sheet=book.sheets.find(s=>s.properties.title===title);
          const column=sheet.rows.slice(1).map(r=>String(r[0]??''));
          while(column.length&&column.at(-1)==='')column.pop();
          return column.length?{range,majorDimension:'COLUMNS',values:[column]}:{range,majorDimension:'COLUMNS'};
        })});
      }
    }
    assert.fail(`Solicitud inesperada ${method} ${url}`);
  }
  return {files,books,uploads,log,handle,user,fail401(n=1){failNext401=n;}};
}

function world({native=false}={}){
  const google=fakeGoogle();
  const store=new Map();
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const timers=[];
  const hostCalls=[];
  let tokenSerial=0;
  const tokenRequests=[];
  const gis={accounts:{oauth2:{
    hasGrantedAllScopes:(r,s)=>r.scope===s,
    initTokenClient(config){
      return {requestAccessToken({prompt}){
        assert.ok(prompt===''||prompt==='select_account');
        tokenRequests.push({prompt,hint:config.login_hint??''});
        config.callback({access_token:'tok-'+(++tokenSerial),scope:config.scope,expires_in:3600});
      }};
    }
  }}};
  let nativeToken=null;
  const host=native?{driveAvailable:true,async request(method,data={}){
    hostCalls.push({method,data});
    // GREEN79_BRIDGE_LOG=archivo guarda cada petición del puente para revisar las listas nativas.
    if(process.env.GREEN79_BRIDGE_LOG&&(method==='driveRequest'||method==='driveUpload')){
      appendFileSync(process.env.GREEN79_BRIDGE_LOG,[method,data.httpMethod??'PUT',data.url,data.contentType??'',
        method==='driveUpload'?data.contentRange:'',method==='driveUpload'?Buffer.from(data.data,'base64').length:Buffer.byteLength(data.body??'')].join('\t')+'\n');
    }
    switch(method){
      case 'driveAuthorize': nativeToken='tok-'+(++tokenSerial);return {expires_in:3000,selectedAccount:google.user.emailAddress};
      case 'driveRestore': nativeToken='tok-'+(++tokenSerial);return {expires_in:3000,selectedAccount:data.account,restored:true};
      case 'driveDisconnect': nativeToken=null;return {disconnected:true};
      case 'driveHash': {
        const bytes=new Uint8Array(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(data.text)));
        return {digest:Buffer.from(bytes).toString('hex'),uuid:webcrypto.randomUUID()};
      }
      case 'driveRequest': {
        assert.ok(data.body.length<=4_600_000);
        const response=await google.handle(data.url,{method:data.httpMethod,body:data.body||undefined,
          headers:{Authorization:'Bearer '+nativeToken,...(data.contentType?{'Content-Type':data.contentType}:{})}});
        return {status:response.status,body:await response.text(),location:response.headers.get('Location')??undefined};
      }
      case 'driveUpload': {
        assert.ok(data.data.length<=4_000_000,'Cada mensaje del puente queda por debajo de 4 MB');
        const bytes=Buffer.from(data.data,'base64');
        const response=await google.handle(data.url,{method:'PUT',body:bytes,
          headers:{Authorization:'Bearer '+nativeToken,'Content-Range':data.contentRange}});
        return {status:response.status,body:await response.text(),range:response.headers.get('Range')??''};
      }
      default: assert.fail('Método nativo inesperado '+method);
    }
  }}:null;
  const context=createContext({
    console,Blob,File,Response,URL,URLSearchParams,TextEncoder,crypto:webcrypto,btoa,atob,structuredClone,
    navigator:{},document:{},setTimeout,clearTimeout,
    google:gis,
    fetch:(url,options={})=>google.handle(url,options)
  });
  for(const [name,code] of sources)runInContext(code,context,{filename:name});
  const memory={get:()=>store.get('cuenta')??null,set:v=>store.set('cuenta',v),clear:()=>store.delete('cuenta')};
  const drive=context.Green79Drive.create('123-test.apps.googleusercontent.com',host,{memory});
  const sync=context.Green79Sync.create({drive,playerName:()=>'Ana Golf',storage,storageKey:()=>'perfil-a',
    timers:{set:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clear:()=>{}},wait:()=>Promise.resolve()});
  return {google,drive,sync,context,timers,hostCalls,store,tokenRequests};
}

function sampleState(Golf){
  const round=Golf.newRound('Club Los Lagartos',9,'2026-12-01');
  round.holes[0]={...round.holes[0],par:4,strokes:5,putts:2,penalties:0,fir:'yes',gir:'no',saved:true,
    shots:[{id:'s1',club:'driver',lie:'tee',swing:'full',carry:210,total:225,remaining:null,result:'target',contact:'clean',notes:''},
      {id:'s2',club:'i7',lie:'fairway',swing:'full',carry:140,total:146,remaining:150,result:'short',contact:'',notes:'=HYPERLINK("x")'}]};
  round.holes[1]={...round.holes[1],par:3,strokes:3,putts:1,fir:'na',gir:'yes',saved:true,shots:[]};
  const pair=Golf.newRound('Country Club de Bogotá',9,'2026-12-03');
  // The profile owner (Ana Golf) scores in round.holes; companions keep per-hole scores.
  pair.holes=pair.holes.map((h,i)=>i<2?{...h,strokes:4,putts:2,saved:true}:h);
  pair.players=[{id:'p2',name:'Luis Coach',hcp:null,scores:{1:{strokes:6,putts:3},2:{strokes:6,putts:3}}}];
  return {schema:1,rounds:[round,pair],courses:[],differentials:[],prefs:{unit:'m',hand:'right',bag:{}}};
}
const rowsOf=(google,title)=>{
  const book=[...google.books.values()][0];
  return book.sheets.find(s=>s.properties.title===title).rows;
};

for(const native of [false,true])test(`Hoja de cálculo idempotente (${native?'app':'web'})`,async()=>{
  const w=world({native});
  await w.drive.connect();
  const book=await w.sync.ensureWorkbook();
  const created=[...w.google.files.values()].filter(f=>f.mimeType==='application/vnd.google-apps.spreadsheet');
  assert.equal(created.length,1);
  assert.equal(created[0].name,'Green79 · Registro de juego');
  assert.deepEqual(created[0].appProperties,{green79Workbook:'v1'});
  assert.equal(created[0].parents.length,1);
  assert.equal(w.google.files.get(created[0].parents[0]).name,'Green79');
  const sheet=w.google.books.get(book.id);
  assert.deepEqual(sheet.sheets.map(s=>s.properties.title),['Rondas','Hoyos','Golpes','Estadísticas','Jugadores']);
  assert.equal(rowsOf(w.google,'Golpes')[0][6],'Palo');
  assert.ok(sheet.sheets[0].hidden.has(0),'La columna del identificador queda oculta');
  assert.match(book.url,/^https:\/\/docs\.google\.com\/spreadsheets\/d\/book-\d+\/edit\?usp=drivesdk&authuser=golfista%40example\.com$/);

  // A second instance finds the same workbook instead of creating another one.
  const again=w.context.Green79Sync.create({drive:w.drive,playerName:()=>'Ana Golf'});
  assert.equal((await again.ensureWorkbook()).id,book.id);
  assert.equal([...w.google.files.values()].filter(f=>f.mimeType.endsWith('spreadsheet')).length,1);

  const state=sampleState(w.context.Golf);
  const [solo,pair]=state.rounds;
  await w.sync.syncRound(state,solo.id);
  await w.sync.syncRound(state,pair.id);
  // Rows may move to the end of the sheet when rewritten; compare them as sets without the timestamp.
  const snapshot=()=>['Rondas','Hoyos','Golpes'].map(t=>rowsOf(w.google,t).map(r=>JSON.stringify(r).replace(/\d{4}-\d\d-\d\d \d\d:\d\d/g,'')).sort());
  const first=snapshot();
  assert.equal(rowsOf(w.google,'Rondas').length,1+1+2,'Una fila por jugador y ronda');
  assert.deepEqual(rowsOf(w.google,'Rondas').slice(1).map(r=>r[4]),['Ana Golf','Ana Golf','Luis Coach']);
  assert.equal(rowsOf(w.google,'Golpes').length,3);
  const shot=rowsOf(w.google,'Golpes')[2];
  assert.deepEqual(shot.slice(4,10),[1,2,'Hierro 7','Fairway','Completo',140]);
  assert.equal(shot[14],'=HYPERLINK("x")','El texto se guarda como texto, no como fórmula');
  await w.sync.syncRound(state,solo.id);
  await w.sync.syncRound(state,solo.id);
  assert.deepEqual(snapshot(),first,'Repetir la sincronización no duplica filas');

  solo.holes[0].shots.push({id:'s3',club:'putter',lie:'green',swing:'putt',carry:null,total:null,remaining:null,result:'holed',contact:'',notes:''});
  await w.sync.syncRound(state,solo.id);
  assert.equal(rowsOf(w.google,'Golpes').length,4);
  assert.equal(rowsOf(w.google,'Rondas').filter(r=>r[0]===pair.id).length,2,'La otra ronda no cambia');

  state.rounds.splice(1,1);
  await w.sync.syncRound(state,pair.id);
  assert.equal(rowsOf(w.google,'Rondas').filter(r=>r[0]===pair.id).length,0,'Una ronda borrada pierde sus filas');

  const stats=rowsOf(w.google,'Estadísticas');
  assert.equal(stats[0][0],'Jugador');
  assert.equal(stats[1][0],'Ana Golf');
  assert.equal(stats[1][2],2,'Hoyos jugados');
  assert.ok(stats.some(r=>r[1]==='Driver'&&r[4]===210));
  assert.equal(rowsOf(w.google,'Jugadores')[1][5],'Diestro');

  const total=await w.sync.syncAll(state);
  assert.equal(total.rounds,1);
  assert.equal(rowsOf(w.google,'Rondas').filter(r=>r.some(v=>v!=='')).length,2);
});

for(const native of [false,true])test(`Entrenador: compartir, listar y quitar acceso (${native?'app':'web'})`,async()=>{
  const w=world({native});
  await w.drive.connect();
  await assert.rejects(w.sync.shareWithCoach('no-es-correo','reader'),/correo válido/);
  await assert.rejects(w.sync.shareWithCoach('coach@example.com','writer'),/ver o comentar/);
  const shared=await w.sync.shareWithCoach(' coach@example.com ','commenter');
  assert.equal(shared.email,'coach@example.com');
  const posts=w.google.log.filter(e=>e.method==='POST'&&/\/permissions\?/.test(e.url));
  assert.equal(posts.length,2,'Hoja de cálculo y carpeta de videos');
  for(const post of posts){
    const url=new URL(post.url);
    assert.equal(url.searchParams.get('sendNotificationEmail'),'true');
    assert.match(url.searchParams.get('emailMessage'),/Te comparto mi registro de juego de Green79/);
    assert.deepEqual(JSON.parse(post.body),{type:'user',role:'commenter',emailAddress:'coach@example.com'});
  }
  const targets=posts.map(p=>w.google.files.get(new URL(p.url).pathname.split('/')[4]));
  assert.deepEqual(targets.map(f=>f.mimeType),['application/vnd.google-apps.spreadsheet','application/vnd.google-apps.folder']);
  assert.equal(targets[1].name,'Videos de swing');
  const list=await w.sync.listShares();
  assert.deepEqual(plain(list.map(s=>[s.email,s.role])),[['coach@example.com','commenter']]);
  await w.sync.removeShare(list[0].id);
  const deletes=w.google.log.filter(e=>e.method==='DELETE');
  assert.equal(deletes.length,2);
  assert.deepEqual(plain(await w.sync.listShares()),[]);
  await assert.rejects(w.sync.removeShare('../x'),/No se encontró/);
});

for(const native of [false,true])test(`Video de swing: subida reanudable por fragmentos (${native?'app':'web'})`,async()=>{
  const w=world({native});
  await w.drive.connect();
  const size=native?5*1024*1024+123:9*1024*1024+7;
  const video=new File([new Uint8Array(size).fill(7)],'Mi swing.webm',{type:'video/webm;codecs=vp8'});
  const seen=[];
  const saved=await w.sync.uploadVideo(video,{club:'i7',phase:'Impacto'},value=>seen.push(value));
  assert.match(saved.url,/^https:\/\/drive\.google\.com\/file\/d\/video-\d+\/view$/);
  const start=w.google.log.find(e=>e.method==='POST'&&e.url.includes('uploadType=resumable'));
  const meta=JSON.parse(start.body);
  assert.equal(meta.mimeType,'video/webm');
  assert.match(meta.name,/^Swing \d{4}-\d\d-\d\d \d\d-\d\d · Hierro 7\.webm$/);
  assert.equal(meta.appProperties.green79Club,'i7');
  assert.equal(w.google.files.get(meta.parents[0]).name,'Videos de swing');
  const session=[...w.google.uploads.values()][0];
  const chunk=native?2*1024*1024:8*1024*1024;
  assert.deepEqual(session.chunks,native?[chunk,chunk,size-2*chunk]:[chunk,size-chunk]);
  for(const part of session.chunks.slice(0,-1))assert.equal(part%(256*1024),0);
  const puts=w.google.log.filter(e=>e.method==='PUT');
  assert.match(puts[0].headers['Content-Range'],new RegExp(`^bytes 0-${chunk-1}/${size}$`));
  assert.equal(seen.at(-1),1);
  if(native)assert.ok(w.hostCalls.filter(c=>c.method==='driveUpload').length===session.chunks.length);
  await assert.rejects(w.sync.uploadVideo(new File(['x'],'nota.txt',{type:'text/plain'})),/Solo se pueden guardar videos/);
  await assert.rejects(w.sync.uploadVideo({size:301*1024*1024,type:'video/mp4',slice(){}}),/300 MB/);
});

test('Autorización: un 401 renueva el token en silencio y reintenta (app)',async()=>{
  const w=world({native:true});
  await w.drive.connect();
  assert.equal(w.store.get('cuenta'),'golfista@example.com','Solo se recuerda el correo');
  w.google.fail401(1);
  await w.sync.ensureWorkbook();
  const restore=w.hostCalls.find(c=>c.method==='driveRestore');
  assert.deepEqual({...restore.data},{account:'golfista@example.com',invalidate:true});
  assert.ok(w.drive.status().connected);
  // A new app session reconnects without Google screens.
  w.drive.disconnect(false);
  assert.equal(w.drive.status().connected,false);
  assert.ok(await w.drive.restore());
  assert.ok(w.drive.status().connected);
  w.drive.disconnect(true);
  assert.equal(w.store.get('cuenta'),undefined,'Cambiar cuenta olvida el correo');
  assert.equal(await w.drive.restore(),null);
});

test('Autorización web: el 401 intenta prompt vacío con login_hint antes de fallar',async()=>{
  const w=world();
  await w.drive.connect();
  w.google.fail401(1);
  await w.sync.ensureWorkbook();
  assert.ok(w.drive.status().connected);
  assert.deepEqual(plain(w.tokenRequests),[{prompt:'select_account',hint:''},{prompt:'',hint:'golfista@example.com'}]);
  w.google.fail401(4);
  await assert.rejects(w.sync.listShares(),/autorización de Google venció|Conecta/);
  assert.equal(w.drive.status().connected,false);
});

test('Copia automática: espera 20 s, sube la copia JSON y sincroniza solo lo que cambió',async()=>{
  const w=world();
  const statuses=[];
  w.sync.on(s=>statuses.push(s.state));
  const state=sampleState(w.context.Golf);
  w.sync.notifyChange(state);
  assert.equal(statuses.at(-1),'disconnected');
  await w.drive.connect();
  w.sync.notifyChange(state);
  assert.equal(statuses.at(-1),'pending');
  assert.equal(w.timers.at(-1).ms,20_000);
  await w.sync.flush();
  assert.equal(statuses.at(-1),'synced');
  assert.equal(w.context.Green79Sync.describe({state:'synced',at:Date.now()-120_000}),'Sincronizado hace 2 min');
  const copies=[...w.google.files.values()].filter(f=>f.appProperties?.green79Backup==='v1');
  assert.equal(copies.length,1);
  assert.equal(rowsOf(w.google,'Rondas').length,4);
  const before=w.google.log.length;
  await w.sync.flush();
  const after=w.google.log.slice(before);
  assert.ok(!after.some(e=>e.url.includes(':batchUpdate')),'Sin cambios no se reescribe la hoja');
  assert.equal([...w.google.files.values()].filter(f=>f.appProperties?.green79Backup==='v1').length,1,'La copia repetida no se duplica');
  state.rounds[0].complete=false;
  w.sync.notifyChange(state);
  state.rounds[0].complete=true;
  w.sync.notifyChange(state);
  assert.equal(w.timers.at(-1).ms,1_500,'Al terminar una ronda se sincroniza enseguida');
  await w.sync.flush();
  const rewritten=w.google.log.slice(before).filter(e=>e.url.includes(':batchUpdate'));
  assert.equal(rewritten.length,1);
  assert.equal(rowsOf(w.google,'Rondas').find(r=>r[0]===state.rounds[0].id)[17],'Completa');
  w.sync.setAuto(false);
  assert.equal(statuses.at(-1),'off');
  w.sync.notifyChange(state);
  assert.equal(statuses.at(-1),'off');
});

test('Puente nativo: el método HTTP no reemplaza el nombre de la operación',async()=>{
  const {readFileSync:read}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const sent=[];
  const window={Green79Android:{postMessage:body=>sent.push(JSON.parse(body)),supportsDrive:()=>true}};
  runInNewContext(read(new URL('../mobile/host.js',import.meta.url),'utf8'),{window,setTimeout,clearTimeout});
  void window.Green79Host.request('driveRequest',{url:'https://www.googleapis.com/drive/v3/files',httpMethod:'GET',method:'GET',id:99});
  assert.equal(sent[0].method,'driveRequest');
  assert.equal(sent[0].httpMethod,'GET');
  assert.equal(sent[0].id,1);
  const source=read(new URL('../dist/drive-direct.js',import.meta.url),'utf8');
  assert.match(source,/host\.request\('driveRequest',\{url,httpMethod:/);
});

const drive='connector_5f3c8c41a1e54ad7a76272c89e2554fa';
const folderName='Green79';
const bookName='Green79 · Base de datos';
const mimeBase='application/vnd.google-apps.';
const driveId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{8,120}$/.test(value);
const folderLink=id=>id?'https://drive.google.com/drive/folders/'+id:null;
const connectPath='/signin-with-chatgpt?return_to=%2F%23handicap';
const shareMode=typeof green79Shared!=='undefined'&&green79Shared;
const playerId=request=>request.headers.get('oai-authenticated-user-id');
async function playerScope(id){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
  return Array.from(new Uint8Array(digest).subarray(0,16),byte=>byte.toString(16).padStart(2,'0')).join('');
}
const htmlType='text/html;charset=UTF-8';
const entryMarkup=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Green79 · Tarjeta de golf</title><link rel="stylesheet" href="./styles.css?v=12">
<body><main class="share-entry"><section class="card">
<img src="./assets/green79-logo.svg" width="56" height="56" alt="">
<h1>Green79</h1><p>Registra tus rondas, dicta los golpes y guarda una copia en tu Google Drive.</p>
<a class="button primary" href="/signin-with-chatgpt?return_to=%2F">Iniciar sesión para jugar</a>
</section></main></body></html>`;
const limit=440_000;
const tabPattern=/^Copia [a-f0-9]{24}$/;
const mime={
  html:'text/html;charset=UTF-8',js:'text/javascript;charset=UTF-8',
  css:'text/css;charset=UTF-8',webmanifest:'application/manifest+json;charset=UTF-8',
  jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',mp4:'video/mp4'
};
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers:privateHeaders});

function resultData(result){
  if(result?.status!=='success')return null;
  const data=result.result?.structuredContent;
  if(data&&typeof data==='object')return data;
  const blocks=result.result?.content;
  if(Array.isArray(blocks)){
    for(const item of blocks){
      if(item.type!=='text'||typeof item.text!=='string')continue;
      try{
        const value=JSON.parse(item.text);
        if(value&&typeof value==='object')return value;
      }catch{}
    }
  }
  return null;
}
function failed(result){
  const status=result?.status??'upstream_error';
  if(status==='reauthentication_required'){
    return json({status,message:'Autoriza tu cuenta de Google Drive y vuelve a intentar desde Green79.',connectPath},401);
  }
  if(status==='rate_limited')return json({status,message:'Google Drive está limitando las solicitudes. Intenta en un momento.',retryAfterMs:result.retryAfterMs??null},429);
  if(['connector_access_disabled','tool_not_allowed','tool_not_found'].includes(status)){
    return json({status,message:'La conexión de Google Drive no habilitó esta acción.'},403);
  }
  return json({status,message:'Drive no confirmó la operación. Revisa tus copias antes de intentar guardarla de nuevo.'},502);
}
async function readBounded(request){
  const provided=request.headers.get('content-length');
  if(provided&&Number(provided)>limit)throw new RangeError('Request too large');
  const input=request.body?.getReader();
  if(!input)throw new SyntaxError('JSON body missing');
  const decoder=new TextDecoder();
  let length=0,body='';
  try{
    for(;;){
      const {done,value}=await input.read();
      if(done)break;
      length+=value.byteLength;
      if(length>limit){await input.cancel();throw new RangeError('Request too large');}
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode());
  }finally{input.releaseLock();}
}
async function invoke(binding,action,args){
  try{return await binding.invoke(drive,action,args);}
  catch{return {status:'upstream_error'};}
}
function driveQuery({name,mime,parent}){
  return `name = '${name}' and mimeType = '${mimeBase+mime}' and '${parent}' in parents and 'me' in owners and trashed = false`;
}
async function findDriveItem(binding,query){
  const result=await invoke(binding,'search',{item_type:query.mime==='folder'?'folder':'document',
    best_effort_fetch:false,topn:50,special_filter_query_str:driveQuery(query)});
  if(result.status!=='success')return {error:result};
  const items=resultData(result)?.results;
  if(!Array.isArray(items))return {error:{status:'upstream_error'}};
  const matches=items.filter(f=>driveId(f?.id)&&(f.title??f.name)===query.name&&f.mime_type===mimeBase+query.mime);
  if(matches.length>1)matches.sort((a,b)=>String(a.created_at??'').localeCompare(String(b.created_at??''))||a.id.localeCompare(b.id));
  return {id:matches[0]?.id??null};
}
async function ensureDriveItem(binding,query,create,action,args){
  const found=await findDriveItem(binding,query);
  if(found.error||found.id||!create)return found;
  const result=await invoke(binding,action,args);
  if(result.status!=='success')return {error:result};
  const data=resultData(result);
  const id=data?.id??data?.folderId??data?.folder_id??data?.fileId;
  return driveId(id)?{id}:{error:{status:'upstream_error'}};
}
async function backupDestination(binding,create){
  const folder=await ensureDriveItem(binding,{name:folderName,mime:'folder',parent:'root'},create,
    'create_folder',{name:folderName,parent_folder:'root'});
  if(folder.error||!folder.id)return folder.error?folder:{folder:null,base:null};
  const book=await ensureDriveItem(binding,{name:bookName,mime:'spreadsheet',parent:folder.id},create,
    'create_file',{title:bookName,mime_type:mimeBase+'spreadsheet',parent_folder_id:folder.id});
  return book.error?book:{folder:folder.id,base:book.id};
}
const spreadsheet=(binding,baseId)=>invoke(binding,'get_spreadsheet_metadata',{spreadsheet_id:baseId});
function tabs(result){
  const list=resultData(result)?.sheets;
  return Array.isArray(list)?list.map(sheet=>sheet.properties).filter(x=>x&&tabPattern.test(x.title)):[];
}
const cell=value=>({userEnteredValue:typeof value==='number'?{numberValue:value}:{stringValue:value}});
const row=(...values)=>({values:values.map(cell)});
async function save(binding,baseId,folder,validated){
  const fingerprint=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(validated.data)));
  const digest=Array.from(new Uint8Array(fingerprint)).map(b=>b.toString(16).padStart(2,'0')).join('');
  const title='Copia '+digest.slice(0,24);
  const sheetId=1+parseInt(digest.slice(0,7),16);
  const date=new Date().toISOString();
  const copy={...validated,exportedAt:date};
  const parts=JSON.stringify(copy).match(/[\s\S]{1,16000}/gu);
  const rows=[
    row('Green79 · Copia de seguridad'),row('Fecha UTC',date),
    row('Rondas',copy.data.rounds.length),row('Campos',copy.data.courses.length),
    row('Diferenciales externos',copy.data.differentials.length),
    row('Datos de recuperación · formato JSON'),...parts.map(part=>row(part))
  ];
  const list=await spreadsheet(binding,baseId);
  if(list.status!=='success')return failed(list);
  if(!Array.isArray(resultData(list)?.sheets))return failed({status:'upstream_error'});
  const existing=tabs(list).find(tab=>tab.title===title);
  if(existing){
    if(existing.index>1){
      const update=await invoke(binding,'batch_update_spreadsheet',{
        spreadsheet_id:baseId,requests:[{updateSheetProperties:{properties:{sheetId:existing.sheetId,index:1},fields:'index'}}]
      });
      if(update.status!=='success')return failed(update);
    }
    return json({status:'success',duplicate:true,folderUrl:folderLink(folder)});
  }
  const result=await invoke(binding,'batch_update_spreadsheet',{
    spreadsheet_id:baseId,requests:[
      {addSheet:{properties:{sheetId,title,index:1,gridProperties:{rowCount:Math.max(45,rows.length),columnCount:4,frozenRowCount:1},tabColorStyle:{rgbColor:{red:.25,green:.47,blue:.32}}}}},
      {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows,fields:'userEnteredValue'}},
      {repeatCell:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:4},cell:{userEnteredFormat:{backgroundColor:{red:.08,green:.24,blue:.17},textFormat:{fontSize:13,bold:true,foregroundColor:{red:1,green:1,blue:1}}}},fields:'userEnteredFormat'}},
      {updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:0,endIndex:2},properties:{pixelSize:285},fields:'pixelSize'}},
      {repeatCell:{range:{sheetId,startRowIndex:6,endRowIndex:rows.length,startColumnIndex:0,endColumnIndex:1},cell:{userEnteredFormat:{wrapStrategy:'CLIP'}},fields:'userEnteredFormat.wrapStrategy'}}
    ]
  });
  if(result.status==='success')return json({status:'success',savedAt:date,folderUrl:folderLink(folder)});
  if(result.status==='tool_error'||result.status==='upstream_error'){
    const check=await spreadsheet(binding,baseId);
    if(check.status==='success'&&tabs(check).some(t=>t.title===title))return json({status:'success',duplicate:true,folderUrl:folderLink(folder)});
  }
  return failed(result);
}
async function latest(binding,baseId,folder){
  const list=await spreadsheet(binding,baseId);
  if(list.status!=='success')return failed(list);
  if(!Array.isArray(resultData(list)?.sheets))return failed({status:'upstream_error'});
  const tab=tabs(list).sort((a,b)=>a.index-b.index)[0];
  if(!tab)return json({status:'empty',folderUrl:folderLink(folder),message:'Todavía no hay copias guardadas en tu Drive.'},404);
  const result=await invoke(binding,'get_spreadsheet_range',{spreadsheet_id:baseId,sheet_name:tab.title,range:'A7:A45',value_render_option:'UNFORMATTED_VALUE'});
  if(result.status!=='success')return failed(result);
  const values=resultData(result)?.values;
  if(!Array.isArray(values))return failed({status:'upstream_error'});
  try{
    const text=values.map(r=>Array.isArray(r)&&typeof r[0]==='string'?r[0]:'').join('');
    const copy=globalThis.Green79Database.parse(JSON.parse(text));
    if(copy)return json({status:'success',copy,folderUrl:folderLink(folder)});
  }catch{}
  return json({status:'invalid_backup',message:'La última copia no se pudo leer. Revisa el archivo en Drive.'},422);
}

async function backup(request,context,action){
  const origin=request.headers.get('origin');
  const expected=new URL(request.url).origin;
  if(request.method!=='POST')return json({status:'invalid_request'},405);
  if(origin!==expected)return json({status:'invalid_origin'},403);
  const id=playerId(request);
  if(!id)return json({status:'reauthentication_required',message:'Inicia sesión en Green79 para acceder a Drive.',connectPath},401);
  if(shareMode&&request.headers.get('x-green79-player')!==await playerScope(id)){
    return json({status:'session_changed',message:'La sesión cambió. Recarga Green79 antes de guardar o recuperar datos.'},409);
  }
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({status:'invalid_request'},415);
  let payload;
  try{payload=await readBounded(request);}
  catch(error){
    return json({status:'invalid_request',message:error instanceof RangeError?'La copia supera el tamaño admitido por Drive. Puedes descargarla como archivo.':'No se pudo leer la solicitud.'},error instanceof RangeError?413:400);
  }
  const binding=context?.props?.CONNECTORS;
  if(!binding?.invoke)return failed({status:'binding_unavailable'});
  const profile=await invoke(binding,'get_profile',{});
  if(profile.status!=='success')return failed(profile);
  const googleUser=resultData(profile);
  if(!googleUser?.id&&!googleUser?.email)return failed({status:'upstream_error'});
  const saving=action==='save';
  const copy=saving?globalThis.Green79Database.parse(payload):null;
  if(saving&&!copy)return json({status:'invalid_request',message:'La copia no tiene un formato válido de Green79.'},400);
  const destination=await backupDestination(binding,saving||action==='prepare');
  if(destination.error)return failed(destination.error);
  const {folder,base}=destination;
  if(action==='status'||action==='prepare')return json({status:'success',folderUrl:folderLink(folder)});
  if(!base)return json({status:'empty',folderUrl:folderLink(folder),message:'Todavía no hay copias guardadas en tu Drive.'},404);
  if(action==='latest')return latest(binding,base,folder);
  return save(binding,base,folder,copy);
}

function videoResponse(request,encoded){
  const body=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
  const length=body.byteLength;
  const headers={...privateHeaders,'Content-Type':'video/mp4','Accept-Ranges':'bytes'};
  const range=request.headers.get('range');
  if(request.method==='HEAD')return new Response(null,{headers:{...headers,'Content-Length':String(length)}});
  if(!range)return new Response(body,{headers:{...headers,'Content-Length':String(length)}});
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  const start=match?.[1]?Number(match[1]):Math.max(0,length-Number(match?.[2]));
  const end=match?.[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1;
  if(!match||!Number.isSafeInteger(start)||start>=length||end<start){
    return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+length}});
  }
  return new Response(body.subarray(start,end+1),{status:206,headers:{
    ...headers,'Content-Range':`bytes ${start}-${end}/${length}`,'Content-Length':String(end-start+1)
  }});
}

export default {
  async fetch(request,env,context){
    const url=new URL(request.url);
    const endpoint=url.pathname.match(/^\/api\/drive\/(save|latest|status|prepare)$/);
    if(endpoint)return backup(request,context,endpoint[1]);
    if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:privateHeaders});
    const key=url.pathname==='/'?'/index.html':url.pathname;
    const item=webAssets[key];
    if(!item)return new Response('Página no encontrada',{status:404,headers:privateHeaders});
    if(key.endsWith('.mp4'))return videoResponse(request,item);
    if(shareMode&&key==='/index.html'){
      const headers={...privateHeaders,'Content-Type':htmlType};
      if(request.method==='HEAD')return new Response(null,{headers});
      const id=playerId(request);
      if(!id)return new Response(entryMarkup,{headers});
      const markup=new TextDecoder().decode(Uint8Array.from(atob(item),ch=>ch.charCodeAt(0)));
      const scope=await playerScope(id);
      return new Response(markup.replace('</head>',`<meta id="green79-player" content="${scope}">\n</head>`),{headers});
    }
    const type=mime[key.split('.').pop()]??'application/octet-stream';
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(item),ch=>ch.charCodeAt(0)),{headers:{...privateHeaders,'Content-Type':type}});
  }
};

const drive='connector_5f3c8c41a1e54ad7a76272c89e2554fa';
const driveAccount='guillermo.giraldofac@gmail.com';
const baseId='1MRsRSNTn-cCFrkoqt2BK0sMCpeAcnuY_hruoRs9dC84';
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
    return json({status,message:'Conecta Google Drive con la cuenta indicada para continuar.',connectPath:'/signin-with-chatgpt?return_to=%2F%23handicap'},401);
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
const spreadsheet=binding=>invoke(binding,'get_spreadsheet_metadata',{spreadsheet_id:baseId});
function tabs(result){
  const list=resultData(result)?.sheets;
  return Array.isArray(list)?list.map(sheet=>sheet.properties).filter(x=>x&&tabPattern.test(x.title)):[];
}
const cell=value=>({userEnteredValue:typeof value==='number'?{numberValue:value}:{stringValue:value}});
const row=(...values)=>({values:values.map(cell)});
async function save(binding,payload){
  const validated=globalThis.Green79Database.parse(payload);
  if(!validated)return json({status:'invalid_request',message:'La copia no tiene un formato válido de Green79.'},400);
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
  const result=await invoke(binding,'batch_update_spreadsheet',{
    spreadsheet_id:baseId,requests:[
      {addSheet:{properties:{sheetId,title,index:1,gridProperties:{rowCount:Math.max(45,rows.length),columnCount:4,frozenRowCount:1},tabColorStyle:{rgbColor:{red:.25,green:.47,blue:.32}}}}},
      {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows,fields:'userEnteredValue'}},
      {repeatCell:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:4},cell:{userEnteredFormat:{backgroundColor:{red:.08,green:.24,blue:.17},textFormat:{fontSize:13,bold:true,foregroundColor:{red:1,green:1,blue:1}}}},fields:'userEnteredFormat'}},
      {updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:0,endIndex:2},properties:{pixelSize:285},fields:'pixelSize'}},
      {repeatCell:{range:{sheetId,startRowIndex:6,endRowIndex:rows.length,startColumnIndex:0,endColumnIndex:1},cell:{userEnteredFormat:{wrapStrategy:'CLIP'}},fields:'userEnteredFormat.wrapStrategy'}}
    ]
  });
  if(result.status==='success')return json({status:'success',savedAt:date});
  if(result.status==='tool_error'||result.status==='upstream_error'){
    const check=await spreadsheet(binding);
    if(check.status==='success'&&tabs(check).some(t=>t.title===title))return json({status:'success',duplicate:true});
  }
  return failed(result);
}
async function latest(binding){
  const list=await spreadsheet(binding);
  if(list.status!=='success')return failed(list);
  if(!Array.isArray(resultData(list)?.sheets))return failed({status:'upstream_error'});
  const tab=tabs(list).sort((a,b)=>a.index-b.index)[0];
  if(!tab)return json({status:'empty',message:'Todavía no hay copias guardadas en Drive.'},404);
  const result=await invoke(binding,'get_spreadsheet_range',{spreadsheet_id:baseId,sheet_name:tab.title,range:'A7:A45',value_render_option:'UNFORMATTED_VALUE'});
  if(result.status!=='success')return failed(result);
  const values=resultData(result)?.values;
  if(!Array.isArray(values))return failed({status:'upstream_error'});
  try{
    const text=values.map(r=>Array.isArray(r)&&typeof r[0]==='string'?r[0]:'').join('');
    const copy=globalThis.Green79Database.parse(JSON.parse(text));
    if(copy)return json({status:'success',copy});
  }catch{}
  return json({status:'invalid_backup',message:'La última copia no se pudo leer. Revisa el archivo en Drive.'},422);
}

async function backup(request,context,action){
  const origin=request.headers.get('origin');
  const expected=new URL(request.url).origin;
  if(request.method!=='POST')return json({status:'invalid_request'},405);
  if(origin!==expected)return json({status:'invalid_origin'},403);
  if(!request.headers.get('oai-authenticated-user-id')){
    return json({status:'reauthentication_required',message:'Abre el sitio privado e inicia sesión para acceder a Drive.',connectPath:'/signin-with-chatgpt?return_to=%2F%23handicap'},401);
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
  if(resultData(profile)?.email?.toLowerCase()!==driveAccount){
    return json({status:'wrong_account',message:'La conexión de Google Drive corresponde a otra cuenta.'},403);
  }
  if(action==='status')return json({status:'success'});
  if(action==='latest')return latest(binding);
  return save(binding,payload);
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
  fetch(request,env,context){
    const url=new URL(request.url);
    const endpoint=url.pathname.match(/^\/api\/drive\/(save|latest|status)$/);
    if(endpoint)return backup(request,context,endpoint[1]);
    if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:privateHeaders});
    const key=url.pathname==='/'?'/index.html':url.pathname;
    const item=webAssets[key];
    if(!item)return new Response('Página no encontrada',{status:404,headers:privateHeaders});
    if(key.endsWith('.mp4'))return videoResponse(request,item);
    const type=mime[key.split('.').pop()]??'application/octet-stream';
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(item),ch=>ch.charCodeAt(0)),{headers:{...privateHeaders,'Content-Type':type}});
  }
};

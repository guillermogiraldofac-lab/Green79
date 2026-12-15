(() => {
  'use strict';

  /*
   * Green79Sync: game records in a Google Sheets workbook, coach sharing, swing video backup and
   * automatic JSON backups. It only uses the drive.file scope: the workbook and the folders are
   * created by Green79, so the app can read and change them, and nothing else in the person's Drive.
   * Every request goes through Green79Drive's client (fetch on the web, the native bridge in the apps).
   */
  const sheetsApi='https://sheets.googleapis.com/v4/spreadsheets';
  const driveApi='https://www.googleapis.com/drive/v3';
  const uploadApi='https://www.googleapis.com/upload/drive/v3/files';
  const folderMime='application/vnd.google-apps.folder';
  const sheetMime='application/vnd.google-apps.spreadsheet';
  const workbookName='Green79 · Registro de juego';
  const workbookTag="appProperties has { key='green79Workbook' and value='v1' }";
  const videosName='Videos de swing';
  const videosTag="appProperties has { key='green79Videos' and value='v1' }";
  const maxVideoBytes=300*1024*1024;
  const quantum=256*1024; // resumable chunks must be multiples of 256 KiB, except the last one
  const nativeChunk=8*quantum;  // 2 MiB -> about 2.8 MB of base64 per bridge message
  const webChunk=32*quantum;    // 8 MiB
  const maxBatchChars=3_000_000;
  const autoDelay=20_000;
  const finishDelay=1_500;
  const validId=id=>typeof id==='string'&&/^[\w-]{8,120}$/.test(id);
  const validPermission=id=>typeof id==='string'&&/^[\w-]{1,120}$/.test(id);
  const validEmail=value=>typeof value==='string'&&value.length<=254&&/^[^\s@"'<>,;]+@[^\s@"'<>,;]+\.[^\s@"'<>,;]+$/.test(value);
  const sessionPattern=/^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?(?:uploadType=resumable&)?upload_id=[\w.-]{8,512}$/;

  const sheets={
    rounds:{id:1,title:'Rondas',key:true,headers:['ID ronda','Fecha','Campo','Salida','Jugador','Hoyos','Hoyos jugados','Golpes','Par jugado','Resultado vs par','Putts','Penalizaciones','Calles acertadas','Calles posibles','Greens en regulación','Greens registrados','3 putts','Estado','Actualizado']},
    holes:{id:2,title:'Hoyos',key:true,headers:['ID ronda','Fecha','Campo','Jugador','Hoyo','Par','Distancia (m)','Índice de dificultad','Golpes','Resultado vs par','Putts','Penalizaciones','Calle','Green en regulación','Salida de búnker','Primer putt (m)','Palos usados','Notas']},
    shots:{id:3,title:'Golpes',key:true,headers:['ID ronda','Fecha','Campo','Jugador','Hoyo','Golpe','Palo','Desde','Tipo de swing','Vuelo (m)','Distancia total (m)','Distancia al objetivo (m)','Resultado','Contacto','Notas']},
    stats:{id:4,title:'Estadísticas',key:false,headers:[]},
    players:{id:5,title:'Jugadores',key:false,headers:['Jugador','Rondas','Hoyos jugados','Primera ronda','Última ronda','Mano','Unidad preferida']}
  };
  const dataSheets=['rounds','holes','shots'];
  const statsHeaders=['Jugador','Rondas','Hoyos jugados','Golpes','Par jugado','Resultado vs par','Promedio vs par por hoyo','Proyección a 18 hoyos','Putts por hoyo','Calles (%)','Greens en regulación (%)','3 putts','Penalizaciones','Salidas de búnker logradas (%)'];
  const clubHeaders=['Jugador','Palo','Golpes registrados','Golpes completos con vuelo','Vuelo mediano (m)','Distancia total media (m)','En objetivo (%)'];

  // ---------- Pure helpers (exported for tests) ----------

  const round1=value=>Number.isFinite(value)?Math.round(value*10)/10:null;
  const percent=(part,total)=>total?round1(part*100/total):null;
  const text=(value,max=5000)=>value===null||value===undefined?'':String(value).slice(0,max);
  function cell(value){
    if(typeof value==='number'&&Number.isFinite(value))return {userEnteredValue:{numberValue:value}};
    if(value===null||value===undefined||value==='')return {};
    // stringValue is stored literally: a leading "=" never becomes a formula.
    return {userEnteredValue:{stringValue:text(value)}};
  }
  const row=(values,bold=false)=>({values:values.map(value=>bold?{...cell(value),userEnteredFormat:{textFormat:{bold:true}}}:cell(value))});
  const stamp=(date=new Date())=>{
    const pad=n=>String(n).padStart(2,'0');
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  /**
   * Players of a round: the profile owner first (round.holes), then the companions in
   * round.players ({id,name,hcp,scores:{[holeNum]:{strokes,putts,penalties}}}), whose
   * per-hole scores are turned into hole rows. Rounds without companions give one player.
   */
  function playersOf(round,fallbackName='Jugador'){
    const holes=Array.isArray(round?.holes)?round.holes:[];
    const owner={id:'perfil',name:text(fallbackName,100)||'Jugador',holes};
    const companions=Array.isArray(round?.players)?round.players.filter(p=>p&&typeof p==='object'):[];
    return [owner,...companions.map((p,i)=>({
      id:text(p.id??'jugador-'+(i+1),100),
      name:text(p.name??'Jugador '+(i+2),100)||'Jugador '+(i+2),
      holes:holes.map(h=>{
        const s=p.scores?.[h.num]??{};
        const strokes=Number.isInteger(s.strokes)?s.strokes:null;
        return {num:h.num,par:h.par,distance:h.distance??null,strokes,putts:Number.isInteger(s.putts)?s.putts:null,
          penalties:Number.isInteger(s.penalties)?s.penalties:0,fir:'',gir:'',sand:'',firstPutt:null,notes:'',shots:[],saved:strokes!==null};
      })
    }))];
  }

  function golf(){return globalThis.Golf??{};}
  const label=(map,key)=>key?(golf()[map]?.[key]??key):'';
  const clubName=id=>id?(golf().clubs?.find(c=>c.id===id)?.name??id):'';
  const lieName=id=>id?(golf().scenes?.find(s=>s.id===id)?.name??id):'';
  const recorded=h=>h&&(h.saved||h.strokes!==null&&h.strokes!==undefined||(Array.isArray(h.shots)&&h.shots.length>0));

  function summary(holes){
    if(typeof golf().summarize==='function')return golf().summarize(holes);
    const played=holes.filter(h=>h.saved);
    return {played:played.length,strokes:played.reduce((t,h)=>t+(h.strokes??0),0),par:played.reduce((t,h)=>t+h.par,0),
      delta:0,penalties:0,putts:0,putting:0,gir:0,greens:0,fir:0,fairways:0,threePutts:0,sand:0,sandAttempts:0,shots:played.flatMap(h=>h.shots??[])};
  }

  /** Rows for one round in the three data sheets. Column A always holds the round id. */
  function roundRows(round,fallbackName){
    const out={rounds:[],holes:[],shots:[]};
    const updated=stamp();
    const tee=round.courseProfile?.tee??'';
    for(const player of playersOf(round,fallbackName)){
      const s=summary(player.holes);
      out.rounds.push([round.id,round.date,round.course,tee,player.name,round.size,s.played,s.played?s.strokes:null,s.played?s.par:null,
        s.played?s.strokes-s.par:null,s.putting?s.putts:null,s.played?s.penalties:null,s.fairways?s.fir:null,s.fairways||null,
        s.greens?s.gir:null,s.greens||null,s.putting?s.threePutts:null,round.complete?'Completa':'En juego',updated]);
      player.holes.forEach((h,index)=>{
        if(!recorded(h))return;
        const num=h.num??index+1;
        const si=round.courseProfile?.holes?.[num-1]?.si??null;
        const shots=Array.isArray(h.shots)?h.shots:[];
        out.holes.push([round.id,round.date,round.course,player.name,num,h.par,round1(h.distance),si,h.strokes??null,
          h.strokes!==null&&h.strokes!==undefined?h.strokes-h.par:null,h.putts??null,h.penalties??null,label('fairways',h.fir),
          label('girs',h.gir),label('bunkerResults',h.sand),round1(h.firstPutt),shots.map(x=>clubName(x.club)).join(', '),h.notes??'']);
        shots.forEach((shot,order)=>{
          out.shots.push([round.id,round.date,round.course,player.name,num,order+1,clubName(shot.club),lieName(shot.lie),
            label('swings',shot.swing),round1(shot.carry),round1(shot.total),round1(shot.remaining),label('results',shot.result),
            label('contacts',shot.contact),shot.notes??'']);
        });
      });
    }
    return out;
  }

  /** Aggregated statistics and the player list for the whole state. */
  function statistics(state,fallbackName){
    const people=new Map();
    for(const round of state.rounds??[]){
      for(const player of playersOf(round,fallbackName)){
        const key=player.name.toLowerCase();
        if(!people.has(key))people.set(key,{name:player.name,rounds:0,dates:[],holes:[],profile:key===String(fallbackName).toLowerCase()});
        const entry=people.get(key);
        if(player.holes.some(h=>h.saved)){entry.rounds++;entry.dates.push(round.date);}
        entry.holes.push(...player.holes);
      }
    }
    const stats=[row(statsHeaders,true)], clubs=[row(clubHeaders,true)], players=[row(sheets.players.headers,true)];
    const list=golf().clubs??[];
    for(const entry of people.values()){
      const s=summary(entry.holes);
      stats.push(row([entry.name,entry.rounds,s.played,s.played?s.strokes:null,s.played?s.par:null,s.played?s.strokes-s.par:null,
        s.played?round1((s.strokes-s.par)/s.played):null,s.played>=9?round1(s.strokes/s.played*18):null,
        s.putting?round1(s.putts/s.putting):null,percent(s.fir,s.fairways),percent(s.gir,s.greens),s.putting?s.threePutts:null,
        s.played?s.penalties:null,percent(s.sand,s.sandAttempts)]));
      if(typeof golf().clubStats==='function'){
        for(const club of list){
          const c=golf().clubStats(s.shots,club.id);
          if(!c.used)continue;
          clubs.push(row([entry.name,club.name,c.used,c.sample,round1(c.carry),round1(c.total),percent(c.onTarget,c.recorded)]));
        }
      }
      const dates=entry.dates.slice().sort();
      players.push(row([entry.name,entry.rounds,s.played,dates[0]??'',dates.at(-1)??'',
        entry.profile?(state.prefs?.hand==='left'?'Zurdo':'Diestro'):'',
        entry.profile?(state.prefs?.unit==='yd'?'Yardas':'Metros'):'']));
    }
    const statsRows=[...stats,row([]),...clubs,row([]),row(['Actualizado',stamp()])];
    return {stats:statsRows,players};
  }

  /** FNV-1a fingerprint, used to know which rounds changed since the last sync. */
  function fingerprint(value){
    const raw=JSON.stringify(value);
    let hash=0x811c9dc5;
    for(let i=0;i<raw.length;i++){hash^=raw.charCodeAt(i);hash=Math.imul(hash,0x01000193)>>>0;}
    return hash.toString(16)+':'+raw.length;
  }

  /** Spanish status line for the interface. */
  function describe(status,now=Date.now()){
    if(!status)return '';
    switch(status.state){
      case 'syncing': return 'Sincronizando con Google…';
      case 'pending': return 'Pendiente de sincronizar';
      case 'disconnected': return 'Conecta Google Drive para sincronizar.';
      case 'off': return 'Sincronización automática desactivada';
      case 'error': return 'Error al sincronizar'+(status.message?': '+status.message:'');
      case 'synced': {
        const minutes=Math.max(0,Math.floor((now-status.at)/60_000));
        if(minutes<1)return 'Sincronizado hace un momento';
        if(minutes<60)return `Sincronizado hace ${minutes} min`;
        const hours=Math.floor(minutes/60);
        if(hours<24)return `Sincronizado hace ${hours} h`;
        return 'Sincronizado el '+new Date(status.at).toLocaleDateString('es-CO',{day:'numeric',month:'short'});
      }
      default: return '';
    }
  }

  // ---------- Instance ----------

  /**
   * @param {object} options
   * @param {object} options.drive Instance from Green79Drive.create (uses drive.client).
   * @param {() => string} [options.playerName] Name for rounds without `players`.
   * @param {Storage} [options.storage] Where the auto-sync preference and fingerprints live.
   * @param {() => string} [options.storageKey] Per-profile prefix for that storage.
   * @param {{set:Function,clear:Function}} [options.timers]
   */
  function create(options){
    const drive=options.drive;
    const client=drive.client;
    const storage=options.storage??null;
    const timers=options.timers??{set:(fn,ms)=>setTimeout(fn,ms),clear:id=>clearTimeout(id)};
    const wait=options.wait??(ms=>new Promise(resolve=>timers.set(resolve,ms)));
    const playerName=()=>{try{return options.playerName?.()||'Jugador';}catch{return 'Jugador';}};
    const prefix=()=>{try{return (options.storageKey?.()||'green79')+':sync';}catch{return 'green79:sync';}};
    const listeners=new Set();
    let workbook=null, videos=null, cachedFor='';
    let latest=null, timer=null, chain=Promise.resolve();
    let current={state:'idle',at:0,message:''};
    const completed=new Map();

    // ----- status -----
    function emit(state,message=''){
      current={state,at:Date.now(),message,workbookUrl:workbook?.url??''};
      for(const listener of listeners){try{listener(current);}catch{}}
    }
    function on(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
    function status(){return current;}
    drive.onChange?.(state=>{
      if(!state.connected){workbook=null;videos=null;cachedFor='';emit('disconnected');}
      else if(latest&&auto())schedule(finishDelay);
    });

    // ----- storage -----
    function read(name,fallback){
      try{const raw=storage?.getItem(prefix()+':'+name);return raw===null||raw===undefined?fallback:JSON.parse(raw);}catch{return fallback;}
    }
    function write(name,value){try{storage?.setItem(prefix()+':'+name,JSON.stringify(value));}catch{}}
    function auto(){return read('auto',true)!==false;}
    function setAuto(enabled){
      write('auto',Boolean(enabled));
      if(!enabled){if(timer!==null)timers.clear(timer);timer=null;emit('off');}
      else if(latest)schedule(finishDelay);
    }

    function serial(task){
      const run=chain.then(task,task);
      chain=run.catch(()=>{});
      return run;
    }
    function account(){
      const id=client.accountId();
      if(!id)throw new Error('Conecta tu Google Drive para continuar.');
      if(cachedFor!==id){workbook=null;videos=null;cachedFor=id;}
      return id;
    }
    const json=async response=>{try{return await response.json();}catch{return {};}};
    const post=(url,body,extra={})=>client.request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),...extra});

    async function rootFolders(){return client.folders();}
    function inFolders(items){return '('+items.map(folder=>"'"+folder.id+"' in parents").join(' or ')+')';}

    // ----- workbook -----
    async function sheetProperties(id){
      const response=await client.request(sheetsApi+'/'+id+'?'+new URLSearchParams({fields:'sheets.properties(sheetId,title)'}),{allow:[404]});
      if(response.status===404)return null;
      const data=await json(response);
      return (data.sheets??[]).map(sheet=>sheet.properties).filter(p=>p&&Number.isInteger(p.sheetId));
    }

    function setupRequests(existing,fresh){
      const requests=[];
      const taken=new Set(existing.map(p=>p.sheetId));
      const titles=new Set(existing.map(p=>p.title));
      let spare=Math.max(100,...taken)+1;
      for(const sheet of Object.values(sheets)){
        if(titles.has(sheet.title))continue;
        // Our fixed id, or a free one when the person already uses it (Sheets rejects duplicates).
        const sheetId=taken.has(sheet.id)?spare++:sheet.id;
        taken.add(sheetId);
        requests.push({addSheet:{properties:{sheetId,title:sheet.title,gridProperties:{frozenRowCount:1}}}});
        if(sheet.headers.length){
          requests.push({updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},
            rows:[row(sheet.headers,true)],fields:'userEnteredValue,userEnteredFormat.textFormat.bold'}});
        }
        if(sheet.key){
          // Column A holds the round id that makes syncRound idempotent; the coach does not need it.
          requests.push({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:0,endIndex:1},
            properties:{hiddenByUser:true},fields:'hiddenByUser'}});
        }
      }
      if(fresh){
        // A new spreadsheet starts with one default sheet; remove it after adding ours.
        for(const p of existing)if(!Object.values(sheets).some(s=>s.title===p.title))requests.push({deleteSheet:{sheetId:p.sheetId}});
      }
      return requests;
    }

    async function findOrCreateWorkbook(){
      const roots=await rootFolders();
      const query=`${inFolders(roots)} and ${workbookTag} and mimeType = '${sheetMime}' and 'me' in owners and trashed = false`;
      const {items}=await client.files(query,'id,webViewLink','createdTime');
      if(items.length)return {id:items[0].id,link:items[0].webViewLink,fresh:false};
      const created=await json(await post(driveApi+'/files?fields=id,webViewLink',{
        name:workbookName,mimeType:sheetMime,parents:[roots[0].id],appProperties:{green79Workbook:'v1'}
      }));
      if(!validId(created.id))throw new Error('Google no devolvió la hoja de cálculo de Green79.');
      return {id:created.id,link:created.webViewLink,fresh:true};
    }

    /** Creates or finds "Green79 · Registro de juego" and repairs missing sheets. */
    function ensureWorkbook(){return serial(()=>workbookStep());}
    async function workbookStep(){
      account();
      if(workbook)return workbook;
      for(let attempt=0;attempt<2;attempt++){
        const found=await findOrCreateWorkbook();
        let properties=await sheetProperties(found.id);
        if(!properties)continue; // deleted between the search and the read
        const requests=setupRequests(properties,found.fresh);
        if(requests.length){
          await post(sheetsApi+'/'+found.id+':batchUpdate',{requests});
          properties=await sheetProperties(found.id);
          if(!properties)continue;
        }
        const ids=new Map(properties.map(p=>[p.title,p.sheetId]));
        const link=typeof found.link==='string'&&/^https:\/\/docs\.google\.com\//.test(found.link)?found.link:
          'https://docs.google.com/spreadsheets/d/'+found.id+'/edit';
        const email=client.email();
        workbook={id:found.id,created:found.fresh,
          url:email&&!link.includes('authuser=')?link+(link.includes('?')?'&':'?')+'authuser='+encodeURIComponent(email):link,
          sheets:Object.fromEntries(Object.entries(sheets).map(([key,sheet])=>[key,{sheetId:ids.get(sheet.title),title:sheet.title}]))};
        return workbook;
      }
      throw new Error('No se pudo abrir la hoja de cálculo de Green79.');
    }

    // ----- rows -----
    function deleteRequests(sheetId,indexes){
      const sorted=[...indexes].sort((a,b)=>b-a);
      const requests=[];
      for(let i=0;i<sorted.length;){
        let end=sorted[i]+1,start=sorted[i];
        i++;
        while(i<sorted.length&&sorted[i]===start-1){start=sorted[i];i++;}
        requests.push({deleteDimension:{range:{sheetId,dimension:'ROWS',startIndex:start,endIndex:end}}});
      }
      return requests;
    }

    async function keyColumns(book){
      const params=new URLSearchParams({majorDimension:'COLUMNS'});
      for(const key of dataSheets)params.append('ranges',`'${book.sheets[key].title}'!A2:A`);
      const response=await client.request(sheetsApi+'/'+book.id+'/values:batchGet?'+params,{allow:[404]});
      if(response.status===404){workbook=null;throw new Error('La hoja de cálculo de Green79 ya no está disponible. Vuelve a sincronizar.');}
      const data=await json(response);
      return dataSheets.map((key,index)=>data.valueRanges?.[index]?.values?.[0]??[]);
    }

    function batches(requests){
      const groups=[];let group=[],size=0;
      for(const request of requests){
        const length=JSON.stringify(request).length;
        if(group.length&&size+length>maxBatchChars){groups.push(group);group=[];size=0;}
        group.push(request);size+=length;
      }
      if(group.length)groups.push(group);
      return groups;
    }

    function appendRequests(sheetId,rows){
      const requests=[];
      for(let i=0;i<rows.length;i+=400){
        requests.push({appendCells:{sheetId,rows:rows.slice(i,i+400).map(values=>row(values)),fields:'userEnteredValue'}});
      }
      return requests;
    }

    /**
     * Rewrites the rows of the given rounds (deleted rounds only lose their rows) and the
     * statistics. reset=true clears every data row first (used by syncAll).
     */
    async function writeRounds(state,ids,reset=false){
      const book=await workbookStep();
      const wanted=new Set(ids);
      const requests=[];
      if(reset){
        for(const key of dataSheets){
          requests.push({updateCells:{range:{sheetId:book.sheets[key].sheetId,startRowIndex:1},fields:'userEnteredValue'}});
        }
      }else{
        const columns=await keyColumns(book);
        dataSheets.forEach((key,index)=>{
          const rows=[];
          columns[index].forEach((value,i)=>{if(wanted.has(String(value)))rows.push(i+1);});
          requests.push(...deleteRequests(book.sheets[key].sheetId,rows));
        });
      }
      const fresh={rounds:[],holes:[],shots:[]};
      for(const round of state.rounds??[]){
        if(!reset&&!wanted.has(round.id))continue;
        const rows=roundRows(round,playerName());
        for(const key of dataSheets)fresh[key].push(...rows[key]);
      }
      for(const key of dataSheets)requests.push(...appendRequests(book.sheets[key].sheetId,fresh[key]));
      const {stats,players}=statistics(state,playerName());
      requests.push({updateCells:{range:{sheetId:book.sheets.stats.sheetId},rows:stats,fields:'userEnteredValue,userEnteredFormat.textFormat.bold'}});
      requests.push({updateCells:{range:{sheetId:book.sheets.players.sheetId},rows:players,fields:'userEnteredValue,userEnteredFormat.textFormat.bold'}});
      for(const group of batches(requests)){
        const response=await post(sheetsApi+'/'+book.id+':batchUpdate',{requests:group},{allow:[404]});
        if(response.status===404){workbook=null;throw new Error('La hoja de cálculo de Green79 ya no está disponible. Vuelve a sincronizar.');}
      }
      return {workbookUrl:book.url,rounds:fresh.rounds.length,holes:fresh.holes.length,shots:fresh.shots.length};
    }

    /** Idempotent: deletes this round's rows (if any) and writes them again. */
    function syncRound(state,roundId){
      return serial(async()=>{
        emit('syncing');
        try{
          const result=await writeRounds(state,[roundId]);
          const memo=read('rounds',{});
          const rounds=memo.workbook===workbook.id?{...memo.rounds}:{};
          const round=(state.rounds??[]).find(r=>r.id===roundId);
          if(round)rounds[roundId]=fingerprint([round,playerName()]);else delete rounds[roundId];
          write('rounds',{workbook:workbook.id,account:client.accountId(),rounds});
          emit('synced');
          return result;
        }catch(error){emit('error',error.message);throw error;}
      });
    }

    /** Rewrites the whole workbook from the local data. */
    function syncAll(state){
      return serial(async()=>{
        emit('syncing');
        try{
          const result=await writeRounds(state,[],true);
          workbook.created=false;
          write('rounds',{workbook:workbook.id,account:client.accountId(),
            rounds:Object.fromEntries((state.rounds??[]).map(r=>[r.id,fingerprint([r,playerName()])]))});
          emit('synced');
          return result;
        }catch(error){emit('error',error.message);throw error;}
      });
    }

    // ----- coach sharing -----
    async function videoFolderStep(){
      account();
      if(videos)return videos;
      const roots=await rootFolders();
      const query=`${inFolders(roots)} and ${videosTag} and mimeType = '${folderMime}' and 'me' in owners and trashed = false`;
      const {items}=await client.files(query,'id','createdTime');
      if(items.length){videos={id:items[0].id};return videos;}
      const created=await json(await post(driveApi+'/files?fields=id',{
        name:videosName,mimeType:folderMime,parents:[roots[0].id],appProperties:{green79Videos:'v1'}
      }));
      if(!validId(created.id))throw new Error('Google Drive no devolvió la carpeta de videos.');
      videos={id:created.id};
      return videos;
    }

    /**
     * Shares the workbook and the swing video folder with a coach.
     * role: 'reader' (solo lectura) or 'commenter' (puede comentar).
     */
    function shareWithCoach(email,role='reader'){
      return serial(async()=>{
        const address=String(email??'').trim();
        if(!validEmail(address))throw new Error('Escribe un correo válido para tu entrenador.');
        if(role!=='reader'&&role!=='commenter')throw new Error('Elige si tu entrenador puede ver o comentar.');
        if(address.toLowerCase()===client.email().toLowerCase())throw new Error('Ese correo es el de tu propia cuenta.');
        const book=await workbookStep();
        const folder=await videoFolderStep();
        const params=new URLSearchParams({sendNotificationEmail:'true',fields:'id,type,role,emailAddress,displayName',
          emailMessage:'Te comparto mi registro de juego de Green79 (rondas, hoyos, golpes y estadísticas) y mis videos de swing.'});
        let permission=null;
        for(const id of [book.id,folder.id]){
          const response=await post(driveApi+'/files/'+id+'/permissions?'+params,{type:'user',role,emailAddress:address},{allow:[400]});
          if(response.status===400)throw new Error('Google no aceptó ese correo. Revisa que esté bien escrito.');
          permission??=await json(response);
        }
        if(!validPermission(permission?.id))throw new Error('Google Drive no confirmó el acceso compartido.');
        return {id:permission.id,email:permission.emailAddress||address,name:permission.displayName||'',role:permission.role||role};
      });
    }

    function listShares(){
      return serial(async()=>{
        const book=await workbookStep();
        const folder=await videoFolderStep();
        const found=new Map();
        for(const id of [book.id,folder.id]){
          const params=new URLSearchParams({fields:'permissions(id,type,role,emailAddress,displayName)',pageSize:'100'});
          const data=await json(await client.request(driveApi+'/files/'+id+'/permissions?'+params));
          for(const p of data.permissions??[]){
            if(p.type!=='user'||p.role==='owner'||!validPermission(p.id)||found.has(p.id))continue;
            found.set(p.id,{id:p.id,email:p.emailAddress||'',name:p.displayName||'',role:p.role});
          }
        }
        return [...found.values()];
      });
    }

    function removeShare(permissionId){
      return serial(async()=>{
        if(!validPermission(permissionId))throw new Error('No se encontró ese acceso compartido.');
        const book=await workbookStep();
        const folder=await videoFolderStep();
        for(const id of [book.id,folder.id]){
          await client.request(driveApi+'/files/'+id+'/permissions/'+permissionId,{method:'DELETE',allow:[404]});
        }
        return true;
      });
    }

    // ----- swing videos -----
    /**
     * Resumable upload to Green79/Videos de swing.
     * @param {Blob|File} file video/* up to 300 MB
     * @param {{club?:string,phase?:string,notes?:string,recordedAt?:string}} meta
     * @param {(fraction:number)=>void} [onProgress]
     */
    function uploadVideo(file,meta={},onProgress){
      return serial(async()=>{
        if(!file||typeof file.size!=='number'||typeof file.slice!=='function')throw new Error('Elige un video para guardar.');
        const mime=String(file.type||'').split(';')[0].trim().toLowerCase();
        if(!/^video\/[a-z0-9.+-]+$/.test(mime))throw new Error('Solo se pueden guardar videos.');
        if(!file.size)throw new Error('El video está vacío.');
        if(file.size>maxVideoBytes)throw new Error('El video supera 300 MB. Recórtalo o grábalo con menor resolución.');
        const folder=await videoFolderStep();
        const when=meta.recordedAt?new Date(meta.recordedAt):new Date();
        const extension=(String(file.name||'').match(/\.([a-z0-9]{2,5})$/i)?.[1]??(mime.split('/')[1]==='quicktime'?'mov':mime.split('/')[1]??'mp4')).toLowerCase();
        const club=meta.club?clubName(meta.club):'';
        const name=('Swing '+stamp(Number.isFinite(when.getTime())?when:new Date()).replace(':','-')+(club?' · '+club:'')+'.'+extension).slice(0,200);
        const appProperties={green79Video:'v1'};
        if(typeof meta.club==='string'&&/^[a-z0-9]{1,12}$/.test(meta.club))appProperties.green79Club=meta.club;
        const metadata={name,mimeType:mime,parents:[folder.id],appProperties};
        const description=[club&&'Palo: '+club,meta.phase&&'Fase: '+meta.phase,meta.notes].filter(Boolean).join('\n');
        if(description)metadata.description=text(description,2000);
        const start=await post(uploadApi+'?uploadType=resumable',metadata);
        const sessionUrl=start.headers.get('Location')??'';
        if(!sessionPattern.test(sessionUrl))throw new Error('Google Drive no inició la subida del video.');
        const size=file.size;
        const chunk=client.native?nativeChunk:webChunk;
        let offset=0,failures=0;
        const progress=value=>{try{onProgress?.(Math.min(1,value));}catch{}};
        const confirmed=range=>{const match=/^bytes=0-(\d+)$/.exec(range||'');return match?Number(match[1])+1:null;};
        const fatal=error=>/Conecta|autorización|admitid/.test(error?.message??'');
        const ask=()=>client.uploadChunk(sessionUrl,`bytes */${size}`,null).catch(error=>{if(fatal(error))throw error;return null;});
        const done=result=>{
          let data={};try{data=JSON.parse(result.body||'{}');}catch{}
          if(!validId(data.id))throw new Error('Google Drive no confirmó el video.');
          progress(1);
          return {id:data.id,name:data.name||name,url:'https://drive.google.com/file/d/'+data.id+'/view'};
        };
        progress(0);
        for(;;){
          const end=Math.min(size,offset+chunk);
          let result;
          try{
            result=await client.uploadChunk(sessionUrl,`bytes ${offset}-${end-1}/${size}`,file.slice(offset,end));
          }catch(error){
            if(fatal(error)||++failures>4)throw error;
            result={status:0};
          }
          if(result.status===200||result.status===201)return done(result);
          if(result.status===308){
            // Without a readable Range header (CORS on the web), Google kept the chunk we just sent.
            offset=confirmed(result.range)??(result.range?offset:end);
            failures=0;
            progress(offset/size);
            continue;
          }
          if(result.status===404||result.status===410)throw new Error('La subida del video venció. Vuelve a intentarlo.');
          if(result.status===403)throw new Error('Google Drive rechazó el video. Revisa el espacio disponible en tu cuenta.');
          const retry=result.status===0||result.status===429||result.status>=500;
          if(!retry||(result.status!==0&&++failures>4))throw new Error('Google Drive no confirmó el video. Vuelve a intentarlo.');
          await wait(1000*2**failures);
          // Ask Google how much it kept before sending again.
          const check=await ask();
          if(check?.status===200||check?.status===201)return done(check);
          if(check?.status===308){offset=confirmed(check.range)??0;progress(offset/size);}
          else if(check?.status===404||check?.status===410)throw new Error('La subida del video venció. Vuelve a intentarlo.');
        }
      });
    }

    // ----- automatic backup -----
    function schedule(delay=autoDelay){
      if(timer!==null)timers.clear(timer);
      timer=timers.set(()=>{timer=null;void flush().catch(()=>{});},delay);
    }

    /**
     * Call after every local save. Debounced: runs 20 s after the last change, or right away
     * (1.5 s) when a round was just finished.
     */
    function notifyChange(state){
      latest=state;
      if(!auto()){emit('off');return;}
      let finished=false;
      for(const round of state?.rounds??[]){
        const was=completed.get(round.id);
        if(round.complete&&was===false)finished=true;
        completed.set(round.id,Boolean(round.complete));
      }
      if(!drive.status?.().connected){emit('disconnected');return;}
      emit('pending');
      schedule(finished?finishDelay:autoDelay);
    }

    /**
     * JSON backup (deduplicated by digest in Green79Drive.save) + changed rounds in the workbook.
     * Runs even when automatic sync is off (for the "Sincronizar ahora" button).
     */
    function flush(state){
      if(state)latest=state;
      if(timer!==null){timers.clear(timer);timer=null;}
      return serial(async()=>{
        const state=latest;
        if(!state)return null;
        if(!drive.status?.().connected){emit('disconnected');return null;}
        emit('syncing');
        try{
          const backup=await drive.save(globalThis.Green79Database.snapshot(state));
          const book=await workbookStep();
          const memo=read('rounds',{});
          const known=memo.workbook===book.id&&memo.account===client.accountId()&&!book.created?memo.rounds??{}:null;
          const prints=new Map((state.rounds??[]).map(r=>[r.id,fingerprint([r,playerName()])]));
          let written=null;
          if(!known){
            written=await writeRounds(state,[],true);
          }else{
            const changed=[...prints].filter(([id,print])=>known[id]!==print).map(([id])=>id);
            const removed=Object.keys(known).filter(id=>!prints.has(id));
            if(changed.length+removed.length>25)written=await writeRounds(state,[],true);
            else if(changed.length||removed.length)written=await writeRounds(state,[...changed,...removed]);
          }
          workbook.created=false;
          write('rounds',{workbook:book.id,account:client.accountId(),rounds:Object.fromEntries(prints)});
          emit('synced');
          return {backup,sheet:written,workbookUrl:book.url};
        }catch(error){emit('error',error.message);throw error;}
      });
    }

    function workbookUrl(){return workbook?.url??'';}

    return {ensureWorkbook,syncRound,syncAll,shareWithCoach,listShares,removeShare,uploadVideo,
      notifyChange,flush,setAuto,auto,on,status,workbookUrl};
  }

  let active=null;
  const delegate=name=>(...args)=>{
    if(!active)return Promise.reject(new Error('Conecta tu Google Drive para continuar.'));
    return active[name](...args);
  };
  globalThis.Green79Sync={
    create,
    /** Sets the instance used by the top-level shortcuts below. */
    use(instance){active=instance;return instance;},
    ensureWorkbook:delegate('ensureWorkbook'),syncRound:delegate('syncRound'),syncAll:delegate('syncAll'),
    shareWithCoach:delegate('shareWithCoach'),listShares:delegate('listShares'),removeShare:delegate('removeShare'),
    uploadVideo:delegate('uploadVideo'),
    describe,
    limits:{maxVideoBytes,nativeChunk,webChunk},
    _test:{roundRows,statistics,playersOf,fingerprint,cell,sessionPattern}
  };
})();

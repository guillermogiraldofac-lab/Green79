(() => {
  'use strict';

  const oauthScope='https://www.googleapis.com/auth/drive.file';
  const clientLibrary='https://accounts.google.com/gsi/client';
  const api='https://www.googleapis.com/drive/v3';
  const uploadApi='https://www.googleapis.com/upload/drive/v3/files';
  const folderMime='application/vnd.google-apps.folder';
  const jsonMime='application/json';
  const rootFolderQuery=`name = 'Green79' and mimeType = '${folderMime}' and 'root' in parents and 'me' in owners and trashed = false`;
  const backupTag="appProperties has { key='green79Backup' and value='v1' }";
  const maxBackupSize=4_500_000;
  // Refresh the access token this long before Google says it expires.
  const refreshMargin=5*60_000;
  const validId=id=>typeof id==='string'&&/^[\w-]{8,120}$/.test(id);
  const validEmail=value=>typeof value==='string'&&value.length<=254&&/^[^\s@"'<>]+@[^\s@"'<>]+$/.test(value);
  const folderLink=(id,email)=>'https://drive.google.com/drive/folders/'+id+(email?'?authuser='+encodeURIComponent(email):'');
  const expired='Conecta tu Google Drive para continuar.';
  const lapsed='La autorización de Google venció. Vuelve a conectar Drive.';
  let libraryPromise;

  function load(){
    if(globalThis.google?.accounts?.oauth2)return Promise.resolve();
    if(!libraryPromise){
      libraryPromise=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=clientLibrary;
        script.async=true;
        const timer=setTimeout(()=>finish(false),15000);
        function finish(ok){
          clearTimeout(timer);
          if(ok){resolve();return;}
          script.remove();
          reject(new Error('Google no respondió. Revisa tu conexión y abre de nuevo Copias de seguridad.'));
        }
        script.onload=()=>finish(Boolean(globalThis.google?.accounts?.oauth2));
        script.onerror=()=>finish(false);
        document.head.append(script);
      }).catch(error=>{libraryPromise=null;throw error;});
    }
    return libraryPromise;
  }

  /**
   * Google Identity Services token client. With silent=true it asks with prompt '' and the
   * remembered account as login_hint: Google only shows UI if consent is still missing.
   * Browsers may still block that window when no user gesture is active.
   */
  function requestGoogleToken(clientId,{silent=false,hint=''}={}){
    return new Promise((resolve,reject)=>{
      const oauth=globalThis.google?.accounts?.oauth2;
      if(!oauth){reject(new Error('Google no respondió. Revisa tu conexión y abre de nuevo Copias de seguridad.'));return;}
      const config={
        client_id:clientId,scope:oauthScope,include_granted_scopes:false,
        callback:result=>{
          if(result.error||!result.access_token||!oauth.hasGrantedAllScopes(result,oauthScope)){
            reject(new Error('Google Drive requiere tu autorización para crear y leer las copias de Green79.'));
          }else resolve(result);
        },
        error_callback:error=>{
          reject(new Error(error.type==='popup_failed_to_open'?'Abre Green79 en Chrome o Safari y permite la ventana de Google.':'Se cerró la ventana de Google. Puedes volver a intentarlo.'));
        }
      };
      if(hint)config.login_hint=hint;
      const client=oauth.initTokenClient(config);
      client.requestAccessToken({prompt:silent?'':'select_account'});
    });
  }

  /**
   * @param {string} clientId Web OAuth client (only used outside the native apps).
   * @param {object|null} host window.Green79Host in the Android/iOS apps.
   * @param {{memory?:{get():string|null,set(email:string):void,clear():void}}} options
   *   memory remembers the account e-mail (never a token) per Green79 profile so the app can
   *   reconnect silently the next time.
   */
  function create(clientId,host=null,options={}){
    const memory=options.memory??null;
    let session=null; // {token?, expires}
    let account=null; // {id,email,label}
    let epoch=null;   // changes only when the account connects or disconnects
    let refreshing=null;
    let failedAt=0; // last silent refresh that did not work; avoids retrying on every request
    const listeners=new Set();

    function emit(){
      const detail=status();
      for(const listener of listeners){try{listener(detail);}catch{}}
    }
    function onChange(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
    function remembered(){
      try{const email=memory?.get();return validEmail(email)?email:'';}catch{return '';}
    }
    function remember(email){try{if(validEmail(email))memory?.set(email);}catch{}}
    function forget(){try{memory?.clear();}catch{}}

    /** Drops the in-memory session only. The remembered account stays for a silent retry. */
    function drop(){
      const had=Boolean(account);
      session=null;account=null;epoch=null;refreshing=null;
      if(had)emit();
    }

    async function authorize(silent,{invalidate=false}={}){
      const hint=remembered()||account?.email||'';
      if(host){
        const result=await host.request(silent?'driveRestore':'driveAuthorize',
          silent?{account:hint,invalidate}:(hint?{account:hint}:{}));
        if(silent&&!(Number(result.expires_in)>0))return null;
        return result;
      }
      if(silent){
        if(!hint||!globalThis.google?.accounts?.oauth2)return null;
        try{return await requestGoogleToken(clientId,{silent:true,hint});}catch{return null;}
      }
      return requestGoogleToken(clientId,{hint});
    }

    function begin(result){
      const expires=Number(result.expires_in);
      if(!Number.isFinite(expires)||expires<=0)throw new Error(expired);
      session={token:result.access_token,expires:Date.now()+expires*1000};
    }

    /** One silent token refresh at a time. Resolves true when the same account has a new token. */
    function refresh(invalidate=false){
      if(!account)return Promise.resolve(false);
      if(refreshing)return refreshing;
      const current=epoch, previous=account;
      refreshing=(async()=>{
        let ok=false;
        try{
          const result=await authorize(true,{invalidate});
          if(!result||epoch!==current)return false;
          if(result.selectedAccount&&previous.email&&result.selectedAccount.toLowerCase()!==previous.email.toLowerCase())return false;
          const before=session;
          begin(result);
          if(!host){
            // A web token carries no e-mail: confirm it belongs to the same Drive user.
            const {user}=await(await raw(api+'/about?fields=user(permissionId)',{})).json();
            if(user?.permissionId!==previous.id){session=before;return false;}
          }
          ok=true;
          return true;
        }catch{return false;}
        finally{
          if(!ok)failedAt=Date.now();
          if(epoch===current)refreshing=null;
        }
      })();
      return refreshing;
    }

    async function raw(url,options){
      if(host){
        const result=await host.request('driveRequest',{url,httpMethod:options.method??'GET',
          contentType:options.headers?.['Content-Type']??'',body:options.body??''});
        const headers=result.location?{Location:result.location}:undefined;
        return new Response(result.body||null,{status:result.status,headers});
      }
      return fetch(url,{...options,credentials:'omit',redirect:options.redirect??'error',
        headers:{...options.headers,Authorization:'Bearer '+session.token}});
    }

    /**
     * Authorized request to Google. options.allow lists extra statuses returned to the
     * caller instead of throwing (for example 404 when a file was deleted).
     */
    async function request(url,options={}){
      const started=epoch;
      if(!session||!account)throw new Error(expired);
      const nearExpiry=session.expires-Date.now()<refreshMargin;
      const mayRetry=session.expires<=Date.now()||Date.now()-failedAt>60_000;
      if(nearExpiry&&mayRetry&&!(await refresh())&&(!session||session.expires<=Date.now())){
        drop();throw new Error(lapsed);
      }
      if(epoch!==started||!session)throw new Error(expired);
      let response;
      for(let attempt=0;;attempt++){
        try{response=await raw(url,options);}
        catch(error){
          if(host&&error instanceof Error)throw error;
          throw new Error('Drive no respondió. Revisa tu conexión y vuelve a intentarlo.');
        }
        if(epoch!==started)throw new Error(expired);
        if(response.status!==401||attempt>0)break;
        if(!(await refresh(true))||epoch!==started)break;
      }
      if(response.status===401){drop();throw new Error(lapsed);}
      if(options.allow?.includes(response.status))return response;
      if(response.status===403)throw new Error('Google Drive rechazó la operación. Revisa los permisos de tu cuenta.');
      if(response.status===429)throw new Error('Google Drive está ocupado. Vuelve a intentarlo en un momento.');
      if(!response.ok)throw new Error('Google Drive no confirmó la operación. Puedes revisar la carpeta y volver a intentarlo.');
      return response;
    }

    /**
     * PUT one chunk to a resumable upload session. body is a Blob (web) and is sent as base64
     * through the native bridge, which only carries strings. Returns {status, range, body}.
     */
    async function uploadChunk(sessionUrl,contentRange,body){
      const started=epoch;
      if(!session||!account)throw new Error(expired);
      if(session.expires-Date.now()<refreshMargin&&Date.now()-failedAt>60_000)await refresh();
      if(epoch!==started||!session)throw new Error(expired);
      for(let attempt=0;;attempt++){
        let result;
        try{
          if(host){
            const data=body&&body.size?await base64(body):'';
            result=await host.request('driveUpload',{url:sessionUrl,contentRange,data});
          }else{
            // 308 means "resume incomplete" here. redirect:'error' would turn it into a network error.
            const response=await fetch(sessionUrl,{method:'PUT',credentials:'omit',redirect:'follow',
              headers:{Authorization:'Bearer '+session.token,'Content-Range':contentRange},body:body&&body.size?body:null});
            result={status:response.status,range:response.headers.get('Range')??'',body:await response.text()};
          }
        }catch(error){
          if(host&&error instanceof Error)throw error;
          throw new Error('Drive no respondió. Revisa tu conexión y vuelve a intentarlo.');
        }
        if(epoch!==started)throw new Error(expired);
        if(result.status===401&&attempt===0&&await refresh(true)&&epoch===started)continue;
        if(result.status===401){drop();throw new Error(lapsed);}
        return result;
      }
    }

    async function base64(blob){
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let text='';
      for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));
      return btoa(text);
    }

    async function files(query,fields,orderBy,pageToken){
      const params=new URLSearchParams({q:query,fields:'nextPageToken,files('+fields+')',pageSize:'100',orderBy,corpora:'user',spaces:'drive'});
      if(pageToken)params.set('pageToken',pageToken);
      const data=await(await request(api+'/files?'+params)).json();
      return {items:(data.files??[]).filter(item=>validId(item.id)),next:data.nextPageToken};
    }

    async function folders(){
      const {items}=await files(rootFolderQuery,'id','createdTime');
      if(items.length)return items;
      const created=await(await request(api+'/files?fields=id',{
        method:'POST',headers:{'Content-Type':jsonMime},
        body:JSON.stringify({name:'Green79',mimeType:folderMime,parents:['root'],appProperties:{green79Folder:'v1'}})
      })).json();
      if(!validId(created.id))throw new Error('Google Drive no devolvió la carpeta Green79.');
      return [created];
    }

    function accountTask(task){
      // Serialize folder creation and saves in tabs of the same origin.
      const key=account?.id;
      if(!key)return Promise.reject(new Error(expired));
      const started=epoch;
      const run=()=>{
        if(epoch!==started)throw new Error(expired);
        return task();
      };
      return navigator.locks?.request ? navigator.locks.request('green79-drive:'+key,run) : run();
    }

    async function identify(result){
      const {user}=await(await request(api+'/about?fields=user(permissionId,emailAddress,displayName)')).json();
      if(!user?.permissionId)throw new Error('Google Drive no confirmó la cuenta.');
      const email=user.emailAddress||'';
      if(result.selectedAccount&&email&&result.selectedAccount.toLowerCase()!==email.toLowerCase()){
        throw new Error('Google devolvió una cuenta diferente de la elegida. Vuelve a conectar Drive y confirma el correo.');
      }
      return {id:user.permissionId,email,label:email||user.displayName||'Cuenta de Google'};
    }

    async function open(result){
      begin(result);
      epoch={};
      // identify() needs a provisional account so request() accepts the call.
      account={id:'',email:result.selectedAccount||'',label:''};
      account=await identify(result);
      remember(account.email);
      const [folder]=await accountTask(folders);
      emit();
      return {folderUrl:folderLink(folder.id,account.email)};
    }

    async function connect(){
      drop();
      try{return await open(await authorize(false));}
      catch(error){drop();throw error;}
    }

    /**
     * Reconnects without showing Google screens, using the account remembered for this profile.
     * Resolves {folderUrl} or null when the person must tap "Conectar Google Drive".
     */
    async function restore(){
      if(account)return {folderUrl:''};
      if(!remembered())return null;
      // The web token client needs a window; without a tap the browser blocks it.
      if(!host)return null;
      try{
        const result=await authorize(true);
        if(!result||account)return account?{folderUrl:''}:null;
        return await open(result);
      }catch{drop();return null;}
    }

    /** @param {boolean} forgetAccount true when the person wants to change account. */
    function disconnect(forgetAccount=true){
      drop();
      if(forgetAccount)forget();
      if(host)void host.request('driveDisconnect',{forget:forgetAccount}).catch(()=>{});
    }

    function status(){
      return {connected:Boolean(account),account:account?.label??null,email:account?.email??null,
        expiresAt:session?.expires??null,remembered:Boolean(remembered())};
    }

    function currentAccount(){
      if(session&&session.expires<=Date.now()&&!refreshing){
        // The token ran out while idle. Try once more silently in the background.
        void refresh().then(ok=>{if(!ok&&session&&session.expires<=Date.now())drop();});
      }
      return account?.label??null;
    }

    function copyQuery(items){
      const parents=items.map(folder=>"'"+folder.id+"' in parents").join(' or ');
      return `(${parents}) and ${backupTag} and 'me' in owners and trashed = false and mimeType = '${jsonMime}'`;
    }

    function save(copy){
      return accountTask(async()=>{
        const data=JSON.stringify(copy);
        if(new Blob([data]).size>maxBackupSize)throw new Error('La copia supera el tamaño admitido. Descárgala y súbela como archivo.');
        const content=JSON.stringify(copy.data);
        let digest,boundaryId;
        if(host){
          const result=await host.request('driveHash',{text:content});
          digest=result.digest;boundaryId=result.uuid;
        }else{
          const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
          digest=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
          boundaryId=crypto.randomUUID();
        }
        if(!/^[a-f0-9]{64}$/.test(digest)||!/^[a-f0-9-]{36}$/i.test(boundaryId)){
          throw new Error('No se pudo preparar la copia.');
        }
        const paths=await folders();
        const query=copyQuery(paths)+` and appProperties has { key='green79Digest' and value='${digest}' }`;
        const {items}=await files(query,'id,parents','createdTime desc');
        if(items.length)return {duplicate:true,folderUrl:folderLink(paths.find(x=>items[0].parents?.includes(x.id))?.id??paths[0].id,account.email)};
        const folder=paths[0];
        const boundary='green79-'+boundaryId;
        const metadata={name:'green79-copia-'+copy.exportedAt.replace(/[:.]/g,'-')+'.json',mimeType:jsonMime,
          parents:[folder.id],appProperties:{green79Backup:'v1',green79Digest:digest}};
        const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${data}\r\n--${boundary}--\r\n`;
        const created=await(await request(uploadApi+'?uploadType=multipart&fields=id',{
          method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body
        })).json();
        if(!validId(created.id))throw new Error('Drive no confirmó el archivo de la copia.');
        return {folderUrl:folderLink(folder.id,account.email)};
      });
    }

    function latest(){
      return accountTask(async()=>{
        const paths=await folders();
        let next, found=false;
        do{
          const page=await files(copyQuery(paths),'id,size,parents','createdTime desc',next);
          for(const item of page.items){
            found=true;
            if(Number(item.size)>maxBackupSize)continue;
            const response=await request(api+'/files/'+item.id+'?alt=media');
            const raw=await response.text();
            if(raw.length>maxBackupSize)continue;
            let copy;
            try{copy=Green79Database.parse(JSON.parse(raw));}catch{continue;}
            const parent=paths.find(x=>item.parents?.includes(x.id))??paths[0];
            if(copy)return {copy,folderUrl:folderLink(parent.id,account.email)};
          }
          next=page.next;
        }while(next);
        if(found)throw new Error('Las copias de Green79 en esta carpeta no se pudieron leer.');
        return {copy:null,folderUrl:folderLink(paths[0].id,account.email)};
      });
    }

    // Low-level access for Green79Sync (spreadsheet, sharing, videos). The token never leaves this module.
    const client={request,uploadChunk,files,folders,task:accountTask,
      email:()=>account?.email??'',accountId:()=>account?.id??'',native:Boolean(host)};

    return {connect,restore,disconnect,currentAccount,status,onChange,save,latest,client};
  }

  globalThis.Green79Drive={create,load};
})();

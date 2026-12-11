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
  const validId=id=>typeof id==='string'&&/^[\w-]{8,120}$/.test(id);
  const folderLink=(id,email)=>'https://drive.google.com/drive/folders/'+id+(email?'?authuser='+encodeURIComponent(email):'');
  const expired='Conecta tu Google Drive para continuar.';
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

  function chooseGoogleAccount(clientId){
    return new Promise((resolve,reject)=>{
      const oauth=globalThis.google.accounts.oauth2;
      const client=oauth.initTokenClient({
        client_id:clientId,scope:oauthScope,include_granted_scopes:false,
        callback:result=>{
          if(result.error||!result.access_token||!oauth.hasGrantedAllScopes(result,oauthScope)){
            reject(new Error('Google Drive requiere tu autorización para crear y leer las copias de Green79.'));
          }else resolve(result);
        },
        error_callback:error=>{
          reject(new Error(error.type==='popup_failed_to_open'?'Abre Green79 en Chrome o Safari y permite la ventana de Google.':'Se cerró la ventana de Google. Puedes volver a intentarlo.'));
        }
      });
      client.requestAccessToken({prompt:'select_account'});
    });
  }

  function create(clientId,host=null){
    let session=null;
    let account=null;

    async function request(url,options={}){
      const active=session;
      if(!active||active.expires<=Date.now()){
        disconnect();
        throw new Error(expired);
      }
      let response;
      try{
        if(host){
          const result=await host.request('driveRequest',{url,method:options.method??'GET',
            contentType:options.headers?.['Content-Type']??'',body:options.body??''});
          response=new Response(result.body||null,{status:result.status});
        }else{
          response=await fetch(url,{...options,credentials:'omit',redirect:'error',
            headers:{...options.headers,Authorization:'Bearer '+active.token}});
        }
      }catch(error){
        if(host&&error instanceof Error)throw error;
        throw new Error('Drive no respondió. Revisa tu conexión y vuelve a intentarlo.');
      }
      if(session!==active)throw new Error(expired);
      if(response.status===401){disconnect();throw new Error('La autorización de Google venció. Vuelve a conectar Drive.');}
      if(response.status===403)throw new Error('Google Drive rechazó la operación. Revisa los permisos de tu cuenta.');
      if(response.status===429)throw new Error('Google Drive está ocupado. Vuelve a intentarlo en un momento.');
      if(!response.ok)throw new Error('Google Drive no confirmó la operación. Puedes revisar la carpeta y volver a intentarlo.');
      return response;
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
      const started=session;
      const run=()=>{
        if(session!==started)throw new Error(expired);
        return task();
      };
      return navigator.locks?.request ? navigator.locks.request('green79-drive:'+key,run) : run();
    }

    async function connect(){
      session=null;account=null;
      try{
        const result=await (host?host.request('driveAuthorize'):chooseGoogleAccount(clientId));
        const expires=Number(result.expires_in);
        if(!Number.isFinite(expires)||expires<=0)throw new Error(expired);
        session={token:result.access_token,expires:Date.now()+expires*1000};
        const {user}=await(await request(api+'/about?fields=user(permissionId,emailAddress,displayName)')).json();
        if(!user?.permissionId)throw new Error('Google Drive no confirmó la cuenta.');
        const email=user.emailAddress||'';
        if(result.selectedAccount&&email&&result.selectedAccount.toLowerCase()!==email.toLowerCase()){
          throw new Error('Google devolvió una cuenta diferente de la elegida. Vuelve a conectar Drive y confirma el correo.');
        }
        account={id:user.permissionId,email,label:email||user.displayName||'Cuenta de Google'};
        const [folder]=await accountTask(folders);
        return {folderUrl:folderLink(folder.id,account.email)};
      }catch(error){disconnect();throw error;}
    }

    function disconnect(){
      session=null;
      account=null;
      if(host)void host.request('driveDisconnect').catch(()=>{});
    }

    function currentAccount(){
      if(session&&session.expires<=Date.now())disconnect();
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

    return {connect,disconnect,currentAccount,save,latest};
  }

  globalThis.Green79Drive={create,load};
})();

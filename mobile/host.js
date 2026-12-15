(() => {
  'use strict';
  const bridge=window.Green79Android??window.webkit?.messageHandlers?.green79;
  if(!bridge)return;
  const pending=new Map();
  // Native calls that can wait on Google or the network. Ordinary Drive requests use the
  // native timeouts (15 s to connect, 20 s to read).
  const deadlines={profileHash:20_000,driveAuthorize:180_000,driveRestore:30_000,driveStatus:10_000,driveUpload:150_000};
  const timeouts={
    profileHash:'La verificación de la contraseña tardó demasiado. Intenta de nuevo.',
    driveAuthorize:'La autorización de Google tardó demasiado. Cierra el selector y vuelve a conectar Drive.',
    driveRestore:'Google no respondió a tiempo. Vuelve a conectar Drive.',
    driveStatus:'La app no respondió. Intenta de nuevo.',
    driveUpload:'La subida del video tardó demasiado. Revisa tu conexión y vuelve a intentarlo.'
  };
  let sequence=0;

  function request(method,options={}){
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const deadline=deadlines[method]??0;
      const timer=deadline?setTimeout(()=>{
        if(!pending.delete(id))return;
        reject(new Error(timeouts[method]));
      },deadline):null;
      pending.set(id,{resolve,reject,timer});
      try{
        bridge.postMessage(JSON.stringify({id,method,...options}));
      }catch(error){
        pending.delete(id);
        if(timer!==null)clearTimeout(timer);
        reject(error);
      }
    });
  }

  function complete(id,result){
    const action=pending.get(id);
    if(!action)return;
    pending.delete(id);
    if(action.timer!==null)clearTimeout(action.timer);
    if(result?.error){action.reject(new Error(result.error));return;}
    action.resolve(result??{});
  }

  const driveAvailable=typeof bridge.supportsDrive==='function'
    ? bridge.supportsDrive() : window.Green79IOSDrive===true;
  window.Green79Host={request,complete,driveAvailable};
})();

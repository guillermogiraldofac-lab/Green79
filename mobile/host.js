(() => {
  'use strict';
  const bridge=window.Green79Android??window.webkit?.messageHandlers?.green79;
  if(!bridge)return;
  const pending=new Map();
  let sequence=0;

  function request(method,options={}){
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const deadline=method==='profileHash'?20_000:method==='driveAuthorize'?180_000:0;
      const timer=deadline?setTimeout(()=>{
        if(!pending.delete(id))return;
        reject(new Error(method==='profileHash'?'La verificación de la contraseña tardó demasiado. Intenta de nuevo.':
          'La autorización de Google tardó demasiado. Cierra el selector y vuelve a conectar Drive.'));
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

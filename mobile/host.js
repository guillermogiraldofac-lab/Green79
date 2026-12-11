(() => {
  'use strict';
  const bridge=window.Green79Android??window.webkit?.messageHandlers?.green79;
  if(!bridge)return;
  const pending=new Map();
  let sequence=0;

  function request(method,options={}){
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      pending.set(id,{resolve,reject});
      try{
        bridge.postMessage(JSON.stringify({id,method,...options}));
      }catch(error){
        pending.delete(id);
        reject(error);
      }
    });
  }

  function complete(id,result){
    const action=pending.get(id);
    if(!action)return;
    pending.delete(id);
    if(result?.error){action.reject(new Error(result.error));return;}
    action.resolve(result??{});
  }

  const driveAvailable=typeof bridge.supportsDrive==='function'
    ? bridge.supportsDrive() : window.Green79IOSDrive===true;
  window.Green79Host={request,complete,driveAvailable};
})();

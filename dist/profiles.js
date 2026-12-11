(() => {
  'use strict';

  const iterations=600_000;
  const userPattern=/^[a-z0-9][a-z0-9._-]{2,31}$/;
  const emailPattern=/^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
  const normalizeUser=value=>String(value??'').trim().toLowerCase();
  const validUser=value=>typeof value==='string'&&value.length<=254&&(userPattern.test(value)||emailPattern.test(value));
  const profileName=value=>String(value??'').trim();
  const hex=bytes=>Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  const validSecret=(value,length)=>typeof value==='string'&&value.length===length&&/^[0-9a-f]+$/.test(value);
  const storageError=()=>new Error('No se pudo acceder a los perfiles guardados en este dispositivo.');

  async function derive(password,salt,host){
    if(globalThis.crypto?.subtle){
      try{
        const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
        const saltBytes=Uint8Array.from(salt.match(/.{2}/g),byte=>Number.parseInt(byte,16));
        const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations,salt:saltBytes},material,256);
        return hex(new Uint8Array(bits));
      }catch{
        if(!host)throw new Error('Tu navegador no pudo proteger la contraseña. Abre Green79 en Chrome o Safari.');
      }
    }
    if(host){
      const result=await host.request('profileHash',{password,salt});
      if(validSecret(result.hash,64))return result.hash;
      throw new Error('No se pudo verificar la contraseña. Vuelve a intentarlo.');
    }
    throw new Error('Para usar los perfiles, abre Green79 desde la app o desde su dirección segura.');
  }

  function sameHash(actual,expected){
    let difference=0;
    for(let i=0;i<expected.length;i++)difference|=actual.charCodeAt(i)^expected.charCodeAt(i);
    return difference===0;
  }

  function create(scope='',host=null){
    const key='green79-profiles-v1'+(scope?':'+scope:'');
    const sessionKey=key+':session';
    let current=null;

    function read(){
      try{
        const rows=JSON.parse(localStorage.getItem(key)??'[]');
        if(!Array.isArray(rows)||rows.some(row=>!row||!validUser(row.username)||
          typeof row.name!=='string'||!row.name.length||row.name.length>70||
          !validSecret(row.id,32)||!validSecret(row.salt,32)||!validSecret(row.hash,64)||
          typeof row.archive!=='boolean'))throw storageError();
        return rows;
      }catch{throw storageError();}
    }

    function write(rows){
      try{localStorage.setItem(key,JSON.stringify(rows));}
      catch{throw storageError();}
    }

    const publicProfile=({id,username,name,archive})=>({id,username,name,archive});
    const update=fn=>!host&&globalThis.navigator?.locks?.request?navigator.locks.request(key,fn):fn();

    function start(profile){
      current=profile.id;
      try{sessionStorage.setItem(sessionKey,current);}catch{/* The current view can still run. */}
      return publicProfile(profile);
    }

    function active(){
      if(!current){
        try{current=sessionStorage.getItem(sessionKey);}catch{/* A fresh session requires the password. */}
      }
      const profile=current&&read().find(row=>row.id===current);
      return profile?publicProfile(profile):null;
    }

    function validName(value){
      const name=profileName(value);
      if(!name||name.length>70)throw new Error('Escribe un nombre de perfil de hasta 70 caracteres.');
      return name;
    }

    async function register({username,password,name}){
      const user=normalizeUser(username);
      if(!validUser(user))throw new Error('Escribe un correo válido o un usuario de 3 a 32 caracteres, sin espacios ni tildes.');
      const nameValue=validName(name);
      if(typeof password!=='string'||password.length<8||password.length>128||!password.trim()){
        throw new Error('Escribe una contraseña de 8 a 128 caracteres.');
      }
      const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
      const id=hex(crypto.getRandomValues(new Uint8Array(16)));
      const hash=await derive(password,salt,host);
      return update(()=>{
        const rows=read();
        if(rows.some(row=>row.username===user))throw new Error('Ese usuario ya existe en este dispositivo.');
        const profile={id,username:user,name:nameValue,salt,hash,archive:rows.length===0};
        write([...rows,profile]);
        return start(profile);
      });
    }

    async function login(username,password){
      const profile=read().find(row=>row.username===normalizeUser(username));
      if(!profile||typeof password!=='string'||password.length<8||password.length>128||
        !sameHash(await derive(password,profile.salt,host),profile.hash)){
        throw new Error('El usuario o la contraseña no coinciden.');
      }
      return start(profile);
    }

    function rename(id,value){
      const name=validName(value);
      return update(()=>{
        const rows=read();
        const profile=rows.find(row=>row.id===id&&row.id===current);
        if(!profile)throw new Error('Vuelve a iniciar sesión para editar tu perfil.');
        profile.name=name;
        write(rows);
        return publicProfile(profile);
      });
    }

    function logout(){
      current=null;
      try{sessionStorage.removeItem(sessionKey);}catch{/* No session is retained. */}
    }

    return {active,hasProfiles:()=>read().length>0,register,login,rename,logout};
  }

  globalThis.Green79Profiles={create};
})();

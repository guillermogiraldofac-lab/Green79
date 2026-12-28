/* Green79 · Golfista 3D (malla humana CC0 de MakeHuman/MPFB2) movido con la pose de SwingAnim.
 * Construye un SkinnedMesh desde assets/golfer.bin, orienta cada hueso hacia las articulaciones
 * del modelo biomecánico y dibuja con la misma cámara que la lámina SVG, para que las capas coincidan.
 * Fuente para empaquetar con esbuild → dist/golfer3d.js */
import {
  WebGLRenderer, Scene, Camera, Group, Bone, Skeleton, SkinnedMesh, Mesh, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, ShadowMaterial, HemisphereLight, DirectionalLight, CylinderGeometry, SphereGeometry,
  BoxGeometry, PlaneGeometry, Vector3, Quaternion, Matrix4, Color, SRGBColorSpace, PCFSoftShadowMap
} from 'three';

const V=(a)=>new Vector3(a[0],a[1],a[2]);
const MODEL_URL='assets/golfer.bin?v=1';
let modelPromise=null, model=null;

function loadModel(){
  if(modelPromise)return modelPromise;
  const xhr=()=>new Promise((ok,fail)=>{
    const x=new XMLHttpRequest();x.open('GET',MODEL_URL);x.responseType='arraybuffer';
    x.onload=()=>x.response&&(x.status===200||x.status===0)?ok(x.response):fail(new Error('golfer.bin '+x.status));
    x.onerror=()=>fail(new Error('golfer.bin'));x.send();
  });
  // fetch no siempre funciona con el esquema propio de la app de iPhone: se reintenta con XHR.
  const get=typeof fetch==='function'?fetch(MODEL_URL).then(r=>{if(!r.ok)throw new Error('golfer.bin '+r.status);return r.arrayBuffer();}).catch(xhr):xhr();
  modelPromise=get.then(buf=>{
    const dv=new DataView(buf);
    if(String.fromCharCode(...new Uint8Array(buf,0,4))!=='G79H')throw new Error('formato');
    const jl=dv.getUint32(4,true);
    const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,jl)));
    let o=8+jl; const n=meta.nV, t=meta.nT;
    const pos16=new Int16Array(buf.slice(o,o+n*6)); o+=n*6;
    const nrm8=new Int8Array(buf.slice(o,o+n*3)); o+=n*3;
    const col8=new Uint8Array(buf.slice(o,o+n*3)); o+=n*3;
    const jnt=new Uint8Array(buf.slice(o,o+n*4)); o+=n*4;
    const wgt=new Uint8Array(buf.slice(o,o+n*4)); o+=n*4;
    if(o%2)o++;
    const idx=new Uint16Array(buf.slice(o,o+t*6));
    const pos=new Float32Array(n*3), nrm=new Float32Array(n*3), col=new Float32Array(n*3);
    const c=new Color();
    for(let i=0;i<n*3;i++){pos[i]=pos16[i]/10000;nrm[i]=nrm8[i]/127;}
    for(let i=0;i<n;i++){c.setRGB(col8[i*3]/255,col8[i*3+1]/255,col8[i*3+2]/255,SRGBColorSpace);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;}
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(pos,3));
    g.setAttribute('normal',new BufferAttribute(nrm,3));
    g.setAttribute('color',new BufferAttribute(col,3));
    g.setAttribute('skinIndex',new BufferAttribute(jnt,4));
    g.setAttribute('skinWeight',new BufferAttribute(wgt,4,true));
    g.setIndex(new BufferAttribute(idx,1));
    g.computeBoundingSphere();
    g.boundingSphere.radius*=1.6;
    const bones={}; meta.bones.forEach(b=>{bones[b.name]={...b,head:V(b.head),tail:V(b.tail)};});
    const handInfo={};
    for(const s of ['l','r']){
      const h=bones['hand_'+s].head, along=bones['middle_01_'+s].head.clone().sub(h).normalize();
      const across=bones['index_01_'+s].head.clone().sub(bones['pinky_01_'+s].head).normalize();
      const n0=new Vector3().crossVectors(along,across).normalize();
      // palma: hacia el cuerpo en la pose A (izquierda hacia −X, derecha hacia +X)
      if(n0.x*(s==='l'?-1:1)<0)n0.negate();
      handInfo[s]={palm:n0,along};
    }
    model={geometry:g,bones,meta,handInfo};
    return model;
  });
  return modelPromise;
}

const fromTo=(a,b)=>new Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
function frameQ(x,y){
  const X=x.clone().normalize(), Y=y.clone().sub(X.clone().multiplyScalar(y.dot(X))).normalize();
  const Z=new Vector3().crossVectors(X,Y);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(X,Y,Z));
}
function frameFU(f,u){ // adelante = +Z en reposo, arriba = +Y
  const Fw=f.clone().normalize(), Up=u.clone().sub(Fw.clone().multiplyScalar(u.dot(Fw))).normalize();
  const X=new Vector3().crossVectors(Up,Fw);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(X,Up,Fw));
}
function twoBone(A,T,l1,l2,poleP){
  const d=T.clone().sub(A); let dist=d.length();
  dist=Math.min(Math.max(dist,Math.abs(l1-l2)+1e-3),l1+l2-1e-4);
  const dn=d.clone().normalize();
  const pole=poleP.clone().sub(A); pole.sub(dn.clone().multiplyScalar(pole.dot(dn)));
  if(pole.lengthSq()<1e-8)pole.set(0,0,1);
  pole.normalize();
  const x=(l1*l1-l2*l2+dist*dist)/(2*dist), h=Math.sqrt(Math.max(l1*l1-x*x,0));
  return {joint:A.clone().add(dn.clone().multiplyScalar(x)).add(pole.multiplyScalar(h)),end:A.clone().add(dn.multiplyScalar(dist))};
}

const CURL={index:[62,78,48],middle:[70,82,48],ring:[76,84,48],pinky:[82,84,46],thumb:[14,26,30]};

class Golfer{
  constructor(m){
    this.m=m;
    this.group=new Group();
    const order=m.meta.bones;
    this.bones={}; const list=[];
    for(const b of order){
      const bone=new Bone(); bone.name=b.name;
      const ph=b.parent?m.bones[b.parent].head:new Vector3();
      bone.position.copy(m.bones[b.name].head.clone().sub(ph));
      if(b.parent)this.bones[b.parent].add(bone);
      this.bones[b.name]=bone; list.push(bone);
    }
    const inv=list.map(b=>new Matrix4().makeTranslation(m.bones[b.name].head.clone().negate()));
    this.skeleton=new Skeleton(list,inv);
    const mat=new MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:0});
    this.mesh=new SkinnedMesh(m.geometry,mat);
    this.mesh.add(this.bones.Root);
    this.mesh.bind(this.skeleton,new Matrix4());
    this.mesh.castShadow=true; this.mesh.frustumCulled=false;
    this.group.add(this.mesh);
    // palo
    const shaftMat=new MeshStandardMaterial({color:0xb9c0c6,roughness:.3,metalness:.85});
    const gripMat=new MeshStandardMaterial({color:0x1d1f22,roughness:.85});
    this.headMat=new MeshStandardMaterial({color:0x9aa3ab,roughness:.28,metalness:.9});
    this.darkHead=new MeshStandardMaterial({color:0x22262b,roughness:.35,metalness:.6});
    this.shaft=new Mesh(new CylinderGeometry(.0055,.0075,1,10,1,true),shaftMat);
    this.grip=new Mesh(new CylinderGeometry(.0115,.0135,1,12),gripMat);
    this.clubHead=new Mesh(new BoxGeometry(1,1,1),this.headMat);
    this.woodHead=new Mesh(new SphereGeometry(.5,24,16),this.darkHead);
    [this.shaft,this.grip,this.clubHead,this.woodHead].forEach(o=>{o.castShadow=true;this.group.add(o);});
    // sombra en el suelo
    this.shadowPlane=new Mesh(new PlaneGeometry(8,8),new ShadowMaterial({opacity:.26}));
    this.shadowPlane.receiveShadow=true;
    this.group.add(this.shadowPlane);
  }
  pose(p){
    const m=this.m, B=m.bones, bones=this.bones;
    const W={}; // rotaciones y posiciones de mundo
    const rest=(n)=>B[n].head.clone().sub(B[B[n].parent]?.head??new Vector3());
    const restDir=(n)=>B[n].tail.clone().sub(B[n].head).normalize();
    const follow=(n,scale=1)=>{
      const par=W[B[n].parent];
      W[n]={q:par.q.clone(),p:par.p.clone().add(rest(n).multiplyScalar(scale).applyQuaternion(par.q))};
    };
    const aim=(n,pos,target,twistTo)=>{
      const par=W[B[n].parent];
      const cur=restDir(n).applyQuaternion(par.q);
      const q=fromTo(cur,target.clone().sub(pos)).multiply(par.q);
      W[n]={q,p:pos.clone()};
    };
    W.Root={q:new Quaternion(),p:new Vector3()};
    const P=V(p.P), a=V(p.a), e=V(p.e), eh=V(p.eh), Y=new Vector3(0,1,0);
    const qPelvis=frameQ(eh,Y.clone().multiplyScalar(.45).add(a.clone().multiplyScalar(.55)));
    const qChest=frameQ(e,a);
    W.pelvis={q:qPelvis,p:P.clone()};
    // tronco: escala para que la línea de hombros caiga donde la pone el modelo biomecánico
    const restTorso=B.clavicle_l.head.y-B.pelvis.head.y+.03;
    const k=Math.min(Math.max(p.torso/restTorso,.9),1.15);
    ['spine_01','spine_02','spine_03'].forEach((n,i)=>{
      follow(n,k); W[n].q=qPelvis.clone().slerp(qChest,(i+1)/3);
    });
    follow('neck_01',k);
    const nd=V(p.head).sub(V(p.neckBase)).normalize();
    const look=new Vector3(1,0,0).lerp(e,.35);
    const qHead=frameQ(look,nd);
    W.neck_01.q=W.spine_03.q.clone().slerp(qHead,.5);
    follow('head'); W.head.q=qHead;
    // brazos
    const fn=V(p.faceN);
    for(const [s,lead] of [['l',true],['r',false]]){
      const side=lead?'L':'T';
      const S=V(p[side+'S']), hand=V(lead?p.leadHand:p.trailHand), poleE=V(p[side+'E']);
      follow('clavicle_'+s);
      aim('clavicle_'+s,W['clavicle_'+s].p,S);
      const l1=B['lowerarm_'+s].head.distanceTo(B['upperarm_'+s].head), l2=B['hand_'+s].head.distanceTo(B['lowerarm_'+s].head);
      // Mano cerrada sobre el mango: el eje de flexión de los dedos sigue la varilla y la palma mira al mango.
      const sd=V(p.s).normalize();
      const n=(lead?fn.clone().negate():fn.clone()); n.sub(sd.clone().multiplyScalar(n.dot(sd))).normalize();
      let kx=sd.clone();
      let along=new Vector3().crossVectors(n,kx);
      if(along.dot(hand.clone().sub(S))<0){kx.negate();along.negate();}
      // diagonal del agarre: los dedos bajan unos 20° hacia la cabeza del palo
      const diag=new Quaternion().setFromAxisAngle(n,(lead?1:-1)*(kx.dot(sd)>0?1:-1)*20*Math.PI/180);
      along.applyQuaternion(diag); kx.applyQuaternion(diag);
      const restA=m.handInfo[s].along, restP=m.handInfo[s].palm, restK=new Vector3().crossVectors(restA,restP).normalize();
      const restM=new Matrix4().makeBasis(restA,restP,restK), tgtM=new Matrix4().makeBasis(along,n,kx);
      const qHand=new Quaternion().setFromRotationMatrix(tgtM.multiply(restM.clone().transpose()));
      const palmC=hand.clone().sub(n.clone().multiplyScalar(.028));
      const wrist=palmC.clone().sub(along.clone().multiplyScalar(.05));
      const ik=twoBone(S,wrist,l1,l2,poleE.clone().add(poleE.clone().sub(S).multiplyScalar(.2)));
      aim('upperarm_'+s,S,ik.joint);
      aim('lowerarm_'+s,ik.joint,ik.end);
      W['hand_'+s]={q:qHand,p:ik.end.clone()};
      // la mitad del giro de la muñeca se reparte al antebrazo
      {
        const lq=W['lowerarm_'+s].q, rel=lq.clone().invert().multiply(qHand);
        const ax=restDir('lowerarm_'+s);
        const d=rel.x*ax.x+rel.y*ax.y+rel.z*ax.z;
        const tw=new Quaternion(ax.x*d,ax.y*d,ax.z*d,rel.w).normalize();
        const half=new Quaternion().slerp(tw,.5);
        W['lowerarm_'+s].q=lq.clone().multiply(half);
      }
      // dedos cerrados sobre el mango
      const palm=m.handInfo[s].palm, alongR=m.handInfo[s].along;
      const curlAxis=new Vector3().crossVectors(alongR,palm).normalize();
      for(const [f,angs] of Object.entries(CURL)){
        for(let i=1;i<=3;i++){
          const n=`${f}_0${i}_${s}`; if(!B[n])continue;
          follow(n);
          const ax=f==='thumb'?palm.clone().cross(alongR).normalize().negate().lerp(alongR,.3).normalize():curlAxis;
          W[n].q=W[n].q.clone().multiply(new Quaternion().setFromAxisAngle(ax,(angs[i-1])*Math.PI/180));
        }
      }
    }
    // piernas
    for(const [s,lead] of [['l',true],['r',false]]){
      const side=lead?'L':'T', ft=lead?p.lf:p.tf;
      const H=V(p[side+'H']), A=V(p[side+'A']), K=V(p[side+'K']);
      const l1=B['calf_'+s].head.distanceTo(B['thigh_'+s].head), l2=B['foot_'+s].head.distanceTo(B['calf_'+s].head);
      const ik=twoBone(H,A,l1,l2,K.clone().add(K.clone().sub(H).multiplyScalar(.3)));
      aim('thigh_'+s,H,ik.joint);
      aim('calf_'+s,ik.joint,ik.end);
      const heel=V(ft.heel), toe=V(ft.toe);
      const f=toe.clone().sub(heel).normalize();
      const flat=new Vector3(f.x,0,f.z).normalize();
      const up=new Vector3().crossVectors(f,new Vector3().crossVectors(Y,flat));
      W['foot_'+s]={q:frameFU(f,up.lengthSq()>1e-6?up:Y),p:ik.end.clone()};
      follow('ball_'+s); W['ball_'+s].q=frameFU(flat,Y);
    }
    // a locales
    for(const b of m.meta.bones){
      if(!W[b.name])follow(b.name);
      const bone=bones[b.name], w=W[b.name], par=W[b.parent]??{q:new Quaternion(),p:new Vector3()};
      const iq=par.q.clone().invert();
      bone.quaternion.copy(iq.clone().multiply(w.q));
      bone.position.copy(w.p.clone().sub(par.p).applyQuaternion(iq));
    }
    // palo
    const butt=V(p.butt), hosel=V(p.hosel), sdir=V(p.s);
    const place=(mesh,A,Bp)=>{
      const d=Bp.clone().sub(A), L=d.length();
      mesh.position.copy(A).add(Bp).multiplyScalar(.5);
      mesh.quaternion.copy(fromTo(new Vector3(0,1,0),d));
      mesh.scale.set(1,L,1);
    };
    place(this.shaft,butt,hosel);
    place(this.grip,butt,butt.clone().add(sdir.clone().multiplyScalar(.265)));
    const toeDir=V(p.toe), up=sdir.clone().negate();
    const fwd=new Vector3().crossVectors(toeDir,up).normalize();
    const kind=p.kind, hl=p.hl, hh=p.hh;
    const wood=kind==='driver'||kind==='wood';
    this.woodHead.visible=wood; this.clubHead.visible=!wood;
    const center=hosel.clone().add(toeDir.clone().multiplyScalar(hl*.5)).add(up.clone().multiplyScalar(-hh*.18));
    const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(toeDir,up.clone().sub(toeDir.clone().multiplyScalar(up.dot(toeDir))).normalize(),fwd));
    if(wood){
      this.woodHead.position.copy(center).add(fwd.clone().multiplyScalar(-hl*.32));
      this.woodHead.quaternion.copy(q);
      this.woodHead.scale.set(hl,hh,hl*(kind==='driver'?.92:.75));
    }else{
      const depth=kind==='putter'?.028:kind==='wedge'?.024:.021;
      this.clubHead.position.copy(center).add(fwd.clone().multiplyScalar(-depth*.5));
      this.clubHead.quaternion.copy(q);
      this.clubHead.scale.set(hl,hh*(kind==='putter'?1:.86),depth);
      this.clubHead.material=kind==='putter'?this.darkHead:this.headMat;
    }
    // suelo de sombras: pendiente lateral
    this.shadowPlane.position.set(0,p.groundY0,0);
    this.shadowPlane.rotation.set(-Math.PI/2+Math.atan(p.crossK||0),0,0);
    this.group.rotation.set(0,0,p.slope||0);
  }
}

function makeRig(m){
  const scene=new Scene();
  scene.add(new HemisphereLight(0xf4f8ff,0x6f7d5c,1.35));
  const sun=new DirectionalLight(0xffffff,2.1);
  sun.position.set(-2.2,5,4.2); sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-2.2,right:2.2,top:2.4,bottom:-1.2,near:.5,far:14});
  sun.shadow.bias=-.0006; sun.shadow.radius=4;
  scene.add(sun,sun.target);
  const fill=new DirectionalLight(0xffffff,.55); fill.position.set(3,2,-3); scene.add(fill);
  const golfer=new Golfer(m); scene.add(golfer.group);
  const camera=new Camera();
  camera.matrixAutoUpdate=false;
  return {scene,golfer,camera,sun};
}
function setCamera(rig,c){
  const R=V(c.R),U=V(c.U),F=V(c.F);
  const cam=rig.camera;
  cam.matrixWorld.makeBasis(R,U,F.clone().negate()).setPosition(V(c.pos));
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const Wd=c.W,Hd=c.H,f=c.f,n=.25,fa=60;
  cam.projectionMatrix.set(
    2*f/Wd,0,1-2*c.ox/Wd,0,
    0,2*f/Hd,2*c.oy/Hd-1,0,
    0,0,-(fa+n)/(fa-n),-2*fa*n/(fa-n),
    0,0,-1,0);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
function newRenderer(canvas){
  const r=new WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:!!canvas&&false});
  r.setClearColor(0x000000,0);
  r.shadowMap.enabled=true; r.shadowMap.type=PCFSoftShadowMap;
  r.outputColorSpace=SRGBColorSpace;
  return r;
}

function supported(){
  try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch{return false;}
}

/* Vista en vivo: lienzo encima de la capa de fondo SVG. */
function attach(stage){
  const canvas=document.createElement('canvas');
  canvas.className='g79-3d';
  canvas.setAttribute('aria-hidden','true');
  stage.appendChild(canvas);
  let rig=null, renderer=null, last=null, dead=false;
  const draw=(payload)=>{
    last=payload;
    if(!rig||dead)return;
    const box=stage.querySelector('svg')?.getBoundingClientRect();
    const sb=stage.getBoundingClientRect();
    if(!box||box.width<2)return;
    Object.assign(canvas.style,{left:(box.left-sb.left)+'px',top:(box.top-sb.top)+'px',width:box.width+'px',height:box.height+'px',transform:payload.left?'scaleX(-1)':''});
    const dpr=Math.min(globalThis.devicePixelRatio||1,2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(box.width,box.height,false);
    rig.golfer.pose(payload);
    setCamera(rig,payload.cam);
    renderer.render(rig.scene,rig.camera);
  };
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(last)draw(last);}):null;
  ro?.observe(stage);
  loadModel().then(m=>{
    if(dead)return;
    try{renderer=newRenderer(canvas);rig=makeRig(m);stage.classList.add('g79-has-3d');if(last)draw(last);}
    catch(err){console.warn('Golfista 3D no disponible',err);canvas.remove();}
  }).catch(err=>{console.warn('Golfista 3D no disponible',err);canvas.remove();});
  return {draw,destroy(){dead=true;ro?.disconnect();try{renderer?.dispose();renderer?.forceContextLoss?.();}catch{} canvas.remove();},get ready(){return !!rig;}};
}

/* Láminas fijas: un único renderizador fuera de pantalla rellena <image data-g79-3d>. */
let shared=null;
const queue=new Set(); let pumping=false;
function snapshot(payload,scale=2){
  return loadModel().then(m=>{
    if(!shared){const canvas=document.createElement('canvas');shared={renderer:newRenderer(canvas),rig:makeRig(m),canvas};}
    const {renderer,rig}=shared, c=payload.cam;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(c.W*scale),Math.round(c.H*scale),false);
    rig.golfer.pose(payload);
    setCamera(rig,c);
    renderer.render(rig.scene,rig.camera);
    return renderer.domElement.toDataURL('image/png');
  });
}
async function pump(){
  if(pumping)return; pumping=true;
  try{
    while(queue.size){
      const img=queue.values().next().value; queue.delete(img);
      if(!img.isConnected||img.getAttribute('href'))continue;
      let payload; try{payload=JSON.parse(img.getAttribute('data-g79-3d'));}catch{continue;}
      const url=await snapshot(payload);
      img.setAttribute('href',url);
      img.removeAttribute('data-g79-3d');
      const fb=img.parentNode?.querySelector('.g79-fallback'); if(fb)fb.setAttribute('display','none');
      await new Promise(r=>setTimeout(r,0));
    }
  }catch(err){console.warn('Lámina 3D no disponible',err);}
  pumping=false;
}
function hydrate(root=document){
  root.querySelectorAll?.('image[data-g79-3d]').forEach(i=>queue.add(i));
  if(queue.size)pump();
}

const ok=typeof document!=='undefined'&&supported();
globalThis.Golfer3D={supported:ok,attach,hydrate,snapshot,load:loadModel};
if(ok){
  const mo=new MutationObserver(()=>hydrate());
  const start=()=>{mo.observe(document.body,{childList:true,subtree:true});hydrate();};
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
}

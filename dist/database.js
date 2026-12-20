(() => {
  'use strict';
  const label=(value,max)=>typeof value==='string'&&value.length<=max;
  const n=(v,min,max,integer=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v));
  const isDate=d=>label(d,10)&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(new Date(d+'T00:00:00Z').getTime());
  const id=x=>label(x,100)&&x.length>0;
  const optional=(item,test)=>item===undefined||item===null||test(item);
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const numberOfHoles=x=>x===9||x===18;
  const course=p=>object(p)&&id(p.id)&&label(p.name,90)&&label(p.tee,60)&&
    Array.isArray(p.holes)&&numberOfHoles(p.holes.length)&&p.holes.every(h=>object(h)&&n(h.par,3,6,true)&&optional(h.distance,v=>n(v,0,1000))&&optional(h.si,v=>n(v,1,p.holes.length,true)))&&
    optional(p.rating,v=>n(v,20,100))&&optional(p.slope,v=>n(v,55,155,true));
  const courseSnapshot=p=>object(p)&&Array.isArray(p.holes)&&numberOfHoles(p.holes.length)&&p.holes.every(h=>object(h)&&n(h.par,3,6,true)&&optional(h.si,v=>n(v,1,p.holes.length,true)));
  const round=r=>object(r)&&id(r.id)&&label(r.course,90)&&isDate(r.date)&&numberOfHoles(r.size)&&n(r.current??1,1,r.size,true)&&
    Array.isArray(r.holes)&&r.holes.length===r.size&&optional(r.courseProfile,p=>courseSnapshot(p)&&p.holes.length===r.size)&&r.holes.every(h=>object(h)&&n(h.par,3,6,true)&&Array.isArray(h.shots)&&optional(h.strokes,v=>n(v,1,99,true))&&h.shots.every(s=>object(s)&&id(s.id)&&label(s.club,20)));
  const score=(s,size)=>object(s)&&Object.keys(s).length<=size&&Object.entries(s).every(([k,v])=>/^\d{1,2}$/.test(k)&&Number(k)>=1&&Number(k)<=size&&object(v)&&optional(v.strokes,x=>n(x,1,99,true))&&optional(v.putts,x=>n(x,0,99,true))&&optional(v.penalties,x=>n(x,0,99,true)));
  const companion=(c,size)=>object(c)&&id(c.id)&&label(c.name,60)&&c.name.trim().length>0&&optional(c.hcp,v=>n(v,-10,54))&&score(c.scores??{},size);
  const players=r=>r.players===undefined||(Array.isArray(r.players)&&r.players.length<=7&&r.players.every(c=>companion(c,r.size)));
  const differential=d=>object(d)&&id(d.id)&&label(d.name,100)&&isDate(d.date)&&n(d.value,-60,150);
  function snapshot(state){
    return {
      format:'green79-backup',version:1,exportedAt:new Date().toISOString(),
      data:{rounds:state.rounds,courses:state.courses,differentials:state.differentials,
        prefs:{unit:state.prefs.unit,hand:state.prefs.hand,bag:state.prefs.bag,clips:state.prefs.clips??{},shotVideos:state.prefs.shotVideos??{}}}
    };
  }
  function parse(value){
    if(!object(value)||value.format!=='green79-backup'||value.version!==1||!object(value.data))return null;
    const {rounds,courses,differentials,prefs}=value.data;
    if(!Array.isArray(rounds)||!rounds.every(r=>round(r)&&players(r))||!Array.isArray(courses)||!courses.every(course)||
        !Array.isArray(differentials)||!differentials.every(differential)||!object(prefs))return null;
    const unit=prefs.unit==='yd'?'yd':'m',hand=prefs.hand==='left'?'left':'right';
    if(!object(prefs.bag))return null;
    const bag=Object.fromEntries(Object.entries(prefs.bag).filter(([key,v])=>/^(driver|m[35]|i[5-9]|pw|gw|w56|sw|putter)$/.test(key)&&n(v,0,650)));
    const exportedAt=label(value.exportedAt,32)&&Number.isFinite(new Date(value.exportedAt).getTime())?value.exportedAt:null;
    const clips=object(prefs.clips)?Object.fromEntries(Object.entries(prefs.clips).filter(([key,v])=>/^[\w-]{11}$/.test(key)&&object(v)&&n(v.start,0,36000,true)&&optional(v.end,e=>n(e,1,36000,true)&&e>v.start)).slice(0,200).map(([key,v])=>[key,{start:v.start,end:v.end??null}])):{};
    // Video de referencia propio por palo y situación: clave «palo:escenario», id de YouTube de 11 caracteres.
    const shotVideos=object(prefs.shotVideos)?Object.fromEntries(Object.entries(prefs.shotVideos).filter(([key,v])=>/^[a-z0-9]{2,8}:[a-z]{2,14}$/.test(key)&&object(v)&&/^[\w-]{11}$/.test(v.id)&&n(v.start,0,36000,true)&&optional(v.end,e=>n(e,1,36000,true)&&e>v.start)&&optional(v.title,t=>label(t,80))).slice(0,300).map(([key,v])=>[key,{id:v.id,start:v.start,end:v.end??null,title:v.title??''}])):{};
    return {format:'green79-backup',version:1,exportedAt,data:{rounds,courses,differentials,prefs:{unit,hand,bag,clips,shotVideos}}};
  }
  function merge(state,copy){
    const add=(array,newEntries)=>{
      const seen=new Set(array.map(item=>item.id));
      let count=0;
      for(const item of newEntries){
        if(seen.has(item.id))continue;
        seen.add(item.id);
        array.push(item);
        count++;
      }
      return count;
    };
    const localEmpty=!state.rounds.length&&!state.courses.length&&!state.differentials.length&&!Object.keys(state.prefs.bag).length;
    const count=add(state.rounds,copy.data.rounds)+add(state.courses,copy.data.courses)+add(state.differentials,copy.data.differentials);
    if(localEmpty)state.prefs=copy.data.prefs;
    else{
      for(const [key,value] of Object.entries(copy.data.prefs.bag)){
        if(!Object.hasOwn(state.prefs.bag,key))state.prefs.bag[key]=value;
      }
      state.prefs.clips??={};
      for(const [key,value] of Object.entries(copy.data.prefs.clips??{})){
        if(!Object.hasOwn(state.prefs.clips,key))state.prefs.clips[key]=value;
      }
      state.prefs.shotVideos??={};
      for(const [key,value] of Object.entries(copy.data.prefs.shotVideos??{})){
        if(!Object.hasOwn(state.prefs.shotVideos,key))state.prefs.shotVideos[key]=value;
      }
    }
    return count;
  }
  globalThis.Green79Database={snapshot,parse,merge};
})();

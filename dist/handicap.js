(() => {
  'use strict';

  const ratingTable=[
    [3,1,-2],[4,1,-1],[5,1,0],[6,2,-1],[8,2,0],[11,3,0],
    [14,4,0],[16,5,0],[18,6,0],[19,7,0],[20,8,0]
  ];
  const typedNumber=(value,min,max,integer=false)=>
    typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value));
  const hasRating=profile=>Boolean(profile&&typedNumber(profile.rating,20,100)&&typedNumber(profile.slope,55,155,true));
  const tenth=value=>Math.floor(value*10+.5+1e-9)/10;
  const upperInt=value=>Math.floor(value+.5+1e-9);
  const signedIndex=(index,formatter)=>index<0?'+'+formatter(-index):formatter(index);
  const cleanText=(value,limit)=>typeof value==='string'?value.trim().slice(0,limit):'';
  const numberOrNull=(v,min,max,integer=false)=>typedNumber(v,min,max,integer)?v:null;

  function normalizeCourse(value){
    if(!value||typeof value!=='object'||!Array.isArray(value.holes)||![9,18].includes(value.holes.length))return null;
    const name=cleanText(value.name,90),tee=cleanText(value.tee,60);
    if(!name||!tee)return null;
    const holes=value.holes.map((hole,i)=>({
      num:i+1,
      par:numberOrNull(hole?.par,3,6,true),
      distance:numberOrNull(hole?.distance,1,1000),
      si:numberOrNull(hole?.si,1,value.holes.length,true)
    }));
    if(holes.some(h=>h.par===null))return null;
    const indexes=holes.map(h=>h.si).filter(v=>v!==null);
    if(new Set(indexes).size!==indexes.length)return null;
    return {
      id:cleanText(value.id,100)||Golf.uid(),name,tee,holes,
      rating:numberOrNull(value.rating,20,100),slope:numberOrNull(value.slope,55,155,true)
    };
  }
  function courseFile(profile){
    return JSON.stringify({format:'green79-campo',version:1,campo:profile},null,2);
  }
  function readCourseFile(text){
    try {
      const data=JSON.parse(text);
      return ['green79-campo','green85-campo'].includes(data.format)&&data.version===1?normalizeCourse(data.campo):null;
    } catch {return null;}
  }
  function courseHandicap(index,profile){
    if(!typedNumber(index,-20,54)||!hasRating(profile)||profile.holes.length!==18)return null;
    const par=profile.holes.reduce((total,h)=>total+h.par,0);
    return upperInt(index*profile.slope/113+profile.rating-par);
  }
  function handicapStrokes(hcp,si){
    if(hcp>=0)return Math.floor(hcp/18)+(si<=hcp%18?1:0);
    const away=-hcp;
    return -(Math.floor(away/18)+(si>18-away%18?1:0))||0;
  }
  function fromRound(round){
    if(round.manualDifferential!==null&&round.manualDifferential!==undefined){
      if(typedNumber(round.manualDifferential,-60,150))return {value:tenth(round.manualDifferential),method:'Diferencial oficial ingresado'};
    }
    if(!round.complete)return {reason:'Ronda en curso'};
    if(round.size!==18)return {reason:'9 hoyos. Ingresa el diferencial oficial'};
    if(round.holes.length!==18||round.holes.some(h=>!h.saved||!typedNumber(h.strokes,1,99,true)))return {reason:'Faltan marcadores'};
    const profile=round.courseProfile;
    if(!hasRating(profile)||profile.holes.length!==18)return {reason:'Faltan Course Rating y Slope'};
    if(round.holes.some((h,i)=>h.par!==profile.holes[i].par))return {reason:'El par del hoyo no coincide con el campo'};
    const index=round.indexAtPlay;
    const established=typedNumber(index,-20,54);
    const hcp=established?courseHandicap(index,profile):null;
    if(established&&!profile.holes.every(h=>h.si!==null))return {reason:'Falta el índice de golpes por hoyo'};
    const adjusted=round.holes.reduce((sum,h,i)=>{
      const cap=hcp===null?h.par+5:h.par+2+handicapStrokes(hcp,profile.holes[i].si);
      return sum+Math.min(h.strokes,h.par+5,cap);
    },0);
    const pcc=typedNumber(round.pcc,-1,3,true)?round.pcc:0;
    const value=tenth(113/profile.slope*(adjusted-profile.rating-pcc));
    return {value,adjusted,hcp,pcc,method:hcp===null?'Máximo por hoyo de par + 5':'Doble bogey neto'};
  }
  function estimate(entries){
    const recent=entries.filter(entry=>Number.isFinite(entry.value)).slice()
      .sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order).slice(-20);
    const sample=recent.length;
    if(sample<3)return {index:null,sample,selected:[],adjustment:0};
    const [,count,adjustment]=ratingTable.find(([limit])=>sample<=limit);
    const selected=recent.slice().sort((a,b)=>a.value-b.value).slice(0,count);
    const mean=selected.reduce((sum,d)=>sum+d.value,0)/count;
    return {index:Math.min(54,tenth(mean+adjustment)),sample,selected,adjustment};
  }

  const sourceBase='https://fedegolf--fedegolfsb.sandbox.my.site.com/apex/EspecificacionMarca?id=';
  const guayOnePar=[4,4,3,5,4,4,5,3,4,5,3,5,4,3,4,3,5,4];
  const guayOneIndexes=[6,2,16,4,8,12,10,18,14,11,17,1,5,15,9,13,7,3];
  const courseCatalog=[
    ['guaymaral-1-azul','Guaymaral · Campo 1','Azul · Caballeros','a0xf000000XWORxAAP',72.4,135,guayOnePar,[391,386,206,609,461,385,580,178,351,515,214,590,447,180,395,156,549,458],guayOneIndexes],
    ['guaymaral-1-roja','Guaymaral · Campo 1','Roja · Damas','a0xf000000XWOS0AAP',69.1,125,guayOnePar,[309,307,140,485,354,283,428,110,265,431,137,449,295,102,301,114,448,381],guayOneIndexes],
    ['guaymaral-2-negras','Guaymaral · Campo 2','Negras · Caballeros','a0xf000000XWOS8AAP',74.7,134,[5,4,4,3,4,4,3,5,4,5,4,3,4,4,5,4,3,4],[632,463,391,222,454,408,190,574,459,610,429,196,401,440,629,500,225,497],[2,4,10,16,8,14,18,6,12,1,7,17,13,9,5,11,15,3]],
    ['karibana-negras','Karibana Club · Cartagena','Negras · Caballeros','a0xf000000XWOSMAA5',73.8,135,[4,5,3,4,3,4,4,5,4,5,3,4,5,3,4,4,3,5],[447,551,168,406,183,474,442,565,421,544,175,473,588,201,284,525,140,519],[11,3,9,17,15,5,1,13,7,8,14,10,2,12,18,4,16,6]]
  ].map(([id,name,tee,source,rating,slope,pars,yards,indexes])=>({
    id,name,tee,rating,slope,source:sourceBase+source+'#page=1',
    holes:pars.map((par,i)=>({num:i+1,par,distance:Math.round(yards[i]*.9144*10000)/10000,si:indexes[i]}))
  }));

  globalThis.Handicap={normalizeCourse,courseFile,readCourseFile,courseHandicap,handicapStrokes,fromRound,estimate,signedIndex,hasRating,courseCatalog};
})();

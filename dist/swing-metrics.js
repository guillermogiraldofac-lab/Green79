(() => {
  'use strict';
  const pairs=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
  const visible=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.55&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  const point=(points,i)=>visible(points?.[i])?points[i]:null;
  const middle=(a,b)=>a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:null;
  const part=(points,a,b)=>middle(point(points,a),point(points,b));
  const width=(points,a,b)=>{
    const first=point(points,a),second=point(points,b);
    return first&&second?Math.abs(first.x-second.x):0;
  };
  const percent=n=>Math.round(Math.abs(n)*100)+'%';
  const difference=(a,b,scale)=>a&&b&&scale ? (a.x-b.x)/scale : null;
  function kneeAngle(points,indices,aspect){
    const [a,b,c]=indices.map(i=>point(points,i));
    if(!a||!b||!c)return null;
    const ax=(a.x-b.x)*aspect, ay=a.y-b.y, bx=(c.x-b.x)*aspect, by=c.y-b.y;
    const sizes=Math.hypot(ax,ay)*Math.hypot(bx,by);
    return sizes?Math.acos(Math.min(1,Math.max(-1,(ax*bx+ay*by)/sizes)))*180/Math.PI:null;
  }
  const manualChecks=[
    'Compara alineación, flexión de cadera, base y posición de bola con la referencia. Revisa el agarre en una toma más cercana si tus manos se ven pequeñas.',
    'Pausa en el punto más alto. Observa el giro del pecho y si los brazos conservan espacio frente al cuerpo.',
    'Revisa los primeros fotogramas tras la subida. Observa cómo bajan las manos mientras el torso comienza a girar hacia el objetivo.',
    'Busca el instante en que la bola empieza a moverse. Usa el cuadro anterior y el siguiente para revisar palo y superficie.',
    'En un swing completo, observa hacia dónde queda el pecho y si puedes sostener el final. En golpes cortos, verifica continuidad y estabilidad.'
  ];
  function assess({phase,poses,angle,direction,reference}){
    const current=poses[phase];
    if(!current)return null;
    if(!current.points)return {label:'Postura no detectable',observation:'El cuerpo no se ve con suficiente claridad en esta imagen.',practice:'Vuelve a grabar con luz, fondo despejado y el cuerpo completo dentro de la toma.'};
    const base=poses[0]?.points;
    const top=poses[1]?.points;
    const points=current.points;
    const feet=width(base,27,28);
    const scale=feet>=.045?feet:0;
    const upper=width(points,11,12);
    const span=width(points,27,28);
    const side=direction==='left'?-1:1;
    const short=['putt','bunker','chip','pitch'].includes(reference);
    if(phase===0&&angle==='face'&&upper>=.045&&span>=.045){
      const ratio=span/upper;
      const advice=reference==='driver'&&ratio<.90?'Ensaya una base algo más amplia para el driver.':short&&reference!=='bunker'&&ratio>1.30?'Para el golpe corto, ensaya una base un poco más compacta.':'Usa la vista Pies y bola para decidir si la anchura se ajusta al palo.';
      return {label:'Anchura de la base',observation:'La distancia entre los tobillos se ve como '+new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(ratio)+' veces la anchura de tus hombros en esta toma.',practice:advice};
    }
    if(phase===0&&angle==='line'){
      const knees=[[23,25,27],[24,26,28]].map(ids=>kneeAngle(points,ids,current.aspect)).filter(x=>x!==null);
      if(knees.length){
        const straight=Math.min(...knees)>172;
        return {label:'Flexión de rodillas',observation:straight?'Las rodillas se ven casi extendidas en esta vista.':'Se aprecia flexión de rodillas en la preparación.',practice:'Prueba una flexión cómoda e inclínate desde la cadera, con los brazos colgando.'};
      }
    }
    if(phase===1&&angle==='face'){
      const shift=difference(part(points,7,8),part(base,7,8),scale);
      if(shift!==null)return {label:'Desplazamiento lateral de la cabeza',observation:'Respecto a la preparación, la cabeza cambió de posición cerca de '+percent(shift)+' de la anchura de tu base.',practice:Math.abs(shift)>.24&&!short?'Ensaya un giro más centrado y vuelve a grabar con la cámara fija.':'Comprueba el giro de hombros y compara la posición de la cabeza en varias repeticiones.'};
    }
    if((phase===2||phase===3)&&angle==='face'){
      const compare=phase===2?top:base;
      const movement=difference(part(points,23,24),part(compare,23,24),scale);
      if(movement!==null)return {label:'Posición lateral de la pelvis',observation:Math.abs(movement)<.05?'La posición lateral se ve parecida entre las dos fases marcadas.':'La pelvis se ve desplazada hacia el '+(movement*side>0?'objetivo':'lado trasero')+' cerca de '+percent(movement)+' de tu base.',practice:movement*side<-.15&&!short?'Revisa si tu cuerpo se queda atrás. Ensaya la secuencia a media velocidad y vuelve a comparar.':manualChecks[phase]};
    }
    if(phase===4&&angle==='face'&&!short){
      const hips=part(points,23,24),ankles=part(base,27,28);
      const offset=difference(hips,ankles,scale);
      if(offset!==null)return {label:'Posición al terminar',observation:offset*side<-.13?'La pelvis se ve del lado trasero respecto al centro de tu base inicial.':'La pelvis queda cerca del centro o hacia el objetivo respecto a tu base inicial.',practice:'Revisa el giro del pecho y trata de sostener la terminación durante un instante.'};
    }
    return {label:'Comparación visual',observation:'Se detectaron puntos del cuerpo en este fotograma.',practice:manualChecks[phase]};
  }
  globalThis.SwingMetrics={assess,pairs,point,manualChecks};
})();

/* Green79 · Medidas dibujadas encima de la lámina 3D (stance, agarre, fases del swing).
 * Cada medida dice de dónde sale: «Convención» (instructor citado en la ficha) o «Modelo» (geometría de la animación). */
(()=>{
  'use strict';
  const f1=x=>Math.round(x*10)/10;
  const cm=m=>Math.round(m*100);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const len=a=>Math.hypot(a[0],a[1],a[2]);
  const deg=r=>Math.round(r*180/Math.PI);
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b)/(len(a)*len(b)||1))));

  /* ---------- Reparto del peso por palo y situación ---------- */
  const IRONS=['i5','i6','i7','i8','i9'];
  const WEDGES=['pw','gw','w56','sw'];
  function weight(clubId,sceneId){
    const c=clubId, s=sceneId;
    const out=(lead,src,basis,text,extra={})=>({lead,trail:100-lead,src,basis,text,...extra});
    if(s==='bunker'&&WEDGES.includes(c))return out(80,['GOLFCOM_CAMPBELL'],'Convención','Cerca del 80 % en la pierna delantera');
    if(s==='fringe')return out(60,['GOLFCOM_CHIP_SIECKMANN'],'Convención','Cerca del 60 % en el pie delantero');
    if(s==='fairbunker')return out(60,['GM_FAIRBUNKER'],'Convención','Cerca del 60 % en el lado delantero');
    if(s==='tree')return out(62,['GM_PUNCH'],'Convención','Entre el 60 y el 65 % en el pie delantero',{range:'60–65'});
    if(s==='down')return out(75,['GOLFCOM_DOWNHILL'],'Convención','Cerca del 75 % en el pie de abajo (delantero)');
    if(s==='up')return out(40,['GOLFCOM_UNEVEN'],'Convención','La mayor parte en el pie de abajo (trasero)',{approx:true,
      note:'La fuente no da un porcentaje: 40/60 es una aproximación del modelo para mostrar el lado.'});
    if(s==='above')return out(50,['GOLFCOM_UNEVEN'],'Convención','Peso hacia la parte delantera de los pies',{foot:'balls',
      note:'La fuente indica cargar la parte delantera de los pies; el 50/50 entre pies es del modelo.'});
    if(s==='below')return out(50,['GOLFCOM_UNEVEN'],'Convención','Peso en los talones',{foot:'heels',
      note:'La fuente indica cargar los talones; el 50/50 entre pies es del modelo.'});
    if(c==='driver')return out(50,['GM_WEIGHT'],'Convención','Bastante uniforme entre ambos pies');
    if(IRONS.includes(c)&&['tee','fairway','rough'].includes(s))return out(50,['GM_WEIGHT'],'Convención','Por igual entre ambos pies');
    return out(50,[],'Modelo','Parejo entre ambos pies',{approx:true,note:'Las fuentes consultadas no dan un porcentaje para este golpe.'});
  }

  /* ---------- Primitivas ---------- */
  const line=(a,b,cls,extra='')=>`<path class="${cls}" d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}"${extra}/>`;
  function arrow(a,b,cls){
    const d=[b[0]-a[0],b[1]-a[1]], L=Math.hypot(d[0],d[1])||1, u=[d[0]/L,d[1]/L], n=[-u[1],u[0]], h=4.2;
    const head=(p,s)=>`M${f1(p[0]-s*u[0]*h+n[0]*h*.6)} ${f1(p[1]-s*u[1]*h+n[1]*h*.6)}L${f1(p[0])} ${f1(p[1])}L${f1(p[0]-s*u[0]*h-n[0]*h*.6)} ${f1(p[1]-s*u[1]*h-n[1]*h*.6)}`;
    return `<path class="${cls}" d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}${head(b,1)}${head(a,-1)}"/>`;
  }
  function tag(x,y,text,cls='g79m-tag',anchor='middle'){
    const w=text.length*5.25+10, h=15;
    const x0=Math.max(2,Math.min(360-w-2,anchor==='middle'?x-w/2:anchor==='end'?x-w:x));
    const y0=Math.max(2,Math.min(300-h-2,y-h/2));
    return `<g class="${cls}"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(w)}" height="${h}" rx="7"/><text x="${f1(x0+w/2)}" y="${f1(y0+10.6)}" text-anchor="middle">${esc(text)}</text></g>`;
  }
  function badges(list,x=8,y=8){
    let out='';
    list.forEach((t,i)=>{out+=tag(x,y+7.5+i*18,t,'g79m-badge','start');});
    return out;
  }
  function arc(c,r,a0,a1,cls){
    const p=a=>[c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)];
    const A=p(a0),B=p(a1), large=Math.abs(a1-a0)>Math.PI?1:0, sweep=a1>a0?1:0;
    return `<path class="${cls}" d="M${f1(A[0])} ${f1(A[1])}A${f1(r)} ${f1(r)} 0 ${large} ${sweep} ${f1(B[0])} ${f1(B[1])}"/>`;
  }

  /* ---------- Geometría útil ---------- */
  function handsGap(pose){
    // distancia horizontal entre el extremo del mango y el frente del muslo delantero a esa altura
    const y=Math.min(pose.butt[1],pose.LH[1]);
    const t=Math.max(0,Math.min(1,(pose.LH[1]-y)/((pose.LH[1]-pose.LK[1])||1)));
    const thigh=add(pose.LH,mul(sub(pose.LK,pose.LH),t));
    const front=[pose.butt[0],y,thigh[2]+.075];
    return {gap:pose.butt[2]-front[2],front,from:[pose.butt[0],y,pose.butt[2]]};
  }

  /* ---------- Vista de frente: pies, bola, base y apoyo ---------- */
  function front(api,w){
    const P=api.addr(), s=api.setup, pr=api.project;
    const g=y=>api.ground(0,y);
    let out='';
    const foot=(f,lead)=>{
      const mid=mul(add(f.heel,f.toe),.5);
      const gp=[mid[0],g(mid[2]),mid[2]];
      return {mid:gp,p:pr(gp)};
    };
    const L=foot(P.lf,true), T=foot(P.tf,false);
    // huellas en el suelo con intensidad según el apoyo
    const print=(ft,pct,lead)=>{
      const p=ft.p, op=.22+.6*(pct/100);
      return `<ellipse class="g79m-print${lead?' lead':''}" cx="${f1(p[0])}" cy="${f1(p[1]+2)}" rx="${f1(Math.max(10,Math.min(26,(api.H*.05))))}" ry="6" style="fill-opacity:${op.toFixed(2)}"/>`;
    };
    out+=print(L,w.lead,true)+print(T,w.trail,false);
    // base
    const la=[s.feet.lead.a[0],g(0),0], ta=[s.feet.trail.a[0],g(0),0];
    const A=pr(la),B=pr(ta), yb=Math.min(Math.max(A[1],B[1])+16,api.H-44);
    out+=arrow([B[0],yb],[A[0],yb],'g79m-dim');
    out+=tag((A[0]+B[0])/2,yb+11,`Base ≈ ${cm(Math.abs(la[0]-ta[0]))} cm`);
    // centro de la base y bola
    const cx=(la[0]+ta[0])/2;
    const C=pr([cx,g(s.ad.ball[2]),s.ad.ball[2]]), Bl=pr([s.ad.ball[0],g(s.ad.ball[2]),s.ad.ball[2]]);
    out+=line([C[0],C[1]+6],[C[0],C[1]-70],'g79m-center');
    out+=`<circle class="g79m-ball" cx="${f1(Bl[0])}" cy="${f1(Bl[1])}" r="7"/>`;
    const off=s.ad.ball[0]-cx;
    out+=arrow([C[0],C[1]-8],[Bl[0],Bl[1]-8],'g79m-dim g79m-dim--ball');
    out+=tag(Bl[0],Bl[1]-24,Math.abs(off)<.012?'Bola en el centro':`Bola ${cm(Math.abs(off))} cm ${off>0?'adelante':'atrás'} del centro`);
    // barra de reparto con el porcentaje de cada pie
    const x0=24,x1=336,y=api.H-15, leftLead=api.setup.left;
    const first=leftLead?w.lead:w.trail, mid=x0+(x1-x0)*first/100;
    const trailRange=w.range?w.range.split('–').map(Number).reverse().map(v=>100-v).join('–'):null;
    const lbl=(lead)=>`${lead?'Delantero':'Trasero'} ${lead?(w.range||w.lead):(trailRange||w.trail)} %${w.approx?' aprox.':''}`;
    let extra='';
    const seg=(xa,xb,lead)=>{
      const r=`<rect class="${lead?'lead':'trail'}" x="${f1(xa)}" y="${y-8}" width="${f1(Math.max(0,xb-xa))}" height="16" rx="8"/>`;
      if(xb-xa>78)return r+`<text x="${f1((xa+xb)/2)}" y="${y+3.6}" text-anchor="middle">${esc(lbl(lead))}</text>`;
      extra+=tag((xa+xb)/2,y-20,lbl(lead),`g79m-pct${lead?' lead':''}`);
      return r;
    };
    out+=`<g class="g79m-bar">${seg(x0,mid,leftLead)}${seg(mid,x1,!leftLead)}</g>`+extra;
    if(w.foot)out+=tag(180,24,w.foot==='balls'?'Peso hacia la parte delantera de los pies':'Peso en los talones');
    return out;
  }

  /* ---------- Vista lateral: postura y distancias ---------- */
  function side(api){
    const P=api.addr(), s=api.setup, pr=api.project, m=api.model();
    let out='';
    // inclinación del tronco
    const p0=pr(P.P), p1=pr(P.S), up=pr(add(P.P,[0,.5,0]));
    out+=line(p0,p1,'g79m-axis')+line(p0,up,'g79m-ref');
    const a0=Math.atan2(up[1]-p0[1],up[0]-p0[0]), a1=Math.atan2(p1[1]-p0[1],p1[0]-p0[0]);
    out+=arc(p0,26,Math.min(a0,a1),Math.max(a0,a1),'g79m-arc');
    out+=tag(p1[0]+(p1[0]>p0[0]?40:-40),p1[1]-6,'Inclinación desde la cadera','g79m-tag g79m-tag--soft');
    void m;
    // extremo del mango – muslos: una mano abierta (convención)
    const hg=handsGap(P);
    const G=pr(hg.from), F=pr(hg.front);
    out+=arrow(F,G,'g79m-dim g79m-dim--gap');
    out+=tag((F[0]+G[0])/2,G[1]-14,`Una mano abierta · ${cm(Math.max(0,hg.gap))} cm en el modelo`,'g79m-tag g79m-tag--gap');
    // bola – línea de los pies (tobillos), la misma referencia de la ficha
    const footZ=0;
    const T=pr([s.ad.ball[0],api.ground(0,footZ),footZ]), Bp=pr([s.ad.ball[0],api.ground(0,s.ad.ball[2]),s.ad.ball[2]]);
    out+=arrow(T,Bp,'g79m-dim');
    out+=tag((T[0]+Bp[0])/2,Math.max(T[1],Bp[1])+13,`Bola a ${cm(s.ad.ball[2]-footZ)} cm de la línea de los pies`);
    // brazos: plomada desde el hombro
    const sh=pr(P.LS), shDown=pr([P.LS[0],P.G[1]-.05,P.LS[2]]);
    out+=line(sh,shDown,'g79m-ref g79m-ref--plumb');
    return out;
  }

  /* ---------- Agarre ---------- */
  function grip(api){
    const P=api.addr(), s=api.setup, pr=api.project;
    let out='';
    const lh=pr(P.leadHand), th=pr(P.trailHand), butt=pr(P.butt);
    out+=tag(lh[0]+(api.setup.left?-62:62),lh[1]-14,'Mano guía (guante)');
    out+=tag(th[0]+(api.setup.left?-62:62),th[1]+16,'Mano trasera');
    const choke=(s.cfg.choke||0)-(s.club.kind==='putter'?.06:.10);
    out+=line(butt,[butt[0]+(api.setup.left?28:-28),butt[1]],'g79m-ref');
    out+=tag(butt[0]+(api.setup.left?44:-44),butt[1]-2,choke>.005?`Mango ${cm(choke)} cm más abajo`:'Al extremo del mango',choke>.005?'g79m-tag g79m-tag--gap':'g79m-tag');
    return out;
  }

  /* ---------- Fases del swing ---------- */
  const PH=['Preparación','Subida','Parte alta','Impacto','Terminación'];
  function phaseOverlay(api,phase,opts={}){
    if(phase===undefined||phase===null)return '';
    const m=api.model(), P=api.pose(), A=api.addr(), pr=api.project;
    const ph=m.phases[phase]||{};
    let out='';
    if(opts.label!==false)out+=`<g class="g79m-stage"><rect x="0" y="0" width="${f1(14+PH[phase].length*6.4+20)}" height="20" rx="0"/><text x="8" y="14">${phase+1} · ${esc(PH[phase])}</text></g>`;
    const top=opts.label!==false?24:6;
    if(phase===0){
      if(api.side)out+=side(api);
      else if(api.front)out+=front(api,weight(api.setup.club.id,api.setup.scene));
      return out;
    }
    // líneas de hombros y caderas (dashed: preparación)
    const shoulder=(Q,cls)=>line(pr(Q.LS),pr(Q.TS),cls);
    const hips=(Q,cls)=>line(pr(Q.LH),pr(Q.TH),cls);
    if(phase<=3){
      out+=shoulder(A,'g79m-ref g79m-sh')+hips(A,'g79m-ref g79m-hp');
      out+=shoulder(P,'g79m-line g79m-sh')+hips(P,'g79m-line g79m-hp');
    }
    const turn=Math.round(Math.abs(ph.turn||0)), hip=Math.round(Math.abs(ph.hip||0));
    const list=[];
    if(phase===1)list.push(`Hombros ${turn}°`,`Caderas ${hip}°`);
    if(phase===2)list.push(`Hombros ${turn}°`,`Caderas ${hip}°`,`Separación ${Math.max(0,turn-hip)}°`);
    if(phase===3){
      list.push(`Caderas abiertas ${hip}°`);
      const lean=deg(angle(sub(P.butt,P.hosel),[0,1,0]));
      const ahead=P.G[0]-api.setup.ad.ball[0];
      list.push(ahead>.01?`Manos ${cm(ahead)} cm por delante de la bola`:'Manos a la altura de la bola');
      void lean;
    }
    if(phase===4){
      const heel=pr(P.tf.heel);
      out+=`<circle class="g79m-ring" cx="${f1(heel[0])}" cy="${f1(heel[1])}" r="9"/>`;
      list.push(ph.trailHeel>.4?'Talón trasero arriba':'Talón trasero apoyado');
      list.push('Peso sobre el pie delantero');
    }
    out+=badges(list,8,top);
    return out;
  }

  globalThis.SwingMeasures={weight,front,side,grip,phaseOverlay,handsGap};
})();

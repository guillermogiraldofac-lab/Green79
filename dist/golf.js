(() => {
  const clubs = [
    ['driver','Driver','DRV','Maderas', .88, 'amplia','Salida desde el tee','Coloca la bola frente al talón adelantado. Inclina el tronco ligeramente hacia el pie trasero.','Haz un giro completo y barre la bola del tee. Termina en equilibrio sobre la pierna adelantada.'],
    ['m3','Madera 3','M3','Maderas', .69,'amplia','Salida controlada o tiro largo desde un buen lie','Adelanta la bola respecto del centro y mantén la postura atlética. Desde el fairway, prioriza un lie limpio.','Barre el césped con el palo; mantén un ritmo fluido. Si la bola está hundida, prefiere un hierro.'],
    ['m5','Madera 5','M5','Maderas', .63,'amplia','Tiro largo con más altura','Coloca la bola algo adelantada, con una base estable y los hombros alineados al objetivo.','Gira el torso y roza el césped. Deja que el loft eleve la bola.'],
    ['i5','Hierro 5','H5','Hierros', .64,'media','Aproximación larga o golpe bajo','Coloca la bola un poco adelantada respecto del centro.','Mantén el ritmo y busca contactar primero la bola y después el césped.'],
    ['i6','Hierro 6','H6','Hierros', .61,'media','Aproximación media a larga','Parte con la bola apenas adelantada y el peso equilibrado.','Gira sin desplazar el torso hacia atrás. Deja que el palo siga hacia un final equilibrado.'],
    ['i7','Hierro 7','H7','Hierros', .58,'media','Aproximación media con control','Pon la bola cerca del centro y deja los brazos colgar con naturalidad.','Lleva el punto bajo del arco por delante de la bola. Practica marcando una línea en el césped.'],
    ['i8','Hierro 8','H8','Hierros', .55,'media','Aproximación media a corta','Ubica la bola cerca del centro. Flexiona suavemente las rodillas.','Gira el pecho a través del impacto. Busca un contacto limpio y un final estable.'],
    ['i9','Hierro 9','H9','Hierros', .53,'media','Aproximación corta o chip rodado','Para un golpe completo, empieza con la bola cerca del centro.','Preserva el ritmo del swing; en un chip, acorta el movimiento y elige el punto de caída.'],
    ['pw','Pitch (PW)','PW','Wedges', .51,'media','Aproximación corta o chip','Coloca la bola al centro. Acerca los pies para un golpe parcial.','Ajusta la distancia con la amplitud del giro. Elige dónde debe caer la bola.'],
    ['gw','Gap wedge','GW','Wedges', .50,'media','Aproximación entre PW y los wedges más abiertos','Sitúa la bola al centro y usa una base algo más estrecha para el golpe parcial.','Ensaya longitudes distintas de swing y registra el vuelo de cada una por separado.'],
    ['w56','Wedge 56°','56°','Wedges', .50,'estrecha','Pitch alto o arena cerca del green','Para un pitch en césped, usa la bola cerca del centro y una base cómoda.','Haz un giro corto y fluido. En arena, cambia a la técnica de búnker cercano.'],
    ['sw','Sand wedge','SW','Wedges', .52,'estrecha','Salida de arena o pitch corto','Ajusta la postura al lie. En césped, empieza con la bola cerca del centro.','En arena blanda, utiliza la suela y continúa el giro. En césped, deja que el loft eleve la bola.'],
    ['putter','Putter','PT','Putter', .57,'media','Rodar la bola en el green','Alinea la cara al punto de salida, con la bola apenas adelantada y los ojos sobre la bola o ligeramente por dentro.','Mueve hombros y brazos juntos. Ajusta la longitud del movimiento para controlar la velocidad.'],
  ].map(([id,name,short,group,ball,width,use,stance,swing])=>({id,name,short,group,ball,width,use,stance,swing}));

  const scenes = [
    ['tee','Salida (tee)','Driver, madera 3 o madera 5','driver m3 m5 i5 i6 i7 i8 i9 pw gw w56 sw','Prioriza un lado amplio. En un par 3, considera el hierro que cubra la distancia de vuelo con margen.'],
    ['fairway','Fairway','Aproximación desde un lie limpio','i7 i8 i9 i6 i5 m5 m3 pw gw w56 sw','Elige el palo según tu distancia de vuelo y apunta a una zona amplia del green.'],
    ['rough','Rough','Salida del pasto alto','i8 i9 pw gw sw w56','Si la bola está hundida, usa un palo con loft y elige una zona despejada. Acorta el agarre y mantén el giro.'],
    ['fringe','Borde del green','Chip rodado','i9 pw gw putter w56 sw','Elige un punto de caída cerca del borde. Si hay paso firme hasta el green, considera el putter. Para un chip, junta algo los pies y siente más presión en el pie delantero.'],
    ['bunker','Búnker cercano','Salida de arena blanda','sw w56','Afirma los pies, abre un poco la cara y adelanta la bola. Toca la arena detrás de la bola y deja que el palo continúe. Si el labio es alto, prioriza salir.'],
    ['fairbunker','Búnker de fairway','Contacto limpio desde arena','i8 i9 pw i7 i6 i5 gw w56 sw','Elige loft suficiente para superar el labio. Toma el agarre algo más abajo y busca pegar a la bola antes de la arena.'],
    ['up','Pendiente ascendente','Aproximación cuesta arriba','i7 i8 i9 i6 i5 pw gw w56 sw','Alinea los hombros con la pendiente y acerca la bola al pie más alto. Gira siguiendo la subida y conserva el equilibrio.'],
    ['down','Pendiente descendente','Golpe cuesta abajo','i9 pw gw i8 i7 sw w56','Alinea los hombros con la pendiente. Coloca la bola algo más atrás y sigue la bajada con el palo. La bola puede salir más baja.'],
    ['above','Bola más alta que los pies','Golpe en ladera','i8 i9 i7 pw gw w56 sw','Acorta el agarre y usa un giro controlado. Ajusta la puntería si tu bola curva hacia el lado del pie delantero.'],
    ['below','Bola más baja que los pies','Golpe en ladera','i8 i9 i7 pw gw w56 sw','Separa un poco los pies, lleva las caderas hacia atrás y mantén la flexión durante el contacto.'],
    ['tree','Debajo de árboles','Golpe de recuperación bajo','i6 i5 i7 i8','Busca primero una salida despejada. Lleva la bola algo atrás y acorta el swing para controlar la altura.'],
    ['green','Green','Putt de control','putter','Lee la caída desde detrás de la bola. Elige la línea y practica la longitud del movimiento según la velocidad.']
  ].map(([id,name,title,options,tip])=>({id,name,title,options:options.split(' '),tip}));

  const results = {target:'En objetivo',left:'A la izquierda',right:'A la derecha',short:'Corto',long:'Largo',hazard:'Obstáculo',holed:'Embocado'};
  const contacts = {clean:'Limpio',thin:'Fino',fat:'Pesado',heel:'Talón',toe:'Punta'};
  const swings = {full:'Completo',partial:'Parcial',chip:'Chip',sand:'Salida de arena',punch:'Golpe bajo',putt:'Putt'};
  const fairways = {yes:'Sí',left:'Izquierda',right:'Derecha',short:'Corto',other:'Otro',na:'No aplica'};
  const girs = {yes:'Sí',no:'No'};
  const bunkerResults = {yes:'Sí',no:'No',na:'No aplica'};
  const blankHole = (num,par=4,distance=null) => ({num,par,distance,strokes:null,putts:null,penalties:0,fir:'',gir:'',sand:'',firstPutt:null,notes:'',shots:[],saved:false});
  const dateKey = () => new Date().toLocaleDateString('en-CA');
  const uid = () => globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2));
  const newRound = (course='Mi campo',size=18,date=dateKey(),config=[]) => ({
    id:uid(),course,date,size,current:1,complete:false,holes:Array.from({length:size},(_,i)=>blankHole(i+1,config[i]?.par ?? 4,config[i]?.distance ?? null))
  });
  const normalize = value => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2013\u2014-]/g,' ').replace(/\s+/g, ' ').trim();
  const clubAliases = {
    driver:'driver|drive|draiver|palo de salida',m3:'madera(?: de)? (?:3|tres)',m5:'madera(?: de)? (?:5|cinco)',i5:'hierro(?: numero)? (?:5|cinco)|h5',i6:'hierro(?: numero)? (?:6|seis)|h6',i7:'hierro(?: numero)? (?:7|siete)|h7',i8:'hierro(?: numero)? (?:8|ocho)|h8',i9:'hierro(?: numero)? (?:9|nueve)|h9',
    pw:'p\\s*w|pitch(?:ing wedge)?|pich',gw:'g\\s*w|gap(?: wedge)?|ge doble u',w56:'(?:wedge(?: de)? (?:56|cincuenta y seis)|(?:56|cincuenta y seis) grados|^(?:56|cincuenta y seis)(?=,|$))',sw:'s\\s*w|sand(?: wedge)?',putter:'putter|pater|potter'
  };
  const digits = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte'.split(' ');
  const tens = {treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90};
  const hundreds = {cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
  const values = {...Object.fromEntries(digits.map((d,i)=>[d,i])),un:1,una:1,...tens,...hundreds};
  const intWords = '(?:' + [...Object.keys(values),'veinti(?:uno|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)'].sort((a,b)=>b.length-a.length).join('|') + ')';
  const numberWords = '(?:' + Object.keys(hundreds).join('|') + ')(?: ' + intWords + '(?: y ' + intWords + ')?)?|' + intWords + '(?: y ' + intWords + ')?';
  const numberPattern = '(?:\\d+(?:[.,]\\d+)?|(?:' + numberWords + ')(?: (?:coma|punto) ' + intWords + ')?)';
  const wordValue = token => values[token] ?? (token.startsWith('veinti') ? 20 + values[token.slice(6)] : 0);
  function asNumber(value) {
    if (/^\d/.test(value)) return Number(value.replace(',','.'));
    const [integer,decimal] = value.split(/ (?:coma|punto) /);
    const total = integer.split(' ').filter(x=>x!=='y').reduce((sum,x)=>sum+wordValue(x),0);
    return decimal ? total + Number('0.' + wordValue(decimal)) : total;
  }
  const voiceClubEntries=Object.entries(clubAliases).map(([id,alias])=>[id,new RegExp('\\b(?:'+alias+')\\b')]);
  const clubSpoken=text=>voiceClubEntries.find(([,alias])=>alias.test(text))?.[0];
  function spokenClubs(text){
    const aliases=Object.values(clubAliases).join('|');
    return [...text.matchAll(new RegExp('\\b(?:'+aliases+')\\b','g'))].map(match=>clubSpoken(match[0])).filter(Boolean);
  }
  function parseVoice(input,kind='score',unit='m') {
    const normalized=normalize(input);
    const list=kind==='score'?normalized.match(/\bpalos(?: en orden| por golpe| usados)?(?: fueron| son)?\s*[:=]?\s*(.*)$/):null;
    const s=list?normalized.slice(0,list.index):normalized;
    const found={};
    const read = (before,after,text=s) => {
      const match = (before && text.match(new RegExp('\\b(?:'+before+')\\s*(?:de\\s+|a\\s+|:\\s*)?('+numberPattern+')\\b'))) ||
        (after && text.match(new RegExp('\\b('+numberPattern+')\\s*(?:'+after+')\\b')));
      return match ? asNumber(match[1]) : null;
    };
    const copyNumber = (key,before,after,min,max,integer=true,text=s) => {
      const n=read(before,after,text);
      if(n!==null && n>=min && n<=max && (!integer || Number.isInteger(n))) found[key]=n;
    };
    const requestedHole=read('hoyo','');
    if(Number.isInteger(requestedHole))found.hole=requestedHole;
    if (kind==='score') {
      if(list){
        const sequence=spokenClubs(list[1]);
        if(sequence.length)found.clubs=sequence;
      }
      copyNumber('strokes','golpes','golpes?',1,99);
      if(found.strokes===undefined){
        const sentence=s.split(/[.!?]/)[0];
        const fallback=sentence.match(new RegExp('\\b(?:hice|total)\\s+('+numberPattern+')(?=\\s*(?:$|[,;]))'));
        if(fallback&&asNumber(fallback[1])>0&&asNumber(fallback[1])<=99)found.strokes=asNumber(fallback[1]);
      }
      const puttCountText = s.replace(/\bprimer\s+putt\b/g, 'distancia inicial');
      copyNumber('putts','putts?|pots?','putts?|pots?',0,99,true,puttCountText);
      copyNumber('penalties','penalizacion(?:es)?|castigos?','penalizacion(?:es)?|castigos?',0,99);
      if (/\b(?:sin (?:penalizacion(?:es)?|castigos?)|ninguna penalizacion)\b/.test(s)) found.penalties=0;
      copyNumber('par','par','',3,6);
      copyNumber('firstPutt','primer putt','',0,150,false);
      const firstPuttUnit = s.match(new RegExp('\\bprimer putt\\s+(?:de\\s+|a\\s+)?'+numberPattern+'\\s*(yardas?|metros?|yd|m)\\b'))?.[1];
      if (found.firstPutt!==undefined && (firstPuttUnit ? /^(yarda|yd)/.test(firstPuttUnit) : unit==='yd')) found.firstPutt*=.9144;
      if (/\b(?:sin calle|falle (?:la )?calle|fairway no)\b/.test(s)) found.fir='other';
      else if (/\b(?:calle|fairway) (?:a la )?(izquierda|derecha|corto)\b/.test(s)) found.fir=s.match(/\b(?:calle|fairway) (?:a la )?(izquierda|derecha|corto)\b/)[1].replace('izquierda','left').replace('derecha','right').replace('corto','short');
      else if (/\b(?:calle|fairway) (?:si|acertad[oa]|lograd[oa])\b|\b(?:en calle|en el fairway|a calle)\b/.test(s)) found.fir='yes';
      if (/\b(?:sin green en regulacion|falle (?:el )?green|green(?: en regulacion)? no|gir no)\b/.test(s)) found.gir='no';
      else if (/\b(?:green en regulacion|gir si)\b/.test(s)) found.gir='yes';
      return found;
    }
    if(spokenClubs(s).length>1)return {multiple:true};
    const club=clubSpoken(s);
    if(club)found.club=club;
    const ordinals=['primer','segundo','tercer','cuarto','quinto','sexto','septimo','octavo','noveno','decimo'];
    const ordinal=s.match(/\b(primer[oa]?|segundo|tercer[oa]?|cuarto|quinto|sexto|septimo|octavo|noveno|decimo) golpe\b/)?.[1];
    if(ordinal)found.sequence=ordinals.indexOf(ordinal.replace(/^(primer|tercer)[oa]$/,'$1'))+1;
    else copyNumber('sequence','golpe(?: numero)?','',1,99);
    if(/^salida\b/.test(s)||/\bsalida con\b/.test(s))found.sequence??=1;
    const unitMatch = 'yardas?|metros?|yd|m';
    for (const [key,label] of [['carry','vuelo|carry|volo|de vuelo'],['total','distancia total|total'],['remaining','distancia al objetivo|faltaban|quedaban|al objetivo']]) {
      copyNumber(key,label,'(?:'+unitMatch+')\\s+(?:de\\s+)?(?:'+label+')',0,650,false);
      if (found[key]===undefined) continue;
      const units = s.match(new RegExp('\\b(?:'+label+')\\s+(?:de\\s+|a\\s+)?'+numberPattern+'\\s*('+unitMatch+')\\b'))?.[1] ||
        s.match(new RegExp('\\b'+numberPattern+'\\s*('+unitMatch+')\\s+(?:de\\s+)?(?:'+label+')\\b'))?.[1];
      if (units ? /^(yarda|yd)/.test(units) : unit==='yd') found[key]*=.9144;
    }
    if(found.carry===undefined && found.total===undefined && found.remaining===undefined) {
      const distance=s.match(new RegExp('\\b('+numberPattern+')\\s*('+unitMatch+')\\b'));
      if(distance && asNumber(distance[1])<=650) found.total=asNumber(distance[1])*(/^(yarda|yd)/.test(distance[2])?.9144:1);
    }
    for (const [id,re] of [['fairbunker',/bunker de (fairway|calle)/],['bunker',/bunker|arena/],['above',/bola (arriba|mas alta)/],['below',/bola (abajo|mas baja)/],['up',/cuesta arriba|ascendente/],['down',/cuesta abajo|descendente/],['rough',/rough|pasto alto/],['fringe',/borde del green/],['fairway',/calle|fairway/],['tee',/salida|\btee\b/],['green',/green/]]) {
      if(re.test(s)) {found.lie=id; break;}
    }
    for (const [id,re] of [['holed',/embocad[oa]|emboc[eé]/],['left',/izquierda/],['right',/derecha/],['hazard',/obstaculo|al agua/],['short',/\bcort[oa]\b/],['long',/\blarg[oa]\b/],['target',/en objetivo|al objetivo$/]]) {
      if(re.test(s)) {found.result=id;break;}
    }
    for (const [id,re] of [['thin',/\bfin[oa]\b/],['fat',/pesad[oa]|tierra primero/],['heel',/talon/],['toe',/punta/],['clean',/limpi[oa]/]]) {
      if(re.test(s)) {found.contact=id;break;}
    }
    for (const [id,re] of [['punch',/golpe bajo|punch/],['partial',/parcial|medio swing/],['sand',/salida (de|desde) arena/],['chip',/\bchip\b/],['putt',/\bputt\b/],['full',/completo/]]) {
      if(re.test(s)) {found.swing=id;break;}
    }
    if(!found.club&&found.swing==='putt')found.club='putter';
    if(found.club==='putter'){
      found.lie??='green';
      found.swing??='putt';
    }
    return found;
  }

  function summarize(holes) {
    const played=holes.filter(h=>h.saved);
    const greens=played.filter(h=>h.gir);
    const fairwayHoles=played.filter(h=>h.par>3 && h.fir && h.fir!=='na');
    const putting=played.filter(h=>h.putts!==null);
    const strokes=played.reduce((t,h)=>t+(h.strokes??0),0);
    const par=played.reduce((t,h)=>t+h.par,0);
    return {
      played:played.length,strokes,par,delta:strokes-par,
      penalties:played.reduce((t,h)=>t+h.penalties,0),
      putts:putting.reduce((t,h)=>t+h.putts,0),putting:putting.length,
      gir:greens.filter(h=>h.gir==='yes').length,greens:greens.length,
      fir:fairwayHoles.filter(h=>h.fir==='yes').length,fairways:fairwayHoles.length,
      threePutts:putting.filter(h=>h.putts>=3).length,
      sand:played.filter(h=>h.sand==='yes').length,sandAttempts:played.filter(h=>h.sand && h.sand!=='na').length,
      shots:played.flatMap(h=>h.shots)
    };
  }

  function clubStats(shots,club) {
    const used=shots.filter(s=>s.club===club);
    const full=used.filter(s=>s.swing==='full');
    const carries=full.filter(s=>s.carry>0).map(s=>s.carry).sort((a,b)=>a-b);
    const totals=full.filter(s=>s.total>0).map(s=>s.total);
    const directional=used.filter(s=>s.result);
    const mid=Math.floor(carries.length/2);
    return {used:used.length,sample:carries.length,carry:carries.length ? (carries[mid]+carries[Math.floor((carries.length-1)/2)])/2 : null,
      totalSample:totals.length,total:totals.length?totals.reduce((sum,value)=>sum+value,0)/totals.length:null,
      onTarget:directional.filter(s=>s.result==='target'||s.result==='holed').length,recorded:directional.length};
  }
  globalThis.Golf={clubs,scenes,results,contacts,swings,fairways,girs,bunkerResults,blankHole,newRound,dateKey,uid,parseVoice,summarize,clubStats};
})();

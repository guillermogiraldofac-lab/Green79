(() => {
  'use strict';

  const modelRoot='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/';
  const modelAsset='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  let modelPromise;
  const {swingPhases}=SwingLessons;
  const stamp=value=>Number.isFinite(value)?new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value)+' s':'—';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  function detector(){
    if(!modelPromise){
      modelPromise=import(modelRoot+'vision_bundle.mjs').then(async ({FilesetResolver,PoseLandmarker})=>{
        const kit=await FilesetResolver.forVisionTasks(modelRoot+'wasm');
        return PoseLandmarker.createFromOptions(kit,{
          baseOptions:{modelAssetPath:modelAsset,delegate:'CPU'},
          runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.55,outputSegmentationMasks:false
        });
      }).catch(error=>{modelPromise=null;throw error;});
    }
    return modelPromise;
  }
  function eventFrom(target,event){
    return new Promise((resolve,reject)=>{
      const abort=new AbortController();
      const timer=setTimeout(()=>finish(new Error('No se pudo leer el fotograma.')),7000);
      function finish(error){
        clearTimeout(timer);abort.abort();
        if(error)reject(error);else resolve();
      }
      target.addEventListener(event,()=>finish(),{once:true,signal:abort.signal});
      target.addEventListener('error',()=>finish(new Error('Este navegador no reconoce el archivo.')),{once:true,signal:abort.signal});
    });
  }
  async function seekFrame(video,time){
    if(video.readyState<2){await eventFrom(video,'loadeddata');}
    if(Math.abs(video.currentTime-time)<.007)return;
    const waited=eventFrom(video,'seeked');
    video.currentTime=Math.min(time,Math.max(0,video.duration-.01));
    await waited;
  }
  function markup(){
    const emptyMarks=swingPhases.map((name,i)=>`<button class="swing-mark" type="button" data-studio-phase="${i}" aria-pressed="false"><strong>${name}</strong><small>Sin marcar</small></button>`).join('');
    return `<section id="swing-studio" class="card swing-studio" aria-labelledby="studio-title">
      <header class="studio-header"><div><h2 id="studio-title">Compara tu swing</h2><p>Graba el cuerpo completo, el palo y la bola. El video se revisa localmente durante esta sesión.</p></div>
      <div class="studio-actions"><button type="button" class="button primary" data-studio="record">Grabar swing</button><button type="button" class="button outline" data-studio="upload">Cargar video</button><button type="button" class="button outline" data-studio="native" hidden>Usar cámara del celular</button></div></header>
      <input id="swing-file" type="file" accept="video/*,.mov,.mp4,.webm,.m4v" hidden>
      <input id="swing-camera-file" type="file" accept="video/*" capture="environment" hidden>
      <div class="studio-status" role="status" aria-live="polite" hidden></div>
      <div class="studio-body" hidden>
        <div class="studio-columns">
          <div>
            <div class="studio-caption"><strong>Tu video</strong><span class="studio-filename"></span><button type="button" class="button outline" data-studio="drive" hidden>Guardar en Drive</button></div>
            <div class="studio-viewer"><video playsinline controls preload="metadata" aria-label="Tu video de swing"></video><svg class="studio-overlay" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" hidden></svg></div>
          </div>
          <div class="studio-reference"></div>
        </div>
        <div class="studio-review">
          <div class="studio-timing">
            <div class="studio-scrub"><button type="button" class="icon-button" data-studio="back" aria-label="Retroceder 0,04 segundos">−</button><input type="range" class="studio-range" min="0" max="1" step=".01" value="0" aria-label="Posición del video"><button type="button" class="icon-button" data-studio="forward" aria-label="Avanzar 0,04 segundos">+</button><output class="studio-time">0,00 s</output></div>
            <button type="button" class="button outline" data-studio="mark">Marcar fase</button>
          </div>
          <div class="studio-marks" role="group" aria-label="Fases marcadas en mi video">${emptyMarks}</div>
          <p class="studio-help">Escoge una fase, pausa en el instante indicado y toca <strong>Marcar fase</strong>. Puedes ajustar cada marca con los controles − y +.</p>
          <div class="studio-options">
            <label class="field"><span>Ángulo de tu toma</span><select data-studio="angle"><option value="face">Frontal</option><option value="line">Detrás de la línea</option></select></label>
            <label class="field studio-direction"><span>¿Hacia dónde va la bola en pantalla?</span><select data-studio="direction"><option value="auto">Según mi lateralidad</option><option value="left">A la izquierda</option><option value="right">A la derecha</option></select></label>
            <button type="button" class="button primary" data-studio="analyze">Analizar postura</button>
            <label class="studio-points"><input type="checkbox" data-studio="overlay" checked> Ver líneas del cuerpo</label>
          </div>
          <div class="studio-feedback" aria-live="polite"></div>
        </div>
      </div>
    </section>`;
  }
  function create(config){
    const marks=Array(swingPhases.length).fill(null), poses=Array(swingPhases.length).fill(null);
    let referenceKey;
    let section,player,clip=null,previewUrl=null,stream=null,recording=null,requestId=0,analysisId=0,busy=false;
    let angle='face',direction='auto',overlay=true,playhead=0,recordedDuration=null,uploading=false;
    const query=s=>section?.querySelector(s);
    const nowPhase=()=>config.phase();
    const clipDuration=()=>Number.isFinite(player?.duration)?player.duration:recordedDuration;
    function status(text=''){
      const entry=query('.studio-status');
      if(entry){entry.hidden=!text;entry.textContent=text;}
    }
    function stopCamera(){
      if(recording && recording.state!=='inactive')recording.stop();
      stream?.getTracks().forEach(track=>track.stop());
      stream=null;
    }
    function beforeRender(){
      ++requestId;
      if(player && !stream && Number.isFinite(player.currentTime))playhead=player.currentTime;
      if(stream){
        if(recording)recording.onstop=null;
        stopCamera();recording=null;
      }
      section=null;player=null;
    }
    function mount(root){
      section=root;referenceKey=null;
      if(!root)return;
      player=query('video');
      root.addEventListener('click',click);
      root.addEventListener('change',change);
      root.addEventListener('input',input);
      for(const event of ['timeupdate','seeked','loadeddata','pause','play']){
        player.addEventListener(event,updateTime);
      }
      player.addEventListener('error',()=>{
        if(clip){status('El navegador no pudo abrir este video. Prueba con un archivo MP4 compatible.');refresh();}
      });
      if(previewUrl) attach(false);
      else refresh();
    }
    function attach(reset){
      if(!player||!clip)return;
      player.srcObject=null;player.src=previewUrl;player.controls=true;player.muted=false;
      const current=clip;
      player.addEventListener('loadedmetadata',()=>{
        if(current!==clip||!player)return;
        const duration=clipDuration();
        if(!Number.isFinite(duration)||duration<=0){
          status('Este archivo no expone una duración que se pueda revisar. Prueba con un video MP4.');return;
        }
        query('.studio-range').max=duration;
        if(playhead>0)player.currentTime=Math.min(playhead,Math.max(0,duration-.01));
        refresh();
      },{once:true});
      if(reset)playhead=0;
      refresh();
    }
    function loadClip(file,durationHint=null){
      if(!file)return;
      if(!file.size){
        status('El video está vacío. Selecciona otro archivo.');return;
      }
      analysisId++;busy=false;
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      clip=file;previewUrl=URL.createObjectURL(file);recordedDuration=durationHint;
      marks.fill(null);poses.fill(null);playhead=0;
      status();attach(true);
    }
    async function record(){
      if(recording?.state==='recording'){
        stopCamera();return;
      }
      const ticket=++requestId;
      if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){
        query('#swing-camera-file')?.click();return;
      }
      const recordButton=query('[data-studio="record"]');
      recordButton.disabled=true;
      status('El navegador solicitará acceso a la cámara.');
      try{
        const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
        if(ticket!==requestId||!player){camera.getTracks().forEach(track=>track.stop());return;}
        stream=camera;
        const format=['video/mp4','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
        recording=format?new MediaRecorder(stream,{mimeType:format}):new MediaRecorder(stream);
        const chunks=[];
        const startedAt=performance.now();
        recording.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
        recording.onstop=()=>{
          const mime=recording?.mimeType||chunks[0]?.type||'video/webm';
          recording=null;stopCamera();
          const file=new File(chunks,'Mi swing.'+(mime.includes('mp4')?'mp4':'webm'),{type:mime});
          if(ticket===requestId){
            if(file.size){
              loadClip(file,Math.max(.01,(performance.now()-startedAt)/1000));
            }else {status('No se capturó un video. Vuelve a intentar.');if(clip)attach(false);}
            refresh();
          }
        };
        recording.onerror=()=>{
          if(recording)recording.onstop=null;
          stopCamera();recording=null;
          if(clip)attach(false);
          status('La grabación se interrumpió. También puedes grabar con la cámara del celular y cargar el archivo.');
          refresh();
        };
        player.pause();player.removeAttribute('src');player.srcObject=stream;player.muted=true;player.controls=false;
        recording.start(250);
        void player.play().catch(()=>{});
        status('Grabando sin audio. Toca Detener grabación al terminar.');
        refresh();
      }catch{
        stopCamera();recording=null;
        if(ticket===requestId&&player){
          if(clip)attach(false);
          query('[data-studio="native"]').hidden=false;
          status('La cámara del navegador no está disponible. Usa la cámara del celular o carga un video.');
          refresh();
        }
      }finally{
        if(ticket===requestId)recordButton.disabled=false;
      }
    }
    function click(event){
      const tag=event.target.closest('[data-studio],[data-studio-phase]');
      if(!tag||tag.disabled)return;
      if(tag.dataset.studioPhase!==undefined){
        config.selectPhase(Number(tag.dataset.studioPhase));return;
      }
      const action=tag.dataset.studio;
      if(action==='upload'){query('#swing-file')?.click();return;}
      if(action==='native'){query('#swing-camera-file')?.click();return;}
      if(action==='record'){void record();return;}
      if(action==='drive'){void saveToDrive();return;}
      if(!clip||stream||!player||!Number.isFinite(clipDuration()))return;
      if(action==='back'||action==='forward'){
        player.pause();
        player.currentTime=Math.min(clipDuration(),Math.max(0,player.currentTime+(action==='back'?-.04:.04)));return;
      }
      if(action==='mark'){
        const index=nowPhase();
        player.pause();
        if(marks[index]!==player.currentTime){
          ++analysisId;busy=false;poses[index]=null;marks[index]=player.currentTime;
        }
        const order=marks.filter(value=>value!==null);
        const ascending=order.every((value,i)=>i===0||value>order[i-1]);
        status(ascending?swingPhases[index]+' marcada en '+stamp(marks[index])+'.':'Revisa el orden de las fases. Cada marca debería quedar después de la anterior.');
        refresh();return;
      }
      if(action==='analyze')void analyze();
    }
    // Optional hook: config.backupVideo(file, meta, onProgress) saves the clip in Google Drive.
    async function saveToDrive(){
      if(!clip||stream||uploading||typeof config.backupVideo!=='function')return;
      const file=clip;
      uploading=true;refresh();
      status('Guardando el video en Google Drive…');
      try{
        const result=await config.backupVideo(file,{phase:swingPhases[nowPhase()]},fraction=>{
          if(uploading&&file===clip)status('Guardando el video en Google Drive… '+Math.round(fraction*100)+' %');
        });
        if(file===clip)status(result?.message??'Video guardado en Google Drive.');
      }catch(error){
        if(file===clip)status(error?.message||'No se pudo guardar el video en Google Drive.');
      }finally{
        uploading=false;refresh();
      }
    }
    function input(event){
      if(!event.target.matches('.studio-range')||!player)return;
      player.pause();player.currentTime=Number(event.target.value);
    }
    function change(event){
      const field=event.target;
      if(field.id==='swing-file'||field.id==='swing-camera-file'){
        loadClip(field.files[0]);field.value='';return;
      }
      if(field.dataset.studio==='overlay')overlay=field.checked;
      if(field.dataset.studio==='angle')angle=field.value;
      if(field.dataset.studio==='direction')direction=field.value;
      refresh();
    }
    function syncPhase(){
      if(player && clip && !stream && marks[nowPhase()]!==null && Number.isFinite(clipDuration())){
        player.pause();
        player.currentTime=marks[nowPhase()];
      }
      refresh();
    }
    function updateTime(){
      if(!player||stream)return;
      playhead=player.currentTime;
      const range=query('.studio-range'),time=query('.studio-time');
      if(range&&time){range.value=playhead;time.textContent=stamp(playhead);}
      drawOverlay();
    }
    function refresh(){
      if(!section||!player)return;
      const capturing=Boolean(stream);
      const visible=Boolean(clip)||capturing;
      const reviewing=Boolean(clip)&&!capturing;
      const canSeek=reviewing&&!player.error&&Number.isFinite(clipDuration())&&clipDuration()>0;
      query('.studio-body').hidden=!visible;
      query('.studio-review').hidden=!reviewing;
      query('.studio-filename').textContent=capturing?'Grabación en curso':clip?.name??'';
      query('[data-studio="record"]').textContent=capturing?'Detener grabación':'Grabar swing';
      query('[data-studio="upload"]').disabled=capturing;
      const driveButton=query('[data-studio="drive"]');
      driveButton.hidden=typeof config.backupVideo!=='function'||!clip||capturing;
      driveButton.disabled=uploading;
      driveButton.textContent=uploading?'Guardando…':'Guardar en Drive';
      if(!visible)return;
      const referenceIndex=nowPhase();
      const selected=config.reference(referenceIndex);
      if(referenceIndex!==referenceKey){
        referenceKey=referenceIndex;
        const visual=query('.studio-reference');
        visual.innerHTML=selected.stage;
        const details=visual.querySelector('.studio-reference-film');
        details.addEventListener('toggle',()=>{
          const sample=details.querySelector('video');
          if(!details.open){sample.pause();return;}
          if(sample.getAttribute('src'))return;
          const first=Number(sample.dataset.start),end=first+5;
          sample.addEventListener('loadedmetadata',()=>{sample.currentTime=first;},{once:true});
          sample.addEventListener('timeupdate',()=>{
            if(!sample.seeking&&sample.currentTime>=end){sample.pause();sample.currentTime=end-.06;}
          });
          sample.src=sample.dataset.src;
        });
      }
      query('.studio-range').disabled=!canSeek;
      query('[data-studio="back"]').disabled=!canSeek;
      query('[data-studio="forward"]').disabled=!canSeek;
      query('[data-studio="mark"]').disabled=!canSeek;
      query('[data-studio="mark"]').textContent=marks[nowPhase()]===null?'Marcar fase':'Actualizar marca';
      query('[data-studio="analyze"]').disabled=!canSeek||busy||marks.every(value=>value===null);
      query('[data-studio="analyze"]').textContent=busy?'Analizando…':'Analizar postura';
      query('[data-studio="angle"]').value=angle;
      query('[data-studio="direction"]').value=direction;
      query('.studio-direction').hidden=angle!=='face';
      query('[data-studio="overlay"]').checked=overlay;
      section.querySelectorAll('[data-studio-phase]').forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(i===nowPhase()));
        button.querySelector('small').textContent=marks[i]===null?'Sin marcar':stamp(marks[i]);
      });
      const estimate=selected.matches?SwingMetrics.assess({phase:referenceIndex,poses,angle,reference:selected.family,direction:direction==='auto'?(selected.left?'left':'right'):direction}):null;
      query('.studio-feedback').innerHTML=estimate
        ?`<h3>${escape(estimate.label)}</h3><p>${escape(estimate.observation)}</p><p><strong>Qué ajustar</strong> ${escape(estimate.practice)}</p><small>Estimación en 2D. Revisa visualmente el palo, la bola y el contacto.</small>`
        :`<h3>Qué revisar en ${swingPhases[referenceIndex].toLowerCase()}</h3><p>${escape(selected.check??SwingMetrics.manualChecks[referenceIndex])}</p>${selected.matches?'':'<small>Usa la indicación del escenario para revisar tu video.</small>'}`;
      updateTime();
    }
    function drawOverlay(){
      const svg=query('.studio-overlay');
      const phase=nowPhase(), current=poses[phase], mark=marks[phase];
      const active=overlay&&current?.points&&player?.paused&&mark!==null&&Math.abs(playhead-mark)<.06;
      svg.toggleAttribute('hidden',!active);
      if(!active){svg.replaceChildren();return;}
      const scale=1000/current.aspect;
      svg.setAttribute('viewBox','0 0 1000 '+scale);
      const locate=i=>SwingMetrics.point(current.points,i);
      svg.innerHTML=SwingMetrics.pairs.map(([i,j])=>{
        const a=locate(i),b=locate(j);
        return a&&b?`<path d="M${a.x*1000} ${a.y*scale}L${b.x*1000} ${b.y*scale}"/><circle cx="${a.x*1000}" cy="${a.y*scale}" r="6"/><circle cx="${b.x*1000}" cy="${b.y*scale}" r="6"/>`:'';
      }).join('');
    }
    async function analyze(){
      const datums=marks.map((t,i)=>({t,i})).filter(item=>item.t!==null);
      if(!previewUrl||!datums.length||busy)return;
      const ticket=++analysisId;
      const source=previewUrl;
      busy=true;status('Cargando el análisis de postura.');refresh();
      const video=document.createElement('video');
      video.muted=true;video.playsInline=true;video.preload='auto';
      const canvas=document.createElement('canvas');
      try{
        const locate=await detector();
        if(ticket!==analysisId)return;
        const loaded=eventFrom(video,'loadedmetadata');
        video.src=source;
        await loaded;
        const ratio=video.videoWidth/video.videoHeight;
        if(!Number.isFinite(ratio)||ratio<=0)throw new Error('Video inválido.');
        const size=Math.min(640,Math.max(video.videoWidth,video.videoHeight));
        canvas.width=Math.round(ratio>=1?size:size*ratio);
        canvas.height=Math.round(ratio>=1?size/ratio:size);
        const ctx=canvas.getContext('2d');
        for(const [n,{i,t}] of datums.entries()){
          if(ticket!==analysisId)return;
          status('Revisando postura '+(n+1)+' de '+datums.length+'…');
          await seekFrame(video,t);
          await waitFrame();
          if(ticket!==analysisId)return;
          ctx.drawImage(video,0,0,canvas.width,canvas.height);
          const result=locate.detect(canvas);
          poses[i]={points:result.landmarks[0]??null,aspect:ratio};
        }
        if(ticket===analysisId)status('Análisis listo. Selecciona cada fase para revisar tus ajustes.');
      }catch{
        if(ticket===analysisId)status('El análisis automático no pudo iniciarse en este navegador. La comparación por imágenes sigue disponible.');
      }finally{
        video.removeAttribute('src');
        video.load();
        if(ticket===analysisId){busy=false;refresh();}
      }
    }
    return {mount,beforeRender,syncPhase};
  }
  globalThis.SwingStudio={markup,create};
})();

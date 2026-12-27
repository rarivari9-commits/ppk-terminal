// A single faceplate is used by the close-up, the 3D prop and the baked room.
// Keep the heavy parts (perforations, lettering, patina) off the animation path.
(() => {
  'use strict';
  const W=1000,H=560, PI=Math.PI, clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const controls=[
    ['back','Перемотка назад','НАЗАД'],['play','Воспроизвести','ПУСК'],
    ['forward','Перемотка вперёд','ВПЕРЁД'],['pause','Пауза','ПАУЗА'],['stop','Остановить и вернуть в начало','СТОП']
  ];
  const panel=document.createElement('section');
  panel.id='radio-panel';
  panel.hidden=true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label','Кассетный магнитофон «Волна»');
  panel.innerHTML=`
    <div class="radio-machine">
      <i class="radio-handle"></i>
      <canvas aria-hidden="true" width="1500" height="840"></canvas>
      <div class="radio-keys">${controls.map(([id,label])=>`<button type="button" aria-label="${label}" data-deck="${id}" title="${label}"></button>`).join('')}</div>
      <input id="radio-position" aria-label="Положение ленты" type="range" min="0" max="402.82" step="0.1" value="0">
      <input id="radio-volume" aria-label="Громкость магнитофона" type="range" min="0" max="100" step="1" value="85">
      <button type="button" class="radio-door" aria-label="Выбрать кассету"></button>
    </div>
    <div class="tape-picker" hidden>
      <div class="rack-header">
        <span class="projection-emblem" aria-hidden="true"><svg><use href="#ico-tape"/></svg></span>
        <strong>Аудиокассеты</strong>
        <button type="button" class="radio-retreat" aria-label="Отодвинуться от магнитофона">
          <span>Отодвинуться</span><kbd aria-hidden="true">↓</kbd>
        </button>
      </div>
      <div class="radio-stock" role="group" aria-label="Выбор кассеты"></div>
      <div class="radio-fault" role="status" hidden></div>
    </div>
    <div class="tooltip radio-how" hidden>
      <span class="tip-heading"><svg aria-hidden="true"><use href="#ico-tape"/></svg><strong>Магнитофон «Волна»</strong></span>
      <span class="deck-help"></span>
      <span class="deck-action"></span>
    </div>`;
  const captions=document.createElement('div');
  captions.id='radio-captions';
  captions.hidden=true;
  const audio=new Audio();
  audio.id='radio-recording';audio.preload='none';
  if(/^https?:$/.test(location.protocol))audio.crossOrigin="anonymous";
  panel.append(audio);
  document.body.append(panel,captions);
  const el=sel=>panel.querySelector(sel);
  const frame=el('.radio-machine'), closeup=el('canvas'), position=el('#radio-position'), gain=el('#radio-volume');
  const message=el('.radio-fault'), how=el('.radio-how');
  const two=n=>String(Math.floor(n)).padStart(2,'0');
  const clock=t=>two(t/60)+':'+two(t%60);
  const key='ppk.radio.01';
  const strip=el('.tape-picker'),stock=el('.radio-stock'),door=el('.radio-door');
  const tapes=[
    {id:'audio3',name:'Радиозапись 01',color:'#a74b30'},
    {id:'audio1',name:'Чистая 01',color:'#aa863d',blank:true},
    {id:'audio2',name:'Чистая 02',color:'#347865',blank:true}
  ];
  let tape=null,transfer=null,library=[],radioTime=0;
  let lidRaised=false,manualLid=null;
  const facets=window.makeVolna(paintTools);
  let saved;
  try {saved=JSON.parse(localStorage.getItem(key))||{};}catch{saved={};}
  radioTime=clamp(Number(saved.time)||0,0,402.82);
  let cursor=0,volume=clamp(Number(saved.volume??85)||0,0,100);
  let training=true,effects=true,enabled=true,held='',wind=null,bookmark=0,lastPaint=-1,anim=0;
  let close,playFocus,rev=0,desired=cursor,liveLine='',loaded=false,stamp=0,transition;
  let context,balance,vu,samples,level=0;
  const noise=name=>window.roomSound?.play(name==='tape'?name:'deck-'+name);
  const audible=()=>window.roomSound?.setListening(!!(enabled&&volume&&moving()&&audio.readyState>=2&&!document.hidden));
  for(const event of ['playing','pause','ended','volumechange'])audio.addEventListener(event,audible);
  audio.addEventListener('waiting',()=>window.roomSound?.setListening(false));
  document.addEventListener('visibilitychange',audible);
  const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0 ? audio.duration : 402.82;
  const moving=()=>!audio.paused&&!audio.ended;
  const hub=()=>desired!==null?desired:Number.isFinite(audio.currentTime)?audio.currentTime:cursor;
  function checkpoint(force=false){
    if(!force && performance.now()-bookmark<1800)return;
    bookmark=performance.now();
    if(tape?.id==='audio3')radioTime=audio.ended?0:hub();
    try {localStorage.setItem(key,JSON.stringify({time:radioTime,volume}));} catch {}
  }
  function paintTools(c){
    function rect(x,y,w,h,fill,r=0,stroke='',lw=1){
      c.beginPath();
      if(r && c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke();}
    }
    function ring(x,y,r,fill,stroke='',lw=1){
      c.beginPath();c.arc(x,y,r,0,PI*2);
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
    }
    function line(x,y,x1,y1,color,w=1){
      c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=color;c.stroke();
    }
    function label(str,x,y,size,color='#d2c8a9',font='bold',family='Arial',align='center'){
      c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=font+' '+size+'px '+family;c.fillText(str,x,y);
    }
    function grad(x,y,x1,y1,...colors){
      const g=c.createLinearGradient(x,y,x1,y1);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
    }
    return {rect,ring,line,label,grad};
  }
  function etch(scale){
    const map=document.createElement('canvas');
    map.width=scale*W;map.height=scale*H;
    const c=map.getContext('2d');c.scale(scale,scale);
    const {rect,ring,line,label,grad}=paintTools(c);
    let seed=14012;
    const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const cream='#e4d7ba',ink='#1e2623',black='#070909',rust='#c56b37';
    const brass=(x,y,w,h)=>grad(x,y,x+w,y+h,'#544b37','#efe0b3','#9e8e70','#463e33','#e4c28b');
    const steel=(x,y,w,h)=>grad(x,y,x+w,y+h,'#474941','#cad0bf','#5d5e51','#333731','#878576');
    function screw(x,y,r){
      ring(x,y,r+2,'#0e1110','#b1ae9155',1.5);
      ring(x,y,r,steel(x-r,y-r,r*2,r*2));
      c.save();c.translate(x,y);c.rotate(rnd()*PI);
      line(-.8*r,0,.8*r,0,black,1.8);
      line(0,-.8*r,0,.8*r,black,1.8);c.restore();
    }
    // Rounded painted steel with a narrow rolled edge.
    rect(0,0,W,H,'#151c1c',30);
    rect(2,2,W-4,H-4,steel(0,0,120,560),28);
    rect(6,7,W-12,H-13,grad(0,0,60,H,'#49504b','#182423','#131c1c','#1d2421'),24);
    rect(13,14,974,530,grad(0,0,850,485,'#37413d','#303b37','#222a27','#343a36'),18,'#0b110f',3);
    rect(16,17,968,523,null,16,'#a4a4866b',1.5);
    for(const x of [30,970])for(const y of [31,528])screw(x,y,6);
    // Nameplate and perforated speaker grille. Its shallow recess catches a
    // different amount of light along the far side of the window.
    for(let i=0;i<5;i++)line(47+i*9,59,61+i*9,34,i<2?'#d9763a':cream,5);
    label('ВОЛНА',164,48,31,cream,'italic 900');
    label('МК–01',269,49,20,'#cea774','bold','monospace');
    line(327,37,327,317,'#111714',2);line(329,37,329,317,'#81877b57',1);
    rect(40,78,269,246,'#161c1a',11,'#89908088',2);
    rect(42,79,265,239,'#303734',8,black,3);
    const cone=c.createRadialGradient(174,199,0,174,199,116);
    ['#171c1b','#262926','#0b0e0d','#0d1311','#1e2826','#0b1210','#161c19'].forEach((col,i)=>cone.addColorStop(i/6,col));
    ring(174,198,116,cone);
    for(let j=0;j<39;j++)for(let i=0;i<37;i++){
      const x=51+i*6.8+(j%2)*3.4,y=87+j*5.87;
      ring(x,y+1,2.4,'#a4a28d55');ring(x,y,2.4,'#040707ed');
    }
    // A real cavity, with printing on the fixed chassis, behind the movable door.
    label('КАССЕТНЫЙ МАГНИТОФОН',351,48,16,cream,'bold','monospace','left');
    line(585,48,664,48,'#ccc6a4aa',2);
    c.fillStyle=cream;c.beginPath();c.moveTo(682,50);c.lineTo(691,39);c.lineTo(700,50);c.fill();
    rect(682,53,18,3,cream);
    rect(341,75,394,254,'#060808',13,'#979985',1.8);
    c.drawImage(facets.well,344,78,388,248);
    // Horizontal protection rails and end caps above the perforated grille.
    for(let i=0;i<5;i++){
      const y=114+i*43;
      rect(49,y-1,251,8,'#020707b5',3);
      rect(49,y-3,251,5,grad(49,y-3,49,y+2,'#77796c','#38443f','#182522'),3);
    }
    for(const x of [49,300])rect(x-2,86,4,223,'#111a18',2);
    // Backlit dB scale.
    rect(751,35,206,163,black,8,'#9b977c',2);
    rect(758,44,192,146,grad(760,43,760,190,'#733912','#f6bb62','#ffdf94','#eeb65b','#b46d28'),4);
    c.save();c.translate(854,198);
    for(let i=0;i<=30;i++){
      const red=i>=23;
      c.save();c.rotate((i-15)*.042);
      line(0,-127,0,i%5?-120:-114,red?'#ae3f21':ink,i%5?1.5:2.6);
      if(i%5===0)label(['−20','−10','−6','−3','0','+2','+3'][i/5],0,-102,11,red?'#86200c':ink,'bold');
      c.restore();
    }
    c.restore();
    label('дБ',854,135,18,'#694423','bold');
    label('УРОВЕНЬ',854,153,9,'#744724','bold','monospace');
    const spill=c.createRadialGradient(852,139,23,852,139,159);
    spill.addColorStop(0,'#ffb13b30');spill.addColorStop(1,'#ff8b3200');
    rect(719,12,271,229,spill);
    rect(805,166,98,24,'#1c1b14',5);
    rect(751,214,206,66,black,6,'#919480',1.5);
    rect(756,219,196,53,grad(756,219,756,272,'#182321','#0f1514'),5);
    // A guide rail mechanically linked to the playback position.
    rect(39,350,693,52,'#17201d',5,'#707667',1.5);
    for(let i=0;i<=60;i++){
      const x=56+i*11;
      line(x,357,x,i%5?364:372,i>=55?rust:'#c7c3a9',i%5?1:2);
    }
    rect(50,376,674,9,black,4,'#505044',1);
    rect(38,420,696,106,'#090d0d',8,'#858778',1.5);
    // Bakelite volume knob, finger ridges and scale.
    c.save();c.translate(855,402);
    for(let i=0;i<=30;i++){
      c.save();c.rotate((i-15)*.15);
      line(0,-98,0,i%3?-92:-87,i>24?rust:cream,i%3?1.5:3);
      c.restore();
    }
    c.restore();
    ring(855,408,82,'#101715','#646155',1);
    ring(855,402,80,steel(810,321,58,150));
    ring(855,402,75,'#1c211e','#0f1210',3);
    c.save();c.translate(855,402);
    for(let i=0;i<85;i++){c.rotate(2*PI/85);line(0,-74,0,-66,'#454940',2);}
    c.restore();
    ring(855,402,65,grad(795,332,898,467,'#6c7068','#343730','#282e29','#1b211e'),'#767569',1.5);
    ring(855,402,56,null,'#141914',1.2);
    label('−',773,476,21);label('+',936,476,21);
    label('ГРОМКОСТЬ',854,506,17,cream,'bold','monospace');
    // Fine handling marks, oxidised edges, hairlines on the window.
    for(let i=0;i<12500;i++){
      const x=rnd()*965+18,y=18+rnd()*520;
      line(x,y,x+rnd()*3,y+rnd()*.4,i%2?'#fcf2d716':'#0000001b',.5+rnd()*.85);
    }
    for(let i=0;i<180;i++){
      const x=17+rnd()*948,y=19+rnd()*508;
      line(x,y,x+rnd()**3*16,y-rnd()*1.4,rnd()<.55?'#c3c0a542':'#0a0c0b75',.6);
    }
    for(let i=0;i<115;i++){
      const x=30+rnd()*937,y=rnd()<.5?17:541;
      line(x,y,x+rnd()**2*20,y+rnd()*1.7,'#ece8c550',rnd()*1.5);
    }
    return map;
  }
  // Sample key travel from timestamps. A click shorter than a frame
  // still completes the downward stroke before the return spring takes over.
  const keyState=new Map(controls.map(([id])=>[id,{target:0,depth:0,start:-1e4,from:0,until:0}]));
  const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  let keyEnd=0,pausedLatch=false;
  function actuate(id){
    const k=keyState.get(id);
    if(!k)return;
    const t=performance.now();
    k.until=effects?t+115:0;
    sync(true);
  }
  function pressedKey(id){
    if(held)return id===held;
    if(wind?.timer||!tape||tape.blank||transfer||audio.ended||audio.error)return false;
    return id==='play'?moving():id==='pause'&&pausedLatch&&!moving();
  }
  function sampleKeys(now){
    keyEnd=0;
    for(const [id,k] of keyState){
      const latched=pressedKey(id),down=held===id||k.until>now;
      const goal=down?1:latched?.82:0;
      if(k.target!==goal){
        k.start=now;k.target=goal;k.from=k.depth;
      }
      const span=goal>k.from?77:144,u=clamp((now-k.start)/span,0,1);
      const bounce=goal<k.from?.085*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u):0;
      k.depth=effects?clamp(k.from+(goal-k.from)*(smooth(u)-bounce),0,1):goal;
      if(effects)keyEnd=Math.max(keyEnd,k.start+span,k.until);
    }
  }
  const keyDepth=id=>keyState.get(id)?.depth||0;
  const windingTime=(w,t)=>clamp(w.from+w.dir*(t-w.start)*.016,0,duration());
  // A short tap seeks the audio once. Show the wheels travelling those
  // ten seconds, catching up with playback even if it is already running.
  let jog=null;
  function playhead(){
    if(wind?.timer)return windingTime(wind,performance.now());
    const time=hub();
    if(!jog)return time;
    const t=(performance.now()-jog.start)/jog.ms;
    if(t>=1){jog=null;return time;}
    return clamp(time-jog.distance*(1-smooth(t)),0,duration());
  }
  function mechanics(){
    const entry=transfer?.entry||tape,f=entry?travel(entry.id):0;
    const secs=transfer?transfer.seconds:playhead();
    const length=transfer?transfer.length:duration();
    return {open:lid(),f,tape:entry,pack:facets.bobbins(secs,length)};
  }
  function drawTape(ctx,id,pack=null){
    const entry=tapes.find(t=>t.id===id);
    facets.cassette(ctx,entry,pack||facets.bobbins(id==='audio3'?radioTime:0,402.82));
  }
  function makeFace(canvas,view){
    const c=canvas.getContext('2d');
    const scale=canvas.width/W,base=etch(scale);
    const {rect,ring,line,label,grad}=paintTools(c);
    return function draw(){
      const seconds=playhead(),fraction=clamp(seconds/duration(),0,1),playing=moving()&&!wind?.timer;
      c.setTransform(scale,0,0,scale,0,0);
      c.clearRect(0,0,W,H);c.drawImage(base,0,0,W,H);
      // The glass is composited last on the close-up so a tape can pass
      // over the controls before entering the spring-loaded side guides.
      rect(843,170,22,18,'#4e4e41',8);
      if(vu && playing && effects){
        vu.getByteTimeDomainData(samples);
        let sum=0;
        for(const v of samples)sum+=(v-128)**2;
        const target=Math.min(1,Math.sqrt(sum/samples.length)/23);
        level+=(target-level)*(target>level?.47:.21);
      } else level=playing?.47:0;
      const a=level*1.17-.62;
      line(854,172,854+104*Math.sin(a),172-103*Math.cos(a),'#4d301b',2.4);
      ring(854,174,7,'#211d15','#a18760');
      rect(759,44,190,145,grad(763,42,943,118,'#fff7dd2a','#fff2dd05','#fff6e819'),4);
      const color=playing?'#ffe39a':'#d6b479';
      label(!tape||tape.blank||audio.error?'– – –':clock(seconds),851,246,39,color,'bold','monospace');
      ring(773,246,5.5,playing?'#ff6430':'#70412c');
      if(playing){ring(773,246,11,'#ff592736');ring(773,246,17,'#ff6c171a');}
      const needle=56+660*fraction;
      rect(needle-5,353,10,44,'#4b200c',2);rect(needle-4,352,8,43,'#e47439',2);
      rect(needle-1.6,352,2,43,'#ffce87');
      c.save();c.translate(855,402);c.rotate(4.5*(volume/100-.5));
      line(0,-65,0,-39,'#221e17',10);line(0,-65,0,-39,'#f4db9d',5.5);c.restore();
      for(const [i,[id,,name]] of controls.entries()){
        facets.keycap(c,i,name,view==='3d'?0:keyDepth(id),pressedKey(id));
      }
      if(view==='panel')facets.windowAt(c,mechanics(),'panel');
    };
  }
  // The large face is only allocated when opened. In 3D the tape,
  // glass and piano keys have independent meshes and use separate UVs.
  let desk,detail;
  function face(view='flat'){
    if(!desk||desk.view!==view){
      const canvas=document.createElement('canvas');
      canvas.width=600;canvas.height=336;
      const draw=makeFace(canvas,view);
      let version=-1;
      desk={canvas,view,update(){
        if(version===rev)return false;
        version=rev;draw();return true;
      }};
      desk.update();
    }
    return desk;
  }
  function drawWindow(c,bay){
    facets.windowAt(c,mechanics(),bay?'bay':'desk');
  }
  function subtitle(){
    const t=hub();
    const line=tape?.id==='audio3'&&training&&loaded&&!wind&&!audio.ended&&(moving()||(!panel.hidden&&t>0))
      ?window.PPK_RADIO_CUES?.find(([start,end])=>t>=start&&t<end)?.[2]||'':'';
    if(liveLine===line)return;
    const previous=captions.lastElementChild;
    liveLine=line;
    if(previous){
      previous.classList.add('outgoing');
      setTimeout(()=>previous.remove(),effects&&training?165:0);
    }
    if(!training){captions.replaceChildren();return;}
    if(line){
      const phrase=document.createElement('span');
      phrase.textContent=line;
      captions.append(phrase);
    }
  }
  function operating(now=performance.now()){
    return !!(transfer||manualLid||jog||wind?.timer||keyEnd>now);
  }
  function sync(force=false){
    const t=playhead(),now=performance.now();
    const updating=operating(now);
    sampleKeys(now);
    if(force||updating||operating(now)||Math.floor(t)!==stamp||effects&&moving()){
      rev++;stamp=Math.floor(t);
      if(panel.hidden)window.roomScene?.refreshRadio?.();
    }
    if(!panel.hidden){
      position.disabled=!loaded;
      position.value=String(t);
      position.setAttribute('aria-valuetext',clock(t)+' из '+clock(duration()));
      detail?.();
    }
    subtitle();
    if((moving()||operating(now))&&!anim&&!document.hidden)anim=requestAnimationFrame(loop);
  }
  function loop(now){
    anim=0;
    if(document.hidden)return;
    const busy=operating(now),fps=busy?60:!effects?10:panel.hidden?20:30;
    if(busy||now-lastPaint>=1000/fps-1||!moving()){
      lastPaint=now;
      sync(busy||!moving());
    }else if(moving())anim=requestAnimationFrame(loop);
  }
  function mix(){
    audible();
    gain.value=volume;
    gain.setAttribute('aria-valuetext',volume+' %');
    audio.muted=!enabled||volume===0;
    if(balance){
      balance.gain.setTargetAtTime(enabled?volume/100:0,context.currentTime,.01);
    }else audio.volume=volume/100;
  }
  function connect(){
    // Native playback is the fallback on file URLs and on browsers with no
    // audio graph. The meter otherwise reacts to this tape alone.
    if(!context && /^https?:$/.test(location.protocol)){
      try {
        context=new (window.AudioContext||window.webkitAudioContext)();
        const amp=context.createGain(),analyser=context.createAnalyser();
        analyser.fftSize=512;
        samples=new Uint8Array(analyser.fftSize);
        context.createMediaElementSource(audio).connect(analyser).connect(amp).connect(context.destination);
        vu=analyser;balance=amp;
        audio.volume=1;
      } catch {context?.close?.().catch(()=>{});context=null;}
    }
    if(context && context.state!=='running')context.resume().catch(()=>{});
    mix();
  }
  function fault(text){
    message.hidden=!text;
    message.textContent=text;
    if(panel.hidden&&text&&!transfer)window.roomGame?.radioNotice?.(text,!!audio.error||text.startsWith('Не удалось'));
    sync(true);
  }
  let source,playTicket=0;
  // Plain local servers sometimes ignore byte ranges. Chromium then resets
  // every seek to zero. Reuse that full response as a seekable blob.
  function recording(){
    if(window.PPK_MEDIA?.radio)return window.PPK_MEDIA.radio;
    const url='media/ppk-radio.mp3';
    if(!/^https?:$/.test(location.protocol)||location.hostname.endsWith('.github.io'))return url;
    return source??=fetch(url,{headers:{Range:'bytes=0-0'}}).then(async response=>{
      if(!response.ok)throw Error('audio');
      if(response.status===206){await response.body?.cancel();return url;}
      return URL.createObjectURL(await response.blob());
    }).catch(()=>{source=null;return url;});
  }
  async function play(){
    if(transfer||!tape||tape.blank)return;
    pausedLatch=false;
    const ticket=++playTicket;
    playFocus?.();connect();fault('');
    if(!audio.hasAttribute('src')||audio.error){
      fault('Запуск ленты…');
      let resolved;
      try{
        const path=tape.item?window.PPKCollection.cassetteSource(tape.item):recording();
        resolved=typeof path==='string'?path:await path;
      }catch{
        if(ticket===playTicket)fault('Не удалось получить запись из коллекции. Проверьте вход и попробуйте ещё раз.');
        return;
      }
      if(ticket!==playTicket)return;
      audio.src=resolved;
      audio.load();
    }
    if(audio.ended||hub()>=duration()-.01)seek(0);
    try {await audio.play();}
    catch(error){
      if(ticket===playTicket && error.name!=='AbortError')fault(error.name==='NotAllowedError'?'Нажмите «Пуск», чтобы запустить ленту.':'Запись не читается. Нажмите «Пуск», чтобы повторить.');
    }
  }
  function seek(t,shortTap=false){
    const target=clamp(t,0,duration());
    const distance=shortTap?target-playhead():0;
    jog=effects&&Math.abs(distance)>.05?
      {start:performance.now(),distance,ms:Math.min(700,165+30*Math.abs(distance))}:null;
    if(loaded){desired=null;audio.currentTime=target;}
    else desired=target;
    sync(true);
  }
  function pause(){
    ++playTicket;
    jog=null;
    if(!audio.error)fault('');
    cancelWind(false);
    audio.pause();checkpoint(true);sync(true);
  }
  function perform(id){
    if(transfer||!tape||tape.blank)return;
    actuate(id);
    if(id==='play'){noise('play');play();}
    if(id==='pause'){noise('pause');if(moving()){pausedLatch=true;pause();}else play();}
    if(id==='stop'){pausedLatch=false;noise('stop');pause();seek(0);checkpoint(true);}
    if(id==='back'||id==='forward'){noise('seek');seek(hub()+(id==='back'?-10:10),true);checkpoint(true);}
  }
  function cancelWind(resume=true){
    if(!wind)return;
    const w=wind;wind=null;
    clearTimeout(w.wait);clearTimeout(w.timer);
    if(w.timer){
      window.roomSound?.setReel?.(0);
      seek(windingTime(w,performance.now()));
      checkpoint(true);
      if(resume&&w.playing&&hub()<duration())play();
    }
    held='';sync(true);
  }
  function beginWind(id,pointer){
    if(transfer||!tape||tape.blank||wind)return;
    held=id;actuate(id);
    const w=wind={pointer};
    // Collected recordings have no known duration before first playback.
    // Short taps can still set their starting position.
    if(!loaded&&tape.item)return;
    w.wait=setTimeout(()=>{
      if(w!==wind)return;
      const dir=id==='back'?-1:1;
      w.start=performance.now();w.from=playhead();w.dir=dir;jog=null;
      w.playing=moving();audio.pause();
      window.roomSound?.setReel?.(dir,true);
      // Wind the spools locally. A single media seek on release avoids
      // dozens of competing network requests for a long cassette.
      const distance=dir<0?w.from:duration()-w.from;
      w.timer=setTimeout(()=>{
        if(wind===w)window.roomSound?.setReel?.(0);
      },distance/.016);
      sync(true);
    },350);
  }
  for(const [id] of controls){
    const button=el('[data-deck="'+id+'"]'),scan=id==='back'||id==='forward';
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      if(scan){
        button.setPointerCapture(e.pointerId);
        beginWind(id,e.pointerId);
      }else{held=id;actuate(id);}
    };
    button.onpointerup=e=>{
      if(!e.isPrimary)return;
      if(scan){
        if(wind?.pointer!==e.pointerId)return;
        const tap=!wind.timer;
        cancelWind();
        if(tap)perform(id);
      }
      held='';sync(true);
    };
    button.onlostpointercapture=button.onpointercancel=e=>{
      if(wind?.pointer===e.pointerId)cancelWind();
      if(held===id){held='';sync(true);}
    };
    button.onpointerleave=()=>{if(!wind){held='';sync(true);}};
    button.onclick=e=>{if(!scan||e.detail===0)perform(id);};
  }
  position.oninput=()=>{if(loaded)seek(+position.value);};
  position.onchange=()=>{noise('seek');checkpoint(true);};
  gain.oninput=()=>{volume=+gain.value;mix();sync(true);};
  gain.onchange=()=>{noise('knob');checkpoint(true);};
  let saveTurn=0;
  function turn(value,click=true){
    const next=clamp(Math.round(value),0,100);
    if(next===volume)return volume;
    volume=next;
    mix();sync(true);
    // A dial drag can produce hundreds of pointer samples per second.
    clearTimeout(saveTurn);
    saveTurn=setTimeout(()=>checkpoint(true),160);
    if(click)noise('knob');
    return volume;
  }
  gain.onwheel=e=>{
    e.preventDefault();turn(volume+(e.deltaY>0?-4:4));
  };
  // Both the close-up buttons and the physical piano keys in
  // the WebGL room drive this transport. Closing the close-up never
  // transfers playback to another media element.
  function deskPress(id){
    if(transfer||!tape||tape.blank)return;
    if(id==='back'||id==='forward')beginWind(id,'bench');
    else if(controls.some(([k])=>k===id)){held=id;actuate(id);}
  }
  function deskRelease(){
    const scanned=wind?.pointer==='bench'&&!!wind.timer;
    if(wind?.pointer==='bench')cancelWind();
    if(held){held='';sync(true);}
    return scanned;
  }
  function deskAction(id,focus){
    if(transfer)return;
    if(id==='door'){operateDoor();return;}
    if(!tape||tape.blank)return;
    playFocus=focus;
    perform(id);
  }
  function lid(){
    if(manualLid){
      const t=clamp((performance.now()-manualLid.start)/manualLid.ms,0,1);
      return manualLid.open?1-(1-t)**3+.045*Math.sin(t*3*Math.PI)*Math.sin(t*Math.PI):1-smooth(t);
    }
    if(!transfer)return Number(lidRaised);
    const f=travel(transfer.entry.id);
    // The carrier stays at its stop once the tape clears the top lip.
    // Only an insertion into a closed machine needs an opening stroke.
    const opening=transfer.enter&&!transfer.open?smooth(f/.292):1;
    return opening*(1-smooth((f-.814)/.18));
  }
  function doorLabel(){
    return tape?'Извлечь · '+tape.name:lidRaised?'Закрыть отсек':'Открыть отсек';
  }
  async function operateDoor(){
    if(transfer||manualLid)return;
    if(tape)return load(null);
    const ms=effects?(lidRaised?318:416):1;
    manualLid={open:!lidRaised,ms,start:performance.now()};
    window.roomSound?.cassette(null,ms,lidRaised);
    rack();sync(true);
    await new Promise(resolve=>setTimeout(resolve,ms));
    lidRaised=manualLid.open;manualLid=null;
    rack();sync(true);window.roomScene?.refreshRadio(true);
  }
  panel.onkeydown=e=>{
    if(e.key==='Tab')panel.classList.add('radio-keyboard');
    if(e.target.matches('input')||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.key==='ArrowDown'){e.preventDefault();close?.();}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();perform(e.key==='ArrowLeft'?'back':'forward');}
    if(e.code==='Space'&&!e.target.closest('.radio-stock,.radio-door,.radio-retreat')){e.preventDefault();perform('pause');}
  };
  // Touch-generated clicks can arrive after the canvas pointerup has
  // opened the panel, precisely where the new cassette door is expanding.
  let openedFromRoom=false;
  panel.addEventListener('pointerdown',()=>{
    openedFromRoom=false;panel.classList.remove('radio-keyboard');
  },true);
  panel.addEventListener('mousedown',event=>{
    // A native range seeks on mousedown, before its click event.
    if(openedFromRoom)event.preventDefault();
  },true);
  panel.addEventListener('click',event=>{
    if(openedFromRoom&&event.detail){event.preventDefault();event.stopImmediatePropagation();}
    openedFromRoom=false;
  },true);
  panel.onclick=e=>{if(e.target===panel)close?.();};
  el('.radio-retreat').onclick=()=>close?.();
  audio.onloadedmetadata=()=>{
    if(!tape||!audio.hasAttribute('src'))return;
    loaded=true;position.max=String(duration());
    if(desired!==null)seek(desired>=duration()?0:desired);
    sync(true);
  };
  audio.onerror=()=>{if(!audio.hasAttribute('src'))return;loaded=false;fault('Запись не читается. Нажмите «Пуск», чтобы повторить.');};
  audio.onplaying=()=>{fault('');sync(true);};
  audio.onwaiting=()=>{if(!wind&&!audio.seeking)fault('Запуск ленты…');};
  audio.onpause=()=>{if(!audio.error)fault('');checkpoint(true);sync(true);};
  audio.onended=()=>{checkpoint(true);sync(true);};
  audio.ontimeupdate=()=>{checkpoint();if(!moving())sync(true);};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelWind(false);checkpoint(true);}
    else {if(moving())context?.resume().catch(()=>{});sync(true);}
  });
  window.addEventListener('pagehide',pause);
  window.addEventListener('blur',()=>cancelWind());
  function guide(){
    const visible=training&&!panel.hidden;
    if(!visible){window.roomProjection?.hide(how,true);return;}
    const touch=matchMedia('(pointer:coarse)').matches;
    el('.deck-help').textContent=!tape?(lidRaised?'Отсек открыт. Выберите кассету.':'Нажмите на крышку или выберите кассету внизу.'):tape.blank?'Лента чистая. Нажмите на крышку для извлечения.':
      'Нажмите «Пуск». Удерживайте ◀◀ или ▶▶ для перемотки.';
    el('.deck-action').textContent=touch?'Коснитесь фона, чтобы отодвинуться':'↓  Отодвинуться';
    window.roomProjection?.show(how);
  }
  function rack(){
    const active=document.activeElement?.dataset?.cassette;
    stock.replaceChildren();
    for(const entry of [...tapes,...library]){
      const current=tape?.id===entry.id;
      const button=document.createElement('button');
      button.type='button';button.dataset.cassette=entry.id;
      button.style.setProperty('--label',entry.color);
      button.textContent=entry.name;
      button.title=(current?'Извлечь · ':'Вставить · ')+entry.name;
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(current));button.disabled=!!transfer||!!manualLid;
      button.onclick=()=>load(current?null:entry.id);
      stock.append(button);
      if(active===entry.id&&!button.disabled)button.focus({preventScroll:true});
    }
    door.disabled=!!transfer||!!manualLid;
    door.setAttribute('aria-label',doorLabel());
    door.setAttribute('aria-expanded',String(lidRaised));
    door.title=door.getAttribute('aria-label');
    for(const button of panel.querySelectorAll('[data-deck]'))button.disabled=!!transfer||!tape||!!tape.blank;
    guide();
  }
  function travel(id){
    if(transfer?.entry.id===id){
      const f=clamp((performance.now()-transfer.since)/transfer.ms,0,1);
      return transfer.enter?f:1-f;
    }
    return Number(tape?.id===id);
  }
  async function move(entry,enter,seconds,length){
    const open=enter&&lidRaised;
    const ms=effects?(enter?(open?1100:1380):1200):1;
    transfer={entry,enter,open,since:performance.now(),ms,seconds,length};
    rack();window.roomSound?.cassette(enter,ms,open);window.roomScene?.refreshRadio(true);
    sync(true);
    await new Promise(resolve=>setTimeout(resolve,ms));
    lidRaised=!enter;
  }
  function unload(){
    pausedLatch=false;pause();loaded=false;desired=cursor=0;tape=null;
    audio.removeAttribute('src');audio.load();position.max='402.82';sync(true);
  }
  async function load(id){
    if(transfer||manualLid)return false;
    const entry=[...tapes,...library].find(n=>n.id===id);
    if(id&&!entry)return false;
    if(tape===entry)return true;
    const focusInside=panel.contains(document.activeElement);
    if(tape){
      const old=tape,seconds=hub(),length=duration();unload();await move(old,false,seconds,length);
    }
    if(entry){
      await move(entry,true,id==='audio3'?radioTime:0,402.82);
      if(!entry.item||library.some(n=>n.item===entry.item)){
        tape=entry;desired=cursor=id==='audio3'?radioTime:0;
      }
    }
    transfer=null;
    fault(tape?.blank?'Чистая лента · запись отсутствует':'');
    sync(true);window.roomScene?.refreshRadio(true);
    rack();
    if(focusInside&&!panel.hidden)(tape&&!tape.blank?el('[data-deck="play"]'):door).focus({preventScroll:true});
    return true;
  }
  door.onclick=operateDoor;
  window.addEventListener('ppk:collection-changed',event=>{
    library=event.detail.items.filter(i=>(i.kind||'cassette')==='cassette').map(i=>({
      id:'item-'+i.id,item:i.id,name:i.title,color:/^#[0-9a-f]{6}$/i.test(i.color)?i.color:'#72a9a0'
    }));
    if(tape?.item&&!library.some(n=>n.item===tape.item))unload();
    if(!panel.hidden)rack();
  });
  function prefs(state){
    training=state.training;effects=state.effects;enabled=state.sound;
    guide();
    captions.hidden=!training;
    if(!training){liveLine='';captions.replaceChildren();}
    mix();sync(true);
  }
  function motion(open){
    transition?.cancel();
    if(!effects||!frame.animate)return Promise.resolve();
    const b=frame.getBoundingClientRect(),at=window.roomScene?.bounds?.('radio');
    const onScreen=at&&at[2]>0&&at[0]<innerWidth;
    const x=onScreen?(at[0]+at[2])/2-b.x-b.width/2:0;
    const y=onScreen?(at[1]+at[3])/2-b.y-b.height/2:0;
    const scale=onScreen?(at[2]-at[0])/b.width:.85;
    const k=[{opacity:0,transform:'translate('+x+'px,'+y+'px) scale('+scale+') rotate(-2deg)'},{opacity:1,transform:'none'}];
    transition=frame.animate(open?k:k.reverse(),{duration:open?450:330,easing:'cubic-bezier(.34,.045,.36,1)',fill:'forwards'});
    return transition.finished.catch(()=>{});
  }
  // Freeze the room behind the hardware. A display rotation clears the
  // renderer's buffer, so allow a single fresh presentation on resize.
  let repaint=0;
  window.addEventListener('resize',()=>{
    if(panel.hidden)return;
    const scene=window.roomScene;
    scene?.setSuspended(false);
    clearTimeout(repaint);
    repaint=setTimeout(()=>{
      if(!panel.hidden && scene===window.roomScene)scene?.setSuspended(true);
    },180);
  });
  function open(onClose,focus){
    openedFromRoom=true;
    playFocus=focus;close=onClose;
    panel.classList.toggle('radio-keyboard',document.activeElement?.matches(':focus-visible'));
    if(!detail) {
      // Enough pixels for the current display without ever scaling the full
      // desktop art on a small low-DPI phone.
      const k=clamp(Math.ceil(Math.min(850,innerWidth)*(devicePixelRatio||1)/250)/4,.75,1.5);
      closeup.width=W*k;closeup.height=H*k;
      detail=makeFace(closeup,'panel');
    }
    panel.hidden=false;document.body.classList.add('radio-open');
    window.roomScene?.setSuspended(true);
    window.roomProjection?.show(strip);
    rack();window.PPKCollection?.refresh();
    (tape&&!tape.blank?el('[data-deck="play"]'):stock.firstElementChild).focus({preventScroll:true});
    sync(true);motion(true);noise('tape');
  }
  async function hide(){
    cancelWind();checkpoint(true);window.roomProjection?.hide(how,true);
    await Promise.all([motion(false),window.roomProjection?.hide(strip)]);
    panel.hidden=true;document.body.classList.remove('radio-open');
    clearTimeout(repaint);subtitle();guide();
    window.roomScene?.setSuspended(false);
    window.roomScene?.refreshRadio(true);
  }
  window.PPKRadio={face,facets,drawWindow,mechanics,operating,keyDepth,drawTape,doorOpen:()=>lidRaised,prefs,open,hide,pause,playing:moving,load,travel,busy:()=>!!transfer||!!manualLid,current:()=>tape?.id,
    deskPress,deskRelease,deskAction,lid,pressedKey,turn,volume:()=>volume,blank:()=>!!tape?.blank,title:()=>tape?.name};
})();

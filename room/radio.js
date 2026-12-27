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
      <div class="radio-caddy" aria-hidden="true" hidden><span></span></div>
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
  const strip=el('.tape-picker'),stock=el('.radio-stock'),door=el('.radio-door'),caddy=el('.radio-caddy');
  const tapes=[
    {id:'audio3',name:'Радиозапись 01',color:'#a74b30'},
    {id:'audio1',name:'Чистая 01',color:'#aa863d',blank:true},
    {id:'audio2',name:'Чистая 02',color:'#347865',blank:true}
  ];
  let tape=null,transfer=null,library=[],radioTime=0;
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
    // Tape sits behind smoked glass and a pressed chrome surround.
    label('КАССЕТНЫЙ  МАГНИТОФОН',351,48,16,cream,'bold','monospace','left');
    line(626,48,721,48,'#ccc6a4aa',2);
    rect(344,78,388,248,black,12,'#858570',2);
    rect(348,81,380,239,steel(340,82,59,327),9);
    rect(353,87,370,230,grad(0,87,0,314,'#252b28','#111411','#232621'),5,black,2);
    rect(365,98,346,206,black,8,'#67685a',1.5);
    rect(373,106,330,190,grad(0,105,0,300,'#615b49','#373b30','#272922'),8,'#938c70');
    rect(387,118,302,143,grad(387,118,681,260,'#ddd4b5','#cbc8ae','#aaa585'),5);
    rect(387,154,302,19,'#9b462e');
    rect(387,176,302,4,'#9b462e');
    rect(397,124,27,24,ink,2);label('А',411,137,19,cream);
    c.save();c.translate(531,137);c.rotate(-.015);
    label('Радиозапись  01',0,0,23,'#2d3435','italic bold','Georgia,serif');c.restore();
    label('60',661,138,20,ink,'bold','monospace');
    for(let i=0;i<14;i++)line(461+i*12,253,461+i*12,i%3?248:244,ink,1.4);
    rect(399,183,278,57,'#20211a',27,'#f3edc6',2);
    rect(494,195,88,32,'#7d7a62',3,black,3);
    for(let i=0;i<=6;i++)line(503+i*11.7,196,503+i*11.7,203+i%2*4,'#201e16',2);
    for(const x of [381,695])for(const y of [114,285])screw(x,y,3.8);
    for(const x of [428,492,584,648])ring(x,279,7,'#191a15','#79745f',1.5);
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
    label('дБ',854,136,18,'#694423','bold');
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
  function pressedKey(id){
    return held===id||(!held&&(id==='play'&&moving()||id==='pause'&&!moving()&&hub()>0&&!audio.ended));
  }
  function behindGlass(){
    return transfer&&travel(transfer.entry.id)>=.799?transfer.entry:tape;
  }
  function makeFace(canvas){
    const c=canvas.getContext('2d');
    const scale=canvas.width/W,base=etch(scale);
    const {rect,ring,line,label,grad}=paintTools(c);
    const glass=grad(362,75,726,280,'#eef5d639','#e9fffb07','#e8f4fd22','#e9fbff02','#040e132e');
    return function draw(){
      const seconds=hub(),fraction=clamp(seconds/duration(),0,1),playing=moving();
      c.setTransform(scale,0,0,scale,0,0);
      c.clearRect(0,0,W,H);c.drawImage(base,0,0,W,H);
      const visibleTape=behindGlass();
      if(!visibleTape){
        rect(365,98,346,206,grad(365,98,365,304,'#060908','#1e2826','#101111'),8,'#67685a');
        for(const x of [453,623]){
          ring(x,211,27,'#0c0f0f','#333e38',3);ring(x,211,15,'#161b18','#8b8b72',2);
          for(let a=0;a<6;a++)ring(x+Math.cos(a*PI/3)*13,211+Math.sin(a*PI/3)*13,3,'#999783');
          ring(x,211,6,'#a8a699');
        }
        rect(492,268,92,28,'#0a0c0a',6,'#605e53');
        for(let i=0;i<5;i++)line(504+i*16,271,504+i*16,292,'#4e4b40',5);
        label('ВСТАВЬТЕ КАССЕТУ',538,144,21,'#c2bb95','bold','monospace');
      }else{
        rect(387,118,302,63,'#d7cdb1',4);
        rect(387,155,302,19,visibleTape.color);rect(387,176,302,4,visibleTape.color);
        c.save();c.textAlign='center';c.textBaseline='middle';c.font='italic bold 22px Georgia, serif';
        c.fillStyle='#252823';c.fillText(visibleTape.name,536,137,284);c.restore();
      // Supply and take-up reels have complementary tape areas. Angular speed
      // follows the inverse of the winding radius, also when scrubbed manually.
      for(let i=0;i<2;i++){
        const f=i?fraction:1-fraction,r=Math.sqrt(1+f*3),x=i?623:453;
        c.save();c.translate(x,211);c.rotate((i?-1:1)*r*510);
        ring(0,0,31,'#151817','#615b49',2);
        ring(0,0,24,'#d7d1b3','#948d74',1.5);
        for(let j=0;j<6;j++){c.rotate(PI/3);ring(0,-16,5.1,'#282a22');}
        ring(0,0,8,'#090d0c','#555442',1.5);c.restore();
        const q=43*(r-1);
        rect(i?582-q:494,195,q,32,'#312317',1);
      }
      }
      rect(358,90,361,222,glass,8);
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
        const pressed=pressedKey(id);
        const x=44+i*137,y=pressed?438:425,o=id==='play';
        rect(x,y,135,518-y,grad(x,y,x,519,'#736e60','#342e27','#161816'),5);
        rect(x+1,y+1,132,81,o?grad(x,y,x,507,'#f6b476','#ca683b','#95432b'):grad(x,y,x,510,'#d8d3bc','#adae9c','#7a7c73'),4,'#31372c',1);
        line(x+6,y+3,x+128,y+3,'#fff1c977',2);
        const mid=x+66,cy=y+28,ink='#18201e';
        if(id==='stop')rect(mid-12,cy-12,24,24,ink,2);
        else if(id==='pause'){rect(mid-13,cy-12,9,24,ink);rect(mid+4,cy-12,9,24,ink);}
        else{
          for(const j of o?[0]:[-10,10]){
            const d=(id==='back'?-1:1)*(o?13:10);
            c.beginPath();c.moveTo(mid+j-d,cy-13);c.lineTo(mid+j+d,cy);c.lineTo(mid+j-d,cy+13);c.closePath();
            c.fillStyle=ink;c.fill();
          }
        }
        label(name,mid,y+60,16,ink,'bold','monospace');
      }
    };
  }
  // The desk needs just one small dynamic texture, and never needs to know
  // whether the close-up has been rendered. Update it only on a frame change.
  let desk,detail;
  function face(){
    if(!desk){
      const canvas=document.createElement('canvas');
      canvas.width=600;canvas.height=336;
      const draw=makeFace(canvas);
      let version=-1,visible=null;
      desk={canvas,update(){
        const faceTape=behindGlass();
        if(version===rev&&visible===faceTape)return false;
        visible=faceTape;version=rev;draw();return true;
      }};
      desk.update();
    }
    return desk;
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
  function sync(force=false){
    const t=hub();
    if(force||Math.floor(t)!==stamp||effects&&moving()){
      rev++;stamp=Math.floor(t);window.roomScene?.refreshRadio?.();
    }
    if(!panel.hidden){
      position.disabled=!loaded;
      position.value=String(t);
      position.setAttribute('aria-valuetext',clock(t)+' из '+clock(duration()));
      detail?.();
    }
    subtitle();
    if(moving()&&!anim&&!document.hidden)anim=requestAnimationFrame(loop);
  }
  function loop(now){
    anim=0;
    if(document.hidden)return;
    const fps=!effects?10:panel.hidden?12:30;
    if(now-lastPaint>=1000/fps-1){
      lastPaint=now;
      sync();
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
  function seek(t){
    const target=clamp(t,0,duration());
    if(loaded){desired=null;audio.currentTime=target;}
    else desired=target;
    sync(true);
  }
  function pause(){
    ++playTicket;
    if(!audio.error)fault('');
    cancelWind(false);
    audio.pause();checkpoint(true);sync(true);
  }
  function perform(id){
    if(transfer||!tape||tape.blank)return;
    if(id==='play'){noise('play');play();}
    if(id==='pause'){noise('pause');if(moving())pause();else play();}
    if(id==='stop'){noise('stop');pause();seek(0);checkpoint(true);}
    if(id==='back'||id==='forward'){noise('seek');seek(hub()+(id==='back'?-10:10));checkpoint(true);}
  }
  function cancelWind(resume=true){
    if(!wind)return;
    const w=wind;wind=null;
    clearTimeout(w.wait);clearInterval(w.timer);
    if(w.timer){
      window.roomSound?.setReel?.(0);
      checkpoint(true);
      if(resume&&w.playing&&hub()<duration())play();
    }
    held='';sync(true);
  }
  function beginWind(id,pointer){
    if(transfer||!tape||!loaded||wind)return;
    held=id;sync(true);
    const w=wind={pointer};
    w.wait=setTimeout(()=>{
      if(w!==wind)return;
      const dir=id==='back'?-1:1;
      const start=performance.now(),from=hub();
      w.playing=moving();audio.pause();
      window.roomSound?.setReel?.(dir,true);
      w.timer=setInterval(()=>{
        const next=from+dir*(performance.now()-start)*.016;
        seek(next);
        if(next<=0||next>=duration()){
          clearInterval(w.timer);
          window.roomSound?.setReel?.(0);
        }
      },65);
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
      }else{held=id;sync(true);}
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
  // Both the buttons in the photograph and the physical piano keys in
  // the WebGL room drive this transport. Closing the close-up never
  // transfers playback to another media element.
  function deskPress(id){
    if(transfer||!tape||tape.blank)return;
    if(id==='back'||id==='forward')beginWind(id,'bench');
    else if(controls.some(([k])=>k===id)){held=id;sync(true);}
  }
  function deskRelease(){
    const scanned=wind?.pointer==='bench'&&!!wind.timer;
    if(wind?.pointer==='bench')cancelWind();
    if(held){held='';sync(true);}
    return scanned;
  }
  function deskAction(id,focus){
    if(transfer)return;
    if(id==='door'){if(tape)load(null);return;}
    if(!tape||tape.blank)return;
    playFocus=focus;
    perform(id);
  }
  function lid(){
    if(!transfer)return 0;
    const f=travel(transfer.entry.id);
    // Raise the hatch, hold it during the slide, then seat the latch.
    return window.PPK_ROOM_MOTION.glide(Math.min(f/.266,(1-f)/.196),.42);
  }
  panel.onkeydown=e=>{
    if(e.key==='Tab')panel.classList.add('radio-keyboard');
    if(e.target.matches('input')||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.key==='ArrowDown'){e.preventDefault();close?.();}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();perform(e.key==='ArrowLeft'?'back':'forward');}
    if(e.code==='Space'&&!e.target.closest('.radio-stock,.radio-door,.radio-retreat')){e.preventDefault();perform('pause');}
  };
  panel.onpointerdown=()=>panel.classList.remove('radio-keyboard');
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
    else if(moving()){context?.resume().catch(()=>{});sync(true);}
  });
  window.addEventListener('pagehide',pause);
  window.addEventListener('blur',()=>cancelWind());
  function guide(){
    const visible=training&&!panel.hidden;
    if(!visible){window.roomProjection?.hide(how,true);return;}
    const touch=matchMedia('(pointer:coarse)').matches;
    el('.deck-help').textContent=!tape?'Выберите кассету под магнитофоном.':tape.blank?'На этой ленте нет записи. Нажмите на отсек, чтобы извлечь её.':
      'Пуск включает запись. Удерживайте ◀◀ или ▶▶ для перемотки.';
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
      button.textContent=current?'Извлечь · '+entry.name:entry.name;
      button.title=current?'Вернуть кассету':('Вставить · '+entry.name);
      button.setAttribute('aria-pressed',String(current));button.disabled=!!transfer;
      button.onclick=()=>load(current?null:entry.id);
      stock.append(button);
      if(active===entry.id&&!button.disabled)button.focus({preventScroll:true});
    }
    door.disabled=!!transfer;
    door.setAttribute('aria-label',tape?'Извлечь · '+tape.name:'Выбрать кассету');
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
  function move(entry,enter){
    const ms=effects?(panel.hidden?(enter?1190:1010):690):1;
    transfer={entry,enter,since:performance.now(),ms};
    rack();window.roomSound?.cassette(enter,ms);window.roomScene?.refreshRadio(true);
    if(!panel.hidden&&effects){
      caddy.hidden=false;caddy.style.setProperty('--label',entry.color);
      caddy.firstElementChild.textContent=entry.name;
      const steps=[
        {transform:'translate(-15%,124%) scale(1.07) rotate(-7deg)',opacity:0},
        {transform:'translate(-8%,75%) scale(1.16) rotate(-4deg)',opacity:1,offset:.32},
        {transform:'translate(0,-11%) scale(1.07)',opacity:1,offset:.71,easing:'ease-in-out'},
        {transform:'none',opacity:1,offset:.93},
        {transform:'translateY(1.5%) scale(.98)',opacity:.93}
      ];
      caddy.animate(steps,{duration:ms,direction:enter?'normal':'reverse',easing:'cubic-bezier(.34,.04,.57,.99)'});
    }
    return new Promise(resolve=>setTimeout(resolve,ms));
  }
  function unload(){
    pause();loaded=false;desired=cursor=0;tape=null;
    audio.removeAttribute('src');audio.load();position.max='402.82';sync(true);
  }
  async function load(id){
    if(transfer)return false;
    const entry=[...tapes,...library].find(n=>n.id===id);
    if(id&&!entry)return false;
    if(tape===entry)return true;
    const focusInside=panel.contains(document.activeElement);
    if(tape){
      const old=tape;unload();await move(old,false);
    }
    if(entry){
      await move(entry,true);
      if(!entry.item||library.some(n=>n.item===entry.item)){
        tape=entry;desired=cursor=id==='audio3'?radioTime:0;
      }
    }
    transfer=null;caddy.hidden=true;
    fault(tape?.blank?'Чистая лента · запись отсутствует':'');
    sync(true);window.roomScene?.refreshRadio(true);
    rack();
    if(focusInside&&!panel.hidden)(tape&&!tape.blank?el('[data-deck="play"]'):door).focus({preventScroll:true});
    return true;
  }
  door.onclick=()=>tape?load(null):stock.firstElementChild?.focus();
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
    playFocus=focus;close=onClose;
    panel.classList.toggle('radio-keyboard',document.activeElement?.matches(':focus-visible'));
    if(!detail) {
      // Enough pixels for the current display without ever scaling the full
      // desktop art on a small low-DPI phone.
      const k=clamp(Math.ceil(Math.min(850,innerWidth)*(devicePixelRatio||1)/250)/4,.75,1.5);
      closeup.width=W*k;closeup.height=H*k;
      detail=makeFace(closeup);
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
  }
  window.PPKRadio={face,prefs,open,hide,pause,playing:moving,load,travel,busy:()=>!!transfer,current:()=>tape?.id,
    deskPress,deskRelease,deskAction,lid,pressedKey,turn,volume:()=>volume,blank:()=>!!tape?.blank,title:()=>tape?.name};
})();

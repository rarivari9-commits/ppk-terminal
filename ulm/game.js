"use strict";
const $=q=>document.getElementById(q),canvas=$('club');let ctx=canvas.getContext('2d',{alpha:false});
const colors=['#ff69ad','#51e4ff','#89ff68','#ffab33'], team=['#47f7ed','#ff972c'];
const read=(key,d)=>{try{return JSON.parse(localStorage.getItem('ulm2.'+key))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem('ulm2.'+k,JSON.stringify(v))}catch{}};
const lowMotion=matchMedia('(prefers-reduced-motion:reduce)');
const opt={level:1,volume:75,mute:false,offset:0,reduce:lowMotion.matches||read('subdued',read('options',{}).reduce)===true,scroll:1};
const imgs={};
let ac,bus,song,src,epoch=0,battle,at=0,mode='home',panel='',ready=false,loading=false;
let W=1600,H=900,pixel=1,bw=1600,bh=900,px0=0,py0=0,vertical=false,touch=false;
let real=0,last=0,dt=0,reduce=opt.reduce,lit=50,sparks=[],lanes=[],pads=[];
const held=new Map(),assets=['cover','club','grey','dogi','sumi','garage','bot','dogiX','greyX','botX','dogiT','greyT','ink8','crowd8','drones8'];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function resize(){
 let r=$('stage').getBoundingClientRect();
 pixel=Math.min(2,window.devicePixelRatio||1,1800/innerWidth,1380/innerHeight,Math.sqrt(1820000/(innerWidth*innerHeight)));
 canvas.width=Math.round(innerWidth*pixel);canvas.height=Math.round(innerHeight*pixel);
 pixel*=r.height/900;
 W=r.width/(r.height/900);
 bw=canvas.width/pixel;bh=canvas.height/pixel;px0=(bw-W)/2;py0=(bh-H)/2;
 vertical=matchMedia('(max-aspect-ratio:11/10)').matches;
 touch=vertical||matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 document.body.classList.toggle('touch',touch);
 ctx.setTransform(pixel,0,0,pixel,px0*pixel,py0*pixel);ctx.imageSmoothingQuality='low';
}
window.addEventListener('resize',()=>{resize();Booth8.clear()});
resize();
function show(m){mode=m;document.body.dataset.mode=m}
lowMotion.addEventListener?.('change',()=>{opt.reduce=lowMotion.matches||read('subdued',false)===true;sync()});
let practice=false,spec=BASE,transport,phaseIn=0,flashAt=-20;
const songBank={},countClicks=new Set();
function sync(){
 if(bus)bus.gain.setTargetAtTime(opt.mute?0:opt.volume*.01,ac.currentTime,.01);
 if(reduce!==opt.reduce)Booth8.clear();reduce=opt.reduce;document.body.classList.toggle('calm',reduce)
}
async function enableSound(){
 if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});bus=ac.createGain();bus.connect(ac.destination);bus.gain.value=(opt.mute?0:opt.volume*.01)}
 if(ac.state!=='running')await ac.resume();
 if(!outputClock)outputClock=new OutputClock(ac);else outputClock.reset()
}
function tick(freq,length,gain=.06,atTime=ac?.currentTime){
 if(!ac||opt.mute||ac.state!=='running')return;
 const osc=ac.createOscillator(),v=ac.createGain();
 osc.type='sine';osc.frequency.setValueAtTime(freq,atTime);osc.frequency.exponentialRampToValueAtTime(freq*.43,atTime+length);
 v.gain.setValueAtTime(.0001,atTime);v.gain.exponentialRampToValueAtTime(gain,atTime+.002);
 v.gain.exponentialRampToValueAtTime(.0001,atTime+length);osc.connect(v).connect(bus);
 osc.onended=()=>countClicks.delete(osc);countClicks.add(osc);osc.start(atTime);osc.stop(atTime+length+.01);
}

function stopTrack(){
 if(src){try{src.stop()}catch{}src.disconnect();src=null}
 for(const node of countClicks){try{node.stop()}catch{}node.disconnect()}countClicks.clear()
}
function now(event=null,lead=0){return mode==='game'?(transport.read(outputClock.atEvent(event,lead))-opt.offset/1000):at}
// A transient CDN error should only restart the failed transfer.
async function asset8(path,read){
 for(let attempt=0;;attempt++){
   try{return await read(attempt?path+'?retry='+attempt:path)}
   catch(error){
     if(attempt>=3)throw error;
     await new Promise(resolve=>setTimeout(resolve,[400,1100,2300][attempt]))
   }
 }
}
async function loadImg(k){
 imgs[k]=await asset8(k+'.webp',url=>new Promise((resolve,reject)=>{
   const a=new Image();
   const timer=setTimeout(()=>{a.onload=a.onerror=null;a.removeAttribute('src');reject(Error(k))},35000);
   a.onload=()=>{clearTimeout(timer);resolve(a)};
   a.onerror=()=>{clearTimeout(timer);reject(Error(k))};
   a.src=url
 }))
}
async function boot(){
 try{
   const dec=new OfflineAudioContext(2,1,48000);
   let pos=0,done=0;
   const progress=()=>{if($('go').disabled)$('go').querySelector('span').textContent=Math.floor(100*(++done)/(assets.length+2))+'%'};
   const music=Promise.all(['duel','pulse'].map(async k=>{
     songBank[k]=await asset8(k+'.mp3',async url=>{
       const r=await fetch(url);
       if(!r.ok)throw Error('audio '+r.status);
       return dec.decodeAudioData(await r.arrayBuffer())
     });
     progress()
   }));
   async function loadNext(){
     while(pos<assets.length){
       await loadImg(assets[pos++]);progress()
     }
   }
   const art=Promise.all(Array.from({length:5},loadNext));
   await Promise.allSettled([art,music]).then(rows=>{for(const r of rows)if(r.status==='rejected')throw r.reason});
   drawCrowd.prepare(imgs.crowd8,imgs.drones8);InkLight8.prepare();
   ready=true;Booth8.start();$('go').disabled=$('learn').disabled=false;
   $('go').querySelector('span').textContent='ИГРАТЬ';
 }catch(e){console.error(e);$('go').disabled=false;$('go').querySelector('span').textContent='ПОВТОРИТЬ'}
}
async function start(training=false){
 if(loading)return;
 if(!ready){if(!$('go').disabled)location.reload();return}
 loading=true;
 const entrance=mode==='home'||training!==practice;practice=training;Booth8.clear();
 document.body.classList.toggle('training',practice);
 closePanel();stopTrack();clearHeld();
 try{
   await enableSound();
   spec=practice?SCHOOL:BASE;
   song=practice?songBank.pulse:songBank.duel;
   battle=new Battle(practice?0:opt.level,spec);battle.emit=fx;
   lit=50;lanes=[-1,-1,-1,-1];sparks=[];flashAt=-20;
   src=ac.createBufferSource();src.buffer=song;src.connect(bus);
   const ct=ac.currentTime,step=battle.beat;
   phaseIn=entrance&&!reduce?1.26:.08;
   const pickup=spec.phase%step;
   epoch=ct+step*4+phaseIn-pickup;
   transport=new SongClock(epoch);
   if(phaseIn>.1){tick(286,.44,.2);tick(115,.53,.2,ct+.24);tick(667,.19,.075,ct+.48)}
   for(let j=0;j<4;j++)tick(j===3?1480:990,.075,.18,epoch+pickup-step*4+j*step);
   src.start(epoch);
   at=ct-epoch;show('game');document.activeElement?.blur();
   if(document.hidden)pause();
 }catch(e){home();alert('Не удалось запустить звук. Открой игру в браузере и разреши воспроизведение.')}
 finally{loading=false}
}
function end(){
 at=spec.finish;clearHeld();show('result');
 const k='best.'+spec.key+'.'+battle.level;
 const b=read(k,0),record=battle.points>b;
 if(record)write(k,battle.points);sync();openPanel('result',record);
}
function boost(){
 if(mode!=='game')return;const ct=ac.currentTime,t=transport.read(ct)-opt.offset/1000;
 if(battle.activate(t)){
    transport.slow(ct,src.playbackRate);flashAt=t;
    tick(880,.36,.15);tick(305,.43,.13,ac.currentTime+.1)
 }
}
function updateBoost(t){
 const b=battle,active=t<b.slowUntil&&t>=0;
 const ratio=active?clamp((b.slowUntil-t)/(SLOW_RATE*SLOW_SECONDS),0,1):b.charge/100;
 const v=active?((b.slowUntil-t)/SLOW_RATE).toFixed(1)+' c':b.charge<100?b.charge+'%':touch?'ЖМИ':'SHIFT';
 const klass=active?'active':b.charge<100?'cooldown':b.lesson===3?'ready':'';
 if($('boost').className!==klass)$('boost').className=klass;
 const visibility=t<-.12?'hidden':'visible';if($('boost').style.visibility!==visibility)$('boost').style.visibility=visibility;
 if($('key').textContent!==v)$('key').textContent=v;
 const scaled='scaleX('+ratio+')';if($('fill').style.transform!==scaled)$('fill').style.transform=scaled
}
function clearHeld(){held.clear();pads.forEach(b=>b.classList.remove('press'));battle?.keys.fill(false)}
function home(){
 stopTrack();closePanel();clearHeld();sparks=[];
 Booth8.clear();show('home');at=0;sync();if(ac?.state==='suspended')ac.resume().catch(()=>{});
}
function pause(){
 if(mode!=='game')return;at=now();show('paused');ac.suspend().catch(()=>{});
 battle.suspendHolds(at);clearHeld();openPanel('pause')
}
async function resume(){
 if(mode!=='paused')return;
 await ac.resume();outputClock.reset();if(mode!=='paused')return;closePanel();show('game');
}
function press(k,l,event){
 if(mode!=='game'||held.has(k))return;
 const t=now(event);l=battle.mapLane(k,l,t);held.set(k,l);battle.press(l,t);pads[l].classList.add('press')
}
function release(k,event){
 const l=held.get(k);if(l===undefined)return;held.delete(k);
 if(![...held.values()].includes(l)){if(mode==='game')battle.release(l,now(event));pads[l].classList.remove('press')}
}
function fx(what,l,t,r){
 if(what==='call'){lanes[l]=t;return}
 if(what==='trap'){tick(180,.18,.23);tick(80,.29,.15);return}
 if(what==='miss'){tick(143,.093,.09);return}
 const {w,y,x}=stageGrid();
 if(practice)tick(1100,.04,.044);
 if(!reduce)for(let i=0;i<11;i++){let a=Math.random()*6.28,d=100+Math.random()*245;sparks.push({x:x+w*l,y,vx:Math.cos(a)*d,vy:Math.sin(a)*d-80,c:i%3===0?'#fff':colors[l],t})}
}
const keymap={ArrowLeft:0,ArrowDown:1,ArrowUp:2,ArrowRight:3,KeyA:0,KeyS:1,KeyW:2,KeyD:3,KeyF:1,KeyJ:2,KeyK:3,KeyH:0};
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.code;
 if(k==='Escape'){e.preventDefault();if(e.repeat)return;if(panel)back();else pause();return}
 if(k==='KeyM'&&!e.repeat){
   opt.reduce=!opt.reduce;write('subdued',opt.reduce);sync();
   if(panel==='pause')openPanel('pause');return
 }
 if(panel){if(k==='Space'&&panel==='pause'&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();resume()}return}
 if(mode==='game'){
  if(k==='ShiftLeft'||k==='ShiftRight'){e.preventDefault();if(!e.repeat)boost();return}
  if(k==='Space'||k==='KeyP'){e.preventDefault();if(!e.repeat)pause();return}
  if(k in keymap){e.preventDefault();if(!e.repeat||!held.has(k)&&battle.holds[battle.mapLane(k,keymap[k],at)]?.regrab!=null)press(k,keymap[k],e);return}
 }
 if(mode==='home'&&!e.repeat){
   if((k==='Space'||k==='Enter')&&e.target===document.body){e.preventDefault();start()}
 }
});
document.addEventListener('keyup',e=>release(e.code,e));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',pause);
$('go').onclick=()=>start(false);$('learn').onclick=()=>start(true);
$('break').onclick=pause;
$('boost').onclick=()=>{boost();$('boost').blur()};
document.addEventListener('fullscreenchange',()=>{resize();Booth8.clear()});
for(let i=0;i<4;i++){
 let el=document.createElement('button');pads.push(el);el.className='pad';el.style.setProperty('--color',colors[i]);el.style.setProperty('--rot',[-90,180,0,90][i]+'deg');
 el.setAttribute('aria-label',['Влево','Вниз','Вверх','Вправо'][i]);
 el.innerHTML='<svg><use href="#arrow"/></svg>';
 el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);press(e.pointerId,i,e)};
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>release(e.pointerId,e);el.oncontextmenu=e=>e.preventDefault();$('touch').append(el);
}
function closePanel(){panel='';$('modal').close();document.activeElement?.blur()}
function back(){
 if(panel==='pause')resume();
 else if(panel==='result')home();

 else if(mode==='paused')openPanel('pause');
 else closePanel()
}
$('modal').oncancel=e=>{e.preventDefault();back()};
$('modal').onclick=e=>{if(e.target===$('modal')&&panel!=='result')back()};
function openPanel(p,rec=false){

 panel=p;
 const el=$('panel');
 const btn=(id,label,primary=false)=>'<button class="'+(primary?'mainbtn':'extra')+'" id="'+id+'">'+label+'</button>';
 const title=t=>'<button class="icon" aria-label="Закрыть" id="back"><svg><use href="#cross"/></svg></button><h2 class="mh">'+t+'</h2>';
 if(p==='pause')el.innerHTML=title('ПАУЗА')+
   btn('continue','ПРОДОЛЖИТЬ',true)+btn('again','Сначала')+btn('rest',reduce?'Вернуть яркий свет':'Приглушить свет и тряску')+btn('menu','В меню');
 if(p==='result'){
   let b=battle;
   const row=(t,v)=>'<div class="row"><span>'+t+'</span><em>'+v+'</em></div>';
   const result=b.outcome>0?b.hist[3]===0&&b.faults===0&&b.trapsHit===0?'Весь ангар скандирует «КЕП-КА!» Даже Серый аплодирует.':'Серый со смехом кланяется и отходит в сторону. Танцпол твой!':b.outcome===0?'Половина круга за Серого, половина за Кепку. Народ требует ещё один заход!':'Зал за Серого. Тот поправляет цепочку и подзывает тебя на реванш.';
   const coaching=!b.activations?'Суми советует попробовать Shift. Время замедлится, и у тебя будет четыре секунды на сложную серию.':b.trapsHit?'Суми указывает на красный крест. Эти стрелки нужно пропускать!':b.accuracy<60?'Суми отстукивает ритм по колонке. Лови стрелки у верхнего контура.':'Суми хлопает по колонке. Пора в ангар!';
   el.innerHTML='<span class="grade">'+b.rank+'</span><div class="strip">'+(practice?'ГАРАЖ':LEVELS[b.level])+(rec?'  /  НОВЫЙ РЕКОРД':'')+'</div><h2>'+(practice?'ТРЕНИРОВКА': ['СЕРЫЙ ВЗЯЛ ЗАЛ','НИЧЬЯ','ПОБЕДА!'][b.outcome+1])+'</h2><p>'+(practice?coaching:result)+'</p><div class="stats">'+row('Очки',b.points.toLocaleString('ru'))+(practice?'':row('Поддержка Доги',b.support+'%'))+row('Точность',b.accuracy+'%')+row('Лучшая серия',b.best)+row('Попадания',b.judged-b.hist[3]+' / '+b.player.length)+row('Обошёл ловушек',b.avoided+' / '+b.decoys.length)+row('Активации сандевистана',b.activations)+'</div>'+(practice?btn('duel','НА ТАНЦПОЛ',true)+btn('again','Ещё тренировка'):btn('again','РЕВАНШ',true))+btn('menu','В меню');
 }
 for(const [id,fn] of Object.entries({back,again:()=>start(practice),duel:()=>start(false),continue:resume,menu:home,rest:()=>{opt.reduce=!opt.reduce;write('subdued',opt.reduce);sync();openPanel('pause')}})){
   if($(id))$(id).onclick=fn
 }
 if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;el.querySelector('.mainbtn').focus({preventScroll:true});
}

function poster(){
 const img=imgs.cover;if(!img?.naturalWidth)return;
 const aspect=img.width/img.height,sw=img.width;
 ctx.save();ctx.translate(-px0,-py0);
 if(vertical){
   box(0,0,bw,bh,'#100821');
   let ph=bw/aspect*1.35;
   const sy=bh*.47-ph/2,sw2=sw*.36;
   const dis=bw*.5;
   ctx.drawImage(img,0,0,sw2,img.height,0,sy,dis,ph);
   ctx.drawImage(img,sw-sw2,0,sw2,img.height,dis,sy,dis,ph);
   const v=ctx.createLinearGradient(0,sy,0,sy+ph);v.addColorStop(0,'#100821');v.addColorStop(.22,'#10082100');v.addColorStop(.7,'#10082100');v.addColorStop(1,'#100821');box(0,sy,bw,ph,v);
   const mid=ctx.createLinearGradient(bw*.433,0,bw*.567,0);mid.addColorStop(0,'#13052300');mid.addColorStop(.5,'#130523ed');mid.addColorStop(1,'#13052300');box(bw*.433,sy,bw*.134,ph,mid);
   glow(bw/2,bh*.76,bw*.55,'#cb3c16',.33);
 }else{
   const ww=Math.max(bw,Math.min(bh*aspect,bw*1.145)),hh=ww/aspect;
   box(0,0,bw,bh,'#10051d');ctx.drawImage(img,(bw-ww)/2,(bh-hh)/2,ww,hh);
   if(hh<bh){let m=(bh-hh)/2;const g=ctx.createLinearGradient(0,m,0,bh-m);g.addColorStop(0,'#10051d');g.addColorStop(.16,'#10051d00');g.addColorStop(.84,'#10051d00');g.addColorStop(1,'#10051d');box(0,m-1,bw,bh-m*2+2,g)}
 }
 if(!reduce){
   ctx.globalCompositeOperation='lighter';
   if(!vertical)glow(bw*.49,bh*.826,bw*.115,'#ff630b',.18+.1*Math.sin(real*2.7));
   for(let j=1;j<=49;j++){
    const x=(rand(j)*bw+13*Math.sin(real*.4+j)),y=(bh-((rand(j+6)*bh+real*(11+24*rand(j+76)))%bh));
    ctx.globalAlpha=.32+.3*Math.sin(j+real*1.8);
    box(x,y,1.9+j%3,3+j%3,x>bw/2?'#ff8b38':'#4efbe6')
   }
 }
 ctx.restore()
}
let enter=1,glStage,glBudget=1,showState={section:'',kick:0,energy:0,drop:0};
// Fixed foreground at display cadence. The stage has at most one frame
// outstanding. A slow GPU can lower backdrop detail, never queue up frames.
const Booth8=(()=>{
 let worker,live=false,busy=false,cache=null,standby,stamp=-100,lastBeat=-100,started=0,timeout=0;
 let cost=.019,late=0,quality=1,serial=0;
 const time=()=>typeof performance==='undefined'?real:performance.now()*.001;
 function clear(){
   cache?.bmp?.close?.();cache=null;serial++;stamp=lastBeat=-100;
 }
 function fallback(){
   clearTimeout(timeout);worker?.terminate();live=busy=false;worker=null;clear();
   // This path is also used by browsers that disable workers for local files.
   standby=document.createElement('canvas');initStage()
 }
 async function start(){
   if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function'){
      fallback();return
   }
   try{
     worker=new Worker('booth8.js');
     worker.onerror=e=>{console.warn('Автономный режим',e.message);fallback()};
     worker.onmessage=({data:r})=>{
       if(r.ready){live=true;clearTimeout(timeout);return}
       busy=false;
       const elapsed=time()-started;
       cost+=.14*(Math.min(.2,elapsed)-cost);
       if(r.key!==serial){r.bmp.close();return}
       cache?.bmp?.close?.();cache=r;
     };
     timeout=setTimeout(()=>{if(!live)fallback()},5500);
     const images={};
     await Promise.all(['club','garage','drones8','crowd8'].map(async k=>images[k]=await createImageBitmap(imgs[k])));
     if(worker)worker.postMessage({images},Object.values(images));else for(const i of Object.values(images))i.close()
   }catch(e){fallback()}
 }
 function adapt(){
   if(enter<1||dt<=0||mode!=='game')return;
   late=Math.max(-120,late+(dt>.025?5:dt<.020?-1:0));
   if(late>32||cost>.055&&quality>.58){quality=Math.max(.48,quality-.15);late=0;cost=.03}
   if(late<=-120&&cost<.022&&quality<1){quality=Math.min(1,quality+.08);late=0}
 }
 function image(t,b,F,cam){
   const stampNow=time();
   const step=Math.floor(b+1e-6);
   const hz=reduce?4:live?(quality>=.80?30:quality>.6?24:18):cost>.055?10:17;
   const due=!cache||stampNow-stamp>1/hz-.0025||!reduce&&step!==lastBeat&&stampNow-stamp>.014;
   if(busy&&stampNow-started>1.8)fallback();
   if(due&&!busy&&(live||standby)){
     stamp=stampNow;lastBeat=step;
     const scale=Math.min(pixel,Math.sqrt((vertical?555000:910000)/(bw*bh)))*(live?quality:Math.min(.7,quality));
     if(live){
       busy=true;started=stampNow;
       worker.postMessage({key:serial,W,H,bw,bh,px0,py0,pixel:scale,vertical,practice,reduce,
         spec:{key:spec.key,bpm:spec.bpm},glBudget:quality<.72?.76:1,t,b,F,cam});
     }else{
       const prev=ctx,pr=pixel,ww=Math.max(2,Math.round(bw*scale)),hh=Math.max(2,Math.round(bh*scale));
       if(standby.width!==ww||standby.height!==hh){standby.width=ww;standby.height=hh}
       try{
         ctx=standby.getContext('2d',{alpha:false});pixel=scale;
         ctx.setTransform(ww/bw,0,0,hh/bh,px0*ww/bw,py0*hh/bh);
         glBudget=.73;
         paintRoom8(t,b,F,cam);
         cache={bmp:standby,cam,droneLights:F.droneLights,t}
       }finally{ctx=prev;pixel=pr}
       cost+=.15*(Math.min(.2,time()-stampNow)-cost)
     }
   }
   if(!cache){
      ctx.drawImage(practice?imgs.garage:imgs.club,-px0,-py0,bw,bh);
      return {u:0}
   }
   ctx.drawImage(cache.bmp,-px0,-py0,bw,bh);
   F.droneLights=cache.droneLights;
   // Position the dancers smoothly between consecutive deck frames.
   if(cam.u&&cache.cam.u&&Math.abs(cam.u-cache.cam.u)<.055)return cam;
   return cache.cam
 }
 return {start,image,clear,adapt}
})();
function shock(t,F){
 if(reduce||practice)return;
 const D=F.drop,K=F.kick,E=F.energy;
 if(K<.07&&D<.01)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 const h=vertical?bh*.55:bh;
 for(let j of [-1,1]){
    let x=W/2+j*bw*.50;
    ctx.globalAlpha=.22*K+.31*D;
    glow(x,h*.58-py0,bw*.22,F.rig?(j===-1?F.rig.L:F.rig.R):j===-1?'#2696fb':'#fe4a19');
    for(let n=0;n<17;n++){
     let y=rand(46*n+j)*h-py0,w=(rand(n+30)*.10+.014)*bw*(K*.34+D*.9);
     ctx.globalAlpha=K*.4+D*.3;
     poly([x,y,x-w*j,y+(h*.48-y)*(w/bw)*1.8,x,y+3+6*D],F.rig?(n%5?F.rig.R:F.rig.L):n%5?'#ffad62':'#6dcafc');
    }
 }
 ctx.restore()
}
function stageFrame(t,b,F){
 ctx.save();
 const sound=t+(opt.offset||0)/1000,beat=(sound-spec.phase)/battle.beat;
 F.time8=sound;F.rig=practice||reduce?null:Desk6.at(sound,beat,F,spec,1);Optics7.rig(F);
 const crane=practice||reduce?{u:0}:Fly8.pose(beat,vertical,W);
 const K=F.kick,D=F.drop,q=practice?.53:1;
 // A single, damped camera impulse per kick. Whole measures guide the
 // sideways sway. Keep the high-frequency response on the small fixtures.
 const hit=reduce?0:Math.min(1,K*1.12+.09*F.attack);
 const wobble=Math.sin(1.570796*b+.56),weight=hit**.70;
 const zoom=reduce?1:1+.037*weight*q+.062*D*q+(1-enter)**2*.27;
 const a=reduce?0:((practice?3.2:13.6)*weight+10.9*D)*q*(vertical?.45:1);
 const y=vertical?296:450;
 const dx=a*(.41*Math.cos(b*7.9)+.51*wobble),dy=a*(.68*Math.cos(9.42*b)+.21);
 ctx.translate(W*.5+dx,y+dy);
 ctx.rotate(reduce?0:(hit*.007*wobble+D*.007*Math.sin(t*12))*q);
 ctx.scale(zoom,zoom);ctx.translate(-W*.5,-y);
 F.cam=Booth8.image(sound,beat,F,crane);fieldFx(t);
 ctx.restore();ctx.save();
 // Parallax on the nearer figures, fixed playfield above both planes.
 const dolly=reduce?1:1+(1-enter)**2*.27+.013*hit*q+.027*D*q;
 ctx.translate(W*.5+dx*.23,y+dy*.30);ctx.scale(dolly,dolly);ctx.translate(-W*.5,-y);
 crew(t,b,F);shock(t,F);Optics7.lens(F);
 ctx.restore()
}
function spot(i){
 return vertical?(practice?(i?.807:.184):(i?.756:.242)):practice?(i?.641:.157):(i?.80:.20)
}
// Index = left | down<<1 | up<<2 | right<<3. A minus sign faces the pose right.
const POSE=[0,2,3,6,4,5,8,9,-2,7,-6,10,-5,11,-9,12];
function dancer(i,f,x,foot,size,tex=null){
 const variant=(i?'dogi':practice?'bot':'grey'),name=variant+(Math.abs(f)>8?'X':'');
 const j=Math.abs(f)-(Math.abs(f)>8?9:0);
 const [sx,sy,sw,sh]=FRAMES[name][j],sc=size/(Math.abs(f)>8?FRAMES[name][5][3]:FRAMES[name][0][3]);
 ctx.save();ctx.translate(x,foot);if(f<0)ctx.scale(-1,1);
 if(tex)ctx.drawImage(tex,0,0,sw,sh,-sw*.5*sc,-(sh-3)*sc,sw*sc,sh*sc);
 else ctx.drawImage(imgs[name],sx,sy,sw,sh,-sw*.5*sc,-(sh-3)*sc,sw*sc,sh*sc);
 ctx.restore()
}
function sumi(t,beat,F){
 const b=battle,phase=beat-Math.floor(beat);
 let f=reduce?0:phase<.26?1:phase<.58&&Math.floor(beat)%2===0?2:0;
 if(t<0||t%3.2<.58)f=3;
 if(t>=0&&t-b.badAt<.33)f=5;
 if(t>=0&&t-b.cheerAt<.62&&b.cheerAt>b.badAt||t>=b.spec.finish-1.6||t>=0&&t<b.slowUntil)f=4;
 const sz=vertical?Math.min(177,W*.345):Math.min(376,W*.227),x=W*(vertical?.50:.410),y=vertical?355:641;
 const sc=sz/492,anchor=f%3*512+276;
 const [sx,sy,w,h]=FRAMES.sumi[f];
 oval(x,y+3,sz*.333,sz*.042,'#08051596');
 const litS=InkLight8.shade('sumi',f,2,x+(sx-anchor+w/2)*sc,y,sc,false,F);
 if(litS)ctx.drawImage(litS,x+(sx-anchor)*sc,y-h*sc,w*sc,h*sc);
 else ctx.drawImage(imgs.sumi,sx,sy,w,h,x+(sx-anchor)*sc,y-h*sc,w*sc,h*sc);
 if(!reduce){
   ctx.save();ctx.globalCompositeOperation='lighter';
   glow(x-2,y-sz*.174,sz*(.109+.04*F.kick),'#ff6518',.22*F.kick);ctx.restore()
 }
}

function fieldFx(t){
 if(t<0||t>=battle.slowUntil)return;
 const q=clamp((t-flashAt)*7,0,1)*clamp((battle.slowUntil-t)*7,0,1);
 ctx.save();ctx.globalAlpha=q;
 const g=ctx.createRadialGradient(W/2,450,Math.min(W,900)*.25,W/2,450,Math.hypot(bw,bh)*.54);
 g.addColorStop(0,'#31dee008');g.addColorStop(.59,'#13ffc92f');g.addColorStop(1,'#00ffa8a4');
 box(-px0,-py0,bw,bh,g);
 if(!reduce){
   ctx.globalCompositeOperation='lighter';
   for(let j=0;j<20;j++){
     let u=(rand(j)*3+t*1.4)%1,x=j%2===0?-px0:W+px0,y=rand(j+23)*bh-py0;
     let len=(1-u)*bw*.21*(j%2===0?1:-1);
     ctx.globalAlpha=.6*u*q;poly([x,y,x+len,y+(450-y)*(1-u)*.25,x,y+2+j%7],'#4dffb8')
   }
 }
 ctx.restore()
}
// A short slash of ink in each active direction. Combined diagonals
// follow the lunge. Opposite directions fan out from the same origin.
function recoilInk(mask,x,y,s,r,c){
 if(!mask||r>.85)return;
 let dx=!!(mask&8)-!!(mask&1),dy=!!(mask&2)-!!(mask&4);
 let dirs=dx||dy?[Math.atan2(dy,dx)]:[];
 if((mask&9)===9||(mask&6)===6){
   dirs=[];for(let i=0;i<4;i++)if(mask&(1<<i))dirs.push([Math.PI,Math.PI*.5,-Math.PI*.5,0][i]);
 }
 ctx.save();ctx.translate(x,y);
 ctx.globalAlpha=Math.min(.92,1.35-1.6*r);
 for(let a of dirs){
    ctx.save();ctx.rotate(a);ctx.scale(s/440,s/440);
    const reach=179+Math.sin(r*2.7)*65;
    for(let i=0;i<8;i++){
      const shift=(rand(i+49)-.5)*200,len=rand(i+43)*121,tip=reach+rand(i+83)*72;
      poly([tip-160-len,shift*.5,tip,shift,tip-62-len,shift*.7+(i%3+1)*7],i%4?c:'#fff4c3');
    }
    let v=reach+16;ctx.globalAlpha*=.78;
    poly([v-131,-68,v-41,-36,v-54,-62,v+19,0,v-66,50,v-41,25,v-145,38,v-100,-8],c,'#10081d',6);
    poly([v-68,-34,v-5,0,v-55,27,v-29,0],'#fff4cf');ctx.restore()
 }
 ctx.restore()
}
// Alternate drawings from the crane camera. The foot targets, floor rings
// and pitch are all derived from the same world coordinates in Fly8.
const topPose8=[0,2,3,6,4,5,8,6,-2,8,7,7,-5,4,8,8];
function highDancer8(i,f,mask,x,y,jump,size,r,ink,hot,m,F){
 const n=i?'dogiT':'greyT',pic=mask?topPose8[mask]:f===1||f===13?1:f===14?8:0;
 const j=Math.abs(pic),flip=pic<0,angle=m.angle;
 const [a,b,w,h]=FRAMES[n][j],sc=size/FRAMES[n][0][3];
 const wide=sc*w,tall=sc*h;
 const lit=InkLight8.shade(n,j,i,x,y+tall*.5,sc,flip,F);
 const blit=()=>lit?ctx.drawImage(lit,0,0,w,h,-wide*.5,-tall*.5,wide,tall):
   ctx.drawImage(imgs[n],a,b,w,h,-wide*.5,-tall*.5,wide,tall);
 ctx.save();
 const gel=i?F.rig?.R:F.rig?.L;
 ctx.translate(x,y);
 ctx.rotate(angle);
 ctx.globalCompositeOperation='lighter';
 glow(0,0,size*.62,hot?ink:gel||ink,(F.rig?.exposure??1)*(mask?.28:.12));
 ctx.globalCompositeOperation='source-over';
 oval(0,size*.155,size*.36,size*.22,'#040314ba');
 if(mask){
   ctx.save();ctx.globalAlpha=Math.max(0,1-r*1.6);ctx.strokeStyle=hot?ink:gel||ink;ctx.lineWidth=3.5;
   ctx.beginPath();ctx.ellipse(0,size*.08,size*(.21+.53*r),size*(.15+.43*r),0,0,2*Math.PI);ctx.stroke();
   ctx.restore();recoilInk(mask,0,-.18*jump,size*.85,r,ink)
 }
 ctx.translate(0,-jump*.43);
 if(flip)ctx.scale(-1,1);
 if(hot){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let p=1;p<=3;p++){ctx.translate(size*.068,size*.009);ctx.globalAlpha=.22/p;blit()}
   ctx.restore()
 }
 blit();ctx.restore()
}

function crew(t,b,F){
 if(practice)sumi(t,b,F);
 for(let i=0;i<2;i++){
   let x=W*spot(i);
   const garage=practice&&!vertical;
   let base=vertical?397:touch?705:751;
   let size=vertical?Math.min(practice?175:218,W*(practice?.316:.421)):Math.min(garage?438:503,W*(garage?.259:.312));
   if(i===1)size*=.973;
   if(garage&&i===0)size*=.902;
   const cam=F.cam,move=cam?.u?Fly8.mark(cam,i,W,H,vertical):null;
   if(move){x=move.x;size=move.size;base=move.y+size*.5-(touch&&!vertical?46*(1-cam.u):0)}
   const q=b-Math.floor(b),k=Math.floor(b);
   let f=0,jump=0,r=1,mask=0;
   const mv=battle.move[i];
   if(!reduce){
     if(q<.255||q>.944)f=1;else if((k+8)%8===7&&q>.31)f=14;
   }
   if(t<-battle.beat*1.3)f=14;
   if(t>=mv.t&&t<mv.end){
     mask=mv.p;f=mask?POSE[mask]:13;
     const j=Math.abs(f);r=(t-mv.t)/(mv.end-mv.t);
     if(!reduce){
       const arc=4*r*(1-r);
       const dx=!!(mask&8)-!!(mask&1);
       if(j===4||j===5||j===11||j===12)jump=size*arc*(j===4?.131:j===11?.17:.104);
       if(dx)x+=size*dx*(.015+.054*arc);
       if(j===6)x+=dx*size*.03*r;
     }
   }
   if(t>Math.max(battle.player.at(-1).time+.44,(battle.decoys.at(-1)?.time||0)+.33)&&t>=mv.end){
      f=battle.outcome===0?0:i===+(battle.outcome===1)?14:13;
   }
   if(enter<1)x+=(i?1:-1)*W*.38*(1-enter)**3;
   const c=team[i],hot=i&&t>=0&&t<battle.slowUntil;
   if(garage&&i&&(mask&8))x=Math.min(x,W*.635);
   if(vertical)x=clamp(x,.504*size,W-.504*size);
   if([4,5,8,9].includes(Math.abs(f)))size*=.954;
   const h=base-jump,ink=hot?'#5effbe':c;
   if(move&&cam.u>=.54){
     highDancer8(i,f,mask,x,move.y-(touch&&!vertical?46*(1-cam.u):0),jump,size,r,ink,hot,move,F);continue
   }
   const ext=Math.abs(f)>8,name=(i?'dogi':practice?'bot':'grey')+(ext?'X':'');
   const j=Math.abs(f)-(ext?9:0),scale=size/FRAMES[name][ext?5:0][3];
   const tex=InkLight8.shade(name,j,i,x,h,scale,f<0,F);
   const gel=F.rig?(i?F.rig.R:F.rig.L):ink;
   ctx.save();ctx.globalCompositeOperation='screen';
   glow(x,base-size*.48,size*.67,gel,(mask?.31:.15)*(F.rig?.exposure??1));
   oval(x,base+1,size*.39,size*.045,ink+(mask?'61':'33'));
   ctx.restore();
   // Short, broken specular reflections at the feet.
   if(!vertical){
     ctx.save();ctx.globalAlpha=.142;ctx.translate(0,base);ctx.scale(1,-.77);
     ctx.beginPath();ctx.rect(-px0,-105,bw,105);ctx.clip();
     dancer(i,f,x,-jump,size,tex);ctx.restore()
   }
   oval(x,base,size*(.37-jump/size*.62),size*.044,'#050318cb');
   if(!reduce){
     if(mask)recoilInk(mask,x,h-size*(mask&2?.429:.52),size*(vertical?.84:.935),r,ink);
     const u=t-mv.t;
     if(hot){
       ctx.save();if(hot)ctx.globalCompositeOperation='lighter';
       for(let j=3;j>0;j--){
         ctx.globalAlpha=.246/j;
         const back=(!!(mask&1)-!!(mask&8))||(i?1:-1);
         dancer(i,f,x+back*size*.062*j,h+Math.min(j*8,jump),size,tex)
       }
       ctx.restore()
     }
     if(mask&&u<.23){
       ctx.save();ctx.lineWidth=3.8;ctx.strokeStyle=ink;ctx.globalAlpha=.87*(1-u/.23);
       ctx.beginPath();ctx.ellipse(x,base,size*(.18+u*1.6),size*(.03+u*.16),0,0,Math.PI*2);ctx.stroke();ctx.restore()
     }
   }
   if(move){
     ctx.save();ctx.translate(x,base-size*.5);ctx.rotate(move.angle);
     dancer(i,f,0,size*.5-jump,size,tex);ctx.restore()
   }else dancer(i,f,x,h,size,tex)
 }
}
function freestyle(t){return spec.key==='loud'&&t>=145.88&&t<157.16}
function mix(t,b,ph){

 const pulse=(1-ph)**3;
 const f=spec.key==='loud'?musicFX(t):{kick:pulse*(practice?.58:.93),energy:.40+pulse*.41,drop:0,section:practice?'ГАРАЖ':'ДУЭЛЬ'};
 if(spec.key!=='loud')Object.assign(f,{intensity:.38+f.kick*.3,rise:0,attack:pulse});
 if(reduce){f.kick=0;f.drop=0;f.energy=.38;f.intensity=f.rise=f.attack=0}
 return f
}
function floorShow(t,b){
 const fs=freestyle(t);
 if(!fs||t>=156.17)return;
 let xx=W/2,yy=vertical?472:179;
 ctx.save();ctx.globalAlpha=clamp(Math.min((t-145.88)*4,(156.17-t)*4),0,1);
 text('ФРИСТАЙЛ',xx,yy,vertical?40:48,'#ffd64b','center',9,-.15);
 text('ЛЮБЫЕ СТРЕЛКИ БЕЗ ШТРАФА',xx,yy+46,vertical?18:22,'#fff','center',5,-.06);
 for(let j=0;j<4;j++){
    const on=battle.keys[j]||t-battle.times[j]<.185;
    arrow(j,xx+(j-1.5)*(vertical?64:58),yy+(vertical?112:96),on?55:45,on?colors[j]:'#171028',on?'#fff':colors[j],5,true);
 }
 ctx.restore()
}

function stageGrid(){
 let w=vertical?Math.min(74,W*.173):Math.min(practice?83:94,W*(practice?.052:.0645)),y=vertical?454:practice?134:143;
 const x=W*(practice&&!vertical?.877:.5)-1.5*w;
 return {w,y,x,end:vertical?670:touch?699:787,run:(vertical?.90:1.32)/opt.scroll}
}
function arrow(l,x,y,s,c,edge,stroke,hole){
 ctx.save();ctx.translate(x,y);ctx.rotate([-Math.PI/2,Math.PI,0,Math.PI/2][l]);ctx.scale(s/64,s/64);
 const verts=[0,-29,30,0,17,13,10,6,10,28,-10,28,-10,6,-17,13,-30,0];
 poly(verts,c,edge,stroke);
 if(!hole){
  poly([-26,0,0,-26,25,0,18,3,0,-15,-19,5],'#ffffff83');
  poly([-9,19,9,19,9,27,-9,27],'#1206335e');
 }
 ctx.restore()
}

function trap(l,x,y,w){
 arrow(l,x,y,w,'#df1539','#ff9e92',5,true);
 ctx.save();ctx.translate(x,y);
 const r=w*.16;oval(0,0,r*1.5,r*1.5,'#46061b');
 ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(r,r);ctx.moveTo(-r,r);ctx.lineTo(r,-r);
 ctx.strokeStyle='#fff9ea';ctx.lineWidth=w*.08;ctx.lineCap='round';ctx.stroke();ctx.restore()
}
function track(t,beat,q){
 const {w,x,y,end,run}=stageGrid();
 let speed=(end-y)/run, top=y-w*.63,bot=end+w*.44;
 ctx.save();
 if(!vertical){
   const bg=ctx.createLinearGradient(0,top,0,bot);
   bg.addColorStop(0,'#09051ded');bg.addColorStop(.21,'#0c091eab');bg.addColorStop(.46,practice?'#0c091eb9':'#080825a1');bg.addColorStop(.86,'#0c071eb3');bg.addColorStop(1,'#09051700');
   box(x-w*.54,top,w*4.08,bot-top,bg);
   box(x-w*.54,top,w*4.08,4,'#ffb541');
   for(let side of [-.54,3.54])box(x+w*side,top,2,bot-top-13,'#fff6dd3d')
 }else{box(x-w*.54,top,w*4.08,bot-top,'#09071fcb')}
 ctx.beginPath();ctx.rect(x-.55*w,top-5,w*4.1,bot-top+6);ctx.clip();
 for(let i=0;i<=4;i++)box(x+(i-.5)*w,top,1.3,bot-top,'#bab9f633');
 for(let i=Math.ceil(beat);i<beat+run/battle.beat;i++){
    const ny=y+(spec.phase+i*battle.beat-t)*speed;
    box(x-w*.5,ny,4*w,i%4===0?2.3:1,i%4===0?'#ada9fe38':'#ada9fe1d')
 }
 box(x-.5*w,y-1,w*4,2,'#d1cbed78');
 if(!reduce&&q>.01){
    ctx.save();ctx.globalAlpha=q*.85;box(x-.5*w,y-1.6,w*4,3.2,'#fff2ba');
    for(const z of [-1,1]){
       let xx=x+(1.5+z*2.02)*w;
       poly([xx,y-13,xx-z*14,y,xx,y+13],'#fff4c0')
    }
    ctx.restore()
 }
 for(let l=0;l<4;l++){
   let xx=x+w*l,r=clamp(1-(t-battle.times[l])/.19,0,1);
   const on=battle.keys[l]||battle.holds[l];
   if(on)r=1;
   const bad=battle.responses[l]>t;
   if(on||bad)box(xx-w*.5,top,w,bot-top,bad?'#f43f392a':colors[l]+'24');
   if(!reduce){
     let arrival=0;
     for(let j=battle.cursor;j<battle.player.length;j++){
       const n=battle.player[j],left=n.time-t;
       if(left>.094)break;
       if(n.lane===l&&!n.state){arrival=clamp(1-Math.abs(left)/.094,0,1);break}
     }
     if(r||arrival)glow(xx,y,w*.76,colors[l],r*.42+arrival*.49);
     if(arrival>0){
       ctx.save();ctx.globalAlpha=arrival;
       box(xx-w*.42,y-w*.518,w*.84,4.2,'#fff');ctx.restore()
     }
   }
   arrow(l,xx,y,w*(.76+q*.029),bad?'#b33251':r>.15?colors[l]:'#26203b',r>.15?'#fff':colors[l],5,true);
 }
 let lo=0,hi=battle.field.length;
 const bound=t+(bot+w-y)/speed;
 while(lo<hi){const middle=(lo+hi)>>1;if(battle.field[middle].time<=bound)lo=middle+1;else hi=middle}
 for(let j=lo-1;j>=0;j--){
   const n=battle.field[j];if(n.state===2)continue;
   if(n.time<t-1.9)break;
   let v=y+(n.time-t)*speed;
   if(v>bot+w)continue;
   let xx=x+w*n.lane,c=colors[n.lane];
   if(n.pair&&n.mask&&(n.mask&-n.mask)===(1<<n.lane)&&v>=y-w*.25){
      const wl=(31-Math.clz32(n.mask)-n.lane)*w;
      box(xx,v-w*.06,wl,w*.12,'#16081e');box(xx,v-w*.023,wl,w*.046,'#fffbc9');
      poly([xx+wl*.5-w*.065,v,xx+wl*.5,v-w*.085,xx+wl*.5+w*.065,v,xx+wl*.5,v+w*.085],'#fff','#1b0c1f',2);
   }
   if(n.len){
     let ny=y+Math.max(0,n.time+n.len-t)*speed,sy=n.state===1?y:v;
     box(xx-w*.138,sy,w*.276,ny-sy+3,'#070615');
     box(xx-w*.105,sy,w*.21,ny-sy,c);
     box(xx-w*.073,sy,w*.056,ny-sy,'#fffa');
     box(xx-w*.14,ny-4,w*.28,9,'#fff')
   }
   if(!n.state){
     if(v<y)ctx.globalAlpha=clamp(1-(y-v)/w,.2,1);
     if(v>end)ctx.globalAlpha=clamp(1-(v-end)/(.8*w),0,1);
     if(n.trap)trap(n.lane,xx,v,w*.795);
     else arrow(n.lane,xx,v,w*.82,c,'#090314',8,false);
     ctx.globalAlpha=1;
   }
 }
 ctx.restore();
 for(let p of sparks){
    const a=t-p.t;if(a<0||a>.32)continue;
    ctx.save();ctx.globalAlpha=1-a/.32;ctx.translate(p.x+p.vx*a,p.y+p.vy*a+a*a*350);ctx.rotate(a*15);box(-3,-6,6,12,p.c);ctx.restore()
 }
 sparks=sparks.filter(p=>t-p.t<.32);
 if(!touch&&(practice||t<6))for(let l=0;l<4;l++){
   let xx=x+l*w;box(xx-20,end+23,40,33,'#0b091ee3');
   text((battle.layout==='dfjk'?'DFJK':'ASWD')[l],xx,end+41,23,battle.keys[l]?colors[l]:'#e8e7f8','center',0,0,'IN')
 }
}
function gauge(x,y,w,sz){
 const cut=1-lit/100,px=x+cut*w;
 ctx.save();ctx.translate(x,y);ctx.transform(1,0,-.16,1,0,0);
 box(-4,-4,w+8,sz+8,'#080616');
 box(0,0,w*cut,sz,team[0]);box(w*cut,0,w*(1-cut),sz,team[1]);
 for(let k=0;k<=w;k+=w/32)box(k,0,2,sz,'#07051a54');
 box(0,0,w,sz*.3,'#ffffff50');box(px-x-2,-4,4,sz+8,'#fff');ctx.restore();
}

function hud(t,beat,energy){
 const b=battle;
 const P=clamp(t/spec.finish,0,1);lit+=(b.health-lit)*Math.min(1,dt*11);
 const active=t>=0&&t<b.slowUntil;
 // Keep the side screens free for the choreography.
 const bar=vertical?W*.67:Math.min(W*.25,385),sz=vertical?8:11,Y=vertical?38:42;
 gauge((W-bar)/2,Y,bar,sz);
 if(!vertical){
   for(let i=0;i<2;i++){
      const side=i?1:-1,r=23,xx=(W+side*bar)/2+side*36;
      const img=i?imgs.cover:practice?imgs.bot:imgs.cover;
      const crop=i?[1166,12,474]:practice?[123,10,193]:[35,14,475];
      ctx.save();ctx.translate(xx,Y+sz/2);ctx.rotate(side*.09);
      oval(0,0,r+5,r+5,'#070419');oval(0,0,r+2,r+2,team[i]);
      ctx.beginPath();ctx.arc(0,0,r-1,0,Math.PI*2);ctx.clip();
      box(-r,-r,r*2,r*2,i?'#642312':'#17394c');
      const cr=img.width/(!i&&practice?1254:1672);
      ctx.drawImage(img,crop[0]*cr,crop[1]*cr,crop[2]*cr,crop[2]*cr,-r,-r,2*r,2*r);
      ctx.restore()
   }
 }
 box(-px0,H+py0-4,bw,4,'#ccc9ea25');box(-px0,H+py0-4,bw*P,4,active?'#51ffd1':'#ff9831');
 const countT=t-(spec.phase%b.beat);
 if(countT<0){
   if(countT<-4*b.beat)return;
   let j=Math.min(3,Math.max(0,Math.floor(countT/b.beat)+4));
   text(['3','2','1',practice?'НАЧАЛИ!':'В КРУГ!'][j],W/2,vertical?238:383,vertical?67:105,'#ffcf39','center',15,-.15);
   if(!vertical)text('СТРЕЛКИ  /  WASD  /  DFJK',W/2,490,30,'#fff','center',7,-.12);
   return
 }
 const hx=vertical?(practice?W*.824:W*.74):practice?W*.64:W*.131,hy=vertical?(practice?237:100):touch?660:824;
 const d=t-b.last.time;
 if(d>=0&&d<.41&&t>=1&&!freestyle(t)){
   ctx.save();ctx.globalAlpha=clamp((.41-d)*9,0,1);
   const sz=vertical?Math.min(practice?22:30,W*.069):practice?31:37;
   const shift=vertical||practice?0:Math.min(d*22,6);
   text(b.last.name,hx,hy-shift,sz+(reduce?0:Math.max(0,sz*.09-d*56)),['#ffe44d','#5affd6','#fff','#ff5574'][b.last.rank],'center',vertical?6:8,-.14);ctx.restore()
 }
 if(b.combo>=2&&!freestyle(t)){
   const cx=vertical&&practice?W*.17:vertical?hx:practice?hx-103:hx+111,cy=vertical&&practice?hy-6:hy+(vertical?25:0);
   text('×'+b.combo,cx,cy,vertical?22:30,'#fff','center',6,-.12)
 }
 if(practice){
   let [topic,line1,line2]=lessons[b.lesson];
   if(touch&&b.lesson===0)line2='Жми на цветные кнопки внизу.';
   if(b.lesson===3&&touch)line1='Нажми на шкалу с молнией.';
   if(b.lesson===3&&active){line1='Получилось! Теперь лови стрелки.';line2='Через четыре секунды скорость вернётся.'}
   if(b.lesson===3&&!active&&b.charge<100){line1='Время снова идёт как обычно.';line2='За каждый точный шаг вернётся заряд.'}
   const x=vertical?W*.5:W*.404, y=vertical?127:157;
   let w=vertical?W*.94:W*.333;
   ctx.save();ctx.translate(x,y);
   const sc=Math.min(vertical?.735:1,w/511);
   ctx.scale(sc,sc);
   const height=line2?129:98;
   poly([-255,-28,253,-28,246,height-32,21,height-32,-4,height-12,-11,height-32,-263,height-32],'#0c091ff5','#040517',6);
   box(-256,-29,510,4,b.lesson===4?'#ff5368':'#ff9726');
   text((b.lesson+1)+'/6   '+topic,0,2,24,b.lesson===4?'#ff6880':'#ffad47','center',0,-.09);
   text(line1,0,40,20,'#fff','center',0,0,'IN');
   if(line2)text(line2,0,70,19,'#ebeeff','center',0,0,'IN');
   ctx.restore()
 }else{
   let note='';
   if(touch&&t<1.6)note='ЖМИ КНОПКИ ВНИЗУ';
   if(t>=5.2&&t<8.5&&!b.activations)note=touch?'МОЛНИЯ ЗАМЕДЛЯЕТ ВРЕМЯ':'SHIFT ЗАМЕДЛЯЕТ ВРЕМЯ';
   const warn=(b.decoys[0]?.time??spec.finish+20)-3.4;
   if(t>=warn&&t<warn+4)note='ПРОПУСКАЙ КРАСНЫЕ С ×';
   if(active)note='САНДЕВИСТАН';
   if(note)text(note,vertical?W*.5:W*.195,vertical?154:63,vertical?19:24,active?'#75ffd8':t>=warn?'#ff7585':'#fff','center',6,-.1)
 }
 if(t>=Math.max(b.player.at(-1).time+.44,(b.decoys.at(-1)?.time||0)+.25)){
   const caption=practice?'ФИНИШ!':b.outcome>0?'КЕП-КА!':b.outcome===0?'НИЧЬЯ!':'СЕ-РЫЙ!';
   text(caption,W/2,vertical?480:291,vertical?51:68,'#ffcd41','center',13,-.15)
 }
}
function intro(v){
 if(v>=1||reduce)return;
 const left=-px0,right=W+px0,top=-py0,down=H+py0;
 const r=clamp(v*1.72,0,1),open=(1-(1-r)**3)*(bw*.5+bh*.2+40);
 if(r<1){
  ctx.save();
  for(let j of [-1,1]){
    let mid=W/2+j*open;
    const edge=mid-bh*.12,tail=mid+bh*.12;
    const out=j<0?left:right;
    ctx.beginPath();ctx.moveTo(out,top);ctx.lineTo(tail,top);ctx.lineTo(edge,down);ctx.lineTo(out,down);ctx.clip();
    ctx.save();ctx.translate(j*open*.72,0);poster();ctx.restore();
    poly([tail,top,tail-13*j,top,edge-13*j,down,edge,down],j<0?'#64ffe3':'#ffa32e');
    ctx.restore();ctx.save()
  }
  ctx.restore()
 }
 if(v>.17){
   const q=clamp((v-.17)/.83,0,1);
   ctx.save();ctx.globalAlpha=Math.min(1,q*5,(1-q)*5);ctx.translate(W/2,vertical?180:205);
   ctx.transform(1,-.055,-.06,1,0,0);let scale=vertical?W/830:1;ctx.scale(scale,scale);
   const w=325*Math.min(1,q*7);
   poly([-w,-40,w+8,-40,w-10,36,-w-7,36],'#080517');
   text(practice?'ГАРАЖ  /  ОБУЧЕНИЕ':'ЗАВОД «УЛЬМ»  /  ТАНЦПОЛ',0,-5,42,'#ffe049','center',8,-.1);
   ctx.restore()
 }
}
let lastStill7='',posterAt8=-10;
function draw(ms){
 real=ms/1000;dt=Math.max(0,Math.min(.1,real-last));last=real;
 if(mode!=='home')posterAt8=-10;
 const still7=mode+':'+canvas.width+':'+canvas.height+':'+reduce;
 if((mode==='paused'||mode==='result')&&lastStill7===still7){
   requestAnimationFrame(draw);return
 }
 lastStill7=still7;
 if(mode==='home'){
   if(imgs.cover?.naturalWidth){if(real-posterAt8>.039||posterAt8<0){poster();posterAt8=real}}else box(-px0,-py0,bw,bh,'#0c0921')
 }else{
   Booth8.adapt();
   if(dt>0&&dt<.068)rafLead=.89*rafLead+.11*Math.min(.023,.66*dt);
   const t=now(null,rafLead),b=(t-spec.phase)/battle.beat,ph=b-Math.floor(b);
   const musicTime=t+opt.offset*.001,db=(musicTime-spec.phase)/battle.beat;
   const energy=reduce?0:Math.pow(1-ph,3);
   showState=mix(musicTime,db,db-Math.floor(db));
   enter=phaseIn>.1?clamp((t+battle.beat*4+phaseIn-(spec.phase%battle.beat)+opt.offset/1000)/phaseIn,0,1):1;
   if(mode==='game'){
      battle.step(t,rafLead+(outputClock?.grace??.034));updateBoost(t);
      if(t>=spec.finish&&musicTime>=spec.finish)end()
   }
   stageFrame(t,b,showState);
   if(enter>=1){
     if(t>=-.08&&t<battle.player.at(-1).time+.44&&!(freestyle(t)&&t<156.17))track(t,b,energy);
     floorShow(t,b);
     hud(t,b,energy)
   }else intro(enter)
 }
 requestAnimationFrame(draw)
}
sync();boot();requestAnimationFrame(draw);


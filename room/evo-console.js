// Service glass and electromechanical controls. No second renderer or video loop.
window.PPKEvoDisplay=(()=>{
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.width=344;canvas.height=324;
  const panel={power:true,auto:true,hinge:false,manual:false,brightness:1,volume:.8,muted:false,tab:0,
    message:'',until:0,touch:'',stamp:0,jobs:0};
  try{
    const v=Number(localStorage.getItem('evo.monitor')??.8);
    if(Number.isFinite(v))panel.volume=Math.min(1,Math.max(0,v));
  }catch{}
  const pages={home:'СЕТЬ',files:'АРХИВ',team:'РЕЕСТР',health:'СТАТУС',pack:'ВЕЩИ',login:'ВХОД',trade:'ОБМЕН',tasks:'ЗАКАЗЫ',garage:'ГАРАЖ',armory:'СКЛАД'};
  let last='',page='home',revision=0,progress=0;
  function show(value='home'){page=value;last='';paint(progress);}
  function message(value,id='',duration=1900){
    panel.message=value;panel.touch=id;panel.stamp=performance.now();panel.until=panel.stamp+duration;
    last='';paint(progress);
  }
  function paint(value,fx=true){
    progress=value;
    const now=performance.now(),reading=value>.57&&value<.994;
    const pct=Math.min(100,Math.max(0,Math.floor((value-.57)*238)));
    const note=panel.until>now?panel.message:'',ready=value>=.994;
    const frame=fx&&panel.power?Math.floor(now/(reading?96:500)):0;
    const id=[frame,reading&&pct,note,ready,panel.power,panel.hinge,panel.tab,panel.jobs].join('/');
    if(last===id)return;
    last=id;
    const w=344,h=324;
    c.fillStyle='#06181a';c.fillRect(0,0,w,h);
    const line=(x,y,b,d,a=.9)=>{c.fillStyle='rgba(84,255,177,'+a+')';c.fillRect(x,y,b,d);};
    const print=(s,x,y,px,align='left',col='#73ffc2')=>{
      c.font='bold '+px+'px monospace';c.textAlign=align;c.fillStyle=col;c.fillText(s,x,y,310);
    };
    if(panel.power){
      const label=note||(reading?'ЧТЕНИЕ ЧД':!ready?'ВСТАВЬТЕ ЧД':panel.tab===1?'ГРОМКОСТЬ':panel.tab===2?'ЗАКАЗЫ':panel.hinge?'EVO-NET':'ОПТИКА');
      print('EW·5  '+(panel.auto?'AUTO':'MANU'),14,34,23);
      print(ready?(pages[page]||'EVO'):'STBY',327,34,23,'right');
      line(13,46,318,2);line(13,269,318,2);
      for(let j=0;j<4;j++)line(18+10*j,74-j*6,7,5+j*6,ready?.92:.34);
      print('CH.01  /  '+(panel.muted?'MUTE':'VOL '+Math.round(100*panel.volume)),327,80,20,'right');
      print(label,172,137,37,'center');
      const main=reading?pct+'%':!ready?'— · —':panel.tab===1?Math.round(panel.volume*100)+'%':panel.tab===2?String(panel.jobs).padStart(2,'0'):panel.hinge?'ГОТОВО':'OFF';
      print(main,172,201,52,'center','#b6ffe3');
      for(let i=0;i<24;i++)line(17+13*i,223,10,19,reading?i<pct*.24?.98:.15:ready?(i<panel.volume*24&&!panel.muted?.85:.19):(i===frame%24?.88:.2));
      ['SYS','VOL','JOB'].forEach((s,i)=>{if(i===panel.tab)line(16+i*106,280,96,32,.24);print(s,64+i*106,305,24,'center');});
      for(let j=0;j<h;j+=4){c.fillStyle='#00110a2b';c.fillRect(0,j,w,1);}
    }
    revision++;canvas.dispatchEvent(new Event('paint'));
  }
  return {canvas,panel,show,message,paint,get revision(){return revision;}};
})();

// Lens-space navigation and the live terminal share one browsing context.
window.PPKEvoProjection=(()=>{
  const panel=PPKEvoDisplay.panel;
  const glass=document.createElement('button'),beam=document.createElement('canvas');
  glass.id='evo-projection';beam.id='evo-light';
  glass.type='button';glass.setAttribute('aria-label','Развернуть голограмму EVO-5');
  beam.setAttribute('aria-hidden','true');
  glass.addEventListener('pointerenter',()=>window.roomGame?.hover(null));
  glass.onclick=()=>{if(!window.roomGame.blocked())window.roomGame.activate('evoScreen');};
  // A soft volume sampled once. No CSS triangle clipping, scan lines or
  // animated gradient seams. Its lower centre always lands on the lens.
  const bw=384,bh=144;
  beam.width=bw;beam.height=bh;
  const ctx=beam.getContext('2d'),texture=ctx.createImageData(bw,bh);
  for(let row=0,i=0;row<bh;row++){
    const t=row/(bh-1),spread=.047+.93*(1-t);
    for(let col=0;col<bw;col++,i+=4){
      const u=(2*col/bw-1)/spread;
      const light=(.16+.32*t*t)*Math.exp(-2.6*u*u)+.31*t*Math.exp(-32*u*u);
      const veil=.06*(1-t)*Math.exp(-24*(Math.abs(u)-.56)**2);
      // Diffusion in the beam softens the curtain folds behind the optics.
      const haze=.47*Math.exp(-5*u*u)*(1-t*t);
      const density=light+veil+haze;
      const core=(light+veil)/Math.max(.0001,density);
      texture.data[i]=4+66*core;texture.data[i+1]=50+205*core;texture.data[i+2]=56+152*core;
      texture.data[i+3]=255*density*Math.min(1,(1-t)*18)*Math.min(1,t*8);
    }
  }
  ctx.putImageData(texture,0,0);
  document.body.append(beam,glass);
  // Keep the live application in a single frame. A new optical session starts
  // with the first light from the lens, independently of the iframe load event.
  const surface=document.createElement('canvas');
  surface.width=960;surface.height=520;surface.setAttribute('aria-hidden','true');
  glass.append(surface);
  const render=window.makeEvoOptics(surface);
  const snapshots=new WeakMap(),parkAt=.13;
  let frame=null,key='',asleep=true,cabinet=0,desk=null;
  let raf=0,lastDraw=0,started=null,assembled=null,failed=false,queued=false;
  let motion=true,angle=0,panX=0,panY=0,targetX=0,targetY=0,opacity=1;

  function receive(source,data){
    if(!data.ready||data.page==='home'&&!data.graph?.nodes?.length)return false;
    snapshots.set(source,data);
    if(frame===source){
      failed=false;
      if(key)refresh();
      if(queued){
        queued=false;
        queueMicrotask(()=>{
          if(source===frame&&!cabinet&&!asleep&&!window.roomGame.blocked())glass.click();
        });
      }
    }
    return true;
  }
  function phase(next){
    if(glass.dataset.phase===next)return;
    glass.dataset.phase=next;
    glass.setAttribute('aria-busy',String(next==='charging'||next==='assembling'));
    glass.setAttribute('aria-label',next==='failed'?'Повторить подключение к EVO-5':'Развернуть голограмму EVO-5');
  }
  function refresh(){
    cancelAnimationFrame(raf);raf=0;lastDraw=0;
    opticalTick();
  }
  function opticalTick(){
    raf=0;
    if(!frame||!key||asleep||document.hidden)return;
    const now=performance.now(),data=snapshots.get(frame);
    const age=(now-started)*.001;
    const page=data&&data.page!=='home';
    if(!data&&age>22){failed=true;queued=false;}
    // Wait for font metrics and profile. Allow a slow server extra time for
    // personalisation, but keep the local graph available during an outage.
    if(assembled===null&&data&&(!motion||age>=(data.linked===null?4:1.9)))assembled=now;
    const build=assembled===null?0:motion?clamp((now-assembled)/1160,0,1):1;
    if(page&&build===1){
      phase('page');frame.style.opacity=String(opacity*.98);return;
    }
    const reveal=page?clamp((build-.19)/.73,0,1):0;
    frame.style.opacity=String(reveal*opacity*.98);
    const elapsed=now-lastDraw;
    if(elapsed>=(build<1?30:47)||!lastDraw||failed){
      const blend=lastDraw?1-Math.exp(-elapsed/175):0;
      panX+=(targetX-panX)*blend;panY+=(targetY-panY)*blend;
      phase(failed?'failed':build===1?'online':build?'assembling':'charging');
      render(age,build,data?.graph,motion,angle,panX,panY,failed,data?.linked);
      lastDraw=now;
    }
    if(!failed&&(motion||!data))raf=requestAnimationFrame(opticalTick);
  }
  window.addEventListener('pointermove',e=>{
    if(!key||cabinet||!motion||e.pointerType==='touch')return;
    targetX=clamp(2*e.clientX/innerWidth-1,-1,1);
    targetY=clamp(2*e.clientY/innerHeight-1,-1,1);
  },{passive:true});
  window.addEventListener('blur',()=>{targetX=targetY=0;});
  function hide(){
    cancelAnimationFrame(raf);raf=0;queued=false;
    if(!key)return;
    key='';glass.style.visibility=beam.style.visibility='hidden';
    if(frame)frame.style.visibility='hidden';
  }
  function attach(next){
    hide();if(frame)frame.removeAttribute('style');
    frame=next;asleep=true;failed=false;started=null;
    assembled=next&&snapshots.has(next)?-Infinity:null;
  }
  function project(on){
    asleep=!on;
    if(!on){
      hide();
      if(!panel.hinge||!panel.power){started=assembled=null;failed=false;}
    }
  }
  function setCabinet(fraction){
    const parked=cabinet>=parkAt;
    if(!!fraction!==!!cabinet)glass.disabled=!!fraction;
    cabinet=fraction;
    if(cabinet)queued=false;
    if(parked!==(fraction>=parkAt)){
      if(!parked)hide();
      window.dispatchEvent(new Event('ppkprojectionchange'));
    }
  }
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  // Slope-continuous limits: hard clamping the image to the screen edge
  // would stop it abruptly halfway through an otherwise smooth camera move.
  const above=(a,b,r)=>Math.max(a,b)+Math.max(0,r-Math.abs(a-b))**2/(4*r);
  function rect(x,y,zoom=1,bayFraction=1){
    const w=innerWidth,h=innerHeight,margin=clamp(h*.022,8,24);
    // Keep a useful hit target at the far end of the desk. On vertical
    // screens the image can be seen even when the projector is off to the left.
    const remote=Math.min(h*.34,w*(.45+.18*bayFraction));
    const gap=Math.min(h*.24,above(h*.087*zoom,h*.044,h*.04));
    const maxWidth=Math.min(w-margin*2,(y-gap-margin)*960/520,h*1.6);
    const width=-above(-maxWidth,-above(remote,h*.56*zoom,remote*.46),h*.04);
    const height=width*520/960;
    const radius=clamp(Math.min((w-width-2*margin)/2,width*.39),.01,105);
    const left=-above(-(w-margin-width),-above(margin,x-width*.5,radius),radius);
    // A tall viewport can crop the entire optical head. Pass the image
    // above the TV instead of stealing clicks from the picture tube.
    const inset=clamp(-x/(w*.42),0,1)*clamp((1.05-w/h)/.32,0,1);
    const lift=inset*inset*(3-2*inset);
    const top=Math.max(margin,Math.min(y-gap-height,h-margin-height)-h*.145*lift);
    return {x:left,y:top,width,height};
  }
  function place(x,y,level,fx,zoom=1,bayFraction=1){
    if(asleep||!frame||!panel.power||!panel.hinge||document.hidden||level<.015||
       !Number.isFinite(x+y+zoom)||y<38||cabinet>=parkAt)return hide();
    // Only the desk/bay views may reframe the glass. During a turn to
    // the shelves the projection travels out of view with its physical lens.
    const box=cabinet&&desk?{...desk,x:x+desk.x,y:y+desk.y}:rect(x,y,zoom,bayFraction);
    if(!cabinet)desk={...box,x:box.x-x,y:box.y-y};
    const {x:left,width,height}=box,bottom=box.y+height;
    if(width<32)return hide();
    // Never shear or stretch the UI. Apparent size and brightness rise together.
    const rise=.94+.06*level,scale=width/960*rise;
    const center=left+width/2;
    const offAxis=Math.abs(center-x)/width;
    const u=cabinet/parkAt;
    const alpha=clamp(level*panel.brightness*(1-u*u*(3-2*u)),0,1);
    if(left+width<0||left>innerWidth)return hide();
    const redraw=!key||motion!==fx||!motion&&bayFraction!==angle;
    if(!cabinet)angle=bayFraction;
    motion=fx;opacity=alpha;
    if(started===null)started=performance.now();
    const hash=[x,y,left,bottom,width,level,alpha,panel.jobs].join('/');
    if(hash===key&&!redraw)return;key=hash;
    const tr='translate3d('+(center-width*rise/2)+'px,'+(bottom-height*rise)+'px,0) scale('+scale+')';
    frame.style.transform=glass.style.transform=tr;
    glass.style.visibility=frame.style.visibility=beam.style.visibility='visible';
    if(redraw)refresh();
    else if(glass.dataset.phase==='page')frame.style.opacity=String(alpha*.98);
    glass.style.opacity=String(alpha);
    if(panel.jobs)glass.dataset.job='✉  НОВЫЙ ЗАКАЗ  ·  '+panel.jobs;
    else if(glass.hasAttribute('data-job'))delete glass.dataset.job;
    // A single affine transform maps the texture to a tilted shaft of light.
    // Fade only the shaft if the source leaves a narrow viewport.
    beam.style.transform='matrix('+[width*rise/bw,0,(x-center)/bh,(y-bottom)/bh,center-width*rise/2,bottom].join(',')+')';
    beam.style.opacity=String(alpha*clamp(2.1-2*offAxis,0,1));
  }
  return {place,rect,hide,attach,project,setCabinet,receive,queueOpen(){queued=true;},
    get failed(){return failed;},get towardShelf(){return cabinet>0;},get parked(){return cabinet>=parkAt;}};
})();

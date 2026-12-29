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
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  // Light lives behind the optical image. The lens sits INSIDE this
  // texture, and light scatters right through the image instead of ending
  // at the rectangular edge of the button. Two cached distributions share
  // the same axis. The first focuses on the spindle, the second on the plate.
  const bw=480,bh=280,neck=.87,focus=.19;
  beam.width=bw;beam.height=bh;
  const ctx=beam.getContext('2d');
  function scatter(wide){
    const map=document.createElement('canvas');
    map.width=bw;map.height=bh;
    const c=map.getContext('2d'),texture=c.createImageData(bw,bh);
    for(let row=0,i=0;row<bh;row++){
      const d=(neck-(row+.5)/bh)/(neck-focus);
      const h=Math.max(0,d),end=wide?.85:1.04;
      const fall=1-ramp(d,wide?.24:.56,end);
      const radius=.035+(wide?.93:.155)*h;
      const fade=ramp(d,-.035,.035)*fall;
      for(let col=0;col<bw;col++,i+=4){
        const x=Math.abs((2*col+1)/bw-1),q=x/radius;
        const bloom=Math.exp(-230*x*x-184*d*d);
        const focusLight=wide?0:.18*Math.exp(-62*x*x-56*(d-1)**2);
        const veil=.188*Math.exp(-1.35*q*q)*fade;
        const shaft=.22*Math.exp(-10*q*q-1.6*h)*fade;
        const rays=.075*fade*(Math.exp(-75*(q-.52)**2)+.55*Math.exp(-120*(q-.86)**2));
        const halo=.085*Math.exp(-26*x*x-9*(d-.18)**2)*ramp(d,-.17,.02);
        const density=(veil+shaft+rays+halo+.7*bloom+focusLight)*(1-ramp(x,.78,1));
        texture.data[i]=28+91*bloom;
        texture.data[i+1]=222+33*bloom;
        texture.data[i+2]=193+28*Math.min(1,h)+27*bloom;
        texture.data[i+3]=255*density;
      }
    }
    c.putImageData(texture,0,0);
    return map;
  }
  const pencil=scatter(false),fan=scatter(true);
  let lastBeam=-1,lastSpread=-1;
  function illuminate(age,build,animate){
    const spread=ramp(build,.06,.86);
    const tick=animate?Math.floor(age*18):0;
    if(lastBeam===tick&&lastSpread===spread)return;
    lastBeam=tick;lastSpread=spread;
    ctx.clearRect(0,0,bw,bh);
    ctx.globalAlpha=1-spread;
    if(spread<1)ctx.drawImage(pencil,0,0);
    ctx.globalCompositeOperation='lighter';
    if(spread){ctx.globalAlpha=spread;ctx.drawImage(fan,0,0);}
    // Dust is visible only in the illuminated part of the beam.
    if(animate){
      ctx.fillStyle='#befff8';
      for(let i=0;i<22;i++){
        const t=(age*(.13+.012*(i%7))+i*.618)%1;
        const side=Math.sin(13*i+.53*age)*(.08+.45*spread);
        const x=(1+side*t)*bw/2,y=(neck-(neck-focus)*t)*bh;
        ctx.globalAlpha=.54*Math.sin(t*Math.PI)**2;
        const size=1+i%3*.55;
        ctx.fillRect(x,y,size,size);
      }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  document.body.append(beam,glass);
  // Keep the live application in a single frame. A new optical session starts
  // with the first light from the lens, independently of the iframe load event.
  const surface=document.createElement('canvas');
  surface.width=960;surface.height=520;surface.setAttribute('aria-hidden','true');
  glass.append(surface);
  const render=window.makeEvoOptics(surface);
  const snapshots=new WeakMap(),parkAt=.13;
  let frame=null,key='',asleep=true,cabinet=0,desk=null,away=false;
  let raf=0,lastDraw=0,started=null,assembled=null,failed=false,queued=false;
  let motion=true,angle=0,panX=0,panY=0,targetX=0,targetY=0,opacity=1;

  // Follow the moving lens until the image fills the window. Opening and
  // closing evaluate the same continuous path in opposite directions.
  const dockGraphs=new WeakMap(),epochs=new WeakMap();
  let flight=null,placement=null,flightRaf=0;
  const mix=(a,b,u)=>a+(b-a)*u;
  function ramp(u,a,b){
    const t=clamp((u-a)/(b-a),0,1);
    return t*t*(3-2*t);
  }
  function drawFlight(now=performance.now()){
    const f=flight;
    if(!f)return;
    const t=f.duration?clamp((now-f.start)/f.duration,0,1):1;
    const u=f.u=mix(f.from,f.to,window.PPK_ROOM_MOTION.track(t));
    const {source,bridge,data}=f,origin=placement;
    const spread=ramp(u,.28,.99),face=ramp(u,.12,.38);
    const open=ramp(u,.12,.94),sky=ramp(u,.47,.94);
    const w=innerWidth,h=innerHeight;
    // Keep an undistorted optical field through the change of glyphs.
    // Once detached, the backdrop extends past the screen's four edges.
    const plane=bridge.home?1.235:1;
    const width=mix(origin.width,w*plane,open);
    const tall=bridge.home?clamp((h/w-.65)*1.5,0,1):0;
    const unfold=mix(open,ramp(u,.245,.905),tall);
    const height=mix(origin.height,h*plane,unfold);
    const cx=mix(origin.x+origin.width/2,w/2,open);
    const cy=mix(origin.y+origin.height/2,h/2,unfold);
    const x=cx-width/2,y=cy-height/2;
    const box={x,y,width,height};
    const transform='translate3d('+x+'px,'+y+'px,0)';
    glass.style.transform=transform+' scale('+width/960+','+height/520+')';
    glass.style.opacity=String(mix(opacity,1,open)*(1-ramp(u,.67,.99)));
    beam.style.opacity=String(origin.beam*(1-ramp(u,.03,.63)));
    if(bridge.home){
      const age=(now-f.epoch)/1000;
      const build=Math.max(f.build,ramp(u,0,.26));
      if(u<.63)illuminate(age,build,motion);
      const pins=render(age,build,data.graph,motion,angle,panX,panY,false,data.linked,face,ramp(u,.03,.71));
      // The public network may approach while the session is refreshed.
      // Keep the operator rail hidden if the saved identity is unconfirmed.
      const rails=f.confirmed&&!f.confirmed()?0:ramp(u,.62,.97);
      bridge.move(pins,box,spread,face,sky,rails);
    }else{
      // An open dossier, inventory or archive stays alive in its original
      // iframe. Preserve scrolling, controls and unsaved form state.
      const rw=mix(960,w,open),rh=mix(520,h,open);
      source.style.width=rw+'px';source.style.height=rh+'px';
      source.style.transform=transform+' scale('+width/rw+','+height/rh+')';
      source.style.opacity=String(mix(opacity*.98,1,open));
      source.style.filter='brightness('+mix(1.38,1,open)+') saturate('+mix(1.16,1,open)+')';
    }
    if(t<1)flightRaf=requestAnimationFrame(drawFlight);
  }
  function travel(source,opening,duration,training,confirmed){
    const data=snapshots.get(source);
    if(!placement||!data||!source?.contentWindow?.PPKEvoFlight)return false;
    if(!flight&&source.contentWindow.PPKEvoFlight.home()!==(data.page==='home'))return false;
    cancelAnimationFrame(raf);raf=0;cancelAnimationFrame(flightRaf);
    const now=performance.now();
    if(!flight){
      const home=data.page==='home';
      source.inert=true;
      source.classList.add('evo-travel');
      if(home){source.removeAttribute('style');source.classList.add('evo-network');}
      const bridge=source.contentWindow.PPKEvoFlight(opening,training);
      phase(home?'online':'page');
      glass.style.visibility=beam.style.visibility='visible';
      glass.classList.add('travelling');
      const graph=home?(data.graph.wide?data.graph:dockGraphs.get(source)||data.graph):null;
      flight={source,bridge,confirmed,data:{...data,graph},u:opening?0:1,epoch:started??now-3100,
        build:!opening?1:assembled===null?0:clamp((now-assembled)/1160,0,1)};
    }
    flight.start=performance.now();flight.duration=duration;
    flight.from=flight.u;flight.to=opening?1:0;
    drawFlight();
    return true;
  }
  function settle(full){
    if(!flight)return;
    cancelAnimationFrame(flightRaf);
    const {source,bridge,epoch}=flight;
    if(!full&&frame!==source)epochs.set(source,epoch);
    flight=null;
    bridge.finish(full);
    source.classList.remove('evo-travel','evo-network');
    source.removeAttribute('style');
    glass.classList.remove('travelling');
    source.inert=!full;
    key='';
    glass.style.visibility=beam.style.visibility='hidden';
  }
  function redraw(){
    if(placement)place(...placement.args);
  }
  function receive(source,data){
    if(!data.ready||data.page==='home'&&!data.graph?.nodes?.length)return false;
    snapshots.set(source,data);
    if(data.graph?.wide)dockGraphs.set(source,data.graph);
    if(flight)return true;
    if(frame===source){
      failed=false;
      if(key)refresh();
      if(queued){
        const next=queued;queued=false;
        queueMicrotask(()=>{
          if(source!==frame||cabinet||asleep||window.roomGame.blocked())return;
          if(typeof next==='function')next();else glass.click();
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
    if(flight||!frame||!key||asleep||document.hidden)return;
    const now=performance.now(),data=snapshots.get(frame);
    const age=(now-started)*.001;
    const page=data&&data.page!=='home';
    if(!data&&age>22){failed=true;queued=false;}
    // Wait for font metrics and profile. Allow a slow server extra time for
    // personalisation, but keep the local graph available during an outage.
    if(assembled===null&&data&&(!motion||age>=(data.linked===null?4:1.9)))assembled=now;
    const build=assembled===null?0:motion?clamp((now-assembled)/1160,0,1):1;
    illuminate(age,build,motion);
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
    if(!key||cabinet||away||!motion||e.pointerType==='touch')return;
    targetX=clamp(2*e.clientX/innerWidth-1,-1,1);
    targetY=clamp(2*e.clientY/innerHeight-1,-1,1);
  },{passive:true});
  window.addEventListener('blur',()=>{targetX=targetY=0;});
  function hide(){
    if(flight)return;
    cancelAnimationFrame(raf);raf=0;queued=false;
    if(!key)return;
    key='';glass.style.visibility=beam.style.visibility='hidden';
    if(frame)frame.style.visibility='hidden';
  }
  function attach(next){
    if(flight)settle(false);
    hide();if(frame)frame.removeAttribute('style');
    frame=next;asleep=true;failed=false;started=epochs.get(next)??null;epochs.delete(next);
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
    const safe=-above(-(w-margin-width),-above(margin,x-width*.5,radius),radius);
    // The operator may pan past the head on a narrow phone. Limit lateral
    // correction to the physical throw, so glass cannot float over the map.
    const left=-above(-safe,-(x+.12*width),radius);
    const inset=clamp(-x/(w*.42),0,1)*clamp((1.05-w/h)/.32,0,1);
    const lift=inset*inset*(3-2*inset);
    const top=Math.max(margin,Math.min(y-gap-height,h-margin-height)-h*.145*lift);
    return {x:left,y:top,width,height};
  }
  function place(x,y,level,fx,zoom=1,bayFraction=1){
    if((!flight&&(asleep||!frame))||!panel.power||!panel.hinge||document.hidden||level<.015||
       !Number.isFinite(x+y+zoom)||(!away&&y<38)||cabinet>=parkAt)return hide();
    // Only the desk/bay views may reframe the glass. During a turn to
    // the shelves the projection travels out of view with its physical lens.
    const ratio=away&&desk?clamp(zoom/desk.zoom,.35,4):1;
    const box=(cabinet||away)&&desk?
      {x:x+desk.x*ratio,y:y+desk.y*ratio,width:desk.width*ratio,height:desk.height*ratio}:
      rect(x,y,zoom,bayFraction);
    if(!cabinet&&!away)desk={...box,x:box.x-x,y:box.y-y,zoom:Math.max(.001,zoom)};
    const {x:left,width,height}=box,bottom=box.y+height;
    if(width<32)return hide();
    // Never shear or stretch the UI. Apparent size and brightness rise together.
    const rise=.94+.06*level,scale=width/960*rise;
    const center=left+width/2;
    const offAxis=Math.abs(center-x)/width;
    const u=cabinet/parkAt;
    const alpha=clamp(level*panel.brightness*(1-u*u*(3-2*u)),0,1);
    if(left+width<0||left>innerWidth||Math.max(bottom,y)<0||Math.min(box.y,y)>innerHeight)return hide();
    const redraw=!key||motion!==fx||!motion&&bayFraction!==angle;
    if(!cabinet)angle=bayFraction;
    motion=fx;opacity=alpha;
    if(started===null)started=performance.now();
    const hash=[x,y,left,bottom,width,level,alpha,panel.jobs].join('/');
    if(hash===key&&!redraw&&!flight)return;
    placement={x:center-width*rise/2,y:bottom-height*rise,width:width*rise,height:height*rise,
      beam:alpha*clamp(2.1-2*offAxis,0,1),args:[x,y,level,fx,zoom,bayFraction]};
    const sx=(x-center)/(neck-focus),sy=(y-bottom+height*rise*.535)/(neck-focus);
    beam.style.transform='matrix('+[width*rise/bw,0,sx/bh,sy/bh,x-width*rise/2-sx*neck,y-sy*neck].join(',')+')';
    if(flight)return;
    key=hash;
    const tr='translate3d('+(center-width*rise/2)+'px,'+(bottom-height*rise)+'px,0) scale('+scale+')';
    frame.style.transform=glass.style.transform=tr;
    glass.style.visibility=frame.style.visibility=beam.style.visibility='visible';
    if(redraw)refresh();
    else if(glass.dataset.phase==='page')frame.style.opacity=String(alpha*.98);
    glass.style.opacity=String(alpha);
    if(panel.jobs)glass.dataset.job=panel.jobs===1?'НОВЫЙ ЗАКАЗ':'ВХОДЯЩИЕ  ·  '+panel.jobs;
    else if(glass.hasAttribute('data-job'))delete glass.dataset.job;
    beam.style.opacity=String(placement.beam);
  }
  return {place,rect,hide,attach,project,setCabinet,receive,travel,settle,redraw,
    atNetwork(source){return snapshots.get(source)?.page==='home'&&source.contentWindow.PPKEvoFlight?.home();},
    get travelling(){return !!flight;},get progress(){return flight?.u??1;},
    queueOpen(next){queued=next||true;},
    setAway(value){away=value;if(away)queued=false;},
    get failed(){return failed;},get towardShelf(){return cabinet>0||away;},get parked(){return cabinet>=parkAt;}};
})();

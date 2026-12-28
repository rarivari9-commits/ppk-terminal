// One browsing context, both at the desk and up close. Moving a frame in the
// DOM reloads its document, so move only its glass and leave the viewport alone.
(() => {
  'use strict';
  let glass, frame, flight, active=false, progress=0, disk='atlas', origin;
  window.PPKRecords.restore();
  let activityTimer=0, warming=false;
  const validDisk=id=>typeof id==='string' && Object.hasOwn(window.PPKRecords.disks,id);
  try {
    const saved=localStorage.getItem('ppk.viadeyl.disk.v1');
    if(validDisk(saved))disk=saved;
  } catch {}
  const last=new Float64Array(8);
  let lastWidth=0,lastHeight=0,lastOpacity=-1,lastMask=-1;
  function post(message){
    frame?.contentWindow?.postMessage(message,origin==='null'?'*':origin);
  }
  function connect(url,effects){
    if(!frame){
      warming=true;
      origin=url.origin;
      url.searchParams.set('disk',disk);
      url.searchParams.set('docked','1');
      glass=document.createElement('div');
      glass.className='viadeyl-glass';
      glass.dataset.mode='desk';
      glass.dataset.tone=window.PPKRecords.toneFor(disk);
      glass.style.visibility='hidden';
      const wait=document.createElement('div');
      wait.className='viadeyl-read';
      wait.textContent='ВИАДЕИЛ  /  ЧТЕНИЕ ДИСКЕТЫ';
      wait.setAttribute('aria-hidden','true');
      frame=document.createElement('iframe');
      frame.title='Терминал «Виадеил»';
      frame.allow='autoplay';
      frame.tabIndex=-1;
      frame.inert=true;
      const current=frame;
      frame.addEventListener('load',()=>{
        if(frame!==current)return;
        glass.classList.add('loaded');
        frame.dataset.ready='1';
      },{once:true});
      frame.src=url.href;
      glass.append(wait,frame);
      document.body.append(glass);
      lastMask=lastOpacity=-1;
    }
    glass.classList.toggle('still',!effects);
    return frame;
  }
  function release(){
    glass?.remove();
    glass=frame=flight=null;
    progress=0;active=false;
    window.roomScene?.refreshTerminal?.();
  }
  function travel(inward,duration){
    if(!frame)return;
    active=true;
    flight={from:progress,to:Number(inward),start:performance.now(),duration};
    glass.dataset.mode='travel';
    frame.inert=true;
    frame.tabIndex=-1;
    glass.setAttribute('aria-hidden','true');
    if(!inward)post({type:'ppk:viadeyl:docked',docked:true});
  }
  function settle(open){
    if(!frame)return;
    active=open;flight=null;warming=false;progress=Number(open);
    lastOpacity=-1;
    glass.dataset.mode=open?'open':'desk';
    if(open){
      glass.style.visibility='visible';
      glass.style.removeProperty('transform');
      glass.style.removeProperty('opacity');
    }else{
      frame.id='room-viadeyl-idle';
      if(!glass.style.transform)hide();
      window.roomScene?.refreshTerminal?.();
    }
  }
  function ready(id){
    if(!frame || !active)return;
    glass.removeAttribute('aria-hidden');
    frame.inert=false;
    frame.removeAttribute('tabindex');
    post({type:'ppk:viadeyl:docked',docked:false});
    if(id)post({type:'ppk:viadeyl:open',id});
  }
  function hide(){
    // Keep the frame laid out when the player looks away. display:none
    // reports a zero scroll offset to the document inside the monitor.
    if(glass && !active && glass.style.visibility!=='hidden')glass.style.visibility='hidden';
  }
  // Unit-square homography through the actual four glass corners, clockwise
  // from top left. The camera owns the clock, including interrupted trips.
  function project(corners,now,visibility=1){
    if(!frame || (active&&!flight))return;
    if(!corners){hide();return;}
    const w=innerWidth,h=innerHeight;
    if(!w||!h)return;
    if(flight){
      const p=flight.duration?Math.min(1,Math.max(0,(now-flight.start)/flight.duration)):1;
      progress=flight.from+(flight.to-flight.from)*p;
    }
    // The projected raster stays on the tube. Only the camera moves;
    // its end pose already maps this rectangle to the whole viewport.
    const [x0,y0,x1,y1,x2,y2,x3,y3]=corners;
    const coverage=Math.min(1,Math.hypot(x1-x0,y1-y0)/w);
    const warm=warming?Math.min(1,progress*5):1;
    const glow=.88+.12*coverage*coverage*(3-2*coverage);
    const opacity=Math.round(1000*glow*visibility*warm*warm*(3-2*warm))*.001;
    let dirty=lastWidth!==w||lastHeight!==h||lastOpacity!==opacity;
    for(let i=0;i<8&&!dirty;i++)dirty=Math.abs(corners[i]-last[i])>.035;
    if(!active && (Math.max(x0,x1,x2,x3)<0||Math.min(x0,x1,x2,x3)>w||
       Math.max(y0,y1,y2,y3)<0||Math.min(y0,y1,y2,y3)>h)){hide();return;}
    if(!dirty&&glass.style.visibility!=='hidden')return;
    const dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3;
    const dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3;
    const det=dx1*dy2-dx2*dy1;
    if(!Number.isFinite(det)||Math.abs(det)<1){hide();return;}
    const g=(sx*dy2-sy*dx2)/det, l=(dx1*sy-dy1*sx)/det;
    const matrix=[(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,
      (x3-x0+l*x3)/h,(y3-y0+l*y3)/h,0,l/h,0,0,1,0,x0,y0,0,1];
    glass.style.transform='matrix3d('+matrix.join(',')+')';
    // Fade the edge treatment out as the glass fills the field of view.
    const mask=Math.max(0,Math.round((coverage-.72)*360)/10);
    if(lastMask!==mask){
      glass.style.maskSize=(100+mask)+'% '+(100+mask)+'%';
      lastMask=mask;
    }
    if(lastOpacity!==opacity)glass.style.opacity=String(opacity);
    if(glass.style.visibility!=='visible')glass.style.visibility='visible';
    last.set(corners);lastWidth=w;lastHeight=h;lastOpacity=opacity;
  }
  window.addEventListener('ppk:disk-change',event=>{
    const id=event.detail?.id;
    if(active||!validDisk(id)||id===disk)return;
    disk=id;
    if(glass)glass.dataset.tone=window.PPKRecords.toneFor(disk);
    post({type:'ppk:viadeyl:disk',id});
    clearTimeout(activityTimer);
    activityTimer=setTimeout(()=>{
      activityTimer=0;
      window.roomScene?.refreshTerminal?.();
    },460);
    window.roomScene?.refreshTerminal?.();
  });
  window.PPKViadeylBridge=Object.freeze({
    connect,travel,settle,ready,project,hide,release,
    get frame(){return frame;},get active(){return active;},
    get progress(){return progress;},get disk(){return disk;},
    get diskColor(){return window.PPKRecords.volumes.find(v=>v.id===disk)?.foil||'#bdb499';},get reading(){return !!activityTimer;}
  });
})();

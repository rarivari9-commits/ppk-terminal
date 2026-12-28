// One browsing context, both at the desk and up close. Moving a frame in the
// DOM reloads its document, so move only its glass and leave the viewport alone.
(() => {
  'use strict';
  let glass, frame, flight, active=false, progress=0, disk='atlas', origin;
  const labels=new Map([['atlas','#8dcfba'],['industry','#e3b56c'],['bestiary','#a3b8df']]);
  let activityTimer=0, warming=false;
  const validDisk=id=>typeof id==='string' && Object.hasOwn(window.PPKRecords.disks,id);
  try {
    const saved=localStorage.getItem('ppk.viadeyl.disk.v1');
    if(validDisk(saved))disk=saved;
  } catch {}
  const last=new Float64Array(8), quad=new Float64Array(8);
  let lastWidth=0,lastHeight=0,lastBlend=-1,lastOpacity=-1;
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
      lastBlend=-1;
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
    lastBlend=-1;
    glass.dataset.mode=open?'open':'desk';
    if(open){
      glass.style.visibility='visible';
      glass.style.removeProperty('transform');
      glass.style.removeProperty('border-radius');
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
    const t=Math.max(0,Math.min(1,(progress-.115)/.885));
    const k=t*t*(3-2*t);
    // Blend the projected corners over most of the dolly to avoid a late surge.
    const warm=warming?Math.min(1,progress*5):1;
    const opacity=(.79+.21*k)*visibility*warm*warm*(3-2*warm);
    let dirty=lastWidth!==w||lastHeight!==h||lastBlend!==k||lastOpacity!==opacity;
    for(let i=0;i<8;i++){
      const target=i%2?(i>3?h:0):(i===2||i===4?w:0);
      quad[i]=corners[i]+(target-corners[i])*k;
      if(Math.abs(quad[i]-last[i])>.035)dirty=true;
    }
    const [x0,y0,x1,y1,x2,y2,x3,y3]=quad;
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
    if(lastBlend!==k){
      glass.style.borderRadius=(5.4*(1-k))+'% / '+(8*(1-k))+'%';
    }
    if(lastOpacity!==opacity||lastBlend!==k)glass.style.opacity=String(opacity);
    if(glass.style.visibility!=='visible')glass.style.visibility='visible';
    last.set(quad);lastBlend=k;lastWidth=w;lastHeight=h;lastOpacity=opacity;
  }
  window.addEventListener('ppk:disk-change',event=>{
    const id=event.detail?.id;
    if(active||!validDisk(id)||id===disk)return;
    disk=id;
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
    get diskColor(){return labels.get(disk)||'#bdb499';},get reading(){return !!activityTimer;}
  });
})();

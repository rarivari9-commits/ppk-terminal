// The projection occupies only two narrow strips. Its text and controls stay in the DOM.
(() => {
  'use strict';
  const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const surfaces=[];
  let pointer=null, frame=0, lastPaint=0, active=[];
  const colors=['rgba(11,42,40,.95)','rgba(10,32,34,.97)','rgba(7,23,29,.96)'];

  function makeEdge(field,lower) {
    const canvas=document.createElement('canvas');
    canvas.className='holo-edge';
    field.append(canvas);
    return {canvas,lower,width:0,height:0};
  }
  for(const target of document.querySelectorAll('#collection-panel,.welcome-card,.device,.tape-picker,.evo-guidance,#tooltip,#notice,.radio-how')){
    const field=document.createElement('div');
    field.className='holo-field';
    field.setAttribute('aria-hidden','true');
    const trace=document.createElement('i');
    trace.className='holo-trace';
    const echoes=['cool','warm'].map(tone=>{
      const plane=document.createElement('i');
      plane.className='holo-echo '+tone;
      return plane;
    });
    field.prepend(trace,...echoes);
    target.prepend(field);
    // A hint inside the cinema owns only its light, never the film's backdrop.
    const overlay=target.classList.contains('evo-guidance')?null:target.closest('.overlay');
    let scrim=null;
    if(overlay){
      scrim=document.createElement('div');
      scrim.className='holo-scrim';
      scrim.setAttribute('aria-hidden','true');
      overlay.prepend(scrim);
    }
    surfaces.push({target,field,trace,echoes,scrim,visibility:overlay || target,
      edges:[makeEdge(field,false),makeEdge(field,true)]});
  }
  function prepare(edge,width,height,dpr) {
    if(edge.width===width && edge.height===height && edge.dpr===dpr)return;
    const {canvas,ctx}=edge;
    edge.width=width;edge.height=height;edge.dpr=dpr;
    canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    if(edge.lower){ctx.translate(0,height);ctx.scale(1,-1);}
    const gradient=ctx.createLinearGradient(0,0,width,0);
    gradient.addColorStop(0,colors[0]);gradient.addColorStop(.52,colors[1]);gradient.addColorStop(1,colors[2]);
    edge.fill=gradient;
    const light=ctx.createLinearGradient(0,0,width,0);
    light.addColorStop(0,'rgba(90,226,213,.12)');
    light.addColorStop(.17,'rgba(158,255,225,.72)');
    light.addColorStop(.47,'rgba(148,244,213,.22)');
    light.addColorStop(.78,'rgba(146,247,237,.70)');
    light.addColorStop(1,'rgba(70,201,195,.08)');
    edge.light=light;
    edge.steps=Math.ceil(width/5);
    edge.dy=new Float32Array(edge.steps+1);
    edge.dx=new Float32Array(edge.steps+1);
    edge.x=new Float32Array(edge.steps+1);
    edge.y=new Float32Array(edge.steps+1);
  }

  function drawEdge(edge,rect,t,dt,physicalPointer) {
    const {ctx,width:w,height:h,steps:n}=edge;
    const py=physicalPointer ? (edge.lower ? rect.bottom-physicalPointer.y : physicalPointer.y-rect.top) : -999;
    const px=physicalPointer ? physicalPointer.x-rect.left : -999;
    const phase=edge.lower ? 2.16 : 0, base=h*.52, amp=h/34;
    const radius=h>22?67:45, magnitude=h*.37;
    const progress=1-Math.exp(-dt*13);
    // A soft wave plus two stepped areas of lost signal makes the silhouette break up.
    const shelfA=w*(.26+.052*Math.sin(t*.41+phase));
    const shelfB=w*(.71+.043*Math.cos(t*.31-phase));
    for(let i=0;i<=n;i++){
      const x=w*i/n;
      const ridgeA=Math.min(1,Math.max(0,(w*.069-Math.abs(x-shelfA))/8));
      const ridgeB=Math.min(1,Math.max(0,(w*.039-Math.abs(x-shelfB))/5));
      const y=base+amp*(1.55*Math.sin(x*.032+t*.85+phase)+1.3*Math.sin(x*.074-t*1.22+phase)
        +ridgeA*(3.5+2*Math.cos(t*1.05+phase))-ridgeB*(4.2+1.8*Math.sin(t*.93)));
      const xDist=x-px,yDist=y-py;
      const dist=Math.hypot(xDist,yDist*1.18);
      const force=Math.max(0,1-dist/radius)**2;
      const sign=yDist>=0?1:-1;
      const pushY=sign*magnitude*force*(.55+.45*Math.abs(yDist)/Math.max(1,dist));
      const pushX=magnitude*.8*force*xDist/Math.max(5,dist);
      edge.dy[i]+=(pushY-edge.dy[i])*progress;
      edge.dx[i]+=(pushX-edge.dx[i])*progress;
      edge.x[i]=x+(i>0&&i<n?edge.dx[i]:0);
      edge.y[i]=Math.max(2,Math.min(h-1,y+edge.dy[i]));
    }
    ctx.clearRect(0,0,w,h);
    ctx.beginPath();ctx.moveTo(0,h+.5);
    for(let i=0;i<=n;i++)ctx.lineTo(edge.x[i],edge.y[i]);
    ctx.lineTo(w,h+.5);ctx.closePath();ctx.fillStyle=edge.fill;ctx.fill();
    ctx.beginPath();ctx.moveTo(edge.x[0],edge.y[0]);
    for(let i=1;i<=n;i++)ctx.lineTo(edge.x[i],edge.y[i]);
    ctx.strokeStyle='rgba(91,242,211,.08)';ctx.lineWidth=4*amp;ctx.stroke();
    ctx.strokeStyle=edge.light;ctx.lineWidth=1.25*amp;ctx.stroke();
    // Echoes separate from the edge and follow its local displacement.
    const count=w>290?7:3;
    for(let j=0;j<count;j++){
      const center=(j+.51+.14*Math.sin(t*.52+j*2+phase))/count;
      const half=.035+.017*Math.sin(j*3+phase);
      const l=Math.max(0,Math.floor(n*(center-half))),r=Math.min(n,Math.ceil(n*(center+half)));
      const lift=amp*(8.7+2.8*Math.sin(t*.92+j*1.8+phase));
      const flick=.67+.22*Math.sin(t*1.37+j*2.2+phase);
      const thick=amp*(1.9+(j%3)*1.75);
      const skew=amp*(3+2*Math.sin(t*.73+j));
      const yLeft=Math.max(1,edge.y[l]-lift),yRight=Math.max(1,edge.y[r]-lift);
      ctx.beginPath();ctx.moveTo(edge.x[l]+skew,yLeft);
      ctx.lineTo(edge.x[r],yRight);
      ctx.lineTo(edge.x[r]-skew*1.25,yRight+thick);
      ctx.lineTo(edge.x[l],yLeft+thick*.72);
      ctx.closePath();ctx.fillStyle='rgba(75,216,197,'+(flick*.32)+')';ctx.fill();
      ctx.beginPath();ctx.moveTo(edge.x[l],yLeft+thick*.72);ctx.lineTo(edge.x[l]+skew,yLeft);
      ctx.lineTo(edge.x[l]+(edge.x[r]-edge.x[l])*.69,yLeft+(yRight-yLeft)*.69);
      ctx.lineWidth=1;
      const copper=(j===(edge.lower ? 1 : count-2));
      ctx.strokeStyle=copper?'rgba(221,186,131,'+(flick*.87)+')':'rgba(171,255,229,'+(flick*.80)+')';
      ctx.stroke();
      if(j%2===0){
        ctx.fillStyle='rgba(94,231,226,'+(flick*.48)+')';
        ctx.fillRect(edge.x[r]+5,yRight+thick+1,amp*8,Math.max(.8,amp*.7));
      }
    }
  }

  const animated=()=>!document.body.classList.contains('reduced-effects')&&!lowMotion.matches;
  // A flash of phosphor grows into the projection. The return signal contracts
  // along a different path. The dialog box itself never changes layout.
  const byHost = new Map(surfaces.map(surface => [surface.visibility, surface]));
  const clearGlass = 'inset(-36px -8px -36px -8px)';
  const complete = Promise.resolve(true);

  function project(host, show, side = 0, immediate = false) {
    const surface = byHost.get(host);
    if (!surface) { host.hidden = !show; return complete; }
    const entering = surface.state === 'enter';
    const exiting = surface.state === 'exit';
    if (show && (entering || surface.state === 'open')) return surface.done;
    if (!show && (host.hidden || (exiting && !immediate))) return exiting ? surface.done : complete;

    const target = surface.target;
    const tooltip = host.id === 'tooltip';
    const modal = host !== target;
    const partial = entering || exiting;
    const current = partial ? getComputedStyle(target) : null;
    const startOpacity = partial ? current.opacity : (show ? '0' : '1');
    const startClip = partial && current.clipPath !== 'none' ? current.clipPath : clearGlass;
    for (const previous of surface.runs || []) previous.cancel();
    const runs = surface.runs = [];
    surface.state = host.dataset.projection = show ? 'enter' : 'exit';
    const ticket = surface.ticket = (surface.ticket || 0) + 1;
    host.hidden = false;
    if (modal) host.inert = !show;

    const leader = tooltip ? document.getElementById('tip-leader') : null;
    if (leader && show) leader.style.visibility = 'visible';
    function finish() {
      if (ticket !== surface.ticket) return false;
      host.hidden = !show;
      surface.state = host.dataset.projection = show ? 'open' : 'closed';
      if (leader && !show) leader.style.visibility = 'hidden';
      for (const animation of runs) animation.cancel();
      runs.length = 0;
      return true;
    }
    if (immediate || !animated() || document.hidden || !target.animate ||
        (tooltip && !show && entering && Number(startOpacity)<.025)) {
      finish();
      return surface.done = complete;
    }

    const duration = tooltip ? (show ? 163 : 85) : show ? (modal ? 440 : 230) : (modal ? 270 : 155);
    const delay = show && tooltip && !partial ? 58 : 0;
    // Negative insets protect the free-floating filaments outside the card.
    const source = side > 0 ? 'inset(48.6% 80% 50.3% 1%)' :
      side < 0 ? 'inset(48.6% 1% 50.3% 80%)' : 'inset(49.3% 51% 50.1% 31%)';
    const band = 'inset(48.7% 1% 49.9% 2%)';
    const frames = show ? [
      {clipPath:partial ? startClip : source, opacity:startOpacity, offset:0},
      {clipPath:partial ? startClip : band, opacity:.95, offset:.23},
      {clipPath:'inset(26% -3px 33% -3px)',opacity:.81,offset:.44},
      {clipPath:'inset(3% -5px 1% -5px)',opacity:.98,offset:.73},
      {clipPath:clearGlass,opacity:1,offset:1}
    ] : [
      {clipPath:startClip,opacity:startOpacity,offset:0},
      {clipPath:'inset(2% -4px 6% -4px)',opacity:.83,offset:.28},
      {clipPath:'inset(39% 0% 49% 1%)',opacity:.61,offset:.65},
      {clipPath:'inset(48% 24% 51% 9%)',opacity:.74,offset:.78},
      {clipPath:'inset(49% 65% 51% 33%)',opacity:0,offset:1}
    ];
    // Leaving a half-built readout must never brighten it again.
    if(tooltip && !show)for(const frame of frames)frame.opacity=Math.min(frame.opacity,Number(startOpacity));
    const main = target.animate(frames,{duration,delay,easing:'cubic-bezier(.32,.04,.28,.98)',fill:'both'});
    runs.push(main);
    const traceFrames = show ? [
      {transform:'translateY(0)',opacity:0},
      {transform:'translateY(0)',opacity:.85,offset:.22},
      {transform:'translateY(13%)',opacity:.28,offset:.52},
      {transform:'translateY(45%)',opacity:0}
    ] : [
      {transform:'translateY(-42%)',opacity:0},
      {transform:'translateY(-9%)',opacity:.5,offset:.43},
      {transform:'translateY(0)',opacity:.85,offset:.78},
      {transform:'translateY(0)',opacity:0}
    ];
    runs.push(surface.trace.animate(traceFrames,{duration,delay,fill:'both'}));
    for(const [i,plane] of surface.echoes.entries()){
      const direction=i ? -1 : 1;
      const near='translateX('+direction*3+'px)';
      const far='translateX('+direction*(modal ? 28 : 15)+'px)';
      const fragments=show ? [
        {transform:far,opacity:0},{transform:far,opacity:.8,offset:.32},
        {transform:near,opacity:.6,offset:.56},{transform:'none',opacity:0}
      ] : [
        {transform:'none',opacity:0},{transform:near,opacity:.75,offset:.32},
        {transform:far,opacity:.9,offset:.6},{transform:far,opacity:0}
      ];
      runs.push(plane.animate(fragments,{duration,delay,fill:'both'}));
    }
    if (modal) {
      runs.push(surface.scrim.animate(show ? [{opacity:0},{opacity:1}] : [{opacity:1},{opacity:0}],
        {duration:show ? 220 : duration,easing:'ease-out',fill:'both'}));
    }
    if (leader) {
      runs.push(leader.querySelector('path').animate(
        show ? [{strokeDashoffset:1},{strokeDashoffset:0}] : [{strokeDashoffset:0},{strokeDashoffset:1}],
        {duration:show ? 120 : duration,delay,fill:'both'}));
      runs.push(leader.querySelector('circle').animate(
        show ? [{opacity:0},{opacity:1}] : [{opacity:1},{opacity:0}],
        {duration:show ? 90 : duration,delay,fill:'both'}));
    }
    return surface.done = main.finished.then(finish, () => false);
  }
  window.roomProjection = {
    show: (host,side) => project(host,true,side),
    hide: (host,immediate=false) => project(host,false,0,immediate)
  };

  function paint(now) {
    frame=0;
    if(!active.length||document.hidden)return;
    const moving=animated();
    if(now-lastPaint>=40 || !lastPaint || !moving){
      const dt=lastPaint?Math.min(.13,(now-lastPaint)/1000):.08;
      lastPaint=now;
      for(const surface of active){
        for(const edge of surface.edges){
          if(edge.ctx===undefined)edge.ctx=edge.canvas.getContext('2d');
          if(!edge.ctx)continue;
          const rect=edge.canvas.getBoundingClientRect();
          const w=edge.canvas.clientWidth, h=edge.canvas.clientHeight;
          if(!w || !h)continue;
          prepare(edge,w,h,Math.min(devicePixelRatio || 1,1.5));
          if(!moving){edge.dx.fill(0);edge.dy.fill(0);}
          drawEdge(edge,rect,moving?now*.001:0,dt,moving?pointer:null);
        }
      }
    }
    if(moving)frame=requestAnimationFrame(paint);
  }
  function sync() {
    if (document.hidden || !animated()) {
      for (const surface of surfaces)
        for (const motion of surface.runs || []) motion.finish();
    }
    // Touch guides can be suppressed by a parent, a breakpoint or training.
    // Check on visibility/size changes, not for each frame of the animation.
    active=document.hidden?[]:surfaces.filter(({visibility,field})=>
      !visibility.hidden && field.getClientRects().length && getComputedStyle(field).visibility==='visible');
    if(frame)cancelAnimationFrame(frame);
    frame=0;lastPaint=0;
    if(active.length)frame=requestAnimationFrame(paint);
  }
  function move(e){pointer=e.pointerType==='touch'?null:{x:e.clientX,y:e.clientY};}
  window.addEventListener('pointermove',move,{passive:true,capture:true});
  window.addEventListener('pointerdown',move,{passive:true,capture:true});
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer=null;},{passive:true});
  window.addEventListener('blur',()=>{pointer=null;});
  document.addEventListener('visibilitychange',sync);
  lowMotion.addEventListener('change',sync);
  const observer=new MutationObserver(sync);
  // Position changes belong to the scene; visibility changes alone start the animation clock.
  for(const {visibility} of surfaces)observer.observe(visibility,{attributes:true,attributeFilter:['hidden']});
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  // Docking changes guide visibility without resizing the CRT. In low-power
  // mode the effects class stays the same, so repaint once on return.
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-docked']});
  const sizeObserver=new ResizeObserver(sync);
  for(const {field} of surfaces)sizeObserver.observe(field);
  sync();
})();

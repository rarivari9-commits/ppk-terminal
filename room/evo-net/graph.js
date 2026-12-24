// Orthographic field map. Generate the stationary contours only on resize.
(() => {
  'use strict';
  const field=document.querySelector('#nodes'), bg=document.querySelector('#terrain'), lines=document.querySelector('#threads');
  const points=[...field.querySelectorAll('.node')].map((node,i)=>({node,i,x:0,y:0,vx:0,vy:0}));
  const pairs=[[0,1],[1,2],[2,0],[3,4]];
  let w=0,h=0,grab=null,dragged=null,running=false,raf=0,prev=0,ctx,quiet=false,energy=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  function fit(canvas,width,height){
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    const c=canvas.getContext('2d');c.scale(dpr,dpr);return c;
  }
  function map(){
    if(!bg.clientWidth || !bg.clientHeight)return;
    const W=bg.clientWidth,H=bg.clientHeight,c=fit(bg,W,H);
    const S=Math.min(90,Math.max(46,Math.round(W/20))), cx=W*.5,cy=H*.5;
    c.lineWidth=.8;
    for(let i=cx%S;i<W;i+=S)for(let j=cy%S;j<H;j+=S){
      c.fillStyle='#57bbf128';c.fillRect(i-2.5,j,6,1);c.fillRect(i,j-2.5,1,6);
    }
    const step=Math.max(4,Math.round(W/330)),X=Math.ceil(W/step)+1,Y=Math.ceil(H/step)+1;
    const z=new Float32Array(X*Y);
    // Contours fade towards the center of the phosphor screen, leaving the graph clear.
    for(let j=0;j<Y;j++)for(let i=0;i<X;i++){
      const a=i*step/W,b=j*step/H,x=a*Math.min(8,6*W/H),y=b*6;
      const ridge=1.65*Math.cos(x*1.35+.65*Math.sin(1.7*y))+.74*Math.sin(y*1.9-x*.65)
        +.28*Math.cos(4*x-2*y)+.19*Math.sin(3*y+3*x+.67*Math.sin(5*x))+.065*Math.sin(9*x+7*y)+.033*Math.sin(23*x-10*y)+.018*Math.cos(25*x+17*y);
      z[i+j*X]=ridge+6*Math.hypot((a-.5)*1.5,b-.48);
    }
    for(let k=4;k<50;k++){
      const level=k*.18;
      c.beginPath();
      for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
        const p=i+j*X,a=z[p],b=z[p+1],d=z[p+X],e=z[p+X+1];
        const A=a>level,B=b>level,D=d>level,E=e>level;
        if(A===B&&B===D&&D===E)continue;
        let pen=false;
        function edge(x,y){if(pen)c.lineTo(x*step,y*step);else c.moveTo(x*step,y*step);pen=!pen;}
        if(A!==B)edge(i+(level-a)/(b-a),j);
        if(B!==E)edge(i+1,j+(level-b)/(e-b));
        if(D!==E)edge(i+(level-d)/(e-d),j+1);
        if(A!==D)edge(i,j+(level-a)/(d-a));
      }
      c.strokeStyle=k%5?'#56baff25':'#64caff49';c.stroke();
    }
  }
  function bound(p){
    const xpad=p.xpad;
    p.x=clamp(p.x,xpad,w-xpad);p.y=clamp(p.y,p.yMin,h-p.yPad);
  }
  function resize(reset=false){
    if(!field.clientWidth||!field.clientHeight)return;
    const nextW=field.clientWidth,nextH=field.clientHeight;
    const mobile=nextW/nextH<1.06;
    const turn=reset===true||(w/h<1.06)!==mobile;
    const targets=mobile?[[.5,.20],[.71,.42],[.22,.42],[.25,.73],[.74,.73]]:[[.303,.29],[.48,.63],[.142,.63],[.747,.29],[.82,.63]];
    for(const p of points){
      p.x=w&&!turn?p.x*nextW/w:nextW*targets[p.i][0];
      p.y=h&&!turn?p.y*nextH/h:nextH*targets[p.i][1];
      p.homeX=w&&!turn?p.homeX*nextW/w:nextW*targets[p.i][0];
      p.homeY=h&&!turn?p.homeY*nextH/h:nextH*targets[p.i][1];
      if(turn){p.vx=p.vy=0;}
      p.label=p.node.querySelector('strong');
      p.xpad=Math.min(nextW*.47,p.label.offsetWidth*.5+6);
      p.radius=p.node.offsetHeight*.51;
      p.nameH=p.label.offsetHeight;
      p.yMin=p.radius+(p.i===0?p.nameH:0);
      p.yPad=p.radius+(p.i===0?0:p.nameH);
    }
    w=nextW;h=nextH;ctx=fit(lines,w,h);
    for(const p of points)bound(p);
    draw(performance.now());
  }
  function step(dt){
    const dx=new Float32Array(points.length),dy=new Float32Array(points.length);
    for(const [i,j] of pairs){
      const p=points[i],q=points[j];
      const x=q.x-p.x,y=q.y-p.y,d=Math.max(.001,Math.hypot(x,y));
      const length=Math.hypot(p.homeX-q.homeX,p.homeY-q.homeY);
      const f=(d-length)*16/d;
      dx[i]+=x*f;dy[i]+=y*f;dx[j]-=x*f;dy[j]-=y*f;
    }
    energy=0;
    for(const p of points){
      if(grab?.p===p)continue;
      const anchor=grab?1.4:3.8;
      p.vx=(p.vx+dt*(dx[p.i]+(p.homeX-p.x)*anchor))*Math.exp(-5.3*dt);
      p.vy=(p.vy+dt*(dy[p.i]+(p.homeY-p.y)*anchor))*Math.exp(-5.3*dt);
      p.x+=dt*p.vx;p.y+=dt*p.vy;bound(p);
      energy+=Math.abs(p.vx)+Math.abs(p.vy);
    }
  }
  function draw(t){
    if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    for(const p of points)p.node.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%)';
    for(const [i,j] of pairs){
      const p=points[i],q=points[j],x=q.x-p.x,y=q.y-p.y;
      const active=grab&&(grab.p===p||grab.p===q);
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
      const warm=i>=3;
      ctx.lineWidth=active?1.8:1;ctx.strokeStyle=warm?(active?'#ffe5bc':'#f9be70bc'):(active?'#a1edff':'#6dcaffaa');ctx.stroke();
      if(quiet)continue;
      const u=(t/4100+i*.26)%1;
      const length=Math.min(u,.14),a=p.x+x*u,b=p.y+y*u;
      const g=ctx.createLinearGradient(a-x*length,b-y*length,a,b);
      g.addColorStop(0,warm?'#ffcd7200':'#63dcff00');g.addColorStop(1,warm?'#ffebc4':'#b1ebff');
      ctx.beginPath();ctx.moveTo(a-x*length,b-y*length);ctx.lineTo(a,b);ctx.strokeStyle=g;ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=warm?'#ffebc4':'#c2fbff';ctx.fillRect(a-1.6,b-1.6,3.2,3.2);
    }
    // Leave a clear band where a moving link passes behind a label.
    for(const p of points)ctx.clearRect(p.x-p.xpad,p.y+(p.i?p.radius:-p.radius-p.nameH),p.xpad*2,p.nameH);
  }
  function tick(t){
    raf=0;if(!running||document.hidden)return;
    if(t-prev>=(grab||energy>.3?8:32)){
      const dt=Math.min(.05,(t-prev)/1000);
      if(grab||energy>.3)step(dt);
      draw(t);prev=t;
    }
    if(!quiet||grab||energy>.3)raf=requestAnimationFrame(tick);
  }
  function wake(){if(!raf&&running)raf=requestAnimationFrame(tick);}
  for(const p of points){
    const btn=p.node;
    btn.addEventListener('pointerdown',e=>{
      if(grab||e.button!==0)return;
      dragged=null;
      grab={p,id:e.pointerId,x:e.clientX,y:e.clientY,sx:p.x,sy:p.y};
      btn.setPointerCapture(e.pointerId);p.vx=p.vy=0;wake();
    });
    btn.addEventListener('pointermove',e=>{
      if(grab?.id!==e.pointerId||grab.p!==p)return;
      const x=e.clientX-grab.x,y=e.clientY-grab.y;
      if(!dragged&&Math.hypot(x,y)<6)return;
      dragged=p;btn.classList.add('pulled');p.x=grab.sx+x;p.y=grab.sy+y;bound(p);energy=4;
    });
    const drop=e=>{
      if(grab?.id!==e.pointerId)return;
      if(dragged){
        // Keep a relocated constellation, with a little rebound and safe label spacing.
        if(points.every((n,i)=>points.slice(i+1).every(q=>Math.abs(n.y-q.y)>n.radius+q.radius+Math.max(n.nameH,q.nameH)||Math.abs(n.x-q.x)>n.xpad+q.xpad))){
          for(const n of points){
            n.homeX=n.x*.83+n.homeX*.17;n.homeY=n.y*.83+n.homeY*.17;
          }
        }
        energy=10;
      }
      if(dragged)window.dispatchEvent(new Event('evo:layout'));
      grab=null;btn.classList.remove('pulled');wake();
    };
    for(const event of ['pointerup','lostpointercapture','pointercancel'])btn.addEventListener(event,drop);
    btn.addEventListener('click',e=>{
      if(dragged===p&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
      dragged=null;
    },true);
  }
  document.getElementById('realign').onclick=()=>{
    resize(true);wake();window.dispatchEvent(new Event('evo:layout'));
  };
  new ResizeObserver(resize).observe(field);
  new ResizeObserver(map).observe(bg);
  document.fonts.ready.then(resize);
  document.addEventListener('visibilitychange',wake);
  window.PPKGraph={resize,positions:()=>points.map(p=>[p.x/w,p.y/h]),play(on,reduced){
    running=on;quiet=reduced;
    if(on){resize();wake();}
    else{cancelAnimationFrame(raf);raf=0;grab=null;points.forEach(p=>p.node.classList.remove('pulled'));}
  }};
})();

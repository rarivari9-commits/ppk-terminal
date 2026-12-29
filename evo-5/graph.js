// A saved anchor belongs to the player. Drift and the pointer field affect
// only its screen projection, never the positions written back to storage.
(() => {
  'use strict';
  const field=document.getElementById('nodes'), lines=document.getElementById('threads');
  const points=[...field.querySelectorAll('.node')].map((node,i)=>({node,i,x:0,y:0,label:node.querySelector('strong')}));
  const pairs=[[0,1],[1,2],[2,0],[3,4],[4,6],[6,5],[5,3]];
  const wide=[[.258,.205],[.111,.641],[.395,.708],[.602,.268],[.854,.187],[.646,.702],[.887,.617]];
  const narrow=[[.5,.077],[.245,.304],[.755,.304],[.245,.558],[.755,.558],[.245,.805],[.755,.805]];
  const glyphs=[
    [0x078,0x0cc,0x0cc,0x0cc,0x078,0x000,0x0fc,0x186,0x102,0x102],
    [0x000,0x1ce,0x252,0x252,0x1ce,0x000,0x1ce,0x252,0x252,0x000],
    [0x000,0x3ff,0x201,0x3ff,0x102,0x13a,0x102,0x102,0x1fe,0x000],
    [0x008,0x004,0x3fe,0x004,0x008,0x040,0x080,0x1ff,0x080,0x040],
    [0x0f0,0x1fe,0x102,0x102,0x10a,0x152,0x122,0x102,0x1fe,0x000],
    [0x000,0x0fc,0x102,0x102,0x3ff,0x201,0x2cd,0x201,0x3ff,0x186],
    [0x000,0x000,0x204,0x3ff,0x3fe,0x148,0x178,0x180,0x300,0x000]
  ];
  let flying=false;
  let w=0,h=0,mode='',grab,dragged,running=false,raf=0,prev=-100,ctx,quiet=false,layout,pointer=null;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,Math.max(min,max)));
  const key=()=>'ppk.evo.positions.v2.'+mode;
  function fitPoint(p){
    p.x=clamp(p.x,p.radius,w-p.radius);
    p.y=clamp(p.y,p.radius,h-p.radius-p.nameH-8);
    const shift=clamp(p.x,p.xpad,w-p.xpad)-p.x;
    if(shift!==p.offset){p.label.style.setProperty('--shift',shift+'px');p.offset=shift;}
    p.node.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%)';
  }
  function pin(p){
    fitPoint(p);
    p.baseX=p.x;p.baseY=p.y;
  }
  function save(){
    layout=points.map(p=>[p.baseX/w,p.baseY/h]);
    try{localStorage.setItem(key(),JSON.stringify(layout));}catch{}
    window.dispatchEvent(new Event('evo:layout'));
  }
  function resize(reset=false,inFlight=false){
    if(flying&&!inFlight)return;
    if(!field.clientWidth||!field.clientHeight)return;
    w=field.clientWidth;h=field.clientHeight;
    const portrait=w/h<1.04||w<480, next=portrait?'vertical':'horizontal';
    if(reset===true||mode!==next){
      mode=next;layout=portrait?narrow:wide;
      if(reset!==true)try{
        const list=JSON.parse(localStorage.getItem(key()));
        if(Array.isArray(list)&&[5,points.length].includes(list.length)&&list.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isFinite(n)&&n>=0&&n<=1))){
          // Keep the five old anchors, choosing clear spaces for both new nodes.
          for(let i=list.length;i<points.length;i++){
            const choices=portrait?[[.24,.55],[.76,.55],[.24,.25],[.76,.25],[.24,.86],[.76,.86]]:
              [[.62,.27],[.88,.27],[.62,.69],[.88,.69],[.74,.47],[.53,.39],[.93,.44]];
            const free=([x,y])=>list.every(([a,b])=>Math.abs(a-x)*w>Math.min(w*.42,195)||Math.abs(b-y)*h>points[0].node.offsetWidth+48);
            const pos=[layout[i],...choices].find(free);
            if(!pos)break;
            list.push(pos);
          }
          if(list.length===points.length)layout=list;
        }
      }catch{}
    }
    const scale=Math.min(1.5,devicePixelRatio||1);
    lines.width=Math.round(w*scale);lines.height=Math.round(h*scale);
    ctx=lines.getContext('2d');ctx.scale(scale,scale);
    for(const p of points){
      p.radius=p.node.offsetWidth/2+3;
      p.xpad=p.label.offsetWidth/2+2;p.nameH=p.label.offsetHeight;
      p.x=layout[p.i][0]*w;p.y=layout[p.i][1]*h;
      pin(p);
    }
    draw(performance.now());
  }
  function draw(t){
    if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    for(const [i,j] of pairs){
      const p=points[i],q=points[j],x=q.x-p.x,y=q.y-p.y;
      const active=grab&&(grab.p===p||grab.p===q),warm=i>=3;
      const ink=warm?'#ffbf68':'#70caff';
      ctx.lineWidth=window.evoProjecting?3.5:active?2:1;
      ctx.strokeStyle=ink+(active?'ff':'a4');
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
      const length=Math.hypot(x,y);
      const n=window.evoProjecting?0:Math.floor(length/9);
      ctx.fillStyle=ink;
      for(let j=1;j<n;j++)ctx.fillRect(p.x+x*j/n-1,p.y+y*j/n-1,2,2);
      if(quiet||length<1)continue;
      const u=(t/4150+i*.26)%1;
      const d=Math.min(u,86/length),a=p.x+x*u,b=p.y+y*u;
      const g=ctx.createLinearGradient(a-x*d,b-y*d,a,b);
      g.addColorStop(0,ink+'00');g.addColorStop(1,warm?'#ffebc4':'#c3f5ff');
      ctx.beginPath();ctx.moveTo(a-x*d,b-y*d);ctx.lineTo(a,b);ctx.strokeStyle=g;ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=warm?'#ffebc4':'#c2fbff';ctx.fillRect(a-2,b-2,4,4);
    }
    for(const p of points){
      const s=p.flightScale??1;
      ctx.clearRect(p.x+(p.offset-p.xpad)*s,p.y+p.radius*s,p.xpad*2*s,(p.nameH+4)*s);
    }
  }
  function drift(t){
    const ease=1-Math.exp(-Math.min(t-prev,80)/230);
    const amplitude=Math.min(11,Math.min(w,h)*.016);
    for(const p of points){
      if(grab?.p===p)continue;
      const phase=t*.00058+p.i*3.71;
      let dx=amplitude*(Math.sin(phase)+.28*Math.cos(phase*1.72));
      let dy=amplitude*(Math.cos(phase*.82)+.23*Math.sin(phase*2.15));
      if(pointer&&!grab){
        const x=pointer.x-p.baseX,y=pointer.y-p.baseY;
        const radius=Math.min(206,Math.max(112,p.radius*3.8));
        const influence=Math.max(0,1-(x*x+y*y)/(radius*radius))**2;
        dx=dx*(1-influence)+x*influence*.57;
        dy=dy*(1-influence)+y*influence*.57;
      }
      p.x+=(p.baseX+dx-p.x)*ease;
      p.y+=(p.baseY+dy-p.y)*ease;
      fitPoint(p);
    }
  }
  field.addEventListener('pointermove',e=>{
    if(!running||quiet||grab||e.pointerType!=='mouse'||e.buttons)return;
    const rect=field.getBoundingClientRect();
    pointer={x:e.clientX-rect.left,y:e.clientY-rect.top};
  },{passive:true});
  for(const name of ['pointerleave','pointercancel'])field.addEventListener(name,()=>pointer=null);
  window.addEventListener('blur',()=>pointer=null);
  function tick(t){
    raf=0;if(!running||document.hidden)return;
    if(grab||quiet||t-prev>=(window.evoProjecting?48:32)){
      if(!quiet)drift(t);
      draw(t);prev=t;
    }
    if(!quiet||grab)wake();
  }
  function wake(){if(!raf&&running&&!flying)raf=requestAnimationFrame(tick);}
  for(const p of points){
    const btn=p.node,icon=document.createElement('canvas');
    icon.width=icon.height=40;icon.setAttribute('aria-hidden','true');
    const ink=icon.getContext('2d');ink.fillStyle=p.i<3?'#cff5ff':'#ffe6b5';
    glyphs[p.i].forEach((row,y)=>{for(let x=0;x<10;x++)if(row&(512>>x))ink.fillRect(x*4,y*4,3.55,3.55);});
    btn.querySelector('.core').append(icon);
    btn.setAttribute('aria-description','Shift и стрелки перемещают узел. Shift и Home возвращают исходную схему.');
    btn.setAttribute('aria-keyshortcuts','Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+Home');
    btn.addEventListener('pointerdown',e=>{
      if(grab||e.button!==0||!e.isPrimary)return;
      dragged=null;pointer=null;
      grab={p,id:e.pointerId,x:e.clientX,y:e.clientY,sx:p.x,sy:p.y};
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove',e=>{
      if(grab?.id!==e.pointerId||grab.p!==p)return;
      const x=e.clientX-grab.x,y=e.clientY-grab.y;
      if(!dragged&&Math.hypot(x,y)<5)return;
      dragged=p;btn.classList.add('pulled');p.x=grab.sx+x;p.y=grab.sy+y;fitPoint(p);wake();
    });
    const drop=e=>{
      if(grab?.id!==e.pointerId)return;
      if(dragged){
        // Keep both handles reachable if dropped directly on top of each other.
        const near=points.find(q=>q!==p&&Math.hypot(q.x-p.x,q.y-p.y)<p.radius*.88);
        if(near){
          p.x=near.x+(near.x<w/2?1:-1)*p.radius*1.65;
          fitPoint(p);
        }
        pin(p);save();
      }
      grab=null;btn.classList.remove('pulled');wake();
    };
    for(const type of ['pointerup','lostpointercapture','pointercancel'])btn.addEventListener(type,drop);
    btn.addEventListener('click',e=>{
      if(dragged===p&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
      dragged=null;
    },true);
    btn.addEventListener('keydown',e=>{
      if(e.key==='Home'&&e.shiftKey){
        e.preventDefault();pointer=null;resize(true);save();wake();return;
      }
      const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!dir||!e.shiftKey)return;
      e.preventDefault();pointer=null;p.x=p.baseX+dir[0]*12;p.y=p.baseY+dir[1]*12;pin(p);save();wake();
    });
  }
  new ResizeObserver(()=>resize()).observe(field);
  document.fonts.ready.then(()=>resize());
  document.addEventListener('visibilitychange',wake);
  // Only public symbols and saved anchors cross into the room renderer.
  function projection(){
    if(!w||!h)return null;
    return {wide:mode==='horizontal',edges:pairs,nodes:points.map(p=>({
      x:p.baseX/w,y:p.baseY/h,label:p.label.textContent,bits:glyphs[p.i],warm:p.node.classList.contains('station')
    }))};
  }
  // The actual buttons fly between the lens and their responsive layout.
  // Never write intermediate positions to the user's saved arrangement.
  function beginFlight(opening){
    const drift=points.map(p=>opening?[0,0]:[p.x-p.baseX,p.y-p.baseY]);
    flying=true;pointer=null;
    grab?.p.node.classList.remove('pulled');grab=null;
    cancelAnimationFrame(raf);raf=0;
    resize(false,true);
    let bounds=field.getBoundingClientRect();
    let width=innerWidth,height=innerHeight;
    const mix=(a,b,u)=>a+(b-a)*u;
    return {
      move(pins,box,u,weight){
        if(!pins||!weight)return;
        if(innerWidth!==width||innerHeight!==height){
          resize(false,true);bounds=field.getBoundingClientRect();width=innerWidth;height=innerHeight;
        }
        const unit=Math.min(box.width/960,box.height/520);
        for(const p of points){
          const q=pins[p.i],delta=drift[p.i];
          const fromX=box.x+q.x*box.width/960-bounds.x;
          const fromY=box.y+q.y*box.height/520-bounds.y;
          // The nearest hubs lift free first. The curve vanishes at both
          // ends, so reversing at a given fraction gives the same geometry.
          const k=u+Math.min(.22,Math.max(-.22,q.z/530))*u*(1-u);
          const arc=u*(1-u)*Math.min(68,h*.11);
          p.x=mix(fromX,p.baseX+delta[0],k);
          p.y=mix(fromY,p.baseY+delta[1],k)-arc*(.55+.45*Math.sin(p.i*2));
          const projected=q.d*unit/((p.radius-3)*1.76);
          // Ease out of the optical zoom before it overshoots the hit area.
          const size=projected<.8?projected:1.04-.24*Math.exp((.8-projected)/.24);
          const scale=p.flightScale=mix(size,1,u);
          p.node.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%) scale('+scale+')';
        }
        draw(performance.now());
      },
      finish(){
        flying=false;prev=performance.now();
        for(const p of points){p.flightScale=null;fitPoint(p);}
        wake();
      }
    };
  }
  window.PPKGraph={resize,projection,beginFlight,positions:()=>points.map(p=>[p.baseX/(w||1),p.baseY/(h||1)]),play(on,reduced){
    running=on;quiet=reduced;pointer=null;
    if(on){resize();wake();}
    else{cancelAnimationFrame(raf);raf=0;grab=null;points.forEach(p=>p.node.classList.remove('pulled'));}
  }};
})();

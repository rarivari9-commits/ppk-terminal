// Fixed coordinates per orientation. A drag moves exactly one node.
(() => {
  'use strict';
  const field=document.getElementById('nodes'), lines=document.getElementById('threads');
  const points=[...field.querySelectorAll('.node')].map((node,i)=>({node,i,x:0,y:0,label:node.querySelector('strong')}));
  const pairs=[[0,1],[1,2],[2,0],[3,4]];
  const wide=[[.31,.20],[.145,.65],[.483,.65],[.743,.26],[.84,.685]];
  const narrow=[[.5,.098],[.247,.405],[.763,.405],[.245,.762],[.755,.762]];
  const glyphs=[
    [0x078,0x0cc,0x0cc,0x0cc,0x078,0x000,0x0fc,0x186,0x102,0x102],
    [0x000,0x1ce,0x252,0x252,0x1ce,0x000,0x1ce,0x252,0x252,0x000],
    [0x000,0x3ff,0x201,0x3ff,0x102,0x13a,0x102,0x102,0x1fe,0x000],
    [0x008,0x004,0x3fe,0x004,0x008,0x040,0x080,0x1ff,0x080,0x040],
    [0x0f0,0x1fe,0x102,0x102,0x10a,0x152,0x122,0x102,0x1fe,0x000]
  ];
  let w=0,h=0,mode='',grab,dragged,running=false,raf=0,prev=-100,ctx,quiet=false,layout;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,Math.max(min,max)));
  const key=()=>'ppk.evo.positions.v2.'+mode;
  function fitPoint(p){
    p.x=clamp(p.x,p.radius,w-p.radius);
    p.y=clamp(p.y,p.radius,h-p.radius-p.nameH-8);
    const shift=clamp(p.x,p.xpad,w-p.xpad)-p.x;
    p.label.style.setProperty('--shift',shift+'px');p.offset=shift;
    p.node.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%)';
  }
  function save(){
    layout=points.map(p=>[p.x/w,p.y/h]);
    try{localStorage.setItem(key(),JSON.stringify(layout));}catch{}
    window.dispatchEvent(new Event('evo:layout'));
  }
  function resize(reset=false){
    if(!field.clientWidth||!field.clientHeight)return;
    w=field.clientWidth;h=field.clientHeight;
    const portrait=w/h<1.04||w<480, next=portrait?'vertical':'horizontal';
    if(reset===true||mode!==next){
      mode=next;layout=portrait?narrow:wide;
      if(reset!==true)try{
        const list=JSON.parse(localStorage.getItem(key()));
        if(Array.isArray(list)&&list.length===points.length&&list.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isFinite(n)&&n>=0&&n<=1)))layout=list;
      }catch{}
    }
    const scale=Math.min(1.5,devicePixelRatio||1);
    lines.width=Math.round(w*scale);lines.height=Math.round(h*scale);
    ctx=lines.getContext('2d');ctx.scale(scale,scale);
    for(const p of points){
      p.radius=p.node.offsetWidth/2+3;
      p.xpad=p.label.offsetWidth/2+2;p.nameH=p.label.offsetHeight;
      p.x=layout[p.i][0]*w;p.y=layout[p.i][1]*h;
      fitPoint(p);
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
      ctx.lineWidth=active?2:1;
      ctx.strokeStyle=ink+(active?'ff':'a4');
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
      const length=Math.hypot(x,y);
      const n=Math.floor(length/9);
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
    for(const p of points)ctx.clearRect(p.x+p.offset-p.xpad,p.y+p.radius,p.xpad*2,p.nameH+4);
  }
  function tick(t){
    raf=0;if(!running||document.hidden)return;
    if(grab||quiet||t-prev>=36){draw(t);prev=t;}
    if(!quiet||grab)wake();
  }
  function wake(){if(!raf&&running)raf=requestAnimationFrame(tick);}
  for(const p of points){
    const btn=p.node,icon=document.createElement('canvas');
    icon.width=icon.height=40;icon.setAttribute('aria-hidden','true');
    const ink=icon.getContext('2d');ink.fillStyle=p.i<3?'#cff5ff':'#ffe6b5';
    glyphs[p.i].forEach((row,y)=>{for(let x=0;x<10;x++)if(row&(512>>x))ink.fillRect(x*4,y*4,3.55,3.55);});
    btn.querySelector('.core').append(icon);
    btn.title='Открыть нажатием · Перетащить или Shift + стрелки';
    btn.addEventListener('pointerdown',e=>{
      if(grab||e.button!==0||!e.isPrimary)return;
      dragged=null;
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
        save();
      }
      grab=null;btn.classList.remove('pulled');wake();
    };
    for(const type of ['pointerup','lostpointercapture','pointercancel'])btn.addEventListener(type,drop);
    btn.addEventListener('click',e=>{
      if(dragged===p&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
      dragged=null;
    },true);
    btn.addEventListener('keydown',e=>{
      const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!dir||!e.shiftKey)return;
      e.preventDefault();p.x+=dir[0]*12;p.y+=dir[1]*12;fitPoint(p);save();wake();
    });
  }
  document.getElementById('realign').onclick=()=>{resize(true);save();wake();};
  new ResizeObserver(()=>resize()).observe(field);
  document.fonts.ready.then(()=>resize());
  document.addEventListener('visibilitychange',wake);
  window.PPKGraph={resize,positions:()=>points.map(p=>[p.x/(w||1),p.y/(h||1)]),play(on,reduced){
    running=on;quiet=reduced;
    if(on){resize();wake();}
    else{cancelAnimationFrame(raf);raf=0;grab=null;points.forEach(p=>p.node.classList.remove('pulled'));}
  }};
})();

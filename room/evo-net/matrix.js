// One texel per diode. The phosphor aperture and the fine glass mesh are CSS,
// so a two-megapixel screen needs at most 85k light samples per redraw.
(() => {
  'use strict';
  const display=document.getElementById('terrain'),light=display.getContext('2d',{alpha:false});
  const fault=document.createElement('canvas');
  fault.id='signal-break';fault.hidden=true;fault.setAttribute('aria-hidden','true');(display.parentElement||document.body).append(fault);
  const ctx=fault.getContext('2d',{alpha:false});
  const type=document.createElement('canvas'),copy=document.createElement('canvas');
  type.id='signal-type';type.hidden=true;type.setAttribute('aria-hidden','true');document.body.append(type);
  const trace=type.getContext('2d'),ink=copy.getContext('2d',{willReadFrequently:true});
  let w,h,tw,th,levels,frame,dots,rows,cols,grain,raf=0,broken=0,last=-100,quiet=false,hidden=false,inside=false;
  const {sin,cos,min,max,ceil,abs}=Math;
  const colors=new Uint8ClampedArray(256*4);
  for(let i=0;i<256;i++){
    const a=i/255;
    colors.set([2+53*a+175*a**3,5+135*a+106*a*a,15+293*a-53*a*a,255],i*4);
  }
  const palette=new Uint32Array(colors.buffer);
  const warm=new Uint8ClampedArray(256*4);
  for(let i=0;i<256;i++)warm.set([2+i*1.3,5+i*.86,12+i*.49,255],i*4);
  const copper=new Uint32Array(warm.buffer);
  function fit(){
    stopBreak();
    const width=innerWidth,height=innerHeight;
    const step=max(width<570?3:5,ceil(Math.sqrt(width*height/85000)));
    w=ceil(width/step);h=ceil(height/step);
    const scale=min(1,Math.sqrt(1050000/(width*height)));
    tw=type.width=copy.width=ceil(width*scale);
    th=type.height=copy.height=ceil(height*scale);
    levels=new Uint8Array(w*h);
    display.width=fault.width=w;display.height=fault.height=h;
    document.documentElement.style.setProperty('--pitch',step+'px');
    document.documentElement.style.setProperty('--magnify',step);
    frame=light.createImageData(w,h);dots=new Uint32Array(frame.data.buffer);
    grain=Uint8Array.from({length:w*h},()=>Math.random()*255);
    rows=new Float32Array(h);cols=new Float32Array(w);
    paint(performance.now());
  }
  // Nodes share the same animation clock. Pausing, changing pages and returning
  // from a background tab never fast-forward the image under the transition.
  let phase=0,stamp=0;
  function paint(time){
    if(stamp&&!hidden&&!quiet&&!document.hidden)phase+=min(120,max(0,time-stamp))*(inside?.24:1);
    stamp=time;
    const t=phase*.00044;
    for(let i=0;i<w;i++)cols[i]=sin(i/w*10-t*.66);
    for(let j=0;j<h;j++)rows[j]=cos(j/h*8+t*.8);
    for(let j=0,k=0;j<h;j++){
      const v=j/h,bend=rows[j],tide=.118*sin(v*5.8+t*.44)+.054*sin(v*14.1-t*.58);
      const veil=.67+.33*sin(v*6.28-t*.42);
      for(let i=0;i<w;i++,k++){
        const u=i/w,x=u-.5,side=abs(x)*2;
        // Two travelling ripples fold back over the shoulders of the screen.
        const arc=v-.64-.14*cols[i]+.063*bend;
        const s=arc+.22*side*side+.105*cos(u*8.6+v*5.5+t*.53)+.057*sin(u*15+t*.61+bend*1.35);
        const r=side-.84+tide+.115*cols[i]+.04*sin(v*19+t+u*5);
        const b=1/(1+s*s*135),a=1/(1+r*r*110);
        const lobe=sin(64*s+r*10-t*1.42),facet=cos(r*72+14*s+t*.92);
        const spike=(.5+.5*lobe)**2,crest=(.5+.5*facet)**2;
        const shine=(.016+.074*side+.075*b+.85*b*spike*(.24+.85*side*side)
          +a*(.09+.8*crest)*veil+.09*a*b)*(1.08+grain[k]*.0017);
        levels[k]=min(255,shine*255|0);dots[k]=palette[levels[k]];
      }
    }
    light.putImageData(frame,0,0);
  }
  function loop(now){
    raf=0;if(quiet||hidden||document.hidden)return;
    if(!broken&&now-last>=(inside?84:w*h>65000?49:39)){paint(now);last=now;}
    raf=requestAnimationFrame(loop);
  }
  function wake(){if(!raf&&!quiet&&!hidden&&!document.hidden)raf=requestAnimationFrame(loop);}
  function stopBreak(){
    if(broken)stamp=0;
    cancelAnimationFrame(broken);broken=0;
    if(!type.hidden){
      trace.clearRect(0,0,tw,th);
      ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,tw,th);
    }
    document.body.style.setProperty('--dom-opacity','1');
    fault.hidden=type.hidden=true;
  }
  function state(home,paused,reduced){
    if(hidden!==paused||quiet!==reduced)stamp=0;
    hidden=paused;quiet=reduced;inside=!home;
    if(hidden||quiet)stopBreak();
    wake();
  }
  // Render the live type on a finer grid than the terrain. The browser
  // determines the visible line breaks, including wrapped names and bios.
  // Never read user input, arbitrary images, video or the browser framebuffer.
  function sample(){
    const c=ink,scale=tw/innerWidth;
    c.setTransform(tw/innerWidth,0,0,th/innerHeight,0,0);
    c.clearRect(0,0,innerWidth,innerHeight);
    const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight};
    const cuts=new Map();
    function clipFor(el){
      if(!el||el===document.body)return viewport;
      if(cuts.has(el))return cuts.get(el);
      let cut=clipFor(el.parentElement);
      const style=getComputedStyle(el);
      if(style.overflowX!=='visible'||style.overflowY!=='visible'){
        const r=el.getBoundingClientRect();
        cut={left:max(cut.left,r.left),top:max(cut.top,r.top),
          right:min(cut.right,r.right),bottom:min(cut.bottom,r.bottom)};
      }
      cuts.set(el,cut);return cut;
    }
    const visible=(r,b=viewport)=>r.width&&r.height&&r.bottom>b.top&&r.top<b.bottom&&r.right>b.left&&r.left<b.right;
    for(const n of document.querySelectorAll('#threads,.holo-edge')){
      const r=n.getBoundingClientRect();
      if(visible(r)&&n.width&&n.height)c.drawImage(n,r.left,r.top,r.width,r.height);
    }
    for(const n of document.querySelectorAll('.core')){
      const r=n.getBoundingClientRect();if(!visible(r))continue;
      const x=r.left+r.width/2,y=r.top+r.height/2;
      c.strokeStyle=getComputedStyle(n).color;
      c.fillStyle='#061320';c.lineWidth=2;
      c.beginPath();c.arc(x,y,r.width/2,0,Math.PI*2);c.fill();c.stroke();
      c.setLineDash([1.5,3]);c.beginPath();c.arc(x,y,r.width*.565,0,Math.PI*2);c.stroke();c.setLineDash([]);
      const icon=n.querySelector('canvas'),box=icon.getBoundingClientRect();
      c.drawImage(icon,box.left,box.top,box.width,box.height);
    }
    if(typeof Path2D==='function'){
      // Includes the EVO-5 wordmark, carrier trace and the return key.
      for(const path of document.querySelectorAll('svg :is(path,rect,ellipse,circle,text)')){
        if(path.closest('[hidden],[inert],defs'))continue;
        const svg=path.ownerSVGElement;
        if(!svg||!visible(svg.getBoundingClientRect()))continue;
        const m=path.getScreenCTM();if(!m)continue;
        const cut=clipFor(svg.parentElement),style=getComputedStyle(path);
        if(!visible(svg.getBoundingClientRect(),cut)||style.visibility==='hidden')continue;
        const value=k=>Number(path.getAttribute(k));
        c.save();c.beginPath();c.rect(cut.left,cut.top,cut.right-cut.left,cut.bottom-cut.top);c.clip();
        c.transform(m.a,m.b,m.c,m.d,m.e,m.f);
        c.globalAlpha=Number(style.opacity);
        if(path.localName==='text'){
          c.textAlign=style.textAnchor==='middle'?'center':'left';c.textBaseline='alphabetic';
          c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
          c.fillStyle=style.fill;c.fillText(path.textContent,value('x'),value('y'));
        }else{
          const shape=new Path2D(path.getAttribute('d')||'');
          if(path.localName==='circle')shape.arc(value('cx'),value('cy'),value('r'),0,Math.PI*2);
          if(path.localName==='ellipse')shape.ellipse(value('cx'),value('cy'),value('rx'),value('ry'),0,0,Math.PI*2);
          if(path.localName==='rect')shape.rect(value('x'),value('y'),value('width'),value('height'));
          if(style.fill!=='none'){c.fillStyle=style.fill;c.fill(shape,style.fillRule);}
          if(style.stroke!=='none'){c.strokeStyle=style.stroke;c.lineWidth=parseFloat(style.strokeWidth);c.stroke(shape);}
        }
        c.restore();
      }
    }
    for(const n of document.querySelectorAll('#telemetry i,.section-head,.stock-row summary,.control,.paper input,.paper select,#hub,kbd')){
      const r=n.getBoundingClientRect();if(!visible(r)||!visible(r,clipFor(n.parentElement)))continue;
      const style=getComputedStyle(n);
      if(n.matches('#telemetry i')){
        c.fillStyle=style.color;c.fillRect(r.left,r.top,r.width,r.height);continue;
      }
      c.lineWidth=1.5;c.strokeStyle='#7ed7ff72';
      if(n.matches('.section-head,summary')){
        c.beginPath();c.moveTo(r.left,r.bottom);c.lineTo(r.right,r.bottom);c.stroke();
      }else{
        c.strokeRect(r.left,r.top,r.width,r.height);
        const text=n.matches('select')?n.selectedOptions[0]?.textContent:n.placeholder;
        if(text&&!n.matches('[type=password]')){
          c.fillStyle='#9dc4d8';c.font=style.fontSize+' '+style.fontFamily;
          c.textBaseline='middle';c.fillText(text,r.left+10,r.top+r.height*.5,r.width-20);
        }
      }
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),range=document.createRange?.();
    let n;
    while((n=walker.nextNode())){
      const el=n.parentElement,text=n.textContent;
      if(!el||!text.trim()||el.closest('[hidden],style,script,input,textarea,option,select,[inert],svg'))continue;
      const bounds=el.getBoundingClientRect();
      if(!visible(bounds))continue;
      const clip=clipFor(el);
      if(!visible(bounds,clip))continue;
      const style=getComputedStyle(el);
      if(style.visibility!=='visible'||style.opacity==='0')continue;
      range.selectNodeContents(n);
      const rects=Array.from(range.getClientRects());
      if(!rects.length)continue;
      c.save();
      c.beginPath();c.rect(clip.left,clip.top,clip.right-clip.left,clip.bottom-clip.top);c.clip();
      c.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      c.textBaseline='middle';c.fillStyle=style.color;
      if('letterSpacing' in c)c.letterSpacing=style.letterSpacing==='normal'?'0px':style.letterSpacing;
      // Find line ends by searching only the visible text runs, not every glyph.
      function endOfLine(i){
        if(i<0)return 0;
        if(i===rects.length-1)return text.length;
        let lo=0,hi=text.length;
        while(hi-lo>1){
          const mid=(lo+hi)>>1;
          range.setEnd(n,mid);
          if(range.getClientRects().length<=i+1)lo=mid;else hi=mid;
        }
        return lo;
      }
      let start=0,previous=-1;
      for(let i=0;i<rects.length;i++){
        const r=rects[i];if(!visible(r,clip))continue;
        if(i!==previous+1)start=endOfLine(i-1);
        const end=endOfLine(i);
        const line=text.slice(start,end).trim();
        if(line){
          const value=style.textTransform==='uppercase'?line.toLocaleUpperCase('ru'):line;
          c.fillText(value,r.left,r.top+r.height*.52,r.width+1/scale);
        }
        start=end;previous=i;
      }
      c.restore();
    }
    return new Uint32Array(c.getImageData(0,0,tw,th).data.buffer);
  }

  // Distances are measured from the selected lens, never the canvas centre.
  // Only lit pixels move. Empty space costs one clear operation per frame.
  function fragments(raw,ox,oy,far){
    let count=0;
    for(let i=0;i<raw.length;i++)if(raw[i]>>>24>12)count++;
    const index=new Uint32Array(count),radius=new Float32Array(count),seed=new Uint8Array(count);
    for(let k=0,i=0;k<raw.length;k++){
      if(raw[k]>>>24<=12)continue;
      const x=k%tw-ox,y=Math.floor(k/tw)-oy;
      index[i]=k;radius[i]=Math.sqrt(x*x+y*y)/far;
      seed[i++]=grain[(k*37+Math.floor(k/tw)*19)%grain.length];
    }
    return {raw,index,radius,seed};
  }
  let lens={x:.5,y:.5,warm:false};
  function change(commit,source,back=false,enter=false){
    stopBreak();
    if(quiet||hidden||document.hidden||!frame){commit();return;}
    if(enter)lens={x:.5,y:.5,warm:false};
    if(source){
      const r=source.getBoundingClientRect();
      lens={x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight,warm:source.classList.contains('station')};
    }
    const oldInside=inside;
    let old;
    try{if(!enter)old=sample();}catch{commit();return;}
    commit();
    if(quiet||hidden)return;
    const W=w,H=h,ox=tw*lens.x,oy=th*lens.y;
    const far=Math.hypot(max(ox,tw-ox),max(oy,th-oy));
    const buffer=ctx.createImageData(w,h),pixels=new Uint32Array(buffer.data.buffer);
    const typeBuffer=trace.createImageData(tw,th),blips=new Uint32Array(typeBuffer.data.buffer);
    const first=old?fragments(old,ox,oy,far):null;
    fault.style.pointerEvents=type.style.pointerEvents=enter?'none':'auto';
    const cx=w*lens.x,cy=h*lens.y,reach=Math.hypot(max(cx,w-cx),max(cy,h-cy));
    const distance=new Float32Array(w*h),burst=new Float32Array(w*h);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){
      const u=x-cx,v=y-cy;
      distance[k]=Math.sqrt(u*u+v*v)/reach;
      burst[k]=.26+grain[k]/330;
    }
    const amber=lens.warm;
    const start=performance.now()-(enter?243:0);
    let second,lastTransfer=-100;
    function project(group,t,incoming){
      const {raw,index,radius,seed}=group;
      const collapse=back!==incoming;
      for(let i=0;i<index.length;i++){
        const k=index[i],q=seed[i];
        const delay=(back?1-radius[i]:radius[i])*.235+q*.00017;
        const a=incoming?(.596+delay-t)*3.38:(t-.036-delay)*3.37;
        if(a>=1)continue;
        if(a<=0){blips[k]=raw[k];continue;}
        const spread=a*a,mag=collapse?1-spread*.96:1+spread*(.91+q*.004);
        const x=k%tw-ox,y=Math.floor(k/tw)-oy;
        const push=spread*(1-spread)*tw*.003;
        const tx=Math.round(ox+x*mag+((q&15)-7)*push);
        const ty=Math.round(oy+y*mag+((q>>4)-5)*push+spread*(1-spread)*th*.095);
        if(tx<0||tx>=tw||ty<0||ty>=th)continue;
        const rgb=raw[k],alpha=(rgb>>>24)*(1-spread);
        const color=(rgb&0xffffff)|(alpha<<24);
        const j=ty*tw+tx;
        blips[j]=color;
        if(a>.16&&q>156&&tx+1<tw&&ty+1<th)blips[j+1]=blips[j+tw]=color;
      }
    }
    const sweep=t=>{
      const p=min(1,(t-start)/860);
      if(p>=1||w!==W||h!==H||hidden||quiet){stopBreak();return;}
      if(t-lastTransfer<15.5){broken=requestAnimationFrame(sweep);return;}
      lastTransfer=t;
      if(p>=.27&&!second){
        // Incoming content may have been populated by the archive request.
        try{second=fragments(sample(),ox,oy,far);}catch{stopBreak();return;}
      }
      const wave=enter?(p-.28)*1.76:back?(1-p)*2.12-1.09:p*2.12;
      const glow=min(1,p*9,(1-p)*8);
      const zoom=sin(p*Math.PI)**2;
      for(let y=0,k=0;y<h;y++){
        const slip=sin(y*.19+p*11);
        const tear=slip>.86?sin(p*16)*w*.028*zoom:0;
        for(let x=0;x<w;x++,k++){
          const d=distance[k],a=wave-d;
          const ring=glow/(1+a*a*3500);
          const f=min(1,max(0,(p-.23-d*.2)*4.5));
          const strength=(oldInside?.23:1)*(1-f)+(inside?.23:1)*f;
          const stretch=1-.74*zoom*burst[k];
          const sx=Math.round(cx+(x-cx)*stretch+tear);
          const sy=Math.round(cy+(y-cy)*stretch-zoom*burst[k]*h*.14);
          const k2=sx<0||sx>=w||sy<0||sy>=h?k:sy*w+sx;
          const level=levels[k2]*(1-.46*zoom);
          const flux=ring*(58+grain[k]*.86);
          const spark=grain[k]>249&&abs(a)<.09&&p>.02?152:0;
          const brightness=min(255,(level+flux+spark)|0);
          // Dim in RGB space, exactly like #terrain composited on the glass.
          const rgb=amber&&flux+spark>17?copper[brightness]:palette[brightness];
          const mix=min(1,strength+(flux+spark)/70);
          pixels[k]=mix>=1?rgb:0xff000000|(1+((rgb&255)-1)*mix)|
            ((4+(((rgb>>8)&255)-4)*mix)<<8)|((14+(((rgb>>16)&255)-14)*mix)<<16);
        }
      }
      ctx.putImageData(buffer,0,0);
      blips.fill(0);
      if(first&&p<.62)project(first,p,false);
      if(second&&p>.299)project(second,p,true);
      trace.putImageData(typeBuffer,0,0);
      const fade=min(1,(1-p)*8);
      fault.style.opacity=type.style.opacity=String(fade);
      document.body.style.setProperty('--dom-opacity',String(1-fade));
      fault.hidden=type.hidden=false;
      broken=requestAnimationFrame(sweep);
    };
    sweep(start);
  }
  fit();window.addEventListener('resize',fit);
  document.addEventListener('visibilitychange',()=>{stamp=0;if(document.hidden)stopBreak();else wake();});
  window.PPKMatrix={
    state,change,
    get moving(){return Boolean(broken);},
    connect(){if(!broken)change(()=>{},null,false,true);}
  };
})();

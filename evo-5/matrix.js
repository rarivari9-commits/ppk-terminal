// One texel per diode. The phosphor aperture and the fine glass mesh are CSS,
// so a two-megapixel screen needs at most 85k light samples per redraw.
(() => {
  'use strict';
  const display=document.getElementById('terrain'),light=display.getContext('2d',{alpha:false});
  const type=document.createElement('canvas'),copy=document.createElement('canvas');
  type.id='signal-type';type.hidden=true;type.setAttribute('aria-hidden','true');document.body.append(type);
  const trace=type.getContext('2d'),ink=copy.getContext('2d',{willReadFrequently:true});
  const layers=document.querySelectorAll('body>:is(.rail,main,.sight)');
  function reveal(amount){
    // Animate only these composited layers, not a custom property inherited
    // by every field, list row and SVG in the current page.
    for(const layer of layers)layer.style.opacity=amount===1?'':String(amount);
  }
  let w,h,tw,th,frame,dots,rows,cols,grain,raf=0,broken=0,last=-100,quiet=false,hidden=false,inside=false;
  const {sin,cos,min,max,ceil,abs}=Math;
  // Both ends of a transition use the same moving field. Interpolate its
  // light table, including the unlit glass and dimming behind each page.
  const surfaces=new Map();
  function surface(key){
    if(surfaces.has(key))return surfaces.get(key);
    const table=new Uint8ClampedArray(1024);
    for(let i=0;i<256;i++){
      const a=i/255,r=2+53*a+175*a**3,g=5+135*a+106*a*a,b=15+293*a-53*a*a;
      let rgb=[r,g,b],base=[1,4,13];
      if(key==='amber'){rgb=[b,.76*g+.14*b,.48*r+.12*g];base=[13,8,2];}
      if(key==='Человек'){rgb=[r*.68+g*.24,b,g*.92];base=[1,12,8];}
      if(key==='Айсум'){rgb=[r*.84,g*.36+b*.63,b];base=[1,9,14];}
      if(key==='Искусственный'){rgb=[g*.9,g*.95,g];base=[8,9,10];}
      if(key!=='network')for(let c=0;c<3;c++)rgb[c]=.72*base[c]+.28*rgb[c];
      table.set([...rgb,255],4*i);
    }
    surfaces.set(key,table);return table;
  }
  const colors=surface('network').slice(),palette=new Uint32Array(colors.buffer);
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  let skin='network',from=colors.slice(),startBlend=-1000,speed=1,startSpeed=1;
  function tint(time){
    const target=!inside?'network':document.body.classList.contains('amber-node')?'amber':document.body.dataset.species||'blue';
    if(target!==skin){
      skin=target;from.set(colors);startBlend=time;startSpeed=speed;
    }
    const p=quiet?1:smooth((time-startBlend)/780),dest=surface(target);
    speed=startSpeed+((inside?.40:1)-startSpeed)*p;
    if(p===1)colors.set(dest);
    else for(let i=0;i<1024;i++)colors[i]=from[i]+(dest[i]-from[i])*p;
  }
  // The lens and transitions run synchronously. Ordinary frames use the
  // same kernel in a worker, with the original sampling grid and palette.
  function field(w,h,t,palette,grain,dots,rows,cols){
    const {sin,cos,min,abs}=Math;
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
        dots[k]=palette[min(255,shine*255|0)];
      }
    }
  }
  function background(){
    let grain,rows,cols;
    self.onmessage=({data})=>{
      const {w,h,t,palette,generation}=data;
      if(data.grain){
        grain=data.grain;rows=new Float32Array(h);cols=new Float32Array(w);
      }
      const buffer=data.buffer||new ArrayBuffer(4*w*h);
      field(w,h,t,palette,grain,new Uint32Array(buffer),rows,cols);
      self.postMessage({buffer,generation},[buffer]);
    };
  }
  let worker=null,busy=false,disabled=false,spare=null,sendGrain=true,generation=0;
  function fallback(){
    worker?.terminate();worker=null;disabled=true;busy=false;spare=null;
  }
  function dispatch(t){
    if(disabled||hidden||quiet||broken||document.hidden)return false;
    try{
      if(!worker){
        const code=new Blob([field.toString(),'\n(',background.toString(),')()'],{type:'text/javascript'});
        const url=URL.createObjectURL(code);
        try{worker=new Worker(url,{name:'EVO-5'})}finally{URL.revokeObjectURL(url)}
        worker.onerror=worker.onmessageerror=fallback;
        worker.onmessage=({data})=>{
          busy=false;
          if(data.buffer.byteLength!==4*w*h)return;
          spare=data.buffer;
          if(data.generation!==generation||hidden||quiet||broken||document.hidden)return;
          light.putImageData(new ImageData(new Uint8ClampedArray(spare),w,h),0,0);
        };
      }
      // Never queue a second frame. A resize, projection or transition
      // invalidates old results, even if the new canvas has the same size.
      worker.postMessage({w,h,t,palette,generation,grain:sendGrain?grain:null,buffer:spare},spare?[spare]:[]);
      busy=true;sendGrain=false;spare=null;
      return true;
    }catch{fallback();return false;}
  }
  function fit(){
    generation++;spare=null;sendGrain=true;
    stopBreak();
    const width=innerWidth,height=innerHeight;
    const step=max(width<570?3:5,ceil(Math.sqrt(width*height/85000)));
    w=ceil(width/step);h=ceil(height/step);
    const scale=min(1,Math.sqrt(770000/(width*height)));
    tw=type.width=copy.width=ceil(width*scale);
    th=type.height=copy.height=ceil(height*scale);
    display.width=w;display.height=h;
    document.documentElement.style.setProperty('--pitch',step+'px');
    document.documentElement.style.setProperty('--magnify',step);
    frame=light.createImageData(w,h);dots=new Uint32Array(frame.data.buffer);
    grain=new Uint8Array(w*h);
    for(let k=0;k<grain.length;k++)grain[k]=Math.random()*255;
    rows=new Float32Array(h);cols=new Float32Array(w);
    paint(performance.now());
  }
  // Nodes share the same animation clock. Pausing, changing pages and returning
  // from a background tab never fast-forward the image under the transition.
  let phase=0,stamp=0;
  function paint(time,ripple,asyncPaint=false){
    tint(time);
    if(stamp&&!hidden&&!quiet&&!document.hidden)phase+=min(120,max(0,time-stamp))*speed;
    stamp=last=time;
    const t=phase*.00044;
    // A broad low-frequency caustic survives minification. Don't put the
    // full-size LED interference field through a second sampling grid.
    if(window.evoProjecting&&!ripple){
      for(let i=0;i<w;i++)cols[i]=.11*sin(i/w*6.6-t)+.068*cos(i/w*11.3+t*.69);
      for(let j=0,k=0;j<h;j++){
        const v=j/h,drift=.08*sin(t*.71+v*5.7);
        for(let i=0;i<w;i++,k++){
          const side=abs(i/w-.5)*2,s=v-.65+cols[i]+.23*side*side;
          const crest=1/(1+s*s*150),rim=side-.92+drift+cols[i]*.32;
          dots[k]=palette[(9+16*side+23*crest+44/(1+rim*rim*93)+14/(1+rim*rim*1080))|0];
        }
      }
      light.putImageData(frame,0,0);return;
    }
    if(asyncPaint&&dispatch(t))return;
    field(w,h,t,palette,grain,dots,rows,cols);
    if(ripple)ripple();
    light.putImageData(frame,0,0);
  }
  function loop(now){
    raf=0;if(quiet||hidden||document.hidden)return;
    if(!broken&&!busy&&now-last>=(window.evoProjecting?80:inside?32:w*h>65000?29:15))paint(now,null,true);
    raf=requestAnimationFrame(loop);
  }
  function wake(){if(!raf&&!quiet&&!hidden&&!document.hidden)raf=requestAnimationFrame(loop);}
  function stopBreak(){
    generation++;
    cancelAnimationFrame(broken);broken=0;
    if(!type.hidden){
      trace.clearRect(0,0,tw,th);
      ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,tw,th);
    }
    reveal(1);
    type.hidden=true;
  }
  function state(home,paused,reduced){
    if(hidden!==paused||quiet!==reduced||inside===home){stamp=0;generation++;}
    hidden=paused;quiet=reduced;inside=!home;
    if(hidden||quiet)stopBreak();
    if(quiet&&!hidden)requestAnimationFrame(()=>{if(quiet&&!hidden)paint(performance.now());});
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
    for(const n of document.querySelectorAll('#threads,.holo-edge,.bay-icon canvas,.goods-row canvas')){
      const r=n.getBoundingClientRect();
      if(!visible(r)||!n.width||!n.height)continue;
      const cut=clipFor(n.parentElement);
      if(!visible(r,cut))continue;
      c.save();c.beginPath();c.rect(cut.left,cut.top,cut.right-cut.left,cut.bottom-cut.top);c.clip();
      c.drawImage(n,r.left,r.top,r.width,r.height);c.restore();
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
    for(const n of document.querySelectorAll('#telemetry i,.section-head,.goods-row,.goods-tools input,.trade-index select,.control,.paper input,.paper select,#hub,kbd')){
      const r=n.getBoundingClientRect();if(!visible(r)||!visible(r,clipFor(n.parentElement)))continue;
      const style=getComputedStyle(n);
      if(n.matches('#telemetry i')){
        c.fillStyle=style.color;c.fillRect(r.left,r.top,r.width,r.height);continue;
      }
      c.lineWidth=1.5;c.strokeStyle=style.borderBottomColor;
      if(n.matches('.section-head,.goods-row')){
        c.beginPath();c.moveTo(r.left,r.bottom);c.lineTo(r.right,r.bottom);c.stroke();
      }else{
        c.strokeRect(r.left,r.top,r.width,r.height);
        const text=n.matches('select')?n.selectedOptions[0]?.textContent:n.placeholder;
        if(text&&!n.matches('[type=password]')){
          c.fillStyle=style.color;c.font=style.fontSize+' '+style.fontFamily;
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
    const departing=skin;
    let old;
    try{if(!enter)old=sample();}catch{commit();return;}
    commit();
    if(quiet||hidden)return;
    const W=w,H=h,ox=tw*lens.x,oy=th*lens.y;
    const far=Math.hypot(max(ox,tw-ox),max(oy,th-oy));
    const typeBuffer=trace.createImageData(tw,th),blips=new Uint32Array(typeBuffer.data.buffer);
    const first=old?fragments(old,ox,oy,far):null;
    type.style.pointerEvents=enter?'none':'auto';
    const cx=w*lens.x,cy=h*lens.y,reach=Math.hypot(max(cx,w-cx),max(cy,h-cy));
    const distance=new Float32Array(w*h);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){
      const u=x-cx,v=y-cy;
      distance[k]=Math.sqrt(u*u+v*v)/reach;
    }
    // A band of lit pixels travels over the live glass, never replacing it.
    const accents={'Человек':[139,232,173],'Айсум':[90,235,248],'Искусственный':[208,212,218]};
    const [red,green,blue]=lens.warm?[255,192,103]:accents[back?departing:document.body.dataset.species]||[129,214,255];
    function illuminate(p){
      const wave=back?1.06-p*1.22:p*1.22-.04;
      const glow=smooth(p*8)*smooth((1-p)*6);
      for(let k=0;k<distance.length;k++){
        const d=abs(wave-distance[k]);
        if(d>.14)continue;
        const dust=grain[k]/255;
        const energy=glow*(.21+.78*dust**6)*smooth(1-d/.14)/(1+1600*d*d);
        const j=k*4;
        colorsAt[j]+=red*energy;
        colorsAt[j+1]+=green*energy;
        colorsAt[j+2]+=blue*energy;
      }
    }
    const colorsAt=frame.data;
    const start=performance.now()-(enter?243:0);
    let second;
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
    const sweep=()=>{
      // The first browser frame can be timestamped before the click that
      // queued it. Use the same monotonic clock for the field and the lens.
      const t=performance.now();
      const p=max(0,min(1,(t-start)/910));
      if(w!==W||h!==H||hidden||quiet){stopBreak();return;}
      if(p>=1){paint(t);stopBreak();return;}
      paint(t,()=>illuminate(p));
      if(p>=.27&&!second){
        // Incoming content may have been populated by the archive request.
        try{second=fragments(sample(),ox,oy,far);}catch{stopBreak();return;}
      }
      blips.fill(0);
      if(first&&p<.62)project(first,p,false);
      if(second&&p>.299)project(second,p,true);
      trace.putImageData(typeBuffer,0,0);
      const fade=1-smooth((p-.56)/.38);
      type.style.opacity=String(fade);
      reveal(1-fade);
      broken=requestAnimationFrame(sweep);
    };
    // Keep the outgoing text in place until the first live frame. Avoid
    // computing the entire field twice before the browser can present it.
    trace.clearRect(0,0,tw,th);
    if(old)trace.drawImage(copy,0,0);
    type.hidden=false;type.style.opacity='1';
    reveal(0);
    broken=requestAnimationFrame(sweep);
  }
  fit();window.addEventListener('resize',fit);
  document.addEventListener('visibilitychange',()=>{stamp=0;if(document.hidden)stopBreak();else wake();});
  if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
    if(quiet&&!hidden)paint(performance.now());
  }).observe(document.body,{attributes:true,attributeFilter:['data-species']});
  window.PPKMatrix={
    state,change,
    get moving(){return Boolean(broken);},
    connect(){if(!broken)change(()=>{},null,false,true);}
  };
})();

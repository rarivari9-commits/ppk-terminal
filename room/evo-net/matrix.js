// One texel per diode. The phosphor aperture and the fine glass mesh are CSS,
// so a two-megapixel screen needs at most 85k light samples per redraw.
(() => {
  'use strict';
  const display=document.getElementById('terrain'),light=display.getContext('2d',{alpha:false});
  const fault=document.createElement('canvas');
  fault.id='signal-break';fault.hidden=true;fault.setAttribute('aria-hidden','true');document.body.append(fault);
  const ctx=fault.getContext('2d',{alpha:false});
  let w,h,frame,dots,rows,cols,grain,raf=0,broken=0,last=-100,quiet=false,hidden=false,inside=false;
  const {sin,cos,min,max,ceil,abs}=Math;
  const colors=new Uint8ClampedArray(256*4);
  for(let i=0;i<256;i++){
    const a=i/255;
    colors.set([2+53*a+175*a**3,5+135*a+106*a*a,15+293*a-53*a*a,255],i*4);
  }
  const palette=new Uint32Array(colors.buffer);
  function fit(){
    const width=innerWidth,height=innerHeight;
    const step=max(width<570?3:5,ceil(Math.sqrt(width*height/85000)));
    w=ceil(width/step);h=ceil(height/step);
    display.width=fault.width=w;display.height=fault.height=h;
    document.documentElement.style.setProperty('--pitch',step+'px');
    document.documentElement.style.setProperty('--magnify',step);
    frame=light.createImageData(w,h);dots=new Uint32Array(frame.data.buffer);
    grain=Uint8Array.from({length:w*h},()=>Math.random()*255);
    rows=new Float32Array(h);cols=new Float32Array(w);
    paint(performance.now());
  }
  function paint(time){
    const t=time*.00044;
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
    light.putImageData(frame,0,0);
  }
  function loop(now){
    raf=0;if(quiet||hidden||inside||document.hidden)return;
    if(now-last>=(w*h>65000?49:39)){paint(now);last=now;}
    raf=requestAnimationFrame(loop);
  }
  function wake(){if(!raf&&!quiet&&!hidden&&!inside&&!document.hidden)raf=requestAnimationFrame(loop);}
  function stopBreak(){cancelAnimationFrame(broken);broken=0;fault.hidden=true;}
  function state(home,paused,reduced){
    hidden=paused;quiet=reduced;inside=!home;
    if(hidden||quiet)stopBreak();
    wake();
  }
  // Rasterize only visible labels, link traces and glyphs. Never sample form
  // values, media, private images or a cross-origin canvas.
  function sample(){
    const copy=document.createElement('canvas');copy.width=w;copy.height=h;
    const c=copy.getContext('2d',{willReadFrequently:true});
    c.fillStyle='#020511';c.fillRect(0,0,w,h);
    c.globalAlpha=inside?.23:1;c.drawImage(display,0,0);c.globalAlpha=1;
    c.scale(w/innerWidth,h/innerHeight);
    const visible=r=>r.width&&r.height&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
    for(const n of document.querySelectorAll('#threads,.core canvas')){
      const r=n.getBoundingClientRect();
      if(visible(r))c.drawImage(n,r.left,r.top,r.width,r.height);
    }
    for(const n of document.querySelectorAll('.core')){
      const r=n.getBoundingClientRect();if(!visible(r))continue;
      c.strokeStyle=getComputedStyle(n).color;c.lineWidth=5;
      c.beginPath();c.arc(r.left+r.width/2,r.top+r.height/2,r.width*.52,0,Math.PI*2);c.stroke();
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let count=0,n;
    while((n=walker.nextNode())&&count<165){
      const p=n.parentElement,text=n.textContent.trim();
      if(!text||!p||p.closest('[hidden],style,script,input,textarea,option,select,[inert],svg'))continue;
      const r=p.getBoundingClientRect();if(!visible(r))continue;
      const css=getComputedStyle(p);c.fillStyle=css.color;c.textBaseline='middle';
      c.font='bold '+css.fontSize+' '+css.fontFamily;
      c.fillText(text.slice(0,95),r.left,r.top+r.height*.5,r.width);count++;
    }
    return new Uint32Array(c.getImageData(0,0,w,h).data.buffer);
  }
  function change(commit){
    stopBreak();
    if(quiet||hidden||document.hidden||!frame){commit();return;}
    let old,now;
    try{old=sample();}catch{commit();return;}
    commit();
    try{now=sample();}catch{return;}
    const buffer=ctx.createImageData(w,h),pixels=new Uint32Array(buffer.data.buffer);
    const W=w,H=h,start=performance.now();
    const drift=Float32Array.from({length:w},(_,x)=>.1+.055*sin(x*.21)+.045*sin(x*.068)+grain[x]/1900);
    const sweep=t=>{
      const progress=min(1,(t-start)/680);
      if(progress>=1||w!==W||h!==H||hidden||quiet){stopBreak();return;}
      pixels.fill(palette[0]);
      for(let y=0,k=0;y<h;y++){
        const jump=sin(y*.19+progress*11);
        const tear=jump>.89?Math.floor(sin(progress*16)*w*.036*(1-abs(progress*2-1))):0;
        for(let x=0;x<w;x++,k++){
          const phase=(progress-drift[x]-.1*y/h-.12*grain[k]/255)*1.95;
          const falling=phase<.5;
          const f=falling?max(0,phase):max(0,1-phase);
          const spread=f*f*(.35+grain[k]/275);
          const tx=x+tear+Math.round(spread*((grain[k]%9)-4)*7);
          const ty=y+(falling?1:-1)*Math.round(h*spread*2.7);
          if(tx<0||tx>=w||ty<0||ty>=h)continue;
          const index=ty*w+tx;
          pixels[index]=f>.12&&grain[k]>249?palette[137+grain[k]%99]:(falling?old:now)[k];
        }
      }
      ctx.putImageData(buffer,0,0);
      fault.style.opacity=String(min(1,(1-progress)*5.5));fault.hidden=false;
      broken=requestAnimationFrame(sweep);
    };
    sweep(start);
  }
  fit();window.addEventListener('resize',fit);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBreak();else wake();});
  window.PPKMatrix={state,change};
})();

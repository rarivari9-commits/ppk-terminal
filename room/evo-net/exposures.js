// Timeline effects for the EVO-5 scenario monitor. The plates stay untouched.
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function surface(w,h,name){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;c.className='shot-'+name;
    return c.getContext('2d');
  }

  // Read only a thumbnail of the *settled* cutout. Paint three drifting
  // pixel trails once, with their origins on the actual hair and coat.
  function shadow(img){
    const w=270,h=120,g=surface(w,h,'mask');
    if(!g)return;
    const iw=.28*w,ih=.90*h,scale=3.12;
    g.drawImage(img,.46*w+iw*(.24+.50*(1-scale)),.05*h+ih*(.16+.21*(1-scale)),iw*scale,ih*scale);
    let alpha;
    try{alpha=g.getImageData(0,0,w,h).data;}catch{return;}
    const rand=Math.random;
    for(let n=0;n<3;n++){
      const c=surface(w,h,'echo');
      if(!c)continue;
      for(let y=2;y<h;y++){
        let edge=0;
        while(edge<w&&alpha[(y*w+edge)*4+3]<120)edge++;
        if(edge===w)continue;
        const band=Math.sin(y*.19+n)*.22+.78;
        const reach=(18+rand()*rand()*112)*band;
        for(let i=0;i<reach;){
          const depth=i/reach,run=1+Math.floor(rand()**4*11);
          const light=rand()<.11;
          c.globalAlpha=(.28+.65*rand())*(1-depth*.8);
          c.fillStyle=light?(rand()<.83?'#9ae8ff':'#ff7167'):rand()<.66?'#080f22':'#29344a';
          c.fillRect(edge-i-run+2,y,run,light?1:1+Math.floor(rand()*2));
          i+=run+Math.floor(rand()*depth*14);
        }
      }
      img.before(c.canvas);
    }
  }

  // A torn signal switches source strip by strip. Cache the static colour
  // split and grain; move only scan bands on each interrupted refresh.
  function interference(frame,img){
    const w=1080,h=480,pad=22;
    const output=surface(w+2*pad,h,'fault'),art=surface(w,h,'source');
    if(!output||!art)return;
    const rand=Math.random;
    const width=Math.round(h*img.naturalWidth/img.naturalHeight*1.04),x=w-width-24;
    art.fillStyle='#cecac8';art.fillRect(0,0,w,h);
    // Let the smoke escape across the empty half of the display.
    art.drawImage(img,0,0,22,img.naturalHeight,0,0,x+6,h*1.04);
    art.drawImage(img,x,0,width,h*1.04);
    const shade=art.createLinearGradient(0,0,w,0);
    for(const [at,color] of [[0,'#000814fe'],[.24,'#0e162bdc'],[.46,'#07102468'],[.74,'#0c183220'],[1,'#0b142d64']])shade.addColorStop(at,color);
    art.fillStyle=shade;art.fillRect(0,0,w,h);
    for(let i=0;i<16500;i++){
      art.fillStyle=rand()<.5?'#000b2633':'#d7f0ff1a';
      art.fillRect(rand()*w,rand()*h,rand()*2+1,1);
    }
    const split=surface(w,h,'rgb');
    if(!split)return;
    split.drawImage(art.canvas,0,0);
    try{
      const px=art.getImageData(0,0,w,h),src=px.data.slice();
      for(let y=0;y<h;y++){
        const d=(y%41<5?12:3)*4;
        for(let p=y*w*4+d;p<(y+1)*w*4-d;p+=4){
          px.data[p]=src[p+d];px.data[p+2]=src[p-d+2];
        }
      }
      split.putImageData(px,0,0);
    }catch{/* Same colour plane still works if browser blocks pixel reads. */}
    const fault=output.canvas;
    const stripes=Array.from({length:48},()=>rand());
    let last=0,start=0;
    function draw(ms){
      if(!frame.isConnected)return;
      const calm=reduce.matches;
      const time=calm?5000:ms-start;
      const progress=Math.min(1,time/1410);
      const shock=!calm&&(progress<1||time%3910<235||time%6330<114);
      const stutter=shock?1:.13;
      output.clearRect(0,0,fault.width,h);
      const dx=shock?Math.trunc(rand()*17)-8:0;
      for(let y=0;y<h;){
        const row=Math.floor(y/10),len=Math.min(h-y,10-y%10);
        if(stripes[row]<=progress){
          const tear=!calm&&rand()<.13*stutter;
          const slip=tear?Math.round(rand()*96-48):dx;
          const source=tear||(!calm&&rand()<.16*stutter)?split.canvas:art.canvas;
          output.drawImage(source,0,y,w,len,pad+slip,y,w,len);
        }
        y+=len;
      }
      if(!calm){
        // A held frame slips one copy of the face out of registration.
        // It lasts a fraction of a second, without a full-frame flash.
        if(shock&&time>940){
          const drift=Math.floor(time/135)%2===0?78:35;
          output.globalAlpha=.44;
          output.drawImage(split.canvas,390,0,610,231,pad+390-drift,0,610,231);
          output.globalAlpha=1;
          output.drawImage(split.canvas,0,66,w,8,pad-19,61,w,13);
          output.drawImage(split.canvas,0,124,w,4,pad+17,126,w,5);
        }
        for(let n=0;n<(shock?26:5);n++){
          const y=Math.trunc(rand()*(h-17)),size=rand()<.82?1+Math.floor(rand()*4):13;
          const lineWidth=rand()<.13?w:Math.floor(10+rand()**3*530);
          const left=Math.floor(rand()*(w-lineWidth)),shift=Math.trunc((rand()-.5)*190*stutter);
          output.drawImage(split.canvas,left,y,lineWidth,size,pad+left+shift,y,lineWidth,size);
          if(n%4===0){
            output.fillStyle=rand()<.5?'#35d9ff87':'#ff2b3969';
            output.fillRect(pad+left+shift,y,lineWidth,1);
          }
        }
      }
      if(progress>=1)frame.classList.add('interference');
      if(calm)return;
      last=ms;
      // No perpetual 60 Hz render loop, even when the chapter is hidden.
      setTimeout(()=>{if(frame.isConnected)requestAnimationFrame(tick);},shock?67:205);
    }
    function tick(ms){
      if(!frame.isConnected)return;
      if(!start)start=ms;
      if(last&&ms-last>900)start+=ms-last;
      if(frame.getClientRects().length&&document.visibilityState!=='hidden')draw(ms);
      else setTimeout(()=>{if(frame.isConnected)requestAnimationFrame(tick);},500);
    }
    frame.append(fault);
    if(reduce.matches)requestAnimationFrame(tick);
    else setTimeout(()=>{if(frame.isConnected)requestAnimationFrame(tick);},1910);
  }
  window.PPKExposures={shadow,interference};
})();

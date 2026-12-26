// «Неприкрытая жестокость». A keyed portrait, moving vapour and a damaged
// video feed. Nothing outside the projection surface participates in layout.
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => n * n * (3 - 2 * n);
  const ramp = (a,b,n) => ease(clamp((n-a)/(b-a)));
  const sq = n => n*n;
  const pulse = n => n < 0 || n >= 1 ? 0 : ramp(0,.1,n)*sq(1-n);
  function surface(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas.getContext('2d');
  }

  // Neutral-paper key in coordinates of the supplied 736 x 554 plate.
  // The old plume runs through the hair. Rebuild that contour on its own
  // layer, keeping the open blue mouth and the vermilion rim of the hands.
  function portrait(img) {
    const w=736,h=554, g=surface(w,h);
    if(!g)return null;
    g.drawImage(img,0,0,w,h);
    try {
      const px=g.getImageData(0,0,w,h), d=px.data;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=4*(y*w+x);
        const r=d[i], green=d[i+1], b=d[i+2];
        const diff=Math.max(203-r,201-green,199-b);
        const a=ramp(8,145,diff);
        d[i+3]=255*a;
        if(!a)continue;
        d[i]=Math.max(3,203+(r-203)/a)*.74;
        d[i+1]=Math.max(9,201+(green-201)/a)*.81;
        d[i+2]=Math.max(13,199+(b-199)/a);
        if(y<115 && x<365 && b-r>21){
          const soot=ramp(362,343,x)*ramp(116,76,y);
          d[i+1]*=1-.86*soot; d[i+2]*=1-.83*soot;
        }
      }
      g.putImageData(px,0,0);
    } catch {return null;}
    g.globalCompositeOperation='destination-out';
    g.fill(new Path2D('M0 0H362Q327 14 319 64Q312 95 331 112L309 120H0Z'));
    g.globalCompositeOperation='source-over';
    g.lineWidth=1.6;g.strokeStyle='#090f22db';
    g.stroke(new Path2D('M351 11Q323 23 316 64C307 112 267 100 300 145M341 29C307 65 324 98 286 114M335 45Q317 76 326 130'));
    // The thin dark opening below the face is the source of the breath.
    g.fillStyle='#01091c';
    g.fill(new Path2D('M356 107 Q365 99 377 103 Q385 101 392 107 Q382 117 374 117 Q363 117 356 107'));
    g.strokeStyle='#287deaad';g.lineWidth=1.5;
    g.stroke(new Path2D('M361 112 Q372 121 386 112 M359 105 Q367 101 374 102'));
    const deep=g.createLinearGradient(0,276,0,550);
    deep.addColorStop(0,'#00082600');deep.addColorStop(.7,'#000a2c15');deep.addColorStop(1,'#000b34a2');
    g.globalCompositeOperation='source-atop';g.fillStyle=deep;g.fillRect(0,276,w,h-276);
    // Complete the few pixels of scalp missing off the top of the original.
    const head=surface(w,h+9);
    head.fillStyle='#10131b';
    head.fill(new Path2D('M357 12 Q381 -6 412 12V17H357Z'));
    head.drawImage(g.canvas,0,9);
    return head.canvas;
  }
  function dye(mask,color){
    const g=surface(mask.width,mask.height);
    g.drawImage(mask,0,0);
    g.globalCompositeOperation='source-in';g.fillStyle=color;
    g.fillRect(0,0,mask.width,mask.height);
    return g.canvas;
  }

  // Continuous density field, evaluated only in the plume's small rectangle.
  // Both axes are warped at successively shorter wavelengths. Narrow crests
  // of the folded field catch light while the body stays translucent.
  function vapour(small) {
    const w=small?209:347,h=small?92:152;
    const g=surface(w,h), px=g.createImageData(w,h), d=px.data;
    let seed=7830;
    const grid=Float32Array.from({length:65536},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/2147483648-1;
    });
    function noise(x,y) {
      const a=Math.floor(x),b=Math.floor(y);
      const u=ease(x-a),v=ease(y-b);
      const l=a&255,r=(a+1)&255,up=(b&255)<<8,dn=((b+1)&255)<<8;
      return (grid[up+l]*(1-u)+grid[up+r]*u)*(1-v)
             +(grid[dn+l]*(1-u)+grid[dn+r]*u)*v;
    }
    return time=>{
      for(let i=0;i<w;i++){
        const x=i/w, k=x*10.4-time*1.91;
        const expand=Math.sqrt(x), width=.013+.177*expand;
        const lift=.092*x+expand*.055*Math.sin(k*1.22+time*.53);
        const breath=.81+.18*Math.sin(k*1.13-time*.11);
        const strength=ramp(-1,4,i)*(1-ramp(.53,.995,x))*breath;
        for(let j=0;j<h;j++){
          const idx=4*((j+1)*w-1-i);
          const y=(j/h-.52)+lift;
          const band=(1-ramp(.76,1,Math.abs(y)/(width*2.35)));
          if(!band) {d[idx+3]=0;continue;}
          const u=k+time*.13, v=y*11.5-time*.31;
          const du=1.13*noise(u*.64+25,v*.71)+.37*noise(u*1.7+6,v*1.77+3);
          const dv=.94*noise(u*.8,v*.83+13)+.29*noise(u*2.16+9,v*1.7+19);
          const a=u+du*1.48, b=v+dv*1.53;
          const billow=noise(a*1.26,b*1.48)+.43*noise(a*2.95,b*2.48)+.13*noise(a*6,b*5.8);
          const fold=y/width+expand*(1.43*dv+1.23*billow);
          const filaments=.59/(1+sq(8*(fold-.32*billow)))
                         +.66/(1+sq(11*(fold+.69+billow*.26)))
                         +.67/(1+sq(10*(fold-.73))) + .34/(1+sq(7*(fold-1.23+billow)));
          const body=1/(1+sq(fold*1.27));
          const rim=filaments*.67+body*.18+.14*billow;
          const opacity=band*strength*(.75*body+.44*filaments+.06);
          d[idx]=1+rim*46;d[idx+1]=40+rim*121;
          d[idx+2]=157+rim*167;d[idx+3]=255*opacity*ramp(0,7,j);
        }
      }
      g.putImageData(px,0,0);
      return g.canvas;
    };
  }

  function scenery(img,w,h){
    const g=surface(w,h), fit=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=img.naturalWidth*fit,sh=img.naturalHeight*fit;
    g.drawImage(img,(w-sw)/2,(h-sh)/2,sw,sh);
    const shade=g.createRadialGradient(w*.69,h*.26,h*.08,w*.66,h*.32,h*1.51);
    shade.addColorStop(0,'#c7e4ff25');shade.addColorStop(.4,'#10203832');
    shade.addColorStop(.77,'#06102594');shade.addColorStop(1,'#020818ce');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    return g.canvas;
  }

  function interference(frame,img,forest) {
    if(!frame.isConnected)return;
    const cut=portrait(img);
    if(!cut)return;
    const small=frame.clientWidth<540;
    const w=Math.round(Math.max(540, Math.min(small?720:1152,
      frame.clientWidth*devicePixelRatio))/9)*9,h=w/2.25;
    const out=surface(w,h), scene=surface(w,h), hold=surface(w,h);
    const plate=forest?.naturalWidth?forest:frame.querySelector('.shot-plate');
    if(!plate?.naturalWidth)return;
    const woods=scenery(plate,w,h), plume=vapour(small);
    const red=dye(cut,'#ee1c2a'),blue=dye(cut,'#126aff');
    const rest=surface(cut.width,cut.height);
    rest.globalAlpha=.55;rest.drawImage(red,2,1);rest.drawImage(blue,-2,0);
    rest.globalAlpha=1;rest.drawImage(cut,0,0);
    const light=scene.createRadialGradient(358,118,2,358,118,88);
    light.addColorStop(0,'#57aaffd6');light.addColorStop(.18,'#0860ff91');
    light.addColorStop(.48,'#0025a044');light.addColorStop(1,'#00004800');
    out.canvas.className='shot-transmission';
    frame.append(out.canvas);
    const style=getComputedStyle(frame);
    let holdTime=-1,locked=false;
    function project(time,shock,calm){
      const x=calm?0:clamp(.5+(parseFloat(style.getPropertyValue('--look-x'))||0))-.5;
      const y=calm?0:clamp(.5+(parseFloat(style.getPropertyValue('--look-y'))||0))-.5;
      scene.drawImage(woods,w*(x*.055-.04),h*(y*.06-.047),w*1.08,h*1.094);
      const lean=calm?0:Math.sin(time*1.7)*1.4;
      const px=w*(.689-.047*x),py=h*(.063-.06*y);
      const size=h/538;
      scene.save();
      scene.translate(px-372*size,py+lean);
      scene.scale(size,size);
      const ghost=shock*shock;
      if(shock>.012){
        scene.globalAlpha=.55+.23*shock;
        scene.drawImage(red,2+8*shock,1);
        scene.globalAlpha=.57;
        scene.drawImage(blue,-2-7*shock,0);
        if(ghost>.01){
          scene.globalAlpha=ghost*.39;
          scene.drawImage(red,-91,3);
          scene.globalAlpha=ghost*.7;
          scene.drawImage(cut,-80,-2);
        }
        scene.globalAlpha=1;
        scene.drawImage(cut,0,0);
      }else scene.drawImage(rest.canvas,0,0);
      scene.globalCompositeOperation='lighter';
      scene.globalAlpha=.46+.09*Math.sin(time*3.1);
      scene.fillStyle=light;scene.fillRect(265,8,214,224);
      scene.globalAlpha=1;scene.globalCompositeOperation='source-over';
      scene.drawImage(plume(time),374-722,118-165,722,317);
      scene.restore();
    }

    // The incoming rows latch at different times. After sync, small groups
    // of scanlines occasionally slip behind and show the buffered exposure.
    const sectors=Array.from({length:64},(_,i)=>(Math.sin(i*37.27)*.35+.5+.14*Math.sin(i*.27)));
    const glass=new Path2D(), bevel=Math.min(h*.14,15*w/Math.max(1,frame.clientWidth));
    glass.moveTo(bevel,0);glass.lineTo(w,0);glass.lineTo(w,h-bevel);
    glass.lineTo(w-bevel,h);glass.lineTo(0,h);glass.lineTo(0,bevel);glass.closePath();
    function scan(time,shock,calm){
      const progress=calm?1:ramp(1.83,3.28,time);
      const sync=progress===1;
      const edge=Math.round(.0165*w), fw=w-edge*2;
      const fresh=scene.canvas;
      out.clearRect(0,0,w,h);
      if(sync){
        out.save();
        out.clip(glass);
        out.drawImage(fresh,0,0);
        out.restore();
        if(!locked){
          frame.classList.add('interference');
          locked=true;
        }
      }
      if(calm)return;
      if(!sync||shock>.015){
        const unit=h/64,phase=Math.floor(time*15),scanLine=(time*1.27)%1;
        for(let band=0;band<64;band++){
          const top=Math.round(unit*band),height=Math.round(unit*(band+1))-top;
          if(!sync){
            out.globalAlpha=ramp(0,.43,progress-.57*sectors[band]);
            if(out.globalAlpha===0)continue;
          }
          const moment=sectors[(phase+band)%64];
          const near=1/(1+sq((band/64-scanLine)*14));
          const pull=(sectors[(phase+Math.floor(band/4))%64]-.5)*near;
          const dx=Math.round(w*shock*((moment-.5)*.032+pull*.26));
          const stale=moment<.16 && holdTime>=0 && shock>.25;
          out.drawImage(stale?hold.canvas:fresh,edge,top,fw,height,edge+dx,top,fw,height);
          // A run of pixels repeats on the read head's return stroke.
          if(Math.abs(dx)>5 && moment>.52){
            const sx=Math.round(w*(.68+pull*.5));
            out.drawImage(fresh,sx,top,1,height,sx,top,dx*1.48,height);
          }
        }
        out.globalAlpha=1;
      }
      if(shock>.08){
        const px=Math.floor(w*.692),py=Math.floor(h*.22);
        const hop=Math.floor(time*23);
        out.globalAlpha=progress*shock*.93;
        for(let n=0;n<18;n++){
          const j=sectors[(n+hop)%64];
          const top=py+Math.round(h*(j-.5)*.39);
          const span=Math.round(w*(.05+j*.19));
          const dx=Math.round(w*(sectors[(n*9+hop)%64]-.6)*.23*shock);
          const rows=1+(n%5);
          out.drawImage(fresh,px-span/2,top,span,rows,px-span/2+dx,top,span,rows);
        }
        out.globalAlpha=1;
      }
      if(time-holdTime>.2){hold.drawImage(fresh,0,0);holdTime=time;}
    }

    let start=null,last=0;
    let visible=true;
    const visibility=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting);
    });
    visibility?.observe(frame);
    function update(now) {
      if(!frame.isConnected){visibility?.disconnect();return;}
      if(document.hidden||!visible||!frame.getClientRects().length){
        setTimeout(()=>requestAnimationFrame(update),300);
        return;
      }
      if(start===null)start=now;
      else if(now-last>750)start+=now-last;
      const calm=reduce.matches;
      const t=calm?4.6:(now-start)/1000;
      if(!calm&&last&&now-last<1000/(small?20:30)-.5){
        requestAnimationFrame(update);return;
      }
      last=now;
      if(t>=1.83){
        const shock=calm?0:Math.max(
          ramp(1.83,2.52,t)*(1-ramp(2.84,3.55,t)),
          pulse(((t-5.15)%5.63)/.54),pulse(((t-7.45)%7.31)/.85)*.85
        );
        project(t,shock,calm);
        scan(t,shock,calm);
      }
      if(!calm)requestAnimationFrame(update);
      else visibility?.disconnect();
    }
    requestAnimationFrame(update);
  }
  window.PPKExposures={interference};
})();

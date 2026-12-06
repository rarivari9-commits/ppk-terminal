(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const assetURL = src => window.PPK_ROOM_ASSETS?.[src.split('/').pop()] ||
    (src.startsWith('media/intro-') && src.endsWith('.webp') ? src + '?v=19' : src);
  const titleBounds = {x:168, y:462, width:1718, height:169};
  const TRAIL_LIFE = 1600;
  const TRAIL_CHARGE = 300;
  const MAX_POINTS = 110;
  function node(kind, className, parent) {
    const el = document.createElement(kind);
    el.className = className;
    parent.append(el);
    return el;
  }
  function sizeBox(el, x, y, w, h) {
    Object.assign(el.style, {left:x+'px', top:y+'px', width:w+'px', height:h+'px'});
  }
  function loadImage(el, url) {
    return new Promise(resolve => {
      const finish = () => { el.onload = el.onerror = null; resolve(el.naturalWidth > 0); };
      el.onload = el.onerror = finish;
      el.src = url;
      if (el.complete) finish();
    });
  }

  function mount(host, options={}) {
    const manifest = window.PPK_INTRO_PLATES;
    const {width:sourceWidth, height:sourceHeight} = manifest;
    const viewport = node('div','intro-art-viewport',host);
    const ambient = node('div','intro-art-ambient',viewport);
    const stage = node('div','intro-art-stage',viewport);
    stage.style.width = sourceWidth+'px'; stage.style.height = sourceHeight+'px';
    const promises=[], controls=new AbortController();
    const listen = (el,name,handler,extra={})=>el.addEventListener(name,handler,{...extra,signal:controls.signal});
    const prefs=matchMedia('(prefers-reduced-motion: reduce)');
    const reduceMotion = () => prefs.matches || options.reducedMotion === true;
    let reduced=reduceMotion(), active=true, alive=true, frameId=0;
    let engine=0, engineStarted=0, elapsed=0, prev=0;
    let width=1,height=1,scale=1,originX=0,originY=0,logoWidth=1,logoHeight=1;
    let logoX=0,logoY=0,titleDpr=1,trailDpr=1;
    let panX=0,panY=0,goalX=0,goalY=0;
    let disturbed=-Infinity, lastGoldX=0,lastGoldY=0;
    let lastPointer=null, pathId=0, nextSeed=0, oldBounds=null;
    let titleOK=false, opaqueYellow=null, resetLogo=true;
    let rafRequested=false;
    const trace=[];
    const soundEnabled=options.soundEnabled || (()=>true);
    let sound=null;
    function preloadEngine() {
      if (alive && soundEnabled()) sound ||= window.PPK_SOUNDS?.engine(soundEnabled);
    }
    if (document.readyState === 'loading') listen(document,'DOMContentLoaded',preloadEngine,{once:true});
    else preloadEngine();
    function startSound(idle=false) {
      preloadEngine();
      sound?.start(idle);
    }
    host.dataset.engine='off';
    function setEngine(next) {
      engine=next; host.dataset.engine=['off','cranking','running'][next];
    }

    const surface = window.PPK_INTRO_DEPTH.mount(stage,assetURL);
    promises.push(surface.ready);
    ambient.style.backgroundImage='url("'+assetURL(manifest.ambient || manifest.poster)+'")';
    host.classList.toggle('intro-reduced',reduced);
    node('div','intro-art-atmosphere',viewport);
    const title=node('canvas','intro-art-title',viewport);
    title.dataset.introTitle=''; title.setAttribute('role','img'); title.setAttribute('aria-label','The Path After the End');
    const trail=node('canvas','intro-art-trail',viewport);
    trail.dataset.introTrail=''; trail.setAttribute('aria-hidden','true');
    const ctx=title.getContext('2d'), ink=trail.getContext('2d');
    const titleImg=new Image();
    promises.push(loadImage(titleImg,window.PPK_CONVOY_WORDMARK || assetURL('media/convoy-wordmark.png')).then(ok=>{
      titleOK=ok; resetLogo=true;
      if (ok) opaqueYellow=yellowStencil(titleImg);
      return ok;
    }));
    const credit=node('div','intro-art-credit',viewport);
    const sig=node('img','',credit);
    sig.alt='Made by NeidKsalotil';
    loadImage(sig,assetURL('media/intro-signature.webp')).then(ok=>{if(!ok && alive) credit.textContent='MADE BY NEIDKSALOTIL';});
    function resize() {
      const rect=host.getBoundingClientRect();
      width=Math.max(1,rect.width);height=Math.max(1,rect.height);
      const portrait=width/height<.8;
      scale=portrait?Math.min(height*.80/900,width/818):Math.min(Math.max(width/(sourceWidth-30),height/(sourceHeight-24)),width/1230);
      originX=(width-sourceWidth*scale)*.5;
      originY=height*(portrait?.465:.5)-sourceHeight*scale*.5;
      stage.style.transform='translate('+originX.toFixed(2)+'px,'+originY.toFixed(2)+'px) scale('+scale+')';
      logoWidth=Math.min(width*(portrait?.93:.86),titleBounds.width*scale);
      logoHeight=logoWidth*titleBounds.height/titleBounds.width;
      logoX=(width-logoWidth)*.5;
      logoY=originY+(titleBounds.y+titleBounds.height/2)*scale-logoHeight/2;
      sizeBox(title,logoX,logoY,logoWidth,logoHeight);
      titleDpr=Math.min(window.devicePixelRatio || 1,2);
      title.width=Math.ceil(logoWidth*titleDpr);title.height=Math.ceil(logoHeight*titleDpr);
      trailDpr=Math.min(window.devicePixelRatio || 1,1.25);
      trail.width=Math.ceil(width*trailDpr);trail.height=Math.ceil(height*trailDpr);
      ink?.setTransform(trailDpr,0,0,trailDpr,0,0);
      resetLogo=true; oldBounds=null; lastPointer=null; trace.length=0; schedule();
    }
    function yellowStencil(img) {
      const small=document.createElement('canvas');
      small.width=215; small.height=22;
      const s=small.getContext('2d',{willReadFrequently:true});
      if(!s)return null;
      try {
        s.drawImage(img,0,0,small.width,small.height);
        const pixels=s.getImageData(0,0,small.width,small.height).data, mask=new Uint8Array(215*22);
        for(let i=0;i<mask.length;i++) mask[i]=pixels[i*4]>136 && pixels[i*4+1]>102 && pixels[i*4+2]<113 && pixels[i*4+3]>72 ? 1:0;
        return mask;
      } catch { return null; }
    }
    function closeToGold(x,y) {
      const u=(x-logoX)/logoWidth,v=(y-logoY)/logoHeight;
      const radius=clamp(logoWidth*.014,8,20);
      if(y<logoY-radius || y>logoY+logoHeight+radius || u<0 || u>1) return false;
      if(!opaqueYellow) return ((u>.165 && u<.391) || (u>.831 && u<1)) && v>-.22 && v<1.22;
      const cx=u*215,cy=v*22,rx=radius*215/logoWidth,ry=radius*22/logoHeight;
      for(let yy=Math.max(0,Math.floor(cy-ry));yy<=Math.min(21,Math.ceil(cy+ry));yy++) {
        for(let xx=Math.max(0,Math.floor(cx-rx));xx<=Math.min(214,Math.ceil(cx+rx));xx++) {
          if(opaqueYellow[yy*215+xx] && ((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1)return true;
        }
      }
      return false;
    }
    function addMark(x,y,time,nx,ny,energy) {
      const previous=trace[trace.length-1];
      if(previous && time-previous.t>230)pathId++;
      trace.push({x,y,t:time,nx,ny,energy,seed:nextSeed++,path:pathId});
    }
    function pointer(event) {
      if(!active || !event.isPrimary) return;
      const box=host.getBoundingClientRect();
      const mouseX=event.clientX-box.left,mouseY=event.clientY-box.top;
      goalX=clamp(mouseX/width*2-1,-1,1);goalY=clamp(mouseY/height*2-1,-1,1);
      if(reduced)return;
      const time=performance.now(), last=lastPointer;
      const x0=last?.x ?? mouseX,y0=last?.y ?? mouseY;
      const dx=mouseX-x0,dy=mouseY-y0, distance=Math.hypot(dx,dy);
      const before=last?.t ?? time;
      const continuous=!!last && time-before<=220 && distance<Math.max(420,width*.48);
      if(!continuous)pathId++;
      // Sample the path, not just dispatched endpoints, so a fast sweep can catch a fine stroke.
      const steps=continuous?Math.max(1,Math.ceil(distance/7)):1;
      const nx=distance?-dy/distance:0,ny=distance?dx/distance:-1;
      for(let i=1;i<=steps;i++){
        const f=i/steps,x=continuous?x0+f*dx:mouseX,y=continuous?y0+f*dy:mouseY;
        const t=continuous?before+f*(time-before):time;
        if(closeToGold(x,y)) {
          lastGoldX=x;lastGoldY=y;disturbed=t;
        }
        const charge=1-Math.max((t-disturbed)/TRAIL_CHARGE,Math.hypot(x-lastGoldX,y-lastGoldY)/84);
        if(charge<=0) continue;
        const prevMark=trace[trace.length-1];
        if(prevMark && prevMark.path===pathId && Math.hypot(x-prevMark.x,y-prevMark.y)<3.5)continue;
        addMark(x,y,t,nx,ny,.22+.78*charge);
      }
      if(trace.length>MAX_POINTS)trace.splice(0,trace.length-MAX_POINTS);
      lastPointer={x:mouseX,y:mouseY,t:time};
      schedule();
    }
    function leave() { goalX=goalY=0;lastPointer=null;disturbed=-Infinity;resetLogo=true; }
    listen(viewport,'pointermove',pointer,{passive:true});
    listen(viewport,'pointerdown',pointer,{passive:true});
    listen(viewport,'pointerleave',leave);
    listen(viewport,'pointercancel',leave);
    function startEngine() {
      if (!active || engine) return;
      leave();
      engineStarted=performance.now();
      setEngine(1);
      startSound();
      schedule();
    }
    function paintTitle(now) {
      if(!ctx || !titleOK)return;
      const age=now-disturbed;
      const weight=!reduced && age<1050?Math.max(0,1-age/1050):0;
      if(!resetLogo && !weight)return;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,title.width,title.height);
      ctx.drawImage(titleImg,0,0,title.width,title.height);
      resetLogo=!!weight;
      if(!weight)return;
      const localX=(lastGoldX-logoX)*titleDpr,localY=(lastGoldY-logoY)*titleDpr;
      const band=Math.floor(now/68), phase=band%19;
      // Keep the interference local to the hand. Interrupt only a few horizontal lines.
      if(phase%5===0)return;
      for(let j=0;j<4;j++) {
        const y=Math.floor(localY+Math.sin(band*.59+j*3.43)*17*titleDpr);
        const stripe=Math.max(1,Math.round((j%2+1)*titleDpr));
        const radius=(12+7*j)*titleDpr;
        const x=Math.floor(clamp(localX-radius,0,title.width)),stop=Math.min(title.width,Math.ceil(localX+radius));
        if(y<0 || y+stripe>title.height || stop<=x)continue;
        const dx=Math.round(Math.sin(phase*1.16+j)*titleDpr*(1.5+j*.9)*weight);
        const sx=x/title.width*titleImg.naturalWidth,sy=y/title.height*titleImg.naturalHeight;
        ctx.clearRect(x,y,stop-x,stripe);
        ctx.drawImage(titleImg,sx,sy,(stop-x)/title.width*titleImg.naturalWidth,stripe/title.height*titleImg.naturalHeight,x+dx,y,stop-x,stripe);
      }
    }
    function paintTrail(now) {
      if(!ink)return;
      let expired=0;
      while(expired<trace.length && now-trace[expired].t>TRAIL_LIFE)expired++;
      if(expired)trace.splice(0,expired);
      if(oldBounds) {
        ink.clearRect(oldBounds.x,oldBounds.y,oldBounds.w,oldBounds.h);
        oldBounds=null;
      }
      if(!trace.length)return;

      let left=width,top=height,right=0,bottom=0;
      // Two fine wavefronts part at the cursor, then dissolve into the artwork.
      const bands=Array.from({length:8},()=>({wave:new Path2D(),echo:new Path2D()}));
      let prev=null;
      for(const p of trace) {
        const age=clamp((now-p.t)/TRAIL_LIFE,0,1);
        const life=(1-age)**1.45*p.energy;
        const band=bands[Math.min(7,Math.floor(8*life))];
        const phase=p.seed*.38-age*5.4;
        const ripple=Math.sin(phase)*(1.1+1.8*age);
        const spread=Math.sin(Math.PI*age)*3.3;
        const x=p.x+p.nx*ripple,y=p.y+p.ny*ripple;
        const ex=x+p.nx*spread,ey=y+p.ny*spread;
        left=Math.min(left,x,ex);top=Math.min(top,y,ey);
        right=Math.max(right,x,ex);bottom=Math.max(bottom,y,ey);
        if(prev && prev.path===p.path) {
          band.wave.moveTo(prev.x,prev.y);band.wave.lineTo(x,y);
          if (p.seed%13<8) {band.echo.moveTo(prev.ex,prev.ey);band.echo.lineTo(ex,ey);}
        }
        prev={x,y,ex,ey,path:p.path};
      }
      ink.lineCap='round';ink.lineJoin='round';
      for(let i=0;i<bands.length;i++) {
        const band=bands[i],a=(i+.5)/bands.length;
        ink.strokeStyle='rgba(255,222,75,'+(a*.65)+')';
        ink.lineWidth=1.05;ink.stroke(band.wave);
        ink.strokeStyle='rgba(255,236,149,'+(a*.29)+')';
        ink.lineWidth=.72;ink.stroke(band.echo);
      }
      oldBounds={x:Math.floor(left)-24,y:Math.floor(top)-24,w:Math.ceil(right-left)+50,h:Math.ceil(bottom-top)+50};
    }
    const transforms = new WeakMap();
    function follow(el,transform) {
      if(transforms.get(el)===transform)return;
      el.style.transform=transform; transforms.set(el,transform);
    }
    function draw(now) {
      rafRequested=false;
      if(!active || document.hidden) return;
      const frameMS=reduced?70:1000/42;
      if(prev && now-prev<frameMS-1) {schedule();return;}
      const delta=Math.min(70,Math.max(1,now-(prev||now-16)));
      prev=now; elapsed+=delta/1000;
      const ease=1-Math.exp(-delta/128);
      panX+=(goalX-panX)*ease;panY+=(goalY-panY)*ease;
      const ex=reduced?0:panX, ey=reduced?0:panY, t=elapsed;
      const since=engine?(now-engineStarted)/1000:0;
      if(engine===1 && since>=2.32)setEngine(2);
      let shakeX=0,shakeY=0,glow=0;
      if(engine===1) {
        const impact=(.36+.64*clamp(since/2.32,0,1))*Math.max(0,Math.sin(TAU*3.55*since));
        shakeX=Math.sin(TAU*3.55*since)*(.35+.49*impact);
        shakeY=Math.sin(TAU*3.55*since+.68)*(.46+.84*impact);
        glow=clamp((since-2.07)/.25,0,1)*(.78+.17*Math.sin(TAU*10*since));
      } else if(engine===2) {
        const settling=1+.9*Math.exp(-(since-2.32)*1.65);
        shakeX=(.25*Math.sin(TAU*4.8*t)+.08*Math.sin(TAU*9.4*t+.5))*settling;
        shakeY=(.52*Math.sin(TAU*9.5*t)+.14*Math.sin(TAU*4.7*t)+.09*Math.sin(TAU*2.1*t+.7))*settling;
        glow=.96+.016*Math.sin(TAU*7.3*t);
      }
      if(reduced) {shakeX=shakeY=0;glow=engine===2?1:0;}
      const translate=(x,y)=>'translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)';
      surface.render({x:ex,y:ey,t,shakeX,shakeY,glow,reduced});
      follow(title,translate(ex*.95,ey*.55));paintTitle(now);paintTrail(now);
      if(!reduced || engine===1 || (titleOK && resetLogo))schedule();
    }
    function schedule() {
      if(!alive||!active||rafRequested||document.hidden)return;
      rafRequested=true;frameId=requestAnimationFrame(draw);
    }
    function suspendFrame() { cancelAnimationFrame(frameId);rafRequested=false;prev=0; }
    listen(document,'visibilitychange',()=>{
      if(document.hidden) { suspendFrame();sound?.stop(); }
      else if(active){if(engine)startSound(true);schedule();}
    });
    listen(prefs,'change',()=>{reduced=reduceMotion();host.classList.toggle('intro-reduced',reduced);trace.length=0;lastPointer=null;disturbed=-Infinity;resetLogo=true;schedule();});
    const observer=new ResizeObserver(resize);observer.observe(host);
    resize();schedule();
    const ready=Promise.all(promises).then(results=>{
      if(alive)host.dataset.artReady=results.every(Boolean)?'true':'partial';
      resetLogo=true;schedule();
    });
    function pause(fade=.12) {active=false;suspendFrame();sound?.stop(fade);}
    function destroy() {
      if(!alive)return;
      pause();alive=false;controls.abort();observer.disconnect();sound?.close();surface.destroy();
      viewport.remove();delete host.dataset.engine;delete host.dataset.artReady;
    }
    return {ready,startEngine,pause,destroy};
  }
  window.PPK_INTRO_SCENE={mount};
})();

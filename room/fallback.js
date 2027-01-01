// Warp the decoded signal to the actual projected front of the glass. All
// transforms are baked once. A paused or unchanged video reuses its raster.
function makeBakedTube(layout, refresh, simple) {
  const {columns,rows,vertices}=layout.tubeGrid;
  const [left,top,faceWidth,faceHeight]=layout.screen;
  const textureWidth=512, textureHeight=Math.round(textureWidth*.76/1.31);
  function buffer(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  const clean=buffer(textureWidth,textureHeight), cleanCtx=clean.getContext('2d',{alpha:false});
  const signal=buffer(textureWidth,textureHeight), signalCtx=signal.getContext('2d',{alpha:false});
  const face=buffer(faceWidth,faceHeight), faceCtx=face.getContext('2d',{alpha:false});
  const glaze=buffer(textureWidth,textureHeight), g=glaze.getContext('2d');
  g.scale(textureWidth,textureHeight);
  const edge=g.createRadialGradient(.47,.45,.28,.5,.5,.70);
  edge.addColorStop(0,'rgba(7,19,18,.02)');edge.addColorStop(.72,'rgba(6,16,17,.09)');edge.addColorStop(1,'rgba(4,13,14,.47)');
  g.fillStyle=edge;g.fillRect(0,0,1,1);
  // Reflections are drawn over the tube by drawTuner using live room light.

  const tileW=textureWidth/columns,tileH=textureHeight/rows,triangles=[];
  const points=vertices.map(([x,y])=>[x-left,y-top]);
  function triangle(origin,horizontal,vertical,u,v,du,dv){
    const a=(horizontal[0]-origin[0])/du, b=(horizontal[1]-origin[1])/du;
    const c=(vertical[0]-origin[0])/dv, d=(vertical[1]-origin[1])/dv;
    const cx=(origin[0]+horizontal[0]+vertical[0])/3,cy=(origin[1]+horizontal[1]+vertical[1])/3;
    // Adjacent affine patches overlap by a fraction of a pixel so canvas
    // antialiasing cannot expose the background along their internal diagonals.
    const outline=[origin,horizontal,vertical].map(([x,y])=>{
      const scale=1+1.6/Math.max(1,Math.hypot(x-cx,y-cy));
      return [cx+(x-cx)*scale,cy+(y-cy)*scale];
    });
    let path=null;
    if(typeof Path2D==='function'){
      path=new Path2D();path.moveTo(...outline[0]);path.lineTo(...outline[1]);path.lineTo(...outline[2]);path.closePath();
    }
    const sx=Math.max(0,Math.floor(Math.min(u,u+du))-3),sy=Math.max(0,Math.floor(Math.min(v,v+dv))-3);
    const sw=Math.min(textureWidth,Math.ceil(Math.max(u,u+du))+3)-sx,sh=Math.min(textureHeight,Math.ceil(Math.max(v,v+dv))+3)-sy;
    return {path,outline,transform:[a,b,c,d,origin[0]-a*u-c*v,origin[1]-b*u-d*v],crop:[sx,sy,sw,sh]};
  }
  for(let row=0;!simple&&row<rows;row++)for(let col=0;col<columns;col++){
    const k=row*(columns+1)+col, tl=points[k],tr=points[k+1],bl=points[k+columns+1],br=points[k+columns+2];
    triangles.push(triangle(tl,tr,bl,col*tileW,row*tileH,tileW,tileH));
    triangles.push(triangle(br,bl,tr,(col+1)*tileW,(row+1)*tileH,-tileW,-tileH));
  }
  const captions=window.PPK_CRT.makeCaptionBand();
  let frame=-1,damage=-1,previousEffects=null,lastTitle=-1,currentPlate=null;
  cleanCtx.fillStyle='#101b1b';cleanCtx.fillRect(0,0,textureWidth,textureHeight);
  function titleLoaded() {frame=-1;refresh();}
  function decode(video,alpha) {
    const src=window.PPK_CRT.sourceRect(video);
    cleanCtx.drawImage(video,...src,0,0,textureWidth,textureHeight);
    if (alpha) {
      const cue=window.PPK_CRT.titleCue(video.dataset.tape,video.currentTime);
      const plate=window.PPK_CRT.titleFrame(!!cue?.slate);
      if (plate!==currentPlate) {
        currentPlate?.removeEventListener('load',titleLoaded);
        currentPlate=plate;plate.addEventListener('load',titleLoaded);
      }
      cleanCtx.save();cleanCtx.globalAlpha=alpha;
      cleanCtx.drawImage(plate,0,0,textureWidth,textureHeight);
      cleanCtx.restore();
    }
    const line=window.PPK_CRT.captionAt(video.dataset.tape,video.currentTime);
    if (line) {
      captions.set(line);
      const [x,y,w,h]=window.PPK_CRT.captionBox;
      cleanCtx.drawImage(captions.canvas,x*textureWidth,y*textureHeight,w*textureWidth,h*textureHeight);
    }
  }
  function tear(t,direction){
    for(let band=0;band<3;band++){
      const y=Math.floor(((band*.37+2+t*.00042*direction)%1+1)%1*textureHeight);
      const strip=Math.min(textureHeight-y,band===0?15:6);
      const shift=Math.round((5+11*Math.sin(t*.017+band*1.9))*direction);
      signalCtx.drawImage(clean,0,y,textureWidth,strip,shift,y,textureWidth,strip);
      signalCtx.fillStyle=band===0?'rgba(196,222,210,.24)':'rgba(189,208,207,.14)';
      signalCtx.fillRect(0,y+1,textureWidth,2);
    }
  }
  return {
    invalidate(){frame=-1;},
    dispose(){currentPlate?.removeEventListener('load',titleLoaded);},
    clear(){
      frame=-1;damage=-1;previousEffects=null;lastTitle=-1;
      cleanCtx.fillStyle='#101b1b';cleanCtx.fillRect(0,0,textureWidth,textureHeight);
    },
    draw(ctx,video,t,tracking,effects){
      const decoded=video.readyState>=2 && video.videoWidth>0;
      const frameIndex=decoded?(video.getVideoPlaybackQuality?.().totalVideoFrames||Math.floor(video.currentTime*30)):frame;
      const wind=tracking && effects?Math.floor(t/45)*Math.sign(tracking):0;
      const alpha=window.PPK_CRT.titleAt(video.dataset.tape,video.currentTime);
      if(frame!==frameIndex||damage!==wind||effects!==previousEffects||alpha!==lastTitle){
        if(decoded&&(frameIndex!==frame||frame<0||alpha!==lastTitle))decode(video,alpha);
        lastTitle=alpha;
        frame=frameIndex;damage=wind;previousEffects=effects;
        signalCtx.drawImage(clean,0,0);
        if(wind)tear(t,tracking);
        if(effects){
          signalCtx.fillStyle='rgba(1,13,16,.055)';
          for(let y=1;y<textureHeight;y+=3)signalCtx.fillRect(0,y,textureWidth,1);
        }
        signalCtx.drawImage(glaze,0,0);
        // The outer CRT clip already follows the bezel. On very slow
        // devices use one resample per video frame, preserving captions.
        if(simple)faceCtx.drawImage(signal,0,0,faceWidth,faceHeight);
        else {
          faceCtx.fillStyle='#101b1b';faceCtx.fillRect(0,0,faceWidth,faceHeight);
          for(const item of triangles){
            faceCtx.save();
            if(item.path)faceCtx.clip(item.path);
            else {const p=item.outline;faceCtx.beginPath();faceCtx.moveTo(...p[0]);faceCtx.lineTo(...p[1]);faceCtx.lineTo(...p[2]);faceCtx.closePath();faceCtx.clip();}
            faceCtx.transform(...item.transform);faceCtx.drawImage(signal,...item.crop,...item.crop);faceCtx.restore();
          }
        }
      }
      ctx.drawImage(face,left,top,faceWidth,faceHeight);
    }
  };
}

// Both renderers use the same phosphor decay, including a reversal halfway
// through a colour change. Never leave spill behind on an unpowered CRT.
function makeViadeylLight(){
  const hues={default:[120,231,165],gold:[255,209,95],ice:[128,216,255],
    blue:[98,206,255],green:[60,238,136],grey:[224,229,239],red:[255,120,110]};
  let tone=null,from=hues.default,start=0;
  return {
    rgb:from.slice(),moving:false,
    update(bridge,effects,now){
      const next=bridge?.frame?bridge.tone||'default':null;
      if(next!==tone){
        start=tone?now:now-880;
        from=this.rgb.slice();tone=next;
      }
      if(!tone){this.moving=false;return null;}
      const target=hues[tone]||hues.default;
      const t=effects?Math.min(1,(now-start)/880):1;
      this.moving=t<1;
      for(let i=0;i<3;i++)this.rgb[i]=Math.round(from[i]+(target[i]-from[i])*t*t*(3-2*t));
      return this.rgb;
    }
  };
}

// A baked view of the same room for browsers that cannot create a WebGL context.
window.buildRoomFallback = function buildRoomFallback(canvas,resumeHardware) {
  let lowPower=!!window.roomGame.lowPower?.();
  const terminalLight=makeViadeylLight();
  const listeners=new AbortController(),{signal}=listeners;
  const onCanvas=(event,listener,options)=>canvas.addEventListener(event,listener,{...options,signal});
  const layout = window.PPK_FALLBACK_LAYOUT;
  const timing=window.PPK_ROOM_MOTION;
  const lightModel=window.PPK_ROOM_LIGHT;
  const {width, height} = layout;
  // The photographed pick map contains detached fragments on the TV base.
  // Expanding that entire box for touch made most of the screen a dial.
  const objects={...layout.objects,volume:[801,405,28,25],radio:[157,509,178,106],
    audio1:[687,648,89,26],audio2:[280,635,97,26],audio3:[176,630,94,24],
    vhsEject:[499,588,30,24],vhsPlay:[680,596,30,23],rewind:[802,601,31,24],forward:[835,602,31,24]};
  const vhs=window.PPKVHS,transportKeys=vhs.controls(),tapeMeter=vhs.meter();
  let dialLevel=.5;
  const radio=window.PPKRadio.face();
  const layer = document.createElement('canvas');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed', pointerEvents: 'none', margin: '0', maxWidth: 'none',
    maxHeight: 'none', zIndex: getComputedStyle(canvas).zIndex
  });
  canvas.after(layer);
  const ctx = layer.getContext('2d', {alpha: false});
  const poster = document.getElementById('room-backdrop');
  const emptyDesk = new Image();
  const spriteSheet = new Image();
  const keys=['key1','key2','key3','key4','key5','key6','key7'];
  const antennas=['antennaLeft','antennaRight'];
  const monitor=window.PPKEvoDisplay.panel;
  const stationControls=['dataCup','evoScreen','evoLCD','evoVolume','evoPower','evoAuto',
    'evoPad','evoScanner','evoHinge','evoBrighter','evoDimmer','evoReset',
    'evoTab0','evoTab1','evoTab2',...keys,...antennas];
  const bayControls=[...stationControls,'lampEvo'];
  const antennaAngles={antennaLeft:0,antennaRight:0}, keyDepths={};
  const acceptedHome=layout.acceptedPartRuns || {};
  const ids=[...new Set([...Object.keys(objects),...Object.keys(acceptedHome)])]
    .filter(id=>id!=='evo'&&!id.startsWith('audio'));
  const pickWidth=Math.ceil(width/2), pickHeight=Math.ceil(height/2);
  const pickMap=new Uint8Array(pickWidth*pickHeight);
  const silhouettes={};
  const makePath=()=>typeof Path2D==='function'?new Path2D():null;
  let paintSquall;
  const windowMask=makePath();
  if(windowMask)for(const rect of layout.windowPanes)windowMask.rect(...rect);
  const acceptedPickMap=new Uint8Array(pickMap.length),acceptedShapes={};
  function readRuns(encoded,map,index){
    const path=makePath(), data=atob(encoded||'');
    const word=i=>data.charCodeAt(i)+256*data.charCodeAt(i+1);
    for(let i=0;i<data.length;i+=6){
      const x=word(i),y=word(i+2),span=word(i+4);
      if(ids[index]==='volume' && y*2>objects.volume[1]+objects.volume[3])continue;
      map.fill(index+1,y*pickWidth+x,y*pickWidth+x+span);
      path?.rect(x*2,y*2,span*2,2);
    }
    return data?path:null;
  }
  ids.forEach((id,index)=>{
    silhouettes[id]=readRuns(layout.hitRuns?.[id],pickMap,index);
    if(acceptedHome[id])acceptedShapes[id]=readRuns(acceptedHome[id],acceptedPickMap,index);
  });
  const closedMask=new Uint8Array(pickMap.length);
  const closedData=atob(layout.closedCurtainRuns||'');
  for(let i=0;i<closedData.length;i+=6){
    const a=n=>closedData.charCodeAt(n)+closedData.charCodeAt(n+1)*256;
    const index=a(i+2)*pickWidth+a(i);closedMask.fill(1,index,index+a(i+4));
  }
  let tube=null;
  let windKey=null,tracking=0;
  const bayLayout=window.PPK_EVO_LAYOUT;
  // The second photograph uses its own camera, optical coordinates and hit areas.
  let inBay=false, requestedBay=false, bayTicket=0, bayMoving=null, bayPending=false, bayLightFade=null;
  let bayPan=null, bayFraming=null, lastBay=null;
  let stationLamp=true, accepted=false, stationProgress=0, stationMotion=null;
  let hingeLevel=0,hingeTick=0,hingeMoving=false,orbit=0;
  let screenGleam=0, screenPaintedAt=0;
  const bayCache=new Map();
  const bayPanes=bayLayout?.windowPanes;
  const bayWindowMask=bayPanes?.length?makePath():null;
  if(bayWindowMask)for(const rect of bayPanes)bayWindowMask.rect(...rect);
  const bayWindow=bayPanes?.length ? [
    Math.min(...bayPanes.map(r=>r[0])),Math.min(...bayPanes.map(r=>r[1])),
    Math.max(...bayPanes.map(r=>r[0]+r[2])),Math.max(...bayPanes.map(r=>r[1]+r[3]))
  ] : null;
  const tapeNames = ['tape1', 'tape2'];
  let currentBounds, vw, vh, dpr, view, overview;
  let shot=null, shotMove=null, boot=false, bootStart=0, raf=0;
  const travel=[];
  const bootCanvas=document.createElement('canvas');
  bootCanvas.width=384;bootCanvas.height=256;
  const bootContext=bootCanvas.getContext('2d');
  let selected = null, focused = null, effects = true, video = null, inserted = null;
  const ambient=()=>effects&&!lowPower;
  let pointer = null, pressOrigin = null, lastDraw = 0;
  let dirty = true, suspended = false, panning = false, panCenter = null;
  const lerp=(a,b,u)=>a+(b-a)*u;
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  canvas.style.touchAction = 'none';
  const hasImage = image => image?.complete && image.naturalWidth > 0;
  function resize() {
    const b = canvas.getBoundingClientRect();
    currentBounds = b;
    const prevW=vw,prevH=vh;
    vw = Math.max(1, b.width);
    vh = Math.max(1, b.height);
    dpr = lowPower?Math.min(1,Math.sqrt(921_600/(vw*vh))):
      Math.min(2, devicePixelRatio || 1, Math.sqrt(3_200_000/(vw*vh)));
    const targetW=Math.round(vw*dpr),targetH=Math.round(vh*dpr);
    if(layer.width!==targetW)layer.width=targetW;
    if(layer.height!==targetH)layer.height=targetH;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality=lowPower?'low':'medium';
    Object.assign(layer.style, {left: b.left + 'px', top: b.top + 'px', width: vw + 'px', height: vh + 'px'});
    updateView();updateBayFraming();
    if(inBay && shot)view=targetView(shot);
    if(shotMove){
      // A browser resize (including the phone toolbar moving) must not
      // resolve a transition or expose interactive targets prematurely.
      const f=shotMove.from,ratio=Math.min(vw/prevW,vh/prevH);
      f.x=vw*.5+(f.x-prevW*.5)*ratio;f.y=vh*.5+(f.y-prevH*.5)*ratio;f.scale*=ratio;
      shotMove.to=targetView(shot);
      glideView(f,shotMove.to,timing.track((performance.now()-shotMove.start)/shotMove.duration));
    }
    dirty = true;
  }
  function updateView() {
    if (vw < vh * .92) {
      const scale = Math.max(vw / width, vh / height);
      const half = vw / (scale * 2);
      const start = objects.tv ? objects.tv[0] + objects.tv[2] * .40 : width / 2;
      const center = clamp(panCenter ?? start, half-392, width-half);
      panCenter = center;
      overview = {x: vw/2 - center*scale, y: (vh-height*scale)/2, scale};
      view=targetView(shot);return;
    }
    // Include the heater beyond the desk when framing a narrow landscape tablet.
    const rects = ids.filter(id=>!stationControls.includes(id)&&id!=='lampEvo'&&Array.isArray(objects[id])).map(id=>objects[id]);
    if(layout.flutter?.ribbons)rects.push(layout.flutter.ribbons.rect);
    const left = -318;
    const right = Math.min(width, Math.max(...rects.map(r => r[0] + r[2])) + width * .035);
    const scale = Math.min(Math.max(vw / width, vh / height), vh / (height * .83), vw / Math.max(1, right-left));
    const center = (left + right) / 2;
    let x = vw / 2 - center * scale;
    const y = (vh - height * scale) / 2;
    if ((width+392)*scale < vw) x = (vw - (width-392)*scale)/2;
    overview = {x,y,scale}; view=targetView(shot);
  }
  function updateBayFraming(){
    if(!bayLayout)return;
    const w=bayLayout.width,h=bayLayout.height;
    const r=[...Object.values(bayLayout.objects),...Object.values(bayLayout.acceptedObjects||{}),...Object.values(bayAudio)];
    const l=Math.max(0, Math.min(...r.map(b=>b[0]))-w*.045);
    const right=Math.min(w, Math.max(...r.map(b=>b[0]+b[2]))+w*.045);
    let scale=Math.min(vw/w,vh/h);
    if(vw/vh<1.78)scale=Math.min(vh/h,vw/Math.max(1,right-l));
    const half=vw/(scale*2);
    const center=half>=w*.5?w*.5:clamp(bayPan??(l+right)/2,half,w-half);
    bayPan=center;
    bayFraming={x:vw*.5-center*scale, y:(vh-h*scale)*.5, scale};
  }
  function currentBayView(){return shot||shotMove?view:bayFraming;}
  // The lens is measured in each plate, not inferred from the old LCD hitbox.
  const deskLens=[13.56,447.07];
  const bayLens=bayLayout.lens.at(-1);
  // Axis-aligned phosphor area just inside the photographed tube.
  const crt={x:1040.5,y:496.5,w:160,h:104};
  const crtScale=()=>Math.max(vw/crt.w,vh/crt.h);
  function targetView(id){
    if(id==='evoScreen'){
      const framing=inBay?bayFraming:overview;
      const lens=inBay?bayLens:deskLens;
      const zoom=inBay?1:.32;
      // Frame the actual projection centre. The shot always returns to its
      // source, including the current position of a hand-panned phone.
      const factor=Math.max(1.05,Math.min(1.54,vw/vh*1.41)/zoom);
      const scale=framing.scale*factor;
      const b=window.PPKEvoProjection.rect(vw*.5,vh*.9,zoom*factor,Number(inBay));
      const y=vh*.5+vh*.9-b.y-b.height*.5;
      return {scale,x:vw*.5-lens[0]*scale,y:y-lens[1]*scale};
    }
    if(inBay && bayFraming)return {...bayFraming};
    if(id==='terminal'){
      const scale=crtScale();
      return {x:vw/2-crt.x*scale,y:vh/2-crt.y*scale,scale};
    }
    const r=id==='tv'?layout.screen:null;
    if(!r)return {...overview};
    const scale=Math.max(overview.scale*1.22,Math.min(vw*.91/r[2],vh*.80/r[3],overview.scale*4.2));
    return {x:vw/2-(r[0]+r[2]/2)*scale,y:vh/2-(r[1]+r[3]/2)*scale,scale};
  }
  function finishShot(paintNow=false){
    if(!shotMove)return;
    const move=shotMove;shotMove=null;clearTimeout(move.timer);
    view=targetView(shot);
    if(paintNow&&!document.hidden&&!suspended)paint(performance.now());
    move.resolve();refresh();
  }
  function setShot(id,duration=0){
    if(id && id!=='evoScreen' && requestedBay)setBay(false,true);
    const tubeRide=id==='terminal'||shot==='terminal'||shotMove?.tubeRide;
    const from=inBay&&!shot&&!shotMove?bayFraming:view;
    if(shotMove){const old=shotMove;clearTimeout(old.timer);shotMove=null;old.resolve();}
    // Keep both the tube and the last slot within reach after retreating.
    if(!id&&shot==='terminal'&&vw<vh*.92&&!inBay){
      const [x,,w]=rack.box('disk-next');
      panCenter=(objects.terminal[0]+x+w)*.5;
      updateView();view=from;
    }
    shot=id;
    if(!duration||!effects||suspended||document.hidden){
      view=targetView(id);
      if(!suspended&&!document.hidden){
        const t=performance.now();
        diskState=window.PPKDiskDrive.state(t);paint(t);
      }
      refresh();return Promise.resolve();
    }
    return new Promise(resolve=>{
      shotMove={tubeRide,from:{...from},to:targetView(id),start:performance.now(),duration,resolve,
        // Watchdog for a stopped RAF only. A late frame is still a frame:
        // the glass should stay attached until the last pose is painted.
        timer:setTimeout(finishShot,duration+2500,true)};
      refresh();
    });
  }
  function glideView(from,to,k){
    if(shotMove?.tubeRide){
      // Logarithmic magnification about the tube; pan independently so a
      // phone starting off-axis centres the glass early in the approach.
      const scale=from.scale*(to.scale/from.scale)**k;
      const pan=shot==='terminal'?k*(2-k):k*k;
      const x=lerp(from.x+crt.x*from.scale,to.x+crt.x*to.scale,pan)-crt.x*scale;
      const y=lerp(from.y+crt.y*from.scale,to.y+crt.y*to.scale,pan)-crt.y*scale;
      view={x,y,scale};
      return;
    }
    // Share one focal point among both plates. A mostly logarithmic
    // dolly keeps apparent velocity even on long approaches.
    const ds=to.scale-from.scale;
    const a=Math.abs(ds)<.001?k:lerp(k,from.scale*Math.expm1(k*Math.log(to.scale/from.scale))/ds,.67);
    view={x:lerp(from.x,to.x,a),y:lerp(from.y,to.y,a),scale:lerp(from.scale,to.scale,a)};
  }
  function advanceShot(t){
    if(shotMove){
      const p=clamp((t-shotMove.start)/shotMove.duration,0,1);
      glideView(shotMove.from,shotMove.to,timing.track(p));
      return p===1;
    }
  }
  function rounded(r, radius = 4) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(...r, Math.max(0, Math.min(radius,r[2]/2,r[3]/2)));
    else ctx.rect(...r);
  }
  function clipOutline(points) {
    ctx.beginPath();
    points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
    ctx.closePath();ctx.clip();
  }
  // Skip work on cropped layers in portrait mode, including warping the CRT
  // image to the curved glass. Keep all layers when the camera is in transit.
  function onDesk(x,y,w,h){
    return bayMoving || cabinet.busy() ||
      (view.x+x*view.scale<vw && view.x+(x+w)*view.scale>0 &&
       view.y+y*view.scale<vh && view.y+(y+h)*view.scale>0);
  }
  function drawScreen(t) {
    const r=layout.screen,[x,y,w,h]=r;
    if(onDesk(x,y,w,h)){
      ctx.save();clipOutline(layout.screenOutline);
      if(video)tube.draw(ctx,video,t,tracking,ambient());
      if(ambient()) {
        const range=(t*.00022)%1, bandY=y+(h+18)*range-14;
        const beam=ctx.createLinearGradient(0,bandY,0,bandY+12);
        beam.addColorStop(0,'rgba(170,221,198,0)');beam.addColorStop(.69,'rgba(191,245,216,.075)');beam.addColorStop(1,'rgba(170,221,198,0)');
        ctx.fillStyle=beam;ctx.fillRect(x,bandY,w,12);
      }
      ctx.restore();
    }
    if(boot && layout.terminalScreen && window.drawPPKBoot){
      ctx.save();
      clipOutline(layout.terminalOutline);
      window.drawPPKBoot(bootContext,effects?Math.max(0,t-bootStart)*.001:0,384,256);
      ctx.drawImage(bootCanvas,...layout.terminalScreen);
      ctx.restore();
    }
  }
  // The knobs, channel markings and grille share the CRT's projected face.
  const dial=document.createElement('canvas');
  dial.width=dial.height=184;
  {
    const g=dial.getContext('2d');g.translate(92,92);
    for(const [r,tone] of [[91,'#101210'],[85,'#a69b83'],[81,'#363730'],[65,'#131816'],[60,'#4e4f43'],[56,'#2c302b']]){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=tone;g.fill();
    }
    for(let i=0;i<42;i++){g.rotate(Math.PI/21);g.fillStyle='#141812';g.fillRect(-2,67,4,14);}
    g.fillStyle='#ddd0ac';g.fillRect(-5,-81,10,49);
  }
  // The desk photographs already include spill from the tube. Match the
  // live decals to it and interpolate them with the same lamp transition.
  // In the left-hand view bit 1 is the EVO lamp and bit 2 the desk lamp.
  function mediaLight(tv,bits=displayBits,bay=false){
    const level=mask=>!bay&&lightFade
      ?lerp(Number(!!(lightFade.from&mask)),Number(!!(lightBits&mask)),lightFade.mix)
      :Number(!!(bits&mask));
    const opening=bay?Number(!(bits&8)):1-curtainAmount;
    const tube=video&&!lowPower&&(effects||video.paused)?rgb[3]:2.35;
    const lamp=level(bay?2:1),far=level(bay?1:2);
    return Math.min(1,.065+.24*opening+.58*level(4)+
      (tv?.36:.74)*lamp+(tv?.09:.035)*far+(tv?.108:.013)*tube);
  }
  function shadePrint(g,w,h,light){
    g.save();g.globalAlpha*=1-light;g.fillStyle='#020404';g.fillRect(0,0,w,h);g.restore();
  }
  function drawTuner(){
    if(!onDesk(495,311,383,268))return;
    const light=mediaLight(true);
    ctx.save();ctx.transform(.191,.004,.004,.211,780,329);
    ctx.drawImage(vhs.tuner,0,0);
    for(const [y,r,a] of [[190,90,.33],[418,66,4.76*(dialLevel-.5)]]){
      ctx.save();ctx.translate(180,y);ctx.rotate(a);
      ctx.drawImage(dial,-r,-r,2*r,2*r);ctx.restore();
    }
    shadePrint(ctx,360,1180,light);
    ctx.fillStyle=video&&!video.paused?'#8befb2':'#ff9a47';
    ctx.beginPath();ctx.arc(302,565,10,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.save();ctx.transform(.219,.007,.003,.218,514,540);
    ctx.drawImage(vhs.badge,0,0);shadePrint(ctx,1180,84,light);ctx.restore();
    ctx.save();clipOutline(layout.screenOutline);ctx.globalAlpha*=light;
    const shine=ctx.createLinearGradient(527,362,611,512);
    shine.addColorStop(0,'#e1fff725');shine.addColorStop(.48,'#ecfff80b');shine.addColorStop(1,'#ffffff00');
    ctx.fillStyle=shine;ctx.fillRect(492,342,298,213);ctx.restore();
  }
  function frameIndex(id,t) {
    const m=travel.find(move=>move.id===id);
    if(!m || t < m.start)return m?m.from:(id===inserted?1:0);
    const amount=clamp((t-m.start)/m.duration,0,1);
    return m.from+(m.to-m.from)*amount;
  }
  const assetURL = name => {
    const embedded = window.PPK_ROOM_ASSETS?.[name];
    if (embedded) return embedded;
    const revisedCabinet = name.startsWith('env-cabinet-') && /^https?:$/.test(location.protocol);
    return 'media/' + name + (revisedCabinet ? '?v=13' : '');
  };
  const cache=new Map(),curtainCache=new Map();
  let lightBits=7, displayBits=7, curtainClosed=false, curtainAmount=0;
  let curtainMove=null,lightFade=null,lastState=null;
  let bounceAt=-1,bounceMask=-1,bounceVideo=null,bounceTime=-1,bounceReady=false;
  const rgb=[0,0,0,0,0,0];
  const lightLayouts=layout.lightMask;
  let glowLayers=null;
  function loadAsset(name){
    const img=new Image();
    img.addEventListener('load',refresh,{once:true,signal});
    img.src=assetURL(name);
    return img;
  }
  const cabinet=window.makeCabinetPhoto({ctx,load:loadAsset,refresh,viewport:()=>({w:vw,h:vh}),
    lighting:()=>({bits:lightBits,curtains:curtainClosed})});
  function setCabinet(open,instant=false){
    if(open && requestedBay)setBay(false,true);
    selected=null;canvas.style.cursor='';
    cabinet.setOpen(open,instant||!effects||document.hidden);
    refresh();
  }
  function stateFor(bits){
    if(cache.has(bits)){
      const existing=cache.get(bits);
      if(ambient() && !existing.detail)existing.detail=loadAsset('env-detail-'+bits+'.webp');
      return existing;
    }
    if(bits===7 && !emptyDesk.src){
      emptyDesk.src=window.PPK_DESK_EMPTY || 'media/desk-empty.jpg';
      spriteSheet.src=window.PPK_TRANSPORT_SPRITES || 'media/transport.webp';
    }
    const bundle={
      bits, photo:bits===7?emptyDesk:loadAsset('env-room-'+bits+'.webp'),
      sprites:bits===7?spriteSheet:loadAsset('env-motion-'+bits+'.webp'),
      detail:ambient()?loadAsset('env-detail-'+bits+'.webp'):null
    };
    cache.set(bits,bundle);
    const retain=[bits,displayBits,displayBits|8,lightBits,lightBits|8,lastState?.bits];
    if(cache.size>(lowPower?2:5))for(const key of cache.keys())if(!retain.includes(key))cache.delete(key);
    return bundle;
  }
  function curtainSheet(bits){
    if(!curtainCache.has(bits)){
      curtainCache.clear();curtainCache.set(bits,loadAsset('env-curtain-'+bits+'.webp'));
    }
    return curtainCache.get(bits);
  }
  // Neutral continuation of the bench and wall, rendered beyond the old
  // left crop with the station removed. Four lamp/ceiling combinations.
  const deskEdge=loadAsset('evo-desk-37.webp'),turn=loadAsset('evo-turn-37.webp');
  const tracked=()=>hasImage(turn)&&hasImage(deskEdge);
  const evoLayer=(width,height)=>Object.assign(document.createElement('canvas'),{width,height}).getContext('2d');
  // The clean bench was photographed with daylight through the curtains.
  // Keep the lamp's pool, remove that daylight at night and feather the
  // seams into the live wall and floor. Only run when changing exposure.
  const benchMasks=[];
  function benchMask(close,w,h){
    const mask=evoLayer(w,h);
    const rects=close?[[237,60,454,256,42],[691,207,90,109,18],[155,333,626,183,28],[207,293,574,63,18]]:
      [[0,0,152,h,108],[120,311,245,117,35],[361,407,31,13,9]];
    mask.globalCompositeOperation='lighter';mask.globalAlpha=1/32;
    for(let i=0;i<32;i++){
      mask.beginPath();
      for(const [x,y,w,h,reach] of rects){
        const pad=reach*(.5-.5*Math.cos(Math.PI*i/32));
        mask.rect(x-pad,y-pad,w+2*pad,h+2*pad);
      }
      mask.fill();
    }
    return mask.canvas;
  }
  function cleanBench(close,lamp,ceiling,closed){
    const w=close?800:400,h=close?540:720;
    const g=evoLayer(w,h);
    g.drawImage(deskEdge,(Number(lamp)+(close?0:2*ceiling))*w,close?720+ceiling*h:0,w,h,0,0,w,h);
    if(closed){
      const x=close?167:132,y=close?272:364;
      const dark=g.createRadialGradient(x,y,36,x,y,close?330:190);
      const tint=ceiling?'#bfaaa0':close?'#44291f':'#311916';
      dark.addColorStop(0,lamp?'#fff':tint);dark.addColorStop(1,tint);
      g.globalCompositeOperation='multiply';g.fillStyle=dark;g.fillRect(0,0,w,h);
    }
    g.globalCompositeOperation='destination-in';
    g.drawImage(benchMasks[+close]??=benchMask(close,w,h),0,0);
    return g.canvas;
  }
  const benchEnds=[];
  function homeStationPatch(bundle){
    if(tracked())return null;
    const variant=Number(stationLamp)+2*Number(accepted);
    const tile=layout.stationVariants?.[bundle.bits]?.[variant];
    if(!tile)return null;
    bundle.station??=loadAsset('env-station-'+bundle.bits+'.webp');
    return tile;
  }
  const stateReady=state=>hasImage(state.photo)&&hasImage(state.sprites);
  async function present(){
    if(requestedBay){
      const target=bayState();
      await decodeBay(target);
      if(requestedBay){
        inBay=true;
        await new Promise(resolve=>requestAnimationFrame(t=>{paint(t);resolve();}));
        return;
      }
    }
    const state=stateFor(lightBits+(curtainClosed?8:0));
    const images=[state.photo,state.sprites];
    if(ambient())images.push(state.detail);
    await Promise.all([deskEdge,turn].map(img=>img.decode().catch(()=>{})));
    if(homeStationPatch(state))images.push(state.station);
    await Promise.all(images.map(img=>img.decode().catch(error=>{
      if(img!==state.detail&&!hasImage(img))throw error;
    })));
    await new Promise(resolve=>requestAnimationFrame(t=>{paint(t);resolve();}));
  }
  // The atlas includes reflection from the standby card. On a dark video
  // attenuate the tape labels without painting over their transparent edges.
  const shell=document.createElement('canvas');
  shell.width=Math.max(...tapeNames.map(id=>layout.transport[id][0][4]));
  shell.height=Math.max(...tapeNames.map(id=>layout.transport[id][0][5]));
  const shellInk=shell.getContext('2d');
  function drawShell(sheet,light,u,v,w,h,x,y,dw=w,dh=h){
    if(light>=1){ctx.drawImage(sheet,u,v,w,h,x,y,dw,dh);return;}
    shellInk.globalCompositeOperation='copy';
    shellInk.drawImage(sheet,u,v,w,h,0,0,w,h);
    shellInk.globalCompositeOperation='source-atop';
    shadePrint(shellInk,w,h,light);
    ctx.drawImage(shell,0,0,w,h,x,y,dw,dh);
  }
  function drawTapes(t,state){
    if(!state||!onDesk(370,488,523,190))return;
    const first=travel[0],phase=first?frameIndex(first.id,t):0;
    const gate=first?vhs.pose(phase).gate:0;
    ctx.save();ctx.transform(.199,.0085,.004,.201,495,579);
    ctx.drawImage(vhs.trim,0,0);
    if(gate>0){
      for(const x of [203,860]){
        ctx.fillStyle='#857d67';ctx.fillRect(x,136,35,10);
        ctx.fillStyle='#242824';ctx.fillRect(x+4,84,25,48);
      }
    }
    ctx.drawImage(vhs.door,196,44,704,Math.max(7,122*Math.cos(1.568*gate)));
    transportKeys.update(()=>{},t);
    for(const {id,depth} of transportKeys.strokes){
      const x=vhs.keys[id];
      ctx.fillStyle='#1a1914';ctx.fillRect(x-66,65,132,90);
      ctx.drawImage(vhs.caps[id],x-66+depth*4,48+depth*14,132-depth*8,98-depth*13);
    }
    const light=mediaLight(true);
    shadePrint(ctx,1890,226,.84*light);
    tapeMeter.update(video,first?(first.to?'▼':'▲'):null,windKey==='forward'?1:windKey?-1:0);
    ctx.globalAlpha*=.75;ctx.drawImage(tapeMeter.canvas,1110,49,388,94);
    ctx.restore();
    if(!hasImage(state.sprites))return;
    const reflected=video&&!lowPower&&(effects||video.paused)?Math.min(1,light*2.5+.04):1;
    // Keep the cassette continuous even on a 120 Hz display. Only the free
    // shell is sampled from the atlas. The fixed slot lip occludes its back.
    for(const id of tapeNames)if(id!==(first?.id||inserted)){
      const [u,v,x,y,w,h]=layout.transport[id][0];
      drawShell(state.sprites,reflected,u,v,w,h,x,y);
    }
    if(first&&phase<1){
      const id=first.id,p=phase;
      const [u,v,x,y,w,h]=layout.transport[id][0];
      const {reach,lift,offset}=vhs.pose(p);
      const dx=.377-offset;
      const left=x+(491-x)*reach+dx*95,top=y+(605-y)*reach-lift*56-dx*66;
      ctx.save();
      if(p>=.34){
        ctx.beginPath();ctx.moveTo(359,584);ctx.lineTo(673,598);
        ctx.lineTo(676,616);ctx.lineTo(700,675);ctx.lineTo(359,675);ctx.closePath();ctx.clip();
      }
      drawShell(state.sprites,reflected,u,v,w,h,left,top,w+(156-w)*reach-dx*10,h+(39-h)*reach-dx*6);
      ctx.restore();
    }
  }
  // The plates include steady illumination. Add only the changing bloom
  // and a little reflected amber on the worktop. Reuse a single soft mask.
  const oilGlow=document.createElement('canvas');
  oilGlow.width=oilGlow.height=128;
  {
    const c=oilGlow.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffdea4');g.addColorStop(.2,'#ffad5f85');
    g.addColorStop(.6,'#ff87241d');g.addColorStop(1,'#ff761100');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }
  function wickLight(t,x,y,index){
    const a=ctx.globalAlpha,wave=lightModel.draft(t*.001,index);
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=a*(.20+.095*wave);
    ctx.drawImage(oilGlow,x-70,y-70+4*wave,140,140);
    ctx.globalAlpha=a*(.075+.05*wave);
    ctx.drawImage(oilGlow,x-177,y+22,354,84);
    ctx.restore();
  }
  function drawState(t,bundle){
    ctx.drawImage(bundle.photo,0,0,width,height);
    if(tracked() && onDesk(-392,0,600,height)){
      const variant=Number(stationLamp)+(bundle.bits&12);
      const edge=benchEnds[variant]??=cleanBench(false,stationLamp,!!(bundle.bits&4),bundle.bits&8);
      ctx.save();ctx.scale(-1,1);
      ctx.drawImage(bundle.photo,0,0,96,height,0,0,168,height);ctx.restore();
      ctx.drawImage(edge,-392,0,600,height);
    }
    const patch=homeStationPatch(bundle);
    if(patch && hasImage(bundle.station)){
      const [sx,sy,x,y,w,h]=patch;
      if(onDesk(x,y,w,h))ctx.drawImage(bundle.station,sx,sy,w,h,x,y,w,h);
    }
    if(!hasImage(bundle.detail) || !ambient())return;
    const phase=Math.floor(t/86)%(2*layout.flutterFrames-2);
    const fi=Math.min(phase,2*layout.flutterFrames-2-phase);
    for(const [id,entry] of Object.entries(layout.flutter)){
      if(id==='lampLeft'&&!(bundle.bits&1)||id==='lampRight'&&!(bundle.bits&2))continue;
      const [x,y,w,h]=entry.rect;
      if(!onDesk(x,y,w,h))continue;
      // A closer camera can otherwise sample a bright line from the
      // adjacent lamp tile along its upper or lower edge.
      ctx.drawImage(bundle.detail,(fi%5)*w+.5,entry.y+Math.floor(fi/5)*h+.5,w-1,h-1,x+.5,y+.5,w-1,h-1);
    }
    if(bundle.bits&1&&onDesk(199,492,354,176))wickLight(t,376,562,0);
    if(bundle.bits&2&&onDesk(1173,516,354,176))wickLight(t,1350,586,1);
    if(bundle.bits&4&&onDesk(712,53,264,264)){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=.18;
      ctx.drawImage(oilGlow,712,53,264,264);ctx.restore();
    }
  }
  function drawCurtainPose(t,bits,p){
    const mask=bits+(p>=.5?8:0), state=stateFor(mask);
    if(!stateReady(state))return false;
    const blending=p>.001&&p<.999;
    if(!blending){drawState(t,state);lastState=state;return true;}
    const open=stateFor(bits),shut=stateFor(bits|8),strip=curtainSheet(bits);
    if(!stateReady(open)||!stateReady(shut)||!hasImage(strip)){
      drawState(t,state);lastState=state;return true;
    }
    drawState(t,open);
    const baseAlpha=ctx.globalAlpha;
    ctx.globalAlpha=baseAlpha*p;drawState(t,shut);ctx.globalAlpha=baseAlpha;
    const {rect:[x,y,w,h],steps,columns}=layout.curtainStrip;
    const value=p*steps,frame=Math.floor(value);
    function tile(n){
      if(n===0||n===steps){
        ctx.drawImage(n===0?open.photo:shut.photo,x,y,w,h,x,y,w,h);
      }else{
        const i=n-1;ctx.drawImage(strip,(i%columns)*w,Math.floor(i/columns)*h,w,h,x,y,w,h);
      }
    }
    tile(frame);ctx.globalAlpha=baseAlpha*(value-frame);tile(frame+1);
    ctx.globalAlpha=baseAlpha;lastState=state;return true;
  }
  function drawBounce(t,bundle){
    if(lowPower||!video||(!effects&&!video.paused)||!bundle||!window.PPK_PHOSPHOR||!lightLayouts)return;
    // Still mode needs the mask only on pause. A static frame costs no
    // continuous video readback and erases the light baked into the photo.
    bundle.detail??=loadAsset('env-detail-'+bundle.bits+'.webp');
    if(!hasImage(bundle.detail))return;
    glowLayers??=['multiply','screen'].map(operation=>{
      const canvas=document.createElement('canvas');canvas.width=lightLayouts.w;canvas.height=lightLayouts.h;
      return {canvas,ctx:canvas.getContext('2d'),operation,enabled:false};
    });
    const ready=video.readyState>=2&&!video.seeking;
    const due=video.paused?bounceTime!==video.currentTime:t-bounceAt>=115;
    if(due||ready!==bounceReady||bounceMask!==bundle.bits||bounceVideo!==video||bounceAt<0){
      bounceReady=ready;
      bounceAt=t;bounceTime=video.currentTime;bounceMask=bundle.bits;bounceVideo=video;
      window.PPK_PHOSPHOR.sample(video,rgb,true);
      const idle=[.49,.90,.84];
      const deltas=idle.map((v,i)=>rgb[i]*rgb[3]-v*2.35);
      for(const g of glowLayers){
        const c=g.ctx,{w:mw,h:mh,y}=lightLayouts;
        const channels=deltas.map(value=>g.operation==='multiply'
          ?Math.round(255-Math.min(200,Math.max(0,-value*70)))
          :Math.round(Math.min(230,Math.max(0,value*64))));
        g.enabled=g.operation==='multiply'?channels.some(n=>n<252):channels.some(n=>n>3);
        if(!g.enabled)continue;
        c.globalCompositeOperation='copy';
        c.drawImage(bundle.detail,0,y,mw,mh,0,0,mw,mh);
        c.globalCompositeOperation='source-in';
        c.fillStyle='rgb('+channels.join(',')+')';c.fillRect(0,0,mw,mh);
      }
    }
    ctx.save();
    for(const g of glowLayers)if(g.enabled){
      ctx.globalCompositeOperation=g.operation;ctx.drawImage(g.canvas,0,0,width,height);
    }
    ctx.restore();
  }
  function setLighting(values,instant=false){
    stationLamp=values.lampEvo!==false;
    const bits=(values.lampLeft?1:0)|(values.lampRight?2:0)|(values.ceilingSwitch?4:0);
    if(bits!==lightBits){
      const previous=lightBits,turningBack=lightFade&&bits===lightFade.from;
      const ceiling=!!((bits^previous)&4),on=!!(bits&~previous);
      lightBits=bits;
      if(!instant)stateFor(bits+(curtainClosed?8:0));
      const initial=turningBack?1-lightFade.mix:0;
      const duration=1000*lightModel.duration(ceiling,on)*Math.sqrt(1-initial);
      lightFade=instant||!effects||!duration?null:{from:turningBack?previous:displayBits,
        start:null,ceiling,on,initial,mix:initial,duration};
    }
    if(instant)displayBits=bits;
    refresh();
  }
  function setCurtains(value,instant=false){
    value=!!value;
    if(value===curtainClosed&&!instant)return;
    curtainClosed=value;
    const target=Number(value);
    stateFor(lightBits+(value?8:0));
    if(instant||!effects||Math.abs(target-curtainAmount)<.002){
      curtainAmount=target;curtainMove=null;
    }else{
      stateFor(lightBits);stateFor(lightBits|8);curtainSheet(lightBits);
      curtainMove={from:curtainAmount,to:target,start:null,duration:timing.curtainMs(Math.abs(target-curtainAmount))};
    }
    refresh();
  }
  // The baked fan and cloth already move in the detail atlas. Add the two
  // rigid, foreshortened enamel trims once, on top of any lighting blend.
  let heaterTrim;
  function drawHeaterTrim(){
    if(!onDesk(1490,542,362,334)||!window.paintHeaterTrim)return;
    if(!heaterTrim){
      heaterTrim=document.createElement('canvas');
      heaterTrim.width=362;heaterTrim.height=334;
      const c=heaterTrim.getContext('2d');
      // Fixed jacket vents and incandescent pilot, matched to the same plate.
      c.save();c.translate(318,116);c.rotate(-.05);
      for(let j=0;j<6;j++){
        c.translate(2-j*.19,7.3);
        c.fillStyle='#080402c9';c.fillRect(0,0,27,2);
        c.fillStyle='#8a26094d';c.fillRect(-1,-1,26,1);
        c.fillStyle='#b7411e77';c.fillRect(-1,-1,2,2);
      }
      c.restore();
      const pilot=c.createRadialGradient(233,28,2,233,28,8);
      pilot.addColorStop(0,'#ffb566');pilot.addColorStop(.38,'#ff6a1a48');pilot.addColorStop(1,'#ff610000');
      c.fillStyle=pilot;c.fillRect(225,20,16,16);
      c.setTransform(.465,.107,-.072,.467,166,168);
      c.translate(-300,-300);window.paintHeaterTrim(c,-25);
      // The ribbons pass in front of the rim. Feather two notches at their
      // fixed tie points so their baked animation stays in the foreground.
      c.resetTransform();c.globalCompositeOperation='destination-out';
      for(const [x,y] of [[104,54],[255,81]]){
        const shade=c.createRadialGradient(x,y,7,x,y,18);
        shade.addColorStop(0,'#000');shade.addColorStop(1,'#0000');
        c.fillStyle=shade;c.fillRect(x-18,y-18,36,36);
      }
    }
    ctx.drawImage(heaterTrim,1490,542);
  }
  function advanceEnvironment(t){
    if(curtainMove){
      const m=curtainMove;
      if(stateReady(stateFor(lightBits))&&stateReady(stateFor(lightBits|8))&&hasImage(curtainSheet(lightBits))){
        if(m.start===null)m.start=t;
        const u=Math.max(0,Math.min(1,(t-m.start)/m.duration));
        curtainAmount=m.from+(m.to-m.from)*timing.glide(u,.36);
        if(u===1)curtainMove=null;
      }
    }
    const next=stateFor(lightBits+(curtainAmount>=.5?8:0));
    if(!stateReady(next)){
      if(lastState&&stateReady(lastState))drawState(t,lastState);
      else if(lightBits===7&&!curtainClosed&&hasImage(poster))ctx.drawImage(poster,0,0,width,height);
      return;
    }
    if(lightFade&&lightFade.from!==lightBits && !curtainMove){
      lightFade.start??=t;
      const p=clamp((t-lightFade.start)/lightFade.duration,0,1);
      const amount=lightModel.rise(p,lightFade.ceiling,lightFade.on);
      const u=lightFade.mix=lerp(lightFade.initial,1,amount);
      const previous=stateFor(lightFade.from+(curtainAmount>=.5?8:0));
      if(u<1 && stateReady(previous)){
        drawState(t,previous);ctx.globalAlpha=u;drawState(t,next);ctx.globalAlpha=1;
        lastState=next;return;
      }
    }
    displayBits=lightBits;lightFade=null;
    drawCurtainPose(t,displayBits,curtainAmount);drawBounce(t,lastState);
  }
  function snow(t) {
    const r = layout.window;
    if (!r || !layout.windowPanes?.length || !onDesk(...r)) return;
    const [x,y,w,h] = r;
    ctx.save();
    if(windowMask)ctx.clip(windowMask);
    else {ctx.beginPath();for(const pane of layout.windowPanes)ctx.rect(...pane);ctx.clip();}
    if(curtainAmount>0){
      // Use the tighter of the two neighbouring photographed openings: snow
      // must stay behind the nearer fabric even as the strip frames dissolve.
      const steps=layout.curtainStrip.steps;
      const covered=Math.min(1,Math.ceil(curtainAmount*steps)/steps+.035);
      if(covered===1){ctx.restore();return;}
      ctx.beginPath();ctx.rect(x+w*covered*.5,y,w*(1-covered),h);ctx.clip();
    }
    paintSquall??=window.PPKSquall?.makePlate(ctx);
    paintSquall?.(t*.001,x,y,w,h);
    ctx.restore();
  }
  let stationAtlas;
  function bayState(){
    const bits=Number(stationLamp)|(lightBits&1?2:0)|(lightBits&4)|(curtainClosed?8:0);
    if(!bayCache.has(bits)){
      bayCache.set(bits,{bits, photo:loadAsset('env-evo-room-'+bits+'.webp'),
        sprites:stationAtlas??=loadAsset('evo-atlas-37.webp')});
      if(bayCache.size>2)for(const k of bayCache.keys()){
        if(k!==bits && k!==lastBay?.bits){bayCache.delete(k);break;}
      }
    }
    const bundle=bayCache.get(bits);
    if(vw*9<vh*16 && !bundle.border)bundle.border=loadAsset('env-evo-border-'+bits+'.webp');
    return bundle;
  }
  function decodeBay(bundle){
    return Promise.all([bundle.photo,bundle.sprites].map(img=>img.decode()));
  }
  // Portrait margins are optional. A late margin must never hide the station.
  function bayReady(bundle){return stateReady(bundle);}
  function snapshotLayer(){
    const still=document.createElement('canvas');still.width=layer.width;still.height=layer.height;
    still.getContext('2d').drawImage(layer,0,0);return still;
  }
  function tiltIndex(id,count){
    return Math.round((antennaAngles[id]+1)*.5*(count-1));
  }
  function antennaPose(id){
    const poses=bayLayout?.antennaPoses?.[id];
    return poses?.[tiltIndex(id,poses.length)];
  }
  function bayHull(id){
    return antennaPose(id)?.hull || (stationProgress>.61?bayLayout.acceptedHulls?.[id]:null) || bayLayout.hulls?.[id];
  }
  function bayBox(id){
    if(bayAudio[id])return bayAudio[id];
    if(deckAreas[id])return deckBox(id,bayFace);
    return antennaPose(id)?.rect || (stationProgress>.61 ? bayLayout?.acceptedObjects?.[id] : null) || bayLayout?.objects?.[id];
  }
  function bayAnchor(id){
    if(id==='radio')return [1019,441];
    const r=bayBox(id);
    if(!r || !bayLayout)return null;
    const a=antennaPose(id)?.anchor || (stationProgress>.61?bayLayout.acceptedAnchors?.[id]:null)||bayLayout.anchors?.[id];
    return a||[r[0]+r[2]/2,r[1]+r[3]/2];
  }
  function setBay(open,instant=false){
    open=!!open;
    if(!bayLayout || (requestedBay===open && !(instant&&bayMoving)))return;
    const ticket=++bayTicket;
    requestedBay=open; bayPending=false; bayMoving=null;bayLightFade=null;
    hingeTick=0;
    if(open)window.PPKEvoProjection.setCabinet?.(0);
    window.dispatchEvent(new CustomEvent('ppkbaychange',{detail:open}));
    window.roomGame?.cancel(); window.roomGame?.hover(null);
    selected=null;canvas.style.cursor='';
    const arrive=()=>{
      if(ticket!==bayTicket)return;
      if(open && !instant){
        const next=bayState();
        if(!bayReady(next)){
          bayPending=true;
          decodeBay(next).then(arrive,()=>{
            if(ticket!==bayTicket)return;
            bayPending=false;requestedBay=false;bayCache.delete(next.bits);
            if(!hasImage(stationAtlas))stationAtlas=null;
            window.dispatchEvent(new CustomEvent('ppkbaychange',{detail:false}));refresh();
          });
          return;
        }
      }
      bayPending=false;
      if(inBay!==open && effects && !instant && !document.hidden && layer.width){
        bayMoving={start:null,enter:open};
      }
      inBay=open;
      if(open){bayPan=null;updateBayFraming();}
      else updateView();
      refresh();
    };
    arrive();
  }
  function setEvo(value, instant=false,from){
    value=!!value;
    if(accepted===value&&!instant&&!Number.isFinite(from))return;
    accepted=value;
    screenGleam=0;bayLightFade=null;
    if(Number.isFinite(from))stationProgress=clamp(from,0,1);
    const to=Number(value);
    if(instant||!effects||Math.abs(to-stationProgress)<.0001){
      stationProgress=to;stationMotion=null;hingeTick=0;
    }else stationMotion={from:stationProgress,to,start:performance.now(),approach:value&&!stationProgress&&(bayMoving?.enter||bayPending),duration:Math.abs(to-stationProgress)*(window.PPK_EVO_TRAVEL_MS||4600)};
    refresh();
  }
  function drawTile(g,img,tile){
    if(!tile)return;
    const [sx,sy,x,y,w,h]=tile;g.drawImage(img,sx,sy,w,h,x,y,w,h);
  }
  // The status display and interactive projection share state with WebGL.
  // Only the moving components are baked into the transparent workbench atlas.
  function drawEvoScreen(g,t){
    if(!monitor.power || (stationProgress<=.57 && t>=monitor.until))return;
    PPKEvoDisplay.paint(stationProgress,ambient());
    const target=Number(selected==='evoLCD');
    const dt=Math.min(80,Math.max(0,t-screenPaintedAt));screenPaintedAt=t;
    screenGleam=ambient()?target+(screenGleam-target)*Math.exp(-dt/70):target;
    const picture=PPKEvoDisplay.canvas,[tl,tr,bl,br]=bayLayout.glass;
    g.save();
    g.beginPath();g.moveTo(...tl);g.lineTo(...tr);g.lineTo(...br);g.lineTo(...bl);g.closePath();
    g.save();g.clip();
    g.globalAlpha=.84+screenGleam*.16;
    g.transform((br[0]-bl[0])/picture.width,(br[1]-bl[1])/picture.width,
      (bl[0]-tl[0])/picture.height,(bl[1]-tl[1])/picture.height,tl[0],tl[1]);
    g.drawImage(picture,0,0);
    g.restore();
    g.lineJoin='round';g.strokeStyle='#7affa9';g.globalAlpha=.24+screenGleam*.55;
    g.lineWidth=1+screenGleam;
    g.shadowColor='#29fcab';g.shadowBlur=screenGleam*11;
    g.stroke();g.restore();
  }
  // The original room plates include a fixed cabinet and drive. Cache a
  // clean plate once per lighting change. Fade the join along the wood grain.
  let plateSource,plate;
  function bayPlate(photo,bits){
    if(photo===plateSource)return plate;
    plateSource=photo;
    plate??=Object.assign(document.createElement('canvas'),{width:1280,height:720});
    const c=plate.getContext('2d');
    c.drawImage(photo,0,0,1280,720);
    if(hasImage(deskEdge)){
      // The old blue body must never show through as the new rig turns.
      // Keep the window and work light from the live lighting variant.
      c.drawImage(cleanBench(true,bits&1,!!(bits&4),bits&8),160,120);
    }else{
      c.drawImage(photo,437,198,33,164,470,198,33,164);
      c.drawImage(photo,550,197,27,178,580,198,27,178);
      c.drawImage(photo,852,304,87,82,648,304,196,82);
      plateSource=null;
    }
    function grain(x,y,w,h,dx,dy,sw){
      const strip=Object.assign(document.createElement('canvas'),{width:w,height:h});
      const g=strip.getContext('2d');
      g.drawImage(photo,dx,dy,sw,h,0,0,w,h);
      g.globalCompositeOperation='destination-in';
      for(const ramp of [g.createLinearGradient(0,0,w,0),g.createLinearGradient(0,0,0,h)]){
        ramp.addColorStop(0,'#0000');ramp.addColorStop(.125,'#000');
        ramp.addColorStop(.875,'#000');ramp.addColorStop(1,'#0000');
        g.fillStyle=ramp;g.fillRect(0,0,w,h);
      }
      c.drawImage(strip,x,y);
    }
    grain(1063,566,88,55,1041,517,85);
    grain(850,607,300,75,905,494,171);
    return plate;
  }
  function updateHinge(t){
    const p=stationProgress;
    const opening=monitor.power&&monitor.hinge || p<1&&p>.62&&hingeLevel>0;
    const desired=monitor.manual&&monitor.power?1:opening?clamp((p-.62)/.38,0,1):0;
    const dt=clamp((t-hingeTick)*.001,0,.1);
    if(!hingeTick||!effects||stationMotion)hingeLevel=desired;
    else hingeLevel+=clamp(desired-hingeLevel,-dt*.89,dt*.89);
    hingeMoving=Math.abs(desired-hingeLevel)>.0001;
    hingeTick=t;
    if(ambient()&&hingeLevel>.98)orbit=(orbit+dt*.42/(Math.PI*2))%1;
  }
  // The cut-outs are studio photographs. Light only the cut-out, leaving
  // the bench, screen and phosphor in their own lighting passes.
  const evoClose=evoLayer(600,524),evoWide=evoLayer(416,320);
  function shadeEvo(g,x,y,w,h,left,right,ceiling,sky){
    const shadow=g.createLinearGradient(x,y,x+w,y);
    for(const f of [0,.5,1]){
      const fill=.049+.033*f+.42*ceiling+(.046+.075*f)*sky;
      const level=fill+left*(.57-.47*f)+right*(.042+.27*f*f);
      shadow.addColorStop(f,'rgba(0,0,0,'+clamp(1-level,0,1)+')');
    }
    g.save();g.globalCompositeOperation='source-atop';
    g.fillStyle=shadow;g.fillRect(x,y,w,h);g.restore();
  }
  // Recover the three painted traces and the cup's lime inlay once per
  // pose. Slots follow distance along the back, round the bend and down
  // the front. Reuse the mask on every frame, including a camera blend.
  const evoMasks=new Map(),evoGlow=evoLayer(580,285);
  function evoInlay(g,img,tile,t,{bearing=-1,mode=0,cover}={}){
    const [sx,sy,x,y,w,h]=tile,wide=bearing>=0,body=tile===bayLayout.base;
    const key=wide?bearing*3+mode:tile;
    const ox=wide?100:0,oy=wide?64:0,mw=wide?252:w,mh=wide?234:h;
    let mask=evoMasks.get(key);
    if(mask===null)return;
    if(!mask){
      const source=Object.assign(document.createElement('canvas'),{width:mw,height:mh}).getContext('2d',{willReadFrequently:true});
      source.drawImage(img,sx+ox,sy+oy,mw,mh,0,0,mw,mh);
      // Some local file viewers allow drawing the atlas but deny readback.
      // Keep the room interactive and skip just the inlay for that pose.
      let image;
      try{image=source.getImageData(0,0,mw,mh);}
      catch(error){
        if(error.name!=='SecurityError')throw error;
        evoMasks.set(key,null);return;
      }
      const d=image.data;
      const bins=Array.from({length:wide||body?96:0},()=>[]),u=bearing/15;
      const rear=wide?159-17*u:34,bend=wide?163-6*u:65,end=wide?215+42*u:260;
      for(let j=0;j<mh;j++)for(let i=0;i<mw;i++){
        const n=(j*mw+i)*4,X=i+ox,Y=j+oy,r=d[n],v=d[n+1],b=d[n+2],a=d[n+3];
        d[n+3]=0;
        if(a<96)continue;
        const cup=wide?(Y>end+5||mode&&X>141&&X<193&&Y<rear):!body;
        if(cup){
          if(r>63&&v>76&&v>r*.97&&((r>b*.92&&v>b*1.12)||(wide&&v>185&&r>b*.82))){
            d[n]=188;d[n+1]=246;d[n+2]=92;
            d[n+3]=Math.min(190,v*.76);
          }
          continue;
        }
        if(Y<rear-2||Y>end||X<(wide?(Y<bend?160:229+50*u):(Y<bend?184:Y<124?505:460)))continue;
        const green=v>r*1.22&&v>b*1.035&&v>77,red=r>v*1.35&&r>b*1.4&&r>108;
        if(!green&&!red&&!(r>104&&v>84&&r>b*1.31&&v>b*1.28))continue;
        const phase=Y<bend?.54*(X-160)/(wide?176:388):.54+.46*(Y-bend)/(end-bend);
        bins[clamp(Math.round(phase*95),0,95)].push(n+3);
      }
      mask={image,bins};evoMasks.set(key,mask);
    }
    const {image,bins}=mask;
    for(let i=0;i<bins.length;i++){
      const d=Math.abs(i/bins.length-(t%6400)/6400);
      const glow=ambient()?Math.max(0,1-5*Math.min(d,1-d)):.33;
      const a=monitor.power?12+184*glow*glow*(3-2*glow):0;
      for(const index of bins[i])image.data[index]=a;
    }
    evoGlow.putImageData(image,0,0);
    if(cover){
      evoGlow.save();evoGlow.translate(-x,-y);
      evoGlow.globalCompositeOperation='destination-out';cover(evoGlow);evoGlow.restore();
    }
    g.save();g.globalCompositeOperation='screen';
    g.drawImage(evoGlow.canvas,0,0,mw,mh,x+ox,y+oy,mw,mh);g.restore();
  }
  function drawStation(g,b,t){
    const L=bayLayout,atlas=b.sprites,p=stationProgress;
    // The background is composed separately during the camera move.
    g.save();
    g.translate(618,552);g.rotate(.09);g.scale(1,.24);
    const shade=g.createRadialGradient(0,0,50,0,0,344);
    shade.addColorStop(0,'#000d');shade.addColorStop(.71,'#0009');shade.addColorStop(1,'#0000');
    g.fillStyle=shade;g.fillRect(-350,-350,700,700);g.restore();
    const dest=g;
    g=evoClose;
    g.clearRect(0,0,600,524);g.save();g.translate(-310,-170);
    const rotor=Math.round(hingeLevel*(L.rotor.length-1));
    const drive=clamp(p/.626,0,1)*(L.drive.length-1);
    // Interpolate projected positions between baked poses. The cap comes
    // to rest before the plug reaches its socket, in both directions.
    function move(tiles,n,inlay=false,target=g){
      const lo=Math.floor(n),hi=Math.ceil(n),i=Math.round(n);
      const a=tiles[lo],b=tiles[hi],[sx,sy,x,y,w,h]=tiles[i];
      const d=n-i,dx=d*(b[2]-a[2]+(b[4]-a[4])*.5),dy=d*(b[3]-a[3]+(b[5]-a[5])*.5);
      if(inlay){
        g.save();g.translate(dx,dy);evoInlay(g,atlas,tiles[i],t);g.restore();
        return;
      }
      if(y+h>620&&target===g){
        g.save();g.globalAlpha=clamp((y+h-620)/42,0,1);
        g.fillStyle='#070808b0';g.beginPath();
        g.ellipse(x+dx+w*.48,y+dy+h*.69,w*.48,h*.22,0,0,2*Math.PI);g.fill();g.restore();
      }
      target.drawImage(atlas,sx,sy,w,h,x+dx,y+dy,w,h);
    }
    for(const id of antennas)drawTile(g,atlas,antennaPose(id).tile);
    drawTile(g,atlas,L.base);
    drawTile(g,atlas,L.volume[Math.round(monitor.volume*(L.volume.length-1))]);
    if(!monitor.hinge)drawTile(g,atlas,L.folded);
    if(!monitor.power){drawTile(g,atlas,L.off);drawTile(g,atlas,L.dark);}
    for(const id of keys)if(keyDepths[id]>.35)drawTile(g,atlas,L.keys[id]);
    const cap=Math.min(drive,L.cap.length-1);
    // The deployed strut, shells and moving cup also occlude the light
    // travelling around the far side of the chassis.
    function hardware(target){
      drawTile(target,atlas,L.rotor[rotor]);
      if(rotor===L.rotor.length-1)drawTile(target,atlas,L.orbit[Math.floor(orbit*L.orbit.length)]);
      move(L.drive,drive,false,target);move(L.cap,cap,false,target);
    }
    hardware(g);
    shadeEvo(g,310,170,600,524,b.bits&1,!!(b.bits&2),!!(b.bits&4),!(b.bits&8));
    if(monitor.power){
      evoInlay(g,atlas,L.base,t,{cover:hardware});
      g.save();g.globalAlpha=.46;g.beginPath();g.arc(491,440,8,0,2*Math.PI);g.clip();drawTile(g,atlas,L.base);g.restore();
      if(hingeLevel>.87){
        const [lx,ly]=L.lens[rotor];
        g.save();g.beginPath();g.ellipse(lx,ly,13,9,0,0,2*Math.PI);g.clip();
        drawTile(g,atlas,L.rotor[rotor]);g.restore();
      }
    }
    move(L.drive,drive,true);move(L.cap,cap,true);
    g.restore();
    dest.drawImage(g.canvas,310,170);
    drawEvoScreen(dest,t);
  }
  function projectLens(x,y,zoom,k){
    if(stationProgress>.882 && hingeLevel>.87 && monitor.power && monitor.hinge){
      const level=clamp((hingeLevel-.87)/.13,0,1);
      window.PPKEvoProjection.place(currentBounds.left+x,currentBounds.top+y,
        level*level*(3-2*level),ambient(),zoom,k);
    }else window.PPKEvoProjection.hide();
  }
  function drawBay(t,backdrop=false){
    const state=bayState();
    if(bayReady(state))lastBay=state;
    const b=lastBay;
    if(!b)return;
    const f=currentBayView();
    ctx.translate(f.x,f.y);ctx.scale(f.scale,f.scale);
    const w=bayLayout.width,h=bayLayout.height;
    if(b.border&&hasImage(b.border)){
      const sw=b.border.naturalWidth,sh=b.border.naturalHeight/2,pad=sh*w/sw;
      ctx.drawImage(b.border,0,0,sw,sh,0,-pad,w,pad+.6);
      ctx.drawImage(b.border,0,sh,sw,sh,0,h-.6,w,pad+.6);
    }
    ctx.drawImage(bayPlate(b.photo,b.bits),0,0);
    // The old EVO photograph predates the recorder. Its display, transport
    // and tape have to stay live even through the approach to the station.
    drawRadio(true,b.bits);drawAudio(true,b.bits);
    if(ambient() && !curtainClosed && !(b.bits&8) && bayWindow &&
       f.x+f.scale*bayWindow[0]<vw && f.x+f.scale*bayWindow[2]>0 &&
       f.y+f.scale*bayWindow[1]<vh && f.y+f.scale*bayWindow[3]>0){
      ctx.save();
      if(bayWindowMask)ctx.clip(bayWindowMask);
      else{ctx.beginPath();for(const pane of bayPanes)ctx.rect(...pane);ctx.clip();}
      const [l,top,r,bottom]=bayWindow,sw=Math.max(1,r-l),sh=Math.max(1,bottom-top);
      paintSquall??=window.PPKSquall?.makePlate(ctx);
      paintSquall?.(t*.001,l,top,sw,sh);
      ctx.restore();
    }
    if(backdrop)return;
    drawStation(ctx,b,t);
    projectLens(f.x+bayLens[0]*f.scale,f.y+bayLens[1]*f.scale,f.scale/bayFraming.scale,1);
    if(ambient() && bayLayout.flame && (b.bits&1))wickLight(t,...bayLayout.flame,2);
    const rect=bayBox(selected);
    if(rect && !bayAudio[selected] && !deckAreas[selected] && !stationMotion && !focused && selected!=='evoScreen' && !keys.includes(selected)){
      ctx.save();
      if(!(b.bits&7))ctx.globalAlpha*=.18;
      const hull=bayHull(selected);
      if(hull?.length)clipOutline(hull);
      else{rounded(rect,Math.min(rect[2],rect[3])*.23);ctx.clip();}
      const [x,y,w,h]=rect,g=ctx.createLinearGradient(x,y,x+w,y+h*.15);
      g.addColorStop(0,'rgba(245,255,255,.018)');
      g.addColorStop(ambient() ? .5+.19*Math.sin(t*.0017) : .5,'rgba(245,255,255,.115)');
      g.addColorStop(1,'rgba(245,255,255,.025)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);ctx.restore();
    }
  }
  // Sixteen photographed bearings of the actual carriage. Each column has
  // a bare, docked and deployed pose. Register adjacent exposures about
  // the lens so the optical axis stays fixed even at fractional frame times.
  const lenses=[[252,100],[253,98],[254,96],[255,94],[255,92],[256,91],[256,91],[257,91],
    [258,91],[259,91],[260,91],[262,91],[263,90],[266,90],[268,89],[269,89]];
  const tileW=416,tileH=320;
  const blendSurface=Object.assign(document.createElement('canvas'),{width:tileW,height:tileH});
  const blendCtx=blendSurface.getContext('2d');
  let detailCtx;
  function travelCamera(t,k,cabinetPan=0){
    const to=bayFraming;
    let from=bayMoving?overview:view;
    if(cabinetPan){
      // Catch up with the cabinet film's tighter initial framing.
      const fit=Math.max(vw/width,vh/height)*1.012;
      const s=timing.track(cabinetPan);
      from={scale:lerp(from.scale,fit,s),x:lerp(from.x,(vw-width*fit)*.5-vw*.085,s),y:lerp(from.y,(vh-height*fit)*.5,s)};
    }
    const x=lerp(from.x-47.57*from.scale,to.x+629.22*to.scale,k);
    const y=lerp(from.y+530.44*from.scale,to.y+402.23*to.scale,k);
    const w=lerp(from.scale*578,to.scale*811,k);
    const mix=timing.track((k-.13)/.69);
    if(mix<1){
      ctx.save();
      const push=Math.max(1+1.35*k,x/(344*from.scale));
      ctx.translate(x,y);ctx.scale(push,push);
      ctx.translate(-from.x+47.57*from.scale,-from.y-530.44*from.scale);
      drawHome(t,from,(1-mix)*(1-cabinetPan));
      ctx.restore();
    }
    const dissolve=timing.track((k-.9)/.10);
    if(mix>0){
      ctx.save();
      // Pan the background more slowly than the foreground rig. The
      // incoming plate always covers the frame, including at mid-stroke.
      const rate=1+.37*(1-k);
      ctx.translate(vw,vh*.5);ctx.scale(rate,rate);ctx.translate(-vw,-vh*.5);
      ctx.globalAlpha=mix;
      if(to.x>0||to.y>0){
        ctx.fillStyle='#0b0f10';ctx.fillRect(0,0,vw,vh);
      }
      drawBay(t,true);
      ctx.restore();
    }
    const n=k*(lenses.length-1),lo=Math.floor(n),hi=Math.min(lenses.length-1,lo+1),f=n-lo;
    const px=lerp(lenses[lo][0],lenses[hi][0],f);
    const py=lerp(lenses[lo][1],lenses[hi][1],f);
    const scale=w/tileW;
    if(tracked() && x+w/2>0 && x-w/2<vw){
      const mode=hingeLevel>.5?2:stationProgress>.41?1:0;
      ctx.save();
      ctx.translate(x,y);ctx.scale(scale,scale);
      ctx.save();ctx.translate(-2,52+40*k);ctx.scale(1,.17+.095*k);
      const shade=ctx.createRadialGradient(0,0,45,0,0,202);
      shade.addColorStop(0,'#000d');shade.addColorStop(.71,'#0009');shade.addColorStop(1,'#0000');
      ctx.fillStyle=shade;ctx.fillRect(-205,-205,410,410);ctx.restore();
      const sample=(g,i,dx,dy)=>{
        const tile=[(i%4)*tileW,(Math.floor(i/4)*3+mode)*tileH,0,0,tileW,tileH],h=evoWide;
        h.clearRect(0,0,tileW,tileH);drawTile(h,turn,tile);
        // A lit readout was baked even into the first undocked pose.
        if(!monitor.power||(!mode&&t>=monitor.until)){
          const u=i/15;
          h.fillStyle='#101413';h.beginPath();h.moveTo(124-33*u,135-12*u);
          h.lineTo(163-19*u,136-9*u);h.lineTo(135-9*u,162+3*u);
          h.lineTo(99-21*u,161);h.closePath();h.fill();
        }
        if(!monitor.power){
          const u=i/15;
          h.fillStyle='#241815';h.beginPath();h.arc(125-21*u+33*u*u,167+12*u,4+u,0,2*Math.PI);h.fill();
        }
        shadeEvo(h,0,0,tileW,tileH,stationLamp,!!(lightBits&1),!!(lightBits&4),1-curtainAmount);
        evoInlay(h,turn,tile,t,{bearing:i,mode});
        if(monitor.power&&mode===2){
          h.save();h.beginPath();h.ellipse(...lenses[i],6,4,0,0,2*Math.PI);h.clip();drawTile(h,turn,tile);h.restore();
        }
        g.drawImage(h.canvas,dx,dy);
      };
      if(!f&&!dissolve){
        sample(ctx,lo,-tileW/2,-tileH/2);
      }
      else {
        const g=blendCtx;
        g.clearRect(0,0,tileW,tileH);
        g.globalAlpha=1-f;
        sample(g,lo,px-lenses[lo][0],py-lenses[lo][1]);
        g.globalAlpha=f;g.globalCompositeOperation='lighter';
        sample(g,hi,px-lenses[hi][0],py-lenses[hi][1]);
        g.globalCompositeOperation='source-over';g.globalAlpha=1;
        if(dissolve&&lastBay){
          // Blend premultiplied colours on transparent glass before drawing
          // onto the bench. A straight double fade exposes the wall beneath.
          detailCtx??=Object.assign(document.createElement('canvas'),{width:811,height:624}).getContext('2d');
          const h=detailCtx;
          h.clearRect(0,0,811,624);
          h.save();h.translate(405.5-629.22,312-402.23);
          drawStation(h,lastBay,t);h.restore();
          h.save();h.globalCompositeOperation='destination-in';h.globalAlpha=dissolve;
          h.fillRect(0,0,811,624);
          h.globalCompositeOperation='lighter';h.globalAlpha=1-dissolve;
          h.drawImage(blendSurface,0,0,811,624);h.restore();
          ctx.drawImage(h.canvas,-tileW/2,-tileH/2,tileW,tileH);
        }else{
          ctx.drawImage(blendSurface,-tileW/2,-tileH/2);
        }
      }
      ctx.restore();
    }
    projectLens(x+lerp((px-tileW/2)*scale,(bayLens[0]-629.22)*w/811,dissolve),
      y+lerp((py-tileH/2)*scale,(bayLens[1]-402.23)*w/811,dissolve),lerp(.32*from.scale/overview.scale,1,k),k);
  }
  let glassPainted=false;
  function paint(t){
    glassPainted=false;
    if(cabinet.active()||cabinet.busy()){
      ctx.setTransform(dpr,0,0,dpr,0,0);
      if(!cabinet.paint(t,ambient(),k=>paintRoom(t,k)))paintRoom(t);
    }else paintRoom(t);
    if(!glassPainted)window.PPKViadeylBridge?.hide();
  }
  function paintRoom(t,cabinetPan=0) {
    if(!ctx)return;
    if(!cabinetPan)window.PPKEvoProjection.setCabinet(0);
    if(stationMotion){
      const m=stationMotion,k=clamp((t-m.start)/m.duration,0,1);
      // The cup cannot leave the desk while the approach view still
      // shows it resting. Preserve the docking and shutter timecodes.
      const phase=m.approach&&k<.626 ? .626*clamp((k-.315)/.311,0,1) : k;
      stationProgress=lerp(m.from,m.to,phase);
      if(k===1)stationMotion=null;
    }
    if(inBay && lastBay && effects && !bayMoving){
      const next=bayState();
      if(next!==lastBay && bayReady(next))bayLightFade={
        still:snapshotLayer(),start:t,on:!!(next.bits&1)
      };
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#0b0f10';ctx.fillRect(0,0,vw,vh);
    updateHinge(t);
    ctx.save();
    if(bayMoving){
      bayMoving.start??=t;
      const phase=clamp((t-bayMoving.start)/timing.bayMs,0,1);
      const k=timing.track(bayMoving.enter?phase:1-phase);
      if(phase===1)bayMoving=null;
      if(k===1)drawBay(t);
      else travelCamera(t,k);
    }else if(inBay)drawBay(t);
    else travelCamera(t,0,cabinetPan);
    ctx.restore();
    if(bayLightFade){
      const p=clamp((t-bayLightFade.start)/(1000*lightModel.duration(false,bayLightFade.on)),0,1);
      if(p>=1||!effects)bayLightFade=null;
      else{
        ctx.save();ctx.globalAlpha=1-lightModel.rise(p,false,bayLightFade.on);
        ctx.drawImage(bayLightFade.still,0,0,vw,vh);ctx.restore();
      }
    }
  }
  // Project the same transport onto the bench in software mode. Hit
  // testing and readout anchors use the exact affine map of this face.
  const keyNames=['back','play','forward','pause','stop'];
  const deckAreas={'deck-volume':[124,44,35,34],'deck-door':[54,10,67,40]};
  keyNames.forEach((name,i)=>{deckAreas['deck-'+name]=[5+i*22.6,61,22.6,21];});
  const deskFace=[1,-.035,.092,1,157,524],bayFace=[1,-.21,-.135,1.28,994,409];
  const bayAudio={radio:[914,319,246,205],audio3:[1097,548,123,54]};
  function deckBox(id,face=deskFace){
    const r=deckAreas[id];if(!r)return;
    const [x,y,w,h]=r;
    const [a,b,c,d,tx,ty]=face;
    return [tx+a*x+c*y+Math.min(0,c*h),ty+d*y+b*(x+w),a*w+Math.abs(c*h),d*h-b*w];
  }
  function deckHit(x,y,touch,face=deskFace){
    const [a,b,c,d,tx,ty]=face,det=a*d-b*c;
    const u=((x-tx)*d-(y-ty)*c)/det,v=((y-ty)*a-(x-tx)*b)/det;
    const pad=touch?4:0;
    for(const [id,[l,t,w,h]] of Object.entries(deckAreas)){
      if(u>=l&&u<=l+w&&v>=t-pad&&v<=t+h+pad)return id;
    }
    if(window.PPKRadio.doorOpen() && v>=27 && v<=51 &&
        (face===bayFace ? u>69 && u<141 : u>47 && u<118))return 'deck-door';
    if(face===bayFace){
      // The visible side wall and handle are part of the body, not the lid.
      if(u>=-64&&u<=165&&v>=Math.max(-36,(u-165)*36/64)&&v<=84+Math.min(0,u*36/64))return 'radio';
      if(u>=-8&&u<=130&&v>=-58&&v<=-29)return 'radio';
    }else if(u>=0&&u<=181&&v>=-12&&v<=88 || u>=22&&u<=162&&v>=-24&&v<=-12)return 'radio';
  }
  // Shade the moving recorder as one cut-out. This also covers the handle,
  // label, open door and cassette without darkening the wall behind them.
  const recorder=document.createElement('canvas');
  recorder.width=576;recorder.height=336;
  const ink=recorder.getContext('2d');
  function drawRadio(bay=false,bits=displayBits){
    if(!bay&&!onDesk(...objects.radio))return;
    const lit=!!(bits&4),lamp=!!(bits&(bay?2:1));
    radio.update();
    ink.clearRect(0,0,recorder.width,recorder.height);
    ink.save();ink.setTransform(2,0,0,2,160,128);
    if(bay)drawBayBody(ink,lit,lamp);
    else drawDeskBody(ink,lit,lamp);
    drawDeckFace(ink,lit,lamp,bay);
    ink.restore();
    ink.globalCompositeOperation='source-atop';
    shadePrint(ink,recorder.width,recorder.height,mediaLight(false,bits,bay));
    ink.globalCompositeOperation='source-over';
    ctx.save();ctx.transform(...(bay?bayFace:deskFace));
    ctx.drawImage(recorder,-80,-64,288,168);
    if(window.PPKRadio.playing()){
      const glass=radio.canvas;
      ctx.globalAlpha*=.5;
      ctx.drawImage(glass,glass.width*.751,glass.height*214/560,glass.width*.206,glass.height*66/560,
        751*.165,214*.15,206*.165,66*.15);
    }
    ctx.restore();
  }
  function drawBayBody(ctx,lit,lamp){
    ctx.save();ctx.translate(49,70);ctx.transform(1,.056,0,.26,0,0);
    const shadow=ctx.createRadialGradient(0,0,28,0,0,150);
    shadow.addColorStop(0,'#000e');shadow.addColorStop(.68,'#040404b3');shadow.addColorStop(1,'#0000');
    ctx.fillStyle=shadow;ctx.fillRect(-150,-150,300,300);ctx.restore();
    ctx.fillStyle='#0a0c0b';ctx.fillRect(7,81,18,8);ctx.fillRect(139,81,18,8);
    // Work in face coordinates for the top cover, handle and vented cap.
    ctx.save();ctx.transform(1,0,64/36,1,0,0);
    const cover=ctx.createLinearGradient(0,0,166,-14);
    cover.addColorStop(0,lit?'#354842':'#101918');
    cover.addColorStop(.80,lit?'#515a50':'#272722');
    cover.addColorStop(1,lamp?'#976034':'#414038');
    ctx.fillStyle=cover;ctx.fillRect(0,-36,165,37);
    ctx.fillStyle='#070e0e';ctx.fillRect(0,-31,165,1.3);
    ctx.fillStyle='#ede2b465';ctx.fillRect(0,-29.7,165,.65);
    ctx.fillStyle='#292724';ctx.fillRect(0,-4,165,1.6);
    ctx.fillStyle='#c9b986';ctx.fillRect(0,-3,165,.62);
    for(const j of [9,136]){
      ctx.fillStyle='#1b211d';ctx.fillRect(j,-21,18,8);
      ctx.fillStyle='#9f8c67';ctx.fillRect(j+1,-20,16,5.75);
    }
    ctx.fillStyle='#212625';ctx.fillRect(83,-13,31,9);
    ctx.fillStyle='#c5aa78';ctx.fillRect(84,-12,29,7);
    ctx.fillStyle='#292720';ctx.font='bold 4.5px monospace';ctx.fillText('МК–01',87,-7);
    for(const x of [6,157])for(const y of [-27,-6]){
      ctx.fillStyle='#9e977f';ctx.fillRect(x,y,2,1.5);
    }
    ctx.fillStyle='#0d1414';for(let i=0;i<8;i++)ctx.fillRect(130+i*3,-11,1.5,5);
    ctx.fillStyle='#0d1414';for(let i=0;i<9;i++)ctx.fillRect(10+i*3,-11,1.5,5);
    ctx.restore();
    ctx.save();ctx.transform(1,36/64,0,1,0,0);
    ctx.fillStyle=lit?'#142521':'#081211';ctx.fillRect(-64,0,65,84);
    ctx.fillStyle='#080e10';ctx.fillRect(-58,0,2,84);ctx.fillRect(-9,0,2,84);
    ctx.fillStyle=lit?'#857e69':'#2b302e';ctx.fillRect(-7,0,1.5,84);
    ctx.fillStyle='#151916';ctx.fillRect(-53,69,41,9);
    for(const x of [-47,-36]){
      ctx.fillStyle=lit?'#9b8e79':'#665843';ctx.beginPath();ctx.ellipse(x,73.4,3.8,3,0,0,7);ctx.fill();
      ctx.fillStyle='#030506';ctx.beginPath();ctx.ellipse(x,73.4,2.4,2,0,0,7);ctx.fill();
    }
    for(const x of [-51,-17]){ctx.fillStyle=lit?'#857e69':'#353b38';ctx.fillRect(x,9,3,2);}
    for(let i=0;i<13;i++){
      ctx.fillStyle='#050807';ctx.fillRect(-53,16+i*4,42,3);
      ctx.fillStyle=lit?'#293931':'#13201b';ctx.fillRect(-53,16+i*4,42,1);
    }
    ctx.restore();
    ctx.strokeStyle='#101917';ctx.lineWidth=7;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(-4,-18);ctx.lineTo(-4,-53);ctx.lineTo(115,-53);ctx.lineTo(115,-18);ctx.stroke();
    ctx.strokeStyle=lamp?'#99744a':'#414438';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(-5,-56);ctx.lineTo(116,-56);ctx.stroke();
    for(const x of [-4,115]){
      ctx.fillStyle='#534e41';ctx.fillRect(x-6,-24,13,8);
      ctx.fillStyle='#c8ad81';ctx.fillRect(x-5,-23,10,1);
      ctx.fillStyle='#191c19';ctx.fillRect(x-3,-25,6,6);
    }
    handle(ctx,55,-53,lit);
  }
  function drawDeskBody(ctx,lit,lamp){
    const side=ctx.createLinearGradient(0,0,180,0);
    side.addColorStop(0,lit?'#3c534e':'#101918');
    side.addColorStop(.8,lit?'#515a50':'#272722');
    side.addColorStop(1,lamp?'#c28345':'#50453b');
    ctx.save();ctx.translate(81,85);ctx.scale(1,.125);
    const sh=ctx.createRadialGradient(0,0,0,0,0,112);
    sh.addColorStop(0,'#020304fa');sh.addColorStop(.71,'#020304d1');sh.addColorStop(1,'#00000000');
    ctx.fillStyle=sh;ctx.fillRect(-112,-112,224,224);ctx.restore();
    ctx.fillStyle='#0f1110';ctx.fillRect(13,79,22,10);ctx.fillRect(138,79,22,10);
    ctx.beginPath();ctx.moveTo(0,2);ctx.lineTo(17,-11);ctx.lineTo(180,-11);ctx.lineTo(165,2);ctx.closePath();
    ctx.fillStyle=side;ctx.fill();
    ctx.beginPath();ctx.moveTo(165,0);ctx.lineTo(180,-11);ctx.lineTo(181,70);ctx.lineTo(163,84);ctx.closePath();
    ctx.fillStyle=lamp?'#91542c':'#211f19';ctx.fill();
    ctx.fillStyle=lamp?'#3e2f20':'#0f1313';
    ctx.save();ctx.translate(168,14);ctx.transform(1,-.73,0,1,0,0);
    for(let i=0;i<13;i++)ctx.fillRect(0,i*3.6,10,2);
    ctx.restore();
    ctx.strokeStyle='#242824';ctx.lineWidth=6;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(26,-2);ctx.lineTo(26,-19);ctx.lineTo(153,-19);ctx.lineTo(153,-2);ctx.stroke();
    ctx.strokeStyle=lit?'#938662':'#535346';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(23,-22);ctx.lineTo(156,-22);ctx.stroke();
    handle(ctx,90,-19,lit);
  }
  function handle(ctx,x,y,lit){
    const grip=ctx.createLinearGradient(0,y-5,0,y+4);
    grip.addColorStop(0,lit?'#939078':'#524737');
    grip.addColorStop(.21,'#2d342f');grip.addColorStop(1,'#080908');
    ctx.fillStyle=grip;ctx.fillRect(x-42,y-5,84,10);
    ctx.fillStyle='#080a09';for(let i=-38;i<=38;i+=3)ctx.fillRect(x+i,y-4,1,8);
    ctx.fillStyle=lit?'#857356':'#322f27';for(const d of [-43,41])ctx.fillRect(x+d,y-5,2,10);
  }
  function drawDeckFace(ctx,lit,lamp,bay){
    const glass=radio.canvas;
    ctx.drawImage(glass,0,0,165,84);
    ctx.save();ctx.scale(165/1000,84/560);
    window.PPKRadio.drawWindow(ctx,bay);ctx.restore();
    // The top artwork already contains the moving keys. Only project
    // the extended shaft of the dial and its knurled outer sleeve here.
    const dx=bay?6:-2;
    ctx.fillStyle='#090c0a';ctx.beginPath();ctx.arc(141,61,14,0,Math.PI*2);ctx.fill();
    for(let i=0;i<5;i++){
      ctx.fillStyle=i%2?'#171a16':'#292e28';ctx.beginPath();
      ctx.arc(141+dx*i/5,60+.6*i,12.4,0,Math.PI*2);ctx.fill();
    }
    ctx.save();ctx.beginPath();ctx.arc(141+dx,63,12,0,Math.PI*2);ctx.clip();
    ctx.drawImage(glass,779*glass.width/1000,326*glass.height/560,152*glass.width/1000,152*glass.height/560,129+dx,51,24,24);
    ctx.restore();
    const shade=ctx.createLinearGradient(0,0,165,0);
    shade.addColorStop(0,lit?'#0c16174c':'#0206089e');
    shade.addColorStop(1,lamp?'#2a11021c':'#070a097a');
    ctx.fillStyle=shade;ctx.fillRect(0,0,165,84);
    const highlight=deckAreas[selected]||(selected==='radio'&&[0,0,165,84]);
    if(highlight){ctx.fillStyle=selected==='radio'?'#9dfbea12':'#befeff38';ctx.fillRect(...highlight);}
  }
  // Both blank tapes are already lit in the room plate. Keep their
  // original tops until pickup and reveal the wood underneath in flight.
  const tableAudio=['audio1','audio2','audio3'];
  const deskGaps={};
  function showWood(id,x,y,w,h,photo){
    const l=x-5,t=y-3,W=w+10,H=h+6;
    if(deskGaps[id]?.photo!==photo){
      const patch=Object.assign(document.createElement('canvas'),{width:W,height:H});
      const g=patch.getContext('2d'),sx=photo.naturalWidth/width,sy=photo.naturalHeight/height;
      // Extend the same row of wood from both sides with a gradual change
      // in illumination towards the lamp.
      for(let i=0;i<W;i++){
        const f=i/(W-1),k=1.5*Math.sin(f*Math.PI);
        g.globalAlpha=1;
        g.drawImage(photo,(l-8+i%6)*sx,(t-k)*sy,sx,H*sy,i,0,1,H);
        g.globalAlpha=f*f*(3-2*f);
        g.drawImage(photo,(l+W+2+i%6)*sx,(t+k)*sy,sx,H*sy,i,0,1,H);
      }
      const edge=g.createLinearGradient(0,0,0,H);
      edge.addColorStop(0,'#0000');edge.addColorStop(.12,'#000');edge.addColorStop(.88,'#000');edge.addColorStop(1,'#0000');
      g.globalCompositeOperation='destination-in';g.fillStyle=edge;g.fillRect(0,0,W,H);
      deskGaps[id]={photo,patch};
    }
    ctx.drawImage(deskGaps[id].patch,l,t);
  }
  function drawAudio(bay=false,bits=displayBits){
    const light=mediaLight(false,bits,bay);
    for(const id of tableAudio){
      if(bay&&!bayAudio[id])continue;
      const [x,y,w,h]=bay?bayAudio[id]:objects[id],p=window.PPKRadio.travel(id),recorded=id==='audio3';
      if(!p&&(!recorded||(!bay&&!onDesk(x,y,w,h))))continue;
      if(!recorded&&lastState)showWood(id,x,y,w,h,lastState.photo);
      if(p>=.59)continue;
      ctx.save();
      const f=timing.glide(p/.59,.38),turn=timing.glide((p-.056)/.51,.38);
      const lift=timing.glide(p/.288)-timing.glide((p-.246)/.344);
      if(f<1){
        ctx.save();ctx.translate(x+w/2-3,y+h/2+h*.16);
        ctx.rotate(bay?-.21:-.045);ctx.scale(w*.62,h*.57);
        const shadow=ctx.createRadialGradient(0,0,.24,0,0,1);
        shadow.addColorStop(0,'#000c');shadow.addColorStop(1,'#0000');
        ctx.globalAlpha*=(1-f)*(1-.72*lift);
        ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      // Arrive tangent to the open guides. Both transforms refer to
      // the same carrier on the very frame it changes parent.
      const [a,b,c,d,tx,ty]=bay?bayFace:deskFace;
      const pose=window.PPKRadio.facets.entryPose(bay?'bay':'desk');
      const u=pose.x*.165,v=pose.y*.15;
      const rot=bay?-.21:recorded?-.048:.026,co=Math.cos(rot),si=Math.sin(rot);
      const tilt=(bay?1.43:-1.43)*h*.72/196;
      const A=pose.w*.165,B=pose.shear*.165,C=pose.h*.15;
      ctx.translate(lerp(x+w/2,tx+a*u+c*v,f),lerp(y+h/2,ty+b*u+d*v,f)-49*lift);
      ctx.transform(lerp(w*.72*co/342,a*A,turn),lerp(w*.72*si/342,b*A,turn),
        lerp(tilt*co-h*.72*si/196,a*B+c*C,turn),lerp(tilt*si+h*.72*co/196,b*B+d*C,turn),0,0);
      ctx.translate(-171,-98);
      ctx.fillStyle='#101311';ctx.fillRect(0,0,342,196+(1-turn)*42);
      window.PPKRadio.drawTape(ctx,id,p?window.PPKRadio.mechanics().pack:null);
      if(selected===id){ctx.fillStyle='#9dfbea25';ctx.fillRect(0,0,342,196);}
      shadePrint(ctx,342,196+(1-turn)*42,.84*light);
      ctx.restore();
    }
  }
  const rack=window.makeDiskCanvas(ctx);
  const floppyBox=rack.box('floppy');
  let diskState=window.PPKDiskDrive.state();
  const tubeQuad=new Float64Array(8);
  function drawDrive(t,visibility){
    const bridge=window.PPKViadeylBridge;
    const glow=terminalLight.update(bridge,effects,t);
    if(bridge?.frame){
      // Include the additional camera translation in the station sweep.
      const m=ctx.getTransform(),scale=crtScale();
      const w=vw*.5/scale,h=vh*.5/scale;
      // The baked CRT is slightly skewed on the desk. Straighten the
      // raster continuously as the glass fills the screen.
      const skew=.045*timing.track(clamp(2*(1-Math.hypot(m.a,m.b)/(dpr*scale)),0,1));
      for(let i=0;i<4;i++){
        const x=crt.x+(i===0||i===3?-w:w),y=crt.y+(i<2?-h:h)+(x-crt.x)*skew;
        tubeQuad[2*i]=currentBounds.left+(m.a*x+m.c*y+m.e)/dpr;
        tubeQuad[2*i+1]=currentBounds.top+(m.b*x+m.d*y+m.f)/dpr;
      }
      bridge.project(tubeQuad,t,visibility,85/w,57/h);
      glassPainted=true;
      if(glow&&onDesk(915,419,251,198)){
        ctx.save();
        ctx.translate(crt.x,crt.y+19);ctx.scale(1,.79);
        const halo=ctx.createRadialGradient(0,0,45,0,0,125);
        halo.addColorStop(0,'rgba('+glow+',.085)');
        halo.addColorStop(1,'rgba('+glow+',0)');
        ctx.globalCompositeOperation='screen';
        ctx.fillStyle=halo;ctx.fillRect(-125,-125,250,250);
        ctx.restore();
      }
    }
    if(!onDesk(946,534,448,128))return;
    const level=mask=>lightFade?lerp(Number(!!(lightFade.from&mask)),Number(!!(lightBits&mask)),lightFade.mix)
      :Number(!!(displayBits&mask));
    const warm=level(2);
    rack.draw(diskState,Math.min(1,.058+.23*(1-curtainAmount)+.56*level(4)+.11*level(1)+.24*warm),warm,selected,effects);
  }
  function drawHome(t,framing,visibility) {
    ctx.translate(framing.x, framing.y);
    ctx.scale(framing.scale, framing.scale);
    advanceEnvironment(t);drawHeaterTrim();
    for(let i=travel.length-1;i>=0;i--)if(t>=travel[i].start+travel[i].duration)travel.splice(i,1);
    if(ambient()&&curtainAmount<.995)snow(t);
    drawScreen(t);drawDrive(t,visibility);drawTuner();drawTapes(t,lastState);drawRadio();drawAudio();
    const selectedBox=homeBox(selected);
    if (selectedBox && !rack.box(selected) && selected !== inserted && !focused && !keys.includes(selected) &&
        selected!=='radio'&&!deckAreas[selected]&&selected!=='audio3') {
      const [x,y,w,h] = selectedBox;
      ctx.save();
      if(selected==='tv'||selected==='volume'||selected==='vcr'||selected==='floppy'||vhs.faces.includes(selected)||
          tapeNames.includes(selected)||tableAudio.includes(selected))ctx.globalAlpha*=mediaLight(true);
      if(selected==='curtains' && curtainAmount>.02){
        const a=layout.anchors.curtains;rounded([a[0]-7,a[1]-21,14,42],6);ctx.clip();
      }else if(selected==='dataCup' && tracked()){rounded(selectedBox,6);ctx.clip();}
      else if(accepted && acceptedShapes[selected])ctx.clip(acceptedShapes[selected]);
      else if(silhouettes[selected])ctx.clip(silhouettes[selected]);
      else {rounded([x,y,w,h],Math.min(w,h)*.14);ctx.clip();}
      const grad = ctx.createLinearGradient(x,y,x+w,y+h*.25);
      const gleam = ambient() ? .50+.17*Math.sin(t/650) : .50;
      grad.addColorStop(0,'rgba(255,255,255,.025)');
      grad.addColorStop(gleam,'rgba(255,255,255,.13)');
      grad.addColorStop(1,'rgba(255,255,255,.025)');
      ctx.fillStyle = grad;
      ctx.fillRect(x,y,w,h);
      ctx.restore();
    }
  }
  const rackMoving=()=>rack.moving()&&onDesk(946,534,448,128);
  function loop(t){
    raf=0;
    if(document.hidden||suspended)return;
    const room=!cabinet.active(),desk=room&&!inBay;
    const motion=cabinet.busy()||bayMoving||bayLightFade||stationMotion||shotMove||
      (room&&window.PPKRadio.operating())||(desk&&(window.PPKDiskDrive.busy||rackMoving()||travel.length||
        (transportKeys.moving()&&onDesk(370,488,523,190))||curtainMove||lightFade));
    const film=desk&&video&&!video.paused&&onDesk(...layout.screen);
    const step=motion?0:film?1000/(lowPower?24:30):1000/20;
    if(dirty || t-lastDraw>=step-.5){
      dirty=false;diskState=window.PPKDiskDrive.state(t);
      const arrived=advanceShot(t);
      paint(t);lastDraw=t;
      if(arrived)finishShot();
    }
    // Let a quiet room sleep. A lamp, swipe, drive or video frame restarts
    // the loop. Never throttle a physical movement to the idle budget.
    const live=motion||film||(ambient()&&(room||cabinet.animating()))||(room&&hingeMoving)||
      (desk&&(rackMoving()||((terminalLight.moving||boot)&&effects)));
    if(live&&!raf&&!suspended)raf=requestAnimationFrame(loop);
  }
  function refresh(){
    dirty=true;
    if(!raf&&!suspended&&!document.hidden)raf=requestAnimationFrame(loop);
  }
  function homeBox(id){
    if(!id || id==='evo')return null;
    if(rack.box(id))return rack.box(id);
    if(deckAreas[id])return deckBox(id);
    if(id==='dataCup'&&tracked())return accepted?null:[-125,620,138,28];
    return accepted && stationControls.includes(id)?layout.acceptedPartObjects?.[id]:objects[id];
  }
  function hit(e) {
    if(cabinet.active()||cabinet.busy()){
      const id=cabinet.hit(e.clientX-currentBounds.left,e.clientY-currentBounds.top,e.pointerType==='touch');
      return id&&window.roomGame?.canInteract(id)?id:null;
    }
    if(inBay){
      const f=currentBayView();
      const x=(e.clientX-currentBounds.left-f.x)/f.scale,y=(e.clientY-currentBounds.top-f.y)/f.scale;
      const [l,t,w,h]=bayAudio.audio3;
      if(x>=l&&x<=l+w&&y>=t-5&&y<=t+h+5&&window.roomGame.canInteract('audio3'))return 'audio3';
      const deck=deckHit(x,y,e.pointerType==='touch',bayFace);
      if(deck&&window.roomGame.canInteract(deck))return deck;
      let nearest=null,nearestDistance=Infinity;
      for(const id of bayControls){
        if(!window.roomGame.canInteract(id) || (stationMotion&&id==='dataCup'))continue;
        const r=bayBox(id);if(!r)continue;
        const pad=e.pointerType==='touch' ? 7/f.scale : 0;
        if(x<r[0]-pad||x>r[0]+r[2]+pad||y<r[1]-pad||y>r[1]+r[3]+pad)continue;
        const hull=bayHull(id);
        if(!hull?.length)return id;
        let inside=false;
        for(let i=0,j=hull.length-1;i<hull.length;j=i++){
          const [xi,yi]=hull[i],[xj,yj]=hull[j];
          const dx=xj-xi,dy=yj-yi;
          if((yi>y)!==(yj>y) && x<dx*(y-yi)/dy+xi)inside=!inside;
          if(pad>0){
            const k=clamp(((x-xi)*dx+(y-yi)*dy)/(dx*dx+dy*dy||1),0,1);
            const dist=(x-xi-dx*k)**2+(y-yi-dy*k)**2;
            if(dist<=pad*pad && dist<nearestDistance){nearest=id;nearestDistance=dist;}
          }
        }
        if(inside)return id;
      }
      return nearest;
    }
    const x = (e.clientX-currentBounds.left-view.x)/view.scale;
    const y = (e.clientY-currentBounds.top-view.y)/view.scale;
    const [left,top,width,height]=floppyBox;
    const pad=(e.pointerType==='touch'?10:3)/view.scale;
    const disk=rack.hit(x,y,Math.min(5,pad),window.PPKDiskDrive.choosing);
    if(disk&&/^disk-[012]$/.test(disk)){
      const face=diskState.volumes[Number(disk.slice(-1))];
      if(!face||face.id===diskState.id)return null;
    }
    if(disk)return disk;
    if(x>=left-pad&&x<=left+width+pad&&y>=top-pad&&y<=top+height+pad)return 'floppy';
    for(const id of tableAudio){
      const [l,t,w,h]=objects[id];
      if(x>=l&&x<=l+w&&y>=t-4&&y<=t+h+5&&window.roomGame.canInteract(id))return id;
    }
    const deck=deckHit(x,y,e.pointerType==='touch');
    if(deck)return deck;
    if(tracked()&&!accepted&&window.roomGame.canInteract('dataCup')){
      const [l,t,w,h]=homeBox('dataCup'),slop=e.pointerType==='touch'?12:3;
      if(x>=l-slop&&x<=l+w+slop&&y>=t-slop&&y<=t+h+slop)return 'dataCup';
    }
    const ix=Math.floor(x/2),iy=Math.floor(y/2);
    if(ix<0||iy<0||ix>=pickWidth||iy>=pickHeight)return null;
    const available=id=>id&&window.roomGame.canInteract(id)&&id!==inserted&&!travel.some(move=>id===move.id);
    const index=iy*pickWidth+ix;
    let id=ids[pickMap[index]-1];
    if(tracked()&&id==='dataCup')id=null;
    if(accepted){
      if(stationControls.includes(id))id=null;
      id=ids[acceptedPickMap[index]-1]||id;
    }
    if(!id){
      const [left,top,w,h]=layout.window;
      if(x>=left&&x<left+w&&y>=top&&y<top+h)return 'curtains';
    }
    if(!id&&closedMask[index]&&curtainAmount>.03){
      const [l,,dw]=layout.window;
      if(x<l+dw*curtainAmount*.52 || x>l+dw*(1-curtainAmount*.52))id='curtains';
    }
    if(!id){
      for(const label of ['lampLeft','lampRight','ceilingSwitch','curtains']){
        const a=layout.anchors?.[label];
        if(a && Math.hypot(a[0]-x,a[1]-y) < (e.pointerType==='touch'?13:4)/view.scale) return label;
      }
    }
    if(!id||id==='vcr'||id==='rewind'||id==='forward'){
      const slop=(e.pointerType==='touch'?11:2.5)/view.scale;
      let closest=null,distance=Infinity;
      for(const key of vhs.faces){
        const [l,t,w,h]=objects[key];
        if(x<l-slop||x>l+w+slop||y<t-slop||y>t+h+slop)continue;
        const d=Math.hypot(x-l-w/2,y-t-h/2);
        if(d<distance){closest=key;distance=d;}
      }
      if(closest)return closest;
    }
    if(e.pointerType==='touch'&&(!id||id==='tv')){
      // A fingertip can reach the small protruding dial even where it crosses its housing.
      const [left,top,w,h]=objects.volume,extra=Math.max(0,(40/view.scale-Math.min(w,h))/2);
      if(x>=left-extra&&x<=left+w+extra&&y>=top-extra&&y<=top+h+extra)return 'volume';
    }
    return available(id)?id:null;
  }
  const blocked = () => window.roomGame?.blocked?.() || !!bayMoving || bayPending || cabinet.busy();
  const disposeNavigation=window.PPK_BAY_CONTROLS?.(canvas,{
    inBay:()=>requestedBay, blocked:()=>blocked()||!!shot, move:open=>setBay(open),
    allowEdge:()=>!inBay||!selected,
    canSwipe:(opening,e)=>{
      if(e){const target=hit(e);if(antennas.includes(target)||target==='deck-volume'||target==='evoHinge'||target==='evoVolume')return false;}
      if(vw>=vh*.92)return true;
      if(opening)return panCenter<=vw/(overview.scale*2)-390;
      if(inBay||e.pointerType!=='touch')return true;
      return panCenter>=objects.tablet[0]-vw/(overview.scale*2);
    }
  });
  // The pick map only changes on a rendered frame. Coalesce high-rate
  // mouse input without delaying clicks, wheel or volume drags.
  let pendingHover=null,hoverFrame=0;
  function hoverAtFrame(){
    const e=pendingHover;pendingHover=null;hoverFrame=0;
    if(e&&!blocked()&&!panning)window.roomGame?.hover(hit(e),e.clientX,e.clientY,e.pointerType);
  }
  onCanvas('pointermove', e => {
    if (blocked() || !e.isPrimary || (pointer!==null && e.pointerId!==pointer)) return;
    if(cabinet.opened()&&e.pointerType==='mouse'){
      cabinet.aim(e.clientX-currentBounds.left,e.clientY-currentBounds.top);
      if(ambient()&&!raf&&cabinet.animating())refresh();
    }
    if (pointer === e.pointerId && pressOrigin) {
      const dx = e.clientX-pressOrigin.x, dy = e.clientY-pressOrigin.y;
      const slop=e.pointerType==='touch'?12:9;
      if(pressOrigin.id==='evoHinge'){
        if(!panning&&Math.abs(dx)>slop){panning=true;window.roomGame.cancel();}
        if(panning&&Math.abs(dx)>slop&&(dx>0)!==monitor.hinge)window.roomGame.activate('evoHinge');
        return;
      }
      if(pressOrigin.id==='evoVolume'){
        if(!panning && Math.hypot(dx,dy)>slop){panning=true;window.roomGame.cancel();}
        if(panning)window.roomGame.changeMonitor(pressOrigin.gain+(dx-dy)/150);
        return;
      }
      if(pressOrigin.id==='deck-volume'){
        if(!panning && Math.hypot(dx,dy)>slop){panning=true;window.roomGame.cancel();}
        if(panning)window.roomGame.changeDeckVolume(pressOrigin.gain+(dx-dy)*.65,false);
        return;
      }
      if(antennas.includes(pressOrigin.id)){
        if(!panning && Math.hypot(dx,dy)>slop){
          panning=true;window.roomGame?.cancel();window.roomGame?.hover(null,e.clientX,e.clientY);
        }
        if(panning){
          const value=clamp(pressOrigin.angle+dx/pressOrigin.range,-1,1);
          window.roomGame?.changeAntenna(pressOrigin.id,value);
        }
        return;
      }
      if (!panning && Math.hypot(dx,dy) > slop) {
        panning = true;
        window.roomGame?.cancel();
        window.roomGame?.hover(null,e.clientX,e.clientY);
      }
      if (panning) {
        if (!shot && !cabinet.opened() && vw < vh * .92) {
          if(inBay){
            bayPan=pressOrigin.center-dx/bayFraming.scale;
            updateBayFraming();
          }else{panCenter=pressOrigin.center-dx/view.scale;updateView();}
          refresh();
        }
        return;
      }
    }
    if(e.pointerType!=='touch'){
      pendingHover=e;
      if(!hoverFrame)hoverFrame=requestAnimationFrame(hoverAtFrame);
    }
  });
  onCanvas('pointerdown', e => {
    pendingHover=null;
    if (blocked() || !e.isPrimary || e.button !== 0) return;
    const id = hit(e);
    window.roomGame?.hover(id,e.clientX,e.clientY);
    if(!id && vw>=vh*.92)return;
    panning = false;
    pointer = e.pointerId;
    pressOrigin = {x:e.clientX,y:e.clientY,id,center:inBay?bayPan:panCenter};
    if(id==='deck-volume')pressOrigin.gain=window.PPKRadio.volume();
    if(id==='evoVolume')pressOrigin.gain=monitor.volume;
    if(antennas.includes(id)){
      pressOrigin.angle=antennaAngles[id];
      const height=(inBay?bayBox(id)[3]*bayFraming.scale:homeBox(id)[3]*view.scale);
      pressOrigin.range=Math.max(22,height*.27);
    }
    canvas.setPointerCapture(e.pointerId);
    if (id) window.roomGame?.press(id,e.clientX,e.clientY,e.pointerType);
  });
  onCanvas('pointerup', e => {
    pendingHover=null;
    if (e.pointerId !== pointer) return;
    pointer = null;
    const touch=e.pointerType==='touch';
    const moved=touch && Math.hypot(e.clientX-pressOrigin.x,e.clientY-pressOrigin.y)>12;
    if (panning || moved || blocked()) {
      panning=false;window.roomGame?.cancel();
    } else window.roomGame?.release(touch?pressOrigin.id:hit(e));
    if (e.pointerType !== 'mouse') window.roomGame?.hover(null,e.clientX,e.clientY);
  });
  function cancel(e) {
    if (pointer !== e.pointerId) return;
    pointer = null;panning=false;pendingHover=null;
    window.roomGame?.cancel();window.roomGame?.hover(null);
  }
  onCanvas('pointercancel',cancel);
  onCanvas('lostpointercapture',cancel);
  onCanvas('pointerleave', e => {
    pendingHover=null;
    if (pointer === null) window.roomGame?.hover(null,e.clientX,e.clientY);
  });
  poster.addEventListener('load',refresh,{signal});
  emptyDesk.addEventListener('load',refresh,{signal});
  spriteSheet.addEventListener('load',refresh,{signal});
  window.addEventListener('resize',() => {resize();refresh();},{signal});
  window.addEventListener('scroll',() => {resize();refresh();},{passive:true,signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      cancelAnimationFrame(raf);raf=0;
      if(shotMove)finishShot();
    }else refresh();
  },{signal});
  const observer=window.ResizeObserver?new ResizeObserver(() => {resize();refresh();}):null;
  observer?.observe(canvas);
  resize();
  refresh();
  const mediaEvents = ['loadeddata','seeked','timeupdate','pause','ended','emptied'];
  onCanvas('wheel',e=>{
    if(blocked())return;
    const id=hit(e);
    if(id==='deck-volume'){e.preventDefault();window.roomGame.changeDeckVolume(window.PPKRadio.volume()+(e.deltaY<0?4:-4));}
    if(id==='evoVolume'){e.preventDefault();window.roomGame.changeMonitor(monitor.volume+(e.deltaY<0?.05:-.05));}
    if(id==='volume'){e.preventDefault();window.roomGame?.changeVolume(e.deltaY<0?.08:-.08);}
  },{passive:false});
  function dispose(){
    suspended=true;bayTicket++;
    cancelAnimationFrame(raf);cancelAnimationFrame(hoverFrame);
    listeners.abort();observer?.disconnect();disposeNavigation?.();
    tube?.dispose();
    mediaEvents.forEach(name=>video?.removeEventListener(name,refresh));
    if(tube)video?.removeEventListener('seeked',tube.invalidate);
  }
  function setLowPower(value){
    if(lowPower===!!value||canvas.inert)return;
    lowPower=!!value;
    if(!lowPower&&resumeHardware){
      resumeHardware({canvas,layer,dispose,video,inserted,tracking,volume:dialLevel,
        effects,bay:requestedBay,cabinet:cabinet.opened()});
      if(suspended)return;
    }
    if(lowPower){
      paintSquall=glowLayers=null;bounceAt=-1;
      for(const [bits,bundle] of cache){
        if(bundle!==lastState)cache.delete(bits);
        bundle.detail=null;
      }
    }
    if(tube){
      video?.removeEventListener('seeked',tube.invalidate);
      tube.dispose();tube=video?makeBakedTube(layout,refresh,lowPower):null;
      if(tube)video.addEventListener('seeked',tube.invalidate);
    }
    resize();refresh();
  }
  return {
    setLowPower,
    refreshEvo:refresh,
    refreshTerminal:refresh,
    refreshRadio(){if(!cabinet.active())refresh();},
    anchor(id) {
      if(cabinet.active()||cabinet.busy()){
        const p=cabinet.anchor(id);
        return p&&[p[0]+currentBounds.left,p[1]+currentBounds.top];
      }
      if(inBay){
        const p=bayAnchor(id);if(!p)return;
        const {x,y,scale}=currentBayView();
        return [currentBounds.left+x+p[0]*scale,currentBounds.top+y+p[1]*scale];
      }
      const r=homeBox(id);if(!r)return;
      const center=[r[0]+r[2]/2,r[1]+r[3]/2];
      const p=id==='lampRight'?[1345,557]:id==='vcr'?[604,605]:id==='terminal'?[1041,498]:id==='curtains'&&accepted?[719,231]:
        id==='radio'?[188,552]:id==='dataCup'&&tracked()?center:
        (accepted&&layout.acceptedPartAnchors?.[id])||layout.anchors?.[id]||center;
      return [currentBounds.left+view.x+p[0]*view.scale,currentBounds.top+view.y+p[1]*view.scale];
    },
    bounds(id){
      if(cabinet.active()||cabinet.busy()){
        const b=cabinet.bounds(id);
        return b&&[b[0]+currentBounds.left,b[1]+currentBounds.top,b[2]+currentBounds.left,b[3]+currentBounds.top];
      }
      if(inBay){
        const r=bayBox(id);if(!r)return;
        const {scale,x,y}=currentBayView(), l=currentBounds.left+x+r[0]*scale,t=currentBounds.top+y+r[1]*scale;
        return [l,t,l+r[2]*scale,t+r[3]*scale];
      }
      const r=homeBox(id);if(!r)return;
      const x=currentBounds.left+view.x+r[0]*view.scale,y=currentBounds.top+view.y+r[1]*view.scale;
      return [x,y,x+r[2]*view.scale,y+r[3]*view.scale];
    },
    setCabinet,getCabinet:cabinet.opened,setCabinetContent:cabinet.setContent,
    setShot,setBay,getBay:()=>requestedBay,setEvo,setLighting,setCurtains,present,
    setAntenna(id,value){
      if(!antennas.includes(id)||!Number.isFinite(value))return;
      antennaAngles[id]=clamp(value,-1,1);refresh();
    },
    setKey(id,depth){
      if(!keys.includes(id)||!Number.isFinite(depth))return;
      keyDepths[id]=clamp(depth,0,1);refresh();
    },
    setTracking(direction){tracking=Math.sign(direction)||0;refresh();},
    setWindKey(direction){
      windKey=direction<0?'rewind':direction>0?'forward':null;
      transportKeys.press('rewind',direction<0,effects);transportKeys.press('forward',direction>0,effects);
      refresh();
    },
    setVolume(level){dialLevel=level;refresh();},
    setVhsKey(id,down){transportKeys.press(id,down,effects);refresh();},
    setBoot(on){boot=!!on;bootStart=performance.now();refresh();},
    setSuspended(value){
      suspended=!!value;
      if(suspended){cancelAnimationFrame(raf);raf=0;if(shotMove)finishShot();}
      else refresh();
    },
    setHover(id) {
      const next=id!=='evo'?id:null;
      if(selected===next)return;
      selected=next;
      canvas.style.cursor = selected ? (antennas.includes(selected)||selected==='evoVolume'||selected==='deck-volume'?'ew-resize':'pointer') : '';
      refresh();
    },
    setVideo(element) {
      if(video===element)return;
      bounceAt=-1;
      mediaEvents.forEach(name => video?.removeEventListener(name,refresh));
      if(tube)video?.removeEventListener('seeked',tube.invalidate);
      video = element;
      if(video){
        tube??=makeBakedTube(layout,refresh,lowPower);
        tube.clear();
        video.addEventListener('seeked',tube.invalidate);
      }
      mediaEvents.forEach(name => video?.addEventListener(name,refresh));
      refresh();
    },
    insert(id,animate = true) {
      const next = tapeNames.includes(id) ? id : null;
      if (next === inserted) return;
      const now=performance.now();
      const startPositions=Object.fromEntries(tapeNames.map(id=>[id,frameIndex(id,now)]));
      travel.length=0;
      if(animate && effects){
        let resume=now;
        for(const id of tapeNames.filter(key=>key!==next)){
          const from=startPositions[id];
          if(from>0){const duration=Math.max(90,from*timing.vhsOutMs);travel.push({id,from,to:0,start:now,duration});resume=Math.max(resume,now+duration);}
        }
        if(next && startPositions[next]<1)travel.push({id:next,from:startPositions[next],to:1,start:resume,duration:Math.max(90,(1-startPositions[next])*timing.vhsInMs)});
      }
      inserted=next;refresh();
      return travel.reduce((end,move)=>Math.max(end,move.start+move.duration),now)-now;
    },
    setEffects(value){effects=!!value;if(!effects){bayMoving=null;stationMotion=null;stationProgress=Number(accepted);travel.length=0;lightFade=null;curtainMove=null;curtainAmount=Number(curtainClosed);finishShot();}refresh();},
    focus(id) {
      focused = id;
      if(inBay && vw<vh*.92 && bayBox(id)){
        bayPan=bayAnchor(id)[0];updateBayFraming();
      }else if (!inBay && vw < vh * .92 && objects[id]) {
        panCenter = objects[id][0] + objects[id][2]/2;
        updateView();
      }
      refresh();
    }
  };
};

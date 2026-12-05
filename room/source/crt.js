// The native player, the WebGL tube and the photographed tube share a single title plate.
window.PPK_CRT = (() => {
  const glassAspect = 1.31 / .76;
  let lastWidth, lastHeight, crop, logo;
  const plates=new Map(), plateColours=new Map();

  function sourceRect(video) {
    const w=video.videoWidth||854, h=video.videoHeight||480;
    if (w!==lastWidth || h!==lastHeight) {
      // These edits keep the 366-line picture and the native player's lower subtitle matte.
      const pictureHeight=h*366/480;
      const height=Math.min(pictureHeight,w/glassAspect)*.985, width=height*glassAspect;
      crop=[(w-width)/2,(h-height)/2,width,height];
      lastWidth=w;lastHeight=h;
    }
    return crop;
  }
  const bandWidth=960, bandHeight=120, displayWidth=.91;
  const displayHeight=displayWidth*glassAspect*bandHeight/bandWidth;
  const captionBox=[(1-displayWidth)/2,1-.055-displayHeight,displayWidth,displayHeight];
  function captionAt(id,time) {
    const cues=window.PPK_TAPE_CAPTIONS?.[id];
    return cues?.find(cue=>time>=cue.start && time<cue.stop)?.text||'';
  }
  function makeCaptionBand() {
    const canvas=document.createElement('canvas');
    canvas.width=bandWidth;canvas.height=bandHeight;
    const ctx=canvas.getContext('2d');
    let previous='';
    function set(text) {
      if (text===previous) return false;
      previous=text;ctx.clearRect(0,0,bandWidth,bandHeight);
      if (!text) return true;
      const lines=text.split('\n');
      // Match the 11.5 px print in the 854 px masters at the optical crop of the tube.
      const opticalWidth=366*.985*glassAspect;
      const nativeSize=11.5*bandWidth/(displayWidth*opticalWidth);
      const face='px "Times New Roman", "Liberation Serif", serif';
      ctx.font='bold '+nativeSize+face;
      const longest=Math.max(...lines.map(line=>ctx.measureText(line).width));
      const size=nativeSize*Math.min(1,(bandWidth-24)/Math.max(1,longest));
      ctx.font='bold '+size+face;
      ctx.textAlign='center';ctx.textBaseline='alphabetic';
      ctx.lineJoin='round';ctx.lineWidth=2.2;
      ctx.strokeStyle='rgba(8,12,12,.9)';ctx.fillStyle='#f8f8f8';
      lines.forEach((line,i)=>{
        const baseline=bandHeight-12-(lines.length-i-1)*(size+5);
        ctx.strokeText(line,bandWidth/2,baseline);
        ctx.fillText(line,bandWidth/2,baseline);
      });
      return true;
    }
    return {canvas,set};
  }
  function titleCue(id, seconds) {
    return window.PPK_TAPE_TITLES[id]?.find?.(cue=>seconds>=cue.start && seconds<cue.stop);
  }
  function titleAt(id, seconds) {
    const cue=titleCue(id,seconds);
    if (!cue) return 0;
    if (seconds<cue.start+cue.fadeIn) return (seconds-cue.start)/cue.fadeIn;
    if (seconds>cue.hold) return (cue.stop-seconds)/(cue.stop-cue.hold);
    return 1;
  }
  function drawPlate(plate, slate) {
    const c=plate.getContext('2d'), w=plate.width,h=plate.height;
    c.clearRect(0,0,w,h);
    if (slate) { c.fillStyle='#000';c.fillRect(0,0,w,h); }
    c.imageSmoothingQuality='high';
    const width=w*window.PPK_TAPE_TITLES.width, height=width*logo.naturalHeight/logo.naturalWidth;
    const x=(w-width)/2, y=(h-height)/2;
    c.drawImage(logo,x,y,width,height);
    if (slate) {
      // Re-ink the darkest marks on the replaceable decal. The luminance pass goes
      // black over yellow and light colours, leaving those pixels intact in screen mode.
      // Native compositing works even when file:// assets cannot be sampled in JS.
      c.save();
      if ('filter' in c) {
        c.globalCompositeOperation='screen';
        c.filter='grayscale(1) invert(1) brightness(.64) contrast(8) brightness(.92)';
        c.drawImage(logo,x,y,width,height);
      } else {
        // Older canvases: a narrow ivory rim around the original lettering.
        c.shadowColor='#e7e5dd';c.shadowBlur=1.9;
        for (const offset of [-1.25,1.25]) {
          c.shadowOffsetX=offset;c.shadowOffsetY=offset;
          c.drawImage(logo,x,y,width,height);
        }
      }
      c.restore();
    }
    // Average the colour emitted by this artwork once, before mixing it into the room light.
    const swatch=document.createElement('canvas');swatch.width=48;swatch.height=27;
    const sample=swatch.getContext('2d');sample.drawImage(plate,0,0,48,27);
    try {
      const rgba=sample.getImageData(0,0,48,27).data;
      const sum=[0,0,0,0], count=rgba.length/4;
      for (let i=0;i<rgba.length;i+=4) {
        const alpha=rgba[i+3]/255;sum[3]+=alpha/count;
        for(let k=0;k<3;k++) {
          const s=rgba[i+k]/255;
          const linear=s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);
          sum[k]+=linear*alpha/count;
        }
      }
      plateColours.set(slate,sum);
    } catch (error) {
      // Browsers can display a neighbouring image on file:// but forbid reading its pixels.
      if (error.name!=='SecurityError') throw error;
      if (slate) plateColours.set(slate,[.012,.012,.007,1]);
    }
    plate.dispatchEvent(new Event('load'));
  }
  function titleFrame(slate=false) {
    if (!plates.has(slate)) {
      const plate=document.createElement('canvas');
      plate.width=1280;plate.height=720;plates.set(slate,plate);
      if (logo?.complete && logo.naturalWidth) drawPlate(plate,slate);
    }
    if (!logo) {
      logo=new Image();
      logo.onload=()=>{
        for (const [type,p] of plates) drawPlate(p,type);
      };
      logo.src=window.PPK_CONVOY_WORDMARK || window.PPK_TAPE_TITLES.image;
    }
    return plates.get(slate);
  }
  function prepareTitles(id) {
    for (const cue of window.PPK_TAPE_TITLES[id]||[]) titleFrame(!!cue.slate);
  }
  function applyTitleLight(video,rgb) {
    const time=video.currentTime, id=video.dataset.tape;
    const cue=titleCue(id,time);
    if (!cue) return;
    const mean=plateColours.get(!!cue.slate);
    if (!mean) return;
    const alpha=titleAt(id,time);
    for(let k=0;k<3;k++) rgb[k]=rgb[k]*(1-alpha*mean[3])+alpha*mean[k];
  }
  function bindFilmTitle(video,holder) {
    let active=false, callback=null, current=null, previous=-1, layer;
    const timedFrames=typeof video.requestVideoFrameCallback==='function';
    function copy() {
      const ctx=layer.getContext('2d');
      ctx.clearRect(0,0,layer.width,layer.height);ctx.drawImage(current,0,0);
    }
    function paint(seconds) {
      if (!active) return;
      const alpha=video.readyState>=2?titleAt(video.dataset.tape,seconds):0;
      if (alpha>0) {
        const plate=titleFrame(!!titleCue(video.dataset.tape,seconds)?.slate);
        if (!layer) {
          layer=document.createElement('canvas');
          layer.width=plate.width;layer.height=plate.height;
          layer.className='film-wordmark';
          layer.setAttribute('aria-hidden','true');holder.append(layer);
        }
        if (current!==plate) {
          current?.removeEventListener('load',copy);
          current=plate;current.addEventListener('load',copy);copy();
        }
      }
      if (layer && alpha!==previous) {
        layer.hidden=!alpha;
        layer.style.opacity=String(alpha);
        previous=alpha;
      }
    }
    function tick(stamp, frame) {
      callback=null;
      paint(frame?.mediaTime??video.currentTime);
      schedule();
    }
    function schedule() {
      if (!active || callback!==null || video.paused || video.ended) return;
      callback=timedFrames?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
    }
    function sync() {paint(video.currentTime);schedule();}
    for (const type of ['loadeddata','emptied','seeked','pause','playing','ended','timeupdate']) video.addEventListener(type,sync);
    return visible=>{
      active=!!visible;
      if (active) {sync();return;}
      if (callback!==null) {
        if (timedFrames) video.cancelVideoFrameCallback(callback);else cancelAnimationFrame(callback);
        callback=null;
      }
      if (layer) layer.hidden=true;
      previous=-1;
    };
  }
  return {sourceRect,captionAt,captionBox,makeCaptionBand,titleAt,titleCue,titleFrame,prepareTitles,applyTitleLight,bindFilmTitle};
})();

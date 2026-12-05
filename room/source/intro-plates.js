(() => {
  'use strict';
  const width = 2048, height = 987;
  const poster = 'media/intro-hangar.webp';
  const lamps = {src:'media/intro-lamps.webp',x:582,y:308,w:899,h:259};
  window.PPK_INTRO_PLATES = {
    width, height, poster
  };

  // The complete illustration is sampled once at each point. A continuous motion field
  // keeps the handrail and its notice connected, including where they cross the truck.
  const flowFile = 'media/intro-flow.webp';
  const columns = 111, rows = 55, stride = columns + 1, count = stride*(rows+1);
  function raster(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas;
  }
  function load(src) {
    return new Promise(resolve=>{
      const img=new Image();
      img.decoding='async'; img.onload=()=>resolve(img); img.onerror=()=>resolve(null);
      img.src=src;
    });
  }
  function geometry(map) {
    const sampling = raster(stride,rows+1);
    const ctx = sampling.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(map,0,0,stride,rows+1);
    const bytes=ctx.getImageData(0,0,stride,rows+1).data;
    const uv=new Float32Array(count*2), depth=new Float32Array(count), motor=new Float32Array(count), wind=new Float32Array(count);
    for(let j=0,i=0;j<=rows;j++) for(let k=0;k<=columns;k++,i++) {
      uv[2*i]=k/columns; uv[2*i+1]=j/rows;
      depth[i]=bytes[i*4]/255*17-8;
      motor[i]=bytes[i*4+1]/255; wind[i]=bytes[i*4+2]/255;
    }
    return {uv,depth,motor,wind};
  }
  // A shader and the software renderer below consume the same inverse UV mesh.
  // Its maximum gradient is deliberately shallow: displaced contours follow their
  // neighbors continuously, and even a full left/right sweep cannot fold a cell.
  function changeUVs(g,pose,out) {
    const {x,y,shakeX,shakeY,t,reduced}=pose;
    for(let i=0;i<count;i++) {
      const u=g.uv[2*i],v=g.uv[2*i+1];
      let hx=0,hy=0;
      if(g.wind[i]>.003 && !reduced) {
        const breeze=t*1.35-v*6+u*3.6;
        hx=g.wind[i]*(2.72*Math.sin(breeze)+.68*Math.sin(t*2.42+u*8.5-v*5.5)+x*.80);
        hy=g.wind[i]*(.66*Math.cos(breeze)+.25*Math.sin(t*2.22-v*4));
      }
      out[2*i]=u-(x*g.depth[i]+shakeX*g.motor[i]+hx)/width;
      out[2*i+1]=v-(y*g.depth[i]*.68+shakeY*g.motor[i]+hy)/height;
    }
  }
  function webGLRenderer(canvas,g,base,light) {
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false,depth:false,stencil:false,powerPreference:'low-power'});
    if(!gl) return null;
    function shader(type,source) {
      const sh=gl.createShader(type); gl.shaderSource(sh,source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const vertex=shader(gl.VERTEX_SHADER,`
      attribute vec2 position; attribute vec2 uv;
      varying highp vec2 at;
      void main(){gl_Position=vec4(position.x*2.-1.,1.-position.y*2.,0.,1.);at=uv;}`);
    const fragment=shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform sampler2D scene; uniform sampler2D lamps; uniform float glow;
      varying highp vec2 at;
      void main(){
        vec3 rgb=texture2D(scene,at).rgb;
        vec2 lu=(at*vec2(2048.,987.)-vec2(582.,308.))/vec2(899.,259.);
        if(glow>0.001 && min(lu.x,lu.y)>=0. && max(lu.x,lu.y)<=1.) {
          vec4 lit=texture2D(lamps,lu);rgb=mix(rgb,lit.rgb,lit.a*glow);
        }
        gl_FragColor=vec4(rgb,1.);
      }`);
    const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffers=[],textures=[];
    function attribute(name,values,usage) {
      const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,values,usage);
      const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
      return buffer;
    }
    attribute('position',g.uv,gl.STATIC_DRAW);
    const dynamic=attribute('uv',g.uv,gl.DYNAMIC_DRAW);
    const index=new Uint16Array(rows*columns*6);
    for(let j=0,n=0;j<rows;j++)for(let i=0;i<columns;i++) {
      const a=j*stride+i,b=a+stride;
      index[n++]=a;index[n++]=a+1;index[n++]=b;
      index[n++]=a+1;index[n++]=b+1;index[n++]=b;
    }
    const indices=gl.createBuffer();buffers.push(indices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW);
    function texture(name,unit,img) {
      const tex=gl.createTexture();textures.push(tex);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
    }
    texture('scene',0,base);texture('lamps',1,light);
    const glowAt=gl.getUniformLocation(program,'glow');
    return {
      draw(uv,glow,w,h) {
        if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
        gl.bindBuffer(gl.ARRAY_BUFFER,dynamic);gl.bufferSubData(gl.ARRAY_BUFFER,0,uv);gl.uniform1f(glowAt,glow);
        gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0);
      },
      destroy() {
        for(const b of buffers)gl.deleteBuffer(b);for(const tex of textures)gl.deleteTexture(tex);
        gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }

  // On devices without WebGL use a scan-converted continuous texture instead of
  // clipped DOM or canvas triangles: edges have no antialias seams or overlaps.
  function softwareRenderer(canvas,base,light) {
    const ctx=canvas.getContext('2d',{alpha:false});
    let off,on,source,frame,dst,w0=0,h0=0,lastLight=-1,lampArea=null;
    const line = new Float32Array(stride*2);
    function resize(w,h) {
      w0=w;h0=h;canvas.width=w;canvas.height=h;
      const tex=raster(w,h),sample=tex.getContext('2d',{willReadFrequently:true});
      sample.drawImage(base,0,0,w,h);
      off=new Uint32Array(sample.getImageData(0,0,w,h).data.buffer);source=off.slice();
      sample.drawImage(light,lamps.x*w/width,lamps.y*h/height,lamps.w*w/width,lamps.h*h/height);
      on=new Uint32Array(sample.getImageData(0,0,w,h).data.buffer);
      lampArea=[Math.max(0,Math.floor(lamps.x*w/width)-1),Math.ceil((lamps.x+lamps.w)*w/width)+1,
        Math.max(0,Math.floor(lamps.y*h/height)-1),Math.ceil((lamps.y+lamps.h)*h/height)+1];
      frame=ctx.createImageData(w,h);dst=new Uint32Array(frame.data.buffer);lastLight=-1;
    }
    function blendPixels(a,b,amount) {
      const rb=((((a&0x00ff00ff)*(256-amount)+(b&0x00ff00ff)*amount)>>>8)&0x00ff00ff);
      const gn=((((a&0x0000ff00)*(256-amount)+(b&0x0000ff00)*amount)>>>8)&0x0000ff00);
      return (0xff000000|rb|gn)>>>0;
    }
    function headlight(glow) {
      const n=Math.round(glow*128)*2;
      if(n===lastLight)return;
      const [x0,x1,y0,y1]=lampArea;
      for(let j=y0;j<y1;j++)for(let i=j*w0+x0,end=j*w0+x1;i<end;i++)source[i]=blendPixels(off[i],on[i],n);
      lastLight=n;
    }
    return {
      draw(uv,glow,w,h,onlyWind=false) {
        if(w0!==w || h0!==h) {resize(w,h);onlyWind=false;}
        headlight(glow);
        // Once the camera and engine are at rest, only the small wind field changes.
        const x0=onlyWind?Math.floor(w*.365):0, x1=onlyWind?Math.ceil(w*.688):w;
        const y0=onlyWind?Math.floor(h*.402):0, y1=onlyWind?Math.ceil(h*.823):h;
        for(let y=y0;y<y1;y++) {
          let pixel=y*w+x0;
          const v=(y+.5)*rows/h, j=Math.min(rows-1,Math.floor(v)), f=v-j, start=j*stride*2;
          for(let i=0;i<stride*2;i++)line[i]=uv[start+i]+f*(uv[start+2*stride+i]-uv[start+i]);
          for(let k=Math.floor((x0+.5)*columns/w),x=x0;x<x1&&k<columns;k++){
            const end=Math.min(x1,Math.ceil((k+1)*w/columns-.5));
            const sx=line[2*k]*w-.5,sy=line[2*k+1]*h-.5;
            const dx=(line[2*k+2]-line[2*k])*columns,dy=(line[2*k+3]-line[2*k+1])*h*columns/w;
            const advance=x+.5-k*w/columns;
            let u=sx+advance*dx,vv=sy+advance*dy;
            for(;x<end;x++,pixel++,u+=dx,vv+=dy){
              const a=Math.max(0,Math.min(w-1.001,u)),b=Math.max(0,Math.min(h-1.001,vv));
              const ix=a|0,iy=b|0,fx=((a-ix)*256)|0,fy=((b-iy)*256)|0;
              const idx=iy*w+ix;
              dst[pixel]=blendPixels(blendPixels(source[idx],source[idx+1],fx),blendPixels(source[idx+w],source[idx+w+1],fx),fy);
            }
          }
        }
        ctx.putImageData(frame,0,0,x0,y0,x1-x0,y1-y0);
      },
      destroy(){canvas.width=canvas.height=1;off=on=source=frame=dst=null;}
    };
  }
  function mount(stage,assetURL) {
    let dead=false,canvas=null,renderer=null,field=null,coords=null,surfaceWidth=0,software=false,lastFrame=-1,lastPose=null,previousPose=null;
    let flatLight=null;
    const opts=new AbortController();
    const plane=document.createElement('div');plane.className='intro-art-layer';plane.dataset.introLayer='illustration';
    Object.assign(plane.style,{width:width+'px',height:height+'px',inset:'0',backgroundSize:'100% 100%',pointerEvents:'none'});stage.append(plane);
    let images=null;
    function usePoster() {
      software=true;renderer?.destroy();renderer=null;canvas?.remove();canvas=null;
      plane.dataset.renderer='poster';
      if(!images[2])return;
      flatLight=images[2];
      Object.assign(flatLight.style,{position:'absolute',left:lamps.x+'px',top:lamps.y+'px',width:lamps.w+'px',height:lamps.h+'px',opacity:'0'});
      plane.append(flatLight);
    }
    function resize() {
      const display=stage.getBoundingClientRect().width || width;
      const cap=software?1440:width;
      surfaceWidth=Math.min(cap,Math.max(640,Math.ceil(display*Math.min(2,window.devicePixelRatio||1)/16)*16));
      lastFrame=-1;
    }
    function useSoftware(){
      software=true;renderer?.destroy();renderer=null;canvas?.remove();
      canvas=raster(1,1);Object.assign(canvas.style,{width:'100%',height:'100%',display:'block'});plane.append(canvas);
      plane.dataset.renderer='software';
      renderer=softwareRenderer(canvas,images[0],images[2]);resize();
    }
    const ready=Promise.all([poster,flowFile,lamps.src].map(file=>load(assetURL(file)))).then(loaded=>{
      if(dead)return false;
      images=loaded;
      if(images[0])plane.style.backgroundImage='url("'+images[0].src+'")';
      if(!images[0])return false;
      if(!images[1] || !images[2]){usePoster();return true;}
      // Some browsers deny pixel reads when index.html is opened from a bare file directory.
      // The embedded standalone edition uses same-origin blob URLs and keeps full depth.
      try{field=geometry(images[1]);coords=field.uv.slice();}catch{usePoster();return true;}
      canvas=raster(1,1);Object.assign(canvas.style,{width:'100%',height:'100%',display:'block'});plane.append(canvas);
      try{renderer=webGLRenderer(canvas,field,images[0],images[2]);}catch{}
      if(!renderer)useSoftware();
      else {
        canvas.addEventListener('webglcontextlost',e=>{
          if(dead || software)return;
          e.preventDefault();useSoftware();if(lastPose)render(lastPose);
        },{signal:opts.signal});
      }
      plane.dataset.renderer=software?'software':'webgl';
      resize();render(lastPose||{x:0,y:0,t:0,shakeX:0,shakeY:0,glow:0,reduced:false});
      return true;
    });
    window.addEventListener('resize',resize,{passive:true,signal:opts.signal});
    function render(pose) {
      lastPose=pose;
      if(!dead && plane.dataset.renderer==='poster') {
        const x=pose.x*2.6+pose.shakeX,y=pose.y*1.768+pose.shakeY;
        plane.style.transform='translate('+x+'px,'+y+'px)';
        if(flatLight)flatLight.style.opacity=String(pose.glow);
        return;
      }
      if(!renderer||dead)return;
      const now=performance.now();
      if(software && lastFrame>=0 && now-lastFrame<39 && !pose.reduced)return;
      const onlyWind=lastFrame>=0 && previousPose && Math.abs(pose.x-previousPose.x)<.0001 && Math.abs(pose.y-previousPose.y)<.0001 &&
        pose.shakeX===0 && pose.shakeY===0 && previousPose.shakeX===0 && previousPose.shakeY===0 && pose.glow===previousPose.glow;
      changeUVs(field,pose,coords);
      try{renderer.draw(coords,pose.glow,surfaceWidth,Math.round(surfaceWidth*height/width),onlyWind);}
      catch{usePoster();return render(pose);}
      previousPose=pose;lastFrame=now;
    }
    return {ready,render,destroy(){dead=true;opts.abort();renderer?.destroy();renderer=null;images=null;plane.remove();}};
  }
  window.PPK_INTRO_DEPTH={mount};
})();

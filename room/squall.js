// Outdoor snow only. Both renderers sample the room clock; the storm never
// installs timers, an independent animation loop or a full-screen overlay.
window.PPKSquall=(()=>{
  'use strict';
  function randomField(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }

  // Integrate the same three wind components driving the gusts. Position is
  // continuous across speed changes and needs no catch-up on opening the blinds.
  function wind(t,state){
    const a=1.37*t+.46,b=.56*t+1.4,c=2.57*t;
    state.x=t;
    state.y=.68*t-.25/1.37*Math.cos(a)-.17/.56*Math.cos(b)-.08/2.57*Math.cos(c);
    state.z=.5+.25*Math.sin(a)+.17*Math.sin(b)+.08*Math.sin(c);
  }

  // A seamless 32 KiB opacity field for windblown powder. Paint it once;
  // the renderer advects the same field on two differently sheared planes.
  let powder;
  function driftMap(){
    if(powder)return powder;
    const w=256,h=128,rand=randomField(8711);
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    const ctx=tile.getContext('2d'),im=ctx.createImageData(w,h);
    const n=new Float32Array(w*h),s=t=>t*t*(3-2*t);
    for(let o=0;o<5;o++){
      const cols=4<<o,rows=5<<o,values=Float32Array.from({length:cols*rows},rand);
      const weight=.52*(.55**o);
      for(let y=0;y<h;y++){
        const fy=y*rows/h,r=fy|0,ry=s(fy-r),a=r*cols,b=(r+1)%rows*cols;
        for(let x=0;x<w;x++){
          const fx=x*cols/w,i=fx|0,j=(i+1)%cols,rx=s(fx-i);
          const top=values[a+i]*(1-rx)+values[a+j]*rx;
          const bottom=values[b+i]*(1-rx)+values[b+j]*rx;
          n[y*w+x]+=weight*(top+(bottom-top)*ry);
        }
      }
    }
    for(let i=0,k=0;i<n.length;i++,k+=4){
      im.data[k]=220;im.data[k+1]=237;im.data[k+2]=244;
      im.data[k+3]=255*s(Math.min(1,Math.max(0,(n[i]-.24)*1.58)));
    }
    ctx.putImageData(im,0,0);powder=tile;return tile;
  }

  function makeOutdoor(T,parent,x,y,glassZ,rnd){
    const state=new T.Vector3(),weather=new T.Group();
    weather.name='Windborne powder';parent.add(weather);
    const map=new T.CanvasTexture(driftMap());
    map.wrapS=map.wrapT=T.RepeatWrapping;
    const haze=new T.Mesh(new T.PlaneGeometry(4.12,2.79),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{flow:{value:state},mist:{value:map}},
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform vec3 flow;uniform sampler2D mist;
        void main(){
          float t=flow.x, drift=flow.y;
          float cloud=texture2D(mist,vec2(v.x*.92-drift*.17,v.y+v.x*.2+.026*t)).a;
          vec2 ripple=vec2(v.x*1.35-drift*.52,v.y*2.7+.35*v.x+.05*t+.085*cloud);
          float ground=texture2D(mist,ripple).a*(1.-smoothstep(.0,.56,v.y));
          float density=.025+(.085+.41*flow.z)*cloud+.42*ground;
          gl_FragColor=vec4(.86,.93,.97,density);
        }`
    }));
    haze.position.set(x,y,glassZ-.63);haze.renderOrder=-3;weather.add(haze);

    // All four corners of a flake share a seed. Its depth, fall rate,
    // turbulence and motion blur are evaluated on the GPU in one draw.
    const count=430,quad=new T.InstancedBufferGeometry();
    quad.setIndex([0,1,2,2,3,0]);
    quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    const seeds=Float32Array.from({length:count*4},rnd);
    quad.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
    quad.instanceCount=count;
    quad.boundingSphere=new T.Sphere(new T.Vector3(),2.63);
    const flakes=new T.Mesh(quad,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{flow:{value:state}},
      vertexShader:`attribute vec4 seed;uniform vec3 flow;varying vec2 pos;varying float strength;
        void main(){
          float t=flow.x,drift=flow.y,gust=flow.z;
          float nearLayer=seed.z*seed.z;
          float phase=seed.x*29.+t*(1.9+seed.w*1.2);
          float speed=.20+.59*nearLayer+.19*seed.w;
          float u=seed.x+drift*speed+.017*sin(phase);
          float v=seed.y-t*(.053+.091*seed.w)-drift*.066+.038*sin(phase*.81);
          vec3 center=vec3((fract(u)-.5)*4.12,(fract(v)-.5)*2.77,(nearLayer-.5)*.51);
          float slope=.12+.21*seed.w-.24*cos(phase*.81)+.13*(1.-gust);
          float size=.003+.005*nearLayer+.003*seed.w;
          float lengthX=size+speed*(.012+.044*gust)*(.56+.87*seed.x);
          vec2 span=vec2(lengthX, -lengthX*slope);
          center.xy+=position.x*span+position.y*size*vec2(slope,1.);
          pos=position.xy;strength=(.41+.36*nearLayer)*(.71+.29*seed.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(center,1.);
        }`,
      fragmentShader:`varying vec2 pos;varying float strength;
        void main(){
          float a=(1.-smoothstep(.08,1.,dot(pos,pos)))*strength*(.94+.28*pos.x);
          gl_FragColor=vec4(.94,.98,1.,a);
        }`
    }));
    flakes.position.set(x,y,glassZ-.322);flakes.renderOrder=-2;weather.add(flakes);
    return function update(time,active){
      weather.visible=active;
      if(active)wind(time,state);
    };
  }

  // The software path clips to the photographed panes. Draw three layers
  // of strokes in three batches rather than compositing a sprite per flake.
  function makePlate(ctx){
    const state={},rand=randomField(127),count=270;
    const seeds=Float32Array.from({length:count*4},rand);
    let mist;
    return function paint(time,x,y,w,h){
      wind(time,state);
      mist??=ctx.createPattern(driftMap(),'repeat');
      const drift=state.y,gust=state.z;
      ctx.save();ctx.translate(x,y);
      const opacity=ctx.globalAlpha;
      function veil(scaleX,scaleY,speed,lift,alpha){
        ctx.save();
        ctx.globalAlpha=opacity*alpha;ctx.fillStyle=mist;
        const phase=drift*speed,shift=(phase-Math.floor(phase)-1)*256*scaleX;
        ctx.transform(scaleX,scaleX*.15,0,scaleY,shift,.15*shift-(time*lift%1)*128*scaleY);
        ctx.fillRect(0,-168,256+w/scaleX,340+h/scaleY);
        ctx.restore();
      }
      veil(w/214,h/138,.21,.03,.10+.45*gust);
      veil(w/346,h/277,.59,.05,.05+.11*gust);
      ctx.strokeStyle='#edfbff';ctx.lineCap='round';
      const n=w*h<75000?47:90;
      for(let row=0;row<3;row++){
        const k=row*.5;
        ctx.globalAlpha=opacity*(.33+.21*k);
        ctx.lineWidth=.65+k*.91;ctx.beginPath();
        for(let j=0;j<n;j++){
          const i=(row*90+j)*4,a=seeds[i],b=seeds[i+1],c=seeds[i+2],d=seeds[i+3];
          const phase=a*29+time*(1.9+d*1.2),speed=.20+.55*k*k+.19*d;
          const u=a+drift*speed+.017*Math.sin(phase),v=b+time*(.053+.091*d)+drift*.066-.038*Math.sin(phase*.81);
          const px=(u-Math.floor(u))*(w+32)-16,py=(v-Math.floor(v))*(h+20)-10;
          const len=1.1+speed*(3+11*gust)*(.56+.87*c);
          const slope=.12+.21*d-.24*Math.cos(phase*.81)+.13*(1-gust);
          ctx.moveTo(px-len,py-len*slope);ctx.lineTo(px,py);
        }
        ctx.stroke();
      }
      ctx.restore();
    };
  }
  return {makeOutdoor,makePlate};
})();

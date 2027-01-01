/* ULM | perspective hangar. All distances in scene units, +Z into the room.
   One depth-tested batch for the floor, backplate, rigging and kinetics.
   One additive batch for volumetric light, haze and stage effects. */
function createStage3D(imgs) {
  const view=document.createElement('canvas');
  const gl=view.getContext('webgl',{alpha:false, antialias:false,depth:true,stencil:false,
      preserveDrawingBuffer:false,premultipliedAlpha:false,powerPreference:'high-performance'});
  if(!gl)return null;
  const vs=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  attribute vec3 p;
  attribute vec2 uv;
  attribute vec4 col;
  uniform vec4 eye;
  uniform vec4 lens;
  varying vec2 tc;
  varying vec3 world;
  varying vec4 paint;
  void main(){
    vec3 d=p-eye.xyz;
    vec2 axis=vec2(d.x+d.z*eye.w,d.y);
    axis=vec2(axis.x-lens.w*axis.y,axis.y+lens.w*axis.x);
    gl_Position=vec4(axis*lens.xy+vec2(0.,lens.z*d.z),d.z*1.0143885-.892086,d.z);
    tc=uv;paint=col;world=p;
  }`;
  const fs=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  varying vec2 tc;
  varying vec3 world;
  varying vec4 paint;
  uniform sampler2D plate;
  uniform vec4 fx; // time, bass, energy, drop
  uniform vec4 shape; // aspect, garage, reduced, beat
  uniform vec4 mood; // colour grading, advance blackout, swell, low band
  uniform vec3 hot;
  uniform vec3 cool;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float noise(vec2 p){
    vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float grit(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(noise(i),noise(i+vec2(1.,0.)),f.x),
      mix(noise(i+vec2(0.,1.)),noise(i+1.),f.x),f.y);
  }
  float glow(float d,float w){return 1./(1.+sq(d/w));}
  vec3 wall(vec2 q){
    // Keep the solar disc circular on ultrawide displays by easing the
    // anamorphic adjustment into the two side galleries.
    float stretch=clamp(shape.x*.5625-1.,-.12,.49);
    q.x+=stretch*(q.x-.5)*(1.-smoothstep(.085,.45,abs(q.x-.5)));
    vec3 c=texture2D(plate,q).rgb;
    float e=fx.z,k=fx.y,d=fx.w;
    float edges=abs(q.x-.5)*2.;
    if(shape.y>.5) {
      c*=.98-.19*edges*edges;
      c+=vec3(.21,.105,.04)*glow(length((q-vec2(.5,.31))*vec2(1.7,1.)),.24);
    }else{
      float sun=length((q-vec2(.5,.463))*vec2(1.778,1.));
      float bloom=glow(sun,.187);
      c*=.78+.21*e+.1*k-.16*edges*edges+.15*d;
      c+=vec3(1.,.28,.045)*bloom*(.08+k*.22+e*.09+d*.13);
      c+=cool*edges*edges*(.019+e*.023);
      float dark=smoothstep(.03,.32,q.y);
      c*=.34+.66*dark;
    }
    return c;
  }
  vec3 deck(){
    vec2 p=world.xz;
    float aspect=shape.x;
    float depth=max(.01,p.y);
    float k=fx.y,e=fx.z,d=fx.w;
    vec2 q=vec2(.5+p.x/(depth*aspect),.50+4.8/depth);
    float garage=shape.y;
    float rough=grit(p*vec2(7.,19.))-.5;
    float streak=grit(p*vec2(5.,.53))-.5;
    vec2 refl=vec2(q.x,.66-(q.y-.66)*.98)+vec2(rough*.012+streak*.006,rough*.065);
    vec3 c=texture2D(plate,clamp(q,0.,1.)).rgb;
    vec3 m=texture2D(plate,refl).rgb*.45+
      (texture2D(plate,refl+vec2(.003,.035)).rgb+texture2D(plate,refl-vec2(.003,.035)).rgb)*.275;
    if(garage>.5){
      c=c*(.875+rough*.13)+m*.15;
      c+=vec3(.36,.165,.04)*glow(q.x-.5,.09)*(.31+k*.14+streak*.28);
      return c*mix(1.,.23,smoothstep(.97,1.28,q.y));
    }
    float grain=grit(p*vec2(16.,32.));
    float speck=grit(p*vec2(125.,100.));
    vec2 cell=fract(p/2.5);
    vec2 dist=min(cell,1.-cell);
    float line=smoothstep(.002,.009,min(dist.x,dist.y));
    float bolt=1.-smoothstep(.006,.011,length(dist-vec2(.025)));
    float panel=noise(floor(p/2.5));
    float shade=.86+rough*.12+grain*.08+speck*.05+panel*.11;
    vec3 tint=vec3(.047,.031,.099)+c*.27;
    vec3 reflection=m*vec3(.42,.37,.45)*(.57+.3*e+.2*d+.18*k+streak*.28+rough*.19);
    vec3 base=(tint+reflection)*shade;
    base+=mix(cool,hot,smoothstep(.25,.75,q.x))*(.045+.08*e+.04*k)
         *(glow(abs(q.x-.5)-.36,.055)+.65*glow(abs(q.x-.5)-.21,.04))*(.91+streak*.63);
    vec2 center=vec2(p.x/(aspect*5.96),(depth-16.35)/5.83);
    float r=length(center)-1.;
    float phase=fract(shape.w*.25);
    float wave=glow(r+.82-.94*phase,.021)*(1.-phase)*(.03+.08*e)*(1.-shape.z);
    float angle=atan(center.x,max(abs(center.y),.0001)*(center.y<0.?-1.:1.));
    float tick=step(.73,fract((angle+3.14159265)*15.278874));
    float strip=glow(r,.014)*1.1 +glow(r-.066,.004)*.54*tick
        +glow(r+.032,.006)*.29+glow(r,.073)*.25+wave;
    vec3 ring=mix(cool,hot,smoothstep(-.13,.08,center.x));
    base+=ring*strip*(.72+.36*k+.3*d)*(.67+grain*.35+speck*.29);
    base+=vec3(.55,.38,.27)*glow(r,.006)*(.5+.32*k);
    base*=mix(.45,1.,line)*(1.-.55*bolt);
    base+=vec3(.08,.08,.105)*(1.-smoothstep(.001,.006,abs(min(dist.x,dist.y)-.011)));
    base*=1.-.77*smoothstep(.947,1.19,q.y);
    return base;
  }
  void main(){
    float mode=paint.a;
    vec3 c=paint.rgb;
    if(mode<.5){c=wall(tc);}
    else if(mode<1.5){c=deck();}
    else if(mode<2.5){} // inked metal
    else if(mode<3.5){ // LED tiles with independent edge lighting
      vec2 b=abs(tc-.5)*2.;
      float frame=max(b.x,b.y);
      vec2 pix=fract(tc*vec2(10.,19.))-.5;
      float grid=1.-smoothstep(.31,.53,length(pix));
      float wave=sin(tc.x*3.+tc.y*5.+world.x*.78+world.z*.8+shape.w*1.57);
      float brightness=.61+.23*wave+.15*grid;
      vec3 light=c*(brightness+.17*fx.y);
      light+=vec3(.23,.18,.13)*smoothstep(.72,1.,wave);
      light=mix(light,c*1.17,smoothstep(.82,.94,frame));
      c=mix(light,vec3(.034,.013,.067),smoothstep(.94,.995,frame));
    }else if(mode<4.5){
      vec2 a=tc*2.-1.;
      float r=dot(a,a);
      float blend=max(0.,1.-r);
      c*=blend*blend*(.39+1./(.15+26.*r));
    }else if(mode<5.5){ // cone
      float x=abs(tc.x*2.-1.);
      float power=sq(max(0.,1.-x*x))*sq(max(0.,1.-tc.y));
      float textureNoise=grit(vec2(world.x*.66+fx.x*.33,world.y*.9+world.z*.23));
      c*=power*(.77+.47*textureNoise);
    }else if(mode<6.5){ // laser core and soft skirt
      float dist=abs(tc.x*2.-1.);
      c*=glow(dist,.23)*.99*(1.-tc.y*.87);
    }else if(mode<7.5){
      float a=length(tc*2.-1.);
      c*=sq(max(0.,1.-a));
    }else{
      float h=tc.y;
      float n=grit(vec2(tc.x*3.,tc.y*4.+fx.x*2.7));
      float d=abs(2.*tc.x-1.);
      c*=(.28+.9*n)*sat((1.-d)*2.)*sat((1.-h)*2.)*sat(h*9.);
    }
    if(mood.x>.001&&mode<2.5){
      float a=world.x/max(1.0,world.z*shape.x);
      float s=smoothstep(-.36,.36,a+.12*sin(shape.w*.39+world.y*.31));
      vec3 gel=mix(cool,hot,s);
      float light=dot(c,vec3(.27,.58,.15));
      float br=max(max(c.r,c.b),c.g);
      float edge=clamp(br*1.52-.1,0.,1.);
      vec3 chroma=mix(vec3(.096,.071,.196),gel*1.85+.055,edge*.74+.26);
      vec3 split=mix(gel,cool,clamp((c.b-c.r)*2.,0.,1.));
      vec3 c2=light*chroma+split*(.12*br+.05*light*mood.w);
      c2+=smoothstep(.59,1.12,br)*vec3(.26,.26,.31);
      c=mix(c,c2,clamp(mood.x*(mode<.5?.98:.89),0.,1.));
      c*=1.0-mood.y*.82;
      // The banks move in opposite directions and rake the floor in perspective.
      float sweep=sin(shape.w*.7854+world.y*.34+world.z*.29);
      float band=1.-smoothstep(.035,.145,abs(a-.38*sweep));
      c+=gel*band*(.06+.21*fx.y+.13*mood.w)*(.45+light)*mood.x*(1.-mood.y);
      c*=.93+.26*fx.y+.18*fx.w;
    }
    gl_FragColor=vec4(c,1.);
  }`;
  function shader(type,source){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    return sh
  }
  let program,buffer,textures,loc;
  function makeTexture(image){
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    return tex;
  }
  function init(){
    program=gl.createProgram();
    const vert=shader(gl.VERTEX_SHADER,vs),frag=shader(gl.FRAGMENT_SHADER,fs);
    gl.attachShader(program,vert);gl.attachShader(program,frag);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vert);gl.deleteShader(frag);
    gl.useProgram(program);
    loc={};for(const name of ['eye','lens','shape','fx','cool','hot','mood','plate']) loc[name]=gl.getUniformLocation(program,name);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,n,start] of [['p',3,0],['uv',2,3],['col',4,5]]){
      const index=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,n,gl.FLOAT,false,36,start*4)
    }
    textures=[makeTexture(imgs.club),makeTexture(imgs.garage)];
    gl.uniform1i(loc.plate,0);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE);
    gl.clearColor(.025,.013,.07,1);
  }
  try{init()}catch(e){console.warn('Stage shader',e);return null}
  let failed=false;
  view.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true});
  view.addEventListener('webglcontextrestored',()=>{try{init();failed=false}catch(e){console.warn(e)}});
  let points=new Float32Array(9*40960),ptr=0;
  function vertex(p,u,v,c,mode){
    points[ptr++]=p[0];points[ptr++]=p[1];points[ptr++]=p[2];points[ptr++]=u;points[ptr++]=v;
    points[ptr++]=c[0];points[ptr++]=c[1];points[ptr++]=c[2];points[ptr++]=mode;
  }
  function quad(a,b,c,d,ink,mode=2){
    vertex(a,0,0,ink,mode);vertex(b,1,0,ink,mode);vertex(c,1,1,ink,mode);
    vertex(a,0,0,ink,mode);vertex(c,1,1,ink,mode);vertex(d,0,1,ink,mode);
  }
  const sin=Math.sin,cos=Math.cos,pi=Math.PI,random=i=>Math.abs(sin(i*22.893+9.121)*412.181)%1;
  const black=[.023,.014,.056],dark=[.054,.042,.095],steel=[.135,.112,.187];
  const mul=(c,s)=>[c[0]*s,c[1]*s,c[2]*s],mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];
  function rect(x,y,z,w,h,color,mode=2){
    quad([x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z],color,mode)
  }
  function bar(a,b,width,c,start=0,mode=2,end=width){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    let x=dy*a[2]-dz*(a[1]-4.8), y=dz*a[0]-dx*a[2], z=dx*(a[1]-4.8)-dy*a[0];
    const r=1/(Math.sqrt(x*x+y*y+z*z)||1);x*=r;y*=r;z*=r;
    const o=(p,k)=>[p[0]+x*k,p[1]+y*k,p[2]+z*k-start];
    quad(o(a,-width),o(a,width),o(b,end),o(b,-end),c,mode)
  }
  function glow(p,r,c){
    rect(p[0],p[1],p[2]-.086,r,r,c,4);
  }
  function shapeBox(x,y,z,w,h,d,c,lit){
    rect(x,y,z,w,h,c);
    const off=x<0?w:-w,a=x+off, zz=z+2*d;
    quad([a,y+h,z],[a,y+h,zz],[a,y-h,zz],[a,y-h,z],lit);
    const y0=y+(y>=4.8?-h:h);
    quad([x-w,y0,z],[x+w,y0,z],[x+w,y0,zz],[x-w,y0,zz],dark);
  }
  function truss(a,b,width,segments,rim){
    const sx=b[0]-a[0],sy=b[1]-a[1],sz=b[2]-a[2];
    const point=(k,j)=>[a[0]+sx*k/segments,a[1]+sy*k/segments+width*j,a[2]+sz*k/segments];
    for(let i=0;i<segments;i++){
      bar(point(i,-1),point(i+1,1),.027,steel);
      bar(point(i,1),point(i+1,-1),.034,dark);
      bar(point(i,1),point(i,-1),.043,black,.015);
    }
    for(let j of [-1,1]){
      bar(point(0,j),point(segments,j),.071,black,.035);
      bar(point(0,j+.15),point(segments,j+.15),.012,rim,.060)
    }
  }
  const pale=[.68,.78,1],warm=[1,.52,.13];
  const white=[1,.93,.8];
  function rig(x,y,z,size,c){
    bar([x,y+.32*size,z],[x,y-.25*size,z],.085*size,black);
    shapeBox(x,y-.22*size,z-.14*size,.4*size,.23*size,.24*size,black,dark);
    rect(x,y-.34*size,z-.15*size,.32*size,.052*size,c);
    rect(x,y-.32*size,z-.165*size,.20*size,.024*size,white);
  }
  function render(width,height,t,beat,kick,energy,drop,practice,reduce,cue){
    if(failed||gl.isContextLost()||!width||!height)return null;
    const ratio=width/height, mobile=ratio<1.10;
    const down=Math.min(1,Math.sqrt((mobile?955000:1590000)/(width*height)),2160/width,1800/height);
    const w=Math.max(2,Math.round(width*down)),h=Math.max(2,Math.round(height*down));
    if(view.width!==w||view.height!==h){view.width=w;view.height=h}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    ptr=0;
    const a=mobile?.53:1, span=ratio/a;
    const aspect=Math.max(1.66,span);
    const q=reduce?0:t,b=reduce?0:beat;
    const k=reduce?0:Math.min(1,kick||0);
    const e=reduce?.47:Math.min(1,energy||0);
    const d=reduce?0:Math.min(1,drop||0);
    const pulse=.5+.5*sin(b*.3927);
    const cam=reduce?0:practice?.27:1;
    const slide=cam*(.30*sin(q*.55)+.12*sin(q*.97));
    const yaw=slide/26;
    const lean=cam*(.006*sin(q*.82)+.0035*sin(b*.3927));
    const z=cam*(.34*sin(q*.36)+d*.35);
    const f=1.036+cam*(.008*sin(b*.19635)+.01*d);
    const heat=reduce?.12:.5+.5*sin(q*.28-.6);
    let hot=mix([1,.21,.03],[1,.035,.28],heat*.67);
    let cool=mix([.03,.86,1],[.55,.18,1],.81*heat);
    if(practice){hot=[1,.43,.075];cool=[.14,.91,.7]}
    if(cue){
      hot=cue.hot;cool=cue.cool;
    }
    const ramp=cue?cue.light:0,dim=cue?1-.87*cue.pre:1,hit=cue?cue.snap:0;
    gl.uniform4f(loc.mood,cue?.paint||0,cue?.pre||0,cue?.surge||0,cue?.bass||0);
    gl.uniform4f(loc.eye,slide,4.8+cam*.068*sin(q*.91),z,yaw);
    gl.uniform4f(loc.lens,2*f/span,2*f*a,1-a,lean);
    gl.uniform4f(loc.shape,aspect,practice?1:0,reduce?1:0,b%256);
    gl.uniform4f(loc.fx,q,k,e,d);gl.uniform3fv(loc.cool,cool);gl.uniform3fv(loc.hot,hot);
    gl.bindTexture(gl.TEXTURE_2D,textures[practice?1:0]);
    // Textured antichamber and perspective dance deck.
    const bx=aspect*15;
    quad([-bx,19.8,30],[bx,19.8,30],[bx,-10.2,30],[-bx,-10.2,30],black,0);
    quad([-40,0,30],[40,0,30],[40,0,2],[-40,0,2],black,1);
    const lamps=[];
    if(!practice){
      for(const side of [-1,1]){
        const neon=side>0?hot:cool;
        // Flank stacks, tie bars, a gantry and backlit cable ladders.
        const post=span*7.58*side;
        shapeBox(post,5.25,15.77,.36,5.25,.25,black,steel);
        for(let l=-1;l<=1;l+=2){
          const x=post+l*.225;
          rect(x,5.82,15.75,.039,4.6,mul(neon,.38+.53*e));
          rect(x+.04,5.82,15.74,.01,4.6,white);
        }
        for(let j=0;j<7;j++){
          const x=post-side*.8;
          const y=2.21+j*.94;
          shapeBox(x,y,15.5,.51,.441,.31,dark,steel);
          for(let l=-1;l<=1;l+=2){
            rect(x+l*.237,y,15.46,.209,.368,black);
            rect(x+l*.237,y+.246,15.45,.175,.017,mul(neon,.45+(j<e*6+k?.6:.05)));
            for(let u=0;u<4;u++)rect(x+l*.237,y+.118-.107*u,15.45,.147,.012,steel)
          }
        }
        truss([post,10.38,15.7],[side*span*10.65,11.4,28],.28,12,mul(neon,.65));
        const start=[post,2.1,15.82],tail=[side*span*13,.4,29.8];
        bar(start,tail,.094,black);
        bar(start,tail,.045,neon,.12);
      }
      truss([-span*11.2,14.28,23.2],[span*11.2,14.28,23.2],.24,29,steel);
      truss([-span*6.6,10.5,12.4],[span*6.6,10.5,12.4],.17,23,steel);
      // Articulated LED cassettes on independently winched cables.
      for(let row=0;row<2;row++){
        const depth=row?15.6:24.6;
        const n=row?24:33;
        const dx=span*depth/n;
        const joints=[];
        for(let j=0;j<=n;j++){
          const u=j/n;
          const x=(u-.5)*span*depth;
          const y=4.8+depth*((row?.381:.318)
              +(.048+.023*e)*sin(2*pi*(1.82*u-row*.34)-b*.198+1.23)
              +.012*sin(u*24+b*.32)-.013*k+.017*d);
          const z0=depth*(1+.082*cos(u*2*pi+row*2.35));
          joints.push([x,y,z0])
        }
        for(let j=0;j<n;j++){
          const A=joints[j],B=joints[j+1];
          const ac=(t,y,z)=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t+y,A[2]+(B[2]-A[2])*t+z];
          const high=row?.185:.25,deep=depth*.108;
          const y0=ac(0,0,0),y1=ac(1,0,0);
          const wave=.5+.5*cos(j*.44+b*.77+row*3.4);
          const lamp=mix(cool,hot,Math.min(1,Math.max(0,(wave-.35)*3.2)));
          const scan=Math.pow(.5+.5*cos(j*.57-b*.785+row*2),6);
          const brightness=dim*(.31+.33*e+.33*k+.25*d+.21*wave+ramp*(.81*scan-.09));
          quad(y0,y1,ac(1,0,-deep),ac(0,0,-deep),black);
          quad(ac(.028,-.018,-.045),ac(.972,-.018,-.045),ac(.972,-.018,-deep+.065),ac(.028,-.018,-deep+.065),mul(lamp,brightness),3);
          // Front fascia, edge lights and individual suspension hardware.
          quad(ac(0,high,-deep),ac(1,high,-deep),ac(1,0,-deep),ac(0,0,-deep),dark);
          bar(ac(.05,high*.72,-deep),ac(.95,high*.72,-deep),.023,mul(lamp,.67),.008);
          bar(ac(.12,high*.23,-deep),ac(.88,high*.23,-deep),.014,black,.012);
          const cable=ac(.5,high,-deep+.08);
          if(row||j%2===0){
            bar(cable,[cable[0],26,cable[2]],.025,black);
            bar([cable[0]+.022,cable[1],cable[2]],[cable[0]+.022,26,cable[2]],.009,steel,.016);
            shapeBox(cable[0],cable[1]+.085,cable[2]-.083,.051,.16,.048,steel,black)
          }
          if(j%4===2){
            const L=ac(.53,-.213,-.08);
            const c=mix(lamp,pale,.28);
            rig(L[0],L[1],L[2],.93,c);
            lamps.push([[L[0],L[1]-.33,L[2]-.25],c,j+row*12])
          }
        }
      }
    }else{
      // Closer cable tray and workshop striplights in the quieter rehearsal bay.
      for(const side of [-1,1]){
        const x=side*span*6.56;
        truss([x,11.43,14.5],[side*span*8.46,12.85,20],.13,8,steel);
        const a=[x,10.61,14.5],c=[side*span*8.46,12.14,20];
        bar(a,c,.276,dark);
        bar(a,c,.159,mul(cool,.81),.072);
        bar(a,c,.064,pale,.092);
        bar(a,[a[0],a[1]+.7,a[2]],.024,steel);
        bar(c,[c[0],c[1]+.7,c[2]],.026,steel);
        for(let j of [0,1]){
          let x0=side*(span*9.39+j*.23);
          bar([x0,0,19],[x0,13,19],.105,j?steel:black)
        }
      }
    }
    const opaque=ptr/9;
    if(!practice){
      for(const [p,c,j] of lamps){
        let s=sin(q*.97+j*.62);
        let x=p[0]*.39+s*7.4;
        const pair=j>>2;
        const active=cue&&((pair+cue.bank)%4===0);
        const fire=active?hit:0;
        x+=ramp*(4.1*sin(b*.7854+pair*.32)+1.4*cos(q*2.39));
        const target=[x,.45,Math.max(4,p[2]-4.3)];
        bar(p,target,.061,mul(c,(.165+e*.264+k*.14+d*.19+fire*.83)*dim),0,5,1.97+fire*.7);
        glow(p,1.08+e*.38+fire*.86,mul(c,dim*(.295+k*.22+fire*.52)));
        if(fire>.01){
          rect(p[0],p[1],p[2]-.16,2.4,.031,mul(pale,fire),4);
          rect(p[0],p[1],p[2]-.16,.052,.77,mul(pale,fire),4)
        }
        if(j%3===0)rect(p[0],p[1],p[2]-.12,2.26,.072,mul(c,.23+.24*k),4);
      }
      // Scanning laser fans and CO2 cannons on the back of the dance floor.
      for(const side of [-1,1]){
        const c=side>0?hot:cool;
        const p=[side*span*8.915,5.9,27.75];
        const rise=sin(q*.95+.47*side);
        for(let i=0;i<5;i++){
          const y=8.24+rise*1.77+i*1.05+ramp*(sin(b*.785+side)*2.1+(i-2)*cos(b*.3927)*.89);
          const end=[(-.47*side+.042*i)*span*15.25,y,15.25];
          bar(p,end,.042,mul(c,(.36+.51*e+.30*k+.29*d)*dim),0,6,.115)
        }
        if(cue&&ramp>.04){
          const fine=cue.hi*.59+cue.voice*.29;
          for(let j=0;j<7;j++){
             const wave=(j-3)*(.32+.20*sin(b*.392699)) + .36*sin(b*.785+j*.24);
             const h=10.4+1.6*cos(q*1.37+side)+wave;
             const t=[side*span*(2.33+wave*1.74+1.82*sin(b*.393)),h,13.2];
             const col=mix(c,pale,.28);
             bar(p,t,.029,mul(col,(.23+fine*.52)*ramp),0,6,.059)
          }
        }
        bar(p,[-p[0]*.46,11+rise*3,18],.07,mul(c,.26+.13*e),0,5,2.4);
        glow(p,2.47,mul(c,.58+.21*k+.25*d));
        rect(p[0],p[1],p[2]-.11,4.38,.116,mul(c,.33+.17*k),4);
        for(let i=0;i<2;i++){
          const x=side*span*(3.28+2.17*i);
          const nozzle=[x,3.52,29.7];
          const jet=d*.84+.18*Math.pow(pulse,8)*e;
          if(jet>.05){
            bar(nozzle,[x+.65*side,4.3+5.25*jet,29.7],.134,mul(mix(c,pale,.6),jet*.83),0,8,1.38);
            glow(nozzle,1.44,mul(c,jet*.56));
          }
        }
      }
    }else{
      const gold=[1,.58,.205];
      for(const side of [-1,0,1]){
        const p=[side*aspect*5.45,side===0?16.1:13.33,29.8];
        glow(p,3.1,mul(gold,.093+k*.024));
        bar(p,[p[0]*.88,.8,24.1],.86,mul(gold,.14+k*.046),0,5,4.5)
      }
    }
    // Parallax sparks / dust. Their timeline uses the song clock, so time
    // dilation also changes drift, projector motion and LED programming.
    const dustCount=practice?87:155;
    for(let i=0;i<dustCount;i++){
      const dz=6+random(i+21)*20;
      const x=(random(i+11)-.5)*span*dz+.62*sin(i+q*.53);
      const n=random(i+193);
      const y=4.8+dz*((((random(i+117)+q*(.12+n)*.038)%1)+1)%1-.5);
      const rad=dz*(practice?.00165:.0022)*(.91+n);
      const c=practice?warm:i%2?hot:cool;
      const opacity=(practice?.23:.4)*(.6+.4*sin(i+q*1.78))*(1+k*.4+e*.52);
      if(opacity>.064)rect(x,y,dz,rad,rad*(practice?1:1.55),mul(c,opacity),7);
    }
    if(ptr>points.length)throw Error('Stage geometry limit');
    gl.bufferData(gl.ARRAY_BUFFER,points.subarray(0,ptr),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,opaque);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,opaque,ptr/9-opaque);
    gl.disable(gl.BLEND);gl.depthMask(true);
    return view
  }
  return {render};
}

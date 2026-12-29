(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const main=document.querySelector('main'),canvas=$('model'),photo=$('photo');
  const palette={
    orange:[0xea681b,0xdfd4b8],snow:[0xd9d4c3,0xbc321c],olive:[0x53604a,0xb7a982],
    graphite:[0x3e454b,0xe19248],blue:[0x284e6e,0xcac9be]
  };
  const variants={
    expedition:[0xea681b,0xdfd4b8,'Экспедиционный багажник и груз под брезентом'],
    survey:[0xd9d4c3,0xbc321c,'Параболическая антенна и аппаратура связи'],
    service:[0x53604a,0xb7a982,'Складной кран и три бочки в ложементах']
  };
  const id=location.hash.slice(1);
  let selected=Object.hasOwn(variants,id)?id:'expedition',view=null,studio=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const buttons=key=>[...document.querySelectorAll('[data-'+key+']')];
  function pressed(key,id){
    for(const b of buttons(key))b.setAttribute('aria-pressed',String(b.dataset[key]===id));
  }
  // Receive a restricted view of the current player's sheet from EVO-5.
  // Local and stand-alone copies have no access to the parent session.
  const host=$('workshop'),open=$('enterGarage');
  const compact=matchMedia('(max-width:930px),(max-height:440px)');
  let panel=null,owner=null,dispatch=null,expanded=false,sessionKey,inspecting=false;
  let previewKit=null,lastDemo=selected,sleeping=false;
  function preview(spec,label=''){
    previewKit=spec;
    main.classList.toggle('private-view',!!spec);
    $('series').textContent=spec?'МОЙ ГАРАЖ':'ПРОТОТИП';
    $('code').textContent=spec?(label||'МТ-07'):'МТ-07';
    $('identity').textContent=spec?'МТ-07':'Гусеничный вездеход';
    select(spec?.kit||lastDemo);
  }
  function layout(){
    const dock=expanded&&!sleeping&&!(compact.matches&&inspecting);
    const cover=dock&&compact.matches;
    host.hidden=!dock;host.inert=!dock;
    main.inert=cover;
    document.body.classList.toggle('docked',dock);
    document.body.classList.toggle('covered',cover);
    open.hidden=dock||!dispatch&&(parent!==window||location.protocol==='file:');
    open.textContent=!dispatch?'В EVO-5':expanded?'К мастерской':'Мой гараж';
    open.setAttribute('aria-expanded',String(dock));
    if(!cover&&!sleeping)view?.resize();
  }
  function togglePreview(){
    inspecting=!inspecting;layout();
    if(inspecting)open.focus({preventScroll:true});
    else host.querySelector('.ws-preview')?.focus({preventScroll:true});
  }
  function close(){
    expanded=inspecting=false;layout();preview(null);
    if(!sleeping)open.focus({preventScroll:true});
  }
  function createPanel(){
    const key=sessionKey;
    panel=window.PPKWorkshop.mount({host,preview,close,togglePreview,send:async intent=>{
      if(!owner||sleeping||sessionKey!==key)throw Error('Сеанс изменился.');
      const result=await dispatch(intent,owner.accountId,owner.version);
      if(sessionKey!==key||!owner)throw Error('Сеанс изменился.');
      owner=result;return result;
    }});
  }
  function show(){
    expanded=true;inspecting=false;layout();
    if(!panel)createPanel();
    panel.update(owner,true);
    if(compact.matches)host.querySelector('.ws-exit')?.focus({preventScroll:true});
  }
  open.onclick=()=>{
    if(!dispatch&&window===parent&&location.protocol!=='file:'){location.href='index.html?v=mt08#garage';return;}
    if(inspecting)togglePreview();else show();
  };
  if(parent===window&&location.protocol!=='file:'){
    open.hidden=false;open.textContent='В EVO-5';
  }
  compact.addEventListener('change',()=>{inspecting=false;layout();});
  const connect=(character,send,training)=>{
    const first=!dispatch,switched=owner?.accountId!==character?.accountId;
    if(switched){
      sessionKey={};
      panel?.update(null);panel=null;host.replaceChildren();
      expanded=inspecting=false;preview(null);
    }
    const resume=sleeping;
    sleeping=false;owner=character;dispatch=send;
    if(!training)$('tips').hidden=true;
    if((first||switched)&&owner&&(owner.garage?.enabled||owner.garage?.vehicles?.length)){
      show();
    }else{
      layout();
      if(expanded)panel?.update(owner,resume);
    }
  };
  window.PPKMotorpool=Object.freeze({
    connect,dirty:()=>!!panel?.dirty(),
    suspend(){sleeping=true;layout();if(previewKit)preview(null);}
  });

  function select(key){
    selected=key;
    pressed('type',key);
    const details=variants[key]?.[2]||'Свободная крыша';
    const name=previewKit?window.PPKFleet.paints[previewKit.paint]+' · '+(window.PPKFleet.kits[key]||'Без модуля'):'';
    $('build').hidden=!previewKit||studio;
    $('build').textContent=name;
    $('caption').textContent=previewKit?'Образец · цвет на рендере фиксирован':details;
    photo.alt=details;
    if(studio)photo.src=window.PPKGarageImages?.[key]||('mt07-'+key+'.webp?v=mt08');
    view?.setKit();
  }
  function mode(still){
    studio=still;
    main.classList.toggle('studio',still);
    canvas.hidden=still;photo.hidden=!still;
    pressed('mode',still?'photo':'model');
    select(selected);
    if(!still)view?.resize();
  }
  function fallback(){
    view?.destroy();view=null;
    $('boot').hidden=true;$('display').hidden=true;$('still').hidden=false;
    mode(true);
  }
  photo.onerror=()=>{$('boot').hidden=false;$('boot').textContent='Изображение недоступно';};
  photo.onload=()=>{$('boot').hidden=true;};
  for(const b of buttons('type'))b.onclick=()=>select(lastDemo=b.dataset.type);
  for(const b of buttons('mode'))b.onclick=()=>mode(b.dataset.mode==='photo');
  for(const b of buttons('look'))b.onclick=()=>view?.focus(b.dataset.look);
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{$('full').hidden=true;}
  };
  document.addEventListener('fullscreenchange',()=>{
    const label=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран';
    $('full').setAttribute('aria-label',label);$('full').title=label;
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.fullscreenElement&&expanded){
      e.preventDefault();
      if(compact.matches&&inspecting)togglePreview();
      else if(!panel?.escape())close();
      return;
    }
    if(host.contains(e.target))return;
    if(e.key==='Escape'&&!document.fullscreenElement&&parent!==window)
      parent.postMessage('ppk:garage:back',location.origin==='null'?'*':location.origin);
    if(!studio&&view&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&view.key(e.key))e.preventDefault();
  });
  if(new URLSearchParams(location.search).has('training'))$('tips').hidden=false;
  // A small HDR studio. The strips and overhead panels reflect in the glazing.
  function environment(T){
    const w=256,h=128,a=new Float32Array(w*h*4);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const m=(j/h-.5)*Math.PI,r=(i/w-.5)*Math.PI*2;
      const x=Math.cos(r)*Math.cos(m),y=Math.sin(m),z=Math.sin(r)*Math.cos(m);
      const sky=.11+.51*Math.max(0,y)+.185*Math.exp(-Math.abs(y)*12);
      const strip=Math.abs(x-.42)<.39&&Math.abs(y-.37)<.15&&z>0?4.7:0;
      const top=y>.74&&Math.abs(x)<.41&&Math.abs(z)<.6?2.45:0;
      const side=x<-.78&&y>.05&&y<.59&&Math.abs(z)<.31?5.4:0;
      const rear=z<-.51&&y>.22&&y<.66&&x>0?4.1:0;
      const q=4*(j*w+i),k=side+rear;
      a[q]=sky*.82+strip+k*.67+top;
      a[q+1]=sky*.98+strip*.94+k*.89+top;
      a[q+2]=sky*1.17+strip*.82+k*1.12+top;
      a[q+3]=1;
    }
    const tex=new T.DataTexture(a,w,h,T.RGBAFormat,T.FloatType);
    tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
    return tex;
  }
  // Seamless packed texture. Large stains, streaks and small paint imperfections
  // are locked to the actual object coordinates, independent of orbit or zoom.
  function weather(T){
    const N=512,a=new Uint8Array(N*N*4);
    let s=7109;
    const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    function field(nx,ny){
      const samples=Float32Array.from({length:nx*ny},random);
      const f=x=>x*x*(3-2*x);
      return (x,y)=>{
        x*=nx/N;y*=ny/N;
        let i=x|0,j=y|0,u=f(x-i),v=f(y-j);
        const row=k=>samples[k*nx+i]*(1-u)+samples[k*nx+(i+1)%nx]*u;
        return row(j)*(1-v)+row((j+1)%ny)*v;
      };
    }
    const fs=[field(4,4),field(12,12),field(37,39),field(103,95),field(196,13),field(304,266)];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const q=(y*N+x)*4,f=i=>fs[i](x,y);
      a[q]=(f(0)*.32+f(1)*.27+f(2)*.19+f(3)*.14+random()*.08)*255;
      a[q+1]=(f(4)*.68+f(3)*.2+random()*.12)*255;
      a[q+2]=(f(5)*.51+random()*.31+f(2)*.18)*255;
      a[q+3]=255;
    }
    const tex=new T.DataTexture(a,N,N);
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  }
  function finishes(T,tex){
    const spec={
      paint:[0xea681b,.28,.416],ivory:[0xdfd4b8,.21,.433],stripe:[0xffb525,.17,.44],
      ink:[0x282f32,.44,.44],gasket:[0x151b1c,0,.62],rubber:[0x242728,0,.7],
      tread:[0x494848,.57,.51],steel:[0x414951,.68,.37],alloy:[0x797e80,.77,.415],
      bright:[0xcdd1ce,.84,.25],rust:[0x825339,.45,.66],glass:[0x18303a,.49,.136],
      lamp:[0xfff1d2,.15,.18],amber:[0xff8318,.22,.21],red:[0xb8210a,.23,.22],
      grille:[0x0f1416,.18,.59],olive:[0x555c48,0,.77],mark:[0xede0c3,.03,.51],stencil:[0xede0c3,.03,.51]
    };
    const mats={};
    for(const [name,[color,metalness,roughness]] of Object.entries(spec)){
      const m=mats[name]=new T.MeshStandardMaterial({name,color,metalness,roughness,
        side:T.DoubleSide,vertexColors:true,envMapIntensity:name==='glass'?.81:.72});
      if(name==='lamp'||name==='amber'||name==='red'){
        m.emissive.setHex(color);m.emissiveIntensity=name==='lamp'?3.2:1.55;
      }
      const strength=({glass:.083,red:0,lamp:0,amber:0,bright:.36,alloy:.59,grille:.48,stencil:.55})[name]??1;
      m.onBeforeCompile=shader=>{
        shader.uniforms.patina={value:tex};
        shader.uniforms.wear={value:strength};
        shader.uniforms.glazing={value:name==='glass'?1:0};
        shader.vertexShader='varying vec3 vMetal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vMetal=position;');
        shader.fragmentShader='varying vec3 vMetal; uniform sampler2D patina; uniform float wear; uniform float glazing;\n'+shader.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 coords=vec2(vMetal.x+vMetal.y*.846,vMetal.z+vMetal.y*.345-vMetal.x*.408);
            vec3 dust=texture2D(patina,coords*.44).rgb;
            vec3 speck=texture2D(patina,coords*1.281).bgr;
            float dirt=wear*clamp(0.39*dust.x+0.32*dust.y+0.27*speck.y-0.31,0.,.59);
            float chips=wear*smoothstep(.727,.87,.61*speck.x+.39*dust.b);
            float mud=wear*(1.-smoothstep(.0,1.96,vMetal.z))*(.04+smoothstep(.42,.82,dust.x)*.50);
            diffuseColor.rgb*=1.-dirt*vec3(.79,1.,1.16);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.074,.05,.033),mud);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.035,.029),chips);
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=clamp(roughnessFactor+(dust.y-.42)*.19*wear+mud*.42+chips*.12,.07,1.);
          `).replace('#include <opaque_fragment>',`
            if(glazing>.5){
              vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              float sky=smoothstep(-.30,.64,reflected.y);
              float panel=abs(reflected.x+reflected.z*.37-.1);
              float gleam=(1.-smoothstep(.15,.43,panel))*smoothstep(-.48,.65,reflected.y);
              float band=smoothstep(.22,.31,reflected.y)*(1.-smoothstep(.59,.66,reflected.y));
              float polar=1.-smoothstep(.04,.23,abs(fract((reflected.x+reflected.z*.447)*1.81)-.5));
              vec3 reflectedSky=vec3(.017,.041,.061)*(.19+.93*sky)+vec3(.105,.18,.23)*gleam;
              reflectedSky+=vec3(.116,.154,.179)*band*(.28+polar*.73);
              outgoingLight+=reflectedSky*(.934+dust.y*.132)*(.76+vColor.r*.24);
            }
            #include <opaque_fragment>
          `);
      };
    }
    return mats;
  }
  function stage(T,scene,tex){
    const on={value:1};
    const floor=new T.Mesh(new T.PlaneGeometry(170,170),new T.ShaderMaterial({
      uniforms:{patina:{value:tex},on},
      vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader:`varying vec3 w;uniform sampler2D patina;uniform float on;
        void main(){
          float r=length(w.xz),fade=1.-smoothstep(5.,18.,r);
          vec3 a=texture2D(patina,w.xz*.19).rgb;
          vec3 b=texture2D(patina,w.xz*.58).rgb;
          float d=length(max(abs(vec2(abs(w.x)-1.52,w.z))-vec2(.31,3.54),vec2(0.)));
          float shade=1.-.77*exp(-d*3.1);
          float broad=length(max(abs(w.xz)-vec2(1.47,4.52),vec2(0.)));
          vec3 v=normalize(cameraPosition-w);
          float rim=pow(1.-clamp(v.y,0.,1.),4.);
          vec3 col=vec3(.157,.207,.235)*(1.+rim*.76)*(a.r*.76+b.b*.38+.428);
          col*=shade*(1.-.56*exp(-broad*1.38));
          col+=vec3(.18,.22,.275)*smoothstep(.48,.92,a.r*.58+b.r*.42)*rim;
          float pool=length(vec2((abs(w.x)-1.44)*.67,(w.z-9.82)*.36));
          float glint=1.-smoothstep(.45,2.,pool);
          col+=on*vec3(.27,.204,.123)*glint*(.42+.69*b.b)*smoothstep(5.8,8.35,w.z);
          gl_FragColor=vec4(col,fade);
        }`,transparent:true,depthWrite:false
    }));
    floor.rotation.x=-Math.PI*.5;floor.renderOrder=-2;scene.add(floor);
    const shadow=new T.Mesh(floor.geometry,new T.ShadowMaterial({opacity:.48,depthWrite:false}));
    shadow.rotation.copy(floor.rotation);shadow.position.y=.008;shadow.receiveShadow=true;shadow.renderOrder=-1;scene.add(shadow);
    const key=new T.DirectionalLight(0xfff0dc,2.16);
    key.position.set(6,12,7);key.target.position.set(0,2,0);
    key.castShadow=true;key.shadow.mapSize.set(2048,2048);
    Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.8,far:36});
    key.shadow.normalBias=.018;key.shadow.bias=-.00016;
    key.shadow.camera.updateProjectionMatrix();scene.add(key,key.target);
    const rim=new T.DirectionalLight(0xb7dcff,2.67);
    rim.position.set(-3,6,-6);scene.add(rim);
    scene.add(new T.HemisphereLight(0xdce9ff,0xa88b7d,.47));
    // Forward beams illuminate the floor in front of the bumper only.
    const beams=new T.Group();scene.add(beams);
    const glare=new T.ShaderMaterial({
      uniforms:{},
      vertexShader:`varying vec2 q;
        void main(){ q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:`varying vec2 q;
        void main(){
          float r=length(q);
          float power=(.46*exp(-r*7.9)+.82*exp(-r*25.))*(1.-smoothstep(.3,.5,r));
          gl_FragColor=vec4(1.,.876,.664,power);
        }`,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true
    });
    function flare(x,y,z,w,h){
      const lamp=new T.Mesh(new T.PlaneGeometry(w,h),glare);
      lamp.position.set(x,y,z);beams.add(lamp);
    }
    for(const s of [-1,1]){
      for(const x of [1.069,1.364])flare(x*s,2.56,5.532,1.43,1.27);
      for(const x of [.281,.821,1.361])flare(x*s,4.604,4.856,1.45,.94);
    }
    beams.userData.power=on;
    return beams;
  }
  function mount(T){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setClearColor(0,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.085;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.35,150);
    const tex=weather(T),mats=finishes(T,tex),groups={};
    scene.environment=environment(T);
    const beams=stage(T,scene,tex);
    for(const {group,m,p,n,i,color} of window.PPKVehicleMesh()){
      if(!groups[group]){
        const root=groups[group]=new T.Group();
        root.name=group;root.rotation.x=-Math.PI*.5;scene.add(root);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(color,3,true));
      geo.setIndex(i);
      const mesh=new T.Mesh(geo,mats[m]);
      mesh.castShadow=mesh.receiveShadow=true;groups[group].add(mesh);
    }
    const presets={
      all:[.957,.287,0,2.54,0,1],
      cab:[.47,.169,.205,3.027,3.95,2.01],
      tracks:[1.304,.115,1.598,1.143,1.37,2.78],
      roof:[1.063,.531,0,5.08,-1.34,1.534]
    };
    let v=presets.all.slice(),motion=null,raf=0,w=1,h=1,dead=false;
    // Do not queue camera flights behind an unfinished frame on a slow GPU.
    const gl=renderer.getContext();
    let pending=null,slow=false,submitted=0,metres=.01;
    const visible=()=>!document.hidden&&!studio&&!sleeping&&!dead&&!document.body.classList.contains('covered');
    const draw=()=>{if(!raf&&visible())raf=requestAnimationFrame(frame);};
    function frame(t){
      raf=0;if(!visible())return;
      if(pending){
        if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED){
          if(performance.now()-submitted>135)slow=true;
          draw();return;
        }
        gl.deleteSync(pending);pending=null;
      }
      if(motion){
        const {from,to,started}=motion,s=clamp((t-started)/520,0,1);
        v=from.map((q,i)=>q+(to[i]-q)*s*s*(3-2*s));
        if(s<1)draw();else motion=null;
      }
      const [az,el,x,y,z,zoom]=v,a=Math.sin(az),b=Math.cos(az),c=Math.cos(el),d=Math.sin(el);
      const long=Math.abs(a),front=Math.abs(b),portrait=w<550&&h>500;
      const breadth=clamp(long*11.35+front*4.85,9.5,12.46);
      const margin=h<=500 ? .765 : w<=850 ? .696 : .784;
      const vertical=(5.65*c+(front*9.98+long*4.64)*d+.3)/margin;
      const height=Math.max(vertical,breadth/((portrait ? .939 : .84)*w/h))/zoom;
      metres=height/h;
      const distance=25;
      camera.aspect=w/h;
      camera.fov=Math.atan(height/(2*distance))*360/Math.PI;
      camera.position.set(x+distance*c*a,y+distance*d,z+distance*c*b);
      camera.lookAt(x,y,z);
      const lift=w<=850&&!portrait&&h>500?Math.max(0,47-.023*h):0;
      camera.setViewOffset(w,h,0,lift,w,h);
      camera.updateProjectionMatrix();
      submitted=performance.now();
      renderer.render(scene,camera);
      if(performance.now()-submitted>160)slow=true;
      if(gl.fenceSync){pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}
      $('boot').hidden=true;
    }
    function resize(){
      if(dead||studio)return;
      const r=main.getBoundingClientRect();
      w=Math.max(1,r.width);h=Math.max(1,r.height);
      const ratio=Math.min(window.devicePixelRatio||1,2.25);
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      draw();
    }
    let loadedKit=null;
    function setKit(){
      const paintKey=previewKit?.paint;
      const next=selected+'-'+(paintKey||'stock');
      if(loadedKit===next)return;
      loadedKit=next;
      const [paint,ivory]=palette[paintKey]||variants[selected]||palette.orange;
      for(const key of Object.keys(variants))groups[key].visible=key===selected;
      mats.paint.color.setHex(paint);mats.ivory.color.setHex(ivory);
      mats.mark.color.setHex(paint===palette.snow[0]?0x90332b:0xede0c3);
      renderer.shadowMap.needsUpdate=true;draw();
    }
    function focus(key){
      const end=presets[key].slice();
      end[0]+=2*Math.PI*Math.round((v[0]-end[0])/(2*Math.PI));
      motion=(reduced||slow)?null:{from:v,to:end,started:performance.now()};
      if(!motion)v=end;
      $('tips').hidden=true;
      pressed('look',key);draw();
    }
    function orbit(dx,dy,ratio=1){
      motion=null;
      v[0]-=dx;v[1]=clamp(v[1]+dy,.027,1.525);
      v[5]=clamp(v[5]*ratio,.66,6.3);
      $('tips').hidden=true;draw();
    }
    function key(k){
      if(k==='Home'||k==='0')focus('all');
      else if(k==='ArrowDown'||k==='ArrowUp')orbit(0,k==='ArrowUp'?.084:-.084);
      else if(k==='ArrowRight'||k==='ArrowLeft')orbit(k==='ArrowRight'?.131:-.131,0);
      else if(['+','=','-','_'].includes(k))orbit(0,0,'+='.includes(k)?1.21:1/1.21);
      else return false;
      return true;
    }
    $('plus').onclick=()=>key('+');$('minus').onclick=()=>key('-');$('reset').onclick=()=>focus('all');
    $('lights').onclick=()=>{
      const on=!beams.visible;
      beams.visible=on;beams.userData.power.value=on?1:0;
      mats.lamp.emissiveIntensity=on?3.2:0;
      mats.lamp.color.setHex(on?0xfff1d2:0x38414a);
      $('lights').setAttribute('aria-pressed',String(on));draw();
    };
    // A short tap on the visible assembly selects its actual mounting area.
    const ray=new T.Raycaster(),pointers=new Map();
    let tap=null;
    function inspectHit(e){
      const start=tap;tap=null;
      if(!start||e.type!=='pointerup'||start.pointerId!==e.pointerId||Math.hypot(e.x-start.x,e.y-start.y)>6||
         !expanded||!previewKit||!panel||sleeping)return;
      const box=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.x-box.left)/box.width-1,y:1-2*(e.y-box.top)/box.height},camera);
      const hit=ray.intersectObjects(Object.values(groups).filter(root=>root.visible),true)[0];
      if(!hit)return;
      const block=hit.object.parent.name;
      const slot=block==='cab'?'cabin':block==='tracks'?'drive':block==='body'&&hit.point.y<4.388?'hull':'roof';
      if(panel.slot(slot)&&compact.matches&&inspecting)togglePreview();
    }
    function touch(){
      const [p,q]=pointers.values();
      return q?[(p.x+q.x)/2,(p.y+q.y)/2,Math.max(4,Math.hypot(p.x-q.x,p.y-q.y))]:[p.x,p.y,1];
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0||pointers.size>=2)return;
      canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      tap=!pointers.size&&!e.shiftKey?e:null;
      pointers.set(e.pointerId,e);motion=null;
    };
    canvas.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      if(tap&&Math.hypot(tap.x-e.x,tap.y-e.y)>6)tap=null;
      const [x,y,size]=touch();pointers.set(e.pointerId,e);
      const [u,l,span]=touch(),rate=4/Math.max(355,Math.min(w,h));
      if(pointers.size===2||e.shiftKey){
        const delta=new T.Vector3((x-u)*metres,(l-y)*metres,0).applyQuaternion(camera.quaternion);
        v[2]=clamp(v[2]+delta.x,-2.62,2.62);
        v[3]=clamp(v[3]+delta.y,.1,6.85);
        v[4]=clamp(v[4]+delta.z,-5.58,5.58);
        orbit(0,0,span/size);
      }else orbit((u-x)*rate,(l-y)*rate*.72);
    };
    canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
      if(pointers.delete(e.pointerId))inspectHit(e);
    };
    canvas.ondblclick=()=>focus('all');
    canvas.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      orbit(0,0,Math.exp(-clamp(e.deltaY*(e.deltaMode===1?20:1),-225,225)*.00146));
    },{passive:false});
    const ro=new ResizeObserver(resize);ro.observe(main);
    document.addEventListener('visibilitychange',draw);
    function destroy(){
      dead=true;cancelAnimationFrame(raf);ro.disconnect();
      if(pending&&!gl.isContextLost())gl.deleteSync(pending);
      renderer.dispose();
    }
    canvas.addEventListener('webglcontextlost',()=>{if(!dead)fallback();},{once:true});
    window.addEventListener('pagehide',e=>{
      if(!e.persisted&&!dead){destroy();renderer.forceContextLoss();}
    });
    resize();setKit();
    return {setKit,focus,resize,key,destroy};
  }
  pressed('type',selected);
  try{
    view=mount(window.THREE);
  }catch(err){
    console.warn('МТ-07 • Переход на рендеры',err);
    fallback();
  }
})();

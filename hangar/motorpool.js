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
  // Length, width, body height, two factory finishes, display name and running gear.
  const garage={
    crane:[10.19,3.54,4.05,0xe4e6e5,0x737680,'Тягач с краном','8 × 8'],
    scout:[8.23,3.33,3.3,0x82838a,0x686a72,'Бронемашина','8 × 8'],
    apc:[8.23,3.38,3.55,0x95999d,0x757980,'Бронетранспортёр','8 × 8'],
    rally:[4.25,2.14,2.15,0xf2f1e9,0x9c2338,'Ралли','4 × 4'],
    mt07:[11.38,4.83,5.86,0xea681b,0xdfd4b8,'МТ-07','Гусеничный вездеход']
  };
  const id=location.hash.slice(1);
  let current=Object.hasOwn(garage,id)?id:Object.hasOwn(variants,id)||id==='none'?'mt07':'crane';
  let chosen=current,cut=false,displayLabel='';
  let selected=Object.hasOwn(variants,id)||id==='none'?id:'expedition',view=null,studio=false;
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
    displayLabel=label;
    const type=spec?.model||chosen;
    if(current!==type)cut=false;
    current=type;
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
    if(!cover&&!sleeping){if(view)view.resize();else startViewer();}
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
    if(!dispatch&&window===parent&&location.protocol!=='file:'){location.href='../evo-5/?v=h1#garage';return;}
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
    sleeping=false;owner=character;dispatch=send;if(resume)view?.setKit();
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

  function changeVehicle(key){
    if(!Object.hasOwn(garage,key)||previewKit)return;
    chosen=current=key;cut=false;
    try{history.replaceState(null,'','#'+key);}catch{}
    select(lastDemo);
  }
  function select(key){
    selected=key;
    const title=garage[current],mt=current==='mt07';
    pressed('type',key);pressed('model',current);
    $('kits').hidden=!mt||!!previewKit;
    $('section').hidden=!['apc','scout','crane'].includes(current);
    $('section').textContent=cut?'Собрать':'Разрез';
    $('section').title=cut?'Показать машину целиком':'Открыть внутреннее устройство';
    $('section').setAttribute('aria-pressed',String(cut));
    $('code').textContent=previewKit&&displayLabel?displayLabel:title[5];
    $('identity').textContent=title[6];
    $('series').textContent=previewKit?(previewKit.project?'ПРОЕКТ':'МОЯ МАШИНА'):'АНГАР   /   '+String(Object.keys(garage).indexOf(current)+1).padStart(2,'0');
    const name=previewKit?[window.PPKFleet.paints[previewKit.paint]||'Заводская окраска',mt&&(window.PPKFleet.kits[key]||'Без модуля')].filter(Boolean).join(' · '):'';
    $('build').hidden=!previewKit||studio;
    $('build').textContent=name;
    $('caption').textContent=previewKit?'Образец · цвет на снимке фиксирован':(cut?'Внутреннее устройство':mt?variants[key]?.[2]||'Свободная крыша':title[6]);
    photo.alt=title[5]+' · '+$('caption').textContent;
    if(studio)photo.src=(mt?'mt07-'+key:current+(cut?'-cut':''))+'.webp?v=h1';
    if(!studio&&!sleeping)view?.setKit();
  }
  for(const b of buttons('model'))b.onclick=()=>changeVehicle(b.dataset.model);
  $('section').onclick=()=>{cut=!cut;select(selected);};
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
      seat:[0x454952,.12,.645],screen:[0x6bb2b4,.12,.211],trim:[0x373d47,.31,.39],
      light:[0xf8f4ec,.16,.34],danger:[0xc31b35,.24,.359],grille:[0x0f1416,.18,.59],olive:[0x555c48,0,.77],mark:[0xede0c3,.03,.51],stencil:[0xede0c3,.03,.51]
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
  // Paint graphics live on fitted faces, in local vehicle coordinates.
  function livery(T,mats){
    const labels={
      sideMark:[.854,.609,-.176,.896,700,500],
      tailMark:[.504,.151,1.365,1.14,550,165],
      quarterMark:[.634,.365,1.272,1.61,500,288],
      hoodMark:[1.052,.796,0,-1.284,768,582],
      windMark:[1.201,.085,0,1.611+Math.cos(.615)*.33+Math.sin(.615)*.053,1024,73]
    };
    const black='#0d151c',white='#fffef5',red='#bc122b',gold='#ffd352';
    for(const [name,[width,height,dx,dy,w,h]] of Object.entries(labels)){
      const plane=document.createElement('canvas'),ctx=plane.getContext('2d');
      plane.width=w;plane.height=h;
      const rect=(color,x,y,a,b)=>{ctx.fillStyle=color;ctx.fillRect(x*w,y*h,a*w,b*h);};
      const type=(text,x,y,size,color,max=.95,slant='')=>{
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
        ctx.font=slant+' 900 '+Math.round(size*h)+'px Arial, sans-serif';
        ctx.fillText(text,x*w,y*h,w*max);
      };
      if(name==='sideMark'){
        rect(black,.026,.076,.943,.65);rect(white,.033,.086,.929,.63);
        rect(black,.045,.099,.31,.601);rect(red,.046,.1,.309,.114);
        type('R A L L Y',.20,.163,.08,white,.28);type('1',.19,.485,.48,white,.28,'italic');
        type('YOTSUBA',.663,.264,.217,black,.548,'italic');
        rect(red,.388,.387,.536,.027);
        type('M O T O R S',.655,.50,.1,red,.515);type('4WD   /   HARDTOP',.657,.627,.067,black,.53);
        type('P U M I L A',.515,.857,.175,black,.79,'italic');
      }else if(name==='hoodMark'){
        type('YOTSUBA',.5,.75,.202,black,.94,'italic');
        type('M O T O R S',.5,.914,.094,red,.74);
        rect(red,.275,.047,.45,.071);rect(black,.275,.118,.45,.413);
        type('R A L L Y',.5,.088,.054,white,.35);type('1',.488,.35,.404,white,.3,'italic');
      }else if(name==='quarterMark'){
        type('Nikko',.5,.51,.55,gold,.93,'italic');
        type('MOTOR SPORT',.5,.841,.128,white,.82);
      }else if(name==='tailMark'){
        rect(white,.01,.03,.98,.94);type('OMK',.25,.515,.69,black,.44,'italic');type('PIA',.756,.515,.71,red,.432);
      }else type('Y O T S U B A    M O T O R S',.5,.538,.83,white,.985,'italic');
      const map=new T.CanvasTexture(plane);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const material=mats[name]=new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.48,metalness:.07,side:T.DoubleSide});
      material.userData.uv=p=>{
        const uv=[];
        for(let i=0;i<p.length;i+=3){
          const x=p[i],y=p[i+1],z=p[i+2];
          if(name==='windMark')uv.push(.5+x/width,.5+(z-dy)/(.817*height));
          else if(name==='hoodMark')uv.push(.5+x/width,.5+(y-dy)/height);
          else uv.push(.5+Math.sign(x)*(y-dx)/width,.5+(z-dy)/height);
        }
        return new T.Float32BufferAttribute(uv,2);
      };
    }
  }
  function contact(T,type,spec){
    const plane=document.createElement('canvas');plane.width=384;plane.height=768;
    const c=plane.getContext('2d'),[len,wid]=spec;
    const width=wid*1.72,length=len*1.34;
    c.translate(192,384);c.scale(384/width,768/length);
    const spot=(x,y,w,h,alpha)=>{
      c.save();c.translate(x,y);c.scale(w,h);
      const grad=c.createRadialGradient(0,0,.06,0,0,1);
      grad.addColorStop(0,'rgba(9,12,16,'+alpha+')');grad.addColorStop(.55,'rgba(11,14,18,'+alpha*.57+')');grad.addColorStop(1,'rgba(14,17,19,0)');
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    };
    spot(0,0,wid*.85,len*.649,.84);
    const tracks=type==='mt07',mini=type==='rally';
    const axles=tracks?Array.from({length:16},(_,i)=>i*.563-4.22):mini?[-1.235,1.204]:type==='crane'?[-2.85,-1.285,1.87,3.435]:[-2.322,-.783,1.023,2.573];
    const l=mini?.56:1;
    for(const s of [-1,1])for(const y of axles){
      const x=s*(tracks?1.526:mini?.868:type==='crane'?1.191:1.258);
      spot(x,-y,l*(tracks?.91:.633),l*.88,.87);
      spot(x,-y,l*(tracks?.69:.424),l*.428,.96);
    }
    const map=new T.CanvasTexture(plane);
    const shadow=new T.Mesh(new T.PlaneGeometry(width,length),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.013;shadow.renderOrder=1;return shadow;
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
    const hall=window.PPKHangar(T,scene,tex);
    livery(T,mats);
    let primary=null,lights=true;
    const parked=new Map();
    function populate(type,low=false,inside=false){
      const car=new T.Group();
      car.userData.model=type;
      const paint=garage[type].slice(3,5);
      const subset={};
      const finishes=low?{...mats}:mats;
      if(low){
        for(const [j,key] of ['paint','ivory','lamp','amber','red','mark'].entries()){
          const src=mats[key],mat=finishes[key]=src.clone();
          mat.onBeforeCompile=src.onBeforeCompile;
          if(j<2)mat.color.setHex(paint[j]);
          if(key==='mark')mat.color.setHex(0xede0c3);
          if(key==='lamp')mat.color.setHex(0xa6b2ac);
          mat.emissiveIntensity=0;
        }
      }
      for(const {group,m,p,n,i,color} of window.PPKFloormodel(type,low,inside)){
        if(!subset[group]){
          const root=subset[group]=new T.Group();
          root.name=group;root.rotation.x=-Math.PI*.5;car.add(root);
          if(!low)groups[group]=root;
        }
        const geo=new T.BufferGeometry(),mat=finishes[m];
        geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
        geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
        geo.setAttribute('color',new T.Uint8BufferAttribute(color,3,true));
        if(mat.userData.uv)geo.setAttribute('uv',mat.userData.uv(p));
        geo.setIndex(i);
        const mesh=new T.Mesh(geo,mat);
        mesh.castShadow=!low;mesh.receiveShadow=!low;subset[group].add(mesh);
      }
      const shade=contact(T,type,garage[type]);
      car.userData.shade=shade;car.add(shade);
      scene.add(car);return car;
    }
    function clearPrimary(){
      if(!primary)return;
      scene.remove(primary);
      primary.traverse(obj=>obj.geometry?.dispose());
      const m=primary.userData.shade.material;
      m.map.dispose();m.dispose();
      for(const k of Object.keys(groups))delete groups[k];
      primary=null;
    }
    function parkOthers(){
      let i=0;
      for(const k of Object.keys(garage)){
        if(k===current){if(parked.has(k))parked.get(k).visible=false;continue;}
        if(!parked.has(k))parked.set(k,populate(k,true));
        const [x,z,yaw]=hall.spots[i++],car=parked.get(k);
        car.visible=true;car.position.set(x,0,z);car.rotation.y=yaw;
      }
    }
    function cameras(){
      const [l,w,t]=garage[current],isMT=current==='mt07',mini=current==='rally';
      const center=isMT?(selected==='survey'?3.19:selected==='service'?2.97:2.55):t*.48;
      const y=isMT?3.04:current==='scout'?1.67:t*.583;
      return {
        all:[isMT?.913:.978,isMT?.173:mini?.147:.143,0,center,0,1],
        cab:[.591,.176,.059*w,y,l*.33,2.1],
        tracks:[1.31,.123,w*.38,t*.195,l*.196,2.48],
        roof:[1.101,.656,0,isMT?5.01:t*.805,-l*.048,1.56],
        cut:[-2.29,1.07,0,current==='crane'?1.86:1.074,0,current==='crane'?1.175:1.22]
      };
    }
    let presets=cameras();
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
      const [len,width,tall]=garage[current],isMT=current==='mt07';
      const portrait=w/h<.82,front=Math.abs(b),side=Math.abs(a);
      const bodyH=isMT?(selected==='survey'?7.26:selected==='service'?6.62:selected==='none'?4.78:5.86):tall;
      const breadth=Math.max(len*.814,side*len+front*width);
      const span=(bodyH*c+(front*len+side*width)*d)*1.066;
      const reserved=portrait?.58:h<466?.59:.70;
      let height=Math.max(span/reserved,breadth/((portrait?.875:.743)*w/h),len*.873)/zoom;
      const reach=Math.min(17.16,Math.max(7.7,len*1.516));
      let distance=Math.min(reach,(13.62-y)/Math.max(.001,d));
      const radius=Math.hypot(x+distance*c*a,z+distance*c*b);
      if(radius>17.61)distance=Math.max(3,distance-(radius-17.61)/Math.max(.27,c));
      camera.aspect=w/h;
      camera.fov=Math.atan(height/(2*distance))*360/Math.PI;
      metres=height/h;
      camera.position.set(x+distance*c*a,Math.max(.31,y+distance*d),z+distance*c*b);
      camera.lookAt(x,y,z);
      const lift=portrait?0:h<460?0:Math.min(h*.008,8);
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
    let loadedKit=null,loadedBody=null;
    function setKit(){
      const paintKey=previewKit?.paint;
      const body=current+String(cut),next=body+selected+'-'+(paintKey||'stock');
      if(loadedKit===next)return;
      const changed=loadedBody!==body;
      if(changed){
        clearPrimary();primary=populate(current,false,cut);parkOthers();
      }
      const base=current==='mt07'?variants[selected]||palette.orange:garage[current].slice(3,5);
      const [paint,ivory]=palette[paintKey]||base;
      if(current==='mt07')for(const key of Object.keys(variants))groups[key].visible=key===selected;
      mats.paint.color.setHex(paint);mats.ivory.color.setHex(ivory);
      mats.mark.color.setHex(paint===palette.snow[0]?0x90332b:0xede0c3);
      hall.lightScale.value=garage[current][0]/11.38;
      presets=cameras();
      if(changed||current==='mt07'&&buttons('look')[0].getAttribute('aria-pressed')==='true'){
        v=presets[cut?'cut':'all'].slice();motion=null;pressed('look',cut?'cut':'all');
      }
      loadedKit=next;loadedBody=body;
      renderer.shadowMap.needsUpdate=true;draw();
    }
    function focus(key){
      const end=presets[key==='all'&&cut?'cut':key].slice();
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
      const on=lights=!lights;
      hall.headlights.value=on?1:0;
      mats.lamp.emissiveIntensity=on?3.2:0;
      mats.lamp.color.setHex(on?0xfff1d2:0x38414a);
      $('lights').setAttribute('aria-pressed',String(on));draw();
    };
    // A short tap on the visible assembly selects its actual mounting area.
    const ray=new T.Raycaster(),pointers=new Map();
    let tap=null;
    function inspectHit(e){
      const start=tap;tap=null;
      if(!start||e.type!=='pointerup'||start.pointerId!==e.pointerId||Math.hypot(e.x-start.x,e.y-start.y)>6||sleeping)return;
      const box=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.x-box.left)/box.width-1,y:1-2*(e.y-box.top)/box.height},camera);
      const hit=ray.intersectObjects(Object.values(groups).filter(root=>root.visible),true)[0];
      if(!hit&&!previewKit&&!expanded){
        const bay=ray.intersectObjects([...parked.values()].filter(o=>o.visible),true).find(h=>h.object.parent?.parent?.userData.model);
        if(bay)changeVehicle(bay.object.parent.parent.userData.model);
        return;
      }
      if(!hit||!expanded||!previewKit||!panel||current!=='mt07')return;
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
      document.removeEventListener('visibilitychange',draw);
      const pool=new Set([tex,scene.environment,hall.key.shadow,...Object.values(mats)]);
      scene.traverse(o=>{
        if(o.isInstancedMesh)pool.add(o);
        if(o.geometry)pool.add(o.geometry);
        if(o.material)pool.add(o.material);
      });
      for(const m of pool){
        if(m?.map?.isTexture)pool.add(m.map);
        for(const u of Object.values(m?.uniforms||{}))if(u?.value?.isTexture)pool.add(u.value);
        m?.dispose?.();
      }
      renderer.dispose();
    }
    canvas.addEventListener('webglcontextlost',()=>{if(!dead)fallback();},{once:true});
    window.addEventListener('pagehide',e=>{
      if(!e.persisted&&!dead){destroy();renderer.forceContextLoss();}
    });
    resize();setKit();
    return {setKit,focus,resize,key,destroy};
  }
  // The workshop and its RP actions also work on machines without WebGL.
  // Request the 3D bundles only when the viewer will actually be visible.
  let starting=false;
  async function startViewer(){
    if(starting||studio||sleeping||document.hidden||document.body.classList.contains('covered'))return;
    starting=true;
    let context=null;
    try{
      context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
      if(!context){fallback();return;}
      const files=['../room/three.min.js','vehicle-model.js?v=h1','stage.js?v=h1','fleet.js?v=h1','visibility.js?v=h1'];
      await Promise.all(files.map(src=>new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.onload=resolve;script.onerror=reject;script.src=src;document.head.appendChild(script);
      })));
      if(context.isContextLost())throw Error('WebGL');
      view=mount(window.THREE);
      $('display').hidden=false;
    }catch(err){
      console.warn('Ангар • переход на фотографии',err);
      fallback();
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
  select(selected);
  document.addEventListener('visibilitychange',startViewer);
  window.addEventListener('load',()=>setTimeout(startViewer,0),{once:true});
})();

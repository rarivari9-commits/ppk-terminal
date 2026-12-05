// Equipment on the workbench. Front faces point towards +Z.
export function makeProps(T, scene) {
  const objects = {};
  let seed = 279417;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  function image(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function patina(wood = false) {
    const result = image(256, 256, (c,w,h) => {
      const data = c.createImageData(w,h);
      for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
        const k=(y*w+x)*4;
        const f = wood ? 212+13*Math.sin(y*.42+Math.sin(x*.022)*1.4)+13*Math.sin(y*.131+x*.008)+rand()*12 : 230+rand()*23;
        data.data[k]=f; data.data[k+1]=f; data.data[k+2]=f; data.data[k+3]=255;
      }
      c.putImageData(data,0,0);
      for(let i=0;i<(wood?175:65);i++){
        const x=rand()*w, y=rand()*h;
        c.strokeStyle=rand()>.65?'rgba(255,255,246,.33)':'rgba(46,34,24,.11)';
        c.lineWidth=rand()*.75+.22;
        c.beginPath(); c.moveTo(x,y); c.lineTo(x+rand()*(wood?110:12),y+rand()*1.6); c.stroke();
      }
    });
    result.wrapS=result.wrapT=T.RepeatWrapping;
    return result;
  }
  const speckle=patina(), veneer=patina(true);
  const m=(color, roughness=.68, metalness=.0, map=speckle) => new T.MeshStandardMaterial({color,roughness,metalness,map});
  const ink=m(0x171b1b), dark=m(0x252a28), graphite=m(0x333633), metal=m(0x747970,.4,.65),
    brass=m(0xb0a183,.44,.45), bezel=m(0x554b39,.63,.12), wood=m(0x785037,.59,.02,veneer),
    aged=m(0xb8ac8c,.72), light=m(0xd4c8a6,.72), keys=m(0xa79c82,.6), rubber=m(0x121819,.93);
  const lightMat = (texture) => new T.MeshBasicMaterial({map:texture,toneMapped:false});
  const glow=(color)=>new T.MeshBasicMaterial({color,toneMapped:false});
  const red=glow(0xff7443), mint=glow(0x93d7bb);
  const geomCache=new Map();
  const mesh=(parent,g,mat,x,y,z)=>{
    const o=new T.Mesh(g,mat); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; parent.add(o); return o;
  };
  function body(parent,x,y,z,w,h,d,r,mat) {
    const key=[w,h,d,r].join('|');
    if(!geomCache.has(key)){
      if(r<=0.0004) geomCache.set(key,new T.BoxGeometry(w,h,d));
      else {
        const bevel=Math.min(r*.31,d*.19), hw=w/2-bevel, hh=h/2-bevel, cr=Math.min(r,hw*.7,hh*.7);
        const s=new T.Shape();
        s.moveTo(-hw+cr,-hh); s.lineTo(hw-cr,-hh); s.quadraticCurveTo(hw,-hh,hw,-hh+cr);
        s.lineTo(hw,hh-cr); s.quadraticCurveTo(hw,hh,hw-cr,hh);
        s.lineTo(-hw+cr,hh); s.quadraticCurveTo(-hw,hh,-hw,hh-cr);
        s.lineTo(-hw,-hh+cr); s.quadraticCurveTo(-hw,-hh,-hw+cr,-hh);
        const geo=new T.ExtrudeGeometry(s,{depth:d-2*bevel, bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4});
        geo.translate(0,0,-(d-2*bevel)/2);
        geomCache.set(key,geo);
      }
    }
    return mesh(parent,geomCache.get(key),mat,x,y,z);
  }
  function front(parent,x,y,z,w,h,material) {
    const p=mesh(parent,new T.PlaneGeometry(w,h),material,x,y,z);
    p.castShadow=false; return p;
  }
  function top(parent,x,y,z,w,d,material) {
    const p=front(parent,x,y,z,w,d,material); p.rotation.x=-Math.PI/2; return p;
  }
  function wheel(parent,x,y,z,r,depth,mat) {
    const g=new T.CylinderGeometry(r,r,depth,24);
    g.rotateX(Math.PI/2); return mesh(parent,g,mat,x,y,z);
  }
  function register(name,x,y,z,rot=0) {
    const o=new T.Group(); o.name=name; o.position.set(x,y,z); o.rotation.y=rot; scene.add(o); objects[name]=o; return o;
  }
  function text(c,s,x,y,size,color='#c6c8b2',align='left',font='monospace',weight='bold'){
    c.fillStyle=color; c.textAlign=align; c.textBaseline='middle';
    c.font=weight+' '+size+'px '+font; c.fillText(s,x,y);
  }
  const enamel=(texture)=>new T.MeshStandardMaterial({map:texture,roughness:.7});
  function screenGeometry(w,h,bow,radius){
    const position=[],uv=[],indices=[],nx=36,ny=28;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx, v=j/ny, y=(v-.5)*h;
      const dy=Math.max(0,Math.abs(y)-h*.5+radius);
      const half=w*.5-radius+Math.sqrt(Math.max(0,radius*radius-dy*dy));
      const x=(2*u-1)*half, a=x*2/w, b=y*2/h;
      position.push(x,y,bow*(1-a*a)*(1-b*b)); uv.push(u,v);
      if(i<nx&&j<ny){let k=j*(nx+1)+i; indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);}
    }
    const g=new T.BufferGeometry(); g.setIndex(indices); g.setAttribute('position',new T.Float32BufferAttribute(position,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); return g;
  }
  function grain(c,w,h,amount=1200){
    c.fillStyle='rgba(222,240,222,.17)'; for(let n=0;n<amount;n++) c.fillRect(rand()*w,rand()*h,1+rand()*2,1);
  }
  const testCard=image(640,480,(c,w,h)=>{
    c.fillStyle='#132b2c'; c.fillRect(0,0,w,h);
    c.strokeStyle='#34514f'; c.lineWidth=1.4; c.beginPath();
    for(let x=0;x<=w;x+=32){c.moveTo(x,0);c.lineTo(x,h);}
    for(let y=0;y<=h;y+=32){c.moveTo(0,y);c.lineTo(w,y);} c.stroke();
    c.strokeStyle='#54827b'; c.lineWidth=2; c.strokeRect(27,27,w-54,h-54);
    const bars=['#a8b5a7','#b6af82','#72a9a8','#869b80','#946e77','#a77e66','#607c98'];
    c.save(); c.beginPath(); c.arc(w/2,h/2,177,0,Math.PI*2); c.clip();
    c.fillStyle='#708e87'; c.fillRect(0,0,w,h);
    for(let i=0;i<11;i++){c.fillStyle=i%2?'#92aca1':'#344e4a';c.fillRect(143+i*33,60,33,59);}
    bars.forEach((b,i)=>{c.fillStyle=b;c.fillRect(143+i*51,119,52,71);});
    c.fillStyle='#263f3e'; c.fillRect(0,190,w,96); text(c,'П П К',320,233,55,'#bfcec0','center','monospace');
    for(let i=0;i<90;i++){const x=140+i*4; c.fillStyle=i%2?'#aec1ac':'#2e4d4e'; c.fillRect(x,286,4,39);}
    for(let i=0;i<8;i++){const a=32+20*i;c.fillStyle='rgb('+a+','+(a+12)+','+(a+10)+')';c.fillRect(140+i*45,325,46,40);}
    c.fillStyle='#344c4a'; c.fillRect(0,365,w,65); c.fillStyle='#a3b7a8'; c.fillRect(318,365,4,70);
    c.restore(); c.strokeStyle='#b5c6b7';c.lineWidth=2;c.beginPath();c.arc(w/2,h/2,177,0,Math.PI*2);c.stroke();
    [[64,66],[576,66],[64,414],[576,414]].forEach(([x,y])=>{c.fillStyle='#a3b7ac'; c.fillRect(x-9,y-1,18,2);c.fillRect(x-1,y-9,2,18);});
    grain(c,w,h,10500); c.fillStyle='rgba(7,19,21,.19)';for(let y=1;y<h;y+=3)c.fillRect(0,y,w,1);
    const vignette=c.createRadialGradient(320,209,105,320,239,410);vignette.addColorStop(0,'rgba(7,22,23,0)');vignette.addColorStop(.72,'rgba(6,20,21,.12)');vignette.addColorStop(1,'rgba(1,11,13,.73)');c.fillStyle=vignette;c.fillRect(0,0,w,h);
  });
  const tv=register('tv',-.55,1.314,-.19,-.073);
  body(tv,0,.612,-.19,1.67,1.10,.56,.088,wood);
  body(tv,0,.626,-.435,1.48,.94,.34,.093,graphite);
  body(tv,0,.631,.162,1.88,1.25,.51,.076,wood);
  body(tv,0,.63,.427,1.855,1.225,.036,.054,brass);
  body(tv,0,.63,.448,1.824,1.195,.035,.052,bezel);
  body(tv,-.179,.646,.476,1.42,.884,.082,.11,ink);
  body(tv,-.179,.646,.515,1.37,.814,.04,.107,graphite);
  const idleMaterial=lightMat(testCard);
  const idlePhase={value:0}, idlePower={value:1};
  idleMaterial.onBeforeCompile=shader=>{
    shader.uniforms.ppkIdlePhase=idlePhase;shader.uniforms.ppkIdlePower=idlePower;
    shader.fragmentShader='uniform float ppkIdlePhase; uniform float ppkIdlePower;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
      'float sweep=1.-smoothstep(0.,.075,abs(vMapUv.y-fract(ppkIdlePhase*.23)));',
      'float sync=step(.956,fract(ppkIdlePhase*.19))*(1.-smoothstep(0.,.007,abs(vMapUv.y-fract(ppkIdlePhase*1.81))));',
      'vec2 signalUV=vMapUv;',
      'signalUV.x+=ppkIdlePower*(.0015*sweep*sin(vMapUv.y*270.+ppkIdlePhase*14.)+.008*sync);',
      T.ShaderChunk.map_fragment.replace('vMapUv','clamp(signalUV,0.0,1.0)'),
      'float shimmer=sin(ppkIdlePhase*9.5)*sin(ppkIdlePhase*3.7);',
      'diffuseColor.rgb*=1.+ppkIdlePower*(.16*sweep+.015*shimmer);',
      'diffuseColor.rgb+=ppkIdlePower*(.015*sweep+.04*sync)*vec3(.52,1.,.81);'
    ].join('\n'));
  };
  const screen=mesh(tv,screenGeometry(1.31,.76,.041,.10),idleMaterial,-.179,.646,.541);
  screen.castShadow=false; screen.receiveShadow=false; screen.userData.idleMaterial=idleMaterial;
  // Deep trim, speaker perforations and actual raised channel selectors.
  const radioPanel=image(180,680,(c,w,h)=>{
    c.fillStyle='#36382e';c.fillRect(0,0,w,h);
    c.fillStyle='#252821';c.fillRect(7,357,166,295);
    for(let y=361;y<648;y+=7){c.fillStyle='#111a18';c.fillRect(10,y,160,3);c.fillStyle='#535244';c.fillRect(11,y+3,160,1.3);}
    text(c,'КАНАЛ',90,31,13,'#d6cfb1','center');
    for(let i=0;i<13;i++){const a=(-220+i*21)*Math.PI/180;
      c.fillStyle='#afa98c'; c.beginPath();c.arc(90+54*Math.cos(a),112+54*Math.sin(a),1.8,0,7);c.fill();
    }
    text(c,'ГРОМКОСТЬ',90,206,12,'#d6cfb1','center');
    text(c,'ЭЛЕКТРОНИКА',90,317,13,'#dfcf9b','center','sans-serif');
    c.strokeStyle='#726f56';c.strokeRect(3,3,w-6,h-6);
  });
  front(tv,.692,.65,.473,.335,1.101,enamel(radioPanel));
  const volume=register("volume",0,0,0);
  tv.add(volume);volume.position.set(.691,.797,.514);
  for(const [y,r] of [[1.019,.078],[.797,.056]]){
    if(y===.797){
      wheel(tv,.691,y,.483,r*1.22,.023,brass);
      wheel(volume,0,0,0,r,.066,ink);wheel(volume,0,0,.038,r*.75,.012,graphite);
      body(volume,0,.023,.049,.008,.024,.005,.001,light);continue;
    }
    wheel(tv,.691,y,.483,r*1.22,.023,brass);wheel(tv,.691,y,.514,r,.066,ink);
    wheel(tv,.691,y,.552,r*.75,.012,graphite);
    const mark=body(tv,.691+r*.27,y+r*.39,.563,.008,r*.52,.005,.001,light);mark.rotation.z=-.42;
  }
  for(const x of [-.77,.76]) body(tv,x,.011,.14,.16,.035,.46,.012,rubber);
  for(const side of [-1,1]) for(let j=0;j<10;j++)
    body(tv,side*.941,.76,.002+j*.029,.008,.45,.012,.002,ink);
  // Stamped trim along the side joints catches the raking light as the camera moves.
  for(const side of [-1,1]){
    body(tv,side*.941,.63,.377,.008,1.08,.011,.002,brass);
    body(tv,side*.84,.63,-.194,.009,.87,.019,.002,ink);
    for(const z of [-.27,-.211,-.153]){
      body(tv,side*.841,.79,z,.008,.32,.021,.003,rubber);
    }
    for(const y of [.21,1.03])for(const z of [-.046,.334]){
      const screw=wheel(tv,side*.945,y,z,.012,.009,metal);
      screw.rotation.y=Math.PI/2;
      const slit=body(tv,side*.951,y,z,.005,.003,.013,.0007,ink);slit.rotation.x=.54;
    }
  }
  const vcr=register('vcr',-.55,1.03,-.17,-.073);
  // Four shell sections surround a real, cassette-sized tunnel.
  const inletX=-.397, inletBottom=.082, inletTop=.218, inletWidth=.716, inletZ=.518;
  const inletLeft=inletX-inletWidth/2, inletRight=inletX+inletWidth/2;
  const shellLeft=-.955, shellRight=.955;
  body(vcr,0,.242,0,1.91,.048,1.026,.012,graphite);
  body(vcr,0,.053,0,1.91,.058,1.026,.012,graphite);
  body(vcr,(shellLeft+inletLeft)/2,.15,0,inletLeft-shellLeft,.15,1.026,.01,dark);
  body(vcr,(shellRight+inletRight)/2,.15,0,shellRight-inletRight,.15,1.026,.01,dark);
  body(vcr,inletX,.15,-.388,inletWidth,.14,.19,.004,rubber);
  for(const x of [-.81,.81]) body(vcr,x,.023,.28,.14,.044,.27,.01,rubber);
  const vcrFace=image(1024,128,(c,w,h)=>{
    c.fillStyle='#373c37';c.fillRect(0,0,w,h); c.fillStyle='#60665b';c.fillRect(0,2,w,2);
    text(c,'ВМ',34,20,17,'#d2ceb7','left','sans-serif','bold');text(c,'ВИДЕОМАГНИТОФОН',79,21,12,'#a3a798');
    text(c,'VHS',991,25,16,'#d6d7bd','right','sans-serif','bold italic');
    text(c,'ПИТАНИЕ',62,112,9,'#cbccba');text(c,'ИЗВЛЕЧЬ',469,111,9,'#cbccba');
  });
  const fascia=new T.Shape();
  fascia.moveTo(-.945,.034);fascia.lineTo(.945,.034);fascia.lineTo(.945,.260);fascia.lineTo(-.945,.260);fascia.closePath();
  const cut=new T.Path();
  cut.moveTo(inletLeft,inletBottom);cut.lineTo(inletLeft,inletTop);cut.lineTo(inletRight,inletTop);cut.lineTo(inletRight,inletBottom);cut.closePath();
  fascia.holes.push(cut);
  const fasciaGeometry=new T.ShapeGeometry(fascia);
  const fasciaPos=fasciaGeometry.attributes.position, fasciaUV=fasciaGeometry.attributes.uv;
  for(let i=0;i<fasciaPos.count;i++)fasciaUV.setXY(i,(fasciaPos.getX(i)+.945)/1.89,(fasciaPos.getY(i)-.034)/.226);
  mesh(vcr,fasciaGeometry,enamel(vcrFace),0,0,inletZ);
  // The shutter pivots at its upper edge; the cassette travels horizontally under it.
  const door=new T.Group();door.position.set(inletX,inletTop,inletZ-.005);vcr.add(door);
  const doorFace=body(door,0,-.064,0,.704,.127,.012,.006,graphite);
  doorFace.userData.articulated=true;
  const shutterPrint=image(384,70,(c,w,h)=>{
    c.fillStyle='#343a34';c.fillRect(0,0,w,h);c.fillStyle='#646b60';c.fillRect(4,3,w-8,2);
    text(c,'▼',w/2,h*.49,15,'#aeb4a6','center'); c.fillStyle='#202722';c.fillRect(3,h-10,w-6,4);
  });
  front(door,0,-.064,.0068,.692,.116,enamel(shutterPrint)).userData.articulated=true;
  for(const x of [inletLeft+.004,inletRight-.004])body(vcr,x,.145,.18,.009,.12,.59,.001,rubber);
  body(vcr,.37,.152,.527,.422,.101,.018,.005,ink);
  const counter=image(256,48,()=>{});
  counter.generateMipmaps=false;counter.minFilter=T.LinearFilter;
  const timerGlass=front(vcr,.37,.152,.539,.38,.072,lightMat(counter));
  let shownSecond=-1;
  function setCounter(seconds){
    const value=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));
    if(value===shownSecond)return;
    shownSecond=value;
    const h=Math.floor(value/3600), m=Math.floor(value/60)%60, s=value%60;
    const stamp=h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
    const c=counter.image.getContext('2d');
    c.fillStyle='#0c211c';c.fillRect(0,0,256,48);
    const color='#b2f4cc';
    text(c,stamp,128,25,39,color,'center','monospace','bold');
    counter.needsUpdate=true;
  }
  setCounter(0);
  // Two spring-loaded transport keys sit in a common recessed fascia.
  body(vcr,.763,.148,.522,.338,.109,.015,.008,rubber);
  const windKeys=[];
  const restingPrint=new T.Color(0xd4d6b9), engagedPrint=new T.Color(0xffb976);
  const capZ=.544, stroke=.012;
  for(const [id,x,direction] of [['rewind',.681,-1],['forward',.845,1]]){
    const cap=register(id,0,0,0);
    vcr.add(cap);cap.position.set(x,.148,capZ);
    const button=body(cap,0,0,0,.147,.083,.027,.008,graphite);
    button.userData.articulated=true;
    // Printed geometry stays sharp from oblique angles and at small sizes.
    const triangles=[];
    for(const center of [-.0225,.0225]){
      const left=center-.0175, right=center+.0175, h=.018;
      if(direction>0)triangles.push(left,-h,0,right,0,0,left,h,0);
      else triangles.push(right,h,0,left,0,0,right,-h,0);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(triangles,3));
    const print=glow(0xd4d6b9);
    const glyph=mesh(cap,geometry,print,0,0,.0138);
    glyph.castShadow=false;glyph.receiveShadow=false;glyph.userData.articulated=true;
    windKeys.push({cap,print,direction,start:0,target:0,depth:0});
  }
  let windDirection=0, windStarted=0;
  function updateWindKeys(now){
    for(const key of windKeys){
      if(key.depth===key.target)continue;
      const t=Math.min(1,(now-windStarted)/(key.target?65:120));
      key.depth=key.start+(key.target-key.start)*t*(2-t);
      key.cap.position.z=capZ-stroke*key.depth;
      key.print.color.copy(restingPrint).lerp(engagedPrint,key.depth);
    }
  }
  function setWindKey(direction,snap=false){
    const wanted=Math.sign(direction)||0;
    if(wanted===windDirection&&!snap)return;
    const now=performance.now();
    updateWindKeys(now);
    windDirection=wanted;windStarted=now;
    for(const key of windKeys){
      key.start=key.depth;
      key.target=Number(key.direction===wanted);
    }
    if(snap)updateWindKeys(now+120);
  }
  wheel(vcr,-.872,.078,.532,.009,.009,red);
  body(vcr,-.028,.063,.531,.055,.017,.015,.003,graphite);
  const slot=vcr.localToWorld(new T.Vector3(inletX,.15,inletZ));
  const transport={door,timerGlass,setDoor(angle){door.rotation.x=angle;},setTime:setCounter};
  // Sloped keyboard with individual stepped keycaps and printed legends.
  const terminal=register('terminal',1.20,1.03,-.29,-.235);
  body(terminal,0,.107,.005,1.22,.174,.77,.046,aged);
  body(terminal,0,.231,-.055,1.12,.115,.65,.035,dark);
  body(terminal,0,.639,-.19,1.09,.815,.61,.087,aged);
  body(terminal,0,.651,.133,1.19,.889,.24,.075,aged);
  body(terminal,-.023,.666,.248,1.062,.756,.082,.066,light);
  body(terminal,-.023,.677,.29,.938,.645,.061,.073,graphite);
  // Reflected light on unpowered glass. It has no emitted phosphor pattern.
  const offGlass=lightMat(image(256,176,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h);
    g.addColorStop(0,'#17201f');g.addColorStop(.22,'#101a19');g.addColorStop(.49,'#090f10');g.addColorStop(1,'#040809');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.save();c.transform(1,-.18,-.24,1,12,8);
    const shine=c.createLinearGradient(0,6,0,75);
    shine.addColorStop(0,'rgba(159,188,182,.07)');shine.addColorStop(1,'rgba(159,188,182,0)');
    c.fillStyle=shine;c.fillRect(4,5,76,75);c.fillRect(85,5,58,75);c.restore();
  }));
  let bootTex=null, bootMaterial=null, bootStarted=0, lastBootFrame=-1, booting=false;
  const terminalScreen=mesh(terminal,screenGeometry(.86,.572,.027,.046),offGlass,-.023,.677,.322);
  terminalScreen.castShadow=false;terminalScreen.receiveShadow=false;
  const bootLed=wheel(terminal,.498,.293,.261,.012,.01,glow(0x26312a));
  function setBoot(value){
    booting=!!value;
    if(booting && !bootTex) {
      bootTex=image(356,240,(c,w,h)=>window.drawPPKBoot(c,0,w,h));
      bootTex.generateMipmaps=false;bootTex.minFilter=T.LinearFilter;
      bootMaterial=lightMat(bootTex);
    }
    terminalScreen.material=booting?bootMaterial:offGlass;
    bootLed.material.color.setHex(booting?0x9bd2ad:0x26312a);
    termSpill.intensity=booting?.18:0;
    bootStarted=performance.now()/1000;lastBootFrame=-1;
  }
  for(let k=0;k<8;k++) body(terminal,.594,.65,-.06+k*.037,.01,.33,.019,.005,bezel);
  body(terminal,-.15,.113,.402,.726,.062,.012,.005,graphite);body(terminal,-.15,.12,.411,.53,.014,.008,.002,ink);
  const keyboard=new T.Group();terminal.add(keyboard);keyboard.position.set(.006,.066,.653);keyboard.rotation.x=.094;
  body(keyboard,0,0,0,1.22,.104,.45,.036,aged);body(keyboard,0,.052,0,1.145,.012,.369,.009,bezel);
  const rows=['1234567890-','ЙЦУКЕНГШЩЗХ','ФЫВАПРОЛДЖ','ЯЧСМИТЬБЮ'];
  const keyAtlas=enamel(image(440,128,c=>{
    c.fillStyle='#afa288';c.fillRect(0,0,440,128);
    rows.forEach((row,j)=>[...row].forEach((letter,i)=>text(c,letter,i*40+12,j*32+14,16,'#423f35','center','sans-serif')));
  }));
  rows.forEach((row,j)=>{
    const shift=[0,.016,.032,.051][j];
    [...row].forEach((letter,i)=>{
      const x=-.51+i*.087+shift,z=-.147+j*.076;
      body(keyboard,x,.066,z,.078,.035,.063,.009,keys);
      const face=top(keyboard,x,.085,z,.067,.053,keyAtlas);
      const uv=face.geometry.attributes.uv;
      for(let k=0;k<uv.count;k++)uv.setXY(k,(i+uv.getX(k))/11,1-(j+1-uv.getY(k))/4);
    });
  });
  body(keyboard,.01,.066,.155,.54,.035,.043,.005,keys); body(keyboard,.467,.066,.01,.145,.035,.078,.008,keys);
  // Cable loops go down behind the equipment; the central fixtures stay pickable.
  function cable(group,coords,rad=.012){
    const curve=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)));
    return mesh(group,new T.TubeGeometry(curve,28,rad,6,false),rubber,0,0,0);
  }
  cable(terminal,[[-.5,.055,.57],[-.70,.013,.53],[-.72,.014,.2],[-.52,.045,-.08]]);
  cable(vcr,[[.7,.12,-.43],[.98,.04,-.5],[1.23,.025,-.52],[1.32,.07,-.57]]);
  // The tape faces are printed at atlas resolution. Each spool has its own winding,
  // teeth, transparent inspection window, and paper index label.
  function reel(c,x,y,r,paper='#b9b2a0',spokes=6){
    c.fillStyle='#131b1a';c.beginPath();c.arc(x,y,r+3,0,7);c.fill();
    c.fillStyle='#4b4336';c.beginPath();c.arc(x,y,r*.97,0,7);c.fill();
    for(let i=.53;i<.94;i+=.052){c.strokeStyle='rgba(206,176,130,.26)';c.lineWidth=1.35;c.beginPath();c.arc(x,y,r*i,0,7);c.stroke();}
    c.fillStyle=paper;c.beginPath();c.arc(x,y,r*.49,0,7);c.fill();
    for(let i=0;i<spokes;i++){const a=(i+.2)*Math.PI*2/spokes;c.fillStyle='#30362f';c.beginPath();c.arc(x+Math.cos(a)*r*.32,y+Math.sin(a)*r*.32,r*.088,0,7);c.fill();}
    c.fillStyle='#474c44';c.beginPath();c.arc(x,y,r*.15,0,7);c.fill();
  }
  function vhsFace(id){
    return image(640,350,(c,w,h)=>{
      c.fillStyle=id===1?'#252a29':'#2c2c25';c.fillRect(0,0,w,h);
      for(let i=0;i<9500;i++){const v=rand()>.54?'rgba(190,197,181,.13)':'rgba(2,8,7,.15)';c.fillStyle=v;c.fillRect(rand()*w,rand()*h,rand()*2+1,1);}
      c.fillStyle='#191d1b';c.fillRect(0,0,w,37); c.fillStyle='#52534b';c.fillRect(0,36,w,2);
      for(let i=0;i<85;i++){c.fillStyle='rgba(177,182,165,.14)';c.fillRect(15+i*7.3,5,1.4,25);}
      for(const x of [33,495]){
        c.fillStyle='#111715'; c.fillRect(x-6,71,123,185);c.fillStyle='#414940';c.fillRect(x-2,74,115,180);
        c.save();c.beginPath();c.rect(x+2,77,106,174);c.clip();
        reel(c,x+55,163,83,id===1?'#b9b39f':'#aaa68d');const glass=c.createLinearGradient(x,75,x+110,229);
        glass.addColorStop(0,'rgba(163,195,183,.21)');glass.addColorStop(.4,'rgba(151,179,159,.055)');glass.addColorStop(.61,'rgba(65,87,76,.18)');glass.addColorStop(.63,'rgba(172,189,170,.19)');glass.addColorStop(1,'rgba(100,117,105,.09)');
        c.fillStyle=glass;c.fillRect(x,75,114,180);c.restore();
      }
      c.save();c.translate(319,160);c.rotate(id===1?-.015:.028);
      c.fillStyle='#111714';c.fillRect(-156,-91,313,182);c.fillStyle=id===1?'#d1ccb4':'#c9bda1';c.fillRect(-152,-87,304,173);
      c.fillStyle=id===1?'#657e78':'#a56144';c.fillRect(-152,-87,304,24);c.fillRect(-152,76,304,9);
      text(c,'VHS',-138,-75,15,'#e4dcc4');text(c,'ВИДЕО',134,-75,11,'#e4dcc4','right');
      text(c,'Кассета',-124,-20,25,'#48493a','left','serif','italic');
      text(c,'0'+id,107,24,72,'#32362d','right','serif','italic bold');
      c.fillStyle='rgba(53,62,52,.35)';c.fillRect(-123,60,248,1.5);
      for(let i=0;i<600;i++){c.fillStyle='rgba(93,78,50,.1)';c.fillRect(rand()*298-149,rand()*168-84,1.6,1.3);}
      c.restore();
      c.fillStyle='#171d19';c.fillRect(20,279,602,40);
      for(let i=0;i<68;i++){c.fillStyle='#41453c';c.fillRect(26+i*8.7,283,2,32);}
      c.fillStyle='#a3a18a';text(c,'VHS',52,332,15,'#9b9e8b');text(c,'▼',319,328,13,'#abae99','center');
      for(const x of [15,625])for(const y of [55,332]){c.fillStyle='#75776a';c.beginPath();c.arc(x,y,3.2,0,7);c.fill();c.strokeStyle='#32362e';c.beginPath();c.moveTo(x-2,y+2);c.lineTo(x+2,y-2);c.stroke();}
    });
  }
  // Sit the moulded runners on the plank tops. Measure the finished mesh so
  // the datum also includes the bevels and the different cassette shells.
  const benchSurface=1.030, vhsThickness=.089, audioThickness=.046;
  function seatCassette(tape,w,h,d,runnerHeight) {
    for(const side of [-1,1]){
      body(tape,0,-(h+runnerHeight)/2,side*d*.37,w*.89,runnerHeight,d*.12,.003,graphite);
    }
    const bottom=new T.Box3().setFromObject(tape,true).min.y;
    tape.position.y+=benchSurface-bottom;
  }
  const tapePos=[[-1.54,.73,-.018],[-.80,.744,.012]];
  for(let i=0;i<2;i++){
    const [x,z,angle]=tapePos[i], o=register('tape'+(i+1),x,benchSurface,z,angle);
    // The inboard foot and the bevel above it break up the dark silhouette at the wood.
    body(o,0,-.0275,0,.605,.034,.333,.012,graphite);
    body(o,0,.016,0,.61,.057,.338,.014,dark);
    body(o,0,-.002,-.15,.595,.076,.037,.008,graphite);
    top(o,0,.046,0,.596,.329,enamel(vhsFace(i+1)));
    const spine=image(384,42,(c,w,h)=>{
      c.fillStyle='#bdb69e';c.fillRect(0,0,w,h); c.fillStyle=i?'#9c6245':'#58736c';c.fillRect(0,0,17,h);
      text(c,'0'+(i+1),31,22,27,'#444436','left','serif','bold italic');text(c,'ВИДЕОКАССЕТА',370,22,14,'#525446','right');
    });
    front(o,0,.001,.171,.479,.046,enamel(spine));
    seatCassette(o,.61,vhsThickness,.338,.012);
  }
  // Both directions follow the same path. The only motion across the fascia is
  // parallel to the guides, with the tape registered to the deck's rotation.
  const railAxis=new T.Vector3(0,0,1).applyQuaternion(vcr.quaternion);
  const cradle=slot.clone().addScaledVector(railAxis,.425);
  const carry=cradle.clone();carry.y+=.18;
  const desks={};
  for(const id of ['tape1','tape2']){
    const tape=objects[id],lift=tape.position.clone();lift.y=carry.y;
    desks[id]={position:tape.position.clone(),rotation:tape.quaternion.clone(),lift};
  }
  function ease(r){r=Math.min(1,Math.max(0,r));return r*r*(3-2*r);}
  transport.poseTape=(id,phase)=>{
    const tape=objects[id],desk=desks[id];
    tape.visible=phase<1;
    if(phase<.22){
      const k=ease(phase/.22);
      tape.position.lerpVectors(desk.position,desk.lift,k);
      tape.quaternion.copy(desk.rotation);
      return 0;
    }
    if(phase<.48){
      const k=ease((phase-.22)/.26);
      tape.position.lerpVectors(desk.lift,carry,k);
      tape.quaternion.slerpQuaternions(desk.rotation,vcr.quaternion,k);
      return 0;
    }
    tape.quaternion.copy(vcr.quaternion);
    if(phase<.62){
      tape.position.lerpVectors(carry,cradle,ease((phase-.48)/.14));
      return 0;
    }
    const offset=T.MathUtils.lerp(.425,-.425,ease((phase-.62)/.38));
    tape.position.copy(slot).addScaledVector(railAxis,offset);
    // The leading corner depresses the flap. Once the trailing edge has
    // cleared its sweep the spring returns it inside the empty aperture.
    const contact=Math.max(0,.184-offset);
    const opening=Math.min(1.49,Math.atan2(contact,.014));
    const trailingClearance=ease((offset+.412)/.09);
    return opening*trailingClearance;
  };
  const tablet=register('tablet',2.36,1.074,.78,-.12);
  body(tablet,0,0,0,.64,.078,.396,.04,ink);body(tablet,0,.015,-.01,.617,.065,.362,.027,graphite);
  const tabTex=image(420,210,(c,w,h)=>{
    c.fillStyle='#132623';c.fillRect(0,0,w,h);text(c,'ПЛАНШЕТ',24,32,16,'#82a99c');
    c.fillStyle='#2b4c40';c.fillRect(24,54,370,1);text(c,'Настройки',23,95,27,'#bbcfba','left','sans-serif');
    text(c,'История просмотра',24,148,18,'#91ab98','left','sans-serif','normal');
    c.fillStyle='#86b9a5';for(let i=0;i<3;i++)c.fillRect(360+i*7,36-i*5,4,4+i*5);
    grain(c,w,h,1600);
  });
  top(tablet,-.014,.049,0,.51,.274,lightMat(tabTex));
  body(tablet,.279,.05,0,.018,.009,.051,.007,metal);
  const tapeAudio=(i,x,z,angle)=>{
    const o=register('audio'+i,x,benchSurface,z,angle);
    body(o,0,0,0,.34,audioThickness,.212,.012,i===1?bezel:graphite);
    const tex=image(380,228,(c,w,h)=>{
      c.fillStyle=i===1?'#766954':'#333a35'; c.fillRect(0,0,w,h);
      c.fillStyle=i===1?'#bfb398':'#babba5';c.fillRect(21,20,338,109);
      c.fillStyle=i===1?'#934532':'#3d7069';c.fillRect(21,51,338,14);
      text(c,'A',31,36,17,'#353e34');text(c,i===1?'C60':'C90',344,36,16,'#515646','right');
      c.fillStyle='#252d28';c.fillRect(65,77,250,58);reel(c,92,105,28,'#c7c8ad',5);reel(c,287,105,28,'#c7c8ad',5);
      c.fillStyle='#696c5d';c.fillRect(153,95,72,19);c.fillStyle='#3b3327';c.fillRect(157,99,63,11);
      c.strokeStyle='#a89e88';c.beginPath();c.moveTo(57,216);c.lineTo(73,157);c.lineTo(306,157);c.lineTo(324,216);c.stroke();
      for(const [x,y,r] of [[50,197,8],[138,191,7],[243,191,7],[330,197,8]]){c.fillStyle='#212722';c.beginPath();c.arc(x,y,r,0,7);c.fill();}
      for(const x of [11,368])for(const y of [11,216]){c.fillStyle='#abab93';c.beginPath();c.arc(x,y,4,0,7);c.fill();c.fillStyle='#3c443a';c.fillRect(x-2.5,y-1,5,2);}
    });
    top(o,0,.025,0,.328,.204,enamel(tex));
    seatCassette(o,.34,audioThickness,.212,.008);
    return o;
  };
  tapeAudio(1,-.21,.792,.021);tapeAudio(2,-2.12,.782,-.026);
  // Combine rigid parts sharing a finish into a single draw. Keep the video
  // surface separate so its material can switch while the tape is playing.
  function batch(group) {
    group.updateWorldMatrix(true,true);
    const inverse=group.matrixWorld.clone().invert(), byFinish=new Map();
    group.traverse(o=>{
      if(o.userData.articulated||!o.isMesh||o===screen||(group===tv && o.parent===volume))return;
      const key=o.material.uuid+'/'+o.castShadow+'/'+o.receiveShadow;
      if(!byFinish.has(key))byFinish.set(key,[]);
      byFinish.get(key).push(o);
    });
    for(const list of byFinish.values()){
      if(list.length<2) continue;
      const vertices=[], normals=[], uvs=[];
      for(const part of list){
        const transform=inverse.clone().multiply(part.matrixWorld); 
        const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();g.applyMatrix4(transform);
        const pos=g.getAttribute('position'),nor=g.getAttribute('normal'),uv=g.getAttribute('uv');
        for(let i=0;i<pos.count;i++){
          vertices.push(pos.getX(i),pos.getY(i),pos.getZ(i));
          normals.push(nor.getX(i),nor.getY(i),nor.getZ(i));uvs.push(uv.getX(i),uv.getY(i));
        }
        g.dispose(); part.removeFromParent();
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      const combined=mesh(group,g,list[0].material,0,0,0);combined.castShadow=list[0].castShadow;combined.receiveShadow=list[0].receiveShadow;
    }
  }
  for(const group of Object.values(objects))batch(group);
  // Small phosphor spill bridges the self-lit glass and the metal beneath it.
  const spill=new T.PointLight(0xffffff,2.35,4.6,2);
  spill.color.setRGB(.49,.90,.84);spill.position.set(-.77,1.91,.63);scene.add(spill);
  const phosphorSample=[.49,.90,.84,2.35];
  const termSpill=new T.PointLight(0x8eb389,0,1.3,2);scene.add(termSpill);termSpill.position.set(1.16,1.57,.28);
  function update(time,effects=true,video=null){
    updateWindKeys(performance.now());
    idlePhase.value=effects?time:0;idlePower.value=effects?1:0;
    if(booting){
      const elapsed=effects?Math.max(0,performance.now()/1000-bootStarted):0;
      const step=Math.floor(elapsed*24);
      if(step!==lastBootFrame){
        const c=bootTex.image;
        window.drawPPKBoot(c.getContext('2d'),elapsed,c.width,c.height);
        bootTex.needsUpdate=true;lastBootFrame=step;
      }
    }
    window.PPK_PHOSPHOR?.sample(video,phosphorSample,effects);
    spill.color.setRGB(phosphorSample[0],phosphorSample[1],phosphorSample[2]);
    spill.intensity=phosphorSample[3];
  }
  return {objects,screen,setBoot,terminalScreen,slot,transport,setWindKey,screenLight:spill,update};
}

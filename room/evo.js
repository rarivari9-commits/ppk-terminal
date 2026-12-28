// EVO-5 on the western end of the workbench. Geometry uses metres, +Z faces the operator.
window.makeEvoStation = function makeEvoStation(T,scene) {
  const tau=Math.PI*2;
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  function group(parent,x=0,y=0,z=0){
    const part=new T.Group();part.position.set(x,y,z);parent.add(part);return part;
  }
  function texture(w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  let seed=578;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const paint=texture(256,256,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let k=0;k<data.data.length;k+=4){const v=236+19*random();data.data.set([v,v,v,255],k);}
    c.putImageData(data,0,0);
    for(let j=0;j<45;j++){
      const x=random()*w,y=random()*h;
      c.strokeStyle='rgba(58,61,55,.22)';c.lineWidth=.5+random()*.7;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*9,y+random()*1.2);c.stroke();
    }
  });
  const coat=(color,metalness=.18,roughness=.58)=>new T.MeshStandardMaterial({color,map:paint,roughness,metalness});
  const blue=coat(0x169fdb),deepBlue=coat(0x316897),paleBlue=coat(0x3da9dd),indigo=coat(0x5a6dab);
  const graphite=coat(0x353c43,.34),rubber=coat(0x22292d,.05,.89),silver=coat(0xb7b6a7,.63,.45);
  const nickel=coat(0x707b7a,.68,.42),keyIvory=coat(0xc7c7b9,.18),gold=coat(0xdcb65c,.52);
  const orange=coat(0xde6742),stripeGreen=coat(0x56eac5),lime=coat(0xb3c968);
  blue.roughness=.38;paleBlue.roughness=.42;
  const ruby=coat(0xf65936);
  function indicator(color){
    const material=coat(0x701f10,.14,.32);
    material.userData.roomIndicator=true;
    material.emissive.setHex(color);
    material.emissiveIntensity=0;
    return material;
  }
  function mesh(parent,geometry,material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);
    m.castShadow=!material.isMeshBasicMaterial && !material.transparent;m.receiveShadow=!material.isMeshBasicMaterial;
    parent.add(m);return m;
  }
  function box(g,x,y,z,w,h,d,mat){return mesh(g,new T.BoxGeometry(w,h,d),mat,x,y,z);}
  function cyl(g,x,y,z,r1,r2,h,mat,n=32){
    return mesh(g,new T.CylinderGeometry(r1,r2,h,n),mat,x,y,z);
  }
  function ring(g,x,y,z,r,w,mat,start=0,arc=tau){
    const m=mesh(g,new T.TorusGeometry(r,w,6,44,arc),mat,x,y,z);
    m.rotation.set(-Math.PI/2,0,start);return m;
  }
  function rod(g,a,b,r,mat){
    const u=vec(...a),v=vec(...b),d=v.clone().sub(u),mid=u.addScaledVector(d,.5);
    const m=cyl(g,mid.x,mid.y,mid.z,r,r,d.length(),mat,9);
    m.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return m;
  }
  // Bevelled panels retain a flat, clean seating plane above their rubber plinth.
  function panel(g,x,y,z,w,h,d,cut,mat){
    const bevel=Math.min(.009,h*.18,w*.16,d*.16), a=w/2-bevel,b=d/2-bevel;
    const shape=new T.Shape();
    cut=Math.min(cut,a*.86,b*.86);
    const outline=[[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]];
    outline.forEach(([sx,sy],i)=>i?shape.lineTo(sx,sy):shape.moveTo(sx,sy));shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:h-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:1});
    geo.rotateX(-Math.PI/2);return mesh(g,geo,mat,x,y-h/2+bevel,z);
  }
  function decal(g,x,y,z,w,h,map,top=false,lit=false){
    const mat=lit?new T.MeshBasicMaterial({map,transparent:true,toneMapped:false}):new T.MeshStandardMaterial({map,transparent:true,roughness:.7});
    mat.depthWrite=false;
    const m=mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z);if(top)m.rotation.x=-Math.PI/2;
    m.castShadow=false;return m;
  }
  function ink(content,size=50,color='#dfdfd0'){
    return texture(512,80,(c,w,h)=>{
      c.font='bold '+size+'px "Arial", sans-serif';c.fillStyle=color;c.textBaseline='middle';c.textAlign='center';c.fillText(content,w/2,h/2,w-12);
    });
  }
  const controls={},keys={},antennas={};
  const evo=group(scene,-4.65,1.03,0), chassis=group(evo);
  const shade=texture(256,160,(c,w,h)=>{
    const a=c.createRadialGradient(128,80,2,128,80,125);
    a.addColorStop(0,'rgba(3,8,12,.94)');a.addColorStop(.64,'rgba(4,8,10,.63)');a.addColorStop(1,'rgba(2,7,9,0)');
    c.fillStyle=a;c.fillRect(0,0,w,h);
  });
  const contact=decal(evo,0,.002,0,2.15,1.59,shade,true,true);
  contact.material.color.setScalar(0);contact.userData.passthrough=true;
  evo.name='EVO-5';evo.userData.pickBounds={min:[-.815,0,-.51],max:[.815,.68,.51]};
  evo.userData.tooltipAnchor=vec(-.51,.28,.48);
  // The barrel goes down into a bored housing. Deck, plinth and trim all
  // have matching apertures; no hidden solid box through the optical head.
  const cx=.342,cz=-.078;
  // The three enamel tracks are printed into the casing UVs. One surface
  // carries both the colour and its markings, including the front bevel.
  const route=new T.CatmullRomCurve3([
    [-742,-427],[-330,-427],[-96,-427],[14,-450],[568,-450],
    [685,-422],[728,-325],[728,58],[697,140],[605,201],
    [538,251],[536,316],[602,372],[693,415],[723,471],[723,710]
  ].map(([x,y])=>vec(x,y,0)));
  const steps=220;
  const tracks=['#4de9b2','#fc6346','#ffc14a'].map((tint,i)=>({
    tint,points:Array.from({length:steps+1},(_,j)=>{
      const p=route.getPointAt(j/steps),t=route.getTangentAt(j/steps),d=33*(i-1);
      return [p.x-d*t.y,p.y+d*t.x];
    })
  }));
  const livery=texture(1024,768,(c,w,h)=>{
    c.scale(w/1640,h/1230);c.translate(820,520);
    c.fillStyle='#32a8dc';c.fillRect(-820,-520,1640,1230);
    c.fillStyle='#1698d6';c.fillRect(-820,499,1640,211);
    c.beginPath();c.roundRect(-617,-409,1382,818,76);
    c.fillStyle='#316a98';c.fill();c.strokeStyle='#224d6f';c.lineWidth=4;c.stroke();
    for(const {points,tint} of tracks){
      c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      c.lineWidth=32;c.strokeStyle=tint;c.stroke();
    }
    c.globalCompositeOperation='multiply';
    c.fillStyle=c.createPattern(paint.image,'repeat');c.fillRect(-820,-520,1640,1230);
  });
  // Bake arc length, lane and coverage once. Dividing by coverage in the
  // shader preserves phase through the antialiased edges and lower mip levels.
  const guide=texture(512,384,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);
    c.scale(w/1640,h/1230);c.translate(820,520);
    c.lineWidth=28;c.lineCap='round';
    tracks.forEach(({points},i)=>{
      for(let j=1;j<=steps;j++){
        c.strokeStyle=`rgb(${Math.round(255*j/steps)},${127*i},255)`;
        c.beginPath();c.moveTo(...points[j-1]);c.lineTo(...points[j]);c.stroke();
      }
    });
  });
  guide.colorSpace=T.NoColorSpace;
  const casing=new T.MeshStandardMaterial({map:livery,metalness:.18,roughness:.43});
  const signal={value:0},phase={value:0};
  casing.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{trackGuide:{value:guide},trackPower:signal,trackPhase:phase});
    shader.fragmentShader=`uniform sampler2D trackGuide;
      uniform float trackPower, trackPhase;
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      if(trackPower>0.0){
        vec3 pathData=texture2D(trackGuide,vMapUv).rgb;
        float u=dot(pathData.rg,vec2(1.0,0.048))/max(pathData.b,0.001);
        float d=fract(u-trackPhase+0.5)-0.5;
        float wake=1.0-smoothstep(0.0,d<0.0?0.235:0.087,abs(d));
        float crest=1.0-smoothstep(0.0,0.047,abs(d));
        float power=trackPower<0.5?0.14:0.045+0.45*wake+0.74*crest;
        totalEmissiveRadiance+=diffuseColor.rgb*pathData.b*power;
      }
    `);
  };
  casing.customProgramCacheKey=()=> 'evo-light-guides';
  function casting(y,height,w,d,r,mat,hole=.321,offset=0){
    const l=offset-w/2,b=-d/2,t=d/2,u=l+w,s=new T.Shape();
    s.moveTo(l+r,b);s.lineTo(u-r,b);s.quadraticCurveTo(u,b,u,b+r);
    s.lineTo(u,t-r);s.quadraticCurveTo(u,t,u-r,t);s.lineTo(l+r,t);s.quadraticCurveTo(l,t,l,t-r);
    s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);s.closePath();
    const well=new T.Path();well.absarc(cx,-cz,hole,0,tau,true);s.holes.push(well);
    const bevel=Math.min(.012,height*.23);
    const g=new T.ExtrudeGeometry(s,{depth:height-2*bevel,bevelEnabled:true,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:2,curveSegments:14});
    g.rotateX(-Math.PI/2);
    if(mat===casing){
      const {position,uv}=g.attributes;
      for(let i=0;i<position.count;i++){
        const z=position.getZ(i),drop=Math.max(0,.316-y-bevel-position.getY(i));
        const run=z+Math.sign(z)*drop;
        uv.setXY(i,(position.getX(i)+.82)/1.64,1-(run+.52)/1.23);
      }
    }
    mesh(chassis,g,mat,0,y+bevel,0);
  }
  // Suspended steel subframe, split air intakes and anti-vibration feet.
  for(const x of [-.694,.694])for(const z of [-.39,.39]){
    cyl(chassis,x,.026,z,.052,.043,.052,rubber,20);
    cyl(chassis,x,.052,z,.044,.044,.024,silver,20);
    cyl(chassis,x,.066,z,.063,.050,.014,graphite,20);
  }
  casting(.063,.066,1.56,.958,.069,rubber);
  casting(.113,.184,1.60,.983,.084,casing);
  casting(.295,.021,1.59,.979,.082,casing);
  // The full bore must lie inside the cover, including bevel clearance.
  casting(.314,.013,1.382,.817,.076,casing,.315,.074);
  for(const side of [-1,1]){
    panel(chassis,side*.398,.092,.478,.428,.042,.023,.005,graphite);
    for(let i=0;i<23;i++)box(chassis,side*(.205+i*.0176),.092,.492,.009,.033,.007,rubber).rotation.z=-.29;
    for(const z of [-.334,.342])box(chassis,side*.813,.212,z,.004,.161,.004,deepBlue);
    for(let i=0;i<4;i++)cyl(chassis,side*(.018+i*.034),.091,.482,.007,.007,.013,nickel,10).rotation.x=Math.PI/2;
  }
  function screw(g,x,y,z){
    cyl(g,x,y,z,.009,.01,.004,nickel,10);
    box(g,x,y+.0024,z,.013,.001,.002,rubber).rotation.y=(x+z)*4;
  }
  for(const x of [-.739,.774])for(const z of [-.351,.381])screw(chassis,x,.317,z);
  const state=PPKEvoDisplay.panel;
  const strokeParts=[];
  function button(id,parent,x,y,z,axis='y'){
    const obj=controls[id]=group(parent,x,y,z);
    obj.userData.tooltipAnchor=vec(0,.01,0);
    strokeParts.push({id,obj,axis,rest:obj.position[axis]});return obj;
  }
  // Sloped fascia. Interactive parts are siblings of the batched casing to retain their hit targets.
  const fascia=group(evo,-.038,.206,.502);fascia.rotation.x=-.415;
  const face=group(fascia,0,0,.027);face.rotation.x=Math.PI/2;
  panel(face,0,0,0,1.335,.053,.192,.044,graphite);
  panel(face,.097,.025,.003,.878,.023,.166,.019,rubber);
  panel(face,.097,.036,.009,.858,.009,.135,.012,graphite);
  const pitch=.119;
  for(let i=0;i<7;i++){
    const x=.097+(i-3)*pitch,id='key'+(i+1),cap=i===6?orange:keyIvory;
    panel(face,x,.041,.013,.115,.012,.12,.011,rubber);
    const key=keys[id]=controls[id]=group(fascia,x,.024,.076);
    key.userData.tooltipAnchor=vec(0,.02,.055);
    box(key,0,-.015,.009,.092,.035,.057,nickel);
    cyl(key,0,.002,0,.02,.02,.099,graphite,14).rotation.z=Math.PI/2;
    panel(key,0,.004,.048,.109,.032,.136,.038,cap);
    panel(key,0,.021,.047,.099,.009,.122,.034,cap);
    for(let a=0;a<2;a++)for(let b=0;b<3;b++)
      cyl(key,(b-1)*.018,.027,.077+a*.014,.0045,.004,.0035,cap,8);
    box(key,-.042,.027,.039,.002,.001,.04,i===6?gold:silver);
  }
  const keyRest=Object.fromEntries(Object.keys(keys).map(k=>[k,0])),keyDepth={...keyRest};
  function positionKey(id,d){
    const key=keys[id];key.position.y=.024-.009*d;key.rotation.x=.392+.265*d;
  }
  function setKey(id,depth){if(keys[id])keyRest[id]=Math.max(0,Math.min(1,depth));}
  const legends=texture(1024,64,(c,w,h)=>{
    c.textAlign='center';c.font='bold 47px monospace';
    ['▶','Ⅱ','◀◀','▶▶','AI','MANU','◼'].forEach((a,i)=>{
      c.fillStyle=i===6?'#ff7850':'#fff8df';c.fillText(a,(i+.5)*w/7,49);
    });
  });
  decal(face,.097,.045,-.068,pitch*7,.037,legends,true);
  for(const x of [-.627,.621])screw(face,x,.028,-.033);
  const scale=texture(256,256,c=>{
    c.translate(128,128);c.fillStyle='#efeede';
    for(let j=-12;j<=12;j++){c.save();c.rotate(j*.19);c.fillRect(-2,-124,4,j%3===0?16:9);c.restore();}
  });
  decal(face,-.534,.029,.008,.179,.179,scale,true);
  const knob=controls.evoVolume=group(fascia,-.534,-.008,.061);knob.rotation.x=Math.PI/2;
  knob.userData.tooltipAnchor=vec(0,.08,0);
  cyl(knob,0,.009,0,.066,.070,.019,nickel,40);
  cyl(knob,0,.044,0,.060,.062,.060,rubber,40);
  for(let i=0;i<32;i++)box(knob,.060*Math.cos(i*tau/32),.043,.060*Math.sin(i*tau/32),.004,.047,.004,graphite);
  cyl(knob,0,.078,0,.055,.059,.014,silver,40);
  cyl(knob,0,.085,0,.039,.04,.003,keyIvory,40);
  ring(knob,0,.087,0,.032,.001,graphite);
  box(knob,0,.088,-.03,.008,.004,.041,graphite);
  box(knob,0,.091,-.042,.004,.003,.014,ruby);
  const led=indicator(0xff3512);
  for(let i=0;i<2;i++){
    const control=button(i?'evoAuto':'evoPower',fascia,-.406,.039-.076*i,.059,'z');control.rotation.x=Math.PI/2;
    cyl(control,0,.004,0,.032,.035,.017,rubber,28);
    cyl(control,0,.014,0,.027,.029,.009,graphite,28);
    if(!i){ring(control,0,.02,0,.015,.002,led,2.07,tau-1);box(control,0,.02,-.013,.004,.003,.018,led);}
    else decal(control,0,.02,0,.046,.017,texture(176,64,c=>{
      c.fillStyle='#dedbd4';c.font='bold 59px monospace';c.textAlign='center';c.fillText('AUTO',88,53);
    }),true);
  }
  panel(chassis,.095,.33,.396,.439,.009,.042,.012,silver);
  decal(chassis,.095,.336,.396,.42,.035,ink('EVO-5    //    SCAN    EW 5000   ▏▊▏▍▎',55,'#132932'),true);
  const badge=decal(chassis,-.814,.218,.088,.442,.105,ink('EW  5000  /  EVO-5',68));
  badge.rotation.y=-Math.PI/2;
  // Hinged radio paddles bolt to the rear wall, clear of the card socket.
  for(const [i,x] of [-.654,-.092].entries()){
    const hinge=group(chassis,x,.23,-.522);
    panel(hinge,0,0,0,.099,.112,.083,.015,graphite);
    const axle=cyl(hinge,0,.030,-.036,.031,.031,.068,nickel,20);
    axle.rotation.x=Math.PI/2;
    const id=i?'antennaRight':'antennaLeft',ant=group(evo,x,.260,-.565);
    controls[id]=antennas[id]=ant;
    cyl(ant,0,.054,0,.021,.024,.095,graphite,20);
    panel(ant,0,.348,0,.056,.52,.036,.013,blue);
    box(ant,0,.359,.018,.034,.416,.005,paleBlue);
    box(ant,0,.519,.022,.052,.019,.005,orange);
    box(ant,0,.544,.022,.05,.006,.004,silver);
    const tip=cyl(ant,0,.612,0,.028,.028,.037,paleBlue,18);tip.rotation.x=Math.PI/2;
    for(let j=0;j<3;j++)cyl(ant,0,.076+j*.013,0,.026,.026,.006,nickel,16);
    ant.userData.tooltipAnchor=vec(0,.43,.019);
  }
  function setAntenna(id,value){
    if(antennas[id])antennas[id].rotation.z=-.24*Math.max(-1,Math.min(1,value));
  }
  // Marine-blue outer cheeks, engraved maintenance hatch and recessed cooling louvers.
  for(const side of [-1,1]){
    const cheek=group(chassis,side*.812,.201,0);
    for(let n=0;n<6;n++)box(cheek,0,-.018,-.31+.038*n,.011,.064,.016,graphite);
    for(const z of [-.388,.347]){
      const pin=cyl(cheek,0,.032,z,.013,.013,.013,nickel,12);pin.rotation.z=Math.PI/2;
    }
  }
  // Short-range induction pad. The side-by-side radio arcs are inlaid in the lid.
  const pad=button('evoPad',evo,-.588,.33,.383);
  panel(pad,0,0,0,.273,.012,.147,.029,deepBlue);
  panel(pad,0,.006,0,.266,.007,.14,.026,blue);
  const mark=texture(404,200,(c,w,h)=>{
    c.strokeStyle='#e3f7de';c.lineWidth=4;c.lineCap='round';
    c.translate(w*.5,h*.5);
    for(let i=0;i<2;i++){
      for(let j=0;j<3;j++){c.beginPath();c.arc(0,0,53+j*15,-.65,.65);c.stroke();}
      for(const sign of [-1,1]){c.beginPath();c.moveTo(143,sign*72);c.lineTo(170,sign*72);c.lineTo(170,sign*49);c.stroke();}
      c.rotate(Math.PI);
    }
    c.fillStyle='#edebdc';c.fillRect(-28,-15,56,30);
    c.fillStyle='#5180aa';c.fillRect(-28,-10,56,6);
  });
  decal(pad,0,.011,0,.249,.119,mark,true);
  // Hooded IR sensor, alternating rings behind the smoked outer glass.
  const scanner=button('evoScanner',evo,-.315,.335,.357);
  panel(scanner,0,0,0,.162,.018,.155,.026,deepBlue);
  const head=group(scanner,0,.049,-.015);head.rotation.x=1.03;
  cyl(head,0,0,0,.050,.055,.064,graphite);
  cyl(head,0,.033,0,.043,.045,.009,rubber);
  ring(head,0,.038,0,.039,.003,nickel);
  cyl(head,0,.037,0,.033,.033,.004,coat(0x56180f,.32,.13));
  const ir=indicator(0xe54012);
  ring(head,0,.04,0,.018,.002,ir);
  const pupil=mesh(head,new T.SphereGeometry(.014,16,8),ir,0,.04,0);pupil.scale.y=.35;
  for(const s of [-1,1])screw(scanner,s*.064,.01,.036);
  decal(scanner,0,.012,.065,.09,.019,ink('IR  SCAN',73),true);
  // Rocker on its own two rails. The two trim switches and reset bar lie in the stripe field.
  const toggle=controls.evoHinge=group(evo,.653,.333,.204);
  panel(toggle,0,0,0,.211,.014,.063,.021,rubber);
  const slider=group(toggle);
  panel(slider,0,.014,0,.155,.022,.053,.021,keyIvory);
  for(const side of [-1,1])screw(slider,side*.063,.025,0);
  decal(slider,0,.026,0,.108,.037,texture(288,80,c=>{
    c.font='bold 43px monospace';c.fillStyle='#283541';c.fillText('OFF   ON',39,57);
    for(let i=0;i<2;i++){c.fillStyle=i?'#0c996c':'#d94c27';c.fillText(i?'▶':'◀',i?249:2,56);}
  }),true);
  for(let i=0;i<2;i++){
    const aux=button(i?'evoBrighter':'evoDimmer',evo,.494+i*.134,.334,.291);
    cyl(aux,0,0,0,.035,.038,.015,graphite,20);cyl(aux,0,.012,0,.027,.029,.019,silver,20);
    box(aux,0,.023,0,.024,.002,.004,rubber);
    if(i)for(const side of [-1,1])box(aux,0,.023,side*.007,.004,.002,.010,rubber);
  }
  const flat=button('evoReset',evo,.467,.333,.367);
  panel(flat,0,0,0,.157,.012,.053,.018,rubber);
  panel(flat,0,.01,0,.135,.017,.041,.013,keyIvory);
  box(flat,0,.02,0,.094,.001,.005,nickel);
  // Sensor status display on a wedge casting. The glass is independent of the three page keys.
  const lcd=group(chassis,-.592,.421,.047);lcd.rotation.x=.446;
  const profile=new T.Shape();
  profile.moveTo(-.176,.31);profile.lineTo(.18,.31);profile.lineTo(.18,.472);profile.lineTo(-.176,.316);profile.closePath();
  const support=new T.ExtrudeGeometry(profile,{depth:.30,bevelEnabled:false});
  support.rotateY(Math.PI/2);mesh(chassis,support,deepBlue,lcd.position.x-.15,0,lcd.position.z);
  panel(lcd,0,0,0,.346,.065,.443,.045,blue);
  panel(lcd,0,.033,-.027,.307,.022,.342,.024,deepBlue);
  panel(lcd,0,.045,-.024,.29,.012,.314,.021,rubber);
  for(let j=0;j<8;j++)box(lcd,-.067+j*.019,.054,-.187,.012,.005,.012,silver).rotation.y=-.35;
  for(const x of [-.149,.149])for(const z of [-.164,.136])screw(lcd,x,.037,z);
  const map=new T.CanvasTexture(PPKEvoDisplay.canvas);
  map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;
  const repaint=()=>{map.needsUpdate=true;};
  PPKEvoDisplay.canvas.addEventListener('paint',repaint);
  map.addEventListener('dispose',()=>PPKEvoDisplay.canvas.removeEventListener('paint',repaint));
  const glass=decal(lcd,0,.052,-.023,.266,.285,map,true,true);
  controls.evoLCD=glass;glass.userData.highlightMeshes=[];
  for(let i=0;i<3;i++){
    const item=button('evoTab'+i,lcd,(i-1)*.093,.037,.172);
    panel(item,0,0,0,.078,.01,.029,.013,graphite);
    panel(item,0,.007,0,.064,.012,.02,.009,silver);
  }
  const coldGlass=coat(0x1d3039,.36,.19),brightGlass=glass.material;
  glass.material=coldGlass;
  let lcdOn=false;
  function setScreenPower(on){lcdOn=!!on;}
  function setScreenHover(level){brightGlass.color.setScalar(.91+.32*(level||0));}
  // Open-centred receptacle: the gold fingers travel between four metal
  // rails, with the dark cavity floor below the seated tip.
  const dockX=-.374,dockZ=-.199,dockTop=.385;
  panel(chassis,dockX,.340,dockZ,.151,.020,.090,.011,graphite);
  for(const side of [-1,1]){
    box(chassis,dockX+side*.050,.369,dockZ,.042,.032,.084,nickel);
    box(chassis,dockX,.369,dockZ+side*.026,.058,.032,.032,nickel);
  }
  box(chassis,dockX-.052,.386,dockZ,.007,.002,.043,orange);
  decal(chassis,dockX,.331,dockZ+.078,.152,.04,ink('ЧД  /  INPUT',60),true);
  box(chassis,dockX,.352,dockZ,.059,.006,.016,rubber);

  const mechanism=window.makeEvoGimbal(T,{evo,cx,cz});
  // Aim for the centre of the virtual screen at the start of the full-screen dolly.
  const focus=controls.evoScreen=group(evo,cx,1.202,cz);
  focus.rotation.set(-.48,-.4,0,'YXZ');
  focus.userData.pickBounds={min:[-.01,-.01,-.01],max:[.01,.01,.01]};
  focus.userData.tooltipAnchor=vec(0,0,0);
  // The carrier is one thin, faceted solid. The top artwork belongs to its
  // actual face, so no nearly coplanar plates compete for the same pixels.
  const dataCup=group(scene);dataCup.name='Чашка данных';
  dataCup.userData.tooltipAnchor=vec(0,.264,.014);
  const plug=group(dataCup);
  const faceArt=texture(256,1024,(c,w,h)=>{
    const enamel=c.createLinearGradient(0,0,w,0);
    for(const [x,k] of [[0,'#254884'],[.11,'#4060af'],[.16,'#829dea'],[.22,'#6483da'],[.82,'#607bd0'],[.86,'#4966b2'],[1,'#2e5794']])enamel.addColorStop(x,k);
    c.fillStyle=enamel;c.fillRect(0,0,w,h);
    c.strokeStyle='#293e68';c.lineWidth=4;
    for(const y of [125,911]){
      c.beginPath();c.moveTo(0,y);c.lineTo(90,y);c.lineTo(105,y-14);c.lineTo(153,y-14);c.lineTo(168,y);c.lineTo(w,y);c.stroke();
    }
    for(let i=0;i<15;i++){
      c.fillStyle=i%4?'#263864':'#a4baff';c.fillRect(54+i*3,821,2,i%3?16:21);
    }
    c.fillStyle='#cfebff';c.font='bold 22px monospace';c.fillText('ЧД',149,842);
    for(const x of [24,w-36]){
      c.fillStyle='#334d77';c.fillRect(x,182,13,143);
      c.fillStyle='#b6e775';c.fillRect(x+3,192,7,120);
      c.fillStyle='#e0f49f';c.fillRect(x+3,192,2,120);
    }
    c.strokeStyle='#d6e7fa';c.lineWidth=7;c.lineJoin='round';c.beginPath();
    c.moveTo(102,747);c.lineTo(116,727);c.lineTo(133,744);c.lineTo(147,723);c.stroke();
    c.fillStyle='#e1edff';c.textAlign='center';c.font='bold 13px monospace';c.fillText('EVO  /  05',124,773);
    for(const x of [23,233])for(const y of [144,897]){
      c.fillStyle='#283c60';c.beginPath();c.arc(x,y,5,0,tau);c.fill();
      c.fillStyle='#9daecb';c.fillRect(x-2,y-1,4,2);
    }
  });
  const cupFace=new T.MeshStandardMaterial({map:faceArt,roughness:.52,metalness:.13});
  const cupEdge=coat(0x68c8ef),cupSide=coat(0x366fb5),cupBack=coat(0x405c96);
  const marker=new T.MeshBasicMaterial({color:0xc2fa76,toneMapped:false});
  // Each section is [axial position, half-width, half-thickness]. Sloping
  // shoulders and narrowed ends are facets of the same watertight shell.
  function sleeve(parent,sections,materials){
    const positions=[],uvs=[],geometry=new T.BufferGeometry(),rings=[];
    const start=sections[0][0],length=sections.at(-1)[0]-start;
    const maxWidth=Math.max(...sections.map(s=>s[1]));
    for(const [y,w,d] of sections){
      const bevelX=Math.min(w*.2,.008),bevelZ=Math.min(d*.55,.006);
      rings.push([[-w+bevelX,y,d],[w-bevelX,y,d],[w,y,d-bevelZ],[w,y,-d+bevelZ],
        [w-bevelX,y,-d],[-w+bevelX,y,-d],[-w,y,-d+bevelZ],[-w,y,d-bevelZ]]);
    }
    const slots=[0,1,2,1,3,1,2,1];
    function triangle(a,b,c){
      for(const p of [a,b,c]){positions.push(...p);uvs.push(.5+p[0]/(2*maxWidth),(p[1]-start)/length);}
    }
    for(let edge=0;edge<8;edge++){
      const next=(edge+1)%8,offset=positions.length/3;
      for(let s=0;s<rings.length-1;s++){
        const a=rings[s],b=rings[s+1];
        triangle(a[edge],a[next],b[next]);triangle(a[edge],b[next],b[edge]);
      }
      geometry.addGroup(offset,positions.length/3-offset,slots[edge]);
    }
    const offset=positions.length/3,first=rings[0],last=rings.at(-1);
    for(let i=1;i<7;i++){triangle(first[0],first[i+1],first[i]);triangle(last[0],last[i],last[i+1]);}
    geometry.addGroup(offset,positions.length/3-offset,2);
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.computeVertexNormals();
    return mesh(parent,geometry,materials);
  }
  sleeve(plug,[[.086,.043,.012],[.105,.052,.014],[.472,.052,.014],
               [.509,.049,.014],[.541,.034,.012],[.545,.027,.010]],
    [cupFace,cupEdge,cupSide,cupBack]);
  sleeve(plug,[[.063,.042,.012],[.076,.054,.015],[.093,.054,.015],[.099,.050,.0135]],
    [lime,lime,stripeGreen,lime]);
  sleeve(plug,[[.027,.031,.008],[.038,.039,.011],[.056,.043,.011],[.066,.043,.011]],
    [silver,nickel,graphite,nickel]);
  sleeve(plug,[[0,.023,.006],[.003,.025,.0065],[.028,.025,.0065]],
    [gold,gold,nickel,gold]);
  for(let i=0;i<5;i++)box(plug,-.016+i*.008,.012,.0069,.003,.014,.0012,graphite);
  const latch=cyl(plug,0,.051,.0118,.009,.010,.003,nickel,14);latch.rotation.x=Math.PI/2;
  // The brass eye sits in a countersunk octagonal surround.
  const bezel=cyl(plug,0,.495,.014,.023,.024,.004,rubber,8);bezel.rotation.x=Math.PI/2;
  const eye=cyl(plug,0,.495,.016,.018,.018,.005,gold,8);eye.rotation.x=Math.PI/2;
  const eyehole=cyl(plug,0,.495,.019,.011,.011,.003,rubber,12);eyehole.rotation.x=Math.PI/2;
  // The tether changes plane as the stick rotates. Its anchors remain in
  // the eyelet and the sag is always towards the table.
  const tether=group(dataCup,0,.50,.017);
  const cord=new T.CatmullRomCurve3([vec(0,0,.002),vec(.019,.065,.003),vec(.102,.063,.002),
    vec(.145,-.028,.002),vec(.163,-.154,.001),vec(.142,-.18,.002),vec(.078,-.118,.001),vec(.003,0,.003)]);
  mesh(tether,new T.TubeGeometry(cord,46,.0028,6,false),rubber);
  const ferrule=cyl(tether,.009,.032,.002,.006,.006,.036,nickel,10);ferrule.rotation.z=-.28;
  for(const side of [-1,1]){
    box(plug,side*.038,.393,.0147,.009,.071,.002,graphite);
    box(plug,side*.038,.393,.016,.005,.056,.0016,marker);
    box(plug,side*.052,.318,.001,.002,.276,.009,paleBlue);
    box(plug,side*.0265,.093,.017,.053,.012,.006,lime).rotation.z=-side*.52;
    box(plug,side*.0265,.088,.020,.052,.003,.0016,marker).rotation.z=-side*.52;
    for(const y of [.13,.462]){
      cyl(plug,side*.036,y,.015,.004,.004,.003,nickel,8).rotation.x=Math.PI/2;
      box(plug,side*.036,y,.017,.005,.0015,.0009,graphite).rotation.z=.6;
    }
    for(let i=0;i<5;i++)box(plug,side*.052,.127+i*.012,0,.002,.005,.012,cupBack);
    box(plug,side*.027,.049,.0117,.008,.009,.002,gold).rotation.z=.785;
  }
  panel(plug,0,.117,.016,.018,.048,.005,.004,graphite);
  panel(plug,0,.12,.02,.012,.027,.005,.003,silver);
  for(let i=0;i<3;i++)box(plug,0,.115+i*.004,.023,.011,.001,.001,nickel);
  const cap=group(dataCup);
  // Hollow boot, open at the green collar. Gold pins sit inside it at rest.
  for(const side of [-1,1]){
    panel(cap,0,.032,side*.016,.088,.079,.006,.006,graphite);
    panel(cap,side*.044,.032,0,.009,.078,.032,.003,rubber);
    box(cap,side*.037,.04,.019,.006,.031,.002,rubber);
    box(cap,side*.037,.04,.0203,.003,.021,.0016,marker);
    box(cap,side*.010,.002,.0195,.02,.004,.002,gold).rotation.z=side*.51;
    for(let i=0;i<4;i++)box(cap,side*.048,.008+i*.006,0,.003,.002,.021,nickel);
    box(cap,side*.024,.064,.021,.047,.007,.004,lime).rotation.z=-side*.33;
  }
  panel(cap,0,-.008,0,.086,.011,.033,.005,nickel);
  box(cap,0,-.014,0,.048,.002,.015,rubber);
  for(let n=0;n<5;n++)box(cap,-.016+n*.008,-.015,0,.004,.001,.012,gold);
  dataCup.userData.highlightMeshes=[];
  const home=vec(-4.42,1.054,.736),approach=vec(-4.65+dockX,1.03+dockTop+.141,dockZ);
  const arc=new T.CubicBezierCurve3(home,vec(-4.355,1.86,.825),vec(-4.98,1.89,-.117),approach);
  const homeRotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-1.34,0,'YXZ'));
  const insertedRotation=new T.Quaternion(),carryRotation=new T.Quaternion().setFromEuler(new T.Euler(-.39,-.45,.14,'YXZ'));
  const detached=vec(0,-.116,0).applyQuaternion(homeRotation).add(home);
  const capHome=vec(-4.72,1.053,.759);
  const capArc=new T.CubicBezierCurve3(detached,vec(-4.60,1.147,.79),vec(-4.7,1.155,.785),capHome);
  const inverseCup=new T.Quaternion(),offset=vec(0,0,0);
  const capRest=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-.91,0,'YXZ'));

  let last=-1,previousTime=0;
  const ease=(value,start,end)=>{
    const f=Math.max(0,Math.min(1,(value-start)/(end-start)));return f*f*f*(10+f*(-15+6*f));
  };
  function setProgress(value){
    const p=Math.max(0,Math.min(1,value));if(p===last)return;last=p;
    // Release along the plug axis first. Neither part turns until the
    // contacts are free. The reverse sequence uses the very same path.
    const release=ease(p,.018,.142),park=ease(p,.142,.344);
    const flight=ease(p,.135,.501),pitch=ease(p,.148,.339),align=ease(p,.278,.475);
    const insert=ease(p,.505,.626);
    arc.getPoint(flight,dataCup.position);
    dataCup.position.y-=.169*insert;
    dataCup.quaternion.copy(homeRotation).slerp(carryRotation,pitch).slerp(insertedRotation,align);
    const swing=ease(p,.181,.392),settle=ease(p,.336,.574);
    tether.rotation.x=-.14*swing+.10*settle;
    tether.rotation.z=-.29*swing+.23*settle+.033*Math.sin(Math.PI*insert);
    if(p<.142)offset.copy(home).lerp(detached,release);
    else capArc.getPoint(park,offset);
    inverseCup.copy(dataCup.quaternion).invert();
    cap.position.copy(offset).sub(dataCup.position).applyQuaternion(inverseCup);
    cap.quaternion.copy(homeRotation).slerp(capRest,park).premultiply(inverseCup);
    if(p===0||p===1)hingeLevel=p*Number(state.power&&state.hinge);
  }
  const lensPoint=vec(0,0,0);
  let hingeLevel=0,previousHinge=-1,wasLit=false;
  function update(time,effects=true,camera,inView=true,bayFraction=1){
    const dt=time>previousTime?Math.min(.1,time-previousTime):0;previousTime=time;
    const blend=effects?1-Math.exp(-dt*29):1;
    for(const id in keys){
      if(keyDepth[id]===keyRest[id])continue;
      keyDepth[id]+= (keyRest[id]-keyDepth[id])*blend;
      if(Math.abs(keyDepth[id]-keyRest[id])<.01)keyDepth[id]=keyRest[id];
      positionKey(id,keyDepth[id]);
    }
    const now=performance.now();
    const down=Math.sin(Math.PI*Math.min(1,Math.max(0,(now-state.stamp)/205)));
    for(const {id,obj,axis,rest} of strokeParts)obj.position[axis]=rest-(effects&&state.touch===id?.008*down:0);
    knob.rotation.y+=((.5-state.volume)*4.56-knob.rotation.y)*blend;
    slider.position.x+=((state.hinge?.023:-.023)-slider.position.x)*blend;
    signal.value=state.power?(effects?1:.25):0;
    phase.value=(time/6.4)%1;
    led.emissiveIntensity=state.power?.45:0;
    ir.emissiveIntensity=state.power?(state.touch==='evoScanner'&&now<state.until?1:.14):0;
    const lit=state.power&&(lcdOn||last>.57||now<state.until);
    if(lit!==wasLit){glass.material=lit?brightGlass:coldGlass;wasLit=lit;}
    if(inView&&lit)PPKEvoDisplay.paint(last,effects);
    const opening=state.power&&state.hinge||last<1&&last>.62&&previousHinge>0;
    const desired=state.manual&&state.power?1:opening?Math.min(1,Math.max(0,(last-.62)/.38)):0;
    if(last>0&&last<1||!effects)hingeLevel=desired;
    else hingeLevel+=Math.sign(desired-hingeLevel)*Math.min(Math.abs(desired-hingeLevel),dt*.89);
    if(previousHinge!==hingeLevel){mechanism.setProgress(hingeLevel);previousHinge=hingeLevel;}
    mechanism.update(time,effects,window.PPKEvoProjection?.towardShelf?null:camera,state.power);
    if(camera&&inView&&hingeLevel>.87&&lit&&last>.9){
      camera.updateMatrixWorld();
      mechanism.lens.getWorldPosition(lensPoint).project(camera);
      if(lensPoint.z<-1||lensPoint.z>1)return window.PPKEvoProjection?.hide();
      const left=(1+lensPoint.x)*.5*innerWidth,top=(1-lensPoint.y)*.5*innerHeight;
      // Preserve the projection's apparent size under both dolly and FOV changes.
      const distance=camera.position.distanceTo(focus.getWorldPosition(lensPoint));
      const zoom=.96/(Math.max(.25,distance)*Math.tan(camera.fov*Math.PI/360));
      window.PPKEvoProjection?.place(left,top,ease(hingeLevel,.87,1),effects,zoom,bayFraction);
    }else window.PPKEvoProjection?.hide();
  }
  // Merge non-articulated parts per material; moving pivots and their shadows stay independent.
  function batch(parts){
    parts.updateWorldMatrix(true,true);
    const inverse=parts.matrixWorld.clone().invert(),buckets=new Map();
    parts.traverse(o=>{
      if(o.parent?.parent===lcd||!o.isMesh||Array.isArray(o.material)||o.material.transparent)return;
      if(!buckets.has(o.material))buckets.set(o.material,[]);buckets.get(o.material).push(o);
    });
    for(const [material,items] of buckets){
      if(items.length<2)continue;
      const result=mergeRoomSurfaces(T,items,inverse);
      mesh(parts,result,material);
      for(const o of items){o.removeFromParent();o.geometry.dispose();}
    }
  }
  // Coalesce the repeated bevel materials on the USB body, too.
  for(const part of [...plug.children]){
    if(!Array.isArray(part.material))continue;
    const geo=part.geometry;
    for(const {start,count,materialIndex} of geo.groups){
      const segment=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(geo.attributes)){
        segment.setAttribute(name,new T.BufferAttribute(attr.array.slice(start*attr.itemSize,(start+count)*attr.itemSize),attr.itemSize));
      }
      mesh(plug,segment,part.material[materialIndex]);
    }
    part.removeFromParent();geo.dispose();
  }
  for(const part of [chassis,face,knob,plug,cap,...Object.values(keys),...Object.values(antennas)])batch(part);
  dataCup.userData.highlightMeshes.length=0;
  for(const group of [plug,cap])group.traverse(o=>{if(o.isMesh)dataCup.userData.highlightMeshes.push(o);});
  Object.keys(keys).forEach(id=>positionKey(id,0));
  setProgress(0);setScreenPower(false);
  return {objects:{evo,dataCup,...controls},hologram:focus,setProgress,setScreenPower,setScreenHover,update,setAntenna,setKey};
};

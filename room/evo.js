// Both cameras use the same low-resolution blue phosphor display. Only a
// section code and the node positions can leave the personal terminal.
window.PPKEvoDisplay=(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=600;canvas.height=440;
  const c=canvas.getContext('2d');
  let revision=0;
  const pages={home:'СЕТЬ',files:'АРХИВ',team:'РЕЕСТР',health:'СОСТОЯНИЕ',pack:'ИНВЕНТАРЬ',login:'АНКЕТА',trade:'ТОРГОВЛЯ',tasks:'ЗАДАНИЯ',garage:'ТРАНСПОРТ',armory:'ОРУЖИЕ'};
  function show(page='home',points){
    if(!Object.hasOwn(pages,page))return;
    c.setTransform(2,0,0,2,0,0);
    const warm=['trade','tasks','garage','armory'].includes(page);
    c.fillStyle=warm?'#201509':'#061522';c.fillRect(0,0,300,220);
    for(let i=0;i<300;i+=4)for(let j=0;j<220;j+=4){
      const offset=j-132-33*Math.cos(i*.021)-13*Math.sin(.056*i);
      c.fillStyle=(warm?'rgba(255,185,88,':'rgba(104,199,255,')+(.055+.52/(1+offset*offset*.0017)*(.55+.45*Math.sin(offset*.39+i*.021)))+')';
      c.fillRect(i,j,3,3);
    }
    c.fillStyle=warm?'#ffdc9b':'#94e3ff';c.textAlign='left';c.font='bold 23px monospace';c.fillText('EVO-5',16,32);
    c.textAlign='right';c.font='bold 17px monospace';c.fillText(pages[page],282,32);
    c.fillStyle=warm?'#9c6528':'#367199';c.fillRect(16,43,266,2);
    c.strokeStyle=warm?'#e7ae65':'#5eafe4';c.lineWidth=2;
    if(page==='home'){
      const nodes=Array.isArray(points)&&points.length===7&&points.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1))?
          points:[[.258,.205],[.111,.641],[.395,.708],[.602,.268],[.854,.187],[.646,.702],[.887,.617]];
      const pos=nodes.map(([x,y])=>[16+x*268,58+y*145]);
      c.beginPath();for(const [x,y] of pos.slice(0,3))c.lineTo(x,y);c.closePath();c.stroke();
      c.beginPath();for(const i of [3,4,6,5])c.lineTo(...pos[i]);c.closePath();c.strokeStyle='#e7ae65';c.stroke();c.strokeStyle='#5eafe4';
      c.fillStyle='#beefff';
      for(const [i,[x,y]] of pos.entries()){
        if(i===3){c.fillStyle='#ffdc9b';c.strokeStyle='#e7ae65';}
        c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.stroke();
        c.beginPath();c.arc(x,y,10,0,Math.PI*2);c.shadowColor='#63ccff';c.shadowBlur=22;c.fill();c.shadowBlur=0;
      }
    }else if(page==='health'||page==='pack'){
      c.save();c.lineWidth=13;c.lineCap='round';c.strokeStyle='#98dcff';
      c.beginPath();c.arc(61,74,7,0,Math.PI*2);c.moveTo(61,98);c.lineTo(61,135);
      for(const side of [-1,1]){
        c.moveTo(61+side*13,99);c.lineTo(61+side*39,128);
        c.moveTo(61+side*8,145);c.lineTo(61+side*15,192);
      }
      c.stroke();c.restore();
      c.fillStyle='#5daddd';
      for(let j=0;j<7;j++){
        if(page==='pack'){
          for(let x=0;x<8;x++)c.strokeRect(121+x*20,62+j*20,17,17);
        }else c.fillRect(128,68+j*19,150-j%3*25,6);
      }
    }else{
      c.fillStyle=warm?'#e7ae65':'#6eb6df';
      for(let j=0;j<5;j++){c.strokeRect(18,62+j*29,13,13);c.fillRect(46,66+j*29,215-j%3*14,6);}
    }
    c.fillStyle='#00081042';for(let j=0;j<220;j+=4)c.fillRect(0,j,300,1);
    revision++;canvas.dispatchEvent(new Event('paint'));
  }
  show();return {show,canvas,get revision(){return revision;}};
})();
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
  const greenGlow=new T.MeshBasicMaterial({color:0x88ffd3,toneMapped:false});
  blue.roughness=.38;blue.emissive.setHex(0x062237);
  paleBlue.roughness=.42;paleBlue.emissive.setHex(0x072437);
  deepBlue.emissive.setHex(0x031527);
  const ruby=new T.MeshBasicMaterial({color:0xf65936,toneMapped:false});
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
    const m=mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z);if(top)m.rotation.x=-Math.PI/2;
    m.castShadow=false;return m;
  }
  function ink(content,size=50,color='#dfdfd0'){
    return texture(512,80,(c,w,h)=>{
      c.font='bold '+size+'px "Arial", sans-serif';c.fillStyle=color;c.textBaseline='middle';c.fillText(content,6,h/2,w-12);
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
  contact.material.depthWrite=false;contact.userData.passthrough=true;
  evo.name='EVO-5';evo.userData.pickBounds={min:[-.815,0,-.51],max:[.815,.68,.51]};
  evo.userData.tooltipAnchor=vec(-.51,.28,.48);
  // The barrel goes down into a bored housing. Deck, plinth and trim all
  // have matching apertures; no hidden solid box through the optical head.
  const cx=.342,cz=-.078;
  function casting(y,height,w,d,r,mat,hole=.31,offset=0){
    const l=offset-w/2,b=-d/2,t=d/2,u=l+w,s=new T.Shape();
    s.moveTo(l+r,b);s.lineTo(u-r,b);s.quadraticCurveTo(u,b,u,b+r);
    s.lineTo(u,t-r);s.quadraticCurveTo(u,t,u-r,t);s.lineTo(l+r,t);s.quadraticCurveTo(l,t,l,t-r);
    s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);s.closePath();
    const well=new T.Path();well.absarc(cx,-cz,hole,0,tau,true);s.holes.push(well);
    const bevel=Math.min(.012,height*.23);
    const g=new T.ExtrudeGeometry(s,{depth:height-2*bevel,bevelEnabled:true,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:2,curveSegments:14});
    g.rotateX(-Math.PI/2);mesh(chassis,g,mat,0,y+bevel,0);
  }
  for(const x of [-.693,.693])for(const z of [-.39,.39]){
    cyl(chassis,x,.032,z,.048,.053,.064,rubber,20);
    cyl(chassis,x,.058,z,.049,.048,.021,nickel,20);
  }
  casting(.062,.065,1.56,.96,.069,rubber);
  casting(.113,.184,1.60,.983,.084,blue);
  casting(.295,.021,1.59,.979,.082,paleBlue);
  casting(.314,.013,1.252,.817,.076,deepBlue,.311,.009);
  // Raised tricolour tapes follow the deck, bend across the front bevel and
  // wrap down the enamel, in front of the side air intake.
  for(const [i,mat] of [stripeGreen,orange,gold].entries()){
    const z=-.45+i*.034,x=.747-i*.034;
    const points=[[-.686,.319,z],[x-.048,.319,z],[x,.319,z+.041],[x,.319,.48],[x,.308,.494],[x,.293,.504],[x,.131,.504]];
    for(let j=1;j<points.length;j++){
      const a=vec(...points[j-1]),b=vec(...points[j]),mid=a.clone().lerp(b,.5),v=b.sub(a);
      const m=box(chassis,mid.x,mid.y,mid.z,.032,.005,v.length()+.002,mat);
      if(v.y)m.rotation.x=-Math.atan2(v.y,v.z);
      else m.rotation.y=Math.atan2(v.x,v.z);
    }
    // Same stripes on the raised deck behind the bore.
    if(i>0)box(chassis,-.28,.328,z,.686,.002,.031,mat);
  }
  for(const x of [-.743,.638])for(const z of [-.35,.392]){
    const bolt=cyl(chassis,x,.319,z,.013,.013,.011,nickel,12);
    box(chassis,x,.325,z,.017,.002,.003,rubber).rotation.y=x>0?.7:-.3;
  }
  // Sloped, recessed control block with a keyed return spring under each cap.
  const fascia=group(chassis,-.033,.207,.506);fascia.rotation.x=-.37;
  const fasciaPlate=group(fascia,0,0,.026);fasciaPlate.rotation.x=Math.PI/2;
  panel(fasciaPlate,0,0,0,1.316,.043,.175,.038,graphite);
  panel(fasciaPlate,.095,.023,.005,.822,.015,.136,.021,rubber);
  for(let i=0;i<6;i++){
    const x=-.253+i*.125,id='key'+(i+1);
    const key=group(evo);controls[id]=keys[id]=key;
    key.position.set(x,.201,.553);key.rotation.x=.40;
    const cap=i===5?orange:keyIvory;
    panel(key,0,0,.032,.114,.044,.116,.025,cap);
    panel(key,0,.022,.03,.100,.009,.099,.022,cap);
    for(let j=0;j<3;j++)box(key,0,.027,.049+j*.009,.046-j*.007,.003,.003,i===5?gold:silver);
    key.userData.tooltipAnchor=vec(0,.009,.055);
    box(fascia,x+.033,-.006,.052,.118,.074,.019,rubber);
  }
  const keyRest=Object.fromEntries(Object.keys(keys).map(k=>[k,0]));
  const keyDepth={...keyRest};
  function positionKey(id,d){
    const key=keys[id];
    key.position.z=.553-.014*d;key.position.y=.201-.011*d;
    key.rotation.x=.40+.235*d;
  }
  function setKey(id,depth){
    if(!keys[id])return;
    keyRest[id]=Math.max(0,Math.min(1,depth));
  }
  const legends=texture(1024,64,(c,w,h)=>{
    c.fillStyle='#e7e5cd';c.font='bold 34px monospace';c.textAlign='center';
    ['▷','□','◁◁','▷▷','АI','MANU'].forEach((a,i)=>c.fillText(a,(i+.5)*w/6,43));
  });
  decal(fascia,.093,.052,.058,.75,.035,legends);
  for(const side of [-1,1]){
    for(let j=0;j<20;j++)box(chassis,side*(.157+j*.025),.091,.487,.012,.030,.006,graphite).rotation.z=-.31;
    const jack=cyl(fascia,side*.611,.037,.048,.011,.011,.006,nickel,10);jack.rotation.x=Math.PI/2;
  }
  const knob=group(fascia,-.54,-.003,.045);knob.rotation.x=Math.PI/2;
  cyl(knob,0,.009,0,.066,.070,.019,nickel,40);
  cyl(knob,0,.044,0,.060,.062,.060,rubber,40);
  for(let i=0;i<28;i++)box(knob,.060*Math.cos(i*tau/28),.043,.060*Math.sin(i*tau/28),.004,.047,.004,graphite);
  cyl(knob,0,.078,0,.051,.056,.014,silver,40);
  cyl(knob,0,.085,0,.035,.038,.003,keyIvory,40);
  box(knob,-.014,.088,.024,.006,.003,.031,graphite).rotation.y=-.62;
  for(let i=0;i<2;i++){
    const control=group(fascia,-.414,.033-.065*i,.054);control.rotation.x=Math.PI/2;
    cyl(control,0,0,0,.030,.032,.018,rubber,24);
    ring(control,0,.011,0,.015,.0018,i?nickel:orange,.1,5.55);
    if(!i)box(control,.009,.012,.003,.017,.002,.004,ruby);
  }
  panel(chassis,.080,.329,.391,.49,.014,.046,.013,silver);
  decal(chassis,.08,.337,.39,.458,.043,ink('EVO-5    //    SCAN    EW 5000   ▏▊▏▍▎',48,'#18262f'),true);
  const badge=decal(chassis,-.814,.213,.137,.457,.107,ink('EW  5000  /  EVO-5',60));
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
  panel(chassis,-.055,.334,.286,.475,.014,.119,.018,graphite);
  panel(chassis,-.055,.346,.286,.451,.011,.097,.016,deepBlue);
  for(let j=0;j<9;j++)box(chassis,-.228+j*.044,.354,.286,.022,.004,.047,graphite);
  const readHead=group(chassis,-.251,.361,.39);readHead.rotation.x=1.13;
  panel(chassis,-.251,.337,.39,.113,.025,.113,.023,graphite);
  cyl(readHead,0,.051,0,.009,.011,.011,ruby,18);
  cyl(readHead,0,0,0,.044,.05,.055,rubber,24);
  cyl(readHead,0,.031,0,.031,.036,.017,nickel);
  cyl(readHead,0,.043,0,.024,.024,.009,coat(0xa6432b,.28,.22));
  // An inclined monochrome service display, LCD bars cut into a dark hood.
  const lcd=group(chassis,-.583,.415,.133);lcd.rotation.x=.395;
  // A sloping pedestal supports the back of the screen down to the lid.
  const supportProfile=new T.Shape(),depthFront=.157,depthBack=-.159;
  const underside=z=>lcd.position.y-.026/Math.cos(lcd.rotation.x)-z*Math.tan(lcd.rotation.x);
  supportProfile.moveTo(-depthFront,.308);
  supportProfile.lineTo(-depthBack,.308);
  supportProfile.lineTo(-depthBack,underside(depthBack));
  supportProfile.lineTo(-depthFront,underside(depthFront));supportProfile.closePath();
  const support=new T.ExtrudeGeometry(supportProfile,{depth:.304,bevelEnabled:false});
  support.rotateY(Math.PI/2);mesh(chassis,support,deepBlue,lcd.position.x-.152,0,lcd.position.z);
  panel(lcd,0,0,0,.346,.057,.414,.038,blue);
  panel(lcd,0,.029,-.021,.312,.019,.315,.019,graphite);
  for(let j=0;j<8;j++)box(lcd,-.067+j*.019,.034,-.192,.01,.004,.014,rubber);
  for(let i=0;i<3;i++)ring(chassis,-.574,.33,.41,.018+i*.009,.0015,keyIvory,.6,1.94);
  panel(chassis,-.574,.33,.413,.048,.006,.023,.005,silver);
  panel(lcd,0,.040,-.021,.297,.020,.282,.019,rubber);
  const lcdMap=new T.CanvasTexture(PPKEvoDisplay.canvas);
  lcdMap.colorSpace=T.SRGBColorSpace;lcdMap.anisotropy=4;
  PPKEvoDisplay.canvas.addEventListener('paint',()=>{lcdMap.needsUpdate=true;});
  const glass=decal(lcd,0,.052,-.021,.269,.252,lcdMap,true,true);
  controls.evoScreen=glass;glass.userData.tooltipAnchor=vec(0,0,0);
  // Unpowered glass reflects the room. The display traces and edge light
  // share the circuit, so neither is visible while the contact is open.
  const litGlass=glass.material;
  const reflection=texture(128,128,c=>{
    const grad=c.createLinearGradient(0,0,128,118);
    grad.addColorStop(0,'#4b5860');grad.addColorStop(.34,'#303c42');
    grad.addColorStop(.54,'#262f35');grad.addColorStop(1,'#192125');
    c.fillStyle=grad;c.fillRect(0,0,128,128);
  });
  const coldGlass=new T.MeshStandardMaterial({map:reflection,color:0x858e8e,metalness:.12,roughness:.31});
  glass.userData.highlightMeshes=[];
  const gasket=texture(512,440,c=>{
    c.strokeStyle='#82d5ff';c.shadowColor='#259ae6';c.lineJoin='round';
    for(const blur of [24,10,3]){
      c.shadowBlur=blur;c.globalAlpha=blur===3?.9:.76;c.lineWidth=blur===3?2.9:4.6;
      c.beginPath();c.roundRect(68,68,376,304,8);c.stroke();
    }
  });
  const glow=decal(lcd,0,.056,-.021,.383,.365,gasket,true,true);
  glow.userData.passthrough=true;glow.material.depthWrite=false;glow.receiveShadow=false;
  let lcdOn=false;
  function setScreenPower(powered){
    lcdOn=!!powered;
    glass.material=lcdOn?litGlass:coldGlass;
    glow.visible=lcdOn;
    setScreenHover(0);
  }
  function setScreenHover(level){
    if(!lcdOn)return;
    const intensity=Math.max(0,Math.min(1,level));
    litGlass.color.setScalar(.60+intensity*.75);
    glow.material.opacity=.11+.89*intensity;
  }
  for(let i=0;i<3;i++)panel(lcd,-.087+i*.087,.036,.161,.064,.014,.023,.008,silver);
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
  // Deep, open projector well with a silver race and inspection slots.
  const liner=new T.CylinderGeometry(.301,.301,.268,64,1,true);
  liner.scale(-1,1,1);
  const bore=mesh(chassis,liner,graphite,cx,.191,cz);
  bore.material.side=T.DoubleSide;
  cyl(chassis,cx,.061,cz,.305,.302,.015,rubber,56);
  ring(chassis,cx,.326,cz,.311,.011,nickel);ring(chassis,cx,.328,cz,.328,.004,gold);
  for(let i=0;i<36;i++){
    const a=i*tau/36;
    box(chassis,cx+.304*Math.sin(a),.298,cz+.304*Math.cos(a),.014,.041,.01,rubber).rotation.y=a;
  }
  const post=group(evo,cx,0,cz),platform=group(post);
  cyl(platform,0,0,0,.282,.273,.024,deepBlue,48);
  ring(platform,0,.012,0,.255,.014,silver);
  ring(platform,0,.013,0,.209,.004,graphite);
  cyl(platform,0,.02,0,.123,.145,.031,rubber,36);
  // Independent pivoting struts, always spanning the same two hinge axes.
  const collar=group(post),carriage=group(collar,0,-.106,0),links=[];
  panel(carriage,0,0,0,.324,.046,.132,.034,nickel);
  for(const side of [-1,1]){
    const link=group(post);links.push(link);
    panel(link,0,0,0,.054,1,.088,.018,silver);
    box(link,side*.028,0,0,.004,.74,.032,nickel);
    const strut=cyl(link,0,0,-.079,.013,.013,1,graphite,12);
    for(const [g,z,y] of [[platform,.065,.052],[carriage,-.025,-.028]]){
      const pin=cyl(g,side*.068,y,z,.041,.041,.080,graphite,20);pin.rotation.z=Math.PI/2;
      const hub=cyl(g,side*.111,y,z,.025,.025,.01,silver,20);hub.rotation.z=Math.PI/2;
    }
  }
  const halves=[];
  for(const side of [-1,1]){
    const moving=group(collar,side*.078,.005,0);
    const skin=group(moving,-side*.078,0,0);skin.scale.setScalar(.942);
    // Three.js spherical longitude has x=-cos(phi); each piece covers one side of X=0.
    const lon=side<0?-Math.PI/2:Math.PI/2;
    const shell=new T.SphereGeometry(.303,36,26,lon,Math.PI,.256,Math.PI*.82);
    const casing=mesh(skin,shell,blue);
    const seam=side>0?-Math.PI/2:Math.PI/2;
    for(const [outer,inner,y,mat] of [[.093,.078,.297,gold],[.078,.055,.299,silver],[.056,.045,.295,rubber]]){
      const trim=mesh(skin,new T.RingGeometry(inner,outer,30,1,seam,Math.PI),mat,0,y,0);
      trim.rotation.x=-Math.PI/2;
    }
    for(const theta of [.42,.465]){
      const r=.304*Math.sin(theta);
      ring(skin,0,.304*Math.cos(theta),0,r,.0018,deepBlue,seam,Math.PI);
    }
    const liner=mesh(skin,new T.SphereGeometry(.291,32,24,lon,Math.PI,.249,Math.PI*.823),graphite);liner.material.side=T.DoubleSide;
    const rim=cyl(skin,0,.288,0,.084,.091,.023,gold,30);
    // Replace full collar with a matching half-sector opening.
    rim.geometry.dispose();rim.geometry=new T.CylinderGeometry(.084,.091,.023,22,1,true,side>0?0:Math.PI,Math.PI);
    for(const f of [-1,1]){
      const pts=[];
      for(let j=0;j<=20;j++){
        const a=.257+(Math.PI*.82)*j/20;
        pts.push(vec(0,.301*Math.cos(a),f*.301*Math.sin(a)));
      }
      mesh(skin,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.006,6,false),nickel);
    }
    for(let i=0;i<4;i++){
      const a=.64+i*.135,b=side*(.04+.165*i);
      const pos=vec(side*.302*Math.sin(a)*Math.cos(b),.302*Math.cos(a),.302*Math.sin(a)*Math.sin(b));
      const hole=mesh(skin,new T.CircleGeometry(.006,9),graphite,pos.x,pos.y,pos.z);
      hole.quaternion.setFromUnitVectors(vec(0,0,1),pos.normalize());
    }
    for(const phi of [lon+.18,lon+Math.PI-.18]){
      const line=[];
      for(let i=0;i<=14;i++){
        const theta=.51+i*.134;
        line.push(vec(-.304*Math.cos(phi)*Math.sin(theta),.304*Math.cos(theta),.304*Math.sin(phi)*Math.sin(theta)));
      }
      mesh(skin,new T.TubeGeometry(new T.CatmullRomCurve3(line),16,.0018,4,false),deepBlue);
    }
    for(let j=0;j<7;j++){
      const phi=lon+.35+j*.295,theta=.62;
      const v=vec(-Math.cos(phi)*Math.sin(theta),Math.cos(theta),Math.sin(phi)*Math.sin(theta));
      const screw=mesh(skin,new T.CircleGeometry(.0055,9),nickel,v.x*.304,v.y*.304,v.z*.304);
      screw.quaternion.setFromUnitVectors(vec(0,0,1),v);
    }
    const lip=mesh(skin,new T.SphereGeometry(.305,32,2,lon,Math.PI,.256,.105),silver);
    lip.material.side=T.DoubleSide;
    // The curved interior rails turn into a visible yoke as the shells separate.
    for(const z of [-.09,.07]){
      rod(skin,[side*.057,-.144,z],[side*.238,-.068,z],.012,nickel);
      const pivot=cyl(skin,side*.22,-.077,z,.027,.027,.021,silver,18);
      pivot.rotation.x=Math.PI/2;
    }
    // Factory alignment witness and painted double-chevron on each outside cheek.
    const mark=texture(160,112,(c)=>{
      c.strokeStyle='#f4e5ba';c.lineWidth=6;c.beginPath();c.arc(80,34,22,.12,5.9);c.stroke();
      c.fillStyle='#ec9459';c.fillRect(76,4,7,12);
      c.lineWidth=7;c.strokeStyle='#ec9459';
      for(const x of [54,80,106]){c.beginPath();c.moveTo(x,71);c.lineTo(x-11,81);c.lineTo(x,91);c.stroke();}
    });
    const outward=vec(side*.64,.28,.71).normalize(),at=outward.clone().multiplyScalar(.306);
    const insignia=decal(skin,at.x,at.y,at.z,.089,.066,mark);
    insignia.quaternion.setFromUnitVectors(vec(0,0,1),outward);
    halves.push(moving);
  }
  const optic=group(collar);
  const head=group(optic);head.rotation.x=-.36;
  mesh(head,new T.SphereGeometry(.127,30,20),graphite,0,.002,-.028);
  const hoop=mesh(head,new T.TorusGeometry(.123,.007,8,40),nickel,0,0,-.021);hoop.rotation.y=.76;
  const barrel=group(head);barrel.rotation.x=Math.PI/2;
  cyl(barrel,0,-.020,0,.114,.094,.132,graphite);
  cyl(barrel,0,.045,0,.101,.110,.024,nickel);cyl(barrel,0,.062,0,.080,.084,.017,rubber);
  cyl(barrel,0,.073,0,.061,.067,.010,stripeGreen);
  const aperture=group(collar,0,.263,0);
  cyl(aperture,0,0,0,.043,.039,.025,rubber,28);
  ring(aperture,0,.013,0,.036,.0025,stripeGreen);
  const coverGlass=mesh(aperture,new T.SphereGeometry(.029,18,8),stripeGreen,0,.008,0);coverGlass.scale.y=.35;
  const lens=mesh(barrel,new T.SphereGeometry(.05,24,14),greenGlow,0,.081,0);lens.scale.y=.52;
  const pupil=cyl(barrel,0,.106,0,.021,.023,.008,stripeGreen,28);
  const focus=cyl(barrel,0,.112,0,.010,.013,.005,greenGlow,20);
  const fork=group(optic);
  for(const s of [-1,1]){
    rod(fork,[s*.104,-.099,-.035],[s*.111,-.007,.008],.014,nickel);
    const bearing=cyl(fork,s*.110,-.005,.006,.028,.028,.021,graphite);bearing.rotation.z=Math.PI/2;
  }
  // Split jaw extension rails under the gimbal. The optical axis stays
  // centred while the two shells travel on opposite lead screws.
  const sliders=[];
  for(const side of [-1,1]){
    const slider=group(collar);sliders.push(slider);
    panel(slider,0,0,0,.17,.028,.052,.014,silver);
    const pivot=cyl(slider,side*.074,0,.034,.022,.022,.02,graphite,20);pivot.rotation.x=Math.PI/2;
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    box(barrel,.091*Math.cos(a),.057,.091*Math.sin(a),.006,.004,.012,silver).rotation.y=-a;
  }
  ring(barrel,0,.085,0,.055,.002,greenGlow);
  const glint=mesh(barrel,new T.SphereGeometry(.009,12,8),keyIvory,-.022,.104,-.015);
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
  cupEdge.emissive.setHex(0x0d293c);cupFace.emissive.setHex(0x0a1234);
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
    box(plug,side*.023,.093,.017,.053,.012,.006,lime).rotation.z=-side*.52;
    box(plug,side*.023,.088,.020,.052,.003,.0016,marker).rotation.z=-side*.52;
    for(const y of [.13,.462]){
      cyl(plug,side*.036,y,.015,.004,.004,.003,nickel,8).rotation.x=Math.PI/2;
      box(plug,side*.036,y,.017,.005,.0015,.0009,graphite).rotation.z=.6;
    }
    for(let i=0;i<5;i++)box(plug,side*.052,.131+i*.012,0,.002,.005,.012,cupBack);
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
    box(cap,side*.008,.002,.0195,.02,.004,.002,gold).rotation.z=side*.51;
    for(let i=0;i<4;i++)box(cap,side*.048,.008+i*.006,0,.003,.002,.021,nickel);
    box(cap,side*.022,.064,.021,.047,.007,.004,lime).rotation.z=-side*.33;
  }
  panel(cap,0,-.008,0,.086,.011,.033,.005,nickel);
  box(cap,0,-.014,0,.048,.002,.015,rubber);
  for(let n=0;n<5;n++)box(cap,-.016+n*.008,-.015,0,.004,.001,.012,gold);
  dataCup.userData.highlightMeshes=[];
  // Hologram is part of the projected scene; no HUD or tutorial-dependent DOM.
  const holo=group(evo,cx,1.085,cz+.008);
  const message=texture(1024,276,(c,w,h)=>{
    const cX=w/2;
    c.textAlign='center';c.textBaseline='middle';
    // Optical reticle, broken rings and registration marks frame the two-line receipt.
    const halo=c.createRadialGradient(512,135,10,512,135,410);halo.addColorStop(0,'rgba(19,114,86,.36)');halo.addColorStop(1,'rgba(24,118,94,0)');
    c.fillStyle=halo;c.fillRect(0,0,w,h);
    c.strokeStyle='rgba(112,255,203,.68)';c.lineWidth=3;
    for(const side of [-1,1]){
      const edge=cX+side*310;c.beginPath();c.moveTo(edge-side*56,42);c.lineTo(edge,42);c.lineTo(edge+side*20,64);c.stroke();
      c.beginPath();c.moveTo(edge-side*64,225);c.lineTo(edge,225);c.lineTo(edge+side*16,210);c.stroke();
      for(let j=0;j<4;j++){c.globalAlpha=1-j*.17;c.fillStyle='#79ffc1';c.fillRect(edge-side*(12+j*13),236,7,3);}
      c.globalAlpha=1;
    }
    c.font='bold 60px monospace';c.shadowColor='#1ff9ae';c.shadowBlur=6;c.fillStyle='#adffdb';
    c.fillText('ЧД КОНВОИРА',cX,97,w-140);
    c.font='bold 82px Arial,sans-serif';c.fillStyle='#cbfff0';c.fillText('ПРИНЯТА',cX,176,w-140);
    c.shadowBlur=0;
    c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.105)';
    for(let y=0;y<h;y+=5)c.fillRect(0,y,w,1);
  });
  const uniforms={map:{value:message},clock:{value:0},on:{value:0},level:{value:0}};
  const labelMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map; uniform float clock,on,level; varying vec2 st;
      void main(){
        float y=st.y;
        float tracking=exp(-65.*abs(y-fract(clock*.29+.27)));
        float wobble=(sin(y*13.+clock*2.)*.0027+tracking*.012*sin(clock*17.))*on;
        vec2 p=st+vec2(wobble,.003*on*sin(clock*1.7+st.x*6.));
        vec4 src=texture2D(map,p);
        float echo=texture2D(map,p+vec2(.005+tracking*.004,0.)*on).a*.27*on;
        float a=max(echo,src.a)*level;
        if(a<.008)discard;
        gl_FragColor=vec4(mix(vec3(.18,.85,.79),src.rgb,src.a/max(src.a+echo,.01))*(1.+tracking*.11*on),a);
      }`});
  const label=mesh(holo,new T.PlaneGeometry(1.23,.332),labelMat,0,.082,0);
  label.name="EVO floating receipt";label.userData.passthrough=true;
  label.rotation.x=-.07;label.castShadow=false;label.receiveShadow=false;
  const rayMat=new T.MeshBasicMaterial({color:0x67ffb3,transparent:true,opacity:.031,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
  const beamGeo=new T.CylinderGeometry(.32,.021,1,24,1,true);
  const beam=mesh(evo,beamGeo,rayMat);beam.userData.passthrough=true;beam.scale.z=.29;
  const home=vec(-4.42,1.054,.736),approach=vec(-4.65+dockX,1.03+dockTop+.141,dockZ);
  const arc=new T.CubicBezierCurve3(home,vec(-4.355,1.86,.825),vec(-4.98,1.89,-.117),approach);
  const homeRotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-1.34,0,'YXZ'));
  const insertedRotation=new T.Quaternion(),carryRotation=new T.Quaternion().setFromEuler(new T.Euler(-.39,-.45,.14,'YXZ'));
  const detached=vec(0,-.116,0).applyQuaternion(homeRotation).add(home);
  const capHome=vec(-4.72,1.053,.759);
  const capArc=new T.CubicBezierCurve3(detached,vec(-4.60,1.147,.79),vec(-4.7,1.155,.785),capHome);
  const inverseCup=new T.Quaternion(),offset=vec(0,0,0);
  const capRest=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-.91,0,'YXZ'));
  const up=vec(0,1,0);
  let last=-1,signal=0,previousTime=0;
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
    const extension=ease(p,.62,.802),unfold=ease(p,.742,.92),reveal=ease(p,.79,.965);
    collar.position.y=.343+.379*extension;
    platform.position.y=.082+.247*extension;
    const v=vec(0,collar.position.y-.134-platform.position.y-.052,-.09);
    links.forEach((link,i)=>{
      link.position.set((i?1:-1)*.067,platform.position.y+.052,.065).addScaledVector(v,.5);
      link.scale.y=v.length();link.quaternion.setFromUnitVectors(up,v.clone().normalize());
    });
    halves.forEach((half,i)=>{
      const side=i?1:-1;half.rotation.z=-side*.174*unfold;
      half.position.x=side*(.080+.139*unfold);half.position.y=.003+.023*unfold;
      sliders[i].position.set(side*(.079+.099*unfold),-.105,0);
    });
    aperture.position.y=.263-.155*unfold;aperture.visible=unfold<.45;
    optic.position.y=.047*reveal;
    head.rotation.x=-Math.PI*.5+1.14*reveal;
    holo.visible=beam.visible=p>.882;
    signal=ease(p,.882,1);
    holo.scale.set(.80+.20*signal,.045+.955*signal,1);
    update(0,false);
  }
  function update(time,effects=true){
    const dt=time>previousTime?Math.min(.1,time-previousTime):0;previousTime=time;
    for(const id in keys){
      if(keyDepth[id]===keyRest[id])continue;
      keyDepth[id]+= (keyRest[id]-keyDepth[id])*(effects?1-Math.exp(-dt*38):1);
      if(Math.abs(keyDepth[id]-keyRest[id])<.01)keyDepth[id]=keyRest[id];
      positionKey(id,keyDepth[id]);
    }
    if(!holo.visible)return;
    const wave=effects?.98+.02*Math.sin(time*3.1):1;
    head.rotation.y=effects?.105*Math.sin(time*1.35)*signal:0;
    holo.position.x=cx+(effects?.007*Math.sin(time*1.4):0);
    holo.position.y=1.101+(effects?.012*Math.sin(time*1.65):0);
    uniforms.level.value=signal*wave;uniforms.clock.value=time;uniforms.on.value=Number(effects);
    const base=collar.position.y+optic.position.y+.05,top=holo.position.y+.04;
    beam.position.set(cx,(base+top)/2,cz+.06);beam.scale.y=top-base;beam.rotation.x=-.21;
    rayMat.opacity=.061*signal*wave;
  }
  // Merge non-articulated parts per material; moving pivots and their shadows stay independent.
  function batch(parts){
    parts.updateWorldMatrix(true,true);
    const inverse=parts.matrixWorld.clone().invert(),buckets=new Map();
    parts.traverse(o=>{
      if(!o.isMesh||Array.isArray(o.material)||o.material.transparent)return;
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
  for(const part of [chassis,plug,cap,platform,carriage,...halves,head,fork,...Object.values(keys),...Object.values(antennas)])batch(part);
  dataCup.userData.highlightMeshes.length=0;
  for(const group of [plug,cap])group.traverse(o=>{if(o.isMesh)dataCup.userData.highlightMeshes.push(o);});
  setProgress(0);setScreenPower(false);
  return {objects:{evo,dataCup,...controls},hologram:label,setProgress,setScreenPower,setScreenHover,update,setAntenna,setKey};
};

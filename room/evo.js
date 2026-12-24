// Both cameras use the same low-resolution blue phosphor display. Only a
// section code and the node positions can leave the personal terminal.
window.PPKEvoDisplay=(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=600;canvas.height=440;
  const c=canvas.getContext('2d');
  let revision=0;
  const pages={home:'СЕТЬ',files:'АРХИВ',team:'РЕЕСТР',health:'СОСТОЯНИЕ',pack:'ИНВЕНТАРЬ',login:'АНКЕТА',trade:'ТОРГОВЛЯ',tasks:'ЗАДАНИЯ'};
  function show(page='home',points){
    if(!Object.hasOwn(pages,page))return;
    c.setTransform(2,0,0,2,0,0);
    c.fillStyle='#061522';c.fillRect(0,0,300,220);
    c.fillStyle='#94e3ff';c.textAlign='left';c.font='bold 23px monospace';c.fillText('EVO-5',16,32);
    c.textAlign='right';c.font='bold 17px monospace';c.fillText(pages[page],282,32);
    c.fillStyle='#367199';c.fillRect(16,43,266,2);
    c.strokeStyle='#5eafe4';c.lineWidth=2;
    if(page==='home'){
      const nodes=Array.isArray(points)&&points.length===5&&points.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1))?
          points:[[.32,.25],[.48,.61],[.16,.65],[.74,.29],[.82,.64]];
      const pos=nodes.map(([x,y])=>[16+x*268,58+y*145]);
      c.beginPath();for(const [x,y] of pos.slice(0,3))c.lineTo(x,y);c.closePath();c.stroke();
      c.beginPath();c.moveTo(...pos[3]);c.lineTo(...pos[4]);c.strokeStyle='#e7ae65';c.stroke();c.strokeStyle='#5eafe4';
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
      c.fillStyle='#6eb6df';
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
  const blue=coat(0x258ac1),deepBlue=coat(0x315478),paleBlue=coat(0x4499c0),indigo=coat(0x5a6dab);
  const graphite=coat(0x353c43,.34),rubber=coat(0x22292d,.05,.89),silver=coat(0xb7b6a7,.63,.45);
  const nickel=coat(0x707b7a,.68,.42),keyIvory=coat(0xc7c7b9,.18),gold=coat(0xdcb65c,.52);
  const orange=coat(0xde6742),stripeGreen=coat(0x64b49c),lime=coat(0xb3c968);
  const greenGlow=new T.MeshBasicMaterial({color:0x88ffd3,toneMapped:false});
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
    const bevel=Math.min(.009,h*.18), a=w/2-bevel,b=d/2-bevel;
    const shape=new T.Shape();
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
  evo.name='EVO-5';evo.userData.pickBounds={min:[-.815,0,-.51],max:[.815,.68,.51]};
  evo.userData.tooltipAnchor=vec(-.51,.28,.48);
  for(const x of [-.66,.66])for(const z of [-.36,.36])cyl(chassis,x,.04,z,.043,.047,.08,rubber,16);
  panel(chassis,0,.095,0,1.58,.092,.97,.095,rubber);
  panel(chassis,0,.198,0,1.63,.21,1.02,.09,blue);
  panel(chassis,0,.298,0,1.58,.035,.984,.089,paleBlue);
  panel(chassis,-.10,.319,-.003,1.01,.015,.905,.061,deepBlue);
  // Three continuous coloured tracks turn along the back and right of the stamped lid.
  for(const [i,mat] of [stripeGreen,orange,gold].entries()){
    const z=-.447+i*.032,x=.740-i*.032;
    box(chassis,(x-.67)/2,.319,z,x+.67,.007,.027,mat);
    box(chassis,x,.319,(z+.416)/2,.027,.007,.416-z,mat);
    box(chassis,x,.206,.482,.027,.179,.012,mat);
  }
  for(const x of [-.724,.724])for(const z of [-.370,.377]){
    const fastener=cyl(chassis,x,.32,z,.014,.014,.009,nickel,12);
    box(chassis,x,.325,z,.019,.002,.0025,rubber).rotation.y=x>0?.7:-.3;
  }
  // Front recessed operator keys and a mechanical selector.
  const fascia=group(chassis,0,.183,.497);fascia.rotation.x=-.14;
  const fasciaPlate=group(fascia,.012,0,.013);fasciaPlate.rotation.x=Math.PI/2;
  panel(fasciaPlate,0,0,0,1.32,.026,.153,.022,rubber);
  box(fascia,.088,.006,.033,.805,.125,.013,graphite);
  for(let i=0;i<6;i++){
    const x=-.245+i*.126, id='key'+(i+1);
    const key=group(evo);controls[id]=keys[id]=key;
    // Keys sit proud of a wedge-shaped escutcheon and pivot into its pockets.
    key.position.set(x,.181,.532);key.rotation.x=-.26;
    panel(key,0,0,.016,.111,.057,.076,.017,i===5?orange:keyIvory);
    for(let j=0;j<3;j++)box(key,0,.027,.019+j*.009,.071-j*.005,.003,.004,i===5?orange:silver);
    key.userData.tooltipAnchor=vec(0,.009,.055);
    box(fascia,x,.029,.042,.076,.009,.005,nickel);
    box(fascia,x,0,.033,.118,.069,.019,rubber);
  }
  function setKey(id,depth){
    const key=keys[id];if(!key)return;
    depth=Math.max(0,Math.min(1,depth));
    key.position.z=.532-.029*depth;key.position.y=.181-.009*depth;
    key.rotation.x=-.26+.12*depth;
  }
  for(let i=0;i<14;i++)box(fascia,.60-i*.044,-.066,.031,.020,.013,.012,graphite);
  const knob=group(fascia,-.544,.001,.022);knob.rotation.x=Math.PI/2;
  cyl(knob,0,.005,0,.058,.061,.015,nickel,40);
  cyl(knob,0,.022,0,.050,.052,.028,rubber,40);
  cyl(knob,0,.040,0,.041,.047,.014,silver,40);
  box(knob,0,.048,-.019,.005,.002,.024,graphite);
  const badge=box(fascia,-.398,.002,.028,.140,.047,.006,graphite);
  decal(fascia,badge.position.x,.002,.0325,.120,.034,ink('EVO-5',64));
  // Raised serial plate beside the projector.
  panel(chassis,.404,.328,.406,.323,.016,.047,.012,silver);
  decal(chassis,.402,.337,.405,.289,.039,ink('EVO-5   •   05000',49,'#29373b'),true);
  // Hinged radio paddles bolt to the rear wall, clear of the card socket.
  for(const [i,x] of [-.654,-.25].entries()){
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
    if(antennas[id])antennas[id].rotation.z=-.285*Math.max(-1,Math.min(1,value));
  }
  // Marine-blue outer cheeks, engraved maintenance hatch and recessed cooling louvers.
  for(const side of [-1,1]){
    const cheek=group(chassis,side*.802,.201,0);
    for(let n=0;n<11;n++)box(cheek,0,-.018,-.31+.038*n,.011,.064,.016,graphite);
    for(const z of [-.388,.347]){
      const pin=cyl(cheek,0,.032,z,.013,.013,.013,nickel,12);pin.rotation.z=Math.PI/2;
    }
  }
  panel(chassis,-.055,.334,.286,.475,.014,.119,.018,graphite);
  panel(chassis,-.055,.346,.286,.451,.011,.097,.016,deepBlue);
  for(let j=0;j<9;j++)box(chassis,-.228+j*.044,.354,.286,.022,.004,.047,graphite);
  const readHead=group(chassis,-.262,.352,.394);readHead.rotation.x=Math.PI/2;
  cyl(readHead,0,0,0,.044,.05,.055,rubber,24);
  cyl(readHead,0,.031,0,.031,.036,.017,nickel);
  cyl(readHead,0,.043,0,.024,.024,.009,coat(0xa6432b,.28,.22));
  // An inclined monochrome service display, LCD bars cut into a dark hood.
  const lcd=group(chassis,-.567,.425,.174);lcd.rotation.x=.56;
  // A sloping pedestal supports the back of the screen down to the lid.
  const supportProfile=new T.Shape(),depthFront=.105,depthBack=-.115;
  const underside=z=>lcd.position.y-.026/Math.cos(lcd.rotation.x)-z*Math.tan(lcd.rotation.x);
  supportProfile.moveTo(-depthFront,.308);
  supportProfile.lineTo(-depthBack,.308);
  supportProfile.lineTo(-depthBack,underside(depthBack));
  supportProfile.lineTo(-depthFront,underside(depthFront));supportProfile.closePath();
  const support=new T.ExtrudeGeometry(supportProfile,{depth:.304,bevelEnabled:false});
  support.rotateY(Math.PI/2);mesh(chassis,support,deepBlue,lcd.position.x-.152,0,lcd.position.z);
  panel(lcd,0,0,0,.345,.058,.30,.034,blue);
  panel(lcd,0,.035,0,.301,.020,.245,.019,rubber);
  const lcdMap=new T.CanvasTexture(PPKEvoDisplay.canvas);
  lcdMap.colorSpace=T.SRGBColorSpace;lcdMap.anisotropy=4;
  PPKEvoDisplay.canvas.addEventListener('paint',()=>{lcdMap.needsUpdate=true;});
  const glass=decal(lcd,0,.047,0,.269,.217,lcdMap,true,true);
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
  const glow=decal(lcd,0,.050,0,.383,.330,gasket,true,true);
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
  for(let i=0;i<3;i++)box(lcd,-.079+i*.08,.034,.127,.047,.012,.014,nickel);
  // Open-centred receptacle: the gold fingers travel between four metal
  // rails, with the dark cavity floor below the seated tip.
  const dockX=-.351,dockZ=-.133,dockTop=.373;
  panel(chassis,dockX,.331,dockZ,.151,.020,.090,.011,graphite);
  for(const side of [-1,1]){
    box(chassis,dockX+side*.050,.357,dockZ,.042,.032,.084,nickel);
    box(chassis,dockX,.357,dockZ+side*.026,.058,.032,.032,nickel);
  }
  box(chassis,dockX-.052,.374,dockZ,.007,.002,.043,orange);
  // Dark annulus and bellows underneath the split optical head.
  const cx=.353,cz=-.084;
  cyl(chassis,cx,.327,cz,.344,.340,.040,graphite,56);cyl(chassis,cx,.347,cz,.306,.312,.017,rubber,56);
  ring(chassis,cx,.350,cz,.32,.011,silver);
  const post=group(evo,cx,.348,cz);
  const ram=cyl(post,0,0,0,.108,.108,1,nickel);
  const collar=group(post);cyl(collar,0,0,0,.195,.168,.045,graphite,44);ring(collar,0,.023,0,.157,.009,silver);
  const halves=[];
  for(const side of [-1,1]){
    const moving=group(collar,side*.078,.005,0);
    const skin=group(moving,-side*.078,0,0);
    // Three.js spherical longitude has x=-cos(phi); each piece covers one side of X=0.
    const lon=side<0?-Math.PI/2:Math.PI/2;
    const shell=new T.SphereGeometry(.303,36,26,lon,Math.PI,.256,Math.PI*.82);
    const casing=mesh(skin,shell,blue);casing.material.side=T.DoubleSide;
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
  const optic=group(evo,cx,.42,cz);
  const head=group(optic);head.rotation.x=-.36;
  mesh(head,new T.SphereGeometry(.127,30,20),graphite,0,.002,-.028);
  const hoop=mesh(head,new T.TorusGeometry(.123,.007,8,40),nickel,0,0,-.021);hoop.rotation.y=.76;
  const barrel=group(head);barrel.rotation.x=Math.PI/2;
  cyl(barrel,0,-.020,0,.114,.094,.132,graphite);
  cyl(barrel,0,.045,0,.101,.110,.024,nickel);cyl(barrel,0,.062,0,.080,.084,.017,rubber);
  cyl(barrel,0,.073,0,.061,.067,.010,stripeGreen);
  const lens=mesh(barrel,new T.SphereGeometry(.05,24,14),greenGlow,0,.081,0);lens.scale.y=.52;
  const pupil=cyl(barrel,0,.106,0,.021,.023,.008,stripeGreen,28);
  const focus=cyl(barrel,0,.112,0,.010,.013,.005,greenGlow,20);
  const fork=group(optic);
  for(const s of [-1,1]){
    rod(fork,[s*.104,-.099,-.035],[s*.111,-.007,.008],.014,nickel);
    const bearing=cyl(fork,s*.110,-.005,.006,.028,.028,.021,graphite);bearing.rotation.z=Math.PI/2;
  }
  const neck=group(post);
  for(const side of [-1,1]){
    rod(neck,[side*.044,0,-.01],[side*.060,.26,-.055],.023,silver);
    rod(neck,[side*.060,.26,-.055],[side*.089,.37,-.015],.019,nickel);
    const pin=cyl(neck,side*.061,.26,-.055,.028,.028,.016,graphite,20);pin.rotation.z=Math.PI/2;
  }
  // The carrier is one thin, faceted solid. The top artwork belongs to its
  // actual face, so no nearly coplanar plates compete for the same pixels.
  const dataCup=group(scene);dataCup.name='Чашка данных';
  dataCup.userData.tooltipAnchor=vec(0,.264,.014);
  const plug=group(dataCup);
  const faceArt=texture(256,1024,(c,w,h)=>{
    c.fillStyle='#698bdb';c.fillRect(0,0,w,h);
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
  const cupEdge=coat(0x4789c4),cupSide=coat(0x385985),cupBack=coat(0x405c96);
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
  const eye=cyl(plug,0,.495,.014,.015,.015,.004,gold,8);eye.rotation.x=Math.PI/2;
  const eyehole=cyl(plug,0,.495,.017,.010,.010,.003,rubber,12);eyehole.rotation.x=Math.PI/2;
  const cord=new T.CatmullRomCurve3([vec(0,.496,.019),vec(.003,.533,.020),vec(.047,.566,.010),
    vec(.089,.529,-.004),vec(.112,.438,-.009),vec(.088,.392,-.009),vec(.052,.421,.002),vec(.005,.495,.020)]);
  mesh(plug,new T.TubeGeometry(cord,42,.0025,6,false),rubber);
  const cap=group(chassis,1.37,.018,.255);
  cap.rotation.set(-Math.PI/2,-.94,0,'YXZ');
  sleeve(cap,[[0,.034,.010],[.011,.042,.013],[.082,.052,.017],[.105,.051,.017]],
    [graphite,nickel,rubber,graphite]);
  for(const side of [-1,1])box(cap,side*.037,.060,.016,.003,.026,.002,lime);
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
  const beamGeo=new T.BufferGeometry();
  beamGeo.setAttribute('position',new T.Float32BufferAttribute([0,-.25,.032,-.42,-.04,0,.42,-.04,0],3));
  mesh(holo,beamGeo,rayMat).userData.passthrough=true;
  const home=vec(-3.825,1.045,.605),rise=vec(-3.86,1.69,.68),approach=vec(-4.65+dockX,1.03+dockTop+.102,dockZ);
  const homeRotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-1.24,0,'YXZ'));
  const insertedRotation=new T.Quaternion();
  let last=-1,signal=0;
  const ease=(value,start,end)=>{
    const f=Math.max(0,Math.min(1,(value-start)/(end-start)));return f*f*(3-2*f);
  };
  function setProgress(value){
    const p=Math.max(0,Math.min(1,value));if(p===last)return;last=p;
    const lift=ease(p,0,.16),across=ease(p,.16,.34),insert=ease(p,.34,.46);
    dataCup.position.copy(home).lerp(rise,lift).lerp(approach,across);dataCup.position.y-=insert*.121;
    dataCup.quaternion.copy(homeRotation).slerp(insertedRotation,lift);
    const extension=ease(p,.46,.69),unfold=ease(p,.69,.89),reveal=ease(p,.64,.89);
    const travel=.033+.298*extension;ram.scale.y=travel;ram.position.y=travel/2;collar.position.y=travel;
    halves.forEach((half,i)=>{
      const side=i?1:-1;half.rotation.z=-side*.25*unfold;
      half.position.x=side*(.078+.088*unfold);half.position.y=.005+.04*unfold;
    });
    const neckHeight=.053+.364*reveal;neck.scale.y=neckHeight/.37;
    optic.position.y=.48+.283*extension;
    optic.visible=p>.47;holo.visible=p>.84;
    signal=ease(p,.84,1);
    holo.scale.set(.80+.20*signal,.045+.955*signal,1);update(0,false);
  }
  function update(time,effects=true){
    if(!holo.visible)return;
    const wave=effects?.98+.02*Math.sin(time*3.1):1;
    holo.position.x=cx+(effects?.007*Math.sin(time*1.4):0);
    holo.position.y=1.101+(effects?.012*Math.sin(time*1.65):0);
    uniforms.level.value=signal*wave;uniforms.clock.value=time;uniforms.on.value=Number(effects);
    rayMat.opacity=.046*signal*wave;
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
      const all=items.map(item=>{
        const g=item.geometry.index?item.geometry.toNonIndexed():item.geometry.clone();
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld));return g;
      });
      const result=new T.BufferGeometry();
      for(const [attr,size] of [['position',3],['normal',3],['uv',2]]){
        const count=all.reduce((n,g)=>n+g.attributes.position.count,0);
        const buf=new Float32Array(count*size);let k=0;
        for(const g of all){if(g.attributes[attr])buf.set(g.attributes[attr].array,k);k+=g.attributes.position.count*size;}
        result.setAttribute(attr,new T.BufferAttribute(buf,size));
      }
      mesh(parts,result,material);
      for(const o of items){o.removeFromParent();o.geometry.dispose();}for(const g of all)g.dispose();
    }
  }
  for(const part of [chassis,plug,...halves,optic,...Object.values(keys),...Object.values(antennas)])batch(part);
  setProgress(0);setScreenPower(false);
  return {objects:{evo,dataCup,...controls},hologram:label,setProgress,setScreenPower,setScreenHover,update,setAntenna,setKey};
};

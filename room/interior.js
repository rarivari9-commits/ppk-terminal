// One stamp for the spun guard and its matching photograph in the lighter room.
// The hub sits closer to the lens than the lip in the baked perspective.
window.paintHeaterTrim = function paintHeaterTrim(c,hubOffset=0){
  const tau=Math.PI*2;
  c.save();c.translate(300,300);
  function arc(radius,weight,color,start=0,end=tau) {
    c.beginPath();c.arc(0,0,radius,start,end);c.lineWidth=weight;c.strokeStyle=color;c.stroke();
  }
  const steel=c.createLinearGradient(-90,-275,155,255);
  for(const [at,col] of [[0,'#705341'],[.23,'#432f26'],[.49,'#211b19'],[.8,'#38241d'],[1,'#130f0e']])steel.addColorStop(at,col);
  arc(268,22,steel);arc(257,2,'#9b5b34');arc(279,2,'#19110c');
  for(let i=0;i<54;i++){
    const a=3.18+i*.69;
    arc(259+(i*7%19),1,i%3?'#ffc98518':'#180e0c49',a,a+.05+i%7*.06);
  }
  arc(277,1.7,'#c59b6d84',3.65,4.87);arc(259,1.8,'#54261090',.4,2.4);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    // Faded chevrons, interrupted at the two riveted bands.
    for(const angle of [-.54,.56]){
      c.save();c.rotate(angle);
      for(let j=0;j<7;j++){
        c.rotate(.05);c.beginPath();c.moveTo(260,-5);c.lineTo(276,1);
        c.lineTo(276,9);c.lineTo(260,3);c.closePath();
        c.fillStyle=j===0||j===6?'#9c4220':'#b9783b';c.fill();
      }
      c.restore();
    }
    for(const a of [-.73,.14,1.1]){
      c.save();c.rotate(a);c.translate(268,0);
      arc(4,7,'#120c09');arc(3,5,'#86644b');arc(5,2,'#ce9963',3,5.4);
      c.fillStyle='#231811';c.fillRect(-4,-1,8,2);c.restore();
    }
    c.restore();
  }
  c.translate(hubOffset,0);
  c.beginPath();c.arc(0,0,45,0,tau);c.fillStyle='#251814';c.fill();
  arc(44,4,'#0e0907');arc(42,3,'#b16d38');arc(41,2,'#efb77c',3,5.4);
  arc(35,1.4,'#8e5c37');
  c.strokeStyle='#ff993c';c.lineWidth=3.4;c.lineCap='round';
  for(const x of [-10,0,10]){
    c.beginPath();c.moveTo(x,-9);c.bezierCurveTo(x+7,-15,x-6,-17,x,-24);c.stroke();
  }
  c.textAlign='center';c.font='bold 21px monospace';c.fillStyle='#ffcd89';c.fillText('ТП-6',0,13);
  c.fillStyle='#a25727';c.fillRect(-14,21,28,2);
  c.restore();
};

// Reclaimed pine flooring and a salvaged fan heater in the right-hand bay.
window.makeRoomInterior = function makeRoomInterior(T, scene, h) {
  const {fixed,box,ball,rod,tube,cylinder,mesh,material,flat,canvas,contact} = h;
  let seed=92471;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const tau=Math.PI*2;
  const rootFloor=-.27;

  // Distinct plank ends, long grain and irregular knots are drawn to one repeating map.
  // Seams and bevels occupy the same texels in the colour and relief channels.
  const floorWidth=1536, floorHeight=1024, rows=18;
  const grain=canvas(floorWidth,floorHeight,(ctx,w,ht)=>{
    ctx.fillStyle='#352d26';ctx.fillRect(0,0,w,ht);
    const bh=ht/rows;
    for(let row=0;row<rows;row++){
      const y=row*bh, phase=Math.floor(random()*400);
      for(let n=-1;n<4;n++){
        const x=(n*512+phase),bw=511.4;
        const v=Math.floor(random()*15);
        ctx.save();ctx.beginPath();ctx.rect(x,y+1,bw,bh-1.5);ctx.clip();
        const body=ctx.createLinearGradient(0,y,0,y+bh);
        body.addColorStop(0,'rgb('+(127+v)+','+(95+v)+','+(68+v)+')');
        body.addColorStop(.18,'rgb('+(142+v)+','+(108+v)+','+(77+v)+')');
        body.addColorStop(.84,'rgb('+(134+v)+','+(98+v)+','+(68+v)+')');
        body.addColorStop(1,'rgb('+(119+v)+','+(85+v)+','+(60+v)+')');
        ctx.fillStyle=body;ctx.fillRect(x,y,bw,bh);
        const knotX=x+50+random()*390,knotY=y+bh*(.20+random()*.6),knotRad=4+random()*4;
        const knotPower=random()>.45?1:.26;
        const drift=random()*tau, broad=4+random()*3;
        for(let l=-9;l<bh+9;l+=.92){
          ctx.beginPath();
          const level=y+l,side=level<knotY?-1:1;
          for(let k=0;k<=bw+8;k+=7){
            const xx=x+k,dx=(xx-knotX)/48,dy=(level-knotY)/12;
            const curl=side*knotRad*Math.exp(-dx*dx*.63-dy*dy*.21)*knotPower;
            const yy=level+curl+Math.sin(drift+k*.009+l*.018)*broad+Math.sin(k*.017+drift+l*.035)*1.7;
            if(k)ctx.lineTo(xx,yy);else ctx.moveTo(xx,yy);
          }
          ctx.strokeStyle=l%4<1?'rgba(72,40,20,.24)':random()>.55?'rgba(78,44,28,.12)':'rgba(230,192,138,.14)';
          ctx.lineWidth=.58+random()*.6;ctx.stroke();
        }
        if(knotPower===1){
          for(let ring=3;ring>=1;ring--){
            ctx.beginPath();ctx.ellipse(knotX,knotY,knotRad*ring*1.28,knotRad*ring*.28,-.05*ring,0,tau);
            ctx.strokeStyle='rgba(79,48,31,.33)';ctx.lineWidth=1.12;ctx.stroke();
          }
          ctx.fillStyle='#73543b';ctx.beginPath();ctx.ellipse(knotX,knotY,knotRad*1.24,knotRad*.26,-.08,0,tau);ctx.fill();
        }
        // Small pressed nail heads occur only at the ends of a board.
        for(const nx of [x+6,x+bw-6])for(const yy of [y+8,y+bh-8]){
          ctx.fillStyle='rgba(63,53,43,.80)';ctx.beginPath();ctx.ellipse(nx,yy,1.1,.89,-.08,0,tau);ctx.fill();
        }
        ctx.strokeStyle='rgba(233,200,145,.36)';ctx.lineWidth=1;ctx.beginPath();
        ctx.moveTo(x+.7,y+bh-.8);ctx.lineTo(x+.7,y+1.4);ctx.lineTo(x+bw,y+1.4);ctx.stroke();
        ctx.restore();
      }
    }
    const pix=ctx.getImageData(0,0,w,ht),d=pix.data;
    for(let k=0;k<d.length;k+=4){const v=(random()-.5)*6;d[k]+=v;d[k+1]+=v;d[k+2]+=v;}
    ctx.putImageData(pix,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const floorLeft=-6.54, floorRight=5.87, floorSpan=floorRight-floorLeft;
  // Keep the original plank scale and seam positions across the enlarged floor.
  grain.repeat.set(1.65*floorSpan/10.5,2.45);grain.offset.x=1.65-grain.repeat.x;grain.anisotropy=4;
  const floor=mesh(new T.PlaneGeometry(floorSpan,9.2),material(0xe8dcc7,{map:grain,bumpMap:grain,bumpScale:.0022,roughness:.70}),(floorRight+floorLeft)/2,rootFloor,1.7);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const plinth=material(0x514334,{roughness:.82});
  box(-.31,-.195,-1.697,12.00,.15,.07,plinth);
  box(5.52,-.195,1.70,.06,.15,7.30,plinth);
  box(-6.26,-.195,1.70,.055,.15,7.30,plinth);

  // A compact woven runner warms the bare approach to the desk.
  const rugMap=canvas(720,288,(ctx,w,ht)=>{
    ctx.fillStyle='#795241';ctx.fillRect(0,0,w,ht);
    for(const [offset,size,color] of [[3,9,'#564b40'],[13,3,'#ba9d73'],[20,15,'#635d4c'],[39,2,'#be9a71']]){
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.strokeRect(offset,offset,w-offset*2,ht-offset*2);
    }
    function diamond(x,y,rx,ry,col){
      ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x-rx,y);ctx.lineTo(x,y-ry);ctx.lineTo(x+rx,y);ctx.lineTo(x,y+ry);ctx.closePath();ctx.fill();
    }
    for(let j=0;j<3;j++)for(let i=0;i<9;i++){
      const x=68+i*73+(j%2?8:0),y=76+j*66;
      diamond(x,y,25,14,'#64594a');diamond(x,y,16,8,'#a38463');diamond(x,y,8,4,'#705545');
    }
    for(let y=0;y<ht;y+=2){
      ctx.fillStyle=y%4?'rgba(36,28,22,.19)':'rgba(223,205,165,.23)';ctx.fillRect(0,y,w,1);
    }
    for(let x=0;x<w;x+=3){ctx.fillStyle='rgba(193,177,140,.14)';ctx.fillRect(x,0,1,ht);}
    for(let i=0;i<2600;i++){
      const x=random()*w,y=random()*ht;ctx.fillStyle=random()<.45?'rgba(212,192,145,.21)':'rgba(61,50,39,.20)';
      ctx.fillRect(x,y,1+random()*4,.75);
    }
  });
  const rug=mesh(new T.PlaneGeometry(2.75,1.05),material(0xd7c5ac,{map:rugMap,bumpMap:rugMap,bumpScale:.001,roughness:1}),-.47,rootFloor+.006,1.54);
  rug.rotation.x=-Math.PI/2;rug.rotation.z=-.039;rug.castShadow=false;

  // A cradle-mounted workshop blower. Local +Z is the open end of the drum.
  const heater=new T.Group();
  heater.position.set(4.40,rootFloor,-.64);
  heater.rotation.y=-.80;
  fixed.add(heater);
  const drum=new T.Group();
  drum.position.set(0,.88,.005);
  drum.rotation.x=-.14;
  heater.add(drum);
  const enamelMap=canvas(256,256,(ctx,w,ht)=>{
    ctx.fillStyle='#f0e8dd';ctx.fillRect(0,0,w,ht);
    const data=ctx.getImageData(0,0,w,ht),a=data.data;
    for(let k=0;k<a.length;k+=4){const n=(random()-.5)*11;a[k]+=n;a[k+1]+=n;a[k+2]+=n;}
    ctx.putImageData(data,0,0);
    for(let j=0;j<105;j++){
      const x=random()*w,y=random()*ht;
      ctx.strokeStyle='rgba(57,34,25,.19)';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1+random()*5,y+random()*1.8);ctx.stroke();
    }
  });
  const enamel=material(0xaf4a35,{map:enamelMap,roughness:.42,metalness:.29,emissive:0x9a2c17,emissiveIntensity:.038});
  const lip=material(0x62574b,{map:enamelMap,roughness:.52,metalness:.48});
  const iron=material(0x45413a,{roughness:.6,metalness:.43});
  const black=material(0x322f2b,{roughness:.7,metalness:.24});
  const nickel=material(0x9e9381,{roughness:.46,metalness:.48});
  const rubber=material(0x282725,{roughness:.91});
  const brass=material(0xba9c69,{roughness:.52,metalness:.48});
  function spun(profile,mat) {
    const geo=new T.LatheGeometry(profile.map(([radius,z])=>new T.Vector2(radius,z)),64);
    const m=mesh(geo,mat,0,0,0,drum);
    m.rotation.x=Math.PI/2;
    return m;
  }
  function ring(radius,wire,z,mat){
    return mesh(new T.TorusGeometry(radius,wire,5,48),mat,0,0,z,drum);
  }
  function axial(radius,depth,z,mat){
    const m=cylinder(0,0,z,radius,radius,depth,mat,48,drum);m.rotation.x=Math.PI/2;return m;
  }
  // Folded edges catch the ceiling light and leave a real recess behind the grille.
  spun([[.50,-.55],[.56,-.53],[.612,-.44],[.64,-.30],[.646,.23],[.635,.335],[.603,.37]],enamel);
  spun([[.30,-.55],[.50,-.56],[.547,-.53],[.574,-.493]],iron);
  axial(.49,.030,-.55,black);
  ring(.609,.012,-.427,lip);ring(.642,.011,-.30,enamel);
  // Crimped vertical cooling slots on both flanks of the painted jacket.
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const a=s*(1.02+.052*i);
      const slot=box(.647*Math.sin(a),.647*Math.cos(a),-.04,.019,.009,.29,black,drum);
      slot.rotation.z=-a;
      const edge=box(.652*Math.sin(a),.652*Math.cos(a),-.04,.023,.009,.29,enamel,drum);
      edge.rotation.z=-a+.46;
    }
  }
  spun([[.63,.21],[.664,.244],[.678,.306],[.675,.401],[.657,.448],[.605,.461],[.583,.44]],iron);
  spun([[.583,.44],[.562,.408],[.524,.245],[.477,.113]],lip).material.side=T.DoubleSide;
  ring(.653,.010,.438,nickel);
  ring(.584,.016,.43,black);
  // Coarse ventilation slots at the tail, twin trunnions and rubber-jacketed skids.
  for(let j=0;j<26;j++){
    const a=j*tau/26;
    const louvre=box(.613*Math.cos(a),.613*Math.sin(a),-.366,.012,.036,.089,black,drum);
    louvre.rotation.z=a;
  }
  for(const s of [-1,1]){
    const x=s*.656;
    tube([[x*.91,.88,0],[x,.62,.01],[x,.285,.14],[x,.123,.39],[x,.068,.44],[x,.053,.30],[x,.052,-.38],[x*.98,.069,-.51],[x*.95,.13,-.52]],.028,iron,heater);
    for(const z of [-.34,.26])box(x,.031,z,.086,.060,.19,rubber,heater);
    const axle=cylinder(s*.644,.88,0,.099,.099,.073,black,32,heater);axle.rotation.z=Math.PI/2;
    const cap=cylinder(s*.69,.88,0,.068,.068,.026,lip,24,heater);cap.rotation.z=Math.PI/2;
    const screw=cylinder(s*.712,.88,0,.026,.026,.019,brass,6,heater);screw.rotation.z=Math.PI/2;
  }
  rod([-.611,.134,-.522],[.611,.134,-.522],.027,iron,heater);
  // Carry handle is bolted to the upper saddle, with two knurled dials at the back.
  box(0,.628,-.14,.40,.095,.47,black,drum);
  for(const s of [-1,1])ball(s*.16,.679,-.31,.015,.009,.015,nickel,drum);
  tube([[-.154,.675,.042],[-.154,.75,.042],[-.115,.793,.041],[.115,.793,.041],[.154,.75,.042],[.154,.675,.042]],.021,iron,drum);
  rod([-.096,.794,.041],[.096,.794,.041],.029,rubber,drum);
  // Raised pilot light in its own metal bezel, lit from behind.
  cylinder(0,.683,-.114,.024,.024,.019,brass,12,drum);
  for(const x of [-.092,.092]){
    cylinder(x,.678,-.263,.072,.072,.010,lip,24,drum);
    for(let i=-3;i<=3;i++){
      const angle=i*.68,len=i===0?.025:.015;
      const tick=box(x+.079*Math.sin(angle),.677,-.263+.079*Math.cos(angle),.006,.005,len,brass,drum);
      tick.rotation.y=angle;
    }
    cylinder(x,.702,-.263,.045,.059,.070,rubber,20,drum);
    const angle=x<0?-1.35:.65;
    box(x+.025*Math.sin(angle),.739,-.263+.025*Math.cos(angle),.011,.005,.033,nickel,drum).rotation.y=angle;
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      box(x+.052*Math.sin(a),.701,-.263+.052*Math.cos(a),.009,.063,.008,black,drum).rotation.set(-.19,a,0,'YXZ');
    }
  }
  // The curved reflector carries a dim image of the hot filaments on its pressed metal.
  const reflectorMap=canvas(384,384,(ctx,w,ht)=>{
    const c=w/2;
    const g=ctx.createRadialGradient(c,c,0,c,c,c);
    for(const [v,col] of [[0,'#261812'],[.25,'#44241a'],[.42,'#71341b'],[.49,'#a34921'],[.59,'#6d2d16'],[.70,'#a4481d'],[.77,'#ae5122'],[.90,'#58301d'],[1,'#301d18']])g.addColorStop(v,col);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,ht);
    for(let j=0;j<44;j++){
      const a=j*tau/44,b=a+tau/90;
      ctx.beginPath();ctx.moveTo(c,c);ctx.arc(c,c,c,a,b);ctx.closePath();ctx.fillStyle=j%3?'rgba(221,146,70,.06)':'rgba(10,6,4,.11)';ctx.fill();
    }
    for(let j=0;j<24;j++){
      const r=c*(.43+.53*random());
      ctx.strokeStyle='rgba(225,149,89,.15)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(c,c,r,random()*3,3.5+random()*3);ctx.stroke();
    }
  });
  const reflector=mesh(new T.CircleGeometry(.53,64),flat(0xf2cab0,{map:reflectorMap,toneMapped:false}),0,0,.133,drum);
  reflector.geometry.attributes.position.setZ(0,-.07);reflector.castShadow=false;
  // Two resistance windings are held in front of the fan on radial ceramic saddles.
  const quartz=material(0xc0a287,{roughness:.82,emissive:0x642b0f,emissiveIntensity:.25});
  for(let k=0;k<4;k++){
    const a=.25+k*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);
    rod([.125*ca,.125*sa,.215],[.479*ca,.479*sa,.215],.020,quartz,drum);
    for(const r of [.256,.399])ball(r*ca,r*sa,.22,.033,.033,.019,quartz,drum);
  }
  const hotMap=canvas(384,8,(ctx,w,ht)=>{
    const g=ctx.createLinearGradient(0,0,w,0);
    for(const [at,c] of [[0,'#a44420'],[.06,'#ff8e45'],[.23,'#ffd098'],[.39,'#ff9b46'],[.48,'#f77a2b'],[.60,'#ffc277'],[.79,'#ffd99d'],[.94,'#ff9a45'],[1,'#a9481f']])g.addColorStop(at,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,ht);
  });
  const filament=flat(0xffffff,{map:hotMap,toneMapped:false});
  // The pilot glass can share both the warm gradient and the winding draw.
  ball(0,.694,-.114,.017,.011,.017,filament,drum).castShadow=false;
  // A soft glow at the winding plane replaces a second set of helical meshes.
  const glowMap=canvas(192,192,(c,w)=>{
    const g=c.createRadialGradient(96,96,0,96,96,96);
    for(const [r,a] of [[0,0],[.30,0],[.46,1],[.6,.15],[.74,1],[.93,0],[1,0]])
      g.addColorStop(r,'rgba(255,106,38,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,w,w);
  });
  const corona=flat(0xffffff,{map:glowMap,toneMapped:false,transparent:true,opacity:.096,depthWrite:false,blending:T.AdditiveBlending});
  mesh(new T.CircleGeometry(.55,48),corona,0,0,.298,drum).castShadow=false;
  for(const [radius,turns,phase] of [[.254,28,1.08],[.403,41,1.77]]){
    const points=[];
    for(let i=0;i<=turns*10;i++){
      const t=i/(turns*10),a=phase+t*(tau-.075),twist=tau*turns*t;
      const loop=.029*Math.min(1,.28+12*Math.min(t,1-t));
      const r=radius+loop*Math.cos(twist);
      points.push(new T.Vector3(r*Math.cos(a),r*Math.sin(a),.254+loop*Math.sin(twist)));
    }
    const curve=new T.CatmullRomCurve3(points);
    curve.arcLengthDivisions=turns*16;
    mesh(new T.TubeGeometry(curve,turns*10,.008,4,false),filament,0,0,0,drum).castShadow=false;
  }
  // A slightly domed steel wire guard sits far enough forward to show the depth of the intake.
  for(let j=0;j<23;j++){
    const a=j*tau/23,ca=Math.cos(a),sa=Math.sin(a);
    const spoke=new T.CatmullRomCurve3([[.08,.474],[.245,.474],[.441,.465],[.575,.427]].map(([r,z])=>new T.Vector3(r*ca,r*sa,z)));
    mesh(new T.TubeGeometry(spoke,5,.0056,4),iron,0,0,0,drum);
  }
  ring(.565,.009,.433,lip);ring(.445,.0049,.464,iron);ring(.215,.005,.475,iron);ring(.085,.012,.478,lip);
  axial(.106,.028,.483,iron);
  const stamp=canvas(600,600,c=>window.paintHeaterTrim(c));
  const decal=flat(0xffffff,{map:stamp,toneMapped:false,alphaTest:.47});
  for(const [g,z] of [[new T.CircleGeometry(.111,36),.498],[new T.RingGeometry(.59,.66,64),.463]]){
    const {position,uv}=g.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/1.4,.5+position.getY(i)/1.4);
    const trim=mesh(g,decal,0,0,z,drum);trim.castShadow=trim.receiveShadow=false;
  }
  for(const a of [.62,2.56,3.80,5.68]){
    const r=.616;ball(r*Math.cos(a),r*Math.sin(a),.456,.012,.012,.006,nickel,drum);
  }
  // The cable exits through a grommet on the rear shoulder and runs into the wall socket.
  const cable=material(0x352e27,{roughness:.77});
  const grommet=new T.Vector3(.530,-.223,-.474);
  ball(grommet.x,grommet.y,grommet.z,.035,.033,.041,rubber,drum);
  const exit=drum.localToWorld(grommet.clone()),tail=drum.localToWorld(grommet.clone().add(new T.Vector3(.023,-.019,-.092)));
  tube([exit.toArray(),tail.toArray(),[5.13,-.061,-.98],[5.15,-.238,-1.14],[5.10,-.24,-1.37],[5.06,-.18,-1.48],[5.06,.11,-1.63],[5.07,.318,-1.69]],.015,cable);
  box(5.07,.35,-1.684,.177,.181,.07,lip);
  box(5.07,.35,-1.631,.087,.083,.074,rubber);
  contact(4.40,rootFloor+.002,-.62,1.73,1.34);
  const warmth=new T.PointLight(0xff7935,3.45,3.65,2);
  warmth.position.copy(drum.localToWorld(new T.Vector3(0,-.16,.52)));scene.add(warmth);
  // This group also supplies the tightly cropped moving detail atlas in low-graphics mode.
  const clothGroup=new T.Group();clothGroup.name='Heater outlet cloth';
  clothGroup.position.copy(heater.position);clothGroup.rotation.copy(heater.rotation);scene.add(clothGroup);
  const movingDrum=new T.Group();
  movingDrum.position.copy(drum.position);movingDrum.rotation.copy(drum.rotation);clothGroup.add(movingDrum);
  // Five curved, pitched vanes share a single indexed rotor. Leave clearance
  // between the reflector and the ceramic bars even at the tips.
  const profile=[[.052,-.30,.72],[.145,-.31,.72],[.305,-.18,.75],[.43,.04,.62],[.46,.13,.43]];
  const blade=new T.BufferGeometry(),vertices=[],triangles=[];
  for(let i=0;i<5;i++){
    for(let j=0;j<profile.length;j++){
      const [radius,start,span]=profile[j];
      for(let k=0;k<=4;k++){
        const s=k/4,a=tau*i/5+start+span*s,n=vertices.length/3;
        vertices.push(radius*Math.cos(a),radius*Math.sin(a),.16+.027*s+.008*s*(1-s));
        if(j&&k)triangles.push(n-6,n-1,n,n-6,n,n-5);
      }
    }
  }
  blade.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  blade.setIndex(triangles);blade.computeVertexNormals();
  const fan=mesh(blade,material(0x57392c,{side:T.DoubleSide,roughness:.6,emissive:0x843d18,emissiveIntensity:.49}),0,0,0,movingDrum);
  fan.castShadow=fan.receiveShadow=false;
  const weave=canvas(48,128,(ctx,w,ht)=>{
    ctx.fillStyle='#ddd6c9';ctx.fillRect(0,0,w,ht);
    ctx.fillStyle='#bfb8a7';for(let x=0;x<w;x+=5)ctx.fillRect(x,0,1,ht);
    ctx.fillStyle='#f7eacb';for(let y=0;y<ht;y+=5)ctx.fillRect(0,y,w,1);
    ctx.fillStyle='#988e78';ctx.fillRect(4,0,2,ht);ctx.fillRect(w-6,0,2,ht);
  });
  const fabrics=[material(0xbca884,{side:T.DoubleSide,roughness:1,map:weave}),material(0xd2bfa2,{side:T.DoubleSide,roughness:1,map:weave})];
  const ribbons=[];
  for(let j=0;j<2;j++){
    const dir=j?1:-1,angle=(j?3:8)*tau/23,x=.552*Math.cos(angle),y=.552*Math.sin(angle);
    // Knot and small frayed tails keep the tied end fixed to its grille bar.
    ball(x,y,.44,.027,.017,.019,fabrics[j],drum);
    rod([x-.021,y+.009,.439],[x+.02,y-.012,.45],.008,fabrics[j],drum);
    const count=18,verts=new Float32Array((count+1)*3*3),indices=[];
    for(let s=0;s<count;s++){for(let c=0;c<2;c++){const a=s*3+c,b=a+3;indices.push(a,b,b+1,a,b+1,a+1);}}
    const uv=[];
    for(let s=0;s<=count;s++)for(let c=0;c<3;c++)uv.push(c/2,s/count);
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
    const strip=new T.Mesh(geo,fabrics[j]);strip.name='Heater ribbon '+j;strip.receiveShadow=true;strip.castShadow=false;strip.frustumCulled=false;movingDrum.add(strip);
    ribbons.push({geo,count,x,y,dir,phase:j*2.62,length:j?.43:.34});
  }
  function flutter(time){
    for(const {geo,count,x,y,dir,phase,length} of ribbons){
      const p=geo.attributes.position;
      for(let s=0;s<=count;s++){
        const q=s/count,amp=q*q,phaseA=q*8.4-time*12.4+phase,phaseB=q*12.6-time*18+phase*.8;
        const cx=x+dir*(.21*q+.039*amp*Math.sin(phaseA));
        const cy=y+.30*q-.052*amp+.096*amp*Math.sin(phaseA)+.035*amp*Math.sin(phaseB);
        const cz=.444+length*q+.022*amp*Math.cos(phaseA);
        const twist=.38*Math.sin(q*7-time*9.8+phase)*q+.55*q;
        for(let c=0;c<3;c++){
          const cross=c-1,half=(.015+.025*Math.sin(q*1.98))*(1-.13*amp);
          const fork=s===count&&c===1?-.030:0;
          p.setXYZ(s*3+c,cx+cross*half*Math.cos(twist),cy+cross*half*Math.sin(twist)+.006*(1-cross*cross)*q,cz+fork);
        }
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    }
  }
  flutter(.55);
  let last=-100;
  const activeArea=new T.Sphere(drum.localToWorld(new T.Vector3(0,.22,.46)),.98);
  const view=new T.Frustum(),projection=new T.Matrix4();
  // The storm uses the same frustum, after this update, to skip its own draw.
  return {view,update(time,effects=true,camera=null){
    if(camera){
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      clothGroup.visible=view.setFromProjectionMatrix(projection).intersectsSphere(activeArea);
      if(!clothGroup.visible)return;
    }
    const v=effects===false?.55:time;
    if(v===last||(effects!==false&&Math.abs(v-last)<.032))return;
    last=v;
    fan.rotation.z=v*10.4+.12*Math.sin(v*.9);
    corona.opacity=.096+.012*Math.sin(v*1.8)+.006*Math.sin(v*3.4);
    flutter(v);
  }};
};

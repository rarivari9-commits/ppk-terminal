// EVO-5 optical assembly. Dimensions below are mm, +Y up, +Z towards the operator.
// Only the rigid bodies move. Paint, seams and fasteners are part of their meshes.
window.makeEvoGimbal = function makeEvoGimbal(T,{evo,cx=.342,cz=-.078}) {
  const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos,mm=.001;
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const blue=0x189fdb,edge=0x50c1ef,navy=0x24587e,ink=0x121d28,graphite=0x34404b,
    enamel=0xe6e5d8,alloy=0xadb9bb,steel=0x697b87,brass=0xe5b653,orange=0xff6435;
  function group(parent,name){
    const g=new T.Group();g.name=name;parent.add(g);return g;
  }
  const root=group(evo,'EVO-5 • gimbal');
  root.position.set(cx,0,cz);
  const parkedYaw=-.24;
  root.rotation.y=parkedYaw;
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.43});
  const lacquer=finish.clone();lacquer.roughness=.40;
  const ceramic=finish.clone();ceramic.roughness=.48;
  const phosphor=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  // Combine indexed and unindexed primitives without a separate material per colour.
  function body(parent,name,material=finish){
    const g=group(parent,name),v=[],n=[],c=[],indices=[];
    const tint=new T.Color();
    function add(geo,color,x=0,y=0,z=0){
      const offset=v.length/3,attr=geo.attributes,idx=geo.index;
      tint.setHex(color);
      for(let i=0;i<attr.position.count;i++){
        v.push((attr.position.getX(i)+x)*mm,(attr.position.getY(i)+y)*mm,(attr.position.getZ(i)+z)*mm);
        n.push(attr.normal.getX(i),attr.normal.getY(i),attr.normal.getZ(i));
        c.push(tint.r,tint.g,tint.b);
      }
      for(let i=0;i<(idx?idx.count:attr.position.count);i++)indices.push(offset+(idx?idx.getX(i):i));
      geo.dispose();
    }
    function done(){
      const geo=new T.BufferGeometry();
      geo.setIndex(indices);
      for(const [key,data] of [['position',v],['normal',n],['color',c]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
      const m=new T.Mesh(geo,material);
      m.castShadow=m.receiveShadow=material!==phosphor;
      g.add(m);return g;
    }
    return {add,done};
  }
  const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
  const cyl=(r,h,seg=16)=>new T.CylinderGeometry(r,r,h,seg);
  const lathe=(profile,segments=40,start=0,length=tau)=>
    new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments,start,length);
  function plate(xy,thickness,bevel=2){
    const path=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)));
    return new T.ExtrudeGeometry(path,{depth:thickness-2*bevel,bevelEnabled:bevel>0,
      bevelSize:bevel,bevelThickness:bevel,bevelSegments:1}).translate(0,0,bevel-thickness/2);
  }
  function radial(a,r,y,geo){
    return geo.translate(0,y,r).rotateY(a);
  }
  function fastener(add,x,y,z,r){
    add(cyl(r,3,10).rotateX(pi/2),steel,x,y,z);
    add(cyl(.55*r,1.3,6).rotateX(pi/2),ink,x,y,z+1.6);
  }

  // The barrel fits through the deck. Its dark lining and fixed stops stay behind
  // as the blue turntable, centred on the same axis, rises out of it.
  function socket(){
    const {add,done}=body(root,'Well');
    add(lathe([[310,65],[310,321],[303,321],[303,65],[0,65]],64),graphite);
    add(lathe([[302,316],[319,320],[320,329],[315,333],[303,333],[298,328],[298,318]],64),steel);
    add(lathe([[336,326],[336,329],[321,330],[321,326]],64),brass);
    for(let i=0;i<40;i++)add(radial(tau*i/40,302,299,box(10,33,5)),ink);
    return done();
  }
  function turntable(){
    const {add,done}=body(root,'Elevator');
    add(cyl(291,18,56),navy,0,-9,0);
    add(lathe([[287,-10],[287,4],[282,8],[255,8],[248,3],[248,0]],56),alloy);
    add(lathe([[249,0],[249,2],[244,2],[244,0]],56),ink);
    add(lathe([[117,0],[117,7],[106,15],[0,15]],36),graphite);
    add(cyl(93,5,36),steel,0,17,0);
    for(let i=0;i<8;i++){
      const a=i*pi/4+.2;
      add(radial(a,270,8,cyl(9,3,10)),graphite);
      add(radial(a,270,10,cyl(5,3,6)),enamel);
    }
    for(const s of [-1,1]) add(cyl(21,27).rotateZ(pi/2),graphite,58*s,25,0);
    return done();
  }
  function crank(){
    const {add,done}=body(root,'Lower hinge');
    add(plate([[-39,0],[39,0],[45,101],[41,118],[-41,118],[-45,101]],27,3),alloy);
    for(const y of [0,118]){
      add(cyl(17,145).rotateZ(pi/2),steel,0,y,0);
      for(const s of [-1,1]){
        add(cyl(13,5).rotateZ(pi/2),enamel,74*s,y,0);
        add(cyl(7,6,6).rotateZ(pi/2),ink,75*s,y,0);
      }
    }
    return done();
  }
  function elbow(){
    const {add,done}=body(root,'Elbow');
    const outline=[[44,0],[40,36],[44,102],[56,145],[48,171],[37,177]];
    add(plate([...outline,...outline.slice().reverse().map(([x,y])=>[-x,y])],31,4),enamel);
    add(cyl(20,105,24).rotateZ(pi/2),alloy);
    add(cyl(23,92,24).rotateZ(pi/2),graphite,0,177,0);
    for(const s of [-1,1]){
      add(cyl(23,13,20).rotateZ(pi/2),enamel,58*s,0,0);
      add(box(3,98,2),steel,33*s,78,15.2);
      fastener(add,37*s,141,16,6);
    }
    add(box(19,5,2),orange,0,28,16);
    return done();
  }
  function yoke(){
    const {add,done}=body(root,'Yoke');
    add(cyl(31,68,24),graphite,0,22,0);
    add(cyl(46,8,24),steel,0,-4,0);
    add(plate([[-155,63],[-139,55],[-51,55],[-35,44],[35,44],[51,55],
      [139,55],[155,63],[155,85],[51,85],[31,93],[-31,93],[-51,85],[-155,85]],50),enamel);
    // The cradle passes under the optical ball and up to both pitch bearings.
    const arc=(r,from,to)=>Array.from({length:13},(_,i)=>{
      const a=from+(to-from)*i/12;
      return [r*sin(a),214-r*cos(a)];
    });
    for(const s of [-1,1]){
      add(plate([...arc(125,0,pi/2),...arc(146,pi/2,0)].map(([x,y])=>[x*s,y]),54,2),enamel);
      add(plate([...arc(134,.47,1.30),...arc(138,1.30,.47)].map(([x,y])=>[x*s,y]),2,0),steel,0,0,27);
      add(cyl(30,23,20).rotateZ(pi/2),alloy,135*s,214,0);
      add(cyl(21,8,20).rotateZ(pi/2),ink,147*s,214,0);
      fastener(add,126*s,164,27,6);
      fastener(add,49*s,71,25,6);
      add(box(64,5,2),steel,110*s,73,25);
    }
    add(plate([[-21,50],[21,50],[15,97],[-15,97]],18,1),graphite,0,0,34);
    fastener(add,0,75,43,9);
    return done();
  }
  // Opposed masses on individually cranked arms. The right hub is lower.
  function governor(){
    const {add,done}=body(root,'Counterweights');
    for(const s of [-1,1]){
      const h=s>0?-4:29;
      add(cyl(36,14,24),alloy,0,h,0);
      add(plate([[29,-4],[65,-4],[103,-11],[121,-11],[121,0],[103,0],[65,5],[29,5]]
        .map(([x,y])=>[x*s,y+h]),14,1),alloy);
      add(new T.SphereGeometry(21,16,10),enamel,121*s,h-2,0);
      add(cyl(7,4,12),steel,121*s,h+17,0);
      add(cyl(4,4,6),ink,121*s,h+18,0);
    }
    return done();
  }
  function slider(s){
    const {add,done}=body(root,'Leaf actuator');
    add(plate([[4,62],[146,62],[168,69],[186,81],[209,105],[243,151],
      [238,180],[220,180],[194,133],[169,101],[146,83],[4,83]]
      .map(([x,y])=>[x*s,y]),39,3),enamel);
    add(plate([[152,78],[175,96],[210,140],[206,141],[171,99],[152,83]]
      .map(([x,y])=>[x*s,y]),2,0),steel,0,0,20);
    add(cyl(24,62,20).rotateX(pi/2),alloy,231*s,165,0);
    fastener(add,231*s,165,32,14);
    fastener(add,177*s,92,20,6);
    return done();
  }
  function objective(){
    const {add,done}=body(root,'Pitch bearing',ceramic);
    // Cut the polar cap away. A stepped metal barrel descends to the luminous glass.
    const ball=[];
    for(let i=0;i<=18;i++){
      const a=pi-(pi-.77)*i/18;
      ball.push([118*sin(a),118*cos(a)]);
    }
    add(lathe(ball),0x445159);
    add(lathe([[83,83],[82,87],[76,90],[47,110],[44,110],[41,106],[40,98]]),alloy);
    add(lathe([[40,99],[40,90],[36,89],[36,81],[32,79],[32,76],[0,76]]),ink);
    add(lathe([[78,90],[76,92],[72,94]]),enamel);
    add(lathe([[44,108],[44,111],[41,111],[40,110],[40,108]]),steel);
    for(let i=0;i<4;i++){
      const a=i*pi/2;
      add(radial(a,61,100,box(2,2,38).rotateX(.597)),graphite);
      add(radial(a,72,95,cyl(5,5,8)),ink);
      add(radial(a,72,97,cyl(3,4,6)),enamel);
    }
    for(const s of [-1,1]){
      add(cyl(35,12,20).rotateZ(pi/2),steel,115*s,0,0);
      add(cyl(28,12,20).rotateZ(pi/2),ink,118*s,0,0);
      for(let i=0;i<3;i++) for(let j=0;j<2;j++)
        add(radial((.79+i*.099)*s,117,0,cyl(3.3,5,7).rotateX(pi/2))
          .rotateX(j*.1-.18),ink);
    }
    const head=done();
    const glass=body(head,'Collimator',phosphor);
    glass.add(lathe([[40.5,102],[40.5,98],[39.5,97],[39.5,96],[40.5,95]]),0x39e8a9);
    glass.add(lathe([[36.5,88],[35.5,86],[35.5,83],[36.5,82]]),0x19a478);
    glass.add(lathe([[32,76],[32,79],[28,81],[22,83],[0,84]]),0x23d8a1);
    glass.add(cyl(19,3,28),0x99ffdf,0,84,0);
    glass.add(cyl(8,3,16),0xeafffb,0,86,0);
    glass.add(new T.SphereGeometry(4,8,5),0xf0ffff,20,84,9);
    glass.done();
    return head;
  }
  function leaf(s){
    const {add,done}=body(root,s<0?'Port petal':'Starboard petal',lacquer);
    const start=s>0?0:pi,top=.44,bottom=2.55;
    function shell(profile,tint){
      add(lathe(profile,28,start,pi),tint);
    }
    function arc(r,from,to){
      return Array.from({length:23},(_,i)=>{
        const a=from+(to-from)*i/22;
        return [r*sin(a),r*cos(a)];
      });
    }
    shell(arc(284,bottom,top),blue);
    shell(arc(270,top,bottom),graphite);
    shell([[157,-238],[284*sin(bottom),284*cos(bottom)]],navy);
    shell([[270*sin(bottom),270*cos(bottom)],[149,-234],[157,-238]],steel);
    // Each half has its own split aperture, cut edge and interior return.
    shell([[284*sin(top),284*cos(top)],[116,260],[110,264],[102,267]],brass);
    shell([[102,267],[96,271],[80,276],[64,277],[58,274],[58,264]],enamel);
    shell([[58,264],[58,254],[270*sin(top),270*cos(top)]],steel);
    for(const f of [-1,1]){
      const rim=[...arc(284,bottom,top),[116,260],[110,264],[102,267],[96,271],[80,276],
        [64,277],[58,274],[58,254],...arc(270,top,bottom),[149,-234],[157,-238]];
      const face=new T.Shape(rim.map(([r,y])=>new T.Vector2(r*f*s,y)));
      add(new T.ShapeGeometry(face).rotateY(-s*pi/2),navy);
      add(lathe(arc(284.3,bottom,top),1,start+(s===f?0:pi-.016),.016),edge);
      add(box(7,6,11).rotateX(f*.27),steel,5*s,272,85*f);
      for(const a of [.55,2.38]){
        const y=275*cos(a),z=275*f*sin(a);
        add(box(7,20,13).rotateX(-f*a),alloy,3*s,y,z);
        add(box(8,12,5).rotateX(-f*a),ink,3*s,y,z);
      }
    }
    // A tall guide in the lining allows the leaves to clear the deck before
    // opening. The pin on the moving white arm rides in this slot.
    add(box(14,183,67),steel,251*s,0,0);
    add(box(7,148,34),ink,242*s,2,0);
    add(box(10,110,66),graphite,262*s,0,0);

    // Rivets, slotted latch and directed registration marks follow the curvature.
    function at(azimuth,polar,geo,r=284){
      return geo.translate(0,r,0).rotateX(polar).rotateY(azimuth*s);
    }
    for(let i=0;i<6;i++)for(let row=0;row<2;row++)
      add(at(.84+i*.129,.54+row*.085,cyl(4.5,3,8)),ink);
    add(at(.30,.70,cyl(17,4,20)),navy);
    add(at(.30,.70,cyl(13,5,20),287),alloy);
    add(at(.30,.60,box(6,4,19)),steel);
    add(at(.30,.61,box(3,5,17)),enamel);
    add(at(.92,1.44,new T.SphereGeometry(12,12,8).scale(1,.72,3.8),280),navy);
    add(at(.92,1.49,cyl(8,12,14),285),alloy);
    add(at(.92,1.49,cyl(5,13,6),285),graphite);
    for(let i=0;i<3;i++){
      const mark=plate([[-6,-8],[0,-8],[10,0],[0,8],[-6,8],[4,0]].map(([x,y])=>[x*s,y]),2,0);
      add(at(.095+i*.057,1.51,mark.rotateX(-pi/2),285),orange);
    }
    return done();
  }

  const well=socket();
  const base=turntable(),lower=crank(),upper=elbow(),hub=yoke(),rotor=governor();
  const sides=[-1,1].map(s=>({s,arm:slider(s),cover:leaf(s)}));
  const head=objective(),lens=group(head,'Projection axis');
  lens.position.y=.112;
  // Soft green scattering at the mouth of the barrel. No extra light, bloom
  // pass or animated canvas. Vertex colours fade to zero at the outer rim.
  const dome=new T.SphereGeometry(.068,22,10,0,tau,0,pi/2).scale(1,.18,1);
  const colors=[];
  for(let i=0;i<dome.attributes.position.count;i++){
    const h=dome.attributes.position.getY(i)/(.068*.18);
    colors.push(.02*h,h*h*h,.59*h*h*h);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const scatter=new T.MeshBasicMaterial({transparent:true,vertexColors:true,blending:T.AdditiveBlending,
    depthWrite:false,toneMapped:false});
  const glow=new T.Mesh(dome,scatter);glow.userData.passthrough=true;lens.add(glow);
  let deployed=0,spin=.56,lastTime=null,tilt=0;
  const eye=vec(0,0,0),inverse=new T.Matrix4();
  let bearing=parkedYaw,pitch=.54;
  rotor.rotation.y=spin;
  function phase(p,from,to){
    const t=Math.max(0,Math.min(1,(p-from)/(to-from)));
    return t*t*t*(10+t*(6*t-15));
  }
  function setProgress(p){
    // Solve the two link lengths at the common elbow. Identical on the way
    // down, including when a user reverses the mechanism in mid-stroke.
    const lift=phase(p,0,.61),extension=phase(p,.18,.81),split=phase(p,.50,.96);
    const deck=88+192*lift,hinge=deck+25,d=139+108*extension;
    const dy=(118*118-177*177+d*d)/(2*d),dz=Math.sqrt(118*118-dy*dy);
    base.position.y=deck*mm;
    lower.position.y=hinge*mm;lower.rotation.x=Math.atan2(dz,dy);
    upper.position.set(0,(hinge+dy)*mm,dz*mm);upper.rotation.x=Math.atan2(-dz,d-dy);
    const pivot=hinge+d;
    hub.position.y=rotor.position.y=pivot*mm;
    base.visible=lower.visible=upper.visible=hub.visible=rotor.visible=p>0;
    for(const {s,arm,cover} of sides){
      arm.visible=p>0;
      arm.position.set(s*split*.153,pivot*mm,0);
      cover.position.set(s*(.001+split*.153),(pivot+95+115*phase(p,.10,.67))*mm,0);
    }
    head.position.y=(pivot+214)*mm;
    tilt=phase(p,.65,1);
    head.rotation.x=pitch*tilt;
    deployed=phase(p,.45,.95);
  }
  function update(time,effects=true,camera,powered){
    // The lens goes dark on the power cut, before the carriage retracts.
    phosphor.color.setScalar(powered?deployed:0);
    glow.visible=powered&&deployed>0;
    scatter.opacity=.66*deployed;
    const delta=lastTime===null?0:Math.min(.1,Math.max(0,time-lastTime));
    if(camera&&deployed>0){
      // Express the eye relative to the spindle, independent of the current
      // lens rotation. The servo damps rapid pointer motion in real seconds.
      evo.updateWorldMatrix(true,false);
      camera.getWorldPosition(eye).applyMatrix4(inverse.copy(evo.matrixWorld).invert()).sub(root.position);
      const gain=effects&&lastTime!==null?-Math.expm1(-delta*12):1;
      const yaw=Math.max(-1.35,Math.min(1.35,Math.atan2(eye.x,eye.z)));
      const elevation=Math.atan2(eye.y-head.position.y,Math.hypot(eye.x,eye.z));
      const inclination=Math.max(.35,Math.min(.86,.85-elevation*.57));
      bearing+=(yaw-bearing)*gain;pitch+=(inclination-pitch)*gain;
      root.rotation.y=parkedYaw+(bearing-parkedYaw)*deployed;
      head.rotation.x=pitch*tilt;
    }else if(camera)root.rotation.y=bearing=parkedYaw;
    // The machined well is bolted to the chassis. Only the carriage turns.
    well.rotation.y=parkedYaw-root.rotation.y;
    if(lastTime!==null && effects && deployed>0){
      spin=(spin+.42*delta*deployed)%tau;
      rotor.rotation.y=spin;
    }
    lastTime=time;
  }
  setProgress(0);
  return {root,lens,setProgress,update};
};

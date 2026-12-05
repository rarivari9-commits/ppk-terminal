// All dimensions are in metres. The bench surface is the common datum for the props.
export function makeEnvironment(T, scene) {
  let seed = 23087;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const tau = Math.PI * 2;
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const smooth = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  const field = new Float32Array(65536);
  for (let k = 0; k < field.length; k++) field[k] = rnd();
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), fx = x-i, fy = y-j;
    const a = (j&255)*256, b = ((j+1)&255)*256, left = i&255, right = (i+1)&255;
    return smooth(smooth(field[a+left], field[a+right],fx),smooth(field[b+left], field[b+right],fx),fy);
  }
  function canvas(w,h,paint) {
    const c = document.createElement('canvas'); c.width=w; c.height=h;
    paint(c.getContext('2d'),w,h);
    const t = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  function pixelTexture(w,h,fn,detail) {
    return canvas(w,h,(ctx)=>{
      const id=ctx.createImageData(w,h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const c=fn(x,y),i=(y*w+x)*4;
        id.data[i]=c[0];id.data[i+1]=c[1];id.data[i+2]=c[2];id.data[i+3]=255;
      }
      ctx.putImageData(id,0,0);
      if(detail)detail(ctx,w,h);
    });
  }
  const material=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.83,...options});
  const flat=(color,options={})=>new T.MeshBasicMaterial({color,...options});
  const plasterMap=pixelTexture(768,512,(x,y)=>{
    const grain=(rnd()-.5)*13, broad=noise(x*.009,y*.018)*26, pock=noise(x*.19,y*.22);
    const weather=Math.max(0,noise(x*.012,y*.003)+noise(x*.09,y*.008)*.45-.86)*55;
    const d=broad+pock*13+grain-weather+(pock>.87?-19:0);
    return [68+d,72+d,68+d];
  },(ctx,w,h)=>{
    for(let i=0;i<160;i++){
      const x=rnd()*w,y=rnd()*h,r=rnd()*1.25;
      ctx.fillStyle='rgba(26,25,17,.30)';ctx.beginPath();ctx.ellipse(x,y,r*1.2,r,0,0,tau);ctx.fill();
    }
    for(let i=0;i<7;i++){
      let x=rnd()*w,y=rnd()*h;ctx.beginPath();ctx.moveTo(x,y);
      for(let k=0;k<5+rnd()*7;k++){x+=(rnd()-.35)*7;y+=3+rnd()*7;ctx.lineTo(x,y);}
      ctx.strokeStyle='rgba(40,33,27,.27)';ctx.lineWidth=.65;ctx.stroke();
    }
  });
  const ironMap=pixelTexture(512,256,(x,y)=>{
    const pits=noise(x*.12,y*.14), chipped=noise(x*.027,y*.027)+pits*.32;
    const d=(rnd()-.5)*11+noise(x*.006,y*.017)*19+pits*9;
    return chipped>1.045?[72+d,47+d*.65,30+d*.46]:[39+d,52+d,50+d];
  });
  const woodMap=pixelTexture(1024,256,(x,y)=>{
    const ripple=noise(x*.003,y*.023)*7+noise(x*.014,y*.052)*1.2;
    const flow=y+ripple+Math.sin(x*.0038+y*.016)*3;
    const s=noise(x*.003,flow*.29), fiber=noise(x*.045,flow*1.8), ring=Math.pow(.5+.5*Math.sin(flow*.67 + s*3.1),6);
    const d=noise(x*.003,flow*.032)*32+s*19+fiber*10-ring*10+(rnd()-.5)*5;
    return [68+d,43+d*.80,26+d*.66];
  },(ctx,w,h)=>{
    for(let i=0;i<950;i++){
      let x=rnd()*w,y=rnd()*h,l=1+rnd()**3*66;
      ctx.strokeStyle=rnd()<.35?'rgba(218,185,126,.18)':'rgba(42,24,16,.28)';ctx.lineWidth=.3+rnd()*.65;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+l*.3,y+.6,x+l*.7,y-.7,x+l,y+(rnd()-.5)*2);ctx.stroke();
    }
    for(let i=0;i<26;i++){
      let x=rnd()*w,y=rnd()*h;ctx.strokeStyle='rgba(216,185,127,.26)';ctx.lineWidth=.6+rnd()*.8;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rnd()*16-5,y+rnd()*14-7);ctx.stroke();
    }
  });
  const woodMaterials=Array.from({length:8},(_,i)=>{
    const tx=woodMap.clone();tx.needsUpdate=true;tx.wrapS=tx.wrapT=T.RepeatWrapping;
    tx.offset.set(rnd(),rnd());tx.repeat.set(.82+rnd()*.3,.24+rnd()*.12);
    const c=new T.Color().setScalar(.78+rnd()*.21);
    return material(c,{map:tx,bumpMap:tx,bumpScale:.0028,roughness:.71});
  });
  const wall=material(0xd7d3c9,{map:plasterMap,bumpMap:plasterMap,bumpScale:.014});
  const painted=material(0xe5e1cc,{map:ironMap,bumpMap:ironMap,bumpScale:.008,metalness:.32});
  const pine=woodMaterials[2], charcoal=material(0x2c302d,{metalness:.4}), black=material(0x171b1b,{roughness:.76});
  const trim=material(0x514838,{roughness:.64,metalness:.56});
  const steel=material(0x77796c,{roughness:.42,metalness:.72});
  const brass=material(0x8e6e3e,{roughness:.44,metalness:.65});
  const rust=material(0x514033,{roughness:.87,metalness:.28});
  const paper=material(0xb6ab83);
  const fixed = new T.Group();scene.add(fixed);
  const unitBox=new T.BoxGeometry(1,1,1), sphereGeo=new T.SphereGeometry(1,15,10);
  const shadows = true;
  function mesh(geo,mat,x,y,z,parent=fixed) {
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadows;m.receiveShadow=true;parent.add(m);return m;
  }
  function box(x,y,z,w,h,d,mat,parent=fixed) {
    const m=mesh(unitBox,mat,x,y,z,parent);m.scale.set(w,h,d);return m;
  }
  function ball(x,y,z,rx,ry,rz,mat,parent=fixed) {
    const m=mesh(sphereGeo,mat,x,y,z,parent);m.scale.set(rx,ry,rz);return m;
  }
  function cylinder(x,y,z,rt,rb,h,mat,n=20,parent=fixed) {
    return mesh(new T.CylinderGeometry(rt,rb,h,n),mat,x,y,z,parent);
  }
  function lathe(x,y,z,profile,mat,parent=fixed,steps=40) {
    return mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),steps),mat,x,y,z,parent);
  }
  function tube(points,r,mat,parent=fixed) {
    const path=new T.CatmullRomCurve3(points.map(a=>v3(...a)));
    return mesh(new T.TubeGeometry(path,Math.max(8,points.length*4),r,6,false),mat,0,0,0,parent);
  }
  function rod(a,b,r,mat,parent=fixed) {
    const p=v3(...a),q=v3(...b),m=cylinder(0,0,0,r,r,p.distanceTo(q),mat,10,parent);
    m.position.copy(p.clone().add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(v3(0,1,0),q.sub(p).normalize());return m;
  }
  function face(x,y,z,w,h,mat,parent=fixed){
    const m=mesh(new T.PlaneGeometry(w,h),mat,x,y,z,parent);m.castShadow=false;return m;
  }
  const contactMap=canvas(128,128,(ctx)=>{
    const g=ctx.createRadialGradient(64,64,2,64,64,63);
    g.addColorStop(0,'rgba(5,6,5,.76)');g.addColorStop(.5,'rgba(6,7,7,.45)');g.addColorStop(1,'rgba(5,6,5,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  const contactMat=flat(0xffffff,{map:contactMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  function contact(x,y,z,rx,rz){
    const m=face(x,y,z,rx,rz,contactMat);m.rotation.x=-Math.PI/2;m.receiveShadow=false;
  }
  scene.background=new T.Color(0x263335);
  scene.fog=new T.FogExp2(0x3c4644,.027);
  // The opening is built into the actual wall. Blizzard streaks move behind the glass.
  const wl=-3.68, wr=-.87, wb=1.57, wt=3.44, wc=(wl+wr)/2, wy=(wb+wt)/2, wz=-1.81;
  const leftWall=-6.45, maxW=5.88, roof=4.18;
  box((leftWall+wl)/2,roof/2,-1.92,wl-leftWall,roof,.2,wall);
  box((wr+maxW)/2,roof/2,-1.92,maxW-wr,roof,.2,wall);
  box(wc,(wb-.36)/2,-1.92,wr-wl,wb+.36,.2,wall);
  box(wc,(wt+roof)/2,-1.92,wr-wl,roof-wt,.2,wall);
  // A full bay to the right of the bench leaves an unobstructed alcove for the heater.
  for(const railX of [leftWall,5.69]){
    const side=Math.sign(railX);
    box(railX,1.82,1.7,.18,4.72,7.6,wall);
    box(railX-side*.12,.60,1.7,.09,1.92,7.6,painted);
  }
  const roomMiddle=(leftWall+5.69)/2, roomWidth=5.69-leftWall;
  box(roomMiddle,4.2,1,roomWidth+.14,.16,8,painted);
  for(let z=-1.25;z<5;z+=1.15)box(roomMiddle,4.04,z,roomWidth+.02,.20,.16,charcoal);
  for(let x=-6.41;x<5.5;x+=1.18){
    box(x,.65,-1.785,1.165,1.30,.075,painted);
    box(x+.56,.65,-1.735,.022,1.28,.014,trim);
  }
  box(roomMiddle,1.32,-1.765,roomWidth,.042,.09,trim);
  // Thick sealed window jambs, stepped glazing beads, an indoor sill and latch hardware.
  for(let x of [wl,wr]){
    box(x,wy,wz,.12,wt-wb+.18,.26,charcoal);box(x,wy,wz+.13,.075,wt-wb+.16,.04,painted);
    box(x+(x===wl?.078:-.078),wy,wz-.025,.032,wt-wb,.065,trim);
  }
  for(let y of [wb,wt]){
    box(wc,y,wz,wr-wl+.15,.12,.24,charcoal);
    box(wc,y,wz+.126,wr-wl+.22,.061,.054,painted);
  }
  box(wc,wb-.06,wz+.056,wr-wl+.33,.095,.42,pine);
  const mull=wl+(wr-wl)*.52;
  box(mull,wy,wz-.045,.072,wt-wb,.15,charcoal);
  box(mull,wy,wz+.032,.04,wt-wb,.01,painted);
  box(wc,wb+(wt-wb)*.61,wz-.065,wr-wl,.043,.115,charcoal);
  box(wr-.085,wy-.08,wz+.09,.067,.16,.04,steel);
  rod([wr-.082,wy-.065,wz+.105],[wr-.205,wy-.046,wz+.161],.018,trim);
  const landscape=canvas(1024,580,(ctx,w,h)=>{
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#536d79');sky.addColorStop(.52,'#94a7ae');sky.addColorStop(1,'#d1d4c9');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    for(let layer=0;layer<4;layer++){
      const base=.56+.071*layer;
      ctx.fillStyle=['#829aa1','#758f96','#668087','#6c888a'][layer];
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=w+3;x+=3)ctx.lineTo(x,h*base-noise(x/(150+layer*14)+layer*32,23)*72);
      ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      for(let n=0;n<140;n++){
        const x=rnd()*w,y=h*base-noise(x/(150+layer*14)+layer*32,23)*72+2;
        const ht=(3+rnd()**2*22)*(1+.41*layer),spread=ht*.14;
        ctx.beginPath();ctx.moveTo(x,y-ht);ctx.lineTo(x+spread*.27,y-ht*.69);ctx.lineTo(x+spread*.13,y-ht*.69);
        ctx.lineTo(x+spread*.78,y-ht*.26);ctx.lineTo(x+spread*.50,y-ht*.29);ctx.lineTo(x+spread,y);ctx.lineTo(x-spread,y);
        ctx.lineTo(x-spread*.46,y-ht*.34);ctx.lineTo(x-spread*.68,y-ht*.35);ctx.lineTo(x-spread*.1,y-ht*.75);ctx.closePath();ctx.fill();
      }
    }
    // A distant lattice transmission tower fades into the whiteout beyond the tree line.
    ctx.strokeStyle='rgba(66,90,99,.50)';ctx.lineWidth=1.45;
    const tx=w*.249,foot=h*.79,top=h*.465;
    ctx.beginPath();ctx.moveTo(tx-15,foot);ctx.lineTo(tx-2,top);ctx.lineTo(tx+2,top);ctx.lineTo(tx+15,foot);
    for(let i=0;i<7;i++){
      const t=i/7, y=top+(foot-top)*t, upper=2+13*t, lower=2+13*(i+1)/7;
      ctx.moveTo(tx-upper,y);ctx.lineTo(tx+lower,y+(foot-top)/7);
      ctx.moveTo(tx+upper,y);ctx.lineTo(tx-lower,y+(foot-top)/7);
    }
    for(let k=0;k<2;k++){const y=top+13+k*23;ctx.moveTo(tx-22-k*4,y);ctx.lineTo(tx,y+6);ctx.lineTo(tx+22+k*4,y);}
    ctx.stroke();ctx.lineWidth=.74;
    ctx.beginPath();ctx.moveTo(0,top+29);ctx.quadraticCurveTo(tx*.55,top+48,tx-21,top+13);
    ctx.moveTo(tx+21,top+13);ctx.quadraticCurveTo(w*.52,top+88,w*.78,top+51);ctx.stroke();
    const ground=ctx.createLinearGradient(0,h*.76,0,h);ground.addColorStop(0,'#b6c4c7');ground.addColorStop(1,'#d6d9ce');
    ctx.fillStyle=ground;ctx.beginPath();ctx.moveTo(0,h);for(let x=0;x<=w+3;x+=3)ctx.lineTo(x,h*.84+noise(x/170,28)*32);ctx.lineTo(w,h);ctx.fill();
    for(let i=0;i<2600;i++){
      const x=rnd()*w,y=rnd()*h;ctx.strokeStyle='rgba(226,238,237,'+(.03+rnd()*.17)+')';
      ctx.lineWidth=.38+rnd()*.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+3+rnd()**3*37,y+1+rnd()*3);ctx.stroke();
    }
  });
  face(wc,wy,-2.57,4.12,2.79,flat(0xe4f1ee,{map:landscape,toneMapped:false}));
  // Two sealed glazing beads bracket the pane. All weather is measured from
  // its outside surface, including the entire thickness of the bank below it.
  const outerGlassZ=wz-.105;
  // Granular rime lies on the outside and stays fixed to the glass.
  const frost=canvas(896,512,(ctx,w,h)=>{
    const id=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const edge=Math.min(x/w,(w-x-1)/w)*3.2;
      const band=(y/h)-(.84-noise(x*.004,2)*.08);
      const rim=Math.max(0,.09-edge)*2.3+Math.max(0,.055-y/h);
      const ice=Math.max(0,band+noise(x*.035,y*.042)*.07)*4.2+rim;
      const val=175+noise(x*.09,y*.12)*62+rnd()*12,i=(y*w+x)*4;
      id.data[i]=val-5;id.data[i+1]=val+4;id.data[i+2]=val+10;id.data[i+3]=clamp(ice,0,.93)*255;
    }ctx.putImageData(id,0,0);
    ctx.strokeStyle='rgba(216,233,237,.23)';
    for(let i=0;i<155;i++){
      let x=rnd()*w,y=h-(rnd()**2)*h*.21,l=3+rnd()**2*30,d=(rnd()-.4)*l;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d,y-l);
      for(let k=1;k<5;k++){let s=k/5;ctx.moveTo(x+d*s,y-l*s);ctx.lineTo(x+d*s-l*.13,y-l*s-l*.06);ctx.moveTo(x+d*s,y-l*s);ctx.lineTo(x+d*s+l*.08,y-l*s-l*.16);}
      ctx.lineWidth=.6;ctx.stroke();
    }
    const sheen=ctx.createLinearGradient(0,0,w*.59,h);
    sheen.addColorStop(0,'rgba(171,213,224,.16)');
    sheen.addColorStop(.42,'rgba(119,159,173,.016)');
    sheen.addColorStop(.81,'rgba(152,191,202,.045)');
    sheen.addColorStop(1,'rgba(182,208,200,.08)');
    ctx.fillStyle=sheen;ctx.fillRect(0,0,w,h);
  });
  const frostMat=flat(0xe6eef0,{map:frost,transparent:true,depthWrite:false});
  const glazing=face(wc,wy,outerGlassZ,wr-wl-.083,wt-wb-.072,frostMat,scene);
  glazing.receiveShadow=false;glazing.renderOrder=1;
  const snowMat=material(0xd3e2df,{roughness:.96,emissive:0x809b9d,emissiveIntensity:.65});
  const bankFrontZ=outerGlassZ-.061, bankDepth=.49;
  const snowGeo=new T.PlaneGeometry(wr-wl+.14,bankDepth,64,14);
  snowGeo.rotateX(-Math.PI/2);
  const vp=snowGeo.attributes.position;
  for(let i=0;i<vp.count;i++){
    const x=vp.getX(i),z=vp.getZ(i);
    const depth=z/bankDepth+.5;
    const crest=.09+.15*noise(x*1.32+5,7)+.082*Math.cos(x*2.6+.4);
    // Curl the last strip vertically down against the exterior sill.
    const faceDepth=Math.min(depth,.93);
    vp.setZ(i,(faceDepth-.5)*bankDepth);
    const top=crest*(.24+.76*Math.sin(Math.PI*faceDepth))+.012*noise(x*13,z*11);
    vp.setY(i,depth>.98?-.09:top);
  }
  snowGeo.computeVertexNormals();
  mesh(snowGeo,snowMat,wc,wb+.026,bankFrontZ-bankDepth*.5);
  box(wc,wb-.055,bankFrontZ-bankDepth*.48,wr-wl+.19,.126,bankDepth+.035,painted);
  const nFlakes=430;
  const coords=new Float32Array(nFlakes*6);
  const offsets=Array.from({length:nFlakes},()=>[rnd(),rnd(),rnd(),rnd()]);
  const flakesG=new T.BufferGeometry();
  flakesG.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
  const snowLines=new T.LineSegments(flakesG,new T.LineBasicMaterial({color:0xe2efed,transparent:true,opacity:.40,depthWrite:false}));
  snowLines.name='Outdoor blizzard';snowLines.frustumCulled=false;snowLines.renderOrder=-1;scene.add(snowLines);
  function snow(time) {
    for(let i=0;i<nFlakes;i++){
      const [a,b,c,d]=offsets[i],speed=.25+.54*c, drift=time*speed+.05*Math.sin(time*.68+b*7);
      const x=wl+.06+((a+drift)%1)*(wr-wl-.12);
      const y=wt-.06-((b+drift*.55)%1)*(wt-wb-.12);
      // Every segment lies beyond both the glass and the face of the drift.
      const k=i*6,z=outerGlassZ-.34-.26*d,len=(.017+c*c*.076)*(.76+.24*Math.cos(time*.48));
      coords[k]=x;coords[k+1]=y;coords[k+2]=z;
      coords[k+3]=Math.min(wr-.06,x+len);coords[k+4]=Math.max(wb+.06,y-len*(.17+b*.23));coords[k+5]=z;
    }
    flakesG.attributes.position.needsUpdate=true;
  }
  // Rolled utility conduits, brackets and lines run along the wall above the equipment.
  for(let h of [3.68,3.76]){
    rod([leftWall,h,-1.71],[5.60,h,-1.71],.024,rust);
    for(let x=-5.88;x<5.62;x+=.94)box(x,h,-1.73,.032,.095,.1,steel);
  }
  // The feeder enters a screwed junction box beside the window; three rubber
  // leads take the gentle bend into the top of the distribution enclosure.
  box(-.646,3.52,-1.723,.25,.196,.19,painted);
  box(-.646,3.52,-1.616,.224,.169,.031,trim);
  for(const x of [-.731,-.561])for(const y of [3.458,3.581])
    ball(x,y,-1.596,.009,.009,.004,steel);
  rod([-.646,3.617,-1.711],[-.646,3.687,-1.711],.018,trim);
  cylinder(-.646,3.628,-1.711,.030,.030,.026,steel);
  for(let i=0;i<3;i++){
    const y=3.575-i*.048, feedX=2.49+i*.105;
    rod([-.526,y,-1.69],[-.493,y,-1.69],.018,trim);
    tube([[-.514,y,-1.69],[-.26,y-.011,-1.69],[.36,y-.064,-1.69],
      [1.18,y-.104,-1.69],[1.91,y-.071,-1.69],[feedX-.157,y-.044,-1.69],
      [feedX-.030,y-.085,-1.69],[feedX,y-.173,-1.69],[feedX,2.964,-1.69]],.009,black);
    cylinder(feedX,2.97,-1.69,.020,.023,.047,trim,12);
    box(feedX,3.10,-1.74,.035,.022,.105,painted);
  }
  for(const [x,drop] of [[.36,.064],[1.18,.104],[1.91,.071]]){
    box(x,3.527-drop,-1.714,.032,.149,.058,painted);
    box(x,3.527-drop,-1.68,.021,.143,.011,steel);
  }
  // An unlettered paper survey pinned over a patched section of wall.
  const mapTex=canvas(720,494,(ctx,w,h)=>{
    ctx.fillStyle='#acaa8e';ctx.fillRect(0,0,w,h);
    const id=ctx.getImageData(0,0,w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4, elevation=noise(x*.0057+31,y*.0069+12)*10+noise(x*.016,y*.015)*2.4+noise(x*.044,y*.036)*.25;
      const v=(elevation*2)%1, contourMajor=Math.floor(elevation*2+.075)%5===0, threshold=contourMajor?.166:.085, contour=v<threshold || v>1-threshold;
      const grain=(rnd()-.5)*13+noise(x*.014,y*.013)*9, crease=Math.max(0,1-Math.abs(x-w*.51)*.5)*14+Math.max(0,1-Math.abs(y-h*.57)*.5)*11;
      const d=grain+crease-(contour?(contourMajor?69:39):0);
      id.data[i]=164+d;id.data[i+1]=162+d;id.data[i+2]=137+d;
    }ctx.putImageData(id,0,0);
    // Desaturated wash for tree cover and rock. Retain the ink contours beneath it.
    ctx.fillStyle='rgba(67,96,72,.18)';
    for(let i=0;i<7600;i++){
      const x=rnd()*w,y=rnd()*h;
      if(noise(x*.009,y*.010)>.58){
        ctx.beginPath();ctx.ellipse(x,y,1.4+rnd()*3.7,1+rnd()*2,.2,0,tau);ctx.fill();
      }
    }
    function riverPath(){
      ctx.beginPath();ctx.moveTo(-9,h*.15);
      ctx.bezierCurveTo(w*.21,h*.06,w*.08,h*.36,w*.31,h*.32);
      ctx.bezierCurveTo(w*.47,h*.28,w*.32,h*.54,w*.51,h*.54);
      ctx.bezierCurveTo(w*.79,h*.54,w*.54,h*.85,w*.75,h*.89);
      ctx.quadraticCurveTo(w*.87,h*.94,w*.88,h+15);
    }
    riverPath();ctx.strokeStyle='#718a87';ctx.lineWidth=5.3;ctx.stroke();
    riverPath();ctx.strokeStyle='#9db1a6';ctx.lineWidth=2.5;ctx.stroke();
    ctx.beginPath();ctx.moveTo(w*.81,0);ctx.bezierCurveTo(w*.83,h*.18,w*.70,h*.28,w*.72,h*.41);
    ctx.bezierCurveTo(w*.75,h*.53,w*.66,h*.50,w*.62,h*.62);ctx.strokeStyle='#819c94';ctx.lineWidth=1.6;ctx.stroke();
    ctx.strokeStyle='rgba(64,59,44,.7)';ctx.fillStyle='rgba(96,82,63,.63)';ctx.lineWidth=.65;
    for(let i=0;i<37;i++){
      const x=w*(.42+(rnd()-.5)*.20),y=h*(.53+(rnd()-.5)*.14),a=2+rnd()*3.9,b=1.8+rnd()*2;
      ctx.save();ctx.translate(x,y);ctx.rotate(-.23);ctx.fillRect(0,0,a,b);ctx.strokeRect(0,0,a,b);ctx.restore();
    }
    ctx.strokeStyle='rgba(66,86,81,.4)';ctx.lineWidth=.7;
    for(let x=20;x<w;x+=66){ctx.beginPath();ctx.moveTo(x,13);ctx.lineTo(x,h-13);ctx.stroke();}
    for(let y=17;y<h;y+=66){ctx.beginPath();ctx.moveTo(13,y);ctx.lineTo(w-13,y);ctx.stroke();}
    ctx.strokeStyle='#686d5c';ctx.lineWidth=3;ctx.strokeRect(12,12,w-24,h-24);
    ctx.strokeStyle='#7d5341';ctx.lineWidth=1.9;ctx.setLineDash([7,5]);ctx.beginPath();
    ctx.moveTo(w*.8,0);ctx.bezierCurveTo(w*.64,h*.47,w*.36,h*.44,w*.42,h*.52);ctx.bezierCurveTo(w*.39,h*.64,w*.44,h*.83,w*.12,h);ctx.stroke();ctx.setLineDash([]);
    for(const [x,y,r] of [[.48,.42,14],[.4,.665,17],[.64,.23,11]]){ctx.beginPath();ctx.ellipse(w*x,h*y,r,r*.67,-.18,0,tau);ctx.stroke();}
    ctx.fillStyle='#c2baa0';ctx.fillRect(w-95,14,82,112);ctx.strokeStyle='#666957';ctx.lineWidth=1;ctx.strokeRect(w-95,14,82,112);
    const compassX=w-54;ctx.strokeStyle='#48554e';ctx.fillStyle='#48554e';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(compassX,34);ctx.lineTo(compassX+7,66);ctx.lineTo(compassX,61);ctx.lineTo(compassX-7,66);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(compassX,34);ctx.lineTo(compassX,61);ctx.lineTo(compassX-7,66);ctx.closePath();ctx.fill();
    ctx.font='11px serif';ctx.textAlign='center';ctx.fillText('С',compassX,29);ctx.font='9px monospace';ctx.fillText('1 : 25 000',compassX,82);
    ctx.fillRect(w-88,91,32,3);ctx.strokeRect(w-56,91,32,3);ctx.font='8px monospace';ctx.fillText('0       500 м',compassX,106);
    for(let i=0;i<7;i++){ctx.fillText(String(38+i),29+i*66,h-3);}
    const fx=w*.51,fy=h*.57;
    for(let dir of ['x','y']){
      const mid=dir==='x'?fx:fy;
      const fold=dir==='x'?ctx.createLinearGradient(mid-8,0,mid+8,0):ctx.createLinearGradient(0,mid-8,0,mid+8);
      fold.addColorStop(0,'rgba(221,210,173,0)');fold.addColorStop(.44,'rgba(84,72,52,.16)');fold.addColorStop(.51,'rgba(238,229,189,.51)');fold.addColorStop(1,'rgba(225,214,175,0)');
      ctx.fillStyle=fold;dir==='x'?ctx.fillRect(mid-8,0,16,h):ctx.fillRect(0,mid-8,w,16);
    }
  });
  const mapG=new T.Group();mapG.position.set(1.10,2.76,-1.773);mapG.rotation.z=-.027;fixed.add(mapG);
  box(0,0,-.027,1.49,.993,.043,trim,mapG);
  const mapMat=material(0xeae6d3,{map:mapTex,bumpMap:mapTex,bumpScale:.003});
  face(0,0,.003,1.435,.948,mapMat,mapG);
  for(let xx of [-.661,.661])for(let yy of [-.421,.421])ball(xx,yy,.007,.013,.013,.008,brass,mapG);
  // Louvered electrical enclosure, with insulated service cable, mechanical catches and plug.
  box(2.61,2.50,-1.71,.60,.90,.20,charcoal);
  box(2.61,2.50,-1.59,.555,.85,.042,painted);
  for(let j=0;j<7;j++) {
    box(2.61,2.78-j*.032,-1.557,.36,.014,.014,black);
    const slat=box(2.61,2.79-j*.032,-1.548,.39,.012,.025,trim);slat.rotation.x=-.34;
  }
  for(let y of [2.26,2.55])box(2.852,y,-1.548,.024,.068,.018,steel);
  box(2.42,2.36,-1.549,.034,.106,.027,brass);
  cylinder(2.47,2.043,-1.718,.038,.035,.048,trim);
  tube([[2.47,2.058,-1.718],[2.47,1.83,-1.718],[2.453,1.706,-1.718],
    [2.398,1.64,-1.718],[2.308,1.613,-1.718],[2.135,1.613,-1.718]],.022,rust);
  rod([2.143,1.613,-1.718],[2.170,1.613,-1.718],.030,trim);
  box(2.47,1.845,-1.747,.071,.023,.095,painted);
  box(2.07,1.61,-1.741,.15,.20,.092,paper);
  for(const y of [1.57,1.65])ball(2.07,y,-1.69,.038,.034,.015,black);
  // The braided lead has a plug at the socket and a strain relief at the
  // terminal. Its low loop clears the back edge before rising to the case.
  box(2.07,1.57,-1.652,.066,.063,.078,charcoal);
  cylinder(2.07,1.528,-1.642,.019,.012,.043,black,12);
  tube([[2.07,1.519,-1.642],[2.062,1.412,-1.632],[1.98,1.08,-1.54],
    [1.70,.89,-1.292],[1.52,.994,-1.046],[1.45,1.163,-.882],
    [1.42,1.169,-.681]],.010,black);
  rod([1.431,1.168,-.752],[1.407,1.170,-.609],.021,charcoal);
  // The workbench is made from individual boards with filled seams, worn edge rails and bolted legs.
  box(0,.955,.10,6.22,.116,1.93,woodMaterials[0]);
  for(let j=0;j<10;j++) {
    const front=-.85+j*.19;
    box(0,1.006,front+.0947,6.2+(rnd()-.5)*.006,.048,.188,woodMaterials[j%8]);
    for(let x of [-2.98,2.98]){
      cylinder(x,1.0306,front+.094, .009,.009,.0015,trim,8);
    }
  }
  box(0,.912,1.06,6.23,.122,.052,pine);
  box(0,.873,1.061,6.25,.027,.063,trim);
  for(let x of [-2.89,2.89]){
    for(let z of [-.67,.91]){
      box(x,.29,z,.094,1.26,.10,painted);
      box(x,-.245,z,.17,.036,.17,charcoal);
    }
    box(x,.25,.11,.07,.095,1.61,painted);
  }
  box(0,.3,-.68,5.8,.105,.075,painted);
  for(let x=-2.93;x<3.01;x+=.46){
    const b=cylinder(x,.878,1.098,.014,.014,.012,steel,6);b.rotation.x=Math.PI/2;
  }
  // The added work surface has its own frame and end grain. Its boards
  // meet the original bench flush, with a narrow plank joint at x=-3.11.
  const leafX=-4.655, leafWidth=3.09;
  box(leafX,.955,.10,leafWidth,.116,1.93,woodMaterials[0]);
  for(let j=0;j<10;j++){
    const z=-.85+j*.19+.0947;
    box(leafX,1.006,z,leafWidth,.048,.188,woodMaterials[(j+3)%8]);
    for(const x of [-6.08,-3.23])cylinder(x,1.0306,z,.009,.009,.0015,trim,8);
  }
  box(leafX,.912,1.06,leafWidth,.122,.052,pine);
  box(leafX,.873,1.061,leafWidth,.027,.063,trim);
  for(const z of [-.67,.91]){
    box(-6.015,.29,z,.094,1.26,.10,painted);
    box(-6.015,-.245,z,.17,.036,.17,charcoal);
  }
  box(-6.015,.25,.11,.07,.095,1.61,painted);
  box(-4.45,.30,-.68,3.10,.105,.075,painted);
  for(const x of [-6.03,-5.57,-5.11,-4.65,-4.19,-3.73,-3.27]){
    const bolt=cylinder(x,.878,1.098,.014,.014,.012,steel,6);
    bolt.rotation.x=Math.PI/2;
  }
  for(let x of [-2.38,2.46]){
    box(x,.335,.11,.84,1.10,1.49,charcoal);
    for(let i=0;i<4;i++){
      const yy=.75-i*.232;
      box(x,yy,.878,.804,.220,.041,painted);
      rod([x-.111,yy+.014,.915],[x+.111,yy+.014,.915],.015,steel);
      for(let side of [-1,1])box(x+side*.115,yy+.012,.908,.030,.043,.05,trim);
      box(x,yy-.053,.906,.136,.043,.006,trim);
      box(x,yy-.053,.911,.110,.027,.004,paper);
    }
  }
  // Cable cleats beneath the bench keep the equipment leads off the floor.
  const cables=material(0x262725,{roughness:.57});
  // The station lead clears the back of the wooden deck before its insulated
  // loop drops toward the socket. The front end seats in the EVO rear jack.
  box(-4.91,1.51,-1.735,.136,.174,.080,paper);
  box(-4.91,1.51,-1.664,.073,.092,.077,charcoal);
  cylinder(-4.91,1.455,-1.655,.016,.012,.061,black,12);
  rod([-4.51,1.20,-.484],[-4.51,1.20,-.552],.020,black);
  tube([[-4.51,1.20,-.543],[-4.51,1.19,-.615],[-4.55,1.12,-.80],
    [-4.60,1.065,-.93],[-4.72,1.03,-1.24],[-4.86,1.117,-1.50],
    [-4.91,1.32,-1.64],[-4.91,1.44,-1.655]],.011,cables);
  for(let i=0;i<3;i++){
    tube([[-1.05+i*.08,.96,-.52],[-1.12+i*.06,.74,-.64],[-.81+i*.10,.39-i*.046,-.65],[.09,.44-i*.049,-.67],[.50,.69-i*.091,-.68],[1.28,.64-i*.052,-.66],[1.43+i*.04,.96,-.53]],.012-i*.0012,cables);
  }
  box(-.06,.55,-.68,.067,.13,.044,charcoal);
  // Steel field case pushed deep beneath the desk.
  const caseG=new T.Group();caseG.position.set(-.83,-.27,-.54);caseG.rotation.y=.03;fixed.add(caseG);
  box(0,.174,0,1.17,.338,.55,painted,caseG);box(0,.37,0,1.20,.080,.572,painted,caseG);
  for(const x of [-.548,.548]){
    box(x,.20,.282,.066,.37,.015,trim,caseG);
    box(x,.403,0,.065,.022,.57,trim,caseG);
  }
  for(const x of [-.32,.32]){
    box(x,.236,.284,.067,.104,.018,charcoal,caseG);
    box(x,.255,.300,.047,.062,.012,steel,caseG);
  }
  box(0,.209,.282,.205,.081,.012,charcoal,caseG);
  rod([-.071,.216,.307],[.071,.216,.307],.013,trim,caseG);
  for(const x of [-.44,-.16,.16,.44])box(x,.408,0,.07,.020,.49,painted,caseG);
  // Bracketed shelves keep archived binders, rolled surveys and metal storage boxes.
  const binderM=[material(0x6e6150),material(0x455249),material(0x685249),material(0x737567)];
  function storageShelf(x,y,z,angle,wide) {
    const shelf=new T.Group();shelf.position.set(x,y,z);shelf.rotation.y=angle;fixed.add(shelf);
    box(0,-.027,0,wide,.063,.36,pine,shelf);
    box(0,-.068,.176,wide+.02,.043,.025,trim,shelf);
    for(let x of [-wide*.39,wide*.39]){
      box(x,-.14,-.145,.041,.33,.028,steel,shelf);
      rod([x,-.29,-.142],[x,-.047,.126],.015,trim,shelf);
    }
    const count=wide>1.4?7:5;
    for(let i=0;i<count;i++){
      const h=.295+rnd()*.099,bw=.063+rnd()*.019,bx=-wide*.46+i*.084;
      const b=new T.Group();b.position.set(bx,.005,-.025+rnd()*.035);b.rotation.z=i===count-1?-.085:0;shelf.add(b);
      box(0,h/2,-.012,bw*.86,h*.97,.204,paper,b);
      for(const side of [-1,1])box(side*bw*.47,h*.5,-.016,.010,h,.218,binderM[i%4],b);
      box(0,h*.50,.098,bw,h,.013,binderM[i%4],b);
      box(0,h*.69,.106,bw*.7,h*.28,.002,paper,b);
      for(let k=0;k<2;k++)box(0,h*(.75-k*.055),.108,bw*(k?.27:.45),.002,.001,charcoal,b);
      ball(0,h*.18,.108,.012,.012,.003,black,b);
    }
    for(const [dx,dy] of [[-.09,.060],[.01,.060],[-.05,.145]]){
      const r=.044+dy*.027;
      const roll=cylinder(dx,dy,.012,r,r,.32,paper,24,shelf);roll.rotation.x=Math.PI/2;
      const cavity=cylinder(dx,dy,.173,r*.65,r*.65,.003,trim,24,shelf);cavity.rotation.x=Math.PI/2;
      const tie=cylinder(dx,dy,.054,r*1.025,r*1.025,.013,brass,24,shelf);tie.rotation.x=Math.PI/2;
    }
    for(let j=0;j<2;j++){
      const yy=.051+j*.083;
      box(wide*.305,yy,-.006,.36,.078,.265,painted,shelf);
      box(wide*.305,yy+.035,-.006,.366,.014,.269,trim,shelf);
      box(wide*.305,yy,.132,.122,.030,.006,paper,shelf);
    }
  }
  storageShelf(3.59,2.54,-1.58,0,1.34);
  storageShelf(leftWall+.275,2.05,.10,Math.PI/2,1.68);
  // Warm pools of light on surfaces also preserve grounding on reduced-shadow devices.
  contact(-.52,1.032,-.22,1.78,1.13);
  contact(1.24,1.032,-.18,1.34,1.0);
  const glowMap=canvas(128,128,(ctx)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.13,'rgba(255,243,220,.58)');
    g.addColorStop(.36,'rgba(255,210,140,.19)');g.addColorStop(.69,'rgba(255,171,75,.052)');g.addColorStop(1,'rgba(255,146,64,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  const glow=(x,y,z,size,color,opacity)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    sprite.position.set(x,y,z);sprite.scale.set(size,size,1);scene.add(sprite);return sprite;
  };
  const flameMat=flat(0xffdb89,{toneMapped:false});
  const coreMat=flat(0xfff7cc,{toneMapped:false});
  const glass=new T.MeshPhysicalMaterial({color:0xf3ddac,roughness:.12,metalness:.12,clearcoat:1,transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide});
  const lampPaint=material(0x424a40,{metalness:.62,roughness:.58});
  const roomControls = {};
  const lamps=[];
  function lamp(id,x,base,z,s,turn,range=4.5) {
    const g=new T.Group();
    g.name=id;g.position.set(x,base,z);g.rotation.y=turn;g.scale.setScalar(s);scene.add(g);
    roomControls[id]=g;
    const housing=new T.Group();g.add(housing);
    lathe(0,0,0,[[.012,.002],[.117,.002],[.144,.015],[.151,.031],[.138,.047],[.134,.081],[.110,.113],[.10,.125],[.079,.131]],lampPaint,housing);
    lathe(0,0,0,[[.104,.103],[.112,.114],[.105,.123],[.071,.131],[.067,.146],[.037,.151]],brass,housing);
    cylinder(0,.152,0,.041,.054,.024,charcoal,24,housing);
    const chimney=lathe(0,0,0,[[.064,.135],[.091,.155],[.113,.210],[.117,.251],[.103,.292],[.071,.331],[.061,.398]],glass,housing);
    chimney.castShadow=false;chimney.receiveShadow=false;
    lathe(0,0,0,[[.064,.35],[.074,.352],[.088,.367],[.091,.381],[.064,.393],[.062,.413],[.047,.434],[.052,.452],[.020,.463]],lampPaint,housing);
    cylinder(0,.442,0,.052,.055,.013,brass,32,housing);
    for(let side of [-1,1]){
      tube([[side*.086,.10,0],[side*.143,.15,0],[side*.151,.30,0],[side*.134,.40,0],[side*.061,.422,0]],.016,lampPaint,housing);
      tube([[side*.07,.13,.046],[side*.042,.197,.103],[-side*.032,.281,.093],[-side*.069,.342,.045]],.0046,steel,housing);
    }
    tube([[-.129,.335,-.011],[-.15,.47,-.013],[-.119,.583,-.014],[-.036,.641,-.014],[.067,.625,-.014],[.139,.55,-.014],[.144,.43,-.014],[.126,.335,-.014]],.0068,steel,housing);
    cylinder(.079,.104,.061,.030,.030,.017,brass,22,housing);
    // A knurled wheel drives the wick up through a narrow slot in the burner.
    const wheelPos=v3(-.041,.127,.128);
    rod([-.041,.127,.048],[-.041,.127,.148],.012,brass,housing);
    const wheelGroup=new T.Group();wheelGroup.position.copy(wheelPos);g.add(wheelGroup);
    const wheel=cylinder(0,0,.003,.036,.036,.016,brass,24,wheelGroup);wheel.rotation.x=Math.PI*.5;
    for(let k=0;k<12;k++){
      const a=k*tau/12;
      const ridge=box(Math.sin(a)*.034,Math.cos(a)*.034,.004,.008,.008,.018,trim,wheelGroup);
      ridge.rotation.z=-a;
    }
    const hub=cylinder(0,0,.015,.013,.013,.008,brass,16,wheelGroup);hub.rotation.x=Math.PI*.5;
    box(0,.022,.014,.006,.011,.002,paper,wheelGroup);
    batch(wheelGroup,g,true);
    const movingWheel=wheelGroup;
    g.userData.tooltipAnchor=wheelPos.clone();
    g.userData.highlightMeshes=movingWheel.children.filter(n=>n.isMesh);
    const wick=box(0,.158,0,.018,.018,.006,black,g);
    const fire=new T.Group();fire.position.y=.164;g.add(fire);
    const f=lathe(0,0,0,[[.003,0],[.011,.011],[.019,.028],[.016,.043],[.011,.060],[.005,.077],[0,.110]],flameMat,fire,18);
    const heart=ball(0,.028,.013,.009,.027,.007,coreMat,fire);
    f.castShadow=heart.castShadow=false;
    f.receiveShadow=heart.receiveShadow=false;
    const light=new T.PointLight(0xffa34c,2.95*s*s,range,2);
    light.position.set(x,base+.23*s,z+.025);scene.add(light);
    const halo=glow(x,base+.21*s,z+.01,.99*s,0xffc67a,.54);
    lamps.push({id,light,peak:light.intensity,halo,fire,wick,wheel:movingWheel,target:1,level:1});
    batch(housing,g);
    contact(x,base+.002,z,.41*s,.36*s);
  }
  lamp('lampLeft',-2.39,1.031,-.19,1.12,.13);
  lamp('lampRight',2.64,1.031,-.41,.95,-.29);
  lamp('lampEvo',-5.86,1.031,-.34,.98,.27,3);
  if(window.makeCabinetModel)lamp('cabinetLamp',5.184,.747,3.346,.98,-1.18,3);
  // Pendant: rolled dark enamel outside, ivory enamel inside, ceramic socket, warm bulb and cable.
  const px=.07, pz=-.49, py=3.32;
  cylinder(px,4.088,pz,.12,.11,.086,charcoal);
  tube([[px,4.065,pz],[px+.013,3.75,pz+.012],[px,py+.174,pz]],.012,black);
  cylinder(px,py+.164,pz,.052,.058,.10,charcoal);
  const shade=material(0x334a44,{metalness:.56,roughness:.47,side:T.DoubleSide});
  lathe(px,py,pz,[[.039,.176],[.068,.163],[.092,.115],[.125,.076],[.191,.023],[.279,-.019],[.327,-.041],[.333,-.061],[.321,-.065]],shade);
  const inside=material(0xc5bda4,{side:T.DoubleSide,roughness:.53,emissive:0xc88c3e,emissiveIntensity:.67});
  lathe(px,py-.007,pz,[[.322,-.052],[.274,-.012],[.169,.038],[.073,.102]],inside);
  cylinder(px,py+.021,pz,.038,.041,.093,paper);
  const bulbGlass=material(0xc2c5b9,{emissive:0xffe2ad,emissiveIntensity:3.2,roughness:.29});
  const bulb=ball(px,py-.067,pz,.055,.072,.055,bulbGlass);bulb.castShadow=false;
  const pendantGlow=glow(px,py-.076,pz,.62,0xffdb93,.43);
  const pendant=new T.SpotLight(0xffd092,36,9,.78,.56,1.65);
  pendant.position.set(px,py-.09,pz);pendant.target.position.set(-.25,.72,.13);
  pendant.castShadow=true;pendant.shadow.mapSize.set(1024,1024);pendant.shadow.bias=-.00030;pendant.shadow.normalBias=.012;
  scene.add(pendant,pendant.target);
  const warmBounce=new T.PointLight(0xffc98b,4.6,8,2);warmBounce.position.set(.15,2.9,-.39);scene.add(warmBounce);
  const ambient=new T.HemisphereLight(0xc3d8e1,0x685c4c,.45);scene.add(ambient);
  const fill=new T.DirectionalLight(0xc9d8d4,.43);fill.position.set(-1.9,3.9,4.3);scene.add(fill);
  const coldBounce=new T.PointLight(0x9ccfe9,4.2,6.8,1.8);coldBounce.position.set(-2.32,2.43,-1.55);scene.add(coldBounce);
  const windowLight=new T.DirectionalLight(0xb8dcef,.58);
  windowLight.position.set(-3.4,3.2,-1.36);windowLight.target.position.set(.4,.56,1.4);scene.add(windowLight,windowLight.target);

  // Surface-mounted Bakelite toggle, connected in conduit to the distribution board.
  const sw=new T.Group();sw.name='ceilingSwitch';sw.position.set(2.93,1.85,-1.699);scene.add(sw);
  roomControls.ceilingSwitch=sw;
  tube([[2.79,2.053,-1.723],[2.79,1.986,-1.723],[2.816,1.96,-1.723],[2.88,1.96,-1.723],[2.93,1.954,-1.723],[2.93,1.927,-1.723]],.013,rust);
  const basePlate=new T.Group();sw.add(basePlate);
  box(0,0,.013,.198,.230,.078,trim,basePlate);
  box(0,0,.055,.183,.217,.024,paper,basePlate);
  const surround=cylinder(0,0,.071,.067,.071,.023,charcoal,24,basePlate);surround.rotation.x=Math.PI*.5;
  const nut=cylinder(0,0,.087,.041,.046,.018,brass,6,basePlate);nut.rotation.x=Math.PI*.5;
  for(const y of [-.085,.085]){
    const screw=cylinder(0,y,.073,.009,.009,.006,steel,12,basePlate);screw.rotation.x=Math.PI*.5;
    box(0,y,.077,.012,.0025,.002,black,basePlate);
  }
  const toggle=new T.Group();toggle.position.z=.093;sw.add(toggle);
  rod([0,0,0],[0,0,.058],.012,steel,toggle);
  const cap=ball(0,0,.064,.027,.025,.039,material(0xb2a784,{roughness:.53}),toggle);
  batch(basePlate,sw);
  sw.userData.highlightMeshes=[cap];
  sw.userData.tooltipAnchor=toggle.position.clone();
  let ceilingLevel=1,ceilingTarget=1,curtainShade=0;
  // A tapered additive shaft becomes visible only just below the pendant.
  const volumeG=new T.ConeGeometry(.90,1.96,44,1,true);
  const volumeM=new T.ShaderMaterial({uniforms:{strength:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){float a=pow(sin(3.14159*clamp(vUv.y,0.,1.)),1.75)*smoothstep(.04,.95,vUv.y);gl_FragColor=vec4(.94,.61,.31,a*.028*strength);}'});
  const volume=mesh(volumeG,volumeM,px,py-1.02,pz,scene);volume.castShadow=false;volume.receiveShadow=false;
  // Batch static surfaces by material and shadow behaviour. Moving particles and lights stay independent.
  function batch(group,destination=scene,keepPivot=false) {
    group.updateWorldMatrix(true,true);
    const outParent=keepPivot ? group : destination;
    const inverse=new T.Matrix4().copy(outParent.matrixWorld).invert();
    const originals=new Set();
    const buckets=new Map();
    group.traverse(obj=>{
      if(!obj.isMesh || Array.isArray(obj.material))return;
      const key=obj.material.uuid+(obj.castShadow?'1':'0')+(obj.receiveShadow?'1':'0');
      if(!buckets.has(key))buckets.set(key,{mat:obj.material,cast:obj.castShadow,receive:obj.receiveShadow,items:[]});
      buckets.get(key).items.push(obj);
    });
    for(const b of buckets.values()){
      const geos=b.items.map(obj=>{
        const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
        geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld));return geo;
      });
      const count=geos.reduce((a,g)=>a+g.attributes.position.count,0);
      const out=new T.BufferGeometry();
      for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
        const data=new Float32Array(count*size);let offset=0;
        for(const g of geos){const arr=g.attributes[name]?.array;if(arr)data.set(arr,offset);offset+=g.attributes.position.count*size;}
        out.setAttribute(name,new T.BufferAttribute(data,size));
      }
      const m=new T.Mesh(out,b.mat);m.castShadow=b.cast;m.receiveShadow=b.receive;
      outParent.add(m);for(const g of geos)g.dispose();
      for(const object of b.items){originals.add(object.geometry);object.removeFromParent();}
    }
    if(!keepPivot)group.removeFromParent();
    originals.forEach(g=>g.dispose());
  }
  const interior=window.makeRoomInterior(T,scene,{fixed,box,ball,rod,tube,cylinder,mesh,flat,material,canvas,contact});
  batch(fixed);
  snow(0);
  let lastSnow=-1, lastTime=null;
  function setCurtainShade(closure){ curtainShade=clamp(Number(closure)||0,0,1); }
  function setLighting(values,immediate=false){
    if(typeof values.ceilingSwitch==='boolean'){
      ceilingTarget=Number(values.ceilingSwitch);
      if(immediate)ceilingLevel=ceilingTarget;
    }
    for(const lamp of lamps){
      if(typeof values[lamp.id]!=='boolean')continue;
      lamp.target=Number(values[lamp.id]);
      if(immediate)lamp.level=lamp.target;
    }
  }
  function update(time,effects=true){
    const animate=effects!==false;
    const dt=lastTime===null?0:clamp(time-lastTime,0,.18);
    lastTime=time;
    // Cold light from the window falls with the actual aperture as the panels meet.
    if(drapes)setCurtainShade(drapes.update(time,effects));
    interior?.update(time,effects);
    const opening=1-curtainShade, daylight=opening*.79+opening*opening*.21;
    if(animate&&time-lastSnow>.033 || lastSnow<0){snow(time);lastSnow=time;}
    const age=(v,goal,rate)=>{
      const next=animate?v+(goal-v)*(1-Math.exp(-dt*rate)):goal;
      return Math.abs(next-goal)<.001?goal:next;
    };
    ceilingLevel=age(ceilingLevel,ceilingTarget,ceilingTarget?15:22);
    toggle.rotation.x=(ceilingLevel-.5)*1.34;
    pendant.intensity=36*ceilingLevel;
    warmBounce.intensity=4.6*ceilingLevel;
    bulbGlass.emissiveIntensity=3.2*ceilingLevel;
    inside.emissiveIntensity=.67*ceilingLevel;
    pendantGlow.material.opacity=.43*ceilingLevel;
    pendantGlow.visible=ceilingLevel>.002;
    volumeM.uniforms.strength.value=ceilingLevel;
    volume.visible=animate&&ceilingLevel>.006;
    coldBounce.intensity=.08+4.0*daylight;
    windowLight.intensity=.018+.62*daylight;
    fill.intensity=.025+.15*daylight+.27*ceilingLevel;
    ambient.intensity=.066+.21*daylight+.26*ceilingLevel;
    for(let i=0;i<lamps.length;i++){
      const lamp=lamps[i];
      lamp.level=age(lamp.level,lamp.target,lamp.target?10:12);
      const wave=animate?Math.sin(time*8.3+i*16)*.051+Math.sin(time*12.42+i*7)*.031+Math.cos(time*22.16+i)*.014:0;
      lamp.wheel.rotation.z=(1-lamp.level)*2.5;
      lamp.wick.position.y=.153+.005*lamp.level;
      lamp.fire.visible=lamp.level>.007;
      lamp.fire.scale.set(.58+.42*lamp.level,.035+lamp.level*(1+wave*1.5),.63+.37*lamp.level);
      lamp.fire.rotation.z=animate?wave*1.22:0;
      lamp.fire.position.y=.155+.009*lamp.level;
      lamp.light.intensity=lamp.peak*lamp.level*(1+wave);
      lamp.halo.visible=lamp.level>.005;
      lamp.halo.material.opacity=.54*lamp.level*(1+wave);
    }
  }
  // Public environment controls are shared by the live renderer and offline baker.
  const drapes=window.makeRoomCurtains?.(T,scene);
  if(drapes)roomControls.curtains=drapes.object;
  update.objects=roomControls;
  update.batchStatic=group=>batch(group,group,true);
  update.curtains=drapes;
  update.setLighting=setLighting;
  update.setCurtainShade=setCurtainShade;
  update.setCurtains=(closed,instant=false)=>{
    if(!drapes){setCurtainShade(Number(closed));return;}
    drapes.setClosed(closed,instant);setCurtainShade(drapes.progress);
  };
  update.setCurtainProgress=value=>{
    drapes?.setProgress(value);setCurtainShade(value);
  };
  return update;
}

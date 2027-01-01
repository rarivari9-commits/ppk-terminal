// Preserve shared vertices when combining static meshes. Edges with distinct
// normals or UVs remain split. No decimation or coordinate quantization.
function mergeRoomSurfaces(T,parts,inverse){
  const vertices=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0);
  const elements=parts.reduce((n,p)=>n+(p.geometry.index||p.geometry.attributes.position).count,0);
  const result=new T.BufferGeometry();
  const attrs=[['position',3],['normal',3],['uv',2]];
  for(const [name,size] of attrs)result.setAttribute(name,new T.BufferAttribute(new Float32Array(vertices*size),size));
  const indices=vertices<65536?new Uint16Array(elements):new Uint32Array(elements);
  // Hundreds of parts share source geometry. Transform each vertex straight
  // into its final buffer, without cloning the geometry, its groups or indices.
  const matrix=new T.Matrix4(),normalMatrix=new T.Matrix3(),point=new T.Vector3();
  const out=result.attributes;
  let first=0, next=0;
  for(const part of parts){
    const g=part.geometry;
    const {position,normal,uv}=g.attributes,count=position.count;
    matrix.multiplyMatrices(inverse,part.matrixWorld);
    for(let i=0;i<count;i++)
      point.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(out.position.array,3*(first+i));
    if(normal){
      normalMatrix.getNormalMatrix(matrix);
      for(let i=0;i<count;i++)
        point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(out.normal.array,3*(first+i));
    }
    if(uv)out.uv.array.set(uv.array,first*2);
    if(g.index){
      const data=g.index.array;
      for(let i=0;i<data.length;i++)indices[next++]=first+data[i];
    }else{
      for(let i=0;i<count;i++)indices[next++]=first+i;
    }
    first+=count;
  }
  result.setIndex(new T.BufferAttribute(indices,1));
  result.computeBoundingBox();
  return result;
}

// All dimensions are in metres. The bench surface is the common datum for the props.
function makeEnvironment(T, scene) {
  const lightModel=window.PPK_ROOM_LIGHT;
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
    // Static maps are painted once. The floor alone contains 6,000 curves
    // followed by a readback. Rasterize offscreen on the CPU to avoid waiting
    // for the active WebGL queue, especially on shared-memory mobile GPUs.
    paint(c.getContext('2d',{willReadFrequently:true}),w,h);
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
  // Keep the entire exterior out of the static room batch so it can be
  // culled together behind the fully closed, opaque wool drapes.
  const outdoor=new T.Group();
  outdoor.name='Window exterior';scene.add(outdoor);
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
      const x=rnd()*w,y=rnd()*h;ctx.strokeStyle='rgba(226,238,237,'+(.014+rnd()*.065)+')';
      ctx.lineWidth=.38+rnd()*.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1+rnd()**3*11,y+1+rnd()*3);ctx.stroke();
    }
  });
  face(wc,wy,-2.57,4.12,2.79,flat(0xe4f1ee,{map:landscape,toneMapped:false}),outdoor);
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
  const glazing=face(wc,wy,outerGlassZ,wr-wl-.083,wt-wb-.072,frostMat,outdoor);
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
  mesh(snowGeo,snowMat,wc,wb+.026,bankFrontZ-bankDepth*.5,outdoor).castShadow=false;
  box(wc,wb-.055,bankFrontZ-bankDepth*.48,wr-wl+.19,.126,bankDepth+.035,painted);
  const updateStorm=window.PPKSquall?.makeOutdoor(T,outdoor,wc,wy,outerGlassZ,rnd);
  const windowOpening=new T.Box3(v3(wl,wb,outerGlassZ),v3(wr,wt,wz+.15));
  // All movement lives in the shaders, including the near snow.
  outdoor.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;});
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
  // The tip bends more than the gas near the wick. The changing thickness
  // seen through the curved surface gives the flame a thin amber edge.
  const flameMat=new T.ShaderMaterial({
    uniforms:{bend:{value:0},heat:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`uniform float bend;varying float height,thickness;
      void main(){
        vec3 p=position;
        height=p.y/.11;
        p.x+=bend*height*height;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        thickness=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`uniform float heat;varying float height,thickness;
      void main(){
        float heart=thickness*(1.-smoothstep(.23,.89,height));
        vec3 tint=mix(vec3(1.,.43,.09),vec3(1.,.95,.58),heart);
        tint=mix(vec3(.44,.69,1.),tint,smoothstep(.02,.18,height));
        float veil=(.48+.52*thickness)*(1.-smoothstep(.72,1.,height));
        gl_FragColor=vec4(tint,veil*heat);
      }`});
  const coreMat=flat(0xfff6b6,{toneMapped:false});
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
    const wick=box(0,.158,0,.018,.018,.006,black.clone(),g);
    wick.material.emissive.setHex(0xff5616);
    const fire=new T.Group();fire.position.y=.164;g.add(fire);
    const f=lathe(0,0,0,[[.003,0],[.011,.011],[.019,.028],[.016,.043],[.011,.060],[.005,.077],[0,.110]],flameMat.clone(),fire,18);
    const heart=ball(0,.030,0,.008,.024,.007,coreMat,fire);
    f.castShadow=heart.castShadow=false;
    f.receiveShadow=heart.receiveShadow=false;
    const light=new T.PointLight(0xffa34c,2.95*s*s,range,2);
    light.position.set(x,base+.23*s,z+.025);scene.add(light);
    if(id==='cabinetLamp'||id==='lampRight'){
      // Cache the stationary wick's shadow outside the glass chimney.
      // Moving media invalidate the desk lamp separately from its flicker.
      light.castShadow=true;
      const shadow=light.shadow;
      const size=id==='lampRight'?256:192;
      shadow.mapSize.set(size,size);
      shadow.camera.near=.17;shadow.camera.far=range;shadow.camera.updateProjectionMatrix();
      shadow.bias=-.0006;shadow.normalBias=.003;
      shadow.autoUpdate=false;shadow.needsUpdate=true;
    }
    const halo=glow(x,base+.21*s,z+.01,.99*s,0xffc67a,.54);
    lamps.push({id,light,peak:light.intensity,halo,fire,wick,flame:f.material.uniforms,
      wheel:movingWheel,target:1,level:1,control:1});
    batch(housing,g);
    contact(x,base+.002,z,.41*s,.36*s);
  }
  lamp('lampLeft',-2.39,1.031,-.19,1.12,.13);
  lamp('lampRight',2.64,1.266,-.41,.95,-.29);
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
  const ceiling={target:1,level:1,control:1};
  const ember=new T.Color(0xff782e),hotBulb=bulbGlass.emissive.clone(),warmBeam=pendant.color.clone();
  let ceilingLevel=1,curtainShade=0;
  // A tapered additive shaft becomes visible only just below the pendant.
  const volumeG=new T.ConeGeometry(.90,1.96,44,1,true);
  const volumeM=new T.ShaderMaterial({uniforms:{strength:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
    vertexShader:`varying vec2 scatter;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        scatter=vec2(uv.y,dot(normalMatrix*normal,normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 scatter;uniform float strength;
      void main(){
        float a=smoothstep(.04,.88,scatter.x)*(1.-smoothstep(.84,1.,scatter.x));
        gl_FragColor=vec4(.98,.68,.39,a*.061*strength*smoothstep(.02,.95,scatter.y));
      }`});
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
      const out=mergeRoomSurfaces(T,b.items,inverse);
      const m=new T.Mesh(out,b.mat);m.castShadow=b.cast;m.receiveShadow=b.receive;
      // The merged local transform is identity. Parent pivots stay live.
      m.matrixAutoUpdate=false;
      outParent.add(m);
      for(const object of b.items){originals.add(object.geometry);object.removeFromParent();}
    }
    if(!keepPivot)group.removeFromParent();
    originals.forEach(g=>g.dispose());
  }
  const interior=window.makeRoomInterior(T,scene,{fixed,box,ball,rod,tube,cylinder,mesh,flat,material,canvas,contact});
  batch(fixed);
  let lastTime=null;
  function setCurtainShade(closure){ curtainShade=clamp(Number(closure)||0,0,1); }
  // Window-side dust and warmer particles above the work surface. A single
  // additive draw, independent of resolution. Never cast into the shadow map.
  const moteGeometry=new T.BufferGeometry(),grains=[];
  for(let i=0;i<215;i++)grains.push(-6+noise(i,5)*9,1.08+noise(i,7)*2.65,-1.46+noise(i,12)*2.6);
  moteGeometry.setAttribute('position',new T.Float32BufferAttribute(grains,3));
  const flecks=new T.Points(moteGeometry,new T.ShaderMaterial({
    uniforms:{age:{value:0},warm:{value:0},cold:{value:0}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    vertexShader:`uniform float age,warm,cold;varying vec3 light;
      void main(){
        vec3 p=position;
        float id=p.x*54.+p.z*8.;
        p+=vec3(.078*sin(age*.33+id),.125*cos(age*.25+id*2.),.038*cos(age*.71+id));
        float a=(.52+.46*sin(age*.79+id))*smoothstep(1.05,1.64,p.y);
        light=a*(vec3(.62,.44,.28)*warm*(1.-smoothstep(.2,2.9,abs(p.x)))+vec3(.24,.45,.69)*cold*(1.-smoothstep(.1,2.7,abs(p.x+3.))));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((11.+6.*sin(id))/max(.1,-mv.z),1.,4.);
      }`,
    fragmentShader:`varying vec3 light;
      void main(){gl_FragColor=vec4(light,.5*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`
  }));
  scene.add(flecks);
  function switchLight(unit,value,immediate){
    if(typeof value!=='boolean')return;
    const goal=Number(value);
    if(immediate){
      unit.control=unit.level=goal;unit.motion=null;
    }else if(unit.target!==goal){
      // Capture the visible state, including a half-turn of the wick wheel.
      unit.motion={from:unit.level,control:unit.control,age:0};
    }
    unit.target=goal;
  }
  function setLighting(values,immediate=false){
    switchLight(ceiling,values.ceilingSwitch,immediate);
    for(const lamp of lamps)switchLight(lamp,values[lamp.id],immediate);
    if(immediate)update.exposure=null;
  }
  function warmUp(unit,dt,animate){
    const move=unit.motion;
    if(!move)return;
    const bulb=unit===ceiling,on=unit.target;
    const duration=lightModel.duration(bulb,on);
    const t=animate?Math.min(duration,move.age+dt):duration;
    move.age=t;
    if(t>=duration){
      unit.level=unit.control=on;unit.motion=null;return;
    }
    const {glide}=window.PPK_ROOM_MOTION;
    unit.control=move.control+(on-move.control)*glide(t/(bulb?.135:.355),.42);
    const u=lightModel.rise(t/duration,bulb,on);
    unit.level=move.from+(on-move.from)*u;
  }
  function update(time,effects=true,camera=null){
    const animate=effects!==false;
    const dt=lastTime===null?0:clamp(time-lastTime,0,.18);
    lastTime=time;
    // Cold light from the window falls with the actual aperture as the panels meet.
    if(drapes)setCurtainShade(drapes.update(time,effects));
    interior?.update(time,effects,camera);
    warmUp(ceiling,dt,animate);
    ceilingLevel=ceiling.level;
    const opening=1-curtainShade, daylight=opening*.79+opening*opening*.21;
    // Let shadows become legible over a second. Only the steady room lights
    // affect adaptation. TV frames and moving flames must not pump exposure.
    const target=1.04+.32*(1-ceilingLevel)+.14*(1-daylight);
    if(!animate||update.exposure==null)update.exposure=target;
    else update.exposure+=(target-update.exposure)*(1-Math.exp(-dt/(target>update.exposure ? .54 : .24)));
    flecks.visible=animate&&(daylight>.03||ceilingLevel>.03);
    flecks.material.uniforms.age.value=time;
    flecks.material.uniforms.cold.value=daylight;
    flecks.material.uniforms.warm.value=ceilingLevel;
    // The hem travels slightly longer than the leading rings. Preserve the
    // backdrop until the last gap closes, but stop the storm at full travel.
    outdoor.visible=opening>0||!!drapes?.moving;
    if(outdoor.visible&&camera&&interior?.view)outdoor.visible=interior.view.intersectsBox(windowOpening);
    if(outdoor.visible)updateStorm?.(time,animate&&opening>.002);
    update.shelfPower.value=ceiling.control*.3+ceilingLevel*.7;
    toggle.rotation.x=(ceiling.control-.5)*1.34;
    const filament=Math.sqrt(ceilingLevel);
    bulbGlass.emissive.copy(ember).lerp(hotBulb,ceilingLevel);
    pendant.color.copy(ember).lerp(warmBeam,filament);
    pendant.intensity=36*ceilingLevel;
    warmBounce.intensity=4.6*ceilingLevel;
    bulbGlass.emissiveIntensity=3.2*filament;
    inside.emissiveIntensity=.67*filament;
    pendantGlow.material.opacity=.46*filament;
    pendantGlow.visible=ceilingLevel>.002;
    volumeM.uniforms.strength.value=ceilingLevel;
    volume.visible=animate&&ceilingLevel>.006;
    coldBounce.intensity=.08+4.32*daylight;
    windowLight.intensity=.018+.66*daylight;
    fill.intensity=.032+.15*daylight+.24*ceilingLevel;
    ambient.intensity=.08+.21*daylight+.24*ceilingLevel;
    for(let i=0;i<lamps.length;i++){
      const lamp=lamps[i];
      warmUp(lamp,dt,animate);
      const wave=animate?lightModel.draft(time,i):0;
      const heat=Math.sqrt(lamp.level);
      lamp.wheel.rotation.z=(1-lamp.control)*2.5;
      lamp.wick.position.y=.153+.005*lamp.control;
      lamp.fire.visible=lamp.level>.007;
      const flare=lamp.motion&&lamp.target?(1-lamp.motion.from)*Math.sin(Math.PI*lamp.level)**2*.23:0;
      lamp.fire.scale.set(.52+.48*lamp.level,.035+heat*(1+wave*.16)+flare,.63+.37*lamp.level);
      lamp.fire.rotation.z=wave*.066;
      lamp.flame.bend.value=wave*.017;
      lamp.flame.heat.value=heat;
      lamp.wick.material.emissiveIntensity=.74*heat+.32*Math.abs(lamp.control-lamp.level);
      lamp.fire.position.y=.155+.009*lamp.level;
      lamp.light.color.setRGB(1,.17+.215*heat,.034+.046*heat);
      lamp.light.intensity=lamp.peak*lamp.level*(.93+wave*.084+flare*.55);
      lamp.halo.visible=lamp.level>.005;
      lamp.halo.material.opacity=.6*heat*(1+wave*.16+flare);
    }
  }
  // Public environment controls are shared by the live renderer and offline baker.
  const drapes=window.makeRoomCurtains?.(T,scene);
  if(drapes)roomControls.curtains=drapes.object;
  update.deskShadow=lamps.find(lamp=>lamp.id==='lampRight').light.shadow;
  update.objects=roomControls;
  update.shelfPower={value:ceilingLevel};
  update.moving=()=>!!ceiling.motion||!!drapes?.moving||lamps.some(lamp=>!!lamp.motion);
  update.batchStatic=group=>batch(group,group,true);
  update.curtains=drapes;
  update.windowOpening=windowOpening;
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

// Equipment on the workbench. Front faces point towards +Z.
const isDrivePart=id=>id==='disks'||id==='floppy'||id.startsWith('disk-');
function makeProps(T, scene) {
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
  // The wooden cabinet wraps around a recessed CRT. The nickel rails
  // and woven speaker stay separate from the curved glass and controls.
  const vhs=window.PPKVHS;
  const stock=canvas=>{
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    // Printed legends, badges and keys only reflect incident light.
    return enamel(tex);
  };
  const lip=m(0xba9d68,.48,.42);
  const trimWood=m(0x653924,.66);
  body(tv,.696,.641,.468,.378,1.173,.026,.025,ink);
  front(tv,.696,.641,.483,.363,1.146,stock(vhs.tuner));
  body(tv,-.18,.134,.477,1.336,.106,.022,.012,ink);
  front(tv,-.18,.134,.49,1.322,.094,stock(vhs.badge));
  for(const x of [-.897,.493,.888])body(tv,x,.637,.468,.012,1.118,.017,.004,lip);
  for(const y of [.04,1.219]){
    body(tv,-.009,y,.469,1.774,.011,.014,.003,lip);
    body(tv,0,y,.19,1.909,.05,.535,.013,trimWood);
  }
  for(const y of [.225,1.071]){
    body(tv,-.18,y,.514,1.207,.009,.012,.002,brass);
  }
  for(let n=0;n<12;n++){
    const y=.141+n*.041;
    body(tv,.696,y,.489,.29,.012,.014,.002,graphite);
    body(tv,.696,y+.005,.497,.287,.002,.003,0,brass);
  }
  for(const side of [-1,1]){
    for(const z of [-.059,.345]) body(tv,side*.944,.63,z,.023,1.163,.041,.008,trimWood);
    for(const y of [.151,1.1])for(const x of [-.863,.863])
      wheel(tv,x,y,.482,.009,.008,metal);
  }
  // Heat slots and case bolts are batched with the shell.
  for(let i=0;i<34;i++)body(tv,(i-16.5)*.043,1.258,.11,.016,.005,.192,0,rubber);
  const powerJewel=wheel(tv,.819,.589,.494,.014,.011,glow(0xff9a47));
  body(tv,.692,.638,.485,.26,.004,.004,0,brass);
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
  for(const [dial,x,y,z,r] of [[tv,.691,1.019,.518,.078],[volume,0,0,.004,.056]]){
    for(let i=0;i<26;i++){
      const a=i/26*2*Math.PI;
      const rib=body(dial,x+Math.cos(a)*r,y+Math.sin(a)*r,z,.005,.006,.051,0,bezel);
      rib.rotation.z=a;
    }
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
  for(const side of [-1,1]){
    body(vcr,side*.946,.149,-.005,.035,.23,1.04,.009,ink);
    for(let k=0;k<16;k++)body(vcr,side*.966,.17,-.37+k*.037,.008,.102,.017,0,rubber);
    body(vcr,side*.913,.021,-.305,.084,.042,.151,.008,rubber);
  }
  for(const y of [.027,.262])body(vcr,0,y,.517,1.895,.009,.013,.002,brass);
  // Two recessed guide tracks and a pair of flanged feed rollers.
  for(const side of [-1,1]){
    const x=inletX+side*.331;
    body(vcr,x,.099,.311,.049,.015,.405,.003,metal);
    body(vcr,x,.105,.311,.022,.005,.405,0,ink);
    wheel(vcr,x,.159,.372,.026,.066,rubber).rotation.x=Math.PI/2;
    wheel(vcr,x,.192,.372,.024,.006,brass).rotation.x=Math.PI/2;
    for(const dx of [.009,.025])body(vcr,x+side*dx,.153,.477,.004,.083,.012,0,graphite);
  }
  const fascia=new T.Shape();
  fascia.moveTo(-.945,.034);fascia.lineTo(.945,.034);fascia.lineTo(.945,.260);fascia.lineTo(-.945,.260);fascia.closePath();
  const cut=new T.Path();
  cut.moveTo(inletLeft,inletBottom);cut.lineTo(inletLeft,inletTop);cut.lineTo(inletRight,inletTop);cut.lineTo(inletRight,inletBottom);cut.closePath();
  fascia.holes.push(cut);
  const fasciaGeometry=new T.ShapeGeometry(fascia);
  const fasciaPos=fasciaGeometry.attributes.position, fasciaUV=fasciaGeometry.attributes.uv;
  for(let i=0;i<fasciaPos.count;i++)fasciaUV.setXY(i,(fasciaPos.getX(i)+.945)/1.89,(fasciaPos.getY(i)-.034)/.226);
  mesh(vcr,fasciaGeometry,stock(vhs.trim),0,0,inletZ);
  // The shutter pivots at its upper edge; the cassette travels horizontally under it.
  const door=new T.Group();door.position.set(inletX,inletTop-.004,inletZ-.005);vcr.add(door);
  const doorFace=body(door,0,-.064,0,.704,.127,.007,.004,graphite);
  doorFace.userData.articulated=true;
  front(door,0,-.064,.004,.692,.116,stock(vhs.door)).userData.articulated=true;
  for(const sign of [-1,1]){
    const pin=wheel(door,sign*.339,-.006,-.001,.008,.023,brass);
    pin.rotation.y=Math.PI/2;pin.userData.articulated=true;
    body(vcr,inletX+sign*.362,.15,.519,.01,.151,.01,.002,bezel);
  }
  const screenLED=vhs.meter(), counter=new T.CanvasTexture(screenLED.canvas);
  counter.colorSpace=T.SRGBColorSpace;counter.generateMipmaps=false;counter.minFilter=T.LinearFilter;
  body(vcr,.358,.152,.527,.414,.111,.018,.005,rubber);
  const timerGlass=front(vcr,.358,.152,.539,.384,.083,lightMat(counter));
  timerGlass.material.color.setScalar(.52);
  const switches=vhs.controls(),caps={};
  for(const id of vhs.faces){
    const cap=caps[id]=register(id,0,0,0);
    vcr.add(cap);cap.position.set((vhs.keys[id]-945)*.001,.152,.547);
    cap.userData.tooltipAnchor=new T.Vector3(0,0,.021);
    body(cap,0,0,0,.137,.103,.044,.008,id==='vhsEject'?m(0xad4821,.54):graphite).userData.articulated=true;
    front(cap,0,0,.0225,.131,.094,stock(vhs.caps[id])).userData.articulated=true;
    body(vcr,cap.position.x,.15,.523,.154,.12,.009,.004,rubber);
  }
  function applyStroke(id,depth){
    const cap=caps[id];
    cap.position.z=.547-.022*depth;
    cap.position.y=.152-.006*depth;
    cap.rotation.x=(1-depth)*-.091;
  }
  function setVhsKey(id,down,snap){
    switches.press(id,down,!snap);
    if(snap)applyStroke(id,+down);
  }
  let windDirection=0;
  function setWindKey(direction,snap=false){
    windDirection=direction;
    setVhsKey('rewind',direction<0,snap);
    setVhsKey('forward',direction>0,snap);
  }
  function setCounter(media,activity){
    if(screenLED.update(media,activity,windDirection))counter.needsUpdate=true;
    powerJewel.material.color.setHex(media&&!media.paused?0x8befb2:0xff9a47);
  }
  // The runners pass 2 mm above the neighbouring cassette on the bench.
  // Leave 11 mm above the label for the fully raised shutter and its hinge.
  const slot=vcr.localToWorld(new T.Vector3(inletX,.161,inletZ));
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
  const disk=window.PPKDiskModel({T,scene,terminal,register,mesh});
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
  const cradle=slot.clone().addScaledVector(railAxis,.377);
  const desks={};
  for(const id of ['tape1','tape2']){
    const tape=objects[id];
    desks[id]={position:tape.position.clone(),rotation:tape.quaternion.clone(),hover:0};
  }
  transport.pickup=id=>{desks[id].hover=objects[id].position.y-desks[id].position.y;};
  transport.poseTape=(id,phase)=>{
    const tape=objects[id],desk=desks[id];
    const {reach,lift,gate,offset}=vhs.pose(phase);
    tape.visible=phase<1;
    if(phase<.36){
      // Stay above the other cassette until both runners align with the mouth.
      tape.position.lerpVectors(desk.position,cradle,reach);
      tape.position.y=desk.position.y+desk.hover+(cradle.y-desk.position.y-desk.hover)*reach+.188*lift;
      tape.position.z+=.029*lift;
      tape.quaternion.slerpQuaternions(desk.rotation,vcr.quaternion,reach);
      tape.rotateX(.13*lift);tape.rotateZ((id==='tape1'?.06:-.055)*lift);
    }else{
      desk.hover=0;
      tape.quaternion.copy(vcr.quaternion);
      tape.position.copy(slot).addScaledVector(railAxis,offset);
    }
    return 1.568*gate;
  };
  // Portable set with a steel liner, separately hinged door, spring keys,
  // knurled dial and vented end caps. Static pieces join the normal batch.
  // Split the angle between the two seats. From the left the dial used to
  // obscure the stop key and the row of buttons was almost edge-on.
  const radio=register('radio',-3.1,benchSurface,-.21,.16);
  radio.userData.tooltipAnchor=new T.Vector3(-.26,.31,.211);
  const deck=window.PPKRadio;
  const radioFace=deck.face('3d'),deckMap=new T.CanvasTexture(radioFace.canvas);
  deckMap.colorSpace=T.SRGBColorSpace;
  deckMap.anisotropy=4;
  const enamelCase=m(0x3e544b,.61,.16),caseTrim=m(0xad9b77,.48,.35);
  // Limit direct illumination of the ink. The oil lamp sits very close
  // to the right of the machine, outside the lamp's TV shadow frustum.
  const panel=new T.MeshStandardMaterial({map:deckMap,roughness:.96,color:0xc2bdb5});
  panel.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight = min(outgoingLight, diffuseColor.rgb * 5.2 + vec3(.009));\n#include <opaque_fragment>');
  };
  // Crop the shared drawing in UV space. The door, speaker, VU meter and
  // key tops use the same texture instance without extra uploads per frame.
  const deckX=u=>.000798*(u-500),deckY=v=>.25+.000798*(280-v);
  function facePatch(group,x,y,z,u,v,w,h,round=false){
    const gw=w*.000798,gh=h*.000798;
    const g=round?new T.CircleGeometry(gw/2,36):new T.PlaneGeometry(gw,gh);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(u+w*uv.getX(i))/1000,1-(v+h*(1-uv.getY(i)))/560);
    }
    const p=mesh(group,g,panel,x,y,z);p.castShadow=false;return p;
  }
  function lettering(u,v,w,h,z){
    return facePatch(radio,deckX(u+w/2),deckY(v+h/2),z,u,v,w,h);
  }
  body(radio,0,.25,-.049,.768,.416,.34,.036,dark);
  body(radio,0,.25,-.026,.808,.448,.371,.032,enamelCase);
  body(radio,0,.25,-.171,.811,.451,.013,.028,rubber);
  body(radio,0,.25,.147,.809,.452,.018,.028,caseTrim);
  body(radio,0,.25,.168,.806,.45,.028,.021,ink);
  for(const side of [-1,1]){
    const x=side*.406;
    body(radio,x,.264,-.021,.014,.3,.241,.006,graphite);
    for(let j=0;j<12;j++){
      const y=.158+j*.017;
      body(radio,x+side*.009,y,-.021,.004,.012,.197,0,rubber);
      body(radio,x+side*.011,y+.005,-.021,.006,.003,.198,0,enamelCase);
    }
    for(const z of [-.112,.07]){
      const screw=wheel(radio,x+side*.011,.389,z,.009,.006,metal);screw.rotation.y=side*Math.PI/2;
    }
    const a=side*.316;
    body(radio,a,.014,0,.115,.028,.273,.009,rubber);
    body(radio,a,.478,-.027,.058,.033,.074,.009,graphite);
    body(radio,a,.516,-.027,.024,.094,.048,.006,enamelCase);
    wheel(radio,a,.488,.003,.014,.018,caseTrim);
    wheel(radio,a,.488,.014,.006,.006,ink);
    for(let i=0;i<10;i++)body(radio,side*(.142+.013*i),.475,-.034,.006,.002,.138,0,ink);
  }
  body(radio,0,.56,-.027,.657,.029,.052,.008,caseTrim);
  body(radio,0,.56,-.027,.466,.044,.069,.012,rubber);
  for(let i=-10;i<=10;i++)body(radio,i*.02,.553,.007,.006,.024,.005,0,graphite);
  // The removable rear shell has its own gasket and a folded metal lip.
  body(radio,0,.25,-.139,.814,.454,.006,.029,rubber);
  body(radio,0,.25,-.134,.814,.453,.004,.029,caseTrim);
  body(radio,0,.25,.123,.811,.451,.007,.024,rubber);
  body(radio,0,.479,.070,.774,.003,.004,0,graphite);
  for(const sign of [-1,1]){
    const x=sign*.316;
    body(radio,x,.477,-.027,.074,.013,.087,.007,caseTrim);
    body(radio,x,.518,-.052,.030,.091,.007,.004,brass);
    body(radio,x,.546,.001,.025,.048,.009,.005,graphite);
    wheel(radio,x,.548,.008,.009,.006,caseTrim);
    for(const z of [-.059,.006]){
      const cap=wheel(radio,x+sign*.026,.484,z,.006,.004,metal);
      cap.rotation.x=-Math.PI*.5;
    }
    body(radio,.241*sign,.56,-.027,.012,.046,.070,.006,brass);
    body(radio,.315*sign,.021,.111,.094,.018,.036,.004,graphite);
    body(radio,sign*.413,.083,-.022,.009,.062,.214,.005,rubber);
    for(const z of [-.083,-.019]){
      const g=wheel(radio,sign*.420,.082,z,.022,.010,caseTrim);
      const h=wheel(radio,sign*.425,.082,z,.015,.006,ink);
      const hole=wheel(radio,sign*.429,.082,z,.009,.005,rubber);
      for(const q of [g,h,hole])q.rotation.y=Math.PI/2;
    }
    for(let i=0;i<5;i++)body(radio,sign*.419,.082,.021+i*.011,.004,.034,.004,0,graphite);
  }
  // Engraving on the top deck is legible from the high, left-hand seat.
  const maker=image(480,136,(c,w,h)=>{
    c.fillStyle='#bba87f';c.fillRect(0,0,w,h);
    c.fillStyle='#302f27';c.fillRect(7,7,w-14,h-14);
    c.fillStyle='#a95432';c.fillRect(19,18,16,101);
    text(c,'ВОЛНА  /  МК–01',57,50,43,'#e1d7b6','left','monospace','bold');
    text(c,'6 В    •    №  076–413',57,96,26,'#d7c391');
    grain(c,w,h,520);
  });
  body(radio,.024,.476,.017,.19,.004,.061,.0015,graphite);
  top(radio,.024,.479,.017,.184,.054,enamel(maker));
  for(let i=0;i<14;i++){
    body(radio,-.124+i*.019,.475,-.096,.009,.004,.049,0,rubber);
    body(radio,-.124+i*.019,.477,-.071,.009,.002,.003,0,metal);
  }
  // A real recess in the fascia beneath the cassette window.
  lettering(0,0,1000,78,.183);lettering(0,78,344,248,.183);
  lettering(732,78,268,248,.183);lettering(0,326,1000,234,.183);
  body(radio,deckX(174),deckY(201),.192,.221,.204,.023,.009,ink);
  lettering(40,78,269,246,.204);
  for(let j=0;j<5;j++){
    const y=deckY(114+j*43);
    body(radio,deckX(174),y,.206,.204,.004,.005,0,graphite);
    body(radio,deckX(174),y+.002,.208,.204,.001,.002,0,caseTrim);
  }
  body(radio,deckX(854),deckY(116),.193,.172,.138,.024,.009,graphite);
  lettering(751,35,206,163,.206);
  body(radio,deckX(854),deckY(247),.188,.167,.058,.018,.006,ink);
  // Only the small running counter has a backlight. Keep the analogue
  // meter, speaker and keys on the passive material even during playback.
  const radioCounter=lettering(751,214,206,66,.198);
  radioCounter.material=panel.clone();
  radioCounter.material.emissiveMap=deckMap;
  radioCounter.material.emissive.set(0xffffff);
  radioCounter.material.emissiveIntensity=0;
  // Empty bay, axles and reading head are fixed. The moving cassette
  // is carried in the front pocket independently of the smoked glass.
  lettering(344,78,388,248,.184);
  for(const x of [453,623]){
    wheel(radio,deckX(x),deckY(205),.187,.019,.005,graphite);
    wheel(radio,deckX(x),deckY(205),.191,.010,.004,caseTrim);
    wheel(radio,deckX(x),deckY(205),.194,.005,.004,ink);
  }
  body(radio,deckX(538),deckY(281),.189,.048,.027,.009,.003,metal);
  body(radio,deckX(538),deckY(279),.195,.017,.019,.005,.002,ink);
  const piano=['back','play','forward','pause','stop'],buttons=[];
  body(radio,deckX(386),deckY(470),.184,.553,.081,.002,0,rubber);
  let doorHinge,carrier,printMap,lastPrint=null,printStep=-1;
  const drums=[];
  const pitch=.000798;
  // Keep the label out of the expensive face texture. Only the winding
  // radii change it, at most once per visible half-pixel of tape.
  function plate(texture){
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const finish=panel.clone();
    finish.map=texture;
    finish.onBeforeCompile=panel.onBeforeCompile;
    return finish;
  }
  function fitTransport(){
    radio.userData.highlightMeshes=[];
    radio.traverse(o=>{if(o.isMesh)radio.userData.highlightMeshes.push(o);});
    function mount(id,x,y,z){
      const o=new T.Group();o.name='deck-'+id;o.position.set(x,y,z);
      radio.add(o);objects[o.name]=o;return o;
    }
    for(const [i,name] of piano.entries()){
      const u=44+i*137;
      const key=mount(name,deckX(u+67),deckY(470),.202);
      const shell=name==='play'?m(0xcd5d27,.62):aged;
      body(key,0,0,0,.104,.067,.041,.005,shell);
      body(key,0,-.027,.017,.093,.003,.005,0,graphite);
      facePatch(key,0,.001,.021,u+2,424,130,80);
      key.userData.tooltipAnchor=new T.Vector3(0,0,.021);
      buttons.push({key,name});
    }
    const knob=mount('volume',deckX(855),deckY(402),.184);
    wheel(knob,0,0,.011,.068,.018,caseTrim);
    wheel(knob,0,0,.037,.061,.055,ink);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      body(knob,.06*Math.sin(a),.06*Math.cos(a),.039,.006,.006,.046,0,graphite);
    }
    wheel(knob,0,0,.064,.061,.005,caseTrim);
    facePatch(knob,0,0,.067,779,326,152,152,true);
    knob.userData.tooltipAnchor=new T.Vector3(0,0,.066);
    doorHinge=mount('door',deckX(538),deckY(326),.197);
    // Construct the movable bezel from four rails, leaving the view into
    // the cassette open. The clear face neither writes depth nor casts a
    // rectangular shadow across the interior.
    body(doorHinge,0,.189,.041,.308,.018,.017,.004,caseTrim);
    body(doorHinge,0,.011,.041,.308,.022,.017,.004,graphite);
    body(doorHinge,0,.189,.052,.082,.009,.006,.003,ink);
    for(let i=-5;i<=5;i++)body(doorHinge,i*.006,.199,.043,.003,.002,.009,0,graphite);
    for(const side of [-1,1]){
      body(doorHinge,side*.146,.100,.042,.016,.17,.016,.003,caseTrim);
      body(doorHinge,side*.143,.092,.019,.009,.169,.041,.002,graphite);
      body(doorHinge,side*.148,.092,.004,.006,.168,.006,0,metal);
      body(doorHinge,side*.142,.089,.009,.006,.106,.009,0,rubber);
      for(const x of [.083,.125]){
        wheel(doorHinge,side*x,.006,.041,.009,.045,ink).rotation.y=Math.PI/2;
      }
      wheel(doorHinge,side*.105,.006,.041,.010,.030,brass).rotation.y=Math.PI/2;
      wheel(doorHinge,side*.149,.063,.017,.007,.007,brass).rotation.y=Math.PI/2;
    }
    const pane=plate(new T.CanvasTexture(deck.facets.door));
    pane.transparent=true;pane.depthWrite=false;pane.side=T.DoubleSide;
    const lens=front(doorHinge,0,.099,.051,388*pitch,248*pitch,pane);
    lens.receiveShadow=false;
    doorHinge.userData.tooltipAnchor=new T.Vector3(0,.098,.052);
    batch(doorHinge);batch(knob);
    carrier=new T.Group();carrier.name='Volna • carrier';
    doorHinge.add(carrier);carrier.visible=false;
    body(carrier,0,0,0,.277,.160,.034,.007,graphite);
    printMap=image(513,294,()=>{});
    front(carrier,0,0,.0175,342*pitch,196*pitch,plate(printMap));
    const spindle=plate(new T.CanvasTexture(deck.facets.spool));
    for(let i=0;i<2;i++){
      const x=(i?85:-85)*pitch;
      wheel(carrier,x,-5*pitch,.0186,39*pitch,.002,rubber);
      const disc=mesh(carrier,new T.CircleGeometry(39*pitch,32),spindle,x,-5*pitch,.020);
      disc.castShadow=false;drums.push(disc);
      wheel(carrier,x,-5*pitch,.021,.0045,.002,caseTrim);
    }
  }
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
    const tex=image(513,294,c=>{
      c.scale(1.5,1.5);deck.drawTape(c,'audio'+i);
    });
    top(o,0,.025,0,.334,.199,enamel(tex));
    seatCassette(o,.34,audioThickness,.212,.008);
    o.userData.labelMap=tex;
    return o;
  };
  tapeAudio(1,-.21,.792,.021);tapeAudio(2,-2.12,.782,-.026);
  // Keep the playable tape in front of its deck from both camera bearings,
  // including 16:10 displays where it used to land outside the right rim.
  tapeAudio(3,-3.04,.628,.11);
  const cassettes=['audio1','audio2','audio3'].map(id=>{
    const mesh=objects[id];
    return {id,mesh,pos:mesh.position.clone(),q:mesh.quaternion.clone(),last:0};
  });
  // The door rotates about its lower edge. At full tilt, bring the
  // cassette over the opening before lowering it into the guides.
  // Keep the label facing the elevated bench camera as the runners open.
  const openAngle=37*Math.PI/180;
  const railPoint=new T.Vector3(),axisX=new T.Vector3(1,0,0),railRotation=new T.Quaternion();
  function audioTransport(){
    for(const {key,name} of buttons){
      const f=deck.keyDepth(name);
      key.position.z=.203-.016*f;
      key.position.y=deckY(470)-.006*f;
      key.rotation.x=-.19+.23*f;
    }
    const {open,f,tape,pack}=deck.mechanics(),angle=openAngle*open;
    doorHinge.rotation.x=angle;
    const {glide}=window.PPK_ROOM_MOTION;
    carrier.visible=!!tape&&f>=.59;
    if(carrier.visible){
      const slide=glide((f-.59)/.217,.39);
      carrier.position.set(0,.099+.176*(1-slide),.019);
      const step=Math.round(pack.left*2);
      if(lastPrint!==tape||printStep!==step){
        const c=printMap.image.getContext('2d');
        c.setTransform(1.5,0,0,1.5,0,0);
        deck.facets.cassette(c,tape,pack,false);
        printMap.needsUpdate=true;
        lastPrint=tape;printStep=step;
      }
      for(let i=0;i<2;i++)drums[i].rotation.z=-pack.angles[i];
    }
    for(const c of cassettes){
      const p=deck.travel(c.id);if(p===c.last)continue;
      // Refresh the cached shadow at lift-off and at the carrier, without
      // redrawing every room light for every frame of the animation.
      if((p<.12)!==(c.last<.12)||(p<.59)!==(c.last<.59))window.roomScene?.refreshRadio(true);
      // When the cassette leaves its guides it keeps its wound position.
      if(c.id==='audio3'&&p<.59&&c.last>=.59){
        const label=c.mesh.userData.labelMap;
        const ctx=label.image.getContext('2d');
        ctx.clearRect(0,0,342,196);
        deck.drawTape(ctx,c.id);
        label.needsUpdate=true;
      }
      c.last=p;c.mesh.visible=p<.59;
      if(!c.mesh.visible)continue;
      const approach=glide(p/.59,.38),turn=glide((p-.062)/.519,.42);
      // The shell meets the top of the rails before changing parent.
      railPoint.set(0,.275,.019).applyAxisAngle(axisX,angle).add(doorHinge.position);
      radio.localToWorld(railPoint);
      c.mesh.position.lerpVectors(c.pos,railPoint,approach);
      const lift=glide(p/.288)-glide((p-.246)/.344);
      c.mesh.position.y+=.32*lift;
      c.mesh.position.z+=.118*lift;
      railRotation.setFromAxisAngle(axisX,Math.PI/2+angle).premultiply(radio.quaternion);
      c.mesh.quaternion.slerpQuaternions(c.q,railRotation,turn);
      c.mesh.rotateZ(-.072*lift);
      c.mesh.scale.setScalar(1-.19*turn);
    }
  }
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
      const g=mergeRoomSurfaces(T,list,inverse);
      for(const part of list)part.removeFromParent();
      const combined=mesh(group,g,list[0].material,0,0,0);combined.castShadow=list[0].castShadow;combined.receiveShadow=list[0].receiveShadow;
      combined.matrixAutoUpdate=false;
    }
  }
  batch(volume);
  for(const [id,group] of Object.entries(objects))if(!isDrivePart(id))batch(group);
  fitTransport();
  // Small phosphor spill bridges the self-lit glass and the metal beneath it.
  const spill=new T.PointLight(0xffffff,2.35,4.6,2);
  spill.color.setRGB(.49,.90,.84);spill.position.set(-.77,1.91,.63);scene.add(spill);
  const phosphorSample=[.49,.90,.84,2.35,0,0];
  const termSpill=new T.PointLight(0x8eb389,0,1.3,2);scene.add(termSpill);termSpill.position.set(1.16,1.57,.28);
  const terminalLight=makeViadeylLight();
  function update(time,effects=true,video=null){
    if(booting)termSpill.color.setHex(0x8eb389);
    else {
      const bridge=window.PPKViadeylBridge;
      const glow=terminalLight.update(bridge,effects,performance.now());
      termSpill.intensity=glow?.035:0;
      if(glow){
        termSpill.color.setRGB(glow[0]/255,glow[1]/255,glow[2]/255,T.SRGBColorSpace);
        bootLed.material.color.copy(termSpill.color).multiplyScalar(.52);
      }else bootLed.material.color.setHex(0x26312a);
    }
    switches.update(applyStroke);
    audioTransport();
    if(radioFace.update())deckMap.needsUpdate=true;
    radioCounter.material.emissiveIntensity=deck.playing()?.24:0;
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
    // A paused image is sampled only on seek. Even in still mode a black
    // frame must not cast the standby test card's light onto the bench.
    window.PPK_PHOSPHOR?.sample(video,phosphorSample,effects||!!video?.paused);
    spill.color.setRGB(phosphorSample[0],phosphorSample[1],phosphorSample[2]);
    spill.position.set(-.77+phosphorSample[4],1.91+phosphorSample[5],.63);
    spill.intensity=phosphorSample[3];
  }
  function moving(){
    return switches.moving();
  }
  return {objects,disk,screen,setBoot,terminalScreen,slot,transport,setWindKey,setVhsKey,screenLight:spill,update,moving};
}

function hardwareRenderer(canvas) {
  'use strict';
  let renderer;
  try {
    renderer = new window.THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance', alpha:false});
  } catch (error) {
    return null;
  }
  // Software emulation may expose WebGL but spend seconds compiling this room.
  // Choose the photographed room before allocating its 3D meshes and textures.
  const gl=renderer.getContext();
  const rendererInfo=gl.getExtension('WEBGL_debug_renderer_info');
  if(rendererInfo && /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL))){
    renderer.dispose();renderer.forceContextLoss();
    return null;
  }
  return renderer;
}

// Probe a fresh surface first: browsers without hardware WebGL can simply
// resume the full photographed room, keeping all playback and game state.
function resumeHardwareRoom(previous){
  const replacement=previous.canvas.cloneNode(false);
  const renderer=hardwareRenderer(replacement);
  if(!renderer)return;
  previous.dispose();
  previous.canvas.replaceWith(replacement);
  startInteractiveRoom(renderer,previous);
}

function startInteractiveRoom(restoredRenderer,previous) {
  'use strict';
  const T = window.THREE;
  const canvas = document.getElementById('room-canvas');
  const game = window.roomGame;
  const lowPower=game.lowPower?.();
  const renderer=lowPower?null:restoredRenderer||hardwareRenderer(canvas);
  if(!renderer){
    window.roomScene=window.buildRoomFallback(canvas,lowPower?resumeHardwareRoom:null);
    game.ready();
    return;
  }
  const inputs=new AbortController();
  const onCanvas=(event,listener,options)=>canvas.addEventListener(event,listener,{...options,signal:inputs.signal});
  window.PPKPictures?.start();
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene();
  // The world origin is fixed. Avoid forcing every static batch to multiply
  // its world matrix every frame. Articulated descendants still update.
  scene.matrixAutoUpdate=false;
  const camera = new T.PerspectiveCamera(40, 1, .05, 80);
  const updateRoom = makeEnvironment(T, scene);
  const props = makeProps(T, scene);
  const station = window.makeEvoStation(T,scene);
  const cabinet=window.makeCabinetModel(T,scene,updateRoom);
  const {screen,slot} = props;
  const objects={...props.objects,...updateRoom.objects,...station.objects,...cabinet.objects};
  const ray = new T.Raycaster();
  const normalized = new T.Vector2();
  const isAntenna=id=>id==='antennaLeft'||id==='antennaRight';
  const isEvoKey=id=>/^key[1-7]$/.test(id);
  const subjects=Object.entries(objects).filter(([id])=>id!=='evo');
  const cabinetIds=new Set(Object.keys(cabinet.objects));
  const cabinetRoots=Object.values(cabinet.objects);
  const pickGroups=new Set(Object.entries(objects).filter(([id])=>!cabinetIds.has(id)).map(([,o])=>o));
  const pickRoots=[...pickGroups].filter(group=>{
    for(let parent=group.parent;parent && parent!==scene;parent=parent.parent){
      if(pickGroups.has(parent))return false;
    }
    return true;
  });
  // Pick the actual deck hierarchy from both seats. The door, keys and dial
  // are children of radio, so they must not be raycast a second time.
  const bayPickRoots=[objects.evo,objects.dataCup,objects.lampEvo,objects.lampLeft,
    objects.radio,objects.audio1,objects.audio2,objects.audio3];

  const homes = {}, highlight = {}, levels = {};
  const portable = ['tape1','tape2','tablet'];
  const screenIdle = screen.material;
  const clock={value:0}, crtEffects={value:1};
  let quality=1, suspended=false, frameId=0, lastDraw=0;
  let autoFallback=false, samplingSince=0, sampleFrames=0, slowWindows=0, sampleAfter=Infinity;
  let boot=false, shot=null;
  let framing, bayFraming, cabinetFraming;
  let cabinetOpen=false,cabinetProgress=0,cabinetMove=null;
  let bayOpen=false, bayProgress=0, bayMove=null;
  const timing=window.PPK_ROOM_MOTION,drive=window.PPKDiskDrive;
  let settling=false;
  let dialAngle=objects.volume.rotation.z;
  let evoAccepted=false, evoProgress=0, evoMove=null;
  let changed=true;
  let pendingPresentation=null;
  let effects=true, hovered=null, inserted=null, video=null, videoMat=null, videoMap=null;
  let diskShadowStep=-1,diskShadowPage=-1;
  let down=null, yaw=0, prev=0, time=0, started=false, antennaShadowAt=0;
  const pan = new T.Vector2(), target = new T.Vector3();
  for(const [id, group] of subjects) {
    homes[id]=group.position.clone(); levels[id]=0;
    highlight[id]=[];
    const materials = new Map();
    function independent(mat) {
      if(!mat.emissive||mat.userData.roomIndicator) return mat;
      if(materials.has(mat)) return materials.get(mat);
      const copy=mat.clone();
      // Three's Material.clone() omits the ink shader on the face and key tops.
      if(id==='radio'||id.startsWith('deck-'))copy.onBeforeCompile=mat.onBeforeCompile;
      materials.set(mat,copy);
      highlight[id].push([copy,mat.color.clone()]);
      return copy;
    }
    group.userData.action=id;
    if(isEvoKey(id)||isDrivePart(id))continue;
    const applyHighlight=o=>{
      if(o.isMesh && o!==screen) o.material=Array.isArray(o.material)?o.material.map(independent):independent(o.material);
    };
    if(group.userData.highlightMeshes)group.userData.highlightMeshes.forEach(applyHighlight);
    else group.traverse(applyHighlight);
  }
  // Keep the same render target across both ends of a camera move. Changing
  // its size mid-turn forces the driver to rebuild the depth and MSAA buffers.
  function fitSurface(w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight){
    const pixelRatio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2764800/(w*h)))*quality;
    if(renderer.getPixelRatio()!==pixelRatio||canvas.width!==Math.floor(w*pixelRatio)||canvas.height!==Math.floor(h*pixelRatio)){
      renderer.setDrawingBufferSize(w,h,pixelRatio);
    }
  }
  // The room has many small, local lights. The stock shader evaluates
  // the full physical BRDF even when attenuation has reached exactly zero.
  // Keep the original shadow, emissive and custom display shaders intact.
  const lightChunk=T.ShaderChunk.lights_fragment_begin.replaceAll(
    'RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,'
  );
  function lightLocalSurfaces(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lightChunk);
  }
  scene.traverse(node=>{
    if(!node.isMesh)return;
    for(const material of [].concat(node.material)){
      if(material?.isMeshStandardMaterial&&material.onBeforeCompile===T.Material.prototype.onBeforeCompile)
        material.onBeforeCompile=lightLocalSurfaces;
    }
  });
  const homeAim = new T.Vector3();
  let surface;
  function resize() {
    surface=canvas.getBoundingClientRect();
    const w=canvas.clientWidth||innerWidth, h=canvas.clientHeight||innerHeight;
    const ratio=w/h;
    camera.aspect=ratio;
    framing=window.PPK_ROOM_VIEW(ratio);
    // Re-centre the live camera a little towards the station so the whole
    // projection is in frame. Photographic masks retain their own framing.
    if(ratio>=.92){
      framing.x-=.37;framing.eyeX-=.37;
      framing.fov=360/Math.PI*Math.atan(Math.tan(framing.fov*Math.PI/360)*1.09);
    }
    bayFraming=window.PPK_EVO_VIEW(ratio);
    if(ratio>=1.15)bayFraming.fov+=2.5;
    cabinetFraming=window.PPK_CABINET_VIEW(ratio);
    camera.fov=T.MathUtils.lerp(framing.fov,bayFraming.fov,bayProgress);
    homeAim.set(framing.x,framing.y,framing.z);
    fitSurface(w,h);
    changed=true;
    camera.updateProjectionMatrix();
    if(!started) {camera.position.set(framing.eyeX,framing.eyeY,framing.eyeZ);target.copy(homeAim);camera.lookAt(target);}
    else if(shot?.id==='terminal'&&!shot.finish){
      // A phone can rotate while the room render loop is suspended.
      // Rebase the return rail on the new glass aperture before leaving.
      updateView(performance.now(),0,true);
      camera.updateMatrixWorld(true);
    }
  }
  resize();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  const deckPoint=new T.Vector3();
  function nearbyWindKey(x,y,pointerType){
    const padding=pointerType==='touch'?12:3;
    let nearest=null, distance=Infinity;
    for(const id of window.PPKVHS.faces){
      const [l,t,r,b]=bounds(id);
      if(x<l-padding || x>r+padding || y<t-padding || y>b+padding)continue;
      const d=Math.hypot(x-(l+r)/2,y-(t+b)/2);
      if(d<distance){nearest=id;distance=d;}
    }
    return nearest;
  }
  // The narrow phase is still the actual surface, including its buttons.
  // Cache a conservative local envelope, transform only its eight corners
  // per pointer sample. Articulated parts extend beyond their initial pose.
  const cells=['disk-prev','disk-next','disk-0','disk-1','disk-2'];
  const enclosures=new Map(), pickBox=new T.Box3(), candidates=[], hits=[];
  for(const root of new Set([...pickRoots,...bayPickRoots,...cabinetRoots])){

    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert();
    const box=new T.Box3(), transform=new T.Matrix4();
    root.traverse(part=>{
      if(!part.isMesh)return;
      if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
      transform.multiplyMatrices(inverse,part.matrixWorld);
      box.union(pickBox.copy(part.geometry.boundingBox).applyMatrix4(transform));
    });
    const extra=root===objects.evo?1.1:root===objects.radio?.43:root===objects.vcr?.25:.065;
    if(root===objects.curtains){
      // Include the complete throw of the hem, even with both panels drawn back.
      box.union(pickBox.copy(updateRoom.windowOpening).expandByScalar(.49).applyMatrix4(inverse));
    }
    if(!box.isEmpty())enclosures.set(root,{
      local:box.expandByScalar(extra), matrix:null,world:new T.Box3()
    });
  }
  function getHit(x,y,pointerType) {
    if(game.blocked() || bayMove || cabinetMove) return null;
    if(!bayOpen&&!cabinetOpen){
      // Projected neighbouring faces overlap at an angle. A real face beats
      // the extra finger margin, then prefer its nearest centre.
      let nearest=null,distance=Infinity;
      const pad=pointerType==='touch'?7:1;
      for(const id of cells){
        const rect=bounds(id);if(!rect)continue;
        const [l,t,r,b]=rect;
        if(x<l-pad||x>r+pad||y<t-pad||y>b+pad)continue;
        const dx=(2*x-l-r)/Math.max(r-l,1),dy=(2*y-t-b)/Math.max(b-t,1);
        const d=dx*dx+dy*dy+(x<l||x>r||y<t||y>b?3:0);
        if(d<distance){nearest=id;distance=d;}
      }
      if(nearest){
        if(nearest==='disk-prev'||nearest==='disk-next')return nearest;
        const {id,volumes}=drive.state(),disk=volumes[Number(nearest.slice(-1))];
        return disk&&disk.id!==id?nearest:null;
      }
      if(drive.choosing)return 'disk-close';
      const [left,top,right,bottom]=bounds('floppy');
      const margin=pointerType==='touch'?10:3;
      if(x>=left-margin&&x<=right+margin&&y>=top-margin&&y<=bottom+margin)return 'floppy';
    }
    const knob=!bayOpen&&!cabinetOpen&&bounds('volume');
    if(knob){
      const pad=pointerType==='touch'?Math.max(3,(42-Math.min(knob[2]-knob[0],knob[3]-knob[1]))/2):3;
      if(x>=knob[0]-pad&&x<=knob[2]+pad&&y>=knob[1]-pad&&y<=knob[3]+pad)return 'volume';
    }
    const rect=surface;
    normalized.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
    ray.setFromCamera(normalized,camera);
    candidates.length=hits.length=0;
    for(const root of cabinetOpen?cabinetRoots:bayOpen?bayPickRoots:pickRoots){
      if(!root.visible)continue;
      const box=enclosures.get(root);
      if(box){
        if(!box.matrix?.equals(root.matrixWorld)){
          box.world.copy(box.local).applyMatrix4(root.matrixWorld);
          (box.matrix??=new T.Matrix4()).copy(root.matrixWorld);
        }
        if(!ray.ray.intersectsBox(box.world))continue;
      }
      candidates.push(root);
    }
    ray.intersectObjects(candidates,true,hits);
    for(const hit of hits) {
      // THREE raycasts descendants even if an ancestor was hidden by an animation.
      let visible=true;
      for(let p=hit.object;p;p=p.parent)if(!p.visible){visible=false;break;}
      if(!visible || hit.object.userData.passthrough)continue;
      let node=hit.object;
      while(node){
        if(node===objects.evo)return null;
        if(node.userData.action){
          if(node.userData.action.startsWith("disk-")||node.userData.action==='disks')return null;
          if(travel[node.userData.action]>0||!game.canInteract(node.userData.action))return null;
          if(node===objects.radio){
            // Extend the small key faces a little onto the surrounding
            // blank fascia. Never steal the handle, speaker or end panels.
            objects.radio.worldToLocal(deckPoint.copy(hit.point));
            if(deckPoint.z>.17 && Math.abs(deckPoint.x-.0303)<.155 && Math.abs(deckPoint.y-.312)<.097)
              return 'deck-door';
            const pad=pointerType==='touch'?.035:.011;
            if(deckPoint.z>.17 && Math.abs(deckPoint.y-.098)<.035+pad &&
               deckPoint.x>=-.364-pad && deckPoint.x<=.179+pad){
              return ['deck-back','deck-play','deck-forward','deck-pause','deck-stop'][
                T.MathUtils.clamp(Math.floor((deckPoint.x+.365)/.1093),0,4)];
            }
          }
          if(node===objects.vcr){
            objects.vcr.worldToLocal(deckPoint.copy(hit.point));
            // Extend the small keys over adjacent blank fascia, keeping the
            // display, cassette flap and side panels independently accessible.
            if(deckPoint.z>.51){
              return nearbyWindKey(x,y,pointerType)||'vcr';
            }
          }
          return node.userData.action;
        }
        node=node.parent;
      }
    }
    // The projected network can cover the cord. Keep the exposed part
    // of the window usable too, after testing objects in front of it.
    if(!cabinetOpen&&!bayOpen&&objects.curtains&&ray.ray.intersectsBox(updateRoom.windowOpening))return 'curtains';
    return null;
  }
  // Multiple mouse samples may arrive before the next paint. Keep picking
  // synchronous on press and release but perform just one hover ray per frame.
  let hoverFrame=0, hoverSample, activeUntil=0;
  function dropHover(){
    cancelAnimationFrame(hoverFrame);hoverFrame=0;
  }
  function hoverAt(x,y,pointerType) {
    const id=getHit(x,y,pointerType);
    canvas.style.cursor = isAntenna(id)||id==='deck-volume'||id==='evoVolume'?'ew-resize':id?'pointer':(down?'grabbing':'grab');
    game.hover(id,x,y,pointerType);
    return id;
  }
  onCanvas('pointermove',e=>{
    if(bayMove||cabinetMove||(shot&&!drive.choosing)||down && down.pointer!==e.pointerId)return;
    // Stay on the display clock between small or uneven mouse samples.
    // Avoid alternating 30 Hz idle frames with full-rate drag frames.
    activeUntil=performance.now()+240;
    changed=true;
    if(down && (down.drag || Math.hypot(e.clientX-down.x,e.clientY-down.y)>down.slop)) {
      if(drive.active){if(!down.drag)game.cancel();down.drag=true;return;}
      if(down.id==='evoVolume'){
        if(!down.drag)game.cancel();
        down.drag=true;game.changeMonitor(down.dial+(e.clientX-down.x+down.y-e.clientY)/175);
        canvas.style.cursor='ew-resize';return;
      }
      if(down.id==='evoHinge'){
        if(!down.drag)game.cancel();down.drag=true;
        const delta=e.clientX-down.x;
        if(Math.abs(delta)>10 && (delta>0)!==PPKEvoDisplay.panel.hinge)game.activate('evoHinge');
        return;
      }
      if(down.id==='deck-volume'){
        if(!down.drag)game.cancel();
        down.drag=true;
        const drag=e.clientX-down.x+down.y-e.clientY;
        game.changeDeckVolume(down.dial+drag*.65,false);
        canvas.style.cursor='ew-resize';return;
      }
      if(!down.drag) {game.cancel();game.hover(null,e.clientX,e.clientY);}
      down.drag=true;
      if(isAntenna(down.id)){
        const delta=(e.clientX-down.x)/down.antennaTravel;
        game.changeAntenna(down.id,T.MathUtils.clamp(down.tilt+delta,-1,1));
        canvas.style.cursor='ew-resize';
        return;
      }
      const portrait=camera.aspect<.92;
      const dx=e.clientX-down.x;
      const drag=Math.sign(dx)*Math.max(0,Math.abs(dx)-down.slop);
      if(!bayOpen&&!cabinetOpen&&!cabinetMove)yaw=T.MathUtils.clamp(down.yaw-drag/surface.width*(portrait?3.9:1.55),portrait?-3.6:-1.7,portrait?4.3:1.7);
      canvas.style.cursor='grabbing';
      return;
    }
    if(e.pointerType==='touch'||down?.id?.startsWith('deck-'))return;
    if(!down&&!drive.active&&e.pointerType==='mouse') pan.set((e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2);
    hoverSample=e;
    if(hoverFrame)return;
    hoverFrame=requestAnimationFrame(()=>{
      hoverFrame=0;
      if(!suspended && !autoFallback)hoverAt(hoverSample.clientX,hoverSample.clientY,hoverSample.pointerType);
    });
  });
  onCanvas('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||down||game.blocked()||bayMove||cabinetMove) return;
    dropHover();
    const id=hoverAt(e.clientX,e.clientY,e.pointerType);
    down={x:e.clientX,y:e.clientY,id,pointer:e.pointerId,yaw,drag:false,slop:e.pointerType==='touch'?12:9};
    if(id==='evoVolume')down.dial=PPKEvoDisplay.panel.volume;
    if(id==='deck-volume')down.dial=window.PPKRadio.volume();
    if(isAntenna(id)){
      down.tilt=game.getAntenna(id);
      const [,top,,bottom]=bounds(id);
      down.antennaTravel=Math.max(22,(bottom-top)*.27);
    }
    canvas.setPointerCapture(e.pointerId);
    if(id) game.press(id,e.clientX,e.clientY,e.pointerType);
  });
  onCanvas('pointerup',e=>{
    if(!down||down.pointer!==e.pointerId) return;
    dropHover();
    const released=down;down=null;
    if(isAntenna(released.id)&&released.drag){renderer.shadowMap.needsUpdate=true;changed=true;}
    // A resting finger can drift a few pixels. Keep the original target,
    // but never activate a press that ended in a drag, even if move was lost.
    const touch=e.pointerType==='touch';
    const moved=touch && Math.hypot(e.clientX-released.x,e.clientY-released.y)>released.slop;
    // A key sinks into its socket while held. Keep the original pick on
    // a stationary click even if its own mesh has moved out of the ray.
    const latched=(released.id?.startsWith('deck-')||window.PPKVHS.faces.includes(released.id))&&Math.hypot(e.clientX-released.x,e.clientY-released.y)<5;
    if(!released.drag&&!moved&&released.id&&!game.blocked()&&!bayMove&&!cabinetMove&&
       (touch||latched||isEvoKey(released.id)||getHit(e.clientX,e.clientY,e.pointerType)===released.id))game.release(released.id);
    else game.cancel();
    if(touch)game.hover(null);
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    
  });
  onCanvas('wheel',e=>{
    const id=getHit(e.clientX,e.clientY);
    if(id==='evoVolume'){e.preventDefault();game.changeMonitor(PPKEvoDisplay.panel.volume+(e.deltaY<0?.05:-.05));}
    if(id==='deck-volume'){e.preventDefault();game.changeDeckVolume(window.PPKRadio.volume()+(e.deltaY<0?4:-4));}
    if(id==='volume'){e.preventDefault();game.changeVolume(e.deltaY<0?.08:-.08);}
  },{passive:false});
  // Local bounds exclude cables running behind the equipment.
  const boxes={};
  const localBox=(min,max)=>new T.Box3(new T.Vector3(...min),new T.Vector3(...max));
  boxes.tv=localBox([-.96,.02,-.59],[.96,1.29,.57]);
  boxes.terminal=localBox([-.64,.012,-.54],[.64,1.11,.94]);
  boxes.vcr=localBox([-.965,.018,-.5],[.965,.275,.55]);
  boxes.volume=localBox([-.066,-.066,-.04],[.066,.066,.058]);
  for(const [id,object] of subjects){
    if(boxes[id])continue;
    const preset=object.userData.pickBounds;
    if(preset){boxes[id]=localBox(preset.min,preset.max);continue;}
    object.updateWorldMatrix(true,true);
    const inverse=object.matrixWorld.clone().invert(), local=new T.Box3();
    object.traverse(part=>{
      if(!part.isMesh)return;
      if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
      const transform=new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld);
      local.union(part.geometry.boundingBox.clone().applyMatrix4(transform));
    });
    boxes[id]=local;
  }
  const anchorPoint=new T.Vector3();
  const tubeCorner=new T.Vector3(), tubeQuad=new Float64Array(8);
  // Largest viewport-shaped raster within the curved corners. Fit the
  // camera to this same physical aperture, including portrait screens.
  const crtHalfHeight=()=>Math.min(.267,.404/camera.aspect);
  function projectTerminal(now){
    const bridge=window.PPKViadeylBridge;
    if(!bridge?.frame)return;
    const glass=props.terminalScreen;
    const h=crtHalfHeight(),w=h*camera.aspect;
    for(let i=0;i<4;i++){
      tubeCorner.set(i===0||i===3?-w:w,i<2?h:-h,0)
        .applyMatrix4(glass.matrixWorld).project(camera);
      if(tubeCorner.z < -1 || tubeCorner.z > 1){bridge.hide();return;}
      tubeQuad[2*i]=(tubeCorner.x+1)*innerWidth*.5;
      tubeQuad[2*i+1]=(1-tubeCorner.y)*innerHeight*.5;
    }
    bridge.project(tubeQuad,now,1,.426/w,.282/h);
  }
  function bounds(id) {
    if(!objects[id]?.visible || !boxes[id])return null;
    const rect=surface, box=boxes[id];
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    for(let i=0;i<8;i++) {
      anchorPoint.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z)
        .applyMatrix4(objects[id].matrixWorld).project(camera);
      const x=rect.left+(anchorPoint.x+1)*rect.width*.5,y=rect.top+(1-anchorPoint.y)*rect.height*.5;
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    return [l,t,r,b];
  }
  function anchor(id){
    const object=objects[id];if(!object)return;
    const rect=surface;
    const glass=id==='tv'?screen:id==='terminal'?props.terminalScreen:null;
    if(glass) glass.getWorldPosition(anchorPoint);
    else if(id==='vcr')anchorPoint.copy(slot);
    else if(id==='curtains'&&evoAccepted)anchorPoint.set(-.82,3.18,-1.37);
    else if(object.userData.tooltipAnchor)anchorPoint.copy(object.userData.tooltipAnchor).applyMatrix4(object.matrixWorld);
    else object.getWorldPosition(anchorPoint);
    anchorPoint.project(camera);
    return [rect.left+(anchorPoint.x+1)*rect.width/2,rect.top+(1-anchorPoint.y)*rect.height/2];
  }
  function cancelPointer(){
    dropHover();
    if(isAntenna(down?.id)&&down.drag){renderer.shadowMap.needsUpdate=true;changed=true;}
    down=null;game.cancel();game.hover(null,0,0);
  }
  onCanvas('pointercancel',e=>{if(down?.pointer===e.pointerId)cancelPointer();});
  onCanvas('lostpointercapture',e=>{if(down?.pointer===e.pointerId)cancelPointer();});
  onCanvas('pointerleave',()=>{dropHover();if(!down) {game.hover(null,0,0);pan.set(0,0);changed=true;}});
  window.addEventListener('blur',cancelPointer);
  const tubeCrop={value:new T.Vector4(0,0,1,1)};
  const titleMap={value:null}, titleOpacity={value:0};
  const captions=window.PPK_CRT.makeCaptionBand();
  const captionMap={value:null}, captionVisible={value:0};
  const [cx,cy,cw,ch]=window.PPK_CRT.captionBox;
  const captionDst={value:new T.Vector4(cx,1-cy-ch,cw,ch)};
  function updateCaptions() {
    const line=window.PPK_CRT.captionAt(video.dataset.tape,video.currentTime);
    captionVisible.value=Number(!!line);
    if (!line) return;
    const dirty=captions.set(line);
    if (!captionMap.value) {
      captionMap.value=new T.CanvasTexture(captions.canvas);
      captionMap.value.colorSpace=T.SRGBColorSpace;
      captionMap.value.minFilter=T.LinearFilter;captionMap.value.generateMipmaps=false;
    } else if (dirty) captionMap.value.needsUpdate=true;
  }
  let activePlate=null;
  function titleLoaded() {
    if (titleMap.value) titleMap.value.needsUpdate=true;
    changed=true;schedule();
  }
  function updateTitle() {
    titleOpacity.value=video?window.PPK_CRT.titleAt(video.dataset.tape,video.currentTime):0;
    if (!titleOpacity.value) return;
    const cue=window.PPK_CRT.titleCue(video.dataset.tape,video.currentTime);
    const plate=window.PPK_CRT.titleFrame(!!cue?.slate);
    if (activePlate===plate) return;
    activePlate?.removeEventListener('load',titleLoaded);
    activePlate=plate;plate.addEventListener('load',titleLoaded);
    if (!titleMap.value) {
      titleMap.value=new T.CanvasTexture(plate);
      titleMap.value.colorSpace=T.SRGBColorSpace;
      titleMap.value.minFilter=T.LinearFilter;titleMap.value.generateMipmaps=false;
    } else {titleMap.value.image=plate;titleMap.value.needsUpdate=true;}
  }
  const tracking={value:0};
  const pictureEvents=['loadedmetadata','loadeddata','resize','seeked','pause'];
  function updatePicture() {
    changed=true;
    if(!video || !video.videoWidth)return;
    if(videoMap && video.readyState>=video.HAVE_CURRENT_DATA)videoMap.needsUpdate=true;
    const w=video.videoWidth, h=video.videoHeight;
    const [x,y,sw,sh]=window.PPK_CRT.sourceRect(video);
    tubeCrop.value.set(x/w,1-(y+sh)/h,sw/w,sh/h);
    updateTitle();updateCaptions();
  }
  function setVideo(el) {
    if(video===el)return;
    for(const type of pictureEvents)video?.removeEventListener(type,updatePicture);
    activePlate?.removeEventListener('load',titleLoaded);
    captionMap.value?.dispose();captionMap.value=null;captionVisible.value=0;
    activePlate=null;titleMap.value?.dispose();titleMap.value=null;titleOpacity.value=0;
    videoMap?.dispose();
    videoMat?.dispose();
    screen.material=screenIdle;video=el;videoMap=videoMat=null;changed=true;
    tracking.value=0;
    if(!video)return;
    for(const type of pictureEvents)video.addEventListener(type,updatePicture);
    videoMap=new T.VideoTexture(video);
    videoMap.colorSpace=T.SRGBColorSpace;
    updatePicture();
    videoMat=new T.MeshBasicMaterial({map:videoMap,toneMapped:false});
    videoMat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        crtGlassLight:{get value(){
          const opening=1-(updateRoom.curtains?.progress??0);
          return .06+.94*Math.max(opening,.62*updateRoom.shelfPower.value);
        }},
        crtTime:clock, crtEffects, tubeCrop, titleMap, titleOpacity, tracking, captionMap, captionVisible, captionDst
      });
      const tubeVaryings='varying vec2 tubeUV; varying float glassAngle;\n';
      shader.vertexShader=tubeVaryings+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        tubeUV = position.xy / vec2(1.31, .76) + .5;
        glassAngle = 1. - max(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)), 0.);
      `);
      shader.fragmentShader=tubeVaryings+`
        uniform float crtTime, crtEffects, tracking, crtGlassLight;
        uniform vec4 tubeCrop;
        uniform sampler2D titleMap;
        uniform float titleOpacity, captionVisible;
        uniform sampler2D captionMap;
        uniform vec4 captionDst;
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p = tubeUV * 2. - 1.;
        vec2 optical = .5 + p * (.493 + .007 * dot(p, p));
        float signalTime = crtTime * tracking;
        float wind = abs(tracking) * crtEffects;
        float rollY = fract(optical.y - signalTime * 1.72);
        float tear = wind * (1. - smoothstep(.005, .105, abs(rollY - .54)));
        float line = floor(optical.y * 180.);
        float jitter = fract(sin(line * 23.17 + floor(crtTime * 18.)) * 17843.19);
        optical.x += tear * sign(tracking) * (.065 + .027 * jitter);
        optical.y += tear * .012 * sin(signalTime * 32.);
        vec2 filmUV = tubeCrop.xy + clamp(optical, 0., 1.) * tubeCrop.zw;
        ${T.ShaderChunk.map_fragment.replace('vMapUv','filmUV')}

        if(titleOpacity>0.) {
          vec4 titleInk=texture2D(titleMap, clamp(optical,0.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,titleInk.rgb,titleInk.a*titleOpacity);
        }

        if(captionVisible>0. && all(greaterThan(optical,captionDst.xy)) &&
            all(lessThan(optical,captionDst.xy+captionDst.zw))) {
          vec4 letters=texture2D(captionMap,(optical-captionDst.xy)/captionDst.zw);
          diffuseColor.rgb=mix(diffuseColor.rgb,letters.rgb,letters.a);
        }
        float luma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(luma),wind*.55);
        diffuseColor.rgb += tear * (.034 + .09*jitter);
        float scan = .5 + .5*cos(tubeUV.y*205.*6.283185);
        #if __VERSION__ >= 300
          scan = mix(.5,scan,1.-smoothstep(.24,.70,fwidth(tubeUV.y*205.)));
        #endif
        float edge = smoothstep(.63,1.07,max(abs(p.x),abs(p.y)));
        float sweep = 1.-smoothstep(.0,.08,abs(tubeUV.y-fract(crtTime*.14)));
        diffuseColor.rgb *= (1.-.13*edge)*(1.-crtEffects*.052*scan+crtEffects*.014*sweep);
        // Reflected window light and dark blue-green glass stay with the tube
        // when the camera moves. Small black values preserve the CRT's contrast.
        float glint = 1.-smoothstep(.0,.23,abs(tubeUV.x-.13-tubeUV.y*.21));
        float reflection = glint*glint*(.17+.83*tubeUV.y*tubeUV.y);
        diffuseColor.rgb = diffuseColor.rgb*vec3(.99,1.,.982) + crtGlassLight*(
          vec3(.0018,.003,.0031) + vec3(.006,.010,.012)*reflection*(.55+glassAngle*2.));
      `);
    };
    screen.material=videoMat;
  }
  function setTracking(direction,intensity=1) {
    tracking.value=Math.sign(direction||0)*T.MathUtils.clamp(intensity,0,1);
    changed=true;
  }
  const travel={tape1:0,tape2:0};
  let motorRunning=false,lastMotorTime=0;
  function insert(id,animate=true) {
    if(id===inserted&&(animate||!motorRunning))return 0;
    inserted=id;changed=true;
    if(!animate||!effects){
      for(const key of Object.keys(travel)){
        travel[key]=Number(key===id);
        props.transport.poseTape(key,travel[key]);
      }
      props.transport.setDoor(0);
      motorRunning=false;
      renderer.shadowMap.needsUpdate=true;
      return;
    }
    if(id&&!travel[id])props.transport.pickup(id);
    lastMotorTime=performance.now();motorRunning=true;
    const outgoing=Object.keys(travel).find(key=>key!==id&&travel[key]>0);
    return (outgoing?travel[outgoing]*timing.vhsOutMs:0)+(id?(1-travel[id])*timing.vhsInMs:0);
  }
  const returningTape=()=>inserted!=='tape1'&&travel.tape1>0?'tape1':inserted!=='tape2'&&travel.tape2>0?'tape2':null;
  function updateDeck(now) {
    if(!motorRunning){props.transport.setTime(video,null);return;}
    let remaining=Math.max(0,(now-lastMotorTime)/1000);
    lastMotorTime=Math.max(lastMotorTime,now);
    // Retract the previous tape completely before moving its replacement.
    // A new command reverses the in-flight tape along the same physical path.
    while(remaining>0){
      const outgoing=returningTape();
      const key=outgoing||inserted;
      if(!key||(!outgoing&&travel[key]>=1)){motorRunning=false;break;}
      const target=outgoing?0:1, duration=(outgoing?timing.vhsOutMs:timing.vhsInMs)*.001;
      const required=Math.abs(target-travel[key])*duration;
      const used=Math.min(remaining,required);
      const previous=travel[key];
      travel[key]=used===required?target:previous+(outgoing?-1:1)*used/duration;
      props.transport.setDoor(props.transport.poseTape(key,travel[key]));
      remaining-=used;
      // Refresh the contact shadow at lift-off, on the guide, and at rest.
      if(travel[key]===target||Math.floor(travel[key]*3)!==Math.floor(previous*3))
        renderer.shadowMap.needsUpdate=true;
    }
    props.transport.setTime(video,motorRunning?(returningTape()?'▲':'▼'):null);
  }
  // Define a rail from the last rendered pose, not the last input event.
  // Panning and reframing are independent of distance along the rail. Looking
  // directly at an interpolated target made the turn into the shelf whip round.
  const goalEye=new T.Vector3(),goalAim=new T.Vector3(),axis=new T.Vector3();
  const eyeSpeed=new T.Vector3(),aimSpeed=new T.Vector3();
  const railEyeSpeed=new T.Vector3(),railAimSpeed=new T.Vector3();
  let poseTime=0;
  function rail(duration) {
    const look=axis.subVectors(target,camera.position);
    const start=performance.now();
    const carry=start-poseTime<115&&(bayMove||cabinetMove||shot?.finish||down?.drag||settling);
    return {duration,start,eye:camera.position.clone(),distance:look.length(),
      momentum:carry?{eye:railEyeSpeed.clone(),aim:railAimSpeed.clone()}:null,
      yaw:Math.atan2(look.x,-look.z),pitch:Math.atan2(look.y,Math.hypot(look.x,look.z)),
      fov:camera.fov};
  }
  function frameLens(fov){
    if(fov===camera.fov)return;
    camera.fov=fov;camera.updateProjectionMatrix();
  }
  function follow(ride,u,shotMove=false){
    // Separate travel from the turn. Equal fractions of log focus distance
    // produce equal apparent zoom, even on the last few cm near a screen.
    axis.subVectors(goalAim,goalEye);
    const length=axis.length(),logScale=Math.log(length/ride.distance);
    // Reach the left-hand end of the bench a little sooner than the
    // counter-pan. The projector stays inside the left edge throughout.
    const falloff=!shotMove&&!ride.shelf?1.67*logScale:logScale;
    const s=Math.abs(falloff)<1e-5?u:Math.expm1(u*falloff)/Math.expm1(falloff);
    const travel=shotMove?s:T.MathUtils.lerp(u,s,.84);
    const yaw=T.MathUtils.lerp(ride.yaw,Math.atan2(axis.x,-axis.z),u);
    const pitch=T.MathUtils.lerp(ride.pitch,Math.atan2(axis.y,Math.hypot(axis.x,axis.z)),u);
    camera.position.lerpVectors(ride.eye,goalEye,travel);
    if(!shotMove){
      // A low arc keeps the nearest edge of the worktop clear.
      const bend=Math.sin(Math.PI*travel)*ride.span;
      camera.position.x+=ride.shelf?.36*bend:0;
      camera.position.y+=.078*bend;
      camera.position.z+=.17*bend;
    }
    const flat=Math.cos(pitch);
    axis.set(Math.sin(yaw)*flat,Math.sin(pitch),-Math.cos(yaw)*flat);
    target.copy(camera.position).addScaledVector(axis,ride.distance*Math.exp(u*logScale));
  }
  // Exact critically damped tracking. A fast pointer can reverse before the
  // view has settled without resetting velocity or depending on refresh rate.
  function damp(p,v,goal,dt,w){
    const decay=Math.exp(-dt*w);
    for(const k of ['x','y','z']){
      const delta=p[k]-goal[k],step=(v[k]+w*delta)*dt;
      p[k]=goal[k]+(delta+step)*decay;
      v[k]=(v[k]-w*step)*decay;
    }
    if(v.lengthSq()<2e-6&&p.distanceToSquared(goal)<4e-9){
      p.copy(goal);v.set(0,0,0);
    }else settling=true;
  }
  function framingGoal(parallax){
    const view=bayOpen?bayFraming:cabinetOpen?cabinetFraming:framing;
    const px=parallax?pan.x:0,py=parallax?pan.y:0;
    goalEye.set(view.eyeX,view.eyeY,view.eyeZ);
    goalAim.set(view.x,view.y,view.z);
    if(bayOpen){
      goalAim.y+=.17*evoProgress*evoProgress*(3-2*evoProgress);
      goalEye.x+=px*.025;goalEye.y-=py*.018;
    }else if(cabinetOpen){
      goalEye.z+=px*.035;goalEye.y-=py*.02;
    }else{
      goalAim.x+=yaw;goalEye.x+=yaw*.60+px*.07;goalEye.y-=py*.04;
    }
    return view.fov;
  }
  function viewFor(id,now) {
    const glass=id==='tv'?screen:id==='evoScreen'?objects.evoScreen:props.terminalScreen;
    if(!id||!glass)return;
    glass.getWorldPosition(goalAim);
    // The projected panel faces the viewer. Keep approaching it on this
    // bearing even if the click came from the desk, or between two stations.
    const facing=shot.bearing;
    const halfHeight=id==='terminal'?crtHalfHeight():1.13*(id==='tv'?.40:Math.max(.395,.73/camera.aspect));
    const distance=halfHeight/Math.tan(T.MathUtils.degToRad(camera.fov/2));
    goalEye.copy(goalAim).addScaledVector(facing,distance);
  }
  function setShot(id,duration=0) {
    if(!id&&shot?.id==='terminal'&&camera.aspect<.92&&!bayOpen&&!cabinetOpen){
      const screenX=props.terminalScreen.getWorldPosition(axis).x;
      const rackX=objects.disks.getWorldPosition(axis).x;
      yaw=(screenX+rackX)*.5-framing.x;
      pan.set(0,0);
    }
    if(shot?.finish)shot.finish();
    return new Promise(finish=>{
      shot={...rail(Math.max(0,duration)),id,finish};
      if(id){
        const glass=id==='tv'?screen:id==='evoScreen'?objects.evoScreen:props.terminalScreen;
        shot.bearing=id==='evoScreen'?
          camera.position.clone().sub(glass.getWorldPosition(axis)).normalize():
          new T.Vector3(0,0,1).applyQuaternion(glass.getWorldQuaternion(new T.Quaternion()));
      }
      changed=true;
      if(!duration){
        updateView(performance.now(),0,true);
        camera.updateMatrixWorld(true);
      }
      schedule();
    });
  }
  function startMove(shelf,open,progress,immediate){
    yaw=0;pan.set(0,0);hovered=null;
    const end=Number(open),span=Math.abs(end-progress);
    const duration=(shelf?timing.cabinetMs:timing.bayMs)*Math.sqrt(span);
    const move=immediate||!effects||!span?null:{...rail(duration),shelf,span,from:progress,to:end};
    cancelPointer();
    return move;
  }
  function presentMove(move){
    if(!move){updateView(performance.now(),0,true);camera.updateMatrixWorld(true);}
    changed=true;schedule();
  }
  function setCabinet(open,immediate=false) {
    open=!!open;
    if(open&&(bayOpen||bayMove))return;
    if(open===cabinetOpen&&!(immediate&&cabinetMove))return;
    cabinetOpen=open;
    cabinetMove=startMove(true,open,cabinetProgress,immediate);
    if(!cabinetMove)cabinetProgress=Number(open);
    presentMove(cabinetMove);
  }
  function setCabinetContent(state){
    if(cabinet.setContent(state,!started||!effects))renderer.shadowMap.needsUpdate=true;
    changed=true;schedule();
  }
  function setBay(open,immediate=false) {
    if(open&&(cabinetOpen||cabinetMove))return;
    open=!!open;
    if(open===bayOpen && !(immediate&&bayMove))return;
    const previous=bayOpen;
    bayOpen=open;
    bayMove=startMove(false,open,bayProgress,immediate);
    if(!bayMove)bayProgress=Number(open);
    presentMove(bayMove);
    if(previous!==open)window.dispatchEvent(new CustomEvent('ppkbaychange',{detail:open}));
  }
  const disposeNavigation=window.PPK_BAY_CONTROLS(canvas,{
    inBay:()=>bayOpen, move:setBay, blocked:()=>autoFallback||game.blocked()||!!shot||!!bayMove||!!cabinetMove,
    allowEdge:()=>!bayOpen||!hovered,
    canSwipe:(opening,e)=>{
      if(isAntenna(down?.id)||['evoVolume','evoHinge','deck-volume'].includes(down?.id))return false;
      if(bayOpen||camera.aspect>=.92)return true;
      if(opening)return yaw<=-.95;
      return e.pointerType!=='touch'||yaw>=1.55;
    }
  });
  function updateView(now,dt,immediate=false){
    settling=false;
    const move=bayMove||cabinetMove;
    const ride=shot||move;
    const sample=immediate||now<=poseTime||now-poseTime>120?0:1000/(now-poseTime);
    poseTime=now;railEyeSpeed.copy(camera.position);railAimSpeed.copy(target);
    const fov=framingGoal(effects&&!move&&!shot);
    if(move){
      const u=timing.track((now-move.start)/move.duration);
      frameLens(T.MathUtils.lerp(move.fov,fov,u));
      if(move.shelf)cabinetProgress=T.MathUtils.lerp(move.from,move.to,u);
      else bayProgress=T.MathUtils.lerp(move.from,move.to,u);
      if(!shot)follow(move,u);
      if(u===1)bayMove=cabinetMove=null;
    }else if(!shot)frameLens(fov);
    if(shot){
      const shotFov=viewFor(shot.id,now)??fov;
      const u=effects&&shot.duration?timing.track((now-shot.start)/shot.duration):1;
      frameLens(T.MathUtils.lerp(shot.fov,shotFov,u));
      if(u<1)follow(shot,u,true);
      else{
        camera.position.copy(goalEye);target.copy(goalAim);
        if(shot.finish){
          const {id,finish}=shot;
          if(id)shot.finish=null;else shot=null;
          finish();
        }
      }
    }
    if(!shot&&!move&&!immediate&&effects&&started){
      const rate=down?.drag?42:32;
      damp(camera.position,eyeSpeed,goalEye,Math.min(dt,.065),rate);
      damp(target,aimSpeed,goalAim,Math.min(dt,.065),rate);
    }else{
      if(!shot&&!move){camera.position.copy(goalEye);target.copy(goalAim);}
      eyeSpeed.set(0,0,0);aimSpeed.set(0,0,0);
    }
    // Keep the incoming velocity when the player opens the projection
    // during a dolly or turns back. Shed it over the first part of the trip.
    if(ride?.momentum&&ride.duration&&effects){
      const age=Math.max(0,now-ride.start);
      const t=age/Math.min(220,ride.duration*.38);
      if(t<1){
        const weight=age*.001*(1-t)**3*(1+3*t);
        camera.position.addScaledVector(ride.momentum.eye,weight);
        target.addScaledVector(ride.momentum.aim,weight);
      }else ride.momentum=null;
    }
    railEyeSpeed.subVectors(camera.position,railEyeSpeed).multiplyScalar(sample).clampLength(0,12);
    railAimSpeed.subVectors(target,railAimSpeed).multiplyScalar(sample).clampLength(0,12);
    camera.lookAt(target);
  }
  // A sustained GPU bottleneck uses the high-resolution baked room instead of
  // progressively reducing the image to a visibly pixelated framebuffer.
  function useBakedRoom(manual=false) {
    if(autoFallback)return;
    window.PPKPictures?.stop();
    autoFallback=true;suspended=true;cancelAnimationFrame(frameId);frameId=0;
    dropHover();observer.disconnect();disposeNavigation();inputs.abort();
    window.removeEventListener('blur',cancelPointer);
    document.removeEventListener('visibilitychange',visibilityChanged);
    const replacement=canvas.cloneNode(false);
    replacement.inert=true;
    // Keep the last hardware frame on top until its photographed counterpart
    // has decoded and painted this exact light, curtain and transport state.
    const bounds=canvas.getBoundingClientRect();
    Object.assign(canvas.style,{position:'fixed',inset:'auto',left:bounds.left+'px',top:bounds.top+'px',
      width:bounds.width+'px',height:bounds.height+'px',zIndex:'1',pointerEvents:'none'});
    canvas.removeAttribute('id');canvas.setAttribute('aria-hidden','true');
    canvas.after(replacement);
    game.hover(null,0,0);
    const baked=window.buildRoomFallback(replacement,manual?resumeHardwareRoom:null);
    window.roomScene=baked;
    game.restoreEnvironment?.();
    baked.setEffects(effects);baked.setBay(bayOpen,true);baked.setCabinetContent(window.PPKCabinet.snapshot());baked.setCabinet(cabinetOpen,true);baked.setEvo(evoAccepted,!evoMove,evoProgress);baked.insert(inserted,false);baked.setVideo(video);
    baked.setTracking(tracking.value);baked.setVolume((.95-dialAngle)/4.5);
    const interrupted=shot;
    const waiting=pendingPresentation;pendingPresentation=null;
    baked.present().then(()=>{
      if(interrupted)baked.setShot(interrupted.id,0).then(()=>interrupted.finish?.());
      canvas.remove();replacement.inert=false;
      setVideo(null);
      const materials=new Set(), maps=new Set(), geometry=new Set();
      scene.traverse(node=>{
        if(node.geometry)geometry.add(node.geometry);
        for(const mat of [].concat(node.material||[])){
          materials.add(mat);
          for(const item of Object.values(mat))if(item?.isTexture)maps.add(item);
        }
        node.shadow?.dispose();
      });
      for(const resource of [...geometry,...materials,...maps])resource.dispose();
      renderer.dispose();renderer.forceContextLoss();
      waiting?.resolve();
      if(manual&&!game.lowPower?.())baked.setLowPower(false);
    }).catch(error=>{waiting?.reject(error);window.roomLoadFailed();});
  }
  function adjustQuality(now) {
    if(now<sampleAfter||shot||bayMove||cabinetMove||evoProgress!==Number(evoAccepted)||suspended||motorRunning||game.blocked()||!effects){samplingSince=0;sampleFrames=0;return;}
    if(!samplingSince){samplingSince=now;sampleFrames=0;return;}
    sampleFrames++;
    const span=now-samplingSince;
    if(span<1700)return;
    const rate=sampleFrames*1000/span;
    samplingSince=now;sampleFrames=0;
    if(down||now<activeUntil)return;
    if(rate<23 && quality>.7){quality=Math.max(.7,quality*Math.sqrt(rate/29));fitSurface();slowWindows=0;sampleAfter=now+800;return;}
    if(rate>28.5&&quality<1&&now>sampleAfter+14000){
      quality=Math.min(1,quality+.05);fitSurface();sampleAfter=now+1200;return;
    }
    slowWindows=rate<17?slowWindows+1:0;
    if(slowWindows>=2 && !down && !hovered)useBakedRoom();
  }
  function advanceEvo(now){
    if(!evoMove)return;
    const t=Math.max(0,Math.min(1,(now-evoMove.start)/evoMove.duration));
    const previous=evoProgress;
    evoProgress=T.MathUtils.lerp(evoMove.from,evoMove.to,t);
    station.setProgress(evoProgress);
    if(t===1 || Math.floor(previous*5)!==Math.floor(evoProgress*5))renderer.shadowMap.needsUpdate=true;
    if(t===1){evoMove=null;station.setScreenPower(evoAccepted);}
  }
  function setEvo(accepted,immediate=false){
    const now=performance.now();
    advanceEvo(now);
    evoAccepted=!!accepted;
    const end=Number(evoAccepted);
    station.setScreenPower(false);
    if(immediate || !effects || evoProgress===end){
      evoMove=null;evoProgress=end;
      station.setProgress(end);station.setScreenPower(evoAccepted);renderer.shadowMap.needsUpdate=true;
    }else{
      evoMove={from:evoProgress,to:end,start:now,duration:window.PPK_EVO_TRAVEL_MS*Math.abs(end-evoProgress)};
    }
    changed=true;schedule();
  }
  function schedule(){if(!frameId&&!suspended&&!document.hidden)frameId=requestAnimationFrame(frame);}
  function frame(now) {
    frameId=0;
    if(document.hidden||suspended)return;
    schedule();
    const moving=now<activeUntil||drive.busy||shot?.finish||bayMove||cabinetMove||evoMove||motorRunning||down||changed||settling||
      updateRoom.moving()||props.moving()||window.PPKRadio.operating();
    // Sample every display frame during movement, including the final part
    // of a drag or lamp fade. Only the unattended room has a 30 Hz budget.
    const idleStep=1000/30;
    if(!moving&&now-lastDraw<idleStep-.7)return;
    if(started&&!effects&&!changed&&!window.PPKRadio.busy()&&!boot&&!shot?.finish&&!bayMove&&!cabinetMove&&evoProgress===Number(evoAccepted)&&!motorRunning&&(!video||video.paused))return;
    changed=false;lastDraw=moving||now-lastDraw>idleStep*2?now:lastDraw+idleStep;
    const elapsed=prev?Math.min(.16,(now-prev)/1000):.033;
    const dt=elapsed;prev=now;time+=elapsed;clock.value=time;
    const smooth=effects?1-Math.exp(-dt*(down?.drag?17:10.4)):1;
    updateView(now,dt);
    const dial=objects.volume.rotation;
    if(dial.z!==dialAngle){
      dial.z=T.MathUtils.lerp(dial.z,dialAngle,effects?1-Math.exp(-dt*24):1);
      if(Math.abs(dial.z-dialAngle)<.001)dial.z=dialAngle;
      else settling=true;
    }
    adjustQuality(now);if(autoFallback)return;
    for(const [id,o] of subjects){
      if(hovered!==id&&levels[id]===0)continue;
      const keepFlat=motorRunning&&(id==='tape1'||id==='tape2');
      const goal=Number(hovered===id&&!keepFlat);
      levels[id]+=(goal-levels[id])*(keepFlat&&effects?1-Math.exp(-dt*30):smooth);
      if(levels[id]<.0005)levels[id]=0;
      if(Math.abs(goal-levels[id])>.01)settling=true;
      
      const a=levels[id]*(effects?.87+.13*Math.sin(time*4):1);
      // Hover lifts reflected light only. It must not light a dark machine
      // or overwrite the state of a running counter, display or pilot lamp.
      highlight[id].forEach(([mat,base])=>{
        mat.color.copy(base).multiplyScalar(1+.36*a).addScalar(.058*a);
      });
      if(portable.includes(id)&&!travel[id]&&id!==inserted)
        o.position.y=homes[id].y+(effects?levels[id]*.032:0);
    }
    const media=drive.state(now);
    props.disk.update(media);
    // Keep resting shadows cached. Sample the mechanical travel, not the
    // pointer or flame animation. Force a clean final pose after seating.
    const step=media.next?1+Math.round(media.progress*24):media.flip?30+Math.round(media.flip*3):0;
    if(step!==diskShadowStep||media.page!==diskShadowPage){
      diskShadowPage=media.page;diskShadowStep=step;
      updateRoom.deskShadow.needsUpdate=renderer.shadowMap.needsUpdate=true;
    }
    updateDeck(now);
    advanceEvo(now);
    if(video){updateTitle();updateCaptions();}
    station.setScreenHover(levels.evoLCD);
    // As with the shelf, let the projection follow its lens out of frame.
    window.PPKEvoProjection?.setCabinet(cabinetProgress);
    station.update(time,effects,camera,cabinetProgress<.8,bayProgress);
    // The full station is still searchable from the desk. Cull it as a
    // group when the camera is reading the cabinet on the opposite wall.
    objects.evo.visible=objects.dataCup.visible=cabinetProgress<.8;
    updateRoom(time,effects,camera); props.update?.(time,effects,video);
    renderer.toneMappingExposure=updateRoom.exposure;
    try {renderer.render(scene,camera);} catch {useBakedRoom();return;}
    projectTerminal(now);
    if(!started)sampleAfter=performance.now()+2000;
    started=true;
    if(pendingPresentation){pendingPresentation.resolve();pendingPresentation=null;}
  }
  const api = {
    setVideo,insert,setTracking,setBay,getBay:()=>bayOpen,setEvo,
    setLowPower(value){if(value)useBakedRoom(true);},
    refreshEvo(){changed=true;schedule();},
    refreshTerminal(){changed=true;schedule();},
    refreshRadio(shadow=false){if(shadow)renderer.shadowMap.needsUpdate=true;if(!cabinetOpen){changed=true;schedule();}},
    setCabinet,getCabinet:()=>cabinetOpen,setCabinetContent,
    present(){
      return new Promise((resolve,reject)=>{
        pendingPresentation={resolve,reject};changed=true;schedule();
      });
    },
    anchor,bounds,setShot,
    setAntenna(id,value){
      station.setAntenna(id,value);
      objects[id].updateWorldMatrix(true,true);
      const now=performance.now();
      if(!down?.drag || now-antennaShadowAt>=120){
        renderer.shadowMap.needsUpdate=true;antennaShadowAt=now;
      }
      changed=true;
    },
    setKey(id,depth){
      station.setKey(id,depth);
      objects[id].updateWorldMatrix(true,true);
      changed=true;
    },
    setLighting:(state,immediate=false)=>{updateRoom.setLighting(state,immediate||!effects);changed=true;},
    setCurtains:(closed,immediate=false)=>{updateRoom.setCurtains(closed,immediate||!effects);changed=true;},
    setBoot:value=>{boot=!!value;props.setBoot(boot);changed=true;},
    setHover:id=>{hovered=id;changed=true;},
    setSuspended:value=>{samplingSince=0;sampleFrames=0;suspended=value;cancelAnimationFrame(frameId);frameId=0;prev=0;changed=true;schedule();},
    setVolume:value=>{
      dialAngle=.95-value*4.5;
      if(!started||!effects)objects.volume.rotation.z=dialAngle;
      changed=true;
    },
    setWindKey:direction=>{props.setWindKey(direction,!effects);changed=true;schedule();},
    setVhsKey(id,down){props.setVhsKey(id,down,!effects);changed=true;schedule();},
    setEffects:value=>{
      effects=!!value;
      if(!effects){
        if(bayMove)setBay(bayOpen,true);
        if(cabinetMove)setCabinet(cabinetOpen,true);
        if(motorRunning)insert(inserted,false);
        if(evoProgress!==Number(evoAccepted))setEvo(evoAccepted,true);
      }
      crtEffects.value=Number(effects);changed=true;
    },

  };
  window.roomScene=api;
  window.PPKCabinet.syncScene(api);
  if(previous){
    game.restoreEnvironment();
    api.setEffects(previous.effects);
    api.setVolume(previous.volume);
    setBay(previous.bay,true);
    setCabinet(previous.cabinet,true);
    insert(previous.inserted,false);
    setVideo(previous.video);
    setTracking(previous.tracking);
    const oldLayer=previous.layer;
    api.present().then(()=>oldLayer.remove());
  }else game.ready();
  function visibilityChanged(){prev=0;changed=true;schedule();}
  onCanvas('webglcontextlost',e=>{if(!autoFallback){e.preventDefault();useBakedRoom();}});
  document.addEventListener("visibilitychange",visibilityChanged);
  schedule();
}
async function startAfterStyles(){
  try {
    // External styles load without blocking the small, inline loading screen.
    // Wait for layout dimensions before positioning either renderer's camera.
    const links=[...document.querySelectorAll('link[rel="stylesheet"]')];
    await Promise.all(links.map(link=>{
      if(link.dataset.failed)throw Error('Stylesheet unavailable');
      if(link.media==='all'||(!link.media&&link.sheet))return;
      return new Promise((resolve,reject)=>{
        link.addEventListener('load',resolve,{once:true});
        link.addEventListener('error',reject,{once:true});
      });
    }));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    startInteractiveRoom();
  }catch{window.roomLoadFailed();}
}
startAfterStyles();

// Two lined wool panels on a traverse rod. All moving points are evaluated
// from a single closure fraction, including during a reversal or a still bake.
window.makeRoomCurtains = function makeRoomCurtains(T, scene) {
  const left=-3.95, right=-.64, center=-2.275;
  const rodY=3.605, rodZ=-1.415;
  const handle=new T.Vector3(-3.905,2.52,-1.245);
  const object=new T.Group(), fixtures=new T.Group();
  object.name='Window drapes and pull';fixtures.name='Curtain rail and brackets';
  object.position.copy(handle);
  // Both panels stay clickable. The training leader points to the fixed grip.
  object.userData.pickBounds={min:[-.085,-.15,-.07],max:[.085,.17,.07]};
  scene.add(object,fixtures);
  const finish=(color,metalness=.12,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const agedBrass=finish(0x8a754a,.63,.49), iron=finish(0x403c32,.62,.66);
  const cordMat=finish(0xa58c60,.02,.97), gripMat=finish(0xa27647,.1,.58);
  const fixedMeshes=new Map();
  function hardware(geometry,material,x,y,z,rx=0,ry=0,rz=0) {
    if(!fixedMeshes.has(material))fixedMeshes.set(material,[]);
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
    const part=geometry.index?geometry.toNonIndexed():geometry;
    part.applyMatrix4(matrix);
    fixedMeshes.get(material).push(part);
    if(part!==geometry)geometry.dispose();
  }
  hardware(new T.CylinderGeometry(.023,.023,right-left+.2,16),iron,center,rodY,rodZ,0,0,Math.PI/2);
  for(const x of [left-.112,right+.112]){
    hardware(new T.SphereGeometry(.045,12,8),agedBrass,x,rodY,rodZ);
    hardware(new T.CylinderGeometry(.035,.035,.042,14),agedBrass,x+(x<center?.044:-.044),rodY,rodZ,0,0,Math.PI/2);
  }
  for(const x of [left+.035,right-.035]){
    hardware(new T.BoxGeometry(.085,.14,.029),iron,x,rodY+.05,-1.797);
    hardware(new T.CylinderGeometry(.017,.018,.38,10),iron,x,rodY+.055,-1.602,Math.PI/2);
    hardware(new T.CylinderGeometry(.022,.024,.085,12),iron,x,rodY+.026,rodZ);
    for(const y of [rodY+.005,rodY+.096])hardware(new T.SphereGeometry(.010,8,6),agedBrass,x,y,-1.781);
  }
  for(const [mat,parts] of fixedMeshes){
    const result=new T.BufferGeometry();
    for(const item of ['position','normal','uv']){
      const size=parts[0].getAttribute(item).itemSize;
      const length=parts.reduce((sum,part)=>sum+part.getAttribute(item).array.length,0);
      const values=new Float32Array(length);let offset=0;
      for(const part of parts){const source=part.getAttribute(item).array;values.set(source,offset);offset+=source.length;}
      result.setAttribute(item,new T.BufferAttribute(values,size));
    }
    parts.forEach(part=>part.dispose());
    const mesh=new T.Mesh(result,mat);mesh.castShadow=true;mesh.receiveShadow=true;fixtures.add(mesh);
  }

  function makeTextile() {
    const c=document.createElement('canvas');c.width=384;c.height=512;
    const ctx=c.getContext('2d'), image=ctx.createImageData(c.width,c.height);
    let seed=36;
    function fleck(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    for(let y=0;y<c.height;y++){
      const cross=2.1*Math.sin(y*2.39)+1.8*Math.sin(y*.83);
      for(let x=0;x<c.width;x++){
        const slant=((x>>4)&1)?x+y:x-y;
        const wool=4.5*Math.cos(slant*2.11)+1.5*Math.sin(x*1.51)+cross+(fleck()-.5)*9;
        const dye=3.3*Math.sin(y*.037+Math.sin(x*.025)*.67)+2*Math.sin(x*.068);
        const i=(y*c.width+x)*4;
        image.data[i]=137+wool+dye;image.data[i+1]=99+wool*.74+dye;image.data[i+2]=81+wool*.67+dye;
        image.data[i+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
    // A faded selvedge follows the moving fabric, with a pair of woven stripes
    // and a stitched hem like a reused military blanket.
    for(const [y,h,colour] of [[467,7,'rgba(61,70,65,.55)'],[477,2,'rgba(198,177,128,.65)'],[484,3,'rgba(64,73,65,.55)'],
                               [11,8,'rgba(67,54,45,.24)'],[509,3,'rgba(60,47,40,.38)']]){
      ctx.fillStyle=colour;ctx.fillRect(0,y,c.width,h);
    }
    for(const y of [17,499,504]){
      ctx.fillStyle='rgba(204,175,141,.41)';for(let x=0;x<c.width;x+=6)ctx.fillRect(x,y,3,1);
    }
    for(const x of [3,c.width-5]){
      ctx.fillStyle='rgba(81,54,45,.47)';ctx.fillRect(x,0,2,c.height);
      ctx.fillStyle='rgba(220,187,156,.3)';for(let y=1;y<c.height;y+=6)ctx.fillRect(x+2,y,1,3);
    }
    const texture=new T.CanvasTexture(c);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    return texture;
  }
  const wool=new T.MeshStandardMaterial({color:0xffffff,map:makeTextile(),roughness:1,side:T.DoubleSide});
  const cols=64, rows=14, waves=8;
  const panels=[-1,1].map((side,index)=>{
    const geo=new T.PlaneGeometry(1,1,cols,rows),positions=geo.attributes.position;
    // Daylight behind the liner is attenuated by the actual aperture. Excluding
    // the tightly packed cloth from the pendant's shadow map prevents stippling
    // where several folds share one shadow texel at a grazing angle.
    const mesh=new T.Mesh(geo,wool);mesh.receiveShadow=true;
    mesh.name=index?'Right wool panel':'Left wool panel';
    // Keep the object's origin on the cord; the panels are sewn in world space.
    mesh.position.copy(handle).multiplyScalar(-1);
    mesh.frustumCulled=false;object.add(mesh);
    const rings=new T.InstancedMesh(new T.TorusGeometry(.044,.0075,7,16),agedBrass,waves+1);
    rings.name='Curtain rings';rings.position.copy(mesh.position);rings.frustumCulled=false;object.add(rings);
    return {side,geo,positions,rings};
  });

  function pullPiece(geometry,mat,x,y,z){
    const part=new T.Mesh(geometry,mat);part.position.set(x,y,z).sub(handle);
    part.castShadow=true;part.receiveShadow=true;object.add(part);
    return part;
  }
  const loop=new T.CatmullRomCurve3([
    new T.Vector3(-3.94,3.615,rodZ),new T.Vector3(-3.928,3.51,-1.36),
    new T.Vector3(-3.924,3.03,-1.295),new T.Vector3(handle.x-.017,2.618,handle.z),
    new T.Vector3(handle.x,2.593,handle.z+.003),new T.Vector3(handle.x+.014,2.615,handle.z),
    new T.Vector3(-3.89,3.052,-1.30),new T.Vector3(-3.885,3.515,-1.363),new T.Vector3(-3.877,3.599,rodZ)
  ]);
  pullPiece(new T.TubeGeometry(loop,42,.006,6,false),cordMat,0,0,0);
  const silhouette=[[.0,-.116],[.026,-.112],[.039,-.089],[.041,-.064],[.033,-.045],[.021,.022],
                    [.028,.053],[.026,.075],[.012,.086],[.0,.087]].map(([x,y])=>new T.Vector2(x,y));
  pullPiece(new T.LatheGeometry(silhouette,16),gripMat,handle.x,handle.y,handle.z);
  for(const [dy,r,h] of [[-.089,.037,.008],[.057,.027,.012],[.080,.017,.018]]){
    pullPiece(new T.CylinderGeometry(r,r,h,14),agedBrass,handle.x,handle.y+dy,handle.z);
  }

  const xyz=new T.Object3D();
  let progress=0,target=0,from=0,startTime=null,active=false;
  let hem=0,hemFrom=0;
  function clothX(side,u,v,p) {
    const extent=side<0?center-left:right-center;
    const gathered=.30+.14*v+.012*Math.sin(v*Math.PI);
    // The free hem trails the leading rings slightly in mid travel.
    const q=p+(hem-p)*v*v;
    const width=gathered+(extent-gathered+.058)*q;
    const sway=.014*Math.sin(v*3.4+u*14+side*.49)*v*(.4+Math.sin(p*Math.PI)*1.6)*Math.sin(u*Math.PI);
    return (side<0?left:right)-side*width*u+sway;
  }
  function shape(p) {
    for(const panel of panels){
      const {side,geo,positions,rings}=panel;
      for(let row=0,k=0;row<=rows;row++){
        const v=row/rows;
        for(let col=0;col<=cols;col++,k++){
          // Increasing GPU u points right, independent of each panel's pulley direction.
          const u=side<0?col/cols:1-col/cols;
          const phase=u*waves*Math.PI*2+(.19+.42*p)*Math.sin(v*3.6+u*8+side*.63)*v;
          const fold=Math.cos(phase);
          const ripple=Math.sin(phase*2+.2)*(.0018+.003*p)*(1-v*.26);
          const depth=(.014+.021*p)*(1+.27*v);
          const x=clothX(side,u,v,p);
          const y=3.557-v*2.123-.010*(1-fold)*((1-v)*.53+v*.83)
                 +.011*Math.sin(u*7.7+side*.8)*v**3;
          const billow=(p-hem)*Math.sin(u*Math.PI)*v*v;
          const z=rodZ+.031+depth*fold+ripple+.026*v*v+(side>0?.017:0)+billow*.19;
          positions.setXYZ(k,x,y,z);
        }
      }
      positions.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
      for(let i=0;i<=waves;i++){
        const u=i/waves;
        xyz.position.set(clothX(side,u,0,p),rodY,rodZ+.004);
        xyz.rotation.set(0,Math.PI/2,.045*Math.sin(i*2+side));
        xyz.updateMatrix();rings.setMatrixAt(i,xyz.matrix);
      }
      rings.instanceMatrix.needsUpdate=true;rings.computeBoundingSphere();
    }
  }
  shape(0);
  function setProgress(value) {
    progress=Math.max(0,Math.min(1,Number(value)||0));target=progress;from=progress;
    hem=hemFrom=progress;active=false;startTime=null;shape(progress);
  }
  function setClosed(closed,instant=false) {
    const next=closed?1:0;
    if(instant){setProgress(next);return;}
    if(target===next)return;
    from=progress;hemFrom=hem;target=next;startTime=null;active=from!==target||hem!==target;
  }
  function update(time,effects=true) {
    if(!active)return progress;
    if(!effects){setProgress(target);return progress;}
    if(startTime===null || time<startTime)startTime=time;
    const {curtainMs,glide}=window.PPK_ROOM_MOTION;
    const duration=curtainMs(Math.abs(target-from))*.001,elapsed=Math.min(1,Math.max(0,(time-startTime)/duration));
    // Leading rings reach the stop before the weighted lower hems. Capture
    // both positions above so a second tug can reverse a half-closed curtain.
    progress=from+(target-from)*glide(elapsed/.91,.31);
    hem=hemFrom+(target-hemFrom)*glide((elapsed-.04)/.96,.38);
    shape(progress);
    if(elapsed===1)active=false;
    return progress;
  }
  return {object,setClosed,setProgress,update,get progress(){return progress;},get moving(){return active;}};
};

// The desk and the photographed renderer share the same printed labels.
// Each disk is 90 × 96 mm. The small corner chamfer keys the shutter end.
(() => {
  'use strict';
  const volumes=window.PPKRecords?.volumes.slice(0,3)||[
    {id:'atlas',name:'АТЛАС',note:'ОСТРОВА',serial:'01',foil:'#8dcfba',plastic:'#203e43'},
    {id:'industry',name:'ТОРГОВЛЯ',note:'РАСЧЁТЫ',serial:'02',foil:'#ffd15f',plastic:'#bd8725'},
    {id:'bestiary',name:'БЕСТИАРИЙ',note:'ФЛОРА И ФАУНА',serial:'03',foil:'#80d8ff',plastic:'#347fa6'}
  ];
  const atlasW=568,atlasH=608, pi=Math.PI;
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  function paint(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));return c;
  }
  function letters(c,value,x,y,px,color,width,align='left',family='monospace'){
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
    c.font='bold '+px+'px '+family;c.fillText(value,x,y,width);
  }
  function rect(c,x,y,w,h,r,color){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  }
  function ramp(c,colors,x,y,ex,ey){
    const g=c.createLinearGradient(x,y,ex,ey);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function grain(c,seed,count,w,h,dx=0,dy=0){
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<count;i++){
      c.fillStyle=rnd()>.58?'#fff5cd26':'#0e111123';
      c.fillRect(dx+w*rnd(),dy+h*rnd(),1.3+rnd()*(i%71?1.8:25),rnd()+.35);
    }
  }
  function emblem(c,id,x,y,r,ink){
    c.save();c.translate(x,y);c.scale(r/48,r/48);
    c.strokeStyle=ink;c.fillStyle=ink;c.lineJoin='round';c.lineCap='round';c.lineWidth=5;
    c.beginPath();c.arc(0,0,45,0,2*pi);c.stroke();
    if(id==='atlas'){
      c.beginPath();c.arc(15,-19,8,0,2*pi);c.fill();
      c.beginPath();c.moveTo(-36,18);c.lineTo(-11,-20);c.lineTo(3,3);
      c.lineTo(13,-9);c.lineTo(35,18);c.closePath();c.fill();
      c.fillRect(-21,23,42,4);
    }else if(id==='industry'){
      c.lineWidth=7;
      for(let j=0;j<2;j++){
        c.beginPath();c.moveTo(-24,-8);c.lineTo(24,-8);c.lineTo(10,-22);c.stroke();c.rotate(pi);
      }
    }else if(id==='star'){
      c.beginPath();
      for(let j=0;j<10;j++){
        const r=j%2?14:32,a=j*pi/5;
        c.lineTo(r*Math.sin(a),-r*Math.cos(a));
      }
      c.closePath();c.fill();
    }else if(id==='archive'){
      c.strokeRect(-22,-7,44,28);c.strokeRect(-26,-20,52,13);
      c.beginPath();c.moveTo(-6,2);c.lineTo(6,2);c.stroke();
    }else if(id==='signal'){
      c.beginPath();c.arc(0,0,6,0,2*pi);c.fill();
      for(const side of [0,pi])for(const r of [17,30]){
        c.beginPath();c.arc(0,0,r,side-.85,side+.85);c.stroke();
      }
    }else{
      for(let j=-3;j<=3;j+=2){
        c.beginPath();c.ellipse(j*8,-23+Math.abs(j)*4,6,9,j*.2,0,2*pi);c.fill();
      }
      c.beginPath();c.moveTo(0,23);c.bezierCurveTo(-40,38,-19,0,0,0);c.bezierCurveTo(19,0,40,38,0,23);c.fill();
    }
    c.restore();
  }
  function foilInk(foil){
    const n=parseInt(foil.slice(1),16);
    return (n>>16)*.21+(n>>8&255)*.72+(n&255)*.07<132?'#fff9e0':'#192627';
  }
  function diskFace(v){
    // Reuse the grain plates across volumes instead of replaying thousands
    // of tiny paint commands in the middle of a magazine change.
    brushed??=paint(294,225,c=>grain(c,57032,1350,294,225));
    specks??=paint(atlasW,atlasH,c=>grain(c,98268,4900,atlasW,atlasH));
    return paint(atlasW,atlasH,c=>{
      c.beginPath();c.moveTo(12,0);c.lineTo(510,0);c.lineTo(568,58);c.lineTo(568,597);
      c.quadraticCurveTo(568,608,557,608);c.lineTo(11,608);c.quadraticCurveTo(0,608,0,597);
      c.lineTo(0,12);c.quadraticCurveTo(0,0,12,0);c.closePath();c.clip();
      c.fillStyle=v.plastic;c.fillRect(0,0,568,608);
      c.fillStyle=ramp(c,['#ffffff36','#ffffff08','#0003'],0,0,235,590);c.fillRect(0,0,568,608);
      c.lineWidth=7;c.strokeStyle='#d2dde831';c.stroke();c.strokeStyle='#0b131660';c.lineWidth=3;c.strokeRect(7,6,554,596);
      const ink='#192627';
      // Sliding brushed-steel jacket, stamped guides and read head aperture.
      rect(c,55,-18,426,258,10,'#121b1c');rect(c,60,-15,417,252,9,'#263134');
      rect(c,62,-8,403,240,6,'#161f21');rect(c,173,-8,303,244,10,'#0f1414');
      rect(c,176,-8,300,239,9,ramp(c,['#777e80','#e3e3da','#a7aaa6','#858c89','#c9ccbf','#999d9c'],184,0,472,120));
      c.drawImage(brushed,179,0);
      rect(c,179,0,294,3,1,'#eeeae8');rect(c,181,224,288,4,1,'#d7d4ca');
      rect(c,376,18,70,192,6,'#f3ede0');rect(c,375,16,70,192,5,'#464845');
      rect(c,378,18,65,188,4,ramp(c,['#121920','#292b30','#12181c'],378,20,440,20));
      rect(c,383,30,54,164,2,'#121618');rect(c,197,173,149,34,4,'#7c847f99');
      letters(c,'MF  2HD',270,191,22,'#363e3f',114,'center');
      c.beginPath();c.moveTo(25,34);c.lineTo(39,59);c.lineTo(11,59);c.closePath();c.fillStyle='#efe7d4ad';c.fill();
      for(const x of [22,510]){
        for(let i=0;i<10;i++)rect(c,x,300+i*12,36,5,2,'#0d141675');
        rect(c,x,545,36,38,4,'#121617');
        rect(c,x+3,548,30,32,1,'#080d10');
        rect(c,x,582,36,3,1,'#d8e8db57');
      }
      rect(c,25,548,30,14,2,'#41494a');rect(c,28,550,25,3,1,'#899490');
      letters(c,'HD',522,172,26,'#d3d9cc81',49,'center','sans-serif');
      rect(c,66,249,436,378,11,'#152020');
      rect(c,73,256,422,365,6,ramp(c,['#e7e5cd','#d8d5be','#c9c4aa'],100,273,350,582));
      rect(c,73,256,422,57,[6,6,0,0],v.foil);
      letters(c,'ВИАДЕИЛ',91,286,30,foilInk(v.foil),205);
      letters(c,'3.5″  1.44 МБ',475,286,21,foilInk(v.foil),159,'right');
      // The short phosphor inlays and the paper have different afterglow.
      for(const x of [36,523]){
        rect(c,x-4,274,17,177,7,'#162322');
        rect(c,x,279,9,167,4,v.foil);
        rect(c,x+2,281,4,162,2,'#fffddf88');
      }
      emblem(c,v.icon||v.id,135,388,48,ink);
      const split=v.name.length>=11&&v.name.match(/^(.{4,9}) (.{3,10})$/);
      if(split){
        letters(c,split[1],202,344,36,ink,278,'left','sans-serif');
        letters(c,split[2],202,383,36,ink,278,'left','sans-serif');
      }else letters(c,v.name,202,v.note?370:386,48,ink,277,'left','sans-serif');
      letters(c,v.note||'',204,425,28,'#374439',274);
      for(let i=0;i<4;i++)rect(c,87,461+i*31,391,1.8,0,'#2e525757');
      rect(c,90,469,69,46,3,ink);
      letters(c,v.serial,124,493,38,'#f4efd8',56,'center');
      for(let x=177;x<325;x+=7)rect(c,x,477,1+(x*x%5),32,0,'#303a3c');
      letters(c,'А / '+v.serial,478,493,24,ink,117,'right');
      rect(c,73,563,422,45,0,v.foil);
      c.drawImage(specks,0,0);
    });
  }
  // Keep at most two trays of prints. A cross-tray swap visits both
  // in quick succession while the old disk is returned to its pocket.
  const prints=new Map();
  let brushed,specks;
  function faces(page=volumes){
    return Object.fromEntries(page.map(v=>{
      const key=JSON.stringify([v.id,v.name,v.note,v.serial,v.foil,v.plastic,v.icon]);
      const face=prints.get(key)||diskFace(v);
      prints.delete(key);prints.set(key,face);
      if(prints.size>6)prints.delete(prints.keys().next().value);
      return [v.id,face];
    }));
  }
  const W=1792,H=1280, stride=592;
  function printStock(T){
    const map=new T.CanvasTexture(paint(W,H,()=>{}));
    const emissiveMap=new T.CanvasTexture(paint(W/2,H/2,()=>{}));
    for(const tex of [map,emissiveMap]){
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    }
    const c=map.image.getContext('2d'),glow=emissiveMap.image.getContext('2d');
    glow.scale(.5,.5);
    function expose(x,y,w,h,alpha){
      glow.globalAlpha=alpha;
      glow.drawImage(map.image,x,y,w,h,x,y,w,h);
    }
    c.fillStyle='#192020';c.fillRect(0,0,W,H);
    for(let i=0;i<3;i++){
      c.save();c.translate(i*stride,0);
      // A bare stamped steel pocket, identical when empty or unassigned.
      rect(c,8,632,568,576,16,ramp(c,['#1f2624','#434941','#1d2525'],8,632,8,1208));
      for(let k=0;k<8;k++){
        for(let n=0;n<2;n++){
          rect(c,54+k*62,665+n*415,26,94,12,'#666960');
          rect(c,54+k*62,662+n*415,26,94,12,'#101819');
        }
      }
      rect(c,39,791,506,255,12,'#161c1a');
      rect(c,44,796,496,245,8,'#2d3533');
      for(const x of [97,456]){
        rect(c,x,827,32,188,12,'#586059');
        rect(c,x,823,32,188,12,'#1b2423');
      }
      rect(c,236,801,112,178,11,'#181f1e');
      rect(c,246,798,92,168,9,ramp(c,['#333b38','#73796e','#3d4846','#828679'],246,798,246,966));
      grain(c,829+i,1400,568,576,8,632);
      c.restore();
    }
    function refill(page){
      const labels=faces(page);
      c.fillStyle='#192020';c.fillRect(0,0,W,625);c.fillRect(0,1210,W,H-1210);
      glow.globalAlpha=1;glow.fillStyle='#000';glow.fillRect(0,0,W,H);
      for(let i=0;i<page.length;i++){
        const v=page[i],dx=i*stride+8;
        c.drawImage(labels[v.id],dx,8);
        rect(c,dx,1216,568,52,2,v.foil);
        letters(c,v.serial,dx+284,1245,48,foilInk(v.foil),160,'center');
        for(const x of [36,392])for(let n=0;n<8;n++)
          rect(c,dx+x+18*n,1234,3,16,0,'#1c2a2777');
      }
      // Finish the atlas before sampling it to avoid a full canvas copy
      // between every pair of exposures on GPU-backed 2D contexts.
      for(let i=0;i<page.length;i++){
        const dx=i*stride+8;
        expose(dx+73,264,422,56,.56);
        expose(dx+73,320,422,212,.51);
        expose(dx+34,285,13,170,1);expose(dx+521,285,13,170,1);
        expose(dx,1216,568,52,.35);
      }
      map.needsUpdate=emissiveMap.needsUpdate=true;
    }
    return {map,emissiveMap,refill};
  }

  function build({T,scene,terminal,register,mesh}){
    const V=(...args)=>new T.Vector3(...args);
    const pivot=V(2.41,1.235,.218), pitch=-32*pi/180, halfTurn=pi/2;
    const axis=V(1,0,0), up=V(0,1,0).applyAxisAngle(axis,pitch);
    const shelfQ=new T.Quaternion().setFromAxisAngle(axis,pitch);
    const rack=register('disks',pivot.x,pivot.y,pivot.z);
    const drive=register('floppy',0,0,0,terminal.rotation.y);
    drive.position.copy(terminal.localToWorld(V(-.125,.183,.394)));
    const paintMat=new T.MeshStandardMaterial({roughness:.72,metalness:.1,vertexColors:true});
    const {map,emissiveMap,refill}=printStock(T);
    const printMat=new T.MeshStandardMaterial({map,emissiveMap,emissive:0xffffff,
      emissiveIntensity:.75,roughness:.71,metalness:.035});
    printMat.color.setScalar(1.34);
    // A single draw for each rigid assembly. No moving part is folded
    // into the static room batch. Only the phosphor is emissive.
    function parts(parent,mat=paintMat){
      const pos=[],normal=[],data=[],indices=[];
      let tilted=false;
      function put(geometry,x,y,z,color,rx=0,rz=0){
        if(rz)geometry.rotateZ(rz);
        if(rx)geometry.rotateX(rx);
        geometry.translate(x,y,z);
        if(tilted)geometry.rotateX(pitch);
        const first=pos.length/3, a=geometry.attributes;
        for(const value of a.position.array)pos.push(value);
        for(const value of a.normal.array)normal.push(value);
        if(mat===paintMat){
          const rgb=new T.Color(color);
          for(let i=0;i<a.position.count;i++)data.push(rgb.r,rgb.g,rgb.b);
        }else{
          const [sx,sy,sw,sh]=color;
          for(let i=0;i<a.uv.count;i++){
            const u=a.uv.getX(i),v=a.uv.getY(i);
            data.push((sx+u*sw)/W,1-(sy+(1-v)*sh)/H);
          }
        }
        if(geometry.index)for(const value of geometry.index.array)indices.push(value+first);
        else for(let j=0;j<a.position.count;j++)indices.push(first+j);
        geometry.dispose();
      }
      function box(x,y,z,w,h,d,color,rx=0,rz=0){
        put(new T.BoxGeometry(w,h,d),x,y,z,color,rx,rz);
      }
      function bevel(x,y,z,w,h,d,r,color){
        const shape=new T.Shape(),a=w*.5,b=h*.5;
        shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.lineTo(a,-b+r);shape.lineTo(a,b-r);
        shape.lineTo(a-r,b);shape.lineTo(-a+r,b);shape.lineTo(-a,b-r);shape.lineTo(-a,-b+r);shape.closePath();
        const edge=Math.min(.002,r*.38,d*.18);
        const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:1,bevelThickness:edge,bevelSize:edge});
        put(g,x,y,z-d*.5,color);
      }
      function screw(x,y,z,r,angle=.41){
        put(new T.CylinderGeometry(r*.87,r,.003,10),x,y,z,0xb29b6b,halfTurn);
        box(x,y,z+.0017,1.42*r,.24*r,.001,0x1a2323,0,angle);
      }
      function print(x,y,z,w,h,uv){
        put(new T.PlaneGeometry(w,h),x,y,z,uv);
      }
      function finish(shadows=true){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
        geo.setAttribute(mat===paintMat?'color':'uv',new T.Float32BufferAttribute(data,mat===paintMat?3:2));
        geo.setIndex(indices);
        const out=mesh(parent,geo,mat,0,0,0);
        out.userData.articulated=true;out.castShadow=shadows;out.receiveShadow=true;
        return out;
      }
      return {box,screw,bevel,put,print,finish,slope(){tilted=true;}};
    }

    // Folded steel base, rubber pads, sloped spring guides and a metal
    // retainer which leaves the index and paper label above its lip.
    const shell=parts(rack),plate=parts(rack,printMat);
    const enamel=0x546050,trim=0x8c957d,liner=0x182020,edge=0x3e4a42;
    // The matching metal archive box raises the wick adjuster above the
    // file dividers. This is separate from the selectable area of the rack.
    const bin=parts(scene);
    bin.bevel(0,.098,0,.524,.179,.482,.017,edge);
    bin.bevel(0,.198,0,.543,.043,.497,.008,enamel);
    bin.box(0,.175,0,.534,.006,.492,liner);
    bin.box(0,.219,0,.491,.007,.453,0x29302a);
    bin.put(new T.CylinderGeometry(.182,.185,.011,32),0,.227,0,liner);
    bin.put(new T.CylinderGeometry(.164,.17,.004,32),0,.233,0,edge);
    for(const s of [-1,1]){
      for(const depth of [-.192,.192]){
        bin.box(s*.209,.007,depth,.063,.014,.066,liner);
        bin.put(new T.CylinderGeometry(.008,.01,.004,10),s*.209,.223,depth,0x716547);
        bin.box(s*.209,.225,depth,.012,.001,.002,liner);
      }
      bin.bevel(s*.183,.153,.245,.052,.082,.01,.004,liner);
      bin.bevel(s*.183,.151,.253,.03,.056,.008,.003,0x9a8459);
      bin.box(s*.183,.148,.258,.041,.018,.006,0xb7a078);
      bin.screw(s*.183,.132,.259,.004,s);
    }
    bin.bevel(0,.09,.246,.197,.053,.007,.005,trim);
    bin.box(0,.09,.251,.166,.035,.004,liner);
    bin.box(0,.09,.255,.121,.011,.018,0xa18b69);
    bin.finish().position.set(2.64,1.031,-.41);
    for(const side of [-1,1]){
      for(const depth of [-.11,.12])
        shell.box(.415*side,-.196,depth,.113,.018,.068,0x1c1e19);
      shell.box(.479*side,-.145,0,.022,.062,.358,edge);
      shell.box(.478*side,-.032,-.112,.022,.257,.038,enamel,.235);
    }
    shell.bevel(0,-.17,0,.983,.038,.368,.012,enamel);
    shell.box(0,-.148,0,.918,.003,.34,liner);
    shell.box(0,-.174,.185,.917,.008,.003,trim);
    shell.slope();plate.slope();
    shell.bevel(0,.01,-.028,.973,.35,.024,.016,enamel);
    shell.box(0,.184,-.026,.938,.006,.034,trim);
    for(const x of [-.471,-.155,.155,.471]){
      const end=Math.abs(x)>.3;
      shell.bevel(x,.004,.002,end?.027:.01,.336,.058,.004,end?enamel:edge);
      shell.box(x,.01,.033,end?.017:.008,.303,.003,trim);
      if(end)shell.screw(x,.134,.036,.007,x*4);
    }
    shell.bevel(0,-.167,.007,.963,.027,.083,.01,edge);
    shell.bevel(0,-.14,.033,.966,.051,.021,.009,enamel);
    for(let i=0;i<3;i++){
      const x=(i-1)*.31, u=i*stride+9;
      shell.box(x,-.14,.045,.244,.042,.005,liner);
      shell.box(x,-.14,.048,.224,.036,.002,trim);
      plate.print(x,.01,-.012,.282,.299,[u,633,566,574]);
      plate.print(x,-.14,.050,.202,.028,[u,1217,566,50]);
      for(const s of [-1,1]){
        shell.screw(x+s*.111,-.14,.05,.005,s*1.3);
        shell.box(x+s*.139,.013,-.009,.008,.294,.009,liner);
      }
    }
    shell.finish();plate.finish(false);
    const shadowTex=new T.CanvasTexture(paint(192,96,c=>{
      c.fillStyle='#000';c.shadowColor='#000d';c.shadowBlur=10;
      rect(c,13,16,166,64,7,'#000a');
    }));
    const contact=mesh(rack,new T.PlaneGeometry(1.17,.54),new T.MeshBasicMaterial({
      map:shadowTex,transparent:true,opacity:.85,depthWrite:false,toneMapped:false
    }),0,-.203,0);
    contact.rotation.x=-halfTurn;contact.receiveShadow=contact.castShadow=false;contact.raycast=()=>{};
    contact.userData.articulated=true;
    // Enlarge the pick area around the faces, not the feet: the tablet
    // immediately in front must stay fully tappable from a low seat.
    rack.userData.pickBounds={min:[-.498,-.117,-.121],max:[.498,.159,.128]};
    const places=volumes.map((_,i)=>{
      const x=pivot.x+(i-1)*.31;
      const slot=register('disk-'+i,x,pivot.y,pivot.z);
      slot.rotation.x=pitch;
      slot.userData.pickBounds={min:[-.149,-.166,-.016],max:[.149,.173,.027]};
      const proxy=mesh(slot,new T.BoxGeometry(.298,.338,.043),new T.MeshBasicMaterial({visible:false}),0,.003,.005);
      proxy.userData.articulated=true;proxy.castShadow=proxy.receiveShadow=false;
      return slot;
    });

    // A spring-loaded key on either cheek operates the three-place magazine.
    const keys=[-1,1].map(side=>{
      const id=side<0?'prev':'next';
      const slot=register('disk-'+id,pivot.x+side*.519,pivot.y,pivot.z);
      slot.rotation.x=pitch;
      slot.userData.pickBounds={min:[-.05,-.101,-.035],max:[.05,.101,.049]};
      const frame=parts(slot),cap=new T.Group();
      slot.add(cap);
      frame.bevel(0,0,-.013,.071,.177,.056,.01,enamel);
      frame.bevel(0,0,.013,.067,.138,.016,.006,liner);
      for(const y of [-.076,.076])frame.screw(0,y,.017,.005,y*12);
      frame.finish(false);
      const button=parts(cap);
      button.bevel(0,0,.024,.054,.124,.026,.008,0x897857);
      button.bevel(0,0,.036,.049,.119,.007,.006,0x364339);
      for(const y of [-.049,-.043,.043,.049])button.box(0,y,.041,.028,.002,.001,trim);
      button.finish(false);
      const glyph=new T.Shape();
      glyph.moveTo(-.015,-.026);glyph.lineTo(.013,0);glyph.lineTo(-.015,.026);
      glyph.lineTo(-.015,.012);glyph.lineTo(-.002,0);glyph.lineTo(-.015,-.012);glyph.closePath();
      const arrow=mesh(cap,new T.ShapeGeometry(glyph),new T.MeshBasicMaterial({toneMapped:false}),0,0,.042);
      arrow.rotation.z=side<0?pi:0;
      arrow.userData.articulated=true;arrow.castShadow=arrow.receiveShadow=false;
      return {id,slot,cap,arrow};
    });
    // The roller screens cover the pockets during a magazine change. Their
    // lower edges stay inside the retaining lip, clear of the drive path.
    const shutters=places.map((_,i)=>{
      const roller=new T.Group();rack.add(roller);
      roller.position.set((i-1)*.31,-.129,.018).applyAxisAngle(axis,pitch);
      roller.rotation.x=pitch;
      const slats=parts(roller);
      slats.box(0,.15,0,.298,.3,.006,edge);
      for(let j=0;j<20;j++){
        slats.box(0,.014+j*.015,.003,.297,.002,.002,liner);
        slats.box(0,.011+j*.015,.003,.297,.001,.002,enamel);
      }
      slats.bevel(0,.299,.004,.296,.014,.006,.003,trim);
      slats.finish(false);
      return roller;
    });

    // The slot is a real gap. A shallow recessed black stop hides the
    // media behind the fascia, just above the highest bank of keys.
    const front=parts(drive);
    const black=0x13181a,rim=0x3c4141;
    front.bevel(0,0,-.014,.617,.089,.023,.011,rim);
    front.box(-.011,0,.000,.592,.073,.008,black);
    front.box(0,.024,.01,.595,.023,.024,0x2d3534);
    front.box(0,-.024,.01,.595,.024,.024,0x2d3534);
    front.box(-.254,0,.011,.084,.039,.023,rim);
    front.box(.204,0,.011,.18,.039,.023,rim);
    front.box(-.049,.011,.014,.327,.002,.013,0x696d62);
    front.box(-.049,-.011,.014,.327,.002,.013,0x181b1c);
    for(const x of [-.285,.283])front.screw(x,0,.024,.006,x*3);
    for(let k=0;k<3;k++)front.box(-.049,.017+.006*k,.023,.317,.002,.001,black);
    front.bevel(.184,-.003,.023,.085,.039,.004,.003,black);
    front.box(-.248,-.007,.023,.04,.019,.003,black);
    front.box(-.256,.012,.024,.003,.009,.001,0xc0b89f);
    front.box(-.251,.012,.024,.003,.009,.001,0xc0b89f);
    front.box(-.253,.012,.024,.006,.002,.001,0xc0b89f);
    front.box(-.242,.012,.024,.009,.009,.001,0xc0b89f);
    front.box(-.243,.012,.0248,.004,.005,.001,black);
    front.finish();
    drive.userData.pickBounds={min:[-.313,-.05,-.023],max:[.313,.05,.04]};
    const piston=new T.Group();drive.add(piston);
    const key=parts(piston);
    key.bevel(.184,-.003,.027,.074,.028,.016,.005,0xbcb297);
    key.put(new T.CylinderGeometry(.010,.010,.001,3),.184,.000,.0365,black,-halfTurn);
    key.box(.184,-.009,.0365,.018,.002,.001,black);
    key.finish(false);
    const led=mesh(drive,new T.BoxGeometry(.031,.01,.003),new T.MeshBasicMaterial({toneMapped:false}),-.248,-.007,.026);
    led.userData.articulated=true;led.castShadow=led.receiveShadow=false;
    // When paging away from the loaded disk, only its exposed edge is visible.
    const tail=mesh(drive,new T.BoxGeometry(.278,.009,.012),
      new T.MeshStandardMaterial({roughness:.71}),-.049,0,.020);
    tail.userData.articulated=true;tail.castShadow=false;tail.receiveShadow=true;
    const diskForm=new T.Shape();
    diskForm.moveTo(-.137,-.152);diskForm.lineTo(.137,-.152);
    diskForm.lineTo(.142,-.147);diskForm.lineTo(.142,.123);diskForm.lineTo(.113,.152);
    diskForm.lineTo(-.137,.152);diskForm.lineTo(-.142,.147);
    diskForm.lineTo(-.142,-.147);diskForm.closePath();
    const diskGeo=new T.ExtrudeGeometry(diskForm,{depth:.009,bevelThickness:.001,bevelSize:.001,bevelSegments:1});
    diskGeo.translate(0,0,-.0045);
    const items=volumes.map((v,i)=>{
      const geo=diskGeo.clone();
      const {normal,position,uv}=geo.attributes;
      const u=i*stride+9;
      for(let j=0;j<position.count;j++){
        const s=(position.getX(j)+.142)/.284, t=(.152-position.getY(j))/.304;
        if(normal.getZ(j)>.9)
          uv.setXY(j,(u+566*s)/W,1-(9+606*t)/H);
        else if(position.getY(j)<-.15&&Math.abs(position.getX(j))<.142)
          uv.setXY(j,(u+235)/W,1-591/H);
        else uv.setXY(j,(u+24)/W,1-157/H);
      }
      const disk=mesh(scene,geo,printMat,0,0,0);
      // The room refreshes the desk and ceiling shadows at key stages
      // of the transport, including when a disk leaves the steel pocket.
      disk.castShadow=disk.receiveShadow=true;disk.userData.articulated=true;
      return {disk,id:v.id,slot:places[i].position,lift:0};
    });
    diskGeo.dispose();

    const guideFrom=drive.localToWorld(V(-.049,0,.026-.152));
    const guideTo=drive.localToWorld(V(-.049,0,.243));
    const flatQ=drive.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,-halfTurn));
    const aboveSlot=V(), tilt=V(0,0,1);
    // Traverse the same reversible path in either direction. A straight
    // translation through the throat keeps the jacket parallel to the rails.
    // Once clear, move over the keyboard and bank towards the chosen pocket.
    function move(item,slide,flight,seat){
      const o=item.disk, p=o.position;
      o.quaternion.slerpQuaternions(flatQ,shelfQ,flight);
      if(flight<=0){p.lerpVectors(guideFrom,guideTo,slide);return;}
      aboveSlot.copy(item.slot).addScaledVector(up,.132);
      if(flight>=1){
        p.lerpVectors(aboveSlot,item.slot,seat).addScaledVector(up,.036*item.lift*seat);
        return;
      }
      const lift=4*flight*(1-flight);
      p.lerpVectors(guideTo,aboveSlot,flight);
      p.z+=.302*lift;p.y+=.286*lift;
      o.rotateOnAxis(tilt,-.101*lift);
    }

    let last,page;
    function update(state){
      const {id,next,current,incoming,progress:p=0,time=0,focus,hover,powered,reading,
        volumes:shown=volumes,flip=0,pages=1}=state;
      const dt=last===undefined?.1:Math.max(0,Math.min(.2,time-last));last=time;
      const changing=!!next&&next!==id;
      if(page!==shown){
        page=shown;refill(page);
        items.forEach((item,i)=>{
          item.id=page[i]?.id;item.lift=0;item.disk.visible=!!page[i];
        });
      }
      for(const {id,slot,cap,arrow} of keys){
        slot.visible=pages>1;
        const hot=hover===id;
        cap.position.z=.003*hot-.009*Math.abs(flip);
        arrow.material.color.setHex(hot?0xffefb5:0xb6b185);
      }
      for(let i=0;i<3;i++){
        const roller=shutters[i];
        roller.visible=!!flip;
        if(flip)roller.scale.y=Math.max(.001,smooth(Math.abs(flip)*1.26-.13*(1+(flip>0?i-1:1-i))));
      }
      const inserted=!changing||p<.127?current:p>=.9?incoming:null;
      tail.visible=!!inserted&&!page.some(v=>v.id===inserted.id);
      if(tail.visible)tail.material.color.set(inserted.foil);
      for(const item of items){
        if(!item.disk.visible)continue;
        const raised=hover===item.id&&!changing&&!flip&&item.id!==id&&focus>.75;
        item.lift+=(Number(raised)-item.lift)*(time?1-Math.exp(-dt*21):1);
        if(item.lift<.0005)item.lift=0;
        if(!changing&&item.id===id)move(item,0,0,0);
        else if(changing&&item.id===id){
          const slide=.31*smooth((p-.127)/.033)+.69*smooth((p-.157)/.041);
          move(item,slide,smooth((p-.198)/.188),smooth((p-.386)/.068));
        }else if(changing&&item.id===next){
          const slide=1-.46*smooth((p-.77)/.07)-.54*smooth((p-.84)/.06);
          move(item,slide,1-smooth((p-.56)/.21),1-smooth((p-.46)/.10));
        }else{
          item.disk.position.copy(item.slot).addScaledVector(up,.036*item.lift);
          item.disk.quaternion.copy(shelfQ);
        }
      }
      const press=changing?smooth((p-.106)/.013)-smooth((p-.13)/.024):0;
      piston.position.z=-.009*press;
      const busy=reading||changing&&((p>.106&&p<.16)||p>.819);
      led.material.color.setHex(busy?(Math.sin(time*34)>-.45?0xffbd63:0x9a4221):powered?0x945125:0x291e17);
    }
    function view(aspect,progress=null){
      // Keep the eye below the ceiling on narrow screens. Widen the lens
      // only if backing up would leave the room.
      // The room blends back to the desk from this wider pose. Returning
      // to the rack here would introduce a second zoom after insertion.
      const k=progress==null?0:smooth(progress/.135);
      const x=2.41-.56*k,y=1.233+.121*k,z=.218+.037*k;
      const half=Math.max(.31,.638/aspect)*(1-k)+Math.max(.55,1.255/aspect)*k;
      const len=Math.min(3.77,half/Math.tan(pi*15/180));
      const yaw=-.11-.1*k,rise=.67+.11*k,d=len/Math.hypot(yaw,rise,1);
      return {x,y,z,eyeX:x+d*yaw,eyeY:y+d*rise,eyeZ:z+d,fov:360/pi*Math.atan(half/len)};
    }
    update(window.PPKDiskDrive?.state?.()||{id:window.PPKViadeylBridge?.disk||'atlas',time:0});
    return {update,view};
  }
  window.PPKDiskModel=Object.assign(build,{faces,volumes,foilInk});
})();

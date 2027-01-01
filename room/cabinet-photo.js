// Lightweight 2D renderer for devices without usable WebGL. Every travel frame
// is photographed on the same dolly as the live renderer. Share one 2D canvas
// with the desk; the coordinates used for picking are the coordinates painted.
window.makeCabinetPhoto=function makeCabinetPhoto({ctx,load,viewport,lighting,refresh}) {
  const timing=window.PPK_ROOM_MOTION;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const ready=im=>im?.complete&&im.naturalWidth>0;
  let content=window.PPKCabinet?.snapshot()||{items:[],page:0,pages:1,lamp:true};
  let open=false,progress=0,motion=null,display=null,previous=null,blendSince=0;
  let pointerX=0,pointerY=0,offsetX=0,offsetY=0,lastDraw=0;
  const bundles=new Map(),labels=new Map(),wickMasks=new Map();
  function profile(){
    const {w,h}=viewport();
    return w/h<.75?'tall':w/h<1.34?'mid':'wide';
  }
  function bundle() {
    const name=profile(),{bits,curtains}=lighting(),n=(content.lamp?1:0)+(bits&4?2:0)+(curtains?4:0),key=name+n;
    if(bundles.has(key))return bundles.get(key);
    const prefix='env-cabinet-'+(name==='tall'?'border-':name==='mid'?'mid-':'');
    const still=load(prefix+n+'.webp');
    // Keep an unlit-lantern plate behind the wooden side panel. A second
    // small still is enough, with no second camera track to decode.
    const bay=(n&2)?2:(n&~1);
    const shelf=n===bay?still:bundles.get(name+bay)?.still||load(prefix+bay+'.webp');
    const b={name,key,still,shelf,power:!!(n&2),lamp:!!(n&1),track:null};
    bundles.set(key,b);
    // A track decodes to several megapixels. Keep only the current pair of light
    // states so switching the lamp repeatedly doesn't accumulate GPU surfaces.
    if(bundles.size>2)bundles.delete(bundles.keys().next().value);
    return b;
  }
  function track(b) {
    b.track ||= load('env-cabinet-track-'+b.name+'-'+b.key.slice(b.name.length)+'.webp');
    return b.track;
  }
  function activeMasks(name,bits){
    const masks=[];
    for(const [flag,side] of [[1,'left'],[2,'right']]){
      if(bits&flag)continue;
      const key=name+'-'+(bits&4?1:0)+'-'+side;
      if(!wickMasks.has(key)){
        if(wickMasks.size>=4)wickMasks.delete(wickMasks.keys().next().value);
        wickMasks.set(key,load('env-cabinet-wick-'+key+'.webp'));
      }
      masks.push(wickMasks.get(key));
    }
    return masks;
  }
  function setOpen(next,immediate=false){
    next=!!next;
    if(open===next&&!immediate)return;
    open=next;pointerX=0;pointerY=0;
    const target=Number(open);
    if(immediate||Math.abs(target-progress)<.0001){
      progress=target;motion=null;window.PPKEvoProjection?.setCabinet?.(progress);
      if(open)bundle();
    }else {
      const b=bundle();track(b);activeMasks(b.name,lighting().bits);
      motion={from:progress,to:target,since:null,duration:Math.max(230,timing.cabinetMs*Math.abs(target-progress))};
    }
    refresh();
  }
  function prepare(t){
    if(!motion)return;
    const b=bundle(),atlas=track(b);
    if(motion.since===null){
      if(!ready(atlas)&&!atlas.complete)return;
      if(!ready(b.still)&&!b.still.complete)return;
      if(activeMasks(b.name,lighting().bits).some(im=>!im.complete))return;
      motion.since=t;
    }
    const p=clamp((t-motion.since)/motion.duration,0,1);
    const ease=motion.to?timing.cabinet(p):1-timing.cabinet(1-p);
    progress=motion.from+(motion.to-motion.from)*ease;
    if(p===1)motion=null;
  }
  function frame(layout) {
    const {w,h}=viewport(),ratio=layout.w/layout.h;
    // Near an in-between aspect preserve the shelf ends, terminal and controls.
    const W=Math.max(w,h*ratio), H=W/ratio;
    return {w:W*1.012,h:H*1.012,x:(w-W*1.012)/2+offsetX,y:(h-H*1.012)/2+offsetY};
  }
  function layoutOf(b=display){return b&&window.PPK_CABINET_PHOTOS?.[b.name];}
  function drawSprite(image,quad,fr,shade) {
    if(!image||!quad)return;
    const [a,b,,d]=quad,x=a[0]*fr.w+fr.x,y=a[1]*fr.h+fr.y;
    ctx.save();
    ctx.transform((b[0]-a[0])*fr.w,(b[1]-a[1])*fr.h,(d[0]-a[0])*fr.w,(d[1]-a[1])*fr.h,x,y);
    ctx.drawImage(image,0,0,1,1);
    if(shade){ctx.fillStyle='rgba(15,10,8,'+shade+')';ctx.fillRect(0,0,1,1);}
    ctx.restore();
  }
  function artwork(item,curve){
    const key=JSON.stringify([item.id,item.title,item.color,item.kind,curve]);
    if(labels.has(key))return labels.get(key);
    const c=window.PPK_CABINET_ART(item);
    if(curve?.length===18){
      const pen=c.getContext('2d'),image=pen.getImageData(0,0,c.width,c.height),rgba=image.data;
      const tables=[0,1,2].map(channel=>Uint8ClampedArray.from({length:256},(_,v)=>{
        const j=Math.min(4,Math.floor(v/51)),t=v/51-j;
        return curve[j*3+channel]*(1-t)+curve[(j+1)*3+channel]*t;
      }));
      for(let n=0;n<rgba.length;n+=4){
        rgba[n]=tables[0][rgba[n]];rgba[n+1]=tables[1][rgba[n+1]];rgba[n+2]=tables[2][rgba[n+2]];
      }
      pen.putImageData(image,0,0);
    }
    if(labels.size>=48)labels.delete(labels.keys().next().value);
    labels.set(key,c);return c;
  }
  const tabs={};
  function tab(dir){
    if(tabs[dir])return tabs[dir];
    const c=document.createElement('canvas');c.width=128;c.height=58;
    const g=c.getContext('2d');g.fillStyle='#876f45';g.fillRect(0,0,128,58);
    g.fillStyle='#303931';g.fillRect(5,4,118,49);g.fillStyle='#dbcda3';
    const d=dir==='cabinetNext'?1:-1;
    g.beginPath();g.moveTo(64+d*19,28);g.lineTo(64-d*12,12);g.lineTo(64-d*12,43);g.fill();
    return tabs[dir]=c;
  }
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  // The channels share the WebGL cabinet's local dimensions and dolly.
  // Three's projection maths also works when GL itself is unavailable.
  const camera=window.THREE?new THREE.PerspectiveCamera():null;
  const point=camera&&new THREE.Vector3();
  function project(l,fr,p){
    if(camera){
      const ratio=l.w/l.h;
      const pose=window.PPK_CABINET_TRAVEL_VIEW(ratio,p);
      camera.aspect=ratio;camera.fov=pose.fov;camera.updateProjectionMatrix();
      camera.position.set(pose.eyeX,pose.eyeY,pose.eyeZ);
      camera.lookAt(pose.x,pose.y,pose.z);camera.updateMatrixWorld(true);
      return (x,y,z=.26)=>{
        point.set(5.2-z,y-.268,2.38+x).project(camera);
        return [fr.x+.5*fr.w*(1+point.x),fr.y+.5*fr.h*(1-point.y)];
      };
    }
    const a=l.track[Math.round(p*(l.frames-1))];
    return (x,y)=>{
      const u=(x+1.5)/2.08,v=(2.2-y)/1.58;
      const at=d=>(1-v)*((1-u)*a[0][d]+u*a[1][d])+v*((1-u)*a[3][d]+u*a[2][d]);
      return [fr.x+fr.w*at(0),fr.y+fr.h*at(1)];
    };
  }
  const ledCurve=[12,13,14,44,47,48,98,101,103,156,158,159,201,204,205,235,239,241];
  const cells=window.PPK_CABINET_PANELS.map(([x0,x1])=>window.PPK_CABINET_CELLS(x0,x1));
  function illuminate(c,l,fr,b,p,base){
    const xy=project(l,fr,p);
    function quad(x0,y0,x1,y1,z){
      c.beginPath();c.moveTo(...xy(x0,y0,z));c.lineTo(...xy(x1,y0,z));
      c.lineTo(...xy(x1,y1,z));c.lineTo(...xy(x0,y1,z));c.closePath();
    }
    c.save();
    quad(-1.475,2.41,.532,.655);
    c.clip();
    if(base){
      // Only the interior is restored. The metal terminal, lamp and
      // external face of the stile keep their own photographed lighting.
      if(b.power)c.filter='brightness(1.75) saturate(.68)';
      c.drawImage(base,fr.x,fr.y,fr.w,fr.h);
      c.filter='none';
    }else if(content.lamp){
      c.save();c.globalCompositeOperation='multiply';
      const shield=c.createLinearGradient(...xy(-.6,1.3),...xy(.53,1.3));
      shield.addColorStop(0,'#ffffff');shield.addColorStop(1,'#655955');
      c.fillStyle=shield;c.fill();c.restore();
    }
    for(const [index,[x0,x1,top,bottom]] of window.PPK_CABINET_PANELS.entries()){
      const x=(x0+x1)/2;
      if(b.power){
        c.save();quad(x0,top,x1,bottom);c.clip();
        // Feather the reflected light at the ends and the felt-lined base.
        const wash=c.createLinearGradient(...xy(x,top),...xy(x,bottom));
        wash.addColorStop(0,'rgba(250,232,197,.32)');
        wash.addColorStop(.21,'rgba(246,230,204,.16)');
        wash.addColorStop(.72,'rgba(241,213,181,.068)');
        wash.addColorStop(1,'rgba(216,173,156,.025)');
        c.globalCompositeOperation='screen';c.fillStyle=wash;c.fill();
        const edge=c.createLinearGradient(...xy(x0,top),...xy(x1,top));
        edge.addColorStop(0,'#120d0b77');edge.addColorStop(.16,'#120d0b00');
        edge.addColorStop(.84,'#120d0b00');edge.addColorStop(1,'#120d0b77');
        c.globalCompositeOperation='source-over';c.fillStyle=edge;c.fill();c.restore();
      }
      c.fillStyle=b.power?'#586161':'#0e100e';quad(x0+.058,top,x1-.058,top-.027,.233);c.fill();
      c.fillStyle=b.power?'#14191b':'#060707';quad(x0+.065,top-.005,x1-.065,top-.027,.245);c.fill();
      c.save();c.beginPath();
      // Build a single path so the travelling view needs just one soft shadow per rail.
      for(const cx of cells[index]){
        c.moveTo(...xy(cx-.011,top-.012,.249));c.lineTo(...xy(cx+.011,top-.012,.249));
        c.lineTo(...xy(cx+.011,top-.026,.249));c.lineTo(...xy(cx-.011,top-.026,.249));c.closePath();
      }
      if(b.power){
        c.shadowBlur=Math.min(9,fr.w*.0035);c.shadowColor='#ffd49c';
      }
      c.fillStyle=b.power?'#fff1d2':'#201c16';c.fill();
      c.restore();
    }
    c.restore();
  }
  // Print the same numbering and register as the 3D fixture. These elements
  // are static for a given lighting plate, not a second scene animation.
  let prints;
  function fitHardware(c,l,fr,b,step=1){
    prints??=window.PPK_CABINET_PRINTS();
    const xy=project(l,fr,step);
    function surface(map,a,r,d,shadow,glow){
      c.save();
      c.transform(r[0]-a[0],r[1]-a[1],d[0]-a[0],d[1]-a[1],a[0],a[1]);
      c.drawImage(map,0,0,1,1);
      if(shadow){
        c.fillStyle='rgba(2,3,3,'+shadow+')';c.fillRect(0,0,1,1);
      }
      if(glow){
        c.globalAlpha*=shadow*(glow===prints.screenGlow ? .34 : .19);
        c.drawImage(glow,0,0,1,1);
      }
      c.restore();
    }
    // Match the photographic plate. The lantern beside the keyboard is
    // independent of the strips in the wooden bays.
    const housingShadow=(b.power ? .80 : .94)-(b.lamp ? .04 : 0);
    let shade=b.power ? .26 : .80;
    function plane(corners,colour,shadow=shade){
      c.beginPath();c.moveTo(...corners[0]);
      for(let j=1;j<corners.length;j++)c.lineTo(...corners[j]);
      // Tint before rasterising so antialiased key edges don't shine in the dark.
      const rgb=parseInt(colour.slice(1),16),k=1-shadow;
      c.closePath();c.fillStyle='rgb('+(2+k*(rgb>>16))+','+(3+k*((rgb>>8)&255))+','+(3+k*(rgb&255))+')';c.fill();
    }
    function plate(x,y,z,w,h,colour){
      plane([xy(x-w/2,y+h/2,z),xy(x+w/2,y+h/2,z),xy(x+w/2,y-h/2,z),xy(x-w/2,y-h/2,z)],colour);
    }
    for(const slot of window.PPK_CABINET_SLOTS){
      if(slot.bay!=='small')continue;
      for(const sign of [-1,1]){
        plate(slot.x+sign*.139,slot.y-.025,.178,.012,.097,b.power?'#5c655c':'#231f18');
        plate(slot.x+sign*.139,slot.y+.023,.178,.015,.008,b.power?'#c5ad7f':'#674f33');
      }
    }
    for(const {x,y,z,w,h,art} of prints.fittings){
      surface(art,xy(x-w/2,y+h/2,z),xy(x+w/2,y+h/2,z),xy(x-w/2,y-h/2,z),
        b.power?(y<.60?.53:.13):.84);
    }
    for(const x of [-1.52,.58])for(const y of [.093,.63,2.359]){
      const d=x<0?1:-1;
      plate(x,y,.27,.078,.143,'#3d3f30');
      plate(x+d*.10,y,.27,.136,.041,'#34392e');
      for(const k of [-.045,.045])plate(x,y+k,.28,.013,.013,'#ae8249');
      plate(x+d*.138,y,.28,.013,.013,'#ae8249');
    }
    shade=housingShadow;
    for(const y of [.28,.53,.78]){
      plate(.947,y,.354,.17,.073,'#100e0a');
      plate(.947,y,.365,.148,.053,'#765736');
      for(let j=0;j<3;j++)plate(1.708,y+(j-1)*.025,.353,.152,.012,'#060908');
    }
    if(!camera)return;
    const cos=Math.cos(.12),sin=Math.sin(.12),ct=Math.cos(.22),st=Math.sin(.22);
    const reg=(x,y,z)=>xy(1.47+x*cos-z*sin,1.015+y,.104+x*sin+z*cos);
    const face=(x,y,z=.093)=>reg(x,.277+ct*y+st*z,-.062-st*y+ct*z);
    const housing=(w,h,z)=>[face(-w,h,z),face(w,h,z),face(w,-h,z),face(-w,-h,z)];
    const rim=housing(.25,.155,.077),caseBack=housing(.25,.155,-.090);
    plane([rim[0],caseBack[0],caseBack[1],rim[1]],'#605e47',b.power ? .43 : .92);
    plane([rim[0],caseBack[0],caseBack[3],rim[3]],b.lamp?'#f2bd78':'#424239',b.lamp ? .22 : shade);
    plane(rim,'#1c211e');
    surface(prints.screen,face(-.232,.140),face(.232,.140),face(-.232,-.14),housingShadow,prints.screenGlow);
    plane([reg(-.255,.14,.037),reg(.255,.14,.037),reg(.255,.14,.21),reg(-.255,.14,.21)],'#17201e');
    for(let i=0;i<9;i++)for(let j=0;j<3;j++){
      const x=-.201+i*.050,z=.067+j*.052;
      const cap=(u,v)=>reg(x+u*.021,.153,z+v*.021);
      const keyShade=(b.power ? .68 : .93)-(b.lamp ? .58/(1+.38*i) : 0);
      plane([cap(-1,-1),cap(1,-1),cap(1,1),cap(-1,1)],i===8?'#d5884c':'#cfbd94',keyShade);
      plane([cap(-1,1),cap(1,1),reg(x+.021,.137,z+.021),reg(x-.021,.137,z+.021)],'#736549',keyShade);
    }
    surface(prints.base,reg(-.25,.126,.211),reg(.25,.126,.211),reg(-.25,.03,.211),housingShadow,prints.baseGlow);
  }

  let shelfPlate=null,shelfSource=null;
  function paintShelves(b,l,fr){
    if(!ready(b.shelf)){
      illuminate(ctx,l,fr,b,1,null);
      fitHardware(ctx,l,fr,b);
      return;
    }
    if(shelfSource!==b.still){
      shelfSource=b.still;
      shelfPlate??=document.createElement('canvas');
      const w=shelfPlate.width=b.shelf.naturalWidth,h=shelfPlate.height=b.shelf.naturalHeight;
      const print=shelfPlate.getContext('2d'),area={x:0,y:0,w,h};
      illuminate(print,l,area,b,1,b.shelf);
      fitHardware(print,l,area,b);
    }
    ctx.drawImage(shelfPlate,fr.x,fr.y,fr.w,fr.h);
  }
  function contents(l,fr,k,t,effects){
    const isEnd=progress>=.9999;
    if(progress<.30)return;
    const alpha=k-Math.floor(k);
    const planes=[l.track[Math.floor(k)],l.track[Math.min(l.frames-1,Math.ceil(k))]];
    function q(id,x,y,w,h){
      if(isEnd)return l.rects[id];
      // Interpolated screen projection of the actual shelf plane on the camera track.
      return corners.map(([i,j])=>{
        const u=(x+(i-.5)*w+1.5)/2.08,v=(2.2-y+(j-.5)*h)/1.58;
        const at=(p,d)=>(1-v)*((1-u)*p[0][d]+u*p[1][d])+v*((1-u)*p[3][d]+u*p[2][d]);
        return [0,1].map(d=>at(planes[0],d)*(1-alpha)+at(planes[1],d)*alpha);
      });
    }
    const {bits,curtains}=lighting();
    const light=l.itemLight?.[curtains?4:0];
    content.items.forEach((item,i)=>{
      const slot=window.PPK_CABINET_SLOTS[i];if(!item||!slot)return;
      const quad=q('cabinetTape'+i,slot.x,slot.y,slot.w,slot.h);
      drawSprite(artwork(item,bits&4?ledCurve:light?.[i]),quad,fr,0);
    });
    for(const [id,show,x] of [['cabinetPrev',content.page>0,-.11],['cabinetNext',content.page+1<content.pages,.28]]){
      if(show)drawSprite(tab(id),q(id,x,.763,.19,.093),fr,.12);
    }
    if(isEnd&&effects&&content.lamp){
      const r=l.rects.cabinetLamp;
      const cx=(r[0][0]+r[2][0])*.5*fr.w+fr.x,cy=(r[0][1]*.34+r[2][1]*.66)*fr.h+fr.y;
      const radius=(r[1][0]-r[0][0])*fr.w*1.24;
      const a=.014+.012*(1+Math.sin(t*.008+Math.sin(t*.017)))*.5;
      const flame=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
      flame.addColorStop(0,'rgba(255,208,108,'+(a*3)+')');flame.addColorStop(.47,'rgba(245,142,53,'+a+')');flame.addColorStop(1,'rgba(242,126,38,0)');
      ctx.fillStyle=flame;ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
    }
  }
  // Warp on a small reusable surface at the photograph's native resolution.
  // This limits work on Retina/4K screens and keeps the desk, heater and lamp
  // moving independently at their measured depths when the camera turns.
  const preview=document.createElement('canvas');
  const projection=preview.getContext('2d',{alpha:false});
  function travelFrame(atlas,l,index,dir,amount,fr,opacity){
    if(opacity<.002)return;
    const sx=(index%l.cols)*l.w,sy=Math.floor(index/l.cols)*l.h;
    ctx.save();ctx.globalAlpha*=opacity;
    const shifts=l.drift?.[index]?.[dir];
    if(!shifts||amount<.008){
      ctx.drawImage(atlas,sx,sy,l.w,l.h,fr.x,fr.y,fr.w,fr.h);
    }else{
      if(preview.width!==l.w||preview.height!==l.h){preview.width=l.w;preview.height=l.h;}
      projection.drawImage(atlas,sx,sy,l.w,l.h,0,0,l.w,l.h);
      const cols=l.gx,rows=l.gy,cw=l.w/cols,ch=l.h/rows;
      const dx=amount*l.w/8192,dy=amount*l.h/8192,stride=(cols+1)*2;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const a=j*stride+i*2,b=a+2,c=a+stride,d=c+2;
        const left=cw*i+(shifts[a]+shifts[c])*dx,right=cw*(i+1)+(shifts[b]+shifts[d])*dx;
        const top=ch*j+(shifts[a+1]+shifts[b+1])*dy,bottom=ch*(j+1)+(shifts[c+1]+shifts[d+1])*dy;
        if(right<=left||bottom<=top)continue;
        projection.drawImage(atlas,sx+cw*i,sy+ch*j,cw,ch,left-.35,top-.35,right-left+.7,bottom-top+.7);
      }
      ctx.drawImage(preview,fr.x,fr.y,fr.w,fr.h);
    }
    ctx.restore();
  }
  function paint(t,effects,home){
    if(!open&&!motion&&progress===0)return false;
    prepare(t);
    window.PPKEvoProjection?.setCabinet?.(progress);
    if(progress===0)return false;
    const wanted=bundle();
    if(ready(wanted.still)&&wanted!==display){
      previous=display;display=wanted;blendSince=t;
    }
    const b=motion&&ready(track(wanted))?wanted:display||wanted,l=layoutOf(b);
    if(!l||(!ready(b.still)&&!ready(b.track)))return false;
    const elapsed=Math.max(0,Math.min(100,t-lastDraw));lastDraw=t;
    const inertia=effects?1-Math.exp(-elapsed/125):1;
    offsetX+=((progress===1&&effects?pointerX:0)-offsetX)*inertia;
    offsetY+=((progress===1&&effects?pointerY:0)-offsetY)*inertia;
    if(progress===1&&effects){
      // Include the exact final pose before sleeping. Otherwise tiny camera
      // residuals keep repainting the same shelf indefinitely.
      if(Math.abs(pointerX-offsetX)<.001)offsetX=pointerX;
      if(Math.abs(pointerY-offsetY)<.001)offsetY=pointerY;
    }
    const fr=frame(l),k=progress*(l.frames-1);
    const trackImage=b.track,hasTrack=ready(trackImage);
    const mixIn=clamp(progress/.14,0,1);
    if(mixIn<1)home(mixIn);
    else window.PPKEvoProjection?.hide();
    ctx.save();ctx.globalAlpha=mixIn;
    function still(im,alpha=1){
      if(!ready(im))return;
      ctx.save();ctx.globalAlpha*=alpha;ctx.drawImage(im,fr.x,fr.y,fr.w,fr.h);ctx.restore();
    }
    if(progress<1&&hasTrack){
      const k0=Math.floor(k),k1=Math.min(l.frames-1,k0+1),frac=k-k0;
      // A short overlap reconstructs newly revealed slivers around occluders.
      const blend=clamp((frac-.28)/.44,0,1),opacity=blend*blend*(3-2*blend);
      if(opacity<.998)travelFrame(trackImage,l,k0,1,frac,fr,1);
      travelFrame(trackImage,l,k1,0,1-frac,fr,opacity);
      if(progress>.91)still(b.still,(progress-.91)/.09);
    }else if(previous&&ready(previous.still)&&previous.name===b.name&&t-blendSince<420&&effects){
      still(previous.still);still(b.still,timing.glide((t-blendSince)/420,.41));
    }else{previous=null;still(b.still);}
    if(progress>=.9999)paintShelves(b,l,fr);
    else if(progress>.22){
      ctx.save();ctx.globalAlpha*=clamp((progress-.22)/.15,0,1);
      illuminate(ctx,l,fr,b,progress,null);ctx.restore();
      if(progress>.89){
        ctx.save();ctx.globalAlpha*=timing.glide((progress-.89)/.11,.41);
        fitHardware(ctx,l,fr,b,progress);ctx.restore();
      }
    }
    contents(l,fr,k,t,effects);
    // The two workbench lanterns affect the turn as well as the home view.
    // Apply only the light lost from extinguished wicks, in camera coordinates.
    const n=Math.round(k);
    for(const mask of activeMasks(b.name,lighting().bits)){
      if(!ready(mask))continue;
      const mw=mask.naturalWidth/l.cols,mh=mask.naturalHeight/Math.ceil(l.frames/l.cols);
      ctx.save();ctx.globalCompositeOperation='multiply';
      ctx.drawImage(mask,(n%l.cols)*mw,Math.floor(n/l.cols)*mh,mw,mh,fr.x,fr.y,fr.w,fr.h);
      ctx.restore();
    }
    ctx.restore();
    return true;
  }
  function visible(id){
    if(id==='cabinetPrev')return content.page>0;
    if(id==='cabinetNext')return content.page+1<content.pages;
    if(id.startsWith('cabinetTape'))return !!content.items[Number(id.slice(11))];
    return true;
  }
  function geometry(id){
    if(!open||motion||!id||!visible(id))return null;
    const l=layoutOf(),r=l?.rects[id];if(!r)return null;
    const fr=frame(l);
    return r.map(([x,y])=>[fr.x+x*fr.w,fr.y+y*fr.h]);
  }
  function bounds(id){
    const p=geometry(id);if(!p)return;
    const x=p.map(a=>a[0]),y=p.map(a=>a[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
  }
  function anchor(id){
    const r=bounds(id);if(!r)return;
    const l=layoutOf(),a=l.anchors[id],f=frame(l);
    return a?[f.x+a[0]*f.w,f.y+a[1]*f.h]:[(r[0]+r[2])/2,(r[1]+r[3])/2];
  }
  function hit(x,y,touch) {
    const l=layoutOf();if(!l||!open||motion)return null;
    const pad=touch?5:0;
    for(const id of Object.keys(l.rects)){
      const r=bounds(id);if(!r)continue;
      if(x<r[0]-pad||x>r[2]+pad||y<r[1]-pad||y>r[3]+pad)continue;
      const u=(x-r[0])/(r[2]-r[0]),v=(y-r[1])/(r[3]-r[1]);
      if(id==='cabinetLamp' && (v<.15&&Math.abs(u-.5)>.35 || v<.46&&Math.abs(u-.5)>.45))continue;
      return id;
    }
    return null;
  }
  return {setOpen,opened:()=>open,active:()=>open||progress>0,busy:()=>!!motion,paint,hit,anchor,bounds,
    // At rest only the lit wick, a plate crossfade or parallax can change
    // the photographed cabinet. Keep the desk live until a plate is ready.
    animating:()=>!!(motion||!display||previous||content.lamp||offsetX!==pointerX||offsetY!==pointerY),
    setContent(v){if(v){content=v;refresh();}},
    aim(x,y){const {w,h}=viewport();pointerX=clamp(.5-x/w,-.5,.5)*Math.min(7,w*.008);pointerY=clamp(.5-y/h,-.5,.5)*Math.min(4,h*.007);}};
};

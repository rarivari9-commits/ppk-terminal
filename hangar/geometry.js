(() => {
'use strict';
// Mesh construction in metres, Z up. Batch by mechanism and finish.
function makeVehicle(build,access=""){
  const buckets=new Map();
  let group='body',seed=78196,joint=null;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const norm=a=>scale(a,1/(Math.sqrt(dot(a,a))||1));
  const axis=k=>({x:[1,0,0],y:[0,1,0],z:[0,0,1]})[k];
  function batch(m){
    const key=group+':'+m+(joint?joint.id:'');
    if(!buckets.has(key))buckets.set(key,{group,m,joint,p:[],n:[],i:[]});
    return buckets.get(key);
  }
  function face(b,pts,hint=null,normals=null){
    const start=b.p.length/3;
    let n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
    if(dot(n,n)<.5)return;
    const rev=hint&&dot(hint,n)<0;if(rev)n=scale(n,-1);
    for(let i=0;i<pts.length;i++){
      const p=pts[i],q=normals?normals[i]:n;
      b.p.push(p[0],p[1],p[2]);b.n.push(q[0],q[1],q[2]);
      if(i>1)b.i.push(start,start+i-(rev?0:1),start+i-(rev?1:0));
    }
  }
  function poly(m,pts,indices){
    const b=batch(m);
    for(const f of indices)face(b,f.map(i=>pts[i]));
  }
  function plate(m,pts,v){
    const top=pts.map(p=>add(p,v)),b=batch(m);
    face(b,pts,scale(v,-1));face(b,top,v);
    const rev=dot(v,cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])))<0;
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length,side=[pts[i],pts[j],top[j],top[i]];
      face(b,rev?side.reverse():side);
    }
  }
  function box(m,c,dim,rad=0,rot=null){
    const b=batch(m),h=[Math.abs(dim[0])*.5,Math.abs(dim[1])*.5,Math.abs(dim[2])*.5];
    rad=Math.min(rad,h[0]*.88,h[1]*.88,h[2]*.88);
    let rotate=p=>p;
    if(rot){
      const [x,y,z]=rot,[a,d,e]=rot.map(Math.cos),[u,v,w]=rot.map(Math.sin);
      rotate=([i,j,k])=>[d*e*i-d*w*j+v*k,(u*v*e+a*w)*i+(a*e-u*v*w)*j-u*d*k,(u*w-a*v*e)*i+(a*v*w+u*e)*j+a*d*k];
    }
    const corner=(s,main)=>add(c,rotate([s[0]*(h[0]-(main===0?0:rad)),s[1]*(h[1]-(main===1?0:rad)),s[2]*(h[2]-(main===2?0:rad))]));
    const xyz=(k,s,t,r)=>k===0?[s,t,r]:k===1?[r,s,t]:[t,r,s];
    const sides=[-1,1];
    for(let k=0;k<3;k++)for(let s of sides){
      const dir=rotate(xyz(k,s,0,0));
      face(b,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([t,r])=>corner(xyz(k,s,t,r),k)),dir);
      if(!rad)continue;
      for(let t of sides){
        const edge=rotate(xyz(k,s,t,0)),l=xyz(k,s,t,-1),r=xyz(k,s,t,1),j=(k+1)%3;
        const nj=rotate(xyz(k,0,t,0));
        face(b,[corner(l,k),corner(r,k),corner(r,j),corner(l,j)],edge,[dir,dir,nj,nj]);
      }
    }
    if(rad)for(let s of sides)for(let t of sides)for(let r of sides){
      const signs=[s,t,r];
      face(b,[0,1,2].map(k=>corner(signs,k)),rotate(signs),[0,1,2].map(k=>rotate(xyz(k,signs[k],0,0))));
    }
  }
  function frame(n){
    const u=norm(cross(n,Math.abs(n[2])>.94?[0,1,0]:[0,0,1]));
    return [u,cross(n,u)];
  }
  function rod(m,a,c,r,segments=10,r2=r){
    const b=batch(m),dir=sub(c,a),n=norm(dir);
    if(dot(dir,dir)<1e-12)return;
    const [u,v]=frame(n),start=b.p.length/3,slope=scale(n,(r-r2)/Math.sqrt(dot(dir,dir)));
    const lo=[],hi=[];
    for(let t=0;t<segments;t++){
      const ang=t*2*Math.PI/segments;
      const d=add(scale(u,Math.cos(ang)),scale(v,Math.sin(ang)));
      const l=add(a,scale(d,r)),h=add(c,scale(d,r2)),no=norm(add(d,slope));
      lo.push(l);hi.push(h);
      const i=start+t*2,j=start+((t+1)%segments)*2;
      if(segments>8){
        b.p.push(l[0],l[1],l[2],h[0],h[1],h[2]);b.n.push(no[0],no[1],no[2],no[0],no[1],no[2]);
        b.i.push(i,j,i+1,j,j+1,i+1);
      }
    }
    if(segments<=8)for(let t=0;t<segments;t++){
      const j=(t+1)%segments;face(b,[lo[t],lo[j],hi[j],hi[t]]);
    }
    if(r>0)face(b,lo.reverse());if(r2>0)face(b,hi);
  }
  function cyl(m,c,r,length,k='z',segments=24,rTop=r){
    const offset=scale(axis(k),length*.5);rod(m,sub(c,offset),add(c,offset),r,segments,rTop);
  }
  function bolt(m,c,r,k='z',depth=r*.72){cyl(m,c,r,depth,k,6);}
  function tube(m,pts,r,s=8){for(let j=1;j<pts.length;j++)rod(m,pts[j-1],pts[j],r,s);}
  function torus(m,c,r,t,k='z',segments=32,sides=8){
    const n=axis(k),[u,v]=frame(n),b=batch(m),start=b.p.length/3;
    for(let j=0;j<segments;j++){
      const angle=Math.PI*2*j/segments;
      const d=add(scale(u,Math.cos(angle)),scale(v,Math.sin(angle)));
      for(let l=0;l<sides;l++){
        const a=l*Math.PI*2/sides,no=add(scale(d,Math.cos(a)),scale(n,Math.sin(a)));
        b.p.push(...add(add(c,scale(d,r)),scale(no,t)));b.n.push(...no);
        const i=start+j*sides+l,q=start+(j+1)%segments*sides+l,step=l+1===sides?1-sides:1;
        b.i.push(i,q,i+step,q,q+step,i+step);
      }
    }
  }
  const quad=(m,p,ns)=>face(batch(m),p,null,ns);
  // Mark stock triangles for replacement. Vertex order stays unchanged so
  // both the original normals and the baked ambient occlusion remain valid.
  function stock(key,draw){
    const from=new Map();
    for(const b of buckets.values())from.set(b,b.i.length);
    draw();
    for(const b of buckets.values()){
      const start=from.get(b)||0;
      if(start!==b.i.length)(b.stock??=[]).push([key,start,b.i.length]);
    }
  }
  // A leaf and its hardware keep their original coordinates, including
  // normals and material space. Only the joint matrix moves at runtime.
  function hinge(pivot,axis,angle,draw,leaf=access){
    const old=joint;
    joint={pivot,axis,angle,leaf,parent:old,id:(old?.id||'')+':'+leaf+pivot.join(',')+axis+angle};
    draw();joint=old;
  }
  const g={access,hinge,box,cyl,rod,torus,poly,plate,bolt,tube,rnd,quad,stock};

  build(g,(key,fn)=>{group=key;fn(g);});
  return [...buckets.values()];
}
// A worker owns the source programs and the compact occlusion maps.
// Only the requested body or changed attachments cross the thread boundary.
const builders={},maps={},pending=new Map();
const file=id=>id==='apc'||id==='scout'?'armor':id;
const aoKey=(id,cut,key)=>key?(['expedition','survey','service'].includes(key)?key:''):id+(cut?'Cut':'');
const raw=(id,cut,key='',low=false,access='')=>makeVehicle((g,run)=>builders[file(id)](g,run,id,key,cut,low),access);
// Preserve the baked lighting of the body and cabin after splitting off
// movable panels. Each worker keeps at most one model's light samples.
let litModel='',samples=null;
const point=(p,i)=>Math.round(p[i]*2048)*4294967296+Math.round(p[i+1]*2048)*65536+Math.round(p[i+2]*2048);
function lighting(id){
  if(litModel===id)return samples;
  samples=new Map();
  for(const cut of [false,true]){
    const data=atob(maps[aoKey(id,cut,'')]||'');
    if(!data)continue;
    let k=0;
    for(const {p} of raw(id,cut))for(let i=0;i<p.length;i+=3,k++){
      samples.set(point(p,i),75+12*((data.charCodeAt(k>>1)>>(4*(k&1)))&15));
    }
  }
  litModel=id;
  return samples;
}
function bake(id,cut,key,low=false,cargo=[],access=''){
  // The interactive shell and interior share a single precomputed light map.
  // Remapping the two source meshes happens offline, never on a door click.
  const live=access==='all',map=live&&!key?id+'Live':aoKey(id,cut,key);
  const light=access&&!key&&!(live&&maps[map])?lighting(id):null;
  const packed=atob(low||access&&!live?'':maps[map]||'');
  let k=0;
  // One bucket per finish for the whole manifest, not per package.
  const mesh=key==='cargo'?makeVehicle(g=>{
    for(const box of cargo)globalThis.PPKParcels.build(g,box);
  }):raw(id,cut,key,low,access);
  for(const b of mesh){
    b.stock?.sort((a,b)=>a[1]-b[1]);
    b.p=new Float32Array(b.p);
    b.n=new Float32Array(b.n);
    b.i=b.p.length<196608?new Uint16Array(b.i):new Uint32Array(b.i);
    const c=b.color=new Uint8Array(b.p.length);
    if(light){
      for(let i=0;i<c.length;i+=3){
        const shade=light.get(point(b.p,i))??Math.round(194+31*b.n[i+2]);
        c[i]=c[i+1]=c[i+2]=shade;
      }
      continue;
    }
    if(!packed){c.fill(low?205:218);continue;}
    for(let i=0;i<c.length;i+=3,k++){
      const v=75+12*((packed.charCodeAt(k>>1)>>(4*(k&1)))&15);
      c[i]=c[i+1]=c[i+2]=v;
    }
  }
  if(Math.ceil(k/2)!==packed.length)throw Error('Несовместимая карта освещения');
  return mesh;
}
function script(name){
  if(!pending.has(name))pending.set(name,new Promise((resolve,reject)=>{
    const root=['running','dents','parcels'].includes(name);
    const src=(root?'':'models/')+name+'.js?v='+(name.endsWith('.ao')&&!name.endsWith('Live.ao')?'h4':root?'h7':'h8');
    if(typeof importScripts==='function'){
      // Fetch model, light map and any equipment simultaneously. Support
      // classic worker environments without dynamic module imports too.
      import('./'+src).then(resolve,()=>{try{importScripts(src);resolve();}catch(e){reject(e);}});
      return;
    }
    const tag=document.createElement('script');
    tag.onload=resolve;tag.onerror=reject;tag.src=src;document.head.appendChild(tag);
  }));
  return pending.get(name);
}
// Only rebuild batches that contain the changed metal or running gear.
// Fresh batches keep the underlying vehicle and occlusion data reversible.
function shapeKey(key,flags){
  const base=key===''||key==='low';
  const wheels=base||['terrain','snowtrack','proxy-terrain','proxy-snowtrack','chains'].includes(key);
  return flags.filter(k=>wheels&&k.startsWith('flat')||(base||key==='panels')&&k.startsWith('dent')).join(',');
}
async function request({id,cut,keys,damage=[],cargo=[],access=""}){
  if(!['apc','scout','crane','rally','mt07'].includes(id))throw Error('Модель недоступна');
  if(access&&(!cut||!['rear','cab','engine','all'].includes(access)))throw Error('Неизвестный механизм');
  const files=keys.some(k=>k!=='cargo')?[file(id)]:[];
  if(access&&access!=='all'&&keys.includes(''))files.push(id+'.ao');
  if(keys.includes('cargo')&&cargo.length)files.push('parcels');
  const flat=damage.includes('flatL')||damage.includes('flatR');
  const dent=damage.includes('dentL')||damage.includes('dentR');
  if(flat)files.push('running');
  if(dent)files.push('dents');
  for(const key of keys){
    const map=access==='all'&&!key?id+'Live':aoKey(id,cut,key);
    if(map)files.push(map+'.ao');
  }
  await Promise.all(files.map(script));
  const result={};
  for(const key of keys){
    const small=key==='low'||key.startsWith('proxy-');
    const batches=result[key]=bake(id,cut,key==='low'?'':key.replace(/^proxy-/,''),small,cargo,access);
    const mask=shapeKey(key,damage);
    if(flat&&mask.includes('flat'))globalThis.PPKRunning.damage(id,key,batches,damage);
    if(dent&&mask.includes('dent'))globalThis.PPKDents.damage(id,key,batches,damage,cut&&!access);
  }
  return result;
}
// The centreline of an ordinary MT shoe sits 26 mm above the tip of
// an ice cleat. Shift all its attached nodes together when changing tyres.
function groundOffset(id,ice){
  return id==='mt07'&&!ice?-.026:0;
}
// Compact the existing index buffer on equipment changes only. Do not
// destroy the body or allocate another GPU buffer when restoring stock.
function fitIndices(source,target,ranges,keys){
  let read=0,write=0;
  for(const [key,a,b] of ranges){
    if(!keys.includes(key))continue;
    if(a>read){target.set(source.subarray(read,a),write);write+=a-read;}
    read=Math.max(read,b);
  }
  target.set(source.subarray(read),write);
  return write+source.length-read;
}
globalThis.PPKGeometry={builders,maps,raw,bake,request,shapeKey,groundOffset,fitIndices};
if(typeof importScripts==='function')onmessage=async({data})=>{
  try{
    const result=await request(data);
    const transfer=Object.values(result).flat().flatMap(b=>[b.p.buffer,b.n.buffer,b.i.buffer,b.color.buffer]);
    postMessage({result},transfer);
  }catch(e){postMessage({error:String(e)});}
};

})();

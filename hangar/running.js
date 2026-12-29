(() => {
'use strict';
// Vehicle coordinates, Z up. Looking forward (-Y), +X is on the left.
// Each stock() span owns its vertices. Work on those rather than using a
// wheel-sized bounding box which would also pick up arches and bumpers.
const wheel={
  crane:[1.191,-2.85,.73,1.05,'steel'],
  rally:[.868,-1.235,.414,.90,'steel'],
  scout:[1.258,-2.322,.686,1.086,'ink'],
  apc:[1.258,-2.322,.686,1.086,'ink']
};
function spans(batch,stock,name,apply){
  const {p,i}=batch;
  if(!stock){apply(0,p.length/3,0,i.length);return;}
  for(const [k,a,b] of batch.stock||[]){
    if(k===name)apply(i[a],i[b]??p.length/3,a,b);
  }
}
function deflate(id,batch,stock,left,right){
  const {p,n,color,m}=batch,[x,y,r,shaft,finish]=wheel[id];
  const drop=.313*r,t=.429*r,soft=.064,power=(1-soft)/(1-drop/t-soft);
  const side=u=>u>0?left:right;
  // Lower the hub end of the shaft and leave its other end on the healthy wheel.
  if(stock&&m===finish){
    for(let k=0;k<p.length;k+=3){
      if(Math.abs(Math.abs(p[k])-shaft)<.00001&&side(p[k])&&
         Math.abs(p[k+1]-y)<.16&&Math.abs(p[k+2]-r)<.17)p[k+2]-=drop;
    }
  }
  spans(batch,stock,'terrain',(first,end)=>{
    for(let k=3*first;k<3*end;k+=3){
      const X=p[k],Y=p[k+1]-y,Z=p[k+2];
      if(!side(X)||Math.abs(Y)>1.08*r)continue;
      if(Z>=t){
        // The twin links inside the armoured wheel follow their hub but
        // their inboard ends stay attached to the hull.
        if((id==='apc'||id==='scout')&&m==='steel'&&Math.abs(X)<1.02&&Z>.951)continue;
        p[k+2]-=drop;
        continue;
      }
      // Smooth asymmetric compression with a flat contact patch and
      // outward-folding sidewalls. Keep the rim and bead circles rigid.
      const a=Math.max(0,Z)/t,b=1-a,f=16*a*a*b*b,df=32*a*b*(1-2*a)/t;
      const u=(X-Math.sign(X)*x)/(.346*r),q=Math.tanh(u*1.72),w=.161*r;
      const l=.115,compressed=(1-soft)*a**(power-1),az=soft+compressed;
      p[k]=X+w*q*f;
      p[k+1]+=Y*l*b*b;
      p[k+2]=a*t*(soft+compressed/power);
      // Transform normals by the inverse transpose of that same mapping.
      const nx=n[k]/(1+w*f*(1-q*q)*1.72/(.346*r));
      const ny=n[k+1]/(1+l*b*b);
      const nz=(n[k+2]-nx*w*q*df+ny*2*Y*l*b/t)/az;
      const length=Math.hypot(nx,ny,nz)||1;
      n[k]=nx/length;n[k+1]=ny/length;n[k+2]=nz/length;
      const shade=.68+.32*a;
      for(let j=k;j<k+3;j++)color[j]=Math.max(75,color[j]*shade);
    }
  });
}

// MT-07 hinge centres (Y,Z) along the lower run toward the forward idler.
// The first pin stays on the bogie and the last separates from the upper
// run. Each released shoe retains its original pin spacing and thickness.
const pins=[
  [-3.399214,.107352],[-3.638973,.183214],[-3.876412,.267105],
  [-4.113851,.350995],[-4.351291,.434885],[-4.588730,.518776],
  [-4.814392,.627829],[-4.983199,.812518],[-5.068585,1.047710]
];
const released=[];
let freeY=pins[0][0],freeZ=pins[0][1];
for(let j=1;j<pins.length;j++){
  const [y,z]=pins[j-1],[ny,nz]=pins[j],dy=ny-y,dz=nz-z;
  const h=(j===7?.153:.1)-freeZ,d=-Math.sqrt(dy*dy+dz*dz-h*h);
  const a=Math.atan2(h,d)-Math.atan2(dz,dy);
  released.push({y,z,freeY,freeZ,c:Math.cos(a),s:Math.sin(a)});
  freeY+=d;freeZ+=h;
}
// A shoe, hinge barrel or bolt may span a joint. Group its shared corners
// before deciding which rigid transform to use, including hard-normal seams.
function separate(batch,stock,left,right){
  const {p,n,i,color}=batch;
  spans(batch,stock,'snowtrack',(first,end,a,b)=>{
    if(first>=end||stock&&!(p[first*3]>0?left:right))return;
    const roots=new Int32Array(end-first),vertices=new Map(),touched=[];
    function root(v){
      let r=roots[v-first]-1;
      if(r<0){
        // A 0.1 mm grid keeps all three coordinates in one exact integer.
        const k=3*v,point=(Math.round(p[k]*1e4)*65536+Math.round(p[k+1]*1e4))*65536+Math.round(p[k+2]*1e4);
        r=vertices.get(point)??v;
        vertices.set(point,r);touched.push(v);roots[v-first]=r+1;
      }
      while(roots[r-first]!==r+1)r=roots[r-first]-1;
      roots[v-first]=r+1;return r;
    }
    for(let j=a;j<b;j+=3){
      const v=i[j],k=3*v;
      if(p[k+1]>-2.95||p[k+2]>1.58||!(p[k]>0?left:right))continue;
      const u=root(v);
      roots[root(i[j+1])-first]=u+1;roots[root(i[j+2])-first]=u+1;
    }
    const parts=new Map();
    for(const v of touched){
      const r=root(v),k=3*v;
      if(!parts.has(r))parts.set(r,[]);
      parts.get(r).push(k);
    }
    for(const part of parts.values()){
      let y=0,z=0;
      for(const k of part){y+=p[k+1];z+=p[k+2];}
      y/=part.length;z/=part.length;
      let best=.163,shoe;
      for(let j=0;j<released.length;j++){
        const [u,v]=pins[j+1],q=released[j];
        const pin=Math.hypot(y-u,z-v);
        const mid=Math.hypot(y-(q.y+u)/2,z-(q.z+v)/2);
        const dist=pin<.025?pin:mid;
        if(dist<best){best=dist;shoe=q;}
      }
      if(!shoe)continue;
      const q=shoe;
      for(const k of part){
        const u=p[k+1]-q.y,v=p[k+2]-q.z,ny=n[k+1],nz=n[k+2];
        p[k+1]=q.freeY+u*q.c-v*q.s;p[k+2]=q.freeZ+u*q.s+v*q.c;
        n[k+1]=ny*q.c-nz*q.s;n[k+2]=ny*q.s+nz*q.c;
        if(q===released[7]){
          color[k]=Math.min(255,color[k]+12);
          color[k+1]=Math.max(75,color[k+1]*.77);color[k+2]=Math.max(75,color[k+2]*.61);
        }
      }
    }
  });
}
function damage(id,key,batches,flags){
  const left=flags.includes('flatL'),right=flags.includes('flatR');
  if(!left&&!right)return;
  const stock=key===''||key==='low';
  if(!stock&&!['chains','terrain','proxy-terrain','snowtrack','proxy-snowtrack'].includes(key))return;
  for(const batch of batches){
    if(id==='mt07')separate(batch,stock,left,right);
    else if(Object.hasOwn(wheel,id))deflate(id,batch,stock,left,right);
  }
}
globalThis.PPKRunning=Object.freeze({damage});
})();

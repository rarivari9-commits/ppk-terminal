(() => {
  'use strict';
  // Local coordinates in metres (Z up). The lower door skin survives the
  // cutaway on the rally car. The other cuts lift off the damaged panel.
  const sites={
    // |X|, Y, Z, half length, half height, depth, rake of the crease
    crane:[1.46,-3.681,2.025,.498,.215,.103,.19],
    mt07:[1.994,-3.634,2.614,.473,.284,.135,-.24],
    rally:[.9,-.134,.838,.403,.186,.078,.28],
    scout:[1.51,-.238,1.943,.383,.166,.064,-.18],
    apc:[1.59,.036,1.877,.436,.154,.059,.21]
  };
  // Split a convex polygon by a grid line. A new point carries the
  // interpolated normal and baked occlusion of its original triangle.
  function split(poly,axis,bound){
    const lo=[],hi=[];
    let a=poly[poly.length-1],prev=a[axis]-bound;
    for(const b of poly){
      const next=b[axis]-bound;
      if(prev*next<0){
        const t=prev/(prev-next),v=[];
        for(let k=0;k<8;k++)v[k]=a[k]+(b[k]-a[k])*t;
        v[axis]=bound;
        lo.push(v);hi.push(v);
      }
      if(next<=0)lo.push(b);
      if(next>=0)hi.push(b);
      prev=next;a=b;
    }
    return [lo,hi];
  }
  function damage(id,key,batches,flags,cut){
    const left=flags.includes('dentL'),right=flags.includes('dentR');
    if(!left&&!right||cut&&id!=='rally'||!sites[id])return;
    if(key!==''&&key!=='low'&&!(key==='panels'&&(id==='rally'||id==='crane')))return;
    const [x,y,z,ry,rz,depth,slope]=sites[id];
    const gate=x-(id==='rally' ? .14 : id==='scout' ? .25 : .204);
    const coarse=key==='low'&&id!=='rally'&&id!=='crane';
    const cols=coarse?8:16,rows=coarse?6:10;
    // A broad depression, an oblique fold and a shallow raised return.
    // Zero value and slope at the edge keep the original seams intact.
    function press(u,v,s){
      if(Math.abs(u)>=1||Math.abs(v)>=1)return 0;
      const a=v+s*slope*u+.162*u*u-.053*s,b=u-.142*s+.118*v;
      const r=b*b+1.285*a*a,fall=(1-u*u)*(1-v*v);
      const fold=a+.149*Math.abs(b+.11)-.031;
      const basin=.763*Math.exp(-1.37*r)+.339*Math.exp(-24*fold*fold-1.6*b*b);
      const lip=.48*Math.exp(-19*(r-.568)*(r-.568));
      return depth*fall*fall*(basin-lip);
    }
    // Sample the deformation once at grid nodes. Interpolating on the
    // shared diagonals keeps the distance between layered sheets intact.
    const pitch=cols+1,grid={},zero=[0,0,0];
    for (const s of [1,-1]){
      if(s>0 ? !left : !right)continue;
      const field=grid[s]=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        if(!i||!j||i===cols||j===rows){field.push(zero);continue;}
        const u=i*2/cols-1,v=j*2/rows-1,h=.045;
        field.push([press(u,v,s),s*(press(u+h,v,s)-press(u-h,v,s))/(2*h*ry),
          s*(press(u,v+h,s)-press(u,v-h,s))/(2*h*rz)]);
      }
    }
    function offset(u,v,s){
      if(!s||Math.abs(u)>=1||Math.abs(v)>=1)return zero;
      const a=(u+1)*cols*.5,b=(v+1)*rows*.5,i=Math.min(cols-1,Math.floor(a)),j=Math.min(rows-1,Math.floor(b));
      const f=a-i,g=b-j,k=j*pitch+i,m=grid[s];
      const lower=f+g<=1,A=lower?m[k]:m[k+pitch+1],B=m[k+1],C=m[k+pitch];
      const wa=Math.abs(1-f-g),wb=lower?f:1-g,wc=lower?g:1-f;
      return [A[0]*wa+B[0]*wb+C[0]*wc,A[1]*wa+B[1]*wb+C[1]*wc,A[2]*wa+B[2]*wb+C[2]*wc];
    }
    for(const batch of batches){
      const {p,n,color,i,stock}=batch;
      const extra=[],normals=[],tints=[],index=[];
      let copied=0;
      const changes=[];
      const vertex=j=>[p[j],(p[j+1]-y)/ry,(p[j+2]-z)/rz,n[j],n[j+1],n[j+2],color[j],
        (p[j+1]-y)/ry*cols+(p[j+2]-z)/rz*rows];
      function put(v){
        if(v[8]!==undefined)return v[8];
        const [px,u,w,nx,ny,nz,ao]=v;
        const s=px>gate&&left?1:px< -gate&&right?-1:0;
        const [d,dy,dz]=offset(u,w,s);
        // Apply the inverse transpose of the local sheet deformation.
        const Y=ny+nx*dy,Z=nz+nx*dz,l=Math.hypot(nx,Y,Z)||1;
        const shade=Math.round(Math.max(75,Math.min(255,ao*(1-.24*d/depth))));
        v[8]=(p.length+extra.length)/3;
        extra.push(Math.fround(px-s*d),Math.fround(y+u*ry),Math.fround(z+w*rz));
        normals.push(nx/l,Y/l,Z/l);tints.push(shade,shade,shade);
        return v[8];
      }
      function emit(poly){
        if(poly.length<3)return;
        const a=put(poly[0]),k=a*3-p.length;
        let b=put(poly[1]);
        for(let j=2;j<poly.length;j++){
          const c=put(poly[j]),t=b*3-p.length,r=c*3-p.length;
          const vx=extra[t]-extra[k],vy=extra[t+1]-extra[k+1],vz=extra[t+2]-extra[k+2];
          const ux=extra[r]-extra[k],uy=extra[r+1]-extra[k+1],uz=extra[r+2]-extra[k+2];
          if((vy*uz-vz*uy)**2+(vz*ux-vx*uz)**2+(vx*uy-vy*ux)**2>1e-22)index.push(a,b,c);
          b=c;
        }
      }
      // A common triangular lattice makes the door, its reinforcement and
      // any mounted trim follow exactly the same fold without piercing.
      function strips(poly,axis,count,col=0){
        if(poly.length<3)return;
        let min=1,max=-1;
        for(const v of poly){min=Math.min(min,v[axis]);max=Math.max(max,v[axis]);}
        const first=Math.max(0,Math.floor((min+1)*count*.5));
        const last=Math.min(count-1,Math.floor((max+1)*count*.5));
        for(let j=first;j<=last;j++){
          let part=poly;
          if(j<last)[part,poly]=split(poly,axis,2*(j+1)/count-1);
          if(axis===1)strips(part,2,rows,j);
          else if(part.length>=3){
            const line=2*(j+col+1)-rows-cols;
            if(part.every(v=>v[7]>=line)||part.every(v=>v[7]<=line))emit(part);
            else for(const piece of split(part,7,line))emit(piece);
          }
        }
      }
      for(let j=0;j<i.length;j+=3){
        const a=3*i[j],b=3*i[j+1],c=3*i[j+2];
        if(!(left&&Math.max(p[a],p[b],p[c])>gate||right&&Math.min(p[a],p[b],p[c])< -gate)||
          Math.max(p[a+1],p[b+1],p[c+1])<=y-ry||Math.min(p[a+1],p[b+1],p[c+1])>=y+ry||
          Math.max(p[a+2],p[b+2],p[c+2])<=z-rz||Math.min(p[a+2],p[b+2],p[c+2])>=z+rz)continue;
        let poly=[vertex(a),vertex(b),vertex(c)],outside=[];
        for(const axis of [1,2]){
          let rest;
          [rest,poly]=split(poly,axis,-1);outside.push(rest);
          if(poly.length<3)break;
          [poly,rest]=split(poly,axis,1);outside.push(rest);
          if(poly.length<3)break;
        }
        if(poly.length<3)continue;
        while(copied<j)index.push(i[copied++]);
        copied+=3;
        for(const piece of outside)emit(piece);
        strips(poly,1,cols);
        // Keep the worker's replaceable index intervals valid after a split.
        if(stock)changes.push([copied,index.length-copied]);
      }
      if(!copied)continue;
      if(stock){
        let at=0,delta=0;
        for(const item of stock)for(const edge of [1,2]){
          while(at<changes.length&&changes[at][0]<=item[edge])delta=changes[at++][1];
          item[edge]+=delta;
        }
      }
      while(copied<i.length)index.push(i[copied++]);
      const append=(a,b)=>{const arr=new a.constructor(a.length+b.length);arr.set(a);arr.set(b,a.length);return arr;};
      batch.p=append(p,extra);batch.n=append(n,normals);batch.color=append(color,tints);
      batch.i=batch.p.length<196608?new Uint16Array(index):new Uint32Array(index);
    }
  }
  globalThis.PPKDents={damage};
})();

(() => {
'use strict';
// Mesh construction in metres, Z up. Batch by mechanism and finish.
function makeVehicle(model,low,cut){
  const buckets=new Map();
  let group='body',seed=78196;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const add=(a,b)=>a.map((v,k)=>v+b[k]),sub=(a,b)=>a.map((v,k)=>v-b[k]),scale=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const norm=a=>scale(a,1/(Math.sqrt(dot(a,a))||1));
  const axis=k=>({x:[1,0,0],y:[0,1,0],z:[0,0,1]})[k];
  function batch(m){
    const key=group+':'+m;
    if(!buckets.has(key))buckets.set(key,{group,m,p:[],n:[],i:[]});
    return buckets.get(key);
  }
  function face(b,pts,hint=null,normals=null){
    const start=b.p.length/3;
    let n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
    if(dot(n,n)<.5)return;
    const rev=hint&&dot(hint,n)<0;if(rev)n=scale(n,-1);
    for(let i=0;i<pts.length;i++){
      b.p.push(...pts[i]);b.n.push(...(normals?normals[i]:n));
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
    const b=batch(m),h=dim.map(d=>Math.abs(d)*.5);
    rad=Math.min(rad,...h.map(d=>d*.88));
    let rotate=p=>p;
    if(rot){
      const [x,y,z]=rot,[a,d,e]=rot.map(Math.cos),[u,v,w]=rot.map(Math.sin);
      rotate=([i,j,k])=>[d*e*i-d*w*j+v*k,(u*v*e+a*w)*i+(a*e-u*v*w)*j-u*d*k,(u*w-a*v*e)*i+(a*v*w+u*e)*j+a*d*k];
    }
    const corner=(s,main)=>add(c,rotate(s.map((sign,k)=>sign*(h[k]-(k===main?0:rad)))));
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
        b.p.push(...l,...h);b.n.push(...no,...no);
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
  const g={box,cyl,rod,torus,poly,plate,bolt,tube,rnd,quad};

  if(model==='mt07')buildPark(g);
  else if(model==='rally')buildRally(g,low);
  else if(model==='crane')buildCrane(g,low,cut);
  else buildArmor(g,model,low,cut);
  return [...buckets.values()];
}
// Polar eight-wheelers. Proportions and silhouettes from the supplied haguruma_c sheets.
// Geometry in metres, nose at -Y. Low is for other bays, cutaway for inspection.
function buildArmor(g,variant,low=false,cutaway=false){
  const apc=variant==='apc',cut=cutaway&&!low,pi=Math.PI,ta=2*pi,S=[-1,1];
  const {sin,cos}=Math;
  const {poly,plate,quad}=g;
  const box=(m,c,d,r=0,a=null)=>g.box(m,c,d,low?0:r,a);
  const cyl=(m,c,r,l,a='z',n=20,end=r)=>g.cyl(m,c,r,l,a,low?Math.min(n,10):n,end);
  const rod=(m,a,b,r,n=10,e=r)=>g.rod(m,a,b,r,low?6:n,e);
  const pipe=(m,p,r)=>g.tube(m,p,r,low?6:9);
  const bolt=(m,c,r,a='z')=>{if(!low)g.bolt(m,c,r,a,1.52*r)};
  const ring=(m,c,r,t,a='z',n=32,b=6)=>{if(!low)g.torus(m,c,r,t,a,n,b)};
  const face=(m,v,n)=>quad?quad(m,v,n):poly(m,v,[[0,1,2,3]]);
  const oct=(w,h,b)=>[[-w/2,-h/2+b],[-w/2+b,-h/2],[w/2-b,-h/2],[w/2,-h/2+b],[w/2,h/2-b],[w/2-b,h/2],[-w/2+b,h/2],[-w/2,h/2-b]];
  const roof=apc?2.674:2.196, shoulder=1.644, nose=-4.06, end=3.807;
  const axles=[-2.322,-.783,1.023,2.573],wheelZ=.686;
  function wheel(s,y,j){
    const base=1.258,x=u=>s*(base+u),D=(m,a,b,r,n=32,r2=r)=>rod(m,[x(a),y,wheelZ],[x(b),y,wheelZ],r,low?14:n,r2);
    const point=(u,r,t)=>[x(u),y+r*cos(t),wheelZ+r*sin(t)];
    // The tyre and rim have independent cross sections, including rolled lips.
    function lathe(m,profile,n=low?18:48){
      const U=profile.length;
      for(let k=0;k<n;k++){
        const a=k*ta/n,b=(k+1)*ta/n;
        for(let l=0;l<U-1;l++){
          const [i,r]=profile[l],[o,q]=profile[l+1];
          const coords=[point(i,r,a),point(i,r,b),point(o,q,b),point(o,q,a)];
          const dr=q-r,dx=o-i,len=Math.hypot(dr,dx);
          const normal=t=>[-s*dr/len,dx*cos(t)/len,dx*sin(t)/len];
          const ns=[normal(a),normal(b),normal(b),normal(a)];
          if(s<0){coords.reverse();ns.reverse();}
          face(m,coords,ns);
        }
      }
    }
    const phase=.04*j+.22*s;
    lathe('rubber',low?[[-.258,.33],[-.256,.569],[-.201,.672],[.188,.672],[.257,.57],[.257,.33]]:
      [[-.19,.339],[-.235,.374],[-.26,.446],[-.262,.512],[-.256,.553],[-.228,.609],[-.187,.641],
       [-.137,.645],[.137,.645],[.187,.641],[.228,.609],[.256,.553],[.262,.512],[.26,.446],[.235,.374],[.19,.339]]);
    D('grille',-.216,.227,.359,low?12:32);
    D('steel',.225,.268,.335,36,.309);
    D('trim',.265,.308,.267,36,.238);
    D('ivory',.308,.339,.223,32,.198);
    if(low){
      for(let i=0;i<20;i++) {
        const a=phase+ta*i/20;
        box('rubber',point(0,.655,a),[.387,.103,.057],0,[a-pi*.5,0,.142]);
      }
      return;
    }
    const count=34;
    // Cast lugs curve around the shoulder, in two staggered rows.
    for(let i=0;i<count;i++)for(const r of S){
      const angle=phase+ta*(i+(r>0?.5:0))/count;
      const shape=[[-.012,-.039],[.101,-.035],[.157,-.073],[.216,-.069],[.206,.043],[.121,.072],[.017,.057]];
      const layer=(u,t,top)=>point(u*r,(top?.686:.622)-Math.max(0,u-.145)*.275,angle+t);
      const pts=[...shape.map(([u,t])=>layer(u,t,0)),...shape.map(([u,t])=>layer(u,t,1))];
      const faces=[[7,8,9,10,11,12,13],[6,5,4,3,2,1,0]];
      for(let k=0;k<7;k++)faces.push([k,(k+1)%7,7+(k+1)%7,k+7]);
      // Axial vector crossed with the angular direction gives an inward normal for +X.
      if(s*r>0)for(let f of faces)f.reverse();
      poly('rubber',pts,faces);
      const rot=[angle-pi*.5,0,0];
      box('rubber',point(.218*r,.583,angle),[.072,.079,.118],0,rot);
      if(r===1){
        box('rubber',point(.258,.526,angle+.016),[.016,.057,.073],0,[angle-pi*.43,0,0]);
      }
    }
    ring('gasket',[x(.26),y,wheelZ],.465,.007,'x',48,4);
    ring('rubber',[x(.253),y,wheelZ],.423,.014,'x',48,5);
    ring('steel',[x(.244),y,wheelZ],.357,.028,'x',36,6);
    ring('alloy',[x(.274),y,wheelZ],.305,.012,'x',36,6);
    D('steel',.337,.349,.167,20,.158);
    D('ivory',.348,.357,.133,24,.127);
    D('steel',.356,.37,.056,8,.054);
    for(let k=0;k<12;k++){
      const a=phase+ta*k/12;
      bolt('alloy',point(.314,.243,a),.022,'x');
      bolt('trim',point(.344,.175,a+.12),.016,'x');
      cyl('grille',point(.279,.284,a+.245),.025,.008,'x',8);
    }
    for(let k=0;k<5;k++)box('tread',point(.266,.485,phase+k*.039),[.009,.012,k===2?.042:.032],0,[phase+k*.039-pi*.5,0,0]);
    // Visible suspension tucked behind the rubber.
    D('ink',-.484,-.197,.218,16);
    for(const r of S)rod('steel',[s*.735,y+r*.25,1.05],[s*1.065,y+r*.076,.71],.056);
  }
  for(const s of S)for(let i=0;i<4;i++)wheel(s,axles[i],i);
  box('grille',[0,.18,cut?.741:.793],[1.658,6.178,cut?.562:.638],.073);
  box('steel',[0,.18,.485],[1.44,6.247,.097],.013);
  for(const y of axles)cyl('ink',[0,y,.671],.151,2.172,'x',12);
  for(const s of S){
    box('ink',[s*.915,.301,1.205],[.13,6.741,.516],.021);
    for(let y of [-1.554,.121,1.796,3.396]){
      box('trim',[s*1.245,y,1.213],[.55,.088,.506],.014);
      if(y>3)box('rubber',[s*1.232,3.466,.84],[.561,.052,.873],.015,[.077,0,0]);
    }
  }
  // Hull rings change width and corner chamfer independently.
  const contour=(z,w,f,b,fc,bc,fy=fc,by=bc)=>[
    [w-fc,f,z],[w,f+fy,z],[w,b-by,z],[w-bc,b,z],
    [bc-w,b,z],[-w,b-by,z],[-w,f+fy,z],[fc-w,f,z]
  ];
  function join(m,a,b){
    for(let i=0;i<8;i++){
      const l=(i+1)%8;
      face(m,[a[i],a[l],b[l],b[i]]);
    }
  }
  function cap(m,a,up=true){poly(m,a,[a.map((_,i)=>up?i:a.length-1-i)]);}
  const belly=contour(.587,.815,-3.04,3.43,.166,.11);
  const mid=contour(.982,.971,-3.442,3.627,.155,.166);
  const upper=contour(1.397,1.038,-3.895,3.788,.174,.196);
  const fenders=contour(1.459,1.505,-3.943,end,.393,.245,.664,.275);
  const belt=contour(shoulder,1.562,nose,end,.403,.296,.684,.314);
  const rim=contour(1.707,1.563,nose+.008,end,.398,.296,.68,.314);
  cap('steel',belly,false);join('trim',belly,mid);join('steel',mid,upper);join('ink',upper,fenders);
  join('ivory',fenders,belt);join('paint',belt,rim);
  // A peaked nose, chamfered windshield pillars and tapered side shell.
  const ramp=contour(1.836,1.502,-2.671,end-.022,.295,.277,.327,.265);
  const canopy=contour(roof,apc?1.193:1.227,apc?-1.963:-.583,end-.217,.193,.237,.212,.253);
  if(!cut){
    join('paint',rim,ramp);join('paint',ramp,canopy);
    const lip=contour(roof+.049,apc?1.142:1.176,apc?-1.917:-.532,end-.262,.182,.197,.224,.254);
    join('ivory',canopy,lip);cap('paint',lip);
  }else{
    // Inspection view. The upper hull is removed at the shoulder.
    const inset=contour(1.71,1.441,-3.912,3.664,.398,.296,.68,.314);
    const step=contour(1.49,1.401,-3.864,3.64,.381,.258,.697,.328);
    const floor=contour(1.033,.842,-3.213,3.415,.148,.148);
    const lower=contour(1.49,.847,-3.213,3.415,.148,.148);
    join('ivory',rim,inset);join('paint',inset,step);join('trim',step,lower);join('ivory',lower,floor);
    cap('steel',floor);
    for(let i=0;i<13;i++)box('trim',[0,-2.945+i*.489,1.044],[1.312,.475,.022],.008);
    for(const s of S){
      box('alloy',[s*.71,.06,1.062],[.079,6.298,.062],.015);
      box('trim',[s*1.393,.152,1.727],[.076,6.481,.078],.014);
      for(let j=0;j<20;j++)bolt('alloy',[s*1.391,-2.917+j*.317,1.764],.013);
    }
    function bucket(x,y,a){
      const U=(p,q,z)=>[x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a),z];
      const B=(m,p,q,z,w,d,h,b)=>box(m,U(p,q,z),[w,d,h],b,[0,0,a]);
      B('steel',0,0,1.198,.319,.307,.292,.034);
      B('ink',0,0,1.374,.522,.518,.095,.037);
      B('seat',0,-.038,1.451,.466,.435,.109,.045);
      B('ink',0,.218,1.702,.473,.109,.653,.043);
      B('seat',0,.158,1.712,.35,.091,.501,.04);
      for(let k=0;k<4;k++)B('tread',0,.109,1.558+k*.112,.309,.031,.072,.013);
      for(const s of S){
        B('seat',s*.195,.123,1.698,.077,.139,.487,.034);
        B('trim',s*.229,-.023,1.469,.067,.407,.146,.029);
        B('alloy',s*.09,.207,2.035,.033,.046,.128,.01);
        B('gasket',s*.144,.075,1.768,.038,.023,.47,.008);
        B('danger',s*.149,-.04,1.519,.043,.039,.043,.005);
      }
      B('seat',0,.19,2.137,.341,.139,.165,.052);
    }
    function terminal(x,y,z,a,w){
      const U=(p,q,h)=>[x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a),z+h];
      const B=(m,p,q,h,l,b,t)=>box(m,U(p,q,h),[l,b,t],Math.min(.01,t/6),[0,0,a]);
      B('trim',0,0,0,w,.078,w*.67);
      B('gasket',0,.042,0,w*.918,.012,w*.59);
      B('glass',0,.049,0,w*.851,.011,w*.535);
      B('screen',0,.057,w*.211,w*.758,.006,.014);
      for(let j=0;j<5;j++)B('screen',-.14*w,.057,(.112-j*.063)*w,(.56-.058*j)*w,.006,.007);
      for(let j=0;j<4;j++)B('screen',w*(.102+j*.077),.057,-.037*w,.017,.006,.026+j*.039);
      B('steel',0,.144,-.407*w,w,.181,.036);
      B('ink',0,.151,-.407*w+.018,w*.915,.142,.019);
      for(let k=0;k<3;k++)for(let j=0;j<9;j++)
        B((j===8&&k===1)?'danger':'alloy',w*(j-4)*.091,.108+k*.042,-.407*w+.032,w*.073,.026,.008);
    }
    // Cab, instrument panels, passenger radio and central footwell.
    box('ivory',[0,-3.269,1.597],[1.774,.61,.362],.038);
    box('trim',[0,-2.862,1.652],[1.675,.375,.511],.053);
    box('ink',[0,-2.677,1.766],[1.595,.088,.232],.037);
    for(const s of S){
      bucket(.466*s,-2.035,0);
      box('ivory',[s*1.099,-2.136,1.661],[.433,1.674,.349],.027);
      box('trim',[s*1.092,-2.478,1.847],[.36,.656,.049],.019);
      for(let j=0;j<12;j++)box('steel',[s*1.091,-2.762+.052*j,1.884],[.285,.026,.029],.007);
      box('alloy',[s*1.116,-1.681,1.849],[.298,.471,.034],.008);
      for(const v of S)cyl('grille',[s*1.119,-1.674+v*.108,1.873],.074,.039,'z',16);
      box('steel',[.49*s,-2.557,1.122],[.146,.146,.023],.007,[-.5,0,0]);
    }
    for(let k=0;k<4;k++){
      const x=-.687+.151*k;
      cyl('alloy',[x,-2.609,1.784],.067,.073,'y',16);
      cyl('ink',[x,-2.567,1.784],.053,.018,'y',16);
      rod('light',[x,-2.555,1.784],[x-.024,-2.555,1.816],.006,6);
    }
    rod('steel',[-.463,-2.666,1.559],[-.463,-2.394,1.719],.039);
    ring('rubber',[-.463,-2.394,1.719],.181,.022,'y',24,8);
    for(let i=0;i<3;i++)rod('steel',[-.463,-2.394,1.719],[-.463+.18*cos(i*ta/3),-2.394,1.719+.18*sin(i*ta/3)],.018);
    cyl('ink',[-.463,-2.385,1.719],.053,.042,'y',16);
    terminal(.398,-2.592,1.787,0,.512);
    box('trim',[0,-2.096,1.368],[.211,.987,.681],.051);
    for(let j=0;j<7;j++)box(j===2?'danger':'steel',[0,-2.397+j*.059,1.717],[.116,.038,.032],.01);
    rod('ink',[0,-1.885,1.699],[0,-1.856,1.907],.026);
    box('gasket',[0,-1.871,1.933],[.099,.088,.079],.03);
    for(const s of S){
      box('paint',[s*.87,-1.328,1.648],[.994,.087,1.08],.026);
      box('trim',[s*.865,-1.323,2.177],[1.035,.119,.065],.015);
      box('steel',[s*.355,-1.329,1.615],[.064,.108,1.124],.019);
    }
    if(apc){
      for(const s of S){
        box('ivory',[s*1.189,.223,1.675],[.367,2.876,.362],.021);
        box('trim',[s*1.281,.223,1.938],[.097,2.876,.187],.016);
      }
      for(let i=0;i<4;i++)bucket(-.566,-.866+i*.686,pi/2);
      for(let j=0;j<2;j++){
        const y=-.615+1.376*j;
        bucket(.389,y,pi/2);
        box('ivory',[.964,y,1.64],[.557,1.231,.12],.02);
        box('steel',[1.106,y,1.92],[.108,.447,.487],.025);
        terminal(.967,y,1.937,pi/2,.546);
        for(let i=0;i<6;i++)box(i===3?'danger':'steel',[.858+.036*i,y+.442,1.727],[.024,.144,.062],.008);
      }
    }else{
      // Open observation well with a red safety rail.
      const y=.526;
      cyl('ink',[0,y,1.225],.803,.335,'z',40);
      cyl('seat',[0,y,1.414],.719,.047,'z',40);
      cyl('steel',[0,y,1.606],.285,.396,'z',20);
      cyl('ivory',[0,y,1.83],.31,.064,'z',20);
      ring('danger',[0,y,1.51],.747,.039,'z',40);
      ring('danger',[0,y,2.062],.747,.035,'z',40);
      for(let k=0;k<14;k++){
        const x=.748*cos(ta*k/14),v=y+.748*sin(ta*k/14);
        cyl('steel',[x,v,1.735],.024,.69,'z',9);
        cyl('danger',[x,v,2.049],.042,.086,'z',9);
      }
      for(const s of S){
        bucket(s*.489,-.741,0);
        terminal(s*.615,-1.199,1.823,0,.481);
        box('paint',[s*1.114,.207,1.679],[.456,2.614,.382],.03);
        for(let k=0;k<7;k++){
          const yy=-.848+k*.351;
          box('olive',[s*1.111,yy,1.951],[.385,.31,.222],.016);
          box('ink',[s*1.111,yy,2.056],[.401,.333,.051],.012);
          box('alloy',[s*1.111,yy,2.089],[.118,.041,.018],.008);
        }
      }
    }
    // Rear power compartment. Twin fans use individually angled vanes.
    box('paint',[0,1.738,1.538],[2.701,.109,.978],.026);
    box('trim',[0,2.697,1.439],[1.68,1.759,.759],.059);
    for(const s of S){
      const x=s*.86;
      box('ink',[x,2.676,1.775],[.996,1.542,.486],.034);
      box('steel',[x,2.299,2.031],[.91,.714,.044],.019);
      cyl('grille',[x,2.287,2.056],.325,.039,'z',28);
      ring('alloy',[x,2.287,2.09],.339,.019,'z',32);
      for(let i=0;i<10;i++){
        const a=i*ta/10;
        box('alloy',[x+.184*cos(a),2.287+.184*sin(a),2.105],[.233,.077,.031],.009,[0,0,a+.369]);
      }
      cyl('trim',[x,2.287,2.129],.102,.098,'z',16);
      bolt('bright',[x,2.287,2.183],.037);
      for(let i=0;i<9;i++)box('steel',[x,2.779+.069*i,2.046],[.859,.038,.081],.009);
      for(let k=0;k<6;k++){
        box('alloy',[.146*s,2.07+k*.231,1.903],[.236,.186,.241],.032);
        bolt('trim',[.148*s,2.07+k*.231,2.033],.027);
      }
      pipe('rust',[[s*.31,2.058,1.762],[s*.31,2.082,2.112],[s*.31,3.317,2.112],[s*.31,3.394,1.762]],.033);
    }

  }
  for(const s of S){
    // Full-length abrasion strip. A second dark seam visually separates the mudguard.
    const P=(u,y,z)=>[u*s,y,z];
    box('ink',P(1.561,.056,1.623),[.034,6.883,.047],.006);
    box('steel',P(1.579,.052,1.664),[.024,6.83,.028],.004);
    for(let k=0;k<12;k++){
      const y=-3.223+k*.593;
      box('ivory',P(1.548,y,1.545),[.037,.58,.122],.009);
      if([0,5,10].includes(k))box('amber',P(1.568,y,1.542),[.014,.125,.043],.005);
      if(!low)for(let v of S)bolt('steel',P(1.569,y+v*.238,1.546),.016,'x');
    }
    if(!low){
      pipe('ink',[P(1.578,-3.37,1.623),P(1.173,-4.065,1.623),P(1.046,-4.065,1.623)],.019);
      pipe('steel',[P(1.589,3.46,1.661),P(1.296,3.8,1.661),P(1.152,3.8,1.661)],.016);
      box('trim',P(1.325,-3.37,1.422),[.45,.097,.097],.018);
      box('trim',P(1.325,3.45,1.404),[.45,.105,.172],.013);
    }
  }
  // Lamps, towing eyes and hinged forward splash panel.
  box('steel',[0,-4.065,1.58],[2.256,.07,.19],.026);
  for(const s of S){
    const P=(u,y,z)=>[u*s,y,z];
    box('ink',P(.954,-4.099,1.603),[.356,.106,.157],.026);
    box('alloy',P(.928,-4.158,1.606),[.209,.033,.123],.012);
    box('lamp',P(.928,-4.177,1.606),[.174,.014,.088],.005);
    box('amber',P(1.075,-4.158,1.606),[.063,.018,.112],.006);
    if(!low){
      for(let j=0;j<3;j++)box('steel',P(.865+.059*j,-4.19,1.606),[.009,.013,.136]);
      pipe('steel',[P(.755,-4.106,1.549),P(.76,-4.19,1.69),P(1.142,-4.192,1.69),P(1.154,-4.103,1.542)],.015);
      box('trim',P(.683,-3.872,1.342),[.172,.191,.161],.021,[.77,0,0]);
      ring('alloy',P(.683,-3.993,1.283),.089,.027,'x',18,7);
      box('steel',P(.68,-4.106,1.666),[.081,.047,.094],.013);
      bolt('bright',P(.68,-4.133,1.666),.019,'y');
    }
  }
  box('ivory',[0,-4.11,1.596],[1.107,.023,.145],.008);
  // Fixed identification plates and warning stripes.
  function hazard(x,y,z,w,h,sign){
    box('light',[x,y,z],[w,.018,h],.005);
    const add=(a,b)=>[x+w*a,y+sign*.01,z+h*b];
    for(let k=0;k<4;k++){
      const a=-.5+.2*k;
      plate('danger',[add(a,-.5),add(a+.096,-.5),add(a+.389,.5),add(a+.293,.5)],[0,.002*sign,0]);
    }
  }
  for(const side of S){
    box('trim',[side*.833,3.719,1.245],[.27,.216,.349],.033);
    for(let j=0;j<3;j++)box(['red','amber','red'][j],[side*.837,3.835,1.144+j*.104],[.217,.026,.072],.013);
    hazard(side*1.105,3.82,1.576,.246,.178,1);
    hazard(side*.414,-4.123,1.592,.197,.12,-1);
  }
  if(!cut){
    const p=(x,y,d)=>[x,y,1.707+(y+4.052)*.129/1.381+d];
    for(const s of S){
      const shape=[[.022,-4.008],[1.116,-4.008],[1.381,-3.322],[1.289,-2.837],[.955,-2.732],[.022,-2.732]];
      plate('ivory',shape.map(([x,y])=>p(x*s,y,.005)),[0,0,.022]);
      plate('paint',shape.map(([x,y])=>p((x*.965+.017)*s,y*.95-.17,.028)),[0,0,.013]);
      if(low)continue;
      for(let i=0;i<5;i++){
        const y=-3.923+.256*i;
        bolt('alloy',p(s*.066,y,.044),.015);
        bolt('steel',p(s*1.042,y,.044),.016);
      }
      for(let j=0;j<3;j++)box('trim',p(s*.782,-3.04-j*.064,.051),[.303,.032,.016],0,[.093,0,0]);
      box('steel',p(s*.521,-3.932,.062),[.226,.075,.062],.008);
      cyl('alloy',p(s*.521,-3.93,.081),.026,.298,'x',10);
      pipe('steel',[p(s*.958,-3.712,.038),p(s*.958,-3.695,.116),p(s*.958,-3.512,.116),p(s*.958,-3.512,.04)],.017);
      pipe('trim',[p(s*1.285,-3.449,.027),p(s*1.277,-3.389,.189),p(s*1.277,-3.028,.187),p(s*1.265,-2.97,.024)],.015);
    }
    const front=(x,z,d)=>[x,-2.671+(z-1.836)*(apc?.708:2.088)/(roof-1.836)-d,z];
    const hood=(m,x,z,w,h,b,d,t)=>plate(m,oct(w,h,b).map(([u,v])=>front(x+u,z+v,d)),[0,-t,0]);
    for(const s of S){
      const x=.497*s;
      if(apc){
        hood('trim',x,2.284,.943,.661,.086,.004,.046);
        hood('gasket',x,2.294,.882,.551,.075,.047,.037);
        hood('glass',x,2.294,.809,.489,.059,.084,.013);
        hood('ivory',x,2.584,.919,.068,.017,.066,.132);
        if(!low){
          rod('ink',front(x+.242*s,2.025,.112),front(x-.193*s,2.304,.112),.012);
          rod('gasket',front(x-.315*s,2.146,.117),front(x-.094*s,2.461,.117),.015,6);
          for(const j of S)for(const k of S)bolt('steel',front(x+j*.375,2.28+.304*k,.048),.015,'y');
        }
      }else{
        hood('trim',x,2.023,.941,.334,.054,.001,.076);
        hood('paint',x,2.023,.918,.324,.049,.077,.055);
        hood('steel',x,2.129,.803,.067,.013,.134,.086);
        hood('glass',x,2.127,.724,.045,.009,.221,.044);
        if(!low)for(let j of S){
          hood('ink',x+j*.135,2.126,.031,.047,.004,.263,.018);
          hood('alloy',x+j*.308,1.906,.089,.02,.004,.135,.138);
        }
      }
      if(!low){
        const A=(u,y,z)=>[s*u,y,z];
        const h=apc?2.387:2.118;
        pipe('steel',[A(1.36,-2.404,1.902),A(1.581,-2.393,h-.18),A(1.579,-2.38,h+.035)],.019);
        box('trim',A(1.578,-2.375,h),[.174,.092,.259],.029,[0,0,-.139*s]);
        box('alloy',A(1.585,-2.327,h),[.141,.017,.202],.008,[0,0,-.139*s]);
      }
    }
    for(const s of S){
      const side=(y,z,d)=>[s*(1.502+(z-1.836)*((apc?1.193:1.227)-1.502)/(roof-1.836)+d),y,z];
      const panel=(m,y,z,w,h,b,d,t)=>plate(m,oct(w,h,b).map(([u,v])=>side(y+u,z+v,d)),[s*t,0,0]);
      const handle=(y,z,d,w)=>{if(!low)pipe('steel',[side(y-w/2,z,d),side(y-w/2,z,d+.046),side(y+w/2,z,d+.046),side(y+w/2,z,d)],.013)};
      const stud=(y,z,d)=>bolt('steel',side(y,z,d),.014,'x');
      if(apc){
        // Cab glazing has the same rake as the windscreen.
        const glazing=[[-2.223,2.018],[-1.761,2.593],[-1.286,2.593],[-1.244,2.537],[-1.244,1.977],[-1.291,1.932],[-2.182,1.932]];
        for(const [m,k,d,t] of [['ivory',1,.003,.035],['gasket',.909,.038,.033],['glass',.783,.071,.011]]){
          plate(m,glazing.map(([y,z])=>side((y+1.609)*k-1.609,(z-2.227)*k+2.227,d)),[s*t,0,0]);
        }
        panel('trim',-.866,2.255,.648,.689,.048,.002,.029);
        panel('gasket',-.866,2.255,.588,.591,.035,.032,.028);
        panel('glass',-.866,2.255,.525,.504,.025,.06,.012);
        panel('paint',-1.07,1.815,1.328,.164,.023,.007,.046);
        handle(-1.325,1.821,.052,.214);
        panel('steel',-.869,2.58,.671,.082,.021,.047,.104);
        for(let i=0;i<2;i++){
          const y=.004+i*1.112;
          panel('ink',y,2.181,1.071,.903,.102,.008,.017);
          panel('ivory',y,2.181,1.036,.881,.102,.026,.062);
          panel('paint',y,2.19,.969,.811,.096,.088,.023);
          panel('trim',y,2.238,.755,.5,.062,.111,.044);
          panel('gasket',y,2.238,.66,.385,.055,.155,.037);
          panel('glass',y,2.238,.546,.285,.047,.192,.011);
          handle(y+.181,1.887,.11,.203);
          if(!low)for(let v of S){
            panel('steel',y-.497,2.167+v*.268,.118,.123,.012,.073,.064);
            rod('alloy',side(y-.499,2.069+v*.268,.135),side(y-.499,2.258+v*.268,.135),.021,10);
            for(let j of S)stud(y+j*.395,2.19+.327*v,.109);
          }
        }
        panel('ivory',2.472,2.18,1.515,.869,.06,.006,.097);
        panel('grille',2.48,2.298,1.415,.531,.036,.103,.057);
        for(let i=0;i<7;i++)panel('steel',2.48,2.064+i*.077,1.398,.041,.01,.16,.069);
        panel('trim',2.48,2.298,.062,.591,.02,.174,.066);
        for(let i=0;i<3;i++){
          panel('paint',2.001+.469*i,1.877,.436,.198,.018,.107,.041);
          handle(2.001+.469*i,1.889,.149,.158);
        }
      }else{
        for(let j=0;j<5;j++){
          const y=-.231+.768*j;
          panel('trim',y,1.97,.742,.365,.033,.004,.027);
          panel('paint',y,1.97,.704,.328,.032,.031,.044);
          if(j===3||j===4){
            panel('ink',y,1.981,.61,.249,.018,.074,.025);
            for(let k=0;k<6;k++)panel('steel',y-.253+k*.102,1.981,.047,.222,.008,.099,.037);
          }else{
            handle(y,2.052,.074,.237);
            for(const a of S)stud(y+a*.277,1.867,.076);
          }
        }
        for(const j of [0,1,2]){
          const y=-2.214+.585*j;
          box('trim',[s*1.411,y,1.845+j*.044],[.197,.534,.142+j*.08],.021);
          box('ivory',[s*1.507,y,1.852+j*.043],[.059,.489,.117+j*.065],.015);
          for(const k of S)bolt('alloy',[s*1.537,y+k*.185,1.864],.014,'x');
        }
      }
    }
  }
  if(!cut){
    const R=roof+.049;
    // Rear service hatches with recessed panels, steel hinges and drop step.
    const hatch=(m,x,z,w,h,b,d,t)=>plate(m,oct(w,h,b).map(([u,v])=>[x+u,3.825+d,z+v]),[0,t,0]);
    const H=roof-.862,C=.782+H/2;
    hatch('trim',0,C,1.523,H+.117,.142,-.414,.435);
    for(const s of apc?[0]:S){
      const x=s*.357,w=apc?1.339:.68;
      hatch('grille',x,C,w,H,.102,.017,.024);
      hatch('paint',x,C,w-.053,H-.058,.095,.041,.045);
      hatch('ivory',x,C+.036,w-.124,H-.194,.076,.085,.023);
      hatch('paint',x,C+.036,w-.169,H-.239,.071,.108,.017);
      hatch('trim',x,C+.203,w-.344,.24,.051,.125,.024);
      hatch('glass',x,C+.203,w-.389,.183,.039,.149,.01);
      if(!low){
        const u=x+(s?-s*.143:.341);
        pipe('steel',[[u-.078,3.95,C-.091],[u-.078,4.007,C-.091],[u+.078,4.007,C-.091],[u+.078,3.95,C-.091]],.014);
        for(let i=0;i<5;i++)hatch('steel',x,C-.261-i*.034,w-.375,.016,.004,.125,.008);
      }
    }
    box('steel',[0,3.856,.692],[1.428,.241,.077],.014);
    for(const s of S){
      for(const v of S){
        hatch('steel',s*.706,C+v*.407,.167,.134,.009,.029,.067);
        cyl('alloy',[s*.71,3.921,C+v*.407],.027,.213,'z',10);
      }
      hatch('ivory',s*.9,1.858,.287,.404,.048,-.361,.364);
      if(!low)for(let k=0;k<6;k++)box('steel',[s*.905,3.836,1.759+k*.044],[.219,.025,.023],.003);
    }
    // Raised roof seams, radiator screens and service access lids.
    const lid=(m,x,y,w,l,b,h,t)=>plate(m,oct(w,l,b).map(([u,v])=>[x+u,y+v,R+h]),[0,0,t]);
    for(const s of S){
      const x=s*.547;
      lid('trim',x,2.638,1.038,1.306,.11,.001,.012);
      lid('ivory',x,2.638,1.008,1.273,.106,.013,.043);
      lid('grille',x,2.639,.815,1.108,.052,.056,.019);
      for(let j=0;j<(low?7:15);j++)box('steel',[x,2.147+j*(low?.163:.07),R+.093],[.81,low?.106:.04,.042],.006,[.344,0,0]);
      box('trim',[x,2.639,R+.128],[.041,1.106,.037],.006);
      box('steel',[s*1.084,(apc?1.053:1.425),R+.036],[.061,(apc?4.118:3.374),.077],.01);
      if(!low)for(let j=0;j<4;j++){
        const Y=.112+j*.844;
        pipe('steel',[[1.088*s,Y,R+.038],[1.088*s,Y,R+.166],[1.088*s,Y+.618,R+.167],[1.088*s,Y+.618,R+.044]],.017);
      }
      if(apc){
        lid('trim',x,.856,.976,1.877,.058,.001,.022);
        lid('paint',x,.856,.937,1.83,.061,.023,.042);
        for(let j=0;j<4;j++)lid('ivory',x,.149+.469*j,.812,.383,.059,.065,.044);
        if(!low)for(let v of S)for(let j=0;j<6;j++)bolt('alloy',[x+.427*v,.041+j*.319,R+.064],.013);
      }
      // Flexible roof aerials.
      const y=s===1?3.297:1.877;
      cyl('ink',[s*.936,y,R+.063],.082,.125,'z',12);
      cyl('ivory',[s*.936,y,R+.193],.043,.171,'z',10,.029);
      rod('ink',[s*.936,y,R+.24],[s*.958,y+.074,(s===1?4.013:3.853)],.012,8,.006);
    }
    if(apc){
      for(const s of S){
        lid('trim',s*.689,-.973,.636,1.407,.087,.001,.055);
        lid('paint',s*.689,-.973,.581,1.356,.081,.056,.044);
        if(!low)for(const y of [-1.479,-.447]){
          box('steel',[s*.693,y,R+.131],[.257,.064,.062],.008);
          cyl('alloy',[s*.69,y,R+.158],.019,.317,'x',9);
        }
      }
      // Small fixed observation station. Details are visual only.
      cyl('steel',[0,-1.198,R+.071],.359,.142,'z',24);
      cyl('trim',[0,-1.198,R+.193],.265,.107,'z',24);
      box('ivory',[0,-1.197,R+.373],[.374,.407,.323],.039);
      box('ink',[0,-1.184,R+.567],[.613,.614,.084],.014);
      box('steel',[0,-1.193,R+.677],[.47,.685,.167],.017);
      box('trim',[0,-1.357,R+.749],[.234,.531,.078],.014);
      box('glass',[.171,-1.544,R+.688],[.093,.025,.091],.008);
      cyl('ink',[0,-2.16,R+.685],.032,1.268,'y',12);
      cyl('steel',[0,-1.71,R+.685],.052,.376,'y',12);
      cyl('steel',[0,-2.819,R+.685],.049,.128,'y',12);
      if(!low)for(const s of S){
        box('ivory',[s*.257,-1.19,R+.702],[.049,.594,.219],.012);
        for(let i=0;i<4;i++)bolt('alloy',[s*.284,-1.41+i*.145,R+.705],.017,'x');
      }
    }else{
      // Low faceted observation tower and fixed silhouette of the long front housing.
      const y=.573;
      cyl('ink',[0,y,R+.052],.778,.106,'z',32);
      cyl('steel',[0,y,R+.128],.75,.075,'z',32);
      const rings=[contour(R+.166,.829,-.279,1.51,.289,.207,.335,.268),
        contour(R+.445,.873,-.294,1.529,.3,.203,.337,.221),
        contour(R+.693,.697,-.156,1.309,.27,.198,.257,.206)];
      cap('ivory',rings[0],false);join('ivory',rings[0],rings[1]);join('paint',rings[1],rings[2]);cap('paint',rings[2]);
      for(const s of S){
        box('ivory',[s*.871,.721,R+.374],[.114,1.058,.308],.03);
        box('paint',[s*.928,.72,R+.378],[.054,.967,.251],.014);
        if(!low){
          for(let k=0;k<4;k++)bolt('steel',[s*.954,.326+.264*k,R+.297],.016,'x');
          pipe('steel',[[s*.957,.548,R+.418],[s*1.021,.548,R+.418],[s*1.021,.893,R+.418],[s*.957,.893,R+.418]],.013);
        }
        lid('ivory',s*.47,1.707,.836,.266,.042,.005,.084);
      }
      box('steel',[0,-.227,R+.425],[.591,.449,.387],.064);
      cyl('trim',[0,-.481,R+.451],.153,.191,'y',16);
      cyl('steel',[0,-.769,R+.451],.099,.451,'y',16);
      cyl('ink',[0,-1.771,R+.451],.066,1.684,'y',16);
      cyl('steel',[0,-2.659,R+.451],.093,.245,'y',16);
      cyl('grille',[0,-2.787,R+.451],.064,.014,'y',16);
      for(const y of [-1.024,-1.389,-2.467])cyl('ivory',[0,y,R+.451],.08,.056,'y',16);
      cyl('steel',[-.167,.797,R+.737],.381,.091,'z',32);
      cyl('ink',[-.167,.797,R+.793],.323,.043,'z',32);
      cyl('paint',[-.167,.797,R+.837],.308,.052,'z',32);
      box('ivory',[.418,.511,R+.803],[.302,.659,.228],.036);
      box('trim',[.417,.167,R+.822],[.279,.049,.153],.017);
      box('glass',[.417,.136,R+.82],[.216,.026,.097],.011);
      if(!low)for(let k=0;k<7;k++){
        const a=.571+k*.345;
        box('ink',[-.167-.342*cos(a),.797-.342*sin(a),R+.849],[.068,.071,.074],.01,[0,0,a]);
      }
    }
  }
  // Under-run protection. Two bash plates follow the bow's profile.
  if(!low){
    const noseP=(x,z,d)=>[x,-3.04-1.04*(z-.587)-d,z];
    const bow=(m,x,z,w,h,b,d,t)=>plate(m,oct(w,h,b).map(([u,v])=>noseP(x+u,z+v,d)),[0,-t,0]);
    bow('steel',0,.928,1.278,.581,.067,.002,.048);
    for(const s of S){
      bow('trim',s*.317,.959,.593,.454,.049,.048,.019);
      for(let j=0;j<3;j++)bow('tread',s*(.147+j*.159),.959,.07,.407,.013,.067,.028);
      for(let j=0;j<4;j++)bolt('alloy',noseP(s*.57,.801+j*.117,.067),.016,'y');
    }
    bow('ink',0,1.308,.79,.144,.024,.004,.045);
    bow('alloy',0,1.31,.642,.056,.016,.049,.023);
    bow('gasket',0,1.31,.548,.02,.007,.072,.013);
    for(const s of S){
      for(const y of [-1.554,.121,1.796]){
        box('steel',[s*1.525,y,1.276],[.033,.099,.302],.008);
        for(let i=0;i<3;i++)bolt('alloy',[s*1.545,y,1.17+.098*i],.013,'x');
      }
    }
  }
  if(!cut&&!low){
    const R=roof+.049;
    // Grab rails, lock dogs and joints on the service deck.
    for(const s of S){
      const x=s*.581;
      for(let y of [2.019,3.257]){
        for(let j of S){
          box('trim',[x+j*.257,y,R+.071],[.144,.102,.049],.007);
          cyl('alloy',[x+j*.257,y,R+.09],.025,.168,'x',9);
        }
      }
      for(let k=0;k<8;k++)bolt('steel',[s*1.013,2.117+k*.15,R+.054],.014);
      pipe('steel',[[s*.793,3.384,R],[s*.793,3.384,R+.101],[s*.433,3.384,R+.101],[s*.433,3.384,R]],.019);
      for(let j of S)box('alloy',[s*.89+j*.037,3.833,1.571],[.047,.118,.126],.006);
      ring('steel',[s*.89,3.924,1.505],.071,.019,'x',16,6);
    }
    if(apc){
      // Forward roof rivets and pane edge supports.
      for(const s of S){
        const x=.497*s;
        for(let k=0;k<5;k++)bolt('alloy',[s*(.191+.176*k),-1.842,R+.004],.014);
        for(let j of S){
          const X=x+j*.419;
          const P=z=>[X,-2.671+(z-1.836)*.708/.838-.071,z];
          pipe('ivory',[P(2.067),P(2.463)],.012);
          for(let k=0;k<4;k++)bolt('steel',P(2.069+.123*k),.014,'y');
        }
        for(const y of [.154,.623,1.092,1.561]){
          box('trim',[s*.866,y,R+.118],[.086,.072,.046],.008);
          box('alloy',[s*.866,y,R+.144],[.109,.033,.019],.005);
          for(const j of S)bolt('steel',[s*.226,y+j*.127,R+.112],.014);
        }
      }
      // A folded lifting handle and the communications whip base.
      pipe('steel',[[-.374,-.328,R+.044],[-.374,-.328,R+.158],[.374,-.328,R+.158],[.374,-.328,R+.044]],.023);
      cyl('trim',[0,-.548,R+.129],.107,.239,'z',14);
      cyl('alloy',[0,-.548,R+.244],.091,.063,'z',14);
      rod('ink',[0,-.548,R+.263],[.017,-.523,3.772],.013,8,.006);
      box('trim',[0,-1.041,R+.385],[.428,.235,.252],.026);
      for(const s of S){
        box('steel',[s*.218,-1.041,R+.385],[.047,.211,.156],.013);
        for(let k=0;k<3;k++)box('ink',[s*.242,-1.041,R+.334+k*.049],[.011,.174,.02]);
      }
      // Retaining catches over the aft doors.
      for(const s of S){
        for(let j=0;j<2;j++){
          const y=.004+j*1.112;
          box('steel',[s*1.329,y,2.591],[.142,.42,.045],.007,[0,-.274*s,0]);
          for(const k of S)box('alloy',[s*1.33,y+.14*k,2.622],[.099,.044,.036],.005);
        }
      }
    }else{
      // Optical housings with forward-facing panes on the sloping deck.
      for(const s of S){
        const x=s*.497;
        box('ivory',[x,-1.094,2.187],[.83,.354,.158],.021);
        box('steel',[x,-1.262,2.197],[.789,.068,.134],.015);
        for(let k=0;k<3;k++)box('glass',[x+(k-1)*.243,-1.302,2.199],[.224,.025,.089],.007);
        box('paint',[x,-1.127,2.283],[.841,.453,.062],.017);
        for(let k=0;k<5;k++)bolt('steel',[x-.327+.164*k,-1.302,2.317],.013);
        pipe('steel',[[x-.191,-1.957,1.931],[x-.191,-1.957,2.076],[x+.191,-1.957,2.076],[x+.191,-1.957,1.931]],.016);
      }
      // Rear stowage cage, radio whip and external document box.
      box('trim',[0,1.572,R+.366],[1.121,.189,.292],.017);
      for(let j=0;j<3;j++){
        const x=(j-1)*.349;
        box('olive',[x,1.681,R+.392],[.332,.229,.291],.023);
        box('steel',[x,1.679,R+.528],[.336,.241,.046],.009);
        for(const v of S)box('ink',[x+v*.097,1.685,R+.418],[.041,.246,.282],.007);
      }
      for(let k=0;k<2;k++){
        const h=R+.317+k*.164;
        pipe('steel',[[.609,1.45,h],[.609,1.834,h],[-.609,1.834,h],[-.609,1.45,h]],.019);
      }
      for(let k=0;k<5;k++)cyl('steel',[-.562+k*.281,1.832,R+.401],.016,.246,'z',9);
      cyl('trim',[.404,1.108,R+.748],.091,.118,'z',14);
      rod('ink',[.404,1.108,R+.806],[.419,1.232,3.781],.014,8,.007);
      for(let j=0;j<9;j++)bolt('steel',[-.166+.351*cos(j*ta/9),.797+.351*sin(j*ta/9),R+.785],.016);
      pipe('steel',[[-.318,.819,R+.86],[-.318,.819,R+.942],[-.054,.819,R+.942],[-.054,.819,R+.86]],.016);
      for(const s of S){
        box('trim',[s*.451,-.137,R+.419],[.207,.182,.177],.018);
        box('alloy',[s*.451,-.232,R+.413],[.153,.014,.101],.006);
        box(s>0?'glass':'lamp',[s*.451,-.242,R+.414],[.121,.015,.069],.006);
      }
    }
  }
}

// Polar recovery vehicle, 8x8, in road configuration. Units are metres.
// Both levels share the same silhouettes, stance and attachment points.
function buildCrane(g,low=false,cutaway=false){
 const cut=cutaway&&!low;
 const {plate,quad,rnd,bolt,torus}=g, S=[-1,1], pi=Math.PI;
 const box=(m,p,d,b,r)=>g.box(m,p,d,low?0:b,r);
 const cyl=(m,p,r,h,a='z',n=20)=>g.cyl(m,p,r,h,a,low?8:n);
 const bar=(m,a,b,r,n=10)=>g.rod(m,a,b,r,low?5:n);
 const rail=(m,p,r)=>g.tube(m,p,r,low?5:10);
 const panel=(m,x,p,w)=>plate(m,p.map(([y,z])=>[x,y,z]),[w,0,0]);
 const skin=(m,s,x,p,t=.008)=>panel(m,x*s,p,t*s);
 const mark=(m,x,y,z,w,h,d=.01)=>box(m,[x,y,z],[w,d,h]);
 const punct=(x,y,z,r=.018)=>bolt('alloy',[x,y,z],r,'x');
 const tireZ=.73;
 const axles=[-2.85,-1.285,1.87,3.435];
 // Closed revolved casing. Three staggered rows of tread run over the shoulders.
 function wheel(s,x,y,z,spare=false){
   const prof=low?[[-.29,.34],[-.29,.64],[-.21,.728],[.21,.728],[.29,.64],[.29,.34]]:
   [[-.265,.348],[-.292,.445],[-.295,.54],[-.278,.626],[-.224,.684],[-.145,.696],[.145,.696],[.224,.684],[.278,.626],[.295,.54],[.292,.445],[.265,.348]];
   const at=(d,r=0,a=0)=>[s*(x+d),y+r*Math.cos(a),z+r*Math.sin(a)];
   const n=low?20:52;
   for(let i=0;i<n;i++){
     const a=2*pi*i/n,b=2*pi*(i+1)/n;
     for(let k=1;k<prof.length;k++){
       const u=prof[k-1],v=prof[k];
       let ps=[at(...u,a),at(...u,b),at(...v,b),at(...v,a)];
       const normal=(idx,theta)=>{
         const [x0,r0]=prof[Math.max(0,idx-1)], [x1,r1]=prof[Math.min(prof.length-1,idx+1)], d=Math.hypot(x1-x0,r1-r0);
         return [s*(r0-r1)/d,(x1-x0)*Math.cos(theta)/d,(x1-x0)*Math.sin(theta)/d];
       };
       const ns=[normal(k-1,a),normal(k-1,b),normal(k,b),normal(k,a)];
       quad('rubber',s>0?ps:ps.reverse(),s>0?ns:ns.reverse());
     }
   }
   cyl('steel',at(0),.357,.545,'x',36);
   cyl('ink',at(.274),.306,.046,'x',36);
   cyl('steel',at(.299),.207,.065,'x',32);
   if(low)return;
   for(let j=0;j<32;j++){
     let a=pi*j/16;
     for(const t of S){
       let u=a+t*.026;
       box('tread',at(t*.166,.701,u),[.198,.050,.085],0,[u,-t*.315,0]);
       box('rubber',at(t*.265,.643,u-t*.024),[.063,.068,.082],0,[u-t*.024,0,-s*t*.55]);
     }
     box('tread',at(0,.708,a),[.134,.043,.082],0,[a,(j%2?1:-1)*.34,0]);
   }
   for(const [w,r,d,m] of [[.285,.346,.016,'alloy'],[.292,.425,.006,'tread'],[.292,.556,.006,'rubber'],[.297,.275,.008,'steel']])
      torus(m,at(w),r,d,'x',40,6);
   cyl('alloy',at(.334),.144,.021,'x',32);
   cyl('steel',at(.35),.123,.022,'x',24);
   for(let j=0;j<10;j++){
     const a=pi*j/5;
     bolt('alloy',at(.344,.175,a),.022,'x',.03);
     cyl('gasket',at(.298,.245,a+.15),.023,.008,'x',12);
   }
   // Shoulder lettering and the recessed valve between hub fasteners.
   for(let j=0;j<20;j++){
     let a=j*pi/10;
     box('ink',at(.292,.49,a),[.007,.048,.013],0,[a,0,0]);
     if(j%5===0)box('tread',at(.294,.512,a+.04),[.007,.018,.026],0,[a+.04,0,0]);
   }
   bar('gasket',at(.282,.307,.053),at(.349,.298,.05),.012);
   if(spare)cyl('ink',at(.373),.055,.03,'x');
 }
 // In inspection mode, the shell is replaced by a section, retaining the
 // metal cut edge, footwells, wiring bulkhead, controls and bed beneath it.
 function cockpit(){
   box('steel',[0,-3.42,1.656],[2.841,2.26,.108],.019);
   box('paint',[0,-4.485,2.026],[2.84,.13,.652],.021);
   box('trim',[0,-4.43,2.355],[2.84,.239,.038],.017);
   box('paint',[0,-2.337,1.974],[2.841,.094,.544],.013);
   box('trim',[0,-2.337,2.252],[2.841,.108,.023],.007);
   box('ink',[0,-4.223,2.006],[2.643,.421,.543],.044);
   box('trim',[0,-4.21,2.254],[2.749,.49,.133],.047);
   box('seat',[0,-4.308,2.318],[2.596,.206,.038],.013);
   for(let j=0;j<26;j++)box('ink',[-1.213+j*.097,-4.296,2.34],[.043,.114,.008],.002);
   for(const s of S){
     const x=s*.808;
     box('paint',[s*1.371,-3.404,1.786],[.102,2.042,.195],.014);
     box('trim',[s*1.371,-3.404,1.891],[.111,2.042,.029],.007);
     box('rubber',[x,-3.58,1.724],[.781,1.116,.034],.008);
     for(let j=0;j<11;j++)box('ink',[x-.322+j*.064,-3.78,1.744],[.021,.39,.008]);
     // Suspension plinth, upholstery, head restraint, harness and buckle
     box('ink',[x,-2.964,1.863],[.482,.55,.291],.034);
     for(let j=0;j<4;j++)box('steel',[x,-2.964,1.779+j*.058],[.516,.574,.029],.012);
     box('seat',[x,-3.015,2.071],[.658,.696,.154],.057);
     box('trim',[x,-3.054,2.138],[.474,.554,.061],.029);
     box('seat',[x,-2.716,2.428],[.655,.181,.761],.077,[-.11,0,0]);
     box('trim',[x,-2.814,2.473],[.462,.1,.592],.044,[-.11,0,0]);
     for(const a of S){
       box('seat',[x+a*.262,-2.871,2.472],[.116,.223,.604],.054,[-.11,0,0]);
       bar('alloy',[x+a*.116,-2.678,2.791],[x+a*.116,-2.663,2.921],.018);
       box('seat',[x+a*.288,-3.046,2.141],[.111,.56,.117],.049);
       box('rubber',[x+a*.131,-2.888,2.477],[.05,.022,.538],.007,[-.11,0,0]);
     }
     box('seat',[x,-2.662,2.924],[.396,.178,.211],.062,[-.1,0,0]);
     box('ink',[x-s*.352,-2.996,2.105],[.052,.098,.202],.018);
     box('danger',[x-s*.352,-2.996,2.212],[.045,.082,.025],.006);
     bar('ink',[x+s*.345,-2.842,2.139],[x+s*.345,-2.842,2.337],.036);
     box('ink',[x+s*.345,-3.041,2.347],[.091,.414,.068],.022);
     for(let j=0;j<4;j++)box('steel',[x,-2.854+j*.014,2.288+j*.119],[.199,.035,.017],.004,[-.11,0,0]);
     box('ink',[s*.713,-2.402,2.026],[.809,.078,.312],.024);
     // Dashboard wings and vents
     box('gasket',[s*1.205,-3.957,2.185],[.193,.044,.156],.016);
     for(let j=0;j<4;j++)mark('alloy',s*1.205,-3.926,2.136+j*.033,.159,.012);
     rail('alloy',[[s*1.295,-3.739,1.846],[s*1.216,-3.739,1.939],[s*1.215,-3.359,1.939],[s*1.323,-3.359,1.84]],.021);
   }
   // Steering column and gauge cluster
   box('gasket',[-.808,-3.987,2.297],[.61,.251,.304],.044);
   for(const x of [-.97,-.808,-.646]){
     cyl('alloy',[x,-3.857,2.312],.078,.031,'y');
     cyl('ink',[x,-3.837,2.312],.067,.016,'y');
     for(let i=0;i<8;i++){
       let a=-.69+i*.632;
       mark('light',x+.054*Math.cos(a),-3.825,2.312+.054*Math.sin(a),.008,.007,.009);
     }
     bar('danger',[x,-3.818,2.312],[x+.038,-3.818,2.337],.006,6);
   }
   bar('ink',[-.808,-4.096,2.048],[-.808,-3.607,2.375],.069);
   torus('gasket',[-.808,-3.605,2.375],.216,.026,'y',32,10);
   for(const a of [0,pi,1.5*pi])bar('seat',[-.808,-3.603,2.375],[-.808+.216*Math.cos(a),-3.603,2.375+.216*Math.sin(a)],.025);
   cyl('steel',[-.808,-3.585,2.375],.081,.059,'y');
   cyl('ink',[-.808,-3.549,2.375],.037,.018,'y');
   for(let j=0;j<3;j++)box('rubber',[-.977+j*.162,-3.875,1.815],[.094,.157,.025],.007,[-.28,0,0]);
   // Radio stack, navigator screen, selectors and gear lever
   box('trim',[0,-3.493,1.936],[.622,1.138,.444],.044);
   box('ink',[0,-3.944,2.268],[.828,.231,.401],.03);
   mark('screen',-.11,-3.826,2.292,.404,.22);
   for(let j=0;j<4;j++)mark('glass',-.156,-3.82,2.354-j*.041,.242-j*.034,.013);
   for(let j=0;j<3;j++)for(let k=0;k<4;k++)box(j===2&&k===1?'danger':'seat',[.152+.06*k,-3.807,2.218+j*.069],[.041,.051,.041],.007);
   box('gasket',[0,-3.541,2.16],[.502,.507,.064],.023);
   for(let j=0;j<5;j++){
     cyl(j===4?'danger':'alloy',[-.168+j*.082,-3.698,2.21],.029,.038);
     box(j===0?'amber':'ink',[-.168+j*.082,-3.604,2.212],[.043,.098,.027],.007);
   }
   bar('alloy',[-.131,-3.383,2.18],[-.164,-3.296,2.462],.023);
   cyl('ink',[-.162,-3.298,2.464],.049,.055);
   box('gasket',[.808,-3.949,2.193],[.558,.099,.272],.021);
   mark('screen',.808,-3.894,2.193,.467,.206,.016);
   for(let j=0;j<5;j++)mark('glass',.734,-3.883,2.254-j*.031,.223-j*.02,.01);
   // Sleeper module behind the flexible bellows
   box('ink',[0,-2.146,1.902],[2.168,.288,.605],.012);
   box('steel',[0,-1.276,1.66],[2.841,1.456,.121],.013);
   for(const s of S){
     box('paint',[s*1.367,-1.276,1.831],[.107,1.451,.252],.014);
     box('trim',[s*1.366,-1.276,1.959],[.109,1.446,.028],.007);
     box('paint',[0,-1.276+s*.681,1.99],[2.691,.095,.571],.015);
     box('trim',[0,-1.276+s*.681,2.281],[2.721,.107,.029],.009);
   }
   box('ink',[-.205,-1.025,1.858],[2.131,.721,.274],.026);
   for(let k=0;k<3;k++){
     box('seat',[-.895+.68*k,-1.395,1.851],[.626,.043,.202],.016);
     box('alloy',[-.895+.68*k,-1.419,1.891],[.149,.021,.027],.009);
   }
   box('light',[-.205,-1.025,2.061],[2.067,.716,.134],.049);
   box('olive',[-.489,-1.025,2.124],[1.499,.732,.069],.032);
   box('light',[.612,-1.024,2.19],[.371,.556,.142],.061,[0,0,.099]);
   for(const x of [-1.045,-.986,.114,.172])box('mark',[x,-1.027,2.16],[.034,.689,.008]);
   box('steel',[1.089,-1.236,2.146],[.437,1.038,.851],.044);
   for(let j=0;j<3;j++){
     box('trim',[1.09,-1.756,1.876+.263*j],[.365,.037,.224],.014);
     box('alloy',[1.09,-1.785,1.932+.263*j],[.143,.031,.024],.008);
   }
   box('light',[1.09,-1.253,2.583],[.349,.386,.034],.009,[0,0,.067]);
   box('danger',[-.919,-1.867,2.315],[.404,.103,.313],.031);
   mark('light',-.919,-1.81,2.315,.166,.049);
   mark('light',-.919,-1.81,2.315,.049,.166);
 }
 function cargo(){
   // Strapped hard cases and service kit exposed below the removable tarpaulin.
   for(let j=0;j<17;j++)box('ink',[-1.305+j*.163,2.926,2.033],[.029,3.664,.011]);
   for(const s of S){
     const x=s*.997;
     for(let j=0;j<3;j++){
       const y=1.749+j*1.159;
       box('ink',[x,y,2.177],[.656,.976,.293],.045);
       box(j===1?'steel':'olive',[x,y,2.347],[.674,.991,.094],.036);
       for(const t of S){
         box('trim',[x,y+t*.295,2.403],[.68,.072,.022],.008);
         box('trim',[x-.317*s,y+t*.295,2.212],[.046,.072,.38],.009);
         box('alloy',[x-.348*s,y+t*.295,2.319],[.022,.109,.119],.007);
       }
       box('ink',[x,y,2.402],[.257,.141,.029],.009);
       box('alloy',[x,y,2.431],[.181,.037,.029],.009);
     }
   }
   box('ink',[0,3.464,2.051],[1.046,1.789,.04],.011);
   for(let j=0;j<3;j++){
     const x=-.319+j*.318;
     cyl('steel',[x,3.464,2.195],.136,1.819,'y',20);
     cyl('trim',[x,4.391,2.195],.123,.042,'y',20);
     cyl('alloy',[x,4.416,2.195],.054,.031,'y',20);
     cyl('ink',[x,4.435,2.195],.038,.017,'y',20);
   }
   for(const y of [2.713,4.196]){
     box('danger',[0,y,2.334],[.766,.077,.034],.01);
     for(const s of S){
       box('danger',[s*.449,y,2.188],[.321,.077,.027],.006,[0,s*1.118,0]);
       box('steel',[s*.511,y,2.06],[.084,.111,.059],.012);
     }
   }
 }

 // Backbone and twin chassis rails
 box('ink',[0,.015,1.274],[1.68,9.43,.44],.052);
 for(const y of axles){
   cyl('steel',[0,y,tireZ],.145,2.1,'x');
   if(!low)cyl('ink',[0,y,tireZ],.255,.57,'x');
   for(const s of S){
     wheel(s,1.191,y,tireZ);
     if(!low){
       box('ink',[s*.725,y,.96],[.176,1.31,.102],.02);
       bar('steel',[s*.715,y,.77],[s*.715,y-.265,1.23],.078);
       bar('steel',[s*.715,y,.77],[s*.715,y+.265,1.23],.078);
     }
   }
 }
 for(const s of S){
   box('steel',[s*.678,.036,1.067],[.161,9.36,.196],.023);
   for(const [y,len] of [[-2.0675,3.19],[2.6525,3.19]]){
     box('ink',[s*1.138,y,1.548],[.78,len,.104],.015);
     box('steel',[s*1.52,y,1.575],[.04,len,.062],.008);
     for(const a of S){
       const end=y+a*len*.5;
       box('ink',[s*1.15,end+a*.093,1.37],[.74,.34,.075],.008,[-a*.955,0,0]);
       box('rubber',[s*1.19,end+a*.186,.852],[.637,.044,.78],.017);
       if(!low){
         box('steel',[s*1.19,end+a*.215,1.17],[.63,.023,.067],.005);
         for(let j=-2;j<=2;j++)box('ink',[s*1.19+.106*j,end+a*.211,.756],[.018,.012,.516]);
       }
     }
   }
 }
 box('ink',[0,-2.564,1.517],[1.981,4.055,.186],.025);
 // Chamfered cab shell. The glazing follows the same rake on front and side.
 const roof=[[-4.55,1.602],[-4.55,2.352],[-3.964,3.16],[-3.848,3.225],[-2.29,3.225],[-2.29,1.602]];
 const slope=-Math.atan2(.586,.808);
 if(cut)cockpit();
 else{
 panel('paint',-1.42,roof,2.84);
 box('steel',[0,-3.104,3.248],[2.844,1.64,.073],.03);
 box('paint',[0,-3.092,3.322],[2.665,1.356,.12],.051);
 const pane=(m,x,t,w,h,d)=>box(m,[x,-4.257-.81*t,2.756+.587*t],[w,d,h],.016,[slope,0,0]);
 pane('gasket',0,.01,2.74,.923,.057);
 pane('glass',0,.043,2.633,.822,.019);
 pane('ink',0,.058,.033,.85,.015);
 box('steel',[0,-3.968,3.197],[2.905,.215,.085],.027);
 }
 box('grille',[0,-4.568,1.924],[1.811,.075,.458],.033);
 for(let j=0;j<6;j++)mark('steel',0,-4.614,1.749+j*.068,1.761,.024,.035);
 if(!low){
   for(let j=-2;j<=2;j++)mark('ink',j*.344,-4.628,1.932,.027,.41,.018);
   mark('alloy',0,-4.643,1.963,.334,.115,.014);
   mark('ink',0,-4.654,1.963,.292,.068);
   for(let j=0;j<3;j++)mark('light',-.075+.075*j,-4.661,1.963,.045,.028);
   for(const s of S){
     if(!cut){
     const x=.678*s;
     rail('ink',[[x+.4*s,-4.55,2.309],[x+.4*s,-4.595,2.309],[x+.4*s,-4.59,2.429],[x-.2*s,-4.453,2.598]],.018);
     box('ink',[x-.056*s,-4.435,2.618],[1.042,.027,.044],.008,[slope,0,.003*s]);
     }
     for(let j=0;j<4;j++)mark('ink',s*(.17+.162*j),-4.553,2.242,.119,.024);
   }
 }
 // Reflective striped plates inlaid in both bumpers
 function hazard(x,y,z,dir){
   mark('light',x,y,z,.382,.318,.029);
   for(let i=-1;i<=1;i++){
     const u=i*.113;
     box('danger',[x+u,y+.018*dir,z],[.06,.009,.294],0,[0,.36*Math.sign(x),0]);
   }
 }
 for(const a of S){
   const y=a*4.797;
   box('steel',[0,y,1.337],[3.102,.362,.476],.063);
   box('ink',[0,y+a*.119,1.139],[2.945,.162,.148],.023);
   mark('rubber',0,y+a*.184,1.337,1.534,.212,.031);
   if(!low){
     // Bolted highway plate and recessed, stamped fleet code.
     mark('light',0,y+a*.209,1.337,.443,.131);
     for(const t of S)bolt('steel',[t*.201,y+a*.216,1.337],.011,'y');
     const code=[[0,1,5,6],[1,2],[0,1,2,3,4,5],[0,1,2,3,4,5,6]];
     for(let k=0;k<4;k++)for(let j of code[k]){
       let [u,v,h]=[[0,1,1],[1,.5,0],[1,-.5,0],[0,-1,1],[-1,-.5,0],[-1,.5,0],[0,0,1]][j];
       mark('ink',-a*((k-1.5)*.084+u*.026),y+a*.217,1.337+v*.041,h?.061:.013,h?.012:.047);
     }
     for(let i=0;i<24;i++)mark(i%3?'alloy':'ink',rnd()*2.75-1.365,y+a*.184,1.493+.024*rnd(),.015+.044*rnd(),.004,.008);
   }
   for(const s of S){
     const x=1.169*s;
     mark('gasket',x,y+a*.187,1.359,.579,.292,.034);
     for(let j=0;j<2;j++){
       const xx=x+s*(j*.16-.119);
       cyl('alloy',[xx,y+a*.207,1.362],.083,.037,'y');
       cyl(a<0?'lamp':'red',[xx,y+a*.231,1.362],.069,.023,'y');
     }
     mark('amber',x+s*.21,y+a*.217,1.362,.096,.14,.026);
     hazard(x,a<0?-4.56:4.871,a<0?1.967:1.829,a);
     if(!low){
       box('ink',[x-s*.559,y+a*.21,1.172],[.134,.144,.171],.016);
       torus('danger',[x-s*.559,y+a*.278,1.094],.07,.02,'y',18,7);
       for(let j=-2;j<=2;j++)mark('ink',x+j*.106,y+a*.251,1.359,.012,.242,.017);
       for(const t of S){
         mark('steel',x,y+a*.236,1.36+t*.121,.53,.019,.053);
         for(const u of S)bolt('alloy',[x+u*.232,y+a*.266,1.36+t*.121],.013,'y');
       }
     }
   }
 }
 box('ink',[0,-4.155,1.366],[2.542,1.051,.484],.041);
 for(const s of S){
   if(!cut){
   skin('gasket',s,1.42,[[-4.448,1.66],[-4.448,2.347],[-3.892,3.134],[-2.75,3.134],[-2.75,1.66]],.016);
   skin('paint',s,1.436,[[-4.422,1.686],[-4.422,2.347],[-3.875,3.106],[-2.781,3.106],[-2.781,1.686]],.024);
   skin('ink',s,1.46,[[-4.35,2.327],[-3.845,3.05],[-2.881,3.05],[-2.881,2.327]],.024);
   skin('glass',s,1.484,[[-4.236,2.385],[-3.805,2.995],[-2.939,2.995],[-2.939,2.385]],.01);
   skin('ivory',s,1.461,[[-4.418,1.686],[-4.418,1.999],[-3.789,1.686]]);
   box('ink',[1.484*s,-2.996,2.172],[.061,.193,.07],.019);
   }
   box('ink',[s*1.35,-4.221,1.426],[.172,.727,.347],.029);
   box('steel',[s*1.455,-4.22,1.57],[.24,.806,.078],.014);
   for(let i=0;i<2;i++)box('alloy',[s*1.45,-4.22,1.083+i*.237],[.226,.712,.06],.014);
   for(const y of [-4.538,-3.91])box('steel',[s*1.422,y,1.252],[.083,.052,.418]);
   if(cut)continue;
   // Rear-view mirror and three-point support
   rail('ink',[[s*1.41,-4.065,3.146],[s*1.662,-4.294,3.122],[s*1.688,-4.376,2.356],[s*1.43,-4.381,2.272]],.025);
   box('ink',[s*1.691,-4.359,2.769],[.227,.144,.415],.045);
   box('alloy',[s*1.691,-4.278,2.769],[.193,.022,.351],.01);
   box('ink',[s*1.692,-4.38,2.482],[.19,.137,.137],.014);
   if(!low){
     box('steel',[s*1.494,-3.7,2.705],[.026,.03,.624]);
     box('gasket',[s*1.461,-3.607,2.034],[.009,.579,.241],.004);
     box('paint',[s*1.467,-3.607,2.034],[.01,.555,.218],.004);
     box('ink',[s*1.475,-3.83,2.031],[.012,.045,.147]);
     box('ivory',[s*1.475,-3.756,2.031],[.012,.053,.147]);
     for(let j=0;j<4;j++)box(j===0?'trim':'steel',[s*1.475,-3.535,2.089-j*.038],[.011,j===3?.16:.285,.015]);
     box('gasket',[s*1.473,-4.285,1.81],[.054,.151,.079],.022);
     box('amber',[s*1.504,-4.285,1.81],[.02,.108,.053],.009);
     for(const a of S){
       const y=a===1?-2.996:-4.24;
       box('alloy',[s*1.468,y,1.737],[.024,.25,.036],.008);
       for(const t of S)punct(s*1.483,y+t*.092,1.737,.01);
     }
     box('steel',[s*1.219,-2.61,3.398],[.135,.098,.064],.011);
     cyl('ink',[s*1.168,-2.612,3.457],.033,.099);
     for(let j=0;j<4;j++)cyl('steel',[s*1.168,-2.612,3.53+j*.025],.022,.017);
     cyl('steel',[s*1.168,-2.612,4.021],.019,.034);
     cyl('ink',[s*1.189,-3.449,3.602],.073,.017);
     for(let j=0;j<3;j++)torus('stripe',[s*1.189,-3.449,3.483+j*.033],.081,.006,'z',20,5);
   }
   for(let j=0;j<3;j++)mark('lamp',s*(.37+j*.394),-4.083,3.197,.168,.044,.017);
   cyl('ink',[s*1.189,-3.449,3.416],.105,.075);
   cyl('amber',[s*1.189,-3.449,3.524],.082,.141);
   bar('ink',[s*1.168,-2.612,3.38],[s*1.168,-2.612,4.021],.012);
   if(low)continue;
   for(let j=0;j<2;j++){
     const z=1.92+j*.236;
     box('steel',[1.48*s,-4.43,z],[.035,.119,.049],.007);
     punct(s*1.507,-4.439,z,.013);
     for(let k=0;k<8;k++)box('ink',[1.485*s,-4.50+.081*k,1.117+j*.237],[.119,.022,.008]);
   }
   for(const y of [-2.7,-2.381])rail('steel',[[s*1.42,y,1.704],[s*1.527,y,1.78],[s*1.527,y,3.298],[s*1.331,y,3.428],[s*1.164,y,3.381]],.02);
   for(let i=0;i<6;i++)bar('alloy',[s*1.527,-2.7,1.851+i*.261],[s*1.527,-2.381,1.851+i*.261],.015);
   for(let i=0;i<7;i++)punct(s*1.465,-4.287+i*.23,1.71,.011);
 }
 if(!cut){
 box('trim',[0,-3.154,3.394],[1.92,1.126,.07],.021);
 for(let i=0;i<6;i++)box('steel',[0,-3.632+i*.182,3.451],[1.963,.073,.052],.017);

 // Insulated equipment compartment and heat shields
 box('paint',[0,-1.276,2.52],[2.841,1.456,1.842],.099);
 box('light',[0,-1.29,3.456],[2.546,1.296,.086],.04);
 box('trim',[0,-1.344,3.521],[1.54,.833,.058],.018);
 for(let i=0;i<8;i++)box('steel',[0,-1.687+i*.096,3.566],[1.422,.046,.039],.011);
 cyl('paint',[.923,-1.325,3.542],.171,.116);
 box('ink',[0,-2.14,2.348],[2.092,.302,1.503],.061);
 }
 for(const s of S){
   const X=s*1.424;
   cyl('steel',[s*1.25,-2.145,2.617],.105,2.041);
   cyl('alloy',[s*1.25,-2.145,2.465],.137,1.332);
   cyl('ink',[s*1.25,-2.145,3.637],.091,.011);
   for(let i=0;i<3;i++)cyl('ink',[s*1.25,-2.145,1.864+.588*i],.141,.053);
   if(cut)continue;
   box('gasket',[X,-1.274,2.531],[.031,1.228,1.563],.015);
   box('paint',[s*1.448,-1.274,2.531],[.034,1.181,1.509],.015);
   skin('ivory',s,1.466,[[-1.85,1.782],[-1.533,1.782],[-.685,2.763],[-.685,3.13]]);
   skin('danger',s,1.466,[[-1.44,1.782],[-1.385,1.782],[-.685,2.59],[-.685,2.656]]);
   box('ink',[s*1.479,-1.372,2.86],[.055,.861,.504],.026);
   box('glass',[s*1.51,-1.372,2.86],[.021,.76,.412],.01);
   box('steel',[s*1.484,-1.74,2.355],[.049,.101,.063],.01);
   if(low)continue;
   for(let i=0;i<8;i++)box('ink',[s*1.385,-2.145,2.007+i*.122],[.016,.082,.046]);
   for(const z of [1.961,2.41,3.091]){
     box('steel',[s*1.481,-.688,z],[.034,.128,.088],.011);
     punct(s*1.502,-.711,z,.012);
   }
   for(let i=0;i<4;i++)box('steel',[s*1.47,-.939,1.885+.063*i],[.021,.317,.029]);
   rail('ink',[[s*1.478,-1.814,2.172],[s*1.523,-1.814,2.172],[s*1.523,-1.814,1.893],[s*1.478,-1.814,1.893]],.014);
   for(const y of [-.851,-1.686])for(let i=0;i<2;i++)
     punct(s*1.467,y,1.828+i*1.412,.012);
 }
 // Midship equipment deck. Spare and control pedestal flank the slewing ring.
 box('steel',[0,.246,1.55],[2.954,1.594,.159],.038);
 box('trim',[.763,.239,1.994],[.283,.724,.791],.023);
 cyl('steel',[.86,.239,2.386],.114,.69,'x');
 wheel(1,1.172,.239,2.386,true);
 box('trim',[-1.149,.209,2.015],[.657,1.169,.833],.047);
 box('steel',[-1.486,.212,2.011],[.045,1.076,.742],.021);
 box('ink',[-1.517,.199,2.174],[.046,.939,.276],.015);
 if(!low){
   box('screen',[-1.544,-.084,2.177],[.018,.284,.162]);
   for(let i=0;i<5;i++){
     const y=.188+i*.099;
     cyl('alloy',[-1.571,y,2.139],.018,.094,'x',10);
     cyl(i===0?'danger':'ink',[-1.622,y,2.139],.035,.051,'x',10);
     cyl(i===0?'red':'amber',[-1.544,y,2.25],.015,.009,'x',10);
   }
   for(let i=0;i<6;i++)box('ink',[-1.516,.19,1.759+i*.038],[.021,.637,.015]);
 }
 // Two pairs of folded stabilisers with ram collars, feet and safety bands
 for(const y of [.293,4.677]){
   box('steel',[0,y,1.126],[2.894,.376,.277],.027);
   for(const s of S){
     const x=s*1.319;
     cyl('steel',[x,y,1.185],.167,.667);
     cyl('alloy',[x,y,.757],.096,.209);
     cyl('ink',[x,y,.626],.224,.117);
     if(!low){
       cyl('ink',[x,y,.887],.179,.09);
       cyl('danger',[x,y,.966],.17,.053);
       for(let j=0;j<7;j++)bolt('alloy',[x+.16*Math.cos(j*.898),y+.16*Math.sin(j*.898),.69],.023);
       rail('ink',[[x-s*.167,y,1.027],[x-s*.241,y,.82],[x-s*.264,y,1.211]],.021);
     }
   }
 }
 // Dropside load bed and gate reinforcements
 box('ink',[0,2.945,1.634],[2.999,3.833,.166],.023);
 box('steel',[0,2.945,1.865],[2.924,3.832,.333],.03);
 if(!cut)box('trim',[0,2.945,2.04],[3.036,3.864,.082],.018);
 else for(const s of S){
   box('trim',[s*1.467,2.945,2.04],[.102,3.864,.082],.018);
   box('trim',[0,2.945+s*1.88,2.04],[2.841,.104,.082],.018);
 }
 for(const s of S){
   for(let j=0;j<6;j++){
     const y=1.058+j*.752;
     box('trim',[s*1.479,y,1.868],[.085,.087,.367],.013);
     if(!low){
       for(const z of [1.757,1.958])punct(s*1.528,y,z,.014);
       box('alloy',[s*1.529,y,1.685],[.042,.149,.106],.011);
       box('ink',[s*1.553,y,1.685],[.023,.074,.037]);
     }
     if(j<5){
       box('alloy',[s*1.505,y+.376,1.662],[.026,.573,.046],.003);
       box('stripe',[s*1.52,y+.376,1.662],[.008,.245,.044]);
       box('ink',[s*1.465,y+.376,1.854],[.018,.543,.172],.009);
       box('steel',[s*1.478,y+.376,1.854],[.021,.513,.142],.009);
     }
   }
 }
 for(const x of [-.822,0,.822])box('trim',[x,4.874,1.869],[.088,.058,.355],.012);
 if(cut)cargo();
 else{
 // Tensioned canvas. Rings across the bed are depressed directly beneath lashings.
 const ends=[1.11,4.77],count=low?10:50;
 const outline=[[-1.431,2.061],[-1.437,2.19],[-1.382,2.369],[-1.294,2.501],[-1.131,2.545],[-.671,2.566],[0,2.578],[.671,2.566],[1.131,2.545],[1.294,2.501],[1.382,2.369],[1.437,2.19],[1.431,2.061]];
 let prev=null,prevNormals=null;
 for(let j=0;j<=count;j++){
   const y=ends[0]+(ends[1]-ends[0])*j/count;
   const tight=j%(count/5)===0;
   const ring=outline.map(([x,z],k)=>{
     let wrinkle=tight?-.017:Math.sin(Math.abs(x)*2.1+j*1.884+z*2.7)*.016+Math.cos(j*2.32+k*3.2)*.012;
     return [x+wrinkle*x*.69,y,z+wrinkle*(z-2.06)*1.97];
   });
   const normals=ring.map(([x,y,z],i)=>{
     const [a,,b]=ring[Math.max(0,i-1)], [u,,v]=ring[Math.min(i+1,ring.length-1)];
     const d=Math.hypot(u-a,v-b),s=tight?0:Math.cos(j*1.86+z)*.072;
     return [(b-v)/d,s,(u-a)/d];
   });
   if(prev){
     for(let k=1;k<ring.length;k++)quad('ivory',[prev[k-1],prev[k],ring[k],ring[k-1]],[prevNormals[k-1],prevNormals[k],normals[k],normals[k-1]]);
   }
   if(!j||j===count)plate('ivory',ring,[0,j?.019:-.019,0]);
   if(tight){
     const path=ring.map(([x,y,z])=>[x*1.024,y,z+(z-2.062)*.061]);
     for(let k=1;k<path.length;k++){
       const [x0,,z0]=path[k-1],[x1,,z1]=path[k];
       box('ink',[(x0+x1)/2,y,(z0+z1)/2],[Math.hypot(x1-x0,z1-z0)+.004,.05,.024],0,[0,Math.atan2(z0-z1,x1-x0),0]);
     }
     for(const s of S){
       bar('ink',[s*1.447,y,2.071],[s*1.52,y,1.993],.019);
       box('alloy',[s*1.48,y,2.111],[.038,.073,.064],.006);
     }
   }
   prev=ring;prevNormals=normals;
 }
 for(const s of S){
   bar('ink',[s*1.244,4.801,2.49],[s*.707,4.88,2.061],.016);
   if(!low){
     for(let j=0;j<10;j++){
       const y=1.11+j*.366;
       for(const k of [0,1])bar('gasket',[s*1.473,y+.366*k,2.177],[s*1.508,y+.183,1.998],.009);
       punct(s*1.47,y,2.174,.013);
     }
   }
 }

 }
 // Slewing ring, goose-neck supports, lift ram and folded telescopic jib.
 const pivot=.144;
 cyl('ink',[0,.277,1.719],.624,.19,'z',36);
 cyl('alloy',[0,.277,1.843],.571,.066,'z',36);
 cyl('steel',[0,.277,1.964],.518,.198,'z',36);
 if(!low)for(let j=0;j<20;j++){
   const a=j*pi/10;
   bolt('alloy',[.588*Math.cos(a),.277+.588*Math.sin(a),1.828],.025);
 }
 box('ink',[0,.044,2.447],[.537,.46,.802],.061);
 const bracket=[[-.264,1.991],[-.353,2.481],[-.233,3.376],[-.109,3.59],[.306,3.59],[.451,3.382],[.374,2.604],[.643,2.26],[.643,1.991]];
 for(const s of S){
   skin('steel',s,.311,bracket,.105);
   skin('trim',s,.416,[[-.156,2.37],[-.089,3.134],[.177,3.135],[.207,2.371]],.016);
   cyl('alloy',[s*.436,pivot,3.407],.152,.053,'x',28);
   cyl('ink',[s*.477,pivot,3.407],.094,.036,'x',24);
   cyl('alloy',[s*.434,.516,2.252],.082,.041,'x');
   if(!low){
     for(let j=0;j<6;j++)punct(s*.465,pivot+.119*Math.cos(j*pi/3),3.407+.119*Math.sin(j*pi/3),.015);
     for(const a of [-.04,.04])rail('gasket',[[s*.437,.301+a,2.041],[s*.462,.358+a,2.502],[s*.46,.233+a,2.943],[s*.447,.308+a,3.232],[s*.414,.584+a,3.438],[s*.311,.836+a,3.468]],.024);
     bar('ink',[s*.251,.536,2.293],[s*.251,1.354,3.212],.045);
   }
 }
 cyl('steel',[0,.516,2.252],.118,.676,'x');
 bar('trim',[0,.516,2.252],[0,1.081,2.866],.136,20);
 bar('bright',[0,1.083,2.866],[0,1.421,3.234],.078,20);
 bar('steel',[0,1.048,2.83],[0,1.122,2.908],.155,20);
 cyl('ink',[0,1.421,3.234],.111,.625,'x');
 box('steel',[0,1.197,3.454],[.606,2.717,.391],.046);
 box('trim',[0,2.735,3.454],[.517,.526,.3],.019);
 box('alloy',[0,3.032,3.454],[.45,.253,.251],.016);
 box('ink',[0,2.525,3.454],[.657,.129,.445],.02);
 box('steel',[0,2.964,3.454],[.572,.083,.349],.014);
 for(const s of S){
   box('alloy',[s*.289,1.431,3.656],[.035,2.069,.023],.007);
   box('trim',[s*.302,1.423,3.277],[.047,2.032,.042],.006);
   skin('steel',s,.187,[[3.095,3.549],[3.32,3.63],[3.474,3.521],[3.474,3.255],[3.38,3.174],[3.199,3.183],[3.094,3.296]],.072);
   cyl('ink',[s*.277,3.313,3.388],.111,.055,'x');
   cyl('alloy',[s*.307,3.313,3.388],.058,.031,'x');
   // Contrasting registration stencilled on the housing.
   if(!low){
     const stencil=[[0,3,6,4,5],[],[0,1,2,3,4,5],[6],[0,5,6,2,3]];
     const segments=[[0,1,1],[1,.5,0],[1,-.5,0],[0,-1,1],[-1,-.5,0],[-1,.5,0],[0,0,1]];
     for(let k=0;k<stencil.length;k++)for(const j of stencil[k]){
       let [u,v,h]=segments[j];
       box('light',[s*.305,1.625+s*((k-2)*.176+u*.056),3.47+v*.097],[.006,h?.122:.023,h?.027:.097]);
     }
     for(const t of S)box('light',[s*.305,1.625-s*.176+t*.03,3.47],[.006,.023,.222],0,[-t*.3,0,0]);
     box('stripe',[s*.309,.958,3.471],[.011,.262,.111]);
     for(let j=0;j<3;j++)box('ink',[s*.318,.88+j*.08,3.471],[.011,.024,.119],0,[-.51,0,0]);
     for(let j=0;j<16;j++)box(j%3?'alloy':'ink',[s*.305,.479+1.903*rnd(),3.609+.013*rnd()],[.008,.01+.053*rnd(),.006]);
     for(const y of [.557,1.289,2.383]){
       punct(s*.318,y,3.312,.013);
       punct(s*.318,y,3.573,.013);
     }
     bar('steel',[s*.134,-.204,3.721],[s*.134,3.336,3.721],.012);
     for(const y of [.049,.844,1.963,2.463])box('trim',[s*.134,y,3.691],[.06,.062,.105],.008);
   }
 }
 cyl('ink',[0,-.196,3.554],.184,.483,'x');
 cyl('steel',[0,3.312,3.443],.279,.339,'x',32);
 cyl('trim',[0,3.37,2.985],.12,.292,'x');
 for(const s of S){
   bar('gasket',[s*.101,3.577,3.468],[s*.101,3.471,2.983],.018);
   bar('gasket',[s*.101,3.065,3.382],[s*.101,3.264,2.983],.018);
   skin('stripe',s,.149,[[3.222,3.064],[3.285,3.116],[3.458,3.116],[3.519,3.064],[3.519,2.933],[3.457,2.873],[3.282,2.873],[3.222,2.931]],.031);
   cyl('ink',[s*.189,3.37,2.985],.055,.028,'x');
 }
 cyl('steel',[0,3.37,2.863],.056,.113);
 rail('ink',[[0,3.37,2.832],[0,3.313,2.772],[0,3.329,2.711],[0,3.402,2.69],[0,3.453,2.735],[0,3.443,2.769]],.028);
}

// Short-wheelbase desert rally 4×4. Origin on the floor, forward at -Y.
// Hand-built from the supplied body elevations. All markings are local geometry or paint.
function buildRally(g,low=false){
 const S=[-1,1],pi=Math.PI,{plate,poly,quad}=g;
 const box=(m,p,d,b,r)=>g.box(m,p,d,low?0:b,r);
 const cyl=(m,p,r,h,axis='z',n=24)=>g.cyl(m,p,r,h,axis,low?10:n);
 const bar=(m,a,b,r)=>g.rod(m,a,b,r,low?5:10);
 const rim=(m,p,r,t,k='x')=>g.torus(m,p,r,t,k,low?16:40,low?4:8);
 function wheel(s,y,spare=false){
   const k=spare?'y':'x',z=spare?1.06:.414;
   const at=(u,v=0,w=0)=>spare?[v,y+u,z+w]:[s*(.868+u),y+v,z+w];
   const band=(m,offset,r,h,n=40)=>cyl(m,at(offset),r,h,k,n);
   band('rubber',0,.402,.242);
   for(const t of S)rim('rubber',at(t*.096),.34,.056,k);
   band('grille',.122,.259,.052);band('light',.137,.234,.04);
   band('bright',.154,.108,.023);
   rim('light',at(.158),.232,.013,k);
   band('steel',.166,.066,.037);band('danger',.188,.038,.009);
   if(low)return;
   rim('rubber',at(.147),.318,.006,k);rim('gasket',at(.148),.342,.003,k);
   rim('alloy',at(.149),.257,.005,k);
   for(let j=0;j<16;j++){
     const a=j*pi/8,cp=Math.cos(a),sp=Math.sin(a);
     cyl('steel',at(.158,.178*cp,.178*sp),.031,.005,k,12);
     cyl('grille',at(.161,.178*cp,.178*sp),.025,.004,k,12);
     if(j%2===0)g.bolt('steel',at(.17,.089*cp,.089*sp),.012,k,.018);
   }
   for(let j=0;j<52;j++)for(const t of S){
     const a=(j+t*.18)*pi/26,p=at(t*.072,.392*Math.cos(a),.392*Math.sin(a));
     box('rubber',p,spare?[.034,.126,.037]:[.126,.034,.037],0,spare?[0,-a,.16*t]:[a,0,.16*t]);
   }
 }
 box('gasket',[0,0,.548],[1.35,3.55,.29],.06);
 box('steel',[0,-.17,.348],[1.21,2.52,.11],.024);
 box('alloy',[0,-1.647,.402],[1.13,.77,.057],.019,[-.28,0,0]);
 box('steel',[0,0,.944],[1.55,3.5,.148],.04);
 for(const y of [-1.235,1.204]){
   cyl('steel',[0,y,.404],.089,1.8,'x');
   cyl('gasket',[0,y,.39],.155,.358,'x');
   for(const s of S){
     wheel(s,y);
     bar('steel',[.57*s,y-.416,.394],[.78*s,y,.391],.053);
     bar('danger',[.59*s,y,.62],[.74*s,y,.315],.039);
   }
 }
 wheel(1,1.921,true);
 box('paint',[0,-.018,1.09],[1.805,3.64,.302],.062);
 box('paint',[0,-.004,.757],[1.799,1.431,.448],.032);
 // The bonnet and the cab belt line meet on the same station.
 box('paint',[0,-1.245,1.226],[1.738,1.112,.105],.043,[.055,0,0]);
 box('paint',[0,-.047,1.251],[1.785,1.545,.108],.038);
 plate('paint',[[-.819,-.792,1.249],[-.819,-.28,1.974],[-.819,1.695,1.974],[-.819,1.767,1.186]],[1.638,0,0]);
 box('paint',[0,.718,1.956],[1.694,2.058,.096],.046);
 box('danger',[0,.693,1.984],[.802,1.856,.046],.02);
 box('trim',[0,.337,2.041],[.549,.374,.078],.032);
 box('grille',[0,.144,2.041],[.431,.02,.039],.007);
 // The windscreen gasket sits on the raked front pillars.
 const slope=-Math.atan2(.512,.725);
 function pane(m,d,x,w,o,ht,th){
   box(m,[x,-.536+Math.sin(-slope)*d-Math.cos(slope)*o,1.611+Math.cos(slope)*d+Math.sin(-slope)*o],[w,th,ht],.016,[slope,0,0]);
 }
 pane('gasket',.009,0,1.555,.014,.825,.032);
 pane('glass',.009,0,1.497,.034,.775,.014);
 pane('danger',.334,0,1.487,.046,.09,.009);
 for(const s of S){
   const wall=(mat,profile,x,d=.006)=>plate(mat,profile.map(([y,z])=>[s*x,y,z]),[s*d,0,0]);
   // Continuous raised arch lips clear the tyres at the crown and each shoulder.
   for(const y of [-1.235,1.204]){
     const arc=[[-.573,.553],[-.519,.796],[-.338,.978],[-.185,1.027],[.188,1.027],[.39,.947],[.526,.772],[.576,.553]];
     const inside=arc.map(([v,w])=>[v*.844,(w-.553)*.806+.553]);
     for(let i=1;i<arc.length;i++){
       const strip=[arc[i-1],arc[i],inside[i],inside[i-1]].map(([v,w])=>[v+y,w]);
       wall('trim',strip,.656,.363);
       wall('paint',strip,.982,.046);
       bar('ink',[s*1.024,y+inside[i-1][0],inside[i-1][1]],[s*1.024,y+inside[i][0],inside[i][1]],.016);
       if(!low)g.bolt('alloy',[s*1.032,y+arc[i-1][0]*.936,arc[i-1][1]-.039],.01,'x',.011);
     }
     box('danger',[.879*s,y+.51,.335],[.302,.023,.451],.007,[-.102,0,0]);
     box('ink',[.879*s,y+.503,.516],[.303,.032,.069],.009);
   }
   box('ink',[.896*s,-.013,.522],[.144,1.316,.099],.023);
   box('bright',[.913*s,-.013,.54],[.135,1.225,.028],.011);
   wall('gasket',[[-.734,1.264],[-.247,1.933],[.492,1.933],[.492,1.264]],.822,.014);
   wall('glass',[[-.653,1.3],[-.226,1.888],[.445,1.888],[.445,1.3]],.838);
   wall('gasket',[[.548,1.263],[.548,1.933],[1.626,1.933],[1.672,1.263]],.822,.014);
   wall('glass',[[.59,1.301],[.59,1.888],[1.592,1.888],[1.628,1.301]],.838);
   wall('danger',[[.477,1.256],[.477,1.959],[.561,1.959],[.903,1.256]],.847);
   wall('danger',[[.975,1.254],[.628,1.96],[.676,1.96],[1.034,1.254]],.848);
   wall('danger',[[.557,1.236],[.882,1.236],[.222,.576],[-.094,.576]],.909);
   wall('danger',[[1.302,1.236],[1.73,1.236],[1.712,1.059],[1.107,1.059]],.907);
   wall('danger',[[-1.728,1.153],[-.763,1.223],[-.71,1.109],[-1.738,1.071]],.906);
   box('ink',[s*.906,.51,.897],[.014,.011,.694]);
   box('ink',[s*.906,-.665,.897],[.013,.012,.694]);
   box('gasket',[s*.927,.34,1.143],[.033,.152,.051],.012);
   box('bright',[s*.946,.34,1.15],[.018,.132,.02],.006);
   box('danger',[s*.9,1.747,1.107],[.043,.08,.23],.011);
   bar('gasket',[s*.833,-.504,1.364],[s*1.033,-.583,1.431],.029);
   box('ink',[s*1.052,-.593,1.484],[.215,.103,.155],.025);
   box('alloy',[s*1.052,-.538,1.484],[.17,.011,.116],.005);
   bar('ink',[s*.828,-.284,2.008],[s*.828,1.71,2.008],.014);
   box('danger',[s*.698,-1.273,1.284],[.182,1.013,.009],0,[.055,0,0]);
   bar('ink',[s*.389,-.798,1.333],[s*.389-.09,-.763,1.44],.011);
   bar('gasket',[s*.393-.332,-.801,1.39],[s*.393+.161,-.724,1.493],.013);
   if(!low){
     bar('ink',[s*.798,-.649,1.302],[s*.801,-.58,2.306],.005);
     box('sideMark',[s*.925,-.176,.896],[.003,.854,.609]);
     box('quarterMark',[s*.853,1.272,1.61],[.003,.634,.365]);
     box('tailMark',[s*.926,1.365,1.14],[.003,.504,.151]);
   }
 }
 box('gasket',[0,1.747,1.602],[1.493,.03,.644],.015,[-.093,0,0]);
 box('glass',[0,1.764,1.602],[1.423,.014,.572],.006,[-.093,0,0]);
 box('trim',[0,1.805,.558],[1.982,.219,.189],.029);
 box('gasket',[0,-1.851,.969],[1.769,.105,.431],.047);
 for(let i=0;i<6;i++)box('steel',[0,-1.92,.814+i*.054],[1.046,.029,.019],.008);
 for(let i=-1;i<=1;i++)box('ink',[i*.481,-1.911,.95],[.022,.022,.338]);
 box('danger',[0,-1.949,.97],[.103,.031,.103],.01,[0,pi/4,0]);
 box('steel',[0,-1.896,.632],[1.985,.266,.244],.053);
 box('ink',[0,-2.015,.643],[.885,.074,.21],.029);
 box('light',[0,-2.06,.644],[.476,.023,.116],.011);
 for(let i=0;i<7;i++)box('ink',[(i-3)*.058,-2.072,.644],[i===1?.013:.031,.005,.072]);
 for(const s of S){
   box('ink',[s*.692,-1.908,.97],[.353,.052,.341],.025);
   for(const [x,y,z,rad] of [[.675,-1.943,.97,.123],[.465,-2.053,.785,.118],[.821,-2.031,.642,.071]]){
     cyl('gasket',[x*s,y,z],rad*1.17,.115,'y');
     cyl('bright',[x*s,y-.06,z],rad,.028,'y');
     cyl(x===.821?'amber':'lamp',[x*s,y-.074,z],rad*.83,.018,'y');
     if(!low)rim('alloy',[x*s,y-.084,z],rad*.895,.009,'y');
   }
   for(const [z,m] of [[.791,'red'],[.947,'amber'],[1.09,'red']])box(m,[s*.777,1.818,z],[.145,.056,.136],.017);
   rim('danger',[s*.47,-1.964,.475],.056,.014,'y');
 }
 if(!low){
   pane('windMark',.33,0,1.201,.053,.085,.003);
   box('hoodMark',[0,-1.284,1.292],[1.052,.796,.004],0,[.055,0,0]);
 }
}

// MT-07 seen across the service hall. Match running gear, cab rake and cargo frame.
function buildPark(g){
 const {box,plate,cyl,rod}=g;
 box('gasket',[0,0,1.36],[3.32,10.7,.53]);
 box('paint',[0,1.565,3.21],[4.12,7.86,2.77],.18);
 box('steel',[0,.15,1.975],[4.46,10.81,.173]);
 plate('paint',[[-2.08,-5.356,2.08],[-2.08,-5.353,2.81],[-2.08,-4.65,4.603],[-2.08,-2.36,4.603],[-2.08,-2.36,2.08]],[4.16,0,0]);
 box('ivory',[0,1.54,4.236],[4.146,7.76,.49]);
 box('ink',[0,-5.39,2.449],[3.95,.102,.58]);
 box('steel',[0,-5.49,1.742],[4.4,.4,.65]);
 box('ink',[0,1.616,4.664],[3.29,6.32,.196]);
 for(let j=0;j<3;j++)box(j===2?'alloy':'olive',[0,-.383+2*j,5.25],[2.975,1.894,1.067],.17);
 for(const s of [-1,1]){
   const x=s*1.521;
   box('glass',[.963*s,-5.053,3.656],[1.831,.099,1.584],.042,[-.377,0,0]);
   box('glass',[2.083*s,-3.603,3.677],[.055,1.625,1.28]);
   box('lamp',[s*1.392,-5.469,2.442],[.516,.08,.314]);
   box('gasket',[x,.007,.964],[1.081,9.655,1.188]);
   for(const z of [.138,1.658])box('tread',[x,.007,z],[1.097,9.192,.254]);
   for(let j=-4;j<=4;j++){
     cyl('rubber',[x,j*1.064,.72],.466,1.153,'x',12);
     cyl('steel',[2.126*s,j*1.064,.72],.34,.056,'x',12);
   }
   for(let j=0;j<5;j++){
     const y=-1.52+j*1.5;
     box('glass',[s*2.091,y,3.659],[.05,1.137,.84]);
     box('ink',[s*2.091,y,2.498],[.05,1.348,.697]);
     rod('steel',[s*1.511,y,4.72],[s*1.511,y,5.857],.051);
   }
   rod('ink',[x,-1.42,5.65],[x,4.651,5.65],.07);
 }
}
// Baked hemispherical occlusion, four bits per vertex. Distant bays are simpler.
window.PPKFloormodel=(model,low=false,cut=false)=>{
  if(model==='mt07'&&!low)return window.PPKVehicleMesh();
  const batches=makeVehicle(model,low,cut),key=model+(cut?'Cut':'');
  const bytes=!low&&window.PPKVisibility?.[key],packed=bytes?atob(bytes):'';
  let k=0;
  for(const b of batches){
    const c=b.color=new Uint8Array(b.p.length);
    if(!packed){c.fill(low?203:231);continue;}
    for(let i=0;i<c.length;i+=3,k++){
      let v=75+12*((packed.charCodeAt(k>>1)>>(4*(k&1)))&15);
      c[i]=c[i+1]=c[i+2]=v;
    }
  }
  return batches;
};
})();

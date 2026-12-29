(() => {
'use strict';
// Polar eight-wheelers. Proportions and silhouettes from the supplied haguruma_c sheets.
// Geometry in metres, nose at -Y. Inspection leaves have local hinges in the same frame.
function buildArmor(g,variant,low=false,cutaway=false){
  const apc=variant==='apc',cut=!!cutaway,pi=Math.PI,ta=2*pi,S=[-1,1];
  const {sin,cos}=Math;
  const {poly,plate,quad}=g;
  const box=(m,c,d,r=0,a=null)=>g.box(m,c,d,low?0:r,a);
  const cyl=(m,c,r,l,a='z',n=20,end=r)=>g.cyl(m,c,r,l,a,low?Math.min(n,10):n,end);
  const rod=(m,a,b,r,n=10,e=r)=>g.rod(m,a,b,r,low?6:n,e);
  const pipe=(m,p,r)=>g.tube(m,p,r,low?6:9);
  const bolt=(m,c,r,a='z')=>{if(!low)g.bolt(m,c,r,a,1.52*r)};
  const ring=(m,c,r,t,a='z',n=32,b=6)=>{if(!low||cut&&(m==='danger'||m==='rubber'&&a==='y'))g.torus(m,c,r,t,a,low?16:n,low?4:b)};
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
      for(let i=0;i<27;i++) {
        const a=phase+ta*i/27;
        box('rubber',point(0,.65,a),[.398,.109,.063],0,[a-pi*.5,0,.151]);
        box('rubber',point(.232,.568,a),[.058,.075,.137],0,[a-pi*.5,0,0]);
      }
      for(let k=0;k<8;k++)cyl('alloy',point(.309,.242,phase+ta*k/8),.025,.027,'x',5);
      D('steel',.337,.349,.167,20,.158);
      D('ivory',.348,.357,.133,24,.127);
      D('steel',.356,.37,.056,8,.054);
      return;
    }
    const count=34;
    // Cast lugs curve around the shoulder, in two staggered rows.
    for(let i=0;i<count;i++)for(const r of S){
      const angle=phase+ta*(i+(r>0?.5:0))/count;
      const shape=[[.005,-.054],[.086,-.043],[.153,-.074],[.204,-.061],[.221,.011],[.118,.076],[.011,.036]];
      const layer=(u,t,top)=>point(u*r,(top?.686:.622)-Math.max(0,u-.145)*.275,angle+t);
      const pts=[...shape.map(([u,t])=>layer(u,t,0)),...shape.map(([u,t])=>layer(u,t,1))];
      const faces=[[7,8,9,10,11,12,13],[6,5,4,3,2,1,0]];
      for(let k=0;k<7;k++)faces.push([k,(k+1)%7,7+(k+1)%7,k+7]);
      // Axial vector crossed with the angular direction gives an inward normal for +X.
      if(s*r>0)for(let f of faces)f.reverse();
      poly('rubber',pts,faces);
      box('rubber',point(.217*r,.586,angle+.006),[.074,.061,.118],0,[angle-pi*.5,0,r*.174]);
      if(r===1){
        box('rubber',point(.253,.534,angle+.012),[.022,.052,.086],0,[angle-pi*.43,0,0]);
        // Alternate short and long shoulder blocks to break up the sidewall.
        if(i%2===0)box('rubber',point(.259,.575,angle-.034),[.016,.031,.093],0,[angle-pi*.464,0,0]);
      }
    }
    ring('gasket',[x(.261),y,wheelZ],.465,.007,'x',48,4);
    ring('rubber',[x(.259),y,wheelZ],.496,.009,'x',48,4);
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
    // The valve stem, split rim retainers and protective hub cap catch
    // different highlights as the wheel is viewed from the side.
    ring('gasket',[x(.34),y,wheelZ],.18,.007,'x',32,4);
    ring('trim',[x(.35),y,wheelZ],.126,.009,'x',24,5);
    for(let k=0;k<6;k++){
      const a=phase+ta*(k+.41)/6;
      box('trim',point(.284,.332,a),[.023,.074,.034],.004,[a,0,0]);
      bolt('steel',point(.365,.092,a),.014,'x');
    }
    cyl('gasket',point(.309,.271,phase+.376),.018,.081,'x',8);
    cyl('alloy',point(.353,.271,phase+.376),.014,.016,'x',8);
    // Visible suspension tucked behind the rubber.
    D('ink',-.484,-.197,.218,16);
    for(const r of S)rod('steel',[s*.735,y+r*.25,1.05],[s*1.065,y+r*.076,.71],.056);
  }
  for(const s of S)for(let i=0;i<4;i++)g.stock('terrain',()=>wheel(s,axles[i],i));
  box('grille',[0,.18,cut?.741:.793],[1.658,6.178,cut?.562:.638],.073);
  box('steel',[0,.18,.485],[1.44,6.247,.097],.013);
  for(const y of axles)cyl('ink',[0,y,.671],.151,2.172,'x',12);
  for(const s of S){
    box('ink',[s*.898,.301,1.205],[.102,6.741,.516],.021);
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
  const mid=contour(.982,.943,-3.442,3.627,.155,.166);
  const upper=contour(1.397,.952,-3.895,3.788,.174,.196);
  const fenders=contour(1.459,1.505,-3.943,end,.393,.245,.664,.275);
  const belt=contour(shoulder,1.562,nose,end,.403,.296,.684,.314);
  const rim=contour(1.707,1.563,nose+.008,end,.398,.296,.68,.314);
  cap('steel',belly,false);join('trim',belly,mid);join('steel',mid,upper);join('ink',upper,fenders);
  join('ivory',fenders,belt);join('paint',belt,rim);
  // A peaked nose, chamfered windshield pillars and tapered side shell.
  const ramp=contour(1.836,1.502,-2.671,end-.022,.295,.277,.327,.265);
  const canopy=contour(roof,apc?1.193:1.227,apc?-1.963:-.583,end-.217,.193,.237,.212,.253);
  const access=g.access,live=access==='all';
  const atEngine=live||access==='engine',atCab=live||access==='cab',atBay=live||access==='rear';
  const R=roof+.049;
  // Cut an opening in a trapezoid by connecting corresponding edge points.
  // The missing surface is the real aperture. No hidden transparent faces.
  function openFace(outer,inner,normal){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face('paint',[outer[i],outer[j],inner[j],inner[i]]);
      const p=inner[i],q=inner[j];
      const behind=a=>a.map((v,k)=>v+normal[k]);
      face('steel',[p,q,behind(q),behind(p)]);
      rod('gasket',behind(p),behind(q),.011,8);
    }
  }
  function forwardPlate(){
    const a=apc?.708:2.088,P=(x,y)=>[x,y,1.836+(y+2.671)*(roof-1.836)/a];
    const contourAt=y=>1.207-(apc?.207:.173)*(y+2.671)/a;
    if(live&&!apc){
      // A narrow fixed rib separates the driver and periscope openings.
      for(const s of S)for(const fore of [true,false]){
        const u=fore?-2.671:-1.366,v=fore?-1.366:-.583;
        const faceAt=(x,y)=>[P(0,x),P(s*contourAt(x),x),P(s*contourAt(y),y),P(0,y)];
        if(s>0&&fore){face('paint',faceAt(u,v));continue;}
        const y0=fore?-2.51:-1.301,y1=fore?-1.437:-.622;
        openFace(faceAt(u,v),[P(s*.118,y0),P(s*.967,y0),P(s*.967,y1),P(s*.118,y1)],[0,.009,-.038]);
      }
      return;
    }
    const port=(apc||atCab)?[-1]:S;
    const y0=apc?(live?-2.533:-2.589):atCab?-2.53:-1.301;
    const y1=apc?(live?-2.052:-2.018):atCab?-1.437:-.622;
    const x0=apc?(live?.086:.061):.118,x1=apc?.935:.967;
    for(const s of S){
      const shape=[P(0,-2.671),P(s*1.207,-2.671),P(s*contourAt(a-2.671),a-2.671),P(0,a-2.671)];
      if(!port.includes(s)){face('paint',shape);continue;}
      const edge=[P(s*x0,y0),P(s*x1,y0),P(s*x1,y1),P(s*x0,y1)];
      openFace(shape,edge,apc?[0,.047,-.021]:[0,.009,-.038]);
    }
  }
  function deck(lip){
    // Leave the tapered leading and trailing roof bevels untouched.
    const left=lip[6][0],right=lip[1][0],a=lip[1][1],b=lip[2][1];
    cap('paint',[lip[7],lip[0],lip[1],lip[6]]);
    cap('paint',[lip[5],lip[2],lip[3],lip[4]]);
    const rimZ=R-(live?.033:.021);
    const strip=(y0,y1,x0,x1)=>{
      const rect=(l,r,m,n)=>[[l,m,R],[r,m,R],[r,n,R],[l,n,R]];
      if(x0==null)face('paint',rect(left,right,y0,y1));
      else{
        for(const [x,u] of [[left,x0],[x1,right]])face('paint',rect(x,u,y0,y1));
        for(const x of [x0,x1])box('trim',[x,(y0+y1)/2,rimZ],[.033,y1-y0,.053],.006);
      }
    };
    const jamb=(x0,x1,y)=>box('steel',[(x0+x1)/2,y,rimZ],[x1-x0,.043,.054],.007);
    let start=a;
    if(atBay&&apc){
      // The port loading hatch follows the fixed central observation mount.
      strip(a,-1.624);strip(-1.624,-.038,-.991,-.404);
      strip(-.038,1.743,-.991,-.09);
      start=1.743;
      jamb(-.991,-.404,-1.624);jamb(-.404,-.09,-.038);jamb(-.991,-.09,1.743);
      for(const y of [-1.479,-.447,.333,1.45]){
        box('steel',[-1.074,y,R+.082],[.056,.13,.166],.009);
        cyl('alloy',[-1.052,y,R+.168],.027,.239,'y',14);
      }
    }
    if(atEngine){
      strip(start,2.027);strip(2.027,3.257,-1.013,1.013);strip(3.257,b);
      for(const y of [2.027,3.257])jamb(-1.013,1.013,y);
      for(const s of S)for(const d of S){
        const x=s*.581+d*.257;
        box('steel',[x,3.336,R+.032],[.114,.106,.066],.01);
        cyl('alloy',[x,3.299,R+.088],.023,.209,'x',12);
      }
    }else strip(start,b);
  }
  const movingVent=fn=>atEngine?g.hinge([0,3.299,R+.088],'x',-1.719,fn,'engine'):fn();
  const movingBay=(s,fn)=>atBay&&apc&&s<0?g.hinge([-1.052,0,R+.168],'y',-1.789,fn,'rear'):fn();
  const movingCab=(s,fn)=>atCab&&apc&&s<0?g.hinge([-.497,-2.084,2.707],'x',-1.799,fn,'cab'):fn();
  // On the lower hull the periscopes sit on separate short leaves. They
  // lift away from the centreline so both clear the overhead housing.
  function scoutDoors(){
    const P=(x,y,d)=>[x,y,1.836+(y+2.671)*.36/2.088+d];
    for(const s of S){
      for(const fore of [true,false]){
        const a=fore?-2.544:-1.337,b=fore?-1.391:-.599,x=s*.568;
        const hingeX=1.008*s,hingeZ=fore?2.104:2.227;
        const hinge=(y,m)=>cyl(m,[hingeX,y,hingeZ],.023,.163,'y',12);
        const open=fore?atCab&&s===-1:atBay;
        const draw=()=>{
          function skin(m,w,d,z,h){
            plate(m,oct(w,d,.037).map(([u,v])=>P(x+u,(a+b)*.5+v,z)),[0,0,h]);
          }
          skin('trim',.923,b-a,.004,.022);
          skin('paint',.881,b-a-.036,.026,.034);
          skin('ivory',.76,b-a-.104,-.009,.013);
          for(const j of S){
            const y=(a+b)*.5+j*(b-a)*.343;
            rod('steel',P(.951*s,y,.049),[hingeX,y,hingeZ],.019,8);
            for(const k of S)bolt('alloy',P(x+k*.346,y,.062),.014);
            rod('trim',P(x-.241,y,-.014),P(x+.241,y,-.014),.018,8);
          }
          if(fore){
            for(const q of S)box('ivory',P(x+.27*q,-2.325,.073),[.095,.142,.051],.007,[.17,0,0]);
            pipe('steel',[P(x-.158,-1.941,.053),P(x-.158,-1.941,.146),P(x+.158,-1.941,.146),P(x+.158,-1.941,.053)],.017);
          }else{
            box('ivory',[x,-1.083,2.213],[.713,.35,.148],.021);
            box('steel',[x,-1.252,2.229],[.662,.062,.109],.01);
            for(let k=0;k<3;k++)box('glass',[x+(k-1)*.211,-1.289,2.231],[.194,.024,.077],.007);
            box('paint',[x,-1.117,2.309],[.744,.427,.051],.017);
            for(let k=0;k<5;k++)bolt('steel',[x-.305+.152*k,-1.29,2.337],.013);
          }
        };
        for(const q of S){
          const y=(a+b)*.5+q*(b-a)*.343;
          rod('ivory',P(s*(live?1.083:1.055),y,.003),[hingeX,y,hingeZ],live?.017:.028,10);
          hinge(y,'alloy');
        }
        if(open)g.hinge([hingeX,0,hingeZ],'y',s*1.723,draw,fore?'cab':'rear');
        else draw();
      }
    }
  }

  if(!cut||access){
    join('paint',rim,ramp);
    if(atCab||atBay){
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        const outer=[ramp[i],ramp[j],canopy[j],canopy[i]];
        if(i===7&&(atCab||!apc))forwardPlate();
        else if(atBay&&apc&&i===5){
          // The left loading doors share a sill and open independently of
          // the operator's console on the right-hand side of the hull.
          const edge=(y,z,x=0)=>[-1.502+(z-1.836)*.309/.838+x,y,z];
          openFace(outer,[edge(1.562,1.874),edge(-.445,1.874),edge(-.445,2.553),edge(1.562,2.553)],[.036,0,0]);
          const inset=live?.023:0;
          rod('ivory',edge(.56,1.861,inset),edge(.56,2.576,inset),.029,9);
          for(const y of [.004,1.116]){
            for(const q of S){
              const j=y+q*.261;
              rod('steel',edge(j,live?2.668:2.649),[-1.425,j,2.668],.029,10);
              cyl('alloy',[-1.425,j,2.668],.036,.189,'y',14);
            }
          }
        }else if(atBay&&!apc&&(i===1||i===5)){
          const edge=(y,z)=>[(i===1?1:-1)*(1.502-(z-1.836)*.275/.36),y,z];
          const opening=[edge(-.49,1.867),edge(1.528,1.867),edge(1.528,2.116),edge(-.49,2.116)];
          const jamb=live?.017:.007;
          openFace(outer,i===1?opening:[opening[1],opening[0],opening[3],opening[2]],[i===1?-jamb:jamb,0,0]);
        }else face('paint',outer);
      }
    }else join('paint',ramp,canopy);
    const lip=contour(roof+.049,apc?1.142:1.176,apc?-1.917:-.532,end-.262,.182,.197,.224,.254);
    join('ivory',canopy,lip);
    if(atEngine||atBay&&apc)deck(lip);
    else cap('paint',lip);
  }
  if(cut){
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
    const short=access&&!apc;
    function bucket(x,y,a){
      const U=(p,q,z)=>[x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a),z];
      const B=(m,p,q,z,w,d,h,b)=>box(m,U(p,q,z),[w,d,h],b,[0,0,a]);
      B('steel',0,0,1.198,.319,.307,.292,.034);
      B('ink',0,0,1.374,.522,.518,.095,.037);
      B('seat',0,-.038,1.451,.466,.435,.109,.045);
      B('ink',0,.218,short?1.563:1.702,.473,.109,short?.378:.653,.043);
      B('seat',0,.158,short?1.597:1.712,.35,.091,short?.28:.501,.04);
      for(let k=0;k<(short?2:4);k++)B('tread',0,.109,1.558+k*.112,.309,.031,.072,.013);
      for(const s of S){
        B('seat',s*.195,.123,short?1.599:1.698,.077,.139,short?.291:.487,.034);
        B('trim',s*.229,-.023,1.469,.067,.407,.146,.029);
        B('alloy',s*.09,.207,short?1.799:2.035,.033,.046,.128,.01);
        B('gasket',s*.144,.075,short?1.648:1.768,.038,.023,short?.23:.47,.008);
        B('danger',s*.149,-.04,1.519,.043,.039,.043,.005);
      }
      B('seat',0,.19,short?1.853:2.137,.341,.139,.165,.052);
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
      if(!low)for(let k=0;k<3;k++)for(let j=0;j<9;j++)
        B((j===8&&k===1)?'danger':'alloy',w*(j-4)*.091,.108+k*.042,-.407*w+.032,w*.073,.026,.008);
    }
    // Cab, instrument panels, passenger radio and central footwell.
    box('ivory',[0,-3.269,access?1.551:1.597],[1.774,.61,.362],.038);
    box('trim',[0,-2.862,access?1.537:1.652],[1.675,.375,.511],.053);
    box('ink',[0,-2.677,access?1.698:1.766],[1.595,.088,.232],.037);
    for(const s of S){
      bucket(.466*s,-2.035,0);
      box('ivory',[s*1.099,-2.136,access?1.579:1.661],[.433,1.674,.349],.027);
      box('trim',[s*1.092,-2.478,access?1.762:1.847],[.36,.656,.049],.019);
      for(let j=0;j<12;j++)box('steel',[s*1.091,-2.762+.052*j,access?1.791:1.884],[.285,.026,.029],.007);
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
    const wheelHeight=live&&!apc?1.646:1.719;
    rod('steel',[-.463,-2.666,1.559],[-.463,-2.394,wheelHeight],.039);
    ring('rubber',[-.463,-2.394,wheelHeight],.181,.022,'y',24,8);
    for(let i=0;i<3;i++)rod('steel',[-.463,-2.394,wheelHeight],[-.463+.18*cos(i*ta/3),-2.394,wheelHeight+.18*sin(i*ta/3)],.018);
    cyl('ink',[-.463,-2.385,wheelHeight],.053,.042,'y',16);
    terminal(.398,-2.592,access?1.646:1.787,0,.512);
    box('trim',[0,-2.096,1.368],[.211,.987,.681],.051);
    for(let j=0;j<7;j++)box(j===2?'danger':'steel',[0,-2.397+j*.059,1.717],[.116,.038,.032],.01);
    rod('ink',[0,-1.885,1.699],[0,-1.856,1.907],.026);
    box('gasket',[0,-1.871,1.933],[.099,.088,.079],.03);
    for(const s of S){
      box('paint',[s*.87,-1.328,short?1.741:1.829],[.994,.087,short?.542:.718],.026);
      box('paint',[s*.602,-1.328,1.281],[.457,.087,.418],.014);
      box('trim',[s*.865,-1.323,short?2.002:2.177],[1.035,.119,.065],.015);
      box('steel',[s*.355,-1.329,short?1.52:1.615],[.064,.108,short?.938:1.124],.019);
    }
    if(apc){
      for(const s of S){
        box('ivory',[s*1.189,.223,1.675],[.367,2.876,.362],.021);
        box('trim',[s*1.281,.223,1.938],[.097,2.876,.187],.016);
      }
      // The port passenger row is removable. Both operator stations stay.
      g.stock('cargo',()=>{
        for(let i=0;i<4;i++)bucket(-.566,-.866+i*.686,pi/2);
      });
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
        // Remove the auxiliary seat and cases, retaining the terminal and shelf.
        g.stock('cargo',()=>bucket(s*.489,-.741,0));
        terminal(s*.615,-1.199,short?1.772:1.823,0,.481);
        box('paint',[s*1.114,.207,1.679],[.456,2.614,.382],.03);
        g.stock('cargo',()=>{
          for(let k=0;k<7;k++){
            const yy=-.848+k*.351;
            box('olive',[s*1.111,yy,1.951],[.385,.31,.222],.016);
            box('ink',[s*1.111,yy,2.056],[.401,.333,.051],.012);
            box('alloy',[s*1.111,yy,2.089],[.118,.041,.018],.008);
          }
        });
      }
    }
    // Rear power compartment. Twin fans use individually angled vanes.
    box('paint',[0,1.738,1.747],[2.701,.109,.56],.026);
    box('paint',[0,1.738,1.275],[1.68,.109,.45],.014);
    box('trim',[0,2.697,1.439],[1.68,1.759,.759],.059);
    g.stock('power',()=>{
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
    });

  }
  for(const s of S){
    // Rolled wheel arches. Flat metal returns and angled stays occupy only
    // the space above the tyre envelope and its optional snow chains.
    if(!low){
      for(const y of axles){
        const O=(u,t,r)=>[s*u,y+r*cos(t),wheelZ+r*sin(t)];
        const a=.824,b=pi-.824;
        for(let i=0;i<12;i++){
          const j=a+(b-a)*i/12,k=a+(b-a)*(i+1)/12;
          plate('ink',[O(.953,j,.745),O(.953,k,.745),O(.953,k,.77),O(.953,j,.77)],[s*.549,0,0]);
        }
        for(const v of S){
          const h=y+v*.444;
          box('trim',[s*1.196,h,1.375],[.499,.045,.178],.007);
          rod('steel',[s*1.419,h,1.292],[s*1.463,h+v*.088,1.454],.017,8);
          plate('steel',[[s*1.458,h,1.288],[s*1.458,h+v*.105,1.457],[s*1.458,h,1.457]],[s*.017,0,0]);
        }
      }
      for(const y of [-1.554,.121,1.796,3.396]){
        box('rubber',[s*1.289,y+.003,.936],[.461,.047,.163],.011);
        box('steel',[s*1.294,y+.048,1.002],[.429,.019,.062],.008);
        for(let j=0;j<4;j++)bolt('alloy',[s*(1.145+j*.096),y+.061,1.002],.012,'y');
      }
      for(let j=0;j<5;j++)box('gasket',[s*(1.089+.075*j),3.493,.694],[.014,.016,.455],.003,[.077,0,0]);
    }
    // Full-length abrasion strip. A second dark seam visually separates the mudguard.
    const P=(u,y,z)=>[u*s,y,z];
    box('ink',P(1.561,.056,1.623),[.034,6.883,.047],.006);
    box('steel',P(1.579,.052,1.664),[.024,6.83,.028],.004);
    box('gasket',P(1.555,.074,1.498),[.029,6.813,.036],.004);
    for(let k=0;k<12;k++){
      const y=-3.223+k*.593;
      box('ivory',P(1.548,y,1.545),[.037,.58,.122],.009);
      if([0,5,10].includes(k)){
        box('trim',P(1.578,y,1.551),[.029,.208,.088],.011);
        box('alloy',P(1.594,y,1.551),[.014,.166,.064],.005);
        box('amber',P(1.606,y,1.552),[.014,.142,.051],.005);
      }else if(!low&&k%2===0){
        box('trim',P(1.576,y,1.611),[.056,.089,.147],.008);
        for(const v of S)bolt('alloy',P(1.607,y,1.611+v*.044),.015,'x');
      }
      if(!low)for(let v of S)bolt('steel',P(1.569,y+v*.238,1.546),.016,'x');
    }
    if(!low){
      pipe('ink',[P(1.568,-3.368,1.627),P(1.158,-4.051,1.627),P(1.046,-4.051,1.627)],.015);
      pipe('steel',[P(1.589,3.46,1.661),P(1.296,3.8,1.661),P(1.152,3.8,1.661)],.016);
      box('trim',P(1.315,-3.312,1.428),[.393,.148,.117],.018);
      plate('steel',[P(.908,-3.381,1.235),P(1.418,-3.381,1.429),P(.908,-3.381,1.438)],[0,.072,0]);
      box('trim',P(1.325,3.45,1.404),[.45,.105,.172],.013);
      // A recessed boarding step on the longer gap between bogies.
      box('trim',P(1.521,.121,1.25),[.046,.347,.331],.025);
      box('grille',P(1.545,.121,1.247),[.027,.262,.248],.012);
      for(const u of S){
        box('steel',P(1.558,.121+u*.164,1.237),[.037,.044,.282],.007);
        bolt('alloy',P(1.577,.121+u*.164,1.342),.015,'x');
      }
      for(let j=0;j<2;j++){
        box('steel',P(1.569,.121,1.092+j*.148),[.103,.344,.043],.007);
        for(let i=0;i<9;i++)box('tread',P(1.586,.019+i*.025,1.116+j*.148),[.072,.009,.009]);
      }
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
  // Separate rear signal lenses, no printed plates.
  for(const side of S){
    box('trim',[side*.833,3.719,1.245],[.27,.216,.349],.033);
    for(let j=0;j<3;j++)box(['red','amber','red'][j],[side*.837,3.835,1.144+j*.104],[.217,.026,.072],.013);
    box('ink',[side*1.054,3.814,1.571],[.126,.028,.088],.011);
    box('red',[side*1.054,3.832,1.571],[.093,.014,.056],.007);
    box('trim',[side*.412,-4.124,1.599],[.114,.012,.104],.005);
    bolt('alloy',[side*.412,-4.132,1.599],.023,'y');
  }
  if(!cut||access){
    const p=(x,y,d)=>[x,y,1.707+(y+4.052)*.129/1.381+d];
    for(const s of S){
      const shape=[[.022,-4.008],[1.116,-4.008],[1.381,-3.322],[1.289,-2.837],[.955,-2.732],[.022,-2.732]];
      plate('ivory',shape.map(([x,y])=>p(x*s,y,.005)),[0,0,.022]);
      plate('paint',shape.map(([x,y])=>p((x*.965+.017)*s,y*.95-.17,.028)),[0,0,.013]);
      if(!low)for(let i=0;i<5;i++){
        const y=-3.923+.256*i;
        bolt('alloy',p(s*.066,y,.044),.015);
        bolt('steel',p(s*1.042,y,.044),.016);
      }
      const deck=(m,x,y,w,l,d,t,b)=>plate(m,oct(w,l,b).map(([u,v])=>p((x+u)*s,y+v,d)),[0,0,t]);
      deck('trim',.836,-3.163,.473,.371,.041,.016,.033);
      deck('ivory',.836,-3.163,.438,.335,.057,.015,.022);
      deck('grille',.836,-3.163,.358,.273,.072,.009,.012);
      for(let j=0;j<5;j++)box('steel',p(s*.836,-3.266+j*.052,.091),[.357,.034,.023],.004,[.365,0,0]);
      deck('ivory',.336,-3.189,.383,.634,.041,.017,.041);
      deck('paint',.336,-3.189,.348,.587,.058,.018,.036);
      if(!low){
        for(const v of S)for(const k of S)bolt('steel',p(s*(.336+v*.131),-3.189+k*.237,.076),.014);
        deck('steel',.337,-3.204,.069,.17,.076,.011,.014);
        deck('alloy',.337,-3.194,.045,.105,.087,.015,.009);
        for(const v of S){
          deck('trim',.958,-3.603+v*.101,.092,.063,.041,.029,.012);
          deck('steel',1.281,-3.209+v*.223,.112,.087,.037,.039,.025);
          bolt('alloy',p(s*1.316,-3.209+v*.223,.076),.013);
        }
        rod('alloy',p(s*.69,-3.512,.062),p(s*.783,-3.637,.062),.014,8);
        for(const j of [0,1]){
          const u=.69+j*.093,v=-3.512-j*.125;
          deck('ivory',u,v,.067,.067,.04,.019,.011);
          bolt('steel',p(s*u,v,.066),.018);
        }
      }
      box('steel',p(s*.521,-3.932,.062),[.226,.075,.062],.008);
      cyl('alloy',p(s*.521,-3.93,.081),.026,.298,'x',10);
      pipe('steel',[p(s*.958,-3.712,.038),p(s*.958,-3.695,.116),p(s*.958,-3.512,.116),p(s*.958,-3.512,.04)],.017);
      pipe('trim',[p(s*1.285,-3.449,.027),p(s*1.277,-3.389,.189),p(s*1.277,-3.028,.187),p(s*1.265,-2.97,.024)],.015);
    }
    const pitch=(roof-1.836)/2.088;
    const front=(x,z,d)=>apc?[x,-2.671+(z-1.836)*.708/(roof-1.836)-d,z]:[x,-2.671+(z-1.836)/pitch,z+d*pitch];
    const hood=(m,x,z,w,h,b,d,t)=>plate(m,oct(w,h,b).map(([u,v])=>front(x+u,z+v,d)),apc?[0,-t,0]:[0,0,t*pitch]);
    if(!apc&&(atCab||atBay))scoutDoors();
    if(apc&&atCab)for(const x of [-.822,-.181]){
      box('trim',[x,-1.994,2.702],[.149,.201,.058],.014);
      cyl('alloy',[x,-2.084,2.707],.026,.184,'x',12);
      movingCab(-1,()=>rod('steel',[x,-2.084,2.707],[x,-2.167,2.594],.022));
    }
    for(const s of S){
      const x=.497*s;
      if(apc){
        movingCab(s,()=>{
          hood('ink',x,2.284,.963,.674,.085,atCab&&s<0?.003:-.009,atCab&&s<0?.016:.028);
          hood('ivory',x,2.284,.938,.648,.086,.018,.041);
          hood('steel',x,2.294,.893,.566,.075,.058,.012);
          hood('gasket',x,2.294,.872,.547,.067,.069,.017);
          hood('glass',x,2.294,.809,.489,.059,.085,.014);
          hood('ink',x,2.497,.803,.066,.021,.099,.009);
          hood('ivory',x,2.584,.919,.068,.017,.066,.132);
          if(!low){
            const u=x+.241*s;
            hood('trim',u,2.012,.133,.067,.013,.067,.046);
            rod('steel',front(u,2.012,.105),front(u,2.012,.157),.036,12);
            rod('ink',front(u,2.012,.146),front(x-.193*s,2.304,.143),.014);
            rod('steel',front(u-.012*s,2.032,.145),front(x-.178*s,2.315,.145),.006,6);
            rod('gasket',front(x-.311*s,2.143,.118),front(x-.078*s,2.463,.118),.014,8);
            rod('ink',front(x-.276*s,2.211,.137),front(x-.116*s,2.415,.137),.011,8);
            bolt('alloy',front(u,2.012,.159),.019,'y');
            for(const j of S)for(const k of S)bolt('steel',front(x+j*.375,2.282+.303*k,.067),.015,'y');
          }
        });
      }else if(!atCab&&!atBay){
        hood('trim',x,2.023,.941,.334,.054,-.031,.108);
        hood('paint',x,2.023,.918,.324,.049,.077,.055);
        for(const j of S){
          hood('ivory',x+j*.308,1.906,.119,.024,.004,.131,.142);
          hood('steel',x+j*.308,1.905,.066,.019,.004,.272,.087);
          if(!low)cyl('alloy',front(x+j*.308,1.905,.359),.024,.166,'x',9);
          if(!low)for(let k=0;k<6;k++)bolt('steel',front(x+j*.388,1.879+k*.051,.148),.015);
        }
        hood('ivory',x,1.994,.442,.106,.019,.131,.061);
        hood('paint',x,1.994,.407,.096,.018,.192,.066);
      }
      {
        const A=(u,y,z)=>[s*u,y,z];
        const h=apc?2.387:2.118;
        const ay=apc?-2.396:-2.345;
        if(apc){
          box('ivory',A(1.366,ay,1.901),[.176,.224,.122],.023,[.067,0,s*.394]);
          box('trim',A(1.353,ay,1.843),[.19,.228,.045],.009,[.073,0,s*.394]);
        }else box('ivory',A(1.41,ay,1.939),[.145,.162,.051],.012);
        cyl('steel',A(1.401,ay,1.988),.065,.069,'z',12,.054);
        bolt('alloy',A(1.402,ay,2.023),.026);
        pipe('steel',[A(1.406,ay,2.002),A(1.581,-2.393,h-.18),A(1.579,-2.38,h+.035)],.019);
        cyl('ink',A(1.579,-2.38,h-.146),.029,.052,'z',12);
        box('trim',A(1.578,-2.375,h),[.174,.092,.259],.029,[0,0,-.139*s]);
        box('alloy',A(1.585,-2.327,h),[.141,.017,.202],.008,[0,0,-.139*s]);
        if(!low){
          box('steel',A(1.571,-2.42,h-.03),[.086,.026,.186],.012,[0,0,-.139*s]);
          for(const k of S)bolt('alloy',A(1.571,-2.435,h-.027+.059*k),.011,'y');
        }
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
        for(const [m,k,d,t] of [['ink',1.043,-.021,.034],['ivory',1,.013,.032],['steel',.933,.045,.014],['gasket',.897,.059,.019],['glass',.784,.078,.011]]){
          plate(m,glazing.map(([y,z])=>side((y+1.609)*k-1.609,(z-2.227)*k+2.227,d)),[s*t,0,0]);
        }
        if(!low){
          for(let k=0;k<3;k++)stud(-2.141+k*.145,2.09+k*.182,.044);
          for(const j of S)stud(-1.316,2.252+j*.265,.044);
          for(let k=0;k<5;k++)stud(-2.1+.178*k,1.964,.044);
        }
        panel('ink',-.866,2.255,.658,.71,.049,-.003,.022);
        panel('ivory',-.866,2.255,.625,.671,.048,.018,.022);
        panel('gasket',-.866,2.255,.564,.591,.035,.039,.021);
        panel('glass',-.866,2.255,.525,.504,.025,.06,.012);
        if(live&&s<0)panel('paint',-1.144,1.815,1.18,.164,.023,.007,.046);
        else panel('paint',-1.07,1.815,1.328,.164,.023,.007,.046);
        panel('trim',-1.325,1.821,.301,.104,.018,.054,.01);
        handle(-1.325,1.821,.062,.214);
        panel('ink',-.927,2.484,.402,.052,.008,.072,.006);
        if(!low){
          for(const k of S)for(let j=0;j<4;j++)stud(-.866+.289*k,2.027+j*.138,.041);
          panel('ivory',-.88,1.819,.261,.086,.016,.054,.018);
          for(const k of S)stud(-.884+k*.093,1.818,.073);
        }
        panel('steel',-.869,2.58,.671,.082,.021,.047,.104);
        for(let i=0;i<2;i++){
          const y=.004+i*1.112;
          const leaf=()=>{
            const seal=live&&s<0?.016:.008;
            panel('ink',y,2.181,1.071,.903,.102,seal,.025-seal);
            panel('ivory',y,2.181,1.036,.881,.102,.026,.062);
            panel('paint',y,2.19,.969,.811,.096,.088,.023);
            panel('ivory',y,2.238,.792,.539,.066,.111,.023);
            panel('trim',y,2.238,.755,.495,.062,.134,.022);
            panel('gasket',y,2.238,.66,.385,.055,.155,.037);
            panel('glass',y,2.238,.546,.285,.047,.192,.011);
            panel('trim',y+.181,1.887,.281,.107,.021,.11,.022);
            handle(y+.181,1.887,.132,.203);
            panel('ivory',y-.217,1.892,.187,.134,.019,.111,.022);
            panel('steel',y-.217,1.892,.094,.063,.012,.133,.016);
            if(!low){
              for(let j=0;j<5;j++)for(const v of S)stud(y-.308+j*.154,2.238+v*.217,.156);
              for(const v of S)for(let k=0;k<3;k++)stud(y+.336*v,2.144+k*.095,.156);
              panel('steel',y+.392,2.224,.058,.134,.011,.134,.034);
              stud(y+.393,2.224,.169);
            }
            if(!low)for(let v of S){
              panel('steel',y-.497,2.167+v*.268,.118,.123,.012,.073,.064);
              rod('alloy',side(y-.499,2.069+v*.268,.135),side(y-.499,2.258+v*.268,.135),.021,10);
              for(let j of S)stud(y+j*.395,2.19+.327*v,.109);
            }
            if(atBay&&s<0){
              panel('steel',y,2.218,.831,.572,.043,-.021,.031);
              panel('gasket',y,2.242,.681,.391,.055,-.036,.016);
              panel('glass',y,2.242,.59,.312,.046,-.043,.009);
              pipe('alloy',[side(y-.122,1.975,.006),side(y-.122,1.975,-.064),
                side(y+.122,1.975,-.064),side(y+.122,1.975,.006)],.012);
              for(const j of S)for(const k of S)bolt('alloy',side(y+j*.36,2.218+k*.204,-.021),.012,'x');
            }
            if(atBay&&s<0)for(const v of S){
              const j=y+v*.261;
              rod('steel',[-1.425,j,2.668],side(j,2.526,.076),.022,9);
              rod('trim',side(j,1.94,.008),side(j,2.054,.008),.027,8);
              bolt('alloy',side(j,1.962,-.013),.014,'x');
            }
          };
          if(atBay&&s<0)g.hinge([-1.425,0,2.668],'y',2.076,leaf,'rear');
          else leaf();
        }
        panel('ivory',2.472,2.18,1.515,.869,.06,.006,.097);
        panel('grille',2.48,2.298,1.415,.531,.036,.103,.057);
        g.stock('power',()=>{
          for(let i=0;i<7;i++)panel('steel',2.48,2.064+i*.077,1.398,.041,.01,.16,.069);
          panel('trim',2.48,2.298,.062,.591,.02,.174,.066);
        });
        for(let i=0;i<3;i++){
          panel('paint',2.001+.469*i,1.877,.436,.198,.018,.107,.041);
          handle(2.001+.469*i,1.889,.149,.158);
        }
      }else{
        for(let j=0;j<5;j++){
          const y=-.231+.768*j;
          const leaf=()=>{
            panel('trim',y,1.97,.742,.365,.033,.004,.027);
            panel('paint',y,1.97,.704,.328,.032,.031,.044);
            if(j===3||j===4){
              panel('ink',y,1.981,.61,.249,.018,.074,.025);
              g.stock('power',()=>{
                for(let k=0;k<6;k++)panel('steel',y-.253+k*.102,1.981,.047,.222,.008,.099,.037);
              });
            }else{
              panel('trim',y,2.048,.334,.098,.019,.075,.015);
              handle(y,2.052,.086,.237);
              for(const v of S)panel('steel',y+v*.211,1.869,.086,.089,.012,.075,.026);
              for(const a of S)stud(y+a*.277,1.867,.076);
            }
          };
          if(atBay&&j<3){
            for(const q of S){
              const yd=y+q*.219;
              box('trim',[s*1.537,yd,1.795],[.147,.081,.094],.013);
              cyl('alloy',[s*1.58,yd,1.813],.022,.123,'y',10);
            }
            g.hinge([s*1.58,0,1.813],'y',s*2.562,leaf,'rear');
          }else leaf();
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
  if(!cut||access){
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
        for(const j of S){
          for(let k=0;k<6;k++)bolt('steel',[x+j*(w/2-.053),3.913,C+(k-2.5)*(H-.32)/5],.014,'y');
          hatch('steel',x+j*(w/2-.183),C-H/2+.189,.125,.078,.014,.124,.026);
          bolt('alloy',[x+j*(w/2-.183),3.977,C-H/2+.189],.016,'y');
        }
        const u=x+(s?-s*.143:.341);
        hatch('steel',u,C-.091,.209,.081,.013,.125,.016);
        pipe('steel',[[u-.078,3.95,C-.091],[u-.078,4.007,C-.091],[u+.078,4.007,C-.091],[u+.078,3.95,C-.091]],.014);
        for(let i=0;i<5;i++)hatch('steel',x,C-.261-i*.034,w-.375,.016,.004,.125,.008);
      }
    }
    box('steel',[0,3.856,.692],[1.428,.241,.077],.014);
    if(!low){
      for(let j=0;j<24;j++)box('tread',[-.633+j*.055,3.906,.735],[.027,.119,.014],.004);
      for(const s of S){
        box('trim',[s*.483,3.628,.676],[.112,.425,.145],.01);
        rod('steel',[s*.483,3.459,.622],[s*.483,3.909,.649],.028);
      }
    }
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
      movingVent(()=>{
        lid('trim',x,2.638,1.038,1.306,.11,.001,.012);
        lid('ivory',x,2.638,1.008,1.273,.106,.013,.043);
        lid('grille',x,2.639,.815,1.108,.052,.056,.019);
        for(let j=0;j<(low?7:15);j++)box('steel',[x,2.147+j*(low?.163:.07),R+.093],[.81,low?.106:.04,.042],.006,[.344,0,0]);
        box('trim',[x,2.639,R+.128],[.041,1.106,.037],.006);
      });
      if(atEngine)movingVent(()=>{
        box('steel',[x,2.638,R-.005],[.86,1.135,.011],.004);
        for(const v of S)box('trim',[x+v*.407,2.638,R-.017],[.028,1.154,.019],.003);
        for(let i=0;i<6;i++)box('alloy',[x,2.196+i*.177,R-.017],[.731,.061,.019],.004);
      });
      box('steel',[s*(access?1.11:1.084),(apc?1.053:1.425),R+.036],[.061,(apc?4.118:3.374),.077],.01);
      for(let j=0;j<4;j++){
        const Y=.112+j*.844;
        pipe('steel',[[1.088*s,Y,R+.038],[1.088*s,Y,R+.166],[1.088*s,Y+.618,R+.167],[1.088*s,Y+.618,R+.044]],.017);
      }
      if(apc){
        movingBay(s,()=>{
          lid('trim',x,.856,.976,1.877,.058,.001,.022);
          lid('paint',x,.856,.937,1.83,.061,.023,.042);
          for(let j=0;j<4;j++)lid('ivory',x,.149+.469*j,.812,.383,.059,.065,.044);
          if(!low)for(let v of S)for(let j=0;j<6;j++)bolt('alloy',[x+.427*v,.041+j*.319,R+.064],.013);
        });
      }
      // Flexible roof aerials.
      const y=s===1?(atEngine?3.467:3.297):1.877;
      const mast=live&&s===1?1.105:s*.936;
      if(live&&s===1){
        box('steel',[1.054,3.407,R-.018],[.23,.245,.042],.009);
        for(const x of [.973,1.098])bolt('alloy',[x,3.347,R+.007],.012);
      }
      cyl('ink',[mast,y,R+.063],.082,.125,'z',12);
      cyl('ivory',[mast,y,R+.193],.043,.171,'z',10,.029);
      rod('ink',[mast,y,R+.24],[live&&s===1?mast+.022:s*.958,y+.074,(s===1?4.013:3.853)],.012,8,.006);
    }
    if(low){
      const x=apc?0:.404,y=apc?-.548:1.108,z=apc?R:R+.693;
      cyl('trim',[x,y,z+.088],.097,.183,'z',10);
      rod('ink',[x,y,z+.179],[x+.017,y+.096,3.772],.013,8,.006);
      if(!apc&&!live){
        box('trim',[0,1.58,R+.366],[1.121,.189,.292]);
        box('olive',[0,1.681,R+.392],[1.026,.229,.291]);
        for(const s of S){
          box('ivory',[s*.497,-1.094,2.187],[.83,.354,.158]);
          box('glass',[s*.497,-1.281,2.197],[.789,.068,.134]);
          box('paint',[s*.497,-1.127,2.283],[.841,.453,.062]);
        }
      }
    }
    if(apc){
      for(const s of S){
        movingBay(s,()=>{
          lid('trim',s*.689,-.973,atBay?.598:.636,1.407,.087,.001,.055);
          lid('paint',s*.689,-.973,.581,1.356,.081,.056,.044);
          if(!low)for(const y of [-1.479,-.447]){
            box('steel',[s*.693,y,R+.131],[.257,.064,.062],.008);
            cyl('alloy',[s*.69,y,R+.158],.019,.317,'x',9);
          }
        });
      }
      if(atBay)movingBay(-1,()=>{
        box('paint',[-.7,-.186,R+.035],[.578,.304,.063],.014);
        box('steel',[-.735,.044,R-.006],[.096,3.291,.021],.008);
        for(const y of [-1.479,-.447,.333,1.45]){
          box('trim',[-1.006,y,R+.108],[.067,.079,.139],.009);
          box('steel',[-.699,y,R-.016],[.448,.047,.03],.007);
        }
        pipe('alloy',[[-.283,1.061,R],[-.283,1.061,R-.097],[-.283,1.336,R-.097],[-.283,1.336,R]],.014);
      });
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
  if((!cut||access)&&!low){
    const R=roof+.049;
    // Grab rails, lock dogs and joints on the service deck.
    for(const s of S){
      const x=s*.581;
      movingVent(()=>{
        for(let y of [2.019,3.257]){
          for(let j of S){
            box('trim',[x+j*.257,y,R+.071],[.144,.102,.049],.007);
            cyl('alloy',[x+j*.257,y,R+.09],.025,.168,'x',9);
          }
        }
        for(let k=0;k<8;k++)bolt('steel',[s*1.013,2.117+k*.15,R+.054],.014);
      });
      if(!atEngine)pipe('steel',[[s*.793,3.384,R],[s*.793,3.384,R+.101],[s*.433,3.384,R+.101],[s*.433,3.384,R]],.019);
      for(let j of S)box('alloy',[s*.89+j*.037,3.833,1.571],[.047,.118,.126],.006);
      ring('steel',[s*.89,3.924,1.505],.071,.019,'x',16,6);
    }
    if(apc){
      // Forward roof rivets and pane edge supports.
      for(const s of S){
        const x=.497*s;
        for(let k=0;k<5;k++)bolt('alloy',[s*(.191+.176*k),-1.842,R+.004],.014);
        movingCab(s,()=>{
          for(let j of S){
            const X=x+j*.419;
            const P=z=>[X,-2.671+(z-1.836)*.708/.838-.071,z];
            pipe('ivory',[P(2.067),P(2.463)],.012);
            for(let k=0;k<4;k++)bolt('steel',P(2.069+.123*k),.014,'y');
          }
        });
        movingBay(s,()=>{
          for(const y of [.154,.623,1.092,1.561]){
            box('trim',[s*.866,y,R+.118],[.086,.072,.046],.008);
            box('alloy',[s*.866,y,R+.144],[.109,.033,.019],.005);
            for(const j of S)bolt('steel',[s*.226,y+j*.127,R+.112],.014);
          }
        });
      }
      // A folded lifting handle and the communications whip base.
      if(!atBay)pipe('steel',[[-.374,-.328,R+.044],[-.374,-.328,R+.158],[.374,-.328,R+.158],[.374,-.328,R+.044]],.023);
      cyl('trim',[0,-.548,R+.129],.107,.239,'z',14);
      cyl('alloy',[0,-.548,R+.244],.091,.063,'z',14);
      rod('ink',[0,-.548,R+.263],[.017,-.523,3.772],.013,8,.006);
      box('trim',[0,-1.041,R+.385],[.428,.235,.252],.026);
      for(const s of S){
        box('steel',[s*.218,-1.041,R+.385],[.047,.211,.156],.013);
        for(let k=0;k<3;k++)box('ink',[s*.242,-1.041,R+.334+k*.049],[.011,.174,.02]);
      }
      // Retaining catches over the aft doors.
      for(const s of atBay?[1]:S){
        for(let j=0;j<2;j++){
          const y=.004+j*1.112;
          box('steel',[s*1.329,y,2.591],[.142,.42,.045],.007,[0,-.274*s,0]);
          for(const k of S)box('alloy',[s*1.33,y+.14*k,2.622],[.099,.044,.036],.005);
        }
      }
    }else{
      // Optical housings with forward-facing panes on the sloping deck.
      if(!atCab&&!atBay)for(const s of S){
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
      box('trim',[-.179,.143,R+.708],[.457,.197,.041],.014);
      box('ivory',[-.179,.143,R+.735],[.425,.174,.017],.007);
      for(let k=0;k<6;k++)box('steel',[-.328+.058*k,.14,R+.752],[.031,.118,.023],.007);
      for(const s of S){
        const T=(u,y,z)=>[s*u,y,R+z];
        box('steel',T(.721,.687,.123),[.132,1.174,.138],.032);
        box('trim',T(.916,.72,.242),[.055,.798,.046],.013);
        for(const y of [.339,1.086]){
          box('steel',T(.942,y,.237),[.049,.101,.063],.008);
          cyl('alloy',T(.96,y,.23),.022,.134,'y',10);
        }
        pipe('steel',[T(.653,.351,.632),T(.767,.33,.693),T(.767,.839,.693),T(.655,.843,.634)],.014);
      }
      pipe('steel',[[-.318,.819,R+.86],[-.318,.819,R+.942],[-.054,.819,R+.942],[-.054,.819,R+.86]],.016);
      for(const s of S){
        box('trim',[s*.451,-.137,R+.419],[.207,.182,.177],.018);
        box('alloy',[s*.451,-.232,R+.413],[.153,.014,.101],.006);
        box(s>0?'glass':'lamp',[s*.451,-.242,R+.414],[.121,.015,.069],.006);
      }
    }
  }
}

// Removable accessories use the same metre grid as the two hulls. Each
// accessory owns its brackets so it can also be generated on an empty mesh.
function armorPart(g,variant,key,cut=false,low=false){
  const sides=[-1,1],pi=Math.PI,ta=pi*2,{sin,cos}=Math,live=g.access==='all';
  const {box,cyl,rod,plate,poly,torus,bolt}=g;
  const delta=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=a=>{const len=Math.hypot(...a)||1;return a.map(v=>v/len);};
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  // A continuous swept tube avoids open ends and radial overlaps at bends.
  // Three-sided chain segments are joined to form a forged diamond pattern.
  function tube(m,p,r,n=8,closed=false){
    const verts=[],faces=[];
    let u;
    for(let i=0;i<p.length;i++){
      const c=p[i],last=i?p[i-1]:closed?p[p.length-1]:c,next=i+1<p.length?p[i+1]:closed?p[0]:c;
      const t=unit(delta(next,last));
      u=unit(cross(t,u?cross(u,t):Math.abs(t[0])<.9?[1,0,0]:[0,0,1]));
      const v=cross(t,u);
      for(let j=0;j<n;j++){
        const a=ta*j/n,rad=r*(n===3&&i%2?.94:1);
        verts.push(c.map((z,k)=>z+rad*(cos(a)*u[k]+sin(a)*v[k])));
        const ia=i*n,ib=(i+1)%p.length*n,h=(j+1)%n;
        if(i+1<p.length||closed)faces.push([ia+j,ia+h,ib+h,ib+j]);
      }
    }
    if(!closed&&n>3){
      faces.push(Array.from({length:n},(_,k)=>n-1-k),Array.from({length:n},(_,k)=>verts.length-n+k));
    }
    poly(m,verts,faces);
  }
  function bar(m,raw,r,b=.059,n=8){
    const pts=[raw[0]];
    for(let i=1;i<raw.length-1;i++){
      const c=raw[i];
      const at=q=>mix(c,q,Math.min(.48,b/Math.hypot(...delta(c,q))));
      const a=at(raw[i-1]),z=at(raw[i+1]);
      for(let j=0;j<4;j++)pts.push(mix(mix(a,c,j/3),mix(c,z,j/3),j/3));
    }
    pts.push(raw[raw.length-1]);tube(m,pts,r,n);
  }
  if(key==='power'){
    const apc=variant==='apc';
    if(!cut){
      // The short hull has two separate shallow apertures. The tall hull
      // has a single deep cowling following the rake of the side armour.
      const rake=apc?.309/.838:.275/.36;
      const half=apc?.666:.29,H=apc?.239:.113,edge=apc?.158:.098;
      const midZ=apc?2.298:1.981;
      for(const s of sides)for(const y of apc?[2.48]:[2.073,2.841]){
        const P=(u,v,h)=>[s*(1.502-(midZ+h-1.836)*rake+edge+u),y+v,midZ+h];
        const fin=(m,x,v,z,w,h,d)=>plate(m,[P(x,v-w,z-h),P(x,v+w,z-h),P(x,v+w,z+h),P(x,v-w,z+h)],[s*d,0,0]);
        // A dark receding mouth, corrugated core and angled guide vanes.
        fin('ink',0,0,0,half,H,.018);
        if(!low)for(let k=0;k<(apc?29:13);k++){
          const v=(2*(k+.5)/(apc?29:13)-1)*(half-.025);
          fin('trim',.018,v,0,.008,H-.025,.011);
        }
        const rows=apc?5:3;
        for(let i=0;i<rows;i++){
          const z=((i+.5)*2/rows-1)*(H-.029);
          const h=apc?.019:.011;
          plate('steel',[P(.039,-half+.014,z+h),P(.039,half-.014,z+h),
            P(.077,half-.014,z-h),P(.077,-half+.014,z-h)],[0,0,apc?.014:.009]);
        }
        // Raised rain lip, corner castings and detachable guard bars.
        for(const q of sides){
          fin('steel',-.002,q*(half-.014),-.006,.017,H+.004,.114);
          fin('trim',.009,0,q*(H-.01),half-.026,.014,.101);
          if(!low)for(const d of sides)bolt('alloy',P(.117,q*(half-.014),d*(H-.034)),.012,'x',.013);
        }
        const rise=apc?.037:.029;
        fin('trim',.008,0,H+.01,half,.012,.043);
        plate('ivory',[P(.011,-half-.022,H+.023),P(.011,half+.022,H+.023),
          P(.157,half-.011,H+.023-rise),P(.157,-half+.011,H+.023-rise)],[0,0,.026]);
        for(const v of apc?[-.43,0,.43]:[0]){
          fin('ink',.068,v,0,.024,H-.006,.06);
          if(!low)for(const q of sides){
            fin('alloy',.127,v,q*(H-.036),.031,.02,.009);
            bolt('steel',P(.14,v,q*(H-.036)),.011,'x',.01);
          }
        }
        if(apc){
          for(let index=0;index<4;index++){
            const v=(index-1.5)*.312;
            fin(index===0?'stripe':'paint',.113,v,-H+.003,.146,.018,.009);
          }
        }else fin('stripe',.114,-.194,-H+.002,.065,.01,.009);
      }
      return;
    }
    // Replacement unit on the original engine cradle. The upper banks
    // sit between slim side radiators, each with a recessed fan and guard.
    const C=2.61,L=apc?1.39:1.321,top=apc?2.18:live?2.04:2.084;
    const B=(m,c,d,r)=>box(m,c,d,low?0:r);
    B('ink',[0,C,1.869],[1.118,1.55,.105],.027);
    B('steel',[0,C,(1.897+top)/2],[.908,L,top-1.897],.047);
    for(const s of sides){
      const U=(x,y,z)=>[x*s,C+y,top+z];
      B('trim',U(.285,0,.009),[.287,L-.026,.059],.017);
      B('alloy',U(.285,0,.044),[.268,L-.049,.039],.011);
      B('danger',U(.285,0,.083),[.241,L-.094,.064],.019);
      B('trim',U(.285,0,.119),[.109,L-.185,.021],.007);
      for(const q of sides){
        B('alloy',U(.285,q*(L/2-.138),.132),[.17,.067,.028],.007);
        B('ink',U(.285,q*(L/2-.138),.152),[.076,.023,.013],.003);
      }
      const n=apc?6:5;
      for(let i=0;i<n;i++){
        const dy=((i+.5)/n-.5)*(L-.182);
        B('steel',U(.484,dy,-.044),[.083,.129,.117],.013);
        if(!low){
          for(const d of sides)bolt('bright',U(.285+.086*d,dy,.112),.012,'z',.014);
          // Curved short runners end at the collecting pipe on each flank.
          bar('alloy',[U(.416,dy,.014),U(.491,dy,.077),U(.547,dy,.077),
            U(.568,dy,.037),U(.568,dy,-.031)],.028,.034,6);
        }
      }
      rod('rust',U(.568,-L*.465,-.043),U(.568,L*.464,-.043),.047,12);
      for(const q of sides)cyl('alloy',U(.568,L*.457*q,-.043),.053,.041,'y',12);
      // The two cooling packs rest on the service ledge beyond the central pan.
      const x=.957*s,fy=2.339;
      B('trim',[s*1.076,2.663,1.669],[.463,1.519,.302],.026);
      B('ink',[x,2.663,1.8845],[.707,1.531,.135],.024);
      B('steel',[x,fy,1.967],[.687,.714,.037],.014);
      cyl('grille',[x,fy,1.992],.301,.029,'z',low?18:32);
      for(let j=0;j<9;j++){
        const a=j*ta/9;
        const P=(r,t,z)=>[x+r*cos(a+t*s),fy+r*sin(a+t*s),z];
        plate('alloy',[P(.061,-.233,2.014),P(.143,-.203,2.025),P(.286,-.08,2.031),
          P(.287,.206,2.018),P(.155,.113,2.012),P(.061,.227,2.013)],[0,0,.012]);
      }
      cyl('steel',[x,fy,2.031],.091,.054,'z',low?10:18);
      cyl('stripe',[x,fy,2.065],.061,.018,'z',12);
      if(!low){
        torus('alloy',[x,fy,2.022],.317,.014,'z',26,5);
        for(const q of sides)for(const d of sides){
          const X=x+q*.281,Y=fy+d*.281;
          cyl('trim',[X,Y,2.037],.023,.106,'z',8);
          bolt('bright',[X,Y,2.101],.018);
          rod('steel',[X,Y,2.09],[x+q*.066,fy+d*.066,2.091],.011,6);
        }
        for(const r of [.094,.197,.291])torus('steel',[x,fy,2.092],r,.009,'z',24,4);
      }
      B('trim',[x,3.051,1.989],[.684,.62,.094],.013);
      B('grille',[x,3.051,2.045],[.629,.573,.034],.009);
      for(let i=0;i<11;i++)box('alloy',[x,2.794+i*.051,2.071],[.599,.024,.027],0,[.25,0,0]);
      B('steel',[x,3.051,2.085],[.06,.573,.019],.005);
      // Ribbed elbows link the charge cooler to the inlet at the back.
      bar('rubber',[U(.568,.612,-.043),U(.568,.701,-.043),U(.568,.735,.076),
        U(.416,.735,.111),U(.131,.735,.111),U(.078,.674,.111),U(.078,.501,.111)],.046,.058,9);
      for(const x of [.195,.352])cyl('alloy',U(x,.735,.111),.051,.023,'x',10);
      if(!low){
        bar('ink',[U(.124,-.563,.069),U(.124,-.698,.069),U(.169,-.717,-.078),
          U(.485,-.717,-.078),U(.568,-.643,-.043)],.027,.058,7);
        for(const x of [.261,.397])cyl('steel',U(x,-.717,-.078),.031,.037,'x',9);
      }
    }
    B('trim',[0,C,top+.051],[.322,1.198,.099],.014);
    B('grille',[0,C,top+.113],[.279,1.026,.05],.012);
    for(let i=0;i<16;i++)B('alloy',[0,C-.471+i*.063,top+.144],[.253,.033,.026],.005);
    for(const q of sides){
      B('steel',[q*.141,C,top+.129],[.022,1.109,.054],.007);
      for(const d of sides)bolt('alloy',[q*.14,C+.516*d,top+.153],.013,'z',.017);
    }
    return;
  }
  if(key==='terrain'){
    // High-volume directional tyres. The lugs, split rim and outer ring
    // are separate raised geometry, not a second skin on the road wheels.
    const axles=[-2.322,-.783,1.023,2.573];
    for(const s of sides)for(const [j,Y] of axles.entries()){
      const phase=.175*j+.053*s;
      const point=(u,r,t)=>[s*(1.258+u),Y+cos(t)*r,.686+sin(t)*r];
      const disk=(m,i,o,r,n,q=r)=>rod(m,point(i,0,0),point(o,0,0),r,n,q);
      function turn(m,path,n=36){
        for(let l=1;l<path.length;l++){
          const [i,r]=path[l-1],[o,q]=path[l],dx=o-i,dr=q-r,len=Math.hypot(dx,dr);
          const normal=t=>[-s*dr/len,dx*cos(t)/len,dx*sin(t)/len];
          for(let k=0;k<n;k++){
            const a=k*ta/n,b=(k+1)*ta/n;
            const face=[point(i,r,a),point(i,r,b),point(o,q,b),point(o,q,a)];
            const ns=[normal(a),normal(b),normal(b),normal(a)];
            if(s<0){face.reverse();ns.reverse();}
            g.quad(m,face,ns);
          }
        }
      }
      if(low)turn('rubber',[[-.193,.298],[-.273,.453],[-.261,.557],[-.201,.632],
        [.201,.632],[.261,.557],[.274,.432],[.207,.299]],18);
      else turn('rubber',[[-.18,.295],[-.242,.342],[-.273,.431],[-.267,.521],[-.246,.572],[-.197,.615],
        [-.115,.625],[.115,.625],[.197,.615],[.246,.572],[.267,.521],[.274,.432],[.266,.385],[.232,.328],[.186,.297]]);
      // Split chevron, alternately offset to clear the neighbouring half.
      // Tilt each shoulder down into the sidewall around a broad diamond groove.
      const lug=(t,u,r,b,c,v,h)=>{
        const verts=[];
        for(const depth of [.06,0])for(const dt of [-1,1]){
          verts.push(point(u,r-depth,t+b*dt));
          verts.push(point(c,v-depth,t+h+b*dt*.94));
        }
        const faces=[[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]];
        if(s*(c-u)<0)for(const f of faces)f.reverse();
        poly('rubber',verts,faces);
      };
      for(let k=0;k<21;k++)for(const d of sides){
        const t=k*ta/21+phase+(d>0?.048:0);
        lug(t,.007*d,.686,.078,.199*d,.674,-.166);
        if(low){
          // Keep the 21-chevron silhouette and phase during orbit. The
          // bevel from crown to shoulder only needs one outer face here.
          const pts=[point(.199*d,.674,t-.2393),point(.199*d,.674,t-.0927),
            point(.269*d,.55,t-.132),point(.269*d,.55,t-.263)];
          if(s*d<0)pts.reverse();
          g.quad('rubber',pts);
          continue;
        }
        lug(t-.166,.199*d,.674,.0733,.268*d,.584,-.031);
        if(d>0){
          lug(t-.197,.268,.584,.073,.289,k%2?.498:.458,.031);
          box('rubber',point(.273,.474,t-.039),[.019,.087,.038],0,[t-.039,0,0]);
        }
      }
      // An open spoke pattern above a recessed, darker backing plate.
      if(low){
        disk('grille',-.205,.188,.32,16);
        turn('alloy',[[.187,.315],[.267,.343],[.267,.272],[.186,.248]],16);
        disk('steel',.185,.27,.146,12,.129);
        disk('alloy',.27,.283,.106,10,.093);
        disk('trim',.283,.313,.076,8,.064);
        disk('stripe',.313,.317,.038,6);
        for(let i=0;i<8;i++){
          const a=phase+i*ta/8-.064;
          box('ivory',point(.214,.202,a),[.055,.16,.065],0,[a,0,0]);
        }
        continue;
      }
      disk('ink',-.326,-.192,.191,12);
      for(const d of sides)rod('steel',[s*.963,Y+d*.25,1.044],[s*1.043,Y+d*.076,.71],.044,8);
      disk('grille',-.205,.141,.32,24);
      turn('steel',[[.139,.325],[.239,.336],[.258,.312],[.246,.267],[.14,.229]],32);
      turn('alloy',[[.236,.343],[.261,.343],[.271,.332],[.271,.28],[.263,.27],[.25,.27]],32);
      disk('steel',.137,.254,.147,22,.135);
      disk('alloy',.254,.283,.106,20,.093);
      disk('trim',.282,.313,.076,10,.064);
      disk('stripe',.313,.317,.038,10);
      // A protected valve and its short pressure line sit clear of the bead bolts.
      const valve=phase+.393;
      rod('alloy',point(.257,.302,valve),point(.305,.302,valve),.013,7);
      tube('ink',[point(.284,.055,valve-.286),point(.301,.094,valve-.286),
        point(.303,.188,valve-.167),point(.297,.268,valve-.011),point(.299,.303,valve)],.012,6);
      bolt('bright',point(.31,.302,valve),.016,'x',.02);
      for(let i=0;i<8;i++){
        const a=phase+i*ta/8;
        const spoke=[[.114,-.244],[.254,-.217],[.287,-.166],[.285,.053],[.114,.177]];
        plate('ivory',spoke.map(([r,t])=>point(.178,r,a+t)),[s*.063,0,0]);
        box('steel',point(.244,.194,a-.065),[.012,.107,.021],0,[a-.065,0,0]);
        bolt('bright',point(.263,.12,a),.017,'x',.024);
        for(const d of sides)bolt('ink',point(.275,.304,a+d*.197),.018,'x',.021);
      }
    }
    return;
  }
  if(key==='panels'){
    // The upper belt carries each panel on two offset hinge pins, leaving
    // a free boarding step and clearance around all three axle reflectors.
    const apc=variant==='apc';
    const panels=apc?[[-3.242,-2.222],[-2.205,-1.19],[-1.171,-.116],[.364,1.36],[1.381,2.34],[2.358,3.349]]:
      [[-3.242,-1.572],[-1.533,-.116],[.364,1.775],[1.812,3.349]];
    for(const s of sides){
      const P=(u,y,z)=>[s*u,y,z];
      for(const [a,b] of panels){
        const mid=(a+b)/2,w=b-a,base=apc?1.063:1.168;
        const shape=(d,x,m,t)=>{
          const lo=a+d,hi=b-d,z=base+d,h=1.479-d,c=apc?.063:.09;
          const path=[[lo,h-.026],[lo+.026,h],[hi-.026,h],[hi,h-.026],[hi,z+c],[hi-c,z],[lo+c,z],[lo,z+c]];
          plate(m,path.map(([v,k])=>P(x,v,k)),[s*t,0,0]);
        };
        shape(0,1.628,'ink',.038);
        shape(.015,1.665,apc?'ivory':'paint',.043);
        if(apc){
          shape(.052,1.708,'trim',.009);
          shape(.069,1.716,'paint',.017);
          for(const j of sides)box('ivory',P(1.735,mid+j*(w*.5-.203),1.265),[.021,.067,.202],.009,[j*.23,0,0]);
        }else{
          for(const j of [-1,0,1])box('trim',P(1.709,mid,1.31+j*.058),[.029,w-.32,.024],.008);
        }
        for(const q of sides){
          const y=mid+q*(w/2-.117);
          box('steel',P(1.604,y,1.483),[.121,.122,.064],.011);
          box('ink',P(1.687,y,1.466),[.043,.08,.113],.008);
          cyl('alloy',P(1.676,y,1.489),.027,.158,'y',10);
          for(const v of sides)box('steel',P(1.665,y+v*.056,1.463),[.064,.026,.087],.003);
          for(const z of [1.389,base+.091])bolt('steel',P(apc?1.742:1.717,y,z),.023,'x',.026);
        }
      }
    }
    return;
  }
  if(key==='optics'&&variant==='scout'&&!cut){
    // Clamp a compact observation mast to the outside of the starboard
    // service rail. Neither its housing nor its lead touches the roof rack.
    const X=1.115,Y=1.402,Z=2.245;
    const P=(u,v,h)=>[X+u,Y+v,Z+h];
    for(const q of sides){
      const y=q*.094;
      box('trim',P(-.035,y,.142),[.095,.055,.084],.011);
      box('alloy',P(-.035,y,.199),[.11,.066,.029],.007);
      for(const d of sides)bolt('ink',P(-.035+d*.035,y,.215),.013);
    }
    box('steel',P(-.016,0,.24),[.213,.29,.047],.009);
    cyl('ink',P(0,0,.285),.108,.066,'z',16);
    cyl('alloy',P(0,0,.34),.091,.066,'z',16,.073);
    cyl('steel',P(0,0,.563),.071,.39,'z',16);
    cyl('trim',P(0,0,.821),.065,.205,'z',16);
    cyl('alloy',P(0,0,1.016),.049,.241,'z',16);
    cyl('steel',P(0,0,1.178),.036,.148,'z',16);
    for(const z of [.71,.912,1.094]){
      const r=z>.99?.058:z>.9?.074:.08;
      cyl('ink',P(0,0,z),r,.05,'z',16);
      cyl('alloy',P(0,0,z+.023),r+.004,.014,'z',16);
      box('trim',P(r,0,z),[.026,.041,.039],.003);
    }
    // A coiled service loop leaves room for extension.
    const cable=[P(.045,.073,.301)];
    for(let i=0;i<78;i++){
      const a=pi*.5+i*ta/11;
      cable.push(P(.102*cos(a),.102*sin(a),.383+.0099*i));
    }
    cable.push(P(0,.061,1.241));tube('rubber',cable,.009,5);
    cyl('ink',P(0,0,1.265),.104,.074,'z',20);
    box('steel',P(0,0,1.324),[.463,.181,.067],.018);
    box('ivory',P(0,0,1.497),[.39,.326,.268],.048);
    box('paint',P(0,-.013,1.628),[.42,.408,.044],.016);
    for(const q of sides){
      box('steel',P(q*.214,0,1.418),[.039,.171,.218],.018);
      cyl('ink',P(q*.23,0,1.482),.063,.043,'x',12);
      bolt('alloy',P(q*.257,0,1.482),.031,'x',.024);
      for(const v of sides)bolt('steel',P(q*.163,v*.12,1.651),.013);
    }
    box('gasket',P(0,-.166,1.493),[.353,.04,.203],.014);
    for(const q of sides){
      const r=q===1?.081:.058;
      for(const [m,v,k,d] of [['steel',-.193,1,.038],['ink',-.218,.96,.027],['bright',-.233,.84,.008],['glass',-.24,.765,.011]])
        cyl(m,P(q*.087,v,1.496),r*k,d,'y',18);
      cyl('screen',P(q*.087,-.246,1.496),r*.375,.004,'y',14);
      cyl('glass',P(q*.087,-.249,1.496),r*.275,.003,'y',12);
    }
    for(let i=0;i<4;i++)box('steel',P(0,.166,1.433+.037*i),[.198,.011,.021],.003);
    return;
  }
  if(key==='rescue'&&variant==='apc'&&!cut){
    // Quick-release stretcher tray. A folded litter, two spare carrying
    // poles and a latched high-visibility case are secured independently.
    const Z=2.723,Y=.84;
    const P=(x,y,h)=>[x,Y+y,Z+h];
    // Mount the litter and first-aid case on independent trays. The port
    // tray stays attached to the loading hatch throughout its travel.
    const tray=(side,draw)=>live&&side<0?g.hinge([-1.052,0,Z+.168],'y',-1.789,draw,'rear'):draw();
    for(const q of sides)tray(q,()=>{
      const y=q*.528;
      if(live){
        for(const v of sides){
          const d=v*.528;
          for(const u of [.231,.817]){
            box('steel',P(q*u,d,.166),[.075,.111,.152],.008);
            box('alloy',P(q*u,d,.226),[.113,.124,.03],.008);
            bolt('ink',P(q*(u+.045),d,.2),.017,'x',.024);
          }
          box('trim',P(q*.512,d,.263),[.963,.086,.052],.008);
        }
      }else{
        for(const s of sides){
          box('steel',P(1.088*s,y,.191),[.084,.111,.075],.008);
          box('alloy',P(1.088*s,y,.226),[.113,.124,.03],.008);
          bolt('ink',P(1.132*s,y,.2),.017,'x',.024);
        }
        box('trim',P(0,y,.263),[2.244,.086,.052],.008);
      }
      box('steel',P(.471*q,0,.299),[.936,1.356,.048],.012);
      for(let j=0;j<4;j++)box('ink',P(q*(.126+j*.241),0,.333),[.051,1.354,.02],.006);
      bar('steel',[P(q*.964,-.673,.268),P(q*.964,-.673,.416),P(q*.964,.673,.416),P(q*.964,.673,.268)],.021,.053,7);
      box('trim',P(q*.941,0,.291),[.064,1.373,.069],.009);
      for(const s of sides)box('steel',P(q*.963,s*.531,.342),[.042,.105,.127],.007);
    });
    const X=.486;
    for(const s of sides){
      const u=X+s*.263;
      for(const [level,z] of [[0,.403],[1,.52]]){
        const x=u+s*level*.02;
        cyl('alloy',P(x,0,z),.033,1.099,'y',10);
        box('olive',P(X,0,z),[.515,.947,.099],.03);
        for(const q of sides){
          cyl('gasket',P(x,q*.605,z),.039,.149,'y',10);
          cyl('stripe',P(x,q*.66,z),.041,.018,'y',10);
          box('olive',P(x,q*.353,z),[.077,.129,.079],.014);
          bolt('steel',P(x+s*.042,q*.353,z),.017,'x',.016);
        }
      }
      box('steel',P(u,.018,.459),[.083,.165,.167],.013);
      cyl('alloy',P(u+s*.044,.018,.459),.044,.034,'x',12);
      bolt('trim',P(u+s*.067,.018,.459),.021,'x',.02);
      const y=s*.203;
      box('ink',P(X,y,.577),[.677,.072,.018],.006);
      box('ink',P(X,y,.35),[.677,.072,.018],.006);
      for(const k of sides)box('ink',P(X+k*.334,y,.464),[.021,.072,.238],.005);
      box('alloy',P(X+.127,y,.587),[.107,.097,.027],.005);
      box('trim',P(X+.134,y,.606),[.059,.063,.015],.004);
    }
    // Carry case and rolled blanket, offset to leave room for their handles.
    tray(-1,()=>{
      const L=-.482,B=-.209;
      box('danger',P(L,B,.504),[.715,.724,.324],.051);
      box('ink',P(L,B,.647),[.744,.739,.038],.017);
      box('danger',P(L,B,.694),[.747,.742,.087],.023);
      for(const s of sides){
        box('stripe',P(L+s*.202,B,.74),[.078,.628,.019],.008);
        box('trim',P(L+s*.231,B-.368,.619),[.12,.03,.146],.009);
        box('alloy',P(L+s*.231,B-.386,.607),[.076,.016,.063],.005);
        box('gasket',P(L+s*.352,B,.49),[.049,.687,.068],.01);
        box('trim',P(L+s*.359,B+.146,.41),[.073,.107,.173],.009);
        rod('steel',P(L+s*.107,B,.737),P(L+s*.107,B,.811),.015);
        box('ink',P(L+s*.352,.422,.53),[.049,.113,.067],.006);
      }
      cyl('trim',P(L,B,.812),.022,.231,'x',10);
      cyl('olive',P(L,.412,.53),.181,.689,'x',20);
      for(const q of sides){
        cyl('gasket',P(L+q*.196,.412,.53),.191,.056,'x',20);
        box('steel',P(L+q*.196,.412,.724),[.081,.084,.023],.007);
        torus('trim',P(L+q*.345,.412,.53),.133,.008,'x',16,5);
        torus('olive',P(L+q*.348,.412,.53),.082,.011,'x',16,5);
      }
    });
    return;
  }
  if(key==='chains'){
    // Both side chains, tensioner, sets of shoulder hooks and a full
    // wrap across the tread. Flatten only the links touching the floor.
    const axles=[-2.322,-.783,1.023,2.573];
    for(let j=0;j<4;j++)for(const s of sides){
      const phase=.15*j+.149*s,steps=7,dt=ta/steps;
      const C=(x,r,a)=>[s*(1.258+x),axles[j]+r*cos(a),Math.max(.018,.686+r*sin(a))];
      for(const d of sides){
        const x=.286*d;
        tube(d>0?'alloy':'steel',Array.from({length:steps*2},(_,i)=>C(x,.483,phase+dt*i/2)),.018,3,true);
        for(let i=0;i<steps;i++){
          const a=phase+dt*i;
          tube('alloy',[C(x,.483,a),C(x,.594,a),C(.228*d,.683,a),C(.165*d,.705,a)],.019,3);
          // The side ring is drawn tight to the shoulder by alternating
          // tension lugs. Each half-diamond meets the next on the centre line.
          for(const k of sides)tube(k>0?'alloy':'steel',[C(.165*d,.705,a),C(.084*d,.708,a+dt*k*.25),C(0,.706,a+dt*k*.5)],.015,3);
          if(d>0){
            const q=C(.286,.488,a);
            box(i===1?'rust':'steel',q,[.027,.073,.052],0,[a,0,0]);
          }
        }
      }
      const a=phase+dt*1.25;
      box('rust',C(.287,.472,a),[.031,.066,.132],0,[a,0,0]);
      bolt('bright',C(.304,.473,a),.017,'x',.014);
    }
    return;
  }
  if(key==='guard'){
    // The upper bow bends around the lamp guards and terminates on the
    // shoulder strips. The lower tube clears the existing towing eyes.
    bar('steel',[[-1.554,-3.462,1.606],[-1.361,-4.144,1.775],[-1.146,-4.393,1.775],
      [1.146,-4.393,1.775],[1.361,-4.144,1.775],[1.554,-3.462,1.606]],.046,.155,12);
    bar('steel',[[-1.318,-4.17,1.754],[-1.206,-4.245,1.314],[-1.061,-4.245,1.245],
      [1.061,-4.245,1.245],[1.206,-4.245,1.314],[1.318,-4.17,1.754]],.041,.121,12);
    for(const s of sides){
      const P=(u,y,z)=>[s*u,y,z];
      const v=P(1.544,-3.488,1.59);
      box('trim',v,[.104,.191,.167],.023,[0,0,s*.369]);
      for(const k of sides)bolt('alloy',P(1.602-.021*k,-3.488+.048*k,1.588),.016,'x',.022);
      bar('ink',[P(.559,-4.102,1.583),P(.559,-4.353,1.579),P(.559,-4.397,1.772)],.038,.052,10);
      rod('ink',P(.559,-4.353,1.584),P(.559,-4.246,1.242),.038,10);
      box('steel',P(.559,-4.123,1.591),[.133,.054,.143],.012);
      for(const k of sides){
        cyl('alloy',P(.559+.054*k,-4.393,1.775),.055,.042,'x',12);
        bolt('alloy',P(.559+.041*k,-4.151,1.628),.012,'y',.012);
      }
      for(const u of [.231,.851])cyl('gasket',P(u,-4.245,1.245),.053,.114,'x',12);
      for(let j=0;j<3;j++){
        const x=.781+j*.145;
        rod('trim',P(x,-4.245,1.253),P(x,-4.393,1.766),.018,8);
      }
      cyl('trim',P(.98,-4.393,1.775),.052,.216,'x',12);
    }
    box('trim',[0,-4.324,1.474],[1.053,.072,.062],.015,[.27,0,0]);
    box('steel',[0,-4.346,1.485],[.822,.052,.045],.012,[.27,0,0]);
    return;
  }
  if(key==='lamps'){
    // A separate cradle fixed to the bumper, clear of the optional guard.
    box('ink',[0,-4.154,1.597],[.559,.076,.128],.018);
    box('steel',[0,-4.185,1.787],[.877,.109,.063],.012);
    for(const s of sides){
      const x=s*.252,z=1.995,P=(dx,y,dz)=>[x+dx,y,z+dz];
      const disc=(m,y,r,l,r2=r)=>cyl(m,[x,y,z],r,l,'y',24,r2);
      box('trim',[s*.171,-4.172,1.703],[.065,.068,.142],.009,[-.115,0,0]);
      for(const k of sides)bolt('alloy',[s*.171+k*.055,-4.198,1.596],.018,'y',.022);
      bar('steel',[P(-.168,-4.189,.012),P(-.168,-4.189,-.163),P(.168,-4.189,-.163),P(.168,-4.189,.012)],.017,.041,7);
      box('trim',P(0,-4.188,-.159),[.149,.074,.053],.009);
      disc('trim',-4.154,.152,.117,.103);
      disc('gasket',-4.236,.156,.054);
      disc('alloy',-4.267,.154,.018);
      disc('glass',-4.281,.138,.016);
      disc('lamp',-4.293,.119,.012);
      torus('bright',P(0,-4.296,0),.122,.009,'y',24,5);
      disc('bright',-4.303,.046,.017);
      disc('lamp',-4.312,.038,.007);
      for(const k of sides){
        cyl('steel',P(k*.154,-4.181,0),.032,.062,'x',10);
        bolt('alloy',P(k*.191,-4.181,0),.026,'x',.018);
        for(let j=0;j<3;j++){
          const u=.061+.022*j;
          box('bright',P(u*k,-4.303,0),[.006,.008,2*Math.sqrt(.119*.119-u*u)],.002);
        }
      }
      bar('rubber',[P(0,-4.107,-.033),P(-s*.083,-4.091,-.051),P(-s*.136,-4.104,-.185),
        P(-s*.117,-4.144,-.304),P(-s*.122,-4.155,-.376)],.011,.036,6);
    }
    return;
  }
  if(key==='rack'){
    if(cut)return;
    const R=variant==='apc'?2.723:2.245;
    // The raised carrier bridges the two hatch coamings. Mounting feet
    // sit on outer hardpoints and leave a continuous air gap over the vents.
    const Y=2.573,W=.987,L=.516,T=R+.327,Z=T+.048;
    for(const s of sides){
      for(const v of sides){
        const x=s*(live?.925:1.083),y=Y+v*.407;
        if(live)box('alloy',[x,y,R+.154],[.067,.095,.102],.006);
        box('steel',[x,y,R+.226],[.081,.123,.099],.009);
        box('trim',[x,y,R+.267],[.115,.145,.069],.009);
        bolt('bright',[x+s*.058,y,R+.267],.018,'x',.016);
      }
      box('trim',[0,Y+s*.407,T-.029],[live?2.004:2.25,.075,.069],.011);
      box('ink',[s*.944,Y,T+.05],[.097,1.057,.094],.013);
      // Rounded outer rails enclose both strapped cases.
      bar('steel',[[s*W,Y-L,T+.032],[s*W,Y-L,T+.239],[s*W,Y+L,T+.239],[s*W,Y+L,T+.032]],.022,.066);
      bar('steel',[[-W,Y+s*L,T+.111],[-.888,Y+s*L,T+.15],[.888,Y+s*L,T+.15],[W,Y+s*L,T+.111]],.019,.05);
      for(const j of sides)rod('steel',[s*W,Y+j*.168,T+.053],[s*W,Y+j*.168,T+.24],.015,7);
    }
    for(let i=0;i<12;i++)box('alloy',[-.825+i*.15,Y,T+.025],[.108,.983,.046],.005);
    for(const s of sides){
      const x=.442*s,h=s>0?.297:.42,m=s===1?'olive':'trim';
      box(m,[x,Y,Z+h/2],[.761,.817,h],.043);
      box('ink',[x,Y,Z+h-.055],[.78,.832,.029],.008);
      box(m,[x,Y,Z+h-.008],[.782,.835,.066],.021);
      for(const v of sides){
        for(const j of sides){
          box('steel',[x+v*.349,Y+j*.374,Z+h*.433],[.083,.091,h-.068],.012);
          box('alloy',[x+v*.192,Y+j*.424,Z+h-.077],[.072,.022,.097],.008);
        }
        box(m,[x+v*.135,Y,Z+h+.038],[.079,.717,.038],.011);
        // Fabric straps over the top, buckles and attachment points.
        const u=x+v*.289;
        box('gasket',[u,Y,Z+h+.036],[.054,.858,.022],.006);
        for(const j of sides){
          box('gasket',[u,Y+j*.425,Z+h/2],[.054,.021,h+.076],.005);
          box('alloy',[u,Y+j*.444,Z+h*.515],[.084,.034,.079],.009);
          box('steel',[u,Y+j*.463,Z+h*.515],[.048,.013,.043],.004);
          box('steel',[u,Y+j*.43,Z-.03],[.082,.054,.043],.006);
        }
      }
      bar('steel',[[x,Y-.103,Z+h+.024],[x,Y-.103,Z+h+.069],[x,Y+.103,Z+h+.069],[x,Y+.103,Z+h+.024]],.014,.022);
    }
    return;
  }
  if(key==='supplies'){
    // The panniers are mounted to the rear bumper, outboard of the doors.
    for(const s of sides){
      const X=1.336*s,P=(u,y,z)=>[X+s*u,y,z],m=s===1?'olive':'ivory';
      box('steel',P(-.138,3.833,1.561),[.126,.073,.133],.012);
      for(const k of sides)bolt('alloy',P(-.138+k*.039,3.875,1.544),.016,'y',.022);
      box('trim',P(-.138,3.891,1.644),[.075,.072,.171],.008,[-.334,0,0]);
      for(const q of [-.176,-.099])plate('steel',[P(q,3.862,1.576),P(q,4.145,1.702),P(q,3.893,1.702)],[s*.017,0,0]);
      bar('ink',[P(.21,4.098,1.717),P(.21,3.962,1.625),P(.055,3.869,1.589),P(-.125,3.85,1.565)],.024,.033,7);
      box('steel',P(0,4.004,1.724),[.535,.401,.053],.012);
      box('ink',P(0,4.014,1.766),[.523,.365,.058],.015);
      box(m,P(0,4.013,1.996),[.49,.332,.445],.038);
      box('gasket',P(0,4.013,2.18),[.514,.351,.031],.009);
      box(m,P(0,4.013,2.232),[.518,.366,.089],.022);
      for(let k=0;k<4;k++)box(m,P(-.153+k*.102,4.184,1.98),[.056,.022,.265],.008);
      for(const v of sides){
        box('ink',P(v*.212,4.011,2.277),[.046,.386,.017],.004);
        for(const j of sides)box('trim',P(v*.212,4.011+j*.19,2.021),[.044,.019,.517],.004);
        box('alloy',P(v*.111,4.212,2.17),[.069,.037,.103],.006);
        box('gasket',P(v*.111,4.234,2.17),[.04,.015,.057],.003);
      }
      bar('steel',[P(-.08,4.025,2.271),P(-.08,4.025,2.335),P(.08,4.025,2.335),P(.08,4.025,2.271)],.017,.029);
      bar('trim',[P(-.257,3.85,1.753),P(-.257,3.85,2.011),P(-.257,4.231,2.011),
        P(.257,4.231,2.011),P(.257,3.85,2.011),P(.257,3.85,1.753)],.015,.043);
      box('red',P(0,4.211,1.759),[.243,.024,.044],.007);
    }
  }
}

globalThis.PPKGeometry.builders.armor=(g,run,id,key,cut,low)=>{
  if(!key)return buildArmor(g,id,low,cut);
  if(g.access==='all'){
    if(key==='rack'){
      const z=id==='apc'?2.723:2.245;
      return g.hinge([0,3.299,z+.088],'x',-1.719,()=>armorPart(g,id,key,false,low),'engine');
    }
    if(key==='optics'||key==='rescue')return armorPart(g,id,key,false,low);
  }
  if(g.access&&key==='power')armorPart(g,id,key,false,low);
  return armorPart(g,id,key,cut,low);
};
})();

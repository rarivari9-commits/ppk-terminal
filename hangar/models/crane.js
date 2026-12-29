(() => {
'use strict';
// Polar recovery vehicle, 8x8, in road configuration. Units are metres.
// Both levels share the same silhouettes, stance and attachment points.
// The cab-over tilts forward as a unit. The front protection, lamps and
// optional rack share its trunnions. Driveline, steps and stacks stay put.
function movable(g,key){return g.access==='all'||g.access===key;}
function onCab(g,draw){
 if(movable(g,'engine'))g.hinge([0,-4.62,1.06],'x',1.125,draw,'engine');
 else draw();
}
function onDoor(g,s,draw){
 // The driver leaf rotates in cab coordinates, including its accessory skin.
 onCab(g,()=>{
   if(g.access==='all'||s<0&&g.access==='cab')g.hinge([s*1.482,-4.47,1.83],'z',-s*1.324,draw,s<0?'cab':'passenger');
   else draw();
 });
}
function onGate(g,s,draw){
 if(movable(g,'rear'))g.hinge([s*1.468,4.925,2.035],'z',-s*2.087,draw,'rear');
 else draw();
}
function buildCrane(g,low=false,cut=false){
 const all=g.access==='all',entry=movable(g,'cab'),service=movable(g,'engine'),loading=movable(g,'rear');
 if(g.access)cut=false;
 const {plate,quad,rnd,bolt,torus}=g, S=[-1,1], pi=Math.PI;
 // Retain broad cushion and case bevels when rotating the open section.
 const box=(m,p,d,b,r)=>g.box(m,p,d,low&&!(cut&&b>=.025)?0:b,r);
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
   if(low){
     for(let j=0;j<24;j++){
       const u=j*pi/12;
       box('tread',at(0,.708,u),[.526,.044,.116],0,[u,j%2?.105:-.105,0]);
     }
     torus('alloy',at(.285),.346,.014,'x',18,4);
     cyl('alloy',at(.334),.144,.021,'x');
     cyl('steel',at(.35),.123,.022,'x');
     return;
   }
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
   // Rubber mould nibs and recessed valve
   for(let j=0;j<20;j++){
     let a=j*pi/10;
     box('ink',at(.293,.521,a),[.007,.043,.012],0,[a,.16,0]);
   }
   bar('gasket',at(.282,.307,.053),at(.349,.298,.05),.012);
   if(spare)cyl('ink',at(.373),.055,.03,'x');
 }
 // In inspection mode, the shell is replaced by a section, retaining the
 // metal cut edge, footwells, wiring bulkhead, controls and bed beneath it.
 function cockpit(){
   // The centre engine tunnel is open for service. Keep the two footwells
   // and the return flanges of the floor around the opening.
   if(all){
     // The fixed engine stays between the cab floor rails. Its rear flange
     // needs 2.313 m of radial clearance from the front trunnions.
     for(const s of S){
       box('steel',[s*.899,-3.42,1.698],[1.042,2.255,.024],.012);
       box('ink',[s*.389,-3.058,1.989],[.028,1.438,.576],.008);
       box('trim',[s*.397,-3.061,1.72],[.05,1.438,.021],.006);
       for(let j=0;j<5;j++)box('trim',[s*1.085,-4.305+j*.44,1.676],[.601,.075,.019],.007);
       // Uprights on the bumper side of the crossmember, clear of the engine tray.
       skin('steel',s,.758,[[-4.681,1.038],[-4.59,1.038],[-4.598,1.768],[-4.639,1.681]],.065);
     }
     box('steel',[0,-4.164,1.698],[.762,.762,.024],.007);
     box('ink',[0,-3.785,1.979],[.757,.024,.611],.005);
     box('gasket',[0,-3.06,2.288],[.8,1.431,.022],.008);
     for(let j=0;j<8;j++)box('trim',[0,-3.677+.176*j,2.275],[.661,.064,.005],.002);
   }else{
     for(const s of S){
       box('steel',[s*.90275,-3.42,1.656],[1.0355,2.26,.108],.012);
       box('ink',[s*.376,-3.116,1.663],[.028,1.348,.15],.006);
       box('alloy',[s*.379,-3.116,1.747],[.048,1.354,.022],.005);
       if(!low)for(let j=0;j<7;j++)bolt('steel',[s*.379,-3.743+j*.209,1.764],.014);
     }
     for(const [y,d] of [[-4.165,.77],[-2.37,.16]])box('steel',[0,y,1.656],[.771,d,.108],.007);
     for(const y of [-3.775,-2.455])box('trim',[0,y,1.676],[.752,.034,.127],.005);
   }
   if(entry){
     // The insulated tunnel cover is lowered for driving.
     if(!all)box('gasket',[0,-3.092,2.011],[.725,1.316,.556],.054);
     box('seat',[0,-3.092,2.295],[.698,1.29,.041],.017);
     box('rubber',[0,-3.053,2.321],[.554,.57,.018],.008);
     for(const s of S){
       cyl('ink',[s*.154,-2.594,2.319],.082,.021);
       torus('trim',[s*.154,-2.594,2.334],.081,.012,'z',20,6);
     }
   }else g.stock('power',()=>craneEngine(g,false,low));
   box('paint',[0,-4.485,2.026],[all?2.676:2.84,.13,.652],.021);
   box('trim',[0,-4.43,2.355],[all?2.659:2.84,.239,.038],.017);
   box('paint',[0,all?-2.315:-2.337,1.974],[2.841,all?.05:.094,.544],.013);
   box('trim',[0,-2.337,2.252],[2.841,all?.084:.108,.023],.007);
   box('ink',[0,-4.223,2.006],[2.643,.421,.543],.044);
   box('trim',[0,-4.21,2.254],[all?2.601:2.749,.49,.133],.047);
   box('seat',[0,-4.308,2.318],[2.596,.206,.038],.013);
   if(!low)for(let j=0;j<26;j++)box('ink',[-1.213+j*.097,-4.296,2.34],[.043,.114,.008],.002);
   for(const s of S){
     const x=s*.808;
     if(!entry||s>0&&!all){
     box('paint',[s*1.371,-3.404,1.786],[.102,2.042,.195],.014);
     box('trim',[s*1.371,-3.404,1.891],[.111,2.042,.029],.007);
     }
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
     box('ink',[s*(all?.811:.713),-2.402,2.026],[.809,.078,.312],.024);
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
     if(!low)for(let i=0;i<8;i++){
       let a=-.69+i*.632;
       mark('light',x+.054*Math.cos(a),-3.825,2.312+.054*Math.sin(a),.008,.007,.009);
     }
     bar('danger',[x,-3.818,2.312],[x+.038,-3.818,2.337],.006,6);
   }
   bar('ink',[-.808,-4.096,2.048],[-.808,-3.607,2.375],.069);
   torus('gasket',[-.808,-3.605,2.375],.216,.026,'y',low?14:32,low?5:10);
   for(const a of [0,pi,1.5*pi])bar('seat',[-.808,-3.603,2.375],[-.808+.216*Math.cos(a),-3.603,2.375+.216*Math.sin(a)],.025);
   cyl('steel',[-.808,-3.585,2.375],.081,.059,'y');
   cyl('ink',[-.808,-3.549,2.375],.037,.018,'y');
   for(let j=0;j<3;j++)box('rubber',[-.977+j*.162,-3.875,1.815],[.094,.157,.025],.007,[-.28,0,0]);
   // Radio stack, navigator screen, selectors and gear lever
   box('trim',[0,-3.94,1.936],[.622,.248,.444],.032);
   box('ink',[0,-3.944,2.268],[.828,.231,.401],.03);
   mark('screen',-.11,-3.826,2.292,.404,.22);
   for(let j=0;j<4;j++)mark('glass',-.156,-3.82,2.354-j*.041,.242-j*.034,.013);
   for(let j=0;j<3;j++)for(let k=0;k<4;k++)box(j===2&&k===1?'danger':'seat',[.152+.06*k,-3.807,2.218+j*.069],[.041,.051,.041],.007);
   box('gasket',[0,-3.896,2.037],[.528,.177,.142],.023);
   for(let j=0;j<5;j++){
     cyl(j===4?'danger':'alloy',[-.066+j*.082,-3.798,2.047],.027,.026,'y',10);
     mark(j===0?'amber':'ink',-.066+j*.082,-3.802,1.998,.043,.018);
   }
   bar('alloy',[-.203,-3.83,2.036],[-.273,-3.693,2.345],.017);
   cyl('ink',[-.273,-3.693,2.345],.036,.068);
   box('gasket',[.808,-3.949,2.193],[.558,.099,.272],.021);
   mark('screen',.808,-3.894,2.193,.467,.206,.016);
   for(let j=0;j<5;j++)mark('glass',.734,-3.883,2.254-j*.031,.223-j*.02,.01);
   if(entry){
     // The front window has an inner face and rubber bead of its own.
     for(const [m,w,h,t] of [['gasket',2.694,.917,.037],['glass',2.61,.827,.048],['ink',.044,.894,.057]])
       box(m,[0,-4.257+.81*t,2.756-.587*t],[w,.014,h],.005,[slope,0,0]);
     bar('ink',[0,-3.948,3.027],[0,-3.853,2.911],.019,9);
     box('gasket',[0,-3.834,2.912],[.361,.065,.132],.019);
     box('alloy',[0,-3.794,2.912],[.324,.018,.105],.007);
     // Inner headlining, cab light, upper parcel bin and sun visors.
     box('seat',[0,-3.091,3.187],[2.726,1.511,.046],.02);
     box('ink',[0,-3.172,3.145],[.419,.28,.053],.016);
     box('light',[0,-3.172,3.113],[.258,.17,.014],.006);
     box('seat',[0,-3.841,3.064],[2.647,.182,.182],.031);
     for(const s of S){
       box('trim',[s*.738,-3.857,2.967],[.996,.256,.024],.01,[.146,0,0]);
       for(let j=0;j<7;j++)mark('ink',s*(.179+j*.037),-3.744,3.053,.019,.082);
       if(s<0||all)continue;
       skin('ink',s,1.392,[[-4.31,2.32],[-3.822,3.038],[-2.85,3.038],[-2.85,2.32]],.018);
       skin('glass',s,1.386,[[-4.218,2.378],[-3.774,2.98],[-2.942,2.98],[-2.942,2.378]],.005);
       box('seat',[s*1.384,-3.553,2.122],[.068,1.483,.381],.033);
       box('trim',[s*1.323,-3.488,2.145],[.071,.685,.082],.029);
     }
     return;
   }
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
   // Keep the bed runners under inventory loads.
   g.stock('cargo',()=>{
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
   });
 }

 // The two drop-side doors swing outboard. Both faces have formed ribs,
 // weather seals and recessed handles. The panel inner skin clears the
 // last row of cargo, and the optional lockers bolt to the moving leaves.
 function rearGate(){
   // Rails inside the folded canvas envelope. Keep the 2.5 m cargo lane
   // and the 100 mm clearance past the first/last rows unobstructed.
   box('steel',[0,1.061,2.227],[2.67,.063,.335],.012);
   for(const z of [2.148,2.237,2.326])
     box('trim',[0,1.094,z],[2.563,.017,.041],.007);
   box('alloy',[0,1.061,2.401],[2.694,.073,.031],.007);
   for(const s of S){
     box('steel',[s*1.342,all?2.922:2.942,2.151],[.058,all?3.632:3.672,.209],.012);
     box('alloy',[s*1.331,all?2.906:2.936,2.384],[.061,all?3.658:3.718,.042],.008);
     for(let j=0;j<=5;j++){
       const y=1.142+(all?.704:.72)*j;
       box('trim',[s*1.351,y,2.233],[.074,.069,.321],.008);
       box('steel',[s*1.392,y,2.127],[.031,.127,.148],.009);
       for(const z of [2.104,2.172])punct(s*1.413,y,z,.014);
       if(j<5){
         box('trim',[s*1.379,y+.357,2.161],[.024,.596,.07],.009);
         box('stripe',[s*1.396,y+.357,2.161],[.011,.347,.036],.004);
       }
     }
     box('trim',[s*1.441,4.838,2.228],[.085,.106,.445],.011);
     box('alloy',[s*1.441,4.845,2.459],[.086,.108,.023],.007);
     for(const z of [2.115,2.358]){
       cyl('steel',[s*1.468,4.925,z],.025,.136,'z',14);
       cyl('bright',[s*1.468,4.925,z],.016,.156,'z',14);
       box('steel',[s*1.452,4.891,z+(all?.047:0)],[.077,.057,all?.029:.091],.008);
     }
     onGate(g,s,()=>{
       box('trim',[s*.698,4.823,2.264],[1.377,.075,.357],.015);
       box('steel',[s*.698,4.823,2.454],[1.384,.088,.034],.008);
       for(const t of S){
         const y=4.823+t*.044;
         for(let j=0;j<3;j++){
           const x=s*(.267+j*.428);
           box('ink',[x,y,2.262],[.391,.019,.195],.014);
           box('steel',[x,y+t*.014,2.262],[.357,.021,.162],.01);
           for(let k=0;k<2;k++)box('alloy',[x,y+t*.027,2.23+k*.065],[.266,.011,.017],.004);
         }
         box('stripe',[s*.712,y+t*.006,2.401],[1.262,.025,.023],.004);
       }
       for(const z of [2.115,2.358]){
         box('alloy',[s*1.391,4.91,z],[.135,.038,.045],.009);
         box('steel',[s*1.351,4.879,z],[.076,.05,.058],.011);
         bolt('ink',[s*1.341,4.923,z],.015,'y');
       }
       box('gasket',[s*.045,4.823,2.257],[.062,.087,all?.344:.355],.012);
       box('alloy',[s*.045,4.891,2.251],[.045,.044,.135],.011);
       bar('ink',[s*.044,4.915,2.27],[s*.151,4.915,2.334],.012);
       for(const x of [.18,.87,1.23])for(const z of [2.108,2.423])
         bolt('alloy',[x*s,4.867,z],.013,'y');
     });
   }
 }
 // Backbone and twin chassis rails
 box('ink',[0,all?.109:.015,1.274],[1.68,all?9.242:9.43,.44],.052);
 for(const y of axles){
   cyl('steel',[0,y,tireZ],.145,2.1,'x');
   if(!low)cyl('ink',[0,y,tireZ],.255,.57,'x');
   for(const s of S){
     g.stock('terrain',()=>wheel(s,1.191,y,tireZ));
     if(!low){
       box('ink',[s*.725,y,.96],[.176,1.31,.102],.02);
       bar('steel',[s*.715,y,.77],[s*.715,y-.265,1.23],.078);
       bar('steel',[s*.715,y,.77],[s*.715,y+.265,1.23],.078);
     }
   }
 }
 for(const s of S){
   box('steel',[s*.678,all?.102:.036,1.067],[.161,all?9.228:9.36,.196],.023);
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
 if(cut||service){
   for(const s of S)box('ink',[s*.612,-2.564,1.517],[.459,4.055,.186],.012);
   for(const [y,d] of [[-4.186,.811],[-1.493,1.913]])box('ink',[0,y,1.517],[.774,d,.186],.01);
 }else box('ink',[0,-2.564,1.517],[1.683,4.055,.186],.025);
 // Chamfered cab shell. The glazing follows the same rake on front and side.
 const floor=all?1.622:1.602;
 const roof=[[-4.55,floor],[-4.55,2.352],[-3.964,3.16],[-3.848,3.225],[-2.29,3.225],[-2.29,floor]];
 const slope=-Math.atan2(.586,.808);
 if(cut||entry)onCab(g,cockpit);
 if(service){
   g.stock('power',()=>craneEngine(g,false,low));
   // Longitudinal engine cradle and retained hoses. The cab swings clear of
   // these, leaving the power pack in place between the original rails.
   for(const s of S){
     const lift=all?-.046:0;
     box('steel',[s*.402,-3.117,1.607+lift],[.086,1.425,.157],.011);
     box('alloy',[s*.402,-3.117,1.695+lift],[.105,1.409,.027],.008);
     for(let i=0;i<7;i++)bolt('bright',[s*.405,-3.744+i*.208,1.717+lift],.018);
     box('ink',[s*.602,-3.129,1.617],[.264,1.222,.036],.01);
     for(let i=0;i<3;i++)rail(i===1?'rust':'trim',[[s*(.484+i*.058),-3.726,1.626],[s*(.484+i*.058),-3.658,1.678+lift],[s*(.512+i*.058),-3.233,1.678+lift],[s*(.512+i*.058),-2.502,1.678+lift],[s*.54,-2.349,1.597]],.021);
     for(const y of [-3.519,-2.687])box('alloy',[s*.565,y,1.701+lift],[.177,.049,.022],.008);
     cyl('steel',[s*.721,-4.62,1.06],.069,.34,'x',18);
     cyl('alloy',[s*.721,-4.62,1.06],.043,.386,'x',18);
     punct(s*.927,-4.62,1.06,.023);
   }
   box('steel',[0,-3.992,1.631],[1.359,.354,.047],.014);
   for(let j=0;j<20;j++)box('grille',[-.562+j*.059,-3.992,1.661],[.03,.244,.017],.006);
 }
 if(!cut)onCab(g,()=>{
 // Four cross sections turn the cab corners over a 44 mm rolled edge.
 const inset=[[-4.506,1.646],[-4.506,2.338],[-3.933,3.126],[-3.836,3.181],[-2.334,3.181],[-2.334,1.646]];
 const cab=[-1.42,-1.376,1.376,1.42].map((x,i)=>(i===0||i===3?inset:roof).map(([y,z])=>[x,y,z]));
 const caps=[0,1,2,3,4,5];
 if(!entry)g.poly('paint',cab[0],[caps]);
 else for(const s of all?S:[-1]){
   // Leave the actual opening free. The header follows the windscreen rake.
   const border=[[-4.448,1.66],[-4.448,2.347],[-3.892,3.134],[-2.75,3.134],[-2.75,1.66]];
   const outside=[...inset.slice(0,4),[-2.75,3.181],[-2.334,3.181],[-2.334,1.646],[-2.75,1.646]];
   const inside=[...border.slice(0,3),[-3.836,3.134],border[3],[-2.71,3.134],[-2.71,1.66],border[4]];
   for(let j=0;j<outside.length;j++){
     const k=(j+1)%outside.length;
     skin('paint',s,1.42,[outside[j],outside[k],inside[k],inside[j]],-.079);
   }
   skin('paint',s,1.42,[[-2.75,1.66],[-2.75,3.134],[-2.71,3.134],[-2.71,1.66]],-.079);
   rail('gasket',[...border,border[0]].map(([y,z])=>[s*1.391,y,z]),.015);
   box('steel',[s*1.37,-2.741,2.193],[.095,.035,.126],.009);
   rail('alloy',[[s*1.354,-2.75,2.172],[s*1.354,-2.79,2.172],[s*1.354,-2.79,2.214],[s*1.354,-2.75,2.214]],.009);
   for(const z of [1.92,2.156]){
     box('steel',[s*1.445,-4.494,z],[.071,.041,.09],.007);
     cyl('alloy',[s*1.482,-4.47,z],.02,.108,'z',12);
   }
   box('trim',[s*1.36,-3.578,1.66],[.115,1.591,.034],.008);
   for(let j=0;j<18;j++)box('alloy',[s*1.361,-4.267+.081*j,1.681],[.092,.028,.009],.003);
 }
 if(!all)g.poly('paint',cab[3],[[...caps].reverse()]);
 for(let i=1;i<4;i++)for(let j=0;j<6;j++){
   if(service&&i===2&&j===5)continue;
   if(entry&&i===2&&(j===0||j===5))continue;
   const k=(j+1)%6;
   quad('paint',[cab[i-1][j],cab[i][j],cab[i][k],cab[i-1][k]]);
 }
 if(service&&!all){
   // Recessed centre tunnel inside the raised cab, with an insulated liner.
   for(const s of S){
     box('ink',[s*.913,-3.42,1.739],[.926,2.252,.058],.018);
     box('steel',[s*.445,-3.065,1.991],[.032,1.514,.772],.013);
     for(let j=0;j<5;j++)box('trim',[s*.984,-4.305+j*.44,1.695],[.745,.075,.039],.011);
     skin('steel',s,.758,[[-4.68,1.062],[-4.51,1.033],[-4.318,1.646],[-4.516,1.646]],.065);
   }
   box('ink',[0,-4.194,1.739],[.903,.704,.058],.016);
   for(const s of S)box('ink',[s*1.367,-3.42,1.662],[.031,2.256,.124],.009);
   box('steel',[0,-3.834,1.992],[.886,.041,.774],.011);
   box('tread',[0,-3.064,2.376],[.879,1.504,.061],.017);
   for(let j=0;j<8;j++)box('ink',[0,-3.731+.176*j,2.338],[.812,.076,.022],.009);
 }
 box('steel',[0,-3.104,3.248],[2.844,1.64,.073],.03);
 box('paint',[0,-3.092,3.322],[2.665,1.356,.12],.051);
 const pane=(m,x,t,w,h,d)=>box(m,[x,-4.257-.81*t,2.756+.587*t],[w,d,h],.016,[slope,0,0]);
 pane('gasket',0,.01,2.74,.923,.057);
 pane('glass',0,.043,2.633,.822,.019);
 pane('ink',0,.058,.033,.85,.015);
 if(!low){
   for(const s of S){
     pane('steel',s*1.336,.04,.019,.857,.013);
     box('gasket',[s*1.109,-4.554,2.302],[.108,.047,.075],.02);
     cyl('alloy',[s*1.109,-4.586,2.303],.025,.035,'y',10);
     box('ink',[s*.678,-3.975,3.121],[1.271,.038,.071],.013,[slope,0,0]);
   }
 }
 box('steel',[0,-3.968,3.197],[2.905,.215,.085],.027);
 });
 onCab(g,()=>{
 box('grille',[0,-4.568,1.924],[1.811,.075,.458],.033);
 for(let j=0;j<6;j++)mark('steel',0,-4.614,1.749+j*.068,1.761,.024,.035);
 if(!low){
   for(let j=-2;j<=2;j++)mark('ink',j*.344,-4.628,1.932,.027,.41,.018);
   // Vent fins sit behind a protective grille, with a bright outer lip.
   for(let j=0;j<20;j++)mark('ink',-.826+j*.087,-4.606,1.924,.012,.399,.007);
   for(const t of S)mark('alloy',0,-4.618,1.924+.215*t,1.769,.015,.025);
   for(const s of S){
     if(!cut){
     const x=.678*s;
     rail('ink',[[x+.4*s,-4.55,2.309],[x+.4*s,-4.595,2.309],[x+.4*s,-4.59,2.429],[x-.2*s,-4.453,2.598]],.018);
     box('ink',[x-.056*s,-4.435,2.618],[1.042,.027,.044],.008,[slope,0,.003*s]);
     }
     for(let j=0;j<4;j++)mark('ink',s*(.17+.162*j),-4.553,2.242,.119,.024);
   }
 }
 });
 // Reflective striped plates inlaid in both bumpers
 function hazard(x,y,z,dir){
   mark('light',x,y,z,.382,.318,.029);
   for(let i=-1;i<=1;i++){
     const u=i*.113;
     box('danger',[x+u,y+.018*dir,z],[.06,.009,.294],0,[0,.36*Math.sign(x),0]);
   }
 }
 for(const a of S){
   const bumper=()=>{
   const y=a*4.797;
   box('steel',[0,y,1.337],[3.102,.362,.476],.063);
   box('ink',[0,y+a*.119,1.139],[2.945,.162,.148],.023);
   mark('rubber',0,y+a*.184,1.337,1.534,.212,.031);
   if(!low){
     // Recessed fairlead with two horizontal rollers and replaceable guides.
     mark('grille',0,y+a*.208,1.337,.542,.18,.033);
     for(const t of S){
       cyl('alloy',[0,y+a*.231,1.337+.056*t],.022,.416,'x',10);
       cyl('steel',[t*.226,y+a*.243,1.337],.026,.127,'z',10);
       box('steel',[t*.274,y+a*.22,1.337],[.073,.099,.196],.01);
       for(const f of S)bolt('alloy',[t*.274,y+a*.272,1.337+.055*f],.016,'y');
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
     box('ink',[x-s*.559,y+a*.21,1.172],[.134,.144,.171],.016);
     torus('danger',[x-s*.559,y+a*.278,1.094],.07,.02,'y',low?10:18,low?4:7);
     if(!low){
       for(let j=-2;j<=2;j++)mark('ink',x+j*.106,y+a*.251,1.359,.012,.242,.017);
       for(const t of S){
         mark('steel',x,y+a*.236,1.36+t*.121,.53,.019,.053);
         for(const u of S)bolt('alloy',[x+u*.232,y+a*.266,1.36+t*.121],.013,'y');
       }
     }
   }
   };
   if(a<0)onCab(g,bumper);else bumper();
 }
 box('ink',[0,all?-4.065:-4.155,1.366],[2.542,all?.871:1.051,.484],.041);
 for(const s of S){
   if(!cut)onDoor(g,s,()=>{
   skin('gasket',s,1.42,[[-4.448,1.66],[-4.448,2.347],[-3.892,3.134],[-2.75,3.134],[-2.75,1.66]],.016);
   skin('paint',s,1.436,[[-4.422,1.686],[-4.422,2.347],[-3.875,3.106],[-2.781,3.106],[-2.781,1.686]],.024);
   skin('ink',s,1.46,[[-4.35,2.327],[-3.845,3.05],[-2.881,3.05],[-2.881,2.327]],.024);
   skin('glass',s,1.484,[[-4.236,2.385],[-3.805,2.995],[-2.939,2.995],[-2.939,2.385]],.01);
   skin('ivory',s,1.461,[[-4.418,1.686],[-4.418,1.999],[-3.789,1.686]]);
   box('ink',[1.484*s,-2.996,2.172],[.061,.193,.07],.019);
   });
   box('ink',[s*1.35,-4.221,1.426],[.172,.727,.347],.029);
   box('steel',[s*1.455,all?-4.156:-4.22,1.57],[.24,all?.678:.806,.078],.014);
   for(let i=0;i<2;i++)box('alloy',[s*1.45,-4.22,1.083+i*.237],[.226,.712,.06],.014);
   for(const y of [-4.538,-3.91])box('steel',[s*1.422,y,1.252],[.083,.052,.418]);
   if(cut)continue;
   onDoor(g,s,()=>{
   if(entry&&(s<0||all)){
     // Inner door card and twist latch move with the glazing, not the pillar.
     skin('trim',s,1.418,[[-4.393,1.713],[-4.393,2.336],[-3.871,3.098],[-2.803,3.098],[-2.803,1.713]],-.042);
     skin('gasket',s,1.375,[[-4.35,2.327],[-3.845,3.05],[-2.881,3.05],[-2.881,2.327]],-.009);
     skin('glass',s,1.365,[[-4.236,2.385],[-3.805,2.995],[-2.939,2.995],[-2.939,2.385]],-.008);
     box('seat',[s*1.354,-3.574,2.078],[.052,1.449,.382],.024);
     box('ink',[s*1.303,-3.47,2.116],[.097,.66,.077],.022);
     box('gasket',[s*1.327,-3.042,2.188],[.053,.219,.098],.018);
     box('alloy',[s*1.29,-3.048,2.197],[.038,.171,.035],.009,[.153,0,0]);
     rail('alloy',[[s*1.338,-3.47,2.144],[s*1.268,-3.463,2.173],[s*1.275,-3.256,2.172],[s*1.334,-3.239,2.147]],.013);
     box('ink',[s*1.325,-3.569,1.982],[.049,.747,.123],.012);
     const speaker=all?-3.767:-4.094;
     cyl('gasket',[s*1.314,speaker,2.063],.136,.056,'x',24);
     cyl('grille',[s*1.276,speaker,2.063],.112,.022,'x',24);
     torus('alloy',[s*1.263,speaker,2.063],.111,.007,'x',24,6);
     for(let j=-4;j<=4;j++)box('trim',[s*1.259,speaker,2.063+.021*j],[.008,2*Math.sqrt(.011-.000441*j*j),.009]);
     for(const z of [1.92,2.156])box('steel',[s*1.47,-4.426,z],[.042,.084,.049],.01);
   }
   // Rear-view mirror and three-point support
   rail('ink',[[s*(all?1.453:1.41),all?-3.844:-4.065,all?3.067:3.146],[s*1.662,-4.294,3.122],[s*1.688,-4.376,2.356],[s*1.43,-4.381,2.272]],.025);
   box('ink',[s*1.691,-4.359,2.769],[.227,.144,.415],.045);
   box('alloy',[s*1.691,-4.278,2.769],[.193,.022,.351],.01);
   box('ink',[s*1.692,-4.38,2.482],[.19,.137,.137],.014);
   box('alloy',[s*1.692,-4.309,2.482],[.154,.013,.105],.006);
   box('amber',[s*1.768,-4.429,2.721],[.056,.011,.071],.005);
   box('steel',[s*1.494,-3.7,2.705],[.026,.03,.624]);
   if(!low){
     for(const z of [2.614,2.912])box('trim',[s*1.688,-4.435,z],[.18,.024,.021],.006);
     box('trim',[s*1.464,-3.377,3.093],[.057,1.138,.048],.013);

     // Recessed horizontal door swage and recessed latch surround
     box('ivory',[s*1.46,-3.667,1.915],[.012,1.019,.024],.005);
     box('light',[s*1.46,-3.667,1.942],[.012,1.019,.021],.005);
     box('steel',[s*1.464,-2.996,2.172],[.027,.255,.113],.012);
     cyl('alloy',[s*1.476,-2.944,2.076],.021,.03,'x',12);
     box('ink',[s*1.462,-3.583,2.298],[.023,1.447,.025],.007);
     box('alloy',[s*1.478,-3.583,2.302],[.012,1.447,.011]);
     rail('ink',[[s*1.461,-2.839,1.872],[s*1.502,-2.839,1.924],[s*1.502,-2.839,2.16],[s*1.46,-2.839,2.201]],.015,8);
     box('gasket',[s*1.473,-4.285,1.81],[.054,.151,.079],.022);
     box('amber',[s*1.504,-4.285,1.81],[.02,.108,.053],.009);
     for(const a of S){
       const y=a===1?-2.996:-4.24;
       box('alloy',[s*1.468,y,1.737],[.024,.25,.036],.008);
       for(const t of S)punct(s*1.483,y+t*.092,1.737,.01);
     }
   }
   });
   onCab(g,()=>{
   if(!low){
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
   for(const y of [-2.7,-2.381])rail('steel',[[s*1.42,y,1.704],[s*1.527,y,1.78],[s*1.527,y,3.298],[s*1.331,y,3.428],[s*1.164,y,3.381]],.02);
   for(let i=0;i<6;i++)bar('alloy',[s*1.527,-2.7,1.851+i*.261],[s*1.527,-2.381,1.851+i*.261],.015);
   });
   if(low)continue;
   for(let j=0;j<2;j++){
     const z=1.92+j*.236;
     onDoor(g,s,()=>{
       box('steel',[1.48*s,-4.43,z],[.035,.119,.049],.007);
       punct(s*1.507,-4.439,z,.013);
     });
     for(let k=0;k<8;k++)box('ink',[1.485*s,-4.50+.081*k,1.117+j*.237],[.119,.022,.008]);
   }
   onDoor(g,s,()=>{
     for(let i=0;i<7;i++)punct(s*1.465,-4.287+i*.23,1.71,.011);
   });
 }
 if(!cut){
 onCab(g,()=>{
 box('trim',[0,-3.154,3.394],[1.92,1.126,.07],.021);
 for(let i=0;i<6;i++)box('steel',[0,-3.632+i*.182,3.451],[1.963,.073,.052],.017);

 });
 // Insulated equipment compartment and heat shields
 box('paint',[0,-1.276,2.52],[2.841,1.456,1.842],.099);
 box('light',[0,-1.29,3.456],[2.546,1.296,.086],.04);
 box('trim',[0,-1.344,3.521],[1.54,.833,.058],.018);
 for(let i=0;i<8;i++)box('steel',[0,-1.687+i*.096,3.566],[1.422,.046,.039],.011);
 cyl('paint',[.923,-1.325,3.542],.171,.116);
 box('ink',[0,-2.14,2.348],[2.092,all?.282:.302,1.503],.061);
 if(!low){
   // Flexible bellows between the two insulated bodies.
   for(let j=0;j<5;j++)box('rubber',[0,-2.247+.05*j,2.351],[2.162,.028,1.547],.013);
   // Rear service hatch, wash light and louvered condenser.
   box('steel',[-.865,-.542,2.89],[.739,.03,.644],.013);
   box('paint',[-.865,-.521,2.89],[.714,.024,.621],.011);
   box('ink',[-.866,-.507,2.929],[.57,.013,.303],.006);
   for(let k=0;k<6;k++)box('alloy',[-.866,-.487,2.802+.047*k],[.531,.052,.025],.005,[-.372,0,0]);
   box('trim',[-.871,-.519,3.253],[.402,.079,.077],.014);
   box('lamp',[-.871,-.475,3.253],[.343,.021,.051],.009);
   for(const t of S)for(const z of [2.659,3.152])bolt('alloy',[-.865+.306*t,-.502,z],.017,'y');
   box('steel',[-.865,-.495,2.665],[.151,.054,.04],.011);
 }
 }
 for(const s of S){
   const X=s*1.424;
   g.stock('power',()=>{
     cyl('steel',[s*1.25,-2.145,2.617],.105,2.041);
     cyl('alloy',[s*1.25,-2.145,2.465],.137,1.332);
     cyl('ink',[s*1.25,-2.145,3.637],.091,.011);
     for(let i=0;i<3;i++)cyl('ink',[s*1.25,-2.145,1.864+.588*i],.141,.053);
     for(const z of [3.107,3.56])cyl('ink',[s*1.25,-2.145,z],.117,.027);
     cyl('steel',[s*1.25,-2.145,3.689],.136,.032);
     for(const t of S)bar('steel',[s*1.25+t*.09,-2.145,3.622],[s*1.25+t*.09,-2.145,3.679],.009,6);
   });
   if(cut)continue;
   box('gasket',[X,-1.274,2.531],[.031,1.228,1.563],.015);
   box('paint',[s*1.448,-1.274,2.531],[.034,1.181,1.509],.015);
   skin('ivory',s,1.466,[[-1.85,1.782],[-1.533,1.782],[-.685,2.763],[-.685,3.13]]);
   skin('danger',s,1.466,[[-1.44,1.782],[-1.385,1.782],[-.685,2.59],[-.685,2.656]]);
   box('ink',[s*1.479,-1.372,2.86],[.055,.861,.504],.026);
   box('glass',[s*1.51,-1.372,2.86],[.021,.76,.412],.01);
   box('steel',[s*1.484,-1.74,2.355],[.049,.101,.063],.01);
   if(low)continue;
   g.stock('power',()=>{
     for(let i=0;i<8;i++)for(let j=-1;j<=1;j++){
       const a=j*.573;
       box('ink',[s*(1.25+.136*Math.cos(a)),-2.145+.136*Math.sin(a),2.007+i*.122],[.008,.043,.052],.003,[0,0,s*a]);
     }
   });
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
 g.stock('terrain',()=>wheel(1,1.172,.239,2.386,true));
 box('trim',[-1.149,.209,2.015],[.657,1.169,.833],.047);
 box('steel',[-1.486,.212,2.011],[.045,1.076,.742],.021);
 box('ink',[-1.517,.199,2.174],[.046,.939,.276],.015);
 box('screen',[-1.544,-.084,2.177],[.018,.284,.162]);
 if(!low){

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
 if(!cut&&!loading)box('trim',[0,2.945,2.04],[3.036,3.864,.082],.018);
 else for(const s of S){
   box('trim',[s*1.467,2.945,2.04],[.102,3.864,.082],.018);
   if(loading&&s>0)box('trim',[0,4.818,2.04],[2.841,.079,.082],.018);
   else box('trim',[0,2.945+s*1.88,2.04],[2.841,.104,.082],.018);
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
 if(loading)rearGate();
 if(cut||loading)cargo();
 if(all||!cut&&!loading)g.stock('canopy',()=>{
   // The tarp is drawn toward each tie-down. Adjacent spans sag, with smaller
   // creases converging at the eyelets. Compute normals from neighbouring ribs.
   const ends=all?[1.014,4.723]:[1.11,4.77],count=low?10:80;
   // The short factory canvas sits outboard of the full-width load bay.
   // Keep the rear curtain rolled above the split gate and below the hook.
   const outline=all?[[-1.451,2.061],[-1.458,2.19],[-1.453,2.375],[-1.43,2.481],[-1.285,2.552],[-.671,2.568],[0,2.578],[.671,2.568],[1.285,2.552],[1.43,2.481],[1.453,2.375],[1.458,2.19],[1.451,2.061]]:
   [[-1.431,2.061],[-1.437,2.19],[-1.382,2.369],[-1.294,2.501],[-1.131,2.545],[-.671,2.566],[0,2.578],[.671,2.566],[1.131,2.545],[1.294,2.501],[1.382,2.369],[1.437,2.19],[1.431,2.061]];
   const ribs=Array.from({length:count+1},(_,j)=>{
     const y=ends[0]+(ends[1]-ends[0])*j/count, t=j*5/count,span=t%1;
     const slack=Math.sin(pi*span),corner=Math.abs(span-.5)*2;
     return outline.map(([x,z],k)=>{
       const side=Math.abs(x)/1.44;
       const ripple=Math.cos(28*t+9*z+4*x)*.009+Math.cos(14*t-6*z+1.5*x)*.007;
       const crease=-.036*Math.pow(Math.max(0,Math.cos(4*pi*t-(z-2.19)*9*Math.sign(span-.5))),4);
       const motion=ripple+side*side*crease;
       const dx=side*(.014*slack-.018*Math.pow(corner,6)+motion*Math.sqrt(slack));
       const dz=(z-2.06)*1.95*(-.019*Math.pow(corner,6)+motion*Math.sqrt(slack)-.023*slack*(1-side));
       return [x+Math.sign(x)*dx,y,z+dz];
     });
   });
   let prev=null,prevNormals=null;
   for(let j=0;j<=count;j++){
     const ring=ribs[j],y=ring[0][1],tight=j%(count/5)===0;
     const normals=ring.map(([x,y,z],i)=>{
       const [a,,b]=ring[Math.max(0,i-1)], [u,,v]=ring[Math.min(i+1,ring.length-1)];
       const [x0,y0,z0]=ribs[Math.max(0,j-1)][i], [x1,y1,z1]=ribs[Math.min(count,j+1)][i];
       const sx=b-v,sz=u-a,sy=.65*((x0-x1)*sx+(z0-z1)*sz)/(y1-y0);
       const d=Math.hypot(sx,sy,sz);
       return [sx/d,sy/d,sz/d];
     });
     if(prev)for(let k=1;k<ring.length;k++)
       quad('ivory',[prev[k-1],prev[k],ring[k],ring[k-1]],[prevNormals[k-1],prevNormals[k],normals[k],normals[k-1]]);
     if(!j||j===count&&!all)plate('ivory',ring,[0,j?.019:-.019,0]);
     if(tight){
       const path=ring.map(([x,y,z],i)=>[x+normals[i][0]*.013,y,z+normals[i][2]*.013]);
       for(let k=1;k<path.length;k++){
         const [x0,,z0]=path[k-1],[x1,,z1]=path[k];
         box('ink',[(x0+x1)/2,y,(z0+z1)/2],[Math.hypot(x1-x0,z1-z0)+.004,.052,.019],0,[0,Math.atan2(z0-z1,x1-x0),0]);
       }
       for(const s of S){
         bar('ink',[s*1.433,y,2.076],[s*1.52,y,1.993],.019);
         box('alloy',[s*1.45,y,2.114],[.038,.073,.064],.006);
         if(!low)box('trim',[s*1.468,y,2.114],[.013,.044,.031]);
       }
     }
     if(!low&&j%(count/10)===0)for(const s of S){
       const [x,,z]=ring[s<0?1:ring.length-2];
       cyl('alloy',[x+s*.021,y,z],.026,.046,'x',8);
       cyl('ink',[x+s*.048,y,z],.013,.012,'x',8);
       for(const t of S)if(j+t>=0&&j+t<=count)
         bar('gasket',[x+s*.049,y,z],[s*1.508,y+t*.183,1.998],.009,6);
     }
     prev=ring;prevNormals=normals;
   }
   if(all){
     cyl('ivory',[0,4.763,2.548],.057,2.714,'x',18);
     for(const s of S){
       for(const x of [.592,1.146])cyl('ink',[s*x,4.763,2.548],.061,.048,'x',18);
       cyl('trim',[s*1.358,4.763,2.548],.039,.021,'x',14);
     }
   }else for(const s of S){
     bar('ink',[s*1.244,4.801,2.483],[s*.707,4.88,2.061],.016);
     if(!low){
       box('alloy',[s*1.244,4.797,2.47],[.076,.042,.054],.009);
       box('steel',[s*.98,4.837,2.275],[.099,.044,.055],.007,[0,-s*.682,0]);
       box('steel',[s*.632,4.793,2.479],[1.264,.013,.012]);
       box('steel',[s*.524,4.793,2.29],[.012,.013,.382]);
       box('ivory',[s*.511,4.793,2.431],[.022,.032,.236],.006);
     }
   }
 });
 // Slewing ring, goose-neck supports, lift ram and folded telescopic jib.
 const pivot=.144;
 cyl('ink',[0,.277,1.719],.624,.19,'z',36);
 cyl('alloy',[0,.277,1.843],.571,.066,'z',36);
 cyl('steel',[0,.277,1.964],.518,.198,'z',36);
 if(!low){
   // The hoses wrap behind the ring and return to the left valve block.
   for(let j=0;j<3;j++){
     const z=1.82+.081*j;
     cyl('alloy',[-.803,.468,z],.046,.086,'x',6);
     rail('gasket',[[-.779,.468,z],[-.726,.475,z],[-.682,.55,z],[-.604,.689,z+.066],[-.454,.708,z+.18],[-.341,.64,z+.244]],.022,8);
     cyl('steel',[-.341,.632,z+.244],.044,.051,'y',6);
   }
   // Drive motor beside the slewing ring.
   cyl('trim',[.535,.392,2.164],.121,.382,'z',16);
   cyl('alloy',[.535,.392,2.37],.109,.035,'z',16);
   for(let j=0;j<4;j++)cyl('ink',[.535,.392,2.052+j*.072],.127,.018,'z',16);
 }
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
     g.stock('canopy',()=>bar('ink',[s*.251,.536,2.293],[s*.251,1.354,3.212],.045));
   }
 }
 cyl('steel',[0,.516,2.252],.118,.676,'x');
 cyl('steel',[0,pivot,3.407],.105,.746,'x');
 if(!low)for(const s of S){
   g.stock('canopy',()=>{
     cyl('alloy',[s*.327,1.421,3.234],.073,.048,'x',16);
     bolt('ink',[s*.355,1.421,3.234],.042,'x');
   });
   bolt('alloy',[s*.495,pivot,3.407],.048,'x');
   g.stock('canopy',()=>{
     cyl('ink',[s*.303,-.19,3.531],.099,.185,'x',16);
     cyl('steel',[s*.419,-.19,3.531],.085,.087,'x',16);
     bolt('alloy',[s*.477,-.19,3.531],.047,'x');
   });
   for(const z of [2.336,2.561,2.788,3.036]){
     box('steel',[s*.411,-.073,z],[.054,.133,.037],.009);
     punct(s*.442,-.074,z,.018);
   }
 }
 g.stock('canopy',()=>craneJib(g,low,false));
}

// The folded arm has two transport positions. Its bare pivot and chassis
// stay on the truck. The hook remains vertical as the top block rises.
function craneJib(g,low,raised){
 const S=[-1,1],rnd=g.rnd,theta=raised?.231:0;
 const co=Math.cos(theta),si=Math.sin(theta);
 function hinge([x,y,z]){
   const u=y-.144,v=z-3.407;
   return [x,.144+co*u-si*v,3.407+si*u+co*v];
 }
 const [,dy,dz]=hinge([0,3.312,3.443]);
 let vertical=false;
 const point=p=>!raised?p:vertical?[p[0],p[1]+dy-3.312,p[2]+dz-3.443]:hinge(p);
 const bar=(m,a,b,r,n=10)=>g.rod(m,point(a),point(b),r,low?5:n);
 const cyl=(m,p,r,h,a='z',n=20)=>g.cyl(m,point(p),r,h,a,low?8:n);
 const box=(m,p,d,b,r)=>g.box(m,point(p),d,low?0:b,raised?[theta+(r?.[0]||0),0,0]:r);
 const bolt=(m,p,r,a)=>g.bolt(m,point(p),r,a);
 const punct=(x,y,z,r=.018)=>bolt('alloy',[x,y,z],r,'x');
 const torus=(m,p,...args)=>g.torus(m,point(p),...args);
 const rail=(m,p,r)=>g.tube(m,p.map(point),r,low?5:10);
 const skin=(m,s,x,p,d)=>g.plate(m,p.map(([y,z])=>point([s*x,y,z])),[s*d,0,0]);
 if(raised){
   // The lower anchor is fixed, only the upper joint follows the arm.
   const pin=hinge([0,1.421,3.234]),foot=[0,.516,2.252];
   const dist=Math.hypot(pin[1]-foot[1],pin[2]-foot[2]);
   const along=t=>foot.map((v,k)=>v+(pin[k]-v)*t/dist);
   g.rod('trim',foot,along(.84),.136,20);
   g.rod('bright',along(.84),pin,.078,20);
   g.rod('steel',along(.79),along(.899),.155,20);
   for(const s of S){
     cyl('ink',[s*.303,-.19,3.531],.099,.185,'x',16);
     cyl('steel',[s*.419,-.19,3.531],.085,.087,'x',16);
     bolt('alloy',[s*.477,-.19,3.531],.047,'x');
     g.rod('ink',[s*.251,.536,2.293],point([s*.251,1.354,3.212]),.045);
     cyl('alloy',[s*.327,1.421,3.234],.073,.048,'x',16);
     bolt('ink',[s*.355,1.421,3.234],.042,'x');
   }
 }else{
   bar('trim',[0,.516,2.252],[0,1.081,2.866],.136,20);
   bar('bright',[0,1.083,2.866],[0,1.421,3.234],.078,20);
   bar('steel',[0,1.048,2.83],[0,1.122,2.908],.155,20);
 }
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
   bar('steel',[s*.134,-.204,3.721],[s*.134,3.336,3.721],.012);
   for(const y of [.049,.844,1.963,2.463])box('trim',[s*.134,y,3.691],[.06,.062,.105],.008);
   if(low){
     for(const z of [3.41,3.52])box('alloy',[s*.32,1.802,z],[.039,1.162,.028]);
     box('stripe',[s*.309,.958,3.471],[.011,.262,.111]);
   }
   // Hydraulic lines and hose couplings follow the boom to the extension collar.
   if(!low){
     for(const [z,m] of [[3.409,'alloy'],[3.469,'ink'],[3.529,'steel']]){
       const x=s*.338;
       bar(m,[x,1.243,z],[x,2.353,z],.014,8);
       for(const y of [1.223,2.373]){
         if(raised)bar('alloy',[x,y-.024,z],[x,y+.024,z],.024,6);
         else cyl('alloy',[x,y,z],.024,.048,'y',6);
         cyl('steel',[x,y,z],.026,.068,'x',8);
       }
     }
     for(const y of [1.42,1.911,2.231]){
       box('ink',[s*.319,y,3.469],[.037,.049,.204],.008);
       box('steel',[s*.365,y,3.469],[.022,.051,.222],.008);
       for(const z of [3.38,3.558])punct(s*.381,y,z,.012);
     }
     box('stripe',[s*.309,.958,3.471],[.011,.262,.111]);
     for(let j=0;j<3;j++)box('ink',[s*.318,.88+j*.08,3.471],[.011,.024,.119],0,[-.51,0,0]);
     for(let j=0;j<16;j++)box(j%3?'alloy':'ink',[s*.305,.479+1.903*rnd(),3.609+.013*rnd()],[.008,.01+.053*rnd(),.006]);
     for(const y of [.557,1.289,2.383]){
       punct(s*.318,y,3.312,.013);
       punct(s*.318,y,3.573,.013);
     }

   }
 }
 cyl('ink',[0,-.196,3.554],.184,.483,'x');
 vertical=true;
 cyl('steel',[0,3.312,3.443],.279,.339,'x',32);
 if(!low){
   // Twin wire rope grooves and retaining flanges on the return sheave.
   for(const s of S){
     cyl('trim',[s*.17,3.312,3.443],.285,.026,'x',24);
     torus('gasket',[s*.101,3.312,3.443],.279,.011,'x',32,5);
     for(const a of [-.64,.64,2.5,3.78])punct(s*.261,3.313+.146*Math.cos(a),3.388+.146*Math.sin(a),.018);
     for(const a of [-.65,.65,2.49,3.792])bolt('ink',[s*.185,3.37+.128*Math.cos(a),2.985+.11*Math.sin(a)],.016,'x');
   }
   bar('alloy',[0,3.387,2.823],[0,3.449,2.751],.009,8);
 }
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

// Cab-over diesel. Both blocks share a bellhousing, mounts and accessory
// belt. Coordinates run aft from the pulleys and up from the frame rails.
function craneEngine(g,upgrade,low=false){
 const p=(x,y,z)=>[x,y-3.728,z+1.495],sides=[-1,1];
 const box=(m,x,y,z,d,b=.012,r)=>g.box(m,p(x,y,z),d,low&&b<.022?0:b,r);
 const cap=(m,x,y,z,r,h,k='z',n=12)=>g.cyl(m,p(x,y,z),r,h,k,low?7:n);
 // Sweep a continuous wall through the elbows, so a bend never exposes
 // the end caps of adjacent pieces. Carry the ring frame along the line.
 function hose(m,path,r=.013,n=7){
   if(low)n=5;
   const sub=(a,b)=>a.map((v,k)=>v-b[k]),length=v=>Math.hypot(...v);
   const unit=v=>v.map(t=>t/length(v)),mix=(a,b,t)=>a.map((v,k)=>v+t*(b[k]-v));
   const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
   const pts=[path[0]];
   for(let j=1;j<path.length-1;j++){
     const a=path[j-1],b=path[j],c=path[j+1];
     const l=length(sub(a,b)),h=length(sub(c,b)),d=Math.min(r*1.6,l*.47,h*.47);
     const u=mix(b,a,d/l),v=mix(b,c,d/h);
     for(const t of low?[.15,.85]:[0,.333,.667,1])pts.push(mix(mix(u,b,t),mix(b,v,t),t));
   }
   pts.push(path[path.length-1]);
   let ring,normal,axis;
   for(let j=0;j<pts.length;j++){
     const dir=unit(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(0,j-1)]));
     const side=unit(cross(dir,axis||(Math.abs(dir[2])>.94?[1,0,0]:[0,0,1])));
     axis=cross(side,dir);
     const prev=ring,ns=normal,center=p(...pts[j]);
     normal=Array.from({length:n},(_,i)=>{
       const a=2*Math.PI*i/n;
       return axis.map((u,k)=>u*Math.cos(a)+side[k]*Math.sin(a));
     });
     ring=normal.map(vec=>vec.map((u,k)=>center[k]+r*u));
     if(j)for(let k=0;k<n;k++){
       const t=(k+1)%n;
       g.quad(m,[prev[k],prev[t],ring[t],ring[k]],[ns[k],ns[t],normal[t],normal[k]]);
     }
   }
 }

 const nut=(x,y,z)=>!low&&g.bolt('bright',p(x,y,z),.011);
 box('gasket',0,.602,.076,[.434,1.008,.154],.041);
 box('steel',0,.602,.277,[.458,1.026,.317],.046);
 cap('ink',0,1.135,.268,.227,.122,'y',20);
 cap('alloy',0,1.197,.268,.203,.01,'y',20);
 cap('steel',0,1.226,.268,.161,.054,'y');
 for(const s of sides){
   for(const y of [.235,.948]){
     box('steel',s*.291,y,.092,[.142,.092,.113]);
     cap('rubber',s*.319,y,.148,.047,.034);
     g.bolt('alloy',p(s*.319,y,.175),.025);
   }
   if(!low)for(let i=0;i<6;i++)box('trim',s*.23,.176+i*.168,.277,[.028,.034,.269],.005);
 }
 // Accessory belt with crank, alternator and coolant pump pulleys.
 box('trim',0,.104,.341,[.46,.08,.473],.026);
 for(const [x,z,r] of [[0,.23,.112],[-.18,.442,.068],[.18,.442,.068],[0,.49,.063]]){
   cap('alloy',x,.067,z,r+.016,.05,'y',16);
   cap('rubber',x,.032,z,r,.039,'y',16);
   cap('steel',x,.009,z,r*.77,.016,'y',16);
   g.bolt('bright',p(x,0,z),r*.304,'y',.02);
 }
 for(const s of sides){
   box('rubber',s*.166,.032,.271,[.012,.03,.277],0,[0,s*.543,0]);
   box('rubber',s*.09,.032,.533,[.185,.03,.011],0,[0,s*.24,0]);
 }
 function turbo(x,y,z){
   const s=Math.sign(x);
   cap('rust',x,y+.05,z,.093,.076,'y',16);
   cap('ink',x,y,z,.076,.068,'y',16);
   g.torus('alloy',p(x,y-.04,z),.074,.039,'y',low?10:18,low?4:7);
   cap('bright',x,y-.091,z,.047,.038,'y',14);
   cap('grille',x,y-.111,z,.036,.006,'y',14);
   hose('steel',[[x,y+.069,z],[x,1.183,z-.029],[s*.249,1.213,.17]],.039,10);
 }
 if(!upgrade){
   // Straight six, common rail, formed injection lines and a single blower.
   box('olive',0,.615,.477,[.308,1.011,.168],.027);
   box('gasket',0,.615,.568,[.3,1.011,.026],.009);
   box('olive',0,.615,.627,[.279,.998,.112],.039);
   for(const s of sides){
     box('steel',s*.104,.623,.668,[.036,.924,.031],.009);
     for(let j=0;j<6;j++)nut(s*.106,.207+j*.161,.688);
     box('alloy',s*.036,.627,.685,[.014,.747,.012],.004);
   }
   cap('ink',0,.195,.691,.048,.029);
   cap('stripe',0,.195,.716,.036,.025,'z',8);
   cap('alloy',-.252,.58,.488,.032,.945,'y');
   cap('rust',.274,.536,.358,.048,.832,'y');
   for(let j=0;j<6;j++){
     const y=.188+j*.16;
     cap('steel',-.252,y,.512,.018,.052,'z',6);
     hose('bright',[[-.252,y,.528],[-.252,y,.566],[-.191,y+.054,.615],[-.122,y+.054,.615]],.009,6);
     hose('rust',[[.139,y,.493],[.221,y,.493],[.274,y+.045,.419],[.274,y+.045,.358]],.028);
   }
   hose('rust',[[.274,.927,.358],[.274,1.07,.358],[.244,1.07,.475]],.043,10);
   turbo(.244,1.026,.475);
   hose('alloy',[[.244,.988,.541],[.262,.988,.677],[.208,.929,.729],[-.19,.929,.729],[-.223,.876,.671],[-.223,.665,.671]],.04,10);
   hose('rubber',[[-.223,.69,.671],[-.223,.296,.671],[-.178,.221,.622],[-.108,.221,.622]],.041,10);
   for(const y of [.337,.626,.727])cap('bright',-.223,y,.671,.044,.019,'y');
   return;
 }
 // Compact V8. The rocker covers, sealing strips and fasteners follow
 // the angle of each bank. Both charge pipes feed the central plenum.
 box('ink',0,.55,.502,[.278,.818,.227],.032);
 for(const s of sides){
   const angle=s*.372,rot=[0,angle,0];
   const cover=(m,x,z,d,b)=>box(m,s*x,.536,z,d,b,rot);
   cover('steel',.167,.463,[.211,.844,.203],.027);
   cover('gasket',.203,.56,[.21,.845,.028],.008);
   cover('danger',.222,.608,[.199,.832,.098],.024);
   for(const j of [-1,0,1])cover('alloy',.242+j*.027,.656-j*.0105,[.012,.722,.013],.004);
   for(let j=0;j<4;j++){
     const y=.202+j*.222;
     for(const a of sides)nut(s*(.24+a*.066),y,.657-a*.026);
     hose('rust',[[s*.239,y,.411],[s*.307,y,.389],[s*.307,y+.058,.317]],.028);
     hose('alloy',[[s*.023,y,.596],[s*.071,y,.624],[s*.148,y,.572]],.019);
   }
   cap('rust',s*.301,.59,.306,.042,.876,'y');
   hose('rust',[[s*.301,1.017,.306],[s*.301,1.117,.306],[s*.225,1.117,.456]],.038,10);
   turbo(s*.225,1.067,.469);
   hose('bright',[[s*.225,1.027,.535],[s*.225,1.027,.645],[s*.164,1.027,.726],[s*.081,1.027,.726],[s*.056,.937,.726],[s*.056,.801,.726]],.04,10);
   for(const y of [.87,.906])cap('ink',s*.056,y,.726,.045,.02,'y');
 }
 box('steel',0,.474,.678,[.208,.758,.126],.037);
 box('ink',0,.482,.745,[.173,.693,.037],.014);
 for(let j=0;j<10;j++)box('alloy',0,.229+j*.061,.764,[.143,.022,.017],.004);
 for(const s of sides)for(const y of [.167,.795])nut(s*.061,y,.767);
}

// High-mounted twin intakes on the original stack sockets. Keep the barrels
// narrow between the two cab shells and flare only above the sleeper roof.
function craneCyclones(g,low){
 const n=low?10:22;
 for(const s of [-1,1]){
   const x=s*1.364,y=-2.145;
   const disk=(m,z,r,h,top=r)=>g.cyl(m,[x,y,z],r,h,'z',n,top);
   g.box('steel',[s*1.13,y,2.427],[.068,.103,1.661],low?0:.008);
   disk('steel',2.583,.092,1.976);
   disk('gasket',2.561,.117,1.288);
   for(const z of [1.911,2.556,3.203]){
     disk('alloy',z,.135,.055);
     g.box('steel',[s*1.198,y,z],[.146,.102,.069],low?0:.012);
     g.box('trim',[s*1.498,y,z],[.047,.082,.068],low?0:.011);
     g.bolt('bright',[s*1.524,y,z],.017,'x');
   }
   if(!low){
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6;
       g.box('steel',[x+.118*Math.cos(a),y+.118*Math.sin(a),2.556],[.012,.03,1.246],0,[0,0,a]);
     }
     for(const z of [1.965,2.502,2.61,3.149])disk('trim',z,.126,.024);
     for(let j=0;j<6;j++)disk('rubber',3.31+j*.034,.105,.018);
   }
   disk('alloy',3.543,.121,.052);
   disk('steel',3.625,.119,.122,.216);
   disk('ink',3.702,.221,.039);
   disk('grille',3.788,.197,.144);
   if(!low){
     for(let j=0;j<24;j++){
       const a=j*Math.PI/12;
       g.box('alloy',[x+.204*Math.cos(a),y+.204*Math.sin(a),3.789],[.024,.016,.151],0,[0,0,a-.46]);
     }
     disk('steel',3.789,.219,.016);
   }
   disk('stripe',3.879,.235,.05);
   disk('steel',3.921,.239,.045,.211);
   disk('trim',3.972,.211,.058,.099);
   disk('alloy',4.005,.047,.021);
   g.bolt('ink',[x,y,4.024],.022);
 }
}

// Accessories are separate meshes. Dimensions and sockets are independent of
// the active LOD, so the low body can be substituted without moving any kit.
function cranePart(g,key,cut=false,low=false){
 const {box,rod,tube,bolt,cyl,torus,plate,quad}=g, sides=[-1,1];
 if(g.access)cut=false;
 if(key==='power'){
   if(cut||movable(g,'engine'))craneEngine(g,true,low);
   craneCyclones(g,low);
   return;
 }
 if(key==='terrain'){
   // Flotation tyres. Each lug follows the carcass at the root and the
   // rounded shoulder at the tip. Left and right wheels have opposed sweeps.
   const pi=Math.PI;
   function tyre(s,axle,y,z,spare=false){
     const x=u=>s*(axle+u*(spare?.795:1));
     const p=(u,r,a)=>[x(u),y+r*Math.cos(a),Math.max(.001,z+r*Math.sin(a))];
     const cap=(mat,a,b,r,n=28)=>cyl(mat,[x((a+b)*.5),y,z],r,Math.abs(x(b)-x(a)),'x',n);
     function turn(mat,profile,n=40){
       const normal=(k,b)=>{
         const [u0,r0]=profile[Math.max(k-1,0)],[u,r]=profile[Math.min(k+1,profile.length-1)];
         const d=Math.hypot(u-u0,r-r0);
         return [s*(r0-r)/d,(u-u0)*Math.cos(b)/d,(u-u0)*Math.sin(b)/d];
       };
       for(let j=0;j<n;j++){
         const a=j*2*pi/n,b=(j+1)*2*pi/n;
         for(let k=1;k<profile.length;k++){
           const l=profile[k-1],r=profile[k];
           const pts=[p(...l,a),p(...l,b),p(...r,b),p(...r,a)];
           const ns=[normal(k-1,a),normal(k-1,b),normal(k,b),normal(k,a)];
           quad(mat,s>0?pts:pts.reverse(),s>0?ns:ns.reverse());
         }
       }
     }
     if(low)turn('rubber',[[-.26,.32],[-.321,.525],[-.239,.658],[0,.679],[.239,.658],[.321,.525],[.26,.32]],18);
     else turn('rubber',[[-.259,.32],[-.309,.41],[-.322,.521],[-.296,.608],[-.225,.663],[-.111,.675],[.152,.675],[.235,.662],[.301,.606],[.324,.517],[.321,.456],[.301,.394],[.26,.32]]);
     for(let j=0;j<24;j++)for(const t of sides){
       const a=j*pi/12+t*.064;
       const section=low?
         [[.003,.653,.73,.079,.062],[.243,.639,.713,-.065,.082],[.331,.512,.603,-.114,.089]]:
         [[.003,.674,.73,.079,.062],[.136,.671,.728,.024,.064],[.243,.653,.713,-.065,.082],[.302,.59,.664,-.098,.091],[.331,.532,.603,-.114,.089]];
       let last;
       for(const [u,ir,or,off,th] of section){
         const ring=[p(t*(u-.024),ir,a+off-th),p(t*u,or,a+off-th*.83),p(t*u,or,a+off+th*.83),p(t*(u-.024),ir,a+off+th)];
         if(s*t<0)ring.reverse();
         if(last)for(let k=0;k<3;k++){
           const l=(k+1)%4;
           quad('tread',[last[k],last[l],ring[l],ring[k]]);
         }
         else quad('tread',[...ring].reverse());
         last=ring;
       }
       quad('rubber',last);
     }
     // Rolled beadlock, open ventilation slots and a recessed final drive hub.
     if(low){
       cap('ink',-.265,.263,.325,12);
       turn('alloy',[[.246,.32],[.312,.336],[.314,.282],[.257,.258]],16);
       cap('steel',.257,.31,.202,12);
       cap('stripe',.304,.37,.09,8);
       cap('trim',.37,.382,.058,6);
       return;
     }
     cap('ink',-.265,.187,.325);
     turn('alloy',[[.176,.321],[.276,.338],[.307,.334],[.314,.312],[.31,.284],[.282,.276],[.212,.271],[.186,.248]],32);
     turn('trim',[[.18,.255],[.202,.258],[.291,.195],[.309,.17]],32);
     cap('steel',.189,.294,.207,20);
     cap('alloy',.29,.309,.163,24);
     cap('ink',.298,.354,.108,10);
     cap('stripe',.35,.372,.088,10);
     cap('trim',.372,.382,.059,10);
     for(let j=0;j<10;j++){
       const a=j*pi/5;
       bolt('bright',p(.31,.142,a),.019,'x',.024);
       bolt('steel',p(.317,.306,a+.15),.015,'x',.016);
       cyl('grille',p(.248,.229,a+.31),.033,.025,'x',8);
       box('ink',p(.321,.434,a),[.012,.063,.021],0,[a,.1,0]);
     }
     torus('rubber',[x(.322),y,z],.473,.008,'x',32,3);
     torus('ink',[x(.294),y,z],.388,.011,'x',32,3);
   }
   for(const s of sides)for(const y of [-2.85,-1.285,1.87,3.435])tyre(s,1.191,y,.73);
   tyre(1,1.172,.239,2.386,true);
   return;
 }
 if(key==='panels'){
   for(const s of sides){
     const P=(u,y,z)=>[u*s,y,z],skin=(m,u,d,outline)=>plate(m,outline.map(([y,z])=>P(u,y,z)),[s*d,0,0]);
     // Rocker at the tread edge. These two rails stay with the chassis.
     for(const y of [-4.47,-3.987])box('ink',P(1.568,y,1.568),[.118,.095,.095],.011);
     tube('steel',[P(1.444,-4.58,1.56),P(1.606,-4.536,1.56),P(1.637,-4.475,1.56),P(1.637,-3.99,1.56),P(1.582,-3.908,1.56),P(1.455,-3.89,1.56)],.035,10);
     for(let j=0;j<5;j++)box('alloy',P(1.583,-4.393+j*.078,1.616),[.089,.032,.014]);
     if(cut)continue;
     // Independent door and equipment-hatch skins. Gaps follow hinges,
     // lower reflectors, vent slots and the handles on the original truck.
     const door=[[-4.34,1.905],[-4.125,1.776],[-3.158,1.776],[-2.911,1.866],[-2.911,1.993],[-3.172,2.245],[-4.268,2.245],[-4.34,2.183]];
     const plate2=[[-1.661,1.962],[-1.535,1.857],[-1.144,1.857],[-1.144,2.125],[-.781,2.225],[-.781,2.485],[-1.62,2.485],[-1.661,2.439]];
     for(const [outline,fasteners] of [
       [door,[[-4.249,1.936],[-4.195,2.179],[-3.812,1.849],[-3.291,1.849],[-3.218,2.179],[-3.031,1.95]]],
       [plate2,[[-1.56,1.966],[-1.558,2.413],[-1.221,1.936],[-.85,2.411],[-.85,2.287]]]
     ]){
       const addPanel=()=>{
       skin('ink',1.489,.05,outline);
       skin('trim',1.539,.022,outline);
       for(const [y,z] of fasteners){
         cyl('steel',P(1.478,y,z),.039,.044,'x',10);
         cyl('ink',P(1.566,y,z),.032,.012,'x',10);
         bolt('alloy',P(1.577,y,z),.022,'x',.014);
       }
       };
       if(outline===door)onDoor(g,s,addPanel);else addPanel();
     }
     onDoor(g,s,()=>{
       skin('steel',1.562,.015,[[-4.139,2.039],[-4.059,1.942],[-3.343,1.942],[-3.261,2.039],[-3.343,2.131],[-4.059,2.131]]);
       for(const z of [1.996,2.071])box('trim',P(1.583,-3.699,z),[.023,.702,.036],.01);
     });
     for(const y of [-1.454,-1.312,-1.17])skin('steel',1.562,.019,[[y,2.183],[y+.088,2.183],[y+.199,2.388],[y+.111,2.388]]);
     onDoor(g,s,()=>{
       for(const y of [-3.762,-3.319,-3.024]){
         box('ink',P(1.512,y,2.686),[.02,.042,.681],.008);
         for(const z of [2.351,3.023]){
           box('trim',P(1.494,y,z),[.066,.093,.041],.007);
           bolt('alloy',P(1.534,y,z),.012,'x');
         }
       }
     });
   }
   return;
 }
 if(key==='canopy'){
   craneJib(g,false,true);
   const tau=2*Math.PI;
   const all=g.access==='all';
   const hoops=[1.128,1.836,2.573,3.319,4.063,all?4.706:4.785];
   const roof=[[-1.448,2.088],[-1.448,2.139],[-1.448,2.308],[-1.448,2.505],[-1.448,2.692],[-1.448,2.871],[-1.448,3.079],[-1.418,3.156],[-1.29,3.207],[-.655,3.246],[0,3.255],[.655,3.246],[1.29,3.207],[1.418,3.156],[1.448,3.079],[1.448,2.871],[1.448,2.692],[1.448,2.505],[1.448,2.308],[1.448,2.139],[1.448,2.088]];
   // A drop at the headboard clears the lifting ram. Rear hems are outside
   // the last hoop and leave the tailgate panniers free to open.
   function frame(y){
     const fall=.625*Math.max(0,(1.836-y)/.708);
     return roof.map(([x,z])=>[x,y,z-fall*(z-2.088)/1.167]);
   }
   for(const y of hoops){
     const path=frame(y).filter((_,j)=>j===0||j===20||j>=6&&j<=14);
     tube('steel',path.map(([x,y,z])=>[x*.98,y,z>2.1?z-.034:z]),.021,8);
     for(const s of sides){
       const x=1.453*s;
       box('ink',[x,y,2.105],[.124,.116,.067],.01);
       box('alloy',[s*1.526,y,2.106],[.029,.085,.075],.008);
       bolt('steel',[s*1.55,y,2.106],.02,'x');
     }
   }
   for(const s of sides){
     const path=hoops.map(y=>[1.431*s,y,frame(y)[6][2]-.099]);
     tube('alloy',path,.014,7);
     rod('steel',[s*1.45,1.117,2.13],[s*1.45,all?4.714:4.793,2.13],.017,8);
   }
   if(cut)return;
   // Canvas is stretched over the hoop edges. The roof sags gently between
   // them, and diagonal folds converge on the tie-downs near the lower hem.
   const ribs=[];
   for(let j=0;j<=60;j++){
     const n=Math.min(4,Math.floor(j/12)),f=j/12-n;
     const y=hoops[n]+(hoops[n+1]-hoops[n])*f,r=frame(y);
     const slack=Math.sin(Math.PI*f);
     ribs.push(r.map(([x,y,z])=>{
       const h=z-2.08,u=Math.abs(x)/1.45;
       const ripple=.012*Math.sin(10*f+7*h)+.007*Math.cos(23*f-9*h);
       const crease=.025*Math.max(0,Math.cos(10*f+4*h*Math.sign(.5-f)))**6;
       const out=.031+slack*(ripple+.009-crease);
       return [x+Math.sign(x)*u*out,y,z+(1-u**4)*slack*(ripple-.04)];
     }));
   }
   const normal=(j,k)=>{
     const [a,,b]=ribs[j][Math.max(0,k-1)],[c,,d]=ribs[j][Math.min(20,k+1)];
     const [x0,y0,z0]=ribs[Math.max(0,j-1)][k],[x1,y1,z1]=ribs[Math.min(60,j+1)][k];
     const x=b-d,z=c-a,y=((x0-x1)*x+(z0-z1)*z)/(y1-y0),l=Math.hypot(x,y,z);
     return [x/l,y/l,z/l];
   };
   for(let j=0;j<=60;j++){
     const r=ribs[j],y=r[0][1];
     if(j)for(let k=1;k<=20;k++)
       quad(k===1||k===20?'ink':'olive',[ribs[j-1][k-1],ribs[j-1][k],r[k],r[k-1]],[normal(j-1,k-1),normal(j-1,k),normal(j,k),normal(j,k-1)]);
     if(j===0||j===60&&!all)plate('olive',r,[0,j?.012:-.012,0]);
     if(j%12===0){
       tube('trim',r.filter((_,k)=>k===0||k===20||k>=6&&k<=14),.016,6);
       for(const s of sides){
         const x=s*1.505;
         rod('ink',[x,y,2.133],[x,y,r[6][2]+.012],.024,7);
         box('alloy',[s*1.529,y,2.364],[.037,.084,.114],.009);
         box('steel',[s*1.552,y,2.364],[.02,.054,.072],.005);
       }
     }
     if(j%12===6)for(const s of sides){
       const x=r[s===1?19:1][0];
       cyl('alloy',[x+s*.009,y,2.132],.028,.021,'x',9);
       cyl('ink',[x+s*.021,y,2.132],.012,.01,'x',8);
       for(const t of sides)rod('ink',[x+s*.024,y,2.132],[s*1.515,y+t*.185,2.012],.011,7);
     }
   }
   if(all){
     cyl('olive',[0,4.771,3.136],.082,2.68,'x',18);
     for(const s of sides){
       for(const x of [.556,1.022]){
         cyl('ink',[s*x,4.771,3.136],.089,.054,'x',18);
         box('alloy',[s*x,4.855,3.137],[.057,.015,.039],.005);
         box('ink',[s*x,4.737,3.212],[.054,.077,.064],.011);
       }
       cyl('trim',[s*1.341,4.771,3.136],.046,.011,'x',14);
     }
     return;
   }
   for(const s of sides){
     box('ink',[s*.965,4.804,2.599],[.036,.013,.969]);
     box('steel',[s*.998,4.822,2.971],[.067,.037,.107],.011);
     for(const z of [2.208,2.387,2.566,2.745,2.924])bolt('alloy',[s*.966,4.819,z],.014,'y');
     tube('ink',[[s*1.386,4.816,3.108],[s*1.027,4.817,2.993],[s*.998,4.823,2.925]],.012);
   }
   cyl('olive',[0,4.806,3.085],.069,2.032,'x',14);
   for(const s of sides)cyl('ink',[s*.706,4.806,3.085],.075,.064,'x',14);
   return;
 }

 if(key==='rack'){
   if(cut)return; // The roof is removed in the section.
   const y=-3.177;
   for(const s of sides){
     const x=.439*s;
     // Feet land on the two outer crossbars of the factory roof.
     for(const t of sides){
       box('ink',[s*.861,y+t*.455,3.487],[.186,.071,.029],.006);
       bolt('alloy',[s*.789,y+t*.455,3.509],.017);
     }
     box('steel',[s*.868,y,3.515],[.069,1.133,.06],.012);
     for(const t of sides){
       box('steel',[s*.953,y+t*.5,3.56],[.056,.059,.139],.009);
       rod('ink',[s*.831,y+.44*t,3.522],[s*.961,y+.496*t,3.544],.021,8);
     }
     const color=s===1?'olive':'ivory';
     box('gasket',[x,y,3.592],[.822,.817,.11],.03);
     box(color,[x,y,3.711],[.823,.83,.233],.038);
     box('rubber',[x,y,3.824],[.829,.838,.036],.014);
     box(color,[x,y,3.87],[.841,.842,.078],.03);
     // Moulded ribs on the lid, wrap-around straps and two swing catches
     for(let j=-1;j<=1;j++){
       box('steel',[x+.083*j,y,3.914],[.04,.541,.021],.008);
       box('steel',[x+s*.412,y+.089*j,3.695],[.021,.038,.187],.008);
     }
     for(const t of sides){
       const ax=x+.264*t;
       box('stripe',[ax,y,3.918],[.055,.79,.018],.006);
       for(const f of sides){
         box('stripe',[ax,y+.427*f,3.723],[.055,.015,.352],.005);
         box('stripe',[ax,y+.406*f,3.902],[.055,.066,.015],0,[-f*.615,0,0]);
         box('ink',[ax,y+.434*f,3.728],[.085,.024,.122],.011);
         box('alloy',[ax,y+.451*f,3.728],[.063,.017,.078],.007);
         box('trim',[ax,y+.454*f,3.744],[.047,.015,.023]);
         box('alloy',[x+.117*t,y+.424*f,3.819],[.062,.028,.096],.007);
       }
     }
     // Continuous low tubular guard, clear of the beacons and antennas
     tube('steel',[[s*.957,y-.49,3.619],[s*.957,y+.49,3.619],[s*.893,y+.553,3.619],[0,y+.553,3.619]],.024,10);
     tube('steel',[[s*.957,y-.49,3.619],[s*.893,y-.553,3.619],[0,y-.553,3.619]],.024,10);
   }
   for(const offset of [-.50,-.313,0,.313,.50])box('trim',[0,y+offset,3.529],[1.819,.068,.035],.007);
   return;
 }
 if(key==='lamps'){
   // Forward spotlights stand on the steel bumper, behind the optional bull bar.
   for(const s of sides){
     const x=s*.48,y=-4.819,z=1.844;
     box('ink',[x,y,1.584],[.229,.171,.035],.008);
     box('steel',[x,y,1.634],[.121,.099,.085],.012);
     for(const t of sides){
       box('steel',[x+.135*t,y,1.735],[.031,.057,.21],.006,[0,t*.085,0]);
       bolt('alloy',[x+.091*t,y,1.615],.018);
       bolt('alloy',[x+.169*t,y,1.846],.021,'x');
     }
     box('steel',[x,y,1.637],[.278,.071,.031],.009);
     cyl('gasket',[x,y,z],.153,.161,'y',24);
     cyl('steel',[x,y+.079,z],.116,.067,'y',20);
     tube('ink',[[x,y+.11,z],[x,y+.135,z-.022],[x,y+.127,z-.175],[x,y+.078,1.588]],.012,6);
     cyl('alloy',[x,y-.091,z],.151,.029,'y',24);
     cyl('lamp',[x,y-.109,z],.128,.016,'y',24);
     torus('ink',[x,y-.121,z],.14,.011,'y',24,6);
     for(let j=-2;j<=2;j++){
       const a=.046*j,h=Math.sqrt(.14*.14-a*a);
       rod('steel',[x+a,y-.13,z-h],[x+a,y-.13,z+h],.005,6);
     }
     rod('alloy',[x-.138,y-.132,z],[x+.138,y-.132,z],.008,6);
   }
   return;
 }
 if(key==='guard'){
   const y=-5.112;
   // Gusseted uprights sit between the factory lamps and the shackle pockets.
   for(const s of sides){
     const x=.814*s;
     box('ink',[x,-4.991,1.347],[.075,.041,.354],.014);
     plate('steel',[[x-.034,-4.994,1.167],[x-.034,-5.151,1.242],[x-.034,-5.153,1.642],[x-.034,-5.045,2.214],[x-.034,-4.964,2.179],[x-.034,-5.039,1.563],[x-.034,-4.994,1.511]],[.068,0,0]);
     box('rubber',[x,-5.157,1.465],[.088,.042,.334],.013);
     for(const z of [1.32,1.597])bolt('alloy',[x,-5.182,z],.019,'y');
     for(const z of [1.754,1.95])bolt('alloy',[x+.035*s,-5.046,z],.018,'x');
     tube('steel',[[x,y,1.589],[s*1.393,y,1.589],[s*1.538,y+.063,1.589],[s*1.607,-4.925,1.589],[s*1.607,-4.774,1.589],[s*1.519,-4.714,1.494]],.038,12);
     tube('steel',[[x,y,1.213],[s*1.393,y,1.213],[s*1.531,y+.061,1.232],[s*1.607,-4.926,1.267],[s*1.607,-4.774,1.291],[s*1.527,-4.714,1.291]],.037,12);
     rod('ink',[s*1.541,y+.069,1.232],[s*1.541,y+.069,1.585],.03,10);
     tube('steel',[[x,-5.021,2.178],[s*.719,-5.021,2.244],[0,-5.021,2.244]],.046,12);
     cyl('alloy',[s*.697,-5.021,2.244],.048,.055,'x',12);
   }
   for(const [z,depth] of [[1.229,y],[1.589,y],[2.074,-5.037]])
     rod('steel',[-.792,depth,z],[.792,depth,z],.035,12);
   return;
 }
 if(key==='supplies'){
   // Two tailgate panniers bolt to a drop-down tray. The gate remains fitted
   // in inspection mode. Keep its rear lights and reflective panels visible.
   if(!movable(g,'rear'))box('steel',[0,5.067,1.623],[1.479,.471,.067],.012);
   for(const s of sides)onGate(g,s,()=>{
     if(movable(g,'rear')){
       box('steel',[s*.382,5.089,1.623],[.722,.438,.067],.012);
       for(const x of [.13,.652])box('alloy',[s*x,4.89,1.916],[.041,.034,.568],.009);
     }
     const x=s*.382;
     box('ink',[x,4.889,1.844],[.653,.049,.374],.021);
     box('trim',[x,5.284,1.682],[.675,.044,.063],.01);
     box('olive',[x,5.083,1.897],[.653,.356,.495],.043);
     box('rubber',[x,5.083,2.083],[.662,.372,.042],.017);
     box('olive',[x,5.083,2.132],[.671,.383,.082],.028);
     box('gasket',[x,5.084,2.174],[.264,.14,.016],.007);
     tube('steel',[[x-.089,5.084,2.18],[x-.089,5.084,2.227],[x+.089,5.084,2.227],[x+.089,5.084,2.18]],.019,8);
     for(const t of sides){
       const a=x+t*.216;
       box('trim',[a,5.08,2.181],[.047,.382,.018],.006);
       box('trim',[a,5.278,1.916],[.047,.019,.517],.006);
       box('alloy',[a,5.295,2.021],[.079,.024,.134],.008);
       box('ink',[a,5.309,2.021],[.05,.011,.078]);
       rod('steel',[a-.034,5.314,2.039],[a+.034,5.314,2.039],.011,8);
       bolt('alloy',[a,5.308,1.669],.019,'y');
     }
     for(let j=-1;j<=1;j++)box('steel',[x+.088*j,5.263,1.878],[.034,.018,.213],.007);
   });
   return;
 }
 if(key==='chains'){
   // An open triangular cross-section sweeps each run without internal caps.
   // Split on the outer face and meet again in a diamond on the tread.
   for(const s of sides)for(const y of [-2.85,-1.285,1.87,3.435]){
     function point(x,r,a){return [s*(1.191+x),y+r*Math.cos(a),Math.max(.002,.73+r*Math.sin(a))]}
     function strand(mat,p,q,r=.012){
       const [a,b,c]=p,[x,y,z]=q, u=x-a,v=y-b,w=z-c;
       const d=Math.hypot(u,v,w), h=Math.hypot(u,v);
       const U=h>1e-6?[-v/h,u/h,0]:[1,0,0];
       const V=[-w*U[1]/d,w*U[0]/d,(u*U[1]-v*U[0])/d];
       const corners=center=>[0,1,2].map(j=>center.map((value,k)=>{
         const a=j*2*Math.PI/3,offset=r*(Math.cos(a)*U[k]+Math.sin(a)*V[k]);
         return k===2?Math.max(.001,value+offset):value+offset;
       }));
       const P=corners(p),Q=corners(q);
       for(let j=0;j<3;j++)quad(mat,[P[j],P[(j+1)%3],Q[(j+1)%3],Q[j]]);
     }
     for(let j=0;j<10;j++){
       const a=Math.PI*j/5,h=Math.PI/10;
       for(const t of sides){
         const eye=point(.311*t,.521,a),shoulder=point(.319*t,.671,a);
         const edge=point(.283*t,.735,a),top=point(.221*t,.746,a);
         const mid=point(.311*t,.521,a+h);
         strand('alloy',eye,mid);
         strand('bright',mid,point(.311*t,.521,a+2*h));
         strand('bright',eye,shoulder,.014);
         strand('alloy',shoulder,edge,.014);
         strand('bright',edge,top,.014);
         strand('alloy',top,point(0,.751,a+h),.013);
         strand('bright',top,point(0,.751,a-h),.013);
       }
     }
     {
       const a=0;
       box('stripe',point(.318,.521,a),[.023,.052,.096],0,[a,0,0]);
       bolt('alloy',point(.336,.521,a),.017,'x');
     }
   }
 }
}

globalThis.PPKGeometry.builders.crane=(g,run,id,key,cut,low)=>{
 if(!key)return buildCrane(g,low,cut);
 const draw=()=>cranePart(g,key,cut,low);
 if(['rack','lamps','guard'].includes(key))onCab(g,draw);
 else draw();
};
})();

(() => {
'use strict';
// Short wheelbase desert rally 4×4. Forward -Y, Z up, metres.
// All parts of one moving assembly share a pivot, including optional equipment.
const rallyJoints={
 rear:[[.683,1.935,1.082],'z',-1.608],
 passenger:[[.918,-.638,1.082],'z',-1.28],
 cab:[[-.918,-.638,1.082],'z',1.28],
 engine:[[0,-.856,1.332],'x',-1.17]
};
function mount(g,part,draw){
 if(part&&(g.access===part||g.access==='all'))g.hinge(...rallyJoints[part],draw,part);
 else draw();
}

function buildRally(g,low=false,cut=false){
 const S=[-1,1],pi=Math.PI,{plate,quad,bolt}=g;
 const access=!!g.access;
 const box=(m,p,d,b=0,r)=>g.box(m,p,d,b>=.023||!low?b:0,r);
 const cyl=(m,p,r,h,axis='z',n=24)=>g.cyl(m,p,r,h,axis,low?Math.min(n,12):n);
 const bar=(m,a,b,r)=>g.rod(m,a,b,r,low?5:9);
 const line=(m,path,r)=>g.tube(m,path,r,low?4:6);
 function wheel(s,y,spare=false){
   const k=spare?'y':'x',z=spare?(access?1.08:1.06):.414,n=low?20:48;
   const at=(u,v=0,w=0)=>spare?[v,y+u,z+w]:[s*(.868+u),y+v,z+w];
   const band=(m,offset,r,h)=>g.cyl(m,at(offset),r,h,k,n);
   const lip=(m,offset,r,t)=>g.torus(m,at(offset),r,t,k,n,5);
   // Tyre section, rim recesses and offset centre stamped in one set of concentric rings.
   function turn(m,path){
     for(let i=1;i<path.length;i++){
       const point=(j,l)=>at(path[l][0],path[l][1]*Math.cos(j*2*pi/n),path[l][1]*Math.sin(j*2*pi/n));
       for(let j=0;j<n;j++){
         const pts=[point(j,i-1),point(j+1,i-1),point(j+1,i),point(j,i)];
         quad(m,s<0||spare?pts.reverse():pts);
       }
     }
   }
   band('steel',-.083,.231,.108);
   turn('rubber',low?[[-.137,.22],[-.137,.37],[-.121,.413],[.121,.413],[.151,.365],[.151,.224]]:
     [[-.124,.221],[-.143,.317],[-.14,.358],[-.118,.398],[.118,.398],[.14,.368],[.15,.347],[.155,.313],[.152,.282],[.145,.255],[.144,.221]]);
   turn('light',[[.143,.23],[.16,.228],[.164,.215],[.148,.208],[.121,.205],[.131,.184],[.135,.145],[.149,.135],[.149,.07]]);
   band('steel',.139,.079,.039);band('alloy',.166,.057,.033);band('danger',.186,.041,.009);
   for(let j=0;j<16;j++){
     const a=j*pi/8,cp=Math.cos(a),sp=Math.sin(a);
     cyl('grille',at(.133,.171*cp,.171*sp),.026,.009,k,low?6:10);
     if(!low&&j%2===0)bolt('steel',at(.155,.105*cp,.105*sp),.012,k,.018);
   }
   if(low)return;
   lip('rubber',.155,.314,.004);lip('gasket',.151,.285,.005);lip('rubber',.149,.346,.004);
   lip('alloy',.159,.224,.005);lip('bright',.15,.128,.004);
   for(let j=0;j<48;j++)for(const t of S){
     const a=(j+t*.18)*pi/24;
     const c=Math.cos(a),sn=Math.sin(a);
     const tread=[[.002,-.029],[.002,.007],[.136,.032],[.136,-.004]];
     plate('rubber',tread.map(([u,v])=>at(t*u,.385*c-v*sn,.385*sn+v*c)),[0,.0279*c,.0279*sn]);
   }
 }
 // Belly, front skid plate, rails, axles and suspension.
 box('gasket',[0,0,.548],[1.35,3.55,.29],.06);
 box('steel',[0,-.17,.348],[1.21,2.52,.11],.024);
 box('alloy',[0,-1.647,.402],[1.13,.77,.057],.019,[-.28,0,0]);
 if(!cut)box('steel',[0,0,.899],[1.364,3.51,.218],.04);
 for(const s of S){
   box('steel',[.574*s,0,.392],[.095,3.63,.163],.028);
   bar('steel',[s*.537,1.53,.39],[s*.537,1.958,.39],.047);
   cyl('grille',[s*.537,1.96,.39],.037,.004,'y');
 }
 for(const y of [-1.235,1.204]){
   cyl('steel',[0,y,.404],.089,1.8,'x');
   cyl('gasket',[0,y,.39],.155,.358,'x');
   for(const s of S){
     g.stock('terrain',()=>wheel(s,y));
     bar('steel',[.57*s,y-.416,.394],[.78*s,y,.391],.053);
     bar('danger',[.59*s,y,.62],[.74*s,y,.315],.039);
   }
 }
 mount(g,'rear',()=>g.stock('terrain',()=>wheel(1,access?2.04:1.985,true)));
 if(!cut){
   box('paint',[0,-.018,1.089],[1.805,3.64,.302],.045);
   box('paint',[0,-.004,.757],[1.799,1.431,.448],.032);
 }
 // Bonnet. All flush stripes use the same local datum as the pressed panels.
 const hood=(m,x,y,z,w,l,h,r)=>box(m,[x,-1.284+y,1.226+y*.055+z],[w,l,h],r,[.055,0,0]);
 const sideX=z=>.872-(z-1.24)*.094;
 if(!cut){
   hood('gasket',0,0,-.036,1.752,1.096,.083,.02);
   hood('paint',0,0,.01,1.756,1.103,.114,.036);
   hood('paint',0,0,.064,.927,.92,.04,.019);
   hood('ink',0,.412,.089,.587,.07,.012,.005);
   for(let i=0;i<3;i++)hood('trim',0,.389+.021*i,.097,.578,.009,.007);
   box('paint',[0,.498,1.198],[1.786,2.56,.121],.038);
   // Body taper from shoulder to gutter, with a shallower rake at rear.
   const cab=S.flatMap(s=>[[-.792,1.249],[-.28,1.974],[1.695,1.974],[1.767,1.249]].map(([y,z])=>[s*sideX(z),y,z]));
   g.poly('paint',cab,[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3]]);
 }
 if(access)rallyOpenwork(g,low,sideX);
 if(!cut||access){
   box('paint',[0,.718,1.955],[1.66,2.058,.096],.046);
   box('danger',[0,.718,2.001],[.84,1.99,.013],.006);
   for(const s of S){
     box('danger',[s*.472,.718,2.005],[.038,1.96,.006]);
     for(const x of [.553,.669])box('paint',[s*x,.858,2.008],[.032,1.417,.025],.012);
   }
   box('ink',[0,.052,2.022],[.576,.33,.041],.02);
   box('paint',[0,.054,2.058],[.55,.336,.089],.026,[-.08,0,0]);
   box('grille',[0,-.111,2.064],[.455,.022,.042],.007);
   for(const x of [-.16,-.08,0,.08,.16])box('trim',[x,-.124,2.064],[.009,.008,.042]);
   // Station d follows the windscreen. Offset o is measured normal to the glass.
   const slope=-Math.atan2(.512,.725);
   const screen=(x,d,o)=>[x,-.536+Math.sin(-slope)*d-Math.cos(slope)*o,1.6115+Math.cos(slope)*d+Math.sin(-slope)*o];
   const pane=(m,d,w,o,ht,th)=>box(m,screen(0,d,o),[w,th,ht],.016,[slope,0,0]);
   pane('gasket',.009,1.558,.014,.825,.032);
   pane('glass',.009,1.497,.033,.775,.014);
   pane('danger',.334,1.487,.043,.09,.007);
   pane('ink',-.374,1.5,.049,.043,.024);
   for(const x of [-.375,.345]){
     bar('ink',screen(x+.174,-.37,.056),screen(x+.174,-.37,.088),.021);
     bar('ink',screen(x+.174,-.37,.081),screen(x,-.29,.073),.011);
     bar('gasket',screen(x-.3,-.266,.052),screen(x+.3,-.314,.052),.012);
     bar('ink',screen(x-.126,-.28,.064),screen(x+.126,-.30,.064),.011);
   }
 }
 if(cut)rallyCabin(g,low);
 for(const s of S){
   const wall=(mat,profile,x,d=.006)=>plate(mat,profile.map(([y,z])=>[s*x,y,z]),[s*d,0,0]);
   const windowPane=(mat,profile,x,d=.006)=>plate(mat,profile.map(([y,z])=>[s*(sideX(z)+x),y,z]),[s*d,0,0]);
   const driver=access&&(s===-1||g.access==='all');
   // Faceted fenders wrap from the shoulder to the outermost swage, with continuous rubber lips.
   for(const y of [-1.235,1.204]){
     const arc=[[-.573,.553],[-.549,.703],[-.475,.86],[-.362,.967],[-.215,1.025],[-.108,1.037],[.115,1.037],[.237,1.015],[.379,.946],[.477,.838],[.549,.701],[.576,.553]];
     const profile=(v,w,f,h)=>[s*h,y+v*f,.553+(w-.553)*f];
     const row=(v,w)=>[[1,.825],[1,.929],[.958,1.021],[.913,1.038],[.82,1.033],[.801,1.014],[.801,.674]].map(([f,h])=>profile(v,w,f,h));
     for(let i=1;i<arc.length;i++){
       const a=row(...arc[i-1]),b=row(...arc[i]);
       // Fill the vertical quarter panel between the wheel lip and body shoulder.
       const [p,q]=arc[i-1],[r,v]=arc[i];
       wall('paint',[[p+y,.553+(q-.553)*.91],[r+y,.553+(v-.553)*.91],[r+y,1.016],[p+y,1.016]],.71,.183);
       for(let j=0;j<6;j++){
         const tile=[a[j],a[j+1],b[j+1],b[j]];
         quad(j>=4?'gasket':'paint',s<0?tile.reverse():tile);
       }
       if(!low&&i%2===0)bolt('alloy',profile(...arc[i],.873,1.037),.01,'x',.011);
     }
     box('danger',[.879*s,y+.51,.335],[.302,.023,.451],.007,[-.102,0,0]);
     box('ink',[.879*s,y+.503,.516],[.303,.032,.069],.009);
     if(!low)for(const d of [-.1,0,.1])bolt('bright',[.879*s+d,y+.522,.516],.009,'y',.007);
   }
   box('ink',[.896*s,-.013,.522],[.144,1.316,.099],.023);
   bar('alloy',[.977*s,-.64,.49],[.977*s,.605,.49],.036);
   if(!low)for(let i=0;i<17;i++)box('steel',[.953*s,-.568+i*.069,.566],[.075,.026,.008]);
   if(!cut||access){
     if(!driver){
       windowPane('gasket',[[-.734,1.264],[-.247,1.933],[.492,1.933],[.492,1.264]],-.002,.014);
       windowPane('glass',[[-.653,1.3],[-.226,1.888],[.445,1.888],[.445,1.3]],.012);
     }
     const edge=driver?.523:.492;
     windowPane('gasket',[[edge,1.263],[edge,1.933],[1.626,1.933],[1.672,1.263]],-.002,.014);
     windowPane('glass',[[.59,1.301],[.59,1.888],[1.592,1.888],[1.628,1.301]],.012);
     if(!driver){
       windowPane('ink',[[-.315,1.3],[-.315,1.766],[-.291,1.797],[-.291,1.3]],.018);
     }
     windowPane('danger',[[driver?.522:.477,1.256],[driver?.522:.477,1.946],[.561,1.946],[.903,1.256]],.018);
     windowPane('danger',[[.975,1.255],[.628,1.946],[.676,1.946],[1.034,1.255]],.018);
   }
   if(!driver){
     wall('danger',[[.557,1.222],[.882,1.222],[.222,.576],[-.094,.576]],.898);
     wall('danger',[[.941,1.222],[1.002,1.222],[.342,.576],[.281,.576]],.899);
   }
   wall('danger',[[-1.733,1.145],[-.763,1.216],[-.71,1.108],[-1.738,1.037]],.901);
   if(!driver){
     wall('danger',[[-.61,.617],[-.61,.71],[.486,.71],[.486,.617]],.9);
     box('ink',[s*.891,.489,1.251],[.025,2.488,.038],.01);
     line('ink',[[-.653,1.24],[-.639,.674],[-.578,.576],[.421,.576],[.51,.652],[.51,1.249]].map(([y,z])=>[s*.906,y,z]),.007);
     box('gasket',[s*.914,.34,1.143],[.033,.152,.051],.012);
     box('alloy',[s*.933,.34,1.15],[.018,.132,.02],.006);
     if(!low){
       cyl('bright',[s*.911,.371,1.078],.017,.021,'x',12);
       cyl('ink',[s*.924,.371,1.078],.006,.006,'x',8);
   }
   }
   if(!low){
     if(s===1)box('paint',[s*.91,1.303,1.132],[.019,.201,.133],.009);
     if(s===1)box('gasket',[s*.904,1.303,1.132],[.012,.213,.146],.005);
     box('amber',[s*.91,-.905,1.062],[.022,.114,.044],.009);
   }
   if(!cut||access){
     if(!driver){
       windowPane('ink',[[-.629,1.31],[-.494,1.5],[-.464,1.5],[-.464,1.31]],.018,.024);
       bar('gasket',[s*.878,-.516,1.364],[s*1.033,-.583,1.431],.029);
       box('ink',[s*1.052,-.593,1.484],[.215,.103,.155],.031);
       box('alloy',[s*1.052,-.538,1.484],[.17,.011,.116],.005);
     }
     bar('ink',[s*.811,-.284,1.993],[s*.811,1.71,1.993],.014);
     if(!access){
       hood('danger',s*.689,0,.069,.189,1.038,.006);
       hood('danger',s*.542,0,.069,.034,1.038,.006);
       if(!low){
         box('steel',[s*.79,-1.548,1.286],[.092,.075,.016],.007,[.055,0,0]);
         bolt('bright',[s*.79,-1.548,1.3],.019,'z',.014);
       }
     }
   }
 }
 // Rear hatch, hinges, wiper, high-mounted stop lamp and spare carrier.
 if(!cut){
   box('gasket',[0,1.742,1.602],[1.493,.042,.644],.015,[-.093,0,0]);
   box('glass',[0,1.764,1.602],[1.423,.014,.572],.006,[-.093,0,0]);
   box('red',[0,1.749,1.849],[.423,.032,.044],.012,[-.093,0,0]);
 }
 box('trim',[0,1.805,.558],[1.982,.219,.189],.029);
 if(!access){
   box('paint',[0,1.753,.945],[1.745,.179,.592],.024);
   box('gasket',[0,1.848,.956],[1.354,.029,.584],.014);
   box('paint',[0,1.865,.956],[1.329,.023,.562],.01);
   box('steel',[0,1.888,1.06],[.37,.105,.264],.02);
 }
 box('ink',[0,1.864,.581],[1.246,.16,.152],.015);
 if(!cut){
   cyl('ink',[.574,1.784,1.361],.026,.061,'y',12);
   bar('ink',[.574,1.802,1.361],[.387,1.792,1.492],.013);
   bar('gasket',[.183,1.791,1.483],[.64,1.791,1.502],.011);
 }
 for(const s of S){
   box('ink',[s*.777,1.85,.939],[.174,.087,.499],.023);
   for(const [z,m] of [[.758,'light'],[.876,'red'],[.994,'amber'],[1.112,'red']])box(m,[s*.777,1.894,z],[.145,.044,.107],.013);
   box('rubber',[s*.81,1.922,.564],[.243,.046,.1],.015);
   box('red',[s*.81,1.949,.564],[.127,.019,.053],.008);
 }
 // Nose: recessed radiator slats, main headlamps, bumper-integrated indicators.
 box('paint',[0,-1.771,.855],[1.794,.207,.599],.023);
 box('gasket',[0,-1.851,.969],[1.769,.105,.431],.047);
 for(let i=0;i<8;i++)box('steel',[0,-1.92,.802+i*.047],[1.046,.029,.015],.006);
 for(let i=-1;i<=1;i++)box('ink',[i*.481,-1.911,.95],[.022,.022,.338]);
 box('steel',[0,-1.896,.632],[1.985,.266,.244],.053);
 box('ink',[0,-2.015,.643],[.885,.074,.21],.029);
 box('grille',[0,-2.052,.644],[.585,.023,.116],.011);
 for(let i=-5;i<=5;i++)box('steel',[i*.048,-2.065,.644],[.009,.008,.103]);
 for(const s of S){
   box('ink',[s*.692,-1.908,.97],[.353,.052,.341],.025);
   cyl('gasket',[s*.671,-1.943,.97],.143,.078,'y');
   cyl('bright',[s*.671,-1.982,.97],.122,.027,'y');
   cyl('lamp',[s*.671,-1.996,.97],.102,.018,'y');
   g.torus('alloy',[s*.671,-2.006,.97],.11,.009,'y',low?14:32,6);
   box('gasket',[s*.836,-1.943,.973],[.06,.049,.217],.015);
   box('amber',[s*.836,-1.967,.973],[.046,.023,.195],.009);
   box('grille',[s*.794,-2.026,.633],[.223,.048,.12],.017);
   box('lamp',[s*.794,-2.049,.633],[.178,.025,.089],.011);
   g.torus('danger',[s*.47,-1.955,.468],.056,.014,'y',low?12:20,6);
   if(!low){
     for(let i=-2;i<=2;i++)box('bright',[s*.671+i*.032,-2.007,.97],[.002,.004,.195-.017*Math.abs(i)]);
     for(let i=0;i<=2;i++)bolt('alloy',[s*(.336+i*.131),-2.025,.651],.014,'y',.019);
   }
 }
}

// Hollow service shell. The intact exhibition shell has solid faces under
// its doors. Rebuild only those swages, jambs and rails around the trim tub.
function rallyOpenwork(g,low,sideX){
 const {box,plate,cyl,bolt}=g,S=[-1,1];
 const tube=(m,points,r)=>g.tube(m,points,r,low?5:8);
 // Raked pillars, header and the 3/4 rear quarter frame.
 const corners=[[-.792,1.249],[-.28,1.974],[1.695,1.974],[1.767,1.249]];
 const cab=S.flatMap(s=>corners.map(([y,z])=>[s*sideX(z),y,z]));
 const both=g.access==='all';
 g.poly('paint',cab,both?[[0,4,5,1],[1,5,6,2]]:[[4,7,6,5],[0,4,5,1],[1,5,6,2]]);
 const rake=-Math.atan2(.512,.725);
 box('ink',[0,-.52,1.606],[1.511,.023,.82],.009,[rake,0,0]);
 box('glass',[0,-.503,1.598],[1.424,.011,.758],.005,[rake,0,0]);
 for(const s of S){
   plate('glass',[[.59,1.301],[.59,1.87],[1.592,1.87],[1.628,1.301]].map(([y,z])=>[s*(sideX(z)-.049),y,z]),[-s*.009,0,0]);
 }
 if(!both) plate('glass',[[-.653,1.3],[-.226,1.88],[.445,1.88],[.445,1.3]].map(([y,z])=>[sideX(z)-.047,y,z]),[-.009,0,0]);
 for(const s of S){
   box('ink',[s*.807,1.704,1.572],[.068,.064,.709],.019,[.093,0,0]);
   box('trim',[s*.819,1.063,1.278],[.047,1.086,.053],.012);
   box('ink',[s*.392,-.285,1.857],[.477,.084,.099],.023,[-.39,0,0]);
   tube('ink',[[s*.768,-.235,1.889],[s*.793,.438,1.889],[s*.793,1.619,1.889]],.018);
   for(const y of [.569,1.352]){
     box('ink',[s*.768,y,1.544],[.079,.07,.698],.017);
     box('steel',[s*.752,y,1.716],[.048,.095,.089],.012);
   }
 }
 box('ink',[0,.773,1.909],[1.502,1.834,.022],.008);
 box('trim',[0,.745,1.896],[1.461,1.814,.022],.008);
 box('ink',[0,-.294,1.843],[.066,.112,.067],.01);
 box('ink',[0,-.227,1.804],[.249,.041,.086],.015,[-.101,0,0]);
 box('alloy',[0,-.205,1.803],[.214,.008,.063],.003,[-.101,0,0]);
 for(const y of [.334,1.429]){
   box('gasket',[0,y,1.881],[.207,.083,.038],.011);
   box('mark',[0,y,1.861],[.178,.061,.014],.005);
 }
 // Mirror the same aperture, door seals and moving trim across the centreline.
 for(const side of (both?[1,-1]:[1])){
 const point=([x,y,z])=>[side*x,y,z];
 const at=fn=>(m,p,...args)=>fn(m,point(p),...args);
 const box=at(g.box),cyl=at(g.cyl),bolt=at(g.bolt),torus=at(g.torus);
 const tube=(m,points,r)=>g.tube(m,points.map(point),r,low?5:8);
 const post=(m,profile,x,d)=>g.plate(m,profile.map(([y,z])=>[side*x,y,z]),[side*d,0,0]);
 const pane=(m,profile,offset,d)=>g.plate(m,profile.map(([y,z])=>[-side*(sideX(z)+offset),y,z]),[-side*d,0,0]);
 pane('paint',[[-.792,1.238],[-.28,1.974],[-.209,1.974],[-.639,1.37],[-.639,1.238]],0,-.065);
 pane('paint',[[.514,1.237],[.514,1.974],[1.695,1.974],[1.767,1.237]],0,-.047);
 pane('ink',[[-.62,1.24],[-.62,1.37],[-.232,1.918],[-.202,1.904],[-.598,1.351],[-.598,1.24]],-.021,-.054);
 tube('ink',[[-.797,-.613,1.232],[-.797,-.613,1.368],[-.748,-.238,1.895],[-.748,.518,1.895],[-.792,.518,1.245]],.018);
 box('trim',[-.793,.142,1.926],[.101,.739,.064],.011);
 // Front wing and rear quarter panel retain the sill line around the aperture.
 for(const [a,b] of [[-1.838,-.654],[.518,1.802]]){
   box('paint',[-.807,(a+b)*.5,1.089],[.191,b-a,.302],.021);
   box('ink',[-.689,(a+b)*.5,.935],[.039,b-a,.047],.006);
   box('steel',[-.672,(a+b)*.5,.815],[.04,b-a,.29],.009);
 }
 box('trim',[-.722,1.098,1.064],[.063,1.139,.334],.018);
 box('ink',[-.779,1.114,1.227],[.21,1.179,.036],.01);
 box('alloy',[-.766,-1.23,1.229],[.115,.909,.035],.007);
 box('rubber',[-.706,-1.219,1.239],[.021,.897,.021],.006);
 box('paint',[-.805,.616,.755],[.189,.196,.445],.017);
 box('paint',[-.805,-.688,.755],[.189,.067,.445],.017);
 box('paint',[-.738,-.072,.646],[.126,1.174,.227],.021);
 box('ink',[-.695,-.065,.752],[.102,1.103,.053],.011);
 box('alloy',[-.73,-.091,.772],[.042,.912,.017],.005);
 box('ink',[-.71,.557,.995],[.074,.095,.474],.012);
 box('ink',[-.736,-.681,.981],[.056,.087,.494],.012);
 box('ink',[-.891,1.129,1.251],[.025,1.212,.038],.01);
 box('ink',[-.89,-.705,1.251],[.025,.099,.038],.009);
 tube('rubber',[[-.745,-.649,1.243],[-.743,-.649,.831],[-.743,-.564,.782],[-.743,.437,.782],[-.743,.507,.837],[-.745,.507,1.23]],.012);
 tube('bright',[[-.801,.537,1.077],[-.801,.505,1.077],[-.829,.505,1.077],[-.829,.537,1.077]],.006);
 // Split the diagonal paint stripe along the shut line.
 function stripe(rear){
   for(const [a,b,c,d] of [[.557,.882,.222,-.094],[.941,1.002,.342,.281]]){
     const x=rear?.523:.503,h=(start,end)=>1.222-.646*(start-x)/(start-end);
     post('danger',rear?[[a,1.222],[b,1.222],[x,h(b,c)],[x,h(a,d)]]:
       [[x,h(a,d)],[x,h(b,c)],[c,.576],[d,.576]],-.899,-.006);
   }
 }
 stripe(true);
 for(const z of [.809,1.14]){
   box('steel',[-.886,-.678,z],[.073,.068,.084],.011);
   cyl('alloy',[-.918,-.638,z],.017,.104,'z',14);
   for(const q of S)bolt('ink',[-.918,-.638,z+q*.055],.012);
 }
 mount(g,side>0?'cab':'passenger',()=>{
   // Outer skin, bevelled return, removable armour and door card move together.
   const edge=[[-.631,1.243],[-.624,.68],[-.565,.583],[.414,.583],[.502,.656],[.502,1.243]];
   post('paint',edge,-.852,-.049);
   post('paint',[[-.59,1.245],[-.59,.856],[-.524,.813],[.402,.813],[.465,.857],[.465,1.245]],-.763,-.101);
   tube('ink',edge.map(([y,z])=>[-.905,y,z]),.006);
   stripe(false);
   post('danger',[[-.606,.618],[-.606,.708],[.48,.708],[.48,.618]],-.901,-.006);
   box('ink',[-.891,-.066,1.25],[.032,1.124,.037],.009);
   box('gasket',[-.914,.34,1.143],[.033,.152,.051],.012);
   box('alloy',[-.933,.34,1.15],[.018,.132,.02],.006);
   cyl('bright',[-.911,.371,1.078],.017,.021,'x',12);
   cyl('ink',[-.924,.371,1.078],.006,.006,'x',8);
   for(const z of [.809,1.14]){
     box('steel',[-.911,-.598,z],[.035,.089,.057],.008);
     cyl('ink',[-.918,-.638,z],.02,.054,'z',14);
   }
   box('trim',[-.753,-.062,1.015],[.041,1.008,.382],.019);
   box('ink',[-.774,-.062,1.226],[.158,1.043,.044],.012);
   box('seat',[-.731,-.052,1.047],[.039,.769,.231],.02);
   box('ink',[-.71,-.046,1.014],[.086,.452,.058],.018);
   tube('alloy',[[-.725,-.267,1.126],[-.677,-.244,1.126],[-.677,-.147,1.126],[-.725,-.126,1.126]],.011);
   box('ink',[-.714,.267,1.138],[.046,.129,.072],.013);
   box('steel',[-.686,.274,1.141],[.019,.096,.029],.008);
   cyl('grille',[-.715,-.391,.919],.074,.041,'x');
   torus('steel',[-.694,-.391,.919],.061,.005,'x',18,5);
   if(!low){
     for(let i=-3;i<=3;i++)box('steel',[-.691,-.391,.919+i*.013],[.007,.102-.009*Math.abs(i),.004]);
     for(const z of [.865,1.172])for(const y of [-.526,.405])bolt('bright',[-.729,y,z],.009,'x');
     box('ink',[-.808,.464,1.101],[.047,.015,.076],.004);
   }
   const frame=[[-.579,1.24],[-.579,1.346],[-.208,1.87],[.486,1.87],[.486,1.24]];
   pane('paint',frame,-.02,.029);
   pane('ink',[[-.551,1.271],[-.551,1.341],[-.199,1.853],[.461,1.853],[.461,1.271]],-.019,-.012);
   pane('glass',[[-.528,1.302],[-.528,1.342],[-.18,1.824],[.431,1.824],[.431,1.302]],-.032,-.006);
   pane('ink',[[-.315,1.3],[-.315,1.639],[-.291,1.676],[-.291,1.3]],-.038,-.012);
   pane('gasket',[[-.551,1.271],[-.551,1.341],[-.199,1.853],[.461,1.853],[.461,1.271]],.01,.008);
   pane('glass',[[-.528,1.302],[-.528,1.342],[-.18,1.824],[.431,1.824],[.431,1.302]],.019,.006);
   pane('ink',[[-.315,1.3],[-.315,1.639],[-.291,1.676],[-.291,1.3]],.026,.018);
   pane('ink',[[-.562,1.31],[-.493,1.446],[-.461,1.446],[-.461,1.31]],.026,.028);
   tube('gasket',[[-.878,-.516,1.364],[-1.033,-.583,1.431]],.029);
   box('ink',[-1.052,-.593,1.484],[.215,.103,.155],.031);
   box('alloy',[-1.052,-.538,1.484],[.17,.011,.116],.005);
 });
 }
 rallyRear(g,low);
 rallyHood(g,low);
}

// Tailgate pivots on the right, with a forged hinge pin clear of the lamp.
function rallyRear(g,low){
 const {box,bolt,cyl,rod,tube}=g,S=[-1,1];
 box('paint',[0,1.738,.718],[1.69,.184,.122],.012);
 box('steel',[0,1.727,.778],[1.249,.14,.012],.004);
 for(let i=-6;i<=6;i++)box('alloy',[i*.091,1.693,.781],[.022,.134,.008]);
 box('ink',[0,1.824,.721],[1.173,.029,.023],.007);
 box('ink',[0,1.693,1.9],[1.482,.109,.063],.019);
 for(const s of S){
   box('paint',[s*.774,1.741,1.005],[.198,.209,.499],.02);
   box('paint',[s*.742,1.708,1.579],[.17,.142,.694],.021,[.093,0,0]);
   tube('rubber',[[s*.65,1.799,.775],[s*.65,1.799,1.222],[s*.65,1.716,1.849],[s*.629,1.712,1.881],[0,1.712,1.881]],.011,9);
   box('trim',[s*.649,1.702,1.018],[.062,.121,.46],.014);
   box('ink',[s*.661,1.707,1.545],[.04,.061,.612],.017,[.093,0,0]);
 }
 for(const z of [.847,1.432]){
   const y=z>1.3?1.831:1.885;
   box('ink',[.686,y,z],[.02,2*(1.93-y),.096],.007);
   cyl('steel',[.683,1.935,z],.022,.136,'z',14);
   for(const s of S)bolt('alloy',[.683,1.935,z+s*.068],.015,'z');
 }
 mount(g,'rear',()=>{
   box('gasket',[0,1.838,1.009],[1.331,.035,.462],.012);
   box('paint',[0,1.865,1.015],[1.323,.023,.47],.011);
   box('steel',[0,1.9,1.068],[.37,.102,.249],.02);
   box('steel',[0,1.804,1.042],[1.187,.042,.413],.018);
   box('trim',[0,1.782,1.031],[1.113,.036,.36],.016);
   box('ink',[0,1.763,1.03],[.967,.011,.217],.005);
   for(let i=0;i<5;i++)box('steel',[0,1.754,.946+.043*i],[.906,.013,.012],.004);
   box('gasket',[-.392,1.75,1.168],[.231,.027,.049],.012);
   tube('alloy',[[-.473,1.74,1.167],[-.459,1.704,1.167],[-.322,1.704,1.167],[-.31,1.74,1.167]],.011,10);
   box('ink',[-.545,1.89,1.193],[.153,.036,.041],.007);
   box('alloy',[-.545,1.91,1.193],[.123,.013,.017],.005);
   if(!low)for(const s of S)for(const z of [.892,1.173])bolt('bright',[s*.521,1.762,z],.011,'y');
   // The glass, rear wiper and third stop all ride on the upper surround.
   box('paint',[0,1.804,1.549],[1.26,.072,.67],.023,[.093,0,0]);
   box('gasket',[0,1.847,1.557],[1.212,.027,.599],.012,[.093,0,0]);
   box('glass',[0,1.866,1.557],[1.168,.017,.552],.007,[.093,0,0]);
   box('gasket',[0,1.766,1.557],[1.207,.014,.591],.005,[.093,0,0]);
   box('glass',[0,1.754,1.557],[1.167,.013,.554],.005,[.093,0,0]);
   box('red',[0,1.85,1.817],[.423,.032,.044],.012,[.093,0,0]);
   cyl('ink',[.531,1.902,1.375],.026,.061,'y',12);
   rod('ink',[.531,1.922,1.375],[.327,1.908,1.523],.013,8);
   rod('gasket',[.138,1.901,1.512],[.565,1.901,1.531],.011,9);
   for(const z of [.847,1.432]){
     box('steel',[.642,1.932,z],[.08,.031,.064],.011);
     box('steel',[.618,1.89,z],[.039,.084,.063],.009);
     cyl('ink',[.683,1.935,z],.026,.063,'z',14);
   }
 });
}

// The thin folded outer panel clears the tall rocker covers in both trims.
function rallyHood(g,low){
 const {box,cyl,rod,bolt}=g,S=[-1,1];
 const at=(x,d,h)=>[x,-1.284+d,1.226+d*.055+h];
 const leaf=(m,x,d,h,w,l,t,r)=>box(m,at(x,d,h),[w,l,t],r,[.055,0,0]);
 box('paint',[0,-.806,1.274],[1.748,.093,.069],.014,[.055,0,0]);
 box('ink',[0,-.796,1.314],[1.399,.047,.009],.004,[.055,0,0]);
 for(const s of S){
   box('steel',[s*.538,-.817,1.319],[.125,.078,.024],.008);
   cyl('alloy',[s*.538,-.856,1.332],.017,.122,'x',14);
   for(const x of [.488,.588])bolt('ink',[s*x,-.817,1.334],.009);
   leaf('paint',s*.851,-.055,.014,.082,.968,.042,.009);
   leaf('gasket',s*.741,-.055,.013,.083,.941,.024,.009);
 }
 mount(g,'engine',()=>{
   leaf('paint',0,-.065,.055,1.748,.966,.014,.006);
   leaf('paint',0,-.051,.071,.927,.835,.026,.011);
   leaf('ink',0,.318,.089,.587,.07,.012,.005);
   for(let i=0;i<3;i++)leaf('trim',0,.295+.021*i,.097,.578,.009,.007);
   leaf('ink',0,-.021,.038,1.064,.715,.01,.004);
   leaf('steel',0,-.459,.023,1.359,.043,.034,.009);
   box('ink',[0,-1.74,1.222],[.146,.035,.032],.006);
   for(const s of S){
     leaf('danger',s*.689,-.065,.067,.189,.922,.006,.003);
     leaf('danger',s*.542,-.065,.067,.034,.922,.006,.002);
     leaf('steel',s*.527,.382,.078,.056,.091,.026,.007);
     leaf('steel',s*.625,-.019,.025,.059,.838,.036,.009);
     rod('alloy',at(s*.577,-.411,.025),at(s*.283,.337,.025),.008,8);
     leaf('steel',s*.79,-.264,.073,.092,.075,.016,.007);
     bolt('bright',[s*.79,-1.548,1.3],.019,'z',.014);
     if(!low)for(const d of [-.366,-.199,.114,.286])bolt('bright',at(s*.625,d,.005),.009,'z');
   }
 });
}

// Open cut at window-sill level. Coordinates are shared with the intact doors and fenders.
function rallyCabin(g,low){
 const S=[-1,1],pi=Math.PI;
 const box=(m,p,d,r=0,a)=>g.box(m,p,d,low?0:r,a);
 const rod=(m,a,b,r)=>g.rod(m,a,b,r,low?5:9);
 const tube=(m,points,r)=>g.tube(m,points,r,low?4:7);
 const cyl=(m,p,r,d,axis='z',n=16)=>g.cyl(m,p,r,d,axis,low?8:n);
 // Sheet metal tub, transmission tunnel, carpet and tread plates.
 box('steel',[0,-.004,.688],[1.35,3.455,.08],.019);
 box('gasket',[0,.444,.744],[1.353,2.447,.042],.012);
 box('ink',[0,.012,.803],[.218,1.267,.128],.026);
 box('steel',[0,-.749,.972],[1.513,.071,.495],.021);
 if(!g.access){
   box('trim',[0,1.657,.98],[1.526,.031,.489],.009);
   box('ink',[0,1.669,1.228],[1.575,.076,.029],.007);
 }
 box('paint',[0,-1.746,1.174],[1.774,.166,.062],.017);
 box('steel',[0,-1.655,1.166],[1.473,.042,.034],.008);
 for(const s of S){
   if(!g.access||s===1&&g.access!=='all'){
     box('paint',[s*.807,-.018,1.089],[.191,3.64,.302],.027);
     box('paint',[s*.805,-.004,.756],[.189,1.431,.448],.026);
     box('ink',[s*.689,.492,.921],[.037,2.307,.048],.006);
     box('ink',[s*.689,-1.221,.94],[.037,.915,.045],.006);
     box('steel',[s*.663,-.001,.818],[.032,3.355,.295],.011);
     box('trim',[s*.721,.502,1.056],[.06,2.342,.337],.016);
     box('ink',[s*.717,.475,1.226],[.069,2.369,.033],.009);
     box('ink',[s*.823,.485,1.236],[.117,2.364,.016],.005);
     box('alloy',[s*.753,-1.232,1.229],[.106,.905,.035],.007);
     box('rubber',[s*.706,-1.223,1.24],[.021,.891,.021],.006);
     box('trim',[s*.686,-.081,1.016],[.053,.756,.297],.021);
     box('ink',[s*.646,-.046,1.014],[.086,.452,.058],.018);
     tube('alloy',[[s*.681,-.266,1.126],[s*.626,-.252,1.126],[s*.626,-.155,1.126],[s*.681,-.139,1.126]],.011);
   }
   box('rubber',[s*.381,-.329,.771],[.488,.526,.013],.005);
   if(!low){
     for(let j=0;j<7;j++)box('steel',[s*.381,-.535+j*.062,.781],[.431,.014,.006]);
     if(!g.access||s===1&&g.access!=='all'){
       for(const y of [-1.564,-.904,-.587,.477,.994,1.608])g.bolt('steel',[s*.778,y,1.247],.012);
       cyl('grille',[s*.652,.186,.936],.061,.026,'x');
       g.torus('steel',[s*.635,.186,.936],.052,.005,'x',18,5);
     }
   }
   // Front bucket, seat rails, bolsters, harness apertures and padded head restraint.
   const x=s*.367;
   for(const q of S)box('alloy',[x+.173*q,.088,.794],[.037,.571,.054],.009);
   box('ink',[x,.109,.851],[.488,.513,.087],.032);
   box('seat',[x,.072,.907],[.371,.434,.066],.029,[-.047,0,0]);
   box('ink',[x,.342,1.137],[.458,.098,.576],.038,[-.142,0,0]);
   box('seat',[x,.289,1.141],[.344,.062,.507],.025,[-.142,0,0]);
   box('gasket',[x,.409,1.472],[.299,.123,.209],.052,[-.12,0,0]);
   box('seat',[x,.348,1.476],[.256,.054,.178],.02,[-.12,0,0]);
   for(const q of S){
     box('ink',[x+q*.206,.086,.934],[.079,.46,.126],.032,[-.123,0,0]);
     box('ink',[x+q*.192,.244,1.148],[.081,.172,.461],.033,[-.199,0,0]);
     box('grille',[x+.092*q,.309,1.329],[.081,.103,.057],.018);
     box('danger',[x+.09*q,.239,1.14],[.046,.018,.382],.006,[-.157,0,0]);
     box('danger',[x+.09*q,.291,1.333],[.046,.056,.021]);
     box('alloy',[x+.09*q,.229,1.189],[.061,.023,.047],.005,[-.157,0,0]);
     box('ink',[x+.09*q,.215,1.19],[.04,.008,.021]);
     g.plate('danger',[[.064,.222],[.111,.222],[.039,.038],[.012,.041]].map(([u,y])=>[x+u*q,y,.946]),[0,0,.013]);
     if(!low){
       tube('steel',[[x+q*.209,-.123,.999],[x+q*.209,.179,.965],[x+q*.19,.211,1.149],[x+q*.19,.247,1.352]],.005);
       cyl('alloy',[x+.239*q,.267,.941],.034,.022,'x');
     }
   }
   cyl('steel',[x,.042,.959],.047,.024);
   cyl('bright',[x,.042,.974],.028,.01);
   if(!low)for(let k=0;k<4;k++)box('ink',[x,-.096+.049*k,.943],[.31,.005,.006]);
 }
 // Dashboard with recessed gauges, screen, ventilation slots and heater controls.
 box('ink',[0,-.611,1.097],[1.411,.245,.224],.047);
 box('trim',[0,-.613,1.216],[1.39,.214,.047],.02);
 box('gasket',[-.367,-.565,1.21],[.459,.205,.135],.052);
 for(const x of [-.464,-.308]){
   cyl('steel',[x,-.464,1.183],.072,.022,'y');
   cyl('grille',[x,-.448,1.183],.063,.017,'y');
   if(!low){
     for(let j=-4;j<=4;j++){
       const a=j*.476;
       box(j===4?'danger':'light',[x+.052*Math.sin(a),-.436,1.183+.052*Math.cos(a)],[.005,.005,.01],0,[0,a,0]);
     }
     rod('danger',[x,-.431,1.183],[x+(x<-.4?-.036:.023),-.431,1.214],.004);
   }
 }
 box('ink',[0,-.502,1.038],[.265,.142,.361],.026);
 box('steel',[0,-.424,1.136],[.219,.019,.13],.007);
 box('grille',[0,-.41,1.136],[.197,.01,.111]);
 box('screen',[0,-.402,1.136],[.18,.007,.097]);
 for(const x of [-.071,0,.071])cyl('alloy',[x,-.424,1.005],.023,.031,'y',10);
 box('trim',[.384,-.473,1.083],[.384,.038,.123],.012);
 box('ink',[.38,-.451,1.116],[.088,.017,.024],.006);
 for(const x of [-.612,.61,.215]){
   box('grille',[x,-.49,1.16],[.09,.028,.075],.008);
   if(!low)for(let i=-1;i<=1;i++)box('alloy',[x,-.474,1.16+.02*i],[.076,.007,.006]);
 }
 // Steering column and dished wheel oriented towards the driver.
 const hub=[-.367,-.278,1.178];
 const grip=a=>[hub[0]+.168*Math.cos(a),hub[1]-.087*Math.sin(a),hub[2]+.144*Math.sin(a)];
 rod('steel',[-.367,-.537,1.02],hub,.032);
 const count=low?14:32;
 for(let j=0;j<count;j++)rod(j===count/4?'stripe':'gasket',grip(j*2*pi/count),grip((j+1)*2*pi/count),.017);
 for(const a of [-pi*.5,pi*.02,pi*.98])rod('alloy',hub,grip(a),.019);
 rod('ink',[-.367,-.302,1.159],[-.367,-.254,1.194],.058);
 if(!low)for(const x of [-.465,-.375,-.26]){
   rod('steel',[x,-.573,1.002],[x,-.482,.847],.009);
   box('alloy',[x,-.474,.852],[.052,.018,.075],.005,[.285,0,0]);
 }
 // Shifter boots, shift knob and parking brake.
 box('steel',[0,-.185,.869],[.178,.249,.031],.011);
 for(let i=0;i<4;i++)cyl('gasket',[0,-.18,.892+i*.013],.072-i*.011,.016,'z',10);
 rod('alloy',[0,-.18,.929],[0,-.148,1.073],.013);
 cyl('rubber',[0,-.148,1.088],.032,.053,'z',12);
 rod('steel',[0,.183,.861],[0,.033,.958],.019);
 rod('ink',[0,.049,.949],[0,-.031,.996],.023);
 // Triangulated rear hoop, tie-down loops and removable cargo boxes.
 for(const s of S){
   tube('steel',[[s*.601,.526,.767],[s*.601,.526,1.642],[s*.536,.526,1.704],[0,.526,1.704]],.03);
   rod('steel',[s*.601,.526,1.571],[s*.598,1.541,.799],.025);
   rod('alloy',[s*.565,.526,1.508],[0,.526,.938],.018);
   box('steel',[s*.596,.526,.782],[.143,.127,.032],.006);
   if(!low)for(const y of [.687,1.522])g.torus('bright',[s*.484,y,.784],.034,.007,'y',13,5);
 }
 box('trim',[0,.532,.932],[1.226,.07,.07],.012);
 for(let i=-6;i<=6;i++)box('steel',[i*.091,1.076,.773],[.022,1.054,.017]);
 // Only the cases lift out. Keep the tie-downs and the roll cage.
 g.stock('cargo',()=>{
   for(const s of S){
     const x=s*.257,y=s<0?.953:1.168,z=s<0?.937:.895,m=s<0?'olive':'steel';
     box(m,[x,y,z],[.443,.644,2*(z-.78)],.042);
     const top=z*2-.78;
     box('gasket',[x,y,top],[.455,.656,.021],.009);
     box(m,[x,y,top+.036],[.452,.65,.059],.019);
     for(const q of S){
       box('ink',[x,y+.208*q,top+.073],[.461,.047,.015],.005);
       for(const t of S)box('ink',[x+.227*t,y+.208*q,z+.036],[.012,.047,top-.78+.075]);
       box('alloy',[x+.221*s,y+.208*q,top+.036],[.028,.057,.058],.006);
     }
     tube('alloy',[[x-.076,y,top+.063],[x-.057,y,top+.097],[x+.057,y,top+.097],[x+.076,y,top+.063]],.011);
   }
 });
 // Fixed engine bay elements stay when either power unit is lifted out.
 box('grille',[0,-1.201,.747],[1.35,.874,.044],.019);
 box('steel',[0,-1.604,.999],[1.24,.088,.394],.015);
 box('grille',[0,-1.604,1.206],[1.186,.057,.021]);
 if(!low)for(let i=-13;i<=13;i++)box('alloy',[i*.043,-1.604,1.218],[.011,.052,.006]);
 for(const s of S){
   box('trim',[s*.535,-1.156,.85],[.314,.654,.164],.02);
   cyl('steel',[s*.576,-1.222,.997],.111,.17);
   cyl('alloy',[s*.576,-1.222,1.092],.091,.033);
   cyl('ink',[s*.576,-1.222,1.117],.043,.021);
   if(!low)for(let j=0;j<3;j++)g.bolt('bright',[s*.576+.066*Math.cos(j*pi*2/3),-1.222+.066*Math.sin(j*pi*2/3),1.114],.011);
 }
 box('ink',[-.527,-.965,1.032],[.258,.221,.214],.022);
 box('steel',[-.527,-.965,1.153],[.267,.23,.033],.008);
 for(const s of S)cyl(s===1?'danger':'gasket',[-.527+s*.08,-.965,1.18],.021,.031);
 box('light',[.534,-.944,1.008],[.187,.192,.192],.033);
 cyl('stripe',[.534,-.944,1.114],.043,.032);
 g.stock('power',()=>rallyEngine(g,false,low));
}

// Both engines sit on the same pair of front crossmembers.
function rallyEngine(g,upgrade,low){
 const box=(m,p,d,r=0,a)=>g.box(m,p,d,low?0:r,a);
 const cyl=(m,p,r,d,ax='z',n=16)=>g.cyl(m,p,r,d,ax,low?8:n);
 const tube=(m,points,r)=>g.tube(m,points,r,low?4:8);
 const S=[-1,1];
 for(const y of [-1.336,-1.016])box('steel',[0,y,.808],[.676,.079,.084],.012);
 box('steel',[0,-1.17,.927],[.384,.568,.277],.029);
 box('alloy',[0,-1.17,1.067],[.414,.595,.09],.021);
 for(const x of [-.137,0,.137]){
   const z=x===0?.932:1.034;
   cyl('gasket',[x,-1.483,z],.081,.061,'y');
   cyl('alloy',[x,-1.517,z],.061,.012,'y');
   cyl('steel',[x,-1.536,z],.027,.023,'y');
 }
 box('ink',[.306,-1.32,.985],[.109,.306,.202],.018);
 if(!low)for(let j=0;j<7;j++)box('steel',[.306,-1.45+j*.044,1.091],[.11,.012,.014]);
 if(upgrade){
   // Paired rocker covers, crossing intake ducts and ribbed central plenum.
   for(const s of S){
     box('steel',[s*.176,-1.158,1.119],[.199,.558,.114],.021,[0,s*.276,0]);
     box('danger',[s*.183,-1.16,1.172],[.174,.523,.065],.015,[0,s*.276,0]);
     if(!low)for(let j=-4;j<=4;j++)box('bright',[s*.185,-1.16+.052*j,1.205],[.137,.013,.012],.003,[0,s*.276,0]);
     tube('alloy',[[s*.069,-1.34,1.176],[s*.139,-1.427,1.17],[s*.253,-1.457,1.138],[s*.325,-1.418,1.09]],.038);
     cyl('ink',[s*.326,-1.418,1.05],.051,.109);
     cyl('steel',[s*.326,-1.418,1.098],.056,.022);
   }
   box('gasket',[0,-1.165,1.163],[.187,.449,.113],.024);
   box('ink',[0,-1.174,1.228],[.174,.431,.027],.008);
   for(let j=0;j<3;j++)box('alloy',[(j-1)*.038,-1.174,1.246],[.017,.362,.008]);
   tube('rubber',[[0,-.974,1.184],[0,-.88,1.157],[-.273,-.853,1.049],[-.324,-.929,1.006]],.039);
 }else{
   // Single cam cover and the four runners of the original engine.
   box('gasket',[0,-1.162,1.127],[.265,.551,.042],.012);
   box('alloy',[0,-1.162,1.174],[.246,.544,.078],.023);
   for(let i=-1;i<=1;i++)box('steel',[i*.054,-1.228,1.216],[.021,.336,.01]);
   cyl('gasket',[0,-.969,1.224],.041,.033);
   cyl('stripe',[0,-.969,1.243],.027,.007);
   for(let i=0;i<4;i++){
     const y=-1.355+i*.124;
     tube('alloy',[[-.098,y,1.131],[-.205,y,1.152],[-.277,y,1.107],[-.295,y,1.003]],.032);
     if(!low)tube('ink',[[.064,y,1.212],[.192,y,1.169],[.235,y+.057,1.051]],.011);
   }
   cyl('steel',[-.295,-1.164,.986],.043,.519,'y');
   tube('rubber',[[.335,-1.293,1.068],[.332,-1.174,1.124],[.306,-.968,1.124],[.084,-.962,1.09]],.043);
   for(const y of [-1.125,-1.009])cyl('alloy',[.322,y,1.124],.048,.019,'y');
 }
 if(!low)for(const s of S)for(let i=0;i<5;i++){
   g.bolt('steel',[s*(upgrade?.233:.099),-1.397+i*.112,upgrade?1.196:1.209],.011,'z',.016);
 }
}

// Each accessory is built independently in body coordinates and may be fitted with all others.
function rallyPart(g,key,cut=false,low=false){
 const S=[-1,1],{box,cyl,tube,rod,bolt,torus}=g;
 if(key==='power'){
   if(cut){rallyEngine(g,true,low);if(!g.access)return;}
   mount(g,'engine',()=>{
     // The intake follows the bonnet rake. Leave the existing stripe and vent unobstructed.
     const point=(x,d,h)=>[x,-1.284+d,1.31+.055*d+h];
     const layer=(m,d,h,w,l,t,r)=>box(m,point(0,d,h),[w,l,t],r,[.055,0,0]);
     layer('gasket',-.028,.007,.749,.564,.022,.009);
     layer('steel',-.028,.023,.732,.548,.021,.009);
     const wall=[[-.264,.033],[-.264,.155],[-.174,.161],[.193,.056],[.202,.033]];
     g.plate('ink',wall.map(([d,h])=>point(-.317,d,h)),[.634,0,0]);
     for(const s of S){
       g.plate('danger',wall.map(([d,h])=>point(s*.317,d,h)),[s*.014,0,0]);
       for(const d of [-.244,-.098,.041,.19])bolt('bright',point(s*.349,d,.036),.009,'z',.009);
     }
     box('grille',point(0,-.273,.095),[.591,.018,.099],.006);
     if(!low)for(let i=-9;i<=9;i++)box('steel',point(.029*i,-.285,.095),[.009,.008,.089]);
     for(const h of [.066,.098,.13])box('trim',point(0,-.292,h),[.576,.009,.006]);
     layer('ink',-.23,.16,.677,.136,.021,.007);
   });
 }
 if(cut&&!g.access&&(key==='snorkel'||key==='rack'))return;
 // A deeper sidewall, open six-spoke rim and staggered mud tread, including the tailgate spare.
 if(key==='terrain'){
   function wheel(s,y,spare=false){
     const axis=spare?'y':'x',tau=Math.PI*2;
     const at=(u,v=0,w=0)=>spare?[-v,y+u,1.076+w]:[s*(.868+u),y+s*v,.414+w];
     const radial=(u,r,a)=>at(u,r*Math.cos(a),r*Math.sin(a));
     const disk=(m,u,r,d,n=20)=>cyl(m,at(u),r,d,axis,n);
     function turn(m,path,n=36){
       for(let j=0;j<n;j++){
         const a=j*tau/n,b=(j+1)*tau/n;
         for(let l=1;l<path.length;l++){
           const p=path[l-1],q=path[l];
           g.quad(m,[radial(...p,a),radial(...p,b),radial(...q,b),radial(...q,a)]);
         }
       }
     }
     if(low){
       // A reduced section keeps the contact patch, red centre, spoke gap and shoulder step.
       turn('rubber',[[-.119,.191],[-.148,.346],[-.103,.388],[.11,.388],[.167,.322],[.16,.258],[.146,.19]],20);
       for(let j=0;j<24;j++){
         const a=j*tau/24,c=Math.cos(a),t=Math.sin(a);
         for(const side of S){
           const shift=side*(j%2?-.009:.009);
           const tread=[[.002,-.04],[.155,-.018+shift],[.155,.044+shift],[.002,.021]];
           g.plate('rubber',tread.map(([u,q])=>at(side*u,c*.36-t*q,t*.36+c*q)),spare?[-c*.0525,0,t*.0525]:[0,s*c*.0525,t*.0525]);
         }
       }
       turn('ink',[[-.12,.172],[-.12,.21],[.16,.21],[.16,.171],[-.12,.172]],16);
       turn('alloy',[[.16,.171],[.163,.174],[.163,.203]],16);
       disk('steel',-.074,.154,.101,12);
       disk('alloy',.04,.138,.016,16);
       disk('ink',.102,.073,.102,12);
       for(let i=0;i<6;i++){
         const a=i*tau/6,c=Math.cos(a),t=Math.sin(a);
         const spoke=[[.066,-.03],[.175,-.032],[.175,.028],[.069,.023]];
         g.plate('steel',spoke.map(([r,d])=>at(.113,r*c-t*d,r*t+c*d)),spare?[0,.037,0]:[s*.037,0,0]);
         bolt('bright',radial(.157,.055,a),.011,axis,.013);
       }
       disk('danger',.164,.036,.026,10);
       disk('alloy',.18,.021,.011,7);
       return;
     }
     turn('rubber',[[-.119,.191],[-.148,.28],[-.145,.346],[-.132,.374],[-.103,.385],[.11,.385],[.148,.361],[.164,.307],[.16,.258],[.149,.201],[.135,.19]]);
     turn('gasket',[[.164,.306],[.169,.302],[.169,.293],[.163,.291],[.164,.306]]);
     // An S-shaped tread block spans the crown between alternating shoulder lugs.
     for(let j=0;j<24;j++){
       const a=j*tau/24,c=Math.cos(a),t=Math.sin(a);
       const lug=(m,r,h,path)=>g.plate(m,path.map(([u,q])=>at(u,c*r-t*q,t*r+c*q)),spare?[-c*h,0,t*h]:[0,s*c*h,t*h]);
       const flip=j%2?1:-1;
       lug('rubber',.379,.034,[[-.067,-.022],[-.048,-.041],[.064,.001],[.064,.026],[.036,.036],[-.067,-.003]].map(([u,q])=>[u*flip,q]));
       for(const side of S){
         const far=side*flip;
         lug('rubber',.351,.0615,[[.073,-.026],[.139,-.043],[.157,-.022],[.157,.021],[.132,.028],[.075,.012]].map(([u,q])=>[side*u,q+far*.012]));
       }
       if(j%2===0)lug('rubber',.322,.062,[[.142,-.032],[.163,-.017],[.171,.005],[.163,.022],[.142,.022]]);
     }
     // Barrel wall, polished bead-lock lip, floating brake disc and caliper visible through the gaps.
     turn('ink',[[-.12,.189],[-.12,.21],[.139,.21],[.159,.202],[.159,.168],[.124,.164],[-.12,.171],[-.12,.189]]);
     turn('alloy',[[.159,.168],[.163,.168],[.163,.199],[.158,.205],[.154,.205],[.154,.202]]);
     disk('steel',-.074,.154,.101);
     disk('ink',.023,.141,.029);
     disk('alloy',.04,.138,.016,32);
     disk('steel',.052,.096,.018);
     box('danger',at(.054,-.122,.016),spare?[.039,.042,.101]:[.042,.039,.101],.009);
     disk('ink',.098,.075,.082);
     disk('steel',.143,.069,.023);
     for(let i=0;i<6;i++){
       const a=i*tau/6,c=Math.cos(a),t=Math.sin(a);
       const spoke=[[.066,-.03],[.163,-.036],[.175,-.018],[.175,.028],[.069,.023]];
       const contour=spoke.map(([r,d])=>at(.113,r*c-t*d,r*t+c*d));
       g.plate('steel',contour,spare?[0,.037,0]:[s*.037,0,0]);
       g.plate('ink',[[.092,-.008],[.163,-.014],[.163,.005],[.092,.007]].map(([r,d])=>at(.149,r*c-t*d,r*t+c*d)),spare?[0,.004,0]:[s*.004,0,0]);
       bolt('bright',radial(.157,.055,a),.011,axis,.013);
     }
     for(let j=0;j<16;j++)bolt('steel',radial(.165,.185,j*tau/16),.008,axis,.009);
     disk('gasket',.161,.041,.016);
     disk('danger',.172,.033,.011,14);
     disk('alloy',.181,.021,.009,8);
   }
   for(const y of [-1.235,1.204])for(const s of S)wheel(s,y);
   mount(g,'rear',()=>wheel(1,2.04,true));
 }
 if(key==='panels')for(const s of S){
   const skin=(m,offset,profile,depth)=>g.plate(m,profile.map(([y,z])=>[s*offset,y,z]),[s*depth,0,0]);
   // Independent door and rear-quarter skins. Leave the door gap and filler free.
   const outline=[[-.615,.958],[-.575,1.005],[.421,1.005],[.484,.939],[.484,.693],[.391,.602],[-.553,.602],[-.615,.681]];
   mount(g,s<0?'cab':g.access==='all'?'passenger':null,()=>{
     for(const y of [-.54,.39])box('ink',[s*.916,y,.806],[.039,.089,.345],.007);
     skin('ink',.925,outline,.022);
     skin('steel',.947,[[-.6,.951],[-.564,.99],[.409,.99],[.469,.93],[.469,.701],[.385,.615],[-.546,.615],[-.6,.688]],.014);
     for(const z of [.718,.805,.892]){
       skin('ink',.961,[[-.452,z-.02],[.272,z-.02],[.316,z+.017],[-.408,z+.017]],.007);
       box('alloy',[s*.969,-.069,z+.013],[.003,.673,.006]);
     }
     for(const y of [-.55,.405])for(const z of [.703,.945])bolt('bright',[s*.964,y,z],.013,'x',.01);
     for(const y of [-.35,-.064,.222])bolt('alloy',[s*.965,y,.651],.009,'x',.01);
   });
   skin('ink',.898,[[.542,.963],[.562,.99],[.768,.99],[.624,.778],[.542,.778]],.04);
   skin('steel',.938,[[.552,.948],[.571,.978],[.744,.978],[.617,.793],[.552,.793]],.019);
   for(const z of [.822,.946])bolt('alloy',[s*.962,.585,z],.011,'x',.012);
   // A folded outer running board with a tubular rub rail and raised tread cleats.
   for(const y of [-.501,-.058,.382]){
     rod('steel',[s*.89,y,.471],[s*1.043,y,.471],.028,9);
     box('ink',[s*1.034,y,.505],[.052,.041,.045]);
   }
   tube('steel',[[.974*s,-.6,.49],[1.055*s,-.49,.464],[1.055*s,.396,.464],[.974*s,.536,.49]],.027,12);
   box('steel',[s*1.023,-.049,.541],[.111,1.016,.031],.009);
   for(let j=0;j<20;j++)box('alloy',[s*1.035,-.523+j*.05,.56],[.077,.021,.009]);
   // Bolt-on arch strips follow the stamped flare. Stop short of the end of the flare.
   for(const y of [-1.235,1.204]){
     const arc=[[-.549,.703],[-.475,.86],[-.362,.967],[-.215,1.025],[-.108,1.037],[.115,1.037],[.237,1.015],[.379,.946],[.477,.838],[.549,.701]];
     const point=([v,z],scale)=>[y+v*scale,.553+(z-.553)*scale];
     for(let j=1;j<arc.length;j++){
       const a=arc[j-1],b=arc[j];
       skin('trim',1.032,[point(a,.894),point(a,.952),point(b,.952),point(b,.894)],.02);
       if(j%2){
         const [v,z]=point(a,.919);
         bolt('alloy',[s*1.054,v,z],.009,'x',.008);
       }
     }
   }
 }
 if(key==='snorkel'){
   // Moulded right-hand intake runs ahead of the mirror and hugs the windshield pillar.
   const flank=(m,x,p,d)=>g.plate(m,p.map(([y,z])=>[x,y,z]),[d,0,0]);
   flank('gasket',.902,[[-1.28,1.128],[-1.252,1.081],[-.814,1.128],[-.777,1.196],[-.839,1.229],[-1.185,1.211]],.021);
   flank('ink',.921,[[-1.256,1.13],[-1.238,1.092],[-.83,1.137],[-.8,1.193],[-.843,1.221],[-1.18,1.201]],.052);
   for(const y of [-1.194,-1.147,-1.10])box('grille',[.974,y,1.148],[.005,.018,.062],0,[-.34,0,0]);
   for(const y of [-1.217,-.883])bolt('alloy',[.976,y,1.17],.008,'x',.008);
   const elbow=[[.944,-1.057,1.161],[.944,-.941,1.188],[.944,-.883,1.224],[.944,-.849,1.299],[.944,-.841,1.361],[.936,-.817,1.427]];
   const rise=[.87,-.409,1.978];
   // Sweep rings around the bend, sharing each cross-section for a continuous outer surface.
   const path=[...elbow,rise,[.87,-.386,2.025],[.87,-.383,2.104]];
   function section(i,a){
     const A=path[Math.max(0,i-1)],B=path[Math.min(path.length-1,i+1)];
     const angle=Math.atan2(B[1]-A[1],B[2]-A[2]),[x,y,z]=path[i];
     const r=i===0?.04:i<5?.064:.055;
     const c=r*Math.cos(a),t=r*Math.sin(a);
     return [x+c,y+t*Math.cos(angle),z-t*Math.sin(angle)];
   }
   for(let i=1;i<path.length;i++)for(let j=0;j<16;j++){
     const a=j*Math.PI/8,b=a+Math.PI/8;
     g.quad('ink',[section(i-1,a),section(i-1,b),section(i,b),section(i,a)]);
   }
   for(const f of [.18,.813]){
     const center=elbow[5].map((x,k)=>x+f*(rise[k]-x));
     const [x,y,z]=center;
     rod('steel',[x-.053,y,z],[x-.069,y+.151,z-.027],.018,8);
     const along=t=>center.map((x,k)=>x+t*(rise[k]-elbow[5][k]));
     rod('alloy',along(-.017),along(.017),.059,16);
     box('steel',[x+.053,y,z],[.021,.034,.034],.004);
     bolt('bright',[x+.066,y,z],.008,'x',.009);
   }
   // Hooded intake head, recessed mesh and bolted clamp.
   cyl('gasket',[.87,-.383,2.06],.067,.053,'z',18);
   cyl('alloy',[.87,-.383,2.039],.068,.011,'z',18);
   flank('ink',.786,[[-.532,2.099],[-.432,2.071],[-.334,2.071],[-.288,2.11],[-.309,2.161],[-.425,2.197],[-.532,2.178]],.168);
   box('grille',[.87,-.535,2.141],[.15,.011,.077],.004);
   box('steel',[.87,-.489,2.19],[.179,.136,.021],.009,[.124,0,0]);
   for(let i=-3;i<=3;i++)box('steel',[.87+i*.018,-.543,2.141],[.006,.009,.071]);
   for(const z of [2.117,2.148,2.17])box('ink',[.87,-.55,z],[.147,.009,.005]);
 }
 if(key==='rack'){
   // Stand-off feet clamp to each gutter. The open front leaves the scoop unobstructed.
   for(const y of [.49,1.496]){
     box('steel',[0,y,2.095],[1.658,.055,.05],.012);
     for(const s of S){
       box('gasket',[.796*s,y,2.012],[.074,.136,.058],.014);
       rod('steel',[.802*s,y,2.018],[.746*s,y,2.098],.024,8);
       bolt('bright',[.835*s,y,2.017],.012,'x',.01);
     }
   }
   for(let j=-4;j<=4;j++)box('alloy',[j*.171,.993,2.126],[.052,1.173,.024],.008);
   for(const z of [2.143,2.252]){
     for(const s of S){
       rod('ink',[s*.751,.382,z],[s*.751,1.604,z],.017,10);
       rod('ink',[-.751,.993+s*.61,z],[.751,.993+s*.61,z],.017,10);
     }
   }
   for(const s of S){
     for(const y of [.382,.79,1.197,1.604])cyl('ink',[s*.751,y,2.198],.016,.134,'z',8);
     const x=s*.357;
     box('olive',[x,.99,2.26],[.627,.931,.245],.032);
     box('gasket',[x,.99,2.366],[.636,.941,.025],.009);
     box('olive',[x,.99,2.404],[.646,.951,.063],.019);
     for(const t of S){
       const y=.99+t*.317;
       box('danger',[x,y,2.441],[.657,.043,.012]);
       for(const u of S)box('danger',[x+u*.323,y,2.294],[.013,.044,.3]);
       box('alloy',[x+s*.339,y,2.309],[.023,.074,.073],.007);
       box('gasket',[x,.99+t*.477,2.318],[.157,.034,.045],.012);
     }
     for(const d of [-.188,-.094,0,.094,.188])box('olive',[x,.99+d,2.44],[.551,.032,.016],.006);
   }
 }
 if(key==='lamps'){
   box('steel',[0,-2.004,.755],[.699,.125,.031],.012);
   for(const s of S){
     const x=s*.19;
     box('alloy',[x,-2.011,.805],[.087,.081,.099],.023);
     cyl('ink',[x,-2.032,.968],.158,.158,'y',28);
     cyl('alloy',[x,-2.11,.968],.155,.036,'y',28);
     cyl('lamp',[x,-2.131,.968],.135,.018,'y',28);
     torus('bright',[x,-2.139,.968],.141,.009,'y',28,6);
     for(let i=-3;i<=3;i++)box('bright',[x+i*.033,-2.14,.968],[.003,.004,2*Math.sqrt(.133**2-(i*.033)**2)]);
     for(const t of S)bolt('bright',[x+t*.028,-2.056,.787],.01,'y',.014);
   }
 }
 if(key==='guard'){
   for(const s of S){
     box('ink',[s*.469,-2.059,.628],[.089,.192,.197],.021);
     tube('steel',[[.469*s,-2.09,.554],[.469*s,-2.192,.647],[.469*s,-2.192,1.108],[.469*s,-2.151,1.176],[.469*s,-2.105,1.19],[s*.386,-2.105,1.19],[0,-2.105,1.19]],.036,12);
     tube('steel',[[s*.466,-2.19,.73],[s*.883,-2.124,.73],[.981*s,-2.022,.73],[1.016*s,-1.846,.73],[.967*s,-1.825,.649]],.027,12);
     for(const z of [.589,.666])bolt('bright',[s*.515,-2.102,z],.014,'x',.013);
   }
   rod('steel',[-.463,-2.194,.671],[.463,-2.194,.671],.031,12);
 }
 if(key==='supplies'){
   mount(g,'rear',()=>{
     // Narrow boot cases fit beside the spare, inside the lamp clusters.
     for(const s of S){
       const x=s*.547;
       box('steel',[x,1.963,.711],[.274,.239,.045],.01);
       box('steel',[x,1.894,.954],[.243,.054,.561],.01);
       box('olive',[x,1.986,.994],[.218,.174,.519],.02);
       box('gasket',[x,1.986,1.214],[.225,.181,.019],.007);
       box('olive',[x,1.986,1.256],[.231,.189,.067],.012);
       box('alloy',[x,2.084,1.213],[.059,.021,.082],.008);
       for(const t of S){
         rod('olive',[x+t*.081,2.074,.774],[x-t*.081,2.074,1.158],.011,8);
         box('ink',[x,2.09,.961+.129*t],[.242,.023,.043],.007);
         box('ink',[x+s*.12,1.971,.961+.129*t],[.017,.242,.043],.007);
         box('bright',[x,2.104,.961+.129*t],[.056,.013,.047],.005);
       }
       tube('rubber',[[x-.069,1.987,1.287],[x-.048,1.987,1.334],[x+.048,1.987,1.334],[x+.069,1.987,1.287]],.011,8);
     }
   });
 }
 if(key==='chains'){
   // Cross links follow the tyre crown. Flatten only the links touching the floor.
   for(const y of [-1.235,1.204])for(const s of S){
     const point=(u,r,a)=>[s*(.868+u),y+r*Math.cos(a),Math.max(.0091,.414+r*Math.sin(a))];
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6,delta=(j%2?1:-1)*.063;
       const start=point(.163,.303,a);
       tube('alloy',[start,point(.163,.35,a),point(.137,.412,a+delta),point(0,.419,a+2*delta),point(-.137,.412,a+delta),point(-.151,.349,a)],.009,4);
       tube('bright',[start,point(.162,.314,a+Math.PI/12),point(.164,.303,a+Math.PI/6)],.007,4);
       if(j%3===0)bolt('stripe',point(.173,.303,a),.019,'x',.014);
     }
   }
 }
}

globalThis.PPKGeometry.builders.rally=(g,run,id,key,cut,low)=>key?rallyPart(g,key,cut,low):buildRally(g,low,cut);
})();

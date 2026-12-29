(() => {
'use strict';
// Short wheelbase desert rally 4×4. Forward -Y, Z up, metres.
function buildRally(g,low=false){
 const S=[-1,1],pi=Math.PI,{plate,quad,bolt}=g;
 const box=(m,p,d,b=0,r)=>g.box(m,p,d,b>=.023||!low?b:0,r);
 const cyl=(m,p,r,h,axis='z',n=24)=>g.cyl(m,p,r,h,axis,low?Math.min(n,12):n);
 const bar=(m,a,b,r)=>g.rod(m,a,b,r,low?5:9);
 const line=(m,path,r)=>g.tube(m,path,r,low?4:6);
 function wheel(s,y,spare=false){
   const k=spare?'y':'x',z=spare?1.06:.414,n=low?20:48;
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
 box('steel',[0,0,.899],[1.364,3.51,.218],.04);
 for(const s of S){
   box('steel',[.574*s,0,.392],[.095,3.63,.163],.028);
   bar('steel',[s*.537,1.53,.39],[s*.537,1.958,.39],.047);
   cyl('grille',[s*.537,1.96,.39],.037,.004,'y');
 }
 for(const y of [-1.235,1.204]){
   cyl('steel',[0,y,.404],.089,1.8,'x');
   cyl('gasket',[0,y,.39],.155,.358,'x');
   for(const s of S){
     wheel(s,y);
     bar('steel',[.57*s,y-.416,.394],[.78*s,y,.391],.053);
     bar('danger',[.59*s,y,.62],[.74*s,y,.315],.039);
   }
 }
 wheel(1,1.985,true);
 box('paint',[0,-.018,1.089],[1.805,3.64,.302],.045);
 box('paint',[0,-.004,.757],[1.799,1.431,.448],.032);
 // Bonnet. All flush stripes use the same local datum as the pressed panels.
 const hood=(m,x,y,z,w,l,h,r)=>box(m,[x,-1.284+y,1.226+y*.055+z],[w,l,h],r,[.055,0,0]);
 hood('gasket',0,0,-.036,1.752,1.096,.083,.02);
 hood('paint',0,0,.01,1.756,1.103,.114,.036);
 hood('paint',0,0,.064,.927,.92,.04,.019);
 hood('ink',0,.412,.089,.587,.07,.012,.005);
 for(let i=0;i<3;i++)hood('trim',0,.389+.021*i,.097,.578,.009,.007);
 box('paint',[0,.498,1.198],[1.786,2.56,.121],.038);
 // Body taper from shoulder to gutter, with a shallower rake at rear.
 const sideX=z=>.872-(z-1.24)*.094;
 const cab=S.flatMap(s=>[[-.792,1.249],[-.28,1.974],[1.695,1.974],[1.767,1.249]].map(([y,z])=>[s*sideX(z),y,z]));
 g.poly('paint',cab,[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3]]);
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
 for(const s of S){
   const wall=(mat,profile,x,d=.006)=>plate(mat,profile.map(([y,z])=>[s*x,y,z]),[s*d,0,0]);
   const windowPane=(mat,profile,x,d=.006)=>plate(mat,profile.map(([y,z])=>[s*(sideX(z)+x),y,z]),[s*d,0,0]);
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
   windowPane('gasket',[[-.734,1.264],[-.247,1.933],[.492,1.933],[.492,1.264]],-.002,.014);
   windowPane('glass',[[-.653,1.3],[-.226,1.888],[.445,1.888],[.445,1.3]],.012);
   windowPane('gasket',[[.492,1.263],[.492,1.933],[1.626,1.933],[1.672,1.263]],-.002,.014);
   windowPane('glass',[[.59,1.301],[.59,1.888],[1.592,1.888],[1.628,1.301]],.012);
   windowPane('ink',[[-.315,1.3],[-.315,1.766],[-.291,1.797],[-.291,1.3]],.018);
   windowPane('danger',[[.477,1.256],[.477,1.946],[.561,1.946],[.903,1.256]],.018);
   windowPane('danger',[[.975,1.255],[.628,1.946],[.676,1.946],[1.034,1.255]],.018);
   wall('danger',[[.557,1.222],[.882,1.222],[.222,.576],[-.094,.576]],.898);
   wall('danger',[[.941,1.222],[1.002,1.222],[.342,.576],[.281,.576]],.899);
   wall('danger',[[-1.733,1.145],[-.763,1.216],[-.71,1.108],[-1.738,1.037]],.901);
   wall('danger',[[-.61,.617],[-.61,.71],[.486,.71],[.486,.617]],.9);
   box('ink',[s*.891,.489,1.251],[.025,2.488,.038],.01);
   line('ink',[[-.653,1.24],[-.639,.674],[-.578,.576],[.421,.576],[.51,.652],[.51,1.249]].map(([y,z])=>[s*.906,y,z]),.007);
   box('gasket',[s*.914,.34,1.143],[.033,.152,.051],.012);
   box('alloy',[s*.933,.34,1.15],[.018,.132,.02],.006);
   if(!low){
     cyl('bright',[s*.911,.371,1.078],.017,.021,'x',12);
     cyl('ink',[s*.924,.371,1.078],.006,.006,'x',8);
     if(s===1)box('paint',[s*.91,1.303,1.132],[.019,.201,.133],.009);
     if(s===1)box('gasket',[s*.904,1.303,1.132],[.012,.213,.146],.005);
     box('amber',[s*.91,-.905,1.062],[.022,.114,.044],.009);
   }
   windowPane('ink',[[-.629,1.31],[-.494,1.5],[-.464,1.5],[-.464,1.31]],.018,.024);
   bar('gasket',[s*.878,-.516,1.364],[s*1.033,-.583,1.431],.029);
   box('ink',[s*1.052,-.593,1.484],[.215,.103,.155],.031);
   box('alloy',[s*1.052,-.538,1.484],[.17,.011,.116],.005);
   bar('ink',[s*.811,-.284,1.993],[s*.811,1.71,1.993],.014);
   hood('danger',s*.689,0,.069,.189,1.038,.006);
   hood('danger',s*.542,0,.069,.034,1.038,.006);
   if(!low){
     box('steel',[s*.79,-1.548,1.286],[.092,.075,.016],.007,[.055,0,0]);
     bolt('bright',[s*.79,-1.548,1.3],.019,'z',.014);
   }
 }
 // Rear hatch, hinges, wiper, high-mounted stop lamp and spare carrier.
 box('gasket',[0,1.742,1.602],[1.493,.042,.644],.015,[-.093,0,0]);
 box('glass',[0,1.764,1.602],[1.423,.014,.572],.006,[-.093,0,0]);
 box('red',[0,1.749,1.849],[.423,.032,.044],.012,[-.093,0,0]);
 box('trim',[0,1.805,.558],[1.982,.219,.189],.029);
 box('paint',[0,1.753,.945],[1.745,.179,.592],.024);
 box('gasket',[0,1.848,.956],[1.354,.029,.584],.014);
 box('paint',[0,1.865,.956],[1.329,.023,.562],.01);
 box('steel',[0,1.888,1.06],[.37,.105,.264],.02);
 box('ink',[0,1.864,.581],[1.246,.16,.152],.015);
 cyl('ink',[.574,1.784,1.361],.026,.061,'y',12);
 bar('ink',[.574,1.802,1.361],[.387,1.792,1.492],.013);
 bar('gasket',[.183,1.791,1.483],[.64,1.791,1.502],.011);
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

// Each accessory is built independently in body coordinates and may be fitted with all others.
function rallyPart(g,key,cut=false){
 const S=[-1,1],{box,cyl,tube,rod,bolt,torus}=g;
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

globalThis.PPKGeometry.builders.rally=(g,run,id,key,cut,low)=>key?rallyPart(g,key,cut):buildRally(g,low);
})();

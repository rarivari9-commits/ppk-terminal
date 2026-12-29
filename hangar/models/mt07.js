(() => {
'use strict';
function buildBody(g){
  const live=g.access==='all',hatch=live||g.access==='rear',engine=live||g.access==='engine';
  const aft=(s,fn)=>engine?g.hinge([s*1.871,5.32,3.06],'z',-s*1.72,fn,'engine'):fn();
  const {box,cyl,rod,plate,bolt,tube,torus,rnd}=g;
  const sides=[-1,1],pi=Math.PI;
  // Welded tub. The track shoulders are deliberately proud of the cabin walls.
  box('steel',[0,.01,1.666],[2.04,9.98,.61],.104);
  box('gasket',[0,.12,1.981],[4.12,10.43,.081],.028);
  box('steel',[0,-2.015,3.09],[3.58,.22,2.1],.07);
  if(engine||hatch){
    // Lined compartment and firewall in place of the sealed body core.
    box('tread',[0,1.613,2.072],[3.875,7.165,.102],.018);
    box('steel',[0,2.578,3.065],[3.796,.088,1.884],.02);
    for(const s of sides){
      box('trim',[s*1.827,3.882,3.065],[.13,2.48,1.878],.024);
      box('steel',[s*1.875,5.119,3.067],[.084,.15,1.98],.009);
      for(const z of [2.208,3.874])box('alloy',[s*1.719,3.875,z],[.106,2.48,.06],.014);
      for(let j=0;j<5;j++)box('steel',[s*1.724,2.72+j*.54,3.021],[.055,.052,1.636],.008);
      box('light',[s*.906,4.987,4.001],[.913,.093,.028],.008);
    }
    if(!engine)box('ink',[0,5.122,3.06],[3.699,.123,1.94]);
    cutBody(g,false);
  }else box('ink',[0,1.618,3.17],[3.847,7.208,2.32],.068);
  box('ivory',[0,1.619,4.217],[3.881,7.209,.373],.105);
  box('steel',[0,1.61,4.408],[3.733,7.092,.056],.022);
  for(let i=0;i<20;i++)box('alloy',[0,-1.62+i*.338,4.445],[3.52,.08,.019],.008);
  for(const s of sides){
    const P=(u,y,z)=>[u*s,y,z],B=(m,x,y,z,l,w,h,r=0)=>box(m,P(x,y,z),[l,w,h],r);
    const D=(m,x,y,z,r,len,N=16)=>cyl(m,P(x,y,z),r,len,'x',N);
    const face=(m,pts,x,d=.004)=>plate(m,pts.map(([y,z])=>P(x,y,z)),[s*d,0,0]);
    const pipe=(m,x,pts,r)=>tube(m,pts.map(([y,z])=>P(x,y,z)),r);
    const pin=(x,y,z,m='bright',r=.013)=>bolt(m,P(x,y,z),r,'x');
    // Shoulder, connected belly frame and laminated mudguards.
    B('steel',1.607,.005,1.962,1.065,10.505,.104,.026);
    for(let i=0;i<6;i++){
      const y=-4.401+i*1.76;
      B('steel',2.088,y,1.976,.14,1.749,.139,.029);
      B('alloy',2.161,y,2.028,.018,1.72,.019);
      for(const q of sides){
        pin(2.162,y+q*.785,1.957,'alloy',.024);
        B(i===0?'amber':i===5?'red':'stripe',2.162,y+q*.58,1.977,.015,.182,.046);
      }
    }
    B('rubber',1.587,5.208,1.525,1.098,.068,.875,.016);
    for(let i=-3;i<=3;i++)B('gasket',1.587+.134*i,5.246,1.49,.032,.02,.725);
    B('steel',1.607,5.25,1.864,1.032,.04,.109);
    // Perimeter extrusion, straight gutters, flexible thermal bellows.
    const sideHatch=hatch&&s<0;
    if(sideHatch){
      for(const [a,b] of [[-1.975,.713],[1.735,5.195]]){
        B('paint',1.932,(a+b)/2,3.086,.072,b-a,2.024,.018);
        B('gasket',1.984,(a+b)/2,2.742,.044,b-a,.046);
        B('ivory',1.985,(a+b)/2,2.815,.047,b-a,.08,.009);
      }
      for(const y of [.714,1.734])B('steel',1.92,y,3.119,.174,.059,1.858,.013);
      B('ivory',1.922,1.224,4.036,.161,1.041,.079,.014);
      B('steel',1.986,1.224,2.184,.289,1.015,.045,.009);
      for(let j=0;j<13;j++)B('alloy',2.021,.774+j*.075,2.211,.216,.018,.012);
      for(const z of [2.51,3.064,3.77])cyl('steel',[-2.176,1.801,z],.039,.171,'z',16);
    }else B('paint',1.932,1.61,3.086,.072,7.17,2.024,.018);
    B('steel',1.977,1.61,2.113,.065,7.21,.17,.018);
    B('ivory',1.956,1.61,4.166,.089,7.184,.195,.024);
    B('alloy',2.002,1.61,4.3,.061,7.239,.041,.013);
    for(let j=0;j<4;j++)B('gasket',1.883,-2.053+.033*j,3.223,.075,.026,2.136,.008);
    // Nine inset service panels / perimeter hardware.
    for(let j=0;j<9;j++){
      if(sideHatch&&(j===3||j===4))continue;
      const y=-1.569+.794*j;
      B('grille',1.971,y,2.459,.034,.771,.509,.014);
      B('steel',1.996,y,2.459,.032,.746,.48,.014);
      B('ink',2.013,y,2.456,.013,.645,.371);
      B(j%3===0?'alloy':'steel',2.024,y,2.456,.017,.607,.332);
      if(j%3===0){
        for(let l=-2;l<=2;l++)B('grille',2.038,y,2.46+l*.052,.016,.495,.026);
      }else{
        B('grille',2.04,y,2.515,.025,.193,.079,.011);
        B('alloy',2.06,y,2.515,.029,.139,.028,.008);
      }
      for(let q of sides){
        B('alloy',2.031,y+q*.229,2.24,.043,.144,.048,.009);
        for(let t of sides)pin(2.018,y+q*.334,2.456+t*.196);
      }
    }
    if(!sideHatch)B('gasket',1.984,1.61,2.742,.044,7.14,.046);
    if(!sideHatch)B('ivory',1.985,1.61,2.815,.047,7.134,.08,.009);
    for(const y of [-1.905,-.72,.58,1.89,3.245,4.163,5.123]){
      B('paint',1.983,y,3.473,.048,.074,1.226,.016);
      for(let l=0;l<=6;l++)pin(2.009,y,2.921+l*.181,'steel',.012);
    }
    // Side cooling stack and filter grilles.
    for(let i=0;i<2;i++){
      const y=i?4.649:-1.323,w=i?.783:1.021;
      B('steel',1.998,y,3.5,.072,w,1.037,.018);
      B('grille',2.039,y,3.49,.021,w-.082,.947);
      for(let l=0;l<12;l++){
        box('steel',P(2.061,y,3.078+.0745*l),[.074,w-.103,.026],0,[0,s*.49,0]);
        B('alloy',2.098,y,3.063+.0745*l,.012,w-.114,.011);
      }
      for(const t of sides)B('ink',2.092,y+t*w*.255,3.49,.027,.02,.93);
    }
    // Triple glazed ports, drip caps, fasteners and protection bars.
    for(const [y,w] of [[-.044,1.08],[1.235,1.068],[2.548,1.11]]){
      if(s===-1&&y===1.235)continue;
      B('steel',1.987,y,3.564,.06,w,.739,.03);
      B('gasket',2.017,y,3.564,.046,w-.061,.68,.021);
      B('glass',2.04,y,3.564,.023,w-.155,.598,.009);
      B('alloy',2.032,y,3.992,.14,w+.068,.034,.013);
      for(const q of sides){
        B('gasket',2.061,y+q*(w/2-.117),3.564,.033,.026,.606);
        for(let l=-2;l<=2;l++)pin(2.023,y+l*w*.215,3.564+q*.351,'alloy',.012);
      }
      if(y>1)for(let l=-1;l<=1;l++)rod('steel',P(2.069,y-w*.47,3.571+l*.155),P(2.069,y+w*.47,3.571+l*.155),.013);
      B('mark',1.978,y-.372,3.046,.023,.174,.07);
      for(let l=0;l<3;l++)B('mark',1.978,y-.23+l*.052,3.046,.023,.029,.07);
    }
    // Impact markings cut diagonally over the rear flank.
    for(let l=0;l<3;l++){
      let y=3.302+.145*l;
      face('ivory',[[y,2.862],[y+.088,2.862],[y+.451,4.065],[y+.363,4.065]],1.971);
    }
    // Filter snorkel and clamped insulated stack.
    const ey=-1.954;
    D('steel',2.008,ey,2.76,.142,.19);
    tube('steel',[P(2.031,ey,2.76),P(2.178,ey,2.854),P(2.178,ey,4.66)],.082,20);
    cyl('alloy',P(2.178,ey,3.62),.121,1.24,'z',28);
    for(let l=0;l<11;l++)cyl('steel',P(2.178,ey,3.085+l*.106),.125,.03);
    for(let z of [2.993,3.58,4.23]){
      B('steel',2.049,ey,z,.308,.085,.065);
      cyl('ink',P(2.178,ey,z),.139,.05);
      pin(2.32,ey,z,'bright',.023);
    }
    cyl('grille',P(2.178,ey,4.595),.135,.152);
    cyl('steel',P(2.178,ey,4.686),.164,.052,'z',24,.11);
    // Removable working lights and tubular roof rail.
    for(const y of [-1.51,-.14,1.2,2.54,3.88,4.94]){
      B('steel',1.581,y,4.492,.193,.122,.145,.02);
      B('alloy',1.581,y,4.56,.18,.137,.036);
      B('steel',2.027,y,4.158,.085,.226,.103,.015);
      B('amber',2.071,y,4.156,.018,.159,.054,.007);
    }
    pipe('steel',1.582,[[-1.62,4.41],[-1.62,4.536],[-1.552,4.603],[4.93,4.603],[5.01,4.52],[5.01,4.41]],.037);
    // Main tool platform and lashing eyes.
    for(const y of [-1.511,.259,2.038,3.795]){
      torus('alloy',P(1.717,y,4.455),.067,.017,'y',14,6);
    }
  }
  // Hull access hatch on the port side.
  const loadingDoor=()=>{
  for(const [x,w,h,m] of [[-2.036,1.15,1.956,'steel'],[-2.078,1.049,1.862,'gasket'],[-2.104,.992,1.813,'paint']])box(m,[x,1.224,3.121],[.065,w,h],.029);
  for(const [x,r,m] of [[-2.135,.289,'steel'],[-2.166,.249,'gasket'],[-2.196,.212,'glass']])cyl(m,[x,1.224,3.551],r,.041,'x',32);
  for(let i=0;i<12;i++)bolt('bright',[-2.16,1.224+Math.cos(i*pi/6)*.268,3.551+Math.sin(i*pi/6)*.268],.016,'x');
  for(const z of [2.51,3.064,3.77])box('alloy',[-2.141,1.732,z],[.092,.173,.082],.015);
  tube('alloy',[[-2.12,.889,3.09],[-2.215,.889,3.09],[-2.215,.889,2.877],[-2.12,.889,2.877]],.026);
  if(hatch){
    box('trim',[-1.997,1.224,3.111],[.054,.94,1.728],.029);
    box('steel',[-1.959,1.224,2.642],[.03,.82,.652],.024);
    tube('alloy',[[-1.947,.906,2.884],[-1.885,.906,2.884],[-1.885,1.393,2.884],[-1.947,1.393,2.884]],.023);
    cyl('gasket',[-1.959,1.224,3.551],.249,.055,'x',32);
    cyl('glass',[-1.928,1.224,3.551],.206,.012,'x',32);
  }
  };
  if(hatch)g.hinge([-2.176,1.801,3.12],'z',-1.61,loadingDoor,'rear');else loadingDoor();
  // Rear double doors, embedded lamps, ladder.
  for(const s of sides){
    aft(s,()=>{
    if(engine){
      box('trim',[s*.92,5.164,3.12],[1.776,.046,1.826],.018);
      for(let i=0;i<5;i++)box('steel',[s*.93,5.122,2.34+.354*i],[1.639,.052,.086],.016);
      tube('alloy',[[s*.21,5.105,3.048],[s*.21,5.016,3.048],[s*.61,5.016,3.048],[s*.61,5.105,3.048]],.023);
    }
    box('paint',[s*.923,5.237,3.067],[1.831,.091,2.058],.038);
    box('ivory',[s*.92,5.293,2.754],[1.819,.024,.094]);
    box('steel',[s*.208,5.313,3.072],[.074,.095,1.917],.017);
    cyl('alloy',[s*.209,5.374,3.064],.034,1.93);
    for(const z of [2.339,3.047,3.823]){
      box('steel',[s*1.762,5.305,z],[.306,.092,.13],.015);
      box('ink',[s*.211,5.374,z],[.144,.103,.059],.017);
      for(const x of [1.667,1.776])bolt('bright',[s*x,5.355,z],.024,'y');
    }
    for(const x of [.59,1.435])box('paint',[s*x,5.277,3.458],[.065,.079,1.109],.008);
    box('steel',[s*1.65,5.322,2.256],[.422,.142,.214],.033);
    for(let l=0;l<3;l++)cyl(['red','amber','red'][l],[s*(1.521+l*.132),5.41,2.255],.055,.046,'y',20);
    box('gasket',[s*1.252,5.341,3.929],[.27,.152,.106],.014);
    box('lamp',[s*1.252,5.424,3.929],[.235,.018,.083],.006);
    });
    // Front bumper with outriggers and distinctive diagonal warning blocks.
    box('steel',[s*.688,-5.153,1.68],[.24,.69,.309],.028);
    box('ink',[s*1.598,-5.34,1.833],[.927,.26,.38],.069);
    for(let j=0;j<4;j++){
      let x=1.169+.189*j;
      plate('stripe',[[x,1.736],[x+.105,1.736],[x+.207,1.964],[x+.102,1.964]].map(([u,z])=>[s*u,-5.474,z]),[0,.01,0]);
    }
    for(const y of [-5.496,5.418]){
      box('steel',[s*.877,y,1.735],[.311,.123,.323],.034);
      torus('rust',[s*.877,y+Math.sign(y)*.078,1.633],.122,.034,'x',18,8);
      cyl('alloy',[s*.877,y+Math.sign(y)*.06,1.758],.042,.305,'x',12);
      for(const t of sides)bolt('bright',[s*(.87+t*.114),y+Math.sign(y)*.068,1.822],.023,'y');
    }
  }
  box('steel',[0,5.278,1.86],[4.148,.26,.341],.057);
  box('steel',[0,-5.315,1.785],[2.572,.301,.453],.051);
  box('ink',[0,-5.472,1.749],[1.075,.054,.304],.025);
  box('grille',[0,-5.508,1.741],[.845,.022,.163]);
  for(const z of [1.655,1.845])cyl('alloy',[0,-5.544,z],.037,.809,'x',20);
  for(const x of [-.395,.395])cyl('bright',[x,-5.56,1.749],.039,.26);
  aft(-1,()=>{
  for(const x of [-1.327,-.697]){
    if(engine){
      tube('alloy',[[x,5.274,2.172],[x,5.53,2.172],[x,5.53,4.013],[x,5.354,4.013],[x,5.282,4.013]],.031,12);
      continue;
    }
    tube('alloy',[[x,5.26,1.904],[x,5.529,1.904],[x,5.529,4.539],[x,5.438,4.67],[x,4.95,4.67],[x,4.95,4.436]],.031,12);
    for(const z of [2.29,3.82])rod('steel',[x,5.29,z],[x,5.529,z],.034);
  }
  if(engine)for(let i=0;i<7;i++)rod('steel',[-1.327,5.53,2.221+i*.289],[-.697,5.53,2.221+i*.289],.029,12);
  else for(let i=0;i<9;i++)rod('steel',[-1.327,5.53,2.031+i*.299],[-.697,5.53,2.031+i*.299],.029,12);
  });
  // Load paths continue down to both side sills. Longitudinal channels stay on the
  // roof when the payload, its carrier and all of its tie-downs are removed.
  for(let j=0;j<5;j++){
    const y=-1.487+j*1.527;
    box('alloy',[0,y,4.541],[3.214,.088,.08],.013);
    for(const s of [-1,1]){
      box('steel',[s*1.34,y,4.467],[.255,.155,.069],.008);
      box('ink',[s*1.34,y,4.44],[.322,.187,.016],.005);
      box('steel',[s*1.34,y,4.542],[.184,.152,.078],.014);
      for(const q of [-1,1])bolt('bright',[s*1.34+q*.087,y,4.587],.015,'z',.015);
    }
    box('ink',[0,y,4.469],[.208,.151,.064],.011);
  }
  for(const x of [-1.34,0,1.34]){
    box('steel',[x,1.565,4.616],[.117,6.35,.07],.008);
    box('grille',[x,1.565,4.652],[.048,6.301,.006]);
    for(const s of [-1,1]){
      box('alloy',[x+.04*s,1.565,4.652],[.021,6.265,.01],.002);
      box('ink',[x,1.565+3.173*s,4.618],[.125,.037,.075],.009);
      box('stripe',[x,1.565+3.194*s,4.618],[.077,.007,.022]);
    }
    for(let i=0;i<9;i++){
      const y=-1.487+.7635*i;
      box('steel',[x,y,4.653],[.055,.129,.007]);
      box('ink',[x,y,4.657],[.028,.072,.001]);
    }
  }


  // Fairlead, braided line and captive hook.
  for(let i=-6;i<=6;i++)cyl('steel',[i*.047,-5.529,1.743],.049,.041,'x',10);
  rod('alloy',[.04,-5.558,1.75],[.264,-5.607,1.754],.018);
  cyl('steel',[.281,-5.61,1.754],.033,.086,'x',10);
  torus('rust',[.348,-5.61,1.74],.052,.019,'y',14,7);
  for(const s of sides){
    // Hinges, cable glands and clips along the roof conduit.
    const x=1.927*s;
    tube('rubber',[[x,-1.45,4.35],[x,-1.45,4.383],[x,-1.385,4.42],[x,4.91,4.42],[x,4.98,4.363],[x,4.98,4.32]],.021,8);
    for(let i=0;i<11;i++){
      const y=-1.24+.59*i;
      box('steel',[x,y,4.362],[.094,.055,.094],.008);
      cyl('alloy',[x,y,4.42],.03,.04,'y',9);
    }
    aft(s,()=>{for(const z of [2.91,3.98]){
      box('steel',[s*1.418,5.313,z],[.34,.04,.085],.009);
      for(const q of sides)bolt('bright',[s*1.418+q*.117,5.341,z],.017,'y');
    }});
  }
}
/* Dimensions in metres. -Y is the direction of travel. */
function buildCab(g) {
  const open=g.access==='cab'||g.access==='all';
  const {box,cyl,rod,poly,plate,tube}=g;
  // Seat every hex head through its skin, including on the raked windscreen.
  const bolt=(m,c,r,axis)=>g.bolt(m,c,r,axis,r*1.65);
  const sides=[-1,1], fore=-5.35, rake=.306, base=3.005, edge=1.965;
  const F=(x,z,d=0)=>[x,fore+rake*(z-base)-d,z];
  const clipped=(x,z,w,h,b)=>{
    const l=x-w/2,r=x+w/2,t=z+h/2,a=z-h/2;
    return [[l+b,a],[r-b,a],[r,a+b],[r,t-b],[r-b,t],[l+b,t],[l,t-b],[l,a+b]];
  };
  function shell(m,low,high) {
    const ring=([z,w,y,c,back=-2.05])=>[
      [c-w,y,z],[w-c,y,z],[w,y+c,z],[w,back-.08,z],
      [w-.08,back,z],[.08-w,back,z],[-w,back-.08,z],[-w,y+c,z]
    ];
    const sides=[[7,6,5,4,3,2,1,0],[8,9,10,11,12,13,14,15]];
    if(open&&low[0]>=2.171&&low[0]<4.215){
      sides.length=0;
      const a=ring(low),b=ring(high);
      const q=(p,y)=>[p[0],y,p[2]];
      for(const [l,h] of [[2,3],[6,7]]){
        const y=l===2?[-4.161,-2.829]:[-2.829,-4.161];
        const pts=[a[l],q(a[l],y[0]),q(b[l],y[0]),b[l],q(a[h],y[1]),a[h],b[h],q(b[h],y[1])];
        poly(m,pts,[[0,1,2,3],[4,5,6,7]]);
      }
    }
    for(let i=0;i<8;i++){
      if(open&&low[0]>=2.171&&low[0]<4.215&&(i===2||i===6))continue;
      const j=(i+1)%8;sides.push([i,j,j+8,i+8]);}
    poly(m,[...ring(low),...ring(high)],sides);
  }
  // Armoured skirt, pressed lower face, waist rail, raked upper shell and rain gutter.
  const stations=[
    [1.99,1.825,-5.172,.28],[2.125,1.958,-5.327,.322],
    [2.171,edge,fore,.33],[2.922,edge,fore,.33],[base,edge,fore,.33],
    [4.215,edge,F(0,4.215)[1],.33],[4.27,edge,-4.951,.33],
    [4.294,1.984,-4.966,.334,-2.035],[4.335,1.984,-4.966,.334,-2.035],
    [4.433,1.89,-4.866,.287,-2.087],[4.46,1.78,-4.766,.225,-2.15]
  ];
  ['ink','steel','paint','ivory','ivory','paint','gasket','alloy','paint','paint'].forEach((m,i)=>shell(m,stations[i],stations[i+1]));
  if(open){
    if(g.access!=='all')cutBody(g,false);
    box('tread',[0,-3.596,2.156],[3.774,2.91,.026],.009);
    for(const s of sides){
      box('rubber',[s*.975,-4.473,2.183],[1.125,1.012,.024],.007);
      for(let j=0;j<9;j++)box('trim',[s*.975,-4.792+j*.088,2.203],[1.073,.017,.023],.007);
      box('ink',[s*.872,-5.072,2.789],[1.687,.236,.368],.024);
      box('gasket',[s*.906,-4.921,3.599],[1.546,.095,1.038],.03,[ -.306,0,0]);
      box('glass',[s*.906,-4.851,3.599],[1.452,.059,.956],.022,[-.306,0,0]);
      for(const y of [-4.18,-2.816])box('gasket',[s*1.911,y,3.182],[.115,.051,2.022],.015);
      box('steel',[s*1.888,-3.499,4.169],[.149,1.382,.078],.014);
      box('steel',[s*1.87,-3.499,2.182],[.164,1.398,.041],.007);
      box('ink',[s*.849,-3.004,4.163],[.86,.375,.076],.02);
      box('light',[s*.849,-3.004,4.122],[.721,.235,.02],.009);
    }
  }
  // Flexible connection to the rear body.
  for(let n=0;n<3;n++)box(n===1?'gasket':'rubber',[0,-2.042+n*.021,3.16],[3.57+n%2*.08,.022,2.24],.007);
  function face(m,x,z,w,h,cut,d,t) {
    plate(m,clipped(x,z,w,h,cut).map(([X,Z])=>[X,fore-d,Z]),[0,-t,0]);
  }
  function wind(m,x,z,w,h,cut,d,t){
    plate(m,clipped(x,z,w,h,cut).map(([X,Z])=>F(X,Z,d)),[0,-t,0]);
  }
  function visor(m,z,depth,thickness,width) {
    const y=F(0,z)[1],back=y+.022,front=y-depth;
    const points=[[-width,back,z],[width,back,z],[width-.043,front+.097,z-.016],[width-.178,front,z-.034],[-width+.178,front,z-.034],[-width+.043,front+.097,z-.016]];
    for(const p of points)p[2]=z+(p[1]-back)*.112;
    plate(m,points,[0,0,thickness]);
  }
  visor('ink',4.187,.237,.026,1.82);
  visor('paint',4.21,.244,.034,1.84);
  // Raised radiator opening with a recessed core. The dark spaces between
  // the louvres are literal gaps, not opaque painted stripes.
  face('ink',0,2.562,1.606,.63,.079,0,.026);
  face('alloy',0,2.562,1.564,.589,.07,.025,.018);
  face('grille',0,2.562,1.522,.55,.057,.043,.012);
  for(let i=-16;i<=16;i++)box('steel',[i*.044,fore-.061,2.562],[.011,.012,.474]);
  for(let i=-4;i<=4;i++) {
    const w=1.478-(Math.abs(i)===4?.063:0);
    box('ink',[0,fore-.086,2.562+i*.054],[w,.061,.024],0,[.24,0,0]);
    box('steel',[0,fore-.113,2.566+i*.054],[w,.011,.008]);
  }
  for(const x of [-.54,-.216,.216,.54]){
    box('steel',[x,fore-.119,2.562],[.024,.016,.495]);
    for(const z of [2.346,2.778])bolt('bright',[x,fore-.13,z],.011,'y');
  }
  face('ink',0,2.562,.278,.215,.041,.117,.02);
  for(const [w,h,m,d] of [[.126,.091,'bright',.137],[.098,.070,'steel',.145],[.062,.044,'stripe',.154]]){
    plate(m,[[0,-h],[w,0],[0,h],[-w,0]].map(([x,z])=>[x,fore-d,2.562+z]),[0,-.009,0]);
  }
  for(const s of sides) {
    const S=(y,z,d=0)=>[s*(edge+d),y,z];
    const sidePlate=(m,points,d,t)=>plate(m,points.map(([y,z])=>S(y,z,d)),[s*t,0,0]);
    const side=(m,y,z,w,h,cut,d,t)=>sidePlate(m,clipped(y,z,w,h,cut),d,t);
    const line=(m,path,d,r)=>tube(m,path.map(([y,z])=>S(y,z,d)),r,8);
    // Lamp nacelles and sealed beam retainers.
    const cx=s*1.223;
    face('paint',cx,2.541,.739,.548,.069,0,.035);
    face('ink',cx,2.541,.701,.51,.063,.034,.032);
    face('steel',cx,2.554,.644,.398,.049,.065,.016);
    for(const [x,r] of [[s*1.069,.121],[s*1.364,.135]]) {
      for(const [material,factor,d,l] of [
        ['gasket',1.056,.098,.039],['alloy',.924,.119,.021],['bright',.842,.132,.011],
        ['ink',.794,.140,.009],['lamp',.743,.148,.014]
      ])cyl(material,[x,fore-d,2.56],r*factor,l,'y',24);
      for(const k of [-1,0,1]){
        const xx=x+k*r*.365;
        rod('bright',[xx,fore-.156,2.56-r*(k?.59:.72)],[xx,fore-.156,2.56+r*(k?.59:.72)],.0037,5);
      }
    }
    for(const z of [2.33,2.771])for(const x of [cx-.251,cx+.251]){
      bolt('bright',[x,fore-.069,z],.013,'y');
    }
    for(const x of [cx-.312,cx+.312]){
      tube('steel',[[x,fore-.052,2.349],[x,fore-.178,2.367],[x,fore-.20,2.39],
                    [x,fore-.2,2.73],[x,fore-.17,2.753],[x,fore-.054,2.753]],.016,8);
    }
    for(const z of [2.372,2.487,2.636,2.742]){
      rod('steel',[cx-.313,fore-.195,z],[cx+.313,fore-.195,z],.012,8);
    }
    // Corner indicators mounted normal to the 45 degree flanks.
    function corner(m,t,z,w,h,d,bevel=0){
      const offset=(d/2+t)/Math.SQRT2;
      box(m,[s*(1.80+offset),-5.185-offset,z],[w,d,h],bevel,[0,0,s*Math.PI/4]);
    }
    corner('ink',-.002,2.806,.277,.112,.038,.009);
    corner('amber',.036,2.806,.234,.072,.022,.006);
    corner('ink',-.002,2.453,.202,.24,.046,.008);
    corner('alloy',.044,2.453,.168,.195,.015,.006);
    for(let j=0;j<4;j++)corner('grille',.058,2.39+j*.042,.123,.022,.010);
    // Windshield gasket lip and slightly recessed glass.
    const wx=s*.802;
    wind('steel',wx,3.595,1.543,1.115,.096,0,.024);
    wind('gasket',wx,3.595,1.513,1.084,.092,.023,.024);
    wind('alloy',wx,3.595,1.455,1.032,.084,.045,.009);
    wind('gasket',wx,3.595,1.442,1.019,.08,.053,.012);
    wind('glass',wx,3.595,1.403,.977,.073,.064,.005);
    for(const x of [wx-.638,wx+.638]){
      for(const z of [3.057,4.133])bolt('bright',F(x,z,.029),.012,'y');
    }
    for(const z of [3.227,3.6,3.965])bolt('alloy',F(s*1.555,z,.028),.012,'y');
    // Two-link wiper arms parked low on the screen.
    const pivot=F(s*1.39,3.036,.126),joint=F(s*.822,3.357,.132);
    cyl('gasket',F(s*1.39,3.036,.081),.047,.118,'y',14);
    bolt('alloy',pivot,.033,'y');
    rod('ink',pivot,joint,.015,8);
    rod('steel',F(s*1.37,3.091,.134),F(s*.867,3.374,.138),.009,6);
    rod('ink',F(s*1.293,3.258,.089),F(s*.235,3.306,.089),.014,8);
    rod('gasket',F(s*1.29,3.245,.079),F(s*.238,3.293,.079),.008,6);
    for(const x of [1.123,.463])rod('ink',joint,F(s*x,3.315-.045*x,.09),.009,6);
    cyl('bright',joint,.018,.024,'y',10);
    // A-pillar gutter and glass side light.
    rod('alloy',S(-4.985,3.012,.014),S(-4.624,4.202,.014),.018,8);
    sidePlate('steel',[[-4.905,3.052],[-4.226,3.052],[-4.226,4.143],[-4.549,4.143],[-4.599,4.096],[-4.919,3.114]],0,.018);
    sidePlate('gasket',[[-4.875,3.071],[-4.243,3.071],[-4.243,4.124],[-4.545,4.124],[-4.58,4.085],[-4.894,3.117]],.018,.021);
    sidePlate('glass',[[-4.848,3.112],[-4.278,3.112],[-4.278,4.079],[-4.514,4.079],[-4.551,4.058],[-4.847,3.14]],.039,.006);
    // Pressed door skins, inner weather bead, sill and waist trim.
    const leaf=()=>{
    if(open){
      box('trim',[s*1.925,-3.499,3.176],[.063,1.277,1.937],.025);
      box('gasket',[s*1.883,-3.499,3.597],[.041,1.173,1.018],.02);
      box('glass',[s*1.856,-3.499,3.597],[.021,1.088,.937],.01);
      box('seat',[s*1.876,-3.499,2.62],[.086,1.169,.723],.031);
      box('grille',[s*1.827,-3.511,2.446],[.039,.883,.212],.018);
      box('trim',[s*1.817,-3.499,2.717],[.137,.835,.083],.029);
      tube('bright',[[s*1.822,-3.599,2.823],[s*1.726,-3.567,2.823],[s*1.726,-3.315,2.823],[s*1.822,-3.282,2.823]],.024);
    }
    side('gasket',-3.498,3.185,1.403,2.026,.092,-.002,.013);
    side('paint',-3.498,3.185,1.366,1.991,.084,.011,.018);
    side('ivory',-3.498,3.598,1.367,1.166,.084,.029,.006);
    box('ivory',S(-3.498,2.964,.033),[.011,1.367,.083]);
    side('steel',-3.498,3.597,1.25,1.084,.091,.035,.01);
    side('gasket',-3.498,3.597,1.224,1.056,.087,.045,.021);
    side('glass',-3.498,3.597,1.142,.972,.068,.066,.005);
    box('ink',S(-3.498,3.831,.076),[.027,1.159,.034]);
    box('alloy',S(-3.498,3.845,.086),[.011,1.154,.013]);
    box('steel',S(-3.499,4.209,.057),[.129,1.462,.026],.004);
    side('ink',-3.500,2.277,1.213,.093,.017,.029,.006);
    for(let j=0;j<11;j++)box('alloy',S(-4.033+j*.1066,2.277,.037),[.009,.057,.051],0,[.34,0,0]);
    side('steel',-2.998,2.794,.258,.107,.026,.03,.016);
    line('bright',[[-3.085,2.803],[-3.085,2.83]],.076,.012);
    tube('alloy',[S(-3.091,2.812,.045),S(-3.074,2.812,.088),S(-2.919,2.812,.088),S(-2.899,2.812,.045)],.019,8);
    cyl('ink',S(-2.906,2.782,.057),.02,.022,'x',10);
    for(const z of [2.451,2.826,3.952]){
      side('steel',-4.19,z,.208,.124,.014,.026,.012);
      cyl('alloy',S(-4.19,z,.059),.026,.158,'z',10);
      for(const y of [-4.258,-4.124])bolt('bright',S(y,z,.045),.012,'x');
    }
    };
    if(open&&(s<0||g.access==='all'))g.hinge([s*2.024,-4.19,3.17],'z',-s*1.283,leaf,s<0?'cab':'passenger');else leaf();
    // Side grab rails, recessed side panel and roof pillar air intake.
    for(const z of [2.493,3.626]){
      side('steel',-2.729,z,.088,.154,.014,.002,.023);
      for(const d of [-.05,.05])bolt('bright',S(-2.729,z+d,.031),.012,'x');
    }
    tube('ink',[S(-2.729,2.493,.022),S(-2.729,2.493,.094),S(-2.729,2.54,.135),S(-2.729,3.582,.135),S(-2.729,3.626,.094),S(-2.729,3.626,.022)],.022,10);
    rod('stripe',S(-2.729,2.681,.135),S(-2.729,3.427,.135),.023,10);
    side('ink',-2.405,3.621,.392,.986,.036,0,.022);
    side('grille',-2.405,3.621,.346,.928,.029,.022,.022);
    for(let j=0;j<17;j++)box('steel',S(-2.405,3.217+j*.05,.054),[.055,.309,.021],0,[0,s*.422,0]);
    side('steel',-2.405,2.565,.401,.665,.038,0,.009);
    side('paint',-2.405,2.565,.374,.636,.035,.009,.009);
    for(const y of [-2.545,-2.265])for(const z of [2.303,2.826])bolt('alloy',S(y,z,.024),.014,'x');
    side('ink',-2.405,2.71,.196,.1,.008,.018,.007);
    box('bright',S(-2.405,2.718,.038),[.031,.137,.025]);
    // Service covers forward of the door. Use an amber repeater and a fluted
    // running board below the door.
    side('steel',-4.624,2.548,.591,.601,.057,0,.021);
    side('grille',-4.624,2.548,.511,.53,.045,.021,.022);
    for(let j=0;j<9;j++)box('ink',S(-4.624,2.343+j*.051,.063),[.073,.465,.023],0,[0,s*.29,0]);
    side('ink',-4.785,2.969,.266,.091,.017,0,.025);
    side('amber',-4.785,2.969,.218,.048,.009,.025,.024);
    box('steel',S(-3.509,2.109,.071),[.228,1.422,.062],.008);
    for(let j=0;j<19;j++)box('alloy',S(-3.509+(j-9)*.071,2.146,.079),[.191,.026,.013]);
    for(const y of [-4.135,-2.887])rod('ink',S(y,2.056,0),S(y,2.103,.173),.026,8);
    // Triangulated mirror brackets and heated main + blind-zone mirrors.
    for(const z of [3.189,3.953]){
      side('ink',-4.23,z,.108,.174,.018,.033,.026);
      tube('steel',[S(-4.23,z,.05),S(-4.344,z,.231),S(-4.54,z,.422)],.021,10);
      bolt('alloy',S(-4.23,z+.052,.066),.012,'x');
    }
    rod('ink',S(-4.54,3.169,.422),S(-4.54,3.98,.422),.023,10);
    rod('steel',S(-4.304,3.146,.04),S(-4.54,3.57,.422),.013,8);
    for(const [z,h] of [[3.692,.423],[3.335,.226]]) {
      box('rubber',S(-4.562,z,.465),[.265,.121,h],.028,[0,0,s*.164]);
      box('ink',S(-4.624,z,.474),[.207,.032,h-.058],.012,[0,0,s*.164]);
      box('glass',S(-4.496,z,.454),[.231,.012,h-.033],.004,[0,0,s*.164]);
    }
    box('amber',S(-4.646,3.594,.476),[.154,.016,.029],.004,[0,0,s*.164]);
    // Corner rail fasteners and amber clearance markers.
    for(let j=0;j<9;j++)bolt('alloy',S(-4.915+j*.332,2.197,.008),.013,'x');
    for(let j=0;j<7;j++)bolt('alloy',S(-4.512+j*.373,4.246,.009),.012,'x');
    for(let j=0;j<6;j++)bolt('alloy',[s*(.116+j*.272),fore-.007,2.204],.013,'y');
    for(const z of [3.124,3.504,3.884]){
      const x=s*1.784;
      rod('alloy',[x,F(0,z)[1]+.151,z],[x+s*.011,F(0,z)[1]+.13,z+.003],.014,8);
    }
    box('ink',S(-4.43,4.248,.021),[.07,.231,.078],.014);
    box('amber',S(-4.43,4.248,.069),[.031,.168,.05],.009);
    // Sealed roof lamp pods.
    for(const x of [s*.281,s*.821,s*1.361]){
      box('ink',[x,-4.718,4.476],[.247,.167,.074],.012);
      box('steel',[x,-4.728,4.603],[.403,.19,.197],.021);
      box('gasket',[x,-4.826,4.603],[.376,.019,.17],.007);
      box('lamp',[x,-4.837,4.604],[.333,.012,.116],.004);
      for(let j=-2;j<=2;j++)box('bright',[x+j*.061,-4.845,4.604],[.007,.008,.116]);
      for(let j=-3;j<=3;j++)box('ink',[x+j*.045,-4.612,4.599],[.021,.067,.145]);
      for(const t of sides)bolt('alloy',[x+t*.18,-4.839,4.603],.01,'y');
    }
    cyl('steel',[s*1.59,-4.07,4.484],.123,.068,'z',20);
    cyl('gasket',[s*1.59,-4.07,4.532],.101,.045,'z',20);
    cyl('amber',[s*1.59,-4.07,4.627],.082,.162,'z',20,.072);
    cyl('ink',[s*1.59,-4.07,4.706],.078,.02,'z',20);
    for(const t of sides)rod('steel',[s*1.59+t*.095,-4.07,4.527],[s*1.59+t*.095,-4.07,4.745],.008,6);
    rod('steel',[s*1.59-.095,-4.07,4.745],[s*1.59+.095,-4.07,4.745],.008,6);
    for(const y of [-4.312,-2.503])box('ink',[s*1.64,y,4.484],[.087,.151,.072],.008);
    tube('steel',[[s*1.64,-4.312,4.481],[s*1.64,-4.312,4.596],[s*1.64,-4.251,4.643],[s*1.64,-2.571,4.643],[s*1.64,-2.503,4.596],[s*1.64,-2.503,4.481]],.019,8);
  }
  rod('steel',[-1.536,-4.689,4.492],[1.536,-4.689,4.492],.032,12);
  for(const z of [3.109,3.347,3.59,3.833,4.076])bolt('steel',F(0,z,.011),.015,'y');
  // Roof escape hatch, dog clamps and pressed strengthening beads.
  function hatch(m,w,h,c,z,t){plate(m,clipped(0,-3.363,w,h,c).map(([x,y])=>[x,y,z]),[0,0,t]);}
  hatch('ink',1.385,1.468,.135,4.458,.038);
  hatch('alloy',1.342,1.419,.121,4.495,.042);
  hatch('paint',1.306,1.383,.116,4.535,.026);
  hatch('steel',1.127,1.194,.076,4.56,.006);
  hatch('paint',1.084,1.151,.069,4.566,.013);
  for(const s of sides){
    cyl('steel',[s*.382,-2.656,4.553],.033,.269,'x',12);
    box('ink',[s*.382,-2.674,4.531],[.144,.202,.047],.01);
    for(let j=0;j<4;j++)box('paint',[s*(.817+.195*j),-3.397,4.476],[.071,1.871,.052],.017);
    for(const y of [-3.88,-3.36,-2.84])bolt('bright',[s*.616,y,4.568],.016,'z');
    for(const x of [.129,.446,.991,1.555])bolt('alloy',[s*x,-5.221,4.204],.011,'y');
  }
  tube('alloy',[[-.183,-3.863,4.572],[-.183,-3.863,4.651],[.183,-3.863,4.651],[.183,-3.863,4.572]],.019,8);
}

// Dimensions in metres. X runs across the axles, -Y points forward, Z up.
function buildTracks(g,winter=false,low=false,wide=false){
  const {box,cyl,rod,poly,plate,bolt,rnd}=g;
  const pi=Math.PI, tau=2*pi;
  const yc=3.31,zc=.645,rr=.545,ye=4.434,ze=1.145,re=.642;
  const crown=ze+re, reach=Math.hypot(ye-yc,ze-zc);
  const a=Math.atan2(ze-zc,ye-yc)-Math.asin((re-rr)/reach);
  const line=Math.sqrt(reach*reach-(re-rr)**2);
  const nose=yc+rr*a+line+re*(pi-a), half=nose+ye;
  // Tangents to the first/last bogies and the larger idler/sprocket.
  // Pairs of adjacent pin centres give the local frame for each rigid link.
  const path=d=>{
    d=(d+half*2)%(half*2);
    const side=d>half?-1:1;
    if(side<0)d=2*half-d;
    if(d<yc)return [side*d,zc-rr];
    if(d<yc+rr*a){
      const t=(d-yc)/rr;
      return [side*(yc+rr*Math.sin(t)),zc-rr*Math.cos(t)];
    }
    if(d<yc+rr*a+line){
      const t=d-yc-rr*a;
      return [side*(yc+rr*Math.sin(a)+t*Math.cos(a)),zc-rr*Math.cos(a)+t*Math.sin(a)];
    }
    if(d<nose){
      const t=pi-(nose-d)/re;
      return [side*(ye+re*Math.sin(t)),ze-re*Math.cos(t)];
    }
    const y=half-d;
    return [side*y,crown-.026*Math.cos(y*pi/1.76)**2];
  };
  const n=87,pitch=2*half/n;
  for(const s of [-1,1]){
    const x=u=>s*(1.57+u);
    // Individual cast links with chevron traction bars, joint bosses and centre guides.
    const links=()=>{for(let i=0;i<n;i++){
      const [y0,z0]=path(pitch*(i-.5)),[y1,z1]=path(pitch*(i+.5));
      const y=(y0+y1)/2,z=(z0+z1)/2,D=Math.hypot(y1-y0,z1-z0);
      const c=(y1-y0)/D,h=(z1-z0)/D,t=Math.atan2(h,c);
      const p=(u,v,w)=>[x(u),y+v*c-w*h,z+v*h+w*c];
      const block=(mat,u,v,w,l,b,d)=>box(mat,p(u,v,w),[l,b,d],0,[t,0,0]);
      if(wide&&low){
        block('tread',.061,0,-.015,1.14,D-.016,.117);
        block('alloy',.604,0,-.007,.056,D-.02,.071);
        continue;
      }
      if(wide){
        // Flotation shoes use the same pin centres and wheel clearance. A
        // separate rolled edge keeps the wide ends off the return rollers.
        block('steel',.051,0,.0,1.10,D-.019,.05);
        block('ink',.049,.005,-.032,1.051,D-.043,.025);
        for(const q of [-1,1]){
          block('rubber',.042+q*.261,0,-.061,.47,D-.061,.026);
          block('tread',.043+q*.23,.061,-.066,.37,.036,.016);
        }
        block('alloy',.581,.0,-.013,.079,D-.012,.079);
        block('steel',.609,0,-.01,.047,.119,.047);
        cyl('steel',p(.047,-D*.5,.0),.033,1.156,'x',7);
        cyl(i%7?'alloy':'rust',p(.618,-D*.5,.0),.045,.039,'x',8);
        bolt('ink',p(.642,-D*.5,.0),.024,'x',.012);
        continue;
      }
      if(low){
        block('tread',0,0,-.013,.998,D-.013,.117);
        block('steel',.505,0,-.01,.028,D*.48,.055);
        continue;
      }
      if(winter){
        // Longer bolt-on ice shoes follow the same pin path, including the idlers.
        if(i%3===0){
          block('steel',.518,0,-.013,.079,.164,.065);
          block('alloy',.569,0,-.015,.035,.172,.07);
          block('tread',.522,0,-.063,.132,.066,.041);
          for(const d of [-1,1])bolt('bright',p(.591,.048*d,-.009),.018,'x',.017);
          for(const u of [-.244,.244]){
            block('steel',u,0,-.071,.432,.06,.021);
            block('alloy',u,0,-.09,.336,.032,.018);
          }
        }
        continue;
      }
      const worn=rnd();
      const alloy=worn<.045?'rust':worn<.24?'steel':'tread';
      block(alloy,0,0,-.006,.979,D-.022,.049);
      block('steel',0,.002,.013,.842,D-.058,.022);
      // The guide horn passes between the twin tyres.
      plate('steel',[[-.079,.023],[-.045,.119],[.051,.119],[.079,.023]].map(([v,w])=>p(-.036,v,w)),[s*.072,0,0]);
      for(const q of [-1,1]){
        block('alloy',q*.219,0,.026,.097,D-.009,.014);
        block('tread',q*.438,0,.009,.088,D-.004,.048);
        // Uneven wear at the outside teeth breaks up the repeating tread.
        const skew=q*(i%2 ? .009 : -.009);
        const points=[[.014,.016],[.46,-.076],[.481,-.059],[.481,-.018],[.02,.079]];
        const rise=.044-(worn<.12 ? .006 : 0);
        plate(worn<.07?'steel':'tread',points.map(([u,v])=>p(u*q,v+skew,-.03)),[0,h*rise,-c*rise]);
        block('steel',q*.39,.068,-.047,.138,.046,.039);
        block('tread',q*.153,-.08,-.05,.187,.041,.043);
      }
      cyl('steel',[x(0),y0,z0],.033,.992,'x',8);
      cyl(worn<.07?'rust':'alloy',[x(.482),y0,z0],.049,.039,'x',10);
      cyl('steel',[x(.504),y0,z0],.031,.011,'x',8);
      bolt(worn<.125?'rust':'bright',[x(.512),y0,z0],.019,'x',.012);
      // A bolted end plate is visible even from a low side view.
      plate(alloy,[[-.097,0],[-.049,.034],[.049,.034],[.097,0],[.055,-.028],[-.055,-.028]].map(([v,w])=>p(.479,v,w)),[s*.02,0,0]);
    }

    };
    if(winter||wide){links();continue;}
    g.stock('snowtrack',links);
    if(low){
      box('steel',[x(-.4),0,1.22],[.315,8.48,.517]);
      for(let j=-4;j<=4;j++){
        const end=Math.abs(j)===4;
        const y=end?ye*Math.sign(j):yc*j/3,z=end?ze:zc;
        cyl('rubber',[x(0),y,z],end?.6:.512,.676,'x',18);
        cyl('steel',[x(.329),y,z],end?.47:.378,.045,'x',16);
        cyl('alloy',[x(.365),y,z],.191,.094,'x',10);
        cyl('ink',[x(.417),y,z],.128,.028,'x',10);
      }
      continue;
    }
    // Lathed rings with a closed profile, including the inner wall of the rim.
    function rim(mat,y,z,profile,steps=32){
      const pts=[],faces=[];
      for(const [u,r] of profile){
        for(let i=0;i<steps;i++){
          const t=i*tau/steps;
          pts.push([x(u),y+r*Math.cos(t),z+r*Math.sin(t)]);
        }
      }
      for(let j=0;j<profile.length;j++){
        const f=j*steps,b=((j+1)%profile.length)*steps;
        for(let i=0;i<steps;i++){
          const k=(i+1)%steps;
          const face=[f+i,f+k,b+k,b+i];
          faces.push(s===1?face:face.reverse());
        }
      }
      poly(mat,pts,faces);
    }
    function disc(mat,y,z,lo,hi,r,steps=32){
      cyl(mat,[x((lo+hi)/2),y,z],r,hi-lo,'x',steps);
    }
    function studRing(y,z,u,r,m,count,radius,phase=0){
      for(let j=0;j<count;j++){
        const t=tau*j/count+phase;
        bolt(m,[x(u),y+r*Math.cos(t),z+r*Math.sin(t)],radius,'x',radius*.72);
      }
    }
    // A rib is extruded along the axle. Its radial cross-section need not be rectangular.
    function rib(mat,y,z,lo,hi,t,outline){
      const c=Math.cos(t),h=Math.sin(t);
      plate(mat,outline.map(([r,d])=>[x(lo),y+c*r-h*d,z+h*r+c*d]),[s*(hi-lo),0,0]);
    }
    function hub(y,z,phase,drive=false){
      disc('steel',y,z,-.363,.293,.156);
      disc('alloy',y,z,.289,.339,.183);
      disc('steel',y,z,.332,.351,.153);
      disc('steel',y,z,.344,.39,.119);
      disc('alloy',y,z,.386,.402,.105);
      disc(drive?'paint':'steel',y,z,.401,.423,.088,24);
      disc('gasket',y,z,.42,.427,.052,16);
      bolt('alloy',[x(.429),y,z],.035,'x',.022);
      studRing(y,z,.342,.166,'bright',10,.016,phase);
      studRing(y,z,.404,.094,'steel',6,.012,phase+.1);
      const k=phase+tau*.2;
      bolt('rust',[x(.425),y+.069*Math.cos(k),z+.069*Math.sin(k)],.012,'x',.01);
    }
    // Lower tub and boxed torsion suspension, set well behind the outer faces.
    box('steel',[x(-.54),0,1.207],[.193,8.48,.404],.035);
    box('grille',[x(-.522),0,1.376],[.205,8.46,.052],.01);
    box('alloy',[x(-.437),0,1.319],[.023,8.18,.042]);
    for(let i=0;i<7;i++){
      const y=yc*(i-3)/3,z=zc,phase=rnd()*tau;
      const mount=y+(i===6?-.374:.404);
      disc('steel',y,z,-.544,-.269,.153,20);
      disc('alloy',mount,1.177,-.585,-.379,.144,20);
      rod('steel',[x(-.429),mount,1.177],[x(-.429),y,z],.132,10,.109);
      rod('alloy',[x(-.429),mount-.344,1.274],[x(-.429),y-.081,z+.031],.053,10);
      studRing(mount,1.177,-.375,.108,'alloy',6,.019);
      // Inner wheel, separation groove, outer pressed steel rim and tyre.
      disc('rubber',y,z,-.337,-.069,.512);
      disc('steel',y,z,-.348,-.057,.392);
      disc('grille',y,z,.077,.182,.399);
      rim('rubber',y,z,[[.068,.383],[.068,.482],[.091,.512],[.307,.512],[.341,.49],[.349,.462],[.349,.393],[.313,.38]],36);
      rim('gasket',y,z,[[.348,.437],[.354,.436],[.354,.427],[.348,.426]],36);
      rim('steel',y,z,[[.081,.293],[.081,.39],[.335,.393],[.349,.37],[.337,.325],[.31,.298]],32);
      rim('alloy',y,z,[[.329,.387],[.347,.406],[.361,.397],[.361,.379],[.342,.373]],36);
      rim('alloy',y,z,[[.315,.302],[.341,.331],[.346,.314],[.331,.3]],32);
      for(let j=0;j<8;j++){
        const t=phase+j*pi/4;
        rib('steel',y,z,.209,.313,t,[[.148,-.064],[.321,-.074],[.321,.069],[.148,.059]]);
        rib('alloy',y,z,.299,.323,t,[[.164,-.016],[.304,-.009],[.304,.011],[.165,.019]]);
      }
      studRing(y,z,.346,.353,'steel',8,.013,phase);
      hub(y,z,phase);
    }
    // Paired upper return rollers sit in the small sags between support points.
    for(let j=0;j<4;j++){
      const y=(j-1.5)*1.76,z=crown-.2;
      rod('steel',[x(-.472),y,1.264],[x(-.472),y,z],.068);
      disc('steel',y,z,-.508,.234,.073,16);
      for(const q of [-1,1]){
        disc('rubber',y,z,q*.225-.118,q*.225+.118,.166,24);
        disc('steel',y,z,q*.225-.125,q*.225+.125,.142,24);
      }
      disc('alloy',y,z,.348,.374,.112,20);
      disc('steel',y,z,.373,.402,.075,16);
      studRing(y,z,.376,.093,'bright',5,.013);
    }
    // Tensioning idler at the nose and driven rear sprocket, with true open spokes.
    for(const direction of [-1,1]){
      const drive=direction>0,y=direction*ye,z=ze;
      const r=drive ? .566 : .608;
      rod('steel',[x(-.47),y-direction*.63,1.27],[x(-.47),y,z],.143,12);
      disc('steel',y,z,-.586,-.224,.229);
      disc('steel',y,z,-.287,.186,.265);
      for(const q of [-1,1]){
        const u=q*.222;
        rim('steel',y,z,[[u-.125,r-.093],[u-.125,r-.023],[u-.109,r],[u+.111,r],[u+.126,r-.018],[u+.126,r-.09]],40);
        rim('alloy',y,z,[[u+.121,r-.031],[u+.138,r-.041],[u+.138,r-.061],[u+.121,r-.069]],40);
        for(let j=0;j<10;j++){
          const t=j*pi/5+direction*.125;
          rib('steel',y,z,u-.051,u+.067,t,[[.207,-.064],[r-.077,-.09],[r-.077,.088],[.207,.065]]);
          if(q===1)rib('alloy',y,z,u+.063,u+.091,t,[[.24,-.016],[r-.08,-.026],[r-.08,.018],[.24,.015]]);
        }
        if(drive){
          const angle=(Math.round(nose/pitch)*pitch-nose)/re+pi/2;
          for(let j=0;j<16;j++){
            const t=angle+j*pi/8;
            rib('alloy',y,z,u-.111,u+.111,t,[[.553,-.069],[.604,-.031],[.604,.028],[.553,.067]]);
          }
        }
      }
      rim('alloy',y,z,[[.234,.252],[.264,.268],[.312,.252],[.311,.205],[.235,.201]]);
      disc('steel',y,z,.198,.293,.218);
      studRing(y,z,.314,.228,'bright',12,.018);
      studRing(y,z,.35,r-.078,'alloy',20,.013);
      hub(y,z,.174,drive);
    }
    // A sealed central belly and end crossmembers tie both tracks into the body.
    if(s===1){
      box('steel',[0,0,1.161],[2.015,7.987,.482],.065);
      box('grille',[0,0,.927],[1.84,7.65,.095],.035);
      for(const y of [-4.02,4.02])box('steel',[0,y,1.282],[2.012,.476,.289],.06);
      for(const y of [-3.3,-1.65,0,1.65,3.3])box('steel',[0,y,.879],[1.922,.131,.054],.015);
    }
  }
}

// Accessory subframes lock onto the permanent rails. All heights are measured
// from the top of the three longitudinal channels.
function roofKit(g){
  const {box,cyl,rod,torus,tube,bolt}=g;
  const deck=4.657;
  function transom(y,length=2.96){
    box('steel',[0,y,deck+.022],[length,.104,.044],.007);
    for(let s of [-1,1]){
      box('alloy',[s*1.415,y,deck-.005],[.095,.121,.07],.007);
      bolt('bright',[s*1.466,y,deck-.003],.015,'x',.012);
    }
  }
  function trunk(x,y,w,d,h,m){
    const z=deck+.089;
    box('ink',[x,y,deck+.066],[w,d,.044],.014);
    box(m,[x,y,z+h*.4],[w,d,h*.8],.05);
    box('gasket',[x,y,z+h*.806],[w+.009,d+.009,.024],.006);
    box(m,[x,y,z+h*.913],[w+.033,d+.033,h*.174],.02);
    for(let i=-2;i<=2;i++)box(m,[x+w*i*.176,y,z+h+.006],[w*.06,d*.79,.025],.01);
    for(let i of [-1,1]){
      const u=x+i*w*.5;
      for(let j of [-1,1]){
        const v=y+j*d*.337;
        if(Math.sign(x)===i){
          box('steel',[u+i*.013,v,z+h*.74],[.038,.112,.157],.009);
          box('alloy',[u+i*.042,v,z+h*.74],[.021,.08,.096],.006);
        }
        box(m,[x+i*w*.36,y+j*d*.5,z+h*.385],[.066,.044,h*.64],.012);
      }
      if(Math.sign(x)===i){
        box('ink',[u,y,z+h*.41],[.039,d*.472,.14],.01);
        rod('alloy',[u+i*.025,y-d*.19,z+h*.43],[u+i*.025,y+d*.19,z+h*.43],.015);
      }
    }
  }
  function aerial(x,y,h,elevation=0){
    const base=deck+elevation;
    cyl('ink',[x,y,base+.048],.09,.096);
    cyl('steel',[x,y,base+.163],.032,.14);
    for(let i=0;i<6;i++)cyl('alloy',[x,y,base+.107+i*.023],.046,.012);
    rod('steel',[x,y,base+.23],[x,y+.109,base+h],.018,10,.008);
    cyl('stripe',[x,y+.109,base+h],.016,.063);
  }
  function rack(a,b,h){
    for(let s of [-1,1]){
      const x=1.521*s,j=Math.ceil((b-a)/1.44);
      tube('steel',[[x,a,deck-.006],[x,a,deck+h-.06],[x,a+.06,deck+h],[x,b-.06,deck+h],[x,b,deck+h-.06],[x,b,deck-.006]],.029);
      rod('steel',[x,a,deck+.072],[x,b,deck+.072],.028);
      for(let i=0;i<=j;i++){
        const y=a+(b-a)*i/j;
        box('steel',[x,y,deck+.006],[.18,.119,.065],.012);
        box('alloy',[1.583*s,y,deck-.038],[.053,.066,.048],.006);
        if(i&&i<j)rod('steel',[x,y,deck+.026],[x,y,deck+h],.022);
        bolt('bright',[x+s*.094,y,deck+.009],.02,'x');
      }
    }
    for(let y of [a,b])box('steel',[0,y,deck+.044],[3.07,.06,.085],.009);
  }
  return {deck,trunk,aerial,rack,transom};
}
function buildExpedition(g){
  const {box,cyl,rod,poly,plate,tube,rnd}=g,{deck:z,trunk,aerial,rack,transom}=roofKit(g);
  rack(-1.444,4.622,.333);
  for(const yy of [-.974,-.435,3.696,4.298])transom(yy);
  aerial(-1.33,-1.288,1.158);
  for(const s of [-1,1]){
    trunk(s*.729,-.702,1.373,.831,.5,'steel');
    trunk(s*.729,3.985,1.374,.925,.54,'paint');
  }
  // Waxed canvas over two lashed bundles. Each strap uses the same two
  // profiles as the compressed fabric, with a continuous outward seam.
  for(const [y,d,h] of [[.644,1.744,.704],[2.519,1.807,.557]]){
    const contour=[[-1.435,0],[1.435,0],[1.445,.19],[1.388,.76],[1.267,.941],[.862,.985],[.163,1],[-.662,.984],[-1.242,.954],[-1.381,.729],[-1.438,.214]];
    const rings=[],straps=[-6,-1,6];
    for(let j=-9;j<=9;j++){
      const belt=straps.includes(j),v=y+j*d/18;
      const t=Math.abs(j)===9?.944:belt?.965:1;
      const profile=contour.map(([x,f])=>[x*t+(rnd()-.5)*.032,v,z+.046+f*(h*t+(rnd()-.5)*.045)]);
      if(!belt)rings.push(profile);
      else{
        transom(v);
        for(const k of [-1,1])rings.push(profile.map(([x,u,z0])=>[x,u+k*.036,z0]));
        const offset=([x,u,w],dx,dz)=>[x+dx,u-.036,w+dz];
        const pts=profile.map(([x,u,w])=>[x,u,w]);
        pts.push(pts.shift());
        const edges=pts.map(p=>{
          const x=p[0],w=p[2]-z-.045,l=Math.hypot(x*.52,w);
          const sx=x*.52/l,sz=w/l;
          return [offset(p,sx*.002,sz*.002),offset(p,sx*.018,sz*.018)];
        });
        for(let i=1;i<edges.length;i++){
          const [a,b]=edges[i-1],[c,d]=edges[i];
          plate('ink',[a,b,d,c],[0,.072,0]);
        }
        for(const s of [-1,1]){
          const [a,b]=s>0?[pts[1],pts[2]]:[pts[9],pts[8]];
          const x=a[0]*.714+b[0]*.286+s*.019,w=a[2]*.714+b[2]*.286;
          box('alloy',[x,v,w],[.046,.102,.127],.007);
          box('ink',[x+s*.021,v,w],[.013,.064,.071],.003);
          rod('bright',[x+s*.032,v-.051,w],[x+s*.032,v+.051,w],.012);
          box('steel',[s*1.407,v,z+.052],[.09,.098,.067],.008);
        }
      }
    }
    for(let j=0;j<rings.length;j++){
      const pts=rings[j],b=rings[j-1],len=pts.length;
      if(j)for(let i=0;i<len;i++){
        const k=(i+1)%len;
        poly('olive',[b[i],b[k],pts[k],pts[i]],[[0,2,1],[0,3,2]]);
      }
      if(!j||j===rings.length-1)poly('olive',pts,[pts.map((_,i)=>!j?i:len-1-i)]);
    }
  }
}
function buildSurvey(g){
  const {box,cyl,rod,poly,quad,bolt,tube}=g,{deck:z,trunk,aerial,rack,transom}=roofKit(g);
  rack(2.343,4.68,.342);
  for(const yy of [-.018,1.482,2.823,4.271])transom(yy);
  for(const s of [-1,1]){
    trunk(s*.737,3.546,1.34,1.926,.591,'ivory');
    aerial(1.34*s,2.468,s===1?1.87:1.415);
    box('steel',[s*.61,.72,z+.097],[.16,2.076,.106],.023);
  }
  // Slewing ring, bearing race and graduated edge. The two bearing cheeks and
  // the reflector share a single pivot line, including their azimuth.
  const y=.732, Z=z+.914, P=[0,y,Z], tau=Math.PI*2;
  const az=.39,ca=Math.cos(az),sa=Math.sin(az),slope=.72,flat=Math.sqrt(1-slope*slope);
  const u=[ca,sa,0],v=[-slope*sa,slope*ca,flat],n=[flat*sa,-flat*ca,slope];
  const off=(p,d,t)=>p.map((x,i)=>x+t*d[i]);
  const arm=(x,f,h)=>[ca*x+sa*f,y+sa*x-ca*f,z+h];
  const bearing=(x,d,h,r,m)=>rod(m,arm(x-d/2,0,h),arm(x+d/2,0,h),r,32);
  for(const [r,d,h,m] of [[1.031,.083,.191,'steel'],[.876,.068,.266,'ivory'],[.758,.05,.323,'grille'],[.746,.11,.403,'alloy'],[.627,.061,.488,'steel']])cyl(m,[0,y,z+h],r,d,'z',64);
  for(let j=0;j<24;j++){
    const a=j*tau/24;
    bolt('bright',[.948*Math.cos(a),y+.948*Math.sin(a),z+.239],.028);
    box(j%4?'mark':'ink',[.875*Math.cos(a),y+.875*Math.sin(a),z+.267],[.006,.022,j%4?.025:.051],0,[0,0,a]);
  }
  for(const s of [-1,1]){
    box('ivory',arm(s*.449,0,.721),[.158,.364,.417],.021,[0,0,az]);
    box('steel',arm(s*.449,0,.55),[.197,.534,.078],.014,[0,0,az]);
    for(const dir of [-1,1])bolt('bright',arm(s*.449,dir*.224,.596),.024);
    bearing(s*.454,.21,.914,.173,'ivory');
    bearing(s*.581,.047,.914,.152,'steel');
    bearing(s*.61,.025,.914,.108,'alloy');
    bearing(s*.632,.021,.914,.041,'ink');
  }
  bearing(0,.747,.914,.09,'steel');
  bearing(0,.43,.914,.135,'ink');
  // The cradle ends at the rear skin of a closed parabolic shell. There is
  // no shaft, bearing or support projecting through the visible face.
  const R=1.416,F=1.328,thickness=.038,segments=72,steps=18;
  const C=off(P,n,.528),axis=t=>off(C,n,t);
  const dir=a=>u.map((e,i)=>e*Math.cos(a)+v[i]*Math.sin(a));
  const depth=r=>r*r/(4*F);
  const at=(a,r,t)=>off(axis(t),dir(a),r);
  const pt=(a,r,t=0)=>at(a,r,depth(r)+t);
  const normal=(a,r,k=1)=>{
    const d=r/(2*F);
    return off(n,dir(a),-d).map(x=>x*k/Math.hypot(1,d));
  };
  const arc=(r,t=0)=>Array.from({length:segments+1},(_,j)=>pt(tau*j/segments,r,t));
  function annulus(m,r1,t1,r2,t2){
    const a=arc(r1,t1),b=arc(r2,t2);
    for(let i=0;i<segments;i++)poly(m,[a[i],b[i],b[i+1],a[i+1]],[[0,1,2,3]]);
  }
  for(const sign of [1,-1]){
    const t=sign===1?0:-thickness;
    let r0=R/steps,last=arc(r0,t);
    poly('paint',last.slice(0,-1),[Array.from({length:segments},(_,j)=>sign>0?j:segments-1-j)]);
    for(let j=2;j<=steps;j++){
      const r=R*j/steps,row=arc(r,t);
      for(let i=0;i<segments;i++){
        const a=tau*i/segments,b=tau*(i+1)/segments;
        const p=[last[i],row[i],row[i+1],last[i+1]];
        const ns=[normal(a,r0,sign),normal(a,r,sign),normal(b,r,sign),normal(b,r0,sign)];
        if(sign<0){p.reverse();ns.reverse();}
        quad('paint',p,ns);
      }
      r0=r;last=row;
    }
  }
  // Rolled, two-tone lip. A continuous shell avoids the light leaks of
  // intersecting tubular segments at grazing angles.
  annulus('ivory',R,0,R+.012,.004);
  annulus('ivory',R+.012,.004,R+.03,-.018);
  annulus('ivory',R+.03,-.018,R+.03,-.067);
  annulus('steel',R+.03,-.067,R+.008,-.083);
  annulus('steel',R+.008,-.083,R,-thickness);
  for(const r of [.868,1.349]){
    annulus('alloy',r,-thickness,r,-.09);
    annulus('alloy',r,-.09,r-.039,-.09);
    annulus('alloy',r-.039,-.09,r-.039,-thickness);
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    const rib=Array.from({length:15},(_,i)=>pt(a,.265+i*.081,-.065));
    tube('alloy',rib,.028,8);
  }
  rod('steel',axis(-.523),axis(-.172),.126,40,.213);
  rod('ink',axis(-.194),axis(-.144),.237,40);
  rod('alloy',axis(-.144),axis(-.089),.241,40,.306);
  rod('steel',axis(-.089),axis(-.033),.304,40);
  // Four shoes sit normal to the dish, joined by rods to a separate clamp
  // on the suspended feed. The antenna aperture stays completely open.
  for(let i=0;i<4;i++){
    const a=(i+.5)*tau/4,r=1.257,base=pt(a,r),axisN=normal(a,r),foot=off(base,axisN,.048);
    rod('alloy',off(base,axisN,-.003),off(base,axisN,.016),.058,20);
    rod('steel',off(base,axisN,.016),off(base,axisN,.053),.035,16,.028);
    rod('steel',foot,at(a,.117,1.151),.018,10);
  }
  rod('steel',axis(1.054),axis(1.207),.153,36,.091);
  rod('ink',axis(1.039),axis(1.056),.159,36);
  rod('alloy',axis(1.128),axis(1.173),.137,36);
  rod('ivory',axis(1.207),axis(1.369),.106,36);
  rod('paint',axis(1.369),axis(1.394),.106,36,.082);
}
function buildService(g){
  const {box,cyl,rod,torus,bolt,tube,plate}=g,{deck:z,trunk,aerial,rack,transom}=roofKit(g);
  rack(-1.515,1.555,.31);
  for(const yy of [-1.128,-.465,.14,1.19])transom(yy);
  for(const s of [-1,1])trunk(.734*s,-.787,1.341,1.074,.47,'steel');
  for(let i=-1;i<=1;i++){
    const x=i*.89,axis=z+.479;
    for(const y of [.14,1.19]){
      box('ink',[x,y,z+.064],[.821,.14,.04],.012);
      // The drum rests in a concave saddle. No upright cuts into its skin.
      function edge(t){
        const dx=.313*t;
        return [x+dx,y-.056,axis-Math.sqrt(.362*.362-dx*dx)];
      }
      for(let j=-10;j<10;j++){
        const a=edge(j/10),b=edge((j+1)/10);
        plate('steel',[[a[0],a[1],z+.084],[b[0],b[1],z+.084],b,a],[0,.112,0]);
      }
      for(const s of [-1,1])bolt('bright',[x+s*.36,y,z+.095],.025);
    }
    cyl('olive',[x,.681,axis],.346,1.539,'y',40);
    for(const y of [-.082,.14,.692,1.19,1.443])cyl(y===.14||y===1.19?'steel':'ink',[x,y,axis],.362,.058,'y',40);
    cyl('alloy',[x,.298,axis+.35],.069,.026);
    bolt('ink',[x,.298,axis+.376],.038);
    for(const s of [-1,1])torus('steel',[x,.681+s*.767,axis],.274,.009,'y',32,6);
  }
  // Folded recovery boom, knuckles and paired lift cylinders.
  const pivot=3.741;
  box('steel',[0,3.172,z+.087],[2.96,2.646,.174],.046);
  for(const s of [-1,1]){
    box('ink',[s*.989,3.211,z+.254],[.238,2.316,.165],.028);
    for(let j=0;j<5;j++)bolt('alloy',[s*.989,2.21+j*.5,z+.343],.049);
  }
  for(const [r,h,m] of [[.75,.239,'ink'],[.653,.37,'alloy'],[.649,.501,'paint']])cyl(m,[0,pivot,z+h],r,.132,'z',36);
  const a=[0,pivot,5.403],b=[0,2.14,6.291],c=[0,-.822,5.887];
  function beam(p,q,w,d,m){
    const dy=q[1]-p[1],dz=q[2]-p[2];
    box(m,p.map((v,i)=>(v+q[i])*.5),[w,Math.hypot(dy,dz),d],.045,[Math.atan2(dz,dy),0,0]);
  }
  beam(a,b,.648,.54,'paint');beam(b,c,.447,.42,'ivory');
  beam([0,-.642,5.91],[0,-1.421,5.815],.312,.283,'steel');
  for(const p of [a,b,c,[0,-1.421,5.815]]){
    const wide=p===a||p===b;
    cyl('steel',p,wide?.281:.21,wide?.805:.516,'x',32);
    for(const s of [-1,1]){
      cyl('alloy',[s*(wide?.421:.283),p[1],p[2]],wide?.13:.102,.057,'x');
      bolt('ink',[s*(wide?.463:.323),p[1],p[2]],.071,'x');
    }
  }
  for(const s of [-1,1]){
    const x=.492*s,p=[x,3.083,5.148],q=[x,2.098,6.126];
    // The ram is pinned to a foot casting and upper trunnion. Neither hose
    // terminates in mid-air, and the exposed piston never crosses the barrel.
    box('steel',[x,3.071,4.963],[.17,.273,.275],.026);
    cyl('steel',p,.109,.177,'x',24);
    cyl('steel',[x*.9,q[1],q[2]],.081,.293,'x',24);
    for(const k of [p,q])bolt('alloy',[x+s*.098,k[1],k[2]],.047,'x');
    const k=p.map((v,i)=>v+.562*(q[i]-v));
    rod('stripe',p,k,.089,20);
    rod('alloy',k,k.map((v,i)=>v+.049*(q[i]-v)),.098,20);
    rod('bright',k,q,.055,16);
    cyl('ink',[x,3.92,5.237],.053,.111);
    tube('rubber',[[x,3.92,5.29],[x,4.028,5.626],[x,3.828,5.74],[x,2.354,6.511],[x*.74,1.996,6.613],[x*.74,1.66,6.53],[x*.74,.411,6.317],[x*.74,.347,6.157],[x*.5,.347,6.125]],.033);
    cyl('ink',[x*.476,.347,6.125],.055,.084,'x',16);
    rod('steel',[s*.204,-1.421,5.796],[s*.082,-1.421,5.367],.018);
    // Folding transport rest is between the tool cases and drums, bolted
    // through the central roof channel.
    box('steel',[s*.206,-.184,5.197],[.064,.061,1.026],.011);
    box('ink',[s*.283,-.184,5.79],[.061,.064,.221],.011);
    bolt('alloy',[s*.318,-.184,5.758],.023,'x');
  }
  box('steel',[0,-.184,z+.024],[.604,.075,.048],.005);
  box('steel',[0,-.184,5.707],[.626,.071,.062],.008);
  box('rubber',[0,-.184,5.755],[.413,.068,.035],.009);
  box('stripe',[0,-1.421,5.353],[.253,.187,.234],.031);
  torus('steel',[0,-1.421,5.175],.101,.031,'y');
  aerial(-1.294,4.266,1.07,.174);
}

function mtPart(g,key,low=false){
  const {box,plate,rod,cyl,tube,bolt,torus}=g;
  if(key==='chains')return buildTracks(g,true);
  if(key==='snowtrack')return buildTracks(g,false,low,true);
  if(key==='panels'){
    // Replaceable apron panels hang from hinge blocks outside the track envelope.
    for(const s of [-1,1])for(let i=0;i<6;i++){
      const y=-4.401+i*1.76;
      const at=(u,v,z)=>[s*u,y+v,z];
      const panel=(m,x,p,d)=>plate(m,p.map(([v,z])=>at(x,v,z)),[s*d,0,0]);
      const a=i===0?-.47:-.747,b=i===5?.47:.747;
      const lower=i===0||i===5?1.365:1.168;
      const shape=[[-.858,1.879],[.858,1.879],[.858,1.688],[b,lower],[a,lower],[-.858,1.688]];
      panel('ink',2.245,shape,.063);
      panel('paint',2.31,shape.map(([v,z])=>[v*.966,1.56+(z-1.56)*.889]),.025);
      panel('steel',2.337,[[a*.855,lower+.098],[b*.855,lower+.098],[b*.79,lower+.141],[a*.79,lower+.141]],.008);
      for(const q of [-1,1]){
        const v=q*.535;
        box('steel',at(2.216,v,1.96),[.145,.187,.122],.011);
        box('alloy',at(2.317,v,1.848),[.066,.136,.229],.009);
        cyl('steel',at(2.282,v,1.944),.061,.25,'y',10);
        bolt('bright',at(2.353,v,1.789),.023,'x');
        for(const j of [1.71,lower+.192])bolt('steel',at(2.344,q*(j===1.71?.742:.346),j),.025,'x');
      }
      for(let j=-1;j<=1;j++){
        const v=j*.244;
        panel('trim',2.339,[[v-.059,1.567],[v+.034,1.567],[v+.096,1.731],[v+.002,1.731]],.012);
      }
    }
  }
  if(key==='thermal'){
    // Rear-cabin heating module on the right-side louvre frame.
    const y=-1.324,z=3.493;
    const point=(x,v,h)=>[x,y+v,z+h];
    for(const q of [-1,1]){
      box('steel',point(2.108,q*.444,0),[.16,.06,.923],.015);
      box('alloy',point(2.333,q*.367,-.407),[.528,.075,.061],.01);
      box('ink',point(2.465,q*.336,-.337),[.151,.095,.113],.008);
    }
    box('ink',point(2.339,0,0),[.393,.855,.636],.058);
    box('ivory',point(2.532,0,0),[.104,.87,.653],.046);
    box('steel',point(2.355,0,.328),[.465,.896,.065],.018);
    cyl('gasket',point(2.603,-.114,.011),.234,.053,'x',36);
    cyl('grille',point(2.644,-.114,.011),.211,.042,'x',36);
    for(let j=0;j<7;j++){
      const a=j*2*Math.PI/7;
      const blade=[[.045,0],[.191,.12],[.187,.435],[.057,.592]];
      plate('alloy',blade.map(([r,t])=>point(2.668,-.114+r*Math.cos(a+t),.011+r*Math.sin(a+t))),[.007,0,0]);
    }
    cyl('steel',point(2.678,-.114,.011),.064,.026,'x',16);
    for(let j=0;j<5;j++)torus('steel',point(2.697,-.114,.011),.055+.041*j,.007,'x',24,5);
    for(const q of [-1,1]){
      rod('alloy',point(2.705,-.283,q*.165+.011),point(2.705,.055,-q*.165+.011),.009,6);
      for(const h of [-.235,.235])bolt('steel',point(2.594,.38*q,h),.019,'x');
    }
    for(let j=-3;j<=3;j++)box('ink',point(2.59,.237,.047*j),[.022,.137,.018]);
    tube('steel',[point(2.305,.419,-.144),point(2.305,.539,-.144),point(2.305,.62,-.064),point(2.305,.62,.62),point(2.305,.726,.727),point(2.305,.839,.727)],.048,12);
    cyl('alloy',point(2.305,.62,.245),.076,.482,'z',14);
    for(const h of [.044,.443])cyl('ink',point(2.305,.62,h),.081,.029);
    cyl('grille',point(2.305,.841,.727),.042,.006,'y',12);
  }
  if(key==='rack'){
    const {rack,transom,trunk}=roofKit(g);
    rack(-.96,2.25,.34);
    for(let i=0;i<9;i++)transom(-.84+i*.365);
    for(const s of [-1,1])trunk(.73*s,.07,1.34,1.31,.64,'olive');
  }
  if(key==='guard'){
    for(const s of [-1,1]){
      const x=.796*s;
      plate('ink',[[1.909,-5.449],[2.034,-5.411],[2.843,-5.671],[2.916,-5.794],[1.909,-5.794]].map(([z,y])=>[x-.038,y,z]),[.076,0,0]);
      box('alloy',[x,-5.741,2.018],[.112,.105,.198],.012);
      for(const z of [1.969,2.063])bolt('ink',[x,-5.8,z],.026,'y');
      tube('steel',[[x,-5.739,2.835],[1.74*s,-5.739,2.835],[1.921*s,-5.67,2.798],[2.019*s,-5.591,2.661],[2.019*s,-5.561,2.029],[2.006*s,-5.414,1.882]],.052,12);
      rod('steel',[x,-5.742,2.356],[2.004*s,-5.579,2.356],.042,12);
    }
    for(const z of [2.156,2.877]){
      cyl('steel',[0,-5.749,z],.061,1.579,'x',16);
      for(const s of [-1,1])cyl('alloy',[s*.712,-5.749,z],.068,.064,'x',16);
    }
    for(let i=-6;i<=6;i++)box('steel',[i*.111,-5.699,2.518],[.015,.039,.693]);
  }
  for(const s of [-1,1]){
    if(key==='lamps'){
      // Compact spotlights fit under the stock lamp cages. The short forward
      // bracket clears the sloping cab face and sits behind the optional guard.
      const x=s*1.45,z=2.183;
      box('ink',[x,-5.367,2.035],[.296,.151,.032],.008);
      box('steel',[x,-5.431,2.067],[.082,.091,.068],.008);
      for(const q of [-1,1])bolt('alloy',[x+.109*q,-5.364,2.056],.014);
      for(const [m,y,r,d] of [['steel',-5.463,.109,.071],['ink',-5.518,.124,.052],['bright',-5.55,.105,.016],['lamp',-5.562,.09,.013]])
        cyl(m,[x,y,z],r,d,'y',24);
      for(let j=-3;j<=3;j++)box('bright',[x+j*.025,-5.571,z],[.005,.007,Math.sqrt(.085**2-(j*.025)**2)*2]);
      for(let j=0;j<8;j++)bolt('alloy',[x+.114*Math.cos(j*Math.PI/4),-5.546,z+.114*Math.sin(j*Math.PI/4)],.007,'y');
    }
    if(key==='supplies'){
      const y=3.705;
      for(const q of [-1,1]){
        box('steel',[s*2.016,y+q*.239,3.472],[.102,.097,1.036],.008);
        box('steel',[s*2.239,y+q*.239,2.978],[.433,.1,.047],.01);
      }
      box('olive',[s*2.277,y,3.432],[.424,.785,.862],.059);
      box('gasket',[s*2.497,y,3.432],[.023,.8,.882],.009);
      box('olive',[s*2.553,y,3.432],[.101,.796,.876],.035);
      for(let k=-2;k<=2;k++)box('olive',[s*2.612,y+k*.119,3.434],[.021,.046,.654],.01);
      for(const q of [-1,1]){
        const v=y+q*.231;
        tube('ink',[[s*2.099,v,3.875],[s*2.587,v,3.875],[s*2.639,v,3.817],[s*2.639,v,3.044],[s*2.585,v,2.986],[s*2.099,v,2.986]],.023);
        box('alloy',[s*2.662,v,3.667],[.034,.1,.13],.007);
        box('steel',[s*2.689,v,3.697],[.023,.071,.045],.004);
      }
    }
  }
}

// Preserve the silhouette, glazing, track path and mounting surfaces while orbiting.
function buildDrivingMesh(g){
  const light={...g,
    box:(m,p,d,r,o)=>{if(Math.max(...d)>.108)g.box(m,p,d,0,o);},
    rod:(m,a,b,r)=>{if(r>.013)g.rod(m,a,b,r,6);},
    cyl:(m,p,r,d,axis)=>{if(r>.04)g.cyl(m,p,r,d,axis,10);},
    torus:(m,p,r,t,axis)=>{if(r>.09)g.torus(m,p,r,t,axis,10,5);},
    tube:(m,p,r)=>{if(r>.019)g.tube(m,p,r,6);},
    bolt:()=>{}
  };
  buildBody(light);buildCab(light);buildTracks(g,false,true);
}

// The module sits between the two rear longitudinal beams. The lower
// cradle, coolant tanks and bulkhead stay in place during an engine swap.
function powerUnit(g,swap,low){
  const {box,cyl,tube,rod,bolt,torus,plate}=g;
  const bank=swap?'danger':'olive',sides=[-1,1],y=3.88,n=low?9:24;
  const B=(m,x,v,z,a,b,c,r=0)=>box(m,[x,v,z],[a,b,c],low?0:r);
  B('ink',0,y,2.52,1.48,1.79,.445,.07);
  B('steel',0,y,2.801,1.29,1.736,.153,.047);
  for(const s of sides){
    const x=s*(swap?.559:.49);
    B('alloy',x,y,2.985,.481,1.614,.251,.04);
    B(bank,x,y,3.187,.505,1.673,.215,.056);
    B('steel',x,y,3.3,.082,1.418,.018,.009);
    if(!low)for(let k=0;k<6;k++){
      const v=y-.68+.272*k;
      for(const q of sides)bolt('bright',[x+q*.196,v,3.298],.026);
      tube('rust',[[s*.713,v,2.962],[s*.842,v,2.962],[s*.944,v,2.85],[s*.944,v,2.706]],.057,9);
    }
    cyl('steel',[s*.944,y,2.691],.096,1.629,'y',n);
    cyl('rubber',[s*1.169,y,2.539],.174,1.58,'y',n);
    for(const v of [3.272,4.489]){
      cyl('alloy',[s*1.169,v,2.539],.179,.092,'y',n);
      B('steel',s*1.169,v,2.314,.25,.108,.174,.017);
    }
    tube('rubber',[[s*.73,3.19,3.023],[s*1.112,3.154,3.023],[s*1.51,3.454,2.866],[s*1.51,4.659,2.866],[s*1.32,4.908,2.866]],.063,low?6:12);
  }
  if(swap){
    cyl('alloy',[0,y,3.13],.227,1.629,'y',n);
    for(const v of [3.372,4.39]){
      cyl('ink',[0,v,3.13],.239,.091,'y',n);
      cyl('bright',[0,v,3.13],.243,.046,'y',n);
    }
    for(const s of sides)tube('steel',[[0,4.66,3.12],[s*.194,4.913,3.12],[s*.731,4.913,3.12],[s*.91,4.703,3.12],[s*.91,4.43,2.75]],.092);
  }else{
    B('ink',0,y,3.049,.411,1.596,.423,.042);
    for(let i=0;i<5;i++)B('alloy',0,3.262+i*.305,3.267,.368,.131,.044,.014);
  }
  // Twin fan shrouds on the replaceable pack. The factory unit has one.
  for(const u of swap?[-1,1]:[0]){
    const x=u*.443,r=swap?.311:.396;
    cyl('grille',[x,2.899,2.794],r,.163,'y',n);
    if(low)continue;
    torus('alloy',[x,2.811,2.794],r,.025,'y',n,6);
    cyl('steel',[x,2.775,2.794],r*.28,.122,'y',n);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      plate('alloy',[[.241,0],[.88,.113],[.92,.449],[.22,.313]].map(([k,b])=>
        [x+r*k*Math.cos(a+b),2.79,2.794+r*k*Math.sin(a+b)]),[0,.021,0]);
    }
  }
}

function cutBody(g,low){
  const {box,cyl,tube,rod,torus,bolt,plate}=g,sides=[-1,1];
  const B=(m,x,y,z,a,b,c,r=0)=>box(m,[x,y,z],[a,b,c],low?0:r);
  const C=(m,x,y,z,r,d,axis='z')=>cyl(m,[x,y,z],r,d,axis,low?9:20);
  const live=g.access==='all',cabin=live||g.access==='cab',port=live||g.access==='rear';
  if(!g.access){
  B('steel',0,.01,1.666,2.04,9.98,.61,.104);
  B('gasket',0,.012,1.981,4.07,10.43,.081,.028);
  B('tread',0,.012,2.072,3.874,10.382,.102,.018);
  B('steel',0,-5.234,2.433,3.871,.243,.785,.056);
  B('paint',0,-5.341,2.669,3.874,.065,.285,.025);
  B('grille',0,-5.385,2.376,1.912,.067,.536,.024);
  B('ink',0,-5.308,1.923,4.188,.31,.198,.038);
  B('ivory',0,5.156,2.48,3.874,.145,.71,.021);
  B('steel',0,5.226,2.15,3.998,.149,.153,.02);
  }
  if(!g.access||cabin){
  B('ink',0,-4.918,2.77,3.555,.392,.236,.059);
  B('trim',0,-4.729,2.852,1.065,.118,.414,.038);
  B('screen',0,-4.661,2.877,.588,.022,.301,.009);
  }
  if(!low&&!g.access)for(let k=0;k<6;k++)B('alloy',0,-5.423,2.189+.074*k,1.846,.025,.023);
  for(const s of sides){
    const rail=s*1.899,x=s*.975;
    if(!g.access){
    B('steel',s*1.662,.005,1.962,1.046,10.505,.104,.026);
    B('ink',rail,.007,2.404,.151,10.252,.74,.032);
    B('paint',rail,.007,2.775,.179,10.293,.085,.018);
    B('ivory',s*1.802,.007,2.456,.053,10.233,.654,.013);
    B('steel',s*1.728,.007,2.201,.098,10.212,.113);
    B('paint',s*1.152,-2.015,2.625,1.242,.142,1.004,.037);
    B('ivory',s*1.152,-1.935,2.625,1.161,.036,.939,.014);
    B('steel',s*1.152,2.541,2.567,1.212,.119,.887,.021);
    B('alloy',s*1.152,2.541,3.018,1.214,.127,.046,.017);
    for(const z of [2.236,2.424])B('red',s*1.591,5.25,z,.344,.056,.084,.013);
    B('gasket',s*1.477,-5.386,2.597,.572,.085,.269,.032);
    for(const q of sides)C(q>0?'lamp':'amber',s*1.477+.136*q,-5.442,2.597,.102,.049,'y');
    }
    if(g.access&&!cabin)continue;
    // Seat bases, separate cushions, head restraints and the belt buckles.
    B('steel',x,-3.488,2.317,.587,.706,.383,.059);
    B('gasket',x,-3.499,2.531,.827,.856,.133,.037);
    B('seat',x,-3.531,2.675,.673,.767,.187,.063);
    box('seat',[x,-3.082,3.018],[.679,.185,.924],low?0:.066,[-.134,0,0]);
    for(const q of sides){
      B('trim',x+q*.369,-3.499,2.68,.125,.79,.217,.048);
      B('rubber',x+q*.356,-3.062,3.03,.099,.206,.842,.031);
      C('bright',x+q*.125,-3.008,3.515,.019,.162);
    }
    B('seat',x,-3.008,3.707,.497,.24,.307,.077);
    B('danger',x-s*.428,-3.401,2.652,.071,.104,.115,.013);
    if(!low)for(let i=0;i<5;i++)B('trim',x,-3.799+i*.127,2.772,.497,.029,.012,.005);
    if(cabin)continue;
    for(let i=0;i<9;i++){
      const y=-1.569+.794*i;
      B('steel',s*1.994,y,2.435,.056,.745,.52,.026);
      B(i%3?'trim':'grille',s*2.027,y,2.435,.019,.648,.402,.008);
      if(!low){
        if(i%3)B('alloy',s*2.055,y,2.509,.043,.194,.053,.009);
        else for(let j=0;j<5;j++)B('steel',s*2.044,y,2.299+.069*j,.025,.589,.021);
        for(const q of sides)bolt('alloy',[s*2.031,y+.318*q,2.654],.019,'x');
      }
    }
    for(let j=0;j<3;j++){
      B('steel',s*1.992,-4.61+j*.977,2.449,.061,.932,.558,.034);
      B('paint',s*2.035,-4.61+j*.977,2.463,.044,.841,.436,.027);
      B('ink',s*2.061,-4.61+j*.977,2.514,.038,.228,.061,.011);
    }
    B('steel',s*.69,3.867,2.212,.156,2.411,.179,.03);
    B('stripe',s*.507,.081,2.134,.034,4.569,.019);
  }
  if(live||g.access==='engine'){
    g.stock('power',()=>powerUnit(g,false,low));
    for(const s of sides){
      B('steel',s*.69,3.882,2.212,.156,2.411,.179,.03);
      for(const y of [3.257,4.51]){
        B('trim',s*.69,y,2.317,.225,.327,.105,.021);
        B('alloy',s*.93,y,2.55,.309,.136,.284,.029);
      }
      tube('steel',[[s*1.17,4.63,2.539],[s*1.17,4.827,2.539],[s*1.48,4.827,2.69],[s*1.48,4.827,3.41],[s*1.762,4.827,3.41]],.074,12);
      tube('rubber',[[s*.49,4.698,3.114],[s*.49,4.858,3.114],[s*.79,4.96,2.914],[s*1.342,4.96,2.914],[s*1.342,4.88,2.868]],.044,10);
      B('ink',s*1.578,4.327,3.41,.349,.908,.493,.033);
      for(let k=0;k<8;k++)B('grille',s*1.578,4.788,3.223+.05*k,.285,.027,.02);
      B('alloy',s*.73,5.079,2.212,.199,.092,.203,.01);
    }
    for(const y of [3.27,4.51])B('steel',0,y,2.238,2.446,.166,.11,.015);
    if(!live)return;
  }
  if(!port||live){
  // Instruments and a separate pitched steering column.
  rod('steel',[-.975,-4.812,2.675],[-.975,-4.314,3.033],.066);
  const hub=[-.975,-4.314,3.033];
  if(!low){
    const point=a=>[hub[0]+.291*Math.cos(a),hub[1]-.196*Math.sin(a),hub[2]+.215*Math.sin(a)];
    tube('rubber',Array.from({length:29},(_,i)=>point(Math.PI*i/14)),.022,8);
    for(const a of [0,Math.PI,4.712])rod('steel',hub,point(a),.024);
    B('gasket',-.975,-4.313,3.034,.159,.14,.133,.026);
    for(let j=0;j<4;j++)C('light',-1.312+j*.211,-4.711,2.793,.073,.043,'y');
    for(let j=0;j<8;j++)B(j%3?'steel':'red',.671+j*.117,-4.861,2.898,.061,.124,.023,.009);
    for(let j=0;j<17;j++)B('ink',0,-1.888+.253*j,2.129,.916,.015,.009);
  }
  B('steel',0,-3.527,2.357,.611,1.732,.466,.044);
  B('rubber',0,-3.856,2.597,.466,.624,.047,.021);
  rod('ink',[0,-3.891,2.611],[0,-3.848,2.846],.031);
  B('alloy',0,-3.848,2.878,.102,.128,.081,.034);
  if(cabin&&!live)return;
  }
  // Insulated service space, electronics bay and bunk across the aisle.
  B('ink',1.294,-1.248,2.858,.913,1.2,1.472,.049);
  B('grille',1.294,-1.248,3.603,.725,.947,.036,.017);
  for(let i=0;i<6;i++){
    B('steel',.802,-1.248,2.281+i*.211,.086,1.123,.178,.018);
    if(!low){
      B('grille',.749,-1.314,2.281+i*.211,.031,.825,.118);
      B(i===1?'amber':'screen',.743,-.804,2.281+i*.211,.044,.059,.038);
      for(let j=0;j<12;j++)B('alloy',.731,-1.674+.062*j,2.281+i*.211,.013,.013,.088);
    }
  }
  B('trim',1.438,1.033,2.472,.586,2.826,.689,.048);
  B('ivory',1.246,1.033,2.853,.997,2.888,.084,.02);
  B('ink',1.532,.469,3.219,.088,1.102,.607,.029);
  B('screen',1.481,.469,3.231,.024,.986,.478);
  B('gasket',1.036,.469,2.922,.335,.878,.051,.016);
  if(!low)for(let j=0;j<5;j++)B('alloy',.918+.059*j,.469,2.952,.032,.781,.009);
  B('olive',1.266,1.874,3.039,.723,.791,.286,.043);
  for(const v of [1.672,2.076])B('ink',1.266,v,3.196,.721,.052,.039,.008);
  if(port){
    if(!live)for(let k=0;k<9;k++)B('trim',0,-1.62+k*.469,2.129,.89,.029,.012);
    for(const y of [-1.515,-.32,.904,2.164]){
      B('steel',0,y,3.995,3.672,.093,.052,.011);
      B('light',-.53,y,3.951,1.692,.062,.025,.006);
    }
    return;
  }
  // The port berth and its stowage lift out as one unit. Leave the aisle clear.
  g.stock('cargo',()=>{
    for(const v of [-1.248,1.34]){
      B('trim',-1.281,v,2.393,.941,1.048,.528,.038);
      B('seat',-1.281,v,2.714,1.029,1.13,.124,.044);
    }
    B('steel',-1.281,.042,2.756,1.126,4.044,.112,.032);
    B('olive',-1.281,.042,2.909,1.049,3.962,.228,.079);
    B('ivory',-1.281,-1.508,3.112,.841,.627,.207,.079);
    B('seat',-1.281,1.361,3.122,1.076,1.284,.214,.06);
    for(let j=0;j<4;j++)B('trim',-1.281,1.629+.081*j,3.231,.993,.028,.016);
    if(!low)for(const y of [-.361,.559]){
      C('danger',-1.282,y,2.398,.195,.825,'x');
      for(const q of sides)C('ink',-1.282+q*.271,y,2.398,.201,.081,'x');
    }
  });
  g.stock('power',()=>powerUnit(g,false,low));
}

function coolingPack(g){
  const {box,bolt,tube,cyl}=g;
  for(const s of [-1,1]){
    const y=4.649;
    box('steel',[s*2.148,y,3.494],[.103,.781,1.033],.023);
    box('ivory',[s*2.275,y,3.494],[.184,.772,1.007],.041);
    box('grille',[s*2.371,y,3.494],[.031,.659,.892],.013);
    for(let j=0;j<10;j++)box('alloy',[s*2.415,y,3.127+.082*j],[.085,.633,.032],.006,[0,s*.381,0]);
    for(const q of [-1,1]){
      tube('steel',[[s*2.199,y+.338*q,3.023],[s*2.413,y+.338*q,3.023],[s*2.494,y+.338*q,3.123],[s*2.494,y+.338*q,3.859],[s*2.421,y+.338*q,3.952],[s*2.199,y+.338*q,3.952]],.025);
      for(const z of [3.094,3.895])bolt('bright',[s*2.378,y+.348*q,z],.021,'x');
    }
    cyl('steel',[s*2.255,y,2.965],.076,.248,'x',18);
  }
}

globalThis.PPKGeometry.builders.mt07=(g,run,id,key,cut,low)=>{
    if(g.access&&key!=='power')cut=false;
    if(cut&&!key){
      run('body',g=>cutBody(g,low));run('tracks',g=>buildTracks(g,false,low));return;
    }
    if(cut&&['supplies','thermal','rack','expedition','survey','service'].includes(key))return;
    if(key==='power'){
      if(g.access==='all')coolingPack(g);
      return cut?powerUnit(g,true,low):coolingPack(g);
    }
    if(!key&&low)return buildDrivingMesh(g);
    if(!key){run('body',buildBody);run('cab',buildCab);run('tracks',buildTracks);return;}
    const kits={expedition:buildExpedition,survey:buildSurvey,service:buildService};
    if(Object.hasOwn(kits,key))run(key,kits[key]);
    else mtPart(g,key,low);
  };
})();

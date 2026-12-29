/* EVO-5 | white service hall. World units in metres; the four free bays face in. */
(function(){
'use strict';
// One program for all finishes. Keep the two existing patina samples in
// part space so deposits stay attached to moving doors and their fittings.
const paintWear={paint:1,ivory:1,stripe:1,danger:1,ink:.84,trim:.59,
  steel:.47,alloy:.51,bright:.36,tread:.65};
const roadWear=new Set([...Object.keys(paintWear),'rubber','rust','grille','gasket','light']);
window.PPKSurface=function(shader,name){
  shader.uniforms.finishWear={value:[paintWear[name]||0,roadWear.has(name)?1:0,name==='rubber'?1:0]};
  shader.fragmentShader='uniform vec3 finishWear;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 coords=vec2(vMetal.x+vMetal.y*.846,vMetal.z+vMetal.y*.345-vMetal.x*.408);
      vec3 dust=texture2D(patina,coords*.44).rgb;
      vec3 speck=texture2D(patina,coords*1.281).bgr;
      float grime=wear*clamp(.39*dust.x+.27*dust.y+.19*speck.y-.288,0.,.5);
      diffuseColor.rgb*=1.-grime*vec3(.76,.97,1.15);
      // Interpolated unit normals shorten on bevels, never on a flat sheet.
      float lip=finishWear.x*smoothstep(.032,.39,1.-dot(vPanel,vPanel));
      float pits=smoothstep(.537,.772,.44*speck.r+.36*dust.b+.2*dust.g);
      float chip=lip*(.047+.93*pits);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.041,.033),chip);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.392,.401),chip*chip);
      // A ragged tide line of dried salt above the road film. Workshop
      // interiors, seats, lamps and packages do not get a tide line.
      float splash=.49*dust.x+.33*speck.b+.18*dust.g;
      float heightOnBody=vMetal.z*climate.z;
      float roadRubber=finishWear.z*(1.-smoothstep(1.35,1.56,heightOnBody));
      float edge=mix(heightOnBody-1.,-.43,roadRubber)+(splash-.5)*1.71+(speck.r-.5)*.53;
      float low=finishWear.y*wear*(1.-smoothstep(-.95,.34,edge));
      float mud=low*(.061+.73*smoothstep(.303,.769,.58*speck.r+.42*dust.x));
      float brine=finishWear.y*wear*(1.-smoothstep(.017,.168,abs(edge+.155)));
      float salt=(.46*brine+.21*low)*smoothstep(.47,.79,.68*dust.b+.32*speck.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.087,.066,.049),mud);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.414,.38),salt);
    `)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float abrasion=clamp(mud*.54+salt*.82,0.,1.);
      roughnessFactor=clamp(roughnessFactor+(dust.y-.46)*.164*wear+abrasion*.55-chip*.145,.085,1.);
    `)
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.77,chip)*(1.-abrasion);
    `);
};
window.PPKHangar=function(T,scene,tex){
  const PI=Math.PI,group=new T.Group();
  scene.add(group);
  group.name='Сервисный ангар';
  const spots=[[-21,-13,PI/2],[-8,-22,0],[8,-22,0],[21,-13,-PI/2]];
  const hemi=new T.HemisphereLight(0xe4efff,0xb0a899,1.05);
  const key=new T.DirectionalLight(0xfff8ec,2.38), rim=new T.DirectionalLight(0xd5edff,2.04);
  key.position.set(6,14,7);
  rim.position.set(-6,7,-10);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:36});
  key.shadow.camera.updateProjectionMatrix();
  const mapSize=innerWidth<740?1024:2048;
  key.shadow.mapSize.set(mapSize,mapSize);
  key.shadow.normalBias=.018;key.shadow.bias=-.00015;
  group.add(key,rim,hemi);
  const beams={value:new T.Vector2(1,1)},headlights={value:1},lightScale={value:1};
  let seed=31852;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  if(!tex){
    const data=Uint8Array.from({length:256*256*4},()=>rand()*255);
    tex=new T.DataTexture(data,256,256);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
  }
  const canvas=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d')};
  const floor=canvas(2048,2048);
  floor.scale(2048/54,2048/56);floor.translate(27,28);
  const rect=(x,z,w,d,c)=>{floor.fillStyle=c;floor.fillRect(x-w/2,z-d/2,w,d)};
  const turn=(x,z,r,fn)=>{floor.save();floor.translate(x,z);floor.rotate(r);fn();floor.restore()};
  function shade(x,z,w,d,strength=.65){
    turn(x,z,0,()=>{
      floor.scale(w,d);
      const grad=floor.createRadialGradient(0,0,.18,0,0,1);
      grad.addColorStop(0,'rgba(9,15,20,'+strength+')');grad.addColorStop(.64,'rgba(20,25,30,'+(strength*.42)+')');
      grad.addColorStop(1,'rgba(19,22,25,0)');
      rect(0,0,2,2,grad);
    });
  }
  const paint='#e6ac3b',cream='#e6e9e3',dark='#343e45';
  for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
    const x=i*6,z=j*6,y=135+Math.floor(rand()*12);
    rect(x,z,6.1,6.1,'rgb('+y+','+(y+4)+','+(y+6)+')');
    rect(x-3,z,.054,6,'#626565');rect(x,z-3,6,.054,'#66696a');
    rect(x-2.95,z,.028,6,'#acb8b8');rect(x,z-2.95,6,.028,'#b7bdbf');
  }
  for(const [x,z,r] of spots)turn(x,z,-r,()=>{
    for(const s of [-1,1]){
      rect(3.47*s,.1,.115,11.8,cream);
      rect(3.29*s,.1,.045,11.8,cream);
      rect(3*s,5.97,1,.095,cream);
    }
    shade(0,.1,3.8,7.3);
  });
  for(const s of [-1,1]){
    for(let i=-27;i<28;i+=3)rect(5.3*s,i,.106,1.65,cream);
    rect(4.95*s,0,.08,56,paint);
    rect(3.73*s,0,.256,13.2,dark);
    for(let j=0;j<110;j++)rect(3.73*s,j*.12-6.57,.22,.059,'#747f83');
    for(let j=0;j<7;j++)rect(3.73*s,j*2.2-6.6,.256,.068,'#22282b');
    for(const a of [-1,1]){
      rect(2.94*s,5.4*a,.124,1.4,paint);
      rect(2.48*s,6.05*a,1.02,.105,paint);
      rect(4.32*s,5.35*a,.78,2.5,dark);
      for(let j=0;j<8;j++)turn(4.32*s,(4.29+j*.30)*a,0,()=>{
        floor.transform(1,.52*s*a,0,1,0,0);rect(0,0,.78,.146,paint)
      });
    }
    for(let j=-4;j<=4;j++)rect(2.94*s,j,.115,.56,'#e4be6c');
    for(let i=0;i<38;i++){
      const p=1.38*s+(rand()-.5)*.64;
      rect(p,rand()*12-6,.022+rand()*.07,rand()*12+1,'rgba(30,27,22,.036)');
    }
    for(let i=0;i<20;i++){
      shade(s*27,i*3-28,4.2,3.2,.53);
      shade(i*3-27,s*28,3.2,4.2,.53);
    }
  }
  // Satiny concrete. The strip reflections sample a low-cost virtual ceiling.
  const floorMap=new T.CanvasTexture(floor.canvas);
  floorMap.anisotropy=4;floorMap.colorSpace=T.SRGBColorSpace;
  const finish='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const concrete=new T.ShaderMaterial({
    uniforms:{grit:{value:tex},slab:{value:floorMap},headlights,lightScale,beams},
    vertexShader:`
      varying vec3 p;varying vec2 u;
      void main(){u=uv;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,
    fragmentShader:`
      varying vec3 p; varying vec2 u;
      uniform sampler2D grit,slab;
      uniform float headlights, lightScale; uniform vec2 beams;
      void main(){
        vec2 st=p.xz;
        vec3 g=texture2D(grit,st*.079).rgb;
        vec3 n=texture2D(grit,st*.537).rgb;
        vec3 a=texture2D(slab,u).rgb;
        float wear=smoothstep(.52,.92,n.z*.85+g.r*.4);
        a=mix(a,vec3(.29,.30,.31),.44*wear);
        a*=max(.39,.98+.74*(g.r-.5)+.47*(n.r-.5)+.36*(n.b-.5));
        vec3 v=normalize(p-cameraPosition);
        vec3 r=reflect(v,normalize(vec3(.038*(n.r-.5),1.,.024*(n.b-.5))));
        vec2 q=st+r.xz*14.8/max(.035,r.y);
        vec2 d=abs(mod(q+vec2(4.,3.),vec2(8.,6.))-vec2(4.,3.));
        float light=exp(-d.x*d.x*.31-d.y*d.y*.91)*smoothstep(.14,.46,r.y);
        float sideLight=exp(-pow(abs(max(abs(q.x),abs(q.y))-35.)*.109,2.))*smoothstep(.05,.4,r.y);
        float edge=pow(1.-clamp(-v.y,0.,1.),3.);
        vec3 lit=a*mix(.92,.44,smoothstep(5.,26.,length(st)));
        lit+=vec3(.8,.92,1.)*(.013+.13*edge+(.15+.3*edge)*light*(.21+g.b)+.15*sideLight)*(.2+.8*smoothstep(.06,.25,a.g));
        float l=abs(st.x)-1.4*lightScale;
        float z=st.y-(4.8*lightScale+1.6);
        lit+=vec3(1.,.92,.75)*headlights*mix(beams.y,beams.x,smoothstep(-.26,.26,st.x))*.23*exp(-.37*z*z-1.11*l*l)*smoothstep(-2.,-.3,z);
        gl_FragColor=vec4(lit,1.);`+finish
  });
  const base=new T.Mesh(new T.PlaneGeometry(54,56),concrete);
  base.rotation.x=-PI*.5;group.add(base);
  const receiver=new T.Mesh(new T.PlaneGeometry(23,23),new T.ShadowMaterial({opacity:.32,depthWrite:false}));
  receiver.rotation.x=-PI*.5;receiver.position.y=.005;receiver.receiveShadow=true;group.add(receiver);
  // Spatial batches per primitive; world-space grunge, light falloff and shading are static.
  const boxes=new Map(),rods=new Map(),bulbs=new Map(),halos=new Map(),swatches=new Map();
  const vec=(...a)=>new T.Vector3(...a),Y=vec(0,1,0);
  const matrix=new T.Matrix4(),point=vec(),scale=vec();
  let frame=new T.Matrix4();
  function at(x,z,r,fn){
    const saved=frame;
    frame=saved.clone().multiply(new T.Matrix4().makeRotationY(r).setPosition(x,0,z));
    fn();frame=saved;
  }
  function part(bin,x,y,z,w,h,d,c,rot){
    if(rot)matrix.compose(point.set(x,y,z),rot,scale.set(w,h,d));
    else matrix.makeScale(w,h,d).setPosition(x,y,z);
    const m=matrix.premultiply(frame).elements;
    // Bin as we build. Tall columns stay on their own wall; long beams
    // crossing multiple bays get a separate conservative bounding volume.
    const wide=w>10||d>10,size=bin===rods?15:10;
    const key=bin===bulbs||bin===halos||wide?0:
      256+Math.floor(m[12]/size)+16*Math.floor(m[14]/size)+(m[13]>7?512:0);
    let b=bin.get(key);
    if(!b){b={transforms:[],colors:[],bounds:new T.Box3()};bin.set(key,b);}
    matrix.toArray(b.transforms,b.transforms.length);
    if(bin!==halos){
      if(!swatches.has(c))swatches.set(c,new T.Color(c));
      swatches.get(c).toArray(b.colors,b.colors.length);
    }
    // Exact world bounds of the transformed unit box. Cylinder radii are
    // one and their length is one, so expand both radial axes accordingly.
    const half=bin===rods?1:.5;
    const dx=half*(Math.abs(m[0])+Math.abs(m[8]))+.5*Math.abs(m[4]);
    const dy=half*(Math.abs(m[1])+Math.abs(m[9]))+.5*Math.abs(m[5]);
    const dz=half*(Math.abs(m[2])+Math.abs(m[10]))+.5*Math.abs(m[6]);
    b.bounds.expandByPoint(point.set(m[12]-dx,m[13]-dy,m[14]-dz));
    b.bounds.expandByPoint(point.set(m[12]+dx,m[13]+dy,m[14]+dz));
  }
  const box=(...a)=>part(boxes,...a);
  const tube=(x,y,z,r,h,c)=>part(rods,x,y,z,r,h,r,c);
  function beam(bin,x,y,z,X,U,Z,r,c){
    const dir=vec(X-x,U-y,Z-z);
    part(bin,(x+X)/2,(y+U)/2,(z+Z)/2,r,dir.length(),r,c,new T.Quaternion().setFromUnitVectors(Y,dir.normalize()));
  }
  const pipe=(...a)=>beam(rods,...a);
  function ao(x,z,w,d,opacity=.87){
    const p=vec(x,0,z).applyMatrix4(frame),m=frame.elements;
    const a=Math.abs(m[0]),b=Math.abs(m[2]);
    shade(p.x,p.z,w*a+d*b,d*a+w*b,opacity);
  }
  const white=0xe7eeed,steel=0x657480,slate=0x314251,ink=0x232e36,black=0x13181c,
    amber=0xffac20,rust=0xb43920,silver=0xabb7bb,creamBox=0xe6bf8c;
  function lamp(x,y,z,len,hanging){
    box(x,y+.135,z,len+.19,.18,.39,slate);
    box(x,y+.014,z,len+.08,.087,.465,white);
    part(bulbs,x,y-.048,z,len,.095,.35,0xf2ffff);
    part(halos,x,y-.05,z,len*1.76,1.55,1,white);
    if(hanging)for(const s of [-1,1]){
      const X=x+s*len*.413;
      pipe(X,y+.19,z,X,15.3,z,.018,slate);
      box(X,15.33,z,.117,.13,.15,slate);
    }
  }
  function post(x,z){
    tube(x,.06,z,.208,.12,ink);
    tube(x,.76,z,.121,1.48,amber);
    for(let t=0;t<3;t++)tube(x,.73+t*.28,z,.124,.135,ink);
    tube(x,1.51,z,.13,.057,black);
    ao(x,z,.58,.56);
  }
  function door(){
    box(0,4.12,.14,9.54,8.24,.32,slate);
    for(let j=0;j<32;j++){
      box(0,.124+j*.25,.337,9,.236,.13,0xc9d2d3);
      box(0,.218+j*.25,.42,9,.022,.025,0xe9eeec);
    }
    box(0,.07,.45,9,.14,.12,black);
    box(0,8.32,.44,9.98,.67,.67,0x718493);
    box(0,8.56,.795,9.98,.068,.07,silver);
    for(const s of [-1,1]){
      box(s*4.64,4,.398,.32,8,.514,ink);
      box(s*4.66,4,.683,.185,8,.081,steel);
      for(let j=0;j<7;j++)box(s*4.66,.25+j*.35,.742,.182,.195,.054,amber);
      for(let j=0;j<3;j++){
        const x=s*(.733+1.45*j);
        box(x,2.392,.44,1.23,.59,.071,ink);
        box(x,2.392,.487,1.146,.5,.04,steel);
        part(bulbs,x,2.43,.523,1.1,.374,.047,0x647988);
      }
      box(5.225*s,3.951,.39,.453,.922,.384,ink);
      box(5.225*s,3.741,.617,.319,.344,.094,0x49705c);
      part(bulbs,5.225*s,4.168,.617,.319,.338,.094,0xe7390c);
      box(5.225*s,1.613,.38,.427,.617,.427,amber);
      box(5.225*s,1.613,.608,.349,.525,.047,ink);
      box(5.225*s,1.713,.646,.126,.126,.047,rust);
      box(5.225*s,1.537,.646,.126,.126,.047,0x33b96b);
      post(s*4.88,1.52);post(s*4.88,2.97);
      lamp(s*2.31,7.46,.95,3.58);
    }
  }
  function stencil(x,y,z,no){
    const c=canvas(256,256);
    c.textAlign='center'; c.fillStyle='#414f58';
    c.font='900 193px sans-serif';c.fillText(('0'+no).slice(-2),128,188);
    c.fillStyle='#c37e1a'; c.fillRect(21,202,214,11);
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(2.4,2.4),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    mesh.position.set(x,y,z);mesh.applyMatrix4(frame);group.add(mesh);
  }
  function wall(w,no,hasDoor){
    box(0,8.89,-.206,w,17.78,.41,white);
    for(let j=-w/2;j<w/2;j+=.335)box(j,8.4,.027,.063,13.8,.062,0xcbd6d9);
    box(0,1,.047,w,2,.19,steel);
    box(0,.196,.16,w,.392,.11,slate);
    box(0,2.08,.121,w,.23,.112,amber);
    box(0,2.264,.122,w,.077,.113,slate);
    for(let j=0;j<=8;j++){
      const x=(j/8-.5)*w;
      if(hasDoor&&j===4){
        box(x,12.79,.23,.18,8.35,.61,steel);
        box(x,12.79,.575,.469,8.35,.079,silver);
      }else{
        box(x,8.4,.23,.156,16.8,.62,steel);
        box(x,8.4,.575,.469,16.8,.079,0xadbcc3);
        box(x,1.23,.43,.556,2.46,.616,slate);
        box(x,1.87,.765,.56,.59,.064,amber);
        for(let k=0;k<4;k++)box(x+(k-1.5)*.12,.26,.767,.045,.095,.042,black);
      }
      if(j===8)break;
      const mid=x+w/16;
      box(mid,10.64,.144,w/8-.39,3.01,.36,slate);
      for(let a=0;a<6;a++){
        const X=mid+(a-2.5)*(w/8-.53)/6;
        for(let b=0;b<2;b++)part(bulbs,X,9.925+b*1.435,.357,(w/8-.53)/6-.053,1.37,.078,b?0xcad9e2:0x859eae);
      }
      box(mid,9.104,.34,w/8-.36,.133,.62,white);
      if(hasDoor&&(j===3||j===4))continue;
      lamp(mid,6.14,1.02,3.59);
      if(j===2||j===5)stencil(mid,4.04,.126,no+(j===2?0:1));
      for(const s of [-1,1])box(mid+s*1.64,6.32,.619,.11,.105,1.09,slate);
      if(j%2===0){
        pipe(x+.68,0,.29,x+.68,6.83,.29,.066,slate);
        box(x+.68,1.392,.442,.608,.839,.385,silver);
        box(x+.68,1.39,.646,.516,.74,.042,white);
        box(x+.52,1.383,.687,.047,.176,.052,ink);
      }
    }
    if(hasDoor)door();
    for(let i=-3;i<=3;i++){
      const X=i*w/8;
      box(X,7.946,.834,.162,.13,1.116,slate);
      box(X,8.48,1.42,.176,1.182,.135,slate);
    }
    // Inspection gantry and lower catwalk rim.
    if(!hasDoor){
      box(0,7.23,1.123,w-4,.16,2.146,slate);
      box(0,7.289,2.195,w-4,.293,.156,0xaab6b8);
      for(let j=0;j<24;j++){
        const x=(j-11.5)*(w-4)/24;
        box(x,7.886,2.135,.069,1.167,.073,amber);
        beam(boxes,x,6.67,.27,x,7.13,2.077,.089,slate);
      }
      for(const y of [7.871,8.443])pipe(-w/2+2,y,2.135,w/2-2,y,2.135,.032,amber);
      for(const s of [-1,1]){
        const x=18.45*s;
        for(const t of [-1,1])tube(x+.377*t,4.233,2.357,.049,8.45,amber);
        for(let i=0;i<24;i++)pipe(x-.376,.148+i*.303,2.354,x+.376,.148+i*.303,2.354,.029,steel);
      }
    }
    for(let j=0;j<3;j++){
      pipe(-w/2+.72,8.18+j*.319,1.128,w/2-.72,8.18+j*.319,1.128,j===0 ? .146 : .085,j===0?rust:steel);
      for(let k=0;k<14;k++)pipe((k-7)*3.56,8.18+j*.319,1.128,(k-7)*3.56+.109,8.18+j*.319,1.128,j===0 ? .18 : .11,slate);
    }
    box(0,15.31,6.93,36,.117,.183,steel);
    for(let j=-2;j<=2;j++){
      lamp(j*7.5,7.23,6.93,4.35,true);
    }
  }
  at(0,-28,0,()=>wall(54,1,true));
  at(27,0,-PI/2,()=>wall(56,3,false));
  at(0,28,PI,()=>wall(54,5,true));
  at(-27,0,PI/2,()=>wall(56,7,false));
  box(0,17.59,0,54,.36,56,white);
  for(let j=-4;j<=4;j++){
    const z=j*6;
    for(const s of [15.32,17.25])box(0,s,z,53.79,.215,.249,steel);
    for(let a=-13;a<13;a++)beam(boxes,a*2,15.38,z,(a+1)*2,17.21,z,.137,steel);
    for(let a=-3;a<=3;a++)lamp(8*a,14.95,z,4.23);
  }
  for(let a=-6;a<=6;a++){
    box(a*4,17.27,0,.179,.175,56,slate);
    if(a%3===0)pipe(a*4,16.53,-28,a*4,16.53,28,.32,silver);
  }
  // Labelled stock, pallets and reusable slatted crates. Keep player bay clear.
  function carton(x,y,z,w,h,d){
    const c=[0xbd8756,0xc99462,0xd4a26c,0xcca175,0xb48461,0xaf855e][Math.floor(rand()*6)];
    box(x,y+h/2,z,w,h,d,c);
    box(x,y+h/2,z,w*.14,h+.008,d+.011,creamBox);
    box(x,y+h+.006,z,.013,.009,d,0x7d5f40);
    box(x+w*.29,y+h*.63,z+d*.5+.011,.16,.135,.015,0xf6f1db);
    for(let i=0;i<3;i++)box(x+w*.29,y+h*.64+i*.024,z+d*.5+.021,.119,.012,.008,slate);
    for(const s of [-1,1])box(x-w*.27+s*.029,y+h*.34,z+d*.5+.006,.021,.076,.013,ink);
    box(x-w*.27,y+h*.23,z+d*.5+.006,.117,.017,.013,ink);
  }
  function pallet(y,style){
    for(let i=-1;i<=1;i++)box(.63*i,y+.078,0,.142,.156,1.256,0x8e6346);
    for(let i=-3;i<=3;i++)box(0,y+.171,i*.181,1.45,.065,.16,0xba8e64);
    if(style===0)return;
    const h=y+.2;
    if(style===1){
      box(0,h+.576,0,1.366,1.145,1.157,0x997555);
      for(const s of [-1,1]){
        for(let i=0;i<6;i++)box(0,h+.104+i*.19,s*.587,1.321,.178,.035,i%2?0xa57d5a:0xb78a5b);
        for(const t of [-1,1]){
          box(.61*t,h+.583,.627*s,.125,1.174,.083,0xc39c6f);
          box(.698*t,h+.583,.524*s,.067,1.174,.111,0xb89062);
          box(0,h+.578+t*.515,.625*s,1.11,.127,.067,0xc39c6f);
        }
        beam(boxes,-.485,h+.161,.638*s,.485,h+1,.638*s,.101,0xcca071);
        box(.45*s,h+1.172,0,.049,.036,1.27,slate);
      }
    }else if(style===2){
      for(let j=0;j<2;j++)for(let a=-1;a<=1;a+=2)for(let b=-1;b<=1;b+=2)carton(a*.344,h+j*.537+.008,b*.306,.669,.52,.591);
    }else{
      for(let j=0;j<2;j++){
        const Y=h+.29+.586*j;
        box(0,Y,0,1.356,.548,1.17,0x4c616a);
        for(const s of [-1,1]){
          for(let a=-2;a<=2;a++)box(.273*a,Y,.597*s,.072,.46,.075,0x30414d);
          box(0,Y+.225,.597*s,1.381,.095,.082,slate);
          box(.42,Y+.225,.647*s,.094,.093,.027,amber);
        }
      }
    }
  }
  function stack(x,z,r,style,height){
    at(x,z,r,()=>{
      ao(0,0,1.72,1.37);
      for(let i=0;i<height;i++)pallet(i*(style?1.391:.205),style);
    });
  }
  function rack(x,z,r,rows){
    at(x,z,r,()=>{
      const W=rows*3.47;
      for(let j=0;j<=rows;j++){
        const x=j*3.47-W*.5;
        for(const s of [-1,1])box(x,2.638,s*.742,.132,5.276,.14,0x25445c);
        box(x,.49,.787,.198,.98,.168,amber);
        for(let i=0;i<5;i++){
          const h=.12+i*1.024;
          beam(boxes,x,h,.73,x,h+1,-.73,.062,steel);
          box(x,h,0,.078,.11,1.44,slate);
        }
      }
      for(let i=0;i<3;i++){
        const y=i*1.67+.1;
        box(0,y,0,W,.132,1.46,slate);
        for(const s of [-1,1])box(0,y,s*.784,W,.151,.117,0xe68c24);
        for(let j=0;j<rows*2;j++){
          const x=(j+.5-rows)*1.735;
          at(x,0,0,()=>{
            if(i===0)ao(0,0,2.7,1.84,.93);
            if(rand()<.9)pallet(y+.065,rand()<.52?1:rand()<.7?2:3);
            box(.428,y,.851,.31,.095,.012,white);
          });
        }
      }
    });
  }
  for(const s of [-1,1]){
    rack(24.93*s,5.4,-s*PI/2,4);
    rack(17.4*s,25.89,PI,4);
    rack(17.51*s,-25.58,0,3);
    stack(18.9*s,-7.64,.18,1,2);
    stack(17.18*s,-7.53,-.14,2,1);
    stack(17.13*s,-5.7,.34,3,1);
    stack(12.45*s,-14.37,-.22,1,1);
    stack(12.07*s,-16.37,.11,2,2);
    stack(10.5*s,-15.23,.19,3,1);
    stack(21.33*s,-2.62,.147,1,2);
    stack(21.13*s,-.89,-.1,2,1);
    stack(19.51*s,-1.69,.184,3,1);
    stack(22.17*s,1.32,-.22,0,5);
    stack(18.14*s,5.37,.147,1,2);
    stack(17.71*s,7.44,-.05,2,1);
    stack(19.77*s,6.42,.09,0,6);
    stack(20.24*s,13.43,-.23,1,2);
    for(let i=0;i<3;i++){
      const x=(19.4+i*.69)*s,z=-4.15;
      tube(x,.439,z,.309,.878,i===1?rust:slate);
      for(const h of [.035,.269,.617,.87])tube(x,h,z,.324,.033,steel);
      tube(x,.474,z,.313,.134,i===1?white:amber);
      tube(x+.183,.897,z,.037,.026,black);
      ao(x,z,.734,.704);
    }
    stack(9.74*s,18.72,-.18,2,1);
    stack(9.58*s,20.62,.145,1,2);
    stack(11.44*s,19.84,.467,3,1);
    post(s*12.82,-18.95);post(s*16.24,-17.18);
  }
  const structure=new T.ShaderMaterial({
    uniforms:{grit:{value:tex}},
    vertexShader:`
      varying vec3 p,n,c;varying vec2 t;
      void main(){
        vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
        p=w.xyz;n=normalize(mat3(modelMatrix*instanceMatrix)*normal);
        c=instanceColor;t=uv;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      varying vec3 p,n,c; varying vec2 t;uniform sampler2D grit;
      void main(){
        vec3 N=normalize(n);
        vec3 g=texture2D(grit,vec2(p.x+p.z,p.y+.432*p.z)*.118).rgb;
        float lambert=max(0.,dot(N,normalize(vec3(.4,.8,.42))));
        float a=.495+.31*lambert+.26*N.y+.065*N.z-.077*N.x;
        a+=.16*(g.x-.5)+.1*(g.y-.5)+.06*(g.z-.5);
        a*=.57+.43*smoothstep(-.2,.72,p.y);
        float span=abs(N.x)>.5?p.z:p.x;
        float wash=exp(-abs(p.y-6.1)*.86)*(.63+.45*cos(span*.9+3.14159));
        float low=1.-.19*exp(-abs(p.y-2.03)*2.);
        float toWall=min(27.-abs(p.x),28.-abs(p.z));
        a*=mix(1.,.77,smoothstep(32.,38.5,length(p.xz)));
        if(toWall<3.72&&p.y<4.96){
          float level=fract((p.y-.1)/1.67);
          float occlusion=(1.-smoothstep(4.32,4.96,p.y))*smoothstep(.25,1.3,toWall)*(1.-smoothstep(3.,3.72,toWall));
          a*=mix(1.,.61+.28*sin(level*3.1416)+.11*(1.-level),occlusion);
        }
        a*=1.-.22*exp(-abs(p.y-7.15)*3.);
        a*=1.-.21*exp(-abs(p.y-9.15)*2.);
        a*=1.-.13*exp(-abs(p.y-15.35)*1.5);
        a*=.91-.17*exp(-abs(sin(span*.459))*5.);
        a+=.029*sin(1.2*span);

        vec2 edge=min(t,1.-t);
        a*=low*(.81+.19*smoothstep(0.,.073,min(edge.x,edge.y)));
        vec3 lit=c*(a+wash*1.14)*vec3(.96,1.,1.06);
        lit+=vec3(.009,.014,.017)*smoothstep(8.,32.,length(p.xz));
        gl_FragColor=vec4(lit,1.);`+finish
  });
  const lampMat=new T.MeshBasicMaterial({color:new T.Color(3.2,3.7,4.4)});
  const glowMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 u;
      void main(){
        u=uv;
        vec4 w=modelMatrix*instanceMatrix*vec4(position.x,0.,0.,1.);
        vec4 eye=viewMatrix*w;
        eye.y+=1.55*position.y;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 u;
      void main(){
        vec2 q=abs(u-.5);
        q.x=max(0.,q.x-.225);
        float s=exp(-dot(q,q)*44.);
        gl_FragColor=vec4(vec3(.66,.84,1.),s*.32);
      }`
  });
  function batch(g,m,tiles){
    for(const {transforms,colors,bounds} of tiles.values()){
      const mesh=new T.InstancedMesh(g,m,transforms.length/16);
      mesh.instanceMatrix.array.set(transforms);
      if(colors.length)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
      mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      group.add(mesh);
    }
  }
  batch(new T.BoxGeometry(),structure,boxes);
  batch(new T.CylinderGeometry(1,1,1,8),structure,rods);
  batch(new T.BoxGeometry(),lampMat,bulbs);
  batch(new T.PlaneGeometry(),glowMat,halos);
  // The building never moves. Camera changes only need the cached world
  // matrices and frustum checks, including during pinch/pan gestures.
  group.updateMatrixWorld(true);
  group.traverse(o=>{if(o.isMesh)o.matrixAutoUpdate=false;});
  return {group,key,hemi,rim,headlights,lightScale,beams};
};
})();

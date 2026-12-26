// Both renderers sample this dolly, measured in room coordinates. The camera
// walks around the workbench, then turns to face the shelves on the right wall.
window.PPK_CABINET_VIEW = function cabinetView(aspect) {
  const fit = Math.max(1, 1.67 / aspect);
  const dolly = Math.min(1.40, fit);
  const fov = Math.atan(Math.tan(Math.PI / 9) * fit / dolly) * 360 / Math.PI;
  return {x:5.12, y:1.05, z:2.64, eyeX:5.12-3.64*dolly,
    eyeY:1.05+.38*dolly, eyeZ:2.64+.32*dolly, fov};
};
window.PPK_CABINET_TRAVEL_VIEW = function cabinetTravel(aspect, progress, out={}, home, shelf) {
  home ||= window.PPK_ROOM_VIEW(aspect);
  shelf ||= window.PPK_CABINET_VIEW(aspect);
  const t=Math.min(1,Math.max(0,progress)), bend=Math.sin(Math.PI*t);
  for(const key of ['x','y','z','eyeX','eyeY','eyeZ','fov'])out[key]=home[key]+(shelf[key]-home[key])*t;
  out.eyeX+=.56*bend;
  out.eyeZ+=.27*bend;
  out.eyeY+=.065*bend;
  out.z-=.30*bend;
  return out;
};
// The same printed faces are fitted to the physical mounts and the photographic scene.
window.PPK_CABINET_SLOTS = [
  ...[1.82,1.40,.98].flatMap(shelfY => [-1.31,-.979,-.648,-.317].map(x => ({
    bay:'small',x,y:shelfY+.145,z:.161,w:.248,h:.163,d:.032,tilt:-.16
  }))),
  ...[.089,.362].map(x=>({bay:'vhs',x,y:2.064,z:.115,w:.207,h:.318,d:.051,tilt:-.12})),
  {bay:'vinyl',x:.215,y:1.363,z:.182,w:.425,h:.431,d:.016,tilt:-.12}
];
// Edges and ceiling of each enclosed compartment in cabinet coordinates.
// The photographic renderer projects these exact channels on the same rails.
window.PPK_CABINET_PANELS=[
  [-1.47,-.15,2.2485,1.8515],[-1.47,-.15,1.7885,1.4305],[-1.47,-.15,1.3695,1.0115],
  [-.10,.53,2.2485,1.8515],[-.10,.53,1.7885,1.0115],[-1.47,.53,.9485,.6715]
];
// Each removable board carries four diffused chips. The copper links leave
// a wider break at the end of each board, also visible on the 2D track.
window.PPK_CABINET_CELLS = function cabinetCells(x0,x1) {
  const width=x1-x0-.18, count=Math.max(2,Math.round(width/.208));
  const step=width/count, pitch=step/4.42;
  return Array.from({length:count*4},(_,i)=>
    x0+.09+(Math.floor(i/4)+.5)*step+(i%4-1.5)*pitch);
};
window.PPK_CABINET_ART = function cabinetArt(item){
  const canvas=document.createElement('canvas'),kind=item.kind||'cassette';
  const c=canvas.getContext('2d'),accent=/^#[a-f\d]{6}$/i.test(item.color)?item.color:'#a87349';
  canvas.width=256;canvas.height=kind==='vhs'?396:kind==='vinyl'?260:160;
  const w=canvas.width,h=canvas.height;
  function title(x,y,width,height=18){
    c.fillStyle='#332d28';c.font='bold '+height+'px monospace';c.fillText(item.title||'',x,y,width);
  }
  function ring(x,y,r,ink){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  if(kind==='vinyl'){
    ring(128,119,118,'#262824');
    for(let r=50;r<114;r+=4){c.strokeStyle=r%8===2?'#373934':'#42413c';c.lineWidth=1;c.beginPath();c.arc(128,119,r,0,Math.PI*2);c.stroke();}
    ring(128,119,40,accent);ring(128,119,5,'#181917');
    c.fillStyle='#c4ae83';c.fillRect(1,155,w-2,h-155);
    c.fillStyle=accent;c.fillRect(1,155,w-2,10);
    c.strokeStyle='#816f54';c.strokeRect(9,172,w-18,80);
    title(18,210,w-36);c.fillStyle='#605541';c.font='13px monospace';c.fillText('33 ⅓   •   LP',18,237);
  }else if(kind==='vhs'){
    c.fillStyle='#313833';c.fillRect(0,0,w,h);c.fillStyle='#b2b6a3';c.fillRect(11,12,w-22,h-24);
    c.fillStyle='#e2d9bd';c.fillRect(25,26,w-50,h-52);c.fillStyle=accent;c.fillRect(25,60,w-50,126);
    c.fillStyle='#262b27';c.font='bold 62px sans-serif';c.fillText('VHS',40,142);
    for(let i=0;i<4;i++)c.fillRect(40,152+i*5,120-i*13,2);
    title(37,235,w-73,24);
    c.fillStyle='#615d4e';c.font='17px monospace';c.fillText('ВИДЕОЗАПИСЬ',37,321);
    c.fillRect(37,334,w-74,2);c.fillStyle='#666e60';c.fillRect(13,15,7,h-30);
  }else if(kind==='object'){
    c.fillStyle='#aa8d63';c.fillRect(0,0,w,h);c.strokeStyle='#776044';c.lineWidth=4;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='#7c6849';c.fillRect(47,1,6,h-2);c.fillStyle='#d3bd8b';c.fillRect(48,1,2,h-2);
    c.fillStyle='#d6c9a0';c.fillRect(77,29,155,101);c.fillStyle=accent;c.fillRect(77,29,155,11);
    c.fillStyle='#665640';c.font='14px monospace';c.fillText('НАХОДКА',87,66);
    title(87,102,135,18);
  }else{
    c.fillStyle='#282a28';c.fillRect(0,0,w,h);c.strokeStyle='#60625b';c.lineWidth=2;c.strokeRect(3,3,w-6,h-6);
    c.fillStyle='#d7cba4';c.fillRect(13,12,w-26,96);c.fillStyle=accent;c.fillRect(13,28,w-26,10);
    title(20,59,w-40,17);c.fillStyle='#292e2b';c.fillRect(48,69,w-96,30);
    for(const x of [68,w-68]){ring(x,84,11,'#d3c8a7');ring(x,84,6,'#242627');}
    c.strokeStyle='#62655e';c.beginPath();c.moveTo(52,h-5);c.lineTo(65,h-36);c.lineTo(w-65,h-36);c.lineTo(w-52,h-5);c.stroke();
    for(const x of [8,w-8])for(const y of [8,h-8])ring(x,y,2,'#a79e88');
  }
  return canvas;
};
window.makeCabinetModel = function makeCabinetModel(T,scene,env) {
  const g=new T.Group();
  g.name='Стенд коллекционных находок';
  scene.add(g);g.position.set(5.20,-.268,2.38);g.rotation.y=-Math.PI/2;
  // A row of emitters lights the surfaces in its own wooden bay. Use one
  // shared dimmer, not six new lights affecting the entire room. This
  // material survives independent hover-material clones and static batching.
  const power=env.shelfPower;
  class ShelfMaterial extends T.MeshStandardMaterial {
    onBeforeCompile(shader){
      shader.uniforms.shelfPower=power;
      shader.vertexShader='varying vec3 shelfP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 shelfWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        shelfP=vec3(shelfWorld.z-2.38,shelfWorld.y+.268,5.2-shelfWorld.x);
      `);
      shader.fragmentShader='varying vec3 shelfP; uniform float shelfPower;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        if(shelfPower>.001 && shelfP.x<.63 && shelfP.y>.57) {
          float y=shelfP.y;
          bool rightBay=shelfP.x>-.125;
          bool noteBay=y<.99;
          float leftEnd=rightBay && !noteBay ? -.10 : -1.47;
          float rightEnd=rightBay || noteBay ? .53 : -.15;
          float source=(y>1.4 || rightBay) ? 1.7885 : 1.3695;
          if(y>1.82)source=2.2485;
          if(noteBay)source=.9485;
          float inset=min(shelfP.x-leftEnd,rightEnd-shelfP.x);
          float dy=max(.015,source-.014-y);
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 Nlocal=vec3(N.z,N.y,-N.x);
          vec3 L=vec3(clamp(shelfP.x,leftEnd+.08,rightEnd-.08)-shelfP.x,dy,.264-shelfP.z);
          float facing=max(0.,dot(Nlocal,normalize(L)));
          float reach=1./(1.+6.*dot(L,L));
          float edge=mix(.22,1.,smoothstep(-.04,.12,inset));
          // A shallow reflector washes the printed tray names and top sign.
          float front=smoothstep(.204,.25,shelfP.z);
          float label=front*(y>2.28 ? .60 : (y<.65 ? .13 : .34));
          float nearRail=1.-smoothstep(.0,.105,dy);
          float scatter=edge*reach*(.45+1.6*facing)*step(y,2.251)
            *(1.+.16*nearRail*cos((shelfP.x-leftEnd)*126.));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.94,.985,1.)*
            (label+scatter)*shelfPower*smoothstep(.57,.665,y);
        }
      `);
    }
  }
  const mat=(color,extra)=>new ShelfMaterial({color,roughness:.77,...extra});
  const black=mat(0x20272a),brass=mat(0xa38750,{metalness:.52,roughness:.53}),iron=mat(0x485752,{metalness:.38}),deep=mat(0x32372c),cream=mat(0xc5bba3);
  const cube=new T.BoxGeometry();
  function box(x,y,z,w,h,d,m,parent=g){const o=new T.Mesh(cube,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
  function group(x,y,z,parent=g){const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;}
  function curve(points,rad,m,par=g){const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),12,rad,7,false);const o=new T.Mesh(geo,m);par.add(o);o.castShadow=true;return o;}
  function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
  let seed=19187;function rand(){return ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);}
  const woodmap=texture(768,256,(c,w,h)=>{c.fillStyle='#987453';c.fillRect(0,0,w,h);for(let i=0;i<8500;i++){const x=rand()*w,y=rand()*h,l=2+rand()**3*210;c.strokeStyle=rand()>.47?`rgba(43,21,14,${rand()*.2})`:`rgba(232,190,113,${rand()*.24})`;c.lineWidth=rand()*1.2+.28;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+l*.2,y+.6,x+l*.68,y+Math.sin(y*.05)*2.4,x+l,y+.1);c.stroke();}});
  const wood=mat(0xc59976,{map:woodmap,bumpMap:woodmap,bumpScale:.002}),edge=mat(0x966848,{map:woodmap}),inside=mat(0x856746,{map:woodmap}),honey=mat(0xebbe8b,{map:woodmap});
  function panel(x,y,z,w,h,draw,parent=g,unlit=false){const map=texture(800,Math.max(80,Math.round(800*h/w)),draw),m=unlit?new T.MeshBasicMaterial({map}):mat(0xffffff,{map});const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.receiveShadow=!unlit;parent.add(o);return o;}
  function plaque(x,y,z,w,h,title,bg='#c5b286',fg='#332d22',parent=g){return panel(x,y,z,w,h,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(9,7,W-18,H-14);c.textAlign='center';c.textBaseline='middle';c.font=`bold ${Math.min(H*.69,W/(title.length*.65))}px monospace`;c.fillStyle=fg;c.fillText(title,W/2,H*.52);},parent);}
  function rivet(x,y,z,par=g){const o=new T.Mesh(new T.SphereGeometry(.012,8,5),brass);o.position.set(x,y,z);o.scale.z=.4;par.add(o);}
  const shelfX=-.47,left=-1.52,right=.58;
  for(const x of [left,right]){box(x,1.22,0,.088,2.44,.46,wood);box(x,1.24,.247,.097,2.35,.043,honey);for(const y of [.10,.70,1.40,2.34])rivet(x,y,.27);}
  // Individual back panels and shadowed seams show through the empty collection.
  for(let i=0;i<14;i++)box(left+.10+i*.148,1.46,-.215,.146,1.75,.04,i%2?inside:edge);
  for(const [y,w] of [[.09,2.21],[.64,2.12],[.98,2.12],[1.82,2.12],[2.28,2.18],[2.43,2.28]]){
    box(shelfX,y,0,w,.063,.51,wood);box(shelfX,y-.013,.253,w,.042,.024,honey);}
  box(shelfX,2.352,0,2.13,.126,.46,wood);
  box(shelfX,2.347,.25,1.49,.116,.016,deep);
  plaque(shelfX,2.347,.261,1.45,.096,'СТЕНД КОЛЛЕКЦИЙ','#394741','#f0dfb8');
  for(const x of [shelfX-.725,shelfX+.725])rivet(x,2.347,.265);
  for(const x of [left+.06,right-.06])box(x,.040,.01,.11,.08,.43,deep);
  for(let i=0;i<3;i++){const x=-1.16+i*.69;for(const y of [.252,.508]){
    box(x,y,.014,.671,.236,.450,inside);box(x,y,.245,.640,.205,.024,wood);plaque(x,y+.038,.26,.178,.046,String(i+1).padStart(2,'0')+(y<.3?' Б':' А'));curve([[x-.08,y-.04,.26],[x-.072,y-.04,.29],[x,y-.046,.307],[x+.072,y-.04,.29],[x+.08,y-.04,.26]],.009,brass);}}
  // Three continuous, felt-lined ledges can take objects of different widths.
  const slots=window.PPK_CABINET_SLOTS,split=-.125,trayX=-.807,trayWidth=1.31;
  const felt=mat(0x475650,{roughness:1}),rail=mat(0x9a7951,{metalness:.35});
  box(split,1.64,-.002,.045,1.25,.439,wood);
  box(split,1.642,.223,.052,1.25,.025,honey);
  box(trayX,1.40,0,1.39,.061,.50,wood);
  box(trayX,1.386,.254,1.39,.039,.023,honey);
  for(const y of [.98,1.40,1.82]){
    box(trayX,y+.048,.058,trayWidth,.031,.235,felt);
    const backrest=box(trayX,y+.131,-.013,trayWidth,.17,.021,felt);backrest.rotation.x=-.16;
    box(trayX,y+.058,.18,trayWidth,.044,.018,rail);
    for(const x of [trayX-trayWidth/2,trayX+trayWidth/2])box(x,y+.063,.063,.018,.051,.251,rail);
  }
  // A deep record bin with rounded wire hoops and a short bay for VHS cases.
  // Format labels belong to the fixture; the empty shelf contains no issued items.
  const binX=.224,binW=.620;
  box(binX,1.048,.003,binW,.066,.388,felt);
  box(binX,1.082,.205,binW,.117,.034,wood);
  box(binX,1.142,.201,binW+.009,.014,.049,rail);
  for(const dx of [-.245,-.075,.095,.265]){
    const x=binX+dx;
    curve([[x,1.081,.174],[x,1.15,.173],[x+.009,1.31,.129],[x+.025,1.447,-.118],[x+.027,1.43,-.145],[x+.027,1.227,-.16],[x+.014,1.083,-.16]],.007,iron);
  }
  box(binX,1.881,.014,binW,.045,.35,felt);
  for(const dx of [-.29,.29]){
    const stop=box(binX+dx,1.99,-.009,.022,.22,.285,iron);stop.rotation.z=-dx*.18;
  }
  plaque(binX,1.081,.224,.44,.074,'ПЛАСТИНКИ','#5e6050','#f4e0b4');
  plaque(binX,1.813,.27,.36,.046,'ВИДЕОКАССЕТЫ','#5e6050','#f4e0b4');
  // Paper in a brass ticket holder on the lowest ledge.
  const memo=group(-.84,.678,.125);memo.rotation.x=-.125;box(0,.126,0,.558,.255,.012,cream,memo);
  panel(0,.126,.008,.548,.246,(c,w,h)=>{
    c.fillStyle='#ded1ae';c.fillRect(0,0,w,h);
    c.strokeStyle='#ae9b78';c.lineWidth=3;c.strokeRect(14,14,w-28,h-28);
    c.fillStyle='#8e4935';c.fillRect(32,34,6,h-68);
    c.fillStyle='#493e31';c.font='bold 53px serif';c.fillText('Коллекционные находки',54,91,w-96);
    c.font='32px serif';c.fillText('Любую находку можно взять с полки',54,167,w-96);
    c.fillText('и рассмотреть вблизи.',54,220,w-96);
  },memo);
  box(-.84,.68,.161,.59,.032,.058,brass);
  // Dark baffles, nickel collars and small frosted lenses. All chips on all
  // six rails share a single batch and a single dimmer, including when off.
  const diffuser=new T.MeshStandardMaterial({color:0xbeb695,emissive:0xd9f4ff,roughness:.53});
  diffuser.onBeforeCompile=shader=>{
    shader.uniforms.shelfPower=power;
    shader.fragmentShader='uniform float shelfPower;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=1.83*shelfPower;');
  };
  for(const [x0,x1,y] of window.PPK_CABINET_PANELS){
    const x=(x0+x1)/2,w=x1-x0-.14;
    box(x,y-.011,.209,w+.014,.022,.066,iron);
    box(x,y-.016,.232,w,.023,.026,black);
    for(const cx of window.PPK_CABINET_CELLS(x0,x1)){
      box(cx,y-.017,.232,.033,.020,.030,iron).castShadow=false;
      box(cx,y-.019,.236,.021,.014,.026,diffuser).castShadow=false;
    }
    for(const s of [-1,1]){
      box(x+s*(w*.5-.006),y-.014,.211,.022,.029,.075,black);
      box(x+s*(w*.5-.006),y-.015,.249,.009,.009,.004,brass);
    }
  }
  // Blue-grey steel bedside cabinet. Sloped terminal, drawer pulls and enamel edges.
  const tx=1.32;for(const x of [tx-.49,tx+.49])for(const z of [-.119,.28])box(x,.08,z,.075,.16,.075,iron);
  box(tx,.548,.035,1.14,.846,.55,iron);box(tx,.98,.056,1.24,.067,.646,wood);box(tx,.934,.06,1.18,.035,.60,honey);
  for(let i=0;i<3;i++){const y=.28+i*.25;box(tx,y,.319,1.031,.224,.030,deep);box(tx,y,.338,.994,.198,.025,iron);curve([[tx-.11,y+.015,.354],[tx-.11,y+.015,.382],[tx,y+.014,.397],[tx+.11,y+.015,.382],[tx+.11,y+.015,.354]],.011,brass);}
  const machine=group(1.47,1.015,.104);machine.rotation.y=-.12;
  box(0,.055,0,.482,.108,.348,black,machine);box(0,.106,.002,.493,.062,.359,iron,machine);
  const head=group(0,.244,-.063,machine);head.rotation.x=-.22;box(0,0,0,.455,.276,.131,iron,head);box(0,.004,.067,.418,.241,.027,black,head);
  panel(0,.004,.084,.380,.205,(c,w,h)=>{c.fillStyle='#112725';c.fillRect(0,0,w,h);c.strokeStyle='#629d89';c.lineWidth=3;c.strokeRect(12,12,w-24,h-24);c.fillStyle='#79bda3';c.font='bold 41px monospace';c.fillText('ТЕРМИНАЛ  /  04',46,87);c.fillStyle='#c1edcc';c.font='bold 74px monospace';c.fillText('ВВОД КОДА',44,216);c.font='31px monospace';c.fillStyle='#82b6a1';c.fillText('> АВТОРИЗАЦИЯ',48,313);for(let i=0;i<h;i+=6){c.fillStyle='rgba(4,14,14,.19)';c.fillRect(0,i,w,2);}},head,true);
  for(let j=0;j<2;j++)for(let i=0;i<8;i++)box(-.180+i*.051,.145,.071+j*.052,.043,.022,.039,i===7?brass:cream,machine);
  // The terminal phosphor is self-lit. Its diffuse spill is baked onto the bezel by its emissive text.
  curve([[1.52,1.1,-.056],[1.55,.99,-.18],[1.88,.85,-.19],[1.97,.59,-.20],[2.05,.50,-.24]],.015,black);
  // Preserve the action pivots while combining hundreds of rigid pieces into
  // material-sized batches. The room uses this same idle shadow map for them.
  memo.removeFromParent();machine.removeFromParent();
  env.batchStatic(g);
  g.add(memo,machine);
  env.batchStatic(memo);env.batchStatic(machine);
  const objects={cabinetLamp:env.objects.cabinetLamp,cabinetTerminal:machine,cabinetNote:memo};
  memo.userData.tooltipAnchor=new T.Vector3(0,.14,.012);
  machine.userData.tooltipAnchor=new T.Vector3(0,.244,.036);
  const shell=mat(0x242627,{roughness:.60});
  const controls={};
  for(const [id,x,sign] of [['cabinetPrev',-.11,-1],['cabinetNext',.28,1]]){
    const tab=group(x,.763,.166);
    box(0,0,0,.19,.093,.051,brass,tab);
    panel(0,0,.026,.17,.073,(c,w,h)=>{
      c.fillStyle='#2f3932';c.fillRect(0,0,w,h);c.fillStyle='#e7d7a3';
      c.beginPath();c.moveTo((.5+sign*.18)*w,h*.5);c.lineTo((.5-sign*.1)*w,h*.18);c.lineTo((.5-sign*.1)*w,h*.82);c.fill();
    },tab);
    tab.userData.tooltipAnchor=new T.Vector3(0,0,.027);
    tab.visible=false;controls[id]=tab;objects[id]=tab;
  }
  const rows=slots.map((slot,i)=>{
    const {x,y,z,w,h,d,tilt,bay}=slot;
    const tape=group(x,y,z);tape.rotation.x=tilt;
    let body;
    if(bay==='vinyl'){
      body=new T.Mesh(new T.CylinderGeometry(w*.46,w*.46,d*.36,64),shell);
      body.rotation.x=Math.PI/2;body.position.y=.039*h;
      body.castShadow=body.receiveShadow=true;
      tape.add(body);box(0,-h*.20,0,w,h*.60,d,shell,tape);
    }else body=box(0,0,0,w,h,d,shell,tape);
    objects['cabinetTape'+i]=tape;
    tape.userData.tooltipAnchor=new T.Vector3(0,.014,d*.5+.002);
    tape.userData.highlightMeshes=[body];tape.visible=false;
    return {tape,slot,face:null,key:null};
  });
  function setContent(state,immediate=false){
    if(!state)return false;
    env.setLighting({cabinetLamp:state.lamp!==false},immediate);
    const previous=state.page>0,next=state.page+1<state.pages;
    let geometryChanged=controls.cabinetPrev.visible!==previous||controls.cabinetNext.visible!==next;
    controls.cabinetPrev.visible=previous;controls.cabinetNext.visible=next;
    rows.forEach((row,i)=>{
      const item=state.items?.[i];
      row.tape.visible=!!item;
      const key=item?JSON.stringify([item.id,item.title,item.color,item.kind]):null;
      if(row.key===key)return;
      geometryChanged=true;row.key=key;
      if(row.face){row.face.material.map.dispose();row.face.material.dispose();row.face.geometry.dispose();row.face.removeFromParent();row.face=null;}
      if(!item)return;
      const art=new T.CanvasTexture(window.PPK_CABINET_ART(item));art.colorSpace=T.SRGBColorSpace;art.anisotropy=4;
      const {w,h,d,bay}=row.slot;
      row.face=new T.Mesh(new T.PlaneGeometry(w*.996,h*.996),mat(0xffffff,{map:art,alphaTest:bay==='vinyl'?.45:0}));
      row.face.receiveShadow=true;
      row.face.position.z=d*.5+.0007;row.tape.add(row.face);
    });
    if(geometryChanged)g.updateWorldMatrix(true,true);
    return geometryChanged;
  }
  g.updateWorldMatrix(true,true);
  return {object:g,objects,setContent};
};

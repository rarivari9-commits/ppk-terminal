// ВОЛНА МК-01. The detailed front, the projected room and the WebGL
// mechanism share the same printed parts. All sizes here are faceplate units.
window.makeVolna=function makeVolna(tools){
  'use strict';
  const pi=Math.PI,tau=2*pi;
  function layer(w,h,paint,scale=2){
    const map=document.createElement('canvas');
    map.width=Math.round(w*scale);map.height=Math.round(h*scale);
    const c=map.getContext('2d');c.scale(scale,scale);
    paint(c,tools(c));return map;
  }
  function screw(c,x,y,r){
    const {ring,line,grad}=tools(c);
    ring(x,y,r+1.4,'#080c0d','#d7d4be50');
    ring(x,y,r,grad(x-r,y-r,x+r,y+r,'#252620','#efe3c1','#6f7267','#272c29'));
    c.save();c.translate(x,y);c.rotate(Math.sin(x*y)*2);
    line(-r*.8,0,r*.8,0,'#1b1913',1.65);line(0,-r*.63,0,r*.63,'#181812',1.35);c.restore();
  }
  // The head block, capstans and brakes can be seen with the door raised.
  const well=layer(388,248,(c,{rect,ring,grad,line,label})=>{
    rect(0,0,388,248,'#0c0f0d',10,'#b1aa8d',3);
    rect(5,4,378,239,grad(0,0,0,245,'#020403','#0b100f','#242924','#070909'),9);
    rect(18,18,352,208,grad(40,20,110,229,'#050807','#252c2a','#131b1a','#2c3330'),5,'#010304',3);
    for(const x of [30,346]){
      rect(x-6,32,14,174,'#0b0e0d',4,'#3b4039');
      rect(x-3,35,3,136,grad(x,35,x,171,'#535853','#101513','#b5a68d'),1);
      for(const y of [42,187])screw(c,x+1,y,4);
    }
    for(const x of [109,279]){
      rect(x-48,82,96,98,'#111613',20,'#444a41');
      ring(x,127,41,'#060706','#656453',2);
      ring(x,127,34,grad(x-34,88,x+32,144,'#4e5143','#141815','#090d0d'));
      ring(x,127,19,'#222521','#090d0c',4);
      c.save();c.translate(x,127);
      for(let j=0;j<6;j++){
        rect(-3,-23,6,9,'#a8a899',1);c.rotate(pi/3);
      }
      c.restore();
      ring(x,127,10,'#030605','#464d47',2);
      ring(x,127,6,grad(x-4,120,x+3,132,'#eee8c8','#6b6d61','#303630'));
    }
    for(let i=0;i<15;i++)rect(169+i*3.5,91,2,43,'#020403',1);
    rect(97,17,194,44,'#0a0e0c',4,'#393e34');
    rect(144,17,100,5,'#a88a5a',1);
    label('ВСТАВЬТЕ КАССЕТУ',194,42,16,'#e1cfa6','bold','monospace');
    rect(47,190,294,43,'#050807',4);
    for(const x of [80,308]){
      ring(x,198,13,'#474e49','#000',3);ring(x,198,5,'#bbb69e');
      ring(x,196,3,'#ebd9b2');
    }
    for(const x of [125,263]){
      rect(x-15,194,30,29,'#121310',6,'#4c493b',2);
      rect(x-12,194,24,3,'#aba78a',1);
    }
    rect(162,185,64,43,grad(162,185,226,223,'#707163','#ded0ac','#656557','#211f17'),6,'#090d0c',2);
    rect(182,185,24,19,'#282d2a',3);rect(191,185,5,19,'#d39b64');
  });
  const door=layer(388,248,(c,{rect,ring,grad,line})=>{
    rect(0,0,388,248,'#111714',12,'#8e907e',2);
    rect(2,2,384,243,grad(0,0,50,239,'#e6d9ac','#857964','#373b32','#716b58','#282d25'),10);
    rect(6,7,376,234,grad(0,10,0,241,'#626458','#43463d','#262a26','#151917'),8,'#0e110e',2);
    rect(13,15,362,210,'#0a100e',6,'#727669',2);
    rect(18,19,352,202,null,5,'#4f5345',1);
    c.clearRect(19,20,350,200);
    const glass=grad(168,20,208,222,'#3a463747','#c2e9db11','#1d3b3510','#14281c3b');
    rect(19,20,350,200,glass,4);
    c.save();c.beginPath();c.rect(19,20,350,200);c.clip();
    for(const [x,w,a] of [[121,53,.075],[180,10,.07],[341,26,.05]]){
      c.fillStyle='rgba(246,255,248,'+a+')';c.beginPath();c.moveTo(x,20);c.lineTo(x+w,20);c.lineTo(x+w-109,221);c.lineTo(x-109,221);c.fill();
    }
    c.restore();
    line(22,21,366,21,'#eee6ca70',2);
    for(const x of [42,279]){
      rect(x,233,66,14,'#030606',4);
      rect(x+2,235,62,11,grad(0,235,0,246,'#b69f78','#716950','#363b31','#151618'),3);
      for(const d of [14,48])line(x+d,235,x+d,246,'#1a1e1b',2);
    }
    for(let i=0;i<10;i++)line(158+i*8,232,162+i*8,232,'#aaa990',2);
    rect(151,3,86,9,'#212822',3,'#060908');
    for(let i=0;i<15;i++)rect(159+i*5,4,2,6,'#777868');
  });
  const spool=layer(78,78,(c,{rect,ring,grad,line})=>{
    ring(39,39,38,'#0c0c09','#b2a581',1.2);
    ring(39,39,34,grad(6,12,66,68,'#fff5cd','#c6bd9f','#e1d8b7'),'#716a53',1.5);
    c.translate(39,39);
    for(let i=0;i<3;i++){
      c.beginPath();c.arc(0,0,29,-.55,.55);c.arc(0,0,15,.55,-.55,true);c.closePath();
      c.fillStyle='#252823';c.fill();c.strokeStyle='#837659';c.lineWidth=1.5;c.stroke();
      line(-2,16,-2,31,'#fffadc',2);c.rotate(tau/3);
    }
    ring(0,0,14,'#1c201c','#a2987c',2);
    for(let i=0;i<6;i++){rect(-2,-14,4,6,'#d9d4b8',1);c.rotate(pi/3);}
    ring(0,0,5,'#c7c3ab','#0c100e',2);
    // One orange registration mark breaks the rotational symmetry at desk scale.
    rect(-6,-34,12,18,'#db5623',2,'#bb3816');
    rect(-4,-33,8,4,'#ffb04e',1);
  });
  const CW=342, CH=196;
  function printShell(tape){
    return layer(CW,CH,(c,{rect,ring,grad,line,label})=>{
      const ink='#23261f',cream='#eee0b7',accent=tape.color;
      rect(0,0,CW,CH,'#101310',9,'#c3b492',2);
      rect(3,3,336,189,grad(0,0,345,192,'#676657','#212725','#383b31','#151716'),6,'#0c100e');
      rect(11,10,320,139,grad(14,9,328,148,'#e3d7ae','#f3e5be','#ceb990'),5,'#1d211c',2);
      rect(12,44,318,9,accent);rect(12,55,318,3,accent);
      rect(20,16,24,23,ink,3);label('А',32,28,18,cream);
      label(tape.blank?'90':'60',306,28,19,ink,'bold','monospace');
      c.save();c.translate(169,28);c.rotate(-.015);
      c.fillStyle='#292d29';c.font='italic bold 21px Georgia, serif';c.fillText(tape.name,0,0,233);c.restore();
      rect(31,60,280,86,'#151916',42,'#fff7dd',2);
      // The clear strip is backed by the moving tape packs.
      rect(130,82,82,41,'#807553',4,'#766a52',2);
      for(let i=-3;i<=3;i++)line(171+i*10,74,171+i*10,76+(3-Math.abs(i))*1.6,'#cec6a6',1.4);
      label('I   F E R R I C',171,134,9,'#bdb9a0','bold','monospace');
      for(const x of [10,332])for(const y of [9,183])screw(c,x,y,4.4);
      c.beginPath();c.moveTo(40,193);c.lineTo(53,155);c.lineTo(289,155);c.lineTo(302,193);c.closePath();
      c.fillStyle=grad(0,155,0,192,'#484a41','#222622');c.fill();c.strokeStyle='#92907a';c.lineWidth=1;c.stroke();
      for(const x of [62,119,223,280]){
        ring(x,176,9,'#101510','#8c8c75');ring(x,176,6,'#050809','#32382f');
      }
      for(const x of [27,314])for(let i=0;i<7;i++)line(x-6,153+i*3.7,x+6,153+i*3.7,'#0e0e0c');
      screw(c,171,166,4.5);
    });
  }
  const stamps=new WeakMap();
  function shell(tape){
    if(!stamps.has(tape))stamps.set(tape,printShell(tape));
    return stamps.get(tape);
  }
  // Integrate v/r over a changing winding radius, so that play and seek
  // give exactly the same reel angles at a given timestamp.
  function bobbins(seconds,length){
    const u=Math.min(1,Math.max(0,seconds/length));
    const a=44**2, delta=81**2-a;
    const left=Math.sqrt(a+delta*(1-u)),right=Math.sqrt(a+delta*u);
    const travel=2*seconds*191;
    return {left,right,angles:[.55-travel/(81+left),2.95-travel/(44+right)]};
  }
  function cassette(c,tape,pack,withHubs=true){
    c.drawImage(shell(tape),0,0,CW,CH);
    c.save();c.beginPath();c.rect(131,83,80,39);c.clip();
    const {ring,line,grad,rect}=tools(c);
    rect(131,83,80,39,grad(0,83,0,122,'#75664b','#c0ab82','#908365'));
    for(const [x,r] of [[86,pack.left],[256,pack.right]]){
      ring(x,103,r,'#2e1d14','#110f0d',1);
      for(let j=r-2;j>46;j-=3)ring(x,103,j,null,'#7c503837',1.1);
    }
    rect(131,83,80,39,grad(0,83,0,122,'#0e0f0ead','#f6e8cd15','#2015126d'));
    c.restore();
    if(withHubs)for(let i=0;i<2;i++){
      c.save();c.translate(86+i*170,103);c.rotate(pack.angles[i]);
      c.drawImage(spool,-39,-39,78,78);c.restore();
    }
  }

  // A bottom hinge seen from slightly above. The rear axles stay in the
  // chassis. The side guides, transparent pane and cassette travel together.
  function seat(view,s,a,slide){
    const bay=view==='bay',panel=view==='panel';
    const height=a-s*(bay?.28:panel?.14:.16);
    const overhang=s*(bay?118:panel?0:-35);
    const extra=(1-slide)*222;
    const incline=height+(1-slide)*(.60-height)*.66;
    return {x:538+overhang*((123+extra*.59)/248)-s*(bay?19:0),
      y:326-(123+extra)*incline-s*17,w:(1+s*(panel?.105:.058))*(1-.055*s),
      shear:-overhang/248,h:incline};
  }
  const entryPose=view=>seat(view,Math.sin(1.03),Math.cos(1.03),0);
  function windowAt(c,state,view){
    const {open,f,tape,pack}=state;
    const {rect,ring,line,grad,label}=tools(c);
    const bay=view==='bay',panel=view==='panel';
    const a=1.03*open,s=Math.sin(a),cos=Math.cos(a);
    const height=cos-s*(bay?.28:panel?.14:.16);
    const overhang=s*(bay?118:panel?0:-35);
    const width=1+s*(panel?.105:.058);
    const base=326,mid=538;
    c.drawImage(well,344,78,388,248);
    if(open>.001){
      // Triangular, folded steel guide rails and the exposed latching tab.
      for(const sign of [-1,1]){
        const x=mid+sign*181,tx=mid+sign*183*width+overhang;
        c.beginPath();c.moveTo(x,99);c.lineTo(tx,base-232*height);
        c.lineTo(mid+182*sign,base-8);c.lineTo(x,258);c.closePath();
        c.fillStyle=grad(x,95,tx,base,'#666957','#101611','#43463b');c.fill();
        c.strokeStyle='#060809';c.lineWidth=2;c.stroke();
        line(x,101,tx,base-232*height,'#b3af96',3);
        line(x,151,tx,base-178*height,'#0c0f0d',7);
        ring(x,152,5,'#b29d79','#080907');
      }
      const shadeY=base-height*237;
      rect(mid-198,shadeY-24,396,base-shadeY+34,grad(0,shadeY-24,0,shadeY+20,'#0000','#0009'),6);
    }
    const slide=window.PPK_ROOM_MOTION.glide((f-.59)/.217,.39);
    function insert(){
      const pose=seat(view,s,cos,slide);
      c.save();
      c.translate(pose.x,pose.y);
      c.transform(pose.w,0,pose.shear,pose.h,0,0);
      c.translate(-171,-98);
      rect(0,-5*s,342,196,'#070909',8,'#918771',1.8);
      cassette(c,tape,pack);c.restore();
    }
    if(tape&&f>=.59)insert();
    c.save();c.translate(mid,base);
    const drop=17*s;
    if(open>.001){
      const x=overhang-194*width,y=-248*height;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+388*width,y);
      c.lineTo(x+388*width-overhang*.045,y-drop);c.lineTo(x-overhang*.045,y-drop);c.closePath();
      c.fillStyle=grad(0,y-drop,0,y,'#b3ae94','#53584e','#222621','#090c0c');c.fill();
      c.strokeStyle='#050807';c.lineWidth=2;c.stroke();
      rect(overhang-32,y-drop,64,drop,'#181f1b',2);
    }
    c.transform(width,0,-overhang/248,height,0,0);
    c.drawImage(door,-194,-248,388,248);
    if(open>.001){
      c.globalAlpha=s;
      rect(-175,-228,350,200,grad(-42,-228,110,-40,'#e3f7ef65','#b7e5df10','#4869628c'),5);
      line(-181,-245,177,-245,'#fff5cd',2);
    }
    c.restore();
    // In the close-up the cassette lifts clear of the selector and passes
    // above the upper lip. On the desk this first leg is a separate prop.
    if(panel&&tape&&f<.59){
      const t=window.PPK_ROOM_MOTION.glide(f/.59,.38);
      const arc=Math.sin(t*pi);
      const y=base-345*(height+(.60-height)*.66)-s*17;
      c.save();
      c.translate(mid-80*(1-t)-198*arc,441+(y-441)*t-86*arc);
      c.scale(.81+.205*arc+t*(width*(1-.055*s)-.81),.81+.245*arc+t*(height+(.60-height)*.66-.81));
      c.rotate(-.16*arc);
      c.globalAlpha=window.PPK_ROOM_MOTION.glide(f/.14);
      rect(-172,-93,347,209,'#0009',14);
      rect(-171,-104,342,201,'#252621',9,'#93896e');
      c.translate(-171,-98);cassette(c,tape,pack);
      c.restore();
    }
  }

  // Key tops stay rigid. Their exposed side, contact shadow and highlight
  // change as each key rocks down, clicks home and springs back.
  function keycap(c,i,name,depth,lit){
    const {rect,ring,line,label,grad}=tools(c);
    const x=44+i*137,orange=i===1,mid=x+66.5,y=424+15*depth;
    const h=76-4*depth,bottom=y+h;
    rect(x,421,135,102,'#080b0b',6);
    rect(x+1,y+6,132,516-y,grad(x,y,x,516,'#6a6655','#353128','#121714'),6);
    rect(x+2,bottom-4,130,518-bottom,grad(x,bottom-2,x,518,orange?'#8a391f':'#777466',orange?'#602310':'#514e42','#161715'),5,'#14140f',1.5);
    rect(x+2,y,130,h,orange?
      grad(x,y,x,bottom,'#f8b472','#e4753e','#d45829','#ba4322'):
      grad(x,y,x,bottom,'#fbedd1','#dfd8c0','#cbcab4','#aba993'),5,'#171911',1.3);
    line(x+6,y+2,x+128,y+2,'#fff1c9b0',2);
    line(x+4,y+4,x+4,bottom-4,'#ffe7c680',2);
    line(x+130,y+4,x+130,bottom-5,'#2f261c77',2);
    line(x+7,bottom-3,x+127,bottom-3,'#63513966',1.5);
    const cy=y+h*.34,ink='#1c211e';
    if(i===4)rect(mid-12,cy-12,24,24,ink,2);
    else if(i===3){rect(mid-13,cy-12,9,24,ink);rect(mid+4,cy-12,9,24,ink);}
    else for(const j of orange?[0]:[-10,10]){
      const d=(i===0?-1:1)*(orange?13:10);
      c.beginPath();c.moveTo(mid+j-d,cy-13);c.lineTo(mid+j+d,cy);c.lineTo(mid+j-d,cy+13);c.closePath();
      c.fillStyle=ink;c.fill();
    }
    label(name,mid,y+h*.735,16,ink,'bold','monospace');
    for(let j=-1;j<2;j++)ring(mid+j*8,bottom-6,1.8,'#36291f82','#fff2c552');
    if(depth>0){
      c.save();c.globalAlpha=.35*depth;
      rect(x+2,y,130,h,grad(x,y,x,y+30,'#221712','#37271200'),5);c.restore();
    }
    if(lit){
      rect(mid-14,418,28,3,'#f29a56',1);
      const glow=c.createRadialGradient(mid,418,1,mid,418,33);
      glow.addColorStop(0,'#ff994a5a');glow.addColorStop(1,'#ff803000');rect(mid-33,410,66,21,glow);
    }
  }
  return {well,door,spool,shell,cassette,bobbins,windowAt,keycap,entryPose};
};

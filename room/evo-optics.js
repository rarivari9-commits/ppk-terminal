// The same optical volume is used over WebGL and the low-power room.
// Everything here lives in lens space, with the origin between the graph
// and its back plane. No extra WebGL context, scene capture or video.
window.makeEvoOptics=function makeEvoOptics(surface){
  'use strict';
  const c=surface.getContext('2d',{alpha:true});
  const {sin,cos,PI,min,max}=Math,tau=PI*2;
  const ice='#90faff',mint='#84ffdc',blue='#6bccff',gold='#ffd07e';
  const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,t)=>a+(b-a)*t;
  let seed=3952;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const dust=Array.from({length:138},()=>[rand()-.5,rand()-.5,rand(),rand()*tau]);
  const depth=[81,32,115,41,112,89,29];
  const aura={};
  for(const color of [ice,blue,gold,mint]){
    const s=aura[color]=document.createElement('canvas');
    s.width=s.height=128;
    const g=s.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);
    for(const [k,a] of [[0,'ff'],[.11,'ad'],[.33,'52'],[.67,'12'],[1,'00']])v.addColorStop(k,color+a);
    g.fillStyle=v;g.fillRect(0,0,128,128);
  }
  function glow(x,y,r,color,strength){
    c.globalAlpha=clamp(strength);c.drawImage(aura[color],x-r,y-r,r*2,r*2);
  }
  function stroke(path,col,weight=1,opacity=1,closed=false,fill=null){
    if(opacity<=0||path.length<2)return;
    c.beginPath();c.moveTo(path[0].x,path[0].y);
    for(let i=1;i<path.length;i++)c.lineTo(path[i].x,path[i].y);
    if(closed)c.closePath();
    c.globalAlpha=clamp(opacity);
    if(fill){c.fillStyle=fill;c.fill();}
    if(weight){c.lineWidth=weight;c.strokeStyle=col;c.stroke();}
  }
  function dot(p,r,color,alpha=1){
    c.globalAlpha=clamp(alpha);c.fillStyle=color;
    c.beginPath();c.arc(p.x,p.y,max(.1,r),0,tau);c.fill();
  }
  function text(s,x,y,size,color,alpha=1,align='center',maxWidth=890){
    c.globalAlpha=clamp(alpha);c.fillStyle=color;
    c.textAlign=align;c.textBaseline='middle';
    c.font='bold '+size+'px "EVO console",monospace';c.fillText(s,x,y,maxWidth);
  }
  let cy,sy,cp,sp,clock,fit;
  // Positive depth is toward the viewer. A single perspective camera is
  // shared by the gyroscope, backing plate, umbilicals and foreground hubs.
  function project(x,y,z){
    const u=x*cy+z*sy,v=z*cy-x*sy,d=v*cp+y*sp;
    const k=fit*1610/(1610-d);
    return {x:u*k,y:(y*cp-v*sp)*k,z:d,k};
  }
  function ring(r,start,end,tilt,turn,z=0,n=52){
    const out=[],cb=cos(tilt),sb=sin(tilt),ct=cos(turn),st=sin(turn);
    for(let i=0;i<=n;i++){
      const a=mix(start,end,i/n),x=cos(a)*r,y=sin(a)*r;
      out.push(project(ct*x-st*y*cb,st*x+ct*y*cb,z+y*sb));
    }
    return out;
  }
  function particle(i){
    const [x,y,z,phi]=dust[i],angle=phi+clock*(.26+z*.51);
    return project(cos(angle)*(86+z*106),y*244+8*sin(angle),sin(angle)*145+x*80);
  }
  function spindle(age,build,linked,failed){
    const start=ease(age/.56),scale=.54+.46*start,alive=start*(1-ease(build*1.7));
    const a=clock*1.18,h=122*scale;
    c.save();c.translate(0,-18);
    glow(0,0,232,blue,.59*alive);
    // Inclined meridians pass through the core. Paint the far arcs first.
    const rings=[];
    for(let j=0;j<3;j++){
      const radius=h*(1+j*.116);
      const points=ring(radius,0,tau,.81+.32*sin(a+j*1.84),a*(j===1?-.39:.26)+j*1.89);
      for(let i=0;i<52;i+=2){
        if((i+4*j)%26===0)continue;
        rings.push({path:points.slice(i,i+3),d:points[i+1].z,j});
      }
    }
    const arc=o=>stroke(o.path,o.j===1?gold:ice,o.d>0?3.4:2,alive*(o.d>0?.88:.38));
    rings.filter(o=>o.d<0).forEach(arc);
    const points=[project(0,-79*scale,0),project(0,79*scale,0)];
    for(let j=0;j<5;j++){
      const t=a+j*tau/5;
      points.push(project(cos(t)*64*scale,0,sin(t)*64*scale));
    }
    const faces=[];
    for(let j=0;j<5;j++)for(let v=0;v<=1;v++){
      const face=[points[v],points[2+j],points[2+(j+1)%5]];
      faces.push({face,z:face[1].z+face[2].z});
    }
    faces.sort((l,r)=>l.z-r.z);
    for(const {face,z} of faces)stroke(face,ice,2.1,alive*(.43+.4*clamp(z/85)),true,z>0?'#29ffe640':'#2468ac31');
    for(const p of points)dot(p,3.8,ice,alive);
    glow(0,0,78,mint,alive);dot({x:0,y:0},7,'white',alive);
    rings.filter(o=>o.d>=0).forEach(arc);
    for(let j=0;j<3;j++){
      const t=a*(j===1?-1:1)+j*2.08;
      const p=ring(h*(1+j*.116),t,t,.81+.32*sin(a+j*1.84),a*(j===1?-.39:.26)+j*1.89,0,1)[0];
      glow(p.x,p.y,31,j===1?gold:ice,.9*alive);dot(p,5.2,'#eeffff',alive);
    }
    c.restore();
    for(let i=0;i<dust.length;i++){
      const p=particle(i);
      dot(p,(1.2+dust[i][2]*1.3)*p.k,i%8?ice:gold,alive*(.45+.32*sin(a*2+i)));
    }
    const label=failed?'НЕТ СВЯЗИ  /  ПОВТОРИТЬ':age<.98?'ЗАПУСК EVO-5':linked?'СБОРКА УЗЛОВ':'СИНХРОНИЗАЦИЯ';
    text(label,0,177,30,failed?gold:ice,alive);
    for(let i=0;i<7;i++){
      const p=project((i-3)*20,205,-4);
      dot(p,3.5,mint,alive*(.2+.76*max(0,cos(i*.75-a*4))));
    }
  }
  function plate(z,w,h){
    const cut=31;
    return [[-w+cut,-h],[w,-h],[w,h-cut],[w-cut,h],[-w,h],[-w,-h+cut]].map(([x,y])=>project(x,y,z));
  }
  function backdrop(k,link,transfer=0){
    if(!k)return;
    const hull=plate(-106,444,226),front=plate(-53,442,223);
    const tint=c.createLinearGradient(-400,-180,375,206);
    tint.addColorStop(0,'#0c3f52eb');tint.addColorStop(.31,'#031928ed');
    tint.addColorStop(.72,'#07162bea');tint.addColorStop(1,'#193247e0');
    stroke(hull,'#71e8ff99',2.4,k,true,tint);
    c.save();c.clip();
    glow(-290,55,310,blue,.22*k);glow(225,-12,248,gold,.12*k);
    // A dotted polar relief, in depth behind the suspended network.
    for(let j=0;j<11;j++){
      const ridge=[];
      for(let i=0;i<=36;i++){
        const x=i*26-468;
        const y=120+j*10+sin(x*.012+j*.2+clock*.31)*25+15*cos(x*.021-clock*.28)
          -74*Math.exp(-((x-211-j*6)**2)/9800)-37*Math.exp(-((x+247+j*9)**2)/6120);
        const p=project(x,y,-103+4*j);
        if((i+j)%2===0)dot(p,1.8,ice,k*.54);
        ridge.push(p);
      }
      stroke(ridge,blue,1.5,k*(.29-j*.014));
    }
    for(const [x,y,z,p] of dust){
      const q=project(x*968,y*524+sin(p+clock*.29)*7,z*87-124);
      dot(q,1+1.32*z,ice,k*(.32+.18*sin(p+clock)));
    }
    c.restore();
    for(let j=0;j<hull.length;j++)stroke([hull[j],front[j]],mint,2.5,k*.68);
    stroke(front,ice,1.7,k*.65,true);
    for(const [i,j] of [[0,1],[3,4]]){
      const u=front[i],v=front[j];
      stroke([u,{x:mix(u.x,v.x,.14),y:mix(u.y,v.y,.14)}],mint,4.5,k);
    }
    k*=1-transfer;
    if(!k)return;
    const name=project(-402,-185,-46),status=project(402,-185,-46);
    text('EVO-5',name.x,name.y,31,mint,k,'left');
    text(link===false?'АВТОНОМНО':link===null?'ПРИЁМ…':'EVO-NET',status.x,status.y,22,link===false?gold:ice,k,'right');
    if(!link)return;
    for(let i=0;i<4;i++){
      c.globalAlpha=k*(.4+i*.18);c.fillStyle=ice;c.fillRect(status.x-130+8*i,status.y+7-i*4,5,5+i*4);
    }
  }
  // Rasterise glow and the actual ten-by-ten terminal symbols only once.
  const stamps=new Map();
  function hub(node){
    const color=node.warm?gold:ice;
    const key=node.bits.join('.')+color;
    if(stamps.has(key))return stamps.get(key);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=148;
    const g=canvas.getContext('2d');
    g.drawImage(aura[color],0,0,148,148);g.translate(74,74);
    g.fillStyle=node.warm?'#442820':'#063557';g.beginPath();g.arc(0,0,32,0,tau);g.fill();
    g.strokeStyle=color;g.lineWidth=3.5;g.stroke();
    g.lineWidth=2.4;
    for(let i=0;i<3;i++){g.beginPath();g.arc(0,0,39,i*tau/3,i*tau/3+.97);g.stroke();}
    g.fillStyle=node.warm?'#fff2ca':'#ddffff';
    node.bits.forEach((mask,y)=>{for(let x=0;x<10;x++)if(mask&(512>>x))g.fillRect(x*3.4-17,y*3.4-17,3.5,3.5);});
    stamps.set(key,canvas);return canvas;
  }
  function constellation(graph,k,link,transfer){
    const net=ease(k*2),ink=ease((k-.4)/.6)*(1-ease(transfer*2));
    // The rear plane unfolds from a single vertical slice. The leading
    // edges of the scan extinguish as the anchors reach their final depths.
    if(net<1){
      const edge=net*487;
      c.save();c.beginPath();c.rect(-edge,-260,2*edge,520);c.clip();
      backdrop(net,link,transfer);
      for(const x of [-edge,edge]){
        const v=212*ease(k*5);
        stroke([{x,y:-v},{x,y:v}],ice,4,.72*sin(net*PI));
        glow(x,0,66,mint,.7*sin(net*PI));
      }
      c.restore();
    }else backdrop(1,link,transfer);
    const nodes=graph.nodes.map((node,i)=>{
      const lift=ease((k-(i%3)*.075)/.85);
      const x=(node.x-.5)*742+6*sin(clock*.71+i*1.4);
      const y=(node.y-.5)*335-5+6*cos(clock*.85+i*2.85);
      const z=depth[i%depth.length]+18*sin(clock*.68+i*4.29);
      const X=x*lift,Y=y*lift-22*(1-lift)-65*sin(lift*PI),Z=z*lift;
      const home=project(x,y,-68),p=project(X,Y,Z),base=project(X,Y,Z-34*lift);
      return {...p,node,home,base,i,lift,color:node.warm?gold:ice};
    });
    // Give the live buttons the exact projected optical centres before
    // sorting for occlusion. The connector endpoints use these same points.
    const pins=nodes.map(p=>({x:p.x+480,y:p.y+260,d:67*p.k*p.lift,z:p.z}));
    if(transfer===1)return pins;
    if(k<1){
      for(let i=0;i<dust.length;i++){
        const p=particle(i),q=nodes[i%nodes.length],s=ease(k*1.27-i%6*.05);
        dot({x:mix(p.x,q.x,s),y:mix(p.y,q.y,s)},2.4,q.color,1-s);
      }
    }
    for(const p of nodes){
      const h=p.home;
      c.globalAlpha=ink*.42;c.strokeStyle=p.color;c.lineWidth=2.2;
      c.beginPath();c.ellipse(h.x,h.y,20,7,0,0,tau);c.stroke();
      stroke([p,h],p.color,3,ink*.4);
    }
    for(const [i,j] of graph.edges){
      const p=nodes[i],q=nodes[j];
      const alpha=(1-transfer)*net*min(p.lift,q.lift),u=(clock*.29+i*.37)%1;
      const hot={x:mix(p.x,q.x,u),y:mix(p.y,q.y,u)};
      stroke([p,q],p.color,10,alpha*.10);
      stroke([p,q],p.color,2.8,alpha*.85);
      glow(hot.x,hot.y,21,p.color,alpha);dot(hot,4,'#ffffff',alpha);
    }
    nodes.sort((l,r)=>l.z-r.z);
    for(const p of nodes){
      // Each hub is a short glass cylinder with a recessed rear rim.
      // Its end cap turns with the perspective while the name faces the eye.
      const size=138*p.k*p.lift;
      if(size<1)continue;
      const rx=cy+sy*(p.x/1610),ry=cp+sp*(p.y/1610);
      const side=sy*sp;
      c.save();
      c.translate(p.base.x,p.base.y);c.transform(rx,side,0,ry,0,0);
      c.globalAlpha=(1-transfer)*p.lift*.77;c.lineWidth=2.2;c.strokeStyle=p.color;
      c.fillStyle=p.node.warm?'#975323':'#0a6892';
      c.beginPath();c.arc(0,0,size*.216,0,tau);c.fill();c.stroke();
      c.restore();
      c.save();c.translate(p.x,p.y);c.transform(rx,side,0,ry,0,0);
      c.globalAlpha=(1-transfer)*p.lift;c.drawImage(hub(p.node),-size/2,-size/2,size,size);
      c.restore();
    }
    for(const p of nodes){
      const name=p.node.label;
      const col=p.node.warm?'#ffebc6':'#dbfaff';
      const lines=name.length>17?name.split(' '):[name];
      const y=min(238-(lines.length-1)*24,p.y+39*p.k+16);
      for(let j=0;j<lines.length;j++){
        const s=lines[j],w=min(215,15*s.length+12);
        const x=max(-465+w/2,min(465-w/2,p.x));
        c.globalAlpha=ink*.84;c.fillStyle='#061326';c.fillRect(x-w/2,y+24*j-12,w,25);
        text(s,x,y+24*j,23.5,col,ink,'center',w-5);
      }
    }
    return pins;
  }
  return function render(t,build,graph,fx,angle,panX,panY,failed,link=true,transfer=0,straighten=0){
    clock=fx?t:1.75;
    const yaw=.20-.37*angle+(fx ? .20*panX+.043*sin(clock*.62) : 0);
    const pitch=-.19+(fx ? .11*panY+.028*cos(clock*.73) : 0);
    cy=cos(yaw*(1-straighten));sy=sin(yaw*(1-straighten));
    cp=cos(pitch*(1-straighten));sp=sin(pitch*(1-straighten));
    // Bound the near corners at extreme angles, without cropping the pane.
    fit=1;
    for(const p of [...plate(-106,444,226),...plate(-53,442,223)]){
      fit=min(fit,471/Math.abs(p.x),252/Math.abs(p.y));
    }
    c.setTransform(surface.width/960,0,0,surface.height/520,surface.width/2,surface.height/2);
    c.clearRect(-481,-261,962,522);c.lineJoin='round';
    const pins=build>0&&graph?constellation(graph,build,link,transfer):null;
    if(build<.60)spindle(fx?t:2.1,build,!!graph,failed);
    return pins;
  };
};

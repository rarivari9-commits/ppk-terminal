// The fallback desk is photographed. Work in its 1920 × 1080 coordinates,
// sharing faces, slot order and motor phases with the three-dimensional desk.
window.makeDiskCanvas = function makeDiskCanvas(ctx) {
  'use strict';
  const {volumes:defaults,faces,foilInk}=window.PPKDiskModel;
  let volumes=window.PPKDiskDrive?.state?.()?.volumes||defaults;
  let prints=faces(volumes),multi=false,revision=0;
  const X=1197,Y=636,slope=.037,step=57,first=30;
  const scale=.85,left=1197,bottom=637,driveX=921,driveY=556;
  const boxes={};
  function box(id,x,y,w,h){
    boxes[id]=[left+scale*(x-X),bottom+scale*(y-Y),w*scale,h*scale];
  }
  box('disks',X-8,Y-65,185,76);
  box('floppy',driveX,driveY,143,24);
  defaults.forEach((v,i)=>box('disk-'+i,X-3+i*step,Y-63+(i*step+first)*slope,step,67));
  box('disk-prev',X-24,Y-50,18,35);
  box('disk-next',X+170,Y-43,18,35);
  const mix=(a,b,k)=>a+(b-a)*k;
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  function rect(g,x,y,w,h,r,color){
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
  }
  function poly(g,color,...p){
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.closePath();g.fillStyle=color;g.fill();
  }
  function metal(g,x,y,w,h,...colors){
    const fill=g.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));
    return fill;
  }
  function text(g,s,x,y,size,color,w){
    g.fillStyle=color;g.font='bold '+size+'px monospace';g.textAlign='center';g.textBaseline='middle';
    g.fillText(s,x,y,w);
  }
  function screw(g,x,y,r){
    rect(g,x-r,y-r,r*2,r*2,r,'#0c0d0b');
    rect(g,x-.8*r,y-.85*r,1.6*r,1.6*r,.8*r,metal(g,x,y-r,0,r*2,'#fff0c1','#b39361','#3a2f1e'));
    g.save();g.translate(x,y);g.rotate(-.64);
    rect(g,-.68*r,-.14*r,1.36*r,.28*r,.1,'#2d2920');g.restore();
  }

  // Cache the metalwork at inspection resolution. A source-atop wash
  // darkens the shell and lettering together, keeping the desktop opaque.
  function layer(x,y,w,h,paint){
    const c=document.createElement('canvas'),density=6;
    c.width=w*density;c.height=h*density;
    const g=c.getContext('2d');g.scale(density,density);g.translate(-x,-y);
    paint(g);
    return dest=>dest.drawImage(c,x,y,w,h);
  }
  function backing(g){
    // Left cheek and folded rear panel, including the three empty recesses.
    poly(g,'#29281f',-8,-61,1,-57,2,1,-8,-14);
    rect(g,-9,-64,177,49,2.4,metal(g,0,-64,0,49,'#c7b790','#5b604a','#35382b','#191d16'));
    rect(g,-8.7,-63,176.4,49,2.2,metal(g,-8,-63,165,15,'#555748','#404737','#595840'));
    g.save();g.transform(1,0,.135,1,0,0);
    for(let i=0;i<3;i++){
      const x=i*step+first;
      rect(g,x-27,-60.5,54,51,2,'#8e8d6a');
      rect(g,x-27,-61.1,54,51,2,'#11150f');
      rect(g,x-26,-59,52,48,1.5,metal(g,x,-59,0,48,'#232519','#383b2d','#11130f'));
      for(let j=0;j<5;j++){
        rect(g,x-19,-55+j*1.72,38,.68,.33,'#141711');
        rect(g,x-19,-54.32+j*1.72,38,.29,.12,'#b3a87863');
      }
      rect(g,x-22,-43,44,21,1,'#141511');rect(g,x-21.6,-42.6,43.2,20.2,.8,'#32382c');
      for(const d of [-17,17]){
        rect(g,x+d-1.6,-40,3.2,15,1.4,'#666951');
        rect(g,x+d-1.6,-40.5,3.2,15,1.4,'#181e15');
      }
      rect(g,x-5,-42.6,10,15,1,'#181e15');
      rect(g,x-4,-42.6,8,14,.7,metal(g,x,-42.6,0,14,'#32382c','#7f816a','#434633','#928970'));
      rect(g,x-24,-15,48,4,1,'#111411');
    }
    g.restore();
    poly(g,'#202319',-7,-14,168,-14,175,-5,2,-5);
    // Stamped ribs rise from the divider, with a warm backlit edge.
    for(let i=0;i<4;i++){
      const x=1.5+i*step;
      poly(g,'#191b15',x-9,-62,x-7,-62,x+1,-9,x-1,-9);
      poly(g,'#80785a',x-9,-62,x-8.5,-63,x-1,-10,x-1,-9);
    }
  }
  function lip(g){
    for(let i=0;i<4;i++){
      const x=1.5+i*step;
      poly(g,'#26281e',x-5,-35,x-3,-35,x+1,-11,x+1,-3,x-1,-3);
      poly(g,'#a3956b',x-5,-35,x-4,-35.6,x+.4,-12,x,-10);
    }
    // Folded toe with a shallow trough to catch a slipped disk.
    poly(g,'#141610',-5,-14,172,-12,178,6,3,6);
    poly(g,'#3a3523',1,-3,173,-3,177,4,5,4);
    poly(g,'#181811',4,-2,171,-2,175,2,6,2);
    rect(g,2,3.8,177,3.2,1.1,'#11130d');
    rect(g,2,3.3,177,2,1,metal(g,0,3.3,0,2,'#9b8b67','#3b3e31','#282a20'));
    for(const x of [1,174])poly(g,'#514f37',x-1,-9,x+1,-9,x+4,4,x+2,4);
    rect(g,0,-11,175,12.5,1.6,'#191a13');
    rect(g,0,-11.6,175,11.3,1.6,metal(g,0,-11.6,0,11.3,'#c4b085','#515543','#393b2e','#262b22'));
    for(let i=0;i<3;i++){
      const x=first+i*step,v=volumes[i];
      rect(g,x-18,-10,36,8.8,.7,'#72694f');
      rect(g,x-18,-10.25,36,8.6,.7,'#181811');
      if(v){
        rect(g,x-17,-9.6,34,7.3,.5,v.foil);
        text(g,v.serial,x,-5.7,5.6,foilInk(v.foil),13);
        for(let j=0;j<4;j++)for(const d of [-1,1])
          rect(g,x+(8+j*1.65)*d,-7.55,.6,3,.14,'#32382c81');
      }
      for(const j of [-23,23])screw(g,x+j,-6,1.48);
    }
    // Small abrasions on the exposed return.
    for(let j=0;j<71;j++){
      rect(g,(j*j*17)%173,-11.55+(j*19%7)*.09,.4+j%4,.17,0,j%2?'#f8eaca86':'#392f1791');
    }
  }
  function drive(g){
    rect(g,0,0,143,16,1.7,'#10110e');
    rect(g,.3,.2,142.4,14.7,1.5,metal(g,0,0,0,15,'#777366','#404239','#2f302b','#272720'));
    rect(g,2,1.1,139,12.6,1.3,'#242622');
    for(let j=1.5;j<14;j+=1.38)rect(g,3,j,137,.7,.25,'#4e4e41');
    rect(g,17,2,101,11,1.18,'#615f51');
    rect(g,17,1.35,101,11.15,1.18,'#1b1c19');
    rect(g,19,3.8,97,7.2,.72,metal(g,0,4,0,7,'#090a09','#050504','#22241f'));
    rect(g,33,3,69,8.4,.85,'#0c0d0b');
    rect(g,40.5,5.1,55,5,.7,'#050504');
    rect(g,6,2.6,9,10.2,.6,'#292c26');
    text(g,'HD',10.5,6,4.7,'#d7cdb5',7.4);
    rect(g,7,9,7,3,.7,'#0f100d');
    rect(g,120,4.3,16,7.6,.7,'#111410');
    screw(g,3.5,7.75,1.5);screw(g,139.5,7.75,1.5);
  }
  let back,front,fascia,roller;
  // The desk is mostly stationary. Retain the three lit pieces between
  // frames, and repaint just the pieces whose light, disk or pose changed.
  function surface(w,h){
    const density=6;
    const c=document.createElement('canvas');
    c.width=w*density;c.height=h*density;
    const g=c.getContext('2d');
    let cached,level;
    return function(x,y,light,key,paint,afterWash){
      if(key===null||cached!==key||level!==light){
        g.setTransform(density,0,0,density,-x*density,-y*density);
        g.clearRect(x,y,w,h);
        paint(g);
        if(light<1){
          g.globalCompositeOperation='source-atop';g.fillStyle='#020404';g.globalAlpha=1-light;
          g.fillRect(x,y,w,h);g.globalAlpha=1;g.globalCompositeOperation='source-over';
        }
        if(afterWash)afterWash(g,light);
        level=light;cached=key;
      }
      ctx.drawImage(c,x,y,w,h);
    };
  }
  const recessed=surface(147,31),cabinet=surface(224,118);
  const ledge=surface(191,56),shuttle=surface(90,81);
  function driveBody(ctx,s,hover){
    ctx.save();ctx.transform(1,.062,0,1,driveX,driveY);
    (fascia??=layer(-1,-1,145,18,drive))(ctx);
    const p=s.progress;
    const push=s.next?smooth((p-.106)/.013)-smooth((p-.13)/.024):0;
    ctx.translate(0,push*.64);
    rect(ctx,121,5.35,14,5.8,.68,'#65583e');
    rect(ctx,121,4.94,14,5.48,.65,metal(ctx,121,5,0,5,'#eee4c6',hover?'#ffe9b2':'#b2a884'));
    rect(ctx,126,8.53,4,.58,.14,'#24271f');
    poly(ctx,'#24271f',126,8,128,5.8,130,8);
    ctx.restore();
  }
  function lamp(s){
    const busy=s.reading||s.next&&((s.progress>.106&&s.progress<.16)||s.progress>.819);
    if(!s.powered&&!busy)return;
    const blink=busy&&Math.sin(s.time*34)>-.45;
    rect(ctx,driveX+7.8,driveY+10.12,5.45,1.45,.41,blink?'#ffbe71':'#995337');
  }
  function carrier(ctx,v,x,y,turn,length=1,tilt=0,light=null){
    // The top edge remains at the rollers as the shutter goes in first.
    const face=prints[v.id],h=54*length;
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
    ctx.transform(1,mix(.062,slope,turn),mix(-.058,.135,turn),mix(.29,.974,turn),0,0);
    if(light!==null){
      // Re-expose only the label and inlays after shading the whole tray,
      // including while it passes under the drive bezel.
      ctx.scale(50.5/face.width,54/face.height);
      ctx.translate(-face.width/2,(length-1)*face.height);
      const top=(1-length)*face.height;
      function ink(x,y,w,bottom,bias){
        if(bottom<=top||light>=bias)return;
        const start=Math.max(y,top),height=bottom-start;
        ctx.globalAlpha=(bias-light)/(1-light);
        ctx.drawImage(face,x,start,w,height,x,start,w,height);
      }
      ink(73,256,422,522,.45);
      ink(34,277,13,449,.86);ink(521,277,13,449,.86);
      ctx.restore();return;
    }
    rect(ctx,-25.1,h-1,50.2,1.8+6*(1-turn),.65,'#111515');
    rect(ctx,-20,h+.32,40,.49+(1-turn)*2.1,.2,v.foil);
    if(length>.001){
      ctx.drawImage(face,0,(1-length)*face.height,face.width,length*face.height,-25.25,0,50.5,h);
      const sheen=metal(ctx,-25,0,46,h,'#ffdea02b','#715d3a08','#1e120c40');
      poly(ctx,sheen,-25,0,20,0,25,Math.min(h,5),25,h,-25,h);
    }
    ctx.restore();
  }
  function magazine(ctx,s,light){
    if(!multi)return;
    const flip=s.flip||0;
    ctx.save();ctx.transform(1,slope,0,1,X,Y);
    for(const dir of [-1,1]){
      ctx.save();ctx.translate(dir<0?-14:178,-32);ctx.scale(dir,1);
      const hot=s.hover===(dir<0?'prev':'next');
      rect(ctx,-8,-16,16,32,1.8,metal(ctx,0,-15,0,32,'#948563','#54563e','#232719'));
      rect(ctx,-6.5,-12.5,13,25,1.3,'#161914');
      for(const y of [-14,14])screw(ctx,0,y,1);
      ctx.translate(0,Math.abs(flip)*.7);
      rect(ctx,-5.7,-11,11.4,22,1.1,'#987850');
      rect(ctx,-5.4,-10.7,10.8,21.4,1,'#314137');
      for(const y of [-9,-7.7,7.7,9])rect(ctx,-3,y,6,.47,.12,'#8c9275');
      ctx.globalAlpha=1-light;
      rect(ctx,-8,-16-Math.abs(flip)*.7,16,32,1.8,'#020404');
      ctx.globalAlpha=1;
      poly(ctx,hot?'#ffefb5':'#b6b185',-3,-5,2.7,0,-3,5,-3,2.5,-.4,0,-3,-2.5);
      ctx.restore();
    }
    if(flip){
      ctx.transform(1,0,.135,1,0,0);
      roller??=layer(0,-54,54,54,g=>{
        rect(g,0,-52,54,52,.2,'#30392e');
        for(let j=0;j<20;j++){
          rect(g,0,-2.6*j,54,.43,.08,'#161a14');
          rect(g,0,-2.6*j-.65,54,.22,.08,'#667055');
        }
        rect(g,0,-53,54,2.2,.36,'#877f60');
      });
      for(let i=0;i<3;i++){
        const y=smooth(Math.abs(flip)*1.26-.13*(1+(flip>0?i-1:1-i)));
        if(!y)continue;
        ctx.save();ctx.translate(i*step+first-27,-10);ctx.scale(1,y);roller(ctx);
        ctx.globalAlpha=1-light;ctx.fillStyle='#020404';ctx.fillRect(0,-53,54,53);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function drop(x,y,rx,ry,alpha){
    ctx.save();ctx.translate(x,y);ctx.transform(rx,rx*slope,0,ry,0,0);
    const gradient=ctx.createRadialGradient(0,0,.25,0,0,1);
    gradient.addColorStop(0,'#080603');gradient.addColorStop(1,'#08060300');
    ctx.fillStyle=gradient;ctx.globalAlpha*=alpha;ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const heights=[0,0,0];
  let last=0,moving=false;
  function draw(s,light,warm,selected,effects) {
    const page=s.volumes||defaults;
    multi=s.pages>1;
    if(page!==volumes){
      volumes=page;prints=faces(page);front=null;revision++;heights.fill(0);
    }
    const p=s.next?s.progress:0,returning=p<.46,travel=s.next&&(returning?s.id:s.next);
    const seated=s.next?null:s.id;
    const dt=Math.max(.001,Math.min(.06,s.time-last));last=s.time;moving=false;
    ctx.save();ctx.translate(left,bottom);ctx.scale(scale,scale);ctx.translate(-X,-Y);
    const hover=selected==='floppy';
    recessed(driveX-2,driveY-2,light,s.next&&p>.106&&p<.154?null:hover,g=>driveBody(g,s,hover));
    lamp(s);
    drop(X+79,Y-4,124,21,.93);
    drop(X+96,Y+6,115,8,.95);
    if(warm)drop(X+61,Y+6,121,15,.58*warm);
    ctx.save();ctx.transform(1,slope,0,1,X,Y);
    poly(ctx,'#100a069e',-4,-12,175,-9,180,7,-4,9,-14,0);
    ctx.restore();
    // The photographed lantern stands behind the steel back. Keep its
    // highlight on the upper edge and only reflected light on the paper.
    const trayLight=Math.max(.058,Math.min(.87,light-warm*.14));
    for(let i=0;i<volumes.length;i++){
      const v=volumes[i];
      const lift=s.hover===v.id&&!s.next&&!s.flip&&v.id!==seated?1:0;
      heights[i]=effects?mix(heights[i],lift,1-Math.exp(-23*dt)):lift;
      if(Math.abs(heights[i]-lift)<.004)heights[i]=lift;
      else moving=true;
    }
    const key=moving?null:[revision,travel||seated,s.hover,warm,selected==='disks'].join('/');
    function pocketDisks(g,light){
      volumes.forEach((v,i)=>{
        if(v.id===seated||v.id===travel)return;
        const x=first+i*step;
        carrier(g,v,X+x-8,Y-60+x*slope-5*heights[i],1,1,0,light);
      });
    }
    cabinet(X-28,Y-100,trayLight,key,ctx=>{
      ctx.save();ctx.transform(1,slope,0,1,X,Y);
      (back??=layer(-10,-65,183,68,backing))(ctx);
      ctx.restore();
      pocketDisks(ctx,null);
    },(ctx,light)=>{
      ctx.save();ctx.transform(1,slope,0,1,X,Y);
      ctx.globalAlpha*=selected==='disks'?.82:.61*warm;
      rect(ctx,-7,-64,172,.72,.28,'#ffd895');
      ctx.restore();
      pocketDisks(ctx,light);
    });
    function rail(){
      magazine(ctx,s,trayLight);
      ledge(X-9,Y-40,trayLight,revision,ctx=>{
        ctx.save();ctx.transform(1,slope,0,1,X,Y);
        (front??=layer(-7,-37,187,45,lip))(ctx);ctx.restore();
      },(ctx,light)=>{
        if(light>=.26)return;
        ctx.save();ctx.transform(1,slope,0,1,X,Y);
        ctx.beginPath();
        for(let i=0;i<volumes.length;i++)ctx.rect(first+i*step-17,-9.6,34,7.3);
        ctx.clip();ctx.globalAlpha=(.26-light)/(1-light);
        front(ctx);ctx.restore();
      });
    }
    const index=volumes.findIndex(v=>v.id===(travel||seated));
    if(index>=0){
      const x=first+index*step;
      const out=returning?.31*smooth((p-.127)/.033)+.69*smooth((p-.157)/.041)
        :1-.46*smooth((p-.77)/.07)-.54*smooth((p-.84)/.06);
      const cross=returning?smooth((p-.198)/.188):1-smooth((p-.56)/.21);
      const lift=returning?1-smooth((p-.386)/.068):smooth((p-.46)/.1);
      const flying=Math.sin(cross*Math.PI);
      const dx=mix(driveX+68,X+x-8,cross);
      const dy=mix(driveY+11.5,Y-60+x*slope-32*lift,smooth((dx-1125)/(X+x-1133)))+8*flying;
      if(cross<1)rail();
      if(out>0)drop(dx+2,mix(driveY+20+17*out,Y-1,cross),31+17*flying,6+7*flying,.72-.26*flying);
      const render=(g,level=null)=>carrier(g,volumes[index],dx,dy,smooth((cross-.28)/.72),out,
        flying*(returning?-.13:.11),level);
      shuttle(dx-43,dy-9,mix(light,trayLight,cross),s.next?null:revision+'/'+seated,render,render);
      if(cross===1)rail();
    }else{
      const inserted=!s.next||p<.127?s.current:p>=.9?s.incoming:null;
      if(inserted){
        const dx=driveX+68,dy=driveY+11.5;
        shuttle(dx-43,dy-9,light,revision+'/tail/'+inserted.id,g=>{
          carrier(g,inserted,dx,dy,0,0);
        });
      }
      rail();
    }
    ctx.restore();
  }
  function hit(x,y,pad,choosing){
    x=X+(x-left)/scale;y=Y+(y-bottom)/scale;pad/=scale;
    const dy=y-Y-(x-X)*slope;
    if(multi&&dy>=-50-pad&&dy<=-14+pad){
      if(x>=X-24-pad&&x<X-5)return choosing?'disk-prev':'disks';
      if(x>=X+170&&x<=X+188+pad)return choosing?'disk-next':'disks';
    }
    if(x>=X-8-pad&&x<X+175+pad&&dy>=-64-pad&&dy<=7+pad){
      if(!choosing)return 'disks';
      const i=Math.max(0,Math.min(2,Math.floor((x-X+3)/step)));
      return 'disk-'+i;
    }
    return choosing?'disk-close':null;
  }
  return {draw,hit,box:id=>boxes[id],moving:()=>moving};
};

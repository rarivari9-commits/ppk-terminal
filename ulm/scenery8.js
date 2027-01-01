"use strict";
const rand=i=>Math.abs(Math.sin(i*7919.6281)*357.31)%1;
function glow(x,y,r,c,a=1){
 const gd=ctx.createRadialGradient(x,y,0,x,y,r);gd.addColorStop(0,c);gd.addColorStop(1,c.slice(0,7)+'00');
 ctx.save();ctx.globalAlpha*=a;ctx.fillStyle=gd;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()
}
function oval(x,y,w,h,c){ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function poly(pts,c,b,stroke=0){
 ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);ctx.closePath();
 if(stroke){ctx.lineJoin='round';ctx.strokeStyle=b;ctx.lineWidth=stroke;ctx.stroke()}
 ctx.fillStyle=c;ctx.fill();
}
function text(str,x,y,size,c='#fff',align='center',border=0,ang=0,font='OS'){
 ctx.save();ctx.translate(x,y);ctx.transform(1,0,ang,1,0,0);
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=size+'px '+font+', Arial, sans-serif';
 if(border){ctx.lineWidth=border;ctx.lineJoin='round';ctx.strokeStyle='#070311';ctx.strokeText(str,0,0)}
 ctx.fillStyle=c;ctx.fillText(str,0,0);ctx.restore();
}
function beam(x,y,b,angle,w,alpha){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 const g=ctx.createLinearGradient(0,0,0,b);
 g.addColorStop(0,'rgba(200,225,255,'+alpha+')');g.addColorStop(1,'#58aeff00');
 poly([-4,0,5,0,w,b,-w,b],g);ctx.restore()
}
function initStage(){
 try{glStage=createStage3D(imgs)}catch(e){glStage=null;console.warn('Автономная сцена',e)}
}
// Canvas projector for devices with WebGL disabled.
function backupStage(t,b,K,E,D,rig){
 const ph=vertical?bh*.55:bh;
 const im=practice?imgs.garage:imgs.club,h=ph,w=Math.max(bw,h*im.width/im.height),x=(W-w)*.5,y=-py0;
 box(-px0,-py0,bw,bh,'#0a0719');ctx.drawImage(im,x,y,w,h);
 if(practice)return;
 ctx.save();ctx.translate(W/2,y);ctx.scale(ph/900,ph/900);
 const run=reduce?0:b,span=bw*450/ph;
 // Real perspective for the LED tiles and recessed bank of spotlights.
 function xyz(x,y,z){return [x*690/z,380-y*690/z]}
 function ray(x,y,x2,y2,width,color){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 const hot=rig?rig.R:Math.sin(run*.13)>.05?'#ff6023':'#ff2460',cool=rig?rig.L:Math.sin(run*.14)>.05?'#44e3ff':'#876aff';
 const lights=[];
 box(-span,0,span*2,608,'rgba(9,5,32,'+(.34-.18*E-.05*K)+')');
 for(let row=2;row>=0;row--){
  let z=8.5+row*3.1;
  const point=(i,a)=>xyz(i*.9,2.77+row*1.04+(.48+.23*E)*Math.cos(i*.47+row*1.86-run*.56+.1*a),z+1.50*a);
  const N=Math.ceil(span*z/620)+2;
  for(let i=-N;i<N;i++){
   const lt=point(i,0),rt=point(i+.94,0),rb=point(i+.94,1),lb=point(i,1);
   const v=Math.sin(i*.27+row*.89-run*.75);
   const col=v>.12?cool:hot;
   ray(lt[0],0,...lt,3,'#141027');ray(lt[0]+1.5,0,...lt,1,'#655987');
   poly([...lt,...rt,...rb,...lb],col,'#090515',5);
   poly([...lt,...rt,...rb,...lb],'rgba(4,4,36,'+(.73-.38*Math.abs(v)-.1*K-.12*E)+')');
   for(let q=1;q<=4;q++){
     const a=point(i+.188*q,0),d=point(i+.188*q,1);
     ray(...a,...d,1.25,'#06021c5a')
   }
   ray(...lt,...rt,3,col);
   if(i%3===0&&row!==1){
    const l=point(i+.51,1);lights.push([l[0],l[1],col,i*2.7+row]);
    box(l[0]-12,l[1]-3,24,16,'#08051b');box(l[0]-8,l[1]+8,16,5,'#ffffe9')
   }
  }
 }
 ctx.globalCompositeOperation='lighter';
 for(let [x0,y0,color,i] of lights){
    const a=run*.18+i;glow(x0,y0+10,46+14*K,color,.63+K*.28);
    glow(x0,y0+10,16,'#fafaff',.82);
    beam(x0,y0+12,610,Math.sin(a)*.59+.40*x0/span,54,.072+.09*E+.08*K+.09*D)
 }
 for(let s of [-1,1]){
    let c=s<0?cool:hot,ox=s*span*.8;
    glow(ox,385,132,c,.53+.11*K);
    for(let i=0;i<5;i++){
      const tx=-s*span*(.71-.064*i),ty=214+53*Math.sin(run*.30+i*.16+s*.62)+i*33;
      ray(ox,385,tx,ty,3.8,c+'3a');ray(ox,385,tx,ty,1.42,c+'aa');
    }
    for(let j=0;j<2;j++){
      const px=s*(196+131*j),d=D*300+26*E+53*K;
      const v=ctx.createLinearGradient(0,529,0,529-d);
      v.addColorStop(0,'#ffd3a3');v.addColorStop(.24,c+'9a');v.addColorStop(1,c+'00');
      poly([px-9,529,px+9,529,px+51,529-d,px-43,529-d],v);glow(px,530,29+63*D,c,.7)
    }
    glow(s*span*.54,719,221,c,.11+.08*K);
 }
 const gradient=ctx.createLinearGradient(-span,0,span,0);
 gradient.addColorStop(0,cool);gradient.addColorStop(1,hot);
 for(let i=0;i<3;i++){
   ctx.globalAlpha=[.09,.22,.93][i];ctx.strokeStyle=gradient;ctx.lineWidth=[25,12,4][i]+2*K;
   ctx.beginPath();ctx.ellipse(0,730,span*.812,122,0,0,Math.PI*2);ctx.stroke();
 }
 ctx.globalAlpha=.7;ctx.setLineDash([6,13]);ctx.lineWidth=2;ctx.beginPath();
 ctx.ellipse(0,730,span*.864,130,0,0,Math.PI*2);ctx.stroke();ctx.restore()
}

function room(t,b,F){

 const K=F.kick,E=F.energy,D=F.drop;
 let scene;
 if(glStage){
   try{
    scene=glStage.render(Math.round(bw*pixel*glBudget),Math.round(bh*pixel*glBudget),t,b,K,E,D,practice,reduce,F.rig);
   }catch(e){glStage=null;console.warn('Canvas',e)}
 }
 if(scene)ctx.drawImage(scene,-px0,-py0,bw,bh);else backupStage(t,b,K,E,D,F.rig);
 if(!practice){
   Show6.paint(F,!!scene);
   drawPyro(t,b,F,!!scene);drawCrowd(t,b,F,!!scene);
   Show6.floor(F);Optics7.paint(F);
   F.droneLights=drones7(ctx,W,H,t,b,F,F.rig,reduce);
 }
 const h=vertical?bh*.55:bh,mid=vertical?238:449;
 const v=ctx.createLinearGradient(0,-py0,0,900+py0);
 v.addColorStop(0,'#03031680');v.addColorStop(.24,'#05011904');v.addColorStop(.68,'#02031800');v.addColorStop(1,'#06021acc');
 box(-px0,-py0,bw,bh,v);
 if(reduce)return;
 if(spec.key==='loud'&&t>=0){
   const quiet=Math.min(clamp((t-145.655)*1.6,0,1),clamp((157.655-t)*.93,0,1));
   const last=Math.min(1,Math.max(0,(t-266)*.35));
   ctx.save();ctx.globalAlpha=.28*quiet+.42*last;box(-px0,-py0,bw,bh,'#04051e');ctx.restore()
 }
 ctx.save();ctx.globalCompositeOperation='lighter';
 if(!practice){
   const cold=t>=97.655&&t<121.655||t>=181.655&&t<205.655;
   const hue=F.rig?F.rig.R:cold?'#27aeff':'#ff450b',opp=F.rig?F.rig.L:cold?'#fc291a':'#0ba9ff';
   // An additional layer of dust and shrapnel lives between the distant crowd and the dancers.
   for(let j=1;j<=82;j++){
    const depth=rand(j+306),u=(rand(348+j)+t*(.03+.086*depth)+100)%1;
    let x=bw*rand(j)-px0+16*depth*Math.sin(t*1.7+j),y=h*(.93-u)-py0;
    ctx.globalAlpha=(.23+.6*E)*Math.sin(u*3.14);box(x,y,1+2*depth,2+(3+8*K)*depth,j%3===0?opp:F.rig?hue:'#ff9752')
   }
   ctx.globalAlpha=1;
   glow(W/2,mid,h*.29,hue,.05+K*.069+D*.15);
   for(let j of [-1,1]){
     glow(W/2+j*bw*.4,mid+h*.08,h*.27,j===1?hue:opp,.04+K*.05+D*.10);
   }
   if(D>.002){
     const dist=1-Math.sqrt(D);
     for(let j=0;j<90;j++){
       const a=rand(j+37)*Math.PI*2,u=rand(j+56);
       const dx=Math.cos(a)*bw*.65,dy=Math.sin(a)*h*.72;
       let s=.065+(1.6*dist+.37*u)*(.61+u*.44),l=s+.07*u+.142*D;
       ctx.globalAlpha=Math.sqrt(D)*.84;
       poly([W/2+dx*s,mid+dy*s,W/2+dx*l+dy*.004,mid+dy*l-dx*.004,W/2+dx*l,mid+dy*l],j%4===0?'#fff5ba':j%2?opp:hue)
     }
   }
 }else{
    for(let i of [.21,.51,.74])glow(W*i,mid-h*.32,h*.17,'#ff7b32',.15+K*.2);
 }
 ctx.restore()
}

function paintRoom8(t,b,F,cam){
 if(cam.u<.688){
   ctx.save();
   if(cam.u){
     const u=cam.u,y=vertical?266:450;
     ctx.translate(W*.5-bw*.084*u,y-bh*.166*u);ctx.rotate(.104*u);
     ctx.scale(1+u*.415,1+u*.415);ctx.translate(-W*.5,-y)
   }
   room(t,b,F);ctx.restore()
 }
 if(cam.u)Fly8.deck(ctx,W,H,bw,bh,px0,py0,t,b,F,cam);
 // Let the moving floor yield to the brighter wall over a full phrase.
 // Keep this dimmer below the dancers, hit feedback and arrow targets.
 const veil=Fly8.returnGain(b);
 if(!practice&&!reduce&&veil){
   ctx.save();ctx.globalAlpha=veil*(.19+.108*F.kick);
   box(-px0,-py0,bw,bh,'#05071c');ctx.restore()
 }
}

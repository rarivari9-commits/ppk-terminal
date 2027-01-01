"use strict";
// Gelled spots, floor streaks and lens reflections share the lamp coordinates
// used by the lighting pass on the figures. Canvas coordinates are in stage units.
const Optics7=(()=>{
 const {max,min,sin,cos,abs,PI,exp}=Math;
 function flash(x,y,rx,ry,c,amount,core=false){
   if(amount<.007||rx<=0||ry<=0)return;
   ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,core?'#fffffb':c);
   g.addColorStop(.124,core?'#fdfaff':c+'c0');
   g.addColorStop(.32,c+'8d');g.addColorStop(.56,c+'42');g.addColorStop(1,c+'00');
   ctx.globalAlpha=Math.min(1,amount);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
   ctx.restore()
 }
 function rig(F){
   const f=F.rig;if(!f)return;
   const {beat,beatage,play,snap,light,hi,exposure,bank,b,surge,t}=f;
   const scale=bh*(vertical?.53:1)/900;
   const lamps=F.fixtures=[];
   const inView=play&&[0,6,11].includes((beat%16+16)%16)||F.rise>.3&&beat%8===6||
      !play&&beat>0&&beat%16===4;
   const peak=inView?min(1,(.58+snap*.29+surge*.45+F.rise*.14)*exposure)*exp(-((beatage-.06)**2)/.013):0;
   const atSide=(((beat>>3)+(beat%3))&1)?1:-1;
   for(let j=0;j<2;j++){
     let side=j?1:-1;
     for(let k=0;k<3;k++){
       let x=W/2+bw*side*(.138+.136*k),y=(153+k*25+29*sin(.61*b+side*2+k))*scale-py0;
       let tx=W/2+bw*(side*(.26+.082*k)+.123*sin(b*.51+side*.8+k));
       const target=(684+77*cos(t*2.08+k))*scale-py0;
       const color=((k===1)!==!!j)?f.R:f.L;
       const chosen=k===1+(abs(beat)>>1)%2&&atSide===side;
       lamps.push({x,y,tx,target,color,side,k,flare:chosen?peak:0});
       if(chosen)Object.assign(f,{flare:peak,flareX:x,flareY:y,flareColor:color})
     }
   }
 }
 function paint(F){
   const f=F.rig;if(!f)return;
   const {exposure:e,light:l,bank,strike,pocket,boost,b,pre}=f;
   const s=bh*(vertical?.53:1)/900;
   // Quiet breakdowns retain only the distant LEDs, drones and thin rim light.
   ctx.save();
   const dark=Math.min(.966,.053+(1-e)*.65+.14*pocket+.095*pre);
   ctx.globalAlpha=dark;box(-px0,-py0,bw,bh,'#020316');ctx.globalAlpha=1;
   ctx.globalCompositeOperation='lighter';
   for(const lamp of F.fixtures){
     const {x,y,tx,target,color,side,k,flare}=lamp;
     const bankOn=(k===bank%3&&side===(bank%2?1:-1))?1:.15;
     const boost=e*(.17+.54*l+strike*bankOn+f.surge*.23);
     const spread=(34+f.voice*39+bankOn*31+131*flare)*s;
     const g=ctx.createLinearGradient(x,y,tx,target);
     g.addColorStop(0,'#ffffff');g.addColorStop(.15,color);g.addColorStop(.73,color+'61');g.addColorStop(1,color+'08');
     ctx.globalAlpha=min(1,.38*boost);
     poly([x-6*s,y,x+6*s,y,tx+spread,target,tx-spread,target],g);
     ctx.globalAlpha=1;
     flash(tx,target,spread*1.63,19*s,color,boost*.64);
     flash(x,y,92*s,94*s,color,boost*.78,true);
     flash(x,y,185*s,6*s,color,boost*.78,true)
   }
   ctx.restore()
 }
 function lens(F){
   const f=F.rig;if(!f||!f.flare||f.flare<.025)return;
   const {flare:p,flareX:x,flareY:y,flareColor:c}=f;
   const s=bh*(vertical?.53:1)/900,w=bw*.5,h=450-py0;
   const dx=W/2-x,dy=(vertical?242:h)-y;
   ctx.save();ctx.globalCompositeOperation='lighter';
   // An anamorphic streak and internal aperture ghosts, restricted to the
   // stage layer. Targets and hit indicators are drawn afterwards.
   flash(x,y,475*s,350*s,c,.49*p);
   flash(x,y,252*s,209*s,c,p,true);
   flash(x,y,141*s,120*s,'#ffffff',p,true);
   flash(x,y,1102*s,11*s,c,p,true);flash(x,y,610*s,3*s,'#ffffff',p);
   flash(x,y,(57+51*p)*s,(305+45*p)*s,c,.43*p);
   ctx.save();ctx.translate(x,y);ctx.rotate(-.43);
   for(let k=0;k<8;k++){
     ctx.rotate(PI*.25);
     const length=(k%2?288:145)*s;
     ctx.globalAlpha=p*(k%2?.32:.54);
     poly([0,-11*s,length,0,0,10*s],'#fff4e8')
   }
   ctx.restore();
   for(const [a,r,tint,gain] of [[.28,30,'#f8e6ff',.30],[.57,18,c,.50],[1.35,12,'#fded77',.23],[1.67,65,c,.23],[2.12,137,c,.16]]){
      const X=x+a*dx,Y=y+a*dy;
      flash(X,Y,r*s,r*s,tint,p*gain);
      ctx.globalAlpha=p*gain*.73;
      ctx.strokeStyle=tint;ctx.lineWidth=1.6*s;ctx.beginPath();
      for(let j=0;j<=7;j++){const v=j*2*PI/7+.22;ctx.lineTo(X+s*r*cos(v),Y+s*r*sin(v))}
      ctx.stroke()
   }
   ctx.restore()
 }
 return {rig,paint,lens}
})();

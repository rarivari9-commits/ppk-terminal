/* Backline lighting and flame cannons. All motion, including particle age, runs
   on the audio clock so seeking, pause and slow motion need no simulation. */
const drawPyro = (() => {
 const {sin,cos,PI,max,min,sqrt}=Math;
 const sat=x=>min(1,max(0,x));
 const smooth=x=>{x=sat(x);return x*x*(3-2*x)};
 const rand=i=>Math.abs(sin(i*7919.6281)*357.31)%1;
 const sparks=Array.from({length:64},(_,i)=>[rand(354+i),rand(24+i),rand(285+i),rand(1171+i)]);
 // Reserve the highest jets for marked drops. Sample the *start* of each
 // two-beat interval so an impulse can release after its kick has decayed.
 const cues=[];
 let compact=false;
 function cue(t,beat,F){
   if(typeof musicFX!=='function'||typeof spec==='undefined'||spec.key!=='loud')return F;
   return cues[beat]||(cues[beat]=musicFX(t+.0001));
 }
 // Compile the soft light cones and bloom kernel once, outside the render loop.
 // Rendering many overlapping radial gradients per frame is expensive on phones.
 const brushes=new Map();
 function brush(id,w,h,paint){
   let img=brushes.get(id);
   if(!img){
     img=typeof document!=='undefined'?document.createElement('canvas'):
       typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):new ctx.canvas.constructor(w,h);
     img.width=w;img.height=h;paint(img.getContext('2d'));brushes.set(id,img);
   }
   return img;
 }
 function bloom(x,y,rx,ry,c,v){
   if(v<.015)return;
   const img=brush(c,96,96,g=>{
     const grd=g.createRadialGradient(48,48,0,48,48,48);
     grd.addColorStop(0,c);grd.addColorStop(.24,c+'9c');grd.addColorStop(.65,c+'32');grd.addColorStop(1,c+'00');
     g.fillStyle=grd;g.fillRect(0,0,96,96);
   });
   ctx.globalAlpha=sat(v);ctx.drawImage(img,x-rx,y-ry,rx*2,ry*2);
 }
 function cones(g,azure,light){
   g.globalCompositeOperation='lighter';g.translate(224,319);
   for(let j=-2;j<=2;j++){
     g.save();g.rotate(j*.226);
     const c=j%2?light:azure;
     const grad=g.createLinearGradient(0,0,0,-314);
     grad.addColorStop(0,c);grad.addColorStop(.38,c+'a0');grad.addColorStop(1,c+'00');
     const ray=(width,intensity)=>{
       g.globalAlpha=intensity;g.beginPath();g.moveTo(-2,0);
       g.lineTo(-width,-314);g.lineTo(width,-314);g.lineTo(2,0);
       g.fillStyle=grad;g.fill();
     };
     ray(47,.13);ray(22,j===0?.34:.24);ray(3,.33);
     g.restore();
   }
 }
 function fan(x,y,side,b,F){
   const {kick:k,energy:e,drop:d,attack:a=k,rise:r=0,intensity:l=e}=F;
   const pan=sin(b*PI/8),tilt=sin(b*PI/4+side*.27);
   const power=sat(.045+.17*e+.18*l+.34*r+.22*k+.15*a+.65*d);
   const sweep=.61+.34*tilt+.14*pan*side+.14*r;
   const spread=.165+.075*l+.085*d+.06*pan-.09*r;
   const azure=F.rig?F.rig.gel[side<0?0:1]:side<0?'#29ceff':'#bc70ff';
   const light=side<0?'#98efff':'#ffc3da';
   const hue=F.rig?azure:side<0?'#168dff':'#ff2663';
   ctx.save();ctx.translate(x,y);
   const rays=brush(side+azure,448,320,g=>cones(g,azure,light));
   ctx.save();ctx.rotate(-side*sweep);
   const len=(vertical?445:compact?495:610)+140*d;
   const s=len/314;
   ctx.scale(s*spread/.226,s);
   ctx.globalAlpha=power*(F.rig?.95:1);ctx.drawImage(rays,-224,-319);ctx.restore();
   const flare=sat(.13*l+.22*r+.19*a+.46*k+.89*d);
   bloom(0,0,108+95*flare,103+76*flare,hue,power*.76);
   if(!compact)bloom(0,0,50+40*flare,40+20*flare,light,power);
   bloom(0,0,155+170*flare,4+12*flare,azure,flare);
   ctx.globalAlpha=flare;
   const w=90+155*flare;
   poly([-w,0,-13,-1,0,-36,12,-1,w*.86,0,9,2,0,21,-8,2],'#fffaff');
   ctx.restore();
 }
 function reflection(x,s,t,p,seed){
   // Striated, foreshortened reflection on the dance deck.
   ctx.save();ctx.translate(x,600);ctx.transform(1,0,s*.27,1,0,0);
   bloom(0,92,115,126,'#ff4407',p*.45);
   if(!compact)bloom(0,75,31,104,'#ff822d',p*.52);
   for(let i=0;i<(compact?5:12);i++){
     const [q,a,z,c]=sparks[(i+seed+64)%64],y=6+222*q;
     const w=(8+z*48)*(.77+.23*sin(17*t+a*42));
     ctx.globalAlpha=(1-q)*p*(.11+.21*c);
     box((a-.5)*68-w*.5,y,w,1+1.6*c,'#ffb354');
   }
   ctx.restore();
 }
 // The contour travels from the mouth to the tip. Cutbacks along either side
 // split off secondary tongues, then the hot centre follows the same draft.
 function tongue(time,seed,swirl,width,height,lean,colour){
   const n=compact?6:9,flow=time*2.85+seed,u=flow-Math.floor(flow);
   const center=q=>q*(lean+.29*sin(q*9-swirl)+.16*sin(q*18-1.6*swirl+seed));
   const tip=center(1)+.26*sin(swirl);
   ctx.beginPath();ctx.moveTo(-width*.18,0);
   for(let side=-1;side<=1;side+=2){
     for(let i=0;i<n;i++){
       const z=side===-1?i:n-1-i,q=(z+u)/n;
       const v=z-Math.floor(flow);
       const swell=sin(v*4.615+seed+side);
       const f=sin(q*PI),w=.19*(1-q)+f*(.65+.25*swell+.11*sin(q*27-swirl));
       const x=width*(center(q)+side*w),y=-height*q;
       const flare=f*(.56+.43*sin(2.135*v+seed*3+side));
       if(side===-1){
         ctx.quadraticCurveTo(x+width*.33*flare,y+height*.065,x,y);
         ctx.lineTo(x-width*flare*.49,y-height*.16*flare);
         ctx.lineTo(x+width*flare*.2,y-height*.042*flare);
       }else{
         ctx.lineTo(x-width*flare*.26,y-height*.042*flare);
         ctx.lineTo(x+width*.52*flare,y-height*.155*flare);
         ctx.quadraticCurveTo(x-width*.34*flare,y-height*.035,x,y);
       }
     }
     if(side===-1)ctx.lineTo(width*tip,-height);
   }
   ctx.lineTo(width*.16,0);ctx.closePath();ctx.fillStyle=colour;ctx.fill();
 }
 function jet(x,y,t,age,p,side,id,burst){
   const seed=id*47+side*7;
   const duration=.46+.16*p+.22*burst;
   const u=age/duration;
   if(u<0||u>1.45)return;
   const swirl=t*13.4+seed;
   const maxHeight=106+233*p;
   const reach=maxHeight*(1+.047*sin(swirl*1.72)+.036*sin(swirl*2.54));
   const lit=(.25+.75*smooth(u*5.8))*(1-smooth((u-.39)/.61));
   const power=lit*(.35+.65*p);
   const h=reach*lit,w=(14+30*p)*sqrt(lit);
   const drift=side*(id===1?.93:-.64)+.22*sin(swirl*.54);
   if(power>.01){
     reflection(x,side,t,power,seed);
     bloom(x+drift*w*.4,y-h*.51,w*3.1,h*.87,'#ff3e10',power*.96);
     if(!compact)bloom(x,y-22,164,92,'#ff6305',power*.8);
     ctx.save();ctx.translate(x,y);
     ctx.globalCompositeOperation='source-over';ctx.globalAlpha=sat(4*power);
     const g=ctx.createLinearGradient(0,0,0,-h);
     g.addColorStop(0,'#ffef57');g.addColorStop(.31,'#ff9b0a');g.addColorStop(.73,'#ff5211');g.addColorStop(1,'#ff341790');
     tongue(t,seed,swirl,w,h,drift,g);
     tongue(t,seed+.76,swirl+.45,w*.8,h*.87,drift,'#ffdf23');
     if(!compact)tongue(t,seed+1.4,swirl+.8,w*.57,h*.73,drift,'#fffcad');
     tongue(t,seed+.13,swirl+.47,w*.33,h*.61,drift,'#fffef2');
     ctx.restore();
     if(!compact)bloom(x,y-7,112,9,'#ffdb86',power);
   }
   // Tangential sparks outlive the gas jet and slow down as they rise.
   const count=compact?13:29;
   for(let i=0;i<count;i++){
     const [a,z,q,c]=sparks[(id*19+side*7+i+64)%64];
     const flight=(u-.36*z)/(.45+.44*q);
     if(flight<=0||flight>=1)continue;
     const v=flight*(1.9-.9*flight);
     const sx=(a-.5)*maxHeight*.92+side*(id?26:-18);
     const xx=x+sx*flight+6*sin(8*t+i*13)*v;
     const yy=y-v*maxHeight*(.84+.61*c);
     const dl=(.024+.059*q)*(1.02-flight);
     ctx.globalAlpha=(.45+.55*p)*(1-smooth((flight-.63)/.37));
     poly([xx-1.5*q-.6,yy,xx+sx*dl,yy-dl*maxHeight,xx+2.7*q+.6,yy,xx-sx*dl*.45,yy+dl*maxHeight*.38],i%3?'#ffcc39':'#fffad3');
   }
 }
 return function drawPyro(t,b,F,perspective){
   if(reduce||practice||t<0||!ctx.canvas||!ctx.drawImage)return;
   if(perspective===undefined)perspective=typeof glStage!=='undefined'&&!!glStage;
   compact=vertical||!perspective||(typeof glBudget==='number'&&glBudget<.8);
   const imported=typeof spec!=='undefined'&&spec.key==='custom';
   const scale=bh*(vertical?(perspective?.53:.55):1)/900,span=bw/(2*scale);
   const d=F.drop;
   // Match the camera in stage3d.js. x=0 is the centre of the video wall.
   const slide=.30*sin(t*.55)+.12*sin(t*.97),yaw=slide/26;
   const lean=.006*sin(t*.82)+.0035*sin(b*PI/8);
   const z=.34*sin(t*.36)+d*.35,focus=900*(1.036+.008*sin(b*PI/16)+.01*d);
   const lx=span*8.915/450*focus/(27.75-z);
   const ly=450-(1.10-.068*sin(t*.91))*focus/(27.75-z);
   const y=perspective?450+(1.28+.068*sin(t*.91))*focus/(29.7-z):487;
   const beat=2*Math.floor((b+1e-7)*.5);
   ctx.save();ctx.translate(W/2,-py0);ctx.scale(scale,scale);ctx.imageSmoothingQuality='low';
   ctx.globalCompositeOperation='lighter';
   for(let side=-1;side<=1;side+=2)fan(side*lx,ly-lean*side*lx,side,b,F);
   for(let start=beat-2;start<=beat;start+=2){
     if(start<0)continue;
     const elapsed=max(0,(b-start)*(imported?60/(spec.bpm||160):.375));
     if(elapsed>1.22)continue;
     const stamp=cue(t-elapsed,start,F),drop=stamp.drop;
     const strength=stamp.intensity??stamp.energy;
     const classic=start%4===0,down=start%8===0;
     const hit=imported&&spec.dynamics?localFX(t-elapsed+.043,spec.dynamics).kick:stamp.kick;
     const p=sat(max(drop*1.05,hit*(.20+strength*.72)*(down?1:classic?.84:.68)));
     if(drop<.05&&(p<.30||(!classic&&strength<.74)))continue;
     for(let side=-1;side<=1;side+=2){
       for(let id=0;id<2;id++){
         if(drop<.12&&id!==(classic?1:0))continue;
         const radius=perspective?span*(3.28+2.17*id)/450*focus/(29.7-z):span*(id?.45:.275);
         const x=side*radius+focus*(yaw-slide/(29.7-z));
         jet(x,y-lean*x,t,elapsed-(id===0&&drop>.1?.062:0),p*(id?.97:.82),side,id,drop)
       }
     }
   }
   ctx.restore();
 };
})();

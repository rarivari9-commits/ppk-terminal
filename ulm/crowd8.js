// Three rows of paper-cutout dancers. The source rig was baked in groups of
// three with eight arm poses. Sway, jumps and waves stay on the music clock.
const drawCrowd=(()=>{
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,limit=x=>Math.min(1,Math.max(0,x));
 let atlas;
 const crop=[53,57,88,53,57,89,54,57,88,55,56,88,56,53,87,56,50,88,56,47,88,55,45,89,42,52,96,41,52,97,41,52,97,41,53,96,42,53,95,44,53,93,46,53,92,48,53,92,57,52,87,57,51,87,57,51,86,57,50,85,57,49,84,57,48,84,57,48,84,57,48,85,42,56,106,42,55,105,43,52,103,42,51,104,42,49,102,43,48,100,45,48,95,48,47,89,59,54,74,59,52,74,59,50,74,59,49,74,59,47,74,58,45,75,58,44,75,58,43,75,56,52,81,56,51,81,56,51,81,56,52,81,56,52,81,56,51,81,57,50,80,57,48,81,39,48,119,39,46,116,39,46,115,39,45,114,40,44,112,42,43,108,44,42,102,47,42,98,31,54,144,34,53,139,36,52,134,38,51,129,39,50,126,42,50,120,46,50,112,49,48,104,55,48,111,54,47,111,54,47,111,53,46,112,53,46,111,53,44,110,54,45,108,55,46,107,21,45,146,21,44,145,22,44,143,22,43,141,24,42,137,27,42,130,33,42,117,41,41,105,40,59,103,39,59,105,39,58,105,40,58,104,41,58,102,43,58,98,47,58,93,50,58,91,49,59,91,49,59,91,48,59,92,46,59,94,45,58,94,44,58,96,45,56,96,45,54,96,43,69,101,47,65,96,50,62,93,50,59,92,50,56,92,50,53,92,50,53,92,50,55,92,43,72,145,45,69,141,47,67,136,48,65,131,49,63,125,53,61,115,53,59,108,54,57,101,9,74,138,9,71,136,11,70,132,15,68,125,20,68,120,27,68,113,36,69,105,40,66,101,52,57,132,52,57,131,53,57,127,53,58,123,53,59,118,53,60,112,52,61,107,52,59,101,40,78,136,38,79,139,37,78,140,37,73,139,37,68,139,38,63,135,39,61,129,42,60,118,35,60,129,36,58,127,36,57,127,37,57,127,39,56,124,41,53,119,45,50,109,47,48,102];
 function group(g,b,F,layer,index,x=0,angle=0){
   if(!atlas)return;
   const seed=index*13+layer*7;
   const variant=(seed%6+6)%6,phase=index*1.846+layer*4.77;
   const D=F.drop||0,E=F.energy||0,I=F.intensity??E;
   const power=limit(.13+I*.67+E*.33+.18*(F.rise||0));
   const beat=b-.11+.098*sin(phase);
   const swing=sin(beat*pi*.48+phase),bob=.5+.5*cos(beat*pi*2);
   const jump=.5+.5*cos(beat*pi*(seed%3===0?.5:1)+(seed%2)*pi);
   const wave=.5+.5*cos(.785398*b-.51*index-.47*layer);
   const lift=(.68+layer*.155)*(bob*(3+power*7)+jump*(1+7*power)+wave**7*power*8+4*D);
   const cheer=.14+.26*power+.12*D+.21*jump+.1*bob+.14*wave+.15*sin(phase+b*1.82);
   const cell=(layer*6+variant)*8+Math.round(limit(cheer)*7);
   const left=x-156.8+(3+power*5)*swing;
   const key=cell*3,u=crop[key],v=crop[key+1],w=crop[key+2],h=144-v;
   g.drawImage(atlas,cell%12*198+1+u,(cell/12|0)*146+1+v,w,h,
     left+u*1.6,x*angle-200-lift+v*1.6,w*1.6,h*1.6)
 }
 function rows(g,b,F,span,angle=0){
   const count=Math.floor((span*.5+185)/144);
   for(let layer=0;layer<3;layer++){
     const offset=(layer-1)*38;
     for(let i=-count;i<=count;i++)group(g,b,F,layer,i,i*144+offset,angle)
   }
 }
 function band(g,b,F,span){
   g.save();g.beginPath();g.rect(-span/2,-236,span,236);g.clip();
   rows(g,b,F,span);g.restore()
 }
 const still={energy:.18,intensity:.12};
 function crowd(t,b,F,perspective){
   if(!atlas)return;
   if(perspective===undefined)perspective=typeof glStage!=='undefined'&&!!glStage;
   if(reduce){t=b=0}
   const K=reduce?0:F.kick||0,E=reduce?.25:F.energy||0,D=reduce?0:F.drop||0;
   const I=reduce?.16:F.intensity??E,R=reduce?0:F.rise||0;
   const power=limit(.13+I*.67+E*.33+.18*R);
   const sh=vertical?(perspective?.53:.55):1,h=bh*sh,k=h/900,span=bw/k;
   const cam=perspective&&!reduce?1:0;
   const tilt=-cam*(.006*sin(t*.82)+.0035*sin(b*.3927));
   const focus=1.036+cam*(.008*sin(b*.19635)+.01*D);
   const base=perspective?450+900*focus*(4.8+.068*cam*sin(t*.91))/(30-cam*(.34*sin(t*.36)+D*.35)):589;
   const side=perspective?(span<1160?.416:.443):.503;
   ctx.save();ctx.translate(W/2,-py0+450*k);ctx.scale(k,k);ctx.translate(-(base-450)*tilt,base-450);ctx.imageSmoothingQuality="low";
   ctx.beginPath();ctx.rect(-span*side,-234,span*side*2,236);ctx.clip();
   rows(ctx,b,reduce?still:F,span*side*2,tilt);
   ctx.fillStyle="#130c26";ctx.fillRect(-span*.5,-3,span,5);
   ctx.fillStyle="#b076a2";ctx.fillRect(-span*.5,-1,span,1);
   // The distant audience is bathed in rolling, narrow bands of stage light.
   ctx.globalCompositeOperation='lighter';
   for(let n=0;n<5;n++){
     const x=span*(-.42+.21*n+.066*sin(t*1.7+n*2.2));
     const bright=.5+.5*sin(t*3.1-n*.89);
     const v=(.12+.09*power+.09*I+.075*K+.09*D)*(.57+.43*bright);
     const radius=125+power*37;
     const color=F.rig?(n===2||n%2?F.rig.R:F.rig.L):n===2||n%2?'#fe5823':'#197de8';
     const g=ctx.createRadialGradient(x,15,0,x,15,radius);
     g.addColorStop(0,color);g.addColorStop(1,color+'00');
     ctx.globalAlpha=v;ctx.fillStyle=g;ctx.fillRect(x-radius,15-radius,radius*2,radius*2)
   }
   ctx.restore()
 }

 crowd.prepare=(people,drones)=>{
   if(people)atlas=people;
   if(drones&&typeof drones7==='function')drones7.prepare?.(drones)
 };
 crowd.group=group;
 crowd.band=band;
 return crowd
})();

"use strict";
// The ink relief is baked from the actual pose silhouettes and albedo, once
// at build time. Three reusable surfaces replace normal generation, CPU
// pixel loops and full sprite readbacks on every frame.
const InkLight8=(()=>{
 const pool=[],row={dogi:0,grey:1,bot:2,sumi:3,dogiX:4,greyX:5,botX:6,dogiT:7,greyT:8};
 function sheet(){
   const c=document.createElement('canvas');c.width=c.height=524;return c.getContext('2d')
 }
 function prepare(){for(let i=0;i<3;i++)pool.push({g:sheet(),rim:sheet(),last:-100})}
 function shade(name,j,i,x,foot,scale,flip,F){
   if(reduce||!pool[i])return null;
   const d=pool[i],{g,rim}=d;
   const f=F.rig,t=F.time8??f?.t??real;
   const key=row[name]*32+j*2+(flip?1:0);
   if(d.key===key&&t>=d.last&&t-d.last<(f?.strike>.33?.022:.039)&&Math.abs((f?.exposure??.7)-d.ex)<.15)return g.canvas;
   const [sx,sy,w,h]=FRAMES[name][j],e=f?.exposure??.76,p=f?.strike??F.kick;
   d.key=key;d.last=t;d.ex=e;
   const side=i?1:-1,bank=f?.bank%2===i;
   let a=f?.L||'#ffb550',b=f?.R||'#38fcec';
   const lamp=F.fixtures?.[3*i+1];
   const cone=lamp?Math.max(0,1-Math.abs(x-lamp.tx)/(h*scale*.72)):.3;
   const aim=flip?-.5:.5;
   let near,range=w*scale*1.25;
   for(const l of F.droneLights||[]){
     const dist=Math.abs(x-l.x)+.31*Math.abs(foot-h*.5*scale-l.y);
     if(l.energy>.05&&dist<range){near=l;range=dist}
   }
   if(near&&near.energy>.26){if(near.x<x)a=near.color;else b=near.color}
   if(f?.surge>.35){if(side<0)b='#ff892d';else a='#ffbd54'}
   const streak=f?.flare??0;
   const gel=rim.createLinearGradient(w*(.5-aim),0,w*(.5+aim),h*.29);
   gel.addColorStop(0,a);gel.addColorStop(.47,streak>.3?'#fff5ef':i?b:a);gel.addColorStop(1,b);
   rim.clearRect(0,0,w,h);
   rim.drawImage(imgs.ink8,j*224+2,row[name]*224+2,220,220,0,0,w,h);
   rim.globalCompositeOperation='source-in';rim.fillStyle=gel;rim.fillRect(0,0,w,h);rim.globalCompositeOperation='source-over';
   g.clearRect(0,0,w,h);g.drawImage(imgs[name],sx,sy,w,h,0,0,w,h);
   g.globalCompositeOperation='source-atop';
   g.globalAlpha=Math.max(0,.84-.70*e-.12*p-.13*streak);g.fillStyle='#04031a';g.fillRect(0,0,w,h);
   g.globalCompositeOperation='lighter';
   g.globalAlpha=Math.min(1,.17+.62*e+.18*p+.10*cone);
   g.drawImage(rim.canvas,0,0,w,h,0,0,w,h);
   const accent=Math.min(1,e*.09+p*(bank?.61:.32)+streak*.32+(near?.energy||0)*.24);
   if(accent>.1){g.globalAlpha=accent;g.drawImage(rim.canvas,0,0,w,h,0,0,w,h)}
   g.globalAlpha=1;g.globalCompositeOperation='source-over';
   return g.canvas
 }
 return {shade,prepare}
})();

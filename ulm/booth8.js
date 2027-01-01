"use strict";
// The graphics thread never runs game logic or touches the audio clock.
const document={createElement:()=>new OffscreenCanvas(2,2)};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let imgs={},glStage,glBudget=1,ctx,W,H,bw,bh,px0,py0,pixel,vertical,practice,reduce,spec;
importScripts('loud.js','lights6.js','fx7.js','stage3d.js','pyro4.js','crowd8.js','drones8.js','fly8.js','scenery8.js');
const surface=new OffscreenCanvas(2,2);
ctx=surface.getContext('2d',{alpha:false});
self.onmessage=({data:m})=>{
 if(m.images){
   imgs=m.images;drawCrowd.prepare(imgs.crowd8,imgs.drones8);
   initStage();self.postMessage({ready:true,gl:!!glStage});return
 }
 ({W,H,bw,bh,px0,py0,pixel,vertical,practice,reduce,spec,glBudget}=m);
 const {t,b,F,cam,key}=m;
 const ww=Math.max(2,Math.round(bw*pixel)),hh=Math.max(2,Math.round(bh*pixel));
 if(surface.width!==ww||surface.height!==hh){surface.width=ww;surface.height=hh}
 ctx.setTransform(ww/bw,0,0,hh/bh,px0*ww/bw,py0*hh/bh);
 ctx.imageSmoothingQuality='low';
 paintRoom8(t,b,F,cam);
 const bmp=surface.transferToImageBitmap();
 self.postMessage({bmp,key,cam,droneLights:F.droneLights,t},[bmp])
};

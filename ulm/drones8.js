"use strict";
// ULM high-bay camera crew. Local axes +Y down / +Z away from the screen.
// Independent paths follow the music clock, including pauses and time dilation.
function drones7(ctx,W,H,t,b,F,rig,reduced) {
 return quadBay7(ctx,W,H,t,b,F,rig,reduced);
}
const quadBay7=(()=>{
 const {PI,sin,cos,min,max,abs}=Math,turn=PI*2;
 const sat=x=>min(1,max(0,x)),ease=x=>(x=sat(x),x*x*(3-2*x));

 const white='#fbfcff';
 let atlas;
 drones7.prepare=image=>{atlas=image};
 function orbit(id,b,t,W,H,small,rig,reduced){
   const h=small?H*.512:H,s=id===0?-1:1;
   let a=b*turn/32+id*2.7;
   let x=.5+s*(.293+.096*sin(a)+.036*sin(a*2.5+.62));
   let y=.239+.059*cos(a*1.5+id)+.036*sin(a*2.5);
   let z=265+114*cos(a+.96)+46*sin(2*a+.41);
   let bank=.25*s*cos(a)-.11*sin(t*3.1+id);
   let yaw=-s*.32+bank*1.1-.18*sin(2*a);
   let pitch=.32+.16*sin(a*2.5+id);
   if(id===1){
     let dock=ease((cos(b*turn/64-.5)-.55)/.4);
     x+=.41*dock;y-=.048*dock;z+=110*dock;
   } else if(id===2){
     const u=((b+20)%48+48)%48/48;
     let j=(u-.5)*4.5;
     if(abs(j)>.68||small||reduced)return;
     let dir=(Math.floor((b+20)/48)%2)?1:-1;
     x=.5+dir*j;y=.363-.075*cos(7*j);z=397+135*cos(6*j);
     bank=dir*(.15+.28*sin(7*j));pitch=.12+.21*sin(8*j);yaw=.92*dir;
   }
   if(small)y=.205+.55*y+.016*id;
   // Damped thrust on kick, centred on every other beat.
   y+=.008*sin(b*PI-.55)*(rig?.light??.28);
   const fit=min(W/1520,h/900)*(small?1.13:1);
   const size=fit*445/(345+z);
   if(x<-.095||x>1.095)return;
   const color=id===2?'#f8cb5c':id===1?(rig?.L||'#41efff'):(rig?.R||'#ff7a22');
   const pan=sin(t*1.74+id*3),sweep=sin(a*1.75+1.6*id);
   const power=sat((.14+.43*(rig?.light??.38)+.46*(rig?.snap??0)+.29*(rig?.surge??0))*
      (.77+.19*pan)*(1-.9*(rig?.pre??0)));
   return {id,b,H,rig,small,x:x*W,y:y*h,z,size,bank,yaw,pitch,color,power,fit,h,pan,sweep};
 }
 function flare(g,x,y,w,h,tint,amp){
   if(amp<.005)return;
   g.save();g.translate(x,y);g.scale(w,h);
   const c=g.createRadialGradient(0,0,0,0,0,1);
   c.addColorStop(0,white);c.addColorStop(.14,tint);c.addColorStop(.4,tint+'68');c.addColorStop(1,tint+'00');
   g.fillStyle=c;g.globalAlpha*=sat(amp);g.fillRect(-1,-1,2,2);g.restore()
 }
 function polygon(g,pts,c,line,width){
   g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
   for(let j=1;j<pts.length;j++)g.lineTo(pts[j][0],pts[j][1]);
   if(c){g.closePath();g.fillStyle=c;g.fill()}
   if(line&&width>0){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
 }
 function spot(g,d,x,y,W,t,light,reduced){
   const {h,fit,size,power:p,color,sweep,id}=d;
   let xx=x+.125*W*sweep,yy=h*(.575+.073*sin(t*1.7+id)),r=fit*(58+41*p);
   let gain=sat(.26+p*.85)*(reduced?.2:.98);
   g.save();g.globalCompositeOperation='lighter';
   let grad=g.createLinearGradient(x,y,xx,yy);
   grad.addColorStop(0,white);grad.addColorStop(.18,color);grad.addColorStop(.86,color+'35');grad.addColorStop(1,color+'00');
   for(let width of [1.32,.82,.16]){
     g.globalAlpha=gain*(width<.2?.27:.22);
     polygon(g,[[x-size*8,y],[x+size*8,y],[xx+width*r,yy],[xx-width*r,yy]],grad)
   }
   g.globalAlpha=1;
   flare(g,xx,yy-12*fit,1.4*r,.18*r,color,gain*.46);
   g.restore();
   // reflected pin of the searchlight on the polished deck
   if(!reduced&&id!==2){
     g.save();g.globalAlpha=.6;g.globalCompositeOperation='lighter';
     flare(g,x,h*.794,69*size,9*size,color,light*.4);
     g.restore()
   }
 }
 function paint(g,d,W,t,L,reduced,all){
   const {x,y,z,bank,yaw,pitch,color,power:p,size,id}=d;

   const a=cos(bank),c=sin(bank),f=cos(yaw),j=sin(yaw),m=cos(pitch),n=sin(pitch);
   const focal=345+z;
   // Full yaw, pitch and bank, then a short-lens perspective projection.
   function V(X,Y,Z){
     const i=f*X-j*Z,k=j*X+f*Z,v=m*Y-n*k,w=n*Y+m*k;
     const s=size*focal/(focal+w);
     return [x+s*(a*i-c*v),y+s*(a*v+c*i),w]
   }
   function line(points,w,tint){polygon(g,points,null,tint,w*size)}

   const eye=V(0,18,-32);
   spot(g,d,eye[0],eye[1],W,t,L,reduced);
   if(!reduced&&id!==2){
     g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.47*p;
     let age=.32,prev=orbit(id,d.b-age*8/3,t-age,W,d.H,d.small,d.rig,false);
     if(prev&&abs(prev.x-x)<W*.1){
       let l=g.createLinearGradient(x,y,prev.x,prev.y);l.addColorStop(0,color);l.addColorStop(1,color+'00');
       for(let k of [-1,1]){
         let v=V(k*70,-4,18);
         line([v,[v[0]+prev.x-x,v[1]+prev.y-y]],2.3,l)
       }
     }
     g.restore()
   }
   // Baked perspective views: 10 yaws, 5 elevations, two rotor phases.
   // Camera position, roll, lens and beam are still computed at render time.
   if(atlas){
     const u=Math.round(sat(abs(yaw))*9);
     const v=Math.round(sat((pitch+.09)/.58)*4)+5*((Math.floor(t*27)+id)&1);
     const scale=size/.72;
     g.save();g.translate(x,y);g.rotate(bank);g.scale(yaw<0?-scale:scale,scale);
     g.drawImage(atlas,u*168+1,v*112+1,166,110,-83,-55,166,110);
     g.restore();
   }
   g.save();g.globalCompositeOperation='lighter';
   flare(g,eye[0],eye[1],size*(21+p*41),size*(21+p*41),color,.52+p*.5);
   flare(g,eye[0],eye[1],size*(35+p*84),size*4,color,.45+p*.65);
   g.restore();
   all.push({x:eye[0],y:eye[1],z:z*d.fit,color,energy:p})
 }
 return function(g,W,H,t,b,F,rig,reduced){
   if(reduced)t=b=0;
   const small=W/H<=1.1,L=rig?.light??.48;
   let all=[],list=[];
   for(let n=0;n<3;n++){
     let d=orbit(n,b,t,W,H,small,rig,reduced);if(d)list.push(d)
   }
   list.sort((a,b)=>b.z-a.z);
   g.save();g.imageSmoothingQuality="low";g.lineJoin='round';g.lineCap='round';
   for(let d of list)paint(g,d,W,t,L,reduced,all);
   g.restore();
   return all
 }
})();

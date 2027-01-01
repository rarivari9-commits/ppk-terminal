"use strict";
// One crane for the set and both dancers. X across the floor, Z towards
// the viewer, Y up. Camera orbits around the centre of the playing area.
const Fly8=(()=>{
 const {sin,cos,atan2,PI,min,max}=Math, TAU=2*PI;
 const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 const stops=[104,248,536,632], still={u:0};
 function pose(b,vertical,W){
   let age=-1;
   for(let j=0;j<stops.length;j++)if(b>=stops[j]&&b<stops[j]+28){age=b-stops[j];break}
   const u=smooth(age/8)*smooth((28-age)/4);
   if(!u)return still;
   const arc=sin((age-10)*.159),pitch=.26+u*(.68+.086*arc);
   const yaw=(.343+.111*arc)*u*(vertical?min(1,535/W):1);
   return {u,vertical,sa:sin(yaw),ca:cos(yaw),sp:sin(pitch),cp:cos(pitch),
     x:W*(.5-(vertical?.012:.018)*u-.024*sin(age*.221)*u*(1-u)),
     y:(vertical?397:751)-u*(vertical?139:239),
     s:W*(vertical?.000516:.00060)*(1+u*(.011-.034*arc)),d:2760+u*270}
 }
 function project(c,x,z,h=0){
   const depth=c.sa*x+c.ca*z;
   const s=c.s*c.d/max(320,c.d-depth*c.cp-h*c.sp);
   return {x:c.x+s*(c.ca*x-c.sa*z),y:c.y+s*(depth*c.sp-h*c.cp),s}
 }
 function mark(c,i,W,H,vertical){
   const u=c.u;
   const base=(vertical?min(218,W*.421):min(503,W*.312))*(i?.973:1);
   if(!u)return {x:W*(.5+(i?1:-1)*(vertical?.257:.30)),y:(vertical?397:751)-.5*base,size:base,angle:0};
   const p=project(c,i?500:-500,0);
   const size=base*(1-u*(vertical?.263:.203))*(p.s/c.s);
   return {x:p.x,y:p.y-size*(.5-.418*u),size,angle:atan2(c.sa*c.sp,c.ca)}
 }
 function deck(g,W,H,bw,bh,px,py,t,b,F,c){
   if(!c.u)return;
   const u=c.u,K=F.kick||0,D=F.drop||0,exp=F.rig?.exposure??1;
   const L=F.rig?.L||'#05e4ff',R=F.rig?.R||'#ff4d24';
   const power=(.57+.25*K+.18*D)*(.37+.63*exp), P=(x,z,h)=>project(c,x,z,h);
   const top=-py-4,bottom=bh-py+4,left=-px-4,right=bw-px+4;
   const line=(a,d,w,color)=>{g.beginPath();g.moveTo(a.x,a.y);g.lineTo(d.x,d.y);g.lineWidth=w;g.strokeStyle=color;g.stroke()};
   const slab=(a,d,e,f,color)=>{
     g.beginPath();g.moveTo(a.x,a.y);g.lineTo(d.x,d.y);g.lineTo(e.x,e.y);g.lineTo(f.x,f.y);g.closePath();g.fillStyle=color;g.fill()
   };
   const bloom=(a,w,h,col,amt)=>{
     g.save();g.translate(a.x,a.y);g.scale(w,h);
     const r=g.createRadialGradient(0,0,0,0,0,1);
     r.addColorStop(0,col);r.addColorStop(.33,col+'84');r.addColorStop(1,col+'00');
     g.globalAlpha*=amt;g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore()
   };
   g.save();
   const edge=(1-smooth(u/.688)),horizon=top+edge*(P(0,-580).y-top);
   const alpha=smooth(u/.34);
   g.globalAlpha*=alpha;
   const ground=g.createLinearGradient(0,horizon,0,bottom);
   if(u<.688){
     ground.addColorStop(0,'rgba(9,9,30,'+(1-edge)+')');
     ground.addColorStop(.28,'#0c0b21')
   }else ground.addColorStop(0,'#09091e');
   ground.addColorStop(.44,'#1c1b33');ground.addColorStop(1,'#060617');
   g.fillStyle=ground;g.fillRect(left,horizon,right-left,bottom-horizon);
   g.save();
   g.beginPath();g.rect(left,horizon,right-left,bottom-horizon);g.clip();
   g.globalAlpha*=smooth(u/.61);
   // Machined steel panels. Batching long lines avoids per-tile fills.
   g.beginPath();
   for(let n=-11;n<=11;n++){
     let a=P(n*155,-1420),d=P(n*155,1420);
     g.moveTo(a.x,a.y);g.lineTo(d.x,d.y);
     if(n>=-9&&n<=9){a=P(-1790,n*155);d=P(1790,n*155);g.moveTo(a.x,a.y);g.lineTo(d.x,d.y)}
   }
   g.lineWidth=max(1,c.s*5);g.strokeStyle='#36364f';g.stroke();
   g.strokeStyle='#080720';g.lineWidth=max(1,c.s*3.2);g.stroke();
   for(let i=0;i<2;i++){
     const side=i?1:-1,color=i?R:L;
     // Floor cable trenches and interrupted light strips.
     for(const z of [-348,348]){
       const sz=z<0?-1:1;
       g.beginPath();
       for(let j=0;j<14;j++){
         const x=side*(243+j*56);
         const a=P(x,z+sz*25),d=P(x+side*22,z+sz*25),e=P(x+side*40,z+sz*49),f=P(x+side*18,z+sz*49);
         g.moveTo(a.x,a.y);g.lineTo(d.x,d.y);g.lineTo(e.x,e.y);g.lineTo(f.x,f.y);g.closePath()
       }
       g.fillStyle='#9ea0b454';g.fill();
       const a=P(side*218,z),d=P(side*1410,z);
       line(a,d,c.s*34,'#080619');line(a,d,c.s*14,color+'4b');
       for(let n=0;n<7;n++){
         const x=side*(243+n*156),m=P(x,z),q=P(x+side*136,z);
         line(m,q,m.s*5,(n+Math.floor(b*2))%4?color:'#f9ffff')
       }
     }
     const foot=P(side*500,0),spin=(i?-1:1)*b*.102;
     g.save();g.globalCompositeOperation='lighter';
     bloom(foot,foot.s*525,foot.s*371*c.sp,color,.59*power);
     g.restore();
     // Local floor basis foreshortens the rotating annuli at each dancer.
     const east=P(side*500+1,0),south=P(side*500,1);
     g.save();g.transform(east.x-foot.x,east.y-foot.y,south.x-foot.x,south.y-foot.y,foot.x,foot.y);
     const arc=(r,w,col,from=0,to=TAU)=>{
       g.beginPath();g.arc(0,0,r,from,to);g.strokeStyle=col;g.lineWidth=w;g.stroke()
     };
     arc(256,43,'#08081cec');arc(279,3,'#82879b74');arc(231,3,'#d7eaff7b');
     arc(253,17,color+'48');arc(253,7,color);
     g.save();g.rotate(spin);
     const quadrants=(r,w,col,from,to)=>{
       g.beginPath();
       for(let j=0;j<4;j++){
         const a=PI*.5*j;
         g.moveTo(r*cos(a+from),r*sin(a+from));g.arc(0,0,r,a+from,a+to)
       }
       g.strokeStyle=col;g.lineWidth=w;g.stroke()
     };
     quadrants(253,3.8,'#fffdf9',.04,.92+.49*K);
     quadrants(253,22,'#0c0a23',1.45,1.56);
     quadrants(273,3,color,.12,.87);
     g.beginPath();
     for(let j=0;j<4;j++){
       g.rotate(PI*.5);
       for(let k=0;k<6;k++)g.rect(-33+k*12,-302,6,12);
       g.fillStyle='#ffe2ad';g.fillRect(-6,-258,12,11)
     }
     g.fillStyle=color;g.fill();g.restore();
     arc(204,2,'#bac9ff68');arc(182,2,color+'80',spin,spin+2.7);
     g.fillStyle='#02001067';g.beginPath();g.ellipse(0,0,178,132,0,0,TAU);g.fill();
     g.restore()
   }
   g.restore();
   // Dancers on the far side sit behind a projecting two-tier rail.
   const at=(x,y)=>P(x,-564,y),rear=P(0,-564);
   if(typeof drawCrowd!=='undefined'&&drawCrowd.group){
     for(let row=0;row<2;row++){
       const z=-568+row*82;
       for(let j=-10;j<=10;j++){
         const p=P(j*145+row*62,z-82,36),e=P(j*145+row*62+1,z-82,36);
         if(p.x<left-p.s*154||p.x>right+p.s*154||p.y<top)continue;
         g.save();g.translate(p.x,p.y);g.transform(e.x-p.x,e.y-p.y,0,p.s*(1-.18*u),0,0);
         drawCrowd.group(g,b,F,row+1,j+row*24+18);g.restore()
       }
     }
   }
   const a=at(-2100,53),d=at(2100,53),e=at(2100,-12),f=at(-2100,-12);
   slab(a,d,e,f,'#060618');line(a,d,rear.s*6,'#9090ac');
   for(let j=-12;j<12;j++){
     const x=j*154,p=at(x,31),q=at(x+145,31);
     if(p.x>right||q.x<left)continue;
     const color=x<0?L:R;
     line(p,q,p.s*25,color+'63');line(p,q,p.s*10,color);
     if((j+Math.floor(b*2))%3===0)line(p,q,p.s*5,'#fffbee');
     line(at(x+10,8),at(x+71,8),p.s*3,'#8587ac')
   }
   g.globalCompositeOperation='lighter';
   for(let i=0;i<4;i++){
     const side=i%2?1:-1, color=i%2?R:L;
     const lamp=at(side*((i>1?890:266)+46*cos(b*.38+i)),36);
     bloom(lamp,lamp.s*266,lamp.s*185,color,power*.71);
     bloom(lamp,lamp.s*172,lamp.s*13,'#ffecfa',power*.93);
     const dest=P(side*(528+280*sin(b*.42+i)),645);
     const h=g.createLinearGradient(lamp.x,lamp.y,dest.x,dest.y);
     h.addColorStop(0,color+'9b');h.addColorStop(.67,color+'16');h.addColorStop(1,color+'00');
     const w=dest.s*174;
     slab({x:lamp.x-6,y:lamp.y},{x:lamp.x+6,y:lamp.y},{x:dest.x+w,y:dest.y},{x:dest.x-w,y:dest.y},h)
   }
   g.restore()
 }
 function returnGain(b){
   for(const start of stops){
     const n=b-start;
     if(n>24&&n<31)return smooth((n-24)*.54)*smooth((31-n)/2.5);
   }
   return 0
 }
 return {pose,mark,deck,returnGain}
})();

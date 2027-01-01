"use strict";
// Convert DOM events and predicted display times to the same audible sample clock.
// Frame cost can delay dispatch. It must not move a key press to a different beat.
class OutputClock {
 constructor(context){this.ac=context;this.reset()}
 reset(){
   const ac=this.ac;
   this.lag=Math.min(.52,Math.max(0,Number(ac.outputLatency)||Number(ac.baseLatency)||0));
   this.haveOutput=false;
   this.prev=this.stamp=this.frame=undefined;
   this.grace=.034;this.guardUntil=-Infinity;
 }
 atEvent(event,paintLead=0){
   const ac=this.ac,ct=ac.currentTime;
   const stamp=typeof performance==='undefined'?0:performance.now();
   let out=ct-this.lag;
   if(ac.getOutputTimestamp&&ac.state==='running'){
     let p;
     try { p=ac.getOutputTimestamp() } catch {}
     if(p&&p.performanceTime>0&&p.contextTime>0){
       const age=(stamp-p.performanceTime)*.001,est=p.contextTime+age;
       const lag=ct-est;
       if(age>-.15&&age<.30&&lag>=-.012&&lag<=.52){
         // Reject isolated driver timestamp jumps; allow real device changes to settle.
         const diff=Math.max(0,lag)-this.lag;
         this.lag=this.haveOutput?this.lag+Math.max(-.012,Math.min(.012,diff*.18)):Math.max(0,lag);
         out=this.haveOutput&&Math.abs(diff)>.043?ct-this.lag:Math.min(ct,est);
         this.haveOutput=true;
       }
     }
   }
   if(this.prev!==undefined&&stamp>=this.stamp&&ac.state==='running'){
     const ahead=this.prev+(stamp-this.stamp)*.001;
     if(Math.abs(out-ahead)<.023)out=ahead+(out-ahead)*.22;
     out=Math.max(this.prev,Math.min(ct,out));
   }
   this.prev=out;this.stamp=stamp;
   if(!event){
     const gap=this.frame===undefined?0:(stamp-this.frame)*.001;
     this.frame=stamp;
     // Keep the frame before a stall open for outstanding input tasks. This
     // only delays irreversible misses and tail completion, never widens hits.
     if(stamp>=this.guardUntil)this.grace=.034;
     if(gap>.040){this.guardUntil=stamp+60;this.grace=Math.min(.52,Math.max(this.grace,gap+.060))}
     return out+paintLead;
   }
   let when=Number(event.timeStamp);
   if(when>1e12&&typeof performance!=='undefined')when-=performance.timeOrigin;
   let queued=when>0?(stamp-when)*.001:0;
   if(queued<0||queued>.52)queued=0;
   return out-queued;
 }
}
let outputClock,rafLead=.009;

"use strict";
const SLOW_SECONDS=4,SLOW_RATE=.48;
// Game clock and Web Audio use one timeline. Speed changes are scheduled on the
// source at the same instant, so suspension or a long frame cannot introduce drift.
class SongClock {
 constructor(start){this.anchor=start;this.position=0;this.until=-Infinity}
 read(t){return this.position+t-this.anchor-(1-SLOW_RATE)*Math.max(0,Math.min(t,this.until)-this.anchor)}
 slow(t,rate){
   this.position=this.read(t);this.anchor=t;this.until=t+SLOW_SECONDS;
   rate.cancelScheduledValues(t);rate.setValueAtTime(SLOW_RATE,t);rate.setValueAtTime(1,this.until)
 }
}

class Battle {
 constructor(level,spec=BASE){
   Object.assign(this,chart(level,spec));
   this.level=level;
   this.window=this.practice?.20:[.20,.175,.135][level];
   this.layout=null;
   this.trapsHit=0;this.avoided=0;this.charge=100;this.activations=0;
   this.refilled=false;this.slowUntil=-1;this.comboPop=-9;this.badAt=-9;this.cheerAt=-9;
   this.trapIndex=0;this.lesson=0;this.holdsComplete=0;this.noteCount=0;
   this.health=50; this.points=0; this.totalValue=0;
   this.cursor=0;this.bot=0;this.checked=0;
   this.combo=0;this.best=0;this.hist=[0,0,0,0];this.faults=0;
   this.holds=[null,null,null,null];
   this.times=[-8,-8,-8,-8];this.keys=[false,false,false,false];
   this.responses=[-8,-8,-8,-8];
   this.last={name:"",time:-10,rank:0};
   this.move=[{p:0,t:-30,end:-30},{p:0,t:-30,end:-30}];
   this.pairTime=-30;this.playedMask=0;
   this.emit=()=>{};
   this.judged=0;
 }
 // WASD and DFJK share D. Infer the layout once from an unambiguous key,
 // or from the opening left note, then keep it until a new layout is used.
 mapLane(code,lane,t){
   if(code==='KeyA'||code==='KeyS'||code==='KeyW')this.layout='wasd';
   if(code==='KeyF'||code==='KeyJ'||code==='KeyK')this.layout='dfjk';
   if(code!=='KeyD')return lane;
   if(!this.layout){
     const first=this.player[0];
     if(first.lane===0&&Math.abs(first.time-t)<=this.window)this.layout='dfjk';
   }
   return this.layout==='dfjk'?0:3
 }
 suspendHolds(t){
   // A blur may suppress keyup. Give the player time to re-grab a held
   // direction on resume, without awarding the whole remaining note.
   for(const n of this.holds)if(n&&n.regrab==null){
     if(t>=n.time+n.len-.11)this.finish(n,n.rank,t);
     else n.regrab=t+Math.min(.24,(n.time+n.len-t)*.8);
   }
 }
 dance(who,p,t,duration){
   this.move[who]={p,t,end:t+duration};
 }
 activate(t){
   if(t<0||this.charge<100||t<this.slowUntil||t>this.spec.finish-.75)return false;
   this.slowUntil=t+SLOW_SECONDS*SLOW_RATE;this.charge=0;this.activations++;return true
 }
 get accuracy(){return this.judged?Math.round(this.totalValue/(this.judged+this.trapsHit+this.faults*.35)*1000)/10:100}
 get support(){return Math.round(this.health)}
 get win(){return this.support>52}
 get outcome(){return this.win?1:this.support<48?-1:0}
 get rank(){const a=this.accuracy;return a>=97?'S':a>=88?'A':a>=75?'B':a>=60?'C':'D'}
 finish(n,rank,t){
   if(n.state===2)return;
   n.state=2;
   if(this.holds[n.lane]===n)this.holds[n.lane]=null;
   this.judged++;this.hist[rank]++;
   const val=[1,.85,.58,0][rank];
   this.totalValue+=val;
   const hit=rank<3;
   this.combo=hit?this.combo+1:0;
   this.best=Math.max(this.combo,this.best);
   this.points+=Math.round((val*300+(n.len&&hit?100:0))*(1+Math.min(50,this.combo)*.012));
   this.health=Math.min(100,Math.max(0,this.health+[1.25,1,.48,-2.1][rank]));
   this.last={time:t,rank,error:n.error,name:['В БИТ!','КРУТО!','ЕСТЬ','МИМО'][rank]};
   if(!hit){this.badAt=t;if(t-this.move[1].t>.13)this.dance(1,0,t,.25);this.responses[n.lane]=t+.15}
   else {
     if(t>=this.slowUntil)this.charge=Math.min(100,this.charge+[5,4,3][rank]);
     if(n.len)this.holdsComplete++;
     if(this.combo%8===0)this.cheerAt=t;
   }
   this.emit(hit?'hit':'miss',n.lane,t,rank);
 }
 step(t,grace=0){
   if(this.practice){
     const bar=Math.floor((t+.03)/(8*this.beat));
     this.lesson=lessonAt(bar);
     if(!this.refilled&&bar>=12){this.refilled=true;this.charge=100}
   }
   while(this.trapIndex<this.decoys.length&&this.decoys[this.trapIndex].time<t-this.window-grace){
     const n=this.decoys[this.trapIndex++];
     if(!n.state){this.avoided++;n.state=2}
   }
   while(this.bot<this.rival.length&&this.rival[this.bot].time<=t){
     let a=this.rival[this.bot++];
     const move=a.mask||(1<<a.lane);
     this.dance(0,move,a.time,a.len||this.beat*.79);
     this.emit('call',a.lane,a.time);
   }
   for(const n of this.holds){
     if(!n)continue;
     if(n.regrab!=null){
       if(t-grace>n.regrab)this.finish(n,3,t);
     }else if(t-grace>=n.time+n.len-.033)this.finish(n,n.rank,t);
   }
   while(this.cursor<this.player.length&&this.player[this.cursor].time<t-this.window-grace){
     let n=this.player[this.cursor++];
     if(!n.state)this.finish(n,3,t);
   }
 }
 press(lane,t){
   if(this.keys[lane])return;
   // Only timestamped input may advance the judgement boundary during a stall.
   this.step(t,.010);this.keys[lane]=true;this.times[lane]=t;
   const active=this.holds[lane];
   if(active&&active.regrab!=null&&t<=active.regrab+.010){
     active.regrab=null;this.dance(1,active.mask,t,active.time+active.len-t);
     return;
   }
   // Free poses during the count-in and breaks. Only group newly pressed keys,
   // so a held direction never interferes with a later, unrelated step.
   const chord=this.keys.reduce((mask,on,k)=>on&&t-this.times[k]<.085?mask|(1<<k):mask,0);
   this.dance(1,chord,t,this.beat*.82);
   if(t<-.2||this.holds[lane])return;
   for(let j=this.trapIndex;j<this.decoys.length;j++){
     const n=this.decoys[j];if(n.time>t+this.window)break;
     if(!n.state&&n.lane===lane&&Math.abs(t-n.time)<=this.window){
       n.state=2;this.trapsHit++;this.combo=0;this.points=Math.max(0,this.points-550);
       this.health=Math.max(0,this.health-7);this.charge=Math.max(0,this.charge-15);
       this.responses[lane]=t+.32;this.badAt=t;
       this.dance(1,0,t,.4);this.last={time:t,rank:3,name:'ЛОВУШКА!'};
       this.emit('trap',lane,t,3);return
     }
   }
   let note,dt=Infinity;
   for(let j=this.cursor;j<this.player.length;j++){
     let n=this.player[j];if(n.time>t+this.window)break;
     if(!n.state&&n.lane===lane&&Math.abs(t-n.time)<dt){note=n;dt=Math.abs(t-n.time)}
   }
   if(!note || dt>this.window){
     const freestyle=this.spec.key==='loud'&&t>=145.88&&t<157.16;
     if(!freestyle&&t>=this.player[0].time-.5 && t<this.player.at(-1).time+this.window){
       this.badAt=t;this.faults++;this.combo=0;this.points=Math.max(0,this.points-50);
       this.health=Math.max(0,this.health-1.6);
       this.responses[lane]=t+.125;

       this.last={time:t,rank:3,name:'МАЗНУЛ!'};
       this.emit('miss',lane,t,3);
     }
     return;
   }
   note.error=t-note.time;
   let rank=dt<=[.095,.080,.055][this.level]?0:dt<=[.15,.128,.10][this.level]?1:2;
   if(note.time!==this.pairTime){this.playedMask=0;this.pairTime=note.time}
   this.playedMask|=1<<lane;
   this.dance(1,note.pair?this.playedMask:chord,t,note.len?Math.max(.16,note.time+note.len-t):this.beat*.83);
   if(note.len){
     note.state=1;note.rank=rank;this.holds[lane]=note;
     this.last={time:t,rank:0,name:'ДЕРЖИ!'};this.emit('hold',lane,t,rank);
   }else this.finish(note,rank,t);
 }
 release(lane,t){
   if(!this.keys[lane])return;
   this.keys[lane]=false;
   const n=this.holds[lane];if(n)this.finish(n,t>=n.time+n.len-.110?n.rank:3,t);
 }
}

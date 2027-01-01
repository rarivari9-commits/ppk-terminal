"use strict";
const LEVELS=['ЛЕГКО','НОРМАЛЬНО','ЖЁСТКО'];
const BASE=LOUD;
const SCHOOL={key:'garage',name:'Гараж · Пульс',bpm:150,phase:0,finish:82.2,count:25};
const DEFAULTS=[BASE,SCHOOL];
// Eight beats in each exchange. The first four are predominantly the opponent's.
// Special phrase endings precede the drop. The last measures use a swung subdivision.
const phrases=[
 ['L-D-U-R-','L-D-U-R-'],['R-U-D-L-','R-U-D-L-'],['D-D-L-R-','D-D-L-R-'],['L-U-RU--','L-U-RU--'],
 ['L-R-DDU-','L-R-DDU-'],['D-UL-R--','D-UL-R--'],['RL-D-UL-','RL-D-UL-'],['LRD-U-R-','LRD-U-R-'],
 ['U-LR-D-R','U-LR-D-R'],['D-D-R-LU','D-D-R-LU'],['L-DRU-L-','L-DRU-L-'],['R-ULd---','R-ULd---'],
 ['l---r---','l---r---'],['d---u---','d---u---'],['L-X-U-Y-','L-X-U-Y-'],['L-R-LRDU','D-U-r---'],
 ['X-D-L-UR','X-D-L-UR'],['RLD-U-RL','RLD-U-RL'],['U-DL-X-D','U-DL-X-D'],['LU-Rd---','LU-Rd---'],
 ['X-R-LUD-','X-R-LUD-'],['U-DUL-RD','U-DUL-RD'],['L-D-Y-R-','L-D-Y-R-'],['L-R-D-U-','L-R-X-U-']
];
const lessons=[
 ['ШАГ В БИТ','Дождись контура и нажми стрелку.','Подойдут и клавиши WASD или DFJK.'],
 ['УДЕРЖАНИЕ','Длинную стрелку держи до конца.','Отпусти, когда пройдёт хвост.'],
 ['ДВОЙНОЙ ШАГ','Видишь две стрелки на одной линии?','Жми обе одновременно.'],
 ['САНДЕВИСТАН','Нажми Shift или шкалу с молнией.','Время замедлится. Попадания вернут заряд.'],
 ['ЛОВУШКИ','Пропускай красные стрелки с крестом.','Они сбивают серию и отнимают очки.'],
 ['ФИНАЛ','Теперь всё вместе. Лови ритм!','']
];
function lessonAt(i){return i>=21?5:i>=17?4:i>=12?3:i>=9?2:i>=5?1:0}
const garagePatterns=['L---R---','D---U---','L-D-U-R-','R-U-D-L-','D-L-R-U-','l---R---','d---u---','L-R-r---','u---R-D-','X---Y---','A---B---','C---E---','L-R-LURD','U-D-RULD','DUL-R-U-','L-R-d---','R-X-U-L-','L---R---','D-U-L-R-','L---Y---','l---R-D-','LU-RD-L-','X-U-DLR-','U-r---L-','L-R-D-X-'];
function chart(level,spec=BASE){
 if(spec.key===LOUD.key)return loudChart(level,spec);
 const player=[],rival=[],decoys=[],practice=spec.key==='garage',custom=spec.key==='custom',beat=60/spec.bpm;
 const {phase,count}=spec;
 function when(i,n){
   const b=i*8+(n>>1);
   const swing=spec.key==='club'&&i>=16?2/3:.5;
   let time=phase+(b+(n%2?swing:0))*beat;
   if(custom&&spec.onsets){
     // Snap to detected local transients within a bounded neighbourhood of the grid.
     let best=0,delta=0,mid=Math.round(time*200);
     for(let k=-9;k<=9;k++){
       const w=(spec.onsets[mid+k]||0)*(1-Math.abs(k)*.06);
       if(w>best){best=w;delta=k/200}
     }
     if(best>1.3)time+=delta*.8;
   }
   return time
 }
 for(let i=0;i<count;i++){
   let m=practice?i:custom?Math.min(23,Math.floor(i*24/count)):i;
   let [call,reply]=phrases[Math.min(m,23)];
   let pre='--------';
   if(practice){
     call=reply=garagePatterns[i];
     if(i>=21)pre='L---R---'
   }else{
     if(m>=5&&m<12&&m%4!==3)pre=level===2?'L--R-D--':'----D---';
     if(m>=16)pre=level===2?'D-LU--R-':'U---D---';
     if(level===2){
       if(m>1&&m<5)pre='----L-R-';
       if(m===5||m===10)reply='RULD-R-U';
       if(m===18||m===22)reply='UDX-RLY-';
     }
     if(i===count-1){pre='L-R-D-U-';reply=level===2?'LDRUY-X-':'L-R-X-U-'}
     if(custom){
       const rotate=(spec.accents?.[i]??i)%4;
       const shift=c=>'LDURldur'[(c===c.toLowerCase()?4:0)+('LDUR'.indexOf(c.toUpperCase())+rotate)%4];
       call=call.replace(/[LDUR]/gi,shift);reply=reply.replace(/[LDUR]/gi,shift);
     }
   }
   for(const [s,out] of [[call+'--------',rival],[pre+reply,player]]){
     for(let n=0;n<16;n++){
       let v=s[n];
       if(!practice&&out===player&&level===0){
         if(n%2===1||n<8&&i!==count-1)continue;
         if(v==='-'&&s[n+1]!=='-')v=s[n+1];
         v=v.toUpperCase().replace('X','L').replace('Y','U')
       }
       if(v==='-')continue;
       const dirs=v==='X'?[0,3]:v==='Y'?[1,2]:v==='A'?[0,2]:v==='B'?[1,3]:v==='C'?[0,1]:v==='E'?[2,3]:['LDUR'.indexOf(v.toUpperCase())];
       const time=when(i,n),len=v===v.toLowerCase()?beat*1.5:0;
       if(time+len>spec.finish-.28)continue;
       for(const lane of dirs)out.push({lane,time,len,pair:dirs.length===2,mask:dirs.reduce((m,l)=>m|(1<<l),0),bar:i,state:0})
     }
   }
   const late=practice?i>=17:m>=17;
   if(late){
     const slots=practice?[i%2?10:12]:level===0?[10]:level===1?[6,11]:[3,7,10,14];
     for(const slot of slots){
       const time=when(i,slot);
       if(time>spec.finish-.34)continue;
       for(let p=0;p<4;p++){
         const lane=(slot*3+i*5+p)%4;
         if([player,decoys].some(list=>list.some(a=>a.lane===lane&&time>=a.time-.46&&time<=a.time+a.len+.46)))continue;
         decoys.push({lane,time,len:0,bar:i,state:0,trap:true});break
       }
     }
   }
 }
 const field=[...player,...decoys].sort((a,b)=>a.time-b.time);
 return {player,rival,decoys,field,spec,beat,practice}
}

// «Электроника» ВМ-12. Physical coordinates are in millimetres on a
// 1890 × 226 fascia. The WebGL and photographic views share one cam.
window.PPKVHS=(()=>{
  'use strict';
  const keys={vhsEject:95,vhsPlay:1002,rewind:1626,forward:1790};
  const faces=Object.keys(keys), TAU=Math.PI*2;
  const glide=(n,k)=>window.PPK_ROOM_MOTION.glide(n,k);
  function pose(p){
    // Present the shell to the receiver and give the gate time to clear
    // the label. Pause at the pinch rollers, then engage the take-up drive.
    const reach=glide((p-.04)/.32,.42),lift=glide(p/.16)-glide((p-.20)/.16);
    const feed=glide((p-.35)/.19,.39),motor=glide((p-.58)/.30,.23);
    const gate=glide((p-.31)/.172,.38)*(1-glide((p-.87)/.118,.37));
    return {reach,lift,gate,feed,motor,offset:.377-.282*feed-.525*motor};
  }
  function controls(){
    const strokes=faces.map(id=>({id,depth:0,target:0,from:0,start:0,hold:0,down:false}));
    let end=0;
    function press(id,down,effects=true){
      const o=strokes.find(s=>s.id===id);if(!o||o.down===down)return;
      const t=performance.now();
      o.down=down;
      if(down)o.hold=t+153;
      if(!effects){o.depth=o.target=+down;o.hold=0;o.start=t-500;return;}
      o.start=down?t:Math.max(t,o.hold);
      o.from=down?o.depth:(t<o.hold?1:o.depth);o.target=+down;
      end=Math.max(end,o.start+(down?165:188));
    }
    function depth(k,t){
      if(t<k.start)return glide((t-k.hold+153)/90);
      const u=Math.min(1,(t-k.start)/(k.target?90:182));
      return k.from+(k.target-k.from)*glide(u,.41);
    }
    function update(fn,now=performance.now()){
      for(const s of strokes){
        const d=depth(s,now);
        if(d!==s.depth){s.depth=d;fn(s.id,d);}
      }
    }
    return {press,update,strokes,moving:()=>performance.now()<=end};
  }
  const layer=(w,h,paint)=>{
    const map=document.createElement('canvas');map.width=w;map.height=h;
    const c=map.getContext('2d');
    const line=(x,y,r,b,ink,size=1)=>{c.strokeStyle=ink;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(r,b);c.stroke()};
    const rect=(x,y,w,h,ink,r=0)=>{c.fillStyle=ink;if(r&&c.roundRect){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}else c.fillRect(x,y,w,h)};
    const grad=(y,h,...colors)=>{const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
    const label=(s,x,y,sz,col='#ecddbb',font='bold',family='monospace')=>{
      c.font=font+' '+sz+'px '+family;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y);
    };
    const circle=(x,y,r,ink)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=ink;c.fill()};
    const bolt=(x,y,s=1)=>{circle(x,y,6*s,'#090a09');circle(x,y,4.6*s,grad(y-s*5,s*10,'#c7c2ae','#383630'));line(x-3*s,y+1*s,x+3*s,y-1*s,'#151616',s*1.6)};
    paint({c,rect,line,label,circle,grad,bolt,w,h});return map;
  };
  const trim=layer(1890,226,({rect,line,grad,label,bolt,w,h})=>{
    rect(0,0,w,h,grad(0,h,'#7b7971','#3d4441','#2c3231','#252a29','#111513'),9);
    for(let i=3;i<h-2;i+=3)rect(0,i,w,1,i%5?'#08080626':'#d7c8aa22');
    rect(5,3,w-10,3,'#c8b991');rect(3,10,w-6,5,'#181e1c');
    rect(4,194,w-8,20,'#141815');rect(5,194,w-10,2,'#9b9177');
    rect(18,34,152,138,'#101715',8);rect(920,34,166,138,'#101715',8);
    rect(1520,34,350,138,'#0c100e',8);
    rect(177,29,741,158,'#030504',12);
    line(185,186,909,186,'#a89777',3);
    label('ВМ-12',96,183,16);label('ЭЛЕКТРОНИКА',329,174,16,'#c6bda8');
    label('ВИДЕО  •  PAL / SECAM',770,174,13,'#c6bda8');
    label('ПУСК / ПАУЗА',1004,182,14);label('ПОИСК',1698,182,14);
    for(let x=1120;x<1490;x+=8)rect(x,172,3,14,'#968c75');
    for(let i=0;i<3;i++)rect(419+25*i,198,23,10,['#9b4732','#e0873c','#e4c47d'][i]);
    for(const x of [18,1871])bolt(x,204,1.35);
  });
  const door=layer(704,127,({rect,grad,label,line,bolt})=>{
    rect(0,0,704,127,grad(0,127,'#5e6256','#38403b','#282d2c','#151a18'),6);
    rect(4,3,696,3,'#aea891');rect(0,111,704,16,'#121514');
    for(let i=0;i<18;i++)rect(489+i*9,34,4,43,i%3?'#747769':'#a39577');
    label('VHS',100,55,43,'#cbbf9d','italic bold','Arial');
    label('▼',352,51,29,'#f3d09a');label('АВТОЗАГРУЗКА',352,82,16,'#d7ceb1');
    line(17,103,688,103,'#707465',2);bolt(21,54);bolt(683,54);
  });
  const caps={};
  for(const id of faces)caps[id]=layer(220,156,({c,grad,line,rect,bolt})=>{
    const tint=id==='vhsEject';
    rect(0,0,220,156,tint?grad(0,156,'#fac386','#db6433','#b83e19'):grad(0,156,'#aea88f','#666960','#4f554d','#323733'),10);
    rect(6,4,208,3,'#e1d7b6');rect(5,145,210,7,'#161c18');rect(7,139,205,2,'#928770');
    const triangle=(x,y,dir,r)=>{
      c.save();c.translate(x,y);c.rotate(dir);c.fillStyle='#ffefc3';c.beginPath();c.moveTo(-r*.8,-r);c.lineTo(.9*r,0);c.lineTo(-r*.8,r);c.fill();c.restore();
    };
    if(tint){triangle(110,55,-TAU/4,39);rect(72,92,76,12,'#ffefc3',2);}
    else if(id==='vhsPlay'){triangle(84,70,0,38);rect(125,37,13,66,'#ffefc3');rect(148,37,13,66,'#ffefc3');}
    else for(const x of [82,138])triangle(x,70,id==='rewind'?Math.PI:0,30);
    for(let i=0;i<9;i++)line(54+i*14,123,60+i*14,123,'#1d211caa',4);
  });
  const tuner=layer(360,1180,({c,grad,circle,label,line,rect,bolt})=>{
    rect(0,0,360,1180,'#101411',16);
    rect(6,6,348,1168,grad(0,1180,'#494c40','#232923','#38362c','#161913'),14);
    rect(14,12,332,1155,'#181f1c',13);rect(18,16,324,1147,'#2a2e26',11);
    for(const [y,r,name] of [[190,100,'КАНАЛ'],[418,73,'ГРОМКОСТЬ']]){
      label(name,180,y-r-46,20);
      for(let j=0;j<=20;j++){
        const a=-2.38+4.76*j/20,x=Math.sin(a),z=-Math.cos(a);
        const b=r+(j%5===0?19:10);line(180+x*r,y+z*r,180+x*b,y+z*b,'#c2af8b',j%5===0?4:2);
      }
      circle(180,y,r-4,'#0b0e0e');
    }
    rect(32,539,296,49,'#131512',6);
    for(let i=0;i<3;i++)rect(51+i*13,552,10,23,['#bf4f23','#e69440','#e6c46c'][i]);
    label('ЭЛЕКТРОНИКА',201,564,22,'#ddc294','italic bold','Arial');
    rect(31,611,298,514,'#0e1110',9);
    for(let j=0;j<46;j++)for(let i=0;i<22;i++)circle(51+i*12+(j%2)*5,623+j*10.8,3.8,'#393b30');
    for(let j=0;j<12;j++){rect(32,616+j*42,296,9,'#171a16');rect(33,616+j*42,294,3,'#64604e');}
    for(const x of [29,331])for(const y of [29,1150])bolt(x,y,1.5);
  });
  const badge=layer(1180,84,({rect,label,line,bolt,grad})=>{
    rect(0,0,1180,84,grad(0,84,'#28281e','#171c19','#211f18'),6);
    for(const y of [5,74])line(6,y,1174,y,'#b2a57a',2);
    for(const x of [21,1158])bolt(x,39,1.4);
    for(let i=0;i<3;i++)rect(56+i*15,23,11,34,['#d26238','#dc9939','#f6d184'][i]);
    label('ЭЛЕКТРОНИКА',269,42,33,'#e9d8b8','italic bold','Arial');
    label('ЦВЕТНОЙ  ТЕЛЕВИЗОР',921,43,20,'#baae8b');label('Ц-432',1090,43,25);
    for(let i=0;i<25;i++)rect(492+i*10,26,4,29,'#575348');
  });
  function meter(){
    let last='';
    const canvas=layer(460,104,()=>{}),c=canvas.getContext('2d');
    function update(video,activity,dir){
      const n=Math.floor(video?.currentTime||0),mode=activity||(dir>0?'▶▶':dir<0?'◀◀':!video?'—':video.paused?'Ⅱ':'▶');
      const code=mode+n;if(last===code)return false;last=code;
      c.fillStyle='#071715';c.fillRect(0,0,460,104);
      c.fillStyle=mode==='▶'?'#9cfbe1':'#ffc280';c.font='bold 47px sans-serif';c.textAlign='center';c.fillText(mode,61,68);
      c.fillStyle='#91f4d0';c.font='bold 71px monospace';
      c.shadowColor='#36daab';c.shadowBlur=10;
      c.fillText([Math.floor(n/3600),Math.floor(n/60)%60,n%60].map((v,i)=>i?String(v).padStart(2,'0'):v).join(':'),287,77);
      c.shadowBlur=0;return true;
    }
    update(null);return {canvas,update};
  }
  return {keys,faces,pose,controls,trim,door,caps,tuner,badge,meter};
})();

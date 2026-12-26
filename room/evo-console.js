// Service glass and electromechanical controls. No second renderer or video loop.
window.PPKEvoDisplay=(()=>{
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.width=344;canvas.height=324;
  const panel={power:true,auto:true,hinge:false,manual:false,brightness:1,volume:.8,muted:false,tab:0,
    message:'',until:0,touch:'',stamp:0,jobs:0};
  try{
    const v=Number(localStorage.getItem('evo.monitor')??.8);
    if(Number.isFinite(v))panel.volume=Math.min(1,Math.max(0,v));
  }catch{}
  const pages={home:'СЕТЬ',files:'АРХИВ',team:'РЕЕСТР',health:'СТАТУС',pack:'ВЕЩИ',login:'ВХОД',trade:'ОБМЕН',tasks:'ЗАКАЗЫ',garage:'ГАРАЖ',armory:'СКЛАД'};
  let last='',page='home',revision=0,progress=0;
  function show(value='home'){page=value;last='';paint(progress);}
  function message(value,id='',duration=1900){
    panel.message=value;panel.touch=id;panel.stamp=performance.now();panel.until=panel.stamp+duration;
    last='';paint(progress);
  }
  function paint(value,fx=true){
    progress=value;
    const now=performance.now(),reading=value>.57&&value<.994;
    const pct=Math.min(100,Math.max(0,Math.floor((value-.57)*238)));
    const note=panel.until>now?panel.message:'',ready=value>=.994;
    const frame=fx&&panel.power?Math.floor(now/(reading?96:500)):0;
    const id=[frame,reading&&pct,note,ready,panel.power,panel.hinge,panel.tab,panel.jobs].join('/');
    if(last===id)return;
    last=id;
    const w=344,h=324;
    c.fillStyle='#06181a';c.fillRect(0,0,w,h);
    const line=(x,y,b,d,a=.9)=>{c.fillStyle='rgba(84,255,177,'+a+')';c.fillRect(x,y,b,d);};
    const print=(s,x,y,px,align='left',col='#73ffc2')=>{
      c.font='bold '+px+'px monospace';c.textAlign=align;c.fillStyle=col;c.fillText(s,x,y,310);
    };
    if(panel.power){
      const label=note||(reading?'ЧТЕНИЕ ЧД':!ready?'ВСТАВЬТЕ ЧД':panel.tab===1?'ГРОМКОСТЬ':panel.tab===2?'ЗАКАЗЫ':panel.hinge?'EVO-NET':'ОПТИКА');
      print('EW·5  '+(panel.auto?'AUTO':'MANU'),14,34,23);
      print(ready?(pages[page]||'EVO'):'STBY',327,34,23,'right');
      line(13,46,318,2);line(13,269,318,2);
      for(let j=0;j<4;j++)line(18+10*j,74-j*6,7,5+j*6,ready?.92:.34);
      print('CH.01  /  '+(panel.muted?'MUTE':'VOL '+Math.round(100*panel.volume)),327,80,20,'right');
      print(label,172,137,37,'center');
      const main=reading?pct+'%':!ready?'— · —':panel.tab===1?Math.round(panel.volume*100)+'%':panel.tab===2?String(panel.jobs).padStart(2,'0'):panel.hinge?'ГОТОВО':'OFF';
      print(main,172,201,52,'center','#b6ffe3');
      for(let i=0;i<24;i++)line(17+13*i,223,10,19,reading?i<pct*.24?.98:.15:ready?(i<panel.volume*24&&!panel.muted?.85:.19):(i===frame%24?.88:.2));
      ['SYS','VOL','JOB'].forEach((s,i)=>{if(i===panel.tab)line(16+i*106,280,96,32,.24);print(s,64+i*106,305,24,'center');});
      for(let j=0;j<h;j+=4){c.fillStyle='#00110a2b';c.fillRect(0,j,w,1);}
    }
    revision++;canvas.dispatchEvent(new Event('paint'));
  }
  return {canvas,panel,show,message,paint,get revision(){return revision;}};
})();

// Draw a truncated fan between the two-dimensional virtual image and the
// actual projected lens. The same geometry is used in the baked fallback.
window.PPKEvoProjection=(()=>{
  const panel=PPKEvoDisplay.panel;
  const glass=document.createElement('button'),beam=document.createElement('div');
  glass.id='evo-projection';beam.id='evo-light';
  glass.type='button';glass.setAttribute('aria-label','Развернуть голограмму EVO-5');
  glass.addEventListener('pointerenter',()=>window.roomGame?.hover(null));
  glass.onclick=()=>{if(!window.roomGame.blocked())window.roomGame.activate('evoScreen');};
  document.body.append(beam,glass);
  let frame=null,key='',asleep=true;
  function hide(){
    if(!key)return;
    key='';glass.style.visibility=beam.style.visibility='hidden';
    if(frame)frame.style.visibility='hidden';
  }
  function attach(next){
    hide();if(frame)frame.removeAttribute('style');
    frame=next;asleep=true;
  }
  function project(on){
    asleep=!on;
    if(!on)hide();
  }
  function place(x,y,level,fx,zoom=1){
    if(asleep||!frame||!panel.power||!panel.hinge||document.hidden||level<.015||y<30||x<0||x>innerWidth)return hide();
    const w=innerWidth,h=innerHeight,headroom=Math.min(y*.68,h*.305);
    const scale=Math.min((w-32)/960,headroom/520,.75)*zoom;
    const width=960*scale,height=520*scale;
    const left=Math.round(width>=w-30?(w-width)/2:Math.max(15,Math.min(w-15-width,x-width*.51)));
    const bottom=Math.round(y-Math.max(25,Math.min(y*.25,h*.103))*zoom);
    const top=bottom-height*level;
    const hash=[x|0,y|0,w,h,Math.round(level*500),Math.round(zoom*500),panel.jobs,panel.brightness,fx].join('/');
    if(hash===key)return;key=hash;
    const tr='translate3d('+left+'px,'+top.toFixed(2)+'px,0) scale('+scale+','+scale*level+')';
    frame.style.transform=glass.style.transform=tr;
    glass.style.visibility=frame.style.visibility=beam.style.visibility='visible';
    frame.style.opacity=String(Math.min(.96,level*panel.brightness*.865));
    glass.style.opacity=String(Math.min(1,level*panel.brightness));
    glass.classList.toggle('still',!fx);
    if(panel.jobs)glass.dataset.job='✉  НОВЫЙ ЗАКАЗ  ·  '+panel.jobs;
    else delete glass.dataset.job;
    const p=(x-left)/width*100;
    Object.assign(beam.style,{width:width+'px',height:(y-bottom+3)+'px',transform:'translate3d('+left+'px,'+bottom+'px,0)',
      clipPath:'polygon(4% 0,96% 0,'+(p+1.6)+'% 100%,'+(p-1.6)+'% 100%)',opacity:String(level*panel.brightness)});
  }
  return {place,hide,attach,project};
})();

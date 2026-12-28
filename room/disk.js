// The physical rack and the photographed desk share one transport clock.
// Only three slots are rendered, regardless of the number of published volumes.
(() => {
  'use strict';
  const bridge=window.PPKViadeylBridge, R=window.PPKRecords;
  const scene=()=>window.roomScene, sound=key=>window.roomSound?.play(key);
  const clamp=x=>Math.min(1,Math.max(0,x));
  let phase='', next=null, hover=null, fx=true, start=0, duration=0, previousFocus;
  let page=0, destination=0, direction=1, source, pages=[], pending;
  const effects=()=>window.roomGame?.effectsEnabled?.()!==false;
  const choosing=()=>phase==='choose';
  const atDesk=()=>!phase&&window.roomGame&&!window.roomGame.blocked()&&!bridge.active&&
    !document.body.classList.contains('camera-travel')&&!window.PPKCabinet?.isOpen()&&!scene()?.getBay?.();
  const fraction=now=>duration?clamp((now-start)/duration):1;
  const pageOf=id=>Math.max(0,Math.floor(source.findIndex(v=>v.id===id)/3));
  function rebuild(){
    if(source===R.volumes)return;
    source=R.volumes;pages=[];
    for(let i=0;i<source.length;i+=3)pages.push(source.slice(i,i+3));
    page=Math.min(page,pages.length-1);
    scene()?.refreshTerminal?.();
  }
  rebuild();
  // Share one feed with the embedded reader. Defer relabelling until the
  // changer is at rest. In particular never exchange a moving disk's texture.
  let latest;
  const listeners=new Set();
  function receive(records,hidden=[]){
    if(phase){pending=[records,hidden];return;}
    pending=null;
    try{R.prepare(records);}catch{return;}
    rebuild();
    latest=[records,hidden];
    for(const fn of listeners)fn(...latest);
    window.PPKPictures?.archive(records,hidden);
  }
  const feed=window.PPKArchiveFeed?.connect(receive);
  function subscribe(fn){
    listeners.add(fn);
    if(latest)queueMicrotask(()=>{if(listeners.has(fn))fn(...latest);});
    return {refresh:()=>feed?.refresh()||Promise.resolve(),close:()=>listeners.delete(fn)};
  }
  function state(now=performance.now()){
    const n=fraction(now), mounted=pageOf(bridge.disk);
    const focus=Number(!!hover||choosing());
    let shown=page,flip=0,progress=next?n:0;
    function turn(from,to,u,sign){
      const f=clamp(u), k=f*f*(3-2*f);
      shown=k<.5?from:to;
      flip=sign*(k<.5?2*k:2*k-2);
    }
    if(phase==='turn')turn(page,destination,n,direction);
    if(next&&mounted!==page){
      // Return the previous disk to its own drawer, turn the tray between
      // the two impacts, then lift the new disk. Keep both travel speeds.
      const t=n*1.18;
      progress=t<.454?t:t<.64?.454+.006*(t-.454)/.186:t-.18;
      if(t<.454)turn(page,mounted,t/.118,-1);
      else turn(mounted,page,(t-.454)/.186,1);
    }
    return {id:bridge.disk,next,hover,focus,progress,time:fx?now*.001:0,
      volumes:pages[shown],page:shown,pages:pages.length,flip,
      current:source.find(v=>v.id===bridge.disk)||source[0],incoming:next?source.find(v=>v.id===next):null,
      powered:!!bridge.frame,reading:!!bridge.reading};
  }
  const slot=key=>/^[012]$/.test(key)?pages[page][Number(key)]:null;
  const label=key=>key==='prev'?'Предыдущий ряд':key==='next'?'Следующий ряд':slot(key)?.title;
  function show(key){
    if(phase&&!choosing())return;
    if(!phase)fx=effects();
    const id=key==='prev'||key==='next'?key:slot(key)?.id||null;
    if(hover===id)return;
    hover=id;
    if(id&&id!==bridge.disk)sound('diskBrush');
    scene()?.refreshTerminal?.();
  }
  // A click picks the physical slot. F2 just hands the existing rack
  // keyboard focus, without changing the camera or hiding the station.
  function finish(){
    phase='';hover=null;next=null;
    document.body.classList.remove('disk-focus');
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;
    if(pending)receive(...pending);
    scene()?.refreshTerminal?.();
  }
  function open(enabled=effects()){
    if(!atDesk())return;
    fx=enabled;phase='choose';previousFocus=document.activeElement;
    document.body.classList.add('disk-focus');
    document.getElementById('room-canvas').focus({preventScroll:true});
    show(String(Math.max(0,pages[page].findIndex(v=>v.id!==bridge.disk))));
  }
  function exit(){if(choosing())finish();}
  function flipPage(dir){
    const keyboard=choosing();
    if((!keyboard&&!atDesk())||pages.length<=1)return;
    fx=effects();
    destination=(page+dir+pages.length)%pages.length;
    direction=dir;phase='turn';hover=null;
    sound('diskSlide');
    start=performance.now();duration=fx?480:0;
    function tick(now){
      if(fraction(now)>=1){
        page=destination;sound('diskSeat');
        if(keyboard){phase='choose';show('0');}else finish();
      }else requestAnimationFrame(tick);
      scene()?.refreshTerminal?.();
    }
    tick(start);
  }
  const sounds=[[.118,'diskEject'],[.164,'diskSlide'],[.447,'diskSeat'],[.494,'diskLift'],[.769,'diskSlide'],[.906,'diskLock']];
  function cycle(){
    if(!atDesk()||source.length<2)return;
    const i=source.findIndex(v=>v.id===bridge.disk);
    swap(source[(i+1)%source.length].id,null);
  }
  function choose(key){
    if(!choosing()&&!atDesk())return;
    if(key==='next'||key==='prev'){flipPage(key==='next'?1:-1);return;}
    const id=slot(key)?.id;
    if(!id||id===bridge.disk){exit();return;}
    swap(id,null);
  }
  // Resolve by published article ID in the room, not by an arbitrary
  // disk name supplied by the child. No draft can trigger the drive.
  function follow(recordId){
    if(phase||!bridge.active||typeof recordId!=='string')return false;
    const raw=(latest?.[0]||window.PPK_ARCHIVE).find(r=>r.id===recordId);
    if(!raw||raw.id===R.catalogId||latest?.[1]?.includes(recordId))return false;
    const disks=R.decode(raw).meta.disks;
    if(disks.includes(bridge.disk))return false;
    const id=disks.find(d=>Object.hasOwn(R.disks,d));
    if(!id)return false;
    swap(id,recordId);return true;
  }
  function swap(id,target){
    fx=effects();
    // A guided request can also refer to a disk from another drawer.
    page=pageOf(id);
    phase='swap';hover=null;next=id;
    document.body.classList.add('disk-focus');
    start=performance.now();
    duration=fx?(target?1840:2800)*(pageOf(bridge.disk)===page?1:1.18):0;
    bridge.begin(id,target,duration);
    let cue=0;
    function animate(now){
      const p=state(now).progress;
      let hit;
      while(cue<sounds.length&&p>=sounds[cue][0])hit=sounds[cue++][1];
      if(hit)sound(hit);
      scene()?.refreshTerminal?.();
      if(fraction(now)<1){requestAnimationFrame(animate);return;}
      try{localStorage.setItem('ppk.viadeyl.disk.v1',id);}catch{}
      window.dispatchEvent(new CustomEvent('ppk:disk-change',{detail:{id,target}}));
      finish();
    }
    animate(start);
  }
  window.addEventListener('wheel',e=>{
    if(!phase||pages.length<2||e.ctrlKey)return;
    e.preventDefault();
    if(Math.abs(e.deltaY)>3)flipPage(Math.sign(e.deltaY));
  },{passive:false});
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
    const k=event.key;
    if(!phase){
      if(k!=='F2'||!atDesk()||event.target.closest?.('input,textarea,select,dialog,[contenteditable=true]'))return;
      event.preventDefault();window.roomGame.activate('disks');return;
    }
    if(!choosing())return;
    if(['Escape','ArrowDown','F2'].includes(k))exit();
    else if(/^[123]$/.test(k))choose(String(Number(k)-1));
    else if(k==='PageDown'||k==='PageUp')flipPage(k==='PageDown'?1:-1);
    else if(k==='ArrowRight'||k==='ArrowLeft'){
      const items=pages[page],i=items.findIndex(v=>v.id===(hover||bridge.disk)), dir=k==='ArrowRight'?1:-1;
      show(String(i<0?0:(i+dir+items.length)%items.length));
    }else if(k==='Enter'&&hover)choose(hover==='prev'||hover==='next'?hover:String(pages[page].findIndex(v=>v.id===hover)));
    else return;
    event.preventDefault();
  },true);
  window.PPKDiskDrive={state,open,exit,choose,follow,cycle,hover:show,label,subscribe,
    get active(){return !!phase;},get busy(){return !!phase&&!choosing();},get choosing(){return choosing();}};
})();

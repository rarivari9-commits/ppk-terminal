// The physical rack and the photographed desk share one transport clock.
// The current volume stays live until the replacement locks in the drive.
(() => {
  'use strict';
  const bridge=window.PPKViadeylBridge, disks=window.PPKRecords.disks, ids=Object.keys(disks);
  const scene=()=>window.roomScene, sound=key=>window.roomSound?.play(key);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const rack=document.createElement('div'), shortcut=document.createElement('button');
  rack.className='rack-caption';rack.hidden=true;
  rack.innerHTML='<button type="button" aria-label="Вернуться к столу">← К столу</button><span role="status"></span>';
  const back=rack.firstElementChild, caption=rack.lastElementChild;
  shortcut.className='drive-shortcut';shortcut.type='button';
  shortcut.setAttribute('aria-keyshortcuts','F2');
  shortcut.textContent='Дискеты Виадеила · F2';
  document.getElementById('scene-container').append(shortcut,rack);
  let phase='', next=null, hover=null, fx=true, start=0, duration=0, previousFocus;
  const choosing=()=>phase==='choose';
  const atDesk=()=>!phase&&window.roomGame&&!window.roomGame.blocked()&&!bridge.active&&
    !document.body.classList.contains('camera-travel')&&!window.PPKCabinet?.isOpen()&&!scene()?.getBay?.();
  const fraction=now=>duration?clamp((now-start)/duration):1;
  function state(now=performance.now()){
    const n=fraction(now);
    const focus=phase==='in'||phase==='out'?window.PPK_ROOM_MOTION.track(phase==='in'?n:1-n):Number(!!phase);
    return {id:bridge.disk,next,hover,focus,progress:next?n:0,time:fx?now*.001:0,
      powered:!!bridge.frame,reading:!!bridge.reading};
  }
  function show(id){
    if(!choosing())return;
    if(!ids.includes(id))id=null;
    if(hover===id&&caption.textContent)return;
    hover=id;
    caption.textContent=!id||id===bridge.disk?'В дисководе · '+disks[bridge.disk]:'Вставить · '+disks[id];
    if(id&&id!==bridge.disk)sound('diskBrush');
    scene()?.refreshTerminal?.();
  }
  async function move(inward){
    phase=inward?'in':'out';hover=null;rack.hidden=true;
    start=performance.now();duration=fx?(inward?1350:1230):0;
    await scene().setShot(inward?'disks':null,duration);
    if(inward){
      phase='choose';caption.textContent='';show(null);rack.hidden=false;
    }else{
      phase='';document.body.classList.remove('disk-focus');
      window.PPKEvoProjection.setAway(false);
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    }
    scene().refreshTerminal?.();
  }
  function open(effects){
    if(!atDesk())return;
    fx=effects;previousFocus=document.activeElement;
    document.body.classList.add('disk-focus');
    document.getElementById('room-canvas').focus({preventScroll:true});
    window.PPKEvoProjection.setAway(true);
    move(true);
  }
  function exit(){if(choosing())move(false);}
  const sounds=[[.118,'diskEject'],[.164,'diskSlide'],[.447,'diskSeat'],[.494,'diskLift'],[.769,'diskSlide'],[.906,'diskLock']];
  function choose(id){
    if(!choosing())return;
    if(id==='close'||id===bridge.disk){exit();return;}
    if(!ids.includes(id))return;
    phase='swap';hover=null;next=id;rack.hidden=true;
    start=performance.now();duration=fx?3200:0;
    let cue=0;
    function animate(now){
      const p=fraction(now);
      // A late frame must not play all the missed impacts at once.
      let hit;
      while(cue<sounds.length&&p>=sounds[cue][0])hit=sounds[cue++][1];
      if(hit)sound(hit);
      scene()?.refreshTerminal?.();
      if(p<1){requestAnimationFrame(animate);return;}
      try{localStorage.setItem('ppk.viadeyl.disk.v1',id);}catch{}
      window.dispatchEvent(new CustomEvent('ppk:disk-change',{detail:{id}}));
      next=null;move(false);
    }
    animate(start);
  }
  shortcut.onclick=()=>window.roomGame.activate('disks');
  back.onclick=exit;
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
    const k=event.key;
    if(!phase){
      if(k!=='F2'||!atDesk()||event.target.closest?.('input,textarea,select,dialog,[contenteditable=true]'))return;
      event.preventDefault();shortcut.click();return;
    }
    if(!choosing())return;
    if(['Escape','ArrowDown','F2'].includes(k))exit();
    else if(/^[123]$/.test(k))choose(ids[Number(k)-1]);
    else if(k==='ArrowRight'||k==='ArrowLeft'){
      const i=ids.indexOf(hover||bridge.disk), dir=k==='ArrowRight'?1:-1;
      show(ids[(i+dir+ids.length)%ids.length]);
    }else if(k==='Enter'&&hover&&event.target!==back)choose(hover);
    else return;
    event.preventDefault();
  });
  window.PPKDiskDrive={state,open,exit,choose,hover:show,
    get active(){return !!phase;},get busy(){return !!phase&&!choosing();},get choosing(){return choosing();}};
})();

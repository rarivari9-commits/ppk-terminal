// Shared by the real-time camera and the compositor that photographs the room.
window.PPK_ROOM_VIEW = function roomView(aspect) {
  const portrait = aspect < .92;
  // Centre the deck on narrow displays so the left cassette remains tappable.
  const x = portrait ? -.56 : .72;
  const y = 1.49;
  const baseAngle = 20 * Math.PI / 180;
  const fov = portrait ? 48 : Math.atan(Math.tan(baseAngle) * Math.max(1, (16 / 9) / aspect)) * 360 / Math.PI;
  return {x, y, z:0, eyeX:x + .85, eyeY:2.72, eyeZ:7.05, fov};
};

window.PPK_EVO_TRAVEL_MS = 4600;

// Distance under a smooth acceleration, a level cruise, then matched braking.
// The integral keeps velocity AND acceleration continuous at the joins.
window.PPK_ROOM_MOTION = (() => {
  function glide(t,ramp=.34) {
    if(t<=0)return 0;
    if(t>=1)return 1;
    const edge=Math.min(t,1-t);
    if(edge>=ramp)return (t-ramp*.5)/(1-ramp);
    const u=edge/ramp, distance=ramp*u*u*u*(1-u*.5)/(1-ramp);
    return t<.5?distance:1-distance;
  }
  // The cabinet track turns much faster as it comes alongside the shelf.
  // Re-time the original path so filmed frames and their pick masks still fit.
  function cabinet(t) {
    const k=glide(t,.26);
    return k+.18*Math.sin(Math.PI*k)+.037*Math.sin(2*Math.PI*k);
  }
  // Integrate a quintic velocity ramp. No step in speed, acceleration or
  // jerk at either stop or where the camera reaches its cruising speed.
  function track(t) {
    if(t<=0)return 0;
    if(t>=1)return 1;
    const ramp=.36, u=Math.min(t,1-t)/ramp;
    if(u>=1)return (t-ramp*.5)/(1-ramp);
    const s=ramp*u**4*(2.5-3*u+u*u)/(1-ramp);
    return t<.5?s:1-s;
  }
  return {
    glide,cabinet,track,
    cabinetMs:2010,bayMs:1940,
    vhsInMs:2370,vhsOutMs:1730,
    curtainMs:distance=>270+810*distance
  };
})();

// A second real camera position at the workbench. Back away on narrow screens
// to keep the wick wheel on the left and the recorder controls on the right.
window.PPK_EVO_VIEW = function evoView(aspect) {
  const fit=Math.max(1,1.55/aspect);
  const scale=Math.min(fit,1.43);
  const x=-4.61+.16*Math.min(1,(fit-1)*4);
  // Keep the lens inside the ceiling and front wall. For an upright phone
  // widen the vertical field after reaching the end of the physical dolly.
  const fov=Math.atan(Math.tan(18.5*Math.PI/180)*fit/scale)*360/Math.PI;
  return {x, y:1.51, z:.06, eyeX:x-1.10*scale,
    eyeY:1.51+1.54*scale, eyeZ:.06+2.67*scale, fov};
};

// The desk is the middle stop. Dragging the room left moves the camera right.
window.PPK_BAY_CONTROLS = function bayControls(canvas,{inBay,blocked,move,canSwipe,allowEdge}) {
  const unavailable=blocked;
  blocked=()=>unavailable()||window.PPKDiskDrive.active;
  const listeners=new AbortController(), options={signal:listeners.signal};
  let edgeTimer=0,edge=0,press=null;
  const stop=()=>inBay()?-1:window.PPKCabinet?.isOpen()?1:0;
  function clearEdge(){
    clearTimeout(edgeTimer);edgeTimer=0;edge=0;
  }
  function travel(direction){
    if(blocked())return false;
    const from=stop(),next=from+direction;
    if(next < -1 || next > 1)return false;
    if(from===1)window.PPKCabinet.close();
    else if(next===1)window.PPKCabinet.open();
    else move(next===-1);
    return true;
  }
  // Only phones and touch tablets show these shortcuts. Use the same travel
  // guards as a swipe, so an in-flight transition can't open another screen.
  // The projection stays on the page while switching between Canvas and WebGL.
  const rail=document.getElementById('navigation-light');
  const shortcut=(icon,label,action)=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML='<svg aria-hidden="true"><use href="#ico-'+icon+'"/></svg>';
    button.append(label);
    button.addEventListener('click',()=>{
      if(blocked())return;
      action();
    },options);
    rail.append(button);
    return button;
  };
  // Some touch browsers suppress the compatibility click right after a pan.
  // Commit a short tap on release and suppress only its synthetic mouse event.
  let tap=null;
  rail.addEventListener('touchstart',event=>{
    const button=event.target.closest('button');
    tap=button && event.touches.length===1 ? {button,point:event.touches[0]} : null;
  },{...options,passive:true});
  rail.addEventListener('touchcancel',()=>{tap=null;},options);
  rail.addEventListener('touchend',event=>{
    const start=tap;tap=null;
    if(!start||!event.cancelable||event.touches.length)return;
    const t=event.changedTouches[0],p=start.point;
    if(!t||t.identifier!==p.identifier||Math.hypot(t.clientX-p.clientX,t.clientY-p.clientY)>12)return;
    event.preventDefault();
    if(!start.button.hidden)start.button.click();
  },{...options,passive:false});
  const station=shortcut('evo','EVO-5',()=>travel(-1));
  const audio=shortcut('tape','Аудио',()=>window.roomGame.activate('radio'));
  const desk=[
    station,
    shortcut('terminal','Терминал',()=>window.roomGame.activate('terminal')),
    shortcut('floppy','Сменить',()=>window.roomGame.activate('floppy')),
    shortcut('tablet','Планшет',()=>window.roomGame.activate('tablet')),
    shortcut('list','Стенд',()=>travel(1))
  ];
  desk[2].classList.add('disk-touch');
  desk[2].setAttribute('aria-label','Сменить дискету');
  const back=shortcut('back','К столу',()=>travel(-stop()));
  function sync(){
    const atDesk=stop()===0;
    for(const button of desk)button.hidden=!atDesk;
    audio.hidden=stop()===1;
    back.hidden=atDesk;
  }
  rail.hidden=false;
  window.addEventListener('ppkbaychange',sync,options);
  window.addEventListener('ppkcabinetchange',sync,options);
  sync();
  canvas.addEventListener('contextmenu',event=>{
    if(event.pointerType==='touch'||press?.touch)event.preventDefault();
  },options);
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||event.buttons||press||blocked()){clearEdge();return;}
    const rim=Math.min(50,innerWidth*.045);
    const side=event.clientX<=rim?-1:event.clientX>=innerWidth-rim?1:0;
    if(side===edge)return;
    clearEdge();edge=side;
    // Keep the edge armed only once until the user leaves it.
    // At EVO-5 the recorder and tape can sit right against the screen edge.
    // Check after hover picking has settled before starting a camera ride.
    if(side)edgeTimer=setTimeout(()=>{if(!allowEdge||allowEdge())travel(side);},650);
  },options);
  canvas.addEventListener('pointerleave',clearEdge,options);
  canvas.addEventListener('pointerdown',event=>{
    clearEdge();
    if(!event.isPrimary||event.button!==0||blocked())return;
    const from=stop();
    // On a narrow display the desk can pan before the camera travels to EVO-5.
    // The antennas reserve horizontal drags for their own hinges.
    press={id:event.pointerId,x:event.clientX,y:event.clientY,from,touch:event.pointerType==='touch',
      left:from===1 || !canSwipe || canSwipe(from===0,event),
      right:from===1 || !canSwipe || canSwipe(false,event)};
  },options);
  canvas.addEventListener('pointerup',event=>{
    if(!press||press.id!==event.pointerId)return;
    const start=press;press=null;
    if(start.from!==stop())return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;
    const distance=Math.max(64,Math.min(220,canvas.clientWidth*.23));
    if(Math.abs(dx)<distance||Math.abs(dx)<Math.abs(dy)*1.35)return;
    const dir=dx>0?-1:1;
    if(dir<0?start.left:start.right)travel(dir);
  },{...options,capture:true});
  function cancel(){press=null;clearEdge();}
  canvas.addEventListener('pointercancel',cancel,options);
  canvas.addEventListener('lostpointercapture',cancel,options);
  window.addEventListener('blur',cancel,options);
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||blocked())return;
    if(event.target?.closest?.('input,textarea,select,[contenteditable="true"],dialog,[role="dialog"],[role="slider"],[role="tablist"]'))return;
    if(event.key==='ArrowDown'&&stop()!==0){
      clearEdge();if(travel(-stop()))event.preventDefault();return;
    }
    const direction=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:event.key==='Escape'?-stop():0;
    if(direction){clearEdge();if(travel(direction))event.preventDefault();}
  },options);
  return ()=>{
    cancel();listeners.abort();rail.hidden=true;
    for(const button of [...desk,audio,back])button.remove();
  };
};

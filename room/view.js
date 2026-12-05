// Shared by the real-time camera and the compositor that photographs the room.
window.PPK_ROOM_VIEW = function roomView(aspect) {
  const portrait = aspect < .92;
  const x = portrait ? -.22 : .72;
  const y = 1.49;
  const baseAngle = 20 * Math.PI / 180;
  const fov = portrait ? 48 : Math.atan(Math.tan(baseAngle) * Math.max(1, (16 / 9) / aspect)) * 360 / Math.PI;
  return {x, y, z:0, eyeX:x + .85, eyeY:2.72, eyeZ:7.05, fov};
};

window.PPK_EVO_TRAVEL_MS = 2400;

// A second real camera position at the workbench. Back away on narrow screens
// so the data cup, projector and the wick wheel remain in the same composition.
window.PPK_EVO_VIEW = function evoView(aspect) {
  const fit=Math.max(1,1.28/aspect);
  const scale=Math.min(fit,1.43);
  // Keep the lens inside the ceiling and front wall. For an upright phone
  // widen the vertical field after reaching the end of the physical dolly.
  const fov=Math.atan(Math.tan(18.5*Math.PI/180)*fit/scale)*360/Math.PI;
  return {x:-4.61, y:1.58, z:.03, eyeX:-4.61+.62*scale,
    eyeY:1.58+1.06*scale, eyeZ:.03+3.03*scale, fov};
};

// The desk is the middle stop. Dragging the room left moves the camera right.
window.PPK_BAY_CONTROLS = function bayControls(canvas,{inBay,blocked,move,canSwipe}) {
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
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||event.buttons||press||blocked()){clearEdge();return;}
    const rect=canvas.getBoundingClientRect(),rim=Math.min(50,rect.width*.045);
    const side=event.clientX<=rect.left+rim?-1:event.clientX>=rect.right-rim?1:0;
    if(side===edge)return;
    clearEdge();edge=side;
    // Keep the edge armed only once until the user leaves it.
    if(side)edgeTimer=setTimeout(()=>travel(side),650);
  },options);
  canvas.addEventListener('pointerleave',clearEdge,options);
  canvas.addEventListener('pointerdown',event=>{
    clearEdge();
    if(!event.isPrimary||event.button!==0||blocked())return;
    const from=stop();
    // On a narrow display the desk can pan before the camera travels to EVO-5.
    // The antennas reserve horizontal drags for their own hinges.
    press={id:event.pointerId,x:event.clientX,y:event.clientY,from,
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
    if(event.target?.closest?.('input,textarea,select,button:not([data-object]),[contenteditable="true"],dialog,[role="dialog"]'))return;
    const direction=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:event.key==='Escape'?-stop():0;
    if(direction && travel(direction))event.preventDefault();
  },options);
  return ()=>{cancel();listeners.abort();};
};

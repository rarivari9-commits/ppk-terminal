// A horizontal gesture may start on a page or on its tab strip. Only claim a
// pointer after direction is clear. Item placement and vertical scrolling win.
(() => {
  'use strict';
  function bind(root,{read,select,preview,finish,enabled=()=>true}) {
    let drag=null,blockClick=false;
    root.addEventListener('pointerdown',e=>{
      blockClick=false;
      if(drag||!e.isPrimary||e.button!==0||!enabled()||
        e.target.closest('input,textarea,select,dialog,summary,a,[data-item],.ld-cell,.ld-slot,.mk-board,.ld-pockets,[contenteditable=true]')||
        (e.target.closest('button')&&!e.target.closest('.leaf,.ev-tabs')))return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:read(),time:e.timeStamp,width:Math.max(root.clientWidth,1)};
    });
    function move(e) {
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.held){
        if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
        if(Math.abs(dx)<1.25*Math.abs(dy)){drag=null;return;}
        drag.held=true;
        root.setPointerCapture(e.pointerId);
        root.classList.add('swiping');
        window.getSelection()?.removeAllRanges();
      }
      e.preventDefault();
      preview?.(Math.min(1,Math.max(0,drag.start-dx/drag.width)));
    }
    function stop(e) {
      if(drag?.id!==e.pointerId)return;
      const p=drag;drag=null;
      if(!p.held)return;
      root.classList.remove('swiping');
      const dx=e.clientX-p.x;
      const passed=Math.abs(dx)>Math.min(132,p.width*.2)||
        (Math.abs(dx)>36&&Math.abs(dx)/Math.max(1,e.timeStamp-p.time)>.46);
      const next=e.type==='pointerup'&&passed?(dx<0?1:0):p.start;
      blockClick=true;select(next);finish?.();
    }
    root.addEventListener('pointermove',move,{passive:false});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,stop);
    root.addEventListener('pointerleave',e=>{if(drag?.id===e.pointerId&&!drag.held)drag=null;});
    root.addEventListener('click',e=>{
      if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
      blockClick=false;
    },true);
  }
  window.PPKSwipe={bind};
})();

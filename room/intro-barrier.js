(() => {
  'use strict';
  // Coordinates are measured on the original 2048 px painting. The eye of
  // the binder clips onto the top edge of the curved centre span.
  const beltStart = 397, beltEnd = 1625, plateLeft = 11, plateTop = 645;
  const paperWidth = 200, paperHeight = 106, eyeY = 4;

  function mount(plate, stage, assetURL) {
    const viewport = stage.closest('.intro-art-viewport') || stage.parentElement;
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.introInteractive = '';
    card.dataset.introNotice = '';
    card.setAttribute('aria-label', 'Табличка: Стоп. Идёт подъём');
    card.setAttribute('aria-pressed', 'false');
    Object.assign(card.style, {
      position: 'absolute', display:'block', width: paperWidth+'px', height: paperHeight+'px',
      minWidth:'0', minHeight:'0', margin:'0', padding:'0', border:'0', borderRadius:'0',
      background:'transparent', boxShadow:'none', opacity:'1', appearance:'none',
      touchAction:'manipulation', pointerEvents:'auto', cursor:'zoom-in',
      outline:'none', transformOrigin:'50% '+eyeY+'px',
      webkitTapHighlightColor:'transparent'
    });
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    Object.assign(image.style, {width:'100%',height:'100%',display:'block',pointerEvents:'none'});
    card.append(image);
    plate.append(card);

    const events = new AbortController();
    const handlers = {signal:events.signal};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let pinned = false, hovering = false, keyboard = false, angle = 0;
    let frame = 0;
    function update() {
      const open = pinned || hovering || keyboard;
      const reducedMotion = reduced.matches || document.body.classList.contains('reduced-effects');
      card.setAttribute('aria-pressed', String(pinned));
      card.style.transition = reducedMotion ? 'none' : 'transform 190ms ease-out';
      card.style.transform = 'rotate('+angle.toFixed(3)+'deg) scale('+(open?1.55:1)+')';
      card.style.cursor = pinned ? 'zoom-out' : 'zoom-in';
      image.style.filter = keyboard ? 'drop-shadow(0 0 2px #f3dfa9)' : '';
    }
    function place() {
      frame = 0;
      const scale = stage.getBoundingClientRect().width / 2048;
      const viewportWidth = viewport.getBoundingClientRect().width;
      if (!scale || !viewportWidth) return;
      const right = 1024 + viewportWidth/(2*scale);
      // On narrow screens slide the clip along the same physical strap so the
      // entire sheet remains reachable, including the full foreground pan.
      const x = Math.min(1500, right-197);
      const u = (x-beltStart)/(beltEnd-beltStart);
      const y = 674*(1-u)*(1-u) + 1468*u*(1-u) + 680*u*u;
      const slope = 2*((734-674)*(1-u) + (680-734)*u)/(beltEnd-beltStart);
      angle = Math.atan(slope)*180/Math.PI + 1.8;
      card.style.left = (x-plateLeft-paperWidth/2)+'px';
      card.style.top = (y+3-plateTop-eyeY)+'px';
      update();
    }
    function schedulePlacement() {
      if (!frame) frame = requestAnimationFrame(place);
    }
    const observer = new ResizeObserver(schedulePlacement);
    observer.observe(viewport);
    schedulePlacement();
    card.addEventListener('pointerenter', event => {
      if(event.pointerType === 'mouse' || event.pointerType === 'pen') {hovering=true;update();}
    }, handlers);
    card.addEventListener('pointerleave', () => {hovering=false;update();}, handlers);
    card.addEventListener('focus', () => {keyboard=card.matches(':focus-visible');update();}, handlers);
    card.addEventListener('blur', () => {keyboard=false;pinned=false;update();}, handlers);
    card.addEventListener('click', event => {
      event.stopPropagation();
      pinned=!pinned;
      if(!pinned) {hovering=false;keyboard=false;}
      update();
    }, handlers);
    card.addEventListener('keydown', event => {
      if(event.key === 'Escape') {
        event.preventDefault();event.stopPropagation();
        pinned=false;hovering=false;keyboard=false;update();
      } else if (event.key==='Enter' || event.key===' ' || event.code==='Space') {
        event.stopPropagation(); // Keep the button's native click action.
      }
    }, handlers);
    const ready = new Promise(resolve => {
      image.onload=()=>resolve(true);
      image.onerror=()=>resolve(false);
      image.src=assetURL('media/intro-barrier-note.webp');
    });
    return {ready,destroy(){
      observer.disconnect();cancelAnimationFrame(frame);events.abort();card.remove();
    }};
  }
  window.PPKIntroBarrier = {mount};
})();

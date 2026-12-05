// A single playback clock drives the photographed flash, lettering and sound accents.
(() => {
  'use strict';
  const root = document.getElementById('intro-film');
  const loader = document.getElementById('room-loading');
  const video = document.getElementById('intro-film-video');
  const lockup = root.querySelector('.intro-film-lockup');
  const quote = root.querySelector('.intro-film-quote');
  const words = [...quote.querySelectorAll('span')];
  const skip = root.querySelector('.intro-film-skip');
  const node = skip.querySelector('canvas');
  const ring = skip.querySelector('circle');
  const recovery = root.querySelector('.intro-film-recovery');
  const retry = root.querySelector('[data-film-play]');
  const leave = root.querySelector('[data-film-leave]');
  const holdDuration = 1240;
  let screening, cancelActive;

  function start({sound,reduced,reveal}) {
    let ended = false, hold = null, animation = 0, lastNodePaint = -Infinity;
    let lastStage = -1, lastTime = 0, showStage = -1, resumeWhenVisible = false;
    let canRetry = false, lastRing = -1, onScreen = false, revealTimer = 0;
    let openingError = null, visibleSeconds = 0, lastPaint = performance.now();
    const listeners = new AbortController();
    const events = {signal:listeners.signal};
    const cue = window.PPK_INTRO_FILM_CUES;
    const context = node.getContext('2d');
    const coverMark = document.querySelector('[data-intro-title]');
    const logoURL = window.PPK_CONVOY_WORDMARK || 'media/convoy-wordmark.png';
    let resolveFinished;
    const finished = new Promise(resolve => { resolveFinished = resolve; });
    const source = window.PPK_MEDIA?.introFilm || 'media/intro-ideal.mp4';
    const noMotion = reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clearHold = () => {
      hold = null;
      delete skip.dataset.holding;
      updateRing(0);
    };

    function positionMark() {
      const box = coverMark?.getBoundingClientRect();
      if (box?.width) {
        Object.assign(lockup.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px'});
      } else {
        Object.assign(lockup.style,{left:'7%',top:'45%',width:'86%'});
      }
    }
    function updateRing(value) {
      const pct = Math.round(100 * Math.min(1,value));
      if (pct === lastRing) return;
      ring.style.strokeDashoffset = 100-pct;
      lastRing = pct;
    }
    function showFilm(stalled=false) {
      if (ended || onScreen) return;
      onScreen = true;
      reveal();
      root.classList.remove('is-cranking');
      root.inert = false;
      positionMark();
      // Flush the cover pose before fading in the CRT layer on top of it.
      root.getBoundingClientRect();
      root.classList.add('is-in');
      root.focus({preventScroll:true});
      if (openingError !== null) showRecovery(openingError);
      else if (stalled && video.readyState < 2) showRecovery(true);
    }
    function allowRecovery() {
      if (!document.hidden && !ended) showFilm(true);
    }
    function paint(time) {
      if (ended) return;
      visibleSeconds += Math.max(0,time-lastPaint)/1000;
      lastPaint=time;
      if (!onScreen && visibleSeconds >= 4.20 &&
          (video.currentTime >= cue.leader || openingError !== null)) showFilm();
      if (!onScreen) { animation=requestAnimationFrame(paint); return; }
      if (hold) {
        const fraction = (time - hold.from)/holdDuration;
        updateRing(fraction);
        if (fraction >= 1) { finish(); return; }
      }
      if (context && (lastNodePaint === -Infinity || (!noMotion && time-lastNodePaint >= 83))) {
        window.drawViadeyl(context, noMotion ? 1.2 : time/1000, node.width, node.height, {transparent:true,zoom:1.45});
        lastNodePaint=time;
      }
      syncLettering();
      animation = requestAnimationFrame(paint);
    }

    function syncLettering() {
      const t = Math.max(0,video.currentTime-cue.leader);
      const hasLockup = t < cue.flashEnd;
      if (hasLockup !== !lockup.hidden) lockup.hidden = !hasLockup;
      if (hasLockup) {
        lockup.toggleAttribute('data-ideal',t >= cue.idealStart);
        const fade = Math.min(1,Math.max(0,(cue.flashEnd - t)/(cue.flashEnd-cue.flashStart)));
        const opacity = t < cue.flashStart ? 1 : fade*fade*fade;
        if (lockup.style.opacity !== String(opacity)) lockup.style.opacity = opacity;
      }
      const stage = t < cue.questionEnd && t >= cue.words[0]
        ? cue.words.filter(at => t >= at).length : 0;
      if (stage !== showStage) {
        quote.hidden = stage === 0;
        words.forEach((word,i) => word.classList.toggle('lit',i<stage));
        showStage = stage;
      }
      // A stalled decoder or a manual seek must not fire all past hits at once.
      if (stage && stage !== lastStage && Math.abs(t-lastTime)<.22 && !video.seeking &&
          !video.paused && sound && t-cue.words[stage-1]<.17) {
        window.PPK_SOUNDS?.impact(stage-1);
      }
      lastStage = stage;
      lastTime = t;
    }
    function showRecovery(failed) {
      if (ended) return;
      if (!onScreen) { openingError = failed;return; }
      canRetry = failed;
      recovery.hidden = false;
      recovery.querySelector('p').textContent = failed
        ? 'Не удалось воспроизвести фильм.' : 'Воспроизведение приостановлено.';
      retry.textContent = failed ? 'Повторить' : 'Запустить видео';
      retry.focus({preventScroll:true});
    }
    function resume() {
      if (ended) return;
      recovery.hidden = true;
      if (canRetry) { canRetry = false;video.load(); }
      if (sound) window.PPK_SOUNDS?.primeFilm();
      // play() runs on the actual Continue/Retry event before any awaited fade.
      video.play().catch(error => {
        if (ended || document.hidden || error.name === 'AbortError') return;
        showRecovery(error.name !== 'NotAllowedError');
      });
    }
    function finish() {
      if (ended) return;
      ended = true;
      clearTimeout(revealTimer);
      clearHold();
      cancelAnimationFrame(animation);
      listeners.abort();
      window.PPK_SOUNDS?.stopFilm();
      // Freeze the last frame during skip; lower its sound into the same blackout.
      const initialVolume = video.volume;
      const fadeMs = noMotion ? 165 : 590;
      const started = performance.now();
      root.classList.add('is-leaving');
      function close() {
        video.pause();
        video.removeAttribute('src');video.load();
        loader.classList.add('art-consumed');
        root.hidden = true;
        root.remove();
        cancelActive = null;
        // Fullscreen belongs to the site; it remains stable into the room.
        resolveFinished();
      }
      function fadeSound(time) {
        if (!video.paused) video.volume = initialVolume*Math.max(0,1-(time-started)/fadeMs);
        if (!document.hidden && time-started<fadeMs) requestAnimationFrame(fadeSound);
      }
      requestAnimationFrame(fadeSound);
      setTimeout(close,document.hidden ? 0 : fadeMs+36);
    }
    function startHold(source,which,x,y) {
      if (!onScreen || ended || hold) return;
      hold = {source,which,x,y,from:performance.now()};
      skip.dataset.holding = '';
    }
    root.addEventListener('pointerdown',event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('.intro-film-recovery')) return;
      event.preventDefault();
      if (event.target.closest('.intro-film-skip')) skip.focus({preventScroll:true});
      startHold('pointer',event.pointerId,event.clientX,event.clientY);
      root.setPointerCapture?.(event.pointerId);
    },events);
    root.addEventListener('pointermove',event => {
      if (hold?.source==='pointer' && hold.which === event.pointerId &&
          Math.hypot(event.clientX-hold.x,event.clientY-hold.y)>30) clearHold();
    },events);
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      root.addEventListener(type,event => { if (hold?.which === event.pointerId) clearHold(); },events);
    }
    const isHoldKey = event => [' ','Enter','Escape'].includes(event.key);
    document.addEventListener('keydown',event => {
      if (!onScreen || (!recovery.hidden && recovery.contains(event.target))) return;
      if (event.key === 'Tab' && recovery.hidden) { event.preventDefault();skip.focus({preventScroll:true});return; }
      if (!isHoldKey(event) || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) startHold('key',event.key);
    },{...events,capture:true});
    document.addEventListener('keyup',event => {
      if (hold?.source === 'key' && event.key === hold.which) { event.preventDefault();clearHold(); }
    },{...events,capture:true});
    // Assistive technology can activate a button directly, without a pointer/held key.
    skip.addEventListener('click',event => { if (event.detail===0 && !hold) finish(); },events);
    window.addEventListener('blur',clearHold,events);
    window.addEventListener('resize',() => requestAnimationFrame(positionMark),events);
    document.addEventListener('visibilitychange',() => {
      clearHold();
      lastPaint=performance.now();
      if (document.hidden) {
        clearTimeout(revealTimer);
        resumeWhenVisible = !video.paused;
        if (resumeWhenVisible) { video.pause();window.PPK_SOUNDS?.stopFilm(); }
      } else {
        if (!onScreen) revealTimer=setTimeout(allowRecovery,Math.max(350,7100-visibleSeconds*1000));
        if (resumeWhenVisible) {resumeWhenVisible=false;resume();}
      }
    },events);
    leave.addEventListener('click',finish,events);
    retry.addEventListener('click',resume,events);
    video.addEventListener('playing',() => {
      if (!recovery.hidden && recovery.contains(document.activeElement)) root.focus({preventScroll:true});
      openingError = null;recovery.hidden = true;
    },events);
    video.addEventListener('error',() => showRecovery(true),events);
    video.addEventListener('ended',finish,events);
    video.addEventListener('seeked',syncLettering,events);

    root.hidden = false;root.inert = true;root.classList.add('is-cranking');
    root.classList.toggle('low-motion',noMotion);
    root.querySelectorAll('.intro-film-wordmark img').forEach(image => { image.src = logoURL; });
    words.forEach(word => { word.dataset.ink = word.textContent; });
    positionMark();
    video.muted = !sound;
    video.src = source;
    cancelActive = finish;
    resume();
    const page = document.documentElement;
    if (!document.fullscreenElement && document.fullscreenEnabled && page.requestFullscreen) {
      page.requestFullscreen({navigationUI:'hide'}).catch(() => {}); // Embedded players can disallow native fullscreen.
    }
    revealTimer=setTimeout(allowRecovery,7100);
    animation=requestAnimationFrame(paint);
    return finished;
  }

  window.PPKIntroFilm = {play:options => (screening ||= start(options)),cancel:() => cancelActive?.()};
})();

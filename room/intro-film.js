// A single playback clock drives the photographed flash, lettering and sound accents.
(() => {
  'use strict';
  const root = document.getElementById('intro-film');
  const loader = document.getElementById('room-loading');
  const video = document.getElementById('intro-film-video');
  const lockup = root.querySelector('.intro-film-lockup');
  const quote = root.querySelector('.intro-film-quote');
  const words = [...quote.querySelectorAll('span')];
  const strokeDurations = [.58,.12,.43,.70];
  words[0].textContent = words[0].textContent.replace(/^и/, 'И');
  const promise = document.createElement('div');
  promise.className = 'intro-film-promise';
  promise.hidden = true;
  promise.setAttribute('aria-hidden','true');
  const copy = document.createElement('div');
  copy.className = 'document-copy';
  promise.append(copy);
  quote.after(promise);

  // Attach each ink run to a letter stem so it follows the typesetting at every size.
  const lines = ['Все их обещания', 'никогда не будут', 'исполнены.'];
  const stems = [
    [[0,.20,.30],[7,.47,.54],[13,.78,.26]],
    [[0,.20,.36],[8,.18,.49],[14,.29,.33]],
    [[0,.16,.57],[2,.78,.25],[6,.24,.40]]
  ];
  // Use film time for every keystroke. A seek or a paused tab cannot leave
  // the carriage behind. The second pass restrikes the same lines faster.
  const cadence = [.048,.038,.057,.044,.052,.04];
  let nextKey = 0;
  const rows = lines.map((text,row) => {
    const line = document.createElement('span');
    line.className = 'document-line';
    line.dataset.text = text;
    let previous = 0;
    for (const [index,x,length] of stems[row]) {
      line.append(text.slice(previous,index));
      const letter = document.createElement('span');
      letter.className = 'document-stem';
      letter.textContent = text[index];
      letter.style.setProperty('--stem-x', x * 100 + '%');
      letter.style.setProperty('--bleed-length', length + 'em');
      line.append(letter);
      previous = index+1;
    }
    line.append(text.slice(previous));
    if (row) copy.append(' ');
    copy.append(line);
    const times = [...text].map((letter,i) => {
      const stamp = nextKey;
      nextKey += letter === ' ' ? .074 : cadence[(row+i)%cadence.length];
      return stamp;
    });
    nextKey += .146;
    return {line, times, shown:-1};
  });

  const unit = n => Math.max(0, Math.min(1, n));
  const easeOut = n => 1 - (1 - unit(n)) ** 3;
  function typeDocument(seconds, alarm, reduced) {
    const time = reduced ? Infinity : seconds * (alarm ? 2.8 : 1);
    for (const row of rows) {
      const index = row.times.findIndex(stamp => stamp > time);
      if (row.shown === index) continue;
      row.shown = index;
      row.line.style.visibility = index === 0 ? 'hidden' : '';
      row.line.toggleAttribute('data-striking',index > 0);
      if (index > 0) row.line.style.setProperty('--untyped', (100 * (1 - index / row.times.length)) + '%');
      else row.line.style.removeProperty('--untyped');
    }
  }
  function writeQuestion(t, cue) {
    const [, join,, question] = cue.words;
    // Hold the first word on the optical centre until the voice continues.
    const solo = 1 - easeOut((t - join + .26) / .42);
    const lift = 1 - easeOut((t - question + .12) / .36);
    quote.style.setProperty('--solo', (22 * solo).toFixed(2) + '%');
    quote.style.setProperty('--lift', (.40 * lift).toFixed(3) + 'em');
    quote.style.setProperty('--underline', easeOut((t - question - .53) / .39).toFixed(3));
    words.forEach((word,i) => {
      const age = t - cue.words[i];
      if (age < 0) return;
      const written = unit(age / strokeDurations[i]);
      // Draw the stroke in short accelerations, slowing where the pen turns.
      const pen = written + Math.sin(written * 6 * Math.PI) * .023;
      if (written === 1) word.style.removeProperty('--pen');
      else word.style.setProperty('--pen', (pen * 120 - 10).toFixed(2) + '%');
    });
  }
  // During these two repetitions the source has already burnt the following
  // sentence into the lower black matte. Cover only that row, in video coordinates.
  const subtitleMask = document.createElement('div');
  subtitleMask.className = 'intro-film-caption-mask';
  subtitleMask.hidden = true;
  video.after(subtitleMask);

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
    let lastTime = -1, showStage = -1, showPass = 0, resumeWhenVisible = false;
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
    // Both subsets are embedded. Decode only when the viewer enters the film.
    document.fonts?.load('400 40px "PPK Type"', 'обещания').catch(() => {});
    document.fonts?.load('700 40px "PPK Pen"', 'владеть').catch(() => {});
    const clearHold = () => {
      hold = null;
      delete skip.dataset.holding;
      updateRing(0);
    };

    function positionMark() {
      const availableHeight = video.clientHeight - (parseFloat(getComputedStyle(video).paddingBottom) || 0);
      const vw = video.videoWidth || 854, vh = video.videoHeight || 480;
      const scale = Math.min(video.clientWidth/vw,availableHeight/vh);
      Object.assign(subtitleMask.style,{
        left: ((video.clientWidth-vw*scale)/2) + 'px', width: vw*scale + 'px',
        top: Math.floor((availableHeight-vh*scale)/2 + vh*scale*.9125) + 'px',
        height: Math.ceil(vh*scale*.058) + 'px'
      });
      const box = coverMark?.getBoundingClientRect();
      if (box?.width) {
        Object.assign(lockup.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px'});
      } else {
        Object.assign(lockup.style,{left:'7%',top:'calc(50% - 4.23vw)',width:'86%'});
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
      // Opacity follows playback (also on seeks and pauses) and is already zero at the cut.
      if (stage && lastTime !== t) {
        quote.style.opacity = String(unit((cue.questionEnd-t)/cue.questionFade));
        if (!noMotion) writeQuestion(t, cue);
      }
      const pass = t >= cue.alarm.start && t < cue.alarm.end ? 3 :
        t >= cue.statement.start && t < cue.statement.end ? 2 : 0;
      if (pass !== showPass) {
        promise.hidden = !pass;
        promise.dataset.pass = String(pass);
        showPass = pass;
      }
      if (pass && lastTime !== t) {
        const span = pass === 3 ? cue.alarm : cue.statement;
        typeDocument(t - span.start, pass === 3, noMotion);
        promise.style.opacity = String(Math.min(1,(t-span.start)/.09,(span.end-t)/span.fade));
        if (pass === 3) promise.style.setProperty('--bleed',noMotion ? '.72' :
          Math.min(1,Math.max(0,(t-span.start-.22)/(span.end-span.start-.65))).toFixed(3));
      }
      const masking = t >= cue.maskStart && t < cue.maskEnd;
      if (subtitleMask.hidden === masking) subtitleMask.hidden = !masking;
      // Play only a boundary actually crossed by uninterrupted forward playback.
      if (lastTime >= 0 && t >= lastTime && t-lastTime < .28 && !video.seeking &&
          !video.paused && sound) {
        const beat = stage ? cue.words[stage-1] :
          pass === 2 ? cue.statement.start : pass === 3 ? cue.alarm.start : Infinity;
        if (lastTime < beat && t >= beat) window.PPK_SOUNDS?.impact(stage ? stage-1 : pass+2);
      }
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
    video.addEventListener('loadedmetadata',positionMark,events);
    video.addEventListener('pause',() => root.setAttribute('data-film-paused',''),events);
    video.addEventListener('playing',() => {
      root.removeAttribute('data-film-paused');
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

// The cover owns the first gesture. The controller signals readiness only after
// restoring the saved scene and presenting an actual frame of the room.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const loader = $('room-loading'), art = $('intro-art');
  const status = $('intro-loading-status'), progress = $('intro-progress');
  const prompt = $('intro-continue');
  let preferences = {};
  try { preferences = JSON.parse(localStorage.getItem('ppk.archive.room.v1')) || {}; } catch {}
  const skip = preferences.skipIntro === true;
  const reduced = preferences.effects === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = () => performance.now();
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  let scene = null, ticker = 0, displayed = -1, artVisibleAt = 0;
  const listeners = new AbortController();
  const events = {signal:listeners.signal};
  let acknowledge, roomReady = false;
  const acknowledged = new Promise(resolve => { acknowledge = resolve; });
  const started = now();
  const showcase = reduced ? 4400 : 11000;

  function setProgress(value) {
    if (value === displayed) return;
    displayed = value;
    progress.firstElementChild.style.transform = 'scaleX(' + value / 100 + ')';
    progress.setAttribute('aria-valuenow', String(value));
    $('intro-percent').textContent = value + '%';
  }
  function stop() {
    clearInterval(ticker);
    listeners.abort();
    scene?.pause();
  }
  function proceed(event) {
    if (loader.dataset.phase !== 'ready') return;
    event.preventDefault();
    event.stopPropagation();
    loader.dataset.phase = 'ignition';
    art.inert = true;
    prompt.hidden = true;
    listeners.abort();
    scene?.startEngine();
    // The silent leader gives the visible engine time to catch; the same gesture
    // starts the movie decoder and opens fullscreen without a second permission.
    window.PPKIntroFilm.play({sound:preferences.sound !== false, reduced, reveal:() => {
      loader.dataset.phase = 'film';
      scene?.pause(.78);
    }}).then(() => {
      if (loader.dataset.phase !== 'film') return;
      window.roomSound?.enterRoom(preferences);
      loader.dataset.phase = roomReady ? 'entry' : 'await-room';
      if (!roomReady) {
        $('loading-label').textContent = 'Подготовка комнаты';
        status.hidden = false;
      }
      acknowledge();
    });
  }
  function beginScene() {
    if (skip) {
      loader.dataset.phase = 'quick';
      window.roomSound?.enterRoom(preferences);
      return Promise.resolve();
    }
    loader.dataset.phase = 'loading';
    // The room restores concurrently; its network latency does not hold the cover open.
    ticker = setInterval(() => {
      const fraction = Math.min(1, (now() - started) / showcase);
      const eased = 1 - (1 - fraction) ** 1.45;
      setProgress(Math.floor(96 * eased));
    }, 90);
    scene = window.PPK_INTRO_SCENE.mount(art, {soundEnabled:() => preferences.sound !== false, reducedMotion:reduced});
    return Promise.resolve(scene.ready).then(() => {
      artVisibleAt = now();
      loader.classList.add('art-loaded');
    });
  }
  const artReady = beginScene();
  prompt.addEventListener('click',proceed,events);
  document.addEventListener('keydown', event => {
    if (event.target instanceof Element && event.target.closest('[data-intro-interactive]')) return;
    if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (['Tab','Shift','Control','Meta','Alt','CapsLock','NumLock','ScrollLock'].includes(event.key)) return;
    proceed(event);
  }, {...events,capture:true});

  async function presentOpening() {
    if (skip) return;
    // A slow decorative plate cannot block the Continue prompt for more than a minute.
    let timeout;
    await Promise.race([artReady,new Promise(resolve => {timeout=setTimeout(resolve,48000);})]);
    clearTimeout(timeout);
    const deadline = Math.max(started + showcase, artVisibleAt + (reduced ? 0 : 700));
    await pause(Math.max(0, deadline - now()));
    if (loader.dataset.phase === 'failed') return acknowledged;
    clearInterval(ticker);
    setProgress(100);
    await pause(reduced ? 0 : 160);
    if (loader.dataset.phase === 'failed') return acknowledged;
    status.hidden = true;
    prompt.hidden = false;
    loader.dataset.phase = 'ready';
    if (document.activeElement === document.body) prompt.focus({preventScroll:true});
    await acknowledged;
  }

  async function revealRoom() {
    loader.dataset.phase = 'reveal';
    stop();
    if (!skip && !reduced && loader.animate && !document.hidden) {
      const fade = loader.animate([{opacity:1},{opacity:0}],{duration:380,easing:'ease-out',fill:'forwards'});
      await fade.finished.catch(()=>{});
    }
    scene?.destroy();
    loader.remove();
    document.documentElement.classList.remove('room-loading');
  }
  const opening = presentOpening().catch(() => { window.roomLoadFailed();return acknowledged; });
  window.PPKIntro = {
    async waitForPlayer() {
      roomReady = true;
      await opening;
      if (loader.dataset.phase === 'await-room') loader.dataset.phase = 'entry';
    },
    revealRoom,
    stop() { stop();window.PPKIntroFilm?.cancel(); }
  };
})();

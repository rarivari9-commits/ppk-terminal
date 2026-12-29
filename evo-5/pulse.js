(() => {
  'use strict';
  // The graph transitions retain the Kenney glitch_001 grains (CC0).
  // https://kenney.nl/assets/interface-sounds
  const clips = ['entry', 'return'].map(name => {
    const audio = new Audio('../room/evo-net/' + name + '.mp3?v=29');
    audio.preload = 'auto';
    return audio;
  });
  // Original contact recording with shaped resonances. Six 160 ms cells for
  // keys, then six for the deeper detents. One small request, no fetch on drag.
  const bytes = fetch('../room/evo-net/cues/contacts-33.wav')
    .then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  const Context = window.AudioContext || window.webkitAudioContext;
  let ctx, output, bank, serial = 0;
  let volume = .8, enabled = window === window.parent;
  let lastCue = -Infinity, lastTick = -Infinity;
  const voices = new Set();
  const audible = () => enabled && volume > 0 && !document.hidden;
  function stop() {
    ++serial;
    for (const clip of clips) clip.pause();
    for (const source of voices) source.stop();
    voices.clear();
    lastTick = lastCue = -Infinity;
  }
  function configure(profile) {
    enabled = profile.sound !== false;
    volume = Number.isFinite(profile.volume) ? Math.min(1, Math.max(0, profile.volume)) : .8;
    if (output) output.gain.value = volume;
    for (const clip of clips) clip.volume = volume;
    if (!audible()) stop();
  }
  function warm() {
    if (!Context || !audible()) return;
    try {
      if (!ctx) {
        ctx = new Context({latencyHint:'interactive'});
        output = ctx.createGain();
        output.gain.value = volume;
        output.connect(ctx.destination);
        bank = bytes.then(b => b && ctx.decodeAudioData(b)).catch(() => null);
      }
      if (ctx.state !== 'running') return ctx.resume();
      return true;
    } catch { return false; }
  }
  function unlock() {
    if (ctx?.state !== 'running') warm()?.catch?.(() => {});
  }
  for (const type of ['pointerdown','keydown','touchend']) {
    document.addEventListener(type, unlock, {capture:true, passive:true});
  }
  window.PPKTerminalSession?.ready.then(configure);
  window.addEventListener('ppk:terminal-profile', e => configure(e.detail));
  window.addEventListener('message', e => {
    if (e.source === window.parent && e.origin === location.origin && e.data?.type === 'ppk:evo:sleep') {
      enabled = false;
      stop();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);

  // Exhaust a shuffled set before reusing a take. Keep the two most recent
  // takes out of the running at the seam between sets as well.
  function rotation() {
    let bag = [], last = -1, before = -1;
    return () => {
      if (!bag.length) bag = [0,1,2,3,4,5];
      const pool = bag.filter(id => id !== last && id !== before);
      const id = pool[Math.floor(Math.random() * pool.length)];
      bag.splice(bag.indexOf(id), 1);
      before = last;
      return last = id;
    };
  }
  const key = rotation(), detent = rotation(), transition = rotation();
  // Relative level, starting and ending playback rate. Navigation has a
  // directional sweep. Status messages are distinct from routine inputs.
  const cues = {
    select:[.73, 1, 1], slider:[.76, 1, 1], next:[.87, .88, 1.24],
    back:[.86, 1.08, .74], save:[.9, .88, .8],
    submit:[.97, .92, 1.31], error:[.94, .81, .61]
  };
  window.EvoCue = async (kind, value = 0) => {
    if (!Object.hasOwn(cues, kind) || !audible()) return;
    const now = performance.now(), tick = kind === 'slider';
    if (tick && now - lastTick < 78) return;
    if (kind === 'select' && now - lastCue < 90) return;
    const rapid = tick && now - lastTick < 165;
    if (tick) lastTick = now;
    lastCue = now;
    const request = ++serial;
    try {
      const wake = warm();
      if (!wake) return;
      const [buffer] = await Promise.all([bank, wake]);
      if (!buffer || request !== serial || !audible() || performance.now() - now > 150) return;
      const [level, start, end] = cues[kind];
      const slot = tick ? detent() + 6 : key();
      const direction = tick ? Math.pow(2, Math.max(-10, Math.min(10, value)) / 40) : 1;
      const ratio = direction * (.977 + .046 * Math.random());
      const at = ctx.currentTime;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(start * ratio, at);
      if (start !== end) source.playbackRate.exponentialRampToValueAtTime(end * ratio, at + .055);
      gain.gain.value = level * (rapid ? .68 : 1) * (.955 + .09 * Math.random());
      source.connect(gain).connect(output);
      source.onended = () => {
        source.disconnect(); gain.disconnect(); voices.delete(source);
      };
      source.start(at, slot * .16, .155);
      voices.add(source);
    } catch { /* An unavailable audio device must never interrupt the form. */ }
  };
  // Explicit actions run first. A button can remove itself from the DOM.
  const clickSerial = new WeakMap();
  document.addEventListener('click', e => clickSerial.set(e, serial), true);
  document.addEventListener('click', e => {
    if (clickSerial.get(e) !== serial) return;
    const path = e.composedPath();
    if (path.some(n => n.matches?.('[data-go],#hub,.q-zero'))) return;
    if (path.some(n => n.matches?.('button,summary,input[type=checkbox],input[type=radio]'))) window.EvoCue('select');
  });
  document.addEventListener('change', e => {
    if (e.target.matches?.('select,input[type=range]')) window.EvoCue('select');
  });
  window.EvoPulse = back => {
    if (!audible()) return;
    stop();
    const clip = clips[back ? 1 : 0];
    clip.currentTime = 0;
    clip.preservesPitch = false;
    clip.playbackRate = .95 + transition() * .02;
    clip.play().catch(() => {});
  };
})();

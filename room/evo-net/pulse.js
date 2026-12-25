// Transition effects include grains of Kenney's glitch_001 (CC0).
// https://kenney.nl/assets/interface-sounds
(() => {
  'use strict';
  if (typeof Audio !== 'function') return;
  const clips = ['entry', 'return'].map(name => {
    const audio = new Audio(name + '.mp3?v=29');
    audio.preload = 'auto';
    return audio;
  });
  let active, enabled = window === window.parent;
  function stop() {
    active?.pause();
    active = null;
  }
  function configure(profile) {
    enabled = profile.sound !== false;
    const gain = Number.isFinite(profile.volume) ? Math.min(1, Math.max(0, profile.volume)) : .8;
    for (const clip of clips) clip.volume = gain;
    if (!enabled || gain === 0) stop();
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
  window.EvoPulse = back => {
    if (!enabled || document.hidden) return;
    stop();
    active = clips[back ? 1 : 0];
    active.currentTime = 0;
    active.play().catch(() => {});
  };
})();

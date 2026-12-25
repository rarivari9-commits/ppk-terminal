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
  // Six short UI sounds from Kenney Interface Sounds, CC0. Load on first use.
  const cues = {select:'click',next:'maximize',back:'minimize',save:'drop',submit:'confirmation',error:'error'};
  const samples = new Map();
  let volume = .8;
  function play(clip) {
    if (!enabled || document.hidden || !volume) return;
    stop();
    active = clip;
    clip.currentTime = 0;
    clip.play().catch(() => {});
  }
  window.EvoCue = kind => {
    if (!Object.hasOwn(cues, kind) || !enabled || !volume || document.hidden) return;
    if (!samples.has(kind)) samples.set(kind, new Audio('cues/' + cues[kind] + '_001.wav'));
    const clip = samples.get(kind);
    clip.volume = volume * .28;
    play(clip);
  };
  let active, enabled = window === window.parent;
  function stop() {
    active?.pause();
    active = null;
  }
  function configure(profile) {
    enabled = profile.sound !== false;
    const gain = Number.isFinite(profile.volume) ? Math.min(1, Math.max(0, profile.volume)) : .8;
    volume = gain;
    for (const clip of samples.values()) clip.volume = volume * .28;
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
  window.EvoPulse = back => play(clips[back ? 1 : 0]);
})();

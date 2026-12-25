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
  // The application shares one soft glass transient, with different decay times.
  // Remixed select_001, glass_001, bong_001 and tick_001 from Kenney Interface Sounds, CC0.
  // https://github.com/Calinou/kenney-interface-sounds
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
  let lastCue=-Infinity;
  window.EvoCue = kind => {
    if (!Object.hasOwn(cues, kind) || !enabled || !volume || document.hidden) return;
    const now=performance.now();
    if(kind==='select'&&now-lastCue<78)return;
    lastCue=now;
    if (!samples.has(kind)) samples.set(kind, new Audio('cues/' + cues[kind] + '_001.wav?v=31'));
    const clip = samples.get(kind);
    clip.volume = volume * .37;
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
    for (const clip of samples.values()) clip.volume = volume * .37;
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
  // Wait until explicit actions (navigation, submit, validation) have had
  // their turn. Never double up, even when a click replaces its own DOM.
  document.addEventListener('click',e=>{
    const path=e.composedPath();
    if(path.some(n=>n.classList?.contains('enroll'))&&path.some(n=>n.matches?.('button,summary,input[type=checkbox],input[type=radio]')))window.EvoCue('select');
  });
  document.addEventListener('change',e=>{
    if(e.target.closest?.('.enroll')&&e.target.matches('select,input[type=range]'))window.EvoCue('select');
  });
  window.EvoPulse = back => play(clips[back ? 1 : 0]);
})();

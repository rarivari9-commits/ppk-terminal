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
  // Short key travel and release. Source: Kenney UI Audio (CC0), edited from
  // click1/2/5 and switch8/9. https://github.com/Calinou/kenney-ui-audio
  const cues = {select:'click',next:'maximize',back:'minimize',save:'drop',submit:'confirmation',error:'error'};
  const samples = new Map(Object.entries(cues).map(([kind,name])=>{
    const clip=new Audio('cues/'+name+'_001.wav?v=32');
    clip.preload='auto';
    return [kind,clip];
  }));
  const keyGain=.43;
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
    if(kind==='select'&&now-lastCue<105)return;
    lastCue=now;
    const clip = samples.get(kind);
    clip.volume = volume * keyGain;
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
    for (const clip of samples.values()) clip.volume = volume * keyGain;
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
    if(path.some(n=>n.matches?.('.enroll,.en-dialog,.trade-index'))&&path.some(n=>n.matches?.('button,summary,input[type=checkbox],input[type=radio]')))window.EvoCue('select');
  });
  document.addEventListener('change',e=>{
    if(e.target.closest?.('.enroll,.en-dialog,.trade-index')&&e.target.matches('select,input[type=range]'))window.EvoCue('select');
  });
  window.EvoPulse = back => play(clips[back ? 1 : 0]);
})();

// The room supplies only the terminal's public-facing name and local preferences.
(() => {
  'use strict';
  const guest = Object.freeze({
    guest:true, training:false, name:'гость', sound:true,
    effects:!matchMedia('(prefers-reduced-motion: reduce)').matches, volume:.8
  });
  const framed = window.parent !== window;
  const origin = location.origin;
  const returnPath = document.currentScript?.dataset.return || '../index.html';
  const destination = origin === 'null' ? '*' : origin;
  let bound = false, resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const send = (type, detail) => window.parent.postMessage({type,...detail}, destination);
  let timer;
  window.addEventListener('message', event => {
    if (!framed || event.source !== window.parent || event.origin !== origin ||
        event.data?.type !== 'ppk:terminal:profile') return;
    const p = event.data.profile;
    if (!p || typeof p.name !== 'string' || typeof p.guest !== 'boolean') return;
    const profile = Object.freeze({
      name:p.guest ? guest.name : p.name.slice(0,100), guest:p.guest,
      training:p.training === true, lowPower:p.lowPower === true, sound:p.sound !== false, effects:p.effects !== false && guest.effects,
      volume:Number.isFinite(p.volume) ? Math.max(0,Math.min(1,p.volume)) : guest.volume
    });
    bound = true; clearTimeout(timer);
    resolveReady(profile);
    window.dispatchEvent(new CustomEvent('ppk:terminal-profile', {detail:profile}));
  });
  window.PPKTerminalSession = Object.freeze({
    ready,
    leave() {
      if (bound || (framed && window.PPKGraph)) send('ppk:terminal:leave');
      else if (location.protocol==='blob:') history.back();
      else location.assign(returnPath);
    },
    record(id, title) {
      if (bound && typeof id === 'string') send('ppk:terminal:record',{id,title});
    }
  });
  if (framed) {
    timer = setTimeout(()=>resolveReady(guest),4500);
    send('ppk:terminal:hello');
  } else resolveReady(guest);
})();

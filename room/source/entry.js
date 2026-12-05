(() => {
  'use strict';
  const key = 'ppk.room.guest.v1';
  let guestTab = false, completed = false, waiting = null;
  try { guestTab = sessionStorage.getItem(key) === 'yes'; } catch {}
  const offlineFile = location.protocol === 'file:';
  const access = window.PPKCollection;
  async function restorePlayer() {
    if (offlineFile || guestTab || access.accountRoomUrl) return null;
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),2400);
    try { return (await access.checkSession(controller.signal)).user; }
    catch { return null; }
    finally { clearTimeout(timer); }
  }
  const initial = restorePlayer();
  const dialog = document.getElementById('room-entry');
  const form = dialog.querySelector('form'), submit = form.querySelector('button');
  const status = dialog.querySelector('[role=status]'), guest = dialog.querySelector('[data-entry-guest]');
  const cue = name => window.roomSound?.play(name);
  if (access.accountRoomUrl) {
    form.remove();
    const copy = dialog.querySelector('.entry-copy');
    copy.textContent = 'Осмотрите комнату как гость или войдите в свой аккаунт на основном сайте.';
    const link = access.accountLink('Войти на основном сайте');
    link.className = 'entry-host-link';
    copy.after(link);
  } else if (offlineFile) {
    form.hidden = true;
    dialog.querySelector('.entry-copy').textContent = 'В скачанной комнате доступен гостевой вход. Для личной коллекции откройте сайт сервера.';
  }
  let release, signing = false;
  async function finish(mode) {
    if (completed) return;
    completed = true;
    if (mode === 'guest') {
      guestTab = true;
      try { sessionStorage.setItem(key,'yes'); } catch {}
    }
    form.reset();
    await window.roomProjection.hide(dialog);
    if (dialog.open) dialog.close();
    release?.();
  }
  guest.onclick = ()=>{if (!signing && !completed) { cue('accept'); finish('guest'); }};
  dialog.addEventListener('cancel',e=>e.preventDefault());
  form.addEventListener('input',e=>{
    if (!e.isComposing && e.isTrusted) cue('key');
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if (signing || completed) return;
    cue('key');
    const values = new FormData(form);
    signing = true; submit.disabled = true; guest.disabled = true; status.textContent = 'Проверяется вход…';
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),8500);
    try {
      await access.signIn(values.get('login').trim(),values.get('password'),controller.signal);
      cue('accept');
      await finish('player');
    } catch(error) { status.textContent = error.name === 'AbortError' ? 'Сервер не ответил. Повторите попытку или войдите как гость.' : error.message; }
    finally { clearTimeout(timer); signing = false; submit.disabled = false; guest.disabled = false; }
  });
  async function choose() {
    if (guestTab || (await initial)?.role === 'player') { completed = true; return; }
    return new Promise(resolve=>{
      release = resolve;
      dialog.hidden = false;
      dialog.showModal();
      window.roomProjection.show(dialog);
      cue('open');
      document.getElementById('entry-title').focus({preventScroll:true});
    });
  }
  window.PPKEntry = {enter:()=>(waiting ||= choose()),pending:()=>!completed};
})();

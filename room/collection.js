(() => {
  'use strict';
  // The Pages copy can point players to a first-party, cookie-backed room.
  // Only the private server's own room sends requests to its /api endpoints.
  const staticRoom = typeof window.PPK_PUBLIC_ROOM !== 'undefined' ||
    !!document.querySelector('script[src="public-room.js"]');
  let privateRoom = null;
  if (window.PPK_PUBLIC_ROOM) {
    try {
      const url = new URL(window.PPK_PUBLIC_ROOM);
      if (url.protocol === 'https:' && !url.username && !url.password) privateRoom = url;
    } catch {}
  }
  const embeddedGuest = window.top !== window &&
    (staticRoom || new URLSearchParams(location.search).get('embed') === 'guest');
  const fileRoom = location.protocol === 'file:';
  const privateApi = window.PPKPrivateAPI?.forRole('player');
  const canUseSession = !!privateApi || (!fileRoom && !embeddedGuest &&
    (!staticRoom || privateRoom?.origin === location.origin));
  const accountRoomUrl = canUseSession || fileRoom ? null :
    privateRoom?.href || (!staticRoom && embeddedGuest ? location.origin + location.pathname : null);
  function accountLink(label) {
    const a = document.createElement('a');
    a.href = accountRoomUrl;
    a.textContent = label;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.color = '#afe4cc';
    return a;
  }
  // The dialog is part of the room markup so it joins the same projection
  // cycle as the tablet before any player data is loaded.
  const dialog = document.getElementById('collection-panel');
  const head = dialog.querySelector('h2');
  const body = dialog.querySelector('.collection-body');
  const channel = !privateApi && canUseSession && 'BroadcastChannel' in window ?
    new BroadcastChannel('ppk-collection-session') : null;
  let user = null, csrf = null, items = [], page = null, ticket = 0, generation = 0, busy = false;
  let audio = null, fault = '', inFlight = null, visited = false;
  const guestKey = 'ppk.room.guest.v1';
  let guestMode = false;
  try { guestMode = sessionStorage.getItem(guestKey) === 'yes'; } catch {}
  function setGuestMode(on) {
    guestMode = on;
    try {
      if (on) sessionStorage.setItem(guestKey,'yes');
      else sessionStorage.removeItem(guestKey);
    } catch {}
  }
  function enterGuest() {
    ++generation; inFlight?.abort(); setGuestMode(true);
    privateApi?.forget();
    clearAccount();
  }
  async function checkSession(signal) {
    if (guestMode || !canUseSession) return {user:null,csrf:null};
    const serial = generation;
    const session = await api('session',undefined,signal);
    if (serial !== generation || guestMode) return {user,csrf};
    user = session.user; csrf = session.csrf;
    return session;
  }
  const guestMessage = fileRoom
    ? 'В скачанной комнате доступен гостевой режим. Личные находки хранятся на сервере коллекции.'
    : 'Комната открыта для гостей. Личный архив пока не подключён.';
  function publish() {
    window.dispatchEvent(new CustomEvent('ppk:collection-changed',{detail:{items:items.slice(),user}}));
  }
  function clearAccount() { user = null; csrf = null; items = []; publish(); }
  function stopAudio() {
    if (!audio) return;
    const old = audio;
    audio = null; old.pause(); old.removeAttribute('src'); old.load();
  }
  let dialogPress = null;
  function close(immediate) {
    if (!dialog.open) return;
    ++ticket; stopAudio();
    const done = window.roomProjection.hide(dialog,immediate === true);
    if (immediate === true) dialog.close();
    else done.then(closed => { if (closed && dialog.hidden && dialog.open) dialog.close(); });
  }
  function show(name, title, markup) {
    body.ontouchstart = body.ontouchend = null;
    stopAudio(); page = name;
    dialog.dataset.page = name; head.textContent = title; body.innerHTML = markup;
    if (!dialog.open) {
      dialogPress = null;
      dialog.hidden = false;
      dialog.showModal();
    }
    window.roomProjection.show(dialog);
  }
  function plain(message) {
    const out = body.querySelector('[role=status]');
    if (out) out.textContent = message || '';
  }
  function enableForms(value) {
    body.querySelectorAll('form button, button[data-logout]').forEach(b => b.disabled = !value);
  }
  async function api(path, data, signal) {
    if (!canUseSession) throw new Error(guestMessage);
    let res;
    const opts = {credentials:'same-origin', cache:'no-store', signal, headers:{Accept:'application/json'}};
    if (data !== undefined) {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      if (csrf && !privateApi) opts.headers['X-CSRF-Token'] = csrf;
      opts.body = JSON.stringify(data);
    }
    if (privateApi) return privateApi.request(path,opts);
    try { res = await fetch('/api/' + path, opts); }
    catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Нет связи с терминалом. Проверьте подключение и повторите попытку.');
    }
    if (!res.headers.get('content-type')?.includes('application/json'))
      throw new Error('Сервер коллекции недоступен. Откройте комнату через сервер проекта.');
    const result = await res.json();
    if (!res.ok) {
      const e = new Error(result.error || 'Терминал не смог выполнить запрос.');
      e.status = res.status;
      throw e;
    }
    return result;
  }
  async function refresh() {
    visited = true;
    if (!canUseSession || busy || guestMode) return;
    const serial = ++generation;
    inFlight?.abort(); const request = new AbortController(); inFlight = request;
    try {
      const session = await api('session',undefined,request.signal);
      const records = session.user?.role === 'player' ? (await api('collection',undefined,request.signal)).items : [];
      if (serial !== generation) return;
      const changed = user?.id !== session.user?.id;
      user = session.user; csrf = session.csrf; items = Array.isArray(records) ? records : []; fault = '';
      publish();
      if (page === 'inspect' && (changed || !items.some(i => String(i.id) === dialog.dataset.item))) close(true);
    } catch(e) {
      if (serial !== generation || e.name === 'AbortError') return;
      fault = e.message; clearAccount(); if (page === 'inspect') close(true);
    }
  }
  const retry = '<button type="button" class="collection-action" data-retry>Повторить подключение</button>';
  const status = '<p class="collection-status" role="status" aria-live="polite"></p>';
  function terminal(message) {
    if (accountRoomUrl) {
      show('terminal','Терминал стенда','<p>Откройте основную комнату, чтобы войти в аккаунт и активировать код находки.</p>');
      body.append(accountLink('Открыть основную комнату'));
      return;
    }
    if (!canUseSession) {
      show('terminal','Терминал стенда',status);
      plain(guestMessage);
      return;
    }
    if (fault) {
      show('terminal','Терминал стенда',status + (location.protocol === 'file:' ? '' : retry));
      plain(fault); body.querySelector('[data-retry]')?.addEventListener('click',openTerminal);
      return;
    }
    if (user?.role === 'admin') {
      show('terminal','Терминал стенда','<p>Сейчас открыт сеанс администратора. Для личной коллекции войдите под именем игрока.</p><button class="collection-action" type="button" data-logout>Выйти из аккаунта</button>' + status);
    } else if (!user) {
      show('terminal','Терминал стенда',`<p>Войдите в аккаунт, чтобы добавить находку по коду.</p>
        <form data-login><label>Логин<input type="text" name="login" autocapitalize="none" spellcheck="false" autocomplete="username" maxlength="100" required></label>
        <label>Пароль<input type="password" name="password" autocomplete="current-password" maxlength="256" required></label>
        <button class="collection-action" type="submit">Войти <svg aria-hidden="true"><use href="#ico-right"/></svg></button></form>` + status);
    } else {
      show('terminal','Терминал стенда',`<div class="collection-account"><span class="collection-user"></span><button type="button" data-logout>Выйти</button></div>
        <form data-redeem><label>Код находки<input type="text" name="code" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="128" required></label>
        <button class="collection-action" type="submit">Добавить на полку</button></form>` + status +
        '<button class="collection-return" type="button" data-shelf>Вернуться к стенду →</button>');
      body.querySelector('.collection-user').textContent = user.login;
      body.querySelector('[data-shelf]').onclick = close;
    }
    body.querySelector('form')?.addEventListener('submit',ev=>{
      ev.preventDefault();
      const form = ev.currentTarget, data = new FormData(form);
      if (form.hasAttribute('data-login')) act('login',{login:data.get('login').trim(),password:data.get('password'),role:'player'});
      else act('redeem',{code:data.get('code').trim()});
    });
    body.querySelector('[data-logout]')?.addEventListener('click',()=>act('logout',{}));
    plain(message); enableForms(!busy);
  }
  async function openTerminal() {
    const id = ++ticket;
    show('terminal','Терминал стенда',status); plain('Связь с архивом…');
    await refresh();
    if (id === ticket && dialog.open && page === 'terminal') terminal();
  }
  async function act(path,data) {
    if (busy) return;
    busy = true; ++generation; inFlight?.abort();
    enableForms(false); plain('Запрос отправлен…');
    let message = '', reload = false;
    try {
      const result = await api(path,data);
      if (path === 'redeem') message = 'На полке — «' + result.item.title + '».';
      if (path === 'logout') {setGuestMode(false);clearAccount();}
      if (path === 'login' && result.user?.role === 'player') setGuestMode(false);
      fault = ''; reload = true; channel?.postMessage('refresh');
    } catch(e) {
      message = e.message;
      if (e.status === 401 || e.status === 403) reload = true;
    } finally { busy = false; }
    if (reload) await refresh();
    if (dialog.open && page === 'terminal') {
      if (reload) terminal(message);
      else {enableForms(true);plain(message);}
    }
  }
  function openNote() {
    ++ticket;
    show('note','Стенд коллекционных находок',`<div class="collection-paper"><p>На этом стенде хранятся ваши находки из ролевой игры. Любую из них можно взять с полки и рассмотреть вблизи. Если на предмете есть запись, её можно послушать или посмотреть.</p>
      <p>Чтобы поставить находку на полку, введите выданный вам код в терминал рядом со стендом.</p></div>`);
  }
  function face(side) {
    return `<div class="tape-face tape-${side === 'А'?'front':'back'}"><div class="tape-label"><span class="tape-letter">${side}</span><span class="tape-cover-title"></span>
      <div class="tape-window"><i></i><b></b><i></i></div><div class="tape-rules"></div></div>
      <div class="tape-head"><i></i><b></b><b></b><i></i></div><i class="tape-screws"></i></div>`;
  }
  function inspect(item, source) {
    const kind = item.kind || 'cassette';
    function mediaError() {
      plain('Не удалось открыть запись или изображение.');
      if (body.querySelector('[data-media-retry]')) return;
      const retry = document.createElement('button');
      retry.type = 'button'; retry.className = 'collection-action'; retry.dataset.mediaRetry = '';
      retry.textContent = 'Загрузить ещё раз'; retry.onclick = () => openTape(item.id);
      body.append(retry);
    }
    if (kind === 'object') {
      show('inspect',item.title,'<img class="collected-object"><p class="tape-description"></p>' + status);
      dialog.dataset.item = String(item.id);
      const image = body.querySelector('img');
      image.alt = item.title; image.src = source;
      image.onerror = mediaError;
      body.querySelector('.tape-description').textContent = item.description || '';
      return;
    }
    const vinyl = kind === 'vinyl';
    const videoTape = kind === 'vhs';
    const faces = vinyl
      ? ['А','Б'].map((letter,i)=>`<div class="record-face ${i?'record-b':'record-a'}"><span class="record-label"><b>${letter}</b><span class="tape-cover-title"></span></span></div>`).join('')
      : face('А')+face('Б')+'<div class="tape-side tape-left"></div><div class="tape-side tape-right"></div><div class="tape-edge tape-top"></div><div class="tape-edge tape-bottom"><i></i><b></b><i></i></div>';
    show('inspect',item.title,`<div class="tape-stage" tabindex="0" role="group" aria-label="Модель находки. Вращайте перетаскиванием или клавишами со стрелками.">
      <div class="tape-model ${vinyl?'vinyl-model':videoTape?'vhs-model':''}" aria-hidden="true">${faces}</div></div>
      <div class="tape-instructions"><span>Потяните, чтобы повернуть</span><button type="button" data-turn>Перевернуть ↻</button></div>
      <p class="tape-description"></p>` + (videoTape ? '<video class="collected-video" controls playsinline preload="none"></video>' :
      '<div class="tape-playback"><button type="button" class="collection-action" data-play>Слушать</button><input type="range" min="0" max="0" value="0" step="0.1" disabled aria-label="Позиция записи"><time>0:00</time></div>') + status);
    dialog.dataset.item = String(item.id);
    const stage = body.querySelector('.tape-stage'), model = body.querySelector('.tape-model');
    const buttons = body.querySelectorAll('.tape-cover-title');
    buttons.forEach(b => b.textContent = item.title);
    model.style.setProperty('--tape-color',/^#[a-f\d]{6}$/i.test(item.color) ? item.color : '#b1b9a3');
    body.querySelector('.tape-description').textContent = item.description || '';
    let x = -12, y = -17, dragging = null, lastTouchRotation = -Infinity;
    // Mobile browsers can discard the first compatibility click just after a drag.
    // Confirm a short tap on an inspector button in that interval using touchend.
    let tap = null;
    body.ontouchstart = event=>{
      tap = null;
      const button = event.target.closest('button');
      if (!button || event.touches.length !== 1 || performance.now()-lastTouchRotation > 1100) return;
      const t = event.touches[0];
      tap = {button,x:t.clientX,y:t.clientY,id:t.identifier};
    };
    body.ontouchend = event=>{
      if (!tap) return;
      const start = tap; tap = null;
      const t = Array.from(event.changedTouches).find(t=>t.identifier===start.id);
      if (!t || !event.cancelable || Math.hypot(t.clientX-start.x,t.clientY-start.y)>12 ||
          !start.button.contains(document.elementFromPoint(t.clientX,t.clientY))) return;
      event.preventDefault(); start.button.click();
    };
    const rotate = () => model.style.transform = 'rotateX('+x+'deg) rotateY('+y+'deg)';
    rotate();
    stage.onpointerdown = e=>{
      if (e.button || dragging) return;
      dragging = {id:e.pointerId,x:e.clientX,y:e.clientY}; stage.setPointerCapture(e.pointerId);
      stage.classList.add('rotating');
    };
    stage.onpointermove = e=>{
      if (dragging?.id !== e.pointerId) return;
      if (e.pointerType==='touch') lastTouchRotation=performance.now();
      x -= (e.clientY-dragging.y)*.7; y += (e.clientX-dragging.x)*.8;
      dragging.x=e.clientX; dragging.y=e.clientY; rotate();
    };
    stage.onlostpointercapture = ()=>{dragging=null;stage.classList.remove('rotating');};
    stage.onkeydown = e=>{
      if (!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key==='ArrowRight') y+=15;
      if (e.key==='ArrowLeft') y-=15;
      if (e.key==='ArrowUp') x+=15;
      if (e.key==='ArrowDown') x-=15;
      rotate();
    };
    body.querySelector('[data-turn]').onclick=()=>{x=-10;y+=180;rotate();};
    if (videoTape) {
      const movie = body.querySelector('video');
      movie.setAttribute('aria-label',item.title);
      movie.onerror = () => { if (audio === movie) mediaError(); };
      audio = movie; movie.src = source;
      return;
    }
    const player = new Audio(), play = body.querySelector('[data-play]'), seek = body.querySelector('input[type=range]'), time=body.querySelector('time');
    audio = player; player.preload = 'none'; player.src = source;
    const stamp = t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    function sync() {
      if (audio !== player) return;
      const running=!player.paused && !player.ended;
      play.textContent=running?'Пауза':'Слушать'; play.dataset.playing=String(running);
      model.classList.toggle('spooling',running);
      seek.disabled=!Number.isFinite(player.duration);
      if (!seek.disabled) seek.max=player.duration;
      seek.value=player.currentTime;
      time.textContent=stamp(player.currentTime)+(seek.disabled?'':' / '+stamp(player.duration));
    }
    seek.oninput=()=>{if (!seek.disabled) player.currentTime=Number(seek.value);};
    for (const e of ['timeupdate','loadedmetadata','play','pause','ended']) player.addEventListener(e,sync);
    const audioError=()=>{if(audio===player){mediaError();refresh();}};
    player.onerror=audioError;
    play.onclick=async()=>{
      if (!player.paused) {player.pause();return;}
      plain('');
      try {await player.play();} catch(e){if(e.name!=='AbortError')audioError();}
    };
  }
  async function openTape(id) {
    const t = ++ticket; show('pending','Осмотр находки',status); plain('Открывается находка…');
    await refresh();
    if (ticket!==t || !dialog.open) return;
    const item=items.find(i=>String(i.id)===String(id));
    if (!item) { terminal(fault || 'Войдите в аккаунт, которому выдана эта находка.'); return; }
    try {
      const source = privateApi ? await privateApi.media(item.id)
        : '/api/' + (item.media ? 'media/' : 'audio/') + encodeURIComponent(item.id);
      if (t === ticket && dialog.open && page === 'pending' && items.some(i => i.id === item.id)) {
        inspect(item,source);
      }
    } catch (e) {
      if (t !== ticket || !dialog.open || page !== 'pending') return;
      show('pending','Осмотр находки',status + retry);
      plain(e.message);
      body.querySelector('[data-retry]').onclick = () => openTape(id);
    }
  }
  dialog.querySelector('.collection-close').onclick = close;
  dialog.addEventListener('close',()=>{if (dialog.open) return; ++ticket;page=null;stopAudio();body.replaceChildren();});
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  // Touch activation opens the dialog on the room's pointerup. Some browsers
  // then deliver the same tap's compatibility click to the newly opened dialog.
  dialog.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) {
      dialogPress = {target: event.target, x: event.clientX, y: event.clientY};
    }
  }, true);
  dialog.addEventListener('pointercancel', event => { if (event.isPrimary) dialogPress = null; });
  dialog.addEventListener('click', event => {
    const start = dialogPress;
    dialogPress = null;
    if (event.detail > 0 && !start) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (event.target === dialog && start?.target === dialog &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) < 12) close();
  }, true);
  async function resync() {
    if (!visited || document.hidden) return;
    await refresh();
    if (page==='terminal' && dialog.open && !busy && !body.querySelector('input:focus')) terminal();
  }
  channel?.addEventListener('message',async()=>{
    await refresh(); if(page==='terminal' && dialog.open && !busy)terminal();
  });
  document.addEventListener('visibilitychange',resync);
  window.addEventListener('pageshow',e=>{if(e.persisted)resync();});
  window.addEventListener('pagehide',()=>{++ticket;++generation;inFlight?.abort();close(true);stopAudio();clearAccount();});
  async function signIn(login,password,signal) {
    const session = await api('login',{login,password,role:'player'},signal);
    if (session.user?.role !== 'player') throw new Error('Вход игрока не подтверждён.');
    ++generation; inFlight?.abort();
    setGuestMode(false);
    items = []; user = session.user; csrf = session.csrf; fault = ''; publish();
    channel?.postMessage('refresh');
    return user;
  }
  // Same-origin EVO screen shares the active room session, including memory-only sessions.
  function evo(layout,signal,view) {
    const path=view==='terminal'?'evo?view=terminal':'evo';
    return api(layout===undefined?path:'evo/inventory',layout,signal);
  }
  function evoTake(order,signal) { return api('evo/take',order,signal); }
  function evoCrew(id,signal) { return api('evo/crew?id='+encodeURIComponent(id),undefined,signal); }
  function evoGarage(order,signal) {
    if(guestMode||user?.role!=='player')throw Error('Для работы с транспортом войдите в аккаунт конвоира.');
    return api('evo/garage',order,signal);
  }
  function evoTask(order,signal) {
    if(guestMode)throw Error('Для работы с заданиями войдите в аккаунт конвоира.');
    return api('evo/task',order,signal);
  }
  // The deck accepts only a cassette in this player's current collection.
  async function cassetteSource(id) {
    const item=items.find(n=>n.id===id&&(n.kind||'cassette')==='cassette');
    if(!item||!user||guestMode)throw Error('Кассета недоступна.');
    const src=privateApi?await privateApi.media(id):'/api/'+(item.media?'media/':'audio/')+encodeURIComponent(id);
    if(guestMode||!items.some(n=>n.id===id))throw Error('Кассета недоступна.');
    return src;
  }
  // The room may have a memory-only session when browser storage is disabled.
  // Limit this bridge to the registration endpoints and the normal room API.
  const enrollment=Object.freeze({
    async request(path,options={}) {
      const read=path==='enrollment/config'||path==='enrollment/mine';
      const post=path==='enrollment/submit'||path==='enrollment/status';
      if(!read&&!post)throw Error('Неизвестный раздел регистрации.');
      return api(path,read?undefined:JSON.parse(options.body),options.signal);
    }
  });
  window.PPKCollection = {stationUser:()=>!guestMode&&user?.role==='player'?
    {role:'player',id:user.id,displayName:user.displayName||user.login}:null,cassetteSource,evo,evoCrew,evoTake,evoTask,evoGarage,enrollment,canUseSession,guestMessage,accountRoomUrl,accountLink,asGuest:()=>guestMode,enterGuest,checkSession,signIn,openTerminal,openTape,openNote,refresh,items:()=>items.slice(),isOpen:()=>dialog.open};
})();

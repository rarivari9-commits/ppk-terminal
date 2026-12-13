(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const privateApi = window.PPKPrivateAPI?.forRole('admin');
  const staticRoom = typeof window.PPK_PUBLIC_ROOM !== 'undefined';
  const state = { user: null, csrf: '', users: [], items: [], selected: null, section: 'players' };
  let submitting = false;
  let refreshVersion = 0;
  const modal = byId('modal');
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function action(text, fn, className = '') {
    const node = el('button', text, className);
    node.type = 'button';
    node.addEventListener('click', fn);
    return node;
  }
  function message(id, text = '') {
    byId(id).textContent = text;
    byId(id).hidden = !text;
  }
  const archiveEditor = window.PPKArchiveEditor(request);
  const evoEditor = window.PPKEvoEditor(request);
  function enterGate() {
    archiveEditor.reset(); evoEditor.reset();
    refreshVersion++;
    Object.assign(state, { user: null, csrf: '', users: [], items: [], selected: null, section: 'players' });
    if (modal.open) modal.close();
    byId('dialog-body').replaceChildren();
    byId('workspace').hidden = true;
    byId('signout').hidden = true;
    byId('gate').hidden = false;
    byId('search').value = '';
    for (const id of ['items', 'users', 'player', 'operator']) byId(id).replaceChildren();
  }
  async function request(path, payload, file, mime) {
    const options = { credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (payload !== undefined || file) {
      options.method = 'POST';
      options.headers['Content-Type'] = file ? mime : 'application/json';
      if (state.csrf && !privateApi) options.headers['X-CSRF-Token'] = state.csrf;
      options.body = file || JSON.stringify(payload);
    }
    if (privateApi) {
      try { return await privateApi.request(path.slice('/api/'.length), options); }
      catch (error) {
        if (error.status === 401 && state.user && path !== '/api/login') {
          enterGate(); message('status', 'Войдите в архив повторно.');
        }
        throw error;
      }
    }
    let response;
    try { response = await fetch(path, options); }
    catch { throw new Error('Нет связи с сервером архива. Проверьте соединение.'); }
    const body = await response.json().catch(() => null);
    if (!response.ok || body === null) {
      if ((response.status === 401 || response.status === 403) && state.user && path !== '/api/login') {
        enterGate();
        message('status', 'Войдите в архив повторно.');
      }
      const error = new Error(body?.error || 'Сервер не смог выполнить запрос.');
      error.status = response.status;
      throw error;
    }
    return body;
  }
  function session(data) {
    if (data.user?.role !== 'admin') { enterGate(); return false; }
    if (!state.user && ['#terminal','#library','#evo'].includes(location.hash)) state.section = location.hash.slice(1);
    state.user = data.user;
    state.csrf = data.csrf;
    byId('gate').hidden = true;
    byId('workspace').hidden = false;
    byId('signout').hidden = false;
    byId('operator').textContent = data.user.login;
    return true;
  }
  function selectTab(section) {
    state.section = section;
    for (const name of ['players','library','terminal','evo']) {
      byId(name + '-tab').hidden = section !== name;
      byId('open-' + name).setAttribute('aria-pressed', String(section === name));
    }
    if (section === 'terminal') archiveEditor.open();
    if (section === 'evo') evoEditor.open();
    else evoEditor.conceal();
  }
  function badge(active) { return el('span', active ? 'Активен' : 'Отключён', 'badge' + (active ? '' : ' off')); }
  function renderPlayers() {
    const needle = byId('search').value.trim().toLocaleLowerCase('ru');
    const users = state.users.filter(u => [u.login,u.display_name].some(s=>s?.toLocaleLowerCase('ru').includes(needle)));
    if (!users.some(u => u.id === state.selected)) state.selected = users[0]?.id ?? null;
    const list = byId('users');
    list.replaceChildren();
    for (const user of users) {
      const b = action('', () => { state.selected = user.id; renderPlayers(); byId('player').scrollIntoView({block:'nearest'}); });
      b.setAttribute('aria-current', String(user.id === state.selected));
      b.append(el('span', user.login), badge(user.active));
      list.append(b);
    }
    if (!users.length) list.append(el('p', needle ? 'Совпадений нет.' : 'Аккаунтов пока нет.', 'empty'));
    const u = users.find(x => x.id === state.selected);
    const player = byId('player');
    player.replaceChildren();
    if (!u) {
      player.append(el('h2', 'Карточка игрока'), el('p', needle ? 'Попробуйте изменить поисковый запрос.' : 'Выдайте первый аккаунт, чтобы привязать к нему находку.', 'empty'));
      return;
    }
    const head = el('div', undefined, 'player-head');
    head.append(el('h2', u.login), badge(u.active));
    const actions = el('div', undefined, 'actions');
    actions.append(action('Имя персонажа', () => editCharacter(u)), action('Заменить пароль', () => reset(u)), action(u.active ? 'Отключить вход' : 'Включить вход', () => changeStatus(u)));
    const heading = el('div', undefined, 'subhead');
    const addCode = action('Выдать код', () => issue(u), 'primary small');
    addCode.disabled = !state.items.length || !u.active;
    heading.append(el('h3', 'Находки и коды'), addCode);
    player.append(head, el('p', 'Позывной терминала · ' + (u.display_name || u.login), 'muted'), actions, heading);
    if (!u.codes.length) player.append(el('p', 'Этому игроку ещё не выдавали кодов.', 'empty'));
    for (const code of u.codes) {
      const item = state.items.find(i => i.id === code.itemId);
      const row = el('div', undefined, 'row');
      const info = el('div');
      info.append(el('h3', item?.title || 'Находка'), el('p', 'Код · ' + code.hint, 'hint'));
      const buttons = el('div', undefined, 'row-actions');
      buttons.append(el('span', !code.active ? 'Отозван' : code.redeemed ? 'На полке' : 'Выдан', 'row-status'));
      if (code.active) buttons.append(action('Отозвать', () => revoke(u, code, item), 'small danger'));
      row.append(info, buttons);
      player.append(row);
    }
  }
  function renderItems() {
    const root = byId('items');
    root.replaceChildren();
    if (!state.items.length) root.append(el('p', 'В каталоге пока нет находок.', 'empty'));
    for (const item of state.items) {
      const card = el('article', undefined, 'tape-card');
      const cover = el('div', undefined, 'tape-art');
      cover.setAttribute('aria-hidden', 'true');
      const tape = el('span', undefined, 'tape-shape');
      if (/^#[a-f0-9]{6}$/i.test(item.color)) tape.style.setProperty('--tint', item.color);
      tape.append(el('b')); cover.append(tape);
      const copy = el('div', undefined, 'copy');
      cover.dataset.kind = item.kind || 'cassette';
      copy.append(el('h3', item.title), el('p', formats[item.kind || 'cassette'].label, 'hint'), el('p', item.description, 'muted'));
      card.append(cover, copy); root.append(card);
    }
  }
  async function refresh() {
    const version = ++refreshVersion;
    const data = await request('/api/admin');
    if (!state.user || refreshVersion !== version) return;
    state.users = data.users;
    state.items = data.items;
    byId('user-count').textContent = state.users.length;
    byId('item-count').textContent = state.items.length;
    selectTab(state.section);
    renderPlayers(); renderItems();
  }
  function open(title, description) {
    byId('dialog-title').textContent = title;
    byId('dialog-desc').textContent = description;
    byId('dialog-body').replaceChildren();
    message('dialog-error');
    if (!modal.open) modal.showModal();
  }
  function field(label, input) {
    const node = el('label', label); node.append(input); return node;
  }
  function form(fields, buttonText, fn, destructive = false) {
    const formNode = el('form');
    const submit = el('button', buttonText, destructive ? 'danger' : 'primary');
    submit.type = 'submit'; formNode.append(...fields, submit);
    byId('dialog-body').append(formNode);
    (formNode.querySelector('input,select') || submit).focus();
    formNode.addEventListener('submit', async e => {
      e.preventDefault();
      if (submitting) return;
      const data = new FormData(formNode);
      submitting = true; submit.disabled = true; byId('close-dialog').disabled = true;
      message('dialog-error'); message('status');
      try {
        await fn(data);
        try { await refresh(); }
        catch (error) { message('status', error.message + ' Обновите страницу для синхронизации списка.'); }
      } catch (error) { message(modal.open ? 'dialog-error' : 'status', error.message); }
      finally { submitting = false; submit.disabled = false; byId('close-dialog').disabled = false; }
    });
  }
  function secret(title, contents) {
    open(title, 'Скопируйте данные и передайте их игроку лично. После закрытия окна полное значение будет скрыто.');
    const out = el('textarea', undefined, 'secret'); out.readOnly = true; out.value = contents; out.setAttribute('aria-label','Данные для передачи игроку');
    const copy = action('Скопировать', async () => {
      try { await navigator.clipboard.writeText(out.value); copy.textContent = 'Скопировано'; }
      catch { out.focus(); out.select(); copy.textContent = 'Скопируйте выделенный текст'; }
    }, 'primary');
    const actions = el('div', undefined, 'actions');
    actions.append(copy, action('Готово', () => modal.close()));
    byId('dialog-body').append(out, actions); copy.focus();
  }
  function characterField(value='') {
    const name=el('input');
    Object.assign(name,{name:'displayName',value,maxLength:96,autocomplete:'off'});
    return field('Имя и фамилия персонажа или позывной', name);
  }
  function editCharacter(u) {
    open('Имя персонажа', 'Эту подпись конвоир увидит при входе в свой терминал. Пустое поле оставит в подписи его логин.');
    form([characterField(u.display_name || '')], 'Сохранить', async data => {
      await request('/api/admin/users/'+encodeURIComponent(u.id)+'/profile',{displayName:data.get('displayName').trim()});
      modal.close();
    });
  }
  function createUser() {
    open('Выдать аккаунт', 'Игрок получит логин и сгенерированный пароль для терминала у шкафа.');
    const login = el('input'); Object.assign(login,{name:'login', required:true, minLength:2, maxLength:64, autocomplete:'off', spellcheck:false});
    form([field('Логин игрока', login), characterField()], 'Создать аккаунт', async data => {
      const created = await request('/api/admin/users', {login:data.get('login').trim(),displayName:data.get('displayName').trim()});
      byId('search').value = ''; state.selected = created.id;
      secret('Аккаунт выдан', 'Логин: ' + created.login + '\nПароль: ' + created.password);
    });
  }
  function reset(u) {
    open('Заменить пароль?', 'Для аккаунта «' + u.login + '» будет выпущен новый пароль. Старый перестанет действовать.');
    form([], 'Заменить пароль', async () => {
      const created = await request('/api/admin/users/' + encodeURIComponent(u.id) + '/reset', {});
      secret('Новый пароль', 'Логин: ' + created.login + '\nПароль: ' + created.password);
    }, true);
  }
  function changeStatus(u) {
    open(u.active ? 'Отключить аккаунт?' : 'Включить аккаунт?', u.active ? 'Игрок «' + u.login + '» потеряет доступ к своей полке до повторного включения аккаунта.' : 'Игрок «' + u.login + '» сможет снова войти под своим логином.');
    form([], u.active ? 'Отключить вход' : 'Включить вход', async () => {
      await request('/api/admin/users/' + encodeURIComponent(u.id) + '/status', {active:!u.active});
      modal.close();
    }, u.active);
  }
  function issue(u) {
    open('Выдать находку', 'Код сработает только в аккаунте «' + u.login + '».');
    const select = el('select'); select.name = 'id'; select.required = true;
    for (const item of state.items) { const option = el('option', item.title); option.value = item.id; select.append(option); }
    form([field('Находка из каталога', select)], 'Выпустить код', async data => {
      const id = data.get('id');
      const item = state.items.find(i => String(i.id) === id);
      const issued = await request('/api/admin/codes', {userId:u.id, itemId:item.id});
      secret('Код для игрока', 'Логин: ' + u.login + '\nНаходка: ' + item.title + '\nКод: ' + issued.code);
    });
  }
  function revoke(u, code, item) {
    open('Отозвать код?', 'Вы отзываете код для «' + u.login + '» на находку «' + (item?.title || 'Запись') + '». Доступ по этому коду прекратится.');
    form([], 'Отозвать код', async () => {
      await request('/api/admin/codes/' + encodeURIComponent(code.id) + '/revoke', {});
      modal.close();
    }, true);
  }
  const formats = {
    cassette: {label:'Аудиокассета',accept:'.mp3,audio/mpeg'},
    vhs: {label:'Видеокассета',accept:'.mp4,video/mp4'},
    vinyl: {label:'Виниловая пластинка',accept:'.mp3,audio/mpeg'},
    object: {label:'Предмет',accept:'.png,.jpg,.jpeg,image/png,image/jpeg'}
  };
  function importTape() {
    open('Добавить находку', 'До 40 МиБ. Для аудиокассеты и винила выберите MP3, для видеокассеты — MP4, для предмета — фотографию PNG или JPEG.');
    const title = el('input'); Object.assign(title, {name:'title',required:true,maxLength:100});
    const description = el('input'); Object.assign(description,{name:'description',maxLength:400});
    const color = el('input'); Object.assign(color,{type:'color',name:'color',value:'#a9bd92'});
    const kind = el('select'); kind.name='kind';
    for (const [key,format] of Object.entries(formats)) kind.add(new Option(format.label,key));
    const file = el('input'); Object.assign(file,{type:'file',name:'file',accept:formats.cassette.accept,required:true});
    kind.onchange=()=>{file.value='';file.accept=formats[kind.value].accept;};
    form([field('Вид находки',kind),field('Название',title),field('Описание',description),field('Цвет этикетки',color),field('Файл',file)], 'Загрузить находку', async data => {
      const attachment = data.get('file');
      if (!attachment.size || attachment.size > 40 * 1024 * 1024) throw new Error('Выберите файл размером до 40 МиБ.');
      const extension = attachment.name.split('.').pop().toLowerCase();
      const mime = {mp3:'audio/mpeg',mp4:'video/mp4',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png'}[extension];
      if (!mime || !formats[kind.value].accept.split(',').includes(mime)) throw new Error('Проверьте формат выбранного файла.');
      const query = new URLSearchParams({kind:kind.value,title:data.get('title'),description:data.get('description'),color:data.get('color')});
      await request('/api/admin/catalog?' + query.toString(), undefined, attachment, mime);
      modal.close(); message('status', 'Находка добавлена в коллекцию.');
    });
  }
  byId('create-user').addEventListener('click', createUser);
  byId('import-tape').addEventListener('click', importTape);
  for (const section of ['players','library','terminal','evo']) {
    byId('open-' + section).addEventListener('click', () => {
      history.replaceState(null,'',location.pathname + location.search + (section === 'players' ? '' : '#' + section));
      selectTab(section);
    });
  }
  byId('search').addEventListener('input', renderPlayers);
  byId('close-dialog').addEventListener('click', () => modal.close());
  modal.addEventListener('cancel', e => { if (submitting) e.preventDefault(); });
  modal.addEventListener('close', () => byId('dialog-body').replaceChildren());
  byId('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget, btn = form.querySelector('button');
    if (btn.disabled) return;
    btn.disabled = true; message('status');
    try {
      const result = await request('/api/login', {login:form.elements.login.value.trim(),password:form.elements.password.value,role:'admin'});
      form.elements.password.value = '';
      if (!session(result)) throw new Error('Требуется аккаунт администратора.');
      await refresh();
    } catch (error) { message('status', error.message); }
    finally { btn.disabled = false; }
  });
  byId('signout').addEventListener('click', async () => {
    const b = byId('signout'); b.disabled = true;
    try { await request('/api/logout', {}); enterGate(); message('status'); }
    catch(error) { message('status', error.message); }
    finally { b.disabled = false; }
  });
  async function init() {
    if (location.protocol === 'file:') {
      enterGate(); byId('login-form').hidden = true;
      message('status','Запустите сервер комплекта и откройте /admin/ в браузере.');
      return;
    }
    if (staticRoom && !privateApi) {
      enterGate(); byId('login-form').hidden = true;
      message('status','Сервер личного архива пока не подключён.');
      return;
    }
    try {
      const data = await request('/api/session');
      if (session(data)) await refresh();
    } catch(error) { if (!state.user) enterGate(); message('status', error.message); }
  }
  window.addEventListener('pageshow', e => { if (e.persisted) { enterGate(); init(); } });
  init();
})();

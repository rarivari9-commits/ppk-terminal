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
  const evoEditor = window.PPKEvoEditor(request,remove);
  const modules=window.PPKAdminModules.mount({request,state,el,field,action,navigate,open,form,remove,
    invalidate,success,secret,openCharacter:id=>{if(evoEditor.target(id))navigate('evo');},close:()=>modal.close()});
  const sections=['players','library','terminal','evo',...modules.keys()];
  let flashTimer;
  function success(text){
    clearTimeout(flashTimer);message('flash',text);
    flashTimer=setTimeout(()=>message('flash'),4500);
  }
  function invalidate(kind) {
    if (kind==='archive') {
      if (!archiveEditor.busy()) archiveEditor.reset();
      try {const channel=new BroadcastChannel('ppk-archive');channel.postMessage('published');channel.close();}catch{}
    }
    if (['account','document','character'].includes(kind)) evoEditor.invalidate();
  }
  function remove(kind,row,label,impact) {
    open('Удалить «'+label+'»?',impact+' Восстановить можно в разделе «Журнал» → «Корзина».');
    form([],'Переместить в корзину',async()=>{
      await request('/api/admin/remove',{kind,id:row.id,version:row.version});
      invalidate(kind);modal.close();success('Запись перемещена в корзину.');
    },true);
  }
  function navigate(section) {
    history.replaceState(null,'',location.pathname+location.search+(section==='players'?'':'#'+section));
    selectTab(section);
    byId('open-'+section).scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function enterGate() {
    archiveEditor.reset(); evoEditor.reset();
    itemsById.clear();codeCounts.clear();playersStale=itemsStale=true;
    for(const section of modules.values())section.reset();
    for(const id of ['account-filter','item-type','item-search'])byId(id).value='';
    message('flash');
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
  async function request(path, payload, file, mime, signal) {
    const options = { credentials: 'same-origin', cache: 'no-store', headers: {}, signal };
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
    catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Нет связи с сервером архива. Проверьте соединение.');
    }
    if (!options.method && path.startsWith('/api/admin/evo/edition?') && response.ok &&
        /^application\/octet-stream(?:;|$)/i.test(response.headers.get('Content-Type'))) {
      const params = new URL(path, location.href).searchParams;
      if (params.has('part') && params.get('format') === 'bin') return response.arrayBuffer();
    }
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
    if (!state.user && sections.includes(location.hash.slice(1))) state.section = location.hash.slice(1);
    state.user = data.user;
    state.csrf = data.csrf;
    byId('gate').hidden = true;
    byId('workspace').hidden = false;
    byId('signout').hidden = false;
    byId('operator').textContent = data.user.login;
    return true;
  }
  // The two potentially long lists share one snapshot. Refresh only the
  // visible one, then reuse it until a new snapshot or filter change.
  let playersStale=true,itemsStale=true;
  const itemsById=new Map(),codeCounts=new Map();
  function selectTab(section) {
    state.section = section;
    for (const name of sections) {
      byId(name + '-tab').hidden = section !== name;
      byId('open-' + name).setAttribute('aria-pressed', String(section === name));
    }
    if(section==='players'&&playersStale)renderPlayers();
    if(section==='library'&&itemsStale)renderItems();
    modules.get(section)?.open();
    if (section === 'terminal') archiveEditor.open();
    if (section === 'evo') evoEditor.open();
    else evoEditor.conceal();
  }
  function badge(active) { return el('span', active ? 'Активен' : 'Отключён', 'badge' + (active ? '' : ' off')); }
  function renderPlayers() {
    playersStale=false;
    const needle = byId('search').value.trim().toLocaleLowerCase('ru');
    const active=byId('account-filter').value;
    const users = state.users.filter(u => (!active||u.active===(active==='yes'))&&[u.login,u.display_name].some(s=>s?.toLocaleLowerCase('ru').includes(needle)));
    if (!users.some(u => u.id === state.selected)) state.selected = users[0]?.id ?? null;
    const list = byId('users');
    list.replaceChildren();
    for (const user of users) {
      const b = action('', () => {
        if(user.id!==state.selected){
          list.querySelector('[aria-current=true]')?.setAttribute('aria-current','false');
          b.setAttribute('aria-current','true');
          state.selected=user.id;
          renderPlayer(user,needle);
        }
        byId('player').scrollIntoView({block:'nearest'});
      });
      b.setAttribute('aria-current', String(user.id === state.selected));
      const ident=el('span',user.login);
      if(user.display_name&&user.display_name!==user.login)ident.append(el('small',user.display_name,'login-note'));
      b.append(ident,badge(user.active));
      list.append(b);
    }
    if (!users.length) list.append(el('p', needle ? 'Совпадений нет.' : 'Аккаунтов пока нет.', 'empty'));
    renderPlayer(users.find(x => x.id === state.selected),needle);
  }
  function renderPlayer(u,needle) {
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
    actions.prepend(action('Лист EVO-5',()=>{if(evoEditor.target(u.id))navigate('evo');},'small sheet-link'));
    actions.append(action('Выдать задание',()=>modules.get('tasks').issue(u.id),'small'));
    actions.append(action('Удалить аккаунт',()=>remove('account',u,u.login,
      'Игрок выйдет из системы. Его лист, задания и коды останутся привязаны к аккаунту.'),'small danger'));
    const heading = el('div', undefined, 'subhead');
    const addCode = action('Выдать код', () => issue(u), 'primary small');
    addCode.disabled = !availableItems(u).length || !u.active;
    if(addCode.disabled)addCode.title=!u.active?'Сначала включите вход':'Нет новых находок для выдачи';
    heading.append(el('h3', 'Находки и коды'), addCode);
    player.append(head, el('p', 'Позывной терминала · ' + (u.display_name || u.login), 'muted'), actions, heading);
    if (!u.codes.length) player.append(el('p', 'Этому игроку ещё не выдавали кодов.', 'empty'));
    for (const code of u.codes) {
      const item = itemsById.get(code.itemId);
      const row = el('div', undefined, 'row');
      const info = el('div');
      info.append(el('h3', item?.title || 'Находка'), el('p', 'Код · ' + code.hint, 'hint'));
      const buttons = el('div', undefined, 'row-actions');
      buttons.append(el('span', !code.active ? 'Отозван' : code.redeemed ? 'На полке' : 'Выдан', 'row-status'));
      if (code.active) buttons.append(action('Отозвать', () => revoke(u, code, item), 'small danger'));
      buttons.append(action('Удалить код',()=>remove('code',code,'Код · '+code.hint,
        'Доступ к этой находке у игрока «'+u.login+'» прекратится. Сама находка останется в каталоге.'),'small danger'));
      row.append(info, buttons);
      player.append(row);
    }
  }
  function renderItems() {
    itemsStale=false;
    const root = byId('items');
    root.replaceChildren();
    const q=byId('item-search').value.trim().toLocaleLowerCase('ru'),type=byId('item-type').value;
    const visible=state.items.filter(it=>(!type||type===it.kind)&&[it.title,it.description].join(' ').toLocaleLowerCase('ru').includes(q));
    if(!visible.length)root.append(el('p',state.items.length?'Ничего не найдено.':'В каталоге пока нет находок.', 'empty'));
    const counts=codeCounts;
    for (const item of visible) {
      const card = el('article', undefined, 'tape-card');
      const cover = el('div', undefined, 'tape-art');
      cover.setAttribute('aria-hidden', 'true');
      const tape = el('span', undefined, 'tape-shape');
      if (/^#[a-f0-9]{6}$/i.test(item.color)) tape.style.setProperty('--tint', item.color);
      tape.append(el('b')); cover.append(tape);
      const copy = el('div', undefined, 'copy');
      cover.dataset.kind = item.kind || 'cassette';
      copy.append(el('h3', item.title), el('p', formats[item.kind || 'cassette'].label, 'hint'), el('p', item.description, 'muted'));
      const count=counts.get(item.id)||0;
      const controls=el('div',undefined,'item-actions');
      controls.append(action('Изменить',()=>editItem(item),'small'),action('Удалить',()=>remove('item',item,item.title,
        'Находка исчезнет из каталога и с полок игроков. Активных кодов — '+count+'. Файл и привязки сохранятся.'),'small danger'));
      copy.append(el('small','Активных кодов · '+count,'muted'));
      card.append(cover, copy,controls); root.append(card);
    }
  }
  function editItem(item) {
    open('Изменить находку','Изменения появятся и на полках игроков.');
    const title=el('input'),body=el('textarea'),color=el('input');
    Object.assign(title,{value:item.title,required:true,maxLength:100});
    Object.assign(body,{value:item.description||'',rows:5,maxLength:1500});
    Object.assign(color,{type:'color',value:item.color});
    form([field('Название',title),field('Описание',body),field('Цвет этикетки',color)],'Сохранить',async()=>{
      await request('/api/admin/items',{id:item.id,version:item.version,title:title.value.trim(),description:body.value.trim(),color:color.value});
      modal.close();success('Находка обновлена.');
    });
  }
  async function refresh() {
    const version = ++refreshVersion;
    const data = await request('/api/admin');
    if (!state.user || refreshVersion !== version) return;
    state.users = data.users;
    state.items = data.items;
    modules.get('applications')?.pending(data.enrollmentPending);
    byId('user-count').textContent = state.users.length;
    byId('item-count').textContent = state.items.length;
    playersStale=itemsStale=true;
    itemsById.clear();codeCounts.clear();
    for(const item of state.items)itemsById.set(item.id,item);
    for(const u of state.users)for(const c of u.codes)if(c.active)codeCounts.set(c.itemId,(codeCounts.get(c.itemId)||0)+1);
    selectTab(state.section);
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
      byId('search').value = byId('account-filter').value = ''; state.selected = created.id;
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
  function availableItems(u) {
    const issued=new Set(u.codes.filter(c=>c.active).map(c=>c.itemId));
    return state.items.filter(i=>!issued.has(i.id));
  }
  function issue(u) {
    open('Выдать находку', 'Код сработает только в аккаунте «' + u.login + '».');
    const select = el('select'); select.name = 'id'; select.required = true;
    for (const item of availableItems(u)) { const option = el('option', item.title); option.value = item.id; select.append(option); }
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
  for(const section of sections)if(!modules.has(section))byId('open-'+section).onclick=()=>navigate(section);
  for(const [key,f] of Object.entries(formats))byId('item-type').add(new Option(f.label,key));
  byId('item-type').onchange=byId('item-search').oninput=renderItems;
  byId('account-filter').onchange=renderPlayers;
  byId('trash').onclick=()=>{modules.get('history').mode(true,false);navigate('history');};
  byId('refresh-all').onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;message('status');
    try {
      if(state.section==='terminal'&&!archiveEditor.busy())archiveEditor.reset();
      await refresh();
    } catch(err){message('status',err.message);}
    finally{button.disabled=false;}
  };
  document.addEventListener('keydown',e=>{
    if(e.key!=='/'||e.altKey||e.ctrlKey||e.metaKey||modal.open||!state.user||
      e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    const search=byId(state.section+'-tab').querySelector('input[type=search]');
    if(search){e.preventDefault();search.focus();search.select();}
  });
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

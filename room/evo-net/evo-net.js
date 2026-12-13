(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const api=window.PPKPrivateAPI?.forRole('player');
  const session=window.PPKTerminalSession;
  const page=$('page');
  const titles={home:'Сеть конвоиров',self:'Личное дело',team:'Действующий состав',files:'Прошлые сезоны'};
  let room=null, audio=null;
  try {
    if (parent!==window && parent.PPKCollection?.evo) {
      room=parent.PPKCollection;
      audio=parent.roomSound;
    }
  } catch {} // No access to a cross-origin host.
  const offline=room?!room.canUseSession:!api;
  let section='home', previous='home', data={roster:[],documents:[],character:null};
  let operator='', connected=false, dirty=false, saving=false, inv=null, rev=0, controller, alertTimer, activePanel=1;
  let query='', season='', formPending=false, sample=false;
  // A standalone sheet may be opened from the admin panel in its own tab.
  const logout=button('Выйти из аккаунта',async()=>{
    if(!discard())return;
    ++rev; controller?.abort(); logout.disabled=true;
    try {
      await api.request('logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    } catch { api.forget(); inform('Вход сброшен на этом устройстве. Сервер не подтвердил выход.'); }
    finally {
      logout.disabled=false;data.character=null;operator='';
      go('home');setStatus();refresh(true);
    }
  });
  logout.hidden=true;$('operator').before(logout);


  function el(tag,css='',text) {
    const n=document.createElement(tag);
    if(css)n.className=css;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function button(text,fn,style='control') {
    const n=el('button',style,text);
    n.type='button';
    n.addEventListener('click',fn);
    return n;
  }
  function title(text,number,tag='h2') {
    const row=el('div','section-head');
    row.append(el(tag,'',text));
    if(number)row.append(el('small','',number));
    return row;
  }
  function inform(text,retry) {
    clearTimeout(alertTimer);
    const box=$('alert');
    box.textContent=text;
    box.hidden=!text;
    if(retry)box.append(button('Обновить',retry));
    if(text)alertTimer=setTimeout(()=>box.hidden=true, retry?14000:4200);
  }
  function setStatus() {
    $('operator').textContent=sample?'Образец':(data.character?.profile.callSign || data.character?.profile.name || operator || 'Гость');
    logout.hidden=!!room||offline||(!operator&&!data.character);
    $('designation').textContent=data.character ? 'Лист персонажа' : 'Анкета';
    $('status').textContent=offline?'Автономно':connected?'Связь установлена':'Нет связи';
    $('status').classList.toggle('online',connected);
  }
  function identity(p) {
    return [p.name,p.callSign?'«'+p.callSign+'»':''].filter(Boolean).join(' ');
  }
  async function send(payload,signal) {
    if(sample&&payload)return {character:{...data.character,inventory:payload.inventory,version:payload.version+1}};
    if(room)return room.evo(payload,signal);
    return payload===undefined?api.request('evo',{signal}):api.request('evo/inventory',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal
    });
  }
  async function refresh(force=false) {
    if(offline){setStatus();return;}
    if(saving||formPending||(!force && (controller||dirty||document.hidden)))return;
    controller?.abort();
    const req=controller=new AbortController();
    const seq=++rev;
    const timeout=setTimeout(()=>req.abort(),10500);
    try {
      const next=await send(undefined,req.signal);
      if(seq!==rev||saving||dirty)return;
      if(!Array.isArray(next.roster)||!Array.isArray(next.documents))throw new Error('Неверный ответ станции.');
      const changed=(!connected && (section==='team'||section==='files')) ? true : section==='self'?
        (next.character?.version!==data.character?.version||next.character?.accountId!==data.character?.accountId):
        section==='team'?JSON.stringify(next.roster)!==JSON.stringify(data.roster):
        section==='files'&&JSON.stringify(next.documents)!==JSON.stringify(data.documents);
      const lost=!!data.character&&!next.character;
      data=next; connected=true; setStatus();
      if(changed)draw();
      if(lost)inform('Личное дело недоступно. Проверьте вход и статус анкеты.');
    } catch(e) {
      if(seq!==rev)return;
      connected=false;
      if(e.status===401){data.character=null;operator='';if(section==='self')draw();}
      setStatus();
      if(force)inform(e.name==='AbortError'?'Станция не отвечает.':e.message,()=>refresh(true));
    } finally {
      clearTimeout(timeout);
      if(req===controller)controller=null;
    }
  }
  function discard() {
    if(saving||formPending)return false;
    if(dirty&&!confirm('Выйти без сохранения раскладки вещей?'))return false;
    dirty=false;
    return true;
  }
  function go(where) {
    if(!discard())return;
    query='';
    previous=where==='files'&&section==='team'?'team':'home';
    section=where;
    inform('');
    draw();
    window.scrollTo(0,0);
    if(where!=='home')refresh(true);
  }
  function back() {
    if(section==='home')session.leave();
    else go(previous);
  }
  function draw() {
    inv?.destroy(); inv=null;
    const home=section==='home';
    $('nodes').hidden=!home;page.hidden=home;
    $('route').textContent=titles[section];
    $('back').textContent=home?'В комнату':previous==='team'?'К списку':'К узлам';
    document.body.classList.toggle('inside',!home);
    page.replaceChildren();
    if(home)return;
    if(section==='self'&&data.character)sheet(data.character);
    else if(section==='self')application();
    else directory(section==='files');
  }
  function application() {
    const paper=el('section','plate paper');
    page.append(paper);
    paper.append(el('p','folio','Программа «Объединение»'),title('Анкета конвоира','','h1'),
      el('p','field-note','Назовите имя и позывной. Укажите, откуда вы родом, чем занимались до первого рейса и что берёте с собой в дорогу.'),
      el('p','muted-text','Образец анкеты. Приём заявок на станции ещё не открыт. После утверждения здесь появится ваше личное дело.'));
    if(offline) {
      paper.append(el('p','field-note','Для входа в аккаунт нужна сетевая версия комнаты. Здесь можно изучить образец листа. Раскладка сохранится до выхода из EVO-5.'),
        button('Открыть образец листа',()=>{
          sample=true;
          data.character={version:1,profile:{name:'Ника Ветрова',callSign:'Иней',role:'Конвоир',race:'Человек',age:27,weight:63,height:171,
            bio:'Ведёт колонны из Чайнотауна. В полевом журнале отмечает занесённые снегом участки дороги.'},
            injuries:[{part:'leftForearm',kind:'cut',severity:2,note:'Старая повязка'},{part:'rightKnee',kind:'bruise',severity:1,note:''},
              {part:'leftEar',kind:'hearing',severity:1,note:'Звон в ухе'}],inventory:window.PPKInventory.demo()};
          setStatus();draw();
        },'control accent'));
      return;
    }
    if(operator)paper.append(el('p','folio','Учётная запись · '+operator));
    const form=el('form'); form.id='identity-form';
    const name=el('input'),pass=el('input'),userLabel=el('label','','Логин конвоира'),passLabel=el('label','','Пароль');
    Object.assign(name,{required:true,autocomplete:'username',maxLength:64,name:'login',spellcheck:false});
    Object.assign(pass,{required:true,autocomplete:'current-password',type:'password',maxLength:256,name:'password'});
    userLabel.append(name);passLabel.append(pass);
    const submit=el('button','control accent','Открыть личное дело');
    form.append(userLabel,passLabel,submit);
    if(operator) {
      const other=button('Войти под другим логином',()=>{other.remove();form.hidden=false;name.focus();});
      form.hidden=true; paper.append(other);
    }
    paper.append(form);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(formPending)return;
      formPending=true;submit.disabled=true;
      ++rev; controller?.abort();
      const request=new AbortController();
      const time=setTimeout(()=>request.abort(),14000);
      try {
        const login=name.value.trim(),password=pass.value;
        const user=room?await room.signIn(login,password,request.signal):
          (await api.request('login',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({role:'player',login,password}),signal:request.signal})).user;
        operator=user.displayName||user.login;pass.value='';
        if(!room)try{sessionStorage.removeItem('ppk.room.guest.v1');}catch{}
        formPending=false;setStatus();draw();
        await refresh(true);
      } catch(err) {inform(err.name==='AbortError'?'Время ожидания истекло.':err.message);}
      finally {clearTimeout(time);submit.disabled=false;formPending=false;}
    });
  }
  function directory(files) {
    const paper=el('section','plate paper');
    const head=title(files?'Прошлые сезоны':'Другие конвоиры','','h1');
    if(!files)head.append(button('Архив сезонов →',()=>go('files')));
    const search=el('input');search.type='search';
    search.placeholder=files?'Название или текст документа':'Имя, позывной или специальность';
    search.setAttribute('aria-label',search.placeholder);
    search.value=query;
    const filter=el('select');filter.setAttribute('aria-label','Сезон');
    const all=data.documents.map(d=>d.season);
    filter.add(new Option('Все сезоны',''));
    for(const val of new Set(all))filter.add(new Option(val,val));
    if(!all.includes(season))season='';
    filter.value=season;
    const list=el('div');
    paper.append(head);
    if(files&&filter.options.length>2)paper.append(filter);
    if((files?data.documents:data.roster).length)paper.append(search);
    paper.append(list);
    function show() {
      list.replaceChildren();
      const lowered=query.toLocaleLowerCase('ru').trim();
      const matches=str=>str.toLocaleLowerCase('ru').includes(lowered);
      if(files) {
        for(const doc of data.documents) {
          if((season&&doc.season!==season)||!matches(doc.title+' '+doc.text))continue;
          const file=el('details'),caption=el('summary');
          caption.append(el('span','',doc.season),doc.title);
          file.append(caption,el('div','field-note',doc.text));list.append(file);
        }
      } else {
        for(const member of data.roster) {
          const label=identity(member);
          if(!matches(label+' '+member.role))continue;
          const row=el('div','item-row'),intro=el('div');
          intro.append(el('strong','',label),el('small','',member.role||'Конвоир'));
          row.append(intro,el('span','muted-text',member.race));list.append(row);
        }
      }
      if(!list.childElementCount)list.append(el('p','muted-text',offline?'Для просмотра записей откройте сетевую версию комнаты.':
        !connected?'Нет связи с реестром.':lowered?'Совпадений нет.':files?'Документов за прошлые сезоны пока нет.':'В реестре пока нет принятых конвоиров.'));
    }
    search.addEventListener('input',()=>{query=search.value;show();});
    filter.addEventListener('change',()=>{season=filter.value;show();});
    page.append(paper);show();
    if(!connected&&!offline)paper.append(button('Обновить',()=>refresh(true)));
  }
  function sheet(character) {
    const p=character.profile;
    const grid=el('div','sheet');
    const panels=['Состояние','Личное дело','Инвентарь'].map((name,i)=>{
      const panel=el('section','plate');
      panel.append(title(name,'0'+(i+1)));grid.append(panel);return panel;
    });
    const [health,info,pack]=panels;
    const tabs=el('nav','panel-nav');
    function switchPanel(index) {
      activePanel=index;
      panels.forEach((group,i)=>{
        group.classList.toggle('current',i===index);
        tabs.children[i].setAttribute('aria-pressed',String(i===index));
      });
    }
    ['Тело','Анкета','Вещи'].forEach((label,i)=>tabs.append(button(label,()=>switchPanel(i))));
    switchPanel(activePanel);page.append(tabs,grid);
    const bodyMount=el('div');health.append(bodyMount);
    window.PPKBody.mount(bodyMount,character.injuries,{editable:false});
    const details=el('dl','dossier');
    for(const [key,value,unit] of [['ФИО',p.name],['Позывной',p.callSign],['Раса',p.race],['Возраст',p.age],
      ['Рост',p.height,'см'],['Вес',p.weight,'кг'],['Специальность',p.role]]) {
      const line=el('div');
      line.append(el('dt','',key),el('dd','',value==null||value===''?'—':String(value)+(unit?' '+unit:'')));
      details.append(line);
    }
    info.append(details);
    if(p.bio)info.append(el('p','field-note bio',p.bio));
    if(sample) info.append(el('p','muted-text','Автономный образец. Изменения действуют до выхода из EVO-5.'));
    const holder=el('div'),savebar=el('div','saveline');
    const revert=button('Отменить',()=>{if(discard()){draw();refresh(true);}});
    const submit=button('Сохранить раскладку',save,'control accent');
    savebar.append(revert,submit);savebar.hidden=true;
    pack.append(holder,savebar);
    inv=window.PPKInventory.mount(holder,character.inventory,{editable:false,canMove:true,
      onChange:()=>{dirty=true;savebar.hidden=false;}});
    async function save() {
      if(!dirty||saving)return;
      const inventory=inv.getValue();
      const error=window.PPKInventory.validate(inventory);
      if(error){inform(error);return;}
      saving=true;controller?.abort();++rev;
      submit.disabled=revert.disabled=holder.inert=true;
      const req=new AbortController(),timeout=setTimeout(()=>req.abort(),14000);
      try {
        const response=await send({version:character.version,inventory},req.signal);
        character=data.character=response.character;
        dirty=false;savebar.hidden=true;
        inform(sample?'Раскладка сохранена до выхода из EVO-5.':'Раскладка сохранена.');
      } catch(e) {
        inform(e.name==='AbortError'?'Связь прервалась. Проверьте раскладку.':e.message,
          e.status===409?()=>{if(discard()){draw();refresh(true);}}:null);
      } finally {
        clearTimeout(timeout);saving=false;
        submit.disabled=revert.disabled=holder.inert=false;
      }
    }
  }
  $('leave').addEventListener('click',back);
  for(const node of document.querySelectorAll('[data-go]'))node.addEventListener('click',()=>go(node.dataset.go));
  document.addEventListener('click',e=>{if(e.target.closest('button,summary'))audio?.play?.('evoKey');},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]'))back();});
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  function profile(p) {
    if(room)operator=p.guest?'':p.name;
    document.body.classList.toggle('quiet',!p.effects);
    setStatus();
  }
  session.ready.then(profile);
  window.addEventListener('ppk:terminal-profile',event=>profile(event.detail));
  window.addEventListener('online',()=>refresh(true));

  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true);});
  setInterval(()=>{if(section!=='home')refresh();},20000);
  refresh(true);
})();

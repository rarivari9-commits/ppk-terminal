(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const api=window.PPKPrivateAPI?.forRole('player');
  const session=window.PPKTerminalSession;
  const page=$('page');
  const titles={home:'Сеть конвоиров',self:'Личное дело',team:'Действующий состав',files:'Прошлые сезоны'};
  let room=null, audio=null, paused=false, training=false, reduced=false;
  try {
    if (parent!==window && parent.PPKCollection?.evo) {
      room=parent.PPKCollection;
      audio=parent.roomSound;
    }
  } catch {} // No access to a cross-origin host.
  const offline=room?!room.canUseSession:!api;
  let section='home', previous='home', data={roster:[],documents:[],character:null};
  let operator='', connected=null, dirty=false, saving=false, inv=null, rev=0, controller, alertTimer, activePanel=0,flip=null;
  let query='', season='', formPending=false, sample=false;
  // A standalone sheet may be opened from the admin panel in its own tab.
  const logout=button('Сменить аккаунт',async()=>{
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
  logout.className='account-action';logout.hidden=true;$('operator').before(logout);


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
    clearTimeout(alertTimer);delete $('alert').dataset.network;
    const box=$('alert');
    box.textContent=text;
    box.hidden=!text;
    if(retry)box.append(button('Обновить',retry));
    if(text)alertTimer=setTimeout(()=>box.hidden=true, retry?14000:4200);
  }
  function setStatus() {
    $('operator').textContent=sample?'Образец':(data.character?.profile.callSign || data.character?.profile.name || operator || 'Гость');
    logout.hidden=!!room||offline||(!operator&&!data.character);
    $('status').textContent=offline?'Автономно':connected?'В сети':connected===null?'Приём…':'Нет связи';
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
    if(paused||saving||formPending||(!force && (controller||dirty||document.hidden)))return;
    controller?.abort();
    const req=controller=new AbortController();
    if(connected===false){connected=null;setStatus();}
    const seq=++rev;
    const timeout=setTimeout(()=>req.abort(),18000);
    try {
      const next=await send(undefined,req.signal);
      if(seq!==rev||saving||dirty)return;
      if(!Array.isArray(next.roster)||!Array.isArray(next.documents))throw new Error('Неверный ответ станции.');
      const changed=(!connected && (section==='team'||section==='files'||(section==='self'&&page.querySelector('.pending-link')))) ? true : section==='self'?
        (next.character?.version!==data.character?.version||next.character?.accountId!==data.character?.accountId):
        section==='team'?JSON.stringify(next.roster)!==JSON.stringify(data.roster):
        section==='files'&&JSON.stringify(next.documents)!==JSON.stringify(data.documents);
      const lost=!!data.character&&!next.character;
      data=next; connected=true; setStatus();
      if($('alert').dataset.network){delete $('alert').dataset.network;inform('');}
      if(changed){
        // Keep the search caret and expanded dossiers through a roster refresh.
        const open=[...page.querySelectorAll('details[open] summary')].map(n=>n.textContent);
        const pos=page.scrollTop,search=page.querySelector('input[type=search]');
        const caret=document.activeElement===search?search.selectionStart:null;
        draw();
        page.querySelectorAll('details').forEach(n=>{n.open=open.includes(n.firstChild.textContent);});
        page.scrollTop=pos;
        if(caret!==null){const field=page.querySelector('input[type=search]');field?.focus({preventScroll:true});field?.setSelectionRange(caret,caret);}
      }
      if(lost)inform('Личное дело недоступно. Проверьте вход и статус анкеты.');
    } catch(e) {
      if(seq!==rev)return;
      connected=false;
      if(e.status===401){data.character=null;operator='';if(section==='self')draw();}
      setStatus();
      if(page.querySelector('.pending-link')||section==='team'||section==='files')draw();
      if(force){
        inform(e.name==='AbortError'?'Станция не отвечает.':e.message,()=>refresh(true));
        $('alert').dataset.network='1';
      }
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
    query='';activePanel=0;
    previous=where==='files'&&section==='team'?'team':'home';
    section=where;
    inform('');
    draw();
    page.scrollTop=0;
    if(where!=='home'&&!controller)refresh(true);
  }
  function back() {
    if(section!=='home')go(previous);
  }
  function updateDisplay(){
    const view=section==='self'?(data.character?(activePanel?'pack':'health'):'login'):section;
    if(room)parent.postMessage({type:'ppk:evo:display',page:view,points:view==='home'?window.PPKGraph.positions():null},
      location.origin==='null'?'*':location.origin);
  }
  window.addEventListener('evo:layout',updateDisplay);
  function draw() {
    inv?.destroy(); inv=null; flip=null;
    const home=section==='home';
    $('nodes').hidden=!home;page.hidden=home;
    $('route').textContent=titles[section];
    $('hub').hidden=home;
    window.PPKGraph.play(home&&!paused,reduced);
    document.body.classList.toggle('inside',!home);
    page.replaceChildren();updateDisplay();
    if(home)return;
    if(section==='self'&&data.character)sheet(data.character);
    else if(section==='self'&&!offline&&connected===null)page.append(el('div','paper pending-link','Запрос личного дела…'));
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
              {part:'leftEar',kind:'hearing',severity:1,note:'Звон в ухе'}],inventory:window.PPKInventoryModel.demo()};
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
        connected===null?'Запрос реестра…':!connected?'Нет связи с реестром.':lowered?'Совпадений нет.':files?'Документов за прошлые сезоны пока нет.':'В реестре пока нет принятых конвоиров.'));
    }
    search.addEventListener('input',()=>{query=search.value;show();});
    filter.addEventListener('change',()=>{season=filter.value;show();});
    page.append(paper);show();
    if(connected===false&&!offline)paper.append(button('Обновить',()=>refresh(true)));
  }

  function sheet(character) {
    const p=character.profile;
    const spread=el('section','sheet');
    const bar=el('div','leaf');
    const caption=el('strong'),other=button('',()=>flip(1-activePanel),'switch-leaf');
    const medical=el('div','medical'),monitor=el('div','monitor'),info=el('div','person');
    const pack=el('div','cargo'),holder=el('div');
    bar.append(caption,other);
    medical.append(monitor,info);pack.append(holder);
    spread.append(bar,medical,pack);page.append(spread);
    flip=index=>{
      activePanel=index;updateDisplay();
      const back=index===1;
      medical.hidden=back;pack.hidden=!back;
      caption.textContent=back?'Инвентарь':'Состояние';
      other.textContent=back?'Состояние':'Инвентарь';
      const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
      arrow.setAttribute('viewBox','0 0 42 20');arrow.setAttribute('aria-hidden','true');
      arrow.innerHTML='<path d="M1 10H40 M30 1L40 10L30 19"/>';
      if(back){arrow.style.transform='rotate(180deg)';other.prepend(arrow);}
      else other.append(arrow);
      if(back)bar.prepend(other);else bar.append(other);
      if(back&&!inv)mountInventory();
    };
    window.PPKBody.mount(monitor,character.injuries,{race:p.race,editable:false});
    info.append(el('div','folio','Личное дело'+(character.accountId?' / '+String(character.accountId).padStart(4,'0'):'')),
      el('h1','',p.callSign||p.name));
    const details=el('dl','dossier');
    for(const [key,value,unit] of [['ФИО',p.name],['Раса',p.race],['Возраст',p.age],
      ['Рост',p.height,'см'],['Вес',p.weight,'кг'],['Специальность',p.role]]) {
      const row=el('div');
      row.append(el('dt','',key),el('dd','',value==null||value===''?'—':String(value)+(unit?' '+unit:'')));
      details.append(row);
    }
    info.append(details);
    if(p.bio)info.append(el('p','field-note bio',p.bio));
    if(sample) info.append(el('p','muted-text','Автономный образец.'));
    const savebar=el('div','saveline');
    const revert=button('Отменить',()=>{if(discard()){draw();refresh(true);}});
    const submit=button('Сохранить',()=>save().catch(report),'control accent');
    savebar.append(revert,submit);savebar.hidden=true;
    pack.append(savebar);
    function report(err) {
      inform(err.name==='AbortError'?'Нет подтверждения от сервера. Проверьте раскладку.':err.message,
        err.status===409?()=>{if(discard()){draw();refresh(true);}}:null);
    }
    function mountInventory(){
      inv?.destroy();
      holder.replaceChildren();
      inv=window.PPKInventory.mount(holder,character.inventory,{race:p.race,editable:false,canMove:true,
        onChange:()=>{dirty=true;savebar.hidden=false;pack.classList.add('changed');},
        onTake:async offerId=>{
          if(saving)throw new Error('Подождите завершения операции.');
          if(dirty)await save().catch(err=>{report(err);throw err;});
          try {
            const item=character.inventory.offers.find(o=>o.id===offerId);
            const payload={version:character.version,offerId};
            await commit(async signal=>{
              if(sample){
                const result=window.PPKMarketModel.take(character.inventory,offerId,crypto.randomUUID());
                if(result.error)throw new Error(result.error);
                return {character:{...character,inventory:result.inventory,version:character.version+1}};
              }
              return room?room.evoTake(payload,signal):api.request('evo/take',{
                method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
            });
            mountInventory();
            inform((item?.price?'Куплено · ':'Получено · ')+(item?.name||'Предмет'));
          } catch(err) {
            if(err.status===409||err.name==='AbortError')report(err);
            throw err;
          }
        }});
    }
    async function commit(task){
      saving=true;controller?.abort();++rev;
      submit.disabled=revert.disabled=holder.inert=true;
      const req=new AbortController(),timeout=setTimeout(()=>req.abort(),14000);
      try {
        const response=await task(req.signal);
        character=data.character=response.character;
        dirty=false;savebar.hidden=true;pack.classList.remove('changed');
      } finally {
        clearTimeout(timeout);saving=false;
        submit.disabled=revert.disabled=holder.inert=false;
      }
    }
    async function save(){
      if(!dirty||saving)return;
      const inventory=inv.getValue();
      const error=window.PPKInventory.validate(inventory);
      if(error)throw new Error(error);
      await commit(signal=>send({version:character.version,inventory},signal));
      inform(sample?'Раскладка сохранена в образце.':'Раскладка сохранена.');
    }
    flip(activePanel);
  }
  $('hub').addEventListener('click',()=>go('home'));
  for(const node of document.querySelectorAll('[data-go]'))node.addEventListener('click',()=>go(node.dataset.go));
  document.addEventListener('click',e=>{if(e.target.closest('button,summary'))audio?.play?.('evoKey');});
  const modal=()=>document.querySelector('dialog[open]');
  function leanBack(){
    if(!paused&&room&&!modal()){
      if(document.activeElement?.type==='password')document.activeElement.value='';
      session.leave();
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||modal()||paused)return;
    if(e.key==='Escape'){back();return;}
    if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    if(e.key==='ArrowDown'&&room&&!e.repeat){e.preventDefault();leanBack();}
    if(flip&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();flip(e.key==='ArrowRight'?1:0);
    }
  });
  // The stationary top lip is outside all scrollable content and the node hit areas.
  const lip=document.querySelector('header');
  let touch;
  lip.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'||e.target.closest('button'))return;
    touch={id:e.pointerId,x:e.clientX,y:e.clientY};lip.setPointerCapture(e.pointerId);
  });
  lip.addEventListener('pointerup',e=>{
    if(touch?.id!==e.pointerId)return;
    if(e.clientY-touch.y>52&&e.clientY-touch.y>Math.abs(e.clientX-touch.x)*1.3)leanBack();
    touch=null;
  });
  lip.addEventListener('pointercancel',()=>touch=null);
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  function profile(p) {
    if(room)operator=p.guest?'':p.name;
    reduced=!p.effects;
    training=!!(p.training&&room);
    $('training').hidden=!training;
    $('training').textContent=matchMedia('(pointer:coarse)').matches?
      'Смахните вниз от надписи EVO-5. Экран сохранится.':'↓  Отодвинуться от EVO-5. Экран сохранится.';
    document.body.classList.toggle('quiet',reduced);
    const resume=paused;paused=false;
    window.PPKGraph.play(section==='home',reduced);
    setStatus();
    if(resume)refresh();
  }
  window.addEventListener('message',e=>{
    if(e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='ppk:evo:sleep')return;
    paused=true;window.PPKGraph.play(false,true);
    page.querySelectorAll('input[type=password]').forEach(n=>n.value='');
    if(!saving){++rev;controller?.abort();controller=null;}
  });
  session.ready.then(profile);
  window.addEventListener('ppk:terminal-profile',event=>profile(event.detail));
  window.addEventListener('online',()=>refresh(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true);});
  setInterval(()=>{if(section!=='home'||!connected)refresh();},20000);
  draw();refresh(true);
})();

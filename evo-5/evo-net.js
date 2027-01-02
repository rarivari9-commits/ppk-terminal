(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  // Old bookmarks should reach the archive without opening an EVO session.
  const archiveNode=document.querySelector('[data-go=files]');
  const archiveURL=new URL(archiveNode.href);
  archiveURL.searchParams.delete('from');
  const archiveHome=archiveURL.href;
  if(parent===window&&location.hash==='#files'){
    location.replace(archiveHome);
    return;
  }
  const api=window.PPKPrivateAPI?.forRole('player');
  const session=window.PPKTerminalSession;
  const page=$('page');
  const titles={home:'Сеть конвоиров',self:'Личное дело',team:'Действующий состав',trade:'Торговля',tasks:'Задания',garage:'Транспорт',armory:'Оружие'};
  const amber=new Set([...document.querySelectorAll('.node.station')].map(node=>node.dataset.go));
  let room=null, paused=false, training=false, reduced=false;
  try {
    if (parent!==window && parent.PPKCollection?.evo) {
      room=parent.PPKCollection;
    }
  } catch {} // No access to a cross-origin host.
  const offline=room?!room.canUseSession:!api;
  let profileReady=false,laidOut=false;
  let section='home', data={roster:[],character:null};
  let operator='', connected=null, dirty=false, saving=false, inv=null, rev=0, controller, alertTimer, activePanel=0,flip=null;
  let formPending=false, sample=false, bioScreen=null, registration=null;
  const selfLabel=document.querySelector('[data-go=self] strong');
  const notice=document.querySelector('[data-go=tasks] .job-count');
  const crewFilter={role:'',work:'',query:''};
  let orders=null,scanPending=false,crew=null;
  // A standalone sheet may be opened from the admin panel in its own tab.
  const logout=button('Сменить аккаунт',async()=>{
    if(!discard())return;
    ++rev; controller?.abort(); logout.disabled=true;
    try {
      await api.request('logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    } catch { api.forget(); inform('Вход сброшен на этом устройстве. Сервер не подтвердил выход.'); }
    finally {
      logout.disabled=false;data.character=null;syncGarage();data.tasks=[];data.operator=null;data.operatorId=null;operator='';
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
    const title=data.character&&!sample?'Конвоир':'Зарегистрировать конвоира';
    if(selfLabel.textContent!==title){
      selfLabel.textContent=title;
      window.PPKGraph.resize();
      if(section==='home')updateDisplay();
    }
    $('operator').textContent=sample?'Образец':(data.character?.profile.callSign || data.character?.profile.name || operator || 'Гость');
    logout.hidden=sample||!!room||offline||(!operator&&!data.character);
    $('status').textContent=offline?'Автономно':connected?'В сети':connected===null?'Приём…':'Нет связи';
    $('status').classList.toggle('online',connected);
  }
  async function send(payload,signal) {
    if(sample&&payload)return {character:{...data.character,inventory:payload.inventory,version:payload.version+1}};
    if(room)return room.evo(payload,signal,'terminal');
    return payload===undefined?api.request('evo?view=terminal',{signal}):api.request('evo/inventory',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal
    });
  }
  function garageWindow(){
    return section==='garage'?page.querySelector('iframe.motorpool')?.contentWindow?.PPKMotorpool:null;
  }
  function garageOwner(){
    if(sample||offline||room?.asGuest?.()||!data.character?.accepted)return null;
    const c=data.character;
    if(room?.stationUser&&room.stationUser()?.id!==c.accountId)return null;
    const inventory=c.inventory||{},items=inventory.items||[];
    // Only the authenticated, same-origin garage receives these item records.
    const all=[...items,...(c.garage?.vehicles||[]).flatMap(v=>(v.cargo||[]).map(lot=>lot.item))];
    const split=all.filter(i=>i.qty>1&&window.PPKInventoryModel.stackable(i)).map(i=>i.id);
    return {accountId:c.accountId,version:c.version,garage:c.garage,
      inventory:{items,split,locked:!!inventory.locked,wallet:inventory.wallet||[]}};
  }
  function syncGarage(){
    const garage=garageWindow();
    if(!garage)return;
    if(paused||window.evoProjecting||document.hidden)garage.suspend();
    else garage.connect(garageOwner(),mutateGarage,training);
  }
  async function mutateGarage(intent,owner,version){
    const c=garageOwner();
    if(!c||section!=='garage'||saving||paused)throw Error('Мастерская сейчас недоступна.');
    if(c.accountId!==owner||c.version!==version)throw Error('Данные изменились. Проверьте условия заявки.');
    saving=true;++rev;controller?.abort();controller=null;
    const req=new AbortController(),timer=setTimeout(()=>req.abort(),18000);
    try{
      const payload={...intent,version:c.version};
      if(room&&!room.evoGarage)throw Error('Обновите страницу комнаты, чтобы открыть мастерскую.');
      const result=await (room?room.evoGarage(payload,req.signal):api.request('evo/garage',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:req.signal}));
      const next=result?.character;
      if(next?.accountId!==c.accountId||next?.version!==version+1||!next.garage||garageOwner()?.accountId!==owner)
        throw Error('Состояние гаража изменилось. Обновите данные.');
      data.character=next;connected=true;setStatus();
      return garageOwner();
    }catch(error){
      if(error.status===401){data.character=null;syncGarage();}
      setTimeout(()=>refresh(true),0);
      if(error.name==='AbortError')throw Error('Нет подтверждения от мастерской. Проверьте данные перед повтором.');
      throw error;
    }finally{
      clearTimeout(timer);saving=false;
    }
  }
  async function refresh(force=false) {
    if(offline||sample){setStatus();return;}
    if(paused||saving||formPending||modal()||(!force && (controller||dirty||document.hidden)))return;
    controller?.abort();
    const req=controller=new AbortController();
    if(connected===false){connected=null;setStatus();}
    const seq=++rev;
    const timeout=setTimeout(()=>req.abort(),18000);
    try {
      const next=await send(undefined,req.signal);
      if(seq!==rev||saving||dirty||modal())return;
      if(!Array.isArray(next.roster))throw new Error('Неверный ответ станции.');
      const personal=['self','tasks','trade'].includes(section);
      const sameOwner=!!next.character&&!!data.character&&next.operatorId===data.operatorId&&
        next.character.accountId===data.character.accountId;
      const scoreChanged=section==='self'&&sameOwner&&(
        JSON.stringify(next.character.stats)!==JSON.stringify(data.character.stats)||
        JSON.stringify(next.character.reputation)!==JSON.stringify(data.character.reputation));
      const changed=personal?
        (page.querySelector('.pending-link')||next.operator!==data.operator||next.operatorId!==data.operatorId||
         next.character?.version!==data.character?.version||next.character?.accountId!==data.character?.accountId||
         (section==='tasks'&&JSON.stringify(next.tasks)!==JSON.stringify(data.tasks))):
        section==='team'&&(!connected||JSON.stringify(next.roster)!==JSON.stringify(data.roster));
      const lost=!!data.character&&!next.character;
      if(lost||next.character?.accountId!==data.character?.accountId)activePanel=0;
      data=next; connected=true;updateDisplay();syncGarage();
      if(Object.hasOwn(data,'operator'))operator=data.operator||'';
      setStatus();
      if($('alert').dataset.network){delete $('alert').dataset.network;inform('');}
      if(crew){
        if(changed)crew.update(data.roster,connected);
      }else if(sameOwner&&orders){
        // Keep input, selection, zoom and scroll when another dispatch arrives.
        if(changed)orders.update(data.tasks||[],data.character.reputation);
      }else if(changed){
        // Keep the reading position through health updates.
        const offsets=section==='self'&&sameOwner?
          ['.medical','.person','.bio5-panel'].map(key=>[key,page.querySelector(key)?.scrollTop]):[];
        const open=[...page.querySelectorAll('details[open] summary')].map(n=>n.textContent);
        const pos=page.scrollTop,search=page.querySelector('input[type=search]');
        const caret=document.activeElement===search?search.selectionStart:null;
        draw();
        page.querySelectorAll('details').forEach(n=>{n.open=open.includes(n.firstChild.textContent);});
        page.scrollTop=pos;
        for(const [key,top] of offsets)if(top)page.querySelector(key)?.scrollTo(0,top);
        if(caret!==null){const field=page.querySelector('input[type=search]');field?.focus({preventScroll:true});field?.setSelectionRange(caret,caret);}
      }
      else if(scoreChanged)refreshService();
      if(lost)inform('Личное дело недоступно. Проверьте вход и статус анкеты.');
    } catch(e) {
      if(seq!==rev)return;
      connected=false;
      if(e.status===401){data.character=null;data.tasks=[];data.operator=null;data.operatorId=null;operator='';syncGarage();if(['self','trade','tasks'].includes(section))draw();}
      setStatus();updateDisplay();
      if(crew)crew.update(data.roster,false);
      else if(page.querySelector('.pending-link'))draw();
      if(force){
        inform(e.name==='AbortError'?'Станция не отвечает.':e.message,()=>refresh(true));
        $('alert').dataset.network='1';
      }
    } finally {
      clearTimeout(timeout);
      if(req===controller){controller=null;focusScan();}
    }
  }
  function discard() {
    if(saving||formPending)return false;
    if(garageWindow()?.dirty()&&!confirm('Закрыть гараж и потерять черновик заявки?'))return false;
    if(registration&&!registration.discard())return false;
    if(dirty&&!confirm('Выйти без сохранения раскладки вещей?'))return false;
    dirty=false;
    return true;
  }
  // The lens in the room only needs the graph. Keep other screens inert
  // until selected. Preload in parallel, then run in document order so each
  // model is present before its UI binds. A failed transfer remains retryable.
  const bundles=[...document.querySelectorAll('template[data-sections]')];
  const loaded=new WeakMap(),hinted=new WeakSet(),ready=new Set();
  let viewRevision=0,waitingView=false;
  function inactive(){
    return paused||document.hidden||(section==='garage'&&window.evoProjecting);
  }
  function resumeView(){
    if(!waitingView||inactive())return;
    draw();focusScan();
  }
  function resource(source,template){
    if(loaded.has(source))return loaded.get(source);
    const script=source.localName==='script';
    const node=document.createElement(source.localName);
    for(const a of source.attributes)node.setAttribute(a.name,a.value);
    const result=new Promise((resolve,reject)=>{
      node.onload=resolve;
      node.onerror=()=>{node.remove();loaded.delete(source);reject(new Error('Не удалось загрузить раздел.'));};
    });
    loaded.set(source,result);
    if(script)node.async=false;
    template.before(node);
    return result;
  }
  async function prepare(view){
    const styles=[],scripts=[];
    for(const slot of bundles){
      if(!slot.dataset.sections.split(' ').includes(view))continue;
      for(const src of slot.content.children){
        if(src.localName==='link')styles.push(resource(src,slot));
        else{
          if(!loaded.has(src)&&!hinted.has(src)){
            const hint=el('link');
            hint.rel='preload';hint.as='script';hint.href=src.getAttribute('src');
            hinted.add(src);slot.before(hint);
          }
          scripts.push([src,slot]);
        }
      }
    }
    await Promise.all([...styles,(async()=>{
      for(const [src,slot] of scripts)await resource(src,slot);
    })()]);
    ready.add(view);
  }
  function loadView(view,token){
    const field=el('div','paper','Загрузка раздела…');
    field.setAttribute('role','status');
    page.append(field);
    prepare(view).then(()=>{
      if(token!==viewRevision)return;
      if(inactive()){waitingView=true;return;}
      draw();focusScan();
    },()=>{
      if(token!==viewRevision)return;
      field.replaceChildren(el('p','field-note','Не удалось загрузить раздел.'),button('Повторить',draw));
    });
  }
  let enteredFrom;
  function go(where,panel=0,source=null) {
    if(where==='files')return openArchive();
    if(!discard())return;
    if(sample){
      sample=false;data.character=null;setStatus();
    }
    if(where!=='tasks')scanPending=false;
    activePanel=panel;
    if(where==='trade')shop.tab='catalog';
    const back=where==='home';
    const keyboard=document.activeElement?.matches?.(':focus-visible');
    if(source)enteredFrom=source;
    if(!reduced)window.EvoPulse?.(back);
    window.PPKMatrix.change(()=>{
      section=where;
      inform('');draw();page.scrollTop=0;
      if(keyboard)(back?enteredFrom:$('hub'))?.focus({preventScroll:true});
    },source,back);
    if(where!=='home'&&!controller)refresh(true);
  }
  function back() {
    if(section!=='home')go('home');
  }
  function updateDisplay(){
    const view=section==='self'?(data.character?(activePanel?'pack':'health'):'login'):section;
    const jobs=(data.tasks||[]).filter(job=>job.stage==='new').length;
    const count=jobs>99?'99+':String(jobs);
    if(notice.textContent!==count){
      notice.hidden=!jobs;notice.textContent=count;
      notice.setAttribute('aria-label','Входящие, '+jobs);
    }
    if(room)parent.postMessage({type:'ppk:evo:display',page:view,jobs,
      ready:profileReady&&laidOut&&!paused,linked:offline?false:connected,
      graph:view==='home'?window.PPKGraph.projection():null},
      location.origin==='null'?'*':location.origin);
  }
  window.addEventListener('evo:layout',updateDisplay);
  function draw() {
    const token=++viewRevision;
    waitingView=false;
    crew?.destroy();crew=null;
    orders?.destroy();orders=null;
    registration?.destroy();registration=null;delete document.body.dataset.species;
    inv?.destroy(); inv=null; bioScreen?.destroy?.();bioScreen=null;flip=null;
    const home=section==='home';
    $('nodes').hidden=!home;page.hidden=home;
    $('route').textContent=sample?'Образец листа':section==='self'&&!data.character?'Регистрация':titles[section];
    $('hub').hidden=home;
    animateView(home);
    document.body.classList.toggle('inside',!home);
    document.body.classList.toggle('amber-node',amber.has(section));
    page.replaceChildren();updateDisplay();
    if(home)return;
    if(inactive()){waitingView=true;return;}
    if(section!=='armory'&&!ready.has(section))return loadView(section,token);
    if(section==='self'&&data.character)sheet(data.character);
    else if(section==='self'&&!offline&&connected===null)page.append(el('div','paper pending-link','Запрос личного дела…'));
    else if(section==='self')application();
    else if(section==='tasks'||section==='trade'){
      if(section==='trade')trading(data.character);
      else if(!data.character)locked();
      else tasks();
    } else if(section==='garage'){
      const model=el('iframe','motorpool');
      model.title='Гараж и мастерская';
      model.addEventListener('load',syncGarage);
      model.style.cssText='display:block;width:100%;height:100%;border:0';
      model.allowFullscreen=true;
      model.src='../hangar/index.html?v=h9'+(training?'&training=1':'');
      page.append(model);
    } else if(section==='armory'){
      const bay=el('section','workshop');
      bay.append(el('span','bay-icon'));
      const icon=el('canvas');
      icon.width=icon.height=40;icon.setAttribute('aria-hidden','true');
      icon.getContext('2d').drawImage(document.querySelector('[data-go='+section+'] canvas'),0,0);
      bay.firstChild.append(icon);
      bay.append(el('h1','','Кастомизация оружия'),
        el('p','','Мастерская ещё не открыта.'));
      page.append(bay);
    } else if(section==='team'){
      const readCard=room?.evoCrew||((id,signal)=>api.request('evo/crew?id='+encodeURIComponent(id),{signal}));
      crew=window.PPKCrew.mount(page,crewFilter,{archive:openArchive,retry:()=>refresh(true),offline,readCard});
      crew.update(data.roster,connected);
    }
  }
  function enrollmentApi(){
    if(offline)return null;
    if(room?.enrollment)return room.enrollment;
    if(!room)return api;
    return window.PPKPrivateAPI?.forRole(room?.asGuest?.()?'guest':'player');
  }
  function application() {
    const preview=()=>{
      ++rev;controller?.abort();controller=null;
      sample=true;
      data.character={version:1,profile:{name:'Ника Ветрова',callSign:'Иней',role:'Конвоир',race:'Человек',age:27,weight:63,height:171,
        bio:'Ведёт колонны из Чайнотауна. В полевом журнале отмечает занесённые снегом участки дороги.'},
        injuries:[{part:'leftForearm',kind:'cut',severity:2,note:'Старая повязка'},{part:'rightKnee',kind:'bruise',severity:1,note:''},
          {part:'leftEar',kind:'hearing',severity:1,note:'Звон в ухе'}],inventory:window.PPKInventoryModel.demo()};
      setStatus();draw();
    };
    if(!window.PPKRegistration){
      // A stale or incomplete cache must not overwrite an existing local draft.
      const paper=el('section','paper');
      paper.append(title('Черновик анкеты'),el('p','field-note','Не все модули загружены. Обновите страницу.'),
        button('Открыть образец листа',preview));
      page.append(paper);return;
    }
    registration=window.PPKRegistration.mount(page,{operatorId:data.operatorId,operator,
      api:enrollmentApi(),signin:identityLogin,preview,refresh:()=>refresh(true)});
  }
  function identityLogin(paper){
    if(offline){paper.append(el('p','en-danger','Для входа нужна сетевая версия комнаты.'));return;}
    const form=el('form'); form.id='identity-form';
    const name=el('input'),pass=el('input'),userLabel=el('label','','Логин конвоира'),passLabel=el('label','','Пароль');
    Object.assign(name,{required:true,autocomplete:'username',maxLength:64,name:'login',spellcheck:false});
    Object.assign(pass,{required:true,autocomplete:'current-password',type:'password',maxLength:256,name:'password'});
    userLabel.append(name);passLabel.append(pass);
    const submit=el('button','control accent','Открыть личное дело');
    form.append(userLabel,passLabel,submit);
    const failure=el('p','en-danger');failure.setAttribute('role','alert');
    paper.append(form,failure);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(formPending)return;
      formPending=true;submit.disabled=true;failure.textContent='';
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
        formPending=false;paper.close();setStatus();
        await refresh(true);
      } catch(err) {
        const problem=err.name==='AbortError'?'Время ожидания истекло.':err.message;
        if(paper.open)failure.textContent=problem;else inform(problem);
      }
      finally {clearTimeout(time);submit.disabled=false;formPending=false;}
    });
  }
  // The graph uses a real link so browser shortcuts and the context menu
  // work. Crew buttons forward the same gesture, without changing the route.
  let archiveTimer;
  function openArchive(){
    if(paused||window.evoProjecting)return;
    const link=el('a');
    link.href=archiveNode.href;
    link.target='_blank';link.rel='noopener noreferrer';
    link.click();
    archiveFallback();
  }
  function stopArchiveTimer(){clearTimeout(archiveTimer);}
  window.addEventListener('blur',stopArchiveTimer);
  document.addEventListener('visibilitychange',stopArchiveTimer);
  function archiveFallback(){
    // noopener returns no window handle. Offer a manual path only if EVO
    // remains in front (e.g. a restrictive embedding frame or pop-up rule).
    stopArchiveTimer();
    const origin=section;
    archiveTimer=setTimeout(()=>{
      if(document.hidden||!document.hasFocus()||paused||window.evoProjecting||section!==origin||modal())return;
      inform('Архив не открылся? ');
      const alert=$('alert'),same=el('a','control','Открыть здесь');
      same.href=archiveHome;same.target='_top';same.rel='noopener noreferrer';
      const copy=button('Скопировать адрес',async()=>{
        try{
          await navigator.clipboard.writeText(archiveHome);
          copy.textContent='Адрес скопирован';
        }catch{
          const field=el('input');
          field.type='url';field.value=archiveHome;field.readOnly=true;
          field.setAttribute('aria-label','Адрес архива');
          field.style.maxWidth='100%';
          copy.replaceWith(field);field.focus();field.select();
        }
      });
      alert.append(same,copy);
      clearTimeout(alertTimer);
      alertTimer=setTimeout(()=>alert.hidden=true,18000);
    },900);
  }

  function locked(){
    const paper=el('section','paper');
    paper.classList.add('orders-locked');paper.append(window.PPKOrders.lockMark());
    paper.append(title(titles[section],'','h1'));
    if(!offline&&connected===null)paper.append(el('p','pending-link','Проверка допуска…'));
    else paper.append(el('p','field-note','Доступ откроется после принятия анкеты конвоира.'),
      button('Регистрация и вход',()=>go('self'),'control accent'));
    page.append(paper);
  }
  function sendTask(payload,signal){
    if(room){
      if(!room.evoTask)throw Error('Нет связи с приёмником заданий.');
      return room.evoTask(payload,signal);
    }
    return api.request('evo/task',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal});
  }
  async function mutateTask(payload){
    if(saving||!data.character||paused)throw Error('Приёмник занят.');
    saving=true;
    ++rev;controller?.abort();controller=null;
    const req=new AbortController(),timer=setTimeout(()=>req.abort(),16000);
    try{
      const {task}=await sendTask(payload,req.signal);
      if(!task||task.uid!==data.character.accountId)throw Error('Получатель изменился.');
      data.tasks=[task,...(data.tasks||[]).filter(row=>row.id!==task.id)];
      if(payload.action==='accept'){
        data.character.stats={...data.character.stats,active:data.tasks.filter(t=>t.stage==='active').length};
      }
      updateDisplay();
      return {task,tasks:data.tasks,reputation:data.character.reputation};
    }catch(error){
      if(error.status===401){
        data.character=null;data.tasks=[];data.operatorId=data.operator=null;operator='';
        draw();setStatus();
      }
      if([401,403,409].includes(error.status)||error.name==='AbortError')queueMicrotask(()=>refresh(true));
      if(error.name==='AbortError')throw Error('Нет подтверждения от заказчика.');
      throw error;
    }finally{clearTimeout(timer);saving=false;}
  }
  function tasks(){
    orders=window.PPKOrders.mount(page,{send:sendTask,mutate:mutateTask,refresh:()=>refresh(true)});
    orders.update(data.tasks||[],data.character.reputation);
  }
  function focusScan(){
    if(!scanPending||controller||section!=='tasks'||!ready.has(section))return;
    scanPending=false;
    if(!paused&&window.frameElement?.id==='room-terminal-screen')orders?.scan();
  }
  async function takeOffer(character,offerId,signal){
    const payload={version:character.version,offerId};
    if(sample){
      const result=window.PPKMarketModel.take(character.inventory,offerId,crypto.randomUUID());
      if(result.error)throw new Error(result.error);
      return {character:{...character,inventory:result.inventory,version:character.version+1}};
    }
    return room?room.evoTake(payload,signal):api.request('evo/take',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
  }
  // The old trade archive describes local supply. Only offers signed by the
  // room's market endpoint can change a character's money or inventory.
  const shop={place:'chinatown',type:'',supply:'',find:'',tab:'catalog',order:'archive',item:'',scroll:0,detail:false};
  function trading(character) {
    const paper=el('section','paper trading'),head=title('Торговля','','h1'),market=el('div','exchange');
    const tabs=el('div','trade-tabs');
    const assigned=character?.inventory?.offers?.length||0;
    if(!character)shop.tab='catalog';
    if(character){
      for(const [id,text] of [['catalog','Каталог'],['offers','Мои предложения · '+assigned]]){
        const tab=button(text,()=>{shop.tab=id;draw();});
        tab.setAttribute('aria-pressed',String(shop.tab===id));tabs.append(tab);
      }
      head.append(tabs,button('Инвентарь →',()=>go('self',1)));
    }
    if(character)paper.append(head);
    paper.append(market);page.append(paper);
    if(shop.tab==='catalog'){
      paper.classList.add('stock-page');
      if(!window.PPKCatalog?.goods||!window.PPKShowcase||!window.PPKStock){
        market.append(el('p','field-note','Не удалось загрузить каталог. Обновите страницу.'));return;
      }
      inv=window.PPKStock.mount(market,shop,{el,button});return;
    }
    const inventory=window.PPKInventoryModel.upgrade(structuredClone(character.inventory));
    const problem=window.PPKInventoryModel.validate(inventory);
    if(problem){market.textContent=problem;return;}
    inv=window.PPKMarket.mount(market,inventory,{pictogram:window.PPKInventory.pictogram,boardTitle:'Предложения',
      onTake:async id=>{
        if(saving)throw new Error('Дождитесь подтверждения операции.');
        saving=true;controller?.abort();++rev;
        const req=new AbortController(),timer=setTimeout(()=>req.abort(),14000);
        const item=inventory.offers.find(x=>x.id===id);
        try{
          const reply=await takeOffer(character,id,req.signal);
          data.character={...character,...reply.character};
          draw();inform((item?.price?'Куплено · ':'Получено · ')+(item?.name||'Предмет'));
        }catch(e){
          if(e.status===409||e.name==='AbortError')inform('Закройте окно и обновите список предложений.',()=>refresh(true));
          throw e;
        }finally{clearTimeout(timer);saving=false;}
      }});
  }

  function refreshService(){
    const unit=page.querySelector('.crew-service');
    if(unit)unit.replaceWith(window.PPKCrew.service(data.character));
  }
  function sheet(character) {
    const p=character.profile;
    document.body.dataset.species=p.race||'';
    const spread=el('section','sheet');
    const bar=el('div','leaf');
    const medical=el('div','medical'),monitor=el('div','monitor'),info=el('div','person');
    const pack=el('div','cargo'),holder=el('div');
    const clip=el('div','leaf-window'),track=el('div','leaf-track'),tabs=el('div','leaf-tabs');
    const left=button('Состояние',()=>flip(0),'switch-leaf'),right=button('Инвентарь',()=>flip(1),'switch-leaf');
    left.setAttribute('aria-controls','medical');right.setAttribute('aria-controls','cargo');
    medical.id='medical';pack.id='cargo';
    tabs.append(left,right);
    const range=el('input','leaf-range'),handle=el('div','slide-hint');
    Object.assign(range,{type:'range',min:0,max:100,step:1,value:0,title:'Потяните между вкладками'});
    range.setAttribute('aria-label','Перелистнуть между состоянием и инвентарём');
    range.addEventListener('input',()=>{
      if(!inv)mountInventory();
      spread.classList.add('swiping');
      position(Number(range.value)/100);
    });
    range.addEventListener('change',()=>{spread.classList.remove('swiping');flip(Number(range.value)>=50?1:0);});
    range.addEventListener('pointercancel',()=>{spread.classList.remove('swiping');flip(activePanel);});
    range.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();flip(['ArrowRight','ArrowUp','End'].includes(e.key)?1:0);
    });
    handle.append(range);bar.append(tabs,handle);
    medical.append(monitor,info);pack.append(holder);
    track.append(medical,pack);clip.append(track);
    spread.append(bar,clip);page.append(spread);
    function position(fraction){
      spread.style.setProperty('--shift',-fraction*100+'%');
      tabs.style.setProperty('--cursor',fraction*100+'%');
      range.value=Math.round(fraction*100);range.setAttribute('aria-valuetext',fraction>=.5?'Инвентарь':'Состояние');
    }
    flip=index=>{
      if(!spread.isConnected)return;
      activePanel=index;updateDisplay();
      const back=index===1;
      if((back?medical:pack).contains(document.activeElement))(back?right:left).focus({preventScroll:true});
      medical.inert=back;pack.inert=!back;
      left.setAttribute('aria-pressed',String(!back));right.setAttribute('aria-pressed',String(back));
      position(index);
      if(back&&!inv)mountInventory();
    };
    window.PPKSwipe.bind(spread,{read:()=>activePanel,select:flip,enabled:()=>!saving,
      preview:fraction=>{if(!inv)mountInventory();position(fraction);}});
    bioScreen=window.PPKBody.mount(monitor,character.injuries,{race:p.race,editable:false,precise:sample||!!character.neuro});
    info.append(el('div','folio','Личное дело'+(character.accountId?' / '+String(character.accountId).padStart(4,'0'):'')),
      el('h1','',p.callSign||p.name));
    const details=el('dl','dossier');
    for(const [key,value,unit] of [['ФИО',p.name],['Раса',p.race],['Возраст',p.age],
      ['Рост',p.height,'см'],['Вес',p.weight,'кг'],['Специальность',p.role]]) {
      const row=el('div');
      row.append(el('dt','',key),el('dd','',value==null||value===''?'—':String(value)+(unit?' '+unit:'')));
      details.append(row);
    }
    if(!sample)info.append(window.PPKCrew.service(character));
    monitor.querySelector('.bio5-panel').prepend(window.PPKCrew.needs(character.needs));
    info.append(el('div','diagnostic',sample||character.neuro?'НейроЧД · Точная диагностика':'Самочувствие · По ощущениям'));
    if(!sample&&window.PPKRegistration){
      const dossier=button('Открыть анкету',()=>window.PPKRegistration.dossier(page,enrollmentApi(),data.character),'en-btn');
      dossier.setAttribute('aria-haspopup','dialog');info.append(dossier);
    }
    info.append(details);
    if(p.bio){
      const bio=el('p','field-note bio',p.bio);
      if(p.bio.length>420){
        const story=el('details','en-part en-sheet-story');
        story.append(el('summary','','Биография'),bio);info.append(story);
      }else info.append(bio);
    }
    if(sample) info.append(el('p','muted-text','Пример для знакомства с EVO-5. Вещи и баланс сбросятся при выходе к узлам.'));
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
            await commit(signal=>takeOffer(character,offerId,signal));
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
        character=data.character={...character,...response.character};
        refreshService();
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
      mountInventory();
      inform(sample?'Раскладка сохранена в образце.':'Раскладка сохранена.');
    }
    flip(activePanel);
  }
  $('hub').addEventListener('click',()=>go('home'));
  for(const node of document.querySelectorAll('[data-go]')){
    if(node!==archiveNode||node.tagName!=='A'){
      node.addEventListener('click',()=>go(node.dataset.go,0,node));
      continue;
    }
    node.addEventListener('click',e=>{
      if(paused||window.evoProjecting){e.preventDefault();return;}
      if(!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)archiveFallback();
    });
    node.addEventListener('keydown',e=>{
      if(e.code!=='Space'||e.defaultPrevented)return;
      e.preventDefault();
      if(!e.repeat)node.click();
    });
  }
  const modal=()=>document.querySelector('dialog[open]');
  function leanBack(){
    if(!paused&&room&&!modal()){
      if(document.activeElement?.type==='password')document.activeElement.value='';
      session.leave();
    }
  }
  window.addEventListener('message',e=>{
    if(section!=='garage'||paused||e.origin!==location.origin||!e.source||
        e.source!==page.querySelector('iframe.motorpool')?.contentWindow)return;
    if(e.data==='ppk:garage:back')back();
  });
  $('training').addEventListener('click',leanBack);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||modal()||paused)return;
    if(e.key==='Escape'){if(!orders?.toList())back();return;}
    if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    if(e.key==='ArrowDown'&&e.target.closest('.job-detail,.job-list,.crew,.person,.bio5-panel'))return;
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
  window.addEventListener('beforeunload',event=>{if(dirty||registration?.unsaved()){event.preventDefault();event.returnValue='';}});
  let initial=true;
  function animateView(home){
    // Docked navigation has its own lens-space renderer. Never run two
    // animated graphs, but keep the actual document and its anchors live.
    const projected=home&&window.evoProjecting;
    window.PPKGraph.play(home&&!paused&&!projected,reduced);
    if(projected&&!paused)window.PPKGraph.resize();
    window.PPKMatrix.state(home,paused||projected,reduced);
  }
  // Same-origin visual bridge. Layout and drawing stay inside this
  // document. No DOM copies, personal fields or screenshots leave it.
  window.PPKEvoFlight=(opening,trainingOn)=>{
    const root=document.documentElement;
    const home=section==='home';
    if(home){
      root.classList.add('landing');
      window.evoProjecting=false;
      document.body.classList.remove('projected');
      $('training').hidden=!trainingOn;
      window.PPKMatrix.state(true,false,reduced);
    }
    const graph=home?window.PPKGraph.beginFlight(opening):null;
    return {
      home,
      move(pins,box,spread,weight,sky,rails){
        root.style.setProperty('--bridge-sky',sky);
        root.style.setProperty('--bridge-ui',rails);
        root.style.setProperty('--bridge-hubs',weight);
        // Release the lens lettering before the full-size captions appear.
        root.style.setProperty('--bridge-label',Math.max(0,2*weight-1));
        graph?.move(pins,box,spread,weight);
      },
      finish(full){
        graph?.finish();
        if(home){
          root.classList.remove('landing');
          for(const k of ['sky','ui','hubs','label'])root.style.removeProperty('--bridge-'+k);
          window.evoProjecting=!full;
          document.body.classList.toggle('projected',!full);
          $('training').hidden=!(full&&trainingOn);
          if(!full)window.PPKMatrix.state(true,true,reduced);
        }
      }
    };
  };
  window.PPKEvoFlight.home=()=>section==='home';
  function profile(p) {
    window.evoProjecting=!!room&&window.frameElement?.id==='room-evo-idle';
    document.body.classList.toggle('projected',!!window.evoProjecting);
    if(room&&!connected)operator=p.guest?'':p.name;
    reduced=!p.effects;
    training=!!(p.training&&room);
    $('training').hidden=!training;
    document.body.classList.toggle('reduced-effects',reduced);
    document.body.classList.toggle('quiet',reduced);
    const resume=paused;paused=false;
    resumeView();
    if(window.evoProjecting)orders?.clearCode();
    if(window.evoProjecting)page.querySelectorAll('input[type=password]').forEach(n=>n.value='');
    animateView(section==='home');
    profileReady=true;
    setStatus();updateDisplay();
    if(!window.evoProjecting&&(initial||resume)&&room&&!reduced&&section==='home')window.PPKMatrix.connect?.();
    initial=false;
    if(resume){refresh();registration?.poll();}
    if(section==='garage'){if(window.evoProjecting)garageWindow()?.suspend();else syncGarage();}
  }
  window.addEventListener('message',e=>{
    if(e.source!==window.parent||e.origin!==location.origin)return;
    if(e.data?.type==='ppk:evo:scan'){
      if(!room||paused||!profileReady||window.frameElement?.id!=='room-terminal-screen'||modal())return;
      if(section!=='tasks')go('tasks',0,document.querySelector('[data-go=tasks]'));
      if(section==='tasks'){
        scanPending=true;
        if(!controller)focusScan();
      }
      return;
    }
    if(e.data?.type==='ppk:evo:audio'){
      const v=Number(e.data.volume);
      if(v>=0&&v<=1)document.querySelectorAll('audio,video').forEach(node=>node.volume=v);
      return;
    }
    if(e.data?.type!=='ppk:evo:sleep')return;
    document.querySelectorAll('audio,video').forEach(node=>node.pause());
    orders?.clearCode();scanPending=false;
    garageWindow()?.suspend();
    paused=true;$('training').hidden=true;window.PPKGraph.play(false,true);window.PPKMatrix.state(false,true,true);
    page.querySelectorAll('input[type=password]').forEach(n=>n.value='');
    if(!saving){++rev;controller?.abort();controller=null;}
  });
  window.PPKEvoCanUnload=()=>!saving&&!formPending&&!dirty&&!modal()&&(section==='home'||(section==='garage'&&!garageWindow()?.dirty()));
  session.ready.then(profile);
  window.addEventListener('ppk:terminal-profile',event=>profile(event.detail));
  window.addEventListener('online',()=>refresh(true));
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){resumeView();refresh();}
    if(section==='garage')syncGarage();
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true);});
  setInterval(()=>{if(!window.evoProjecting&&!paused&&!document.hidden)refresh();},20000);
  if(parent===window&&location.hash==='#garage')section='garage';
  draw();refresh(true);
  document.fonts.ready.then(()=>{
    if(section==='home')window.PPKGraph.resize();
    laidOut=true;updateDisplay();
  });
})();

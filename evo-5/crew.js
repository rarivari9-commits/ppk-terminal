// The list keeps its small payload. Public cards are read one at a time.
// Body telemetry is mounted only in the signed-in operator's medical display.
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  function el(tag,css,text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!=null)node.textContent=text;
    return node;
  }
  const glyphs={
    search:'M16 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14 14l7 7',
    archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    star:'m12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1z',
    active:'M11 3a9 9 0 1 0 10 10M12 7v5l3 2M16 3l2 1m2 2 1 2',
    done:'M3 12l6 6L21 5M3 19h2m9 0h7',
    failed:'M5 5l14 14M5 19 19 5',
    satiety:'M3 3v6l3 3v9m3-18v6l-3 3m0-9v5m14 13V3q-5 3-5 11h5',
    thirst:'M12 2Q5 11 5 15a7 7 0 1 0 14 0q0-4-7-13M9 15q0 3 3 3',
    bladder:'M7 3v5c-5 2-4 9 2 10l1 3m7-18v5c5 2 4 9-2 10l-1 3M8 13q2-2 4 0t4 0',
    fatigue:'M3 6h16v12H3zM22 10v4M7 10v4m4-4v4',
    sleepiness:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    driver:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 11l7 1m4 0 7-1m-9 3v7',
    pilot:'M2 14l8-5V5l2-3 2 3v4l8 5-8-1v5l2 3-4-1-4 1 2-3v-5z',
    radio:'M9 5a5 5 0 0 0 0 8m6-8a5 5 0 0 1 0 8M6 2a9 9 0 0 0 0 14M18 2a9 9 0 0 1 0 14M8 22l4-13 4 13M10 18h4',
    cook:'M5 11a4 4 0 1 1 2-7q5-5 10 0a4 4 0 1 1 2 7v10H5zM5 17h14',
    medical:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    captain:'M3 11l9-6 9 6m-18 5 9-6 9 6m-18 5 9-6 9 6',
    'Маршрут':'M12 2l8 19-8-4-8 4z',
    'Мастерская':'M21 8a6 6 0 0 1-7 7l-6 6-5-5 6-6a6 6 0 0 1 7-7l-4 4 5 5z',
    'Охрана':'M4 5l8-3 8 3v5q0 7-8 12-8-5-8-12zM12 6v11',
    'Жизнеобеспечение':'M2 12h5l3-8 4 16 3-8h5',
    'Снабжение':'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10m-5-17 9 5',
    other:'M2 17 9 6l4 6 3-4 6 9M6 20h12'
  };
  function icon(key){
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','crew-icon');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',glyphs[key]);
    svg.append(path);
    return svg;
  }
  const stages=[['active','В работе'],['done','Выполнено'],['failed','Провалено']];
  function statistics(stats){
    const group=el('dl','crew-counts');
    for(const [key,label] of stages){
      const n=stats?.[key];
      const unit=el('div','crew-'+key);
      if(!n)unit.classList.add('crew-muted');
      const name=el('dt','',label);
      name.prepend(icon(key));
      unit.append(name,el('dd','',Number.isSafeInteger(n)?n:'—'));
      group.append(unit);
    }
    return group;
  }
  function service(member){
    const unit=el('section','crew-service');
    unit.setAttribute('aria-label','Задания конвоира');
    unit.append(window.PPKOrders.reputation(member.reputation),statistics(member.stats));
    return unit;
  }
  function needs(values={}){
    const panel=el('section','crew-needs');
    const head=el('h2','','Нужды');
    panel.append(head);
    let known=0;
    for(const {key,title,convert,describe} of window.PPKNeeds){
      const n=convert(values?.[key]);
      const {text,alert}=describe(n);
      const row=el('div','crew-need');
      row.dataset.need=key;
      const gauge=el('div','crew-gauge');
      gauge.setAttribute('aria-hidden','true');
      const value=el('b','',n===null?'—':n+'%');
      const label=el('span','crew-need-name',title);
      if(n!==null){
        known++;
        if(alert)row.dataset.alert=alert;
        label.append(el('small','',text));
        gauge.style.setProperty('--reading',n+'%');
      }else{
        row.classList.add('crew-muted');
        value.setAttribute('aria-label',text);
      }
      row.append(icon(key),label,value,gauge);
      panel.append(row);
    }
    head.append(el('small','',known?'Чем выше, тем лучше':'Нет данных'));
    return panel;
  }

  const roles=new Map((window.PPKQualificationData?.skills||[]).map(({name,id,category})=>
    [name,['medic','surgeon','vet'].includes(id)?'medical':Object.hasOwn(glyphs,id)?id:category]));
  function row(member,open){
    const entry=el('li','crew-line');
    const role=member.role||'Конвоир',kind=roles.get(role);
    const badge=el('span','crew-mark');
    badge.append(icon(kind||'other'));
    const id=el('div','crew-id');
    const name=member.callSign||member.name||'Конвоир';
    const trigger=el('button','crew-open',name);
    trigger.type='button';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-label','Карточка конвоира · '+name);
    trigger.onclick=open;
    id.append(trigger,el('span','',member.race));
    const rep=el('div','crew-grade'),{average,count}=member.reputation||{};
    if(Number.isFinite(average)&&count>0){
      const score=el('strong','',average.toFixed(1).replace('.',',')+' / 5');
      score.prepend(icon('star'));
      rep.append(score,el('span','','Оценок · '+count));
    }else rep.append(el('span','','Нет оценок'));
    rep.prepend(el('small','','Репутация'));
    entry.append(badge,id,el('div','crew-role',role),statistics(member.stats),rep);
    return entry;
  }
  const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
  function mount(page,state,{archive,retry,offline,readCard}){
    const root=el('section','crew'),head=el('div','crew-head'),total=el('span','crew-total');
    total.setAttribute('role','status');
    const file=el('button','crew-archive','Архив сезонов');
    file.type='button';file.prepend(icon('archive'));file.onclick=archive;
    head.append(el('h1','','Другие конвоиры'),total,file);
    const filters=el('div','crew-filters');
    const find=el('label','crew-find'),query=el('input');
    query.type='search';query.value=state.query;
    query.placeholder='Позывной, имя или роль';
    query.setAttribute('aria-label','Поиск по позывному, имени или специальности');
    find.append(icon('search'),query);
    const role=el('select'),work=el('select');
    role.setAttribute('aria-label','Специальность');
    work.setAttribute('aria-label','Задания в работе');
    work.append(new Option('Все конвоиры',''),new Option('В работе','active'),new Option('Без активных','free'));
    work.value=state.work;
    filters.append(find,role,work);
    const list=el('ul','crew-list');
    list.setAttribute('aria-label','Состав конвоя');
    const reset=el('button','crew-archive','Сбросить фильтры');
    reset.type='button';
    const reload=el('button','crew-archive','Обновить');
    reload.type='button';reload.onclick=retry;
    const empty=el('div','crew-empty'),note=el('p');
    empty.append(note,reset,reload);
    root.append(head,filters,list,empty);page.append(root);
    let members=[],connected=null,card=null;
    function inspect(subset,index){
      if(card)return;
      card=window.PPKCrewCard.open(root,subset,index,readCard,stale=>{
        card=null;
        if(stale&&root.isConnected)retry();
      });
    }
    function show(){
      const term=norm(state.query);
      const subset=members.filter(m=>{
        if(state.role&&(m.role||'Конвоир')!==state.role)return false;
        if(state.work==='free'&&m.stats?.active!==0)return false;
        if(state.work==='active'&&!(m.stats?.active>0))return false;
        return !term||norm([m.callSign||m.name,m.role||'Конвоир'].join(' ')).includes(term);
      });
      total.textContent=(subset.length===members.length?'':subset.length+' / ')+members.length;
      total.hidden=!members.length;
      list.replaceChildren(...subset.map((m,i)=>row(m,()=>inspect(subset,i))));
      list.hidden=!subset.length;empty.hidden=!list.hidden;
      reset.hidden=!members.length;
      reload.hidden=connected!==false||offline;
      note.textContent=members.length?'Совпадений нет':offline?'Сеть недоступна':connected===null?'Запрос реестра…':
        !connected?'Нет связи с реестром':'В реестре пока нет принятых конвоиров.';
    }
    function changed(){
      Object.assign(state,{query:query.value,role:role.value,work:work.value});
      show();page.scrollTop=0;
    }
    query.oninput=role.onchange=work.onchange=changed;
    query.onkeydown=event=>{
      if(event.key==='Escape'&&query.value){
        event.preventDefault();query.value='';changed();
      }
    };
    reset.onclick=()=>{query.value=role.value=work.value='';changed();query.focus();};
    function update(roster,online){
      connected=online;
      const top=page.scrollTop;
      members=roster.slice().sort((a,b)=>(a.callSign||a.name||'').localeCompare(b.callSign||b.name||'','ru'));
      const choices=[...new Set(members.map(m=>m.role||'Конвоир'))].sort((a,b)=>a.localeCompare(b,'ru'));
      role.replaceChildren(new Option('Все роли',''),...choices.map(r=>new Option(r,r)));
      if(members.length&&!choices.includes(state.role))state.role='';
      role.value=state.role;
      filters.hidden=!members.length;
      show();page.scrollTop=top;
    }
    return {update,destroy(){card?.close();}};
  }
  window.PPKCrew=Object.freeze({mount,service,needs});
})();

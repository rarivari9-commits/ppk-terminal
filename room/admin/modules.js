// Register a section before admin.js. An editor receives the same authenticated
// request, confirmation and refresh functions as the built-in sections.
(() => {
  'use strict';
  const sections=new Map();
  window.PPKAdminModules=Object.freeze({
    register(key,title,create) {
      if (!/^[a-z][a-z0-9-]*$/.test(key)||document.getElementById('open-'+key)||sections.has(key)) throw new Error('Повтор раздела');
      sections.set(key,{title,create});
    },
    mount(ctx) {
      const result=new Map();
      for(const [key,{title,create}] of sections) {
        const tab=ctx.action(title,()=>ctx.navigate(key));
        tab.id='open-'+key;
        tab.setAttribute('aria-pressed','false');
        document.querySelector('#workspace .switcher').append(tab);
        const root=ctx.el('section',undefined,'card module');
        root.id=key+'-tab';root.hidden=true;
        root.setAttribute('aria-label',title);
        document.getElementById('workspace').append(root);
        result.set(key,create({...ctx,root}));
      }
      return result;
    }
  });

  function select(choices){
    const field=document.createElement('select');
    for (const [value,name] of Object.entries(choices)) field.add(new Option(name,value));
    return field;
  }
  const stages={new:'Новое',active:'В работе',done:'Завершено'};
  window.PPKAdminModules.register('tasks','Задания',ctx=>{
    const {root,el,field,action,request,state,remove,open,form,close}=ctx;
    let version=0,rows=[];
    const head=el('div',undefined,'player-head'),filters=el('div',undefined,'filters');
    const list=el('div'),query=el('input'),stage=select({'':'Все этапы',...stages});
    const add=action('Выдать задание',()=>edit(),'primary small');
    head.append(el('h2','Задания'),add);
    query.type='search';query.placeholder='Задание, имя или логин';
    filters.append(field('Поиск',query),field('Этап',stage),action('Обновить',load,'small'));
    root.append(head,el('p','Конвоир увидит свои задания после принятия анкеты. Этап меняет мастер.','muted'),filters,list);
    function edit(row) {
      const person=el('select');
      for(const user of state.users) person.add(new Option(user.login+(user.display_name?' · '+user.display_name:''),user.id));
      if(row){person.value=row.uid;person.disabled=true;}
      else if(state.selected)person.value=state.selected;
      const title=el('input'),details=el('textarea'),step=select(stages);
      Object.assign(title,{maxLength:150,required:true,value:row?.title||''});
      Object.assign(details,{rows:6,maxLength:8000,required:true,value:row?.body||''});
      step.value=row?.stage||'new';
      open(row?'Изменить задание':'Новое задание','Задание будет видно только выбранному конвоиру.');
      form([field('Игрок',person),field('Название',title),field('Описание',details),field('Этап',step)],
        row?'Сохранить':'Выдать',async()=>{
          await request('/api/admin/tasks',{uid:Number(person.value),id:row?.id,version:row?.version||0,
            title:title.value.trim(),body:details.value.trim(),stage:step.value});
          query.value=stage.value='';close();
        });
    }
    function render() {
      list.replaceChildren();
      const names=new Map(state.users.map(x=>[x.id,x]));
      const find=query.value.toLocaleLowerCase('ru').trim();
      for (const row of rows) {
        const user=names.get(row.uid);
        if (!user || (stage.value && stage.value!==row.stage) ||
          ![row.title,row.body,user.login,user.display_name].join(' ').toLocaleLowerCase('ru').includes(find)) continue;
        const line=el('article',undefined,'row task-row'),copy=el('div'),buttons=el('div',undefined,'row-actions');
        const text=el('details');text.append(el('summary',row.title),el('p',row.body,'muted'));
        copy.append(el('small',user.login,'hint'),text);
        buttons.append(el('span',stages[row.stage],'badge'+(row.stage==='done'?' off':'')),
          action('Изменить',()=>edit(row),'small'),action('Удалить',()=>remove('task',row,row.title,'Задание исчезнет у игрока.'),'small danger'));
        line.append(copy,buttons);list.append(line);
      }
      if(!list.children.length)list.append(el('p',!state.users.length?'Сначала выдайте аккаунт в разделе «Игроки».':rows.length?'По этому фильтру заданий нет.':'Заданий пока нет.','empty'));
    }
    query.oninput=stage.onchange=render;
    async function load() {
      const seq=++version;
      add.disabled=!state.users.length;
      list.replaceChildren(el('p','Загрузка заданий…','empty'));
      try {const data=await request('/api/admin/tasks');if(seq===version){rows=data.tasks;render();}}
      catch(e){if(seq===version)list.replaceChildren(el('p',e.message,'error'));}
    }
    return {open:load,reset(){++version;rows=[];query.value=stage.value='';list.replaceChildren();}};
  });

  const kinds={account:'Аккаунты',item:'Находки',code:'Коды',archive:'Терминал',
    enrollment:'Анкеты',character:'Листы EVO-5',document:'Прошлые сезоны',task:'Задания',session:'Входы'};
  const names={enable:'Вход разрешён',disable:'Вход отключён',password:'Пароль заменён',login:'Вход в систему',
    issue:'Выдача кода',revoke:'Отзыв кода',redeem:'Активация кода',move:'Перемещение вещей',take:'Получение предмета',
    submit:'Анкета отправлена',revision:'Возврат на доработку',config:'Настройки анкет',
    accept:'Анкета принята',unaccept:'Принятие отозвано',gear:'Инвентарь и торговля',health:'Изменение состояния',
    publish:'Публикация',hide:'Скрытие',draft:'Черновик сохранён',create:'Создание',delete:'Удаление',replace:'Новый лист',
    restore:'Восстановление',edit:'Изменение',undo:'Откат',redo:'Возврат действия',stage:'Смена этапа'};
  const fields={active:'доступ',display_name:'позывной',title:'название',color:'цвет',description:'описание',
    neuro:'НейроЧД',commission:'оценка комиссии',comment:'комментарий',accepted:'статус анкеты',profile:'анкета',injuries:'состояние',inventory:'инвентарь',body:'текст',
    hidden:'публикация',season:'сезон',stage:'этап',command:'команда',draft:'черновик',published:'текст в эфире'};
  const time=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  window.PPKAdminModules.register('history','Журнал',ctx=>{
    const {root,el,action,field,request,open,form,close,invalidate}=ctx;
    let bin=false,rev=0,delay,rows=[];
    const head=el('div',undefined,'player-head'),filters=el('div',undefined,'filters'),modes=el('div',undefined,'ev-tabs');
    const all=action('Все действия',()=>mode(false),'small'),deleted=action('Корзина',()=>mode(true),'small');
    modes.append(all,deleted);
    head.append(el('h2','Журнал действий'),modes);
    const query=el('input'),kind=select({'':'Все разделы',...kinds});
    query.type='search';query.placeholder='Игрок, объект или автор';query.maxLength=128;
    const hint=el('p',undefined,'muted');
    const list=el('div',undefined,'history-rows'),status=el('div',undefined,'journal-status');
    status.setAttribute('role','status');
    const more=action('Показать ещё',()=>load(true),'small history-more');
    filters.append(field('Поиск',query),field('Раздел',kind),action('Обновить',()=>load(),'small'));
    root.append(head,hint,filters,list,status,more);
    function mode(value,fetch=true) {
      bin=value;kind.value=query.value='';if(fetch)load();
    }
    function undo(row) {
      const again=row.event==='undo';
      const verb=bin?'Восстановить':again?'Вернуть действие':'Откатить';
      const creates=['create','issue'].includes(row.event);
      const note=bin?'Запись вернётся в прежнем состоянии.':again?'Будет возвращено отменённое изменение.':
        creates?'Запись попадёт в корзину.':'Вернётся состояние до этого действия.';
      open(verb+'?',row.label+' · '+names[row.event]+' · '+time.format(new Date(row.at_time))+'. '+note+
        (row.kind==='character'?' Весь лист, включая снаряжение и баланс, меняется вместе.':''));
      form([],verb,async()=>{
        await request('/api/admin/undo',{id:row.id,tip:row.tip});
        invalidate(row.kind);close();
        ctx.success(bin?'Запись восстановлена.':again?'Действие возвращено.':'Изменение отменено.');
      },!bin&&creates);
    }
    function entry(row) {
      const item=el('article',undefined,'log-entry');
      const meta=el('div',undefined,'log-time');
      const stamp=el('time',time.format(new Date(row.at_time)));
      stamp.dateTime=row.at_time;
      meta.append(stamp,el('span',row.actor));
      const body=el('div',undefined,'log-detail');
      const cap=el('div',undefined,'log-caption');
      cap.append(el('small',kinds[row.kind]||row.kind,'kicker'),
        el('span',names[row.event]||row.event,row.event==='delete'?'danger':''));
      body.append(cap,el('strong',row.label));
      const changes=(row.changed||[]).map(x=>fields[x]).filter(Boolean);
      const extra=(row.undo_of?'Действие № '+row.undo_of:
        row.event!=='create'&&changes.length?'Изменено — '+changes.join(', '):'');
      body.append(el('small','№ '+row.id+(extra?' · '+extra:''),'muted'));
      item.append(meta,body);
      if(row.available) {
        const cmd=bin||row.event==='delete'?'Восстановить':row.event==='undo'?'Вернуть действие':'Откатить';
        item.append(action(cmd,()=>undo(row),'small log-undo'));
      } else item.append(el('span',row.kind==='enrollment'||['password','login'].includes(row.event)?'Только запись':
        row.undo_of?'Записано':'В истории','log-static'));
      return item;
    }
    async function load(append=false) {
      clearTimeout(delay);
      const seq=++rev;
      all.setAttribute('aria-pressed',String(!bin));deleted.setAttribute('aria-pressed',String(bin));
      hint.textContent=bin?'Здесь можно восстановить удалённые записи вместе с их данными.':
        'Откатывайте изменения одной записи по порядку, начиная с последнего. Входы, смена пароля и события анкет сохраняются только для просмотра.';
      const params=new URLSearchParams({kind:kind.value,q:query.value.trim(),bin:bin?'1':'0'});
      if(append&&rows.length)params.set('before',rows.at(-1).id);
      else {rows=[];list.replaceChildren();}
      status.textContent='Загрузка…';more.hidden=true;
      try {
        const result=await request('/api/admin/history?'+params);
        if(seq!==rev)return;
        rows.push(...result.events);
        list.append(...result.events.map(entry));
        status.textContent=rows.length?'':query.value||kind.value?'Ничего не найдено.':bin?'Корзина пуста.':'Событий пока нет.';
        more.hidden=!result.more;
      } catch(error) {
        if(seq===rev){status.textContent=error.message;more.hidden=!append;}
      }
    }
    query.oninput=()=>{clearTimeout(delay);++rev;delay=setTimeout(()=>load(),240);};
    kind.onchange=()=>load();
    return {open:()=>load(),mode,reset(){++rev;clearTimeout(delay);bin=false;rows=[];query.value=kind.value='';list.replaceChildren();status.textContent='';}};
  });
})();

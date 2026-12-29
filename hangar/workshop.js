// Private EVO-5 workshop. A preview never changes a vehicle or spends currency.
(() => {
  'use strict';
  const pages={garage:'Гараж',parts:'Детали',orders:'Заявки',project:'Проект'};
  const states={pending:'На рассмотрении',approved:'Одобрено',rejected:'Отклонено',cancelled:'Отменено'};
  const actions={repair:'Ремонт',install:'Установка',remove:'Снятие',project:'Проект'};
  const paths={
    wrench:'M21 7a6 6 0 0 1-7 8l-6 6a3 3 0 0 1-5-5l6-6a6 6 0 0 1 8-7l-4 4 4 4Z',
    pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    close:'M6 6l12 12M18 6 6 18',arrow:'m9 5 7 7-7 7',back:'M21 12H3m8-8-8 8 8 8',
    box:'m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M8 4l9 5',
    truck:'M3 16H2V7h11v9H8m5 0h3m-3-7h5l4 4v3h-1M3 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m13 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'
  };
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  function el(tag,css,text){
    const n=document.createElement(tag);
    if(css)n.className='ws-'+css;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,css,fn){
    const b=el('button',css,text);b.type='button';
    b.addEventListener('click',fn);return b;
  }
  function row(title,text,css='row'){
    const n=el('div',css);n.append(el('span','muted',title),el('b','',text));return n;
  }
  function field(text,input){
    const label=el('label','field');label.append(el('span','',text),input);return label;
  }
  function picker(options,value,onChange){
    const input=el('select');
    for(const [id,title] of options)input.append(new Option(title,id));
    input.value=value;
    input.onchange=()=>onChange(input.value);
    return input;
  }
  function entry(name,value,max,multi,fn,required=false){
    const input=el(multi?'textarea':'input');
    input.maxLength=max;input.value=value;input.name=name;
    input.required=required;input.autocomplete='off';
    input.oninput=()=>{
      input.setCustomValidity(required&&input.value&&!input.value.trim()?'Заполните поле.':'');
      fn(input.value);
    };
    return input;
  }
  function details(label,text){
    const d=el('details','note');
    d.append(el('summary','',label),el('p','copy',text));return d;
  }
  function stamp(iso){
    if(!iso||!Number.isFinite(Date.parse(iso)))return '';
    return new Date(iso).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
  }
  function mount({host,send,preview,close,togglePreview,inspectDamage,inspectCargo}){
    const fleet=window.PPKFleet;
    let owner=null,garage=fleet.empty(),page='garage',vehicleId='',partId='',cancelId='',project=null;
    let busy=false,epoch=0,displayed=false,filter='';
    const repairs=new Map(),notes=new Map(),tabs=new Map(),dock=el('div','ui'),top=el('div','top');
    const menu=el('div','tabs'),area=el('div','area'),notice=el('div','notice'),content=el('div','content');
    const loc=el('div','location'),exit=button('','exit',()=>{displayed=false;close();});
    const inspect=button('Осмотр','preview',()=>togglePreview?.());inspect.hidden=true;
    exit.setAttribute('aria-label','Закрыть мастерскую');exit.append(icon('close'));
    top.append(icon('wrench'),el('h2','','Мастерская'),inspect,exit);
    notice.setAttribute('role','status');notice.hidden=true;
    area.tabIndex=-1;area.append(notice,content);
    menu.setAttribute('role','group');menu.setAttribute('aria-label','Разделы мастерской');
    for(const [id,title] of Object.entries(pages)){
      const b=button(title,'tab',()=>go(id));
      b.dataset.workshopTab=id;menu.append(b);tabs.set(id,b);
    }
    dock.append(top,loc,menu,area);host.replaceChildren(dock);
    const vehicle=()=>garage.vehicles.find(v=>v.id===vehicleId);
    const installed=()=>garage.parts.filter(p=>p.vehicle===vehicleId&&p.vehicle);
    const here=s=>fleet.same(garage.location,s);
    const blocked=()=>!garage.enabled?'Мастер закрыл доступ к изменениям.':
      !garage.location?'Мастер ещё не указал ваше местоположение.':'';
    const money=id=>owner.inventory?.wallet?.find(c=>c.id===id);
    const amount=(n,id)=>n.toLocaleString('ru-RU')+' · '+(money(id)?.name||id);
    const cost=p=>p.price?amount(p.price,p.currency):'Бесплатно';
    const noteKey=p=>vehicleId+'/'+p.id;
    function message(text='',error=false){
      notice.hidden=!text;notice.textContent=text;
      notice.classList.toggle('ws-error',error);
      if(text)area.scrollTop=0;
    }
    function go(next,part='',cancel=''){
      if(busy)return;
      page=next;partId=part;cancelId=cancel;
      message();render();area.scrollTop=0;
      if(!dock.contains(document.activeElement))area.focus({preventScroll:true});
    }
    function backButton(fn){
      const b=button('','pill',fn);b.append(icon('back'),el('span','',pages[page]));
      return b;
    }
    const rendered=model=>['mt07','scout','apc','crane','rally'].includes(model);
    function visual(v,part=null){
      inspect.hidden=!togglePreview||!rendered(v?.model);
      if(!v||!rendered(v.model)){preview(null);return;}
      const spec=fleet.appearance(garage,v,part);
      spec.subject=v;
      spec.canArrange=!!v.id&&!blocked()&&here(v.location)&&!owner.inventory?.locked&&!part;
      spec.revision=owner.version;
      spec.freight=fleet.cargoStats(v);spec.hold=page==='cargo';spec.vehicle=v.id;
      preview(spec,(part?'Примерка · ':'')+(v.name||''));
    }
    function location(name){
      const n=el('div',here(name)?'here':'muted');n.append(icon('pin'),el('span','',name));return n;
    }
    function vehiclePicker(v){
      if(!v)return;
      const pick=picker(garage.vehicles.map(u=>[u.id,u.name+' · '+u.location]),v.id,id=>{
        vehicleId=id;go(page);
      });
      content.append(field('Транспорт',pick));
      content.append(row(fleet.models[v.model],v.location));
      if(!here(v.location))content.append(el('p','warn','Машина в другом месте. Работы возможны только рядом с ней.'));
      if(!rendered(v.model))content.append(el('p','muted','У этой машины пока нет 3D-модели. На экране показана выставочная машина.'));
    }
    function partButton(p){
      const b=button('','item',()=>go(page,p.id)),body=el('span','lines');
      const pending=garage.orders.some(o=>o.status==='pending'&&o.part===p.id);
      body.append(el('small','muted',fleet.slots[p.slot]),el('strong','',p.name));
      if(pending)body.append(el('small','amber','Заявка на рассмотрении'));
      else if(!p.vehicle)body.append(el('small','',cost(p)));
      b.append(icon('box'),body,icon('arrow'));
      return b;
    }
    function technical(v){
      const state=v.condition||{},card=el('details','tech');
      const info=el('summary','tech-summary');
      info.append(el('strong','','Техкарта'),el('span','muted',state.fuel!=null?'Топливо · '+fleet.reading('fuel',state.fuel):'Узлы и ремонт'));
      const marks=fleet.damageList(v);
      if(marks.length){
        info.lastChild.textContent='Отметки осмотра · '+marks.length;
        info.lastChild.className='ws-amber';
      }
      card.append(info);
      if(marks.length){
        const flags=el('div','defects');
        flags.append(el('strong','','При осмотре'));
        for(const key of marks){
          const name=fleet.damageName(v.model,key);
          if(!rendered(v.model)||!inspectDamage||!inspectDamage())flags.append(el('span','copy',name));
          else{
            const link=button(name,'defect',()=>inspectDamage(key));
            link.setAttribute('aria-label','Осмотреть · '+name);
            link.append(icon('arrow'));flags.append(link);
          }
        }
        card.append(flags);
      }
      for(const [k,title] of Object.entries(fleet.readings)){
        if(fleet.cargo(k))continue;
        const line=row(title,fleet.reading(k,state[k]),'reading');
        if(state[k]!=null){
          const bar=el('span','level');
          bar.style.setProperty('--reading',state[k]+'%');bar.setAttribute('aria-hidden','true');
          line.append(bar);
        }
        card.append(line);
      }
      const payload=el('div','payload');
      const stats=fleet.cargoStats(v),kg=fleet.kg;
      payload.append(row('Груз из инвентаря',kg(stats.grams)));
      if(stats.base!=null)payload.append(row('Прочая нагрузка',kg(stats.base*1000)));
      payload.append(row('Общая нагрузка',kg(stats.total)),row('Грузоподъёмность',kg(stats.capacity)));
      if(stats.capacity!=null){
        const diff=stats.capacity-stats.total;
        payload.append(el('b',diff<0?'warn':'muted',(diff<0?'Перегруз · ':'Запас по весу · ')+kg(Math.abs(diff))));
      }
      card.append(payload);
      const log=garage.history.filter(h=>h.vehicle===v.id);
      if(log.length){
        const d=el('details','note');
        d.append(el('summary','','Журнал обслуживания · '+log.length));
        for(const h of log){
          const line=el('div','log');
          line.append(el('small','muted',stamp(h.at)),el('p','copy',h.text));d.append(line);
        }
        card.append(d);
      }
      if(!blocked()&&here(v.location)){
        const jobs=garage.orders.filter(o=>o.action==='repair'&&o.status==='pending'&&o.vehicle===v.id);
        const choices=Object.entries(fleet.systems).filter(([id])=>!jobs.some(o=>o.unit===id));
        if(jobs.length)card.append(el('p','amber','Ремонт запрошен · '+jobs.map(o=>o.name).join(', ')));
        if(choices.length){
          const form=el('form','form'),memo=repairs.get(v.id)||{note:''};
          card.open=!!memo.note;
          if(!choices.some(([u])=>memo.unit===u))memo.unit=choices[0][0];
          const pick=picker(choices,memo.unit,u=>{memo.unit=u;});
          const note=entry('repairNote',memo.note,500,true,text=>{
            memo.note=text;
            if(text.trim())repairs.set(v.id,memo);else repairs.delete(v.id);
          },true);
          note.placeholder='Что произошло и как отыграли ремонт';
          const submit=el('button','primary','Запросить ремонт');submit.type='submit';
          form.append(field('Узел для ремонта',pick),field('Что требует ремонта',note),
            el('small','muted','Результат запишет мастер после отыгрыша. При подаче заявки талоны не списываются.'),submit);
          form.onsubmit=e=>{
            e.preventDefault();
            run({action:'repair',vehicle:v.id,unit:pick.value,note:note.value.trim()},()=>repairs.delete(v.id));
          };
          card.append(form);
        }
      }else if(!blocked())card.append(el('p','muted','Запросить ремонт можно на месте стоянки.'));
      return card;
    }
    function garagePage(v){
      visual(v);
      if(!v){
        content.append(el('h3','','В гараже пока нет машин'),el('p','muted','Выберите транспорт из каталога или опишите собственный проект. Машина появится здесь после одобрения мастером.'));
        content.append(button('Перейти к проектам','primary',()=>go('project')));
        return;
      }
      vehiclePicker(v);
      if(v.note)content.append(details('Описание машины',v.note));
      if(rendered(v.model)){
        const link=button('','hold-link',()=>go('cargo'));
        link.append(icon('box'),el('span','','Грузовой отсек'),el('strong','',fleet.kg(fleet.cargoStats(v).grams)),icon('arrow'));
        content.append(link);
      }
      content.append(technical(v));
      const parts=installed();
      content.append(el('h3','','Установлено · '+parts.length));
      for(const p of parts)content.append(partButton(p));
      if(!parts.length)content.append(el('p','muted','Дополнительных модулей пока нет.'));
      const count=garage.parts.filter(p=>!p.vehicle&&here(p.location)).length;
      content.append(button('Детали на месте · '+count,'secondary',()=>{filter='';go('parts');}));
    }
    function markBox(index,scroll=false){
      for(const el of content.querySelectorAll('[data-lot]')){
        const match=+el.dataset.lot===index;
        el.toggleAttribute('data-current',match);
        if(match&&scroll)requestAnimationFrame(()=>el.scrollIntoView({block:'nearest'}));
      }
    }
    function cargoPage(v){
      visual(v);
      const inv=owner.inventory||{},lots=v.cargo||[],items=inv.items||[],kg=fleet.kg;
      const stats=fleet.cargoStats(v),locked=blocked()||!here(v.location)||inv.locked;
      const back=button('','pill',()=>go('garage'));
      back.append(icon('back'),el('span','','К машине'));
      content.append(back);
      vehiclePicker(v);
      function gauge(label,value,limit,format){
        const group=el('div','gauge');
        group.append(row(label,format(value)+(limit==null?'':' / '+format(limit))));
        if(limit>0){
          const bar=el('progress');bar.setAttribute('aria-label',label);
          bar.max=limit;bar.value=value;group.append(bar);
        }
        content.append(group);
      }
      gauge('Общая нагрузка',stats.total,stats.capacity,kg);
      if(stats.capacity==null)content.append(el('small','muted','Мастер пока не указал грузоподъёмность.'));
      if(stats.base)content.append(row('Из неё прочий груз',kg(stats.base*1000)));
      gauge('Объём с упаковкой',stats.occupied,stats.volume,x=>x.toLocaleString('ru-RU')+' л');
      if(stats.error)content.append(el('p','warn',stats.error));
      if(inv.locked)content.append(el('p','warn','Инвентарь заблокирован.'));
      // Keep the item and its internal contents together. The server resolves
      // the records again by ID and validates the whole move before saving.
      function controls(load,lot,to){
        const i=lot.item,split=inv.split?.includes(i.id)&&i.qty>1;
        const line=el('div','transfer'),count=el('input'),feedback=el('small','muted');
        Object.assign(count,{type:'number',min:1,max:i.qty,value:i.qty,step:1,inputMode:'numeric'});
        if(split)line.append(field('Количество',count));
        const move=button(load?'Погрузить':'Выгрузить',load?'primary':'secondary',()=>{
          if(!move.disabled)run({action:load?'load':'unload',item:i.id,vehicle:v.id,qty:+count.value});
        });
        line.append(move);
        function check(){
          const qty=+count.value;
          let problem='',info='';
          if(!Number.isSafeInteger(qty)||qty<1||qty>i.qty)problem='Укажите количество от 1 до '+i.qty+'.';
          else{
            const next={item:{...i,qty},inside:lot.inside};
            info=kg(fleet.lotMass(next));
            if(load){
              const forecast=fleet.cargoStats({...v,cargo:[...lots,next]});
              problem=forecast.error;
              info+=' · После погрузки '+kg(forecast.total);
            }
          }
          move.disabled=!!problem||!!locked;
          feedback.textContent=problem||info;feedback.className=problem?'ws-warn':'ws-muted';
        }
        count.oninput=check;check();
        to.append(line);
        if(load||split)to.append(feedback);
      }
      if(!locked){
        const available=items.filter(fleet.canLoad);
        const load=el('section','group');
        load.append(el('h3','','Из инвентаря'));
        if(!available.length)load.append(el('p','muted','Нет вещей для погрузки. Экипировку сначала нужно снять.'));
        else{
          const target=el('div','form');
          function choose(id){
            const item=available.find(i=>i.id===id);
            const inside=items.filter(i=>i.slot==='in-'+id);
            target.replaceChildren();
            if(inside.length)target.append(el('small','muted','Вместе с содержимым · '+inside.map(i=>i.name+' × '+i.qty).join(', ')));
            controls(true,{item,inside},target);
          }
          const pick=picker(available.map(i=>[i.id,i.name+' × '+i.qty]),available[0].id,choose);
          pick.setAttribute('aria-label','Предмет из инвентаря');choose(pick.value);
          load.append(pick,target);
        }
        content.append(load);
      }
      const onboard=el('section','group');
      onboard.append(el('h3','','В отсеке · '+kg(stats.grams)));
      if(!lots.length)onboard.append(el('p','muted','Отсек пуст.'));
      lots.forEach((lot,index)=>{
        const {item,inside}=lot,pack=el('article','package');
        pack.dataset.lot=index;
        const name=button('','pill',()=>{
          markBox(index);
          if(!inspectCargo?.(index))message('Осмотр груза доступен в режиме 3D.');
        });
        name.append(icon('box'),el('span','',item.name+' × '+item.qty));
        name.title='Показать в отсеке';
        pack.append(name,row(fleet.packing[fleet.wrapping(item)],kg(fleet.lotMass(lot))));
        if(inside.length){
          const d=el('details');d.append(el('summary','','Содержимое · '+inside.length));
          for(const i of inside)d.append(row(i.name+' × '+i.qty,kg(i.qty*i.grams)));
          pack.append(d);
        }
        if(!locked)controls(false,lot,pack);
        onboard.append(pack);
      });
      content.append(onboard,el('small','muted','Размер упаковки зависит от объёма вещи и её формы в инвентаре. Для укладки нужна свободная площадка.'));
    }
    function partList(v){
      visual(v);vehiclePicker(v);
      const slots=[['','Все узлы'],...Object.entries(fleet.slots)];
      const pick=picker(slots,filter,key=>{filter=key;go('parts');});
      content.append(field('Детали по узлам',pick));
      const current=filter&&installed().find(p=>p.slot===filter);
      if(current)content.append(el('h3','','Установлено'),partButton(current));
      const loose=garage.parts.filter(p=>!p.vehicle&&(!filter||p.slot===filter));
      if(!v)content.append(el('p','warn','Для установки нужен транспорт в гараже.'));
      if(!loose.length){
        content.append(el('h3','',filter?'Нет свободных деталей для этого узла':'Свободных деталей нет'));
        if(filter)content.append(button('Показать все детали','secondary',()=>{filter='';go('parts');}));
        else content.append(el('p','muted','Здесь появятся детали, которые мастер выдаст вам по ходу игры.'));
        return;
      }
      const places=[];
      for(const p of loose)if(!places.some(loc=>fleet.same(loc,p.location)))places.push(p.location);
      places.sort((a,b)=>Number(here(b))-Number(here(a))||a.localeCompare(b,'ru'));
      for(const name of places){
        const group=el('section','group'),title=el('h3');
        title.append(location(name));
        if(!here(name))title.append(el('small','muted','В другом месте'));
        group.append(title);
        for(const p of loose.filter(p=>fleet.same(p.location,name)))group.append(partButton(p));
        content.append(group);
      }
    }
    function review(v,p){
      const remove=!!p.vehicle,old=installed().find(t=>t.slot===p.slot);
      const reason=blocked()||(!v?'В гараже пока нет машины.':fleet.reason(garage,v,p));
      const balance=money(p.currency),price=remove?0:p.price;
      const shortfall=price>0&&(!balance||balance.amount<price);
      const allow=!reason&&!shortfall;
      const canPreview=rendered(v?.model)&&!reason&&(p.visual||old?.visual);
      visual(v,canPreview?p:null);
      content.append(backButton(()=>go(page)),el('h3','item-name',p.name),location(p.location),row('Узел',fleet.slots[p.slot]));
      if(p.note)content.append(el('p','copy',p.note));
      if(v)content.append(row(remove?'Снять с машины':'Установить на',v.name));
      if(reason&&!blocked())content.append(el('p','warn',reason));
      if(!reason){
        if(!remove&&old)content.append(el('p','warn','Снятая деталь «'+old.name+'» останется здесь после замены.'));
        if(remove)content.append(el('p','muted','Деталь останется на месте снятия.'));
        if(!canPreview)content.append(el('p','muted','Внешний вид этой детали в 3D не показан.'));
        else if(p.visual&&!remove)content.append(row('Примерка',fleet.visuals[p.slot]?.[p.visual]));
      }
      if(canPreview){
        let after=true;
        const compare=button('Показать как сейчас','compare',()=>{
          after=!after;
          visual(v,after?p:null);
          compare.textContent=after?'Показать как сейчас':'Показать после '+(remove?'снятия':'установки');
        });
        content.append(compare);
      }
      if(!remove)content.append(row('К оплате',cost(p)));
      if(price){
        content.append(row('В кошельке',balance?amount(balance.amount,balance.id):'Нет нужной валюты'));
        if(shortfall&&balance)content.append(el('p','warn','Не хватает '+amount(price-balance.amount,p.currency)+'.'));
        else if(allow)content.append(row('Останется',amount(balance.amount-price,p.currency)));
      }
      if(!allow)return;
      const key=noteKey(p);
      const note=entry('workNote',notes.get(key)||'',500,true,text=>{
        if(text.trim())notes.set(key,text);else notes.delete(key);
      });
      note.placeholder='Например, где договорились о работах';
      const form=el('form','form');
      form.append(field('Комментарий мастеру',note),el('p','muted',price?
        'Оплата спишется один раз, когда мастер подтвердит работы в игре.':'Мастер подтвердит выполнение работ в игре.'));
      const submit=el('button','primary',remove?'Заявка на снятие':old?'Заявка на замену':'Заявка на установку');
      submit.type='submit';form.append(submit);
      form.onsubmit=e=>{
        e.preventDefault();
        run({action:remove?'remove':'install',vehicle:v.id,part:p.id,note:note.value.trim()},()=>notes.delete(key));
      };
      content.append(form);
    }
    function projects(){
      project??={model:'mt07',name:'',note:''};
      const {model}=project;
      const custom=model==='custom';
      visual({model,id:''});
      const pick=picker(Object.entries(fleet.models),model,key=>{
        project.model=key;go('project');
      });
      content.append(el('h3','','Новый транспорт'),field('Модель из каталога или свой проект',pick));
      if(!rendered(model))content.append(el('p','muted','Для этого проекта доступно текстовое описание.'));
      content.append(el('p','muted','Условия получения согласуйте с мастером в игре. За подачу заявки талоны не списываются.'));
      if(blocked())return;
      const name=entry('projectName',project.name,80,false,s=>project.name=s,true);
      name.placeholder=custom?'Название машины':'Название или позывной';
      const note=entry('projectNote',project.note,2500,true,s=>project.note=s,true);
      note.placeholder=custom?'Происхождение, конструкция, назначение, оснащение и ссылки на изображения':'Как вы получаете машину и чем она укомплектована';
      const form=el('form','form');
      form.append(field('Название',name),field(custom?'Описание проекта':'Описание и условия получения',note));
      const submit=el('button','primary','Подать заявку');submit.type='submit';form.append(submit);
      form.onsubmit=e=>{
        e.preventDefault();
        run({action:'project',model,name:name.value.trim(),note:note.value.trim()},()=>project=null);
      };
      content.append(form);
    }
    function ticket(o){
      const n=el('article','ticket'),v=garage.vehicles.find(t=>t.id===o.vehicle);
      n.dataset.ticket=o.id;
      const p=garage.parts.find(t=>t.id===o.part);
      const top=row(actions[o.action],states[o.status],'ticket-top');
      top.dataset.stage=o.status;
      n.append(top,el('strong','',o.name||p?.name||fleet.models[o.model]),el('small','muted',stamp(o.created)));
      if(v&&o.action!=='project')n.append(row('Машина',v.name));
      else if(o.action==='project')n.append(row('Модель',fleet.models[o.model]));
      if(o.location)n.append(row('Место',o.location));
      if(o.action==='repair'&&o.after!=null)n.append(row('Состояние',fleet.reading(o.unit,o.before)+' → '+fleet.reading(o.unit,o.after)));
      if(o.cleared?.length)n.append(row('Устранено',o.cleared.map(k=>fleet.damageName(o.model,k)).join(' · ')));
      if(o.price)n.append(row(o.status==='approved'?'Списано':'Стоимость',cost(o)));
      if(o.note)n.append(details('Мой комментарий',o.note));
      if(o.comment)n.append(el('p','reply',(o.status==='cancelled'?'':'Мастер · ')+o.comment));
      if(o.status==='pending'){
        if(cancelId===o.id){
          const pair=el('div','pair');
          pair.append(button('Оставить','secondary',()=>go('orders')),
            button('Отозвать','danger',()=>run({action:'cancel',id:o.id})));
          n.append(el('p','warn','Отозвать эту заявку?'),pair);
        }else n.append(button('Отозвать заявку','link',()=>{
          const previous=garage.orders.find(t=>t.id===cancelId);
          cancelId=o.id;
          if(previous){
            const old=[...content.querySelectorAll('[data-ticket]')].find(t=>t.dataset.ticket===previous.id);
            old?.replaceWith(ticket(previous));
          }
          const next=ticket(o);n.replaceWith(next);next.querySelector('button').focus();
        }));
      }
      return n;
    }
    function orders(){
      visual(vehicle());
      const history=el('details','history');
      history.append(el('summary','','Журнал гаража · '+garage.history.length));
      for(const e of garage.history){
        const n=el('div','log');
        n.append(el('small','muted',stamp(e.at)),el('p','copy',e.text));history.append(n);
      }
      if(garage.history.length)content.append(history);
      const list=garage.orders.slice().sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending'));
      if(!list.length)content.append(el('p','muted','Заявок пока нет.'));
      for(const o of list)content.append(ticket(o));
    }
    async function run(payload,clear){
      if(busy)return;
      const token=epoch;
      busy=true;dock.setAttribute('aria-busy','true');content.inert=true;
      const placing=payload.action==='position'||payload.action==='repack';
      const moving=placing||payload.action==='load'||payload.action==='unload';
      if(!placing)message(moving?'Переносим груз…':'Передача заявки…');
      try{
        const next=await send(payload);
        if(token!==epoch)return;
        if(!next||next.accountId!==owner.accountId||!next.garage)throw Error('Не удалось получить обновлённый гараж.');
        if(next.version>=owner.version){owner=next;garage=next.garage;}
        clear?.();page=moving?'cargo':'orders';partId=cancelId='';
        render();
        if(placing){message();return true;}
        if(moving){message(payload.action==='load'?'Груз в машине.':'Груз в инвентаре.');return;}
        message(payload.action==='cancel'?'Заявка отозвана.':'Заявка отправлена мастеру.');
      }catch(err){
        if(placing)throw err;
        if(token===epoch)message(err.message||'Нет ответа от мастерской.',true);
      }finally{
        if(token===epoch){
          busy=false;content.inert=false;dock.removeAttribute('aria-busy');
        }
      }
    }
    function render(){
      content.replaceChildren();loc.replaceChildren();
      menu.hidden=loc.hidden=!owner;
      if(!owner){
        inspect.hidden=true;preview(null);
        content.append(el('h3','','Гараж конвоира'),el('p','muted','Личный транспорт и проекты доступны после входа и принятия анкеты.'));
        return;
      }
      loc.append(icon('pin'),el('span','',garage.location||'Место не указано'));
      const pending=garage.orders.filter(o=>o.status==='pending').length;
      for(const [key,b] of tabs){
        b.setAttribute('aria-pressed',String(key===(page==='cargo'?'garage':page)));
        b.textContent=pages[key];
        if(key==='orders'&&pending){
          b.append(el('small','count',pending));b.setAttribute('aria-label','Заявки на рассмотрении, '+pending);
        }else b.removeAttribute('aria-label');
      }
      if(blocked())content.append(el('p','warn',blocked()));
      if(!vehicle())vehicleId=garage.vehicles[0]?.id||'';
      const v=vehicle(),part=garage.parts.find(p=>p.id===partId);
      if(page==='cargo'&&!rendered(v?.model))page='garage';
      if(part&&(!part.vehicle&&page==='parts'||part.vehicle===v?.id))review(v,part);
      else{
        partId='';
        if(page==='garage')garagePage(v);
        else if(page==='cargo')cargoPage(v);
        else if(page==='parts')partList(v);
        else if(page==='project')projects();
        else orders();
      }
    }
    function update(character,resume=false){
      const next=character||null;
      const switched=owner?.accountId!==next?.accountId;
      if(!switched&&next&&next.version<owner.version)return;
      if(switched){
        epoch++;busy=false;content.inert=false;dock.removeAttribute('aria-busy');
        page='garage';vehicleId=partId=cancelId=filter='';project=null;notes.clear();repairs.clear();message();
      }
      const changed=switched||owner?.version!==next?.version;
      owner=next;
      garage=owner?.garage||fleet.empty();
      if(!changed&&displayed&&!resume)return;
      displayed=true;
      if(changed){
        if(!garage.orders.some(o=>o.id===cancelId&&o.status==='pending'))cancelId='';
        for(const key of notes.keys()){
          const [id,part]=key.split('/');
          if(!garage.vehicles.some(v=>v.id===id)||!garage.parts.some(p=>p.id===part))notes.delete(key);
        }
      }
      const pos=area.scrollTop,reading=content.querySelector('.ws-tech[open]');
      render();
      if(reading&&content.querySelector('.ws-tech'))content.querySelector('.ws-tech').open=true;
      if(changed&&!switched&&!busy&&owner&&partId)message('Данные гаража обновлены. Проверьте условия заявки.');
      else area.scrollTop=switched?0:pos;
    }
    function escape(){
      if(busy)return true;
      if(page==='cargo'){go('garage');return true;}
      if(partId||cancelId){go(page);return true;}
      displayed=false;return false;
    }
    function dirty(){return busy||!!notes.size||!!repairs.size||!!(project?.name.trim()||project?.note.trim());}
    function slot(key){
      if(busy||!rendered(vehicle()?.model)||!Object.hasOwn(fleet.slots,key))return false;
      filter=key;go('parts');return true;
    }
    function cargo(index){
      if(busy||!rendered(vehicle()?.model))return false;
      if(page!=='cargo')go('cargo');
      if(index!=null)markBox(index,true);
      return true;
    }
    async function position(data){
      if(busy||page!=='cargo'||!vehicle())throw Error('Проверьте выбранную машину.');
      if(!await run({...data,vehicle:vehicleId}))throw Error('Данные гаража изменились.');
    }
    return {update,escape,dirty,slot,cargo,position};
  }
  window.PPKWorkshop=Object.freeze({mount});
})();

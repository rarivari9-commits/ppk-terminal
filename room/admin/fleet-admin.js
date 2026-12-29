// The sheet and the garage share a revision. The editor sends one operation
// at a time and keeps unfinished, unrelated forms local until they are applied.
(() => {
  'use strict';
  function el(tag,css='',text){
    const n=document.createElement(tag);
    if(css)n.className=css;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,handler,css='small'){
    const n=el('button',css,text);
    n.type=handler?'button':'submit';
    if(handler)n.onclick=handler;
    return n;
  }
  function label(name,control,wide=false){
    const n=el('label','ev-field'+(wide?' fm-wide':''),name);
    n.append(control);
    return n;
  }
  function input(name,maxLength=80,placeholder=''){
    return Object.assign(el('input'),{type:'text',name,maxLength,placeholder,autocomplete:'off',required:true});
  }
  function select(name,options,value){
    const n=el('select');
    n.name=name;
    for(const [id,title] of Object.entries(options))n.add(new Option(title,id));
    if(value!=null&&Object.hasOwn(options,value))n.value=value;
    return n;
  }
  const help=text=>el('p','muted fm-help',text);
  const note=(maxLength,rows=2)=>Object.assign(el('textarea'),{name:'note',maxLength,rows});
  const previewLink=text=>Object.assign(el('a','fm-preview',text),{
    target:'_blank',rel:'noopener noreferrer',title:'Открыть ангар в новой вкладке'
  });
  const time=iso=>{
    const stamp=new Date(iso);
    return Number.isNaN(stamp.valueOf())?'':stamp.toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
  };
  function details(key,title){
    const host=el('details','fm-details');
    host.dataset.panel=key;
    host.append(el('summary','',title));
    return host;
  }
  function mount(host,record,commit,onChange){
    const F=window.PPKFleet;
    let g,balances,waiting,forms=new Map();
    const drafts=new Map();
    const available=place=>F.same(place,g.location);
    const money=(price,id)=>price?price.toLocaleString('ru-RU')+' · '+(balances.get(id)?.name||id):'Без оплаты';
    const findCar=id=>g.vehicles.find(v=>v.id===id);
    const findPart=id=>g.parts.find(p=>p.id===id);
    const keyOf=a=>a.action==='move'?'move-'+a.kind+'-'+a.id:['review','condition'].includes(a.action)?a.action+'-'+a.id:a.action;
    const open=key=>host.querySelector('[data-panel="'+key+'"]');
    function placeField(value){
      const n=input('location',80,'Выбрать или вписать');
      n.setAttribute('list','fm-places');n.value=value;
      return n;
    }
    function wire(form,key,handler,afterRestore){
      form.dataset.operation=key;
      forms.set(key,form);
      const values=()=>{
        const data=Object.fromEntries(new FormData(form));
        // An unchecked, previously saved mark is also a draft change.
        for(const n of form.elements)if(n.name&&n.type==='checkbox')data[n.name]=n.checked;
        return data;
      };
      const initial=JSON.stringify(values());
      function track(){
        const data=values();
        if(key.startsWith('condition-')){
          const previous=JSON.parse(initial);
          for(const k of Object.keys(data))if(previous[k]===data[k])delete data[k];
          if(Object.keys(data).length)drafts.set(key,data);else drafts.delete(key);
        }else if(JSON.stringify(data)===initial)drafts.delete(key);else drafts.set(key,data);
        onChange();
      }
      form.addEventListener('input',track);
      form.addEventListener('change',track);
      const draft=drafts.get(key);
      if(draft){
        // The visual selector depends on the slot. Rebuild it before restoring
        // the selected part. Input values never become text markup.
        if(draft.slot&&form.elements.namedItem('slot'))form.elements.namedItem('slot').value=draft.slot;
        afterRestore?.();
        for(const n of form.elements){
          if(!n.name||!Object.hasOwn(draft,n.name))continue;
          if(n.type==='checkbox')n.checked=draft[n.name];
          else n.value=draft[n.name];
        }
      }
      form.onsubmit=e=>{
        e.preventDefault();
        for(const n of form.elements){
          if(n.required&&!n.value.trim()&&!n.disabled){
            n.setCustomValidity('Заполните поле.');
            n.reportValidity();n.setCustomValidity('');return;
          }
        }
        handler(values(),e.submitter);
      };
    }
    function ifCancels(count,reason=''){
      if(!count)return true;
      return confirm([reason,'Открытые заявки будут отменены ('+count+'). Неотправленные комментарии к ним исчезнут. Продолжить?'].filter(Boolean).join('\n'));
    }
    function access(){
      const shell=el('section','fm-access'),row=el('form','fm-access-fields');
      const toggle=el('label','ev-toggle');
      const enabled=Object.assign(el('input'),{type:'checkbox',name:'enabled',checked:g.enabled});
      toggle.append(enabled,el('span','','Разрешить кастомизацию'));
      const location=placeField(g.location);
      location.required=false;
      const save=button('Применить',null,'primary small');
      const tip=help();
      const last=el('div','fm-access-last');
      last.append(toggle,save);
      row.append(label('Где сейчас конвоир',location),last);
      wire(row,'access',()=>{
        const next=F.place(location.value);
        if((!enabled.checked||!F.same(next,g.location))&&!ifCancels(waiting.length))return;
        commit({action:'access',enabled:enabled.checked,location:next},'Доступ и место конвоира сохранены.');
      });
      function update(){
        const place=F.place(location.value);
        save.disabled=enabled.checked===g.enabled&&place===g.location;
        tip.textContent=!save.disabled?'Примените изменения. Машины и детали останутся на своих местах.':
          !g.enabled?'Игрок может осматривать гараж. Заявки отключены. Администратор по-прежнему может выдавать транспорт и детали.':
          !g.location?'Для заявок укажите место конвоира. Можно вписать собственное название.':
          'Для установки конвоир, машина и деталь должны находиться в одном месте. Подтвердите заявку после отыгрыша.';
      }
      row.addEventListener('input',update);row.addEventListener('change',update);update();
      shell.append(row,tip);
      return shell;
    }
    function grants(){
      const shell=el('div','fm-grants'),choices=el('div','fm-choices');
      const panels={};
      const links={};
      for(const [key,title] of [['vehicle','Выдать транспорт'],['issue','Выдать деталь']]){
        const toggle=button(title,()=>choose(panels[key].hidden?key:''),'small');
        choices.append(toggle);links[key]=toggle;
        const panel=panels[key]=el('form','fm-grid fm-grant');
        panel.id='fm-'+key;toggle.setAttribute('aria-controls',panel.id);
        const name=input('name',80,key==='vehicle'?'Название машины':'Название детали');
        const loc=placeField(g.location);
        const action=button('Подтвердить выдачу',null,'primary small');
        const footer=el('div','fm-actions fm-wide');
        const reset=button('Сбросить',()=>{
          drafts.delete(key);sync();onChange();
        });
        footer.append(action,reset);
        if(key==='vehicle'){
          const model=select('model',F.models,'mt07');
          const inspect=previewLink('Осмотреть в ангаре');
          function modelLink(){
            inspect.hidden=!F.rendered(model.value);
            if(inspect.hidden)inspect.removeAttribute('href');
            else inspect.href='../../hangar/?v=h8#'+model.value;
          }
          const setName=()=>{name.value=model.value==='custom'?'':F.models[model.value];};
          setName();
          let previous=name.value;
          model.onchange=()=>{
            modelLink();
            if(!name.value||name.value===previous)setName();
            previous=F.models[model.value];
          };
          footer.append(inspect);
          panel.append(label('Модель',model),label('Название',name),label('Где стоит машина',loc,true),
            label('Описание и особенности',note(2500,3),true),footer);
          wire(panel,key,data=>{
            commit({action:'vehicle',...data},'Транспорт выдан. Место стоянки — '+F.place(loc.value)+'.');
          });
          previous=F.models[model.value];
          modelLink();
        }else{
          const slot=select('slot',F.slots,'roof');
          const visual=el('select');visual.name='visual';
          const option=label('Вид на модели',visual);
          const price=Object.assign(el('input'),{type:'number',inputMode:'numeric',min:0,max:1e9,step:1,required:true,name:'price',value:'0'});
          const currency=select('currency',Object.fromEntries([...balances].map(([id,c])=>[id,c.name])),'transport');
          const hint=help();
          hint.classList.add('fm-wide');
          const sample=previewLink('Открыть образец в 3D');
          const cost=help('Сумма включает работу. Деньги спишутся при подтверждении установки. Введите 0 для бесплатной детали.');
          cost.classList.add('fm-wide');
          const styles=()=>F.visuals[slot.value];
          function options(){
            const variants=styles();
            option.hidden=!variants;
            visual.replaceChildren();
            for(const [id,title] of Object.entries(variants||{}))visual.add(new Option(title,id));
            visual.add(new Option('Только описание, без 3D',''));
          }
          function explain(){
            const here=F.place(loc.value);
            hint.textContent=!here||!g.location?'Деталь останется в месте выдачи до отдельного переноса.':
              available(here)?'Деталь окажется там же, где конвоир.':'Конвоир — '+g.location+'. Деталь — '+here+'. Установка недоступна, пока конвоир, машина и деталь в разных местах.';
            hint.classList.toggle('fm-away',!!(here&&g.location&&!available(here)));
            if(visual.value){
              const mt=Object.hasOwn(F.kits,visual.value);
              const exact=F.exclusive[visual.value];
              const model=exact||g.vehicles.find(v=>F.rendered(v.model)&&F.fits(v.model,slot.value,visual.value))?.model||'crane';
              const param=slot.value==='paint'?'paint':'part';
              sample.href='../../hangar/?v=h8'+(mt?'':'&'+param+'='+visual.value)+'#'+(mt?visual.value:model);
              hint.append(exact?' Только для модели «'+F.models[exact]+'». ':visual.value==='terrain'?' Для колёсных машин. ':visual.value==='chains'?' Цепи для колёс или грунтозацепы для МТ-07. ':' ',sample);
            }
          }
          function presetName(){
            const title=styles()?.[visual.value];
            return title?(slot.value==='paint'?'Окраска · ':'')+title:'';
          }
          function suggest(){
            const preset=presetName();
            if(!name.value||name.value===name.dataset.preset)name.value=preset;
            name.dataset.preset=preset;
          }
          slot.onchange=()=>{options();suggest();};
          visual.onchange=suggest;
          panel.addEventListener('input',explain);panel.addEventListener('change',explain);
          options();suggest();
          panel.append(label('Узел',slot),option,label('Название',name),label('Место выдачи',loc),hint,
            label('Стоимость',price),label('Валюта',currency),cost,label('Особенности детали',note(500),true),footer);
          wire(panel,key,data=>{
            commit({action:'issue',...data,price:price.valueAsNumber},'Деталь выдана. Место хранения — '+F.place(loc.value)+'.');
          },options);
          name.dataset.preset=presetName();
          explain();
        }
      }
      function choose(id){
        shell.dataset.grant=id;
        for(const [key,panel] of Object.entries(panels)){
          panel.hidden=key!==id;links[key].setAttribute('aria-expanded',String(!panel.hidden));
        }
      }
      choose(host.querySelector('.fm-grants')?.dataset.grant||'');
      shell.append(choices,...Object.values(panels));
      return shell;
    }
    function partName(p){
      const visual=F.visuals[p.slot]?.[p.visual];
      return [F.slots[p.slot],p.name,visual&&visual!==p.name&&!p.name.endsWith(' · '+visual)?visual:''].filter(Boolean).join(' · ');
    }
    // Both the inspection and repair forms preview only the catalogue
    // configuration. The URL must never contain a plate, account or note.
    function marks(car,unit){
      const current=F.damageList(car),keys=Object.keys(F.damage);
      const wrap=el('div','fm-wide fm-marks'+(unit?' fm-repaired':''));
      const checks=new Map();
      function group(title,ids){
        if(!ids.length)return;
        const field=el('fieldset'),cells=el('div','fm-mark-grid');
        field.append(el('legend','',title),cells);
        for(const id of ids){
          const label=el('label','fm-mark');
          const check=Object.assign(el('input'),{type:'checkbox',name:id,checked:!unit&&current.includes(id)});
          checks.set(id,check);
          label.append(check,el('span','',F.damageName(car.model,id)));
          cells.append(label);
        }
        wrap.append(field);
      }
      if(unit){
        group('Снять отметки после ремонта',current.filter(k=>F.damageUnit[k]===unit));
        if(!checks.size)return null;
        wrap.append(help('Остальные отметки сохранятся.'));
      }else{
        group('Повреждения',keys.filter(k=>F.damageUnit[k]));
        group('Состояние поверхности',keys.filter(k=>!F.damageUnit[k]));
        wrap.append(help('Отметки и проценты состояния меняются независимо.'));
      }
      const changed=()=>Object.fromEntries([...checks].filter(([k,n])=>n.checked!==current.includes(k)).map(([k,n])=>[k,n.checked]));
      const cleared=()=>current.filter(k=>checks.get(k)?.checked);
      let refresh=()=>{};
      if(F.rendered(car.model)){
        const inspect=previewLink(unit?'Осмотреть после ремонта':'Осмотреть с отметками');
        const spec=F.appearance(g,car);
        refresh=()=>{
          const query=new URLSearchParams({v:'h8'});
          if(car.model==='mt07')query.set('kit',spec.kit);
          if(spec.paint)query.set('paint',spec.paint);
          for(const value of Object.values(spec.parts))query.append('part',value);
          for(const id of keys){
            const checked=checks.get(id)?.checked;
            if(unit?current.includes(id)&&!checked:checked)query.append('damage',id);
          }
          inspect.href='../../hangar/?'+query+'#'+car.model;
        };
        wrap.addEventListener('change',refresh);
        wrap.append(inspect);
      }
      return {wrap,changed,cleared,refresh};
    }
    function review(order){
      const box=el('article','fm-review'),form=el('form','fm-response');
      const car=findCar(order.vehicle),part=findPart(order.part);
      const project=order.action==='project',install=order.action==='install';
      const repair=order.action==='repair';
      const action=repair?'Ремонт':project?'Проект':install?'Установка':'Снятие';
      const title=project?order.name:part?.name||order.name;
      const subject=project?F.models[order.model]:[car?.name,F.slots[order.slot]].filter(Boolean).join(' · ');
      const head=el('div','fm-head');
      head.append(el('strong','',action+' · '+title),el('small','',time(order.created)));
      box.append(head,help([subject,order.location].filter(Boolean).join(' · ')));
      if(order.note)box.append(el('p','fm-note',order.note));
      if(part?.note)box.append(help('Деталь · '+part.note));
      const prev=install&&g.parts.find(p=>p.vehicle===order.vehicle&&p.slot===order.slot);
      if(prev)box.append(help('После замены «'+prev.name+'» останется на складе в месте установки.'));
      const due=order.price||0,amount=balances.get(order.currency)?.amount||0;
      const caption=repair?'Запишите результат после отыгрыша ремонта. Автоматического списания нет.':project?'После одобрения конвоир получит транспорт в месте заявки.':
        due?'К списанию '+money(due,order.currency)+'. На счёте '+amount.toLocaleString('ru-RU')+'.':'Без оплаты';
      const blocked=!record.accepted||!record.active?'Подтвердить заявку можно только для активного аккаунта с принятым листом.':
        due>amount?'Недостаточно средств.':'';
      box.append(el('p',blocked?'fm-away':'fm-cost',caption+(blocked?' '+blocked:'')));
      const comment=Object.assign(note(500),{name:'comment',placeholder:'Для отказа укажите причину'});
      const actions=el('div','fm-actions');
      let after,fixes;
      if(repair){
        const prev=car?.condition?.[order.unit];
        after=readingInput('after');
        form.append(help('Сейчас · '+F.reading(order.unit,prev)),label('Состояние после ремонта, %',after));
        if(car)fixes=marks(car,order.unit);
        if(fixes)form.append(fixes.wrap);
      }
      const ok=button(repair?'Завершить ремонт':project?'Одобрить проект':install?'Подтвердить установку':'Подтвердить снятие',null,'primary small');
      ok.disabled=!!blocked;
      const no=button('Отклонить',null,'small danger');
      if(repair)no.formNoValidate=true;
      actions.append(ok,no);
      form.append(label('Ответ игроку',comment),actions);
      wire(form,'review-'+order.id,(_,submitter)=>{
        const approve=submitter===ok;
        const response=comment.value.trim();
        if(!submitter||(approve&&blocked))return;
        if(!approve&&!response){
          comment.setCustomValidity('Укажите причину отказа.');
          comment.reportValidity();comment.setCustomValidity('');return;
        }
        if(approve&&due&&!confirm('Подтвердить установку «'+title+'» и списать '+money(due,order.currency)+' со счёта конвоира?'))return;
        const payload={action:'review',id:order.id,approve,comment:response};
        if(repair&&approve){
          if(!after.value){after.setCustomValidity('Укажите состояние после ремонта.');after.reportValidity();after.setCustomValidity('');return;}
          payload.after=after.valueAsNumber;
          const cleared=fixes?.cleared();
          if(cleared?.length)payload.cleared=cleared;
        }
        commit(payload,approve?'Заявка подтверждена.':'Заявка отклонена.');
      });
      fixes?.refresh();
      box.append(form);return box;
    }
    function readingInput(k,initial){
      return Object.assign(el('input'),{type:'number',inputMode:'numeric',name:k,min:0,max:F.cargo(k)?1000000000:100,
        step:1,placeholder:'Нет данных',value:initial??''});
    }
    function cargoPanel(entry,{load,capacity}){
      // The inventory is read-only here. Reuse its mass while editing the
      // readings, so each keystroke neither repacks nor changes the cargo.
      const lots=entry.cargo||[],grams=lots.length?F.cargoStats(entry).grams:0;
      const bay=F.rendered(entry.model)||lots.length>0;
      const box=el('section','fm-wide fm-cargo');
      const fields=el('div','fm-grid');
      fields.append(label(bay?'Прочая нагрузка, кг':'Груз, кг',load),label('Грузоподъёмность, кг',capacity));
      box.append(fields);
      if(bay){
        box.append(help('Груз из инвентаря учитывается автоматически. Впишите только дополнительную массу.'));
        if(!lots.length)box.append(el('span','fm-help','Грузовой отсек пуст.'));
        else{
          const manifest=details('cargo-'+entry.id,'Груз из инвентаря · '+F.kg(grams));
          const list=el('ul','fm-manifest');
          function line(lot){
            const {item,inside}=lot,row=el('li'),head=el('div','fm-cargo-row');
            head.append(el('span','',item.name+' × '+item.qty.toLocaleString('ru-RU')),el('span','',F.kg(F.lotMass(lot))));
            row.append(head);
            if(inside?.length){
              const children=el('ul');
              for(const child of inside)children.append(line({item:child}));
              row.append(el('small','','В том числе'),children);
            }
            return row;
          }
          for(const lot of lots)list.append(line(lot));
          manifest.append(list);
          box.append(manifest);
        }
      }
      const balance=el('div','fm-cargo-row fm-balance'),total=el('strong'),margin=el('span');
      balance.setAttribute('role','status');
      balance.append(total,margin);
      const gauge=el('progress');
      gauge.setAttribute('aria-label','Загрузка по массе');
      box.append(balance,gauge);
      function update(){
        const valid=load.validity.valid&&capacity.validity.valid;
        const mass=load.value===''&&!lots.length?null:grams+(load.valueAsNumber||0)*1000;
        const limit=capacity.valueAsNumber*1000;
        const known=valid&&mass!=null&&Number.isFinite(limit);
        const left=known?Math.round((limit-mass)*100)/100:null;
        total.textContent=valid?'Общая нагрузка · '+(mass==null?'нет данных':F.kg(mass)):'Проверьте массу и грузоподъёмность';
        margin.textContent=!valid||mass==null?'':!known?'Лимит не задан':left<0?'Перегруз на '+F.kg(-left):
          left===0?'Лимит достигнут':'Запас · '+F.kg(left);
        balance.classList.toggle('fm-away',!valid||left<0);
        gauge.hidden=!known||limit===0;
        if(!gauge.hidden){gauge.max=limit;gauge.value=Math.min(mass,limit);}
      }
      fields.addEventListener('input',update);
      fields.addEventListener('change',update);
      return {box,update};
    }
    function condition(entry){
      const key='condition-'+entry.id,panel=details(key,'Техкарта и обслуживание');
      const form=el('form','fm-grid'),before=entry.condition||{};
      const inputs={};
      const hint=help('Чем выше процент, тем лучше состояние. Пустое поле означает, что данных нет.');
      panel.append(hint);
      for(const [id,title] of Object.entries(F.readings)){
        inputs[id]=readingInput(id,before[id]);
        if(!F.cargo(id))form.append(label(title+', %',inputs[id],id==='fuel'));
      }
      const cargo=cargoPanel(entry,inputs);
      const record=note(500,2);
      record.placeholder='Что произошло, что осмотрели или заменили';
      const actions=el('div','fm-wide fm-actions');
      actions.append(button('Записать в техкарту',null,'small primary'),button('Сбросить',()=>{drafts.delete(key);sync();onChange();}));
      const inspection=marks(entry);
      form.append(cargo.box,inspection.wrap,label('Запись в журнал',record,true),actions);
      wire(form,key,values=>{
        const data={};
        for(const [id,n] of Object.entries(inputs)){
          const value=n.value===''?null:n.valueAsNumber;
          if(value!==(before[id]??null))data[id]=value;
        }
        const payload={action:'condition',id:entry.id,data,note:values.note.trim()};
        const damage=inspection.changed();
        if(Object.keys(damage).length)payload.damage=damage;
        if(!payload.damage&&!Object.keys(data).length&&!payload.note){
          record.setCustomValidity('Измените показание, отметку или добавьте запись.');record.reportValidity();record.setCustomValidity('');return;
        }
        commit(payload,'Техкарта сохранена.');
      });
      inspection.refresh();cargo.update();panel.append(form);
      return panel;
    }
    function asset(entry,kind){
      const isCar=kind==='vehicle',row=el('article','fm-item');
      const head=el('div','fm-head'),copy=el('div','fm-copy');
      const here=available(entry.location);
      const title=isCar?entry.name:partName(entry);
      const badge=el('span','fm-place'+(here?' fm-here':''),entry.location);
      copy.append(el('strong','',title));
      if(isCar&&F.models[entry.model]!==entry.name)copy.append(help(F.models[entry.model]));
      if(isCar){
        const flags=F.damageList(entry);
        if(flags.length)copy.append(el('small','fm-away',flags.map(k=>F.damageName(entry.model,k)).join(' · ')));
      }
      if(!isCar)copy.append(help(money(entry.price,entry.currency)));
      head.append(copy,badge);row.append(head);
      if(entry.note)row.append(el('p','fm-note',entry.note));
      if(isCar){
        row.append(condition(entry));
        const installed=g.parts.filter(p=>p.vehicle===entry.id);
        if(installed.length){
          const list=el('ul','fm-installed');
          for(const p of installed){
            const item=el('li','',partName(p));
            if(p.note)item.append(help(p.note));
            list.append(item);
          }
          row.append(list);
        }else row.append(help('Нет установленных деталей.'));
      }
      const linked=waiting.filter(o=>isCar?o.vehicle===entry.id:o.part===entry.id);
      const key='move-'+kind+'-'+entry.id;
      const panel=details(key,isCar?'Переместить машину':'Переместить или отозвать');
      const form=el('form','fm-transfer');
      const target=placeField(here?'':g.location);
      target.placeholder='Куда перенести';
      const buttons=el('div','fm-actions');
      const move=button('Переместить',null,'small primary');
      buttons.append(move);
      if(!isCar)buttons.append(button('Отозвать деталь',()=>{
        const prompt='Отозвать деталь «'+entry.name+'» со склада «'+entry.location+'»?';
        if(linked.length?!ifCancels(linked.length,prompt):!confirm(prompt))return;
        commit({action:'revoke',id:entry.id},'Деталь отозвана.');
      },'small danger'));
      form.append(label('Новое место',target),buttons);
      wire(form,key,()=>{
        if(F.same(target.value,entry.location)){
          target.setCustomValidity('Выберите другое место.');
          target.reportValidity();target.setCustomValidity('');return;
        }
        if(!ifCancels(linked.length))return;
        commit({action:'move',id:entry.id,kind,location:F.place(target.value)},'Место обновлено.');
      });
      panel.append(form);
      if(isCar)panel.append(help('Установленные детали переместятся вместе с машиной. Конвоир и запасные детали останутся на месте.'));
      row.append(panel);
      return row;
    }
    function log(){
      const panel=details('log','История гаража');
      if(!g.history.length)panel.append(help('Операций пока нет.'));
      for(const item of g.history){
        const row=el('div','fm-log');
        row.append(el('small','',time(item.at)),el('span','',item.text));
        panel.append(row);
      }
      return panel;
    }
    function closed(){
      const orders=g.orders.filter(o=>o.status!=='pending');
      if(!orders.length)return [];
      const panel=details('closed','Закрытые заявки · '+orders.length);
      const labels={approved:'Подтверждена',rejected:'Отклонена',cancelled:'Отменена'};
      for(const o of orders){
        const item=el('article','fm-item');
        const action={repair:'ремонт',install:'установка',remove:'снятие',project:'проект'}[o.action];
        item.append(el('strong','',[labels[o.status],action,o.name||findPart(o.part)?.name,o.location].filter(Boolean).join(' · ')),help(time(o.closed||o.created)));
        if(o.action==='repair'&&o.after!=null)item.append(help(F.reading(o.unit,o.before)+' → '+F.reading(o.unit,o.after)));
        if(o.action==='repair'&&o.cleared?.length)item.append(help('Сняты отметки · '+o.cleared.map(k=>F.damageName(o.model,k)).join(' · ')));
        if(o.note)item.append(el('p','fm-note',o.note));
        if(o.comment)item.append(help(o.comment));
        panel.append(item);
      }
      return [panel];
    }
    function sync(){
      forms=new Map();
      if(!record.version){
        host.replaceChildren(help('Сначала сохраните лист. После этого можно задать место конвоира, включить мастерскую и выдать транспорт.'));
        return;
      }
      g=record.garage||F.empty();
      waiting=g.orders.filter(o=>o.status==='pending');
      balances=new Map(record.inventory.wallet.map(c=>[c.id,c]));
      const places=el('datalist');
      places.id='fm-places';
      const loose=g.parts.filter(p=>!p.vehicle);
      const points=[...F.places,g.location,...g.vehicles.map(v=>v.location),...loose.map(p=>p.location)];
      for(const point of new Set(points.filter(Boolean)))places.append(new Option(point,point));
      const orders=el('section','fm-queue');
      if(waiting.length){
        orders.append(el('h3','','Ждут подтверждения · '+waiting.length),...waiting.map(review));
      }else orders.hidden=true;
      const vehicles=el('section','fm-stock');
      vehicles.append(el('h3','','Транспорт · '+g.vehicles.length));
      for(const vehicle of g.vehicles)vehicles.append(asset(vehicle,'vehicle'));
      if(!g.vehicles.length)vehicles.append(help('Транспорт ещё не выдан.'));
      const stock=el('section','fm-stock');
      stock.append(el('h3','','Свободные детали · '+loose.length));
      for(const part of loose)stock.append(asset(part,'part'));
      if(!loose.length)stock.append(help('На складе нет свободных деталей.'));
      const opened=new Set([...host.querySelectorAll('details[open]')].map(n=>n.dataset.panel));
      host.replaceChildren(places,access(),orders,grants(),vehicles,stock,...closed(),log());
      for(const panel of host.querySelectorAll('details'))panel.open=opened.has(panel.dataset.panel);
      for(const id of drafts.keys())if(!forms.has(id))drafts.delete(id);
    }
    function finish(action){
      drafts.delete(keyOf(action));
      if(action.action==='condition'&&action.damage){
        // Do not carry a pending repair choice across a manual removal
        // and a later recurrence of the same damage.
        for(const order of waiting){
          if(order.vehicle!==action.id||order.action!=='repair')continue;
          const key='review-'+order.id,draft=drafts.get(key);
          if(!draft)continue;
          for(const k of Object.keys(action.damage))delete draft[k];
          if(!Object.values(draft).some(Boolean))drafts.delete(key);
        }
      }
      if(action.action==='review'&&action.approve){
        // A confirmed repair supersedes an unsaved reading for that unit only.
        const order=waiting.find(o=>o.id===action.id&&o.action==='repair');
        if(order){
          const key='condition-'+order.vehicle,draft=drafts.get(key);
          if(draft){
            delete draft[order.unit];
            for(const id of action.cleared||[])delete draft[id];
            if(!Object.keys(draft).length)drafts.delete(key);
          }
        }
      }
      if(action.action==='move'){
        const panel=open(keyOf(action));
        if(panel)panel.open=false;
      }
    }
    sync();
    return {dirty:()=>drafts.size>0,finish,sync};
  }
  window.PPKFleetAdmin=Object.freeze({mount});
})();

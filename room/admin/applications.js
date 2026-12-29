(() => {
  'use strict';
  const E=window.PPKEnrollment,Q=window.PPKQualifications,M=window.PPKInventoryModel;
  const path='/api/admin/enrollment';
  const statuses={pending:'На проверке',revision:'На доработке',accepted:'Принята'};
  const yearForm=n=>n%100>=11&&n%100<=14?'лет':n%10===1?'год':n%10>=2&&n%10<=4?'года':'лет';
  const date=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'});
  window.PPKAdminModules.register('applications','Анкеты',ctx=>{
    const {root,el,request,action,open,form,field,secret,close,success,invalidate}=ctx;
    const div=cls=>el('div',undefined,cls), note=text=>el('p',text,'muted');
    const btn=(text,fn,cls='small')=>action(text,fn,cls);
    const input=props=>Object.assign(el('input'),props);
    const tab=document.getElementById('open-applications');
    document.getElementById('open-tasks')?.before(tab);
    const header=div('player-head'),tabs=div('ev-tabs'),error=el('p','','error');
    const queue=btn('Заявки',()=>mode(false)),rules=btn('Правила и сценарии',()=>mode(true));
    tabs.append(queue,rules);
    error.setAttribute('role','alert');
    const refresh=btn('Обновить',()=>{
      if(dirty&&!confirm('Заменить несохранённые настройки текущей версией с сервера?'))return;
      load(true);
    });
    header.append(tabs,refresh);
    const panel=div('app-layout'),editor=div('app-settings'),side=el('aside'),list=div('app-list'),page=el('article');
    const query=input({type:'search',placeholder:'Имя, Discord или логин'}),filter=el('select');
    for(const [key,text] of Object.entries({...statuses,all:'Все анкеты'}))filter.add(new Option(text,key));
    query.oninput=filter.onchange=()=>drawList();
    side.append(field('Поиск',query),field('Статус',filter),list);
    panel.append(side,page);
    root.append(header,error,panel,editor);
    const drafts=new Map();
    let rows=[],chosen=null,config=null,settings=false,dirty=false,serial=0,detail=0,inventory=null;
    function pending(n){
      if(Number.isInteger(n))tab.textContent='Анкеты'+(n?' · '+n:'');
    }
    function mode(edit){
      settings=edit;
      queue.setAttribute('aria-pressed',String(!edit));
      rules.setAttribute('aria-pressed',String(edit));
      editor.hidden=!edit;panel.hidden=edit;
    }
    function clearPage(){
      detail++;inventory?.destroy?.();inventory=null;page.replaceChildren();
    }
    async function load(force=false){
      const token=++serial;
      error.textContent='';refresh.disabled=true;
      try{
        const data=await request(path);
        if(token!==serial)return;
        rows=data.applications;
        pending(rows.filter(r=>r.status==='pending').length);
        if(!dirty||force){config=data.config;drawConfig();}
        mode(settings);drawList(true);
      }catch(e){if(token===serial)error.textContent=e.message;}
      finally{if(token===serial)refresh.disabled=false;}
    }
    function drawList(reload=false){
      const find=query.value.trim().toLowerCase();
      const shown=rows.filter(r=>(filter.value==='all'||filter.value===r.status)&&
        [r.name,r.discord,r.login].some(v=>String(v||'').toLowerCase().includes(find)));
      list.replaceChildren();
      if(!shown.length){
        chosen=null;clearPage();
        page.append(el('p',find?'По вашему запросу анкет нет.':'Здесь пока нет анкет.','empty'));
        return;
      }
      const id=shown.some(r=>r.id===chosen)?chosen:shown[0].id;
      if(id!==chosen||reload){chosen=id;read(id);}
      for(const row of shown){
        const button=btn('',()=>{
          if(chosen!==row.id){chosen=row.id;drawList();read(row.id);}
          if(matchMedia('(max-width: 760px)').matches)page.scrollIntoView({block:'start'});
        },'app-row');
        button.setAttribute('aria-pressed',String(row.id===chosen));
        button.append(el('strong',row.name),el('span',row.discord+' · '+row.race),el('small',statuses[row.status]+' · '+date(row.updatedAt)));
        list.append(button);
      }
    }
    async function read(id){
      clearPage();
      const token=detail;
      page.append(note('Загрузка анкеты…'));
      try{
        const {application:r}=await request(path+'?id='+encodeURIComponent(id));
        if(token!==detail)return;
        page.replaceChildren();review(r);
      }catch(e){if(token===detail)page.replaceChildren(note(e.message),btn('Повторить',()=>read(id)));}
    }
    function art(src,title){
      if(!src?.startsWith('data:image/webp;base64,'))return el('span');
      const img=Object.assign(el('img'),{src,alt:title,loading:'lazy'});
      const button=btn('',()=>{
        open(title,'');
        document.getElementById('dialog-body').append(Object.assign(el('img'),{src,alt:title,className:'app-preview'}));
      },'app-art');
      button.append(img);return button;
    }
    function contents(f){
      const inv=f.inventory,items=inv.items;
      const custom=items.filter(M.isCustom);
      const grants=inv.wallet.filter(c=>c.amount).map(c=>c.name+' × '+c.amount);
      const details=el('details'),caption=el('summary','Снаряжение · '+items.length+'  /  авторских · '+custom.length);
      details.append(caption);
      if(grants.length)page.append(note(grants.join('   ·   ')));
      if(inv.locked)page.append(note('Инвентарь заблокирован по сценарию.'));
      if(items.length){
        const render=i=>{
          const row=div('app-item'),info=div('');
          const where=[M.slotLabel(inv,i),M.portionLabel(i),M.equipLabels[i.equip],i.pockets?'Карманы × '+i.pockets:''].filter(Boolean).join(' · ');
          info.append(el('strong',i.name+' × '+i.qty),note([M.mass(i)+' г',M.volume(i)+' мл',i.w+' × '+i.h,where].filter(Boolean).join(' · ')));
          if(M.isCustom(i))info.prepend(el('span','Авторский предмет','kicker'));
          if(i.note)info.append(el('p',i.note,'app-text'));
          if(i.image)row.append(art(i.image,i.name));
          row.append(info);details.append(row);
        };
        details.open=!!custom.length;
        custom.forEach(render);items.filter(i=>!M.isCustom(i)).forEach(render);
        const layout=el('details'),holder=div('app-gear');
        layout.append(el('summary','Раскладка по ячейкам'),holder);
        layout.ontoggle=()=>{
          if(layout.open&&page.contains(layout)&&!inventory)inventory=window.PPKInventory.mount(holder,inv,{race:f.race,editable:false,canMove:false,application:true});
        };
        page.append(details,layout);
      }else page.append(note('Без вещей'));
      return custom.length;
    }
    let activeEdit=null;
    window.addEventListener('beforeunload',event=>{
      if(activeEdit?.dirty()){event.preventDefault();event.returnValue='';}
    });
    function editApplication(original){
      if(activeEdit)return;
      const key=original.id+'-'+original.version;
      const a=structuredClone(original);
      const unsent=drafts.get(key);
      if(unsent){a.commission=structuredClone(unsent.commission);a.comment=unsent.comment;}
      const box=el('dialog',undefined,'ev-edit-dialog'),layout=div('ev-edit-application'),host=div('ev-file');
      const heading=el('h2','Анкета · '+original.name),footer=div('ev-save'),controls=div('ev-footer'),warning=el('p','','ev-warning');
      const label=el('small',statuses[a.status],'ev-state');
      let changed=false,submitting=false;
      const mark=()=>{changed=true;label.textContent='Есть изменения';warning.hidden=true;};
      const editor=window.PPKPersonFile.submission(host,a,config.scenarios,mark);
      activeEdit={box,dirty:()=>changed||editor.busy()||submitting};
      const cancel=()=>{
        if(submitting)return;
        if(!activeEdit.dirty()||confirm('Закрыть анкету без сохранения правок?'))box.close();
      };
      box.setAttribute('aria-label',heading.textContent);
      box.oncancel=e=>{e.preventDefault();cancel();};
      box.onclose=()=>{
        if(activeEdit?.box===box)activeEdit=null;
        editor.destroy();box.remove();
      };
      const fail=msg=>{warning.textContent=msg;warning.hidden=false;};
      const save=async()=>{
        if(submitting)return;
        const problem=editor.validate();
        if(problem){problem.reveal?.();return fail(problem.text);}
        const f=structuredClone(a.form),plan=editor.plan();
        if(f.race!=='Искусственный')f.artificial='';
        const errors=E.validate(f,{...config,minCharacter:0,minBio:0,scenarios:[{...plan,active:true}]});
        const [bad]=Object.keys(errors);
        if(bad){
          const field=host.querySelector('[name="'+bad+'"]');
          if(bad==='assessment')editor.review();
          else if(bad==='inventory')editor.loadout();
          else if(field){const part=field.closest('details');if(part)part.open=true;field.focus();}
          return fail(errors[bad]);
        }
        if(a.status==='revision'&&!a.comment?.trim())return fail('Сохраните комментарий с причиной возврата.');
        submitting=true;layout.inert=true;label.textContent='Сохранение…';
        try{
          const {application:saved}=await request(path+'/edit',{id:a.id,version:a.version,form:f,commission:a.commission,comment:a.comment||''});
          if(!box.open)return;
          if(saved.id!==a.id||saved.version!==a.version+1||saved.status!==a.status)throw Error('Не удалось подтвердить версию анкеты.');
          drafts.delete(key);changed=false;box.close();success('Анкета сохранена. Статус не изменился.');
          await load();
        }catch(e){if(box.open)fail(e.status===409?'Анкета уже изменилась. Скопируйте свои правки и обновите список.':e.message);}
        finally{submitting=false;layout.inert=false;label.textContent=changed?'Есть изменения':statuses[a.status];}
      };
      warning.setAttribute('role','alert');warning.hidden=true;
      const actions=div('ev-input-row');
      actions.append(btn('Отмена',cancel),btn('Сохранить анкету',save,'primary'));
      controls.append(label,actions);footer.append(warning,controls);
      layout.append(heading,host,footer);box.append(layout);root.append(box);box.showModal();
    }

    function review(r){
      const f=r.form,sc=r.scenario,checking=r.status==='pending',legacy=sc.id==='legacy';
      const assessed=window.PPKQualificationData.complete;
      const text=(title,body,count=false)=>{
        if(body)page.append(el('h3',title+(count?' · '+E.count(body)+' зн.':'')),el('p',body,'app-text'));
      };
      const top=div('app-top'),identity=div(''),rating=div('');
      identity.append(el('span',statuses[r.status]+' · версия '+r.version,'kicker'),el('h2',f.name||f.callSign),
        el('strong','Discord · '+f.discord),note(r.login?'Логин · '+r.login:'Гостевая анкета'),
        note('Получена '+date(r.createdAt)+' · Изменена '+date(r.updatedAt)));
      if(r.status==='accepted'&&r.accountId)identity.append(btn('Редактировать лист EVO-5',()=>ctx.openCharacter(r.accountId),'small primary'));
      else if(r.status!=='accepted')identity.append(btn('Редактировать анкету',()=>editApplication(r),'small primary'));
      if(checking||assessed(f.assessment))identity.append(btn(checking?'К решению комиссии':'К оценкам',()=>rating.scrollIntoView({block:'start'})));
      if(f.portrait)top.append(art(f.portrait,'Портрет'));
      top.append(identity);page.append(top);
      if(legacy)page.append(note('Перенесено из архива. Исходная анкета составлена до появления электронной формы.'));
      if(r.status==='accepted')page.append(note('Исходная заявка на момент принятия. Текущие данные, самооценку и мнение комиссии можно изменить в листе EVO-5.'));
      if(checking&&r.comment)text('Предыдущий комментарий комиссии',r.comment);
      const facts=div('app-facts'),calculated=E.carry(f);
      for(const [label,value] of [
        ['Позывной',f.callSign||'—'],['Раса',[f.race,f.race==='Искусственный'?f.artificial:''].filter(Boolean).join(' · ')],['Возраст',f.age+' '+yearForm(f.age)],
        ['Рост / вес',f.height+' см / '+f.weight+' кг'],['Телосложение',f.build],['Нагрузка',f.carry+' кг']
      ]){
        const cell=div('');cell.append(el('small',label),el('strong',value));facts.append(cell);
      }
      page.append(facts);
      if(!legacy&&calculated!==f.carry)page.append(el('p','Расчётная нагрузка '+calculated+' кг. Игрок запросил '+f.carry+' кг.','ev-warning'));
      text('Внешность',f.appearance);
      text('Сценарий · '+sc.title,sc.description);
      if(sc.bonus)page.append(note(sc.bonus));
      text('Выбор конвоира',f.scenarioText);
      text('Характер',f.character,true);
      if(f.specialties?.length){const skill=div('');Q.summary(skill,f.specialties);page.append(skill);}
      text('Специализация',f.specialty);
      text('Биография',f.bio,true);
      text('Дополнительно',f.extra);
      text('Цитаты',f.quotes);
      text('Музыкальная тема',f.music);
      text('Транспорт и оборудование',f.equipment);
      if(f.images.length){
        const gallery=div('app-gallery');
        f.images.forEach((url,n)=>gallery.append(art(url,'Вложение '+(n+1))));page.append(gallery);
      }
      page.append(el('h3',r.status==='accepted'?'Инвентарь на момент оформления':'Инвентарь'));
      const custom=contents(f);
      page.append(el('h3',checking?'Заключение комиссии программы «Объединение»':'Оценки'),rating);
      if(!checking){
        if(assessed(f.assessment))Q.compare(rating,f.assessment,assessed(r.commission)?r.commission:null);
        else rating.append(note('В исходной анкете оценки не указаны.'));
        text('Комментарий комиссии',r.comment);
        return;
      }
      const key=r.id+'-'+r.version;
      const perks=sc.license?['driving','vehicle']:[];
      const noVehicles=sc.locked||sc.id==='courier';
      const D=window.PPKQualificationData;
      const marks=[...new Set([...f.assessment.marks,...perks])].filter(id=>!(noVehicles&&D.transportIds.includes(id))&&!(sc.locked&&id==='property'));
      const draft=drafts.get(key)||{commission:D.normalize(r.commission||{...Q.blank(),marks,documents:f.assessment.documents}),comment:r.comment||''};
      rating.before(note('Отметки и документы перенесены из анкеты. Проверьте их. От отметки «НейроЧД» в заключении комиссии зависит доступ к точной диагностике.'));
      if(perks.length)rating.before(note('По сценарию у конвоира есть машина и права. Проверьте место выдачи.'));
      const warning=el('p','','error'),actions=div('actions');
      Q.rating(rating,draft.commission,next=>{
        warning.textContent='';draft.commission=next;drafts.set(key,draft);
      },f.assessment,{pilot:f.specialties.includes('pilot'),required:perks,noVehicles,noProperty:sc.locked});
      const message=Object.assign(el('textarea'),{rows:4,maxLength:4000,placeholder:'Что нужно изменить? Ответ появится в EVO-5 игрока.',value:draft.comment});
      message.oninput=()=>{warning.textContent='';draft.comment=message.value;drafts.set(key,draft);};
      warning.setAttribute('role','alert');
      function decide(accept){
        const comment=draft.comment.trim();
        warning.textContent='';
        if(!accept&&!comment){warning.textContent='Объясните, что нужно доработать.';message.focus();return;}
        if(accept&&E.conflict(draft.commission,sc,f.specialties)){warning.textContent=E.conflict(draft.commission,sc,f.specialties);return;}
        if(accept&&!D.documentsComplete(draft.commission)){warning.textContent='Укажите место выдачи каждого документа.';return;}
        if(accept&&!Q.complete(draft.commission)){
          warning.textContent='Укажите все восемь оценок комиссии и точку на координатах взглядов.';return;
        }
        const payload={id:r.id,version:r.version,action:accept?'accept':'revision',comment,commission:null};
        if(accept)payload.commission={...draft.commission,marks:[...new Set([...draft.commission.marks,...perks])]};
        const fields=[],newUser=accept&&r.accountId==null;
        open(accept?'Принять анкету?':'Вернуть на доработку?',accept?
          'В лист «'+(f.name||f.callSign)+'» войдут все вещи. Авторских предметов — '+custom+'. Нагрузка — '+f.carry+' кг.':
          'Игрок увидит ваш комментарий и сможет исправить анкету.');
        if(comment)fields.push(el('p',comment,'app-text'));
        if(newUser){
          fields.push(field('Логин для '+f.discord,input({name:'login',required:true,minLength:2,maxLength:64,autocomplete:'off',spellcheck:false})),
            note('Логин может содержать от 2 до 64 букв, цифр или знаков . _ -'),
            note('Пароль появится один раз. Передайте его игроку лично в Discord.'));
        }else if(accept)fields.push(note('Доступ получит аккаунт «'+r.login+'».'));
        form(fields,accept?'Принять и выдать лист':'Отправить комментарий',async data=>{
          if(newUser){
            payload.login=data.get('login').trim().normalize('NFKC');
            if(!/^[\p{L}\p{N}_.-]{2,64}$/u.test(payload.login))throw new Error('Проверьте длину и символы логина.');
          }
          const result=await request(path,payload);
          drafts.delete(key);invalidate('character');
          if(result.password)secret('Для '+f.discord,'Логин  '+result.login+'\nПароль  '+result.password);
          else close();
          success(accept?'Анкета принята. Лист открыт игроку.':'Анкета отправлена на доработку.');
        });
      }
      actions.append(btn('К началу',()=>top.scrollIntoView({block:'start'})),btn('На доработку',()=>decide(false)),btn('Принять анкету',()=>decide(true),'primary'));
      page.append(field('Комментарий игроку',message),warning,actions);
    }

    function drawConfig(){
      dirty=false;editor.replaceChildren();
      const formNode=el('form'),limits=div('app-grid'),routes=div('app-routes'),alert=el('p','','error');
      const number=(value,max=1e9)=>input({type:'number',min:0,max,step:1,value,required:true});
      const character=number(config.minCharacter,12000),bio=number(config.minBio,20000);
      const lines=new Map(),wallet=window.PPKMarketModel.empty().wallet;
      const save=el('button','Сохранить настройки','primary');
      save.type='submit';save.disabled=true;
      const changed=()=>{
        dirty=true;save.disabled=false;alert.textContent='';
      };
      limits.append(field('Характер · минимум знаков',character),field('Биография · минимум знаков',bio));
      function route(sc,isNew=false){
        const row=el('details'),caption=el('summary'),status=el('span'),title=el('strong'),body=div('app-editor');
        caption.append(title,status);row.append(caption,body);
        const name=input({value:sc.title,required:true,minLength:3,maxLength:90});
        const description=Object.assign(el('textarea'),{value:sc.description,rows:5,maxLength:3000,required:true});
        const bonus=Object.assign(el('textarea'),{value:sc.bonus,rows:3,maxLength:1200});
        const flags={},switches=div('app-grid'),amounts=new Map(),money=div('app-money');
        for(const [key,text] of Object.entries({active:'Открыт для выбора',license:'Права и транспорт',locked:'Закрыть инвентарь'})){
          const label=el('label',undefined,'ev-toggle');
          flags[key]=input({type:'checkbox',checked:sc[key]});
          label.append(flags[key],el('span',text));switches.append(label);
        }
        const update=()=>{
          title.textContent=name.value.trim()||'Новый сценарий';
          status.textContent=flags.active.checked?'Открыт':'Скрыт';
          status.className='badge'+(flags.active.checked?'':' off');
        };
        function compatible(){
          flags.license.disabled=flags.locked.checked||sc.id==='courier';
          if(flags.license.disabled)flags.license.checked=false;
        }
        flags.locked.onchange=compatible;compatible();
        name.oninput=flags.active.onchange=update;
        update();
        body.append(field('Название',name),field('Описание',description),field('Что получает конвоир',bonus),
          switches,note('Права и транспорт закрепляются за конвоиром при выборе сценария. Для старта без вещей они недоступны.'),
          el('strong','Стартовый баланс'),money);
        for(const coin of wallet){
          const amount=number(sc.grants[coin.id]||0);
          amounts.set(coin.id,amount);money.append(field(coin.name,amount));
        }
        lines.set(sc.id,()=>{
          const grants={};
          for(const [id,amount] of amounts)if(amount.valueAsNumber)grants[id]=amount.valueAsNumber;
          return {id:sc.id,title:name.value.trim(),description:description.value.trim(),bonus:bonus.value.trim(),grants,
            ...Object.fromEntries(Object.entries(flags).map(([k,v])=>[k,v.checked]))};
        });
        routes.append(row);
        if(isNew){
          body.append(btn('Убрать новый сценарий',()=>{lines.delete(sc.id);row.remove();changed();}));
          row.open=true;name.focus();changed();
        }
      }
      config.scenarios.forEach(sc=>route(sc));
      const add=btn('+ Добавить сценарий',()=>{
        if(lines.size>=80){alert.textContent='Уже создано 80 сценариев.';return;}
        route({id:'route-'+crypto.randomUUID(),title:'',description:'',bonus:'',grants:{},active:true,locked:false,license:false},true);
      });
      const toolbar=div('actions');toolbar.append(add,save);
      formNode.append(el('h2','Условия приёма'),note('Новые условия действуют при отправке. Уже поданные анкеты сохранят условия своего сценария.'),
        limits,el('h3','Начальные сценарии'),note('Скройте сценарий, чтобы временно убрать его из выбора. История заявок сохранится.'),routes,alert,toolbar);
      formNode.oninput=changed;
      formNode.addEventListener('invalid',e=>{const row=e.target.closest('details');if(row)row.open=true;},true);
      formNode.onsubmit=e=>{
        e.preventDefault();
        const scenarios=[...lines.values()].map(read=>read());
        const invalid=scenarios.findIndex(s=>s.title.length<3||!s.description);
        if(invalid>=0){
          const row=routes.children[invalid];row.open=true;
          row.querySelector(scenarios[invalid].title.length<3?'input':'textarea').focus();
          alert.textContent='Укажите название от трёх знаков и описание сценария.';return;
        }
        const payload={version:config.version,minCharacter:character.valueAsNumber,minBio:bio.valueAsNumber,scenarios};
        if(!scenarios.some(s=>s.active)){alert.textContent='Оставьте доступным хотя бы один сценарий.';return;}
        open('Обновить условия приёма?','Открытых сценариев — '+scenarios.filter(s=>s.active).length+
          '. Минимум знаков для характера — '+payload.minCharacter+', для биографии — '+payload.minBio+'.');
        form([],'Сохранить',async()=>{
          config=await request(path+'/config',payload);drawConfig();
          close();success('Условия приёма сохранены.');
        });
      };
      editor.append(formNode);
    }
    function reset(){
      activeEdit?.box.close();serial++;rows=[];chosen=config=null;dirty=false;drafts.clear();clearPage();list.replaceChildren();editor.replaceChildren();
      query.value='';filter.value='pending';error.textContent='';mode(false);pending(0);
    }
    mode(false);
    return {open:load,reset,pending};
  });
})();

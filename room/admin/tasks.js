// Every recipient has an independent task, acceptance, assessment and revision.
// The public room never receives the address book or locked task details.
(() => {
  'use strict';
  const outcomes={done:'Выполнено',failed:'Провалено'};
  const resolved=stage=>Object.hasOwn(outcomes,stage);
  const stages={locked:'Ожидает кода',new:'Входящие',active:'В работе',...outcomes};
  const payments={talon:'Талоны',credits:'Кредиты',barter:'Бартер',other:'Другое'};
  const outposts=['Завод «Ульм»','Чайнотаун','Отщепенцы','Бункер Большой Мамочки'];
  const date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'});
  const locked=row=>row?.delivery==='code'&&!row.unlocked;
  const phase=row=>locked(row)?'locked':row.stage;
  const cash=kind=>kind==='talon'||kind==='credits';
  const norm=s=>s.trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  const join=items=>items.filter(Boolean).join(' · ');
  const name=user=>join([user.login,user.display_name!==user.login&&user.display_name]);
  function activity(stats){
    return join(['В работе '+(stats?.active||0),'Выполнено '+(stats?.done||0),'Провалено '+(stats?.failed||0)]);
  }
  function reputation(value){
    const count=value?.count;
    if(!count||!Number.isFinite(value.average))return 'Репутация пока не оценена';
    const word=count%100>=11&&count%100<=14?'оценок':count%10===1?'оценка':[2,3,4].includes(count%10)?'оценки':'оценок';
    return 'Репутация '+value.average.toFixed(1).replace('.',',')+' из 5 · '+count+' '+word;
  }
  function pay({payment,amount,reward}){
    if(cash(payment))return join([payments[payment]+' · '+Number(amount).toLocaleString('ru-RU'),reward]);
    if(payment==='barter')return join(['Бартер',reward]);
    return reward||'Без оплаты';
  }
  // Ambiguous letters are deliberately absent on printed tags.
  function generate(){
    const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>alphabet[n%alphabet.length]).join('').match(/.{4}/g).join('-');
  }

  window.PPKDispatchDesk=ctx=>{
    const {root,el,field,action,request,state,remove,open,form,close,secret,success,navigate}=ctx;
    const div=cls=>el('div',undefined,cls);
    const note=text=>el('p',text,'muted');
    const btn=(title,fn,cls='small')=>action(title,fn,cls);
    const input=(key,props={})=>Object.assign(el('input'),{name:key,...props});
    const text=(key,maxLength,rows,value)=>Object.assign(el('textarea'),{name:key,maxLength,rows,value:value||''});
    function select(key,options,initial){
      const box=el('select');box.name=key;
      for(const [k,v] of Object.entries(options))box.add(new Option(v,k));
      if(initial!==undefined)box.value=initial;
      return box;
    }
    const header=div('player-head'),filters=div('filters dispatch-filters'),list=div('dispatch-list');
    const query=input('query',{type:'search',placeholder:'Задание, игрок, заказчик'});
    const stage=select('phase',{'':'Все этапы',...stages});
    const location=select('post',{'':'Все аванпосты'});
    const payment=select('kind',{'':'Вся оплата',...payments,free:'Без оплаты'});
    const create=btn('Выдать задание',()=>edit(),'small primary');
    const count=el('small','','muted');
    count.setAttribute('role','status');
    let revision=0,rows=[],people=new Map(),reputations={},stats={},wanted=null;
    header.append(el('h2','Задания'),create);
    filters.append(field('Поиск',query),field('Этап',stage),field('Аванпост',location),field('Оплата',payment),
      btn('Сбросить',()=>{resetFilters();render();}));
    root.append(header,filters,count,list);
    query.oninput=stage.onchange=location.onchange=payment.onchange=()=>render();
    function resetFilters(){query.value=stage.value=location.value=payment.value='';}
    function status(row){
      const kind=phase(row);
      return el('span',stages[kind],'badge'+(kind==='locked'?' off':'')+' dispatch-'+kind);
    }
    function render(){
      const find=norm(query.value);
      list.replaceChildren();
      for(const row of rows){
        const user=people.get(row.uid);
        const kind=row.payment==='other'&&!row.reward?'free':row.payment;
        if(!user||(stage.value&&stage.value!==phase(row))||
          (location.value&&location.value!==row.outpost)||(payment.value&&payment.value!==kind)||
          !norm([row.title,row.body,row.outpost,row.category,row.client,row.reward,row.review,name(user)].join(' ')).includes(find))continue;
        const line=el('article',undefined,'dispatch-row');
        line.dataset.task=row.id;
        line.style.setProperty('--task-color',row.color);
        const main=div('dispatch-main'),owner=div('dispatch-owner'),actions=div('row-actions');
        const details=el('details'),summary=el('summary',row.title);
        const info=join([row.outpost,row.category,row.client]);
        if(info)main.append(el('small',info,'hint'));
        details.append(summary,note(row.body));
        if(row.review)details.append(el('p','Отзыв заказчика · '+row.review,'dispatch-review'));
        const dates=[['Выдано',row.createdAt],['Принято',row.acceptedAt],['Завершено',row.completedAt]];
        details.append(el('small',join(dates.filter(([,v])=>v).map(([k,v])=>k+' '+date.format(new Date(v)))),'hint'));
        if(row.imageCount)details.append(btn('Изображения · '+row.imageCount,()=>artwork(row)));
        main.append(details,el('small',pay(row),'dispatch-pay'));
        owner.append(el('strong',name(user)),el('small',reputation(reputations[row.uid]),'muted'),
          el('small',activity(stats[row.uid]),'dispatch-stats'));
        const progress=div('dispatch-progress');
        progress.append(status(row));
        if(resolved(row.stage))progress.append(el('small',row.rating?'Оценка '+row.rating+' из 5':'Без оценки'));
        if(row.stage==='active'||resolved(row.stage)){
          actions.append(btn(row.stage==='active'?'Завершить':row.rating?'Изменить оценку':'Оценить',()=>evaluate(row),'small sheet-link'));
        }
        actions.append(btn('Изменить',()=>edit(row)),btn('Удалить',()=>remove('task',row,row.title,
          'Задание исчезнет у игрока «'+user.login+'».'+(row.rating?' Оценка перестанет влиять на репутацию.':'')),'small danger'));
        line.append(main,owner,progress,actions);
        list.append(line);
      }
      count.textContent=rows.length?'Показано '+list.childElementCount+' из '+rows.length:'';
      if(!list.childElementCount)list.append(el('p',!people.size?'Сначала создайте аккаунт в разделе «Игроки».':rows.length?
        'По этому запросу заданий нет.':'Заданий пока нет. Их получат конвоиры с принятыми анкетами.','empty'));
    }
    async function load(){
      const seq=++revision,uid=wanted;wanted=null;
      create.disabled=true;count.textContent='';
      list.replaceChildren(el('p','Загрузка заданий…','empty'));
      try{
        const data=await request('/api/admin/tasks');
        if(seq!==revision)return;
        people=new Map(state.users.map(x=>[x.id,x]));
        rows=data.tasks.filter(row=>people.has(row.uid));
        reputations=data.reputations||{};
        stats=data.stats||{};
        const value=location.value,options=[...new Set(rows.map(r=>r.outpost).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
        location.replaceChildren(new Option('Все аванпосты',''),...options.map(item=>new Option(item,item)));
        if(options.includes(value))location.value=value;
        create.disabled=!people.size;
        render();
        if(uid&&people.has(uid)&&state.section==='tasks'&&!document.querySelector('dialog[open]'))edit(null,uid);
      }catch(e){
        if(seq===revision)list.replaceChildren(el('p',e.message,'error'),btn('Повторить',load));
      }
    }
    async function artwork(row){
      open(row.title,name(people.get(row.uid)));
      const box=div('dispatch-artwork');
      document.getElementById('dialog-body').append(box);
      box.append(note('Загрузка изображений…'));
      try{
        const {images}=await request('/api/admin/task-art',{id:row.id,version:row.version});
        box.replaceChildren(...images.map(picture));
      }catch(e){box.replaceChildren(el('p',e.message,'error'));}
    }
    function picture(src,i){
      const img=el('img');
      img.alt='Изображение '+(i+1);img.src=src;
      return img;
    }
    function recipients(uid){
      const group=el('fieldset',undefined,'dispatch-people');
      const find=input('find',{type:'search',placeholder:'Логин или позывной',autocomplete:'off'});
      find.setAttribute('aria-label','Найти игрока');
      const chosen=new Set(uid?[uid]:[]),caption=el('legend'),options=div('dispatch-options'),summary=el('small','','muted');
      const clear=btn('Снять выбор',()=>{chosen.clear();show();});
      const line=div('dispatch-search');
      line.append(find,clear);
      group.append(caption,line,options,summary);
      function update(){
        caption.textContent='Получатели · '+chosen.size+' из 30';
        clear.disabled=!chosen.size;
        summary.textContent=chosen.size?[...chosen].map(id=>people.get(id).login).join(', '):'Доступ откроется после принятия анкеты.';
        for(const node of options.querySelectorAll('input'))node.disabled=!node.checked&&chosen.size>=30;
      }
      function show(){
        options.replaceChildren();
        const q=norm(find.value);
        for(const [id,user] of people){
          if(!norm(name(user)).includes(q))continue;
          const box=input('uids',{type:'checkbox',value:String(id),checked:chosen.has(id)});
          const label=el('label'),who=el('span',name(user));
          who.append(el('small',join([!user.active&&'Вход отключён',reputation(reputations[id])])),
            el('small',activity(stats[id]),'dispatch-stats'));
          label.append(box,who);
          options.append(label);
          box.onchange=()=>{if(box.checked)chosen.add(id);else chosen.delete(id);update();};
        }
        if(!options.childElementCount)options.append(note('Ничего не найдено.'));
        update();
      }
      find.oninput=show;
      find.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
      show();
      return {group,chosen,find};
    }
    function assessment(row){
      const group=div('dispatch-assessment');
      const rating=select('rating',{'':'Без оценки'},'');
      for(let i=1;i<=5;i++)rating.add(new Option(i+' из 5',String(i)));
      rating.value=String(row.rating||'');
      const review=text('review',1500,4,row.review);
      group.append(field('Оценка заказчика',rating),field('Отзыв заказчика',review),
        note('В репутацию входят все выставленные оценки, в том числе за провалы. Отзыв увидит только сам конвоир.'));
      return {group,value:()=>({rating:Number(rating.value)||null,review:review.value.trim()})};
    }
    function evaluate(row){
      const closed=resolved(row.stage);
      open(closed?'Оценка заказчика':'Завершить задание',join([row.title,name(people.get(row.uid))]));
      const result=select('stage',outcomes,closed?row.stage:'done');
      const panel=assessment(row);
      panel.group.prepend(field('Результат задания',result));
      form([panel.group],closed?'Сохранить оценку':'Завершить',async()=>{
        const {id,uid,version,title,body,outpost,client,category,delivery,payment,amount,reward,color}=row;
        await request('/api/admin/tasks',{id,uid,version,title,body,outpost,client,category,delivery,payment,
          amount,reward,color,stage:result.value,...panel.value()});
        close();success(closed?'Итог задания обновлён.':result.value==='failed'?'Задание провалено.':'Задание выполнено.');
      });
    }
    function edit(row,uid){
      const owner=row&&people.get(row.uid);
      open(row?'Изменить задание':'Выдать задание',owner?join([name(owner),reputation(reputations[row.uid])]):
        'У каждого получателя будет свой экземпляр задания с отдельной оценкой.');
      const layout=div('dispatch-compose'),sheet=div('dispatch-fields'),side=div('dispatch-side');
      layout.append(sheet,side);
      const recipientsPanel=owner?null:recipients(uid);
      if(recipientsPanel)sheet.append(recipientsPanel.group);

      const delivery=select('delivery',{direct:'Напрямую в EVO-5',code:'По коду'},row?.delivery||'direct');
      const fixed=!!row&&(row.stage!=='new'||(row.delivery==='code'&&row.unlocked));
      delivery.disabled=fixed;
      const stageBox=select('stage',!row||row.stage==='new'?{new:stages.new,active:stages.active}:
        {active:stages.active,...outcomes},row?.stage||'new');
      const method=div('dispatch-grid');
      method.append(field('Доставка',delivery));
      if(row)method.append(field('Этап',stageBox));
      sheet.append(method);
      const codePanel=div('dispatch-code');
      const code=input('code',{type:'text',maxLength:80,autocomplete:'off',spellcheck:false,
        placeholder:locked(row)?'Оставьте пустым для сохранения кода':'Введите код'});
      const codeLine=div('dispatch-search');
      const generateCode=btn('Сгенерировать',()=>{code.value=generate();code.focus();code.select();});
      codeLine.append(field(locked(row)?'Новый код':'Код задания',code),generateCode);
      codePanel.append(codeLine,note('От 4 до 40 букв или цифр. Пробелы и дефисы не учитываются. Один код для всех выбранных игроков. После сохранения скопируйте его.'));
      sheet.append(codePanel);
      const title=input('title',{required:true,maxLength:150,value:row?.title||''});
      const body=text('body',8000,6,row?.body);body.required=true;
      const client=input('client',{maxLength:120,value:row?.client||''});
      const outpost=input('outpost',{maxLength:90,value:row?.outpost||'',placeholder:'Выберите или укажите свой'});
      const category=input('category',{maxLength:60,value:row?.category||'',placeholder:'Например, сопровождение'});
      const color=input('color',{type:'color',value:row?.color||'#ffc871'});
      function suggestions(control,defaults){
        const list=el('datalist');
        list.id='dispatch-'+control.name;
        const values=new Set([...defaults,...rows.map(r=>r[control.name]).filter(Boolean)]);
        for(const v of values)list.append(new Option(v,v));
        control.setAttribute('list',list.id);
        sheet.append(list);
      }
      suggestions(outpost,outposts);
      suggestions(category,['Доставка','Сопровождение','Разведка','Поиск','Эвакуация']);
      suggestions(client,[]);
      const info=div('dispatch-grid'),heading=div('dispatch-title');
      heading.append(field('Название',title),field('Цвет',color));
      info.append(field('Аванпост',outpost),field('Категория',category));
      sheet.append(heading,info,field('Заказчик',client),field('Описание',body));

      const paymentBox=select('payment',{...payments,free:'Без оплаты'},row?
        (row.payment==='other'&&!row.reward?'free':row.payment):'talon');
      const amount=input('amount',{type:'number',inputMode:'numeric',min:1,max:999999999,step:1,value:row?.amount||''});
      const reward=input('reward',{maxLength:240,value:row?.reward||''});
      const payFields=div('dispatch-grid'),amountLabel=field('Сумма',amount),rewardLabel=field('Доплата или условия',reward);
      payFields.append(field('Вид оплаты',paymentBox),amountLabel);
      sheet.append(payFields,rewardLabel,note('Условия оплаты видны в задании. Баланс конвоира не изменяется автоматически.'));
      const appraise=assessment(row||{});
      const reopen=el('p','После возврата в работу оценка и отзыв будут сняты.','ev-warning');
      sheet.append(appraise.group,reopen);

      const proof=div('dispatch-proof'),previewHeading=el('h3'),metadata=el('small'),description=el('p'),price=el('strong'),outcome=el('p');
      proof.append(metadata,previewHeading,description,price,outcome);
      side.append(el('div','Предпросмотр EVO-5','kicker'),proof);
      const images=input('images',{type:'file',accept:'image/png,image/jpeg,image/webp',multiple:true});
      const gallery=div('dispatch-images'),artStatus=note('');
      artStatus.setAttribute('role','status');
      let pictures=[],modified=false,busy=false;
      side.append(field('Изображения · до 3 файлов',images),gallery,artStatus);
      function showArt(){
        images.disabled=busy||pictures.length>=3;
        gallery.replaceChildren();
        pictures.forEach((url,i)=>{
          const item=div('dispatch-thumb'),erase=btn('Убрать',()=>{
            if(busy)return;
            pictures.splice(i,1);modified=true;showArt();
          },'danger small');
          erase.setAttribute('aria-label','Убрать изображение '+(i+1));
          item.append(picture(url,i),erase);gallery.append(item);
        });
        artStatus.textContent=busy?'Подготовка изображений…':pictures.length===3?'Добавлены три изображения.':'PNG, JPG или WebP до 16 МБ каждый.';
      }
      function artError(e){
        artStatus.textContent=e.message||'Не удалось открыть файл.';
        artStatus.className='error';
      }
      async function loadArt(){
        busy=true;showArt();
        try{
          const answer=await request('/api/admin/task-art',{id:row.id,version:row.version});
          pictures=answer.images;busy=false;showArt();
        }catch(e){
          busy=false;images.disabled=true;
          artError(e);
          artStatus.append(btn('Повторить',()=>{artStatus.className='muted';loadArt();}));
        }
      }
      images.onchange=async()=>{
        const files=[...images.files];
        images.value='';
        if(busy||!files.length)return;
        if(pictures.length+files.length>3)return artError(new Error('Оставьте не более трёх изображений.'));
        busy=true;artStatus.className='muted';showArt();
        try{
          const added=[];
          for(const file of files)added.push(await window.PPKEnrollment.image(file));
          pictures.push(...added);modified=true;busy=false;showArt();
        }catch(e){busy=false;showArt();artError(e);}
      };
      if(row?.imageCount)loadArt();else showArt();

      function values(){
        return {
          title:title.value.trim(),body:body.value.trim(),category:category.value.trim(),outpost:outpost.value.trim(),
          client:client.value.trim(),color:color.value,delivery:delivery.value,stage:stageBox.value,
          payment:paymentBox.value==='free'?'other':paymentBox.value,
          amount:cash(paymentBox.value)?Number(amount.value):0,reward:paymentBox.value==='free'?'':reward.value.trim(),
          ...resolved(stageBox.value)?appraise.value():{review:'',rating:null}
        };
      }
      function preview(){
        const record=values();
        metadata.textContent=join([record.outpost,record.category,record.client])||'EVO-5';
        previewHeading.textContent=record.title||'Новое задание';
        description.textContent=record.body||'Описание задания';
        price.textContent=pay(record);
        outcome.textContent=join([outcomes[record.stage],record.rating&&'Оценка '+record.rating+' из 5',record.review]);
        outcome.hidden=!outcome.textContent;
        proof.style.setProperty('--task-color',record.color);
      }
      function controls(){
        codePanel.hidden=fixed||delivery.value!=='code';
        code.disabled=codePanel.hidden;code.required=!code.disabled&&!locked(row);
        stageBox.disabled=locked(row)||(!fixed&&delivery.value==='code');
        if(stageBox.disabled)stageBox.value='new';
        amountLabel.hidden=amount.disabled=!cash(paymentBox.value);amount.required=!amount.disabled;
        rewardLabel.hidden=reward.disabled=paymentBox.value==='free';
        reward.required=!reward.disabled&&amount.disabled;
        rewardLabel.firstChild.textContent=amount.disabled?'Вознаграждение':'Доплата или условия';
        appraise.group.hidden=!resolved(stageBox.value);
        reopen.hidden=!(resolved(row?.stage)&&appraise.group.hidden&&(row.rating||row.review));
        preview();
      }
      delivery.onchange=stageBox.onchange=paymentBox.onchange=controls;
      layout.addEventListener('input',preview);
      controls();
      form([layout],row?'Сохранить':'Выдать',async()=>{
        if(busy)throw new Error('Дождитесь загрузки изображений.');
        const value=values();
        if(row)Object.assign(value,{id:row.id,uid:row.uid,version:row.version});
        else{
          value.uids=[...recipientsPanel.chosen];value.version=0;
          if(!value.uids.length){
            recipientsPanel.find.focus();
            throw new Error('Выберите хотя бы одного игрока.');
          }
        }
        if(!code.disabled&&(code.required||code.value.trim())){
          const normalized=code.value.toUpperCase().replace(/[\s-]/g,'');
          if(!/^[A-ZА-ЯЁ0-9]{4,40}$/.test(normalized)){
            code.focus();throw new Error('Код должен содержать от 4 до 40 русских или латинских букв и цифр.');
          }
          value.code=code.value.trim();
        }
        if(modified)value.images=pictures;
        if(!value.title||!value.body)throw new Error('Укажите название и описание задания.');
        if(reward.required&&!value.reward)throw new Error('Укажите вознаграждение или выберите «Без оплаты».');
        if(!reopen.hidden&&!confirm('Вернуть задание в работу и убрать оценку и отзыв?'))throw new Error('Результат задания не изменён.');
        sheet.inert=side.inert=true;
        try{await request('/api/admin/tasks',value);}
        finally{sheet.inert=side.inert=false;}
        if(!row)resetFilters();
        if(value.code)secret('Код задания',value.code);
        else{close();success(row?'Задание обновлено.':'Задание выдано. Получателей · '+value.uids.length);}
      });
    }
    return {
      open:load,
      issue(uid){wanted=uid;navigate('tasks');},
      reset(){
        revision++;rows=[];people.clear();reputations={};stats={};wanted=null;
        resetFilters();location.replaceChildren(new Option('Все аванпосты',''));
        count.textContent='';list.replaceChildren();
      }
    };
  };
  window.PPKDispatchDesk.reputation=reputation;
  window.PPKDispatchDesk.activity=activity;
})();

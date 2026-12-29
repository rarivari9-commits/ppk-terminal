(() => {
  'use strict';
  function el(tag,css,text) {
    const n=document.createElement(tag);
    if(css)n.className=css;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,run,css='small'){
    const b=el('button',css,text);b.type='button';b.onclick=run;return b;
  }
  function photo(src,title){
    if(typeof src!=='string'||!src.startsWith('data:image/webp;base64,'))return null;
    const img=Object.assign(el('img'),{src,alt:title,loading:'lazy',decoding:'async'});
    const b=button('',()=>{
      const box=el('dialog','ev-photo-view');
      box.setAttribute('aria-label',title);
      const full=img.cloneNode();full.loading='eager';
      box.append(button('Закрыть',()=>box.close()),full);
      b.parentNode.append(box);
      box.onclose=()=>box.remove();box.showModal();
    },'ev-photo');
    b.append(img);b.title='Увеличить · '+title;return b;
  }
  // Share the editing controls, not the storage. The original signed-off
  // application and its starting inventory are never rewritten by sheet edits.
  function build(host,record,opts,a,scenarios){
    const M=window.PPKEnrollment,Q=window.PPKQualifications,D=window.PPKQualificationData,I=window.PPKInventoryModel;
    const {submission,mark,select}=opts;
    const p=record.profile,f=submission?a.form:M.currentForm(record,a);
    let sc=a.scenario,changes={},busy=0,kit=null,skillsReady=false;
    const list=el('div','ev-parts'),source=el('div','ev-source'),title=el('div','ev-source-copy');
    const summary=el('strong'),warning=el('div','ev-progress');
    warning.setAttribute('role','alert');
    host.replaceChildren(source,list);
    function summaryText(){
      summary.textContent=[f.discord,sc?.title,...D.lookup(f.specialties).map(x=>x.name)].filter(Boolean).join(' · ');
    }
    function header(){
      const cover=photo(f.portrait,'Портрет конвоира');
      title.replaceChildren(el('div','kicker',submission?'Редактирование заявки':a.id?'Текущая анкета':'Лист без заявки'),summary,
        el('p','muted',submission?'Сохранение оставит статус заявки прежним.':
          a.id?'Изменения появятся в личном деле игрока. Исходная заявка сохранится в «Анкетах».':'Личное дело можно заполнить без подачи заявки.'));
      summaryText();source.replaceChildren(...(cover?[cover]:[]),title);
    }
    header();
    const update=(key,v)=>{
      if(key==='commission'||key==='comment')a[key]=v;
      else f[key]=v;
      if(!submission){
        if(key==='bio')p.bio=v;
        else if(Object.hasOwn(M.dossierLimits,key)){
          p.dossier??={};
          if(v===(a.form[key]??''))delete p.dossier[key];else p.dossier[key]=v;
        }else changes[key]=v;
      }
      mark();
    };
    function field(key,label,rows=0,max=M.dossierLimits[key]){
      const box=el('label','ev-field',label),n=el(rows?'textarea':'input');
      n.name=key;n.maxLength=max;
      n.value=(key==='comment'?a.comment:f[key])??'';
      if(rows)n.rows=rows;
      n.oninput=()=>{update(key,n.value);if(key==='discord')summaryText();};
      box.append(n);return box;
    }
    function group(name,...nodes){
      const section=el('details','ev-chapter'),content=el('div','ev-content');
      content.append(...nodes);section.append(el('summary','',name),content);list.append(section);
      return section;
    }
    function focus(part,node){
      if(part)part.open=true;
      (node||part)?.scrollIntoView({block:'start'});node?.focus?.({preventScroll:true});
    }
    const grid=(...nodes)=>{const box=el('div','ev-grid');box.append(...nodes);return box;};
    const selectBox=(name,label,values,selected)=>{
      const box=el('label','ev-field',label),n=el('select');n.name=name;
      for(const [key,text] of values)n.add(new Option(text,key));
      n.value=selected??'';box.append(n);return [box,n];
    };
    let race=submission?null:host.parentNode.querySelector('[name=race]');
    if(submission){
      const [raceBox,choice]=selectBox('race','Раса',['Человек','Айсум','Искусственный'].map(t=>[t,t]),f.race);
      race=choice;
      const number=(key,label,min,max,step)=>{
        const box=el('label','ev-field',label),n=Object.assign(el('input'),{name:key,type:'number',min,max,step,value:f[key],required:true});
        n.oninput=()=>update(key,n.valueAsNumber);box.append(n);return box;
      };
      list.append(grid(field('name','ФИО',0,96),field('callSign','Позывной',0,96),raceBox,
        number('age','Возраст, лет',0,2000,1),number('height','Рост, см',.1,2000,'any'),number('weight','Вес, кг',.1,2000,'any')));
    }
    const artificial=field('artificial','Тип искусственного');
    function syncRace(){
      artificial.hidden=race.value!=='Искусственный';
      if(submission)f.race=race.value;
    }
    race.addEventListener('input',()=>{syncRace();if(submission)mark();});syncRace();
    const options=new Map(scenarios.filter(s=>!submission||s.active).map(s=>[s.id,s]));
    if(sc)options.set(sc.id,sc);
    const [planBox,plan]=selectBox('scenario','Стартовый сценарий',[
      ...(!sc?[['','Не указан']]:[]),...[...options].map(([key,item])=>[key,item.title+(item.active===false?' (скрыт)':'')])
    ],sc?.id);
    const main=grid(field('discord','Ник Discord',0,64),planBox);
    main.classList.add('ev-current');list.append(main,warning);
    const extra=el('div','muted'),limitBox=el('label','ev-field','Предел веса, кг');
    const limit=Object.assign(el('input'),{name:'carry',type:'number',min:submission?1:.1,max:submission?200:250,step:.001,required:true});
    limitBox.append(limit);
    function refreshLimit(){limit.value=submission?f.carry:opts.limit()/1000;}
    refreshLimit();
    const scores=el('div','ev-results'),modes=el('div','ev-tabs');
    const comment=field('comment','Комментарий комиссии для игрока',3,4000);
    const review=group('Самооценка и мнение комиссии',modes,comment,scores);
    review.classList.add('ev-score-section');
    let which='commission';
    const self=button('Самооценка игрока',()=>show('assessment'));
    const committee=button('Мнение комиссии',()=>show('commission'));
    modes.append(self,committee);
    function show(key){
      which=key;
      const gm=key==='commission';
      self.setAttribute('aria-pressed',String(!gm));committee.setAttribute('aria-pressed',String(gm));
      comment.hidden=!gm;
      const other=gm?D.normalize(f.assessment):null;
      // Start a new review from the same declared documents as the decision form.
      const seed=submission&&gm&&!a.commission?{...D.blank(),marks:f.assessment.marks,documents:f.assessment.documents}:a.commission;
      Q.rating(scores,gm?seed:f.assessment,v=>{
        const old=!!a.commission?.marks?.includes('implant');
        update(key,v);
        if(gm&&old!==v.marks.includes('implant'))opts.onImplant?.(!old);
      },other);
    }
    review.ontoggle=()=>{if(review.open&&!scores.childElementCount)show(which);};
    let buildField;
    if(submission){
      const [box,choice]=selectBox('build','Телосложение',M.builds.map(t=>[t,t]),f.build);
      choice.onchange=()=>update('build',choice.value);buildField=box;
    }else buildField=field('build','Телосложение');
    const skills=el('div'),special=group('Специальности и происхождение',grid(buildField,artificial),
      limitBox,extra,field('scenarioText','Начало пути',3),field('specialty','Навыки и специализация',2),skills);
    const carryNote=el('span','ev-progress');limitBox.append(carryNote);
    const info=()=>{extra.textContent=[sc?.bonus,submission?'При смене сценария начальный баланс пересчитывается по его правилам.':
      'Смена сценария и специальностей не меняет выданное имущество, баланс и доступ к инвентарю.'].filter(Boolean).join(' ');};
    info();
    let loadout,gearHost;
    function drawKit(){
      if(!submission)return;
      kit?.destroy?.();kit=null;gearHost.replaceChildren();
      if(f.inventory.locked){gearHost.append(el('p','muted','Стартовый инвентарь закрыт по сценарию.'));return;}
      if(!loadout.open)return;
      kit=window.PPKInventory.mount(gearHost,f.inventory,{race:f.race,editable:true,canMove:true,application:true,
        onChange:next=>{f.inventory=next;mark();}});
    }
    function setLimit(){
      if(!limit.validity.valid)return 'Укажите допустимую нагрузку.';
      const grams=Math.round(limit.valueAsNumber*1000);
      if(submission){
        if(kit?.editing?.())return 'Завершите редактирование предмета.';
        if(grams!==f.inventory.limit){f.carry=grams/1000;f.inventory.limit=grams;drawKit();}
      }else if(grams!==opts.limit())return opts.limit(grams);
      return '';
    }
    limit.oninput=mark;limit.onchange=()=>{carryNote.textContent=setLimit();};
    plan.onchange=()=>{
      warning.textContent='';
      const next=options.get(plan.value);
      if(submission){
        if(kit?.editing?.()||next.locked&&f.inventory.items.some(i=>i.slot!=='base')){
          plan.value=f.scenario;warning.textContent=kit?.editing?.()?'Завершите изменения предмета.':'Для старта без вещей сначала освободите стартовый инвентарь.';return;
        }
        const start=I.start(f.inventory.limit,next.grants,next.locked);
        f.inventory={...start,items:f.inventory.items};
        drawKit();
      }
      sc=next;update('scenario',plan.value);summaryText();info();
    };
    special.ontoggle=()=>{
      if(!special.open||skillsReady)return;
      skillsReady=true;
      Q.skills(skills,f.specialties,ids=>{
        const old=D.title(f.specialties);
        if(submission){
          f.inventory=I.withEvo(f.inventory,ids.includes('evoadmin'));drawKit();
        }else if(!p.role||p.role===old)opts.onRole(D.title(ids));
        update('specialties',ids);summaryText();
      });
    };
    group('Характер и биография',field('character','Характер',6),field('bio','Биография',10,20000));
    function attachments(cover){
      const key=cover?'portrait':'images',box=el('section','ev-upload'),strip=el('div','ev-photos');
      const picker=Object.assign(el('input'),{type:'file',accept:'image/jpeg,image/png,image/webp',multiple:!cover,hidden:true,name:key});
      const line=el('div','ev-input-row'),status=el('span','ev-progress'),add=button('',()=>picker.click());
      status.setAttribute('role','status');
      const gallery=()=>cover?[f.portrait].filter(Boolean):f.images||[];
      const replace=values=>{update(key,cover?values[0]||'':values);if(cover)header();draw();};
      function draw(){
        add.textContent=cover?(f.portrait?'Заменить портрет':'Добавить портрет'):'Добавить изображения · '+gallery().length+' из 4';
        add.disabled=!cover&&gallery().length>=4;strip.replaceChildren();
        gallery().forEach((url,i)=>{
          const tile=el('div','ev-file-tile'),name=cover?'портрет':'изображение '+(i+1);
          const remove=button('Убрать',()=>replace(gallery().filter((_,j)=>i!==j)));
          remove.setAttribute('aria-label','Убрать '+name);
          tile.append(photo(url,name)||el('span','muted','Изображение недоступно'),remove);
          strip.append(tile);
        });
      }
      picker.onchange=async()=>{
        const files=Array.from(picker.files);picker.value='';
        if(!files.length)return;
        if(!cover&&files.length+gallery().length>4){status.textContent='Разрешено до четырёх изображений.';return;}
        busy++;box.inert=true;status.textContent='Подготовка изображения…';
        try{
          const values=await Promise.all(files.map(M.image));
          if(host.isConnected)replace(cover?values:[...gallery(),...values]);
          status.textContent='';
        }catch(e){status.textContent=e.message;}finally{busy--;box.inert=false;}
      };
      line.append(add,picker,status);box.append(line,strip);draw();return box;
    }
    const pics=group('Внешность и изображения',field('appearance','Описание внешности и одежды',4),attachments(true),attachments(false));
    if(submission){
      gearHost=el('div','ev-load');loadout=group('Стартовый инвентарь',gearHost);
      loadout.ontoggle=()=>{if(loadout.open&&!kit)drawKit();};
    }
    const equipment=group('Транспорт и техника',field('equipment','Машины, оборудование и груз вне рюкзака',8),
      el('p','muted','Описание не меняет вес, баланс и содержимое инвентаря.'));
    if(!submission)equipment.lastChild.append(button('Открыть инвентарь',()=>select('inventory')));
    group('Дополнительно',field('extra','Особенности и заметки',5),field('quotes','Цитаты',4),field('music','Музыкальная тема',2));
    function validate(){
      if(busy)return {text:'Дождитесь загрузки изображений.',reveal:()=>focus(pics)};
      if(kit?.editing?.())return {text:'Завершите правки предмета.',reveal:()=>focus(loadout)};
      const limitError=setLimit();
      if(limitError)return {text:limitError,reveal:()=>focus(special,limit)};
      for(const key of ['assessment','commission']){
        const v=key==='assessment'?f.assessment:a.commission;
        if(submission?!v:!Object.hasOwn(changes,key))continue;
        const reason=!D.documentsComplete(v)?'Укажите место выдачи каждого документа.':
          (key!=='commission'||!submission)&&!M.assessed(v)?'Заполните восемь шкал и обе координаты взглядов.':'';
        if(reason)return {text:(key==='commission'?'Комиссия. ':'Самооценка. ')+reason,reveal:()=>{show(key);focus(review);}};
      }
      return null;
    }
    return {validate,patch:()=>changes,saved:()=>{changes={};},refreshLimit,destroy:()=>kit?.destroy?.(),busy:()=>busy>0,
      review:()=>{show('assessment');focus(review);},loadout:()=>focus(loadout),plan:()=>sc};
  }
  function mount(host,record,opts){
    let view;
    async function read(){
      host.replaceChildren(el('p','muted','Открываем личное дело…'));
      try{
        const {application:a,version,scenarios}=await opts.request('/api/admin/evo/file?accountId='+record.accountId);
        if(!host.isConnected)return;
        if(!a||a.accountId!==record.accountId||version!==record.version||(record.applicationId&&a.id!==record.applicationId))
          throw Error('Лист обновился. Загрузите актуальную версию.');
        view=build(host,record,opts,a,scenarios);
      }catch(e){
        if(!host.isConnected)return;
        host.replaceChildren(el('p','ev-warning',e.message||'Анкета недоступна.'),button('Повторить',read));
      }
    }
    read();
    return {validate:()=>view?.validate(),patch:()=>view?.patch(),saved:()=>view?.saved(),refreshLimit:()=>view?.refreshLimit(),busy:()=>view?.busy()};
  }
  window.PPKPersonFile=Object.freeze({mount,submission:(host,a,scenarios,mark)=>build(host,{profile:a.form},{submission:true,mark},a,scenarios)});
})();

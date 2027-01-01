// A draft belongs to this browser and one operator. Guest tickets are bearer
// secrets. They never enter URLs, the roster, the DOM of the room or logs.
(() => {
  'use strict';
  const M=window.PPKEnrollment,Q=window.PPKQualifications,I=window.PPKInventoryModel;
  const D=window.PPKQualificationData;
  const paths=[
    ['origin','Раса',['race']],['identity','Основное',['discord','name','callSign','artificial','age','height','weight','build','carry']],
    ['story','Сценарий',['scenario','scenarioText']],['temper','Характер',['character']],['career','Специальность',['specialties','specialty']],
    ['survey','Оценки',['assessment']],['kit','Инвентарь',['inventory','equipment']],['other','Дополнительно',['extra','quotes','music','images']],
    ['life','Биография',['bio']],['face','Облик',['portrait','appearance']],['check','Проверка',[]]
  ];
  const last=paths.length-1,validTicket=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
  function ticket(){
    return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
  }
  function el(tag,css='',text){
    const n=document.createElement(tag);if(css)n.className=css;
    if(text!=null)n.textContent=text;return n;
  }
  function button(text,fn,css='en-btn'){
    const n=el('button',css,text);n.type='button';n.onclick=fn;return n;
  }
  const link=(text,fn)=>button(text,fn,'en-link');
  const tip=text=>el('p','en-tip',text);
  const cue=name=>window.EvoCue?.(name);
  const species=[
    ['Человек','#93eab4','Родился на острове. За спиной — дом, ремесло и люди, к которым хочется вернуться.'],
    ['Айсум','#6febff','Айсум изменил ваше тело. Что он подарил вам и чем за это пришлось заплатить?'],
    ['Искусственный','#d7dde4','Вас создали в мастерской или лаборатории. Чьё задание вы выполняете теперь?']
  ];
  // Three engraved busts, drawn on the same scan grid as the network icons.
  const silhouettes=[
    ['M23 60V49L26 46 32 44 38 41V35L34 31 33 25H31V19H33V14L38 9H47L53 14V19H55V25H53L51 32 48 35V41L56 45 63 48V60Z',
     'M33 22V14L38 9H47L53 14V21H50V18L47 15L42 18L36 19V23ZM38 36L43 38L48 35V40L44 46L38 41ZM23 60V49L32 44L42 53V60ZM63 60V49L55 45L48 51L47 60Z',
     'M36 23H40M46 23H50M42 24V28H44M40 31H46M28 52L35 55M57 52L51 55M42 59V53L48 46'],
    ['M22 60V52L25 48L37 42V35L31 31L29 21L25 4L37 15L43 12L49 15L61 4L57 21L55 31L49 35V42L61 48L64 52V60Z',
     'M26 6L34 16L30 20ZM60 6L52 16L56 20ZM29 20L40 14L33 24L39 26L35 31L30 27ZM57 20L46 14L53 24L47 26L51 31L56 27ZM37 36L43 39L49 36L43 45ZM22 60V51L36 44L40 54V60ZM64 60V51L50 44L46 54V60Z',
     'M34 22L40 24M52 22L46 24M38 23V26M48 23V26M41 30H45L43 32ZM35 29L25 27M35 32L24 35M51 29L61 27M51 32L62 35M30 46L27 41M56 46L59 41M40 57H46'],
    ['M22 60V51L29 45H35V40L32 37V30H29V20H32V14L38 8H48L54 14V20H57V30H54V37L51 40V45H57L64 51V60Z',
     'M32 17L38 11H48L54 17V21H32ZM32 30H54V37L49 41H37L32 37ZM36 42H50V47H36ZM23 52L30 46L35 53V60H23ZM63 52L56 46L51 53V60H63Z',
     'M35 25H51M37 33V37M40 33V37M43 33V37M46 33V37M49 33V37M36 48L43 52L50 48M43 8V4M30 42H26V25M56 42H60V25M40 55H46']
  ];
  function seal(index){
    const n=el('span','en-avatar');n.setAttribute('aria-hidden','true');
    const [frame,surface,detail]=silhouettes[index];
    n.innerHTML='<svg viewBox="0 0 86 72" fill="none" stroke="currentColor"><circle cx="43" cy="33" r="31" opacity=".36" stroke-dasharray=".6 2"/><circle cx="43" cy="33" r="29" opacity=".52" stroke-width=".34" stroke-dasharray="31 5 4 5.55"/><path d="M5 33H16M70 33H81M6 31V35M80 31V35M41 67H45" opacity=".8"/><g shape-rendering="crispEdges"><path fill="currentColor" fill-opacity=".08" d="'+frame+'"/><path fill="currentColor" stroke="none" opacity=".47" d="'+surface+'"/><path d="'+detail+'" stroke-width="1.25"/></g></svg>';
    return n;
  }
  function dialog(host,title){
    const box=el('dialog','en-dialog'),head=el('div','en-tools'),name=el('h2','',title);
    box.setAttribute('aria-label',title);
    head.append(name,button('Закрыть',()=>box.close(),'en-link'));box.append(head);
    host.append(box);box.addEventListener('close',()=>box.remove(),{once:true});
    return box;
  }
  function picture(src,alt){
    const img=el('img');img.alt=alt;img.loading='lazy';img.decoding='async';
    if(typeof src==='string'&&src.startsWith('data:image/webp;base64,'))img.src=src;
    return img;
  }
  function illustration(host,src,alt){
    const tile=button('',()=>{
      const zoom=dialog(host,alt);
      zoom.classList.add('en-zoom');
      const viewport=el('div','en-zoom-view'),full=picture(src,alt);
      full.loading='eager';
      const size=button('',event=>{
        const area=full.getBoundingClientRect();
        const x=event.detail?(event.clientX-area.left)/area.width:.5;
        const y=event.detail?(event.clientY-area.top)/area.height:.5;
        const actual=size.getAttribute('aria-pressed')!=='true';
        size.setAttribute('aria-pressed',String(actual));
        viewport.scrollLeft=actual?x*full.width-viewport.clientWidth/2:0;
        viewport.scrollTop=actual?y*full.height-viewport.clientHeight/2:0;
      },'en-zoom-size');
      size.setAttribute('aria-label','Исходный размер');
      size.setAttribute('aria-pressed','false');
      size.append(full);viewport.append(size);zoom.append(viewport);zoom.showModal();
    },'en-illustration');
    tile.append(picture(src,alt));
    tile.setAttribute('aria-label','Увеличить · '+alt);
    tile.setAttribute('aria-haspopup','dialog');
    return tile;
  }
  function musicText(value){
    const body=el('p','en-prose');
    for(const text of value.split(/(https:\/\/[^\s<>"«»]+)/giu)){
      let url;
      try{url=new URL(text);}catch{}
      if(url?.protocol==='https:'&&!url.username&&!url.password){
        const a=el('a','en-link',text);
        a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';
        body.append(a);
      }else body.append(text);
    }
    return body;
  }
  function report(host,f,scenario,commission,character=null){
    const box=el('div','en-report'),card=el('div','en-card'),bio=el('div','en-card-copy');
    const summary=el('div','en-post'),facts=el('dl','en-facts');
    const archived=scenario?.id==='legacy';
    host.append(box);box.append(card);
    card.append(f.portrait?illustration(host,f.portrait,'Портрет конвоира'):seal(Math.max(0,species.findIndex(x=>x[0]===f.race))),bio);
    const title=[f.name,f.callSign&&f.callSign!==f.name?'«'+f.callSign+'»':''].filter(Boolean).join(' ');
    bio.append(el('div','en-tag','Программа «Объединение»'+(archived?' · Из архива':'')),el('h2','',title||'Имя пока не указано'),summary,facts);
    if(f.role&&f.role!==D.title(f.specialties)){
      summary.append(el('strong','',f.role));
      const names=D.lookup(f.specialties).map(x=>x.name);
      if(names.length)summary.append(tip(names.join(' · ')));
    }else if(f.specialties?.length)Q.summary(summary,f.specialties);
    for(const [label,value] of [
      ['Происхождение',[f.race,f.race==='Искусственный'?f.artificial:''].filter(Boolean).join(' · ')],
      ['Возраст',f.age],['Рост и вес',[f.height?f.height+' см':'',f.weight?f.weight+' кг':''].filter(Boolean).join(' / ')],
      ['Телосложение',f.build],['Нагрузка',f.carry?f.carry+' кг':''],
      ['Сценарий',archived?'':scenario?.title||(f.scenario==='custom'?'Свой сценарий':'')],
      ['Диагностика',character?(character.neuro?'НейроЧД · Точная':'По ощущениям'):''],
      ['Discord',f.discord]
    ]){
      if(value!==''&&value!=null)facts.append(el('dt','',label),el('dd','',value));
    }
    const block=(label,content,open=false)=>{
      const part=el('details','en-part');part.open=open;
      part.append(el('summary','',label),content);box.append(part);
    };
    const prose=(label,text)=>{if(text?.trim())block(label,el('p','en-prose',text));};
    if(character){
      const status=el('div','en-current'),service=window.PPKCrew.service(character);
      if(f.inventory){
        const supplies=el('dl','en-facts en-supplies');
        const kg=n=>(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:3});
        if(!f.inventory.locked)supplies.append(el('dt','','При себе'),el('dd','',kg(I.measure(f.inventory).total)+' из '+kg(f.inventory.limit)+' кг'));
        for(const entry of f.inventory.wallet.filter(x=>x.amount||x.id==='talon'||x.id==='credits')){
          supplies.append(el('dt','',entry.name),el('dd','',entry.amount.toLocaleString('ru-RU')));
        }
        service.append(supplies);
      }
      status.append(window.PPKCrew.needs(character.needs),service);
      block('Состояние и служба',status);
    }
    prose('Начало пути',[!archived&&scenario?.bonus,f.scenarioText].filter(Boolean).join('\n\n'));
    prose('Специальность',f.specialty);
    prose('Характер',f.character);
    prose('Биография',f.bio);prose('Внешность',f.appearance);
    const own=D.complete(f.assessment),checked=D.complete(commission);
    if(own||checked){
      const chart=el('div','en-chart');
      block(checked?(own?'Самооценка и комиссия':'Оценка комиссии'):'Самооценка',chart,checked&&!character);
      Q.compare(chart,own?f.assessment:commission,own&&checked?commission:null);
    }
    if(f.inventory){
      const kit=el('div','en-stores'),wallet=f.inventory.wallet.filter(x=>x.amount);
      if(f.inventory.locked)kit.append(tip('Инвентарь заблокирован.'));
      if(wallet.length)kit.append(el('p','',wallet.map(x=>x.name+' × '+x.amount).join('   ·   ')));
      if(!f.inventory.items.length&&!f.inventory.locked)kit.append(tip('Без вещей'));
      if(!f.inventory.locked)for(const row of f.inventory.items)kit.append(el('p','',[row.name+' × '+row.qty,I.mass(row)+' г',row.w+'×'+row.h,I.slotLabel(f.inventory,row),I.portionLabel(row),row.note].filter(Boolean).join(' · ')));
      block('Снаряжение и талоны',kit);
    }
    prose('Транспорт и оборудование',f.equipment);
    prose('Дополнительно',f.extra);
    prose('Цитаты',f.quotes);
    if(f.music?.trim())block('Музыкальная тема',musicText(f.music));
    if(f.images?.length){
      const gallery=el('div','en-gallery');
      f.images.forEach((src,i)=>gallery.append(illustration(host,src,'Изображение '+(i+1))));
      block('Изображения',gallery);
    }
  }
  function call(api,path,body){
    if(!api)return Promise.reject(new Error('Для связи с комиссией откройте сетевую версию комнаты.'));
    // Both submit and the receipt can include the portrait and four images.
    const limit=path==='submit'?180000:path==='status'?60000:30000;
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),limit);
    const opts={signal:ctl.signal};
    if(body!==undefined)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return api.request('enrollment/'+path,opts).finally(()=>clearTimeout(timer));
  }
  const message=e=>e.name==='AbortError'?'Нет подтверждения от сервера. Проверьте статус анкеты.':e.message;
  const uncertain=e=>!e.status||e.status<400||e.status===408||e.status>=500;
  async function dossier(host,api,character){
    const modal=dialog(host,'Личное дело'),loading=tip('Чтение ЧД…');
    modal.classList.add('en-record');modal.append(loading);modal.showModal();
    try{
      const {application:a}=await call(api,'mine');
      if(!modal.open||!modal.isConnected)return;
      if(a&&a.accountId!==character.accountId){loading.textContent='Аккаунт изменился. Откройте личное дело заново.';return;}
      loading.remove();
      if(a?.comment)modal.append(el('p','en-alert','Комиссия\n'+a.comment));
      report(modal,M.currentForm(character,a),a?.scenario,a?.commission,character);
    }catch(e){loading.textContent=message(e);modal.append(loading);}
  }
  // Persist the small text snapshot synchronously, including on the last keystroke.
  // The potentially large portrait and gallery are only rewritten when changed.
  function notebook(operatorId,mark){
    const key='ppk.evo.enrollment.1.'+(operatorId||'guest');
    let stamp='',photos='',dirty=false,photosDirty=false,conflict=false,current;
    function warn(message){mark.dataset.problem='1';mark.textContent=message;}
    function label(){
      const pre=operatorId?'Черновик':'Гость';
      delete mark.dataset.problem;
      mark.textContent=pre+' · сохранено на устройстве';
    }
    function load(){
      let ready;
      try{
        stamp=localStorage.getItem(key)||'';
        if(stamp){
          ready=JSON.parse(stamp);
          if(!ready?.form||typeof ready.form!=='object')throw Error('Missing draft');
          photos=ready.photos||'';
          if(photos){
            const set=JSON.parse(localStorage.getItem(key+'.'+photos)||'null');
            if(!set||!Array.isArray(set.images)||typeof set.portrait!=='string')throw Error('Missing photos');
            Object.assign(ready.form,{images:set.images,portrait:set.portrait});
          }
          label();
        }else{
          mark.textContent=(operatorId?'':'Гость · ')+'автосохранение в браузере';
          const old=JSON.parse(sessionStorage.getItem('ppk.evo.draft.1.'+(operatorId||'guest'))||'null');
          if(old)ready={form:{name:old.name,callSign:old.callSign,bio:old.bio}};
        }
      }catch{
        // Never allow an empty/new form to silently replace unreadable data.
        conflict=true;
        if(!ready?.form)ready=null;
        warn('Не удалось прочитать весь черновик. Перезапись остановлена.');
      }
      const record={step:0,ticket:ticket(),version:0,status:'',comment:'',...ready};
      if(!validTicket(record.ticket))record.ticket=ticket();
      record.form={...M.blank(),...ready?.form};delete record.photos;
      if(!Number.isInteger(record.step)||record.step<0||record.step>last)record.step=0;
      current=record;return record;
    }
    function save(photoChange=false,verify=false){
      dirty=true;
      photosDirty=photosDirty||photoChange;
      let added='';
      try{
        if(conflict)return false;
        if((localStorage.getItem(key)||'')!==stamp){
          conflict=true;
          warn('Черновик изменён в другой вкладке. Здесь сохранение остановлено.');
          return false;
        }
        const {images,portrait,...form}=current.form;
        let next=photos;
        if(photosDirty||verify||!photos){
          const data=images?.length||portrait?JSON.stringify({images,portrait}):'';
          if(!data)next='';
          else if(!photos||localStorage.getItem(key+'.'+photos)!==data){
            next=added=ticket().slice(0,20);
            localStorage.setItem(key+'.'+next,data);
            if(localStorage.getItem(key+'.'+next)!==data)throw Error('Photo write failed');
          }
        }
        const text=JSON.stringify({...current,form,photos:next});
        localStorage.setItem(key,text);stamp=text;
        added='';
        if(verify&&localStorage.getItem(key)!==text)throw Error('Draft write failed');
        if(photos&&photos!==next)try{localStorage.removeItem(key+'.'+photos);}catch{}
        photos=next;label();dirty=photosDirty=false;
        return true;
      }catch{
        if(added)try{localStorage.removeItem(key+'.'+added);}catch{}
        warn('Не сохранено. Разрешите хранение данных или освободите место.');
        return false;
      }
    }
    function forget(){
      if((localStorage.getItem(key)||'')!==stamp)return false;
      localStorage.removeItem(key);
      if(photos)localStorage.removeItem(key+'.'+photos);
      sessionStorage.removeItem('ppk.evo.draft.1.'+(operatorId||'guest'));
      stamp=photos='';dirty=photosDirty=conflict=false;
      return true;
    }
    return {load,save,forget,unsaved:()=>dirty};
  }
  function mount(host,{operatorId,operator,api,signin,preview,refresh}){
    const root=el('section','enroll'),cap=el('div','en-cap'),stage=el('div','en-space');
    const rail=el('nav','en-rail'),well=el('div','en-well'),foot=el('div','en-foot');
    const mark=el('div','en-save'),feedback=el('div','en-feedback');
    const cache=notebook(operatorId,mark);
    const draftKey='enroll.'+(operatorId||'guest');
    function clearItem(){try{localStorage.removeItem('ppk.item.'+draftKey);}catch{}}
    let book=cache.load(),f=book.form,cfg=M.defaults,online=false;
    let active=true,kit=null,work=null,waiting=false,uploading=false,checking=false;
    let guidance=null,nav=[],checkingErrors=false;
    const locked=()=>['pending','accepted'].includes(book.status);
    // Older builds stored only "attempt" before the first POST.
    const outstanding=()=>!locked()&&(book.unconfirmed??(book.attempt&&!book.status));
    const scenario=()=>cfg.scenarios.find(s=>s.id===f.scenario);
    const ready=()=>active&&root.isConnected;
    const changeColor=()=>{document.body.dataset.species=f.race||'';};
    const save=(images=false)=>cache.save(images);
    const denied=msg=>{feedback.textContent=msg;cue('error');};
    const owner=operatorId?operator:'Гость';
    const settings=link('Черновик',options);
    const receipt=link('Проверить статус',()=>status(true));
    const title=el('strong','','Программа «Объединение»');
    cap.append(title,mark,settings,link(operatorId?'Сменить аккаунт':'Уже есть аккаунт?',login));
    rail.setAttribute('aria-label','Разделы анкеты');feedback.setAttribute('role','alert');
    root.append(cap,stage,foot);stage.append(rail,well);host.append(root);
    for(const [i,[,name]] of paths.entries()){
      const tab=button(name,()=>jump(i),'');nav.push(tab);rail.append(tab);
    }
    // Files carry only form fields. They never grant access to an application
    // or change the ticket, account, version or commission decision.
    function backupControls(box){
      const row=el('div','en-row'),file=el('input'),note=el('div','en-danger');
      note.setAttribute('role','alert');
      file.type='file';file.accept='.json,application/json';file.hidden=true;
      const download=button('Скачать копию',()=>{
        const data=JSON.stringify({format:'ppk-draft-1',form:f});
        const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
        const a=el('a');a.href=url;a.download='EVO-5-draft.json';
        box.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      });
      const restore=button('Загрузить копию',()=>file.click());
      file.onchange=async()=>{
        const input=file.files?.[0];file.value='';
        if(!input)return;
        const current=book;
        let next;
        try{
          if(input.size>2*1024*1024)throw Error();
          const data=JSON.parse(await input.text());
          const form=data.form,blank=M.blank();
          if(data.format!=='ppk-draft-1'||!form||Object.keys(form).length!==Object.keys(blank).length)throw Error();
          // Incomplete drafts are allowed. Validate types before rendering.
          for(const [key,value] of Object.entries(blank)){
            if(['age','height','weight','carry'].includes(key)){
              if(form[key]!==''&&!Number.isFinite(form[key]))throw Error();
            }else if(typeof value==='string'&&typeof form[key]!=='string')throw Error();
          }
          if(!Array.isArray(form.specialties)||!form.specialties.every(id=>D.skills.some(s=>s.id===id))||
            !Array.isArray(form.images)||form.images.length>4||!form.images.every(M.isImage)||
            (form.portrait&&!M.isImage(form.portrait))||I.validate(form.inventory))throw Error();
          next={...form,assessment:D.normalize(form.assessment)};
          updateSeedGrant(next);
          if(M.validate(next,cfg).form)throw Error();
        }catch{note.textContent='Не удалось прочитать копию EVO-5. Черновик не изменён.';return;}
        if(!ready()||!box.open||current!==book||locked())return;
        if(waiting||checking||uploading||kit?.editing?.()){
          note.textContent='Завершите текущую операцию и повторите загрузку.';return;
        }
        if(!confirm('Заменить поля текущего черновика данными из файла? Анкета не будет отправлена.'))return;
        const previous={...book,localEdits:!!book.localEdits};
        book.form=next;book.step=next.race?last:0;book.manual=next.carry!==M.carry(next);
        book.sceneMarks=[];book.localEdits=true;
        if(!cache.save(true,true)){
          Object.assign(book,previous);note.textContent='Сохранение недоступно. Текущие поля не изменены.';return;
        }
        f=next;box.close();draw();feedback.textContent='Копия загружена. Проверьте поля перед отправкой.';
      };
      download.classList.add('en-main');
      row.append(download,restore,file);
      box.append(row,tip('Копия содержит тексты, оценки, вещи и изображения. Секретный ключ в файл не входит.'),note);
    }
    function options(){
      const box=dialog(root,locked()?'Копия анкеты':'Черновик анкеты');
      box.classList.add('en-draft');
      if(!locked())box.append(tip('Черновик хранится в этом браузере. Чтобы сохранить его отдельно, скачайте копию.'));
      if(!locked())backupControls(box);
      if(!operatorId){
        if(book.status||book.attempt){
          const code=el('input');code.readOnly=true;code.type='password';code.value=book.ticket;code.autocomplete='off';
          code.setAttribute('aria-label','Секретный ключ');
          const actions=el('div','en-row en-key-actions');
          const notice=el('div','en-tip');notice.setAttribute('role','status');
          const show=link('Показать',()=>{code.type=code.type==='password'?'text':'password';show.textContent=code.type==='text'?'Скрыть':'Показать';});
          const cp=link('Скопировать ключ',async()=>{
            try{await navigator.clipboard.writeText(code.value);notice.textContent='Ключ скопирован.';}
            catch{
              code.type='text';show.textContent='Скрыть';code.focus();code.select();
              notice.textContent='Ключ выделен. Нажмите Ctrl+C или выберите «Копировать» в меню выделения.';
            }
          });
          actions.append(code,show,cp);
          box.append(el('h3','','Ключ анкеты'),tip((book.status?'':'Для отправки ключ не нужен. Он заработает, когда комиссия получит анкету. ')+
            'Сохраните его для доступа с другого устройства. Никому его не передавайте.'),actions,notice);
        }else box.append(tip('Для отправки ключ не нужен. После отправки сохраните его здесь, чтобы открыть анкету на другом устройстве.'));
        const recovery=el('details','en-recovery');
        recovery.append(el('summary','','Восстановить отправленную анкету по ключу'));
        const restore=el('input'),label=el('label','en-field','Ключ из другого браузера или с другого устройства');
        restore.autocomplete='off';restore.spellcheck=false;restore.type='password';restore.placeholder='Секретный ключ отправленной анкеты';
        label.append(restore);
        const err=el('div','en-danger');err.setAttribute('role','alert');
        const go=button('Восстановить',async()=>{
          const key=restore.value.trim().toLowerCase();
          if(!validTicket(key)){err.textContent='Нужно 64 знака. Проверьте ключ.';return;}
          if(waiting||checking)return;
          go.disabled=waiting=true;err.textContent='Запрос к станции…';
          try{
            const {application:a}=await call(api,'status',{ticket:key});
            if(!ready()||!box.open)return;
            if(!a){err.textContent='Не удалось найти анкету по этому ключу.';return;}
            if(!confirm('Заменить местный черновик отправленной анкетой «'+(a.form.name||a.form.callSign)+'»? Несохранённые на сервере правки будут потеряны.')){err.textContent='';return;}
            clearItem();book.ticket=key;box.close();adopt(a,true);
          }catch(e){err.textContent=message(e);}
          finally{go.disabled=waiting=false;}
        });
        recovery.append(label,go,err);box.append(recovery);
      }else box.append(tip('Личная запись · '+owner+'. Статус отправленной анкеты доступен при входе на любом устройстве.'));
      const remove=link('Удалить местную копию',()=>{
        if(waiting||checking||uploading)return;
        if(!confirm('Удалить черновик и изображения из браузера? Отправленная анкета останется у комиссии. Гостю для восстановления понадобится секретный ключ.'))return;
        try{
          if(!cache.forget())throw Error('Копия изменилась в другой вкладке.');
          clearItem();box.close();book=cache.load();f=book.form;draw();if(operatorId)status();
        }catch(e){remove.textContent=e.message;}
      });
      remove.classList.add('en-remove');
      box.append(remove);box.showModal();
    }
    function login(){
      if(!discard())return;
      const box=dialog(root,operatorId?'Сменить аккаунт':'Войти в EVO-5');
      box.append(tip('Используйте логин и пароль, полученные у мастера. Для заполнения анкеты достаточно гостевого доступа.'));
      signin(box);box.showModal();
    }
    function discard(){
      if(waiting||uploading){denied('Дождитесь окончания операции.');return false;}
      return !cache.unsaved()||confirm('Последние изменения не сохранились в браузере. Всё равно выйти?');
    }
    function provision(){
      f.inventory=I.withEvo(f.inventory,f.specialties.includes('evoadmin'));
    }
    // A saved or imported pre-v5 draft can have the old wallet even if the
    // bundled and remote rules already agree. Leave all packed items intact.
    function updateSeedGrant(form){
      if(form.scenario!=='seed'||locked())return false;
      const plan=cfg.scenarios.find(s=>s.id==='seed'&&s.active);
      if(!plan)return false;
      const wallet=I.start(form.inventory.limit,plan.grants,plan.locked).wallet;
      if(JSON.stringify(wallet)===JSON.stringify(form.inventory.wallet))return false;
      form.inventory={...form.inventory,wallet};
      return true;
    }
    function syncMarks(plan=scenario()){
      const marks=new Set(f.assessment.marks);
      if(plan?.license){marks.add('driving');marks.add('vehicle');}
      if(plan?.locked||plan?.id==='courier')for(const id of D.transportIds)marks.delete(id);
      if(!f.specialties.includes('pilot')){
        marks.delete('titan');
        if(!f.assessment.documents?.piloting?.fake)marks.delete('piloting');
      }
      if(plan?.locked)marks.delete('property');
      f.assessment=D.normalize({...f.assessment,marks:[...marks]});
    }
    function restoreDraft(){
      if(locked())return;
      if(f.scenario==='neuro'){
        f.scenario='';
        if(!f.assessment.marks.includes('implant'))f.assessment.marks.push('implant');
        book.sceneMarks=[];book.step=2;book.movedNeuro=true;
      }
      f.inventory=I.upgrade(f.inventory);
      syncMarks();provision();
    }
    function resetBag(plan=scenario()){
      const before=f.inventory;
      f.inventory=I.start(Math.round((Number.isFinite(f.carry)&&f.carry>=1&&f.carry<=200?f.carry:22)*1000),plan?.grants||{},!!plan?.locked);
      if(!plan?.locked&&before?.items)f.inventory.items=before.items;
      provision();
    }
    function problems(){if(!locked())provision();return M.validate(f,cfg);}
    function updateRail(errors=problems()){
      paths.forEach(([,name,fields],i)=>{
        const tab=nav[i],bad=i===last?Object.keys(errors).length:fields.some(k=>errors[k]);
        const optional=i===7&&!f.extra&&!f.quotes&&!f.music&&!f.images?.length;
        if(i===book.step)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');
        tab.toggleAttribute('data-filled',!bad&&!optional);tab.toggleAttribute('data-missing',!!bad&&checkingErrors);
        tab.setAttribute('aria-label',name+(optional?' · по желанию':bad?' · не заполнено':' · готово'));
      });
    }
    function changed(images=false){
      if(!ready())return;
      if(outstanding()||book.status==='revision')book.localEdits=true;
      feedback.textContent='';save(images);clearTimeout(pendingValidation);pendingValidation=setTimeout(updateRail,170);
    }
    function jump(i){
      if(uploading||waiting){denied('Дождитесь окончания операции.');return;}
      if(kit?.editing?.()){denied('Сначала сохраните предмет или отмените его редактирование.');return;}
      if(i<0||i>last||locked()||i===book.step)return;
      if(!f.race&&i)return;
      const prev=book.step;
      book.step=i;save();draw(true);cue(i<prev?'back':prev===0?'select':'next');
    }
    function next(){
      const errors=problems(),fields=paths[book.step][2],bad=fields.find(k=>errors[k]);
      if(bad){
        checkingErrors=true;updateRail(errors);
        const input=work.querySelector('[name="'+bad+'"]');
        if(bad==='artificial'&&input?.parentNode?.parentNode?.hidden)work.querySelector('.en-types button')?.focus();
        else if(input){input.setAttribute('aria-invalid','true');input.focus();}
        denied(errors[bad]);return;
      }
      jump(book.step+1);
    }
    function adopt(a,force=false){
      if(!force&&book.id===a.id&&book.version>=a.version)return;
      if(a.status!=='revision')clearItem();
      book.version=a.version;book.id=a.id;book.status=a.status;book.comment=a.comment||'';
      book.login=a.login;book.updatedAt=a.updatedAt;book.commission=a.commission;book.snapshot=a.scenario;
      book.attempt=true;book.unconfirmed=false;book.localEdits=false;
      f=book.form={...M.blank(),...a.form};book.step=last;
      book.manual=f.carry!==M.carry(f);
      if(a.status==='revision'){
        const s=scenario();
        if(s?.locked&&f.inventory.items.some(i=>i.slot!=='base'))f.scenario='';
        if(s&&f.scenario)resetBag();
        book.sceneMarks=a.scenario?.license?['driving','vehicle']:[];restoreDraft();
      }
      save(true);draw();
      if(a.status==='accepted'&&operatorId)refresh();
    }
    function confirmed(a){
      return a&&typeof a.id==='string'&&Number.isInteger(a.version)&&a.version>0&&
        ['pending','accepted','revision'].includes(a.status)&&a.form&&
        typeof a.form.bio==='string'&&typeof a.form.character==='string'&&
        Array.isArray(a.form.images)&&a.form.inventory&&Array.isArray(a.form.inventory.items);
    }
    // A previous client did not flag edits made after a failed upload.
    // Do not silently adopt a different server copy over such a draft.
    function olderEdits(a){
      if(!book.attempt||book.unconfirmed!==undefined||locked())return false;
      const remote={...M.blank(),...a.form};
      return Object.keys(f).some(key=>JSON.stringify(f[key])!==JSON.stringify(remote[key]));
    }
    // Only an explicit empty reply or the same revision permits another POST.
    // Timeouts, malformed JSON and stale responses are never proof of absence.
    async function reconcile(visible,interactive=visible){
      const current=book,key=book.ticket;
      const response=await call(api,'status',{ticket:operatorId?undefined:key,id:book.id,version:book.version});
      if(!ready()||book!==current||key!==book.ticket)return false;
      const {application:a,unchanged}=response;
      if(unchanged===true&&book.id&&book.version>0){
        if(visible)feedback.textContent=outstanding()?'Правки не получены. Отправьте ещё раз.':'Статус прежний';
        return book.status==='revision';
      }
      if(a===null){
        if(visible)feedback.textContent='Анкета не найдена у комиссии. Черновик остался здесь.';
        return !book.id;
      }
      if(!confirmed(a))throw Error('Не удалось проверить статус анкеты.');
      if(a.id===book.id&&a.version<=book.version)return false;
      if(!locked()&&(book.localEdits||olderEdits(a)||cache.unsaved()||(!book.status&&!book.attempt&&book.step>0))){
        if(!interactive||!confirm('У комиссии уже есть анкета. Открыть её вместо местных правок? Для сохранения правок сначала скачайте копию черновика.')){
          feedback.textContent='У комиссии есть анкета. Сохраните местные правки и проверьте статус.';
          if(!foot.contains(receipt))foot.append(receipt);
          return false;
        }
      }
      adopt(a);
      if(visible)feedback.textContent='Статус обновлён';
      return false;
    }
    async function status(visible=false,interactive=visible){
      if(!api&&visible){denied('Для проверки статуса откройте сетевую версию комнаты.');return;}
      if(waiting||checking||!api||!active||uploading)return;
      checking=true;
      if(visible)feedback.textContent='Проверяю статус…';
      try{await reconcile(visible,interactive);}
      catch(e){
        if(ready()&&(visible||locked()||outstanding()))feedback.textContent=uncertain(e)?
          'Нет ответа от комиссии. Повторите проверку, когда появится связь.':message(e);
      }finally{checking=false;}
    }
    async function config(){
      try{
        const latest=await call(api,'config');
        if(!ready())return;
        if(!Array.isArray(latest?.scenarios)||!latest.scenarios.length)throw Error('Нет сценариев');
        const rules=s=>JSON.stringify([s?.id,s?.grants,!!s?.locked,!!s?.license]);
        const old=rules(scenario()),previousVersion=cfg.version;cfg=latest;online=true;
        const changed=old!==rules(scenario());
        if(!locked()&&changed){
          if(!scenario()?.locked||!f.inventory?.items?.some(i=>i.slot!=='base')){syncMarks();resetBag();save();}
          else {f.scenario='';resetBag();save();}
        }else if(updateSeedGrant(f))save();
        if(!locked()&&((book.step===2&&previousVersion!==latest.version)||book.step===last||([5,6].includes(book.step)&&changed))&&!well.contains(document.activeElement)){
          // A parallel status request may already have reported a network error.
          const notice=feedback.textContent;
          draw();
          if(notice)feedback.textContent=notice;
        }
        else {guidance?.();updateRail();}
      }catch{online=false;}
    }
    async function submit(){
      if(waiting||uploading||locked())return;
      if(checking){denied('Дождитесь проверки статуса заявки и повторите отправку.');return;}
      if(!api){denied('Здесь доступен только черновик. Для отправки откройте сетевую версию комнаты.');return;}
      if(Object.keys(problems()).length){draw();return;}
      const saveError='Не удалось сохранить черновик. Скачайте копию через «Черновик» перед выходом.';
      if(!cache.save(false,true)){denied(saveError);return;}
      if(navigator.onLine===false){denied('Нет сети. Черновик сохранён. Отправьте анкету после подключения.');return;}
      if(!online){
        denied('Подключаюсь к станции…');await config();
        if(online)feedback.textContent='Правила обновлены. Проверьте анкету и подтвердите отправку.';
        else denied('Станция недоступна. Черновик сохранён, повторите позже.');
        return;
      }
      waiting=true;
      cap.inert=stage.inert=true;
      const controls=foot.querySelectorAll('button');
      for(const control of controls)control.disabled=true;
      let slow;
      const unknown='Черновик сохранён. Нет подтверждения. Проверьте статус после подключения.';
      try{
        if(outstanding()){
          feedback.textContent='Проверяю предыдущую отправку…';
          try{if(!await reconcile(true))return;}
          catch(e){denied(uncertain(e)?unknown:message(e));return;}
        }
        // Keep the original guest ticket, version and attachments even across
        // a reload while the response is in flight.
        book.attempt=true;book.unconfirmed=true;book.localEdits=false;
        if(!cache.save(false,true)){denied(saveError);return;}
        feedback.textContent='Черновик сохранён. Передаю анкету…';
        slow=setTimeout(()=>{if(ready())feedback.textContent='Передача продолжается. Жду ответа до трёх минут.';},15000);
        // A signed-in draft must never be resubmitted as a guest if the session expires.
        const result=await call(api,'submit',{ticket:operatorId?undefined:book.ticket,form:f,version:book.version,configVersion:cfg.version});
        if(!ready())return;
        if(!confirmed(result?.application))throw Error('Не получено подтверждение');
        adopt(result.application,true);cue('submit');
      }catch(e){
        if(!ready())return;
        clearTimeout(slow);
        if(uncertain(e)||e.status===409){
          if(navigator.onLine===false){denied(unknown);return;}
          feedback.textContent='Проверяю, получила ли комиссия анкету…';
          try{if(!await reconcile(true))return;}
          catch(checkError){denied(uncertain(checkError)?unknown:message(checkError));return;}
          if(uncertain(e)){
            denied('Получение не подтверждено. Черновик сохранён. Можно повторить отправку.');
            return;
          }
        }
        book.unconfirmed=false;save();
        if(e.status===409)await config();
        if(ready()&&!locked())denied(message(e));
      }finally{
        clearTimeout(slow);
        waiting=cap.inert=stage.inert=false;
        for(const control of controls)control.disabled=false;
        if(ready()&&!locked()&&book.attempt&&!foot.contains(receipt))foot.append(receipt);
      }
    }
    function heading(text,sub){
      const h=el('div','en-head'),title=el('h1','',text);
      title.tabIndex=-1;h.append(title);
      if(sub)h.append(tip(sub));work.append(h);return h;
    }
    function field(container,key,title,max,{big=false,wide=false,help='',hint='',onEdit,number=false,list=null,third=false,lines=4,value=f[key],custom=false}={}){
      const label=el('label','en-field'+(wide?' en-all':third?' en-third':''));
      const caption=el('span','',title);
      const input=el(list?'select':big?'textarea':'input');
      input.name=key;input.autocomplete='off';
      if(list){
        input.add(new Option('Выберите вариант',''));
        for(const v of list)input.add(new Option(v,v));
      }else if(number){
        input.type='number';input.inputMode=key==='age'?'numeric':'decimal';
        input.min=key==='age'?0:key==='carry'?1:.1;input.max=key==='carry'?200:2000;
        input.step=key==='age'?1:'any';
      }else if(max)input.maxLength=max;
      if(hint)input.placeholder=hint;
      if(big){input.rows=lines;input.spellcheck=true;input.lang='ru';}
      if(key==='discord'){input.autocapitalize='none';input.spellcheck=false;}
      input.value=value??'';
      const shell=el('span','en-frame');
      shell.append(input);
      shell.toggleAttribute('data-set',!!input.value);
      label.append(caption,shell);if(help)label.append(el('small','',help));
      input.addEventListener(list?'change':'input',()=>{
        const val=number&&input.value!==''?Number(input.value):input.value;
        input.removeAttribute('aria-invalid');shell.toggleAttribute('data-set',!!input.value);
        if(!custom)f[key]=val;
        onEdit?.(val);
        changed();
      });
      container.append(label);return input;
    }
    function choose(){
      heading('Выберите расу','С чего началась ваша история на острове?').classList.add('en-origin-title');
      const family=el('div','en-species');work.append(family);
      species.forEach(([name,color,description],i)=>{
        const pick=button('',()=>{
          if(f.race==='Искусственный')book.subtype=f.artificial;
          f.race=name;f.artificial=i===2?book.subtype||'':'';
          changeColor();jump(1);
        },'');
        pick.style.setProperty('--tone',color);
        pick.setAttribute('aria-label',name);
        pick.setAttribute('aria-pressed',String(f.race===name));
        const action=el('span','en-next',f.race===name?'Продолжить':'Выбрать');
        action.append(el('span','','→'));
        pick.append(el('span','en-id','0'+(i+1)),seal(i),el('strong','',name),el('span','en-desc',description),action);
        family.append(pick);
      });
      work.append(tip('Изменить выбор можно до отправки. Лист персонажа откроется после одобрения комиссии.'));
    }
    function identity(){
      heading('Основные сведения',f.race==='Айсум'?'Во что Айсум превратил ваше тело? Опишите особенности в разделе «Дополнительно».':
        f.race==='Искусственный'?'Возраст укажите с момента создания. Рост и вес — в рабочей комплектации.':'Как вас записать в реестре? Достаточно имени, прозвища или позывного.');
      const fields=el('div','en-fields');work.append(fields);
      if(f.race==='Искусственный'){
        const zone=el('section','en-classes'),options=el('div','en-types');
        const custom=!!f.artificial&&!M.types.includes(f.artificial);
        const initial=custom||(!f.artificial&&book.otherType)?'Другое':f.artificial;
        zone.append(el('strong','','Тип создания'),options);fields.append(zone);
        const other=field(zone,'artificial','Ваш вариант',80,{value:custom?f.artificial:'',hint:'Кем вас создали?'});
        const otherField=other.parentNode.parentNode;
        otherField.hidden=initial!=='Другое';
        const picks=[];
        M.types.forEach((value,i)=>{
          const type=button(value==='Биооружие'?'Био-оружие':value,()=>{
            book.otherType=value==='Другое';otherField.hidden=!book.otherType;
            f.artificial=book.otherType?other.value:value;
            picks.forEach((pick,j)=>pick.setAttribute('aria-pressed',String(i===j)));
            if(book.otherType)other.focus();
            changed();cue('select');
          },'en-btn');
          type.setAttribute('aria-pressed',String(initial===value));
          type.dataset.code='0'+(i+1);picks.push(type);options.append(type);
        });
      }
      field(fields,'discord','Ваш ник в Discord',64,{wide:true,hint:'@никнейм',help:'Ник автора анкеты. Его видит комиссия. По нему мастер свяжется с вами после проверки.'});
      field(fields,'name','ФИО, прозвище или наименование',96);
      field(fields,'callSign','Позывной',96,{hint:'Если есть'});
      field(fields,'age','Возраст, лет',0,{number:true,third:true});
      const limit=el('div','en-limit'),readout=el('b'),note=el('p');
      function recalc(){
        const computed=M.carry(f),kg=Number.isFinite(computed)?computed:22;
        readout.textContent=kg+' кг';
        note.textContent='Расчётная нагрузка в игре по росту, весу и телосложению. Если укажете другую, комиссия проверит ваш вариант.';
        if(!book.manual)carry.value=f.carry=kg;
        auto.hidden=!book.manual;resetBag();
      }
      field(fields,'height','Рост, см',0,{number:true,third:true,onEdit:recalc});
      field(fields,'weight','Вес, кг',0,{number:true,third:true,onEdit:recalc});
      field(fields,'build','Телосложение',0,{list:M.builds,onEdit:recalc});
      const carry=field(fields,'carry','Нагрузка, кг',0,{number:true,onEdit:()=>{
        book.manual=true;recalc();
      }});
      const auto=link('Вернуть расчёт',()=>{book.manual=false;recalc();changed();});
      recalc();limit.append(readout,note,auto);work.append(limit);
    }
    function stories(){
      heading('Выберите начало пути','Сценарий задаёт стартовые условия. Дополните их своей историей или выберите «Свой путь».');
      const grid=el('div','en-stories'),choices=el('div','en-list'),article=el('div','en-story');
      if(book.movedNeuro)work.append(tip('«Второй контур» перенесён в оценки. НейроЧД уже отмечена, выберите начало пути. Ваш текст сохранён.'));
      const plans=cfg.scenarios.filter(s=>s.active&&s.id!=='neuro');
      const hints={courier:'Новичок',depot:'Семья конвоиров',winter:'Без вещей',seed:'Два года',tribe:'Племя',veteran:'Бывалый',custom:'Авторский'};
      work.append(grid);grid.append(choices,article);
      const buttons=[];
      const shown=plans.find(s=>s.id===f.scenario)||plans[0];
      function commit(s){
        if(s.locked&&f.inventory.items.some(i=>i.slot!=='base')&&!confirm('В этом сценарии инвентарь заблокирован. Удалить выбранные предметы из анкеты?')){display(scenario()||plans[0]);return;}
        if(s.id===f.scenario){display(s);return;}
        const flags=f.assessment.marks;
        if((s.locked||s.id==='courier')&&flags.some(id=>D.transportIds.includes(id)&&!book.sceneMarks?.includes(id)||s.locked&&id==='property')&&!confirm('Этот сценарий исключает выбранный транспорт или жильё. Убрать несовместимые отметки?')){display(scenario()||plans[0]);return;}
        for(const k of book.sceneMarks||[])if(flags.includes(k))flags.splice(flags.indexOf(k),1);
        const additions=s.license?['driving','vehicle']:[];
        book.sceneMarks=additions.filter(id=>!flags.includes(id));
        flags.push(...book.sceneMarks);
        if(s.locked)clearItem();
        book.movedNeuro=false;f.scenario=s.id;syncMarks(s);resetBag(s);changed();cue('select');
        display(s);
      }
      function display(s){
        article.replaceChildren();
        buttons.forEach((b,j)=>{
          b.setAttribute('aria-pressed',String(plans[j].id===f.scenario));
          b.toggleAttribute('data-preview',plans[j]===s);
        });
        if(!s)return;
        const src=M.scenarioImage(s.id).replace('../media/','../room/media/');
        if(src){
          article.append(window.PPKSceneArt.create(s.id,src,f.scenario===s.id));
        }else{
          const diagram=el('div','en-route');
          diagram.setAttribute('aria-hidden','true');
          diagram.innerHTML='<svg viewBox="0 0 640 86" fill="none" stroke="currentColor"><g opacity=".18"><path d="M0 17H640M0 43H640M0 69H640M96 0V86M320 0V86M544 0V86"/></g><path d="M0 52H122L153 21H216L252 57H329L373 13H497L527 43H640" stroke-dasharray="4 4"/><g fill="currentColor"><circle cx="153" cy="21" r="3"/><circle cx="329" cy="57" r="3"/><circle cx="497" cy="13" r="3"/></g><circle cx="329" cy="57" r="10"/><circle cx="329" cy="57" r="18" opacity=".3"/></svg>';
          article.append(diagram);
        }
        const head=el('div','en-row');head.append(el('h2','',s.title));

        if(s.locked)head.append(el('span','en-tag','Инвентарь закрыт'));
        article.append(head,el('p','en-prose',s.description));
        const grants=I.start(22000,s.grants,s.locked).wallet.filter(t=>t.amount);
        const money=el('div','en-row');
        for(const t of grants)money.append(el('span','en-grant','+'+t.amount+' · '+t.name));
        if(s.id==='seed'&&grants.length){
          const sum=grants.reduce((total,t)=>total+t.amount,0);
          article.append(el('strong','en-tag','Выплата за участие · '+sum.toLocaleString('ru-RU')+' тал.'));
        }
        if(grants.length)article.append(money);
        if(s.bonus)article.append(tip(s.bonus));
        if(f.scenario===s.id){
          const custom=s.id==='custom';
          const seed=s.id==='seed';
          field(article,'scenarioText',custom?'Ваша завязка':seed?'Растение и дата вживления · можно указать в биографии':'Детали сценария · по желанию',3000,
            {big:true,lines:3,hint:seed?'Какое растение вы выбрали? Когда вам вживили семя? Что изменилось первым?':s.locked?'': 'Где вы сейчас? Что осталось за спиной и что берёте с собой?'});
        }else article.append(button('Выбрать сценарий',()=>commit(s),'en-btn en-main'));
      }
      plans.forEach((s,i)=>{
        const item=button('',()=>commit(s),'');
        item.append(el('small','',hints[s.id]||'Путь '+String(i+1).padStart(2,'0')),el('strong','',s.title));
        buttons.push(item);choices.append(item);
      });
      display(shown);
    }
    function prose(bio){
      const key=bio?'bio':'character';
      heading(bio?'Биография':'Характер',bio?'Как вы пришли в «Объединение»? Расскажите, в каком состоянии вас застаёт первый день игры.':
        'Чем вы дорожите, чего боитесь, что готовы простить? Покажите характер через решения и поступки.');
      if(bio&&scenario()){
        const hint=el('details','en-part');hint.append(el('summary','','Ваш сценарий · '+scenario().title),
          el('p','en-prose',[scenario().description,f.scenarioText].filter(Boolean).join('\n\n')));work.append(hint);
      }
      const text=field(work,key,bio?'История персонажа':'Внутренний мир',bio?20000:12000,{big:true,wide:true,lines:10});
      text.classList.add('en-long');
      const line=el('div','en-tools'),meter=el('span','en-count'),minLabel=el('span','en-tip');
      const progress=el('div','en-meter');progress.setAttribute('aria-hidden','true');
      line.append(minLabel,meter);work.append(progress,line);
      guidance=()=>{
        const min=cfg[bio?'minBio':'minCharacter'],max=bio?20000:12000;
        const n=M.count(f[key]);
        minLabel.textContent='Минимум '+min+' символов. Повторные пробелы не учитываются.';
        meter.textContent=n+' / '+max+(n<min?' · не хватает '+(min-n):' · готово');
        meter.toggleAttribute('data-ok',n>=min);
        progress.style.setProperty('--fill',(min?Math.min(100,n*100/min):100)+'%');
      };
      guidance();text.addEventListener('input',guidance);
    }
    function skills(){
      heading('Специальность','Выберите от одного до четырёх направлений. Укажите в биографии, где вы этому научились.');
      field(work,'specialty','Особенности профессии · по желанию',1200,
        {big:true,lines:2,hint:'В чём вы особенно хороши? Какие задачи берёте на себя в конвое?'});
      const host=el('div');work.append(host);
      const note=tip('EVO-5 будет ждать на базе. Чтобы забрать его, наденьте маршрутный или полярный рюкзак. Вес устройства 4,6 кг.');
      note.hidden=!f.specialties.includes('evoadmin');work.append(note);
      Q.skills(host,f.specialties,v=>{
        const wasPilot=f.specialties.includes('pilot');
        const removed=wasPilot&&!v.includes('pilot')&&f.assessment.marks.some(id=>id==='titan'||(id==='piloting'&&!f.assessment.documents.piloting?.fake));
        f.specialties=v;syncMarks();provision();note.hidden=!v.includes('evoadmin');changed();
        if(removed)feedback.textContent='Сняты отметки, для которых нужна специальность «Пилот».';
      });
    }
    function ratings(){
      heading('Самооценка','Ответьте от лица персонажа. После приёма в личном деле появится второй набор оценок от комиссии.');
      const host=el('div');work.append(host);
      const plan=scenario();
      Q.rating(host,f.assessment,value=>{f.assessment=value;changed();},null,{
        pilot:f.specialties.includes('pilot'),required:plan?.license?['driving','vehicle']:[],noVehicles:plan?.locked||plan?.id==='courier',noProperty:plan?.locked
      });
    }
    function equipment(){
      const plan=scenario();
      const vehicles=()=>field(work,'equipment','Транспорт и оборудование · по желанию',8000,
        {big:true,lines:2,hint:'Название машины, особенности, бортовая техника и количество единиц.',
          help:plan.locked||plan.id==='courier'?'В начале пути у вас нет транспорта. Здесь можно описать планы на будущее.':
            'Для вещей вне личной поклажи. Опись увидит комиссия. Она не добавляет предметы в инвентарь.'});
      if(!plan?.active){
        heading('Снаряжение','Выберите сценарий. От него зависят запас талонов и доступность вещей.');
        work.append(button('К сценариям',()=>jump(2)));return;
      }
      if(plan.locked){
        heading('Инвентарь закрыт',plan.bonus||'Вы начинаете без вещей. Доступ откроет ГМ по ходу игры.');
        if(f.specialties.includes('evoadmin'))work.append(tip('EVO-5 останется на базе до открытия инвентаря и получения подходящего рюкзака.'));
        vehicles();
        return;
      }
      heading('Стартовое снаряжение','База — восемь клеток и две руки. Добавьте вещи из списка или придумайте свои. Весь набор проверит комиссия.');
      const bay=el('div');work.append(bay);window.PPKGarage?.mount(bay,f.assessment.marks);
      vehicles();
      const box=el('div','en-cargo');work.append(box);
      kit=window.PPKInventory.mount(box,f.inventory,{race:f.race,editable:true,canMove:true,application:true,draftKey,
        onChange:next=>{f.inventory=next||kit.getValue();changed();}});
    }
    function attachments(portrait,target=work){
      const gallery=el('div','en-gallery'),line=el('div','en-row'),file=el('input'),status=el('small','en-tip');
      file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;file.multiple=!portrait;
      const add=button('',()=>file.click());line.append(add,file,status);
      const files=()=>portrait?[f.portrait].filter(Boolean):f.images;
      function list(){
        add.textContent=portrait?(f.portrait?'Заменить портрет':'Добавить портрет'):'Прикрепить изображения';
        add.disabled=!portrait&&f.images.length>=4;
        status.textContent='PNG, JPG или WebP до 16 МБ'+(portrait?'':' · '+f.images.length+' из 4');
        gallery.replaceChildren();
        for(const [index,src] of files().entries()){
          const tile=el('div');
          tile.append(picture(src,portrait?'Портрет персонажа':'Изображение '+(index+1)),link('Удалить',()=>{
            if(uploading)return;
            if(portrait)f.portrait='';else f.images.splice(index,1);
            changed(true);list();
          }));
          gallery.append(tile);
        }
      }
      file.onchange=async()=>{
        const batch=Array.from(file.files||[]);
        if(!batch.length)return;
        if(!portrait&&batch.length>4-f.images.length){denied('Всего можно прикрепить четыре изображения.');file.value='';return;}
        uploading=add.disabled=true;status.textContent='Подготовка изображения…';
        try{
          for(const input of batch){
            const src=await M.image(input);
            if(!ready())return;
            if(portrait)f.portrait=src;else f.images.push(src);
            changed(true);
          }
          cue('select');
        }catch(e){denied(message(e));}
        finally{uploading=false;file.value='';add.disabled=false;list();}
      };
      target.append(line,gallery);list();
    }
    function extra(){
      heading('Дополнительно','Все поля здесь можно пропустить. Изображения техники и личных вещей прикрепите ниже.');
      field(work,'extra','Заметки',8000,{big:true,lines:5,hint:'Особенности расы, привычки, увлечения и важные мелочи.'});
      field(work,'quotes','Цитаты',2000,{big:true,lines:3,hint:'От одной до трёх реплик. Каждую начните с новой строки.'});
      field(work,'music','Музыкальная тема',500,{hint:'Исполнитель, название или ссылка на композицию'});
      attachments(false);
    }
    function face(){
      heading('Карточка персонажа','Добавьте портрет или опишите внешность. На карточке можно оставить и то и другое.');
      const grid=el('div','en-grid-face'),aside=el('div','en-avatar-slot'),detail=el('div','en-face-body');
      work.append(grid);grid.append(aside,detail);attachments(true,aside);
      detail.append(el('h2','',[f.name,f.callSign?'«'+f.callSign+'»':''].filter(Boolean).join(' ')),tip([f.race,Q.title(f.specialties)].filter(Boolean).join(' · ')));
      field(detail,'appearance','Внешность',4000,{big:true,lines:8,hint:'Какая деталь выдаст вас среди людей на площади у диспетчерской?'});
    }
    function comment(){
      const note=el('div','en-alert');
      note.append(el('strong','','Комментарий комиссии'),el('span','',book.comment));
      return note;
    }
    function check(){
      const errors=problems(),bad=Object.keys(errors).length;
      checkingErrors=true;
      heading(book.status==='revision'?'Анкета на доработке':'Проверка анкеты',
        bad?'Нажмите на раздел, чтобы дополнить анкету.':'Проверьте личное дело. Пока комиссия рассматривает анкету, менять её нельзя.');
      if(book.comment)work.append(comment());
      if(bad){
        const errorsList=el('div','en-missing');
        for(const [index,[,name,keys]] of paths.entries()){
          const key=keys.find(k=>errors[k]);
          if(key)errorsList.append(button(name+' · '+errors[key],()=>jump(index),'en-link'));
        }
        if(errors.form)errorsList.append(tip(errors.form));
        work.append(errorsList);
      }
      if(!operatorId)work.append(tip('Отправка от гостя. Сохраните секретный ключ после отправки, чтобы вернуться к анкете с другого устройства.'));
      else work.append(tip('Анкета будет привязана к аккаунту «'+owner+'».'));
      report(work,f,scenario(),book.commission);
      return !bad;
    }
    function result(){
      const accepted=book.status==='accepted';
      heading(accepted?'Анкета принята':'Анкета на проверке',accepted?
        operatorId?'Лист персонажа открыт. В нём доступны состояние и инвентарь.':
        'Логин конвоира — '+book.login+'. Пароль мастер передаст лично в Discord. Для доступа к листу войдите в аккаунт.':
        'Комиссия получила анкету. Здесь появится решение и, если понадобятся правки, комментарий мастера.');
      if(book.comment)work.append(comment());
      if(!operatorId)work.append(tip('Сохраните секретный ключ. Он нужен, если вы смените браузер или очистите его данные.'));
      report(work,f,book.snapshot,book.commission);
    }
    const memo=link('Комментарий комиссии',()=>{
      const box=dialog(root,'На доработку');box.append(comment());box.showModal();
    });
    let pendingValidation;
    function draw(advance=false){
      if(!ready())return;
      clearTimeout(pendingValidation);
      guidance=null;kit?.destroy();kit=null;
      const i=book.step;
      root.dataset.section=locked()?'result':paths[i][0];
      changeColor();
      settings.textContent=book.status?'Копия анкеты':'Черновик';
      if(book.status==='revision')cap.insertBefore(memo,settings);
      else memo.remove();
      rail.hidden=locked()||i===0;
      work=el('div','en-step'+(!locked()&&[4,5,6].includes(i)?' en-wide':''));
      well.replaceChildren(work);well.scrollTop=0;well.toggleAttribute('data-turn',advance);
      foot.replaceChildren();feedback.textContent='';
      if(locked()){
        result();
        if(!operatorId)foot.append(button('Ключ анкеты',options));
        foot.append(feedback);
        if(book.status==='pending')foot.append(button('Обновить статус',()=>status(true),'en-btn en-main'));
        else foot.append(button(operatorId?'Открыть лист':'Войти в EVO-5',operatorId?refresh:login,'en-btn en-main'));
      }else{
        const ok=[choose,identity,stories,()=>prose(false),skills,ratings,equipment,extra,()=>prose(true),face,check][i]();
        if(i===0)foot.append(link('Открыть образец листа',()=>{if(discard())preview();}),feedback);
        else {
          foot.append(button('← Назад',()=>jump(i-1)),feedback);
          if(i!==last)foot.append(button(i===last-1?'Проверить':'Далее',next,'en-btn en-main'));
          else if(ok)foot.append(button(book.status==='revision'?'Отправить повторно':'Отправить на проверку',submit,'en-btn en-main'));
          else foot.append(link('Заполнить пропуски',()=>work.querySelector('.en-missing button')?.click()));
        }
        if(book.attempt&&(!book.status||outstanding()))foot.append(receipt);
        updateRail();
        if(!rail.hidden){
          const tab=nav[i],target=tab.getBoundingClientRect(),area=rail.getBoundingClientRect();
          if(target.left<area.left||target.right>area.right)rail.scrollLeft+=target.left-area.left+(target.width-area.width)/2;
          if(target.top<area.top||target.bottom>area.bottom)rail.scrollTop+=target.top-area.top+(target.height-area.height)/2;
        }
      }
      if(advance)work.querySelector('h1')?.focus({preventScroll:true});
    }
    restoreDraft();draw();
    if(api){
      config();
      if(book.attempt||book.status||operatorId)status();
    }
    function poll(){if(book.status==='pending'&&!window.evoProjecting&&!document.hidden&&!root.querySelector('dialog[open]'))status();}
    function reconnect(){
      // Reconnect only reads the receipt. Never send on behalf of an absent player.
      if(outstanding()&&ready()&&book.step===last&&!root.querySelector('dialog[open]'))status(true,false);
    }
    window.addEventListener('online',reconnect);
    const timer=setInterval(poll,45000);
    return {discard,poll,unsaved:()=>waiting||uploading||cache.unsaved(),destroy(){
      window.removeEventListener('online',reconnect);
      active=false;clearInterval(timer);clearTimeout(pendingValidation);kit?.destroy();
    }};
  }
  window.PPKRegistration=Object.freeze({mount,dossier});
})();

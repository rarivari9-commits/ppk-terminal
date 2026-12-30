(() => {
  'use strict';
  function el(tag,css='',text) {
    const node=document.createElement(tag);
    if (css) node.className=css;
    if (text!==undefined) node.textContent=text;
    return node;
  }
  function button(text,callback,css='small') {
    const b=el('button',css,text);
    b.type='button';
    b.addEventListener('click',callback);
    return b;
  }
  function label(text,control,css='ev-field') {
    const l=el('label',css,text);
    l.append(control);
    return l;
  }
  function tabs(names,initial,onChange) {
    const nav=el('div','ev-tabs');
    for (const [key,name] of Object.entries(names)) {
      const b=button(name,()=>activate(key));
      b.dataset.page=key;
      nav.append(b);
    }
    function activate(key) {
      for (const b of nav.children) b.setAttribute('aria-pressed',String(b.dataset.page===key));
      onChange(key);
    }
    activate(initial);
    return {nav,activate};
  }
  function status() {
    const line=el('div','ev-status');
    line.setAttribute('role','status');
    line.hidden=true;
    let timer;
    function set(text='',error=false,duration=0) {
      clearTimeout(timer);
      line.hidden=!text;
      line.classList.toggle('ev-error',error);
      line.textContent=text;
      if (duration) timer=setTimeout(()=>set(),duration);
    }
    return {line,set};
  }
  const base='/api/admin/evo';
  const displayName=row=>row.profile.name || row.profile.callSign || row.login;
  const pendingGarage=row=>row.garage?.orders?.filter(o=>o.status==='pending').length || 0;
  const garageLabel=row=>pendingGarage(row)?'Транспорт · '+pendingGarage(row):'Транспорт';
  const draftWarning='Несохранённые изменения будут потеряны. Продолжить?';
  function bookArt(story,css) {
    const img=el('img',css);
    img.alt='';
    img.decoding='async';
    if (/^data:image\/webp;base64,/.test(story.cover)) img.src=story.cover;
    else img.hidden=true;
    return img;
  }

  // Keep the textareas mounted. A switch of chapter must preserve caret, undo and line breaks.
  function manuscript(doc,mark,inputFields,openPreview) {
    const story=doc.story;
    const node=el('div','ev-content ev-manuscript');
    const jacket=el('div','ev-jacket');
    if(/^#[a-f0-9]{6}$/i.test(story.accent)) jacket.style.setProperty('--binding',story.accent);
    const heading=el('strong'),synopsis=el('p');
    function describe(){
      heading.textContent=story.name;
      synopsis.textContent=story.teaser;
    }
    const intro=el('div','ev-jacket-body');
    intro.append(heading,synopsis);
    const view=button('Предпросмотр',()=>openPreview(),'small');
    view.setAttribute('aria-haspopup','dialog');
    jacket.append(bookArt(story,'ev-jacket-art'),intro,view);
    jacket.addEventListener('click',e=>{if(!view.contains(e.target))view.click()});
    describe();
    const tools=el('div','ev-page-tools'),select=el('select');
    select.setAttribute('aria-label','Раздел сказа');
    const panels=[];
    const back=button('←',()=>activate(select.selectedIndex-1));
    const forward=button('→',()=>activate(select.selectedIndex+1));
    back.setAttribute('aria-label','Предыдущий раздел сказа');
    forward.setAttribute('aria-label','Следующий раздел сказа');
    tools.append(back,select,forward);
    const details=el('details','ev-jacket-fields');
    details.append(el('summary','','Название и обложка'));
    const fields=el('div','ev-content');
    details.append(fields);
    function control(node,name,caption,initial,limit,rows,assign) {
      const field=el(rows?'textarea':'input');
      Object.assign(field,{name,value:initial,maxLength:limit,required:true,autocomplete:'off'});
      if(rows) field.rows=rows;
      field.addEventListener('input',()=>{
        assign(field.value);
        mark();
      });
      inputFields.push(field);
      node.append(label(caption,field));
      return field;
    }
    function page(title) {
      const panel=el('section','ev-content ev-page');
      panels.push(panel);
      select.add(new Option(title,String(panels.length-1)));
      return panel;
    }
    let onPage;
    function activate(n){
      select.selectedIndex=n;
      panels.forEach((p,index)=>p.hidden=index!==n);
      back.disabled=n===0;
      forward.disabled=n===panels.length-1;onPage?.();
    }
    function reveal(field){
      if(details.contains(field)) details.open=true;
      const n=panels.findIndex(p=>p.contains(field));
      if(n!==-1) activate(n);
    }
    select.addEventListener('change',()=>activate(select.selectedIndex));
    control(fields,'story-name','Имя на обложке',story.name,80,0,v=>{story.name=v;describe();});
    control(fields,'story-teaser','Анонс',story.teaser,240,2,v=>{story.teaser=v;describe();});
    // Descriptions and initial values are part of the private edition.
    // The control keys are stable across renames and revisions of the reader.
    function interactive(cues){
      const ids=new Map(story.notes.map(n=>[n.label,n]));
      const controls=[],chapters=[],all=new Map(),initial=Object.create(null);
      const empty='\u2063', decode=s=>s===empty?'':s,encode=s=>s.trim()||empty;
      const feedback=el('div','ev-status');
      feedback.hidden=true;feedback.setAttribute('role','status');
      function say(s){feedback.hidden=!s;feedback.textContent=s}
      function add(panel,title,name,limit,value,assign,rows,origin){
        const field=el(rows?'textarea':'input');
        Object.assign(field,{autocomplete:'off',name,maxLength:limit,value,spellcheck:true});
        if(rows){field.rows=rows;field.className='ev-chapter-text'}
        const box=label(title,field),line=el('div','ev-line-foot'),meter=el('small','muted');
        let undo;
        function count(){meter.textContent=field.value.length+' / '+limit;if(undo)undo.disabled=field.value===origin}
        function changed(){assign(field.value);count();say('');mark()}
        field.addEventListener('input',changed);
        field.addEventListener('blur',()=>{
          const next=field.value.trim()||origin||'';
          if(!rows&&field.value!==next){field.value=next;changed()}
        });
        if(origin!==undefined){
          field.placeholder=origin||'Без текста';
          undo=button('Вернуть исходный',()=>{field.value=origin;changed();field.focus()});
          undo.setAttribute('aria-label','Вернуть исходный текст · '+title);
          line.append(undo);
        }else field.placeholder='Пустой фрагмент пропускается';
        count();line.append(meter);panel.append(box,line);
        inputFields.push(field);controls.push({field,changed});return field
      }
      const scenes=story.chapters.map((chapter,i)=>{
        const panel=page(chapter.roman+' · '+chapter.title);
        const desc=el('p','muted','Воспоминание появится между сценами. Оставьте поле пустым, чтобы сразу продолжить игру.');
        const field=add(panel,'Текст фрагмента','fragment-'+i,5000,decode(chapter.ps.join('\n\n')),
          v=>{chapter.ps=[encode(v)]},10);
        chapters.push(field);
        const demo=button('Посмотреть фрагмент',()=>{
          if(!field.value.trim()){field.focus();return}
          openPreview(i)
        });
        demo.disabled=!field.value.trim();
        field.addEventListener('input',()=>demo.disabled=!field.value.trim());
        panel.append(desc,demo);
        return panel
      });
      for(const group of cues.groups){
        const panel=page('В игре · '+group.title);
        panel.append(el('p','muted',group.hint));
        for(const entry of group.fields){
          const note=ids.get(entry.key);if(!note)continue;
          initial[entry.key]=entry.default;
          const field=add(panel,entry.label,'cue-'+entry.key,entry.max,decode(note.text),
            v=>{note.text=encode(v.trim()||entry.default)},0,entry.default);
          all.set(entry.key,field)
        }
      }
      const strip=el('div','ev-file-actions');
      const upload=el('input');upload.type='file';upload.accept='.json,application/json';upload.hidden=true;
      const read=()=>({fragments:chapters.map(q=>q.value),texts:Object.fromEntries([...all].map(([key,q])=>[key,q.value.trim()||initial[key]]).filter(([k,v])=>v!==initial[k]))});
      const download=button('Скачать тексты',()=>{
        const a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}));
        a.href=url;a.download='archive-texts.json';document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),12000)
      });
      upload.onchange=async()=>{
        const file=upload.files[0];upload.value='';if(!file)return;
        try{
          if(file.size>1000000)throw Error();
          const {fragments:f,texts:t}=JSON.parse(await file.text());
          const valid=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v);
          if(!Array.isArray(f)||f.length!==chapters.length||!f.every(v=>valid(v,5000)))throw Error();
          if(t!==undefined&&(!t||typeof t!=='object'||Array.isArray(t)||Object.entries(t).some(([k,v])=>!all.has(k)||!valid(v,all.get(k).maxLength)||/[\r\n]/.test(v))))throw Error();
          if(!node.isConnected||!confirm('Заменить тексты в редакторе? Чтобы записать их на сервер, сохраните документ.'))return;
          for(const [i,q] of chapters.entries()){q.value=f[i];q.dispatchEvent(new Event('input'))}
          if(t)for(const [k,q] of all){q.value=t[k]?.trim()||initial[k];q.dispatchEvent(new Event('input'))}
          activate(0);say('Тексты загружены в редактор. Проверьте их перед сохранением.')
        }catch{say('Не удалось импортировать. Нужен JSON этого издания с фрагментами до 5000 знаков.')}
      };
      strip.append(download,button('Импорт текстов',()=>upload.click()),upload);
      select.setAttribute('aria-label','Фрагмент или игровая сцена');
      const part=el('div','ev-edition-type');
      const memory=button('Между локациями',()=>activate(0)),game=button('Тексты в игре',()=>activate(scenes.length));
      part.append(memory,game);
      function setTab(){
        const inGame=select.selectedIndex>=scenes.length;
        memory.setAttribute('aria-pressed',String(!inGame));
        game.setAttribute('aria-pressed',String(inGame));
      }
      view.textContent='Запустить';
      node.append(jacket,details,part,tools,...panels,strip,feedback);
      onPage=setTab;activate(0);
      return {node,fields,reveal}
    }
    if(Array.isArray(story.cues?.groups))return interactive(story.cues);
    for(const [index,ch] of story.chapters.entries()){
      const prefix=ch.roman+'. ';
      const panel=page(prefix+ch.title);
      control(panel,'chapter-title-'+index,'Название главы',ch.title,160,0,v=>{
        ch.title=v;
        select.options[index].text=prefix+(v.trim()||'Без названия');
      });
      const field=control(panel,'chapter-'+index,'Текст главы',ch.ps.join('\n\n'),40000,10,v=>{
        ch.ps=v.trim().split(/\n(?:[ \t]*\n)+/).map(s=>s.trim()).filter(Boolean);
      });
      field.className='ev-chapter-text';
      panel.append(el('p','muted','Пустая строка разделяет абзацы. Для курсива заключите весь абзац в *звёздочки*.'));
    }
    if(story.notes.length){
      const notes=page('Приписки');
      for(const [index,note] of story.notes.entries()){
        control(notes,'note-'+index,note.label,note.text,1000,3,v=>note.text=v);
      }
    }
    node.append(jacket,details,tools,...panels);
    activate(0);
    return {node,fields,reveal};
  }

  function needsEditor(record,mark) {
    const pane=el('section','ev-needs');
    const fields=[];
    pane.append(el('h3','','Нужды'),el('p','muted','Чем выше процент, тем лучше состояние. Если оно неизвестно, оставьте поле пустым. Показатели видны только конвоиру и администратору.'));
    record.needs??={};
    for (const {key,title,critical,good,convert,describe} of window.PPKNeeds) {
      const line=el('div','ev-need');
      const number=Object.assign(el('input'),{type:'number',inputMode:'numeric',min:0,max:100,step:1,
        name:key,id:'ev-need-'+key,placeholder:'—',autocomplete:'off'});
      const name=el('label','',title);
      name.htmlFor=number.id;
      const state=el('small','ev-need-state');
      state.id='ev-state-'+key;
      name.append(state);
      state.setAttribute('aria-hidden','true');
      const slider=Object.assign(el('input'),{type:'range',min:0,max:100,step:1});
      slider.setAttribute('aria-label',title+' в процентах');
      const scale=el('div','ev-need-scale'),ends=el('div','ev-need-ends');
      ends.id='ev-scale-'+key;
      ends.append(el('span','','0% · '+critical),el('span','','100% · '+good));
      number.setAttribute('aria-describedby',state.id+' '+ends.id);
      slider.setAttribute('aria-describedby',ends.id);
      const exact=el('div','ev-need-value');
      exact.append(number,el('span','','%'));
      const clear=button('Очистить',()=>{
        number.value='';update();number.focus();
      },'small ev-need-reset');
      clear.setAttribute('aria-label','Очистить показатель «'+title+'»');
      scale.append(slider,ends);
      line.append(name,scale,exact,clear);
      pane.append(line);
      function update(change=true){
        const valid=number.validity.valid;
        const value=valid&&number.value!==''?number.valueAsNumber:null;
        if(valid)record.needs[key]=convert(value);
        const {text,alert}=describe(value);
        state.textContent=valid?text:'Целое от 0 до 100';
        slider.value=value??0;
        slider.setAttribute('aria-valuetext',value===null?state.textContent:value+'% · '+text);
        clear.disabled=value===null&&valid;
        line.classList.toggle('ev-unset',value===null);
        line.classList.toggle('ev-low',!!alert);
        line.classList.toggle('ev-critical',alert==='high');
        if(change)mark();
      }
      slider.oninput=()=>{number.value=slider.value;update();};
      slider.onchange=slider.onclick=()=>{if(number.value!==slider.value){number.value=slider.value;update();}};
      slider.onkeydown=e=>{if(e.key==='Home'&&number.value===''){number.value=0;update();}};
      number.oninput=()=>update();
      number.value=convert(record.needs[key])??'';
      fields.push(number);
      update(false);
    }
    return {pane,fields};
  }
  window.PPKEvoEditor=function(request,remove) {
    const root=document.getElementById('evo-tab');
    let session=null,revision=0,loading=false,wanted=null;
    const dirty=()=>!!session && (session.characters.dirty() || session.documents.dirty());
    function conceal() { session?.access.hide(); }
    function reset() {
      revision++;
      conceal();
      session?.characters.dispose();session=null;wanted=null;
      loading=false;
      root.replaceChildren();
      root.inert=false;
    }
    function protect(event) {
      conceal();
      if (dirty() && !confirm(draftWarning)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    document.getElementById('signout')?.addEventListener('click',protect,true);
    window.addEventListener('beforeunload',event=>{
      if (dirty()) { event.preventDefault(); event.returnValue=''; }
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) conceal(); });
    window.addEventListener('pagehide',conceal);

    async function open(force=false) {
      if (loading || session?.saving || (!force && dirty())) return;
      if (dirty() && !confirm(draftWarning)) return;
      conceal();
      const seq=++revision;
      const previous=session;
      loading=true;
      root.inert=true;
      const notice=previous?.notice || status();
      if (!previous) root.replaceChildren(notice.line);
      notice.set('Загрузка архива EVO-5…');
      try {
        const data=await request(base);
        if (seq!==revision) return;
        previous?.characters.dispose();
        const firstSection=new URLSearchParams(location.search).get('archive')==='seasons'?'documents':'characters';
        const s={data,notice:status(),section:wanted?'characters':previous?.section || firstSection,saving:false};
        s.characters=editor(s,false,wanted||previous?.characters.selection(),!wanted&&previous?.characters.atGarage());
        wanted=null;
        s.documents=editor(s,true,previous?.documents.selection()||new URLSearchParams(location.search).get('edition'));
        s.access=access(s);
        const groups=['characters','documents','access'];
        s.menu=tabs({characters:'Персонажи',documents:'Прошлые сезоны',access:'Тестовый вход'},s.section,key=>{
          s.access.hide();
          s.section=key;
          for (const name of groups) s[name].node.hidden=name!==key;
        });
        const top=el('div','ev-top');
        top.append(s.menu.nav,button('Обновить',()=>open(true),'small ev-refresh'));
        session=s;
        root.replaceChildren(top,s.notice.line,...groups.map(key=>s[key].node));
      } catch(error) {
        if (seq!==revision) return;
        notice.set(error.message || 'Не удалось загрузить архив.',true);
        if (!previous) root.append(button('Повторить',()=>open()));
      } finally {
        if (seq===revision) { loading=false; root.inert=false; }
      }
    }

    // Keep both editors mounted while navigating, including partially filled inventory forms.
    function editor(s,docs,initial,atGarage=false) {
      const records=docs?s.data.documents:s.data.characters;
      const key=docs?'id':'accountId';
      const node=el('div','split archive-split ev-split');
      const aside=el('aside','directory card');
      const head=el('div','pad');
      const search=el('input');
      search.type='search';
      search.autocomplete='off';
      search.placeholder=docs?'Название, имя или сезон':'Логин, имя или позывной';
      head.append(el('h2','',docs?'Документы':'Персонажи'),label('Поиск',search,'search-label'));
      const filter=el('select');
      if (docs) head.append(label('Сезон',filter,'search-label'));
      const list=el('div','users record-list');
      aside.append(head,list);
      if (docs) {
        const issue=el('div','pad issue');
        issue.append(button('+ Новый документ',()=>choose(null),'primary'));
        aside.append(issue);
      }
      const card=el('section','card ev-sheet');
      node.append(aside,card);
      let current=null,changed=false,inventory,loadEditor,healthEditor,garage;
      function sheetDirty() { return changed || Boolean(inventory?.querySelector('.load-fields')); }
      function dirty() { return sheetDirty() || !!garage?.dirty(); }
      const withOrders=button('',()=>{
        withOrders.setAttribute('aria-pressed',String(withOrders.getAttribute('aria-pressed')!=='true'));
        directory();
      },'small fm-filter');
      if(!docs)head.append(withOrders);
      function updateSeasons() {
        if (!docs) return;
        const value=filter.value;
        const seasons=[...new Set(records.map(row=>row.season))];
        filter.replaceChildren(new Option('Все сезоны',''),...seasons.map(season=>new Option(season,season)));
        if (seasons.includes(value)) filter.value=value;
      }
      function directory() {
        const query=search.value.trim().toLocaleLowerCase('ru');
        if(!docs){
          const count=records.reduce((n,row)=>n+pendingGarage(row),0);
          withOrders.hidden=!count;
          if(!count)withOrders.setAttribute('aria-pressed','false');
          withOrders.textContent='Заявки на транспорт · '+count;
        }
        list.replaceChildren();
        for (const row of records) {
          if (docs && filter.value && filter.value!==row.season) continue;
          if (!docs && withOrders.getAttribute('aria-pressed')==='true' && !pendingGarage(row)) continue;
          const fields=docs?[row.title,row.season,row.story?.name]:[row.login,row.profile.name,row.profile.callSign,row.profile.role];
          if (!fields.join(' ').toLocaleLowerCase('ru').includes(query)) continue;
          const b=button('',()=>choose(row),'');
          const caption=el('span','record-label');
          caption.append(el('strong','',docs?row.title:displayName(row)),
            el('small','',docs?row.season:row.login===displayName(row)?'Аккаунт № '+row.accountId:row.login));
          if(!docs&&pendingGarage(row))caption.append(el('small','fm-count',garageLabel(row)));
          const active=docs?!row.hidden:row.accepted && row.active;
          const state=docs?(active?'Открыт':'Скрыт'):!row.active?'Отключён':row.accepted?'Принят':row.version?'Черновик':'Нет листа';
          if(docs&&row.story){
            b.classList.add('ev-archive-row');
            b.append(bookArt(row.story,'ev-seal'));
            caption.prepend(el('small','ev-author',row.story.name));
          }
          b.append(caption,el('span',active?'badge':'badge off',state));
          b.setAttribute('aria-current',String(row[key]===current?.[key]));
          list.append(b);
        }
        if (!list.childElementCount) list.append(el('p','empty',records.length?'Ничего не найдено.':docs?'Документов пока нет.':'Создайте аккаунт в разделе «Игроки».'));
      }
      function choose(row) {
        if (s.saving || loading) return false;
        const reviewing=!docs&&withOrders.getAttribute('aria-pressed')==='true';
        if (!row || row[key]!==current?.[key]) {
          if (dirty() && !confirm(draftWarning)) return false;
          draw(row,'',reviewing||garage?.visible());
        }else if(reviewing)garage?.show();
        if (matchMedia('(max-width:780px)').matches) card.scrollIntoView({block:'start'});
        return true;
      }
      function draw(row,message='',showGarage=false) {
        changed=false;
        loadEditor?.destroy?.(); healthEditor?.destroy?.();
        loadEditor=healthEditor=inventory=garage=null;
        current=row?structuredClone(row):null;
        directory();
        card.replaceChildren();
        if (!current && !docs) {
          card.append(el('p','empty','Выберите аккаунт конвоира.'));
          return;
        }
        if (!current) current={version:0,season:filter.value,title:'',text:'',hidden:true};
        const header=el('div','player-head');
        const meta=el('div','ev-title');
        const caption=el('h2','',docs?current.title || 'Новый документ':displayName(current));
        const subtitle=el('div','kicker',docs?'Архив конвоиров':'Аккаунт · '+current.login);
        meta.append(subtitle,caption);
        if(!docs)meta.append(el('p','task-reputation',window.PPKDispatchDesk.reputation(current.reputation)));
        header.append(meta);
        const visible=el('input');
        visible.type='checkbox';
        const publication=button('',changeVisibility,'small ev-publication');
        const availability=el('span');
        const accessHint=el('p','muted ev-access-hint');
        if(docs){
          const actions=el('div','ev-links');
          actions.append(availability,publication);
          header.append(actions);
        }else{
          visible.checked=current.accepted;
          const toggle=el('label','ev-toggle');
          toggle.append(visible,el('span','','Персонаж принят'));
          header.append(toggle);
        }
        let neuroControl;
        if (!docs) {
          const neuro=el('label','ev-toggle');
          const enabled=el('input');
          enabled.type='checkbox';
          neuroControl=enabled;enabled.checked=!!current.neuro;
          enabled.addEventListener('change',()=>{current.neuro=enabled.checked;mark();});
          neuro.append(enabled,el('span','','НейроЧД · точная диагностика'));
          header.append(neuro);
        }
        const content=el('div','ev-content');
        const notice=status();
        const reload=button('Загрузить сохранённую версию',reloadOne,'small ev-reload');
        reload.hidden=true;
        const saveButton=button('',save,'primary');
        const info=el('span','ev-state');
        const footer=el('div','ev-footer');
        const erase=button(docs?'Удалить документ':'Удалить лист',()=>{
          if(s.saving||!current.version)return;
          if((docs?s.characters:s.documents).dirty()){
            return notice.set('Сохраните изменения в соседнем разделе EVO-5 перед удалением.',true);
          }
          if(dirty()&&!confirm(draftWarning))return;
          remove(docs?'document':'character',{id:current[key],version:current.version},
            docs?current.title:displayName(current),docs?'Документ исчезнет из архива сезонов.':
              'Анкета, состояние, инвентарь и гараж исчезнут из EVO-5. Аккаунт и находки сохранятся.');
        },'small danger ev-delete');
        footer.append(info,erase,saveButton);
        const saveBar=el('div','ev-save');
        saveBar.append(notice.line,reload,footer);
        card.append(header,content,saveBar);
        if (message) notice.set(message,false,4000);
        function updateState() {
          erase.hidden=!current.version||!!garage?.visible();
          const draft=garage?.dirty();
          info.textContent=changed?'Есть изменения':draft?'Есть правки в «Транспорте»':current.version?'Версия '+current.version:'Черновик';
          info.classList.toggle('ev-modified',changed||!!draft);
          saveButton.hidden=!!(garage?.visible()&&current.version&&!changed);
          if(docs){
            availability.textContent=current.hidden?'Скрыт от игроков':'Виден игрокам';
            availability.className=current.hidden?'badge off':'badge';
            publication.hidden=!current.version;
            publication.textContent=current.hidden?'Показать игрокам':'Скрыть от игроков';
            publication.disabled=current.hidden&&changed;
            accessHint.textContent=current.hidden?
              (!current.version?'Новые документы сохраняются скрытыми.':changed?'Сохраните правки перед публикацией.':''):
              'Игроки увидят правки после сохранения.';
            accessHint.hidden=!accessHint.textContent;
            saveButton.textContent=current.hidden?'Сохранить скрытым':'Сохранить изменения';
          }else saveButton.textContent='Сохранить лист';
        }
        function mark() {
          changed=true;
          if (reload.hidden) notice.set();
          updateState();
        }
        if(!docs)visible.addEventListener('change',()=>{
          current.accepted=visible.checked;
          mark();
        });
        function verifyDocument(saved,hidden) {
          if(!saved?.id||(current.id&&saved.id!==current.id)||!(saved.version>current.version)||
             saved.hidden!==hidden||Boolean(saved.story)!==Boolean(current.story))
            throw Error('Нет подтверждения изменения документа. Проверьте сохранённую версию.');
        }
        // Never send a manuscript when changing its audience. Hiding also works mid-edit.
        function changeVisibility(){
          if(!docs||!current.version||current.hidden&&changed)return;
          if(current.hidden&&!confirm('Показать игрокам «'+current.title+'»?'))return;
          const {id,version}=current,hidden=!current.hidden;
          run(async()=>{
            notice.set('Обновляю доступ…');
            const {document:saved}=await request(base+'/document',{id,version,hidden});
            if(session!==s)return;
            verifyDocument(saved,hidden);
            replaceRow(saved);
            current.hidden=saved.hidden;
            current.version=saved.version;
            directory();
            updateState();
            reload.hidden=true;
            notice.set(hidden?'Документ скрыт от игроков.':'Документ открыт игрокам.',false,4000);
          });
        }
        if(current.removedVersion)content.append(el('p','ev-warning','Предыдущий лист в корзине. Восстановите его через журнал или заполните новый лист.'));
        const inputFields=[];
        let choosePane,needs,refreshPublic,fileEditor,bagEdited=false,confirmAccess,book;
        function bind(key,title,max,mode='text',rows=0) {
          const value=docs?current:current.profile;
          const field=el(rows?'textarea':mode==='race'?'select':'input');
          field.name=key;
          field.autocomplete='off';
          if (mode==='race') {
            for (const race of ['Человек','Айсум','Искусственный']) field.add(new Option(race,race));
          } else if (mode==='number') {
            Object.assign(field,{type:'number',min:0,max,step:key==='age'?1:'any',inputMode:key==='age'?'numeric':'decimal'});
          } else {
            field.maxLength=max;
            if (rows) field.rows=rows;
          }
          field.value=value[key] ?? '';
          field.required=docs;
          field.addEventListener('input',()=>{value[key]=field.value;mark();});
          inputFields.push(field);
          return label(title,field);
        }
        if (docs) {
          const fields=el('div','ev-content');
          const names=el('div','ev-grid ev-docnames');
          const season=bind('season','Сезон',80);
          const seasons=el('datalist');
          seasons.id='ev-seasons';
          for (const option of [...filter.options].slice(1)) seasons.append(new Option(option.value,option.value));
          season.querySelector('input').setAttribute('list',seasons.id);
          names.append(season,bind('title','Название',160));
          content.append(accessHint);
          if(current.story){
            book=manuscript(current,mark,inputFields,(sample)=>{
              if(!validFields())return;
              if(!window.PPKChronicle?.open)return notice.set('Не удалось загрузить просмотр. Обновите страницу.',true);
              window.PPKChronicle.open(structuredClone(current),{admin:true,request,sample});
            });
            window.PPKChronicle?.bind?.(book.node.querySelector('.ev-jacket'),()=>current,{admin:true,request});
            book.fields.prepend(names,seasons);
            content.append(book.node);
          }else{
            fields.append(names,seasons,bind('text','Текст документа',40000,'text',14));
            const preview=el('article','ev-preview');
            const menu=tabs({edit:'Редактор',preview:'Предпросмотр'},'edit',key=>{
              fields.hidden=key!=='edit';
              preview.hidden=!fields.hidden;
              if (fields.hidden) preview.replaceChildren(el('small','',current.season),el('h2','',current.title || 'Без названия'),el('p','',current.text || 'Нет текста.'));
            });
            choosePane=menu.activate;
            content.append(menu.nav,fields,preview);
          }
        } else {
          const data=el('div','ev-content');
          const fields=el('div','ev-grid');
          fields.append(bind('name','ФИО',128),bind('callSign','Позывной',96),bind('race','Раса',0,'race'),bind('role','Занятие',100));
          const sizes=el('div','ev-grid ev-sizes');
          sizes.append(bind('age','Возраст, лет',2000,'number'),bind('height','Рост, см',2000,'number'),bind('weight','Вес, кг',2000,'number'));
          const preview=el('section','ev-public'),person=el('strong'),activity=el('small');
          const markPublic=el('div','kicker');
          preview.append(markPublic,person,activity);
          refreshPublic=()=>{
            markPublic.textContent='Другие конвоиры'+(current.accepted&&current.active?'':' · запись скрыта');
            const p=current.profile;
            person.textContent=[p.callSign?.trim()||p.name?.trim(),p.race,p.role].filter(Boolean).join(' · ');
            activity.textContent=window.PPKDispatchDesk.activity(current.stats);
          };
          refreshPublic();
          fields.addEventListener('input',refreshPublic);
          visible.addEventListener('change',refreshPublic);
          const dossier=el('section','ev-file');
          data.append(fields,preview,sizes,dossier);
          needs=needsEditor(current,mark);
          const body=el('div','ev-body');
          inventory=el('div','ev-load');
          const fleet=el('section','fm-desk');
          const panes={profile:data,needs:needs.pane,body,inventory,garage:fleet};
          const menu=tabs({profile:'Анкета',needs:'Нужды',body:'Тело',inventory:'Инвентарь и торговля',garage:garageLabel(current)},showGarage?'garage':'profile',key=>{
            for (const [id,pane] of Object.entries(panes)) pane.hidden=key!==id;
            updateState();
          });
          choosePane=menu.activate;
          content.append(menu.nav,data,needs.pane,body,inventory,fleet);
          fileEditor=window.PPKPersonFile.mount(dossier,current,{request,mark,select:choosePane,
            onRole:title=>{
              const role=fields.querySelector('[name=role]');
              role.value=title;role.dispatchEvent(new Event('input',{bubbles:true}));
            },
            onImplant:value=>{current.neuro=neuroControl.checked=value;},
            limit:value=>{
              if(value===undefined)return current.inventory.limit;
              if(loadEditor?.editing?.()||inventory.querySelector('.load-fields'))return 'Завершите правки предмета в инвентаре.';
              const next={...current.inventory,limit:value};
              const issue=window.PPKInventoryModel.validate(next);
              if(issue)return issue;
              current.inventory=next;bagEdited=true;instruments();return '';
            }
          });
          window.PPKSwipe.bind(content,{
            enabled:()=>data.hidden&&needs.pane.hidden&&fleet.hidden&&!s.saving,
            read:()=>body.hidden?1:0,
            select:index=>menu.activate(index?'inventory':'body')
          });
          current.inventory??=window.PPKInventory.empty();
          // Access belongs to this character, never the global scenario. The
          // GM works with a separate unlocked view, even when the owner cannot.
          const access=el('div','ev-bag-access'),state=el('strong'),hint=el('span','muted');
          let persistedLock=!!current.inventory.locked;
          confirmAccess=locked=>{persistedLock=!!locked;showAccess();};
          const toggleBag=button('',()=>{
            current.inventory.locked=!current.inventory.locked;
            showAccess();mark();
          });
          state.setAttribute('role','status');
          access.append(state,hint,toggleBag);
          function showAccess(){
            const locked=!!current.inventory.locked,pending=locked!==persistedLock;
            state.textContent=pending?(locked?'Инвентарь будет заблокирован':'Инвентарь будет открыт'):
              (locked?'Инвентарь игрока заблокирован':'Инвентарь игрока открыт');
            access.classList.toggle('ev-bag-locked',locked);
            hint.textContent=pending?'Нажмите «Сохранить лист». Вещи и баланс сохранятся.':
              (locked?'Вещи сохранены. Видеть и менять их может мастер.':'При блокировке вещи и баланс сохранятся.');
            toggleBag.textContent=locked?'Разблокировать инвентарь':'Заблокировать инвентарь';
            toggleBag.className=locked?'primary small':'small';
          }
          function instruments() {
            healthEditor?.destroy?.(); loadEditor?.destroy?.();
            body.replaceChildren(); inventory.replaceChildren();
            const race=current.profile.race;
            healthEditor=window.PPKBody.mount(body,current.injuries,{race,editable:true,onChange:next=>{current.injuries=next;mark();}});
            const gear=el('div','ev-bag-editor');
            showAccess();inventory.append(access,gear);
            loadEditor=window.PPKInventory.mount(gear,{...current.inventory,locked:false},{race,editable:true,canMove:true,onChange:next=>{
              current.inventory={...next,locked:current.inventory.locked};bagEdited=true;
              fileEditor?.refreshLimit();mark();
            }});
          }
          instruments();
          if(window.PPKFleetAdmin&&window.PPKFleet){
            const desk=window.PPKFleetAdmin.mount(fleet,current,commitGarage,updateState);
            garage={
              ...desk,visible:()=>!fleet.hidden,show:()=>choosePane('garage'),
              sync:()=>{
                menu.nav.querySelector('[data-page=garage]').textContent=garageLabel(current);
                desk.sync();
              }
            };
          }else fleet.append(el('p','ev-warning','Не удалось загрузить транспорт. Обновите страницу.'));
          function commitGarage(action,message) {
            if(sheetDirty()){
              if(inventory.querySelector('.load-fields'))choosePane('inventory');
              notice.set('Сначала сохраните изменения листа. Данные в «Транспорте» останутся в форме.',true);
              return;
            }
            run(async()=>{
              notice.set('Обновляю гараж…');
              const {accountId,version}=current;
              const {character:saved}=await request('/api/admin/garage',{...action,accountId,version});
              if(session!==s)return;
              if(!saved?.garage||saved.accountId!==accountId||saved.version<=version)
                throw Error('Нет подтверждения изменения. Обновите лист перед повторной попыткой.');
              saved.applicationId??=current.applicationId;
              saved.stats??=current.stats;
              saved.reputation??=current.reputation;
              replaceRow(saved);
              // Only this operation's draft is complete. Keep other form inputs intact.
              current.version=saved.version;
              current.garage=saved.garage;
              if(JSON.stringify(saved.inventory)!==JSON.stringify(current.inventory)){
                current.inventory=structuredClone(saved.inventory);
                instruments();fileEditor?.refreshLimit();
              }
              garage.finish(action);
              garage.sync();
              directory();
              updateState();
              reload.hidden=true;
              notice.set(message,false,4700);
            });
          }
          fields.querySelector('[name=race]').addEventListener('change',instruments);
          if (!current.active) content.prepend(el('p','ev-warning','Вход для этого аккаунта отключён в разделе «Игроки».'));
        }
        updateState();

        async function reloadOne() {
          if (loading || s.saving || !confirm('Заменить текущий черновик сохранённой версией?')) return;
          await run(async()=>{
            const data=await request(base);
            if (s!==session) return;
            const updated=(docs?data.documents:data.characters).find(item=>item[key]===current[key]);
            if (!updated) throw new Error('Запись недоступна. Обновите список.');
            replaceRow(updated);
            draw(updated,'Загружена сохранённая версия.',garage?.visible());
          });
        }
        function replaceRow(updated) {
          const pos=records.findIndex(item=>item[key]===updated[key]);
          if (pos>=0) records[pos]=updated;
          else records.unshift(updated);
          updateSeasons();
          if (docs && filter.value && filter.value!==updated.season) filter.value='';
        }
        async function run(task) {
          if (loading || s.saving || session!==s) return;
          s.saving=true;
          root.inert=true;
          try { await task(); }
          catch(error) {
            if (session!==s) return;
            if (error.status===409) {
              notice.set('Запись уже изменена. Ваши правки остались в редакторе. Скопируйте нужное перед загрузкой новой версии.',true);
              reload.hidden=false;
            } else notice.set(error.message || 'Не удалось связаться с сервером.',true);
          } finally {
            if (session===s) { s.saving=false; root.inert=false; }
          }
        }
        function validFields(){
          const invalid=inputFields.find(field=>!field.validity.valid || (field.required && !field.value.trim()));
          if(!invalid)return true;
          if(book)book.reveal(invalid);
          else choosePane(docs?'edit':'profile');
          invalid.focus();
          invalid.reportValidity();
          notice.set('Проверьте поле «'+invalid.parentNode.firstChild.textContent+'».',true);
          return false;
        }
        function save() {
          if(!validFields())return;
          if (!docs) {
            if (current.accepted && !current.profile.name?.trim() && !current.profile.callSign?.trim()) {
              choosePane('profile');
              inputFields[0].focus();
              return notice.set('Укажите имя или позывной конвоира.',true);
            }
            const issue=fileEditor?.validate();
            if(issue){choosePane('profile');issue.reveal?.();return notice.set(issue.text,true);}
            const invalidNeed=needs.fields.find(f=>!f.validity.valid);
            if (invalidNeed) {
              choosePane('needs');
              invalidNeed.focus();
              invalidNeed.reportValidity();
              return notice.set('Укажите целое число от 0 до 100 или очистите поле.',true);
            }
            if (inventory.querySelector('.load-fields')) {
              choosePane('inventory');
              return notice.set('Сначала примените или отмените правки в инвентаре.',true);
            }
            const error=window.PPKInventory.validate(current.inventory);
            if (error) {choosePane('inventory');return notice.set(error,true);}
          }
          const {accountId,version,accepted,profile,injuries,inventory:gear}=current;
          const payload=docs?{id:current.id,version,season:current.season,title:current.title}:{accountId,version,accepted,neuro:!!current.neuro,profile,injuries,needs:current.needs,inventory:gear,removedVersion:current.removedVersion};
          if(docs){
            if(!version)payload.hidden=true;
            if(current.story){
              const {name,teaser,chapters,notes}=current.story;
              payload.story={name,teaser,chapters,notes};
            }else payload.text=current.text;
          }else{
            if(version&&!bagEdited){delete payload.inventory;payload.inventoryAccess=!gear.locked;}
            const patch=fileEditor?.patch();
            if(patch&&Object.keys(patch).length)payload.filePatch=patch;
          }
          run(async()=>{
            notice.set('Сохранение…');
            const result=await request(base+(docs?'/document':'/character'),payload);
            if (session!==s) return;
            const saved=docs?result.document:result.character;
            if(docs)verifyDocument(saved,current.hidden);
            else{
              if(!saved||saved.accountId!==accountId||saved.version<=version||saved.inventory?.locked!==gear.locked)
                throw Error('Сервер не подтвердил изменения. Обновите лист.');
              bagEdited=false;confirmAccess(saved.inventory.locked);fileEditor?.saved();
              saved.garage??=current.garage;
              current.garage=saved.garage;
              saved.applicationId??=current.applicationId;
              saved.reputation??=current.reputation;
              current.reputation=saved.reputation;
              saved.stats??=current.stats;
              current.stats=saved.stats;
              refreshPublic();
              meta.querySelector('.task-reputation').textContent=window.PPKDispatchDesk.reputation(current.reputation);
            }
            replaceRow(saved);
            current.version=saved.version;
            garage?.sync();
            if(current.removedVersion){delete current.removedVersion;content.querySelector('.ev-warning')?.remove();}
            if (docs) current.id=saved.id;
            changed=false;
            caption.textContent=docs?saved.title:displayName(saved);
            directory();
            updateState();
            reload.hidden=true;
            notice.set(docs?(saved.hidden?'Сохранено. Документ скрыт от игроков.':'Сохранено. Изменения видны игрокам.'):'Лист персонажа сохранён.',false,4000);
          });
        }
      }
      search.addEventListener('input',directory);
      filter.addEventListener('change',directory);
      updateSeasons();
      draw(records.find(row=>row[key]===initial) || records.find(row=>!docs && row.accountId===s.data.demo?.accountId) || records[0],'',atGarage);
      return {node,dirty,choose,selection:()=>current?.[key],
        atGarage:()=>!!garage?.visible(),
        dispose(){loadEditor?.destroy?.();healthEditor?.destroy?.();},
        discard(){changed=false;inventory=garage=null;}};
    }
    function access(s) {
      const node=el('article','card ev-access');
      const account=s.data.demo;
      node.append(el('div','kicker','EVO-5'),el('h2','','Тестовый вход'));
      if (!account) {
        node.append(el('p','muted','Тестовый аккаунт не настроен.'));
        return {node,hide(){}};
      }
      let timer;
      const notice=status();
      const secret=el('code','ev-value');
      function hide() {
        clearTimeout(timer);
        secret.textContent='••••••••••••';
        reveal.textContent='Показать';
        reveal.setAttribute('aria-pressed','false');
        notice.set();
      }
      const reveal=button('Показать',()=>{
        if (reveal.getAttribute('aria-pressed')==='true') return hide();
        secret.textContent=account.password;
        reveal.textContent='Скрыть';
        reveal.setAttribute('aria-pressed','true');
        timer=setTimeout(hide,20000);
      });
      hide();
      node.append(el('p','muted','Используйте эти данные для входа в EVO-5 от лица конвоира. Пароль скроется через 20 секунд.'));
      for (const key of ['login','password']) {
        const password=key==='password';
        const text=password?'Пароль':'Логин';
        const row=el('div','ev-credential');
        const copy=button('Копировать',async()=>{
          try {
            await navigator.clipboard.writeText(account[key]);
            if (s===session) notice.set(text+' скопирован.');
          } catch {
            if (s===session) notice.set('Копирование недоступно. Выделите текст вручную.',true);
          }
        });
        copy.setAttribute('aria-label','Копировать '+text.toLowerCase());
        row.append(el('b','',text),password?secret:el('code','ev-value',account.login));
        if (password) row.append(reveal);
        row.append(copy);
        node.append(row);
      }
      const links=el('div','ev-links');
      const url=el('a','primary','Открыть EVO-5 ↗');
      Object.assign(url,{href:'../../evo-5/?v=folio2',target:'_blank',rel:'noopener noreferrer'});
      url.addEventListener('click',hide);
      links.append(url);
      const demo=()=>s.data.characters.find(row=>row.accountId===account.accountId);
      if (demo()) links.append(button('Лист персонажа',()=>{
        if (s.characters.choose(demo())) s.menu.activate('characters');
      }));
      node.append(notice.line,links);
      return {node,hide};
    }
    return {open,reset,conceal,
      target(id){
        if(loading||session?.saving)return false;
        if(dirty()){if(!confirm(draftWarning))return false;reset();}
        wanted=id;return true;
      },
      invalidate(){
        if(!dirty()&&!session?.saving)return;
        // Never replace another unsaved editor in the background.
        if(!root.hidden&&session&&!session.saving){
          const current=session[session.section];
          if(current?.discard)current.discard();
        }
      }
    };
  };
})();

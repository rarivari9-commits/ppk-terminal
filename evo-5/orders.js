// The inbox only contains records already released to the current convoy member.
// Code validation, visibility and acceptance are owned by the station.
(() => {
  'use strict';
  const narrow=matchMedia('(max-width:760px), (max-height:430px)');
  const payment={talon:'Талоны',credits:'Кредиты',barter:'Бартер',other:'Другое',free:'Без оплаты'};
  const stage={new:'Входящие',active:'В работе',done:'Выполнено',failed:'Провалено'};
  const path={
    lock:'M6 10V7a6 6 0 0 1 12 0v3M5 10h14l2 2v8l-2 2H5l-2-2v-8zM13 15a1 1 0 1 1-2 0 1 1 0 1 1 2 0M12 16v2',
    key:'M14 5a5 5 0 1 1-1 8L9 17H6v3H2v-4l8-8a5 5 0 0 1 4-3m2 3h1v1h-1z',
    mark:'M12 2a7.5 7.5 0 0 1 7 10L12 22 5 12a7.5 7.5 0 0 1 7-10zm3 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
    new:'M2 5h20v14H2zM2 5l10 8L22 5M3 18l6-7m6 0 6 7',
    active:'M3 14v-3a9 9 0 1 1 3 8M3 14l-2-4m2 4 4-2M12 7v5l4 2',
    done:'M21 11v1a9 9 0 1 1-5-8M8 11l4 4L22 4',
    failed:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM9 9l6 6M9 15l6-6',
    file:'M6 2h9l4 4v16H6zM15 2v5h4M9 11h7M9 15h7M9 18h4',
    cargo:'M2.5 7 12 2l9.5 5v10L12 22l-9.5-5zM2.5 7 12 12l9.5-5M12 12v10m-5-17 10 5v4',
    shield:'M3.5 5.5 12 2l8.5 3.5v5Q20 18 12 22 4 18 3.5 10.5zM8 12l3 3 5-6',
    search:'M18 10A7.5 7.5 0 1 1 3 10a7.5 7.5 0 0 1 15 0zM16 16l6 6M7 10a3.5 3.5 0 0 1 3-3.5',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM16 6l-2 7-6 5 2-7zM10 11l4 2',
    evac:'M2 18V7h11v11H9m-6 0H2M13 18h3m5 0h1v-5l-3-4h-6M6 10v4m-2-2h4M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
    check:'M2 12l6 6L22 4',
    back:'M10 5l-7 7 7 7M3 12h18',
    close:'M4 4l16 16M20 4 4 20',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','job-icon');
    p.setAttribute('d',path[key]);svg.append(p);return svg;
  }
  const symbols=new Map([['доставка','cargo'],['сопровождение','shield'],['разведка','compass'],['поиск','search'],['эвакуация','evac']]);
  function glyph(row){
    return icon(symbols.get(row.category?.toLocaleLowerCase('ru'))||'file');
  }
  // The reticle follows the same broken rings as the network's station nodes.
  function seal(mark){
    const dial=el('div','job-seal');
    dial.setAttribute('aria-hidden','true');
    dial.append(mark);
    return dial;
  }
  function lockMark(){
    return seal(icon('lock'));
  }
  function el(tag,css,text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!=null)node.textContent=text;
    return node;
  }
  function btn(label,css,fn){
    const node=el('button',css,label);
    node.type='button';node.onclick=fn;
    return node;
  }
  function stars(value){
    const line=el('span','job-stars');
    line.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++){
      const star=icon('star');
      if(i<value)star.classList.add('lit');
      line.append(star);
    }
    return line;
  }
  function plural(amount,one,few,many){
    if(amount%100>=11&&amount%100<=14)return many;
    return amount%10===1?one:amount%10>=2&&amount%10<=4?few:many;
  }
  function reputation(value){
    const mark=el('div','job-reputation');
    mark.append(el('span','','Репутация'));
    if(!value?.count)mark.append(el('span','job-score-empty','Нет оценок'));
    else{
      const average=Number(value.average).toFixed(1).replace('.',',');
      const score=el('b','',average+' / 5');
      score.prepend(icon('star'));
      mark.append(score,el('span','',value.count+' '+plural(value.count,'оценка','оценки','оценок')));
    }
    return mark;
  }
  function kind(r){
    return r.payment==='other'&&!r.reward&&!r.amount?'free':r.payment;
  }
  function price(r){
    const k=kind(r),n=r.amount;
    if(k==='credits'||k==='talon'){
      const unit=k==='credits'?plural(n,'кредит','кредита','кредитов'):plural(n,'талон','талона','талонов');
      return n.toLocaleString('ru-RU')+' '+unit;
    }
    return payment[k]||payment.other;
  }
  const tone=(node,r)=>node.style.setProperty('--job-color',/^#[a-f0-9]{6}$/i.test(r.color)?r.color:'#ffcc7b');
  function mount(page,actions){
    let rows=[],active=null,tab='new',reading=false,busy=false,closed=false;
    let art=null,viewer=null;
    const root=el('section','paper orders'),header=el('div','job-head'),tabs=el('div','job-tabs');
    const inbox=btn('Входящие','',()=>chooseTab('new')),work=btn('Выполнение','',()=>chooseTab('work'));
    const form=el('form','job-code'),input=el('input'),submit=el('button','','Открыть');
    const totals=el('dl','job-totals');
    const counts=new Map();
    for(const key of ['active','done','failed']){
      const item=el('div'),label=el('dt','',stage[key]),value=el('dd');
      label.prepend(icon(key));
      item.dataset.stage=key;
      item.append(label,value);totals.append(item);
      counts.set(key,value);
    }
    form.noValidate=true;input.type='text';input.placeholder='Код задания';input.setAttribute('aria-label','Код задания');
    Object.assign(input,{required:true,autocomplete:'off',spellcheck:false,maxLength:80,autocapitalize:'characters'});
    const feedback=el('div','job-error');feedback.setAttribute('role','alert');feedback.hidden=true;
    const body=el('div','job-body'),rail=el('section','job-rail'),filters=el('div','job-filters');
    const list=el('div','job-list'),detail=el('article','job-detail'),panel=el('div','job-panel');
    detail.tabIndex=0;
    detail.setAttribute('aria-label','Сведения о задании');
    const back=btn('К списку','job-back',()=>toList());
    back.prepend(icon('back'));
    const lookup=el('input','job-search'),filterFields=new Map();
    lookup.type='search';lookup.placeholder='Поиск';lookup.setAttribute('aria-label','Поиск по заданиям');
    lookup.oninput=()=>renderList(true);
    list.setAttribute('aria-label','Задания');list.setAttribute('role','group');
    tabs.append(inbox,work);
    form.append(icon('key'),input,submit);
    header.append(tabs,form,totals,reputation());
    rail.append(filters,list);panel.append(back,detail);
    body.append(rail,panel);root.append(header,feedback,body);
    page.append(root);

    function report(text=''){
      feedback.hidden=!text;
      feedback.textContent=text;
    }
    function toList(){
      if(busy||!reading||!narrow.matches)return false;
      setReading(false);
      list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      return true;
    }
    function setReading(on){
      reading=on;
      root.classList.toggle('job-reading',on);
      if(on&&narrow.matches)page.scrollTop=0;
    }
    function showView(){
      if(!narrow.matches&&active) setReading(true);
      else if(narrow.matches&&!active)setReading(false);
      if(!narrow.matches&&active?.imageCount&&!detail.querySelector('.job-media'))loadArt(active);
    }
    narrow.addEventListener('change',showView);
    function options(key,label,values,display=v=>v){
      let field=filterFields.get(key);
      if(!field){
        field=el('select');field.setAttribute('aria-label',label);
        filterFields.set(key,field);
        field.onchange=()=>renderList(true);
        filters.append(field);
      }
      const selected=field.value;
      field.replaceChildren(new Option(label,''));
      const choices=[...new Set(values.filter(Boolean))].sort((a,b)=>display(a).localeCompare(display(b),'ru'));
      for(const value of choices)field.add(new Option(display(value),value));
      field.value=choices.includes(selected)?selected:'';
      field.hidden=!choices.length;
    }
    function choices(){
      return rows.filter(r=>tab==='new'?r.stage==='new':r.stage!=='new');
    }
    function updateFilters(){
      const source=choices();
      options('outpost','Аванпост',source.map(r=>r.outpost));
      options('payment','Оплата',source.map(kind),v=>payment[v]||payment.other);
      options('category','Категория',source.map(r=>r.category));
      lookup.hidden=source.length<5&&!lookup.value;
      if(!lookup.isConnected)filters.append(lookup);
      filters.hidden=!source.length;
    }
    function reset(){
      for(const field of filterFields.values())field.value='';
      lookup.value='';
    }
    function chooseTab(next){
      if(busy)return;
      if(tab!==next){
        tab=next;reset();list.scrollTop=0;report();
      }
      setReading(false);update();
    }
    function stopArt(){
      art?.abort();art=null;
      viewer?.close();viewer?.remove();viewer=null;
    }
    function enlarge(src,label){
      const pop=viewer=el('dialog','job-viewer');
      pop.setAttribute('aria-label',label);
      const close=btn('','job-close',()=>pop.close());
      close.setAttribute('aria-label','Закрыть изображение');close.append(icon('close'));
      const image=el('img');image.alt=label;image.src=src;
      pop.append(image,close);
      pop.onclick=e=>{if(e.target===pop)pop.close();};
      pop.onclose=()=>{pop.remove();if(viewer===pop)viewer=null;};
      root.append(pop);pop.showModal();
    }
    async function loadArt(row){
      if(closed||!row?.imageCount||(narrow.matches&&!reading))return;
      const slot=detail.querySelector('.job-attachments');
      if(!slot)return;
      const media=el('div','job-media');
      media.setAttribute('aria-busy','true');slot.replaceChildren(media);
      const req=art=new AbortController();
      const timer=setTimeout(()=>req.abort(),16000);
      try{
        const reply=await actions.send({action:'art',id:row.id,version:row.version},req.signal);
        if(art!==req||closed)return;
        if(!Array.isArray(reply.images)||reply.images.length!==row.imageCount)throw Error();
        reply.images.forEach((src,i)=>{
          const label=row.title+' · Изображение '+(i+1);
          const preview=btn('','',()=>enlarge(src,label));
          const img=el('img');img.alt=label;img.src=src;img.decoding='async';
          preview.append(img);media.append(preview);
        });
      }catch(e){
        if(art!==req||closed)return;
        if(e.status===401||e.status===403||e.status===409){actions.refresh();return;}
        media.append(btn('Загрузить изображения повторно','job-retry',()=>loadArt(row)));
      }finally{
        clearTimeout(timer);
        if(art===req)art=null;
        media.removeAttribute('aria-busy');
      }
    }
    function fact(line,label,value){
      if(!value)return;
      const pair=el('div');
      pair.append(el('dt','',label),el('dd','',value));line.append(pair);
    }
    function show(row,focus=false){
      if(row&&active?.id===row.id&&active?.version===row?.version&&detail.firstChild){
        if(row?.imageCount&&!detail.querySelector('.job-media'))loadArt(row);
        if(focus)detail.focus({preventScroll:true});
        return;
      }
      const pos=row&&active?.id===row.id&&active?.stage===row.stage?detail.scrollTop:0;
      stopArt();active=row;
      panel.querySelector('.job-actions')?.remove();
      detail.replaceChildren();detail.scrollTop=0;
      if(!row){
        setReading(false);
        const empty=el('div','job-empty');
        detail.style.removeProperty('--job-color');
        delete detail.dataset.stage;
        empty.append(seal(icon(choices().length?'search':tab==='new'?'new':'file')),el('p','',choices().length?'Совпадений нет':tab==='new'?'Новых заданий нет':'Принятых заданий нет'));
        detail.append(empty);
        return;
      }
      tone(detail,row);
      detail.dataset.stage=row.stage;
      const flag=el('div','job-flag');
      const status=row.stage==='new'?(row.delivery==='code'?'По коду':'По связи'):stage[row.stage];
      const label=el('span','job-state',status);
      label.prepend(icon(row.stage));
      flag.append(label,el('span','',row.category));
      const info=el('section','job-text'),facts=el('dl','job-facts');
      const place=el('div','job-station',row.outpost);
      place.prepend(icon('mark'));place.hidden=!row.outpost;
      fact(facts,'Заказчик',row.client);
      const reward=[kind(row)==='other'?'':price(row),row.reward].filter(Boolean).join(' · ');
      fact(facts,'Оплата',reward);
      const heading=el('header','job-heading');
      heading.append(el('h2','',row.title),place,seal(glyph(row)));
      info.append(flag,heading,facts);
      if(row.stage==='done'||row.stage==='failed'){
        const review=el('section','job-review');
        review.append(el('h3','','Оценка заказчика'));
        if(row.rating){
          const score=el('b','',row.rating+' / 5');
          score.prepend(stars(row.rating));review.append(score);
        }else review.append(el('span','job-pending','Без оценки'));
        if(row.review)review.append(el('p','',row.review));
        info.append(review);
      }
      if(row.imageCount)info.append(el('div','job-attachments'));
      info.append(el('p','job-description',row.body));
      detail.append(info);
      if(row.stage==='new'){
        const accept=btn('Принять задание','job-accept',()=>change({action:'accept',id:row.id,version:row.version}));
        accept.prepend(icon('check'));
        const actions=el('div','job-actions');
        actions.append(accept);panel.append(actions);
      }
      if(focus)detail.focus({preventScroll:true});
      loadArt(row);
      detail.scrollTop=pos;
    }
    function renderList(resetPosition=false,wanted){
      const source=choices();
      root.classList.toggle('job-none',!source.length);
      const term=lookup.value.trim().toLocaleLowerCase('ru');
      const visible=source.filter(row=>{
        for(const [key,field] of filterFields){
          if(field.value&&field.value!==(key==='payment'?kind(row):row[key]))return false;
        }
        return !term||[row.title,row.body,row.outpost,row.category,row.client,row.reward].join(' ').toLocaleLowerCase('ru').includes(term);
      });
      const pos=resetPosition?0:list.scrollTop;
      // Preserve the first visible dispatch when new items arrive above it.
      const railTop=pos&&!wanted?list.getBoundingClientRect().top:0;
      const anchor=pos&&!wanted?[...list.querySelectorAll('.job-row')].find(n=>n.getBoundingClientRect().bottom>railTop):null;
      const oldTop=anchor?.getBoundingClientRect().top;
      const keyFocus=list.contains(document.activeElement)?document.activeElement?.dataset.id:null;
      const selected=visible.find(row=>row.id===(wanted||active?.id))||visible.find(row=>row.stage==='active')||visible[0];
      const content=document.createDocumentFragment();
      for(const s of tab==='new'?['new']:['active','done','failed']){
        const group=visible.filter(row=>row.stage===s);
        if(s!=='new'){
          const key=s==='active'?'acceptedAt':'completedAt';
          group.sort((a,b)=>(b[key]||'').localeCompare(a[key]||''));
        }
        if(tab!=='new'&&group.length){
          const caption=el('h3','job-group',stage[s]);
          caption.dataset.stage=s;caption.prepend(icon(s));
          content.append(caption);
        }
        for(const row of group){
          const item=btn('','job-row',()=>{
            if(busy)return;
            const prev=list.querySelector('[aria-pressed=true]');
            prev?.setAttribute('aria-pressed','false');
            item.setAttribute('aria-pressed','true');
            setReading(true);report();show(row,narrow.matches);
          });
          item.dataset.id=row.id;tone(item,row);
          item.setAttribute('aria-pressed',String(row===selected));
          const meta=el('span','job-meta');
          meta.append(el('span','',row.outpost||row.client||row.category||stage[s]));
          if(row.rating) {
            const score=el('span','job-rating',row.rating+' / 5');
            score.prepend(icon('star'));meta.append(score);
          }
          item.append(glyph(row),meta,el('strong','',row.title),el('span','job-pay',kind(row)==='other'?row.reward:price(row)));
          content.append(item);
        }
      }
      if(!visible.length&&source.length){
        const clear=btn('Сбросить фильтры','job-retry',()=>{reset();update();});
        content.append(el('p','job-pending','Совпадений нет'),clear);
      }
      list.replaceChildren(content);
      list.scrollTop=pos;
      if(anchor||keyFocus){
        const nodes=[...list.querySelectorAll('.job-row')];
        if(anchor){
          const current=nodes.find(n=>n.dataset.id===anchor.dataset.id);
          if(current)list.scrollTop+=current.getBoundingClientRect().top-oldTop;
        }
        if(keyFocus)nodes.find(n=>n.dataset.id===keyFocus)?.focus({preventScroll:true});
      }
      if(wanted&&!narrow.matches)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
      show(selected,!!wanted);
    }
    function update(tasks,rep,wanted){
      if(tasks){
        rows=tasks;
        header.querySelector('.job-reputation').replaceWith(reputation(rep));
        const n={new:0,active:0,done:0,failed:0};
        for(const row of rows)n[row.stage]++;
        for(const [key,value] of counts)value.textContent=n[key];
        inbox.replaceChildren('Входящие ',el('span','',n.new));
        work.replaceChildren('Выполнение ',el('span','',rows.length-n.new));
      }
      back.lastChild.textContent=tab==='new'?'Входящие':'Выполнение';
      inbox.setAttribute('aria-pressed',String(tab==='new'));
      work.setAttribute('aria-pressed',String(tab==='work'));
      updateFilters();
      renderList(false,wanted);
    }
    async function change(payload){
      if(closed||busy)return;
      busy=true;report();
      header.inert=body.inert=true;
      root.setAttribute('aria-busy','true');
      try{
        const result=await actions.mutate(payload);
        if(closed)return;
        header.inert=body.inert=false;
        if(payload.action==='unlock')input.value='';
        tab=result.task.stage==='new'?'new':'work';
        reset();setReading(true);
        update(result.tasks,result.reputation,result.task.id);
      }catch(error){
        if(closed)return;
        header.inert=body.inert=false;
        report(error.status===409?'Задание изменилось или больше недоступно.':error.message);
        if(payload.action==='unlock'){input.focus();input.select();}
      }finally{
        busy=false;header.inert=body.inert=false;
        root.removeAttribute('aria-busy');
      }
    }
    input.oninput=()=>report();
    form.onsubmit=e=>{
      e.preventDefault();
      if(!input.value.trim()){report('Введите код задания.');input.focus();return;}
      change({action:'unlock',code:input.value.trim()});
    };
    return {update,toList,scan(){
      if(busy)return;
      setReading(false);input.focus();input.select();
    },clearCode(){input.value='';},destroy(){
      closed=true;stopArt();
      narrow.removeEventListener('change',showView);input.value='';
    }};
  }
  window.PPKOrders=Object.freeze({mount,reputation,lockMark});
})();

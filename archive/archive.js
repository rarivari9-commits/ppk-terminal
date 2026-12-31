(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const books=byId('books'),notes=byId('notes'),search=byId('query'),seasons=byId('season');
  const notice=byId('notice'),retry=byId('retry'),refresh=byId('refresh'),back=byId('hub');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function displayState(){
    document.body.classList.toggle('quiet',motion.matches);
    // Stop painting the terminal while a full-screen edition owns the screen.
    window.PPKMatrix?.state(false,!!document.querySelector('dialog[open]'),motion.matches);
  }
  new MutationObserver(displayState).observe(document.body,{childList:true});
  motion.addEventListener('change',displayState);
  displayState();
  let entries=[],request=null;
  function make(tag,cls='',text=''){
    const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
  }
  function message(text,again=false){
    notice.textContent=text;notice.hidden=!text;retry.hidden=!again;
  }
  function cover(doc,index){
    const {name,teaser,cover}=doc.story;
    const book=make('button','dossier');
    book.type='button';
    book.setAttribute('aria-haspopup','dialog');
    book.setAttribute('aria-label',[doc.season,name,doc.title].filter(Boolean).join(' · '));
    const mark=make('span','registry');
    mark.append(make('span','',doc.season),make('span','serial',String(index+1).padStart(2,'0')));
    const front=make('span','portrait');
    front.setAttribute('aria-hidden','true');
    const fallback=()=>front.replaceChildren(make('span','initial',Array.from(name||doc.title)[0]));
    if(/^data:image\/webp;base64,/i.test(cover)){
      const portrait=make('img');
      portrait.alt='';portrait.loading='lazy';portrait.decoding='async';portrait.draggable=false;
      portrait.onerror=fallback;portrait.src=cover;
      front.append(portrait);
    }else fallback();
    const copy=make('span','copy');
    copy.append(make('strong','name',name),make('span','story-title',doc.title));
    if(teaser)copy.append(make('span','teaser',teaser));
    copy.append(make('span','read','Открыть'));
    book.append(mark,front,copy);
    // No hover or viewport prefetch. The reader obtains a fresh edition only on activation.
    book.onclick=async()=>{
      try{await window.PPKChronicle.open(doc)}
      catch{message('Не удалось открыть издание. Обновите страницу.')}
    };
    return book;
  }
  function note(doc){
    const paper=make('details'),title=make('summary');
    title.append(make('span','',doc.season),doc.title);
    paper.append(title);
    paper.ontoggle=()=>{
      if(paper.open&&paper.childElementCount===1)paper.append(make('div','field-note',doc.text))
    };
    return paper;
  }
  const normalized=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  function filter(){
    const term=normalized(search.value);
    let b=0,n=0;
    for(const entry of entries){
      const on=(!seasons.value||entry.season===seasons.value)&&entry.words.includes(term);
      entry.node.hidden=!on;
      if(on)entry.story?b++:n++;
    }
    books.hidden=!b;notes.hidden=!n;
    const total=b+n;
    byId('count').textContent=total===entries.length?'Записей · '+total:'Найдено · '+total+' / '+entries.length;
    message(b+n?'':entries.length?'Совпадений нет.':'В архиве пока нет записей.');
  }
  async function load(){
    if(request)return;
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    refresh.disabled=true;
    message('Загружаем список…');
    try{
      const api=window.PPKPrivateAPI.forRole('guest');
      const {documents}=await api.request('evo/shelf',{signal:controller.signal});
      if(!Array.isArray(documents))throw Error();
      const docs=documents.filter(doc=>doc&&doc.hidden!==true&&typeof doc.title==='string');
      window.PPKChronicle?.sync?.(docs);
      const old=seasons.value;
      const names=[...new Set(docs.map(doc=>doc.season).filter(Boolean))];
      seasons.replaceChildren(new Option('Все сезоны',''),...names.map(n=>new Option(n,n)));
      seasons.value=names.includes(old)?old:'';
      seasons.hidden=names.length<2;
      books.replaceChildren();notes.replaceChildren();
      entries=docs.map((doc,index)=>{
        const node=doc.story?cover(doc,index):note(doc);
        (doc.story?books:notes).append(node);
        return {node,season:doc.season,story:!!doc.story,words:normalized([doc.season,doc.title,doc.story?.name,doc.story?.teaser,doc.text].join(' '))};
      });
      byId('filters').hidden=!entries.length;
      filter();
    }catch{
      entries=[];books.replaceChildren();notes.replaceChildren();
      books.hidden=notes.hidden=byId('filters').hidden=true;
      byId('count').textContent='';
      window.PPKChronicle?.sync?.([]);
      message('Нет связи с архивом. Повторите попытку.',true);
    }finally{
      clearTimeout(timeout);request=null;refresh.disabled=false
    }
  }
  if(parent!==window&&new URLSearchParams(location.search).get('host')==='tilda'){
    back.onclick=event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      parent.postMessage('ppk:archive:back','https://neidksalotil-inspiration.ru');
    };
  }
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.repeat||document.querySelector('dialog[open]'))return;
    if(event.target===search&&search.value){
      event.preventDefault();search.value='';filter();return;
    }
    if(event.target===seasons)return;
    event.preventDefault();back.click();
  });
  search.oninput=filter;seasons.onchange=filter;refresh.onclick=retry.onclick=load;
  addEventListener('pageshow',e=>{if(e.persisted)load()});
  load();
})();

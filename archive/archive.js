(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const books=byId('books'),notes=byId('notes'),search=byId('query'),seasons=byId('season');
  const notice=byId('notice'),retry=byId('retry'),refresh=byId('refresh'),back=byId('back');
  let entries=[],request=null;
  function make(tag,cls='',text=''){
    const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
  }
  function message(text,again=false){
    notice.textContent=text;notice.hidden=!text;retry.hidden=!again;
  }
  function cover(doc){
    const {name,teaser,accent,cover}=doc.story;
    const book=make('button','season-book');
    book.type='button';
    book.setAttribute('aria-haspopup','dialog');
    book.setAttribute('aria-label',[doc.season,name,doc.title].filter(Boolean).join(' · '));
    if(/^#[a-f0-9]{6}$/i.test(accent))book.style.setProperty('--binding',accent);
    const front=make('span','season-cover'),portrait=make('img');
    front.setAttribute('aria-hidden','true');
    portrait.alt='';portrait.loading='lazy';portrait.decoding='async';portrait.draggable=false;
    if(/^data:image\/webp;base64,/i.test(cover))portrait.src=cover;
    front.append(portrait,make('span','season-stamp',name),make('span','season-rule'));
    const copy=make('span','season-info');
    copy.append(make('span','season-issue',doc.season),make('strong','season-title',doc.title));
    if(teaser)copy.append(make('span','season-excerpt',teaser));
    copy.append(make('span','season-read','Открыть обложку'));
    book.append(front,copy);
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
    byId('count').textContent='Записей · '+(b+n);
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
      const docs=documents.filter(doc=>doc&&typeof doc.title==='string');
      window.PPKChronicle?.sync?.(docs);
      const old=seasons.value;
      const names=[...new Set(docs.map(doc=>doc.season).filter(Boolean))];
      seasons.replaceChildren(new Option('Все сезоны',''),...names.map(n=>new Option(n,n)));
      seasons.value=names.includes(old)?old:'';
      seasons.hidden=names.length<2;
      books.replaceChildren();notes.replaceChildren();
      entries=docs.map(doc=>{
        const node=doc.story?cover(doc):note(doc);
        (doc.story?books:notes).append(node);
        return {node,season:doc.season,story:!!doc.story,words:normalized([doc.title,doc.story?.name,doc.story?.teaser,doc.text].join(' '))};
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
  if(new URLSearchParams(location.search).get('from')==='evo'){
    back.onclick=event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(history.length===1){try{window.close()}catch{}}
      setTimeout(()=>{if(!window.closed)location.assign(back.href)},180);
    }
  }
  search.oninput=filter;seasons.onchange=filter;refresh.onclick=retry.onclick=load;
  addEventListener('pageshow',e=>{if(e.persisted)load()});
  load();
})();

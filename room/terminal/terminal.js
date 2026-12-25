(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const input=$('command'), output=$('output'), welcome=$('welcome'), modal=$('map-dialog');
  const canvas=$('viadeyl'), g=canvas.getContext('2d');
  const onlineEdition=/^https?:$/.test(location.protocol) && !!window.PPK_COLLECTION_API;
  const withdrawnKey='ppk.archive.withdrawn.v1';
  let withdrawn=[];
  if (onlineEdition) try {
    const saved=JSON.parse(localStorage.getItem(withdrawnKey));
    if (Array.isArray(saved)) withdrawn=saved;
  } catch {}
  let records = window.PPK_ARCHIVE.filter(r=>!withdrawn.includes(r.id));
  let byCommand = new Map(records.map(record=>[record.command, record]));
  function commandList() {
    return [
      ['справка','Показать список команд'],
      ...records.map(record=>[record.command,record.description]),
      ['очистить','Очистить экран терминала'],
      ['выход','Выйти из терминала']
    ];
  }
  const aliases=new Map(Object.entries({
    'помощь':'справка', 'команды':'справка', 'help':'справка', '?':'справка',
    'конвоиры':'конвои','фракции':'аванпосты','локации':'карта',
    'clear':'очистить','exit':'выход','выйти':'выход',
    'выйти из терминала':'выход','выход из терминала':'выход'
  }));
  const media = name => window.PPK_TERMINAL_ASSETS?.[name] || '../media/'+name;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=matchMedia('(hover: hover) and (pointer: fine)');
  const stepAway=$('step-away');
  function exitHint(){
    const phone=!desktop.matches;
    stepAway.querySelector('kbd').textContent=phone?'↓↓':'↓';
    stepAway.querySelector('small').textContent=phone?'Проведите двумя пальцами вниз':'Нажмите ↓ в пустой строке';
  }
  desktop.addEventListener('change',exitHint);
  exitHint();
  const session=window.PPKTerminalSession;
  const history=[];
  let historyIndex=0, draft='', sound, ready=false, leaving=false;
  let profile, activeFrame=0, lastPaint=-Infinity, uptime=0, origin=performance.now();
  const reduced = () => motion.matches || profile?.effects===false;
  function paint(now) {
    activeFrame=0;
    if (document.hidden || welcome.hidden || leaving || !g) return;
    if (reduced() || now-lastPaint>=1000/24) {
      window.drawViadeyl(g,reduced()?1.2:uptime+(now-origin)/1000,canvas.width,canvas.height,{transparent:true,zoom:1.32});
      lastPaint=now;
    }
    if(!reduced()) activeFrame=requestAnimationFrame(paint);
  }
  function stopOrb() {
    if(activeFrame) cancelAnimationFrame(activeFrame);
    activeFrame=0;
    uptime+=(performance.now()-origin)/1000;
    origin=performance.now();
  }
  function updateOrb() {
    stopOrb();lastPaint=-Infinity;
    if(!welcome.hidden && !document.hidden && !leaving) paint(performance.now());
  }
  function updateProfile(p) {
    profile=p;
    $('operator').textContent=p.guest?'гость':p.name;
    document.body.classList.toggle('quiet',reduced());
    document.body.classList.toggle('reduced-effects',reduced());
    stepAway.hidden=!p.training && window!==window.parent;
    if (!sound) sound=window.PPKTerminalSound.mount({enabled:p.sound,volume:p.volume,assetURL:media});
    else {sound.setVolume(p.volume);sound.setEnabled(p.sound);}
    updateOrb();
  }
  function element(tag,cls,text) {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function button(text,command) {
    const b=element('button','cmd-name',text);
    b.type='button';b.dataset.command=command;return b;
  }
  function showHelp(entry) {
    entry.dataset.help='yes';
    entry.append(element('h2','','Каталог команд'));
    const list=element('dl','catalog');
    for(const [cmd,description] of commandList()) {
      const row=element('div','catalog-row'), term=element('dt');
      term.append(cmd==='выход' ? element('code','typed-command',cmd) : button(cmd,cmd));
      row.append(term,element('dd','',description));list.append(row);
    }
    entry.append(list);
  }
  function pictureURL(src) {
    if (/^(?:archive-(?:map|mosaic)|world-0[2-8])\.webp$/.test(src)) return media(src);
    if (!window.PPK_COLLECTION_API) return '';
    try {
      const url = new URL(src);
      const origin = new URL(window.PPK_COLLECTION_API).origin;
      if (url.protocol==='https:' && url.origin===origin && !url.search && !url.hash &&
          url.pathname.startsWith('/storage/v1/object/public/ppk-archive/')) return url.href;
    } catch {}
    return '';
  }
  function showPicture(entry, block, record, first) {
    const src = pictureURL(block.src);
    if (!src) return;
    const figure = element('figure','archive-print');
    const isMap = record.id==='map' && block.src==='archive-map.webp';
    const frame = element(isMap?'button':'div','print-frame');
    const image = new Image();
    image.alt = block.alt || block.caption || '';
    image.decoding='async';
    image.loading=first?'eager':'lazy';
    if (isMap) { image.width=948; image.height=1600; }
    else if (block.src==='archive-mosaic.webp') { image.width=2048; image.height=824; }
    else if (/^world-0[2-8]\.webp$/.test(block.src)) {
      image.width=block.src==='world-06.webp'?1280:2048;
      image.height=block.src==='world-06.webp'?720:915;
    }
    const caption = element('figcaption');
    window.PPKArchiveCaption(caption,block.caption || '');
    if (isMap) {
      figure.classList.add('is-map');
      frame.type='button';
      frame.classList.add('read-image');
      frame.setAttribute('aria-label','Развернуть маршрутную карту');
      frame.addEventListener('click',()=>openMap(src,image.alt));
      caption.append(element('span','','Развернуть ↗'));
    }
    image.addEventListener('error',()=>{
      frame.hidden=true;
      caption.textContent=[block.caption,'Изображение не загрузилось.'].filter(Boolean).join(' ');
    },{once:true});
    image.src=src;
    frame.append(image);
    figure.append(frame,caption);
    entry.append(figure);
  }
  function showRecord(entry, record, logVisit=true) {
    entry.dataset.record=record.id;
    entry.append(element('h2','',record.title));
    let first=true;
    for (const block of record.blocks) {
      if (block.type==='text') entry.append(element('p','',block.text));
      if (block.type==='image') {
        showPicture(entry,block,record,first);
        first=false;
      }
    }
    if(logVisit) session.record(record.id,record.title);
  }
  function openMap(src,alt) {
    const image=$('map-image'); image.src=src; image.alt=alt;
    modal.querySelector('.map-pan').classList.remove('full');$('map-scale').textContent='1:1';
    modal.showModal();$('map-close').focus({preventScroll:true});
    sound?.confirm();
  }
  function updateCatalog(incoming,hiddenIds=[]) {
    if (leaving || !incoming.every(r=>typeof r?.command==='string' && typeof r.id==='string' &&
        typeof r.title==='string' && typeof r.description==='string' && Array.isArray(r.blocks))) return;
    const previous=records;
    const hidden=new Set(hiddenIds);
    try { localStorage.setItem(withdrawnKey,JSON.stringify(hiddenIds)); } catch {}
    if (hidden.has('map') && modal.open) modal.close();
    const published=new Map(incoming.map(record=>[record.id,record]));
    records=window.PPK_ARCHIVE.map(bundled=>{
      const record=published.get(bundled.id) || bundled;
      published.delete(bundled.id);
      return record;
    }).concat([...published.values()]).filter(r=>!hidden.has(r.id));
    byCommand=new Map(records.map(record=>[record.command,record]));
    const fingerprint=list=>JSON.stringify(list.map(r=>[r.command,r.description]));
    const changed=fingerprint(previous)!==fingerprint(records);
    // A reader can scroll back to several open copies of the same article.
    // Compare the body once per ID, without adding visits to the room history.
    const updates=new Map();
    const scroll=output.scrollTop;
    for(const entry of output.children) {
      const log=entry.querySelector('.logline');
      if(entry.dataset.help && changed) {
        entry.replaceChildren(log); showHelp(entry);
      } else if (entry.dataset.record) {
        const record=records.find(r=>r.id===entry.dataset.record);
        if (!record) {
          entry.replaceChildren(element('p','','Запись снята с публикации.'));
          delete entry.dataset.record;
          if(entry===output.lastElementChild) $('response-status').textContent='Запись недоступна.';
        } else {
          if(!updates.has(record.id)) {
            const old=previous.find(r=>r.id===record.id);
            updates.set(record.id,old?.title!==record.title || JSON.stringify(old?.blocks)!==JSON.stringify(record.blocks));
          }
          if(updates.get(record.id)) {
            entry.replaceChildren(log); showRecord(entry,record,false);
            if(entry===output.lastElementChild) $('response-status').textContent=record.title;
          }
        }
      }
    }
    output.scrollTop=scroll;
  }
  const feed=window.PPKArchiveFeed.connect(updateCatalog);
  function focusInput() {
    if(desktop.matches && !leaving)input.focus({preventScroll:true});
  }
  function leave() {
    if(leaving)return;
    leaving=true;feed.close();stopOrb();sound?.destroy();
    session.leave();
  }
  function run(raw) {
    if(!ready || leaving)return;
    const value=String(raw).trim().slice(0,128);
    if(!value)return;
    const normal=value.toLocaleLowerCase('ru-RU').replace(/\s+/g,' ');
    const command=aliases.get(normal)||normal;
    if(history[history.length-1]!==value)history.push(value);
    if(history.length>80)history.shift();
    historyIndex=history.length;draft='';input.value='';
    if(command==='выход'){leave();return;}
    if(command==='очистить'){
      sound?.confirm();output.replaceChildren();output.hidden=true;welcome.hidden=false;
      $('response-status').textContent='Экран очищен.';updateOrb();focusInput();return;
    }
    const record=byCommand.get(command), known=command==='справка'||record;
    const entry=element('section','entry');
    entry.append(element('div','logline',value));
    if(known){
      sound?.confirm();
      if(record)showRecord(entry,record);else showHelp(entry);
    }else{
      sound?.error();
      const error=element('p','','Команда не распознана. Наберите ');
      error.append(button('справка','справка'),document.createTextNode(', чтобы открыть каталог.'));
      entry.append(error);
      feed.refresh().then(()=>{
        const latest=byCommand.get(command);
        if (!latest || leaving || !entry.isConnected) return;
        error.remove();
        showRecord(entry,latest);
        if(entry===output.lastElementChild) $('response-status').textContent=latest.title;
      });
    }
    welcome.hidden=true;stopOrb();output.hidden=false;output.append(entry);
    if(output.childElementCount>32)output.firstElementChild.remove();
    $('response-status').textContent=record?.title || (known?'Каталог команд':'Команда не распознана.');
    output.scrollTop+=entry.getBoundingClientRect().top-output.getBoundingClientRect().top-14;
    focusInput();
  }
  $('shell').addEventListener('submit',event=>{event.preventDefault();run(input.value);});
  stepAway.addEventListener('click',leave);
  // Only an empty prompt at the end of history is an exit. A held key
  // cannot close the terminal while the player is stepping through commands.
  function canStepAway(){
    return !leaving&&!modal.open&&(!!profile||window===window.parent);
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='ArrowDown'||e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||e.metaKey||e.ctrlKey)return;
    if(!canStepAway()||input.value||historyIndex<history.length)return;
    e.preventDefault();leave();
  },true);
  let pair=null;
  document.addEventListener('touchstart',e=>{
    pair=null;
    if(e.touches.length!==2||!canStepAway())return;
    pair=Array.from(e.touches,t=>({id:t.identifier,x:t.clientX,y:t.clientY}));
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!pair||!canStepAway()||e.touches.length!==2){pair=null;return;}
    const [a,b]=pair.map(p=>Array.from(e.touches).find(t=>t.identifier===p.id));
    if(!a||!b){pair=null;return;}
    const dx=a.clientX-pair[0].x,dy=a.clientY-pair[0].y;
    const ex=b.clientX-pair[1].x,ey=b.clientY-pair[1].y;
    if(Math.min(dy,ey)<-12||Math.hypot(dx-ex,dy-ey)>36){pair=null;return;}
    if(dy<=1.4*Math.abs(dx)||ey<=1.4*Math.abs(ex))return;
    if(e.cancelable)e.preventDefault();
    if(Math.min(dy,ey)>=Math.min(84,Math.max(52,innerHeight*.085))){
      pair=null;leave();
    }
  },{passive:false});
  for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>pair=null,{passive:true});
  input.addEventListener('input',event=>{sound?.key(event);historyIndex=history.length;draft=input.value;});
  input.addEventListener('keydown',event=>{
    if(event.isComposing || event.ctrlKey || event.metaKey || event.altKey)return;
    if(event.key==='Tab' && !event.shiftKey && input.value.trim()){
      const prefix=input.value.trim().toLocaleLowerCase('ru-RU');
      const matches=commandList().filter(([name])=>name.startsWith(prefix)&&name!==prefix);
      if(matches.length===1){event.preventDefault();input.value=matches[0][0];draft=input.value;}
    }else if(!event.shiftKey&&(event.key==='ArrowUp'||(event.key==='ArrowDown'&&historyIndex<history.length))&&history.length){
      event.preventDefault();
      if(historyIndex===history.length)draft=input.value;
      historyIndex=Math.max(0,Math.min(history.length,historyIndex+(event.key==='ArrowUp'?-1:1)));
      input.value=historyIndex===history.length?draft:history[historyIndex];
      input.setSelectionRange(input.value.length,input.value.length);
    }
  });
  output.addEventListener('click',event=>{
    const button=event.target.closest('[data-command]');
    if(button)run(button.dataset.command);
  });
  $('map-close').addEventListener('click',()=>modal.close());
  $('map-scale').addEventListener('click',()=>{
    const pan=modal.querySelector('.map-pan'),full=pan.classList.toggle('full');
    $('map-scale').textContent=full?'Вписать':'1:1';
    if(!full)pan.scrollTo(0,0);
  });
  modal.addEventListener('click',event=>{if(event.target===modal)modal.close();});
  document.addEventListener('visibilitychange',updateOrb);
  motion.addEventListener('change',()=>{document.body.classList.toggle('quiet',reduced());updateOrb();});
  window.addEventListener('ppk:terminal-profile',e=>updateProfile(e.detail));
  window.addEventListener('pagehide',e=>{stopOrb();if(!e.persisted)sound?.destroy();});
  window.addEventListener('pageshow',updateOrb);
  paint(performance.now());
  const opening=new Promise(resolve=>setTimeout(resolve,motion.matches?150:1050));
  session.ready.then(p=>{if(!profile && !leaving)updateProfile(p);});
  Promise.all([opening,feed.refresh()]).then(async()=>{
    if(leaving)return;
    $('salute').textContent='Канал открыт. Слушаю, конвоир.';
    $('controls').hidden=false;ready=true;
    const requested=location.hash.slice(1);
    if (requested && !records.some(item=>item.id===requested)) await feed.refresh();
    if (leaving) return;
    const record=records.find(item=>item.id===requested);
    if(record)run(record.command);else focusInput();
  });
})();

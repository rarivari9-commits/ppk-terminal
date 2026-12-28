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
  const R=window.PPKRecords, dossiers=window.PPKDossiers;
  const root=document.documentElement;
  const params=new URLSearchParams(location.search);
  const embedded=parent!==window;
  let docked=embedded && params.get('docked')==='1';
  let disk=Object.hasOwn(R.disks,params.get('disk'))?params.get('disk'):'atlas';
  let all=window.PPK_ARCHIVE.filter(r=>!withdrawn.includes(r.id)).map(R.decode);
  let records, byId, byCommand, pins=[];
  const mounted=record=>record.meta.disks.includes(disk);
  const pinKey=()=> 'ppk.viadeyl.pins.v1.'+disk;
  const selected=id=>id==='@help'?'справка':records.find(r=>r.id===id)?.command;
  function commandList(){
    return ['справка','очистить','выход',...new Set(records.flatMap(r=>[r.command,...r.meta.aliases]))];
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
  const signal=$('signal'), small=signal.getContext('2d');
  function paint(now) {
    activeFrame=0;
    if(document.hidden||leaving||!g||!small)return;
    const still=reduced()||docked;
    if(still || now-lastPaint>=1000/22){
      const seconds=reduced()?1.2:uptime+(now-origin)/1000;
      if(!welcome.hidden)window.drawViadeyl(g,seconds,canvas.width,canvas.height,{transparent:true,zoom:1.32});
      window.drawViadeyl(small,seconds,signal.width,signal.height,{transparent:true,zoom:1.76});
      lastPaint=now;
    }
    if(!still)activeFrame=requestAnimationFrame(paint);
  }
  function stopOrb() {
    if(activeFrame) cancelAnimationFrame(activeFrame);
    activeFrame=0;
    uptime+=(performance.now()-origin)/1000;
    origin=performance.now();
  }
  function updateOrb() {
    stopOrb();lastPaint=-Infinity;
    root.toggleAttribute('data-still',docked||reduced());
    if(!document.hidden && !leaving)paint(performance.now());
  }
  function updateProfile(p) {
    profile=p;
    $('operator').textContent=p.guest?'гость':p.name;
    document.body.classList.toggle('quiet',reduced());
    document.body.classList.toggle('reduced-effects',reduced());
    stepAway.classList.toggle('compact',!p.training && embedded);
    stepAway.hidden=false;
    if (!sound) sound=window.PPKTerminalSound.mount({enabled:p.sound&&!docked,volume:p.volume,assetURL:media});
    else {sound.setVolume(p.volume);sound.setEnabled(p.sound&&!docked);}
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
  function index(){
    byId=new Map(all.map(r=>[r.id,r]));
    records=all.filter(mounted);
    // Primary commands take precedence over any older alias.
    byCommand=new Map(all.map(r=>[R.norm(r.command),r]));
    for(const r of all)for(const alt of r.meta.aliases)if(!byCommand.has(R.norm(alt)))byCommand.set(R.norm(alt),r);
    const number=Object.keys(R.disks).indexOf(disk)+1;
    $('disk-label').textContent='0'+number+' / '+R.disks[disk];
    $('edition').textContent=R.disks[disk];
    const nav=$('starting');
    nav.replaceChildren(button('Справка','справка'));
    const picks={atlas:['аванпосты','чт','пункты','компании'],industry:['талоны','компании','конвои'],bestiary:['айсум','монстры']}[disk];
    for(const name of picks){
      const r=byCommand.get(name);
      if(r&&mounted(r))nav.append(button(name==='чт'?'Чайнотаун · ЧТ':name[0].toUpperCase()+name.slice(1),r.command));
    }
    pins=[];
    try{
      const data=JSON.parse(localStorage.getItem(pinKey()));
      if(Array.isArray(data))pins=[...new Set(data.filter(id=>selected(id)))];
    }catch{}
    paintPins();
  }
  function togglePin(id){
    if(!selected(id))return;
    if(pins.includes(id))pins=pins.filter(v=>v!==id);
    else pins.unshift(id);
    try{localStorage.setItem(pinKey(),JSON.stringify(pins));}catch{}
    paintPins();
    $('response-status').textContent=pins.includes(id)?'Запись закреплена.':'Запись откреплена.';
    sound?.confirm();
  }
  function paintPins(){
    const nav=$('pins');
    nav.hidden=!pins.length;
    nav.replaceChildren();
    for(const id of pins){
      const name=selected(id);
      const item=element('span','pin-tab');
      const jump=button(name,name);
      const remove=element('button','unpin','×');
      remove.type='button';remove.title='Открепить «'+name+'»';
      remove.setAttribute('aria-label',remove.title);
      remove.onclick=()=>togglePin(id);
      item.append(jump,remove);nav.append(item);
    }
    for(const b of output.querySelectorAll('[data-pin]'))markPin(b);
  }
  function markPin(b){
    const pinned=pins.includes(b.dataset.pin);
    b.textContent=pinned?'Открепить':'Закрепить';
    b.setAttribute('aria-pressed',String(pinned));
  }
  function heading(entry,text,id){
    const row=element('div','article-title');
    const pin=element('button','pin');
    pin.dataset.pin=id;pin.type='button';
    pin.onclick=()=>togglePin(id);
    markPin(pin);
    row.append(element('h2','',text),pin);
    entry.append(row);
  }
  function outline(entry,selector) {
    const targets=entry.querySelectorAll(selector);
    if(targets.length<3)return;
    const nav=element('nav','outline');
    nav.setAttribute('aria-label','Разделы записи');
    for(const el of targets){
      const jump=element('button','',el.textContent);
      jump.type='button';
      jump.onclick=()=>{
        sound?.confirm();
        el.tabIndex=-1;el.focus({preventScroll:true});
        output.scrollBy({top:el.getBoundingClientRect().top-output.getBoundingClientRect().top-16,behavior:reduced()?'instant':'smooth'});
      };
      nav.append(jump);
    }
    entry.querySelector('.article-title').after(nav);
  }
  function showHelp(entry) {
    entry.dataset.help='yes';
    heading(entry,'Каталог команд','@help');
    const list=element('dl','catalog');
    function row(name,description,short=[]){
      const line=element('div','catalog-row'),term=element('dt');
      term.append(button(name,name));
      if(short.length)term.append(element('small','',short.join(' / ')));
      line.append(term,element('dd','',description));list.append(line);
    }
    const parts=new Set([...R.sections,...records.map(r=>r.meta.section)]);
    for(const section of parts){
      const items=records.filter(r=>r.meta.section===section);
      if(!items.length)continue;
      list.append(element('div','catalog-part',section));
      for(const r of items)row(r.command,r.description,r.meta.aliases);
    }
    list.append(element('div','catalog-part','Терминал'));
    row('справка','Повторить каталог. Закрепите его над лентой для быстрого доступа.');
    row('очистить','Очистить экран, сохранив закреплённые записи');
    row('выход','Отодвинуться от терминала');
    entry.append(list,element('p','media-note','Другие дискеты — '+Object.entries(R.disks).filter(([id])=>id!==disk).map(([,name])=>'«'+name+'»').join(', ')+'. Смена доступна у дисковода в комнате.'));
    outline(entry,'.catalog-part');
  }
  function showPicture(entry, block, record, first) {
    const src = window.PPKPictures.archiveURL(block.src);
    if (!src) return;
    const figure = element('figure','archive-print');
    const isMap = record.id==='map' && block.src==='archive-map.webp';
    const frame = element(isMap?'button':'div','print-frame');
    const image = new Image();
    image.alt = block.alt || block.caption || '';
    const warm=window.PPKPictures.ready(src);
    image.decoding=warm?'sync':'async';
    image.loading=first||warm?'eager':'lazy';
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
  function resolve(id){
    const r=byId.get(id);
    return r?{title:r.title,command:r.command,theme:r.meta.theme,accessible:mounted(r),disks:r.meta.disks}:null;
  }
  function navigate(id){
    const target=byId.get(id);
    if(target)run(target.command);
  }
  function showRecord(entry, record, logVisit=true) {
    entry.dataset.record=record.id;
    entry.dataset.theme=record.meta.theme;
    heading(entry,record.title,record.id);
    let first=true;
    dossiers.render(entry,record.blocks,{record,navigate,resolve,confirm:()=>sound?.confirm(),
      print(container,block){showPicture(container,block,record,first);first=false;}
    });
    outline(entry,'.vld-heading');
    if(logVisit && !docked)session.record(record.id,record.title);
  }
  // Sample the reading line, not the last command. Images can change height
  // after decoding, so sample again after a layout change or scroll.
  let sample=0;
  function colorAtCursor(){
    sample=0;
    const rect=output.getBoundingClientRect();
    const y=rect.top+rect.height*.33;
    let tone='default';
    for(let i=output.lastElementChild;i;i=i.previousElementSibling){
      if(i.getBoundingClientRect().top<=y){tone=i.dataset.theme||'default';break;}
    }
    if(root.dataset.tone!==tone)root.dataset.tone=tone;
  }
  function queueColor(){
    if(!sample)sample=requestAnimationFrame(colorAtCursor);
  }
  output.addEventListener('scroll',queueColor,{passive:true});
  output.addEventListener('load',queueColor,true);
  output.addEventListener('error',queueColor,true);
  new ResizeObserver(queueColor).observe(output);
  function openMap(src,alt) {
    const image=$('map-image'); image.src=src; image.alt=alt;
    modal.querySelector('.map-pan').classList.remove('full');$('map-scale').textContent='1:1';
    modal.showModal();$('map-close').focus({preventScroll:true});
    sound?.confirm();
  }
  function updateCatalog(incoming,hiddenIds=[]) {
    if (!incoming.every(r=>typeof r?.command==='string' && typeof r.id==='string' &&
        typeof r.title==='string' && typeof r.description==='string' && Array.isArray(r.blocks))) return;
    const hidden=new Set(hiddenIds);
    const next=incoming.filter(r=>!hidden.has(r.id)).map(R.decode);
    const missing=window.PPK_ARCHIVE.filter(r=>!next.some(v=>v.id===r.id)).map(r=>r.id);
    try{localStorage.setItem(withdrawnKey,JSON.stringify([...new Set([...hiddenIds,...missing])]));}catch{}
    // The full published list is authoritative, even after a deletion.
    const rank=new Map(window.PPK_ARCHIVE.map((r,i)=>[r.id,i]));
    next.sort((a,b)=>(rank.get(a.id)??10000)-(rank.get(b.id)??10000));
    if(JSON.stringify(next)===JSON.stringify(all))return;
    const previous=byId;
    all=next;index();
    window.PPKPictures.archive(incoming.filter(r=>selected(r.id)));
    const offset=output.scrollTop;
    for(const entry of output.children){
      const log=entry.querySelector('.logline');
      const id=entry.dataset.record;
      if(entry.dataset.help){entry.replaceChildren(log);showHelp(entry);}
      if(!id)continue;
      const record=byId.get(id);
      if(!record||!mounted(record)){
        if(id==='map'&&modal.open)modal.close();
        dossiers.close(id);
        entry.replaceChildren(element('p','','Запись недоступна на этой дискете.'));
        delete entry.dataset.record;delete entry.dataset.theme;
      }else if(JSON.stringify(record)!==JSON.stringify(previous.get(id)) ||
        record.blocks.some(b=>b.type==='link' && JSON.stringify(previous.get(b.target))!==JSON.stringify(byId.get(b.target)))){
        dossiers.close(id);entry.replaceChildren(log);showRecord(entry,record,false);
      }
    }
    output.scrollTop=offset;queueColor();
  }
  index();
  let feed=window.PPKArchiveFeed.connect(updateCatalog);
  function setReaderIdle(idle){
    if(idle){
      feed?.close();feed=null;
    }else if(!feed){
      feed=window.PPKArchiveFeed.connect(updateCatalog);
      if(requested)feed?.refresh().then(readRequest);
    }
  }
  function focusInput() {
    if(desktop.matches && !leaving && !docked && !dossiers.isOpen() && !modal.open)input.focus({preventScroll:true});
  }
  function leave() {
    if(leaving||docked)return;
    leaving=true;stopOrb();sound?.setEnabled(false);
    if(!embedded){feed.close();sound?.destroy();}
    session.leave();
  }
  function clear(){
    dossiers.close();if(modal.open)modal.close();
    output.replaceChildren();output.hidden=true;welcome.hidden=false;
    root.dataset.tone='default';updateOrb();
  }
  function unavailable(entry,record){
    const media=record.meta.disks.map(id=>'«'+R.disks[id]+'»').join(' или ');
    entry.append(element('p','','Для этой записи нужна дискета '+media+'. Отодвиньтесь и нажмите на дисковод под экраном терминала.'));
  }
  function run(raw) {
    if(!ready || leaving || docked)return;
    const value=String(raw).trim().slice(0,128);
    if(!value)return;
    const normal=R.norm(value);
    const command=aliases.get(normal)||normal;
    if(history[history.length-1]!==value)history.push(value);
    if(history.length>80)history.shift();
    historyIndex=history.length;draft='';input.value='';
    if(command==='выход'){leave();return;}
    if(command==='очистить'){
      sound?.confirm();clear();
      $('response-status').textContent='Экран очищен.';updateOrb();focusInput();return;
    }
    const record=byCommand.get(command), known=command==='справка'||record;
    const entry=element('section','entry');
    entry.append(element('div','logline',value));
    if(known){
      sound?.confirm();
      if(!record)showHelp(entry);else if(mounted(record))showRecord(entry,record);else unavailable(entry,record);
    }else{
      sound?.error();
      const error=element('p','','Команда не распознана. Наберите ');
      error.append(button('справка','справка'),document.createTextNode(', чтобы открыть каталог.'));
      entry.append(error);
      feed.refresh().then(()=>{
        const latest=byCommand.get(command);
        if (!latest || leaving || !entry.isConnected) return;
        error.remove();
        if(mounted(latest))showRecord(entry,latest);else unavailable(entry,latest);queueColor();
        if(entry===output.lastElementChild) $('response-status').textContent=latest.title;
      });
    }
    welcome.hidden=true;output.hidden=false;output.append(entry);
    if(output.childElementCount>32)output.firstElementChild.remove();
    $('response-status').textContent=record?.title || (known?'Каталог команд':'Команда не распознана.');
    output.scrollTop+=entry.getBoundingClientRect().top-output.getBoundingClientRect().top-10;
    colorAtCursor();
    focusInput();
  }
  $('shell').addEventListener('submit',event=>{event.preventDefault();run(input.value);});
  stepAway.addEventListener('click',leave);
  // Only an empty prompt at the end of history is an exit. A held key
  // cannot close the terminal while the player is stepping through commands.
  function canStepAway(){
    return !leaving&&!docked&&!modal.open&&!dossiers.isOpen()&&(!!profile||window===window.parent);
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
      const prefix=R.norm(input.value);
      const matches=commandList().filter(name=>R.norm(name).startsWith(prefix)&&R.norm(name)!==prefix);
      if(matches.length===1){event.preventDefault();input.value=matches[0];draft=input.value;}
    }else if(!event.shiftKey&&(event.key==='ArrowUp'||(event.key==='ArrowDown'&&historyIndex<history.length))&&history.length){
      event.preventDefault();
      if(historyIndex===history.length)draft=input.value;
      historyIndex=Math.max(0,Math.min(history.length,historyIndex+(event.key==='ArrowUp'?-1:1)));
      input.value=historyIndex===history.length?draft:history[historyIndex];
      input.setSelectionRange(input.value.length,input.value.length);
    }
  });
  document.addEventListener('click',event=>{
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
  let requested=location.hash.slice(1);
  function readRequest(){
    if(!ready||docked||!requested)return;
    const record=byId.get(requested);
    if(record){requested='';run(record.command);}
  }
  window.addEventListener('message',e=>{
    if(!embedded||e.source!==parent||e.origin!==location.origin)return;
    const data=e.data;
    if(data?.type==='ppk:viadeyl:docked'){
      docked=!!data.docked;leaving=false;setReaderIdle(docked);
      sound?.setEnabled(!docked && profile?.sound);
      if(docked)input.blur();else{readRequest();focusInput();}
      updateOrb();
    }else if(data?.type==='ppk:viadeyl:disk' && docked && Object.hasOwn(R.disks,data.id) && data.id!==disk){
      disk=data.id;requested='';
      history.length=historyIndex=0;draft=input.value='';
      clear();index();
    }else if(data?.type==='ppk:viadeyl:open' && typeof data.id==='string'){
      requested=data.id;readRequest();
      if(requested)feed?.refresh().then(readRequest);
    }
  });
  session.ready.then(p=>{if(!profile && !leaving)updateProfile(p);});
  const opening=new Promise(resolve=>setTimeout(resolve,motion.matches||docked?100:540));
  const synced=feed.refresh();
  opening.then(()=>{
    $('salute').textContent='Доступны записи с дискеты. Выберите раздел или введите команду.';
    $('controls').hidden=false;ready=true;
    readRequest();focusInput();
    synced.then(readRequest);
  });
})();

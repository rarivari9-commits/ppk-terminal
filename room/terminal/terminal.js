(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const input=$('command'), output=$('output'), welcome=$('welcome'), modal=$('map-dialog');
  const reader=$('reader'), pages=$('reader-body'), back=$('reader-back');
  const trail=[];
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
  if(embedded && params.has('docked'))root.dataset.console='';
  let docked=embedded && params.get('docked')==='1';
  R.restore();
  const localDiskKey='ppk.viadeyl.standalone.disk.v1';
  let requested=location.hash.slice(1);
  let selectedDisk=params.get('disk')||'atlas';
  if(!embedded&&!params.has('disk')&&!requested)try{
    selectedDisk=localStorage.getItem(localDiskKey)||'atlas';
  }catch{}
  let disk=Object.hasOwn(R.disks,selectedDisk)?selectedDisk:'atlas';
  // Keep the author's theme on each entry. Resolve its actual phosphor
  // against the mounted disk only while the entry is being read.
  let exchange=null, toneTimer, scanTimer;
  function applyTone(theme,medium=disk){
    if(exchange&&medium===disk)return;
    const tone=R.toneFor(medium,theme);
    if(root.dataset.tone===tone)return;
    root.dataset.tone=tone;
    if(embedded)parent.postMessage({type:'ppk:viadeyl:tone',tone},location.origin==='null'?'*':location.origin);
  }
  applyTone();
  let all=window.PPK_ARCHIVE.filter(r=>!withdrawn.includes(r.id)).map(R.decode);
  let records, byId, byCommand, searchIndex, pins=[];
  const mounted=record=>record.meta.disks.includes(disk);
  const pinKey=()=> 'ppk.viadeyl.pins.v1.'+disk;
  function selected(id){
    if(id==='@help')return 'справка';
    const record=byId.get(id);
    return record&&mounted(record)?record.command:undefined;
  }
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
  // Narrow screens hide the signal. Once the prompt replaces the welcome
  // image there may be no visible canvas left to animate until a resize.
  let orbVisible=true,signalVisible=true;
  const orbSize=new ResizeObserver(entries=>{
    const before=orbVisible||signalVisible;
    for(const entry of entries){
      const visible=entry.contentRect.width>0&&entry.contentRect.height>0;
      if(entry.target===canvas)orbVisible=visible;
      else signalVisible=visible;
    }
    if(!before&&(orbVisible||signalVisible))updateOrb();
  });
  orbSize.observe(canvas);orbSize.observe(signal);
  function paint(now) {
    activeFrame=0;
    if(document.hidden||leaving||!g||!small||(!orbVisible&&!signalVisible))return;
    const still=reduced()||docked||profile?.lowPower||!!exchange;
    if(still || now-lastPaint>=1000/22){
      const seconds=reduced()?1.2:uptime+(now-origin)/1000;
      if(orbVisible&&!welcome.hidden)window.drawViadeyl(g,seconds,canvas.width,canvas.height,{transparent:true,zoom:1.32});
      if(signalVisible)window.drawViadeyl(small,seconds,signal.width,signal.height,{transparent:true,zoom:1.76});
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
    root.toggleAttribute('data-still',reduced() || (docked&&!root.dataset.scan));
    root.toggleAttribute('data-docked',docked);
    root.toggleAttribute('data-low-power',!!profile?.lowPower);
    document.body.classList.toggle('reduced-effects',!!profile?.lowPower||reduced()||docked||!!exchange);
    if(!document.hidden && !leaving)paint(performance.now());
  }
  function updateProfile(p) {
    profile=p;
    $('operator').textContent=p.guest?'гость':p.name;
    document.body.classList.toggle('quiet',reduced());
    stepAway.hidden=!p.training;
    $('salute').hidden=embedded&&!p.training;
    for(const ref of document.querySelectorAll('[data-medium]'))ref.disabled=embedded&&!p.training;
    document.querySelector('.statusline .keys').hidden=stepAway.hidden;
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
  function link(text,id) {
    const b=element('button','cmd-name',text);
    b.type='button';b.dataset.page=id;
    b.setAttribute('aria-haspopup','dialog');
    return b;
  }
  // Only the room has a physical drive. On a standalone screen the
  // active label opens the same published rack, including future volumes.
  const picker=$('disk-picker'), list=$('disk-list');
  const choose=element('button');
  if(!embedded){
    const label=$('disk-label');
    choose.id='disk-open';choose.type='button';choose.disabled=true;
    choose.setAttribute('aria-haspopup','dialog');
    choose.setAttribute('aria-controls',picker.id);
    label.replaceWith(choose);choose.append(label);
    choose.onclick=()=>{
      renderPicker();
      picker.showModal();
      list.querySelector('[aria-current=true]')?.focus();
    };
    $('disk-close').onclick=()=>picker.close();
    picker.onclose=()=>{if(requested)readRequest();};
    picker.onclick=e=>{
      if(e.target===picker){
        const r=picker.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
      }
    };
    picker.onkeydown=e=>{
      const buttons=[...list.children], at=buttons.indexOf(document.activeElement);
      const next={ArrowDown:(at+1)%buttons.length,ArrowUp:at<1?buttons.length-1:at-1,Home:0,End:buttons.length-1};
      if(!Object.hasOwn(next,e.key))return;
      e.preventDefault();buttons[next[e.key]]?.focus();
    };
    list.onclick=e=>{
      const id=e.target.closest('[data-disk]')?.dataset.disk;
      if(!Object.hasOwn(R.disks,id))return;
      picker.close();
      requested='';
      // An explicit choice wins over both the launch link and late sync.
      try{localStorage.setItem(localDiskKey,id);}catch{}
      if(location.hash||params.has('disk'))try{
        const url=new URL(location.href);
        url.hash='';url.searchParams.set('disk',id);
        window.history.replaceState(window.history.state,'',url);
      }catch{}
      selectedDisk=id;
      if(disk!==id){
        disk=id;
        history.length=historyIndex=0;
        clear();index();scan('in');
      }
      run('справка');
    };
  }
  function renderPicker(){
    const focused=document.activeElement?.dataset.disk;
    list.replaceChildren();
    for(const v of R.volumes){
      const option=element('button');
      option.type='button';option.dataset.disk=v.id;
      if(v.id===disk)option.setAttribute('aria-current','true');
      option.style.setProperty('--foil',v.foil);
      option.append(element('span','serial',v.serial),element('span','disk-name',v.title));
      const count=element('span','disk-count',all.filter(r=>r.meta.disks.includes(v.id)).length);
      count.setAttribute('aria-label','Записей на дискете — '+count.textContent);
      option.append(count);list.append(option);
    }
    if(focused)([...list.children].find(el=>el.dataset.disk===focused)||list.querySelector('[aria-current=true]'))?.focus();
  }
  function index(){
    byId=new Map(all.map(r=>[r.id,r]));
    records=all.filter(mounted);
    searchIndex=null;
    // Primary commands take precedence over any older alias.
    byCommand=new Map(all.map(r=>[R.norm(r.command),r]));
    for(const r of all)for(const alt of r.meta.aliases)if(!byCommand.has(R.norm(alt)))byCommand.set(R.norm(alt),r);
    const number=Object.keys(R.disks).indexOf(disk)+1;
    $('disk-label').textContent=String(number).padStart(2,'0')+' / '+R.disks[disk];
    if(!embedded){
      choose.setAttribute('aria-label','Сменить дискету. '+$('disk-label').textContent);
      choose.style.setProperty('--foil',R.volumes[number-1]?.foil);
      if(picker.open)renderPicker();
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
    for(const id of pins)nav.append(link(selected(id),id));
    for(const b of document.querySelectorAll('[data-pin]'))markPin(b);
  }
  function markPin(b){
    const pinned=pins.includes(b.dataset.pin);
    b.setAttribute('aria-label',pinned?'Открепить':'Закрепить');
    b.setAttribute('aria-pressed',String(pinned));
  }
  function heading(entry,text,id){
    const row=element('div','article-title');
    if(!embedded&&id!=='@help'&&!selected(id)){
      row.append(element('h2','',text));entry.append(row);return;
    }
    const pin=element('button','pin');
    pin.dataset.pin=id;pin.type='button';
    pin.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 24"><path d="M3 2h14v19l-7-5-7 5z"/></svg>';
    pin.onclick=()=>togglePin(id);
    markPin(pin);
    row.append(element('h2','',text),pin);
    entry.append(row);
  }
  function showHelp(entry,query='') {
    entry.dataset.help='yes';
    heading(entry,'Справка','@help');
    const filter=element('label','catalog-filter'), field=element('input');
    const count=element('span','catalog-count');
    count.setAttribute('role','status');
    field.type='search';field.maxLength=128;field.autocomplete='off';field.spellcheck=false;
    field.placeholder='Статья, команда, имя';
    field.setAttribute('aria-label','Поиск на дискете по названию, команде или имени');
    field.value=query;
    filter.append(element('span','','Поиск'),field,count);
    const folders=element('div'), results=element('dl','catalog');
    const empty=element('p','catalog-empty','На этой дискете совпадений нет.');
    function row(list,name,description,id){
      const line=element('div','catalog-row'),term=element('dt');
      term.append(id?link(name,id):element('code','typed-command',name));
      line.append(term,element('dd','',description));list.append(line);
    }
    // A location belongs in the short index only if its directory isn't
    // present on this disk, or if the author hasn't linked it from there.
    const indexed=new Set(), directories=[['аванпосты','Аванпосты'],['пункты','Перевалочные пункты']];
    if(disk==='atlas')directories.push(['ббм','Сети ББМ']);
    for(const [name,section] of directories){
      const dir=byCommand.get(name);
      if(!dir||!mounted(dir))continue;
      for(const b of dir.blocks){
        const target=b.type==='link'&&byId.get(b.target);
        if(target&&target!==dir&&mounted(target)&&target.meta.section===section)indexed.add(target.id);
      }
    }
    const groups=new Map();
    for(const r of records){
      if(indexed.has(r.id))continue;
      let section=r.meta.section;
      // Older atlas entries predate the author's sections.
      if(disk==='atlas'&&section==='Общее'){
        if(['мир','аванпосты','пункты','карта','опасности'].includes(r.command))section='Остров и дороги';
        if(['конвои','объединение','нефтяная вышка'].includes(r.command))section='Конвои и «Объединение»';
        if(['кус','evo-5'].includes(r.command))section='Устройства';
      }
      if(!groups.has(section))groups.set(section,[]);
      groups.get(section).push(r);
    }
    // Put the current medium's starting point first; section labels remain editable.
    const preferred=['Остров','Торговля','Бестиарий','Население','Сети ББМ','Медицина','Хроники'][R.volumes.findIndex(v=>v.id===disk)];
    const order=[...groups].sort(([a],[b])=>Number(b===preferred)-Number(a===preferred));
    for(const [section,items] of order){
      const list=element('dl','catalog');
      for(const r of items)row(list,r.command,r.description||r.title,r.id);
      const short=records.length-indexed.size<=3;
      if(short&&groups.size===1&&section==='Общее'){folders.append(list);continue;}
      const folder=element('details','catalog-folder'), title=element('summary','',section);
      title.append(element('span','catalog-count',items.length));
      folder.open=short||groups.size===1||section==='Остров и дороги'||(section===preferred&&items.length<=5);
      folder.append(title,list);folders.append(folder);
    }
    const commands=element('dl','catalog catalog-tools');
    row(commands,'очистить','Очистить экран');
    row(commands,'выход','Отодвинуться от терминала');
    folders.append(commands);
    entry.append(filter,folders,results,empty);

    // Search mounted, published headings only, including the locations inside
    // directories. A dossier result opens its parent through normal navigation.
    function filterRows(){
      const q=R.norm(field.value);
      folders.hidden=!!q;results.hidden=!q;
      results.replaceChildren();
      if(q){
        // Share the mounted disk's normalized headings across searches. A
        // new publication or disk invalidates this index before rebuilding.
        searchIndex??=records.map(record=>({
          record, headings:[record.command,record.title,...record.meta.aliases].map(R.norm),
          names:record.blocks.filter(b=>b.type==='person'||b.type==='file')
            .map(b=>({name:b.name,key:R.norm(b.name)}))
        }));
        for(const {record:r,headings,names} of searchIndex){
          const hit=names.find(b=>b.key.includes(q));
          if(!hit&&!headings.some(s=>s.includes(q)))continue;
          row(results,r.command,hit?.name||r.title,r.id);
          if(hit)results.lastChild.querySelector('[data-page]').dataset.attachment=hit.name;
        }
      }
      count.textContent=q?String(results.childElementCount):'';
      empty.hidden=!q||!!results.childElementCount;
      queueColor();
    }
    field.addEventListener('input',filterRows);
    field.addEventListener('keydown',e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(e.key==='Escape'&&field.value){e.preventDefault();field.value='';filterRows();return;}
      if(!['ArrowDown','Enter'].includes(e.key))return;
      e.preventDefault();
      const first=results.querySelector('[data-page]');
      if(first&&e.key==='Enter'&&results.childElementCount===1)first.click();
      else (first||folders.querySelector('summary,[data-page]'))?.focus();
    });
    filterRows();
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
    if (block.src==='archive-mosaic.webp') { image.width=2048; image.height=824; }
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
      frame.setAttribute('aria-haspopup','dialog');
      frame.addEventListener('click',island.open);
      island.preview(frame);
      caption.append(element('span','','Развернуть ↗'));
      figure.append(frame,caption);
      entry.append(figure);
      return;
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
    return r?{title:r.title,command:r.command,theme:r.meta.theme,accessible:mounted(r),disks:r.meta.disks,automatic:!embedded||!!profile?.training}:null;
  }
  function showRecord(entry, record, logVisit=true) {
    delete entry.dataset.locked;
    entry.dataset.record=record.id;
    entry.dataset.theme=record.meta.theme;
    heading(entry,record.title,record.id);
    let first=true;
    const blocks=record.blocks.filter(b=>b.type!=='link'||(byId.has(b.target)&&b.target!==record.id));
    dossiers.render(entry,blocks,{record,navigate,resolve,confirm:()=>sound?.confirm(),
      print(container,block){showPicture(container,block,record,first);first=false;}
    });
    for(const ref of entry.querySelectorAll('.vld-link'))ref.setAttribute('aria-haspopup','dialog');
    if(logVisit && !docked)session.record(record.id,record.title);
  }

  // Only a command submitted at the prompt prints to the log. Follow
  // references on a single separate reading surface. Store the actual
  // previous page so returning doesn't reload portraits or shift the text.
  function showPage(){
    const page=trail.at(-1), previous=trail.at(-2);
    const r=byId.get(page.id);
    if(!page.entry){
      const entry=page.entry=element('article','entry');
      if(page.id==='@help')showHelp(entry);
      else if(r && (!embedded||mounted(r)))showRecord(entry,r,false);
      else{
        entry.append(element('h2','',r?.title||'Запись недоступна'));
        if(r)unavailable(entry,r);
      }
      entry.querySelector('h2').id='reader-title';
    }
    // Standalone links may read another disk without erasing the command
    // log, current disk or previous page. The source and phosphor follow it.
    const other=!embedded&&r&&!mounted(r)?r.meta.disks[0]:null;
    page.entry.dataset.mediumTone=other||'';
    applyTone(page.entry.dataset.theme,other||disk);
    back.hidden=!previous&&!page.fromMap;
    $('reader-source').hidden=!back.hidden&&!other;
    $('reader-source').textContent=other?R.disks[other]:page.id==='@help'?R.disks[disk]:'> '+(r?.command||'');
    $('reader-parent').textContent=page.fromMap?'Маршрутная карта':previous?.entry?.querySelector('h2')?.textContent||'Назад';
    pages.replaceChildren(page.entry);
    for(const pin of pages.querySelectorAll('[data-pin]'))markPin(pin);
    if(!reader.open)reader.showModal();
    const focus=page.focus?.isConnected?page.focus:pages;
    focus.focus({preventScroll:true});
    pages.scrollTop=page.scroll;
  }
  function navigate(id,fromMap=false){
    if(!ready||leaving||docked||exchange||modal.open||dossiers.isOpen()||(id!=='@help'&&!byId.has(id)))return;
    const destination=byId.get(id);
    if(embedded&&destination&&!mounted(destination)){
      if(profile?.training&&embedded){
        try{if(parent.roomGame?.followDisk?.(id))return;}catch{}
      }
      // The reference already bears the disk's mark. Do not stack a
      // second page repeating it when the physical changer is manual.
      if(!fromMap)return;
    }
    if(trail.length){
      const current=trail.at(-1);
      current.scroll=pages.scrollTop;
      current.focus=pages.contains(document.activeElement)?document.activeElement:null;
    }
    const index=fromMap?-1:trail.findIndex(p=>p.id===id);
    if(index>=0)trail.length=index+1;
    else{
      if(trail.length>=16)trail.shift();
      trail.push({id,scroll:0,fromMap});
      const record=byId.get(id);
      if(record&&mounted(record))session.record(record.id,record.title);
    }
    showPage();
    sound?.confirm();
  }
  function closeReader(){
    trail.length=0;
    if(reader.open)reader.close();
    pages.replaceChildren();
    queueColor();
  }
  function goBack(){
    const restoreMap=trail.at(-1)?.fromMap&&selected('map');
    if(trail.length<=1)closeReader();
    else{trail.pop();showPage();if(!restoreMap)sound?.confirm();}
    if(restoreMap)island.open();
  }
  back.addEventListener('click',goBack);
  $('reader-close').addEventListener('click',closeReader);
  reader.addEventListener('cancel',e=>{e.preventDefault();goBack();});
  reader.addEventListener('click',e=>{
    if(e.target!==reader)return;
    const r=reader.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeReader();
  });
  // Sample the reading line, not the last command. Images can change height
  // after decoding, so sample again after a layout change or scroll.
  let sample=0;
  function colorAtCursor(){
    sample=0;
    const overlay=dossiers.isOpen()?document.querySelector('.vld-dialog[open]'):pages.firstElementChild;
    if(overlay){applyTone(overlay.dataset.theme,pages.firstElementChild?.dataset.mediumTone||disk);return;}
    const rect=output.getBoundingClientRect();
    const y=rect.top+rect.height*.33;
    let tone='default';
    for(let i=output.lastElementChild;i;i=i.previousElementSibling){
      if(i.getBoundingClientRect().top<=y){tone=i.dataset.theme||'default';break;}
    }
    applyTone(tone);
  }
  function queueColor(){
    if(!sample)sample=requestAnimationFrame(colorAtCursor);
  }
  output.addEventListener('scroll',queueColor,{passive:true});
  output.addEventListener('load',queueColor,true);
  output.addEventListener('error',queueColor,true);
  new ResizeObserver(queueColor).observe(output);
  const island=window.PPKIslandMap({
    find(id,name){
      const record=byId.get(id)||byCommand.get(R.norm(name));
      return record&&mounted(record)?record:null;
    },
    read(id){
      if(!byId.has(id)||!mounted(byId.get(id)))return;
      modal.close();
      navigate(id,true);
    },
    confirm:()=>sound?.confirm()
  });
  function updateCatalog(incoming,hiddenIds=[]) {
    if (!incoming.every(r=>typeof r?.command==='string' && typeof r.id==='string' &&
        typeof r.title==='string' && typeof r.description==='string' && Array.isArray(r.blocks))) return;
    const prior=R.volumes, was=disk;
    incoming=R.prepare(incoming);
    disk=Object.hasOwn(R.disks,selectedDisk)?selectedDisk:'atlas';
    const hidden=new Set(hiddenIds);
    const next=incoming.filter(r=>!hidden.has(r.id)).map(R.decode);
    const present=new Set(next.map(r=>r.id));
    const missing=window.PPK_ARCHIVE.filter(r=>!present.has(r.id)).map(r=>r.id);
    try{localStorage.setItem(withdrawnKey,JSON.stringify([...new Set([...hiddenIds,...missing])]));}catch{}
    // The full published list is authoritative, even after a deletion.
    const rank=new Map(window.PPK_ARCHIVE.map((r,i)=>[r.id,i]));
    next.sort((a,b)=>(rank.get(a.id)??10000)-(rank.get(b.id)??10000));
    if(prior===R.volumes&&disk===was&&JSON.stringify(next)===JSON.stringify(all))return;
    const previous=byId;
    all=next;index();
    const changed=new Set();
    // A palette-only publication must not tear down the page or its
    // open dossier. Only references to renamed media need new labels.
    const renamed=new Set(R.volumes.filter((v,i)=>prior[i]?.title!==v.title).map(v=>v.id));
    for(const [id,r] of previous){
      const current=byId.get(id);
      if(!current||current.version!==r.version||current.title!==r.title||current.command!==r.command||
         (!mounted(current)&&current.meta.disks.some(id=>renamed.has(id)))||
         JSON.stringify(current.meta)!==JSON.stringify(r.meta)||JSON.stringify(current.blocks)!==JSON.stringify(r.blocks))changed.add(id);
    }
    for(const id of byId.keys())if(!previous.has(id))changed.add(id);
    function refresh(id){
      return id==='@help'||was!==disk||changed.has(id)||
        byId.get(id)?.blocks.some(b=>b.type==='link'&&changed.has(b.target));
    }
    if(!selected('map')&&modal.open)modal.close();
    else island.refresh();
    if(reader.open){
      // A publication can remove a page while its attachment is open.
      // Keep scroll position but never retain data from a withdrawn page.
      const current=trail.at(-1);
      current.scroll=pages.scrollTop;
      for(const page of trail)if(refresh(page.id))page.entry=page.focus=null;
      if(!current.entry){
        dossiers.close(current.id);
        showPage();
      }
    }
    window.PPKPictures.archive(incoming.filter(r=>selected(r.id)));
    const offset=output.scrollTop;
    for(const entry of output.children){
      const log=entry.querySelector('.logline');
      const id=entry.dataset.record||entry.dataset.locked;
      if(entry.dataset.help){
        const field=entry.querySelector('.catalog-filter input'), focused=field===document.activeElement;
        entry.replaceChildren(log);showHelp(entry,field.value);
        if(focused)entry.querySelector('.catalog-filter input').focus({preventScroll:true});
      }
      if(!id)continue;
      const record=byId.get(id);
      if(!record||!mounted(record)){
        if(id==='map'&&modal.open)modal.close();
        dossiers.close(id);
        entry.replaceChildren(log);
        if(record)unavailable(entry,record);
        else entry.append(element('p','','Запись недоступна.'));
        delete entry.dataset.record;delete entry.dataset.theme;
      }else if(refresh(id)){
        dossiers.close(id);entry.replaceChildren(log);showRecord(entry,record,false);
      }
    }
    output.scrollTop=offset;queueColor();
    if(!embedded&&requested)readRequest();
  }
  index();
  // An authoritative response always wins a race against local startup.
  let live=false;
  const localBoot=window.PPKOffline?.restore((records,hidden)=>{
    if(!live)updateCatalog(records,[...new Set([...hidden,...withdrawn])]);
  });
  function connectArchive(){
    if(embedded)try{
      if(parent.PPKDiskDrive?.subscribe)return parent.PPKDiskDrive.subscribe(updateCatalog);
    }catch{}
    return window.PPKArchiveFeed.connect((records,hidden)=>{
      updateCatalog(records,hidden);
      live=true;
    });
  }
  let feed=connectArchive();
  window.PPKOffline?.start(force=>feed?.refresh(force));
  window.addEventListener('pagehide',e=>{if(!e.persisted)feed?.close();});
  function setReaderIdle(idle){
    if(idle){
      feed?.close();feed=null;
    }else if(!feed){
      feed=connectArchive();
      if(requested)feed?.refresh().then(readRequest);
    }
  }
  function focusInput() {
    if(desktop.matches && !leaving && !docked && !reader.open && !dossiers.isOpen() && !modal.open && !picker.open && !$('offline-panel').open)input.focus({preventScroll:true});
  }
  function leave() {
    if(leaving||docked)return;
    if(!embedded&&(!navigator.onLine||['offline','disconnected'].includes($('offline-status')?.dataset.stage)||matchMedia('(display-mode: standalone)').matches)){clear();focusInput();return;}
    leaving=true;stopOrb();sound?.setEnabled(false);
    if(!embedded){feed.close();sound?.destroy();}
    session.leave();
  }
  function clear(){
    dossiers.close();if(modal.open)modal.close();closeReader();
    output.replaceChildren();output.hidden=true;welcome.hidden=false;
    applyTone();updateOrb();
  }
  function unavailable(entry,record){
    entry.dataset.locked=record.id;
    dossiers.render(entry,[{type:'link',target:record.id,label:record.title}],{record,navigate,resolve});
  }
  function run(raw) {
    if(!ready || leaving || docked || exchange || reader.open || modal.open || dossiers.isOpen())return;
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
      $('response-status').textContent='Экран очищен.';focusInput();return;
    }
    const record=byCommand.get(command);
    const query=!record&&/^справка\s+(.+)/iu.exec(value)?.[1];
    const known=command==='справка'||record||query;
    const entry=element('section','entry');
    entry.append(element('div','logline',value));
    if(known){
      sound?.confirm();
      if(!record)showHelp(entry,query);else if(mounted(record))showRecord(entry,record);else unavailable(entry,record);
    }else{
      sound?.error();
      const error=element('p','','Команда не распознана. ');
      error.append(link('справка','@help'));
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
    return !$('offline-panel').open&&!picker.open&&!leaving&&!docked&&!reader.open&&!modal.open&&!dossiers.isOpen()&&(!!profile||window===window.parent);
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='ArrowDown'||e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||e.metaKey||e.ctrlKey)return;
    if(e.target===choose||e.target.closest?.('[data-help],.local')||!canStepAway()||input.value||historyIndex<history.length)return;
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
    const item=event.target.closest('[data-page]');
    if(item){
      navigate(item.dataset.page);
      const name=item.dataset.attachment;
      if(name&&reader.open&&trail.at(-1)?.id===item.dataset.page){
        const button=[...pages.querySelectorAll('.vld-person,.vld-file')].find(el=>el.querySelector('.vld-name')?.textContent===name);
        if(button){
          button.scrollIntoView({block:'center'});
          button.focus({preventScroll:true});
          button.click();
        }
      }
    }
    // A dossier can be opened from another entry in the same viewport.
    // Keep its source colour until the native dialog closes.
    if(event.target.closest('.vld-person,.vld-file')){
      const dialog=document.querySelector('.vld-dialog[open]');
      if(!dialog)return;
      dialog.dataset.theme=event.target.closest('.entry').dataset.theme;
      dialog.addEventListener('close',queueColor,{once:true});
      applyTone(dialog.dataset.theme,pages.firstElementChild?.dataset.mediumTone||disk);
    }
  });
  document.addEventListener('visibilitychange',updateOrb);
  motion.addEventListener('change',()=>{document.body.classList.toggle('quiet',reduced());updateOrb();});
  window.addEventListener('ppk:terminal-profile',e=>updateProfile(e.detail));
  window.addEventListener('pagehide',e=>{stopOrb();if(!e.persisted)sound?.destroy();});
  window.addEventListener('pageshow',updateOrb);
  paint(performance.now());
  $('offline-panel').addEventListener('close',()=>{if(requested)readRequest();});
  function readRequest(){
    if(!ready||docked||exchange||!requested)return;
    if(!embedded&&(picker.open||$('offline-panel').open||reader.open||modal.open||dossiers.isOpen()))return;
    const record=byId.get(requested);
    if(record){requested='';navigate(record.id);}
  }
  // The drive owns timing. Only switch documents once the latch closes,
  // even when a background tab stalls a frame or the reader is docked.
  function scan(stage){
    clearTimeout(scanTimer);
    if(reduced())delete root.dataset.scan;
    else root.dataset.scan=stage;
    updateOrb();
    if(stage==='in'&&!reduced())scanTimer=setTimeout(()=>{
      delete root.dataset.scan;
      updateOrb();
    },900);
  }
  function reading(data){
    if(!data.id||data.id===selectedDisk||exchange?.id===data.id)return;
    clearTimeout(toneTimer);
    exchange={id:data.id,target:data.target};
    scan('out');
    const ink=()=>applyTone(byId.get(data.target)?.meta.theme,data.id);
    if(data.duration>0&&!reduced())toneTimer=setTimeout(ink,Math.min(840,data.duration*.36));
  }
  function mount(data){
    if(!data.id||data.id===selectedDisk||(!docked&&exchange?.id!==data.id))return;
    clearTimeout(toneTimer);
    exchange=null;
    R.restore();
    selectedDisk=data.id;
    disk=Object.hasOwn(R.disks,data.id)?data.id:'atlas';
    requested=typeof data.target==='string'?data.target:'';
    history.length=historyIndex=0;
    draft=input.value=$('response-status').textContent='';
    clear();index();
    readRequest();
    scan('in');
    focusInput();
  }
  window.addEventListener('message',e=>{
    if(!embedded||e.source!==parent||e.origin!==location.origin)return;
    const data=e.data;
    if(data?.type==='ppk:viadeyl:docked'){
      docked=!!data.docked;leaving=false;setReaderIdle(docked);
      sound?.setEnabled(!docked && profile?.sound);
      if(docked)input.blur();else{readRequest();focusInput();}
      updateOrb();
    }else if(data?.type==='ppk:viadeyl:preferences'){
      updateProfile({name:'гость',guest:true,sound:false,volume:.8,...profile,
        training:data.training===true,effects:data.effects!==false,lowPower:!!data.lowPower});
    }else if(data?.type==='ppk:viadeyl:reading'&&typeof data.id==='string'){
      reading(data);
    }else if(data?.type==='ppk:viadeyl:disk'&&typeof data.id==='string'){
      mount(data);
    }else if(data?.type==='ppk:viadeyl:open' && typeof data.id==='string'){
      requested=data.id;readRequest();
      if(requested)feed?.refresh().then(readRequest);
    }
  });
  session.ready.then(p=>{if(!profile && !leaving)updateProfile(p);});
  const opening=new Promise(resolve=>setTimeout(resolve,motion.matches||docked?100:540));
  const synced=feed.refresh();
  opening.then(()=>{
    $('salute').append(link('справка','@help'));
    if(!exchange)scan('in');
    $('controls').hidden=false;ready=true;choose.disabled=false;
    readRequest();focusInput();
    synced.then(readRequest);
    localBoot?.then(readRequest);
  });
})();

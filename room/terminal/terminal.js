(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const input=$('command'), output=$('output'), welcome=$('welcome'), modal=$('map-dialog');
  const canvas=$('viadeyl'), g=canvas.getContext('2d');
  const records=window.PPK_ARCHIVE;
  const byCommand=new Map(records.map(record => [record.command,record]));
  const commands=[
    ['справка','Показать список команд'],
    ...records.map(record=>[record.command,record.description]),
    ['очистить','Очистить экран терминала'],
    ['выход','Вернуться в комнату']
  ];
  const aliases=new Map(Object.entries({
    'помощь':'справка', 'команды':'справка', 'help':'справка', '?':'справка',
    'конвоиры':'конвои','фракции':'аванпосты','локации':'карта',
    'clear':'очистить','exit':'выход'
  }));
  const media = name => window.PPK_TERMINAL_ASSETS?.[name] || '../media/'+name;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=matchMedia('(hover: hover) and (pointer: fine)');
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
    entry.append(element('h2','','Каталог команд'));
    const list=element('dl','catalog');
    for(const [cmd,description] of commands) {
      const row=element('div','catalog-row'), term=element('dt');
      term.append(button(cmd,cmd));
      row.append(term,element('dd','',description));list.append(row);
    }
    entry.append(list);
  }
  function showPicture(entry,record) {
    const figure=element('figure','archive-print'), isMap=record.id==='map';
    const frame=element(isMap?'button':'div','print-frame');
    const image=new Image(); image.alt=record.alt; image.decoding='async';
    image.width=isMap?948:2048; image.height=isMap?1600:824;
    const caption=element('figcaption','',record.imageCaption);
    if(isMap){
      figure.classList.add('is-map');frame.type='button'; frame.classList.add('read-image');
      frame.setAttribute('aria-label','Развернуть маршрутную карту');
      frame.addEventListener('click',()=>openMap(record));
      caption.append(element('span','','Развернуть ↗'));
    }
    image.addEventListener('error',()=>{
      frame.hidden=true;
      caption.textContent=record.imageCaption+' Изображение не загрузилось.';
    },{once:true});
    image.src=media(record.image);
    frame.append(image);figure.append(frame,caption);entry.append(figure);
  }
  function showRecord(entry, record) {
    entry.append(element('h2','',record.title));
    for(const text of record.paragraphs) entry.append(element('p','',text));
    if(record.image)showPicture(entry,record);
    session.record(record.id);
  }
  function openMap(record) {
    const image=$('map-image');image.src=media(record.image);
    modal.querySelector('.map-pan').classList.remove('full');$('map-scale').textContent='1:1';
    modal.showModal();$('map-close').focus({preventScroll:true});
    sound?.confirm();
  }
  function focusInput() {
    if(desktop.matches && !leaving)input.focus({preventScroll:true});
  }
  function leave() {
    if(leaving)return;
    leaving=true;stopOrb();sound?.destroy();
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
    }
    welcome.hidden=true;stopOrb();output.hidden=false;output.append(entry);
    if(output.childElementCount>32)output.firstElementChild.remove();
    $('response-status').textContent=record?.title || (known?'Каталог команд':'Команда не распознана.');
    output.scrollTop+=entry.getBoundingClientRect().top-output.getBoundingClientRect().top-14;
    focusInput();
  }
  $('shell').addEventListener('submit',event=>{event.preventDefault();run(input.value);});
  input.addEventListener('input',event=>{sound?.key(event);historyIndex=history.length;draft=input.value;});
  input.addEventListener('keydown',event=>{
    if(event.isComposing || event.ctrlKey || event.metaKey || event.altKey)return;
    if(event.key==='Tab' && !event.shiftKey && input.value.trim()){
      const prefix=input.value.trim().toLocaleLowerCase('ru-RU');
      const matches=commands.filter(([name])=>name.startsWith(prefix)&&name!==prefix);
      if(matches.length===1){event.preventDefault();input.value=matches[0][0];draft=input.value;}
    }else if((event.key==='ArrowUp'||event.key==='ArrowDown')&&history.length){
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
  $('back').addEventListener('click',event=>{event.preventDefault();leave();});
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
  opening.then(()=>{
    if(leaving)return;
    $('salute').textContent='Канал открыт. Слушаю, конвоир.';
    $('controls').hidden=false;ready=true;
    const record=records.find(item=>'#'+item.id===location.hash);
    if(record)run(record.command);else focusInput();
  });
})();

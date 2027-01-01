(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const key = 'ppk.archive.room.v1';
  const tapes = {
    tape1: 'кассета-1',
    tape2: 'кассета-2'
  };
  const lampDefaults = {lampLeft:true, lampRight:true, lampEvo:true, ceilingSwitch:true};
  const antennas = ['antennaLeft','antennaRight'];
  const frontKeys = Array.from({length:7},(_,i)=>'key'+(i+1));
  const panelKeys={
    evoPower:['Питание EVO-5',()=>ui.power?'Отключить питание':'Запустить станцию'],
    evoAuto:['AUTO',()=>ui.auto?'Перейти на ручное раскрытие':'Раскрывать сферу после чтения ЧД'],
    evoHinge:['Шарнир',()=>ui.hinge?'Сложить створки':'Раскрыть створки'],
    evoLCD:['Дисплей EVO-5','Сменить страницу индикатора'],
    evoPad:['Площадка КУС','Для карт конвоира и администратора'],
    evoScanner:['ИК-сканер','Ввести код задания'],
    evoDimmer:['Оптика −','Уменьшить яркость'],evoBrighter:['Оптика +','Увеличить яркость'],
    evoReset:['Калибровка','Восстановить яркость проекции'],
    evoTab0:['SYS','Состояние системы'],evoTab1:['VOL','Уровень звука'],evoTab2:['JOB','Новые заказы']
  };
  const bayParts = ['dataCup','evoScreen','evoVolume',...Object.keys(panelKeys),...antennas,...frontKeys,'lampEvo'];
  const defaults = {
    hideWelcome:false, skipIntro:false, lowPower:false, training:true, sound:true, effects:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...lampDefaults, antennaLeft:0, antennaRight:0, curtains:false, evoAccepted:false, tape:null, history:[]
  };
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { saved = {}; }
  const state = {...defaults};
  for (const k of ['hideWelcome','skipIntro','lowPower','training','sound','effects','curtains','evoAccepted',...Object.keys(lampDefaults)]) {
    if (typeof saved[k] === 'boolean') state[k] = saved[k];
  }
  document.body.classList.toggle('low-power',state.lowPower);
  for (const id of antennas) {
    if (Number.isFinite(saved[id])) state[id]=Math.max(-1,Math.min(1,saved[id]));
  }
  if (state.curtains || state.evoAccepted || Object.keys(lampDefaults).some(id=>!state[id])) {
    const poster=$('room-backdrop');
    if (poster) poster.hidden=true;
  }
  state.tape = Object.hasOwn(tapes,saved.tape) ? saved.tape : null;
  const byArticle = (id) => window.PPK_ARCHIVE?.find(item => item.id === id);
  const archiveId = id => typeof id === 'string' && /^(?:[a-z][a-z0-9_-]{0,63}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/.test(id);
  const savedHistory = Array.isArray(saved.history) ? saved.history : [];
  state.history = savedHistory.filter(entry =>
    entry && typeof entry.id === 'string' &&
             ((entry.type === 'tape' && Object.hasOwn(tapes,entry.id)) ||
              (entry.type === 'article' && archiveId(entry.id) && (byArticle(entry.id) || typeof entry.title==='string')))
  ).slice(0,80);
  const persist = () => { try {localStorage.setItem(key,JSON.stringify(state));} catch {} };
  const scene = (method,...args) => window.roomScene?.[method]?.(...args);
  const sound = (name) => window.roomSound?.play?.(name);
  const unlock = () => window.roomSound?.unlock?.();
  function applyLighting(immediate) {
    const {lampLeft,lampRight,lampEvo,ceilingSwitch}=state;
    scene('setLighting',{lampLeft,lampRight,lampEvo,ceilingSwitch},immediate);
  }
  function applyCurtains(immediate) {
    scene('setCurtains',state.curtains,immediate);
    window.roomSound?.setCurtains?.(state.curtains);
  }
  function restoreEnvironment() {
    applyLighting(true);
    applyCurtains(true);
    ui.hinge=state.evoAccepted&&ui.auto;scene('setEvo',state.evoAccepted,true);
    for(const id of antennas) scene('setAntenna',id,state[id]);
  }
  const video = document.createElement('video');
  video.id = 'movie';
  const showFilmTitle=window.PPK_CRT.bindFilmTitle(video,$('movie-mount'));
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = !state.sound;
  video.disablePictureInPicture=true;
  video.disableRemotePlayback=true;
  let volume=Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):.8;
  state.volume=volume;video.volume=volume;
  if (state.history.length !== savedHistory.length) persist();
  let activeVideo = null, movieJob = 0, movieTimer = 0, lastWrite = 0, initialPosition = 0;
  const windDirections = {rewind:-1, forward:1};
  let winding = null;
  let loading = false, seenGesture = false;
  let starting=false, sceneReady=false;
  let panel = null, previousFocus = null, welcomeReturn = false;
  let hovered = null, pointerX = 0, pointerY = 0, held = null, holdTimer = 0, longDone = false;
  let welcomeTimer = 0, welcomeDue = false, noticeTimer = 0;
  let touchInput = false, inspecting = false;
  let journey=null, journeySerial=0, shadeAnimation=null;
  // A step away parks the powered device, keeping the iframe and its DOM alive.
  let dockedEvo=null;
  const ownerKey=u=>u?.role==='player'?String(u.id):'guest';
  // The lens can display the seven public nodes without starting an application,
  // opening a browsing context, fetching an account or running a network timer.
  const standby=document.createElement('span');
  let showingStandby=false;
  function showStandby(){
    if(!showingStandby){
      const graph=standbyGraph();
      projector.attach(standby);
      projector.receive(standby,{page:'home',ready:true,graph});
      showingStandby=true;
    }
    projector.project(true);
  }
  function standbyGraph(){
    const pairs=[[0,1],[1,2],[2,0],[3,4],[4,6],[6,5],[5,3]];
    const wide=[[.258,.205],[.111,.641],[.395,.708],[.602,.268],[.854,.187],[.646,.702],[.887,.617]];
    const glyphs=[
        [0x078,0x0cc,0x0cc,0x0cc,0x078,0x000,0x0fc,0x186,0x102,0x102],
        [0x000,0x1ce,0x252,0x252,0x1ce,0x000,0x1ce,0x252,0x252,0x000],
        [0x000,0x3ff,0x201,0x3ff,0x102,0x13a,0x102,0x102,0x1fe,0x000],
        [0x008,0x004,0x3fe,0x004,0x008,0x040,0x080,0x1ff,0x080,0x040],
        [0x0f0,0x1fe,0x102,0x102,0x10a,0x152,0x122,0x102,0x1fe,0x000],
        [0x000,0x0fc,0x102,0x102,0x3ff,0x201,0x2cd,0x201,0x3ff,0x186],
        [0x000,0x000,0x204,0x3ff,0x3fe,0x148,0x178,0x180,0x300,0x000]
    ];

    const names=['Личное дело','Другие конвоиры','Архив','Торговля','Задания','Транспорт','Оружие'];
    let anchors=wide;
    try{
      const cached=JSON.parse(localStorage.getItem('ppk.evo.positions.v2.horizontal'));
      if(cached?.length===wide.length&&cached.every(p=>Array.isArray(p)&&p.length===2&&p.every(q=>Number.isFinite(q)&&q>0&&q<1)))anchors=cached;
    }catch{}
    return {wide:true,edges:pairs,nodes:anchors.map(([x,y],i)=>({x,y,bits:glyphs[i],warm:i>2,label:names[i]}))};
  }
  const ui=window.PPKEvoDisplay.panel,projector=window.PPKEvoProjection;
  let dockTimer=0,monitorTimer=0,dockUser=null,visibleDock=false;
  const sourceURL=()=>new URL(window.PPK_EVO_URL||'../evo-5/index.html?v=perf1',location.href);
  function releaseEvo(){
    projector.attach(null);showingStandby=false;dockedEvo?.remove();dockedEvo=null;
    visibleDock=false;ui.jobs=0;PPKEvoDisplay.show();
  }
  function toDock(data){
    if(dockedEvo)dockedEvo.contentWindow.postMessage(data,location.origin==='null'?'*':location.origin);
  }
  function outputLevel(){return ui.muted||!state.sound?0:ui.volume;}
  function sendDockProfile(){
    const u=dockUser?.role==='player'?dockUser:null;
    toDock({type:'ppk:terminal:profile',profile:{name:u?.displayName||u?.login||'гость',guest:!u,
      training:false,sound:false,effects:state.effects&&!state.lowPower,volume:outputLevel()}});
  }
  function syncDock(start=false){
    if(projector.travelling)return;
    const atStation=journey!=='watching'&&journey!=='terminal';
    const visible=sceneReady&&!projector.parked&&state.evoAccepted&&ui.hinge&&ui.power&&!document.hidden&&atStation;
    if(!visible){
      if(visibleDock){
        toDock({type:'ppk:evo:sleep'});projector.project(false);
        if(dockedEvo)dockedEvo.hidden=true;
      }
      visibleDock=false;return;
    }
    if(!dockedEvo&&start!==true){
      showStandby();visibleDock=true;return;
    }
    if(!dockedEvo){
      showingStandby=false;visibleDock=false;
      dockUser=window.PPKCollection?.stationUser?.()||null;
      const target=sourceURL();
      if(target.origin!==location.origin)return;
      const frame=dockedEvo=document.createElement('iframe');
      frame.id='room-evo-idle';frame.title='Проекция сети EVO-5';frame.allow='autoplay';
      frame.inert=true;frame.tabIndex=-1;frame.dataset.owner=ownerKey(dockUser);frame.dataset.evo='1';
      frame.addEventListener('load',()=>{
        if(frame!==dockedEvo)return;
        if(!visibleDock)toDock({type:'ppk:evo:sleep'});
        else{sendDockProfile();scene('refreshEvo');}
      });
      projector.attach(frame);
      frame.src=target.href;document.body.append(frame);
    }
    dockedEvo.hidden=false;projector.project(true);
    if(!visibleDock){visibleDock=true;sendDockProfile();scene('refreshEvo');}
  }
  function monitorChange(id,note){
    PPKEvoDisplay.message(note,id);
    scene('refreshEvo');
    if(id==='evoVolume')bayControls.querySelector('[data-object=evoVolume]')?.setAttribute('aria-valuenow',String(Math.round(ui.volume*100)));
    else{updateBayControls();syncDock();}
    clearTimeout(monitorTimer);monitorTimer=setTimeout(()=>scene('refreshEvo'),1910);
  }
  let saveMonitor=0;
  function changeMonitor(value){
    if(!Number.isFinite(value)||!ui.power||journey||panel)return;
    ui.volume=Math.max(0,Math.min(1,value));ui.muted=false;ui.tab=1;
    clearTimeout(saveMonitor);
    saveMonitor=setTimeout(()=>{try{localStorage.setItem('evo.monitor',String(ui.volume));}catch{}},160);
    toDock({type:'ppk:evo:audio',volume:outputLevel()});
    monitorChange('evoVolume','ГРОМКОСТЬ');
  }
  function useStation(id){
    const deployed=ui.hinge&&ui.power;
    if(id==='evoPower')ui.power=!ui.power;
    else if(!ui.power)return;
    if(id==='evoVolume'){changeMonitor(ui.volume>=.999?0:ui.volume+.1);return;}
    let note='';
    if(id==='evoPower'){note=ui.power?'ЗАПУСК':'';}
    if(id==='evoAuto'){ui.auto=!ui.auto;if(ui.auto){ui.hinge=state.evoAccepted;ui.manual=false;}note=ui.auto?'АВТОПУСК':'ВРУЧНУЮ';}
    if(id==='evoHinge'){ui.hinge=!ui.hinge;ui.manual=ui.hinge;note=ui.hinge?'ОТКРЫТЬ':'СЛОЖИТЬ';}
    if(id==='evoPad')note='НЕТ КАРТЫ';
    const scan=id==='evoScanner'&&canInteract('evoScreen');
    if(id==='evoScanner')note=scan?'КОД ЗАКАЗА':!state.evoAccepted?'НЕТ ЧД':'НЕТ СВЯЗИ';
    if(id==='evoLCD')ui.tab=(ui.tab+1)%3;
    if(id.startsWith('evoTab'))ui.tab=Number(id.slice(-1));
    if(['evoDimmer','evoBrighter','evoReset'].includes(id)){
      ui.brightness=id==='evoReset'?1:Math.max(.45,Math.min(1.15,ui.brightness+(id==='evoDimmer'?-.13:.13)));
      note='СВЕТ '+Math.round(ui.brightness*100)+'%';
    }
    if(frontKeys.includes(id)){
      const n=frontKeys.indexOf(id);
      if(n===6){ui.muted=!ui.muted;note=ui.muted?'БЕЗ ЗВУКА':'ЗВУК ВКЛ';}
      else if(n<4){
        const media=dockedEvo?.contentDocument?.querySelector('audio,video');
        if(!media)note='НЕТ ЗАПИСИ';
        else{
          media.volume=outputLevel();
          if(n===0)media.play().catch(()=>PPKEvoDisplay.message('НЕТ ЗАПИСИ'));
          if(n===1)media.pause();
          if(n>1&&Number.isFinite(media.duration))media.currentTime=Math.max(0,Math.min(media.duration,media.currentTime+(n===2?-10:10)));
        }
      }else note=n===4?'AI · РЕЗЕРВ':'MANU · РЕЗ.';
    }else sound('evoKey');
    if(deployed!==(ui.hinge&&ui.power))window.roomSound?.driveOptics(ui.hinge&&ui.power,state.effects);

    toDock({type:'ppk:evo:audio',volume:outputLevel()});
    monitorChange(id,note);
    if(scan)openEvoScreen(true);
  }

  const viadeyl=window.PPKViadeylBridge, drive=window.PPKDiskDrive;
  let terminalFrame=null, terminalOrigin='', terminalUser=null, terminalWait=Promise.resolve(), terminalLoadTimer=0;
  let enteredFullscreen=false, requestedFullscreen=false;
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const movieEntry = () => state.history.find(row => row.type === 'tape' && row.id === activeVideo);
  const elapsed = (n) => {
    const seconds = Math.floor(Number.isFinite(n) && n > 0 ? n : 0);
    return Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
  };
  function history(type,id,title) {
    const index = state.history.findIndex(item => item.type === type && item.id === id);
    const entry = index >= 0 ? state.history.splice(index,1)[0] : {type,id,position:0};
    if (type==='article' && typeof title==='string') entry.title=title.slice(0,200);
    entry.date = Date.now();
    state.history.unshift(entry);
    state.history.length = Math.min(state.history.length,80);
    persist();
    return entry;
  }
  function checkpoint(force=false) {
    const entry = movieEntry();
    if (!sceneReady || !entry || video.readyState < 1 || video.error || video.seeking || loading || initialPosition > 0 || !Number.isFinite(video.currentTime)) return;
    entry.position = video.currentTime;
    entry.ended = video.ended || (video.duration > 0 && video.currentTime >= video.duration);
    if (force || Date.now() - lastWrite > 1500) {
      lastWrite = Date.now();
      persist();
    }
  }
  const projection=window.roomProjection;
  let noticeSerial=0, noticeIsError=false;
  function dismissNotice(immediate=false) {
    ++noticeSerial;
    clearTimeout(noticeTimer);
    return projection.hide($('notice'),immediate);
  }
  function notice(text, isError=false) {
    if (!isError && !state.training) return;
    noticeIsError=isError;
    const node=$('notice'), label=$('notice-text');
    const serial=++noticeSerial;
    clearTimeout(noticeTimer);
    function reveal() {
      if (serial!==noticeSerial) return;
      label.textContent=text;
      projection.show(node);
      noticeTimer=setTimeout(dismissNotice,2500);
    }
    const sameMessage=label.textContent===text ||
      (text.startsWith('Громкость · ') && label.textContent.startsWith('Громкость · '));
    if (!node.hidden && !sameMessage) projection.hide(node).then(reveal);
    else reveal();
  }
  const deckKey=id=>typeof id==='string'&&id.startsWith('deck-');
  const deckScan=id=>id==='deck-back'||id==='deck-forward';
  const emptyDeck=()=>!window.PPKRadio.current()?'Вставьте кассету в «Волну»':window.PPKRadio.blank()?'На этой ленте нет записи':'';
  const labels = {
    radio:['Магнитофон «Волна»','Нажмите',()=>window.PPKRadio.current()?'Открыть управление магнитофоном':'Выбрать кассету для пустого отсека'],
    'deck-back':['«Волна» · Назад','Нажмите или удерживайте',()=>emptyDeck()||'На 10 секунд назад. Удерживайте для перемотки.'],
    'deck-forward':['«Волна» · Вперёд','Нажмите или удерживайте',()=>emptyDeck()||'На 10 секунд вперёд. Удерживайте для перемотки.'],
    'deck-play':['«Волна» · Пуск','Нажмите',()=>emptyDeck()||'Слушать «'+window.PPKRadio.title()+'»'],
    'deck-pause':['«Волна» · Пауза','Нажмите',()=>emptyDeck()||(window.PPKRadio.playing()?'Приостановить запись':'Продолжить воспроизведение')],
    'deck-stop':['«Волна» · Стоп','Нажмите',()=>emptyDeck()||'Остановить и вернуть ленту в начало'],
    'deck-volume':['«Волна» · Громкость','Потяните или прокрутите',()=>window.PPKRadio.volume()+' %'],
    'deck-door':['Кассетный отсек','Нажмите',()=>window.PPKRadio.current()?'Извлечь «'+window.PPKRadio.title()+'»':(window.PPKRadio.doorOpen()?'Закрыть отсек':'Открыть отсек')],
    audio3:['Радиозапись 01','Нажмите','Вставить кассету в «Волну»'],
    audio1:['Чистая кассета 01','Нажмите','Вставить в «Волну» · без записи'],
    audio2:['Чистая кассета 02','Нажмите','Вставить в «Волну» · без записи'],
    tv:['Телевизор','Нажмите','Открыть экран кинескопа'],
    vhsPlay:['ВМ-12 · Пуск / пауза','Нажмите',()=>!activeVideo?'Приёмник пуст':loading?'Загрузка кассеты':video.paused?'Запустить запись':'Поставить на паузу'],
    vhsEject:['ВМ-12 · Выброс','Нажмите',()=>activeVideo?'Вернуть кассету на стол':'Приёмник пуст'],
    vcr:['Видеомагнитофон','Нажмите · удерживайте','Пауза или воспроизведение · удерживайте, чтобы извлечь кассету'],
    rewind:['Перемотка назад','Нажмите или удерживайте','Нажатие — 10 секунд назад. Удержание — непрерывная перемотка.'],
    forward:['Перемотка вперёд','Нажмите или удерживайте','Нажатие — 10 секунд вперёд. Удержание — непрерывная перемотка.'],
    terminal:['Терминал «Виадеил»','Нажмите',()=>{
      const disk=window.PPKRecords?.disks?.[viadeyl?.disk];
      return disk?'Открыть дискету «'+disk+'»':'Прочитать записи на дискете';
    }],
    disks:['Картотека Виадеила','Нажмите',()=>touchInput?'Выбрать дискету':'Выбрать дискету · F2'],
    floppy:['Дисковод','Нажмите','Следующая дискета'],
    volume:['Громкость','Нажмите или прокрутите','Повернуть ручку телевизора'],
    tablet:['Планшет','Нажмите','Настройки и история просмотра'],
    evoScreen:['Голограмма EVO-5','Нажмите','Развернуть EVO-NET'],
    evoVolume:['Громкость EVO-5','Потяните или прокрутите',()=>Math.round(100*ui.volume)+' %'],
    ...Object.fromEntries(Object.entries(panelKeys).map(([id,[name,info]])=>[id,[name,'Нажмите',info]])),
    antennaLeft:['Левая антенна','Потяните в сторону','Наклонить антенну'],
    antennaRight:['Правая антенна','Потяните в сторону','Наклонить антенну'],
    ...Object.fromEntries(frontKeys.map((id,i)=>[id,[['Пуск','Пауза','Назад 10 с','Вперёд 10 с','AI · резерв','MANU · резерв','Отключить звук'][i],'Нажмите','EVO-5']])),
    dataCup:['Чашка данных','Нажмите',()=>state.evoAccepted?'Извлечь ЧД из станции':'Вставить ЧД конвоира в EVO-5'],
    lampEvo:['Масляная лампа у EVO-5','Нажмите',()=>state.lampEvo?'Опустить фитиль и погасить лампу':'Поднять и зажечь фитиль'],
    lampLeft:['Левая масляная лампа','Нажмите',()=>state.lampLeft?'Опустить фитиль и погасить лампу':'Поднять и зажечь фитиль'],
    lampRight:['Правая масляная лампа','Нажмите',()=>state.lampRight?'Опустить фитиль и погасить лампу':'Поднять и зажечь фитиль'],
    ceilingSwitch:['Настенный выключатель','Нажмите',()=>state.ceilingSwitch?'Выключить потолочную лампу и подсветку стенда':'Включить потолочную лампу и подсветку стенда'],
    curtains:['Шторы','Нажмите',()=>state.curtains?'Раздвинуть шторы':'Задёрнуть шторы и приглушить шум бури'],
    tape1:[tapes.tape1,'Нажмите','Вставить видеокассету в приёмник'],
    tape2:[tapes.tape2,'Нажмите','Вставить видеокассету в приёмник']
  };
  const labelFor=id=>id?.startsWith('disk-')?[drive.label(id.slice(5))||'','Нажмите',/^disk-[012]$/.test(id)?'Вставить дискету':'Переместить картотеку']:Object.hasOwn(labels,id)?labels[id]:window.PPKCabinet?.label(id);
  const isCabinetPart=id=>typeof id==='string' && id.startsWith('cabinet');
  // Anchor the readout beyond the object's silhouette. Keep the volume dial
  // clear even when a different piece of equipment is under the pointer.
  function placeReadout(id, anchor, width, height) {
    const margin=12, gap=22;
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const bounds=scene('bounds',deckKey(id)?'radio':id) || [anchor[0]-8,anchor[1]-8,anchor[0]+8,anchor[1]+8];
    const [left,top,right,bottom]=bounds;
    const ax=clamp(anchor[0],4,innerWidth-4), ay=clamp(anchor[1],4,innerHeight-4);
    if (Object.hasOwn(windDirections,id)||id==='vhsPlay'||id==='vhsEject') {
      const deck=scene('bounds','vcr');
      const glass=scene('bounds','tv');
      const topOfCard=Math.max(bottom,deck?.[3]??bottom,glass?.[3]??bottom)+gap;
      const y=clamp(topOfCard,margin,innerHeight-height-margin);
      const spaceLeft=ax-margin, spaceRight=innerWidth-margin-ax;
      const spaceNeeded=width+gap*2;
      const useLeft=id==='rewind' ? spaceLeft>=spaceNeeded || spaceLeft>spaceRight
                                  : spaceRight<spaceNeeded && spaceLeft>spaceRight;
      const x=clamp(useLeft ? ax-gap*2-width : ax+gap*2,margin,innerWidth-width-margin);
      if (ax>=x && ax<=x+width) {
        const direction=useLeft ? -1 : 1;
        const end=clamp(ax+direction*48,x+16,x+width-16);
        return {x,y,end,endY:y,elbow:end-direction*12,originX:ax,originY:ay};
      }
      const end=useLeft ? x+width : x;
      const endY=y+Math.min(20,height/3);
      return {x,y,end,endY,elbow:end+(useLeft?12:-12),originX:ax,originY:ay};
    }
    const volumeAnchor=scene('anchor','volume');
    const knob=scene('bounds','volume') || (volumeAnchor && [
      volumeAnchor[0]-17,volumeAnchor[1]-17,volumeAnchor[0]+17,volumeAnchor[1]+17
    ]);
    // Keep instructions clear of both the physical controls and the projected graph.
    const screen=$('evo-projection');
    const box=screen?.style.visibility==='visible' && screen.getBoundingClientRect();
    const projectionBounds=box && [box.left,box.top,box.right,box.bottom];
    const candidates=[
      [left-width-gap,ay-height-24], [right+gap,ay-height-24],
      [ax-width*.78,top-height-gap], [ax+18,top-height-gap],
      [ax-width*.78,bottom+gap], [ax+18,bottom+gap],
      [left-width-gap,ay+22], [right+gap,ay+22],
      [margin,margin], [innerWidth-width-margin,margin],
      [margin,innerHeight-height-margin], [innerWidth-width-margin,innerHeight-height-margin]
    ];
    function intersects(x,y,rect,padding) {
      if (!rect) return 0;
      return Math.max(0,Math.min(x+width,rect[2]+padding)-Math.max(x,rect[0]-padding))
        * Math.max(0,Math.min(y+height,rect[3]+padding)-Math.max(y,rect[1]-padding));
    }
    let best, bestScore=Infinity;
    candidates.forEach(([wantX,wantY],index)=>{
      const x=clamp(wantX,margin,innerWidth-width-margin);
      const y=clamp(wantY,margin,innerHeight-height-margin);
      const end=(ax<x+width*.5)?x:x+width;
      const endY=y+height*.65;
      const elbow=end+(end===x?-12:12);
      const originX=id==='tv'?clamp(end,left+(right-left)*.12,left+(right-left)*.55):ax;
      const originY=id==='tv'?clamp(endY,top+(bottom-top)*.17,bottom-(bottom-top)*.17):ay;
      const dialOverlap=intersects(x,y,knob,14);
      // A short, left-biased leader keeps the television dial visible along
      // the line as well as beside the label.
      const tvRoutePenalty=id==='tv' && knob && end>knob[0] && Math.min(originY,endY)<knob[3]+5 && Math.max(originY,endY)>knob[1]-5 ? 250 : 0;
      const score=(dialOverlap?1e7+dialOverlap*16:0)
        +intersects(x,y,bounds,10)*8+intersects(x,y,projectionBounds,6)*3
        +Math.hypot(end-originX,endY-originY)
        +tvRoutePenalty+index*2;
      if(score<bestScore){ bestScore=score;best={x,y,end,endY,elbow,originX,originY}; }
    });
    return best;
  }
  let tipRoute=null, displayedTip=null, switchingTip=false;
  function staysOnReadout(x,y) {
    const route=tipRoute;
    if(!route)return false;
    if(x>=route.left-5 && x<=route.right+5 && y>=route.top-7 && y<=route.bottom+7)return true;
    const dx=route.elbow-route.originX,dy=route.endY-route.originY;
    const k=Math.max(0,Math.min(1,((x-route.originX)*dx+(y-route.originY)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(x-route.originX-k*dx,y-route.originY-k*dy)<11;
  }
  function hover(id,x=pointerX,y=pointerY,pointerType) {
    // Hybrid laptops can switch from touch back to hover without a click.
    if(pointerType)touchInput=pointerType==='touch';
    if (!canInteract(id)) id=null;
    if(!id && arguments.length>=3 && !touchInput && !panel && !journey && !held && state.training &&
      !$('tooltip').hidden && staysOnReadout(x,y))return;
    id = !panel && !journey && labelFor(id) ? id : null;
    if (held && id !== held) cancel();
    const changed=id!==hovered;
    if (changed) { hovered = id; scene('setHover',frontKeys.includes(id)?null:id); }
    pointerX = x; pointerY = y;
    const tip = $('tooltip');
    if (!tip) return;
    const leader=$('tip-leader');
    // A quick tap acts immediately, without flashing the desktop tooltip.
    // Tape transport has its own long-press action and keeps its progress bar.
    const transport=Object.hasOwn(windDirections,id)||deckScan(id)||(id==='vcr' && activeVideo);
    drive.hover(id?.startsWith('disk-')?id.slice(5):null);
    if (!id || drive.active || !state.training || (touchInput && !inspecting && !transport)) {
      tipRoute=null;
      if(!tip.hidden)projection.hide(tip);
      return;
    }
    if (id!==displayedTip && !tip.hidden) {
      if (!switchingTip) {
        switchingTip=true;
        projection.hide(tip).then(closed=>{
          switchingTip=false;
          if (closed && hovered) hover(hovered);
        });
      }
      return;
    }
    let [name,action,info] = labelFor(id);
    if (typeof info==='function') info=info();
    if (id === 'vcr' && !activeVideo) { action='Нажмите'; info='Проверить приёмник видеокассет'; }
    if(touchInput && inspecting && (id==='volume'||action==='Нажмите'))action='Короткое касание';
    const opening=tip.hidden||displayedTip!==id||tip.dataset.projection==='exit';
    displayedTip=id;
    const refreshLabel=opening || $('tip-action').textContent!==action || $('tip-info').textContent!==info || $('tip-name').textContent!==name;
    if(refreshLabel){
      $('tip-name').textContent=name; $('tip-info').textContent=info; $('tip-action').textContent=action;
      const icons={tv:'tv',volume:'speaker','deck-volume':'speaker',terminal:'terminal',disks:'terminal',floppy:'terminal',vcr:'vcr',vhsEject:'vcr',vhsPlay:'vcr',rewind:'vcr',forward:'vcr',tablet:'tablet',
        cabinetLamp:'lantern',cabinetTerminal:'terminal',cabinetNote:'guide',evoScreen:'evo',antennaLeft:'evo',antennaRight:'evo',dataCup:'cup',lampEvo:'lantern',lampLeft:'lantern',lampRight:'lantern',curtains:'curtain',ceilingSwitch:'switch'};
      $('tip-icon').setAttribute('href','#ico-'+(icons[id]||(id.startsWith('disk-')?'floppy':id.startsWith('evo')||frontKeys.includes(id)?'evo':'tape')));
    }
    if(refreshLabel)tip.classList.toggle('transport-tip',Object.hasOwn(windDirections,id)||id==='vhsPlay'||id==='vhsEject');
    if(tip.hidden)tip.hidden=false;
    const point=scene('anchor',id)||[x,y];
    if(!refreshLabel && tipRoute && tipRoute.viewportW===innerWidth && tipRoute.viewportH===innerHeight &&
        Math.abs(point[0]-tipRoute.ax)<1 && Math.abs(point[1]-tipRoute.ay)<1)return;
    const width=tip.offsetWidth,height=tip.offsetHeight;
    const pos=placeReadout(id,point,width,height);
    tipRoute={...pos,ax:point[0],ay:point[1],viewportW:innerWidth,viewportH:innerHeight,
      left:pos.x,top:pos.y,right:pos.x+width,bottom:pos.y+height};
    tip.style.left=Math.round(pos.x)+'px';tip.style.top=Math.round(pos.y)+'px';
    const line=leader.querySelector('path');
    line.setAttribute('d',`M ${pos.originX} ${pos.originY} L ${pos.elbow} ${pos.endY} H ${pos.end}`);
    const dot=leader.querySelector('circle');dot.setAttribute('cx',pos.originX);dot.setAttribute('cy',pos.originY);
    if(opening) projection.show(tip,pos.end<pos.x+width/2 ? 1 : -1);
  }
  function cancel() {
    clearTimeout(holdTimer);
    if (held==='vhsPlay'||held==='vhsEject') scene('setVhsKey',held,false);
    if (frontKeys.includes(held)) liftKey(held);
    if (deckKey(held)) window.PPKRadio.deskRelease();
    if (winding) finishWind();
    else if (Object.hasOwn(windDirections,held)) scene('setWindKey',0);
    held = null;
    longDone = false; inspecting = false;
    $('tooltip')?.style.removeProperty('--hold');
    $('tooltip')?.classList.remove('holding');
  }
  function gesture() {
    seenGesture=true;
    unlock();
  }
  function press(id,x,y,pointerType) {
    if (pointerType) touchInput=pointerType==='touch';
    cancel();
    if (journey || panel || !canInteract(id) || !labelFor(id)) return;
    gesture();
    hover(id,x,y);
    held = id;
    if (id==='vhsPlay'||id==='vhsEject') scene('setVhsKey',id,true);
    if (frontKeys.includes(id)) depressKey(id);
    if (deckKey(id)) window.PPKRadio.deskPress(id.slice(5));
    if (Object.hasOwn(windDirections,id)) {
      scene('setWindKey',windDirections[id]);
      holdTimer=setTimeout(()=>{
        if (held===id && !panel && !journey) {
          longDone=true;
          startWind(id,true);
        }
      },380);
    }
    if (id === 'vcr' && activeVideo) {
      $('tooltip')?.classList.add('holding');
      $('tooltip')?.style.setProperty('--hold','1');
      holdTimer = setTimeout(() => {
        if (held === id && !panel) { longDone = true; eject(); }
      },650);
    } else if (!drive.active && touchInput && state.training && !Object.hasOwn(windDirections,id) && !deckScan(id) && !frontKeys.includes(id)) {
      holdTimer=setTimeout(()=>{
        if(held!==id || panel || journey)return;
        longDone=inspecting=true;
        hover(id,x,y);
      },430);
    }
  }
  function release(id) {
    const use = held && id === held && !longDone;
    if(deckKey(held)){
      const scanned=window.PPKRadio.deskRelease();
      held=null;
      if(scanned){cancel();return;}
    }
    cancel();
    if (!use)return;
    if(frontKeys.includes(id)){useStation(id);return;}
    activate(id,true);
  }
  const dialogs = ['welcome','tablet-panel','video-panel','radio-panel'];
  let panelSerial=0;
  function hideDialog(id) {
    if (id==='radio-panel') return window.PPKRadio.hide();
    if (id==='video-panel') { showFilmTitle(false); $(id).hidden=true; return Promise.resolve(); }
    return projection.hide($(id));
  }
  function concealPanel(){
    ++panelSerial;
    for (const id of dialogs) if (!$(id).hidden) hideDialog(id);
    panel=null;
    document.body.classList.remove('panel-open','watching');
  }
  function finishDismissal(){
    const canRestore=previousFocus?.isConnected && previousFocus!==document.body &&
      !previousFocus.closest('[hidden],[inert]') && previousFocus.getClientRects().length;
    const target=canRestore ? previousFocus : $('room-canvas');
    target?.focus({preventScroll:true});
    previousFocus=null;
    if (welcomeDue && !journey) openWelcome();
  }
  function showPanel(id) {
    if (!panel && !journey) previousFocus=document.activeElement;
    const menu=$('object-menu'); if (menu) menu.open=false;
    panel=id;
    hover(null); cancel();
    const serial=++panelSerial;
    const outgoing=dialogs.filter(name=>name!==id && !$(name).hidden);
    document.body.classList.add('panel-open');
    scene('focus',null);
    $('step-back').hidden=!state.training;
    scene('setSuspended',id==='video-panel');
    document.body.classList.toggle('watching',id==='video-panel');
    function open() {
      if (serial!==panelSerial || panel!==id) return;
      if (id==='radio-panel') {
        window.PPKRadio.open(closePanel,()=>video.pause());
        return;
      }
      const box=$(id);
      if (id==='video-panel') { box.hidden=false;showFilmTitle(true); }
      else projection.show(box);
      const first=id==='welcome' ? $('welcome-title') : box.querySelector('[data-close],button:not([hidden]),input:not([hidden])');
      (id==='video-panel'?box:first)?.focus({preventScroll:true});
    }
    if (outgoing.length) Promise.all(outgoing.map(hideDialog)).then(open);
    else open();
  }
  function closePanel() {
    if (journey) { returnToRoom(); return; }
    if (!panel) return;
    const serial=++panelSerial;
    // Keep room picking blocked until the last visible portion has faded.
    const pending=dialogs.filter(id=>!$(id).hidden).map(hideDialog);
    Promise.all(pending).then(()=>{
      if(serial!==panelSerial)return;
      panel=null;
      document.body.classList.remove('panel-open','watching');
      finishDismissal();
    });
  }
  function openWelcome(fromTablet=false) {
    clearTimeout(welcomeTimer);
    welcomeDue=false;
    welcomeReturn=fromTablet;
    $('welcome-off').checked=!state.training;
    $('welcome-hide').checked=state.hideWelcome;
    $('welcome-skip-intro').checked=state.skipIntro;
    showPanel('welcome');
    sound('open');
  }
  function accept() {
    gesture();
    state.training=!$('welcome-off').checked;
    state.hideWelcome=$('welcome-hide').checked;
    state.skipIntro=$('welcome-skip-intro').checked;
    saveSettings(); sound('accept');
    const back=welcomeReturn; welcomeReturn=false;
    if (back) openTablet('settings'); else closePanel();
  }
  let fullscreenChanging = false;
  function syncFullscreen(message = '') {
    const toggle = $('set-fullscreen');
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    const supported = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
    toggle.checked = Boolean(active);
    toggle.disabled = !active && !supported;
    $('fullscreen-status').textContent = toggle.disabled
      ? 'Этот браузер не разрешает полный экран для комнаты.'
      : message;
  }
  async function toggleFullscreen() {
    if (fullscreenChanging) { syncFullscreen(); return; }
    const root = document.documentElement;
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    fullscreenChanging = true;
    try {
      if (active) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      }
      syncFullscreen();
      sound('toggle');
    } catch {
      syncFullscreen('Браузер отклонил переключение экрана.');
    } finally {
      fullscreenChanging = false;
    }
  }
  function drawSettings() {
    syncFullscreen();
    $('set-training').checked=state.training;
    document.body.classList.toggle('room-training',state.training);
    $('set-sound').checked=state.sound;
    $('set-effects').checked=state.effects;
    $('set-low-power').checked=state.lowPower;
    const quick=$('sound-toggle');
    if (quick) {
      quick.setAttribute('aria-pressed',String(state.sound));
      quick.title=state.sound?'Отключить звук':'Включить звук';
      quick.setAttribute('aria-label',quick.title);
    }
    window.PPKRadio.prefs(state);
    window.roomSound?.setEnabled?.(state.sound);
    video.muted=!state.sound;
    scene('setEffects',state.effects);
    document.body.classList.toggle('reduced-effects',!state.effects||state.lowPower);
    if(viadeyl.frame)viadeyl.frame.contentWindow.postMessage({type:'ppk:viadeyl:preferences',
      training:state.training,effects:state.effects,lowPower:state.lowPower},location.origin==='null'?'*':location.origin);
  }
  function saveSettings() {
    persist(); drawSettings();
    if (!state.training) {
      tipRoute=null;
      projection.hide($('tooltip'),true);
      if (!noticeIsError) dismissNotice(true);
      $('step-back').hidden=true;
    }
  }
  function tab(which) {
    const isHistory=which==='history';
    for (const [id,on] of [['tab-settings',!isHistory],['tab-history',isHistory]]) {
      $(id).setAttribute('aria-pressed',String(on)); $(id).classList.toggle('active',on);
    }
    $('settings-view').hidden=isHistory; $('history-view').hidden=!isHistory;
    if (isHistory) drawHistory();
  }
  function openTablet(which='settings') {drawSettings(); tab(which); showPanel('tablet-panel');}
  function row(parent,className,title,detail,action) {
    const button=document.createElement('button'), label=document.createElement('span'), sub=document.createElement('small');
    button.type='button'; button.className=className; label.textContent=title; sub.textContent=detail;
    button.append(label,sub); button.addEventListener('click',()=>{gesture();action();});
    parent.append(button);
  }
  function drawHistory(sync=true) {
    // Drop withdrawn articles from the tablet even if the embedded edition has them.
    if (sync && window.PPK_COLLECTION_API && state.history.some(x=>x.type==='article')) {
      fetch(window.PPK_COLLECTION_API+'/archive',{cache:'no-store',credentials:'omit'})
        .then(r=>r.ok?r.json():null).then(data=>{
          if (!Array.isArray(data?.hiddenIds)) return;
          const hidden=new Set(data.hiddenIds);
          if(state.history.some(x=>x.type==='article' && hidden.has(x.id))) {
            state.history=state.history.filter(x=>x.type!=='article' || !hidden.has(x.id));
            persist(); drawHistory(false);
          }
        }).catch(()=>{});
    }
    checkpoint(true);
    const list=$('history-list'); list.replaceChildren();
    for (const item of state.history) {
      const title=item.type==='tape'?tapes[item.id]:(item.title || byArticle(item.id)?.title);
      if (!title) continue;
      const detail=item.type==='tape'?'VHS · '+elapsed(item.position):'Терминал';
      row(list,'history-row',title,detail,()=>{
        sound('history');
        if (item.type==='article') openTerminal(item.id);
        else {
          if (activeVideo!==item.id) loadTape(item.id,{position:item.ended?0:item.position});
          else if (!loading) { if (item.ended) video.currentTime=0; playMovie(); }
          openMovie();
        }
      });
    }
    if (!list.childElementCount) {const empty=document.createElement('p');empty.textContent='История просмотра пуста.';list.append(empty);}
  }
  function beginJourney(name) {
    if(name==='enter-tv')window.PPKRadio.pause();
    if (!panel) previousFocus=document.activeElement;
    hover(null);cancel();
    concealPanel();
    dismissNotice();
    document.body.classList.add('camera-travel');
    $('room-canvas').focus({preventScroll:true});
    projector.setAway(name==='boot'||name==='enter-tv');
    journey=name;syncDock();
    return ++journeySerial;
  }
  function fadeTo(opacity,duration){
    const shade=$('camera-shade');
    const from=getComputedStyle(shade).opacity;
    shadeAnimation?.cancel();
    shade.style.opacity=String(opacity);
    if (!duration || from===String(opacity) || !shade.animate) return Promise.resolve();
    const motion=shade.animate([{opacity:from},{opacity}],{duration,easing:'ease-in-out'});
    shadeAnimation=motion;
    return motion.finished.catch(()=>{});
  }
  async function pushIntoDarkness(target,serial){
    const across=target==='evoScreen'&&!scene('getBay');
    const time=state.effects?(across?1370:1410):0;
    const approach=Math.round(time*.59);
    await Promise.all([
      scene('setShot',target,time),
      (async()=>{
        if (time) await wait(approach);
        if (serial===journeySerial) await fadeTo(1,time?time-approach:80);
      })()
    ]);
    return serial===journeySerial;
  }
  function requestFilmFullscreen(serial){
    if(document.fullscreenElement || !navigator.userActivation?.isActive || !document.documentElement.requestFullscreen) return;
    requestedFullscreen=true;
    return document.documentElement.requestFullscreen().then(()=>{
      if (serial!==journeySerial && journey!=='returning' && document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    }).catch(()=>{requestedFullscreen=false;});
  }
  const evoFlightTime=()=>state.effects?(scene('getBay')?1280:1630):0;
  const terminalFlightTime=()=>state.effects?1540:0;
  async function returnToRoom(){
    if(!journey || journey==='returning')return;
    const serial=++journeySerial;
    const previousEvo=!!terminalFrame?.dataset.evo;
    const previousLocal=viadeyl?.active;
    const reversing=projector.travelling;
    const retreat=previousLocal?terminalFlightTime()*Math.sqrt(viadeyl.progress):
      state.effects?Math.max(160,evoFlightTime()*Math.sqrt(projector.progress)):0;
    journey='returning';
    document.body.classList.add('camera-travel');
    if(previousLocal)viadeyl.travel(false,retreat);
    const back=previousLocal||((previousEvo||reversing)&&
      projector.travel(terminalFrame||dockedEvo,false,retreat,state.training));
    if(back){
      scene('setSuspended',false);
      if(previousLocal)syncDock();
      window.roomSound?.setAmbient?.(true);
      $('room-canvas').focus({preventScroll:true});
      await scene('setShot',null,retreat);
      if(serial!==journeySerial)return;
      if(previousLocal)viadeyl.settle(false);
      else projector.settle(false);
    }else await fadeTo(1,state.effects?220:65);
    if(serial!==journeySerial)return;
    if (terminalFrame) {
      clearTimeout(terminalLoadTimer);
      if(terminalFrame.dataset.evo && terminalFrame.dataset.ready && terminalFrame.contentWindow.PPKEvoCanUnload?.()){
        terminalFrame.remove();showingStandby=false;visibleDock=false;
      } else if(terminalFrame.dataset.evo && terminalFrame.dataset.ready) {
        dockedEvo=terminalFrame;
        dockedEvo.dataset.owner=ownerKey(terminalUser);
        dockUser=terminalUser;visibleDock=false;projector.attach(dockedEvo);
        dockedEvo.id='room-evo-idle';
        dockedEvo.inert=true; dockedEvo.hidden=true;
      } else if(previousLocal){
        if(!terminalFrame.dataset.ready)viadeyl.release();
        else terminalFrame.dataset.owner=ownerKey(terminalUser);
      } else terminalFrame.remove();
      terminalFrame=null; terminalUser=null;
    }
    if(requestedFullscreen && document.fullscreenElement){
      try {await document.exitFullscreen();} catch {}
    }
    if(serial!==journeySerial)return;
    requestedFullscreen=false;enteredFullscreen=false;
    concealPanel();
    if(!back)scene('setSuspended',false);
    syncDock();scene('setBoot',false);
    if(back)projector.redraw();
    else{
      window.roomSound?.setAmbient?.(true);
      // A film or a cold terminal needs a room paint behind the curtain.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(serial!==journeySerial)return;
      const duration=dockedEvo&&!scene('getBay')&&previousEvo?1370:1340;
      await Promise.all([scene('setShot',null,state.effects?duration:0),fadeTo(0,state.effects?Math.round(duration*.53):80)]);
    }
    if(serial!==journeySerial)return;
    journey=null;projector.setAway(false);document.body.classList.remove('camera-travel');syncDock();
    finishDismissal();
  }
  function sendTerminalProfile() {
    if (!terminalFrame) return;
    const u = terminalUser?.role === 'player' ? terminalUser : null;
    const name = u?.displayName || u?.login || 'гость';
    terminalFrame.contentWindow.postMessage({
      type:'ppk:terminal:profile',
      profile:{name, guest:!u, training:state.training, sound:state.sound, effects:state.effects&&(!terminalFrame.dataset.evo||!state.lowPower), lowPower:state.lowPower, volume:terminalFrame.dataset.evo?outputLevel():state.volume}
    }, terminalOrigin === 'null' ? '*' : terminalOrigin);
  }
  function leaveTerminal() {
    if (!terminalFrame || journey==='returning') return;
    if (window.history.state?.roomTerminal) window.history.back();
    returnToRoom();
  }
  async function terminalMessage(event) {
    if(dockedEvo&&event.source===dockedEvo.contentWindow&&event.origin===location.origin){
      const type=event.data?.type;
      if(type==='ppk:terminal:hello'){
        if(visibleDock)sendDockProfile();else toDock({type:'ppk:evo:sleep'});
      }
      if(type==='ppk:evo:display'){
        if(!projector.receive(dockedEvo,event.data))return;
        dockedEvo.dataset.ready='1';ui.jobs=Number(event.data.jobs)||0;
        PPKEvoDisplay.show(event.data.page);scene('refreshEvo');
      }
      return;
    }
    if (!terminalFrame || event.source!==terminalFrame.contentWindow || event.origin!==terminalOrigin) return;
    const type=event.data?.type;
    if (type==='ppk:evo:display' && terminalFrame.dataset.evo) {
      if(!projector.receive(terminalFrame,event.data))return;
      ui.jobs=Number(event.data.jobs)||0;PPKEvoDisplay.show(event.data.page);
      if(!terminalFrame.dataset.ready)terminalFrame.dispatchEvent(new Event('evo-ready'));
    } else if (type==='ppk:terminal:hello') {
      const frame=terminalFrame;
      // Bind the in-frame exit immediately. The local reader only needs
      // the public name from the room and works without an account server.
      if(frame===viadeyl?.frame){
        sendTerminalProfile();
        return;
      }
      await terminalWait;
      if (frame===terminalFrame) sendTerminalProfile();
    } else if (type==='ppk:terminal:leave') {
      leaveTerminal();
    } else if (type==='ppk:terminal:record' && archiveId(event.data.id) && typeof event.data.title==='string') {
      history('article', event.data.id, event.data.title);
    }
  }
  async function openTerminal(id, restoring=false, evo=false, scan=false) {
    if(journey||drive.active)return;
    const serial=beginJourney(evo ? 'enter-evo' : 'boot');
    const local=!evo&&viadeyl;
    terminalUser=local?window.PPKCollection.stationUser?.()||null:null;
    if(!local){
      const check=new AbortController(), timer=setTimeout(()=>check.abort(),3500);
      terminalWait=window.PPKCollection.checkSession(check.signal)
        .then(s=>{if(serial===journeySerial)terminalUser=s.user;})
        .catch(()=>{}).finally(()=>clearTimeout(timer));
    }
    const target=evo?sourceURL():new URL(window.PPK_TERMINAL_URL||'terminal/index.html?v=55',location.href);
    if(archiveId(id))target.hash=id;
    const resumedLocal=local&&!!viadeyl.frame;
    if(local){
      terminalOrigin=target.origin;
      terminalFrame=viadeyl.connect(target,state.effects);
      const duration=terminalFlightTime();
      viadeyl.travel(true,duration);
      window.roomSound?.setAmbient?.(false,.41);
      await scene('setShot','terminal',duration);
      if(serial!==journeySerial)return;
      viadeyl.settle(true);
    }else if (!evo) {
      scene('setBoot',true);
      await wait(state.effects?1450:540);
    }
    if(serial!==journeySerial)return;
    const duration=evoFlightTime();
    // Keep the session check in parallel with the flight. Never expand a
    // personal page until the owner of the saved screen is confirmed.
    const network=evo&&projector.atNetwork(dockedEvo);
    if(evo&&!network&&dockedEvo?.dataset.owner!=='guest')await terminalWait;
    if(serial!==journeySerial)return;
    const confirmed=()=>dockedEvo?.dataset.owner===ownerKey(terminalUser);
    const throughGlass=evo&&dockedEvo?.dataset.ready&&(network||confirmed())&&
      projector.travel(dockedEvo,true,duration,state.training,confirmed);
    if(throughGlass){
      window.roomSound?.setAmbient?.(false,.41);
      await Promise.all([scene('setShot','evoScreen',duration),terminalWait]);
      if(serial!==journeySerial)return;
      if(!confirmed())await fadeTo(1,150);
      if(serial!==journeySerial)return;
      projector.settle(true);
    }else if(!local&&!await pushIntoDarkness(evo?'evoScreen':'terminal',serial))return;
    checkpoint(true);
    scene('setSuspended',true);
    window.roomSound?.setAmbient?.(false);
    if (evo && dockedEvo) {
      if(!throughGlass)await terminalWait;
      if(serial!==journeySerial)return;
      if(dockedEvo && dockedEvo.dataset.owner!==ownerKey(terminalUser)) releaseEvo();
    }
    const resume=!!local||(evo&&!!dockedEvo);
    const frame=local?viadeyl.frame:resume?dockedEvo:document.createElement('iframe');
    if(evo&&resume){projector.attach(null);dockedEvo=null;visibleDock=false;frame.removeAttribute('tabindex');}
    if(evo)frame.dataset.evo='1';
    frame.hidden=false;frame.inert=!!local;
    frame.id='room-terminal-screen';
    frame.title=evo?'EVO-5 · Сеть конвоиров':'Терминал «Виадеил»';
    if(!resume){frame.allow='autoplay'; frame.src=target.href;}
    terminalFrame=frame; terminalOrigin=target.origin; journey='terminal';if(local)syncDock();
    if(!restoring) {
      try {window.history.pushState({...window.history.state,roomTerminal:{evo,id:archiveId(id) ? id : ''}},'');}
      catch {} // File previews may block history updates; the in-screen exit still works.
    }
    function ready() {
      frame.removeEventListener('evo-ready',ready);
      frame.removeEventListener('load',ready);
      if(frame!==terminalFrame || serial!==journeySerial)return;
      clearTimeout(terminalLoadTimer);
      fadeTo(0,state.effects?290:0);
      frame.dataset.ready='1';
      if(local)viadeyl.ready(resumedLocal&&archiveId(id)?id:null);
      frame.focus({preventScroll:true});
      if(evo)frame.contentWindow.focus();
      if(evo&&scan){
        if(!resume)sendTerminalProfile();
        frame.contentWindow.postMessage({type:'ppk:evo:scan'},terminalOrigin==='null'?'*':terminalOrigin);
      }
    }
    if(local){
      if(resumedLocal)sendTerminalProfile();
      if(frame.dataset.ready){ready();return;}
    }else if(resume){sendTerminalProfile();if(frame.dataset.ready){ready();return;}}
    // A cold font download may complete after the interactive graph is ready.
    if(evo)frame.addEventListener('evo-ready',ready,{once:true});
    frame.addEventListener('load',ready,{once:true});
    terminalLoadTimer=setTimeout(()=>{
      if(frame!==terminalFrame || serial!==journeySerial)return;
      leaveTerminal();
      notice('Не удалось открыть терминал.',true);
    },evo?28000:15000);
    if(!resume)document.body.append(frame);
  }
  async function openEvoScreen(scan=false){
    if(!canInteract('evoScreen') || journey || projector.towardShelf)return;
    if(projector.failed)releaseEvo();
    if(!dockedEvo){syncDock(true);scene('refreshEvo');}
    if(dockedEvo&&!dockedEvo.dataset.ready){
      if(dockedEvo)projector.queueOpen(scan?()=>openEvoScreen(true):null);
      return;
    }
    sound('evoLink');
    return openTerminal('',false,true,scan);
  }
  function changeDeckVolume(value,click=true) {
    if(journey||panel||window.PPKRadio.busy())return;
    const gain=window.PPKRadio.turn(value,click);
    if(hovered==='deck-volume')hover(hovered);
    else if(click)notice('Громкость · «Волна» · '+gain+'%');
  }
  function changeVolume(delta) {
    volume=Math.round(Math.max(0,Math.min(1,volume+delta))*100)/100;
    state.volume=volume;video.volume=volume;persist();scene('setVolume',volume);sound('knob');
    notice('Громкость · '+Math.round(volume*100)+'%');
  }
  async function openMovie() {
    if(journey)return;
    if(loading && !panel){notice('Загрузка кассеты');return;}
    if(!activeVideo) {notice('Вставьте видеокассету в приёмник');return;}
    const serial=beginJourney('enter-tv');
    if(!await pushIntoDarkness('tv',serial))return;
    // Change viewport size only once the camera is behind the opaque curtain.
    await requestFilmFullscreen(serial);
    if(serial!==journeySerial)return;
    video.controls=false;
    showPanel('video-panel');
    window.roomSound?.setAmbient?.(false);
    journey='watching';syncDock();
    await fadeTo(0,state.effects?400:80);
    if(serial===journeySerial)document.body.classList.remove('camera-travel');
  }
  let motorCue=0;
  function transportCues(ms,out){
    if(out || ms>window.PPK_ROOM_MOTION.vhsInMs)sound('eject');
    if(!out)motorCue=setTimeout(()=>sound('insert'),Math.max(0,ms-1550));
  }
  function tapVHS(id){
    scene('setVhsKey',id,true);
    scene('setVhsKey',id,false);
  }
  function resetVideo() {
    finishWind(false);
    if (Object.hasOwn(windDirections,held)) cancel();
    checkpoint(true);
    ++movieJob; clearTimeout(movieTimer);clearTimeout(motorCue);
    hideResumeFilm();
    video.pause(); scene('setVideo',null);
    activeVideo=null; loading=false; initialPosition=0;
    delete video.dataset.tape;
    video.removeAttribute('src'); video.load();
  }
  function eject(physical=false) {
    if (!activeVideo) return;
    gesture(); if(!physical)tapVHS('vhsEject');
    resetVideo(); state.tape=null; persist();
    transportCues(scene('insert',null,true)||0,true);
    if (panel==='video-panel') closePanel();
    notice('Кассета извлечена');
  }
  const resumeFilm=document.createElement('button');
  resumeFilm.type='button';
  resumeFilm.className='film-resume-button';
  resumeFilm.textContent='▶ Воспроизвести';
  resumeFilm.hidden=true;
  resumeFilm.addEventListener('click',()=>{gesture();playMovie();});
  $('movie-mount').append(resumeFilm);
  function hideResumeFilm(){resumeFilm.hidden=true;}
  video.addEventListener('playing',hideResumeFilm);
  async function playMovie() {
    if (!activeVideo || loading) return;
    window.PPKRadio.pause();
    scene('setVideo',video);
    const token=movieJob;
    video.muted=!state.sound;
    try { await video.play(); }
    catch (error) {
      if (token!==movieJob || error.name==='AbortError') return;
      if (error.name==='NotAllowedError') {
        // Keep the tape at its starting frame until a real play gesture is accepted.
        resumeFilm.hidden=false;
        notice('Нажмите на видеомагнитофон или кнопку ▶ на экране телевизора');
        return;
      }
      notice('Не удалось прочитать видеокассету',true);
    }
  }
  function updateScan(force=false) {
    // Work from elapsed time. A slow keyframe decode can skip intermediate
    // previews without queuing stale seeks or changing the speed of the reels.
    const elapsedSeconds=(performance.now()-winding.started)/1000;
    const target=winding.origin + winding.direction*elapsedSeconds*16;
    const position=Math.max(0,Math.min(video.duration,target));
    if (video.seeking && !force) return;
    if (Math.abs(video.currentTime-position)>.015) video.currentTime=position;
    if (position===0 || position===video.duration) {
      clearInterval(winding.timer);
      scene('setTracking',0);
      window.roomSound?.setReel?.(0);
    }
  }
  function finishWind(resume=true) {
    if (!winding) return;
    clearTimeout(winding.timer);
    if (winding.scan && Number.isFinite(video.duration)) updateScan(true);
    const playAgain=resume && winding.playing && video.currentTime<video.duration;
    winding=null;
    scene('setWindKey',0);
    scene('setTracking',0);
    window.roomSound?.setReel?.(0);
    checkpoint(true);
    if (playAgain) playMovie();
  }
  function startWind(id,scan) {
    finishWind();
    if (!activeVideo || loading || video.readyState<1 || !Number.isFinite(video.duration) || video.duration<=0) {
      sound('vcr');
      if (!activeVideo) notice('Приёмник пуст');
      scene('setWindKey',0);
      return;
    }
    const direction=windDirections[id];
    winding={direction,scan,origin:video.currentTime,started:performance.now(),playing:!video.paused&&!video.ended,timer:0};
    video.pause();
    scene('setWindKey',direction);
    scene('setTracking',state.effects?direction:0);
    window.roomSound?.setReel?.(direction);
    if (scan) {
      winding.timer=setInterval(()=>updateScan(),120);
    } else {
      video.currentTime=Math.max(0,Math.min(video.duration,winding.origin+direction*10));
      winding.timer=setTimeout(()=>finishWind(),300);
    }
  }
  const sources=new Map();
  function tapeSource(id) {
    if (window.PPK_MEDIA?.[id]) return window.PPK_MEDIA[id];
    const file='media/'+id+'.mp4';
    if (!/^https?:$/.test(location.protocol)) return file;
    const path=file+'?cut='+window.PPK_TAPE_TITLES.cut;
    if (sources.has(id)) return sources.get(id);
    // Some static hosts stream the whole file and ignore byte ranges. Give the
    // media element a seekable copy in that case so saved positions still work.
    const source=fetch(path,{headers:{Range:'bytes=0-0'}}).then(async response=>{
      if (response.status===206) {await response.body?.cancel();return path;}
      if (!response.ok) throw Error('media');
      return URL.createObjectURL(await response.blob());
    }).then(url=>{sources.set(id,url);return url;},()=>{
      sources.delete(id);return path;
    });
    sources.set(id,source);return source;
  }
  function loadTape(id,{resume=false,position}={}) {
    if (!Object.hasOwn(tapes,id)) return;
    resetVideo();
    const token=movieJob;
    activeVideo=id; state.tape=id; loading=true;
    video.dataset.tape=id;window.PPK_CRT.prepareTitles(id);
    let entry=movieEntry();
    if (!resume || !entry) entry=history('tape',id);
    initialPosition=Math.max(0,Number(position??(entry.ended?0:entry.position))||0);
    const wait=scene('insert',id,!resume)||0;
    if (!resume) transportCues(wait,false);
    video.muted=!state.sound;
    let sourceReady=false, transportReady=resume;
    const start=()=>{
      if (token!==movieJob || !sourceReady || !transportReady) return;
      loading=false;
      if (!resume) playMovie();
    };
    const attach=(url)=>{
      if (token!==movieJob) return;
      video.src=url;
      video.load();
      if (!resume && seenGesture) {
        // Prime the element while keeping the tape transport stopped.
        video.play().catch(()=>{}); video.pause();
      }
      sourceReady=true;
      start();
    };
    const source=tapeSource(id);
    if (typeof source==='string') attach(source); else source.then(attach);
    if (!resume) movieTimer=setTimeout(()=>{transportReady=true;start();},wait);
    persist();
  }
  video.addEventListener('loadedmetadata',()=>{
    if (initialPosition>0 && Number.isFinite(video.duration)) {
      // A bookmark in credits removed from a newer cut has already passed its end.
      video.currentTime=initialPosition<video.duration?initialPosition:0;
    }
    initialPosition=0;
  });
  video.addEventListener('volumechange',()=>{if(!state.sound && !video.muted) video.muted=true;});
  video.addEventListener('timeupdate',()=>checkpoint());
  video.addEventListener('pause',()=>checkpoint(true));
  video.addEventListener('ended',()=>checkpoint(true));
  video.addEventListener('error',()=>{
    if (!activeVideo || !video.error) return;
    finishWind(false);
    if(sceneReady)notice('Не удалось прочитать видеокассету',true);
  });
  let evoBusyUntil=0, screenReadyAt=0, screenReadyTimer=0;
  function canInteract(id) {
    if(drive.active)return drive.choosing&&!!id?.startsWith('disk-');
    if(id?.startsWith('disk-'))return !!drive.label(id.slice(5)) && drive.state().volumes[Number(id.slice(5))]?.id!==viadeyl.disk;
    if(/^audio[123]$/.test(id))return !window.PPKRadio.busy()&&window.PPKRadio.current()!==id;
    if(id==='radio'||deckKey(id))return !window.PPKRadio.busy();
    if(isCabinetPart(id))return !!window.PPKCabinet?.isOpen() && !!window.PPKCabinet.label(id);
    if(id==='evoScreen')return !!(ui.power&&ui.hinge&&state.evoAccepted&&!projector.towardShelf&&performance.now()>=screenReadyAt);
    if(!ui.power&&(frontKeys.includes(id)||Object.hasOwn(panelKeys,id)||id==='evoVolume'))return id==='evoPower';
    return true;
  }
  const keysDown = new Map();
  function depressKey(id) {
    const prev=keysDown.get(id);
    if(prev) clearTimeout(prev.timer);
    keysDown.set(id,{since:performance.now(),timer:0});
    scene('setKey',id,1);
    sound('evoKey');
  }
  function liftKey(id) {
    const stroke=keysDown.get(id);
    if(!stroke)return;
    clearTimeout(stroke.timer);
    stroke.timer=setTimeout(()=>{
      keysDown.delete(id);
      scene('setKey',id,0);
    },Math.max(0,110-(performance.now()-stroke.since)));
  }
  let antennaSave=0;
  const tiltStep={antennaLeft:1,antennaRight:-1};
  function changeAntenna(id,value) {
    if(!antennas.includes(id) || !Number.isFinite(value) || panel || journey) return;
    const angle=Math.max(-1,Math.min(1,value));
    if(angle===state[id]) return;
    state[id]=angle;
    scene('setAntenna',id,angle);
    updateBayControls();
    clearTimeout(antennaSave);
    antennaSave=setTimeout(persist,160);
  }
  function operateCup() {
    if (performance.now()<evoBusyUntil) return;
    state.evoAccepted=!state.evoAccepted;
    ui.hinge=ui.auto&&state.evoAccepted;ui.manual=false;ui.tab=0;
    clearTimeout(dockTimer);dockTimer=setTimeout(syncDock,state.evoAccepted&&state.effects?window.PPK_EVO_TRAVEL_MS*.58:0);
    persist();
    const immediate=!state.effects;
    // A double tap must not undo a completed instant insertion. For animated
    // travel, the physical mechanism unlocks once the cup reaches its endpoint.
    evoBusyUntil=performance.now()+(immediate?420:window.PPK_EVO_TRAVEL_MS);
    clearTimeout(screenReadyTimer);
    screenReadyAt=state.evoAccepted && !immediate ? evoBusyUntil : 0;
    if(screenReadyAt)screenReadyTimer=setTimeout(updateBayControls,Math.ceil(screenReadyAt-performance.now())+1);
    scene('setEvo',state.evoAccepted,immediate);
    updateBayControls();
    sound(state.evoAccepted?(immediate?'evoAccept':'evoInsert'):(immediate?'evoKey':'evoEject'));
  }
  function activate(id,physical=false) {
    if(drive.active){
      if(canInteract(id))drive.choose(id.slice(5));
      return;
    }
    if (journey || panel || !canInteract(id) || !labelFor(id)) return;
    finishWind();
    gesture();
    const menu=$('object-menu'); if (menu) menu.open=false;
    hover(null);
    if(isCabinetPart(id)){
      window.PPKCabinet.activate(id);return;
    }
    if (id!=='evoScreen' && !(id==='evoScanner'&&canInteract('evoScreen')) && bayParts.includes(id) && !scene('getBay')) {
      scene('setBay',true);
    }
    if (Object.hasOwn(tapes,id)) {
      if (activeVideo===id) {sound('tv');openMovie();} else loadTape(id);
    } else if (id==='dataCup') {
      operateCup();
    } else if (id==='evoScreen') {
      openEvoScreen();
    } else if (antennas.includes(id)) {
      if (Math.abs(state[id])>=.99) tiltStep[id]=-Math.sign(state[id]);
      changeAntenna(id,state[id]+tiltStep[id]*.5);
    } else if (frontKeys.includes(id)) {
      depressKey(id);liftKey(id);useStation(id);
    } else if (Object.hasOwn(panelKeys,id)||id==='evoVolume'){
      useStation(id);
    } else if (Object.hasOwn(lampDefaults,id)) {
      state[id]=!state[id];
      applyLighting(!state.effects);
      if(id==='lampEvo')updateBayControls();
      sound(id==='ceilingSwitch'?(state.ceilingSwitch?'lightOn':'lightOff'):id==='lampRight'?'wickRight':id==='lampEvo'?'wick':'wickLeft');
      persist();
    } else if (id==='curtains') {
      state.curtains=!state.curtains;
      applyCurtains(!state.effects);
      sound('curtains');
      persist();
    } else if (Object.hasOwn(windDirections,id)) startWind(id,false);
    else if (id==='volume') {changeVolume(volume>=1?-1:.2);}
    else if (/^audio[123]$/.test(id)) {
      window.PPKRadio.load(id).then(done=>{
        if(done&&!panel&&!journey&&window.PPKRadio.current()===id&&!window.PPKRadio.blank())notice('Лента вставлена. Нажмите ▶ на магнитофоне.');
      });
    }
    else if (id==='radio') {showPanel('radio-panel');}
    else if (deckKey(id)) {
      if(id==='deck-volume')changeDeckVolume(window.PPKRadio.volume()>=100?0:window.PPKRadio.volume()+10,true);
      else if(id!=='deck-door'&&emptyDeck())notice(emptyDeck());
      else window.PPKRadio.deskAction(id.slice(5),()=>video.pause());
    }
    else if (id==='tv') {sound('tv');openMovie();}
    else if (id==='vhsEject') {
      if(activeVideo)eject(physical);
      else {if(!physical)tapVHS(id);sound('vcr');notice('Приёмник пуст');}
    } else if (id==='vcr'||id==='vhsPlay') {
      if(!physical||id==='vcr')tapVHS('vhsPlay');
      if (!activeVideo) {sound('vcr');notice('Приёмник пуст');}
      else if (!loading && video.paused) {sound('vhs-play');playMovie();}
      else if (!loading) {sound('vhs-pause');video.pause();}
    } else if (id==='tablet') {sound('tablet');openTablet();}
    else if (id==='terminal') {sound('terminal');openTerminal();}
    else if (id?.startsWith('disk-'))drive.choose(id.slice(5));
    else if (id==='floppy')drive.cycle();
    else if (id==='disks')drive.open(state.effects);
  }
  function waitForSavedPicture(){
    // A metadata event updates currentTime before the browser has decoded the
    // destination. Wait for the seek to finish even when autoplay is blocked.
    return new Promise(resolve=>{
      const events=['loadeddata','canplay','seeked','error'];
      const skip=$('loading-skip-media');
      const continueWithoutVideo=()=>finish('skip');
      const finish=value=>{
        clearTimeout(timer);
        skip.hidden=true;skip.removeEventListener('click',continueWithoutVideo);
        for(const name of events)video.removeEventListener(name,check);
        resolve(value);
      };
      const check=()=>{
        if(video.error)finish('error');
        else if(!initialPosition && !video.seeking && video.readyState>=2)finish('ready');
      };
      // An unusually slow source may still be healthy. Keep waiting for the
      // saved frame unless the player chooses to enter before it arrives.
      const timer=setTimeout(()=>{
        $('loading-label').textContent='Загрузка видеокассеты';
        skip.hidden=false;
      },15000);
      skip.addEventListener('click',continueWithoutVideo);
      for(const name of events)video.addEventListener(name,check);
      check();
    });
  }
  async function ready() {
    if (starting) return;
    starting=true;
    try{
      const returned=location.hash.match(/^#archive=([a-z-]+)$/)?.[1];
      if(returned) {
        if(byArticle(returned)) history('article',returned);
        window.history.replaceState(null,'',location.href.split('#')[0]);
      }
      $('movie-mount').append(video);
      drawSettings();scene('setVolume',volume);
      restoreEnvironment();
      if(location.hash==='#evo' || window.history.state?.evoReturn) {
        scene('setBay',true,true);
        clearEvoReturn();
      }
      let missingPicture=false;
      if(state.tape){
        loadTape(state.tape,{resume:true});
        const picture=await waitForSavedPicture();
        if(picture==='ready')scene('setVideo',video);
        else missingPicture=picture==='error';
      }
      await scene('present');
      $('room-backdrop').hidden=true;
      // The restored frame is already on the canvas. Park its render loop
      // while the player explores the cover and chooses an account.
      scene('setSuspended',true);
      await window.PPKIntro.waitForPlayer();
      window.roomSound?.enterRoom(state);
      await window.PPKEntry.enter();
      scene('setSuspended',false);
      await window.PPKIntro.revealRoom();
      $('scene-container').inert=false;
      $('scene-container').setAttribute('aria-busy','false');
      sceneReady=true;syncDock();
      if(missingPicture)notice('Не удалось прочитать видеокассету',true);
      if (!state.hideWelcome) welcomeTimer=setTimeout(()=>{
        welcomeDue=true;
        if (!panel && !journey && !drive.active && !window.PPKCabinet?.isOpen() && !window.PPKCollection?.isOpen()) openWelcome();
      },2400);
    }catch{window.roomLoadFailed();}
  }
  function clearEvoReturn(){
    const prior={...window.history.state};
    delete prior.evoReturn;
    const url=location.hash==='#evo'?location.href.split('#')[0]:location.href;
    if(window.history.state?.evoReturn || location.hash==='#evo') window.history.replaceState(prior,'',url);
  }
  const bayControls=document.createElement('div');
  bayControls.className='bay-keyboard-controls';
  bayControls.setAttribute('role','group');
  bayControls.setAttribute('aria-label','Станция EVO-5 и магнитофон «Волна»');
  bayControls.hidden=true;
  function updateBayControls(){
    for(const button of bayControls.children){
      const [name,,action]=labels[button.dataset.object];
      const id=button.dataset.object;
      if(id==='radio'){
        button.setAttribute('aria-label',name+'. Кассеты и управление');
        continue;
      }
      button.disabled=!canInteract(id);
      button.setAttribute('aria-label',antennas.includes(id)||frontKeys.includes(id)?name:name+'. '+(typeof action==='function'?action():action));
      if(id==='evoVolume')button.setAttribute('aria-valuenow',String(Math.round(ui.volume*100)));
      if(antennas.includes(id)) button.setAttribute('aria-valuenow',String(Math.round(state[id]*100)));
    }
  }
  function bind() {
    // The document can also be reloaded while the child terminal is open.
    if (window.history.state?.roomTerminal) {
      const prior={...window.history.state}; delete prior.roomTerminal;
      try {window.history.replaceState(prior,'');} catch {}
    }
    window.addEventListener('message',terminalMessage);
    window.addEventListener('ppk:collection-changed',event=>{
      dockUser=event.detail.user;
      if(dockedEvo && dockedEvo.dataset.owner!==ownerKey(dockUser)){releaseEvo();syncDock();}
      if(viadeyl?.frame&&!viadeyl.active&&viadeyl.frame.dataset.owner!==ownerKey(dockUser))viadeyl.release();
      if(!terminalFrame)return;
      terminalUser=event.detail.user;
      sendTerminalProfile();
    });
    window.addEventListener('popstate',event=>{
      if(terminalFrame && !event.state?.roomTerminal && journey!=='returning') returnToRoom();
      else if(!journey && event.state?.roomTerminal) openTerminal(event.state.roomTerminal.id,true,!!event.state.roomTerminal.evo);
    });
    // The deck is shared with the central view, so it must not be added
    // to bayParts (which also triggers automatic travel to the station).
    for(const id of [...bayParts,'radio']){
      const button=document.createElement('button');
      button.type='button';button.dataset.object=id;
      if(antennas.includes(id)) {
        button.setAttribute('role','slider');button.setAttribute('aria-valuemin','-100');button.setAttribute('aria-valuemax','100');
        button.addEventListener('keydown',event=>{
          const value={ArrowLeft:state[id]-.25,ArrowRight:state[id]+.25,Home:-1,End:1}[event.key];
          if(value===undefined || window.roomGame.blocked())return;
          event.preventDefault();event.stopPropagation();changeAntenna(id,value);
        });
      }
      if(id==='evoVolume'){
        button.setAttribute('role','slider');button.setAttribute('aria-valuemin','0');button.setAttribute('aria-valuemax','100');
        button.addEventListener('keydown',e=>{
          const v={ArrowLeft:ui.volume-.05,ArrowRight:ui.volume+.05,Home:0,End:1}[e.key];
          if(v===undefined||window.roomGame.blocked())return;
          e.preventDefault();e.stopPropagation();changeMonitor(v);
        });
      }
      if(frontKeys.includes(id)) {
        button.addEventListener('keydown',event=>{
          if(event.key!==' ' && event.key!=='Enter')return;
          event.preventDefault();
          if(!event.repeat) press(id,pointerX,pointerY,'keyboard');
        });
        button.addEventListener('keyup',event=>{
          if(event.key!==' ' && event.key!=='Enter')return;
          event.preventDefault();release(id);
        });
        button.addEventListener('blur',()=>{if(held===id)cancel();});
      }
      bayControls.append(button);
    }
    $('scene-container').append(bayControls);updateBayControls();
    const showBayControls=left=>{
      if(!left && bayControls.contains(document.activeElement))$('room-canvas')?.focus({preventScroll:true});
      // The room may restore an inserted drive after the buttons were bound.
      if(left)updateBayControls();
      bayControls.hidden=!left;
    };
    window.addEventListener('ppkbaychange',()=>queueMicrotask(syncDock));
    document.addEventListener('visibilitychange',syncDock);
    showBayControls(!!scene('getBay'));queueMicrotask(syncDock);
    window.addEventListener('ppkbaychange',event=>showBayControls(event.detail));
    document.addEventListener('pointerdown',event=>{
      touchInput=event.pointerType==='touch';
      if (!touchInput || event.target.tagName!=='CANVAS') hover(null);
    },true);
    window.addEventListener('ppkprojectionchange',()=>queueMicrotask(syncDock));
    window.addEventListener('ppkcabinetchange',e=>{
      syncDock();
      if(!e.detail && welcomeDue && !panel && !journey)openWelcome();
    });
    document.addEventListener('close',()=>{
      if(welcomeDue && !panel && !journey && !window.PPKCabinet?.isOpen() && !window.PPKCollection?.isOpen()) openWelcome();
    },true);
    if(matchMedia('(pointer:coarse)').matches){
      const tip=$('welcome').querySelector('.welcome-scroll > p:last-of-type');
      if(tip)tip.textContent='Коснитесь предмета, чтобы воспользоваться им. Задержите палец для подсказки. Ведите пальцем вбок, чтобы осмотреть комнату.';
    }
    $('welcome-accept').addEventListener('click',accept);
    $('welcome').addEventListener('change',event=>{
      if (event.target.matches('input[type="checkbox"]')) sound('toggle');
    });
    $('set-fullscreen').addEventListener('change',toggleFullscreen);
    document.addEventListener('fullscreenchange',()=>syncFullscreen());
    document.addEventListener('webkitfullscreenchange',()=>syncFullscreen());
    window.addEventListener('pageshow',()=>syncFullscreen());
    $('show-welcome').addEventListener('click',()=>{gesture(); sound('open'); openWelcome(true);});
    for (const [id,setting] of [['set-training','training'],['set-sound','sound'],['set-effects','effects']]) {
      $(id).addEventListener('change',()=>{gesture();state[setting]=$(id).checked;saveSettings();sound('toggle');});
    }
    $('set-low-power').addEventListener('change',()=>{
      gesture();
      state.lowPower=$('set-low-power').checked;
      document.body.classList.toggle('low-power',state.lowPower);
      saveSettings();
      scene('setLowPower',state.lowPower);
      if(visibleDock)sendDockProfile();
      sound('toggle');
    });
    $('sound-toggle')?.addEventListener('click',()=>{if(panel)return;gesture();state.sound=!state.sound;saveSettings();sound('toggle');});
    $('hud-tablet')?.addEventListener('click',()=>activate('tablet'));
    $('tab-settings').addEventListener('click',()=>{gesture();sound('key');tab('settings');});
    $('tab-history').addEventListener('click',()=>{gesture();sound('history');tab('history');});

    $('step-back').addEventListener('click',closePanel);
    document.addEventListener('fullscreenchange',()=>{
      if(requestedFullscreen && document.fullscreenElement===document.documentElement)enteredFullscreen=true;
      else if(enteredFullscreen && !document.fullscreenElement){
        enteredFullscreen=false;
        if(journey==='enter-tv' || journey==='watching')returnToRoom();
      }
    });
    let touchStart=0;
    $('video-panel').addEventListener('pointerdown',e=>{touchStart=e.clientY;});
    $('video-panel').addEventListener('pointerup',e=>{if(e.pointerType==='touch' && (e.target===$('movie-mount') || e.clientY-touchStart>35))closePanel();});
    for (const btn of document.querySelectorAll('[data-close]')) btn.addEventListener('click',()=>{gesture();sound('close');closePanel();});
    for (const btn of document.querySelectorAll('[data-object]')) {
      const preview=()=>{
        const rect=btn.getBoundingClientRect();
        hover(btn.dataset.object,rect.right,rect.top,'keyboard');
      };
      btn.addEventListener('focus',preview);
      btn.addEventListener('blur',()=>hover(null));
      btn.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')preview();});
      btn.addEventListener('pointerleave',()=>hover(null));
      btn.addEventListener('click',event=>{
        activate(btn.dataset.object);
        if(event.detail===0 && bayControls.contains(btn) && document.activeElement===btn)preview();
      });
    }
    $('object-menu')?.addEventListener('toggle',event=>{
      if (!event.currentTarget.open) hover(null);
    });
    document.addEventListener('keydown',(event)=>{
      if(!sceneReady||drive.active)return;
      if (journey && journey!=='terminal' && (event.key==='Escape' || event.key==='ArrowDown')){
        event.preventDefault();returnToRoom();return;
      }
      if(journey==='terminal' && terminalFrame && event.key==='ArrowDown'&&!event.repeat&&
        !(event.altKey||event.metaKey||event.shiftKey||event.ctrlKey)&&!event.isComposing){
        event.preventDefault();leaveTerminal();return;
      }
      if(journey && journey!=='watching')return;
      if (!panel) {
        if (event.key==='Delete' && (hovered==='vcr' || document.activeElement?.dataset.object==='vcr')) eject();
        return;
      }
      if (event.key==='Escape') {
        event.preventDefault();
        if (panel==='welcome') {
          if (welcomeReturn) {welcomeReturn=false;openTablet('settings');}
        } else {sound('close');closePanel();}
      } else if (event.key==='Tab') {
        const focusable=[...$(panel).querySelectorAll('button:not(:disabled), input:not(:disabled), video[controls], [tabindex="0"]')].filter(el=>el.getClientRects().length);
        const first=focusable[0], last=focusable.at(-1);
        if (event.shiftKey && (document.activeElement===first || document.activeElement===$('welcome-title'))) {event.preventDefault();last?.focus();}
        else if (!event.shiftKey && document.activeElement===last) {event.preventDefault();first?.focus();}
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();checkpoint(true);}});
    window.addEventListener('blur',cancel);
    window.addEventListener('pagehide',()=>{++journeySerial;cancel();checkpoint(true);clearTimeout(antennaSave);persist();});
    window.addEventListener('pageshow',event=>{
      if(!event.persisted || !journey)return;
      ++journeySerial;journey=null;projector.setAway(false);clearEvoReturn();
      projector.settle(false);syncDock();
      if (terminalFrame) {
        if(viadeyl?.active)viadeyl.release();
        clearTimeout(terminalLoadTimer); terminalFrame.remove(); terminalFrame=null; terminalUser=null;
      }
      requestedFullscreen=enteredFullscreen=false;
      concealPanel();
      fadeTo(0,0);
      scene('setSuspended',false);scene('setBoot',false);scene('setShot',null,0);
      window.roomSound?.setAmbient?.(true);
      document.body.classList.remove('camera-travel');
      finishDismissal();
    });
  }
  function followDisk(recordId){
    if(!state.training||journey!=='terminal'||terminalFrame!==viadeyl.frame||!viadeyl.active)return false;
    unlock();
    return drive.follow(recordId);
  }
  window.roomGame={followDisk,trainingEnabled:()=>state.training,lowPower:()=>state.lowPower,effectsEnabled:()=>state.effects,canInteract,changeMonitor,hover,press,release,cancel,activate,eject,ready,changeVolume,changeDeckVolume,radioNotice:notice,changeAntenna,getAntenna:id=>antennas.includes(id)?state[id]:0,restoreEnvironment,blocked:()=>!sceneReady || window.PPKRadio.busy() || !!(panel || journey || drive.busy || window.PPKCollection?.isOpen())};
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind,{once:true}); else bind();
})();

(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const main=document.querySelector('main'),canvas=$('model'),photo=$('photo');
  const palette={
    orange:[0xea681b,0xdfd4b8],snow:[0xd9d4c3,0xbc321c],olive:[0x53604a,0xb7a982],
    graphite:[0x3e454b,0xe19248],blue:[0x284e6e,0xcac9be]
  };
  const variants={
    expedition:[0xea681b,0xdfd4b8,'Экспедиционный багажник и груз под брезентом'],
    survey:[0xd9d4c3,0xbc321c,'Параболическая антенна и аппаратура связи'],
    service:[0x53604a,0xb7a982,'Складной кран и три бочки в ложементах']
  };
  // Length, width, body height, two factory finishes, display name and running gear.
  const garage={
    crane:[10.19,3.54,4.05,0xe4e6e5,0x737680,'Тягач с краном','8 × 8'],
    scout:[8.23,3.33,3.3,0x82838a,0x686a72,'Бронемашина','8 × 8'],
    apc:[8.23,3.38,3.55,0x95999d,0x757980,'Бронетранспортёр','8 × 8'],
    rally:[4.25,2.14,2.15,0xf2f1e9,0x9c2338,'Внедорожник','4 × 4'],
    mt07:[11.38,4.83,5.86,0xea681b,0xdfd4b8,'МТ-07','Гусеницы']
  };
  const id=location.hash.slice(1),query=new URLSearchParams(location.search);
  let current=Object.hasOwn(garage,id)?id:Object.hasOwn(variants,id)||id==='none'?'mt07':'crane';
  let cargoMode=query.get('cargo')==='demo',targetBox=null;
  let access=['rear','cab','engine'].includes(query.get('open'))?query.get('open'):'';
  if(access)cargoMode=false;
  let chosen=current,cut=cargoMode||!access&&query.get('view')==='cut',displayLabel='';
  let selected=Object.hasOwn(variants,id)||id==='none'?id:'expedition',view=null,studio=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const buttons=key=>[...document.querySelectorAll('[data-'+key+']')];
  function pressed(key,id){
    for(const b of buttons(key))b.setAttribute('aria-pressed',String(b.dataset[key]===id));
  }
  // Receive a restricted view of the current player's sheet from EVO-5.
  // Local and stand-alone copies have no access to the parent session.
  const host=$('workshop'),open=$('enterGarage');
  const compact=matchMedia('(max-width:930px),(max-height:440px)');
  let panel=null,owner=null,dispatch=null,expanded=false,sessionKey,inspecting=false;
  let previewKit=null,lastDemo=selected,sleeping=false;
  function preview(spec,label=''){
    const prev=previewKit?.parts,oldKit=previewKit?.kit;
    const newBay=spec?.hold!==previewKit?.hold||spec?.vehicle!==previewKit?.vehicle;
    if(newBay){access='';targetBox=null;cargoMode=!!spec?.hold;cut=cargoMode;}
    previewKit=spec;
    main.classList.toggle('private-view',!!spec);
    displayLabel=label;
    const type=spec?.model||chosen;
    if(current!==type||spec?.parts.roof!==prev?.roof||spec?.parts.special!==prev?.special||
       type==='mt07'&&(spec?.parts.extra!==prev?.extra||spec?.kit!==oldKit))cut=false;
    if(cargoMode)cut=true;
    current=type;
    select(spec?.kit||lastDemo);
  }
  function layout(){
    const dock=expanded&&!sleeping&&!(compact.matches&&inspecting);
    const cover=dock&&compact.matches;
    host.hidden=!dock;host.inert=!dock;
    main.inert=cover;
    document.body.classList.toggle('docked',dock);
    document.body.classList.toggle('covered',cover);
    open.hidden=dock||!dispatch&&(parent!==window||location.protocol==='file:');
    open.textContent=!dispatch?'В EVO-5':expanded?'К мастерской':'Мой гараж';
    open.setAttribute('aria-expanded',String(dock));
    if(!cover&&!sleeping){if(view)view.resize();else startViewer();}
  }
  function togglePreview(){
    inspecting=!inspecting;layout();
    if(inspecting)open.focus({preventScroll:true});
    else host.querySelector('.ws-preview')?.focus({preventScroll:true});
  }
  let requestedFocus='';
  function inspectCargo(index){
    if(studio&&view)mode(false);
    if(studio)return false;
    view?.stow.stop();
    if(expanded&&compact.matches&&!inspecting)togglePreview();
    targetBox=index;cargoMode=cut=true;select(selected);
    return true;
  }
  function inspectDamage(key){
    if(!key)return !studio||!!view;
    if(studio&&view)mode(false);
    if(studio)return false;
    requestedFocus=key;
    if(expanded&&compact.matches&&!inspecting)togglePreview();
    if(cut||access){access='';cut=false;select(selected);}
    else if(view)view.inspect();
    return true;
  }
  function close(){
    expanded=inspecting=false;layout();preview(null);
    if(!sleeping)open.focus({preventScroll:true});
  }
  function createPanel(){
    const key=sessionKey;
    panel=window.PPKWorkshop.mount({host,preview,close,togglePreview,inspectDamage,inspectCargo,send:async intent=>{
      if(!owner||sleeping||sessionKey!==key)throw Error('Сеанс изменился.');
      const result=await dispatch(intent,owner.accountId,owner.version);
      if(sessionKey!==key||!owner)throw Error('Сеанс изменился.');
      owner=result;return result;
    }});
  }
  function show(){
    expanded=true;inspecting=false;layout();
    if(!panel)createPanel();
    panel.update(owner,true);
    if(compact.matches)host.querySelector('.ws-exit')?.focus({preventScroll:true});
  }
  open.onclick=()=>{
    if(!dispatch&&window===parent&&location.protocol!=='file:'){location.href='../evo-5/?v=h7#garage';return;}
    if(inspecting)togglePreview();else show();
  };
  if(parent===window&&location.protocol!=='file:'){
    open.hidden=false;open.textContent='В EVO-5';
  }
  compact.addEventListener('change',()=>{inspecting=false;layout();});
  const connect=(character,send,training)=>{
    const first=!dispatch,switched=owner?.accountId!==character?.accountId;
    if(switched){
      sessionKey={};
      panel?.update(null);panel=null;host.replaceChildren();
      expanded=inspecting=false;preview(null);
    }
    const resume=sleeping;
    sleeping=false;owner=character;dispatch=send;if(resume){view?.setKit();view?.resize();}
    if(!training)$('tips').hidden=true;
    if((first||switched)&&owner&&(owner.garage?.enabled||owner.garage?.vehicles?.length)){
      show();
    }else{
      layout();
      if(expanded)panel?.update(owner,resume);
    }
  };
  window.PPKMotorpool=Object.freeze({
    connect,dirty:()=>!!panel?.dirty(),
    suspend(){sleeping=true;layout();if(previewKit)preview(null);}
  });

  const F=window.PPKFleet;
  const fitting={},list=Object.keys(garage);
  const demo=()=>fitting[current]??={parts:{},paint:null,damage:[]};
  const slotFor=key=>Object.keys(F.visuals).find(slot=>Object.hasOwn(F.visuals[slot],key));
  function fold(on){
    $('attachments').hidden=!on;
    $('fit').setAttribute('aria-expanded',String(on));
    $('tips').hidden=true;
    view?.resize();
  }
  function menu(on){
    $('fleet').hidden=!on;
    $('picker').setAttribute('aria-expanded',String(on));
  }
  // Shared links describe a public fitting only. No account IDs, prices,
  // position, private history or other sheet fields enter a URL.
  if(current==='mt07'&&['none',...Object.keys(variants)].includes(query.get('kit')))
    selected=lastDemo=query.get('kit');
  for(const part of query.getAll('part')){
    const slot=slotFor(part);
    if(slot&&slot!=='paint'&&!Object.hasOwn(F.kits,part)&&F.fits(current,slot,part)){
      demo().parts[slot]=part;
      if(slot==='roof')selected=lastDemo='none';
    }
  }
  if(Object.hasOwn(palette,query.get('paint')))demo().paint=query.get('paint');
  demo().damage=F.damageList({damage:query.getAll('damage')});
  function fittingPage(damaged){
    $('conditions').hidden=!damaged;
    $('attachments').classList.toggle('inspection',damaged);
    $('equipmentPage').setAttribute('aria-pressed',String(!damaged));
    $('damagePage').setAttribute('aria-pressed',String(damaged));
    $('strip').title=damaged?'Удалить отметки осмотра':'Снять детали и вернуть штатную окраску';
    $('link').hidden=true;
    view?.resize();
  }
  $('equipmentPage').onclick=()=>fittingPage(false);
  $('damagePage').onclick=()=>fittingPage(true);
  fittingPage(demo().damage.length>0);
  for(const button of buttons('damage')){
    const name=button.dataset.damage;
    button.onclick=()=>{
      if(previewKit||studio)return;
      const active=demo().damage,idx=active.indexOf(name);
      if(idx>=0)active.splice(idx,1);
      else active.push(name);
      if(idx<0)cut=false;
      select(selected);
      if(idx<0)inspectDamage(name);
    };
  }
  let shareFeedback=0;
  $('share').onclick=async()=>{
    if(previewKit)return;
    const link=new URL(location.pathname,location.origin==='null'?location.href:location.origin);
    link.hash=current;link.searchParams.set('v','h7');
    if(access)link.searchParams.set('open',access);
    if(cargoMode)link.searchParams.set('cargo','demo');
    if(cut)link.searchParams.set('view','cut');
    if(current==='mt07')link.searchParams.set('kit',selected);
    for(const k of Object.values(demo().parts))link.searchParams.append('part',k);
    for(const k of demo().damage)link.searchParams.append('damage',k);
    if(demo().paint)link.searchParams.set('paint',demo().paint);
    try{
      await navigator.clipboard.writeText(link.href);
      $('share').textContent='Скопировано';
      clearTimeout(shareFeedback);
      shareFeedback=setTimeout(()=>$('share').textContent='Ссылка',1700);
    }catch{
      $('link').hidden=false;$('link').value=link.href;$('link').select();
    }
  };
  $('fit').onclick=()=>fold($('attachments').hidden);
  $('fold').onclick=()=>fold(false);
  $('strip').onclick=()=>{
    if(previewKit||studio)return;
    const conditions=!$('conditions').hidden;
    if(conditions)demo().damage=[];
    else {demo().parts={};demo().paint=null;}
    select(!conditions&&current==='mt07'?lastDemo='none':selected);
    view?.focus('all');
  };
  $('picker').onclick=()=>menu($('fleet').hidden);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.selector'))menu(false);});
  for(const [key,name] of Object.entries({stock:'Заводская окраска',...F.paints})){
    const b=document.createElement('button');
    b.dataset.paint=key;b.setAttribute('aria-label',name);b.title=name;
    if(palette[key])b.style.setProperty('--paint','#'+palette[key][0].toString(16).padStart(6,'0'));
    b.onclick=()=>{demo().paint=key==='stock'?null:key;select(selected);};
    $('paints').appendChild(b);
  }
  for(const b of buttons('part')){
    const name=b.dataset.part,slot=slotFor(name);
    b.title=F.visuals[slot][name];
    b.onclick=()=>{
      if(previewKit||studio||!F.fits(current,slot,name))return;
      const parts=demo().parts;
      if(parts[slot]===name)delete parts[slot];else parts[slot]=name;
      if(slot==='roof'&&current==='mt07')lastDemo=selected='none';
      if(cut&&(slot==='roof'||slot==='special'||slot==='extra'&&current==='mt07'))cut=false;
      select(selected);
    };
  }
  $('factoryDrive').onclick=()=>{delete demo().parts.drive;select(selected);};
  $('prev').onclick=()=>changeVehicle(list[(list.indexOf(current)+list.length-1)%list.length]);
  $('next').onclick=()=>changeVehicle(list[(list.indexOf(current)+1)%list.length]);
  function changeVehicle(key){
    if(!Object.hasOwn(garage,key)||previewKit)return;
    chosen=current=key;cut=cargoMode;
    try{history.replaceState(null,'',location.pathname+(query.has('training')?'?training=1':'')+'#'+key);}catch{}
    select(lastDemo);
  }
  // Exhibits never borrow a player's manifest. Both use the same allocator.
  const examples=new Map();
  function sampleCargo(model){
    if(examples.has(model))return examples.get(model);
    const cargo=[],v={model,cargo};
    const items=[
      ['Запас провизии',33,11,4,5],['Инструменты',26,14,3,5],['Сухие пайки',39,9,4,5],
      ['Канистра',12,10,2,3],['Канистра',12,10,2,3],['Аптечка',8,2,2,3],
      ['Приборы',35,6,4,5],['Запчасти',52,32,5,6],['Спальный мешок',28,3,3,6],
      ['Полевой ящик',62,25,5,6],['Мешок',24,8,4,4],['Рация',6,2,2,3],
      ['Фляга',3,2,2,2],['Палатка',34,7,3,6],['Фильтры',42,17,4,5],
      ['Груз',80,53,5,7],['Бочка',52,45,4,4],['Кейс',6,4,2,3]
    ];
    const list=model==='crane'?[...items,...items.slice(0,12)]:items;
    for(const [name,l,kg,w,h] of list){
      cargo.push({item:{id:'demo-'+cargo.length,name,w,h,ml:l*1000,qty:1,grams:kg*1000},inside:[]});
      if(F.cargoStats(v).error)cargo.pop();
    }
    const stats=F.cargoStats(v);stats.vehicle=v;
    stats.labels=cargo.map(({item})=>item.name+' · '+F.kg(item.grams));
    examples.set(model,stats);return stats;
  }
  function select(key){
    if(!cut)cargoMode=false;
    if(cut||studio)access='';
    main.classList.toggle('section',cut);
    for(const k of ['engine','rear'])document.querySelector('[data-look="'+k+'"]').hidden=cut;
    if(!cargoMode)targetBox=null;
    main.classList.toggle('hold',cargoMode&&!studio);
    $('hold').setAttribute('aria-pressed',String(cargoMode));
    $('hold').title=cargoMode?'Закрыть отсек':previewKit?'Открыть грузовой отсек':'Показать пример укладки';
    selected=key;
    const title=garage[current],mt=current==='mt07',spec=previewKit||demo();
    menu(false);$('link').hidden=true;
    if((previewKit||studio)&&!$('attachments').hidden)fold(false);
    $('picker').disabled=!!previewKit;
    pressed('type',spec.parts.roof?'':key);pressed('model',current);pressed('paint',spec.paint||'stock');
    for(const b of buttons('part')){
      const k=b.dataset.part;
      b.hidden=!F.fits(current,slotFor(k),k);
      if(k==='chains')b.textContent=mt?'Грунтозацепы':'Цепи';
      b.setAttribute('aria-pressed',String(Object.values(spec.parts).includes(k)));
    }
    $('factoryDrive').setAttribute('aria-pressed',String(!spec.parts.drive));
    const marks=F.damageList(spec);
    $('tyreName').textContent=mt?'Гусеница':'Прокол';
    $('damagePage').classList.toggle('active',!!marks.length);
    for(const b of buttons('damage')){
      b.title=F.damageName(current,b.dataset.damage);
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(marks.includes(b.dataset.damage)));
    }
    const count=Object.keys(spec.parts).length+Number(!!spec.paint)+marks.length;
    $('count').textContent=count?String(count):'';
    $('kits').hidden=!mt||!!previewKit||cargoMode||!!access;
    document.querySelector('[data-look="roof"]').textContent=cut?'Мотор':'Крыша';
    document.querySelector('[data-look="cab"]').textContent=cut?'Салон':'Кабина';
    $('section').textContent=access?'Закрыть':cut?'Собрать':'Разрез';
    $('section').title=access?'Закрыть и вернуться к обзору':cut?'Показать машину целиком':'Открыть внутреннее устройство';
    $('section').setAttribute('aria-pressed',String(cut||!!access));
    $('code').textContent=previewKit&&displayLabel?displayLabel:title[5];
    $('identity').textContent=title[6];
    $('series').textContent=previewKit?(previewKit.project?'ПРОЕКТ':'МОЯ МАШИНА'):'АНГАР  /  '+String(list.indexOf(current)+1).padStart(2,'0')+' ИЗ 05';
    document.querySelector('.credit').hidden=mt;
    const details=Object.entries(spec.parts).map(([s,k])=>F.visuals[s][k]);
    $('build').hidden=!previewKit||studio;
    $('build').textContent=[F.paints[spec.paint]||'Заводская окраска',mt&&F.kits[key],...details].filter(Boolean).join(' · ');
    if((cargoMode||access==='rear')&&!studio){
      const stats=previewKit?spec.freight:sampleCargo(current);
      $('build').hidden=false;
      const n=stats.boxes.length;
      const units=n%100>=11&&n%100<=14?'мест':n%10===1?'место':n%10>=2&&n%10<=4?'места':'мест';
      $('build').textContent=(previewKit?'В отсеке':'Пример укладки')+' · '+n+' '+units+' · '+F.kg(stats.grams);
    }
    $('caption').hidden=!studio;
    $('caption').textContent=marks.length?'Фото образца · '+marks.map(k=>F.damageName(current,k)).join(' · '):(previewKit||count)?'Фото образца · цвет и навесные детали не показаны':(cut?'Внутреннее устройство':mt?variants[key]?.[2]||'Свободная крыша':title[6]);
    if(cargoMode||previewKit&&cut)$('caption').textContent='Фото образца · текущий груз на снимке не показан';
    photo.alt=title[5]+' · '+$('caption').textContent;
    if(studio)photo.src=stillURL();
    view?.stow.sync();
    if(!studio&&!sleeping)view?.setKit();
  }
  for(const b of buttons('model'))b.onclick=()=>changeVehicle(b.dataset.model);
  $('hold').onclick=()=>{
    if(!cargoMode&&previewKit&&!previewKit.hold&&!previewKit.project&&panel?.cargo())return;
    if(!cargoMode)fold(false);
    cut=cargoMode=!cargoMode;select(selected);
  };
  function opening(key){
    if(studio)return;
    const move=()=>{access=key;cut=cargoMode=false;select(selected);};
    if(access&&view)view.shut(move);else move();
  }
  $('section').onclick=()=>{
    if(access)return opening('');
    cut=!cut;select(selected);
  };
  function stillURL(){
    return (cut?current+'-cut':current==='mt07'?'mt07-'+selected:current)+'.webp?v=h4';
  }
  function mode(still){
    studio=still;
    main.classList.toggle('studio',still);
    canvas.hidden=still;photo.hidden=!still;
    pressed('mode',still?'photo':'model');
    select(selected);
    if(!still)view?.resize();
  }
  function fallback(){
    view?.destroy();view=null;
    $('boot').hidden=true;$('display').hidden=true;$('still').hidden=false;
    mode(true);
  }
  photo.onerror=()=>{$('boot').hidden=false;$('boot').textContent='Изображение недоступно';};
  photo.onload=()=>{$('boot').hidden=true;};
  for(const b of buttons('type'))b.onclick=()=>{cut=false;delete demo().parts.roof;select(lastDemo=b.dataset.type);};
  for(const b of buttons('mode'))b.onclick=()=>mode(b.dataset.mode==='photo');
  for(const b of buttons('look'))b.onclick=()=>{
    const k=b.dataset.look;
    if(!cut&&['cab','engine','rear'].includes(k))return opening(access===k?'':k);
    if(k==='all'&&access)return opening('');
    view?.focus(k);
  };
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{$('full').hidden=true;}
  };
  document.addEventListener('fullscreenchange',()=>{
    const label=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран';
    $('full').setAttribute('aria-label',label);$('full').title=label;
  });
  document.addEventListener('keydown',e=>{
    if(view?.stow.active()&&!host.contains(e.target)){
      if(e.key==='Escape'||e.target===canvas){
        if(view.stow.key(e.key))e.preventDefault();
      }
      return;
    }
    if(e.key==='Escape'&&!$('fleet').hidden){menu(false);$('picker').focus();return;}
    if(e.key==='Escape'&&!$('attachments').hidden){fold(false);$('fit').focus();return;}
    if(e.key==='Escape'&&access&&!host.contains(e.target)){e.preventDefault();opening('');return;}
    if(e.key==='Escape'&&!document.fullscreenElement&&expanded){
      e.preventDefault();
      if(compact.matches&&inspecting)togglePreview();
      else if(!panel?.escape())close();
      return;
    }
    if(host.contains(e.target)||e.target===$('link'))return;
    if(e.key==='Escape'&&!document.fullscreenElement&&parent!==window)
      parent.postMessage('ppk:garage:back',location.origin==='null'?'*':location.origin);
    if(!studio&&view&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&view.key(e.key))e.preventDefault();
  });
  if(query.has('training'))$('tips').hidden=false;
  // A small HDR studio. The strips and overhead panels reflect in the glazing.
  function environment(T){
    const w=256,h=128,a=new Float32Array(w*h*4);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const m=(j/h-.5)*Math.PI,r=(i/w-.5)*Math.PI*2;
      const x=Math.cos(r)*Math.cos(m),y=Math.sin(m),z=Math.sin(r)*Math.cos(m);
      const sky=.11+.51*Math.max(0,y)+.185*Math.exp(-Math.abs(y)*12);
      const strip=Math.abs(x-.42)<.39&&Math.abs(y-.37)<.15&&z>0?4.7:0;
      const top=y>.74&&Math.abs(x)<.41&&Math.abs(z)<.6?2.45:0;
      const side=x<-.78&&y>.05&&y<.59&&Math.abs(z)<.31?5.4:0;
      const rear=z<-.51&&y>.22&&y<.66&&x>0?4.1:0;
      const q=4*(j*w+i),k=side+rear;
      a[q]=sky*.82+strip+k*.67+top;
      a[q+1]=sky*.98+strip*.94+k*.89+top;
      a[q+2]=sky*1.17+strip*.82+k*1.12+top;
      a[q+3]=1;
    }
    const tex=new T.DataTexture(a,w,h,T.RGBAFormat,T.FloatType);
    tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
    return tex;
  }
  // Seamless packed texture. Large stains, streaks and small paint imperfections
  // are locked to the actual object coordinates, independent of orbit or zoom.
  function weather(T){
    const N=512,a=new Uint8Array(N*N*4);
    let s=7109;
    const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    function field(nx,ny){
      const samples=Float32Array.from({length:nx*ny},random);
      const f=x=>x*x*(3-2*x);
      return (x,y)=>{
        x*=nx/N;y*=ny/N;
        let i=x|0,j=y|0,u=f(x-i),v=f(y-j);
        const row=k=>samples[k*nx+i]*(1-u)+samples[k*nx+(i+1)%nx]*u;
        return row(j)*(1-v)+row((j+1)%ny)*v;
      };
    }
    const fs=[field(4,4),field(12,12),field(37,39),field(103,95),field(196,13),field(304,266)];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const q=(y*N+x)*4,f=i=>fs[i](x,y);
      a[q]=(f(0)*.32+f(1)*.27+f(2)*.19+f(3)*.14+random()*.08)*255;
      a[q+1]=(f(4)*.68+f(3)*.2+random()*.12)*255;
      a[q+2]=(f(5)*.51+random()*.31+f(2)*.18)*255;
      a[q+3]=255;
    }
    const tex=new T.DataTexture(a,N,N);
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  }
  function finishes(T,tex,finish){
    const spec={
      timber:[0x987044,.025,.78],birch:[0xbe9664,.02,.71],parcel:[0xa88858,.01,.9],
      paint:[0xea681b,.28,.416],ivory:[0xdfd4b8,.21,.433],stripe:[0xffb525,.17,.44],
      ink:[0x282f32,.44,.44],gasket:[0x151b1c,0,.62],rubber:[0x242728,0,.7],
      tread:[0x494848,.57,.51],steel:[0x414951,.68,.37],alloy:[0x797e80,.77,.415],
      bright:[0xcdd1ce,.84,.25],rust:[0x825339,.45,.66],glass:[0x18303a,.49,.136],
      lamp:[0xfff1d2,.15,.18],amber:[0xff8318,.22,.21],red:[0xb8210a,.23,.22],
      seat:[0x454952,.12,.645],screen:[0x6bb2b4,.12,.211],trim:[0x373d47,.31,.39],
      light:[0xf8f4ec,.16,.34],danger:[0xc31b35,.24,.359],grille:[0x0f1416,.18,.59],olive:[0x555c48,0,.77],mark:[0xede0c3,.03,.51],stencil:[0xede0c3,.03,.51]
    };
    const mats={};
    for(const [name,[color,metalness,roughness]] of Object.entries(spec)){
      const m=mats[name]=new T.MeshStandardMaterial({name,color,metalness,roughness,
        side:T.DoubleSide,vertexColors:true,envMapIntensity:name==='glass'?.81:.72});
      if(name==='lamp'||name==='amber'||name==='red'){
        m.emissive.setHex(color);m.emissiveIntensity=name==='lamp'?3.2:1.55;
      }
      const strength=({glass:.083,red:0,lamp:0,amber:0,bright:.36,alloy:.59,grille:.48,stencil:.55})[name]??1;
      m.onBeforeCompile=shader=>{
        shader.uniforms.patina={value:tex};
        shader.uniforms.wear={value:strength};
        shader.uniforms.glazing={value:name==='glass'?1:0};
        shader.vertexShader='varying vec3 vMetal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vMetal=position;');
        shader.fragmentShader='varying vec3 vMetal; uniform sampler2D patina; uniform float wear; uniform float glazing;\n'+shader.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 coords=vec2(vMetal.x+vMetal.y*.846,vMetal.z+vMetal.y*.345-vMetal.x*.408);
            vec3 dust=texture2D(patina,coords*.44).rgb;
            vec3 speck=texture2D(patina,coords*1.281).bgr;
            float dirt=wear*clamp(0.39*dust.x+0.32*dust.y+0.27*speck.y-0.31,0.,.59);
            float chips=wear*smoothstep(.727,.87,.61*speck.x+.39*dust.b);
            float spray=smoothstep(.35,.76,dust.x*.63+speck.g*.37);
            float mud=wear*(1.-smoothstep(.12,1.68+speck.r*.48,vMetal.z))*(.054+spray*.49);
            float salt=wear*spray*(1.-smoothstep(.1,1.4,vMetal.z))*smoothstep(.55,.75,speck.r);
            diffuseColor.rgb*=1.-dirt*vec3(.79,1.,1.16);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.074,.05,.033),mud);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.035,.029),chips);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.268,.227),salt*.32);
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=clamp(roughnessFactor+(dust.y-.42)*.19*wear+mud*.42+chips*.12,.07,1.);
          `).replace('#include <opaque_fragment>',`
            if(glazing>.5){
              vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              // Project the rows of hanging fixtures and the far wall
              // onto the actual pane, with a tighter highlight at grazing angles.
              vec3 at=vec3(vMetal.x,vMetal.z,-vMetal.y);
              vec3 ceiling=at+reflected*(14.95-at.y)/max(.06,reflected.y);
              vec2 lattice=abs(fract(ceiling.xz/vec2(8.,6.)+.5)-.5);
              float tube=(1.-smoothstep(.012,.066,lattice.y))*(1.-smoothstep(.23,.275,lattice.x));
              float panel=1.-smoothstep(.0,.32,lattice.y);
              float sky=smoothstep(-.24,.49,reflected.y);
              float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
              vec3 reflectedSky=vec3(.013,.031,.042)*(.34+sky*.77);
              reflectedSky+=vec3(.21,.32,.4)*(tube+panel*.16)*smoothstep(.12,.55,reflected.y);
              float rib=abs(fract((reflected.x+reflected.z)*10.+vMetal.y*.24)-.5);
              reflectedSky+=vec3(.04,.073,.095)*(1.-smoothstep(.015,.23,rib))*(1.-sky);
              outgoingLight=outgoingLight/(1.+outgoingLight*10.)*.56+
                reflectedSky*(.69+dust.y*.3+edge)*(.55+vColor.r*.45);
            }
            #include <opaque_fragment>
          `);
        finish.extend(shader,name);
      };
    }
    return mats;
  }
  function contact(T,type,spec){
    const plane=document.createElement('canvas');plane.width=384;plane.height=768;
    const c=plane.getContext('2d'),[len,wid]=spec;
    const width=wid*1.72,length=len*1.34;
    c.translate(192,384);c.scale(384/width,768/length);
    const spot=(x,y,w,h,alpha)=>{
      c.save();c.translate(x,y);c.scale(w,h);
      const grad=c.createRadialGradient(0,0,.06,0,0,1);
      grad.addColorStop(0,'rgba(9,12,16,'+alpha+')');grad.addColorStop(.55,'rgba(11,14,18,'+alpha*.57+')');grad.addColorStop(1,'rgba(14,17,19,0)');
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    };
    spot(0,0,wid*.85,len*.649,.84);
    const tracks=type==='mt07',mini=type==='rally';
    const axles=tracks?Array.from({length:16},(_,i)=>i*.563-4.22):mini?[-1.235,1.204]:type==='crane'?[-2.85,-1.285,1.87,3.435]:[-2.322,-.783,1.023,2.573];
    const l=mini?.56:1;
    for(const s of [-1,1])for(const y of axles){
      const x=s*(tracks?1.526:mini?.868:type==='crane'?1.191:1.258);
      spot(x,-y,l*(tracks?.91:.633),l*.88,.87);
      spot(x,-y,l*(tracks?.69:.424),l*.428,.96);
    }
    const map=new T.CanvasTexture(plane);
    const shadow=new T.Mesh(new T.PlaneGeometry(width,length),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.013;shadow.renderOrder=1;return shadow;
  }
  function mount(T){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setClearColor(0,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.085;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.35,150);
    const tex=weather(T),wear=window.PPKWear(T),mats=finishes(T,tex,wear);
    mats.shards=wear.shards;
    scene.environment=environment(T);
    const hall=window.PPKHangar(T,scene,tex);
    let primary=null,lights=true,worker,dead=false;
    // Keep at most one build in flight. While it runs, replace the next
    // request with the latest selection instead of queueing obsolete models.
    let wanted=null,busy=false,body=null,loaded='',ready=false;
    const slots=new Map();
    let placed=[],inHold=false,manifest='',leaf='',swing=null,aperture=0;
    const axes={x:new T.Vector3(1,0,0),y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)};
    const hingeCenter=new T.Vector3();
    function articulate(progress){
      aperture=progress;
      for(const node of slots.values())for(const mesh of node.children){
        const j=mesh.userData.joint;
        if(!j)continue;
        hingeCenter.fromArray(j.pivot);
        mesh.quaternion.setFromAxisAngle(axes[j.axis],j.angle*progress);
        mesh.position.copy(hingeCenter).applyQuaternion(mesh.quaternion);
        mesh.position.subVectors(hingeCenter,mesh.position);
        mesh.updateMatrix();
      }
      renderer.shadowMap.needsUpdate=true;
    }
    function shut(then){
      if(!ready||!leaf||reduced||!visible()||!aperture){swing=null;then();return;}
      swing={from:aperture,to:0,start:performance.now(),duration:490*aperture,then};
      draw();
    }
    function build(data){
      if(location.protocol==='file:'||!window.Worker)return window.PPKGeometry.request(data);
      return new Promise((resolve,reject)=>{
        worker??=new Worker('geometry.js?v=h7');
        worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.result);
        worker.onerror=reject;worker.postMessage(data);
      }).catch(e=>{
        if(dead)throw e;
        worker?.terminate();worker=null;
        return window.PPKGeometry.request(data);
      });
    }
    function add(key,batches){
      const group=new T.Group();
      group.rotation.x=-Math.PI*.5;group.name=key;
      // Prime the depth buffer with the vehicle before shading hidden
      // concrete, warehouse stock and wall panels. Opaque meshes only.
      group.renderOrder=key==='cargo'?-2:-1;
      for(const {group:name,m,p,n,i,color,stock,joint} of batches){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(p,3));
        geo.setAttribute('normal',new T.BufferAttribute(n,3));
        geo.setAttribute('color',new T.BufferAttribute(color,3,true));
        geo.setIndex(new T.BufferAttribute(i,1));
        if(stock)geo.userData.removable={source:i.slice(),stock,mask:''};
        if(!mats[m])throw Error('Материал '+m);
        const mesh=new T.Mesh(geo,mats[m]);
        mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
        mesh.matrixAutoUpdate=false;if(joint)mesh.userData.joint=joint;
        group.add(mesh);
      }
      primary.add(group);slots.set(key,group);
    }
    function drop(key){
      const root=slots.get(key);
      if(root){root.removeFromParent();root.traverse(o=>o.geometry?.dispose());slots.delete(key);}
    }
    function updateStock(root,keys){
      for(const {geometry:geo} of root.children){
        const info=geo.userData.removable;
        if(!info)continue;
        const mask=keys.filter(k=>info.stock.some(range=>range[0]===k)).join('/');
        if(info.mask===mask)continue;
        const count=window.PPKGeometry.fitIndices(info.source,geo.index.array,info.stock,keys);
        geo.setDrawRange(0,count);geo.index.needsUpdate=true;
        info.mask=mask;
      }
    }
    function clearPrimary(){
      for(const key of slots.keys())drop(key);
      if(!primary)return;
      scene.remove(primary);
      const shade=primary.userData.shade;
      shade.geometry.dispose();shade.material.map.dispose();shade.material.dispose();
      primary=null;
    }
    async function assemble(){
      if(busy||dead)return;
      busy=true;
      try{
        while(wanted&&!dead){
          const job=wanted;wanted=null;
          const {id,inside,keys,token,paintKey,kit,shape,marks}=job;
          const changed=body!==shape;
          const mask=k=>k==='cargo'?job.signature:window.PPKGeometry.shapeKey(k,marks);
          const addKeys=keys.filter(key=>changed||!slots.has(key)||slots.get(key).userData.mask!==mask(key));
          const result=addKeys.length?await build({id,cut:inside,keys:addKeys,damage:marks,cargo:job.boxes,access:job.access}):{};
          if(dead)return;
          if(wanted)continue;
          if(changed){
            clearPrimary();primary=new T.Group();scene.add(primary);
            const shade=contact(T,id,garage[id]);
            primary.userData.shade=shade;primary.add(shade);
          }
          let shadows=changed;
          for(const k of slots.keys())if(!keys.includes(k)){drop(k);shadows=true;}
          for(const k of addKeys){
            drop(k);add(k,result[k]);slots.get(k).userData.mask=mask(k);shadows=true;
          }
          wear.apply(id,marks,inside,mats,slots,hall.beams);
          const openBed=id==='crane'&&keys.includes('cargo')&&(!access||access==='rear');
          if(slots.has('canopy'))slots.get('canopy').visible=!openBed;
          updateStock(slots.get(''),openBed?[...keys,'canopy']:access&&!keys.includes('cargo')?[...keys,'cargo']:keys);
          const repacked=manifest!==job.signature;
          placed=job.boxes;manifest=job.signature;
          for(const node of slots.values())node.position.y=window.PPKGeometry.groundOffset(id,keys.includes('chains'));
          const base=id==='mt07'?variants[kit]||palette.orange:garage[id].slice(3,5);
          const [paint,ivory]=palette[paintKey]||base;
          mats.paint.color.setHex(paint);mats.ivory.color.setHex(ivory);
          hall.lightScale.value=garage[id][0]/11.38;
          presets=cameras();
          const previous=leaf;
          leaf=access;
          if(changed)swing=null;
          if(leaf){
            articulate(changed&&!reduced?0:changed?1:aperture);
            if(changed&&!reduced)swing={from:0,to:1,start:performance.now()+100,duration:640};
          }
          if(leaf&&changed){
            if(!body||!body.startsWith(id))v=presets.all.slice();
            focus(leaf,presets[leaf].slice());
          }else if(previous&&!leaf&&!cut&&changed){
            focus('all');
          }else if(!leaf&&(changed||inHold!==cargoMode||cargoMode&&repacked||!cargoMode&&id==='mt07'&&!marks.length&&buttons('look')[0].getAttribute('aria-pressed')==='true')){
            v=presets[cargoMode?'hold':inside?'cut':'all'].slice();motion=null;pressed('look','all');
          }
          inHold=cargoMode;loaded=token;body=shape;ready=true;
          inspect();
          if(shadows)renderer.shadowMap.needsUpdate=true;
          draw();
        }
      }catch(err){
        if(!dead){console.warn('Ангар • модель недоступна',err);fallback();}
      }finally{busy=false;}
    }
    function setKit(){
      const spec=previewKit||demo(),shape=current+(access?'-'+access:cut?'-cut':'');
      const keys=['',...Object.values(spec.parts)];
      if(!cut&&current==='mt07'&&Object.hasOwn(variants,selected))keys.push(selected);
      const showLoad=access==='rear'||access==='cab'&&current==='rally'&&!!previewKit||cut&&(!!previewKit||cargoMode);
      const boxes=showLoad?(previewKit?spec.freight:sampleCargo(current)).boxes:[];
      if(showLoad)keys.push('cargo');
      const signature=JSON.stringify(boxes);
      const marks=F.damageList(spec);
      const token=[shape,...keys,spec.paint||'factory',...marks].join('/');
      if(loaded===token&&manifest===signature&&inHold===cargoMode&&!busy){inspect();if(!ready||canvas.style.visibility==='hidden'){ready=true;draw();}return;}
      if(body!==shape&&(!body||!body.startsWith(current)||!access&&!leaf)){$('boot').hidden=false;canvas.style.visibility='hidden';}
      ready=false;
      wanted={shape,marks,boxes,signature,id:current,inside:cut||!!access,access,kit:selected,keys,token,paintKey:spec.paint};
      assemble();
    }
    const doorViews={
      rally:{rear:[-2.962,.365,0,1.153,-1.434,2.15],cab:[-1.965,.217,-.362,1.196,.089,2.0],engine:[-.33,.778,0,1.23,1.31,2.54]},
      crane:{rear:[-3.02,.52,0,2.14,-3.38,2.43],cab:[-1.685,.16,-1.13,2.36,3.54,3.6],engine:[1.42,.97,0,1.87,3.11,4.48]},
      mt07:{rear:[-2.33,.484,-1.13,2.46,-.2,5.4],cab:[-1.977,.201,-1.365,3.134,3.46,3.55],engine:[-3.07,.232,0,2.994,-4.75,2.97]},
      scout:{rear:[-.23,1.40,0,1.88,.77,4.52],cab:[2.894,1.19,-.52,1.72,2.1,6.17],engine:[-.20,1.304,0,2.38,-2.61,3.77]},
      apc:{rear:[-1.53,1.484,-.49,2.09,-.03,2.57],cab:[-.14,1.11,-.48,1.88,2.28,5.25],engine:[-.20,1.304,0,2.38,-2.61,3.77]}
    };
    function doorAt({x,y,z}){
      const a=Math.abs(x);
      if(current==='rally'){
        if(a<.74&&y>1.675&&z>.66)return 'rear';
        if(a>.797&&y>-.635&&y<.51&&z>.59&&z<1.93)return 'cab';
        if(a<.88&&y<-.79&&y>-1.86&&z>1.186)return 'engine';
      }else if(current==='crane'){
        if(a>1.35&&y>-4.46&&y<-2.75&&z>1.63&&z<3.16)return 'cab';
        if(a<1.38&&y<-4.4&&z>1.61&&z<2.37)return 'engine';
        if(a<1.55&&y>4.72&&z>1.59&&z<3.3)return 'rear';
      }else if(current==='mt07'){
        if(a>1.91&&y>-4.2&&y<-2.79&&z>2.17&&z<4.2)return 'cab';
        if(x<-1.92&&y>.648&&y<1.81&&z>2.12&&z<4.11)return 'rear';
        if(a<1.89&&y>5.16&&z>2.026)return 'engine';
      }else{
        const apc=current==='apc';
        if(y>1.85&&y<3.45&&a<1.17&&z>(apc?2.664:2.186))return 'engine';
        if(y>(apc?-2.81:-2.65)&&y<(apc?-1.9:-1.4)&&z>1.81&&a<1.12)return 'cab';
        if(apc?(y>-1.68&&y<1.81&&z>2.65||y>-.53&&y<1.67&&z>1.73&&a>1.12):
          (y>-1.4&&y<-.31&&z>1.96||a>1.23&&y>-.54&&y<1.6&&z>1.83))return 'rear';
      }
      return '';
    }
    function cameras(){
      const [l,w,t]=garage[current],isMT=current==='mt07',mini=current==='rally';
      const marks=F.damageList(previewKit||demo());
      const side=marks.some(k=>k.endsWith('R'))&&!marks.some(k=>k.endsWith('L'))?-1:1;
      const center=isMT?(selected==='survey'?3.19:selected==='service'?2.97:2.55):t*.48;
      const y=isMT?3.04:current==='scout'?1.67:t*.583;
      return {
        all:[side*(isMT?.913:.978),isMT?.173:mini?.147:.143,0,center,0,1],
        cab:cut?[-1.056,1.121,0,isMT?2.76:mini?.976:current==='crane'?2.185:1.75,l*(isMT||current==='crane'?.325:.169),isMT?2.56:1.993]:[side*.591,.176,side*.059*w,y,l*.33,2.1],
        tracks:[side*1.31,.123,side*w*.38,t*.195,l*.196,2.48],
        roof:cut?({
          crane:[.78,1.306,0,1.986,3.126,4.52],
          rally:[-.915,1.246,0,1.143,1.203,2.95],
          mt07:[-2.536,1.151,0,2.893,-3.824,3.77]
        }[current]||[-2.374,1.106,0,2.027,-2.631,3.15]):[1.101,.656,0,isMT?5.01:t*.805,-l*.048,1.56],
        hold:({
          crane:[-2.68,1.10,0,2.24,-2.94,2.48],
          rally:[-2.91,1.23,0,.98,-1.1,2.69],
          apc:[-2.94,1.35,-.3,1.35,-.21,2.36],
          scout:[-2.97,1.39,0,1.46,0,2.47],
          mt07:[-2.91,1.35,-1.09,2.43,-.29,2.27]
        })[current],
        ...(access?doorViews[current]:{}),
        cut:[-2.29,1.07,0,isMT?2.45:current==='crane'?1.86:mini?.98:1.074,0,isMT?1.09:current==='crane'?1.175:mini?1.12:1.22]
      };
    }
    let presets=cameras();
    let v=presets.all.slice(),motion=null,raf=0,w=1,h=1;
    // Do not queue camera flights behind an unfinished frame on a slow GPU.
    const gl=renderer.getContext();
    let pending=null,slow=false,submitted=0,metres=.01,ratio=1,top=0,bottom=0;
    const visible=()=>ready&&!document.hidden&&!studio&&!sleeping&&!dead&&!document.body.classList.contains('covered');
    const draw=()=>{if(!raf&&visible())raf=requestAnimationFrame(frame);};
    const stow=window.PPKStow({T,scene,canvas,draw,resize,ready:()=>ready&&!busy,
      read(){
        if(!cargoMode||sleeping||studio||previewKit&&!previewKit.canArrange)return null;
        const stats=previewKit?previewKit.freight:sampleCargo(current);
        if(!stats.boxes.length)return null;
        return {id:previewKit?.vehicle||current,revision:previewKit?.revision||stats,demo:!previewKit,
          vehicle:previewKit?.subject||stats.vehicle,stats,offset:window.PPKGeometry.groundOffset(current,slots.has('chains'))};
      },
      async save(payload,result){
        if(previewKit)return panel.position(payload);
        const prev=sampleCargo(current);
        const next={...result.stats,vehicle:{model:current,cargo:result.cargo},labels:prev.labels};
        examples.set(current,next);select(selected);
      }
    });
    function frame(t){
      raf=0;if(!visible())return;
      if(pending){
        if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED){
          if(performance.now()-submitted>135)slow=true;
          draw();return;
        }
        gl.deleteSync(pending);pending=null;
      }
      let after=null;
      if(swing){
        const s=clamp((t-swing.start)/swing.duration,0,1);
        if(s>0)articulate(swing.from+(swing.to-swing.from)*s*s*(3-2*s));
        if(s<1)draw();else {after=swing.then;swing=null;}
      }
      if(motion){
        const {from,to,started}=motion,s=clamp((t-started)/520,0,1);
        v=from.map((q,i)=>q+(to[i]-q)*s*s*(3-2*s));
        if(s<1)draw();else motion=null;
      }
      // Preserve silhouettes, lights, shadows and pixel density while moving.
      // Coalesce pointer events behind the GPU fence instead of queuing frames.
      const density=ratio;
      if(canvas.width!==Math.floor(w*density)||canvas.height!==Math.floor(h*density))
        renderer.setSize(Math.floor(w*density),Math.floor(h*density),false);
      const [az,el,x,y,z,zoom]=v,a=Math.sin(az),b=Math.cos(az),c=Math.cos(el),d=Math.sin(el);
      const [len,width,tall]=garage[current],isMT=current==='mt07';
      const portrait=w/h<.82,front=Math.abs(b),side=Math.abs(a);
      const bodyH=isMT&&cut?3.88:isMT?(selected==='survey'?7.26:selected==='service'?6.62:selected==='none'?4.78:5.86):tall;
      const breadth=Math.max(len*.814,side*len+front*width);
      const clearance=slots.has('canopy')?.48:slots.has('optics')?.69:slots.has('rack')?.21:0;
      const extraH=cut?0:clearance*clamp((1.22-zoom)/.2,0,1);
      const span=((bodyH+extraH)*c+(front*len+side*width)*d)*1.066;
      const reserved=Math.min(.753,Math.max(.32,(bottom-top-14)/h));
      let height=Math.max(span/reserved,breadth/((portrait?.875:.743)*w/h),len*.873)/zoom;
      if(!$('attachments').hidden&&!cut)height*=1+.104*clamp((1.16-zoom)/.16,0,1);
      const reach=Math.min(17.16,Math.max(7.7,len*1.516));
      let distance=Math.min(reach,(13.62-y)/Math.max(.001,d));
      if(leaf==='rear'&&isMT)distance+=(1.75-distance)*clamp((zoom-1)/4.4,0,1)*clamp(1-5*(1-Math.cos(az+2.33)),0,1);
      const radius=Math.hypot(x+distance*c*a,z+distance*c*b);
      if(radius>17.61)distance=Math.max(3,distance-(radius-17.61)/Math.max(.27,c));
      camera.aspect=w/h;
      camera.fov=Math.atan(height/(2*distance))*360/Math.PI;
      metres=height/h;
      camera.position.set(x+distance*c*a,Math.max(.31,y+distance*d),z+distance*c*b);
      camera.lookAt(x,y,z);
      const lift=(h-bottom-top)*.5-extraH/height*h*.43;
      camera.setViewOffset(w,h,0,lift,w,h);
      camera.updateProjectionMatrix();
      submitted=performance.now();
      renderer.render(scene,stow.active()?stow.camera(w,h,top,bottom):camera);
      canvas.style.visibility='visible';
      canvas.dataset.rendered=loaded;
      canvas.dataset.detail='full';
      canvas.dataset.open=leaf;
      canvas.dataset.angle=leaf?aperture.toFixed(3):'0';
      if(performance.now()-submitted>160)slow=true;
      if(gl.fenceSync){pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}
      $('boot').hidden=true;
      after?.();
    }
    function resize(){
      if(dead||studio)return;
      const r=main.getBoundingClientRect();
      w=Math.max(1,r.width);h=Math.max(1,r.height);
      top=document.querySelector('header').getBoundingClientRect().bottom;
      const footer=document.querySelector('footer').getBoundingClientRect();
      main.style.setProperty('--foot',footer.height+'px');
      bottom=footer.top-(w<=650&&$('attachments').hidden&&!stow.active()&&h>460?51:0);
      ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3200000/(w*h)));
      draw();
    }
    function inspect(){
      if(!ready||busy&&wanted)return;
      if(targetBox!=null){
        const box=placed.find(b=>b.index===targetBox);targetBox=null;
        if(box){
          const end=presets.hold.slice();
          end.splice(2,4,box.x,box.z+box.h*.55,-box.y,5.75);
          focus('box',end);return;
        }
      }
      if(!requestedFocus)return;
      const k=requestedFocus;requestedFocus='';
      if(k==='ice'||k==='dirt'){focus('all');return;}
      const target=wear.aim(current,k);
      focus('issue',target);
    }
    function focus(key,target){
      requestedFocus='';
      if(key==='all'&&cargoMode&&!previewKit)select(selected);
      const end=target||presets[key==='all'&&leaf?leaf:key==='all'&&cut?(cargoMode?'hold':'cut'):key].slice();
      end[0]+=2*Math.PI*Math.round((v[0]-end[0])/(2*Math.PI));
      motion=(reduced||slow)?null:{from:v,to:end,started:performance.now()};
      if(!motion)v=end;
      $('tips').hidden=true;
      pressed('look',key);draw();
    }
    function orbit(dx,dy,ratio=1){
      motion=null;
      v[0]-=dx;v[1]=clamp(v[1]+dy,.027,1.525);
      v[5]=clamp(v[5]*ratio,.66,6.3);
      $('tips').hidden=true;draw();
    }
    function key(k){
      if(k==='Home'||k==='0')focus('all');
      else if(k==='ArrowDown'||k==='ArrowUp')orbit(0,k==='ArrowUp'?.084:-.084);
      else if(k==='ArrowRight'||k==='ArrowLeft')orbit(k==='ArrowRight'?.131:-.131,0);
      else if(['+','=','-','_'].includes(k))orbit(0,0,'+='.includes(k)?1.21:1/1.21);
      else return false;
      return true;
    }
    $('plus').onclick=()=>key('+');$('minus').onclick=()=>key('-');$('reset').onclick=()=>focus('all');
    $('lights').onclick=()=>{
      const on=lights=!lights;
      hall.headlights.value=on?1:0;
      mats.lamp.emissiveIntensity=on?3.2:0;
      mats.lamp.color.setHex(on?0xfff1d2:0x38414a);
      $('lights').setAttribute('aria-pressed',String(on));draw();
    };
    // A short tap on the visible assembly selects its actual mounting area.
    const ray=new T.Raycaster(),pointers=new Map();
    let tap=null;
    function inspectHit(e){
      const start=tap;tap=null;
      if(!start||e.type!=='pointerup'||start.pointerId!==e.pointerId||Math.hypot(e.x-start.x,e.y-start.y)>6||sleeping)return;
      if(!ready)return;
      const example=(cargoMode||access==='rear')&&!previewKit;
      const box=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.x-box.left)/box.width-1,y:1-2*(e.y-box.top)/box.height},camera);
      const hit=ray.intersectObjects([...slots.values()].filter(root=>root.visible),true)[0];
      if(!hit)return;
      const block=hit.object.name,part=hit.object.parent.name;
      if(!cut&&(!part||hit.object.userData.joint)){
        const k=hit.object.userData.joint?access:doorAt(hit.object.worldToLocal(hit.point.clone()));
        if(k){opening(k===access?'':k);return;}
      }
      if(part==='cargo'){
        const point=hit.object.worldToLocal(hit.point.clone());
        const b=placed.find(o=>Math.abs(point.x-o.x)<=o.w/2+.001&&Math.abs(point.y-o.y)<=o.d/2+.001&&
          point.z>=o.z-.001&&point.z<=o.z+o.h+.001);
        if(!b)return;
        if(example){
          if(access)inspectCargo(b.index);else{targetBox=b.index;inspect();}
          $('build').textContent='Пример · '+sampleCargo(current).labels[b.index];
        }else if(panel.cargo(b.index)&&compact.matches&&inspecting)togglePreview();
        return;
      }
      if(cargoMode||!expanded||!previewKit||!panel)return;
      const [length,,height]=garage[current],{y,z}=hit.point;
      const motor=cut&&Math.abs(hit.point.x)<(current==='rally'?.712:current==='crane'?.396:1.42)&&
        Math.abs(z-presets.roof[4])<(current==='rally'?.451:current==='crane'?.667:1.01)&&y>presets.roof[3]-.46;
      const slot=slotFor(part)||(motor?'engine':block==='cab'?'cabin':block==='tracks'||y<height*.318?'drive':
        y>height*(current==='mt07'?.753:.703)?'roof':z>length*.282?'cabin':z<-length*.273?'extra':'hull');
      if(panel.slot(slot)&&compact.matches&&inspecting)togglePreview();
    }
    function touch(){
      const [p,q]=pointers.values();
      return q?[(p.x+q.x)/2,(p.y+q.y)/2,Math.max(4,Math.hypot(p.x-q.x,p.y-q.y))]:[p.x,p.y,1];
    }
    canvas.onpointerdown=e=>{
      if(stow.down(e)||e.button!==0||pointers.size>=2)return;
      canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      tap=!pointers.size&&!e.shiftKey?e:null;
      pointers.set(e.pointerId,e);motion=null;
    };
    canvas.onpointermove=e=>{
      if(stow.move(e)||!pointers.has(e.pointerId))return;
      if(tap&&Math.hypot(tap.x-e.x,tap.y-e.y)>6)tap=null;
      const [x,y,size]=touch();pointers.set(e.pointerId,e);
      const [u,l,span]=touch(),rate=4/Math.max(355,Math.min(w,h));
      if(pointers.size===2||e.shiftKey){
        const delta=new T.Vector3((x-u)*metres,(l-y)*metres,0).applyQuaternion(camera.quaternion);
        v[2]=clamp(v[2]+delta.x,-2.62,2.62);
        v[3]=clamp(v[3]+delta.y,.1,6.85);
        v[4]=clamp(v[4]+delta.z,-5.58,5.58);
        orbit(0,0,span/size);
      }else orbit((u-x)*rate,(l-y)*rate*.72);
    };
    canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
      if(!stow.up(e)&&pointers.delete(e.pointerId))inspectHit(e);
    };
    canvas.ondblclick=()=>{if(!stow.active())focus('all');};
    canvas.addEventListener('wheel',e=>{
      if(stow.active()||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      orbit(0,0,Math.exp(-clamp(e.deltaY*(e.deltaMode===1?20:1),-225,225)*.00146));
    },{passive:false});
    const ro=new ResizeObserver(resize);ro.observe(main);ro.observe(document.querySelector('footer'));ro.observe(document.querySelector('header'));
    document.addEventListener('visibilitychange',draw);
    function destroy(){
      dead=true;worker?.terminate();cancelAnimationFrame(raf);ro.disconnect();
      if(pending&&!gl.isContextLost())gl.deleteSync(pending);
      document.removeEventListener('visibilitychange',draw);
      const pool=new Set([tex,scene.environment,hall.key.shadow,...Object.values(mats)]);
      scene.traverse(o=>{
        if(o.isInstancedMesh)pool.add(o);
        if(o.geometry)pool.add(o.geometry);
        if(o.material)pool.add(o.material);
      });
      for(const m of pool){
        if(m?.map?.isTexture)pool.add(m.map);
        for(const u of Object.values(m?.uniforms||{}))if(u?.value?.isTexture)pool.add(u.value);
        m?.dispose?.();
      }
      wear.dispose();renderer.dispose();
    }
    canvas.addEventListener('webglcontextlost',()=>{if(!dead)fallback();},{once:true});
    window.addEventListener('pagehide',e=>{
      if(!e.persisted&&!dead){destroy();renderer.forceContextLoss();}
    });
    stow.sync();resize();setKit();
    return {setKit,focus,resize,key,destroy,inspect,shut,stow};
  }
  // The workshop and its RP actions also work on machines without WebGL.
  // Request the 3D bundles only when the viewer will actually be visible.
  let starting=false;
  async function startViewer(){
    if(starting||studio||sleeping||document.hidden||document.body.classList.contains('covered'))return;
    starting=true;
    let context=null;
    try{
      context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
      if(!context){fallback();return;}
      const files=['../room/three.min.js','stage.js?v=h7','wear.js?v=h7','geometry.js?v=h7'];
      await Promise.all(files.map(src=>new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.onload=resolve;script.onerror=reject;script.src=src;document.head.appendChild(script);
      })));
      if(context.isContextLost())throw Error('WebGL');
      view=mount(window.THREE);
      $('display').hidden=false;
    }catch(err){
      console.warn('Ангар • переход на фотографии',err);
      fallback();
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
  select(selected);
  document.addEventListener('visibilitychange',startViewer);
  window.addEventListener('load',()=>setTimeout(startViewer,0),{once:true});
})();

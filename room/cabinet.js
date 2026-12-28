// Shared shelf state. Both renderers put these actions on the world geometry.
(() => {
  'use strict';
  const slots=window.PPK_CABINET_SLOTS,capacity=slots.length;
  const byBay={small:[],vhs:[],vinyl:[]};
  slots.forEach((slot,index)=>byBay[slot.bay].push(index));
  function arrange(items){
    const sheets=[[]],used={small:0,vhs:0,vinyl:0};
    for(const item of items){
      const bay=item.kind==='vhs'||item.kind==='vinyl'?item.kind:'small';
      const indices=byBay[bay],sequence=used[bay]++,number=Math.floor(sequence/indices.length);
      (sheets[number] ||= [])[indices[sequence%indices.length]]=item;
    }
    return sheets;
  }
  const cabinetIds=['cabinetLamp','cabinetTerminal','cabinetNote','cabinetPrev','cabinetNext',
    ...Array.from({length:capacity},(_,i)=>'cabinetTape'+i)];
  let lamp=true,page=0,items=[],visible=[],pages=1,userId=null;
  try{lamp=JSON.parse(localStorage.getItem('ppk.cabinet.lamp.v1'))!==false;}catch{}
  const snapshot=()=>({lamp,page,pages,items:visible});
  const syncScene=scene=>scene?.setCabinetContent?.(snapshot());
  const isOpen=()=>!!window.roomScene?.getCabinet?.();
  const menu=document.createElement('div');
  menu.className='cabinet-keyboard-controls';menu.hidden=true;
  menu.setAttribute('role','group');menu.setAttribute('aria-label','Стенд коллекционных находок');
  const canvas=document.getElementById('room-canvas');
  canvas.setAttribute('aria-description','Перетащите сцену влево или вправо, чтобы осмотреть комнату. На клавиатуре используйте стрелки влево и вправо.');
  canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
  function label(id){
    switch(id){
      case 'cabinetLamp':return ['Масляная лампа','Нажмите', lamp?'Опустить фитиль и погасить лампу':'Поднять и зажечь фитиль'];
      case 'cabinetTerminal':return ['Терминал стенда','Нажмите','Войти в свой аккаунт или ввести код находки'];
      case 'cabinetNote':return ['Записка на полке','Нажмите','Прочитать о коллекционных находках'];
      case 'cabinetPrev':return page>0?['Предыдущие находки','Нажмите','Открыть предыдущую секцию стенда']:null;
      case 'cabinetNext':return page+1<pages?['Следующие находки','Нажмите','Открыть следующую секцию стенда']:null;
    }
    if(typeof id!=='string'||!id.startsWith('cabinetTape'))return null;
    const item=visible[Number(id.slice(11))];
    if(!item)return null;
    const action={vhs:'Осмотреть видеокассету и посмотреть запись',vinyl:'Осмотреть и прослушать пластинку',object:'Рассмотреть находку'};
    return [item.title,'Нажмите',action[item.kind]||'Осмотреть кассету и прослушать запись'];
  }
  for(const id of cabinetIds){
    const btn=document.createElement('button');btn.type='button';btn.dataset.object=id;
    menu.append(btn);
  }
  document.getElementById('scene-container').append(menu);
  function sync(){
    const sheets=arrange(items);
    pages=sheets.length;page=Math.min(page,pages-1);visible=sheets[page];
    syncScene(window.roomScene);
    for(const btn of menu.children){
      const id=btn.dataset.object,row=label(id);
      btn.hidden=!row;
      if(row)btn.setAttribute('aria-label',row[0]+'. '+row[2]);
      if(id==='cabinetLamp')btn.setAttribute('aria-pressed',String(lamp));
    }
  }
  function setOpen(open){
    const scene=window.roomScene;
    if(!scene||open===isOpen()||window.roomGame?.blocked()||(open&&scene.getBay?.()))return;
    window.roomGame?.cancel();window.roomGame?.hover(null);
    scene.setCabinet(open);
    if(!open && menu.contains(document.activeElement))document.getElementById('room-canvas').focus({preventScroll:true});
    menu.hidden=!open;
    window.dispatchEvent(new CustomEvent('ppkcabinetchange',{detail:open}));
    if(open){
      items=window.PPKCollection?.items()||[];sync();
      window.PPKCollection?.refresh();
    }
  }
  function activate(id) {
    if(!isOpen()||window.roomGame?.blocked()||!label(id))return;
    if(id==='cabinetLamp'){
      lamp=!lamp;
      try{localStorage.setItem('ppk.cabinet.lamp.v1',JSON.stringify(lamp));}catch{}
      window.roomSound?.play?.('wickRight');sync();
    }else if(id==='cabinetTerminal'){
      window.roomSound?.play('terminal');window.PPKCollection?.openTerminal();
    }else if(id==='cabinetNote'){
      window.roomSound?.play('paper');window.PPKCollection?.openNote();
    }
    else if(id==='cabinetPrev'||id==='cabinetNext'){
      window.roomSound?.play('knob');page+=id==='cabinetNext'?1:-1;sync();
    }else{
      const item=visible[Number(id.slice(11))];
      if(item){
        window.roomSound?.play(item.kind==='vinyl'?'paper':item.kind==='object'?'key':'tape');
        window.PPKCollection?.openTape(item.id);
      }
    }
  }
  window.addEventListener('ppk:collection-changed',event=>{
    const account=event.detail?.user?.id??null;
    if(account!==userId){page=0;userId=account;}
    items=Array.isArray(event.detail?.items)?event.detail.items:[];sync();
  });
  window.PPKCabinet={open:()=>setOpen(true),close:()=>setOpen(false),isOpen,snapshot,syncScene,label,activate};
  sync();
})();

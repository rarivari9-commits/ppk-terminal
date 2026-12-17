(() => {
  'use strict';
  const model=window.PPKInventoryModel;
  const {labels,volume,mass,size,bags,slotList}=model;
  const layers=[
    ['Снаряжение',['pack','bag','vest','belt','pouchR','pouchL','handR','handL']],
    ['Одежда',['hat','face','scarf','jacket','inner','shirt','gloveR','gloveL','pants','under','sockR','sockL','shoeR','shoeL']],
    ['Детали',['eye','ear','collar','pendant','badge','charm','watchR','watchL','braceletR','braceletL','ringR','ringL']]
  ];
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const kg=n=>fmt.format(n/1000)+' кг';
  const weightText=n=>n<1000?fmt.format(n)+' г':kg(n);
  const volumeText=n=>n<1000?fmt.format(n)+' мл':fmt.format(n/1000)+' л';
  function el(tag,css='',text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function button(label,fn,css=''){
    const node=el('button',css,label);
    node.type='button';
    node.addEventListener('click',fn);
    return node;
  }
  const action=(text,fn,kind='')=>button(text,fn,'ld-key '+kind);
  function option(label,control){
    const row=el('label','ld-field',label);
    row.append(control);
    return row;
  }
  function number(value,min,max,step=1){
    const field=el('input');
    Object.assign(field,{type:'number',inputMode:step<1?'decimal':'numeric',min,max,step,value,required:true});
    return field;
  }
  // Instrument-style inventory pictograms share one 48-unit drawing space.
  function pictogram(name,equip='') {
    const canvas=el('canvas','ld-symbol');
    canvas.width=144; canvas.height=144;
    canvas.setAttribute('aria-hidden','true');
    const g=canvas.getContext('2d');
    if (!g) return canvas;
    g.scale(3,3);
    g.strokeStyle='#bef0ff'; g.fillStyle='#1e4a67'; g.lineWidth=1.5;
    g.lineJoin='round'; g.lineCap='round';
    const ink='#0e293d', trim='#80cff7', brass='#e5c597';
    function path(d,color,edge) {
      const shape=new Path2D(d);
      if (color) {g.fillStyle=color;g.fill(shape);}
      g.strokeStyle=edge || '#bef0ff';
      g.stroke(shape);
    }
    function box(x,y,w,h,r,fill,edge) {
      g.beginPath(); g.roundRect(x,y,w,h,r);
      g.fillStyle=fill;g.fill();
      g.strokeStyle=edge || '#bef0ff';g.stroke();
    }
    if (bags[equip]) {
      const mini=!equip.startsWith('pack');
      if(!mini)box(17,3,14,9,3,ink);
      box(5,mini?15:19,38,19,3,ink);
      box(mini?6:10,mini?12:7,mini?36:28,mini?25:35,5,'#356684');
      if(mini)path('M7 17L11 25H37L41 17 M21 25V30H27V25',null,brass);
      else {
        path('M10 15L12 21H36L38 15 M17 8V24 M31 8V24',null,brass);
        box(14,26,20,12,2,ink);
        path('M16 30H32',null,trim);
      }
    } else if (equip==='sock') {
      path('M20 5H36V29Q36 34 31 36L12 43Q5 43 4 37L5 33L20 25Z','#2e5977');
      path('M20 10H36 M20 15H36 M8 32L14 42 M29 37Q28 29 36 28',null,brass);
    } else if (equip==='watch') {
      box(17,3,14,42,3,'#304d63');
      box(10,11,28,26,11,ink);
      path('M24 15V24L30 28 M14 24H16 M32 24H34',null,brass);
    } else if (/ледоруб/i.test(name)) {
      path('M8 41L32 10L37 14L13 44Z','#476984');
      path('M10 8L24 6L34 9L43 17L42 25L33 13Z',brass);
      path('M12 36L16 39 M15 33L19 36',null,trim);
    } else if (equip==='hat') {
      path('M7 33Q7 7 24 7Q41 7 41 33Z','#3c6380');
      box(5,29,38,9,2,ink);
      path('M16 25Q15 13 24 8Q32 13 32 25 M24 8V25',null,trim);
    } else if (equip==='shoe') {
      path('M20 6H39V37H5V30L17 24Z','#365372');
      path('M6 38H40V42H6Z M18 14H29 M18 19H29 M16 24H27',ink,brass);
    } else if (equip==='pendant'||equip==='collar'||equip==='charm'||equip==='ring'||equip==='bracelet') {
      path('M7 8Q24 47 41 8Q24 19 7 8Z',ink,trim);
      path('M24 23L31 31L24 43L17 31Z','#5d5552',brass);
    } else if (equip==='glove') {
      path('M15 42L6 24Q7 19 11 22L17 26L14 8Q16 4 19 8L22 20L22 5Q25 2 27 5V20L30 7Q33 4 35 8L33 22L38 14Q41 13 42 17L35 42Z','#35556e');
      path('M14 34H36 M15 38H35',null,brass);
    } else if (/аптеч|медик|бинт/i.test(name)) {
      box(15,6,18,8,2,ink);
      box(3,11,42,30,5,'#345671');
      path('M7 17H41 M7 35H41 M11 12V40 M37 12V40',null,'#699ab9');
      path('M21 18H27V23H32V29H27V34H21V29H16V23H21Z','#ff947a','#ff947a');
    } else if (/термос|бутыл|фляг/i.test(name)) {
      box(18,3,12,7,2,trim);
      path('M17 11L13 16V41Q13 44 17 44H31Q35 44 35 41V16L31 11Z','#386c8a');
      path('M13 18H35 M13 37H35 M17 22V33',null,'#a3dbf3');
      path('M29 5V8 M25 5V8 M21 5V8',null,ink);
    } else if (/трос|верёв|шнур/i.test(name)) {
      for (let i=0;i<5;i++) {
        g.beginPath();g.ellipse(17+i*3.4,23,9,16,.47,0,Math.PI*2);
        g.strokeStyle='#c5b794';g.stroke();
      }
      path('M10 15L37 29L35 33L8 19Z',ink);
      path('M36 31L40 38L37 44',null,brass);
    } else if (/коврик|спальник/i.test(name)) {
      box(4,11,39,26,8,'#4a697c');
      box(10,10,5,28,2,ink); box(29,10,5,28,2,ink);
      path('M36 13Q44 21 38 31 M39 19Q35 28 40 26',null,trim);
    } else if (/куртк|пальто|одежд/i.test(name)) {
      path('M18 7L13 10L8 13L3 34L10 36L14 23L13 42H35L34 23L38 36L45 34L40 13L30 7Z','#325f7b');
      path('M17 8L24 15L31 8L29 5H19Z',ink);
      path('M24 15V41 M16 31L21 29 M28 29L32 31 M14 19H34',null,'#87cfee');
    } else if (/фонарь/i.test(name)) {
      path('M12 5H36V13L31 20V43H17V20L12 13Z','#2e607f');
      path('M12 10H36 M16 18H32 M17 23H31 M17 39H31 M21 26V36 M26 26V36');
      box(13,5,22,4,1,brass,brass);
    } else if (/сухой|паёк|консерв/i.test(name)) {
      path('M10 6H38L36 18L38 42H10L12 19Z','#5d5552','#e6c593');
      path('M11 11H37 M11 37H37 M15 17H33V30H15Z',ink,'#d7c096');
      path('M19 21H29 M19 25H25',null,brass);
    } else if (/коробок/i.test(name)) {
      path('M7 9H35V40H7Z M35 9L41 6V36L35 40Z','#756755',brass);
      path('M12 15H30V34H12Z',ink,brass);
      path('M18 29L23 18L24 24L27 22L25 30Z',brass,brass);
    } else if (/спичк|карандаш/i.test(name)) {
      path('M9 39L35 8L39 11L13 42Z','#e7d2a4',brass);
      box(32,6,8,9,3,'#a96452','#cb9177');
    } else if (/ключ/i.test(name)) {
      path('M7 37L24 20A10 10 0 1 1 29 25L24 30H19V35H14V40H7Z','#70684f',brass);
      box(29,12,6,6,3,ink,brass);
    } else if (/очки/i.test(name)) {
      path('M3 16Q12 11 22 17H26Q36 11 45 16L42 30Q31 37 26 26H22Q17 36 6 30Z','#266886');
      path('M8 19L13 26 M13 18L16 22 M30 19L35 26 M35 18L38 22',null,trim);
    } else if (/журнал|книг|блокнот/i.test(name)) {
      box(9,5,30,38,2,'#766d54',brass);
      path('M15 5V43 M20 14H33 M20 19H29 M20 33H32',null,'#e1cc9a');
    } else {
      path('M5 13L24 5L43 13V34L24 43L5 34Z','#28516c');
      path('M5 13L24 21L43 13 M24 21V43 M15 9L34 17V25',null,trim);
    }
    return canvas;
  }

  // Coordinates use the courier's right and left, facing the viewer.
  const pins={
    pack:[81,86],bag:[125,88],vest:[84,134],belt:[113,167],pouchR:[74,173],pouchL:[126,173],
    handR:[36,221],handL:[164,221],hat:[95,25],face:[105,54],scarf:[84,76],jacket:[131,89],
    inner:[90,132],shirt:[112,143],gloveR:[37,206],gloveL:[163,206],pants:[82,238],under:[114,188],
    sockR:[82,340],sockL:[118,340],shoeR:[77,370],shoeL:[123,370],eye:[91,44],ear:[117,41],
    collar:[92,65],pendant:[108,102],badge:[79,107],charm:[122,158],watchR:[41,188],watchL:[159,188],
    braceletR:[38,197],braceletL:[162,197],ringR:[32,223],ringL:[168,223]
  };
  function mannequin(race,s){
    const mirrored=(path,style='')=>'<path '+style+' d="'+path+'"/><path '+style+' transform="translate(200) scale(-1 1)" d="'+path+'"/>';
    const side=mirrored('M78 74L59 83 52 96 48 129 43 154 36 173 32 197 47 202 57 178 61 153 67 141 72 117 74 164 69 187 68 221 74 252 73 270 70 284 76 328 72 355 65 369 64 377 84 376 91 368 89 340 94 307 91 275 95 252 100 210 100 75Z','fill="#103850"');
    const seams=mirrored('M87 73L70 86 69 116 78 151 77 179M70 95L54 100 55 124 64 126M37 178L49 183 55 157 45 150M33 193L48 197 M45 152L59 155M69 190L86 197 94 198M91 209L78 230 75 250M73 264L91 262 91 279 76 287 72 278ZM70 289L89 284 81 324 75 315M75 332L90 331M73 350H89 M68 369H86L90 365','fill="none" stroke="#5498b8" stroke-width="1"');
    const palms=mirrored('M33 200L27 214 27 226 31 230 38 223 42 212 43 221 47 216 46 203Z','fill="#1b4c66"');
    const harness=s.equipped.pack?mirrored('M77 79Q69 78 66 89L77 143 84 141 76 90 84 79Z','fill="#4286a4" stroke="#a1e2fa"'):'';
    const robot=race?.startsWith('Искус');
    const ears=race==='Айсум'?mirrored('M84 34L75 14 95 26Z','fill="#407fa0"'):'';
    const helmet=robot?'M81 31L88 24H112L119 31V51L111 64H89L81 51Z':'M82 44Q78 20 100 20Q122 20 118 44L116 55 106 64H94L84 55Z';
    const art=el('div','ld-figure');
    // All SVG fragments are fixed geometry, never item descriptions.
    art.innerHTML='<svg viewBox="0 0 200 400" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
      '<g stroke="#86d5f7" stroke-width="1.5" stroke-linejoin="round">'+side+
      '<path d="M88 58H112L114 69 130 82 128 120 122 163 129 186 100 203 71 186 78 163 72 120 70 82 86 69Z" fill="#163f58"/>'+palms+seams+
      '<path d="M73 90L100 105 127 90M78 163H122L125 177H75Z M100 105V162M88 169H112" stroke="#5b97b8"/>'+
      '<path d="M89 66L73 72 69 82 100 97 131 82 127 72 111 66 100 75Z" fill="#295571"/>'+ears+
      '<path d="'+helmet+'" fill="#254f69"/><path d="M83 38H117L114 49 103 51H91L85 48Z" fill="#071d2b" stroke="#6bcaef"/>'+
      '<path d="M88 42H111" stroke="#bcf7ff"/>'+harness+
      (s.equipped.bag?'<path d="M123 80L72 164 77 170 130 82Z" fill="#4182a7"/>':'')+
      (s.equipped.pouchR?'<path d="M66 159L83 164 81 184 64 180Z" fill="#467e99"/>':'')+
      (s.equipped.pouchL?'<path d="M134 159L117 164 119 184 136 180Z" fill="#467e99"/>':'')+
      (robot?mirrored('M60 139L42 140M70 270H91M78 317H90','stroke="#93e5ff" stroke-width="4"'):'')+
      '</g></svg>';
    return art;
  }
  function mount(container,value,options={}){
    const editable=!!options.editable,canMove=editable||!!options.canMove;
    const state=el('div','ppk-load ld24'+(editable?' ld-admin':''));
    const layout=el('div','ld-layout'),left=el('div','ld-rig'),center=el('div','ld-hold'),shop=el('div','ld-shop');
    const notice=el('div','ld-alert');
    notice.setAttribute('role','status');
    layout.append(left,center,shop);
    state.append(layout,notice);
    container.replaceChildren(state);
    let inv=model.upgrade(structuredClone(value||model.empty()));
    let observer,stats,layer=0,selected='',target='',rotate=false,drag,market,timeout;
    const current=()=>inv.items.find(i=>i.id===selected);
    function report(text,error=true){
      clearTimeout(timeout);
      notice.textContent=text;
      notice.classList.toggle('ld-error',error);
      timeout=setTimeout(()=>notice.textContent='',error?4600:2100);
    }
    const error=model.validate(inv);
    if(error){
      notice.textContent=error;
      return {getValue:()=>structuredClone(inv),destroy:()=>state.remove()};
    }
    stats=model.measure(inv);
    function drawShop(){
      market?.destroy?.();
      market=window.PPKMarket?.mount(shop,inv,{editable,canMove,pictogram,onTake:options.onTake,
        onChange:next=>change({inventory:next},selected,'',true)});
    }
    function change(out,id='',message='',marketEdit=false){
      if(!marketEdit&&shop.querySelector('.load-fields'))return report('Сначала завершите изменения на поле мастера.');
      if(!out.inventory)return report(out.error);
      const issue=model.validate(out.inventory);
      if(issue)return report(issue);
      inv=out.inventory;
      stats=model.measure(inv);
      selected=id;
      target='';
      rotate=!!current()?.rot;
      draw();
      drawShop();
      if(message)report(message,false);
      options.onChange?.(structuredClone(inv));
    }
    function move(i,slot,pos=null,rot=i.rot){
      if(!canMove)return;
      const out=model.place(inv,{...i,rot},slot,pos);
      if(out.inventory&&slot!=='main'&&slot!=='outer')layer=layers.findIndex(([,keys])=>keys.includes(slot));
      change(out,i.id);
    }
    function revealInfo(){
      if(state.clientWidth<=660){
        const read=center.querySelector('.ld-readout');
        if(read)read.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }
    }
    function choose(i){
      target='';
      selected=selected===i.id?'':i.id;
      rotate=i.rot;
      draw();if(selected)revealInfo();
    }
    function rotateItem(i){
      if(!canMove||i.slot!=='main'||i.w===i.h)return;
      const next=model.place(inv,{...i,rot:!i.rot},'main',{x:i.x,y:i.y});
      if(!next.inventory){
        selected=i.id;rotate=!i.rot;draw();report('Выберите свободное место для поворота.',false);
      }else change(next,i.id);
    }
    function equipSlot(i){
      const type=i.equip?.split('.')[0]||'hand';
      const valid=Object.keys(slotList).filter(k=>slotList[k][1]===type&&model.canWear(i,k));
      return valid.find(k=>!stats.equipped[k])||valid[0];
    }
    function title(i){return i.name+(i.qty>1?' ×'+i.qty:'');}
    const shortNames=new Map([
      ['Маршрутный рюкзак','Маршрутный'],['Городской рюкзак','Городской'],['Полярный рюкзак','Полярный'],
      ['Курьерская сумка','Курьерская'],['Дорожная сумка','Дорожная'],['Поясной подсумок','Поясной'],
      ['Универсальный подсумок','Универс.'],['Полевой подсумок','Полевой'],['Спальный коврик','Коврик'],
      ['Шерстяной носок','Шерстяной'],['Полосатый носок','Полосатый'],['Тёплая куртка','Тёплая'],
      ['Моток троса','Трос'],['Сухой паёк','Паёк'],['Флисовая шапка','Флисовая'],['Защитные очки','Защитные']
    ]);
    function slotTitle(key,x){
      if(key!=='outer')return labels[key];
      return 'Стропа '+(x%2===0?'П':'Л')+(stats.hooks>2?' '+(Math.floor(x/2)+1):'');
    }
    function setDrop(node,slot,x=0,y=0){
      node.dataset.dest=slot;
      node.dataset.x=x;
      node.dataset.y=y;
    }
    function pointerTarget(event,i,offset){
      const at=document.elementFromPoint(event.clientX,event.clientY);
      if(!at||!state.contains(at))return;
      const grid=at.closest('.ld-grid');
      if(grid){
        const r=grid.getBoundingClientRect();
        const x=Math.floor((event.clientX-r.left)/r.width*stats.cols)-(offset?.x||0);
        const y=Math.floor((event.clientY-r.top)/r.height*stats.rows)-(offset?.y||0);
        return {slot:'main',x,y};
      }
      const node=at.closest('[data-dest]');
      if(node)return {slot:node.dataset.dest,x:+node.dataset.x,y:0};
    }
    function clearMarks(){
      layout.querySelectorAll('.ld-over,.ld-blocked').forEach(n=>n.classList.remove('ld-over','ld-blocked'));
    }
    function preview(i,p){
      clearMarks();
      if(!p||!canMove)return;
      const [w,h]=size(i);
      const blocked=p.slot==='main'&&(p.x<0||p.y<0||p.x+w>stats.cols||p.y+h>stats.rows)||
        !model.place(inv,i,p.slot,{x:p.x,y:p.y}).inventory;
      const cls=blocked?'ld-blocked':'ld-over';
      if(p.slot!=='main'){
        left.querySelector('[data-dest="'+p.slot+'"][data-x="'+p.x+'"]')?.classList.add(cls);return;
      }
      for(let y=p.y;y<p.y+h;y++)for(let x=p.x;x<p.x+w;x++){
        center.querySelector('.ld-cell[data-x="'+x+'"][data-y="'+y+'"]')?.classList.add(cls);
      }
    }
    function wire(node,i){
      node.dataset.item=i.id;
      node.classList.toggle('ld-selected',i.id===selected);
      node.setAttribute('aria-pressed',String(i.id===selected));
      node.addEventListener('pointerenter',e=>{if(!drag)clearMarks();if(!selected&&!target&&!drag&&e.pointerType!=='touch')readout(i,true);});
      node.addEventListener('pointerleave',()=>{if(!selected&&!target&&!drag)readout();});
      if(!canMove)return;
      node.addEventListener('contextmenu',e=>{e.preventDefault();rotateItem(i);});
      node.addEventListener('pointerdown',e=>{
        if(e.button!==0||!e.isPrimary||drag)return;
        const r=node.getBoundingClientRect(),[w,h]=size(i);
        const offset=i.slot==='main'?{x:Math.floor((e.clientX-r.left)/r.width*w),y:Math.floor((e.clientY-r.top)/r.height*h)}:{x:0,y:0};
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,node,offset,i};
        node.setPointerCapture(e.pointerId);
      });
    }
    function endDrag(){
      if(!drag)return;
      drag.node.classList.remove('ld-drag');
      clearTimeout(drag.timer);drag.ghost?.remove();
      clearMarks();
      drag=null;
    }
    state.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!drag.ghost){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        const ghost=drag.ghost=el('div','ld-ghost');
        ghost.append(pictogram(drag.i.name,drag.i.equip),el('span','',drag.i.name));
        state.append(ghost);drag.node.classList.add('ld-drag');
      }
      const bounds=state.getBoundingClientRect();
      drag.ghost.style.transform='translate('+(e.clientX-bounds.left)+'px,'+(e.clientY-bounds.top+state.scrollTop)+'px)';
      const tab=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ld-layer');
      if(drag.tab!==tab){
        clearTimeout(drag.timer);drag.tab=tab;
        if(tab&&drag.i.slot==='main'&&tab.getAttribute('aria-pressed')!=='true'){
          const idx=Array.from(left.querySelectorAll('.ld-layer')).indexOf(tab);
          if(idx>=0)drag.timer=setTimeout(()=>{if(drag){layer=idx;body();}},300);
        }
      }
      const p=pointerTarget(e,drag.i,drag.offset);
      if(p?.slot!==drag.at?.slot||p?.x!==drag.at?.x||p?.y!==drag.at?.y){
        drag.at=p;preview(drag.i,p);
      }
    });
    let suppress=false;
    state.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {ghost,i,offset}=drag;
      endDrag();
      if(!ghost)return;
      suppress=true;setTimeout(()=>suppress=false,0);
      const p=pointerTarget(e,i,offset);
      if(p)move(i,p.slot,{x:p.x,y:p.y});
    });
    state.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();e.preventDefault();}},true);
    state.addEventListener('pointercancel',endDrag);
    state.addEventListener('lostpointercapture',endDrag);
    function slotButton(key,x,i){
      const name=slotTitle(key,x);
      const slot=button('',()=>{
        const held=current();
        if(held&&held.id!==i?.id&&canMove&&(key==='outer'||model.canWear(held,key))&&!i)return move(held,key,{x,y:0});
        if(i)return choose(i);
        target=target===key+':'+x?'':key+':'+x;
        selected='';draw();if(target)revealInfo();
      },'ld-slot');
      setDrop(slot,key,x);
      const hinted=current()&&canMove&&!i&&(key==='outer'||model.canWear(current(),key));
      slot.classList.toggle('ld-fit',!!hinted);
      const count=bags[i?.equip]?.[1];
      slot.append(el('span','ld-slot-label',key==='hat'?'Голова':key==='handL'?'Рука Л':key==='handR'?'Рука П':name),el('span','ld-slot-val',i?(shortNames.get(i.name)||i.name):(hinted?'Положить':'—')));
      if(count)slot.append(el('span','ld-gain','+'+count));
      slot.title=name+(i?' · '+i.name:'');
      slot.setAttribute('aria-label',slot.title);
      if(i){
        slot.classList.add('ld-filled');
        wire(slot,i);
      }else slot.classList.toggle('ld-selected',target===key+':'+x);
      return slot;
    }
    function body(){
      const bar=el('div','ld-tabs'),wrap=el('div','ld-mannequin');
      layers.forEach(([label,keys],index)=>{
        const tab=button(label,()=>{layer=index;target='';draw();},'ld-layer');
        tab.setAttribute('aria-pressed',String(layer===index));
        if(current()?.slot==='main'&&keys.some(k=>slotList[k][1]===current().equip.split('.')[0]))tab.classList.add('ld-fit');
        bar.append(tab);
      });
      const dial=el('div','ld-dial');
      wrap.append(dial,mannequin(options.race,stats));
      const keys=layers[layer][1].slice();
      if(layer===0)keys.splice(2,0,...Array(stats.hooks).fill('outer'));
      const rows=keys.length/2,step=(layer===1?86:78)/(rows-1);
      const links=el('div','ld-links');
      const guides=[];
      keys.forEach((key,n)=>{
        const side=n%2,index=key==='outer'?n-2:0;
        const y=(layer===1?7:10)+step*Math.floor(n/2);
        const [tx,ty]=key==='outer'?[side?142:58,112+Math.floor(index/2)*18]:pins[key];
        const from=side?72:28;
        const item=key==='outer'?stats.outer[index]:stats.equipped[key];
        const slot=slotButton(key,index,item);
        slot.style.top=y+'%';
        slot.classList.add(side?'ld-port-l':'ld-port-r');
        wrap.append(slot);
        const active=!!(item&&item.id===selected);
        const color=active?'#e7fbff':item?'#79c5e1':'#41637a';
        guides.push({from,side,y,tx,ty,active,color});
      });
      // Match the SVG's xMidYMid viewport, including letterboxing at narrow sizes.
      observer?.disconnect();
      observer=new ResizeObserver(([entry])=>{
        const {width:w,height:h}=entry.contentRect;
        if(!w||!h)return;
        const scale=Math.min(w*.57/200,h/400);
        let paths='';
        for(const {from,side,y,tx,ty,active,color} of guides){
          const x2=50+(tx-100)*scale*100/w,y2=50+(ty-200)*scale*100/h;
          paths+='<path d="M'+from+' '+y+'h'+(side?-3:3)+' L'+x2+' '+y2+'" fill="none" stroke="'+color+'" stroke-width="1" vector-effect="non-scaling-stroke"/><circle cx="'+x2+'" cy="'+y2+'" r="'+(active?1.15:.66)+'" fill="'+color+'"/>';
        }
        links.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">'+paths+'</svg>';
      });
      observer.observe(wrap);
      wrap.append(links);
      const base=el('div','ld-rig-foot');
      base.append(el('span','','ПР'),el('span','','Крепления  '+stats.outer.filter(Boolean).length+' / '+stats.hooks),el('span','','ЛВ'));
      left.replaceChildren(bar,wrap,base);
    }
    function meter(){
      const bar=el('div','ld-meter');
      const weight=el('div','ld-weight');
      weight.append(el('span','',kg(stats.total)),el('span','',' / '+kg(inv.limit)));
      const fill=el('div','ld-scale');
      fill.style.setProperty('--pct',Math.min(stats.total/inv.limit*100,100)+'%');
      if(stats.total>inv.limit*.85)fill.classList.add('ld-heavy');
      const tally=el('div','ld-count');
      const used=new Set();
      for(const i of stats.packed){
        const [w,h]=size(i);
        for(let x=i.x;x<i.x+w;x++)for(let y=i.y;y<i.y+h;y++)used.add(y*stats.cols+x);
      }
      tally.append(el('span','','Свободно '),el('b','',String(stats.count-used.size)),el('span','',' / '+stats.count));
      bar.append(weight,tally,fill);
      return bar;
    }
    function grid(){
      const panel=el('div','ld-matrix'),board=el('div','ld-grid');
      board.style.setProperty('--cols',stats.cols);
      board.classList.toggle('ld-huge',stats.rows>9);
      board.style.setProperty('--rows',stats.rows);
      board.style.aspectRatio=stats.cols+'/'+stats.rows;
      board.setAttribute('aria-label','Инвентарь · '+stats.count+' ячеек');
      const groups=new Map();
      for(const i of stats.packed){
        const k=i.y*stats.cols+i.x;
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(i);
      }
      for(let n=0;n<stats.rows*stats.cols;n++){
        const x=n%stats.cols,y=Math.floor(n/stats.cols);
        const item=current();
        const cell=button('',()=>{if(item&&canMove)move(item,'main',{x,y},rotate);},'ld-cell');
        cell.setAttribute('aria-label','Ячейка '+(x+1)+', ряд '+(y+1));
        cell.style.gridArea=(y+1)+'/'+(x+1);
        setDrop(cell,'main',x,y);
        cell.classList.toggle('ld-locked',n>=stats.count);
        cell.classList.toggle('ld-occupied',stats.packed.some(o=>{
          const [w,h]=size(o);
          return x>=o.x&&x<o.x+w&&y>=o.y&&y<o.y+h;
        }));
        cell.disabled=!canMove||!item||n>=stats.count;
        if(!cell.disabled){
          const progress=()=>{if(!drag)preview({...item,rot:rotate},{slot:'main',x,y});};
          cell.addEventListener('pointerenter',progress);
          cell.addEventListener('focus',progress);
          cell.addEventListener('blur',clearMarks);
        }
        board.append(cell);
      }
      board.addEventListener('pointerleave',()=>{if(!drag)clearMarks();});
      for(const group of groups.values()){
        const i=group.find(j=>j.id===selected)||group[0];
        const [w,h]=size(i);
        const tile=button('',()=>choose(i),'ld-tile');
        tile.style.gridArea=(i.y+1)+' / '+(i.x+1)+' / span '+h+' / span '+w;
        tile.title=group.map(title).join(' · ');
        tile.setAttribute('aria-label',tile.title);
        tile.classList.toggle('ld-stack',group.length>1);
        if(h===1&&w>=4)tile.classList.add('ld-long');
        const icon=pictogram(i.name,i.equip);
        if(i.rot&&!tile.classList.contains('ld-long'))icon.classList.add('ld-turned');
        tile.append(icon);
        if(h>1&&w>1||h===1&&w>=4){
          const caption=i.name==='Тёплая куртка'?'Куртка':w===2?shortNames.get(i.name)||i.name:i.name;
          tile.append(el('span','ld-item-name',caption));
          tile.classList.add('ld-labelled');
        }
        if(group.length>1||i.qty>1)tile.append(el('span','ld-qty',group.length>1?'+'+(group.length-1):'×'+i.qty));
        if(w*h===1){
          const line=el('i','ld-fill');
          line.style.width=group.reduce((sum,z)=>sum+volume(z),0)/model.unit*100+'%';
          tile.append(line);
        }
        wire(tile,i);board.append(tile);
      }
      panel.append(board);
      return panel;
    }
    function readout(i=current(),hover=false){
      const read=center.querySelector('.ld-readout');
      if(!read)return;
      read.replaceChildren();
      const bar=el('div','ld-actions');
      if(!i&&target){
        const [key,x]=target.split(':');
        const possible=stats.packed.filter(o=>key==='outer'||model.canWear(o,key));
        read.append(el('strong','',slotTitle(key,+x)));
        if(possible.length){
          const list=el('select','ld-choice');
          for(const o of possible)list.add(new Option(title(o),o.id));
          bar.append(list,action('Надеть',()=>move(possible.find(o=>o.id===list.value),key,{x:+x,y:0}),'ld-apply'));
        }else read.append(el('span','ld-meta','Подходящих вещей нет.'));
        if(editable)bar.append(action('Выдать',()=>itemEditor(null,key,+x)));
        bar.append(action('Отмена',()=>{target='';draw();}));
        read.append(bar);return;
      }
      if(!i){
        read.append(el('div','ld-caption',volumeText(stats.ml)+' / '+volumeText(stats.count*model.unit)+'  ·  '+stats.packed.length+' поз.'));
        if(canMove){
          const help=el('span','ld-meta');
          help.append(el('span','ld-pointer-help','Перетащить  ·  ПКМ повернуть'),el('span','ld-touch-help','Нажмите на вещь, затем на ячейку.'));
          read.append(help);
        }
        if(stats.reserve.length){
          const missing=el('select','ld-choice');
          for(const r of stats.reserve)missing.add(new Option(title(r),r.id));
          bar.append(el('span','','Старая укладка'),missing,action('Открыть',()=>choose(stats.reserve.find(k=>k.id===missing.value))));
        }
        if(canMove)bar.append(action('Уложить',()=>change(model.repack(inv),'','Вещи уложены.')));
        if(editable)bar.append(action('Предел веса',limitEditor),action('+ Выдать',()=>itemEditor(null),'ld-apply'));
        if(bar.childElementCount)read.append(bar);
        return;
      }
      const top=el('div','ld-caption'),name=el('strong','',title(i));
      top.append(name);
      const bag=bags[i.equip];
      if(bag)top.append(el('span','ld-meta','+'+bag[1]+' яч.'+(bag[2]?' · '+bag[2]+' стр.':'')));
      if(i.slot==='main'){
        const group=stats.packed.filter(o=>o.x===i.x&&o.y===i.y);
        if(group.length>1&&!hover){
          const k=group.indexOf(i);
          top.append(action((k+1)+' / '+group.length+' →',()=>choose(group[(k+1)%group.length]),'ld-next'));
        }
      }
      read.append(top,el('div','ld-meta',[weightText(mass(i)),volumeText(volume(i)),size({...i,rot:hover?i.rot:rotate}).join('×'),
        i.equip&&!bag?model.equipLabels[i.equip]:''].filter(Boolean).join(' · ')));
      if(i.note)read.append(el('div','ld-note',i.note));
      if(hover)return;
      if(canMove){
        if(i.slot==='main'){
          const slot=equipSlot(i);
          if(slot)bar.append(action(i.equip&&i.equip!=='hand'?'Надеть':'В руку',()=>move(i,slot),'ld-apply'));
          if(i.w!==i.h)bar.append(action('Повернуть',()=>rotateItem(i)));
          if(Math.max(i.w,i.h)>=4&&stats.hooks){
            const x=Array.from({length:stats.hooks},(_,n)=>n).find(n=>!stats.outer[n]);
            if(x!==undefined)bar.append(action('На стропу',()=>move(i,'outer',{x,y:0})));
          }
        }else bar.append(action(i.slot==='reserve'?'Уложить':'Снять',()=>move(i,'main'),'ld-apply'));
        if(editable)bar.append(action('Изменить',()=>itemEditor(i)),action('Убрать',()=>{
          bar.replaceChildren(el('span','','Убрать «'+i.name+'»?'),
            action('Да',()=>{
              const next={...inv,items:inv.items.filter(j=>j.id!==i.id)};
              change(model.validate(next)?model.repack(next):{inventory:next});
            },'ld-danger'),action('Нет',()=>readout()));
        },'ld-danger'));
      }
      bar.append(action('Сбросить выбор',()=>choose(i),'ld-clear'));
      read.append(bar);
    }
    function openEditor(heading){
      if(shop.querySelector('.load-fields')){report('Сначала завершите изменения на поле мастера.');return;}
      const edit=el('div','ld-edit load-fields');
      edit.append(el('strong','',heading));
      left.hidden=center.hidden=true;
      layout.prepend(edit);shop.inert=true;
      return edit;
    }
    function limitEditor(){
      const edit=openEditor('Предел переносимого веса');
      if(!edit)return;
      const limit=number(inv.limit/1000,.1,250,.001);
      const controls=el('div','ld-actions');
      controls.append(action('Применить',()=>{
        if(limit.reportValidity())change({inventory:{...inv,limit:Math.round(limit.valueAsNumber*1000)}});
      },'ld-apply'),action('Отмена',draw));
      edit.append(option('Вес, кг',limit),el('div','ld-meta','Сейчас '+kg(stats.total)),controls);
      limit.focus();
    }
    function itemEditor(i,slot='',x=0){
      const edit=openEditor(i?'Редактирование вещи':'Выдача вещи');
      if(!edit)return;
      const place=el('select');
      const presets=el('select');
      const type=el('select');
      type.add(new Option('Обычный предмет',''));
      for(const [key,name] of Object.entries(model.equipLabels))type.add(new Option(name,key));
      const name=el('input');
      Object.assign(name,{type:'text',required:true,maxLength:70,value:i?.name||''});
      const note=el('textarea');
      Object.assign(note,{rows:2,maxLength:450,value:i?.note||''});
      const qty=number(i?.qty??1,1,9999),grams=number(i?.grams??100,.01,250000,.01);
      const ml=number(i?.ml??100,.01,250000,.01),w=number(i?.w??1,1,10),h=number(i?.h??1,1,10);
      let destination=slot?slot+':'+x:i&&i.slot!=='reserve'?i.slot+':'+(i.slot==='outer'?i.x:0):'main:0';
      type.value=i?.equip||'';
      if(slotList[slot]){
        const kind=slotList[slot][1];
        type.value=Object.keys(model.equipLabels).find(k=>k.split('.')[0]===kind)||'';
      }
      const summary=el('div','ld-meta');
      function sample(p){
        name.value=p.name;grams.value=p.grams;ml.value=p.ml;w.value=p.w;h.value=p.h;qty.value=1;type.value=p.equip;
      }
      function refresh(){
        place.replaceChildren(new Option('В сетке','main:0'));
        qty.disabled=!!type.value;
        if(qty.disabled)qty.value=1;
        const test={equip:type.value,qty:qty.valueAsNumber};
        for(const key of Object.keys(slotList))if(model.canWear(test,key)){
          const used=stats.equipped[key];
          place.add(new Option(labels[key]+(used&&used!==i?' · заменить':'') ,key+':0'));
        }
        for(let n=0;n<stats.hooks;n++)place.add(new Option(slotTitle('outer',n)+(stats.outer[n]&&stats.outer[n]!==i?' · заменить':''),'outer:'+n));
        place.value=destination;
        if(!place.value)place.value='main:0';
        const g=grams.valueAsNumber*qty.valueAsNumber,v=ml.valueAsNumber*qty.valueAsNumber;
        summary.textContent=Number.isFinite(g+v)?weightText(g)+' · '+volumeText(v)+' · минимум ячеек по объёму '+Math.ceil(v/model.unit):'';
      }
      presets.add(new Option('Свой предмет',''));
      model.templates.forEach((p,k)=>presets.add(new Option(p.name,String(k))));
      presets.addEventListener('change',()=>{
        if(presets.value!=='')sample(model.templates[+presets.value]);
        refresh();
      });
      place.addEventListener('change',()=>destination=place.value);
      type.addEventListener('change',()=>{
        if(!name.value.trim()&&bags[type.value])sample(model.templates.find(p=>p.equip===type.value));
        refresh();
      });
      for(const input of [qty,ml,grams])input.addEventListener('input',refresh);
      if(!i&&slot&&type.value){
        const p=model.templates.find(t=>t.equip===type.value);
        if(p)sample(p);
      }
      refresh();
      const fields=el('div','ld-fields');
      fields.append(option('Шаблон',presets),option('Название',name),
        option('Тип экипировки',type),option('Положение',place),option('Вес штуки, г',grams),
        option('Объём штуки, мл',ml),option('Ширина',w),option('Высота',h),option('Количество',qty),summary);
      const actions=el('div','ld-actions');
      function save(){
        for(const field of [name,grams,ml,qty,w,h])if(!field.reportValidity())return;
        const [where,index]=place.value.split(':');
        const item={id:i?.id||crypto.randomUUID(),name:name.value.trim(),qty:qty.valueAsNumber,equip:type.value,
          note:note.value.trim(),w:w.valueAsNumber,h:h.valueAsNumber,grams:grams.valueAsNumber,ml:ml.valueAsNumber,rot:i?.rot||false};
        let result=where==='main'&&i?.slot==='main'?model.place(inv,item,'main',{x:i.x,y:i.y}):null;
        if(!result?.inventory)result=model.place(inv,item,where,where==='main'?null:{x:+index,y:0});
        if(result.inventory&&where!=='main'&&where!=='outer')layer=layers.findIndex(([,keys])=>keys.includes(where));
        change(result,'',i?'Вещь изменена.':'Вещь выдана.');
      }
      actions.append(action(i?'Применить':'Выдать',save,'ld-apply'),action('Отмена',draw));
      edit.append(fields,option('Описание',note),actions);
      name.focus({preventScroll:true});
      edit.scrollIntoView({block:'nearest'});
    }
    function draw(){
      endDrag();
      layout.querySelector('.ld-edit')?.remove();
      left.hidden=center.hidden=shop.inert=false;
      clearTimeout(timeout);notice.textContent='';
      body();
      center.replaceChildren(meter(),grid(),el('div','ld-readout'));
      readout();
    }
    state.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&e.target.tagName==='INPUT')e.preventDefault();
      if(e.target.matches('input,textarea,select'))return;
      if(e.code==='KeyR'&&current())rotateItem(current());
      if(e.key==='Escape'&&(selected||target)){selected=target='';draw();e.stopPropagation();}
    });
    draw();drawShop();
    return {getValue:()=>structuredClone(inv),destroy:()=>{observer?.disconnect();endDrag();clearTimeout(timeout);market?.destroy?.();state.remove();}};
  }
  window.PPKInventory={mount,empty:model.empty,demo:model.demo,validate:model.validate};
})();

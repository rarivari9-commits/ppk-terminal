(() => {
  'use strict';
  const model=window.PPKInventoryModel;
  const {labels,types,gearSlots,volume,mass,size}=model;
  const slotNames={pack:'Рюкзак',bag:'Сумка',left:'Левый',right:'Правый',outer:'Стропы',pouch1:'Подсумок 1',pouch2:'Подсумок 2'};
  const templates=[
    ['Спичка',.1,.35,1,1],['Коробок спичек',12,32,1,1],['Аптечка',760,2450,3,2],
    ['Термос',1150,1440,1,3],['Фляга',850,960,1,2],['Сухой паёк',480,790,2,1],
    ['Фонарь',320,570,1,2],['Полевой журнал',230,420,2,1],['Карандаш',8,14,1,1],
    ['Тёплая куртка',1100,2570,3,2],['Моток троса',1300,1750,2,2],['Спальный коврик',640,5100,6,2]
  ];
  const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const kg=n=>format.format(n/1000)+' кг';
  const weightText=n=>n<1000?format.format(n)+' г':kg(n);
  const volumeText=n=>n<1000?format.format(n)+' мл':format.format(n/1000)+' л';
  function el(tag,css='',text) {
    const node=document.createElement(tag);
    if (css) node.className=css;
    if (text!==undefined) node.textContent=text;
    return node;
  }
  function button(label,fn,css='') {
    const node=el('button',css,label);
    node.type='button';
    node.addEventListener('click',fn);
    return node;
  }
  function option(label,control) {
    const row=el('label','load-field',label);
    row.append(control);
    return row;
  }
  function number(value,min,max,step=1) {
    const field=el('input');
    Object.assign(field,{type:'number',inputMode:step<1?'decimal':'numeric',min,max,step,value,required:true});
    return field;
  }
  // Instrument-style inventory pictograms share one 48-unit drawing space.
  function pictogram(name) {
    const canvas=el('canvas','load-symbol');
    canvas.width=144; canvas.height=144;
    canvas.setAttribute('aria-hidden','true');
    const g=canvas.getContext('2d');
    if (!g) return canvas;
    g.scale(3,3);
    g.strokeStyle='#c5d8cc'; g.fillStyle='#324e4c'; g.lineWidth=1.5;
    g.lineJoin='round'; g.lineCap='round';
    const ink='#203838', trim='#94b3a5', brass='#eac382';
    function path(d,color,edge) {
      const shape=new Path2D(d);
      if (color) {g.fillStyle=color;g.fill(shape);}
      g.strokeStyle=edge || '#c5d8cc';
      g.stroke(shape);
    }
    function box(x,y,w,h,r,fill,edge) {
      g.beginPath(); g.roundRect(x,y,w,h,r);
      g.fillStyle=fill;g.fill();
      g.strokeStyle=edge || '#c5d8cc';g.stroke();
    }
    if (/аптеч|медик|бинт/i.test(name)) {
      box(15,6,18,8,2,ink);
      box(3,11,42,30,5,'#4e6258');
      path('M7 17H41 M7 35H41 M11 12V40 M37 12V40',null,'#79968a');
      path('M21 18H27V23H32V29H27V34H21V29H16V23H21Z','#f0b18c','#f0b18c');
    } else if (/термос|бутыл|фляг/i.test(name)) {
      box(18,3,12,7,2,trim);
      path('M17 11L13 16V41Q13 44 17 44H31Q35 44 35 41V16L31 11Z','#56716c');
      path('M13 18H35 M13 37H35 M17 22V33',null,'#bae1cd');
      path('M29 5V8 M25 5V8 M21 5V8',null,ink);
    } else if (/трос|верёв|шнур/i.test(name)) {
      for (let i=0;i<5;i++) {
        g.beginPath();g.ellipse(17+i*3.4,23,9,16,.47,0,Math.PI*2);
        g.strokeStyle='#c5b794';g.stroke();
      }
      path('M10 15L37 29L35 33L8 19Z',ink);
      path('M36 31L40 38L37 44',null,brass);
    } else if (/коврик|спальник/i.test(name)) {
      box(4,11,39,26,8,'#64776b');
      box(10,10,5,28,2,ink); box(29,10,5,28,2,ink);
      path('M36 13Q44 21 38 31 M39 19Q35 28 40 26',null,trim);
    } else if (/куртк|пальто|одежд/i.test(name)) {
      path('M18 7L13 10L8 13L3 34L10 36L14 23L13 42H35L34 23L38 36L45 34L40 13L30 7Z','#606c63');
      path('M17 8L24 15L31 8L29 5H19Z',ink);
      path('M24 15V41 M16 31L21 29 M28 29L32 31 M14 19H34',null,'#b7c8b8');
    } else if (/фонарь/i.test(name)) {
      path('M12 5H36V13L31 20V43H17V20L12 13Z','#3c5550');
      path('M12 10H36 M16 18H32 M17 23H31 M17 39H31 M21 26V36 M26 26V36');
      box(13,5,22,4,1,brass,brass);
    } else if (/сухой|паёк|консерв/i.test(name)) {
      path('M10 6H38L36 18L38 42H10L12 19Z','#807250','#e0ce9e');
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
      path('M3 16Q12 11 22 17H26Q36 11 45 16L42 30Q31 37 26 26H22Q17 36 6 30Z','#435b57');
      path('M8 19L13 26 M13 18L16 22 M30 19L35 26 M35 18L38 22',null,trim);
    } else if (/журнал|книг|блокнот/i.test(name)) {
      box(9,5,30,38,2,'#766d54',brass);
      path('M15 5V43 M20 14H33 M20 19H29 M20 33H32',null,'#e1cc9a');
    } else {
      path('M5 13L24 5L43 13V34L24 43L5 34Z','#314b49');
      path('M5 13L24 21L43 13 M24 21V43 M15 9L34 17V25',null,trim);
    }
    return canvas;
  }

  function mount(container,value,options={}) {
    const editable=!!options.editable;
    const canMove=editable || !!options.canMove;
    const state=el('div','ppk-load');
    const main=el('div','load-main');
    const notice=el('div','load-notice');
    notice.setAttribute('role','status');
    state.append(main,notice);
    container.replaceChildren(state);
    let inv=structuredClone(value || model.empty());
    const broken=model.validate(inv);
    if (broken) {
      notice.textContent=broken;
      return {getValue:()=>structuredClone(inv),destroy:()=>state.remove()};
    }
    let slotKey=Object.keys(model.measure(inv).slots)[0];
    let selected='', moving=false, rotate=false, dragId='';
    const currentItem=()=>inv.items.find(item=>item.id===selected);
    const reveal=node=>node.scrollIntoView({block:'nearest',inline:'nearest'});
    function report(message,error=true) {
      notice.textContent=message;
      notice.classList.toggle('load-error',error);
      if (message && error) reveal(notice);
    }
    function change(next,slot,id,message='') {
      const invalid=model.validate(next);
      if (invalid) return report(invalid);
      inv=next;
      slotKey=slot;selected=id;moving=false;
      draw();
      if (message) report(message,false);
      options.onChange?.(structuredClone(inv));
    }
    function choose(item) {
      selected=selected===item.id?'':item.id;
      moving=false;
      draw();
      if (selected) reveal(main.querySelector('.load-detail'));
    }
    function transfer(position) {
      const item=currentItem();
      if (!item || !canMove) return;
      const result=model.place(inv,{...item,rot:rotate},slotKey,position);
      if (result.error) return report(result.error);
      change(result.inventory,slotKey,item.id,'Перемещено · '+labels[slotKey]);
    }
    function statsHeader(stats) {
      const head=el('div','load-head');
      const counter=el('div','load-weight');
      counter.append(el('span','','Общий вес'),el('b','',kg(stats.total)),el('span','','/ '+kg(inv.limit)));
      const bar=el('div','load-bar');
      bar.style.setProperty('--load-used',Math.min(100,stats.total/inv.limit*100)+'%');
      if (stats.total>inv.limit*.85) bar.classList.add('load-heavy');
      head.append(counter);
      if (editable) head.append(button('Снаряжение',gearEditor,'load-action'));
      main.append(head,bar);
    }
    function slotNav(stats) {
      const nav=el('div','load-nav');
      for (const [key,slot] of Object.entries(stats.slots)) {
        const name=key==='left' || key==='right'?slotNames[key]+' карман':slotNames[key];
        const control=button('',()=>{
          slotKey=key;
          if (!moving) selected='';
          draw();
        },'load-tab');
        control.setAttribute('aria-pressed',String(key===slotKey));
        control.title=labels[key]+' · '+slot.name+' · '+volumeText(slot.maxMl);
        control.append(el('span','',name),el('small','',key==='outer'?
          slot.items.length+' / '+slot.cols : volumeText(slot.maxMl)));
        if (canMove && key!==slotKey) {
          control.addEventListener('dragover',event=>{
            if (!dragId) return;
            event.preventDefault();
            event.dataTransfer.dropEffect='move';
            control.classList.add('load-over');
          });
          control.addEventListener('dragleave',()=>control.classList.remove('load-over'));
          control.addEventListener('drop',event=>{
            control.classList.remove('load-over');
            if (!dragId) return;
            event.preventDefault();
            const item=inv.items.find(i=>i.id===dragId);
            dragId='';
            const result=model.place(inv,item,key);
            if (result.error) return report(result.error);
            change(result.inventory,key,item.id,'Перемещено · '+labels[key]);
          });
        }
        nav.append(control);
      }
      main.append(nav);
    }
    function gridFor(slot) {
      const grid=el('div','load-grid');
      const maxCell=slotKey==='outer'?86:48;
      grid.style.setProperty('--load-cols',slot.cols);
      grid.style.setProperty('--load-rows',slot.rows);
      grid.style.maxWidth=slot.cols*maxCell+'px';
      grid.style.aspectRatio=slot.cols+'/'+slot.rows;
      grid.setAttribute('aria-label',labels[slotKey]);
      const byCell=new Map();
      for (const item of slot.items) {
        const key=item.x+':'+item.y;
        if (!byCell.has(key)) byCell.set(key,[]);
        byCell.get(key).push(item);
      }
      const coords=event=>{
        const rect=grid.getBoundingClientRect();
        return {
          x:Math.floor((event.clientX-rect.left)*slot.cols/rect.width),
          y:Math.floor((event.clientY-rect.top)*slot.rows/rect.height)
        };
      };
      const clearPreview=()=>grid.querySelectorAll('.load-over').forEach(cell=>cell.classList.remove('load-over','load-bad'));
      function preview(item,position) {
        clearPreview();
        const [width,height]=size({...item,slot:slotKey});
        const invalid=!model.place(inv,item,slotKey,position).inventory;
        for (let x=position.x;x<position.x+width;x++) for (let y=position.y;y<position.y+height;y++) {
          const target=grid.querySelector('[data-cell="'+x+'-'+y+'"]');
          if (!target) continue;
          target.classList.add('load-over');
          target.classList.toggle('load-bad',invalid);
        }
      }
      if (canMove) {
        grid.addEventListener('dragover',event=>{
          if (!dragId) return;
          event.preventDefault();
          event.dataTransfer.dropEffect='move';
          preview(inv.items.find(i=>i.id===dragId),coords(event));
        });
        grid.addEventListener('dragleave',event=>{if (!grid.contains(event.relatedTarget)) clearPreview();});
        grid.addEventListener('pointerleave',clearPreview);
        grid.addEventListener('drop',event=>{
          if (!dragId) return;
          event.preventDefault();
          selected=dragId;
          rotate=currentItem().rot;
          dragId='';
          clearPreview();
          transfer(coords(event));
        });
      }
      for (let y=0;y<slot.rows;y++) for (let x=0;x<slot.cols;x++) {
        const cell=button('',()=>transfer({x,y}),'load-cell');
        cell.setAttribute('aria-label',slotKey==='outer'?'Стропа '+(x+1):'Ячейка '+(x+1)+', ряд '+(y+1));
        cell.dataset.cell=x+'-'+y;
        cell.tabIndex=moving?0:-1;
        cell.disabled=!moving;
        cell.style.gridArea=(y+1)+' / '+(x+1);
        if (moving) {
          const target={...currentItem(),rot:rotate};
          if (model.place(inv,target,slotKey,{x,y}).inventory) cell.classList.add('load-available');
          cell.addEventListener('pointerenter',()=>preview(target,{x,y}));
          cell.addEventListener('focus',()=>preview(target,{x,y}));
        }
        grid.append(cell);
      }
      for (const items of byCell.values()) {
        const item=items.find(i=>selected===i.id) || items[0];
        const [w,h]=size(item);
        const tile=button('',()=>choose(item),'load-item');
        tile.style.gridArea=(item.y+1)+' / '+(item.x+1)+' / span '+h+' / span '+w;
        tile.setAttribute('aria-label',items.map(i=>i.name+' × '+i.qty).join(', '));
        tile.title=tile.getAttribute('aria-label');
        tile.classList.toggle('load-selected',selected===item.id);
        tile.classList.toggle('load-slim',w===1 && h===1);
        tile.append(pictogram(item.name));
        if (w>1 && h>1) tile.append(el('span','load-item-name',item.name));
        if (items.length>1) tile.append(el('span','load-qty','+'+(items.length-1)));
        else if (item.qty>1) tile.append(el('span','load-qty','×'+item.qty));
        if (w*h===1 && slotKey!=='outer') {
          const fill=items.reduce((sum,i)=>sum+volume(i),0)/model.unit*100;
          const marker=el('span','load-volume');
          marker.style.width=fill+'%';
          tile.append(marker);
        }
        if (canMove && !moving) {
          tile.draggable=true;
          tile.addEventListener('dragstart',event=>{
            dragId=item.id;
            event.dataTransfer.effectAllowed='move';
            event.dataTransfer.setData('text/plain',item.name);
          });
          tile.addEventListener('dragend',()=>{
            dragId='';
            clearPreview();
            main.querySelectorAll('.load-tab.load-over').forEach(tab=>tab.classList.remove('load-over'));
          });
        }
        if (moving) {
          tile.disabled=true;
          tile.style.pointerEvents='none';
        }
        grid.append(tile);
      }
      return grid;
    }
    function moveControls(item) {
      const box=el('div','load-move');
      const dimensions=rotate?[item.h,item.w]:[item.w,item.h];
      box.append(el('b','',item.name+' · '+dimensions.join('×')),
        el('span','load-note','Выберите отделение и нажмите на нужную ячейку.'));
      const bar=el('div','load-actions');
      bar.append(button('Автоукладка',()=>transfer(null),'load-primary'));
      if (item.w!==item.h && slotKey!=='outer') bar.append(button('Повернуть',()=>{rotate=!rotate;draw();}));
      bar.append(button('Отмена',()=>{slotKey=item.slot;moving=false;draw();}));
      box.append(bar);
      main.append(box);
    }
    function itemControls(item) {
      const panel=el('div','load-detail');
      const [w,h]=size(item);
      const note=slotKey==='outer'?'1 стропа':w+' × '+h+' яч.';
      panel.append(el('b','',item.name),el('span','load-note',
        item.qty+' шт. · '+weightText(mass(item))+' · '+volumeText(volume(item))+' · '+note));
      if (w*h===1 && item.slot!=='outer') {
        const here=inv.items.filter(i=>i.slot===item.slot && i.x===item.x && i.y===item.y);
        panel.append(el('span','load-note','В ячейке '+volumeText(here.reduce((t,i)=>t+volume(i),0))+' из 500 мл'));
      }
      const bar=el('div','load-actions');
      if (canMove) bar.append(button('Переложить',()=>{
        moving=true;rotate=item.rot;draw();reveal(main.querySelector('.load-move'));
      },'load-primary'));
      if (editable) {
        bar.append(button('Изменить',()=>itemEditor(item)),button('Убрать',()=>{
          const ask=el('div','load-actions');
          ask.append(el('span','','Убрать весь запас?'),button('Да',()=>{
            change({...inv,items:inv.items.filter(i=>i.id!==item.id)},slotKey,'','Предмет убран.');
          },'load-remove'),button('Нет',draw));
          bar.replaceWith(ask);
        },'load-remove'));
      }
      if (bar.childElementCount) panel.append(bar);
      return panel;
    }
    function draw() {
      main.replaceChildren();
      report('');
      const stats=model.measure(inv);
      const slot=stats.slots[slotKey];
      statsHeader(stats);
      if (moving) moveControls(currentItem());
      slotNav(stats);
      const summary=el('div','load-summary');
      summary.append(el('b','',slot.name),el('span','',volumeText(slot.volume)+' / '+volumeText(slot.maxMl)));
      const details=el('div','load-subline');
      details.append(el('span','',slotKey==='outer'?'До 6 л и 2,5 кг на стропу':slot.cols+' × '+slot.rows+' яч.'),
        el('span','',weightText(slot.weight)+' / '+weightText(slot.maxGrams)));
      main.append(summary,details,gridFor(slot));
      if (moving) return;
      if (currentItem()) main.append(itemControls(currentItem()));
      if (editable) main.append(button('+ Добавить предмет',()=>itemEditor(null),'load-add'));
      if (!slot.items.length) {main.append(el('div','load-note','Здесь пока пусто.'));return;}
      const manifest=el('div','load-list');
      for (const item of slot.items) {
        const row=button('',()=>choose(item),'load-line');
        row.setAttribute('aria-pressed',String(item.id===selected));
        row.append(el('span','',item.name+(item.qty>1?' × '+item.qty:'')),el('small','',volumeText(volume(item))+' · '+weightText(mass(item))));
        manifest.append(row);
      }
      main.append(manifest);
    }
    function gearEditor() {
      report('');
      main.replaceChildren(el('b','load-title','Снаряжение'));
      const fields=el('div','load-fields');
      const controls={};
      for (const key of gearSlots) {
        const select=el('select');
        select.add(new Option('Нет',''));
        for (const [id,type] of Object.entries(types(key))) {
          const capacity=volumeText(type.cols*type.rows*model.unit);
          select.add(new Option(type.name+' · '+capacity,id));
        }
        select.value=inv.gear[key]; controls[key]=select;
        fields.append(option(labels[key],select));
      }
      const limit=number(inv.limit/1000,.1,250,.001);
      fields.append(option('Предел веса, кг',limit));
      const info=el('div','load-note');
      const actions=el('div','load-actions');
      function preview() {
        const gear=Object.fromEntries(gearSlots.map(key=>[key,controls[key].value]));
        const stats=model.measure({gear,items:[]});
        info.textContent='Вес снаряжения '+weightText(stats.total)+' · Стропы '+(stats.slots.outer?.cols || 0)+
          '. Два кармана по 750 мл и 700 г доступны всегда.';
        return {gear,limit:Math.round(limit.valueAsNumber*1000),items:inv.items};
      }
      function save(repack) {
        if (!limit.reportValidity()) return;
        const next=preview();
        const error=model.validate(next);
        if (!error) return change(next,next.gear.pack?'pack':'left','','Снаряжение обновлено.');
        if (!repack) return report(error+' Для смены снаряжения можно применить автоукладку.');
        const ordered=next.items.slice().sort((a,b)=>b.w*b.h-a.w*a.h);
        let packed={...next,items:[]};
        const slots=Object.keys(model.measure(packed).slots);
        for (const item of ordered) {
          const targets=[...new Set([item.slot,...slots])];
          const result=targets.map(key=>model.place(packed,item,key)).find(attempt=>attempt.inventory);
          if (!result) return report('Не удалось разместить «'+item.name+'». Проверьте вес и объём снаряжения.');
          packed=result.inventory;
        }
        change(packed,slots[0],'','Вещи уложены заново.');
      }
      fields.addEventListener('change',preview);preview();
      actions.append(button('Применить',()=>save(false),'load-primary'),button('Автоукладка',()=>save(true)),button('Отмена',draw));
      main.append(fields,info,actions);
      reveal(main);
    }
    function itemEditor(item) {
      main.replaceChildren(el('b','load-title',item?'Изменить предмет':'Новый предмет'));
      report('');
      const fields=el('div','load-fields');
      const name=el('input');
      Object.assign(name,{type:'text',required:true,maxLength:70,value:item?.name || ''});
      const grams=number(item?.grams ?? 100,.01,250000,.01);
      const ml=number(item?.ml ?? 100,.01,250000,.01);
      const qty=number(item?.qty ?? 1,1,9999);
      const w=number(item?.w ?? 1,1,9);
      const h=number(item?.h ?? 1,1,9);
      const where=el('select');
      for (const key of Object.keys(model.measure(inv).slots)) where.add(new Option(labels[key],key));
      where.value=slotKey;
      const notes=el('div','load-note');
      const actions=el('div','load-actions');
      if (!item) {
        const presets=el('select');
        presets.add(new Option('Свой предмет',''));
        templates.forEach(([label],i)=>presets.add(new Option(label,String(i))));
        presets.addEventListener('change',()=>{
          const values=presets.value===''?['',100,100,1,1]:templates[Number(presets.value)];
          [name.value,grams.value,ml.value,w.value,h.value]=values;
          qty.value=1;
          summary();
        });
        main.append(option('Заполнить по образцу',presets));
      }
      const title=option('Название',name);
      title.classList.add('load-wide');
      fields.append(title,option('Количество, шт.',qty),option('Отделение',where),
        option('Вес штуки, г',grams),option('Объём штуки, мл',ml),option('Ширина, яч.',w),option('Высота, яч.',h));
      function summary() {
        const totalVolume=ml.valueAsNumber*qty.valueAsNumber;
        const totalWeight=grams.valueAsNumber*qty.valueAsNumber;
        if (![totalVolume,totalWeight].every(Number.isFinite)) {notes.textContent='';return;}
        const cells=Math.ceil(totalVolume/model.unit);
        notes.textContent=weightText(totalWeight)+' · '+volumeText(totalVolume)+'. '+
          (where.value==='outer'?'Одна стропа вмещает до 2,5 кг и 6 л.':'На всю упаковку нужно минимум '+cells+' яч. Мелочи делят одну ячейку до 500 мл.');
      }
      fields.addEventListener('input',summary);summary();
      function save() {
        for (const field of [name,grams,ml,qty,w,h]) if (!field.reportValidity()) return;
        if (!name.value.trim()) return report('Введите название предмета.');
        const update={id:item?.id || crypto.randomUUID(),name:name.value.trim(),qty:qty.valueAsNumber,
          grams:grams.valueAsNumber,ml:ml.valueAsNumber,w:w.valueAsNumber,h:h.valueAsNumber,rot:item?.rot || false};
        const result=item && where.value===item.slot ? model.place(inv,update,where.value,item) : {};
        const packed=result.inventory ? result : model.place(inv,update,where.value);
        if (!packed.inventory) return report(packed.error);
        change(packed.inventory,where.value,update.id,item?'Изменения внесены.':'Предмет размещён.');
      }
      actions.append(button(item?'Применить':'Разместить',save,'load-primary'),button('Отмена',draw));
      main.append(fields,notes,actions);
      reveal(main);
    }
    state.addEventListener('keydown',event=>{
      if (event.key==='Enter' && event.target.tagName==='INPUT') event.preventDefault();
    });
    draw();
    return {getValue:()=>structuredClone(inv),destroy:()=>state.remove()};
  }
  window.PPKInventory={mount,empty:model.empty,demo:model.demo,validate:model.validate};
})();

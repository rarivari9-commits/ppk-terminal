(() => {
  'use strict';
  const market=window.PPKMarketModel, states=new WeakMap();
  // A new server version remounts the whole loadout after a purchase. Keep the
  // pin preference, never a previous character's amounts or offers.
  let pinned=false;
  const {limits}=market;
  const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const fmt=n=>format.format(n);
  const numberOf=n=>String(n).padStart(2,'0');
  const mass=n=>n>=1000?fmt(n/1000)+' кг':fmt(n)+' г';
  const volume=n=>n>=1000?fmt(n/1000)+' л':fmt(n)+' мл';
  const freshId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
  const drawings={
    talon:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4z M15 5v2m0 2v2m0 2v2m0 2v2 M6 10h6m-6 4h3',
    credits:'M3 7l9-5 9 5v10l-9 5-9-5z M16 9l-4-2-4 2v6l4 2 4-2 M13 12h8',
    pin:'M9 3h6v7l3 4v1H6v-1l3-4z M12 15v7',
    down:'M6 9l6 6 6-6',
    edit:'M3 16L16 3l5 5L8 21H3z M13 6l5 5 M13 21h8',
    add:'M12 4v16 M4 12h16',
    erase:'M5 5l14 14m0-14L5 19',
    receive:'M12 2v13m-5-5 5 5 5-5 M3 15v5h18v-5',
    next:'M9 5l7 7-7 7',
    box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10M7 5l9 5v4',
    board:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M8 8h8v8H8z'
  };
  function glyph(name) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','mk-icon');
    path.setAttribute('d',drawings[name]);
    svg.append(path);
    return svg;
  }
  function el(tag,css='',text) {
    const node=document.createElement(tag);
    if (css) node.className=css;
    if (text!==undefined) node.textContent=text;
    return node;
  }
  function button(label,fn,css='') {
    const b=el('button','mk-btn '+css,label);
    b.type='button';
    if (fn) b.addEventListener('click',fn);
    return b;
  }
  function iconButton(icon,label,fn) {
    const b=button('',fn,'mk-square');
    b.title=label;
    b.setAttribute('aria-label',label);
    b.append(glyph(icon));
    return b;
  }
  function tint(node,c) {
    node.style.setProperty('--mk-tint',c.color);
    // Keep dark custom inks readable on phosphor glass. The swatch stays exact.
    const [r,g,b]=c.color.slice(1).match(/../g).map(v=>parseInt(v,16));
    if (.213*r+.715*g+.072*b<118) node.style.setProperty('--mk-paper','52%');
    return node;
  }
  function cash(c,amount=c.amount) {
    const line=tint(el('span','mk-cash'),c);
    line.append(el('i'),el('span','mk-denomination',c.name),el('b','',fmt(amount)));
    return line;
  }
  function field(text,input,span=1) {
    const l=el('label','mk-label mk-col'+span);
    l.append(el('span','',text),input);
    return l;
  }
  function number(value,min,max,step=1) {
    const input=el('input');
    Object.assign(input,{type:'number',inputMode:step<1?'decimal':'numeric',min,max,step,value,required:true});
    return input;
  }
  function nameInput(value,maxLength) {
    const input=el('input');
    Object.assign(input,{type:'text',required:true,value,maxLength,autocomplete:'off'});
    return input;
  }
  function modal(root,title,primary,admin=true) {
    const box=el('dialog','mk-dialog');
    box.setAttribute('aria-label',title);
    const heading=el('div','mk-dialog-title');
    heading.append(glyph('board'),el('strong','',title));
    const form=el('form','mk-form'+(admin?' load-fields':''));
    const content=el('div','mk-content'),status=el('div','mk-error');
    status.setAttribute('role','alert');
    const actions=el('div','mk-actions');
    const cancel=button('Отмена',()=>box.close());
    const apply=button(primary,null,'mk-apply');
    apply.type='submit';
    form.addEventListener('submit',e=>e.preventDefault());
    actions.append(cancel,apply);
    form.append(heading,content,status,actions);
    box.append(form);
    root.append(box);
    box.addEventListener('close',()=>box.remove(),{once:true});
    box.addEventListener('cancel',e=>{ if (box.hasAttribute('aria-busy')) e.preventDefault(); });
    box.addEventListener('keydown',e=>e.stopPropagation());
    return {
      box,form,content,actions,apply,
      error(text) { status.textContent=text; },
      busy(on) {
        if (on) box.setAttribute('aria-busy','true'); else box.removeAttribute('aria-busy');
        cancel.disabled=apply.disabled=on;
      },
      show() { box.showModal(); }
    };
  }
  function commit(ui,inv,options) {
    const error=window.PPKInventoryModel.validate(inv);
    if (error) return ui.error(error);
    ui.box.close();
    ui.box.remove();
    options.onChange(inv);
  }
  function editWallet(root,inv,options) {
    const ui=modal(root,'Кошелёк','Применить');
    const list=el('div','mk-lines');
    const rows=[];
    const add=button('Новый вид талонов',()=>{
      const colors=['#ffafa3','#a6f5c1','#ffdc91','#9fe8ff','#bfa9ff','#f4acdc'];
      addLine({id:freshId(),name:'',amount:0,color:colors[rows.length%colors.length]}).focus();
    },'mk-new');
    add.prepend(glyph('add'));
    const columns=el('div','mk-line mk-column-labels');
    columns.append(el('span','','Цвет'),el('span','','Название'),el('span','','Баланс'));
    function addLine(c) {
      const row=el('div','mk-line');
      const color=el('input');
      Object.assign(color,{type:'color',value:c.color});
      const name=nameInput(c.name,limits.name),amount=number(c.amount,0,limits.money);
      name.placeholder='Название';
      color.setAttribute('aria-label','Цвет · '+(c.name||'Новый талон'));
      name.setAttribute('aria-label','Название · '+(c.name||'Новый талон'));
      amount.setAttribute('aria-label','Баланс · '+(c.name||'Новый талон'));
      row.append(color,name,amount);
      const entry={id:c.id,color,name,amount};
      rows.push(entry);
      if (market.basic(c.id)) {
        const marker=el('span','mk-marker');
        marker.title=c.id==='credits'?'Кредиты ББМ':'Основные талоны';
        marker.append(glyph(c.id==='credits'?'credits':'talon'));
        row.append(marker);
      } else {
        const remove=iconButton('erase','Удалить '+(c.name||'новые талоны'),()=>{
          if (inv.offers.some(o=>o.currency===c.id && o.price>0))
            return ui.error('Сначала смените валюту у товаров, которые продаются за эти талоны.');
          if (Number(amount.value)>0 && remove.dataset.confirm!=='yes') {
            remove.dataset.confirm='yes';
            return ui.error('На балансе ещё есть талоны. Нажмите крестик ещё раз, чтобы удалить их вместе с балансом.');
          }
          rows.splice(rows.indexOf(entry),1);
          row.remove();
          ui.error('');
          add.disabled=false;
        });
        row.append(remove);
      }
      list.append(row);
      add.disabled=rows.length>=limits.currencies;
      return name;
    }
    inv.wallet.forEach(addLine);
    ui.content.append(columns,list,add,el('div','mk-caption','Все виды талонов входят в общую сумму. Кредиты учитываются отдельно.'));
    ui.form.addEventListener('submit',()=>{
      const wallet=rows.map(({id,color,name,amount})=>({id,color:color.value,name:name.value.trim(),amount:amount.valueAsNumber}));
      const offers=inv.offers.map(o=>o.price===0?{...o,currency:'talon'}:o);
      commit(ui,{...inv,wallet,offers},options);
    });
    ui.show();
  }

  function editOffer(root,inv,options,existing,position) {
    const model=window.PPKInventoryModel;
    const source=existing || {id:freshId(),name:'',grams:100,ml:100,w:1,h:1,qty:1,equip:'',note:'',currency:'talon',stock:1,price:0};
    const ui=modal(root,existing?'Изменить лот':'Выложить на поле',existing?'Применить':'Выложить');
    const grid=el('div','mk-edit-grid');
    const preset=el('select');
    preset.append(new Option('Свой предмет',''));
    model.templates.forEach((template,index)=>preset.append(new Option(template.name,String(index))));
    const name=nameInput(source.name,70);
    name.placeholder='Название предмета';
    const equip=el('select');
    equip.append(new Option('Груз',''));
    Object.entries(model.equipLabels).forEach(([id,label])=>equip.append(new Option(label,id)));
    equip.value=source.equip;
    const grams=number(source.grams,.01,250000,.01),ml=number(source.ml,.01,250000,.01);
    const w=number(source.w,1,10),h=number(source.h,1,10),qty=number(source.qty,1,9999);
    const contour=window.PPKInventory.shapeField(source.shape,w,h);
    const supply=window.PPKInventory.supplyEditor(source);
    const stock=number(source.stock,1,limits.stock),price=number(source.price,0,limits.money);
    const picture=window.PPKInventory.imageField(source.image),pockets=number(source.pockets||0,0,8);
    const currency=el('select');
    inv.wallet.forEach(c=>currency.append(new Option(c.name,c.id)));
    currency.value=source.currency;
    const note=el('textarea');
    Object.assign(note,{rows:2,maxLength:450,value:source.note,placeholder:'Что видно при осмотре'});
    const summary=el('div','mk-caption mk-col4');
    const recommendation=el('div','mk-caption mk-col4');
    const pricing=button('',()=>{
      const data=model.profile({name:name.value.trim()});
      const c=inv.wallet.find(c=>c.id===currencies[data.currency]);
      if(!data.price||!c)return;
      price.value=data.price*qty.valueAsNumber;
      currency.value=c.id;
      update();
    });
    const currencies={'ПР':'talon','НФ':'fuel','МТ':'metal','БП':'ammo','МД':'medicine','ИН':'tools','АЙ':'ice','МЛ':'misc','ЭЛ':'electronics'};
    const placement=el('div','mk-col4 mk-placement');
    const preview=el('span','mk-placement-art');
    let rot=!!source.rot,flip=source.flip||0,shown='';
    const pose=()=>({w:w.valueAsNumber,h:h.valueAsNumber,shape:contour.select.value,rot,flip});
    function orient(transform){
      const next=transform(pose());
      rot=next.rot;flip=next.flip||0;
      update();
    }
    const turn=button('Повернуть',()=>orient(model.turn));
    const mirror=button('Отразить',()=>orient(model.mirror));
    const reset=()=>{rot=false;flip=0;update();};
    contour.select.addEventListener('change',reset);
    const dimensions=el('span','mk-caption');
    placement.append(preview,dimensions,turn,mirror);
    const update=()=>{
      contour.sync();
      const p=pose(),[pw,ph]=model.size(p);
      const valid=[pw,ph].every(n=>Number.isInteger(n)&&n>=1&&n<=10);
      placement.hidden=!valid||(!p.shape&&pw===ph);
      mirror.hidden=!p.shape;
      if(!placement.hidden){
        const key=[p.shape,pw,ph,rot,flip].join(':');
        if(key!==shown){
          shown=key;
          dimensions.textContent=pw+'×'+ph+' · '+model.cells(p).length+' яч.';
          const art=el('span');
          art.style.width=100*pw/Math.max(pw,ph)+'%';
          art.style.height=100*ph/Math.max(pw,ph)+'%';
          if(p.shape)window.PPKInventory.drawShape(art,p);
          preview.replaceChildren(art);
        }
      }
      pockets.disabled=!model.garments.includes(equip.value);
      qty.disabled=Boolean(equip.value)||supply.active.checked;
      if(qty.disabled)qty.value='1';
      currency.disabled=!price.valueAsNumber;
      const sample={name:name.value.trim(),equip:equip.value,w:+w.value,h:+h.value,shape:p.shape,grams:+grams.value,ml:+ml.value,qty:+qty.value};
      const data=model.profile(sample),c=inv.wallet.find(v=>v.id===currencies[data.currency]);
      recommendation.replaceChildren();
      const contents=packing(sample);
      if(contents)recommendation.append(el('div','',contents));
      if(data.price&&c&&sample.qty>0){
        pricing.textContent='Взять за основу · '+fmt(data.price*sample.qty)+' · '+c.name;
        recommendation.append(pricing);
      }
      recommendation.hidden=!recommendation.childElementCount;
      const total=Number(ml.value)*Number(qty.value),capacity=(contour.select.value?
        model.cells({w:+w.value,h:+h.value,shape:contour.select.value}).length:Number(w.value)*Number(h.value))*model.unit;
      const weight=Number(grams.value)*Number(qty.value);
      const overflow=total>capacity+.00001;
      const hook=Math.max(w.valueAsNumber,h.valueAsNumber)>=4 && total<=6000 && weight<=2500;
      const equipment=!!equip.value;
      const impossible=overflow&&!hook&&!equipment;
      summary.classList.toggle('mk-bad',impossible);
      summary.textContent='Лот · '+mass(weight)+' · '+volume(total)+' из '+volume(capacity)+
        (impossible?' · Увеличьте размер упаковки.':overflow?' · Потребуется свободное крепление.':'');
      ui.apply.disabled=impossible;
    };
    preset.addEventListener('change',()=>{
      if (preset.value===''){supply.reset({});return update();}
      const template=model.templates[Number(preset.value)];
      for (const [key,field] of Object.entries({name,grams,ml,w,h,equip,shape:contour.select})) field.value=template[key]??'';
      qty.value=1;
      supply.reset(template);
      note.value=template.note||'';pockets.value=template.pockets||0;
      reset();
    });
    grid.addEventListener('input',update);
    update();
    grid.append(field('Шаблон',preset,2),field('Слот',equip,2),field('Название',name,4),
      field('Вес, г/шт.',grams),field('Объём, мл/шт.',ml),field('Ширина',w),field('Высота',h),
      field('Штук в лоте',qty,2),field('Лотов в наличии',stock,2),field('Карманы на одежде',pockets,2),field('Контур',contour.select,2),placement,summary,
      field('Цена за лот · 0 для добычи',price,2),field('Валюта',currency,2),
      field('Описание',note,4));
    grid.append(supply.node,recommendation);
    ui.content.append(grid,picture.node);
    if (existing) {
      const remove=button('Удалить лот',()=>{
        if (remove.dataset.confirm!=='yes') {
          remove.dataset.confirm='yes';
          remove.textContent='Удалить лот?';
          return;
        }
        commit(ui,{...inv,offers:inv.offers.filter(o=>o.id!==existing.id)},options);
      },'mk-remove');
      ui.actions.prepend(remove);
    }
    ui.form.addEventListener('submit',()=>{
      if (ui.apply.disabled) return;
      const offer={id:source.id,name:name.value.trim(),qty:qty.valueAsNumber,equip:equip.value,
        grams:grams.valueAsNumber,ml:ml.valueAsNumber,w:w.valueAsNumber,h:h.valueAsNumber,note:note.value.trim(),
        price:price.valueAsNumber,currency:price.valueAsNumber?currency.value:'talon',stock:stock.valueAsNumber};
      if(picture.busy())return ui.error('Изображение ещё обрабатывается.');
      if(!supply.apply(offer))return;
      if(picture.value())offer.image=picture.value();
      if(contour.select.value)offer.shape=contour.select.value;
      if(rot)offer.rot=true;
      if(flip&&offer.shape)offer.flip=flip;
      if(!pockets.disabled&&pockets.valueAsNumber)offer.pockets=pockets.valueAsNumber;
      const at=existing||position;
      if(at)Object.assign(offer,{gx:at.gx,gy:at.gy});
      const lots=existing?inv.offers.map(o=>o.id===existing.id?offer:o):[...inv.offers,offer];
      let offers=market.pack(lots,inv.gmRows);
      if(!offers&&at){
        delete offer.gx;delete offer.gy;
        offers=market.pack(lots,inv.gmRows);
      }
      if(!offers)return ui.error('Для лота нет места. Переместите вещи или добавьте ряды в настройках поля.');
      commit(ui,{...inv,offers},options);
    });
    ui.show();
  }

  function inspect(root,inv,options,item,currency) {
    const paid=item.price>0;
    const ui=modal(root,paid?'Покупка':'Находка',paid?'Купить':'Забрать',false);
    const head=el('div','mk-inspect');
    const text=el('div','mk-item');
    text.append(el('strong','',item.name),el('span','mk-caption',details(item)));
    if (item.equip) text.append(el('span','mk-caption',window.PPKInventoryModel.equipLabels[item.equip]));
    head.append(symbol(options,item),text);
    ui.content.append(head);
    const uses=window.PPKInventoryModel.usesOf(item);
    if(uses)ui.content.append(el('div','mk-note','Остаток '+uses.left+' / '+uses.max+(uses.locked?' · меняет только ГМ':'')));
    const note=item.note||window.PPKInventoryModel.profile(item).desc;
    if(note)ui.content.append(el('div','mk-note',note));
    const contents=packing(item);
    if(contents)ui.content.append(el('div','mk-note',contents));
    if (paid) {
      const price=el('div','mk-cost');
      price.append(el('span','','За лот'),cash(currency,item.price));
      ui.content.append(price);
      const after=currency.amount-item.price;
      if (after<0) {
        ui.error('Не хватает '+fmt(-after)+' · '+currency.name);
        ui.apply.disabled=true;
      } else {
        const remainder=el('div','mk-cost');
        remainder.append(el('span','','Останется'),cash(currency,after));
        ui.content.append(remainder);
      }
    }
    if (inv.items.some(i=>i.slot==='staging')) {
      ui.apply.disabled=true;
      ui.error('Сначала освободите временный стол и сохраните укладку.');
    } else if (inv.locked||!options.onTake) {
      ui.apply.disabled=true;
      ui.error(inv.locked?'Инвентарь заблокирован.':'Получение предметов недоступно.');
    }
    ui.form.addEventListener('submit',async()=>{
      if (ui.apply.disabled) return;
      ui.busy(true);
      ui.error('');
      ui.apply.textContent='Приём…';
      try {
        await options.onTake(item.id);
        ui.box.close();
      } catch(error) {
        ui.busy(false);
        ui.apply.textContent=paid?'Купить':'Забрать';
        ui.error(error.message || 'Не удалось получить предмет.');
      }
    });
    ui.show();
  }
  function packing(item){
    const c=window.PPKInventoryModel.kitOf(item);
    if(!c)return '';
    const parts=item.grams===c.tare?[]:c.stock;
    return 'Контейнер '+c.cols+'×'+c.rows+' · до '+volume(c.ml)+' · '+mass(c.limit)+' · '+
      (parts.length?'Внутри — '+parts.map(i=>i.name+(i.qty>1?' ×'+i.qty:'')).join(', '):'Пусто');
  }
  function details(item) {
    return [window.PPKInventoryModel.size(item).join('×'),item.shape?window.PPKInventoryModel.cells(item).length+' яч.':'',mass(item.grams*item.qty),volume(item.ml*item.qty),item.qty>1?item.qty+' шт.':'',item.pockets?'карманы ×'+item.pockets:''].filter(Boolean).join(' · ');
  }
  function symbol(options,item) {
    const area=el('span','mk-symbol');
    area.append(item.shape?window.PPKInventory.itemIcon(item):options.pictogram?.(item.name,item.equip,item.image)||glyph('box'));
    return area;
  }
  function boardSettings(root,inv,options){
    const ui=modal(root,'Поле мастера','Применить');
    const height=number(inv.gmRows,1,800);
    const lock=el('select');
    lock.append(new Option('Открыт','open'),new Option('Заблокирован','locked'));
    lock.value=inv.locked?'locked':'open';
    lock.disabled=inv.items.some(i=>i.slot!=='base');
    const rearrange=el('select');
    rearrange.append(new Option('Сохранить расположение','keep'),new Option('Уложить заново','pack'));
    ui.content.append(field('Рядов по '+market.columns+' ячеек',height),field('Раскладка',rearrange),
      field('Инвентарь конвоира',lock),el('span','mk-caption','Блокировка доступна только для пустого инвентаря. Пока он закрыт, забирать предметы с поля нельзя.'));
    ui.form.addEventListener('submit',()=>{
      const gmRows=height.valueAsNumber;
      const offers=market.pack(inv.offers,gmRows,rearrange.value==='keep');
      if(!offers)return ui.error('Не все предметы помещаются. Добавьте ряды или выберите «Уложить заново».');
      commit(ui,{...inv,offers,gmRows,locked:lock.value==='locked'},options);
    });
    ui.show();
  }
  function board(root,inv,options,offers){
    const grid=el('div','mk-board'),info=el('div','mk-focus');
    const {editable}=options;
    const cols=market.columns,rows=inv.gmRows;
    grid.style.setProperty('--columns',cols);grid.style.setProperty('--rows',rows);
    grid.setAttribute('aria-label','Поле мастера · '+cols+'×'+rows);
    const hint=editable?'Нажмите на ячейку, чтобы выложить вещь. Перетаскивайте лоты по полю.':inv.offers.length?'Выберите предмет для осмотра.':'Предметов нет.';
    info.textContent=hint;
    const target=e=>{
      const r=grid.getBoundingClientRect();
      return {gx:Math.floor((e.clientX-r.left)*cols/r.width),gy:Math.floor((e.clientY-r.top)*rows/r.height)};
    };
    let drag;
    if(editable){
      grid.addEventListener('click',e=>{
        if(e.target===grid&&inv.offers.length<limits.offers)editOffer(root,inv,options,null,target(e));
      });
      grid.addEventListener('dragover',e=>{if(drag)e.preventDefault();});
      grid.addEventListener('drop',e=>{
        if(!drag)return;
        e.preventDefault();
        const p=target(e);
        const placed=inv.offers.map(o=>o.id===drag.id?{...o,gx:p.gx-drag.x,gy:p.gy-drag.y}:o);
        const packed=market.pack(placed,rows);
        if(!packed){info.textContent='Предмет не помещается на выбранное место.';return;}
        options.onChange({...inv,offers:packed});
      });
    }
    for(const item of market.pack(inv.offers,rows)){
      const currency=inv.wallet.find(c=>c.id===item.currency);
      const tile=button('',()=>editable?editOffer(root,inv,options,item):inspect(root,inv,options,item,currency),'mk-offer mk-tile');
      const [width,height]=window.PPKInventoryModel.size(item);
      tile.style.gridArea=(item.gy+1)+'/'+(item.gx+1)+'/span '+height+'/span '+width;
      const cost=item.price?fmt(item.price)+' · '+currency.name:'Без оплаты';
      const text=item.name+' · '+details(item)+' · '+cost+(item.stock>1?' · остаток '+item.stock:'');
      tile.setAttribute('aria-label',text);
      tile.setAttribute('aria-haspopup','dialog');tile.title=text;
      if(item.shape)window.PPKInventory.drawShape(tile,item);
      else tile.append(symbol(options,item));
      tile.classList.toggle('mk-barter',!!item.price);
      if(item.stock>1)tile.append(el('span','mk-remaining','×'+item.stock));
      for(const type of ['focus','pointerenter'])tile.addEventListener(type,()=>{info.textContent=text;});
      if(editable){
        tile.draggable=true;
        tile.addEventListener('dragstart',e=>{
          const p=target(e);drag={id:item.id,x:p.gx-item.gx,y:p.gy-item.gy};
          e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',item.name);
        });
        tile.addEventListener('dragend',()=>{drag=null;});
      }
      grid.append(tile);
    }
    offers.append(grid,info);
  }
  function mount(holder,inv,options={}) {
    const root=el('div','ev-market');
    const state=states.get(holder)||{pinned};
    states.set(holder,state);
    const {editable}=options;
    const balances=el('div','mk-balances');
    const talons=inv.wallet.filter(c=>c.id!=='credits'),credits=inv.wallet.find(c=>c.id==='credits');
    const sum=talons.reduce((n,c)=>n+c.amount,0);
    const ticket=button('',toggle,'mk-ticket');
    const credit=tint(el('div','mk-ticket'),credits);
    const list=el('div','mk-breakdown');
    const account=el('div','mk-account');
    function counter(target,c,label,value,open) {
      tint(target,c);
      const title=el('span','mk-currency');
      title.append(glyph(open?'talon':'credits'),el('span','',label));
      if (open) title.append(glyph(state.pinned?'pin':'down'));
      target.append(title,el('span','mk-amount',fmt(value)));
      target.title=open?(state.pinned?'Открепить список талонов':'Показать виды талонов · Нажмите, чтобы закрепить'):c.name;
    }
    counter(ticket,talons.find(c=>c.id==='talon'),'Талоны',sum,true);
    counter(credit,credits,credits.name,credits.amount,false);
    list.append(...talons.map(c=>cash(c)));
    function expand(open) {
      list.hidden=!open;
      ticket.setAttribute('aria-expanded',String(open));
      ticket.setAttribute('aria-pressed',String(!!state.pinned));
      account.classList.toggle('mk-pinned',!!state.pinned);
    }
    function toggle() {
      state.pinned=!state.pinned;
      pinned=state.pinned;
      ticket.querySelector('.mk-currency').lastChild.replaceWith(glyph(state.pinned?'pin':'down'));
      ticket.title=state.pinned?'Открепить список талонов':'Показать виды талонов · Нажмите, чтобы закрепить';
      expand(state.pinned);
    }
    ticket.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse') expand(true);});
    account.addEventListener('pointerleave',()=>{if(!state.pinned) expand(false);});
    credit.addEventListener('pointerenter',()=>{if(!state.pinned) expand(false);});
    ticket.addEventListener('keydown',e=>{
      if (e.key==='Escape' && !list.hidden) {
        e.stopPropagation();
        if (state.pinned) toggle(); else expand(false);
      }
    });
    expand(!!state.pinned);
    balances.append(ticket,credit);
    if (editable) balances.append(iconButton('edit','Изменить валюты и баланс',()=>editWallet(root,inv,options)));
    account.append(balances,list);
    const heading=el('div','mk-heading');
    heading.append(glyph('board'),el('strong','',options.boardTitle||'Поле мастера'),el('span','mk-count',numberOf(inv.offers.length)));
    const offers=el('div','mk-offers');
    if (editable) {
      heading.append(iconButton('edit','Настроить поле и доступ к инвентарю',()=>boardSettings(root,inv,options)));
      const add=button('Выложить предмет',()=>editOffer(root,inv,options),'mk-new');
      add.prepend(glyph('add'));
      add.disabled=inv.offers.length>=limits.offers;
      if (add.disabled) add.title='Достигнут лимит в '+limits.offers+' предложений';
      offers.append(add);
    }
    if(!options.boardTitle)board(root,inv,options,offers);
    else{
      if (!inv.offers.length) {
        const empty=el('div','mk-empty');
        empty.append(glyph('box'),el('span','','Предметов нет'));
        offers.append(empty);
      }
      for (const paid of [false,true]) {
        const group=inv.offers.filter(item=>(item.price>0)===paid);
        if (!group.length) continue;
        const label=el('div','mk-section',paid?'Магазин':'Добыча');
        offers.append(label);
        for (const item of group) {
          const currency=inv.wallet.find(c=>c.id===item.currency);
          const row=button('',()=>editable?editOffer(root,inv,options,item):inspect(root,inv,options,item,currency),'mk-offer');
          const text=el('span','mk-item'),name=el('strong','',item.name);
          if (item.qty>1) name.append(el('span','mk-qty',' ×'+item.qty));
          text.append(name);
          const sub=el('span','mk-sub');
          if (paid) {
            const price=tint(el('span','mk-price',fmt(item.price)+' · '+currency.name),currency);
            if (!editable && currency.amount<item.price) price.classList.add('mk-bad');
            sub.append(price);
          } else sub.append(el('span','mk-free',editable?'Без оплаты':'Забрать'));
          if (item.stock>1) sub.append(el('span','mk-stock','Осталось '+item.stock));
          text.append(sub);
          row.append(symbol(options,item),text,glyph(editable?'edit':paid?'next':'receive'));
          row.title=details(item);
          row.setAttribute('aria-haspopup','dialog');
          offers.append(row);
        }
      }
    }
    root.append(account,heading,offers);
    holder.replaceChildren(root);
    offers.addEventListener('scroll',()=>{state.scroll=offers.scrollTop;},{passive:true});
    if (state.scroll) offers.scrollTop=state.scroll;
    return {destroy:()=>root.remove()};
  }
  window.PPKMarket={mount};
})();

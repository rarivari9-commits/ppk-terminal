// The browser and the Edge handler use exactly the same packing rules.
// Measurements are grams and millilitres per unit. A grid square holds 500 ml.
(() => {
  'use strict';
  const unit = 500;
  const maxItems = 150;
  const equipment = {
    pack: {
      day: {name:'Городской',cols:5,rows:6,grams:560,maxGrams:8500,hooks:1},
      trail: {name:'Маршрутный',cols:6,rows:7,grams:980,maxGrams:14000,hooks:2},
      north: {name:'Полярный',cols:8,rows:9,grams:1850,maxGrams:22000,hooks:4}
    },
    bag: {
      sling: {name:'Слинг',cols:3,rows:2,grams:190,maxGrams:1800},
      courier: {name:'Курьерская',cols:4,rows:4,grams:440,maxGrams:4500},
      duffel: {name:'Дорожная',cols:6,rows:5,grams:760,maxGrams:9500}
    },
    pouch: {
      belt: {name:'Поясной',cols:2,rows:1,grams:80,maxGrams:800},
      utility: {name:'Универсальный',cols:2,rows:2,grams:135,maxGrams:1600},
      field: {name:'Полевой',cols:3,rows:2,grams:180,maxGrams:2300}
    }
  };
  const labels = {
    pack:'Рюкзак',bag:'Сумка',pouch1:'Подсумок 1',pouch2:'Подсумок 2',
    left:'Левый карман',right:'Правый карман',outer:'Внешние крепления'
  };
  const gearSlots = ['pack','bag','pouch1','pouch2'];
  const types = slot => equipment[slot.startsWith('pouch') ? 'pouch' : slot];
  const empty = () => ({limit:22000,gear:{pack:'',bag:'',pouch1:'',pouch2:''},items:[]});
  const mass = item => Math.round(item.grams * item.qty * 100) / 100;
  const volume = item => Math.round(item.ml * item.qty * 100) / 100;
  function size(item) {
    if (item.slot==='outer') return [1,1];
    return item.rot ? [item.h,item.w] : [item.w,item.h];
  }
  function compartments(gear) {
    const slots = {};
    for (const key of gearSlots) {
      const equipmentType = types(key)[gear[key]];
      if (equipmentType) {
        slots[key] = {...equipmentType,maxMl:equipmentType.cols*equipmentType.rows*unit};
      }
    }
    const pocket = {name:'Куртка',cols:2,rows:1,maxGrams:700,maxMl:750,grams:0};
    slots.left = {...pocket};
    slots.right = {...pocket};
    if (slots.pack) {
      const count = slots.pack.hooks;
      slots.outer = {name:'Стропы рюкзака',cols:count,rows:1,maxGrams:count*2500,maxMl:count*6000,grams:0};
    }
    return slots;
  }
  function measure(inv) {
    const slots=compartments(inv.gear);
    let total=0;
    for (const slot of Object.values(slots)) {
      slot.items=[]; slot.weight=0; slot.volume=0;
      total+=slot.grams;
    }
    for (const item of inv.items) {
      const slot=slots[item.slot];
      slot.items.push(item);
      slot.weight+=mass(item);
      slot.volume+=volume(item);
      total+=mass(item);
    }
    return {slots,total:Math.round(total*100)/100};
  }
  const bounded = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;
  const amount = n => Number.isFinite(n) && n>=.01 && n<=250000 && Math.abs(n*100-Math.round(n*100))<1e-6;
  function exactKeys(object, keys) {
    return object && typeof object==='object' && !Array.isArray(object) &&
      Object.keys(object).length===keys.length && keys.every(key=>Object.hasOwn(object,key));
  }
  const itemFields=['id','name','grams','ml','w','h','qty','slot','x','y','rot'];
  function itemShape(item) {
    return exactKeys(item,itemFields) && typeof item.id==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(item.id) &&
      typeof item.name==='string' && item.name.trim() && item.name.length<=70 && !/[\p{Cc}\p{Cf}]/u.test(item.name) &&
      bounded(item.w,1,9) && bounded(item.h,1,9) && bounded(item.qty,1,9999) && amount(item.grams) && amount(item.ml) &&
      typeof item.slot==='string' && Object.hasOwn(labels,item.slot) && bounded(item.x,0,8) && bounded(item.y,0,8) &&
      typeof item.rot==='boolean';
  }
  function checkPosition(slot, item) {
    const [w,h]=size(item);
    if (item.x+w>slot.cols || item.y+h>slot.rows) return 'Предмет выходит за край отделения.';
    const outside=item.slot==='outer';
    if (outside && (mass(item)>2500 || volume(item)>6000)) return 'На одной стропе можно закрепить до 2,5 кг и 6 л.';
    if (!outside && volume(item)>unit*w*h) return 'Увеличьте размер упаковки или уменьшите количество. На ячейку приходится до 500 мл.';
    let shared=volume(item);
    for (const other of slot.items) {
      const [ow,oh]=size(other);
      if (other.x>=item.x+w || other.y>=item.y+h || item.x>=other.x+ow || item.y>=other.y+oh) continue;
      if (outside || w*h>1 || ow*oh>1) return 'Это место уже занято.';
      shared+=volume(other);
      if (shared>unit+.00001) return 'Мелочи в одной ячейке могут занимать до 500 мл.';
    }
    return '';
  }
  function checkCapacity(stats,item,limit) {
    const slot=stats.slots[item.slot];
    if (!slot) return 'Это отделение не установлено.';
    if (stats.total+mass(item)>limit+.00001) return 'Превышен общий предел переносимого веса.';
    if (slot.weight+mass(item)>slot.maxGrams+.00001) return 'Слишком большой вес для этого отделения.';
    if (slot.volume+volume(item)>slot.maxMl+.00001) return 'Не хватает объёма в этом отделении.';
    return '';
  }
  function validate(inv) {
    if (!exactKeys(inv,['limit','gear','items']) || !exactKeys(inv.gear,gearSlots) ||
        !Array.isArray(inv.items) || inv.items.length>maxItems) return 'Проверьте состав инвентаря.';
    if (!bounded(inv.limit,100,250000)) return 'Допустимая нагрузка от 0,1 до 250 кг.';
    for (const key of gearSlots) {
      const model=inv.gear[key];
      if (typeof model!=='string' || (model!=='' && !Object.hasOwn(types(key),model))) return 'Неизвестный тип снаряжения.';
    }
    const stats=measure({...inv,items:[]});
    if (stats.total>inv.limit) return 'Вес пустых сумок превышает предел нагрузки.';
    const ids=new Set();
    for (const item of inv.items) {
      if (!itemShape(item) || ids.has(item.id)) return 'Проверьте имя, количество и размеры предмета.';
      ids.add(item.id);
      const slot=stats.slots[item.slot];
      const problem=checkCapacity(stats,item,inv.limit) || checkPosition(slot,item);
      if (problem) return item.name+' · '+problem;
      slot.items.push(item);
      slot.weight+=mass(item);
      slot.volume+=volume(item);
      stats.total+=mass(item);
    }
    return '';
  }
  function validateMove(before,after) {
    const invalid=validate(after);
    if (invalid) return invalid;
    const restricted='При перемещении можно менять только место и поворот предмета.';
    if (validate(before) || before.limit!==after.limit || before.items.length!==after.items.length ||
        gearSlots.some(slot=>before.gear[slot]!==after.gear[slot])) return restricted;
    const items=new Map(before.items.map(item=>[item.id,item]));
    for (const item of after.items) {
      const original=items.get(item.id);
      if (!original || ['name','grams','ml','qty','w','h'].some(key=>original[key]!==item[key])) return restricted;
    }
    return '';
  }
  // Manual placement and first-fit packing both preserve the original if they fail.
  function place(inv,item,slotName,position=null) {
    const items=inv.items.filter(existing=>existing.id!==item.id);
    if (items.length>=maxItems) return {error:'Достигнут предел в 150 разных предметов.'};
    const stats=measure({...inv,items});
    const candidate={...item,slot:slotName,x:0,y:0};
    if (!itemShape(candidate)) return {error:'Проверьте название, размеры и количество.'};
    const capacityError=checkCapacity(stats,candidate,inv.limit);
    if (capacityError) return {error:capacityError};
    const slot=stats.slots[slotName];
    function success() {
      const index=inv.items.findIndex(existing=>existing.id===item.id);
      items.splice(index<0?items.length:index,0,candidate);
      return {inventory:{...inv,items}};
    }
    if (position) {
      candidate.x=position.x;
      candidate.y=position.y;
      if (!itemShape(candidate)) return {error:'Выберите ячейку внутри отделения.'};
      const error=checkPosition(slot,candidate);
      return error?{error}:success();
    }
    const rotations=slotName==='outer' || item.w===item.h ? [item.rot] : [item.rot,!item.rot];
    let lastError='';
    for (const rot of rotations) {
      candidate.rot=rot;
      const [w,h]=size(candidate);
      for (let y=0;y<=slot.rows-h;y++) {
        for (let x=0;x<=slot.cols-w;x++) {
          candidate.x=x;
          candidate.y=y;
          lastError=checkPosition(slot,candidate);
          if (!lastError) return success();
        }
      }
    }
    if (lastError && (slotName==='outer' || volume(item)>unit*item.w*item.h)) return {error:lastError};
    return {error:'Здесь нет свободного места нужной формы.'};
  }
  function demo() {
    const inv=empty();
    inv.gear={pack:'trail',bag:'sling',pouch1:'belt',pouch2:'utility'};
    function add(id,name,grams,ml,w,h,qty,slot,x,y) {
      inv.items.push({id,name,grams,ml,w,h,qty,slot,x,y,rot:false});
    }
    add('flask','Термос',1150,1440,1,3,1,'pack',0,0);
    add('med','Аптечка',760,2450,3,2,1,'pack',1,0);
    add('rope','Моток троса',1300,1750,2,2,1,'pack',4,0);
    add('ration','Сухой паёк',480,790,2,2,2,'pack',1,2);
    add('light','Фонарь',320,570,1,2,1,'pack',3,2);
    add('coat','Тёплая куртка',1100,2570,3,2,1,'pack',0,4);
    add('rug','Спальный коврик',640,5100,6,2,1,'outer',0,0);
    add('notebook','Полевой журнал',230,420,2,1,1,'bag',0,0);
    add('box','Коробок спичек',12,32,1,1,1,'left',0,0);
    add('match','Спичка',.1,.35,1,1,3,'left',0,0);
    add('key','Ключ от ангара',17,12,1,1,1,'right',0,0);
    add('pen','Карандаш',8,14,1,1,1,'pouch1',0,0);
    add('goggles','Защитные очки',160,740,2,1,1,'pouch2',0,0);
    return inv;
  }
  globalThis.PPKInventoryModel={empty,demo,validate,validateMove,measure,place,size,volume,mass,types,gearSlots,labels,unit};
})();

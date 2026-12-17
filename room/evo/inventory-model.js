// Shared by EVO-5 and the edge handler. Garments and containers are actual items.
// Only an equipped container can add cells. All measurements are per unit (g, ml).
(() => {
  'use strict';
  const unit=500, maxItems=154;
  const bags={
    'pack.day':['Городской рюкзак',30,2,560,1300,2,2],
    'pack.trail':['Маршрутный рюкзак',42,2,980,2400,3,2],
    'pack.north':['Полярный рюкзак',72,4,1850,2860,3,2],
    'bag.sling':['Слинг',6,0,190,360,1,1],
    'bag.courier':['Курьерская сумка',16,0,440,990,2,1],
    'bag.duffel':['Дорожная сумка',30,0,760,1750,2,2],
    'pouch.belt':['Поясной подсумок',2,0,80,150,1,1],
    'pouch.utility':['Универсальный подсумок',4,0,135,190,1,1],
    'pouch.field':['Полевой подсумок',6,0,180,340,1,1]
  };
  // Each pair shares one equipment type; left and right point to different items.
  const slotList={
    pack:['Спина','pack'],bag:['Плечо','bag'],pouchL:['Подсумок Л','pouch'],pouchR:['Подсумок П','pouch'],
    vest:['Разгрузка','vest'],belt:['Ремень','belt'],handL:['Левая рука','hand'],handR:['Правая рука','hand'],
    hat:['Головной убор','hat'],face:['Маска','face'],scarf:['Шарф','scarf'],shirt:['Рубашка','shirt'],
    inner:['Термобельё','inner'],jacket:['Куртка','jacket'],pants:['Брюки','pants'],under:['Бельё','under'],
    gloveL:['Перчатка Л','glove'],gloveR:['Перчатка П','glove'],sockL:['Носок Л','sock'],sockR:['Носок П','sock'],
    shoeL:['Обувь Л','shoe'],shoeR:['Обувь П','shoe'],
    eye:['Очки','eye'],ear:['Гарнитура','ear'],pendant:['Кулон','pendant'],collar:['Чокер','collar'],
    watchL:['Часы Л','watch'],watchR:['Часы П','watch'],charm:['Оберег','charm'],badge:['Значок','badge'],
    braceletL:['Браслет Л','bracelet'],braceletR:['Браслет П','bracelet'],ringL:['Кольцо Л','ring'],ringR:['Кольцо П','ring']
  };
  const labels={main:'Поклажа',outer:'Боковые стропы',reserve:'Из старой укладки'};
  const equipLabels={};
  for(const [key,[name,kind]] of Object.entries(slotList)){
    labels[key]=name;
    if(!['pack','bag','pouch'].includes(kind))equipLabels[kind]=name.replace(/ [ЛП]$/,'');
  }
  equipLabels.hand='Ручная кладь';
  for(const [id,[name,gain]] of Object.entries(bags))equipLabels[id]=name+' (+'+gain+')';
  const templates=[
    ['Спичка',.1,.35,1,1],['Коробок спичек',12,32,1,1],['Аптечка',760,2450,3,2],
    ['Термос',1150,1440,1,3],['Фляга',850,960,1,2],['Сухой паёк',480,790,2,1],
    ['Фонарь',320,570,1,2,'hand'],['Полевой журнал',230,420,2,1],['Карандаш',8,14,1,1],
    ['Моток троса',1300,1750,2,2],['Спальный коврик',640,5100,6,2],['Ледоруб',1350,1200,6,1,'hand'],
    ['Тёплая куртка',1100,2570,3,2,'jacket'],['Флисовая шапка',120,350,1,1,'hat'],['Защитные очки',160,740,2,1,'eye'],
    ['Перчатка',90,250,1,1,'glove'],['Шерстяной носок',40,100,1,1,'sock'],['Ботинок',670,1400,2,2,'shoe'],
    ['Кулон',25,20,1,1,'pendant'],['Часы',70,75,1,1,'watch'],['Чокер',45,30,1,1,'collar'],
    ...Object.entries(bags).map(([id,[name,,,g,v,w,h]])=>[name,g,v,w,h,id])
  ].map(([name,grams,ml,w,h,equip=''])=>({name,grams,ml,w,h,equip}));
  const mass=i=>Math.round(i.grams*i.qty*100)/100;
  const volume=i=>Math.round(i.ml*i.qty*100)/100;
  const size=i=>i.rot?[i.h,i.w]:[i.w,i.h];
  const empty=()=>({limit:22000,items:[],...globalThis.PPKMarketModel.empty()});
  const bounded=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
  const amount=n=>Number.isFinite(n)&&n>=.01&&n<=250000&&Math.abs(n*100-Math.round(n*100))<1e-6;
  function exact(o,fields){
    return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===fields.length&&fields.every(f=>Object.hasOwn(o,f));
  }
  const fields=['id','name','qty','ml','grams','w','h','slot','x','y','rot','equip','note'];
  function checkItem(i){
    if(!i||typeof i.name!=='string'||!i.name.trim()||i.name.length>70||/[\p{Cc}\p{Cf}]/u.test(i.name))return 'Введите название до 70 знаков.';
    if(!bounded(i.w,1,10)||!bounded(i.h,1,10)||!bounded(i.qty,1,9999)||!amount(i.grams)||!amount(i.ml))return 'Проверьте вес, объём, размер и количество.';
    if(typeof i.equip!=='string'||(i.equip!==''&&!Object.hasOwn(equipLabels,i.equip)))return 'Выберите тип снаряжения.';
    if(i.equip&&i.qty!==1)return 'Снаряжение выдаётся поштучно.';
    if(typeof i.note!=='string'||i.note.length>450||i.note.includes('\0'))return 'Описание может содержать до 450 знаков.';
    return '';
  }
  function itemError(i){
    if(!exact(i,fields)||typeof i.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(i.id)||
      typeof i.slot!=='string'||!Object.hasOwn(labels,i.slot)||typeof i.rot!=='boolean'||
      !bounded(i.x,0,9)||!bounded(i.y,0,12))return 'Проверьте данные предмета.';
    return checkItem(i);
  }
  function canWear(i,slot){
    if(!Object.hasOwn(slotList,slot))return false;
    const type=slotList[slot][1];
    return i.qty===1&&((type==='hand'&&!bags[i.equip])||i.equip.split('.')[0]===type);
  }
  function measure(inv){
    const equipped={},outer=[],packed=[],reserve=[];
    let total=0,count=8,hooks=0,ml=0;
    for(const i of inv.items){
      total+=mass(i);
      if(i.slot==='main'){packed.push(i);ml+=volume(i);}
      else if(i.slot==='outer')outer[i.x]=i;
      else if(i.slot==='reserve')reserve.push(i);
      else {
        equipped[i.slot]=i;
        const b=bags[i.equip];
        if(b&&canWear(i,i.slot)){count+=b[1];hooks+=b[2];}
      }
    }
    const cols=count<=8?4:count<=24?6:count<=48?8:10;
    return {equipped,outer,packed,reserve,total:Math.round(total*100)/100,count,hooks,ml,cols,rows:Math.ceil(count/cols)};
  }
  const collision='Место занято.';
  function positionError(stats,i,others){
    const [w,h]=size(i);
    if(i.x+w>stats.cols||i.y+h>stats.rows||(i.y+h-1)*stats.cols+i.x+w>stats.count)return 'Предмет выходит за пределы сетки.';
    let n=volume(i);
    if(n>unit*w*h+.00001)return 'Объём превышает 500 мл на ячейку.';
    for(const other of others){
      const [ow,oh]=size(other);
      if(other.x>=i.x+w||other.y>=i.y+h||i.x>=other.x+ow||i.y>=other.y+oh)continue;
      if(w*h!==1||ow*oh!==1)return collision;
      n+=volume(other);
      if(n>unit+.00001)return 'Общий объём мелочей превысил 500 мл.';
    }
    return '';
  }
  function hookError(i){
    if(mass(i)>2500||volume(i)>6000)return 'На стропе помещается до 2,5 кг и 6 л.';
    return '';
  }
  function validate(inv){
    if(!exact(inv,['items','limit','wallet','offers'])||!Array.isArray(inv.items)||inv.items.length>maxItems)return 'Проверьте состав инвентаря.';
    if(!bounded(inv.limit,100,250000))return 'Предел веса от 0,1 до 250 кг.';
    const ids=new Set(),worn=new Set();
    for(const i of inv.items){
      const err=itemError(i);
      if(err)return err;
      if(ids.has(i.id))return 'Такой предмет уже есть.';
      ids.add(i.id);
      if(i.slot==='main')continue;
      if(i.y||i.rot||(i.slot!=='outer'&&i.x))return 'Проверьте положение снаряжения.';
      if(i.slot==='reserve')continue;
      const key=i.slot+i.x;
      if(worn.has(key))return collision;
      worn.add(key);
      if(i.slot!=='outer'&&!canWear(i,i.slot))return 'Нельзя надеть «'+i.name+'» на это место.';
    }
    const s=measure(inv);
    if(s.total>inv.limit+.00001)return 'Превышен предел веса.';
    if(s.outer.length>s.hooks)return 'Для крепления нужен рюкзак с подходящими стропами.';
    for(const i of s.outer)if(i&&hookError(i))return hookError(i);
    const others=[];
    for(const i of s.packed){
      const err=positionError(s,i,others);
      if(err)return i.name+' · '+err;
      others.push(i);
    }
    return globalThis.PPKMarketModel.validate(inv);
  }
  // SQL JSONB does not preserve key order. Item identity and financial data must
  // be compared independently of serialization order on the server and client.
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  }
  function validateMove(before,after){
    const error=validate(after);
    if(error)return error;
    const denied='Можно перемещать только выданные предметы.';
    if(validate(before)||before.limit!==after.limit||before.items.length!==after.items.length||
      !same(before.wallet,after.wallet)||!same(before.offers,after.offers))return denied;
    const original=new Map(before.items.map(i=>[i.id,i]));
    for(const i of after.items){
      const was=original.get(i.id);
      if(!was||(i.slot==='reserve'&&was.slot!=='reserve')||
         ['name','grams','ml','qty','w','h','equip','note'].some(k=>i[k]!==was[k]))return denied;
    }
    return '';
  }
  function locate(s,i,others,mergeFirst=false){
    if(volume(i)>unit*i.w*i.h+.00001)return null;
    const turns=i.w===i.h?[i.rot]:[i.rot,!i.rot];
    const small=i.w*i.h===1;
    const fit={...i,slot:'main'};
    if(small&&mergeFirst){
      for(const p of others)if(p.w*p.h===1){
        fit.x=p.x;fit.y=p.y;
        if(!positionError(s,fit,others))return fit;
      }
    }
    for(const rot of turns){
      fit.rot=rot;
      const [w,h]=size(fit);
      for(fit.y=0;fit.y<=s.rows-h;fit.y++)for(fit.x=0;fit.x<=s.cols-w;fit.x++){
        if(small&&!mergeFirst&&others.some(o=>o.x===fit.x&&o.y===fit.y))continue;
        if(!positionError(s,fit,others))return fit;
      }
    }
    return small&&!mergeFirst?locate(s,i,others,true):null;
  }
  function repack(inv,legacyGroups=null){
    const s=measure(inv),stored=[];
    const prepared=inv.items.filter(i=>i.slot!=='main'&&(i.slot!=='outer'||i.x<s.hooks));
    const pending=inv.items.filter(i=>!prepared.includes(i)).sort((a,b)=>b.w*b.h-a.w*a.h||volume(b)-volume(a));
    // Keep an existing group of small objects together without burying
    // unrelated pieces when there is space to show them individually.
    const groups=new Map();
    for(const i of pending){
      const key=legacyGroups?.get(i.id)??(i.slot+':'+i.x+':'+i.y);
      const group=i.w*i.h===1&&groups.get(key);
      const shared=group&&{...i,slot:'main',x:group.x,y:group.y};
      const fit=shared&&!positionError(s,shared,stored)?shared:locate(s,i,stored);
      if(fit){
        if(i.w*i.h===1)groups.set(key,fit);
        stored.push(fit);
      }
      else if(legacyGroups)prepared.push({...i,slot:'reserve',x:0,y:0,rot:false});
      else return {error:'Нет места для «'+i.name+'». Освободите ячейки или добавьте сумку.'};
    }
    const next={...inv,items:prepared.concat(stored)};
    const error=validate(next);
    return error?{error}:{inventory:next};
  }
  function place(inv,item,slot='main',pos=null){
    if(!Object.hasOwn(labels,slot)||slot==='reserve')return {error:'Выберите место.'};
    const was=inv.items.find(i=>i.id===item.id);
    let next={...inv,items:inv.items.filter(i=>i.id!==item.id)};
    let i={...item,slot,x:pos?.x??0,y:pos?.y??0,rot:slot==='main'&&!!item.rot};
    const bad=itemError(i);
    if(bad)return {error:bad};
    if(slot!=='outer'&&slot!=='main'&&!canWear(i,slot))return {error:'Предмет не подходит для этого места.'};
    const old=slot!=='main'&&next.items.find(o=>o.slot===slot&&o.x===i.x);
    if(old){
      // A replacement is an exchange, not a deletion.
      next.items=next.items.filter(o=>o!==old);
      const swap=was&&was.slot!=='main'&&was.slot!=='reserve'&&(was.slot==='outer'||canWear(old,was.slot));
      next.items.push({...old,slot:swap?was.slot:'main',x:swap?was.x:0,y:0,rot:false});
    }
    const bagChange=!!(bags[i.equip]||bags[old?.equip]||bags[was?.equip]);
    if(slot==='main'&&!pos){
      const s=measure(next);
      const fit=locate(s,i,s.packed);
      if(!fit&&!bagChange)return {error:'Нет места нужной формы или превышен объём ячеек.'};
      if(fit)i=fit;
    }
    next.items.push(i);
    const err=validate(next);
    if(!err)return {inventory:next};
    if(old||(bagChange&&(!pos||slot!=='main')))return repack(next);
    return {error:err};
  }
  function placeAuto(inv,item){
    const base={...item,x:0,y:0,slot:'main',rot:false};
    const err=itemError(base);
    if(err)return {error:err};
    if(inv.items.some(i=>i.id===item.id))return {error:'Повторный идентификатор.'};
    const main=place(inv,base);
    if(!main.error)return main;
    const s=measure(inv);
    if(base.equip)for(const slot of Object.keys(slotList)){
      if(!s.equipped[slot]&&canWear(base,slot)&&slotList[slot][1]===base.equip.split('.')[0]){
        const worn=place(inv,base,slot);
        if(!worn.error)return worn;
      }
    }
    if(Math.max(base.w,base.h)>=4)for(let x=0;x<s.hooks;x++)if(!s.outer[x]){
      const hook=place(inv,base,'outer',{x,y:0});
      if(!hook.error)return hook;
    }
    return main;
  }
  function upgrade(inv,demo=false){
    if(!inv?.gear)return globalThis.PPKMarketModel.upgrade(inv,demo);
    const updated=globalThis.PPKMarketModel.upgrade({limit:inv.limit,items:[]},demo);
    const previous=new Set(inv.items.map(i=>i.id));
    const idFor=id=>{let key=id,n=1;while(previous.has(key))key=id+'_'+n++;return key;};
    for(const [key,slot] of [['pack','pack'],['bag','bag'],['pouch1','pouchR'],['pouch2','pouchL']]){
      if(!inv.gear[key])continue;
      const equip=key.replace(/[12]/,'')+'.'+inv.gear[key];
      const b=templates.find(i=>i.equip===equip);
      if(!b)throw Error('Неизвестный тип снаряжения.');
      updated.items.push({...b,id:idFor('gear_'+key),qty:1,note:'',slot,x:0,y:0,rot:false});
    }
    for(const i of inv.items){
      const equip=i.qty===1?templates.find(t=>t.name===i.name)?.equip||'':'';
      const outside=i.slot==='outer';
      updated.items.push({...i,equip,note:'',slot:outside?'outer':'main',rot:outside?false:i.rot});
    }
    // A very full legacy rectangle may not tile a single panel. Such pieces
    // are listed separately, keep their weight and can only leave the reserve.
    const result=repack(updated,new Map(inv.items.map(i=>[i.id,i.slot+':'+i.x+':'+i.y])));
    if(result.error)throw Error(result.error);
    return result.inventory;
  }
  function demo(){
    const items=[];
    function put(id,name,slot='main',x=0,y=0,qty=1,extra={}){
      items.push({...templates.find(i=>i.name===name),id,name,note:'',qty,slot,x,y,rot:false,...extra});
    }
    put('pack','Маршрутный рюкзак','pack');
    put('bag','Слинг','bag');
    put('pouch1','Поясной подсумок','pouchR');
    put('pouch2','Универсальный подсумок','pouchL');
    put('flask','Термос','main',0,0);
    put('med','Аптечка','main',1,0);
    put('rope','Моток троса','main',4,0);
    put('ration','Сухой паёк','main',6,0,2,{h:2});
    put('light','Фонарь','main',8,0);
    put('coat','Тёплая куртка','main',1,2);
    put('rug','Спальный коврик','outer');
    put('book','Полевой журнал','main',4,2);
    put('box','Коробок спичек','main',9,0);
    put('match','Спичка','main',9,0,3);
    put('key','Ключ от ангара','main',9,1,1,{w:1,h:1,grams:17,ml:12,equip:''});
    put('pen','Карандаш','main',8,2);
    put('goggles','Защитные очки','main',6,2);
    put('snow','Шерстяной носок','sockL');
    put('wool','Шерстяной носок','sockR',0,0,1,{name:'Полосатый носок'});
    put('time','Часы','watchL');
    put('axe','Ледоруб','main',4,3);
    return {limit:22000,items,...globalThis.PPKMarketModel.demo()};
  }
  globalThis.PPKInventoryModel={empty,demo,upgrade,validate,validateMove,measure,place,placeAuto,repack,
    size,mass,volume,canWear,labels,bags,equipLabels,slotList,templates,unit,checkItem};
})();

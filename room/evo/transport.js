// Display names and the rules shared with the EVO-5 request handler.
// No default grants: a mark in a biography is not an issued vehicle.
(() => {
  'use strict';
  const empty=()=>({enabled:false,location:'',vehicles:[],parts:[],orders:[],history:[]});
  const places=['Чайнотаун','ББМ','Завод «Ульм»','Отщепенцы'];
  const slots={roof:'Крыша',cabin:'Кабина',drive:'Ходовая',hull:'Корпус',paint:'Окраска',extra:'Доп. оборудование',engine:'Силовой агрегат',armor:'Бортовая защита',special:'Спецоборудование'};
  const kits={expedition:'Экспедиционный багажник',survey:'Антенна связи',service:'Ремонтный кран'};
  const paints={orange:'Оранжевый',snow:'Белый',olive:'Оливковый',graphite:'Графитовый',blue:'Синий'};
  const models={mt07:'МТ-07',scout:'Бронемашина 8×8',apc:'Бронетранспортёр 8×8',crane:'Тягач с краном 8×8',rally:'Раллийный внедорожник 4×4',vehicle:'Автомобиль',trailer:'Прицеп',trawler:'Тральщик',titan:'Титан',custom:'Свой проект'};
  const visuals={
    roof:{rack:'Грузовая корзина',...kits},cabin:{lamps:'Дополнительные фары'},
    drive:{chains:'Зимний комплект',terrain:'Внедорожные колёса',snowtrack:'Широкие гусеницы'},
    engine:{power:'Сменный двигатель'},armor:{panels:'Защитные панели'},
    special:{canopy:'Высокий тент',snorkel:'Шноркель',optics:'Мачта наблюдения',rescue:'Спасательная укладка',thermal:'Автономный отопитель'},
    hull:{guard:'Защитная дуга'},extra:{supplies:'Бортовые кофры'},paint:paints
  };
  Object.values(visuals).forEach(Object.freeze);
  const rendered=model=>['mt07','scout','apc','crane','rally'].includes(model);
  const exclusive={expedition:'mt07',survey:'mt07',service:'mt07',snowtrack:'mt07',
    canopy:'crane',snorkel:'rally',optics:'scout',rescue:'apc',thermal:'mt07'};
  const systems={motor:'Двигатель',running:'Ходовая',body:'Корпус',electric:'Электрика'};
  // L and R are always relative to the direction of travel.
  // Empty legacy readings do not imply any kind of visible damage.
  const damage={
    dentL:'Вмятина слева',dentR:'Вмятина справа',lampL:'Разбита левая фара',lampR:'Разбита правая фара',
    flatL:'Спущена передняя левая шина',flatR:'Спущена передняя правая шина',dirt:'Грязь',ice:'Обледенение'
  };
  const damageUnit={dentL:'body',dentR:'body',lampL:'electric',lampR:'electric',flatL:'running',flatR:'running',dirt:'',ice:''};
  function damageList(v){
    return Array.isArray(v?.damage)?Object.keys(damage).filter(k=>v.damage.includes(k)):[];
  }
  function damageName(model,key){
    if(model==='mt07'){
      if(key==='flatL')return 'Повреждена левая гусеница';
      if(key==='flatR')return 'Повреждена правая гусеница';
    }
    if(!rendered(model)){
      if(key==='flatL')return 'Ходовая слева';
      if(key==='flatR')return 'Ходовая справа';
    }
    return Object.hasOwn(damage,key)?damage[key]:'';
  }
  const readings={...systems,fuel:'Топливо',load:'Прочая нагрузка',capacity:'Грузоподъёмность'};
  const cargo=k=>k==='load'||k==='capacity';
  function reading(k,v){
    if(v==null)return 'Нет данных';
    return v.toLocaleString('ru-RU')+(cargo(k)?' кг':' %');
  }
  // Clear rectangles of the opened compartment in metres, +Z up. They are
  // deliberately independent of the fit-out on the outside of the vehicle.
  const bays={
    crane:[[-1.25,1.14,2.0385,1.25,4.74,2.4385]],
    rally:[[-.55,.70,.7815,.55,1.50,1.3815]],
    apc:[[-.65,-1.24,1.055,.05,1.66,2.355]],
    scout:[[-.65,-.935,1.055,.65,-.335,2.055],[-1.3,-1.05,1.87,-.9,1.45,2.07],[.9,-1.05,1.87,1.3,1.45,2.07]],
    mt07:[[-1.64,-1.86,2.123,-.54,2.44,3.623]]
  };
  for(const list of Object.values(bays)){list.forEach(Object.freeze);Object.freeze(list);}
  const canLoad=i=>!!i&&i.equip!=='evo5'&&i.id!=='evo5-issued'&&
    ['main','outer','pocket','handL','handR','reserve'].includes(i.slot);
  const kg=g=>g==null?'Не задано':g===0?'0 кг':g>=1000?Number((g/1000).toFixed(5)).toLocaleString('ru-RU',{maximumFractionDigits:5})+' кг':
    Number(g.toFixed(2)).toLocaleString('ru-RU',{maximumFractionDigits:2})+' г';
  const rounded=n=>Math.round(n*100)/100;
  const lotMass=lot=>rounded([lot.item,...lot.inside||[]].reduce((n,i)=>n+rounded(i.grams*i.qty),0));
  const packing={crate:'Ящик',bag:'Тюк',barrel:'Бочка',med:'Аптечка',water:'Фляга',fuel:'Канистра',
    ration:'Провизия',tool:'Инструменты',roll:'Скатка',parts:'Запчасти',case:'Кейс'};
  function wrapping(i){
    const name=i.name.toLowerCase();
    for(const [kind,re] of [
      ['barrel',/бочк|бочон|бидон/],['fuel',/канистр|керосин|топлив|бензин|солярк|дизел/],
      ['water',/термос|бутыл|фляг|вода|воды|баллон/],['med',/аптеч|медик|лекар|бинт|шприц|перевяз|таблет|медиц|антисептик/],
      ['roll',/спальн|коврик|скатк|одеял|тент|палатк/],['bag',/сумк|мешок|рюкзак|куртк|брюк|шапк|рубаш|пуховик|штаны|свитер|жилет|шарф/],
      ['parts',/двигател|запчаст|детал|подшипник|ремкомплект|катушк|трос|аккумулятор|шестерн|фильтр/],
      ['tool',/ключ|инструмент|отвёрт|топор|молот|мультитул|лопат|монтиров|ледоруб|паяльник|пассатиж/],
      ['ration',/па[её]к|рацион|натурал|туш[её]нк|продукт|печень|консерв|крупа|сухар|хлеб|чай|шоколад|галет/],
      ['case',/кейс|камера|гарнитур|очки|раци[яи]|прибор|фонарь|тестер|компас/]
    ])if(re.test(name))return kind;
    return 'crate';
  }
  // The inventory has a silhouette and millilitres, not dimensions in metres.
  // Reserve whole 10 cm floor cells and cm in height. Volume is a lower bound,
  // each stack has its own package, nested contents stay in the container.
  function parcel(lot,index){
    const i=lot.item,kind=wrapping(i),bulk=Math.ceil(i.ml*i.qty);
    const tall=kind==='barrel'||kind==='fuel'||kind==='water';
    const ratio=tall?1:Math.min(3.5,Math.max(i.w,i.h)/Math.min(i.w,i.h));
    const ls=tall?(kind==='barrel'?1.42:1.75):.71;
    const edge=Math.cbrt(bulk/1000/ratio/ls);
    let w=Math.max(2,Math.ceil(edge),tall?2:Math.min(i.w,i.h));
    let d=Math.max(2,Math.ceil(edge*ratio),tall?2:Math.max(i.w,i.h));
    if(kind==='fuel')d=Math.max(d,3);
    const fill=kind==='barrel'||kind==='water'?.74:kind==='roll'?.73:.97;
    const h=Math.max(tall?27:16,Math.ceil(bulk/((w*10-1.2)*(d*10-1.2)*fill))+1,
      Math.round(Math.min(w,d)*10*ls));
    return {index,w,d,h,kind};
  }
  function cargoStats(v,move=null){
    const lots=v?.cargo||[],space=bays[v?.model]||[],base=v?.condition?.load??null;
    const grams=rounded(lots.reduce((n,lot)=>n+lotMass(lot),0));
    const capacity=v?.condition?.capacity==null?null:v.condition.capacity*1000;
    const total=rounded(grams+(base||0)*1000);
    const boxes=[],grids=space.map(([x,y,z,r,b,t])=>{
      const w=Math.round((r-x)*10),d=Math.round((b-y)*10);
      return {x,y,z,w,d,h:Math.round((t-z)*100),height:new Int16Array(w*d),support:new Int16Array(w*d)};
    });
    let floor=0,used=0,volume=0,occupied=0,error='';
    for(const g of grids){floor+=g.w*g.d;volume+=g.w*g.d*g.h/10;}
    // A manual move freezes all other packages, including the levels of
    // supported items. No height or size is ever accepted from the client.
    const queue=lots.map((lot,index)=>({...parcel(lot,index),pin:lot.place}));
    const rank=p=>p.index===move?.index?Infinity:p.pin?p.pin.z:1e6;
    queue.sort((a,b)=>rank(a)-rank(b)||b.w*b.d-a.w*a.d||b.h-a.h||a.index-b.index);
    for(const p of queue){
      let best=null;
      const moving=p.index===move?.index,pin=moving?move:p.pin;
      const options=pin?[pin.turn]:p.w===p.d?[false]:[false,true];
      for(const g of grids)for(const turn of options){
        const w=turn?p.d:p.w,d=turn?p.w:p.d;
        if(p.h>g.h)continue;
        if(pin&&(grids[pin.bay]!==g||pin.x<0||pin.y<0||pin.x+w>g.w||pin.y+d>g.d))continue;
        // A package must sit fully on the floor or on ONE load-bearing box.
        // A soft bundle, handle or gap can never act as a shelf.
        for(let y=pin?.y??0;y<=(pin?pin.y:g.d-d);y++)for(let x=pin?.x??0;x<=(pin?pin.x:g.w-w);x++){
          const a=x+y*g.w,z=g.height[a],on=g.support[a];
          if(pin&&!moving&&z!==pin.z)continue;
          if(on<0||z+p.h>g.h||best&&z>=best.z)continue;
          let valid=true;
          for(let j=0;j<d&&valid;j++)for(let k=0;k<w;k++){
            if(g.support[a+j*g.w+k]!==on){valid=false;break;}
          }
          if(valid)best={x,y,z,w,d,g,turn};
        }
      }
      if(!best){
        error=moving?'Нужна свободная площадка или ровный ящик подходящего размера.':
          pin?'Сначала снимите груз сверху.':!grids.length?'У этой модели нет грузового отсека.':'Не хватает места для «'+lots[p.index].item.name+'».';
        break;
      }
      const {x,y,z,w,d,g,turn}=best;
      const flat=['crate','case','ration','med','tool','parts'].includes(p.kind);
      for(let j=0;j<d;j++)for(let k=0;k<w;k++){
        const a=x+k+(y+j)*g.w;g.height[a]=z+p.h;g.support[a]=flat?p.index+1:-1;
      }
      if(!z)used+=w*d;
      occupied+=w*d*p.h/10;
      boxes.push({place:{bay:grids.indexOf(g),x,y,z,turn},x:g.x+(x+w/2)*.1,y:g.y+(y+d/2)*.1,z:g.z+z*.01,
        w:w*.1-.012,d:d*.1-.012,h:p.h*.01-.004,kind:p.kind,turn,seed:p.index+1,index:p.index});
    }
    const excess=capacity==null?0:rounded(Math.max(0,total-capacity));
    if(!error&&excess)error='Перегруз на '+kg(excess)+'.';
    return {grams,total,capacity,base,boxes,used,floor,volume:rounded(volume),occupied:rounded(occupied),error,excess};
  }
  function rearrange(v,index,target){
    const lots=v?.cargo||[],before=cargoStats(v);
    if(!lots.length)return {error:'Отсек пуст.'};
    const cargo=lots.map(({item,inside})=>({item,inside}));
    if(index===null){
      const stats=cargoStats({...v,cargo});
      if(stats.boxes.length!==lots.length)return {error:stats.error};
      return {cargo,stats};
    }
    const {bay,x,y,turn}=target||{};
    if(!Number.isSafeInteger(index)||!lots[index]||![bay,x,y].every(Number.isSafeInteger)||
       !bays[v.model]?.[bay]||typeof turn!=='boolean'||before.boxes.length!==lots.length)
      return {error:'Проверьте груз и координаты.'};
    for(const box of before.boxes)cargo[box.index].place=box.place;
    const stats=cargoStats({...v,cargo},{index,bay,x,y,turn});
    if(stats.boxes.length!==lots.length)return {error:stats.error};
    const box=stats.boxes.find(b=>b.index===index);
    cargo[index].place=box.place;
    return {cargo,stats,box};
  }
  function fits(model,slot,key){
    if(!key)return true;
    if(!Object.hasOwn(visuals,slot)||!Object.hasOwn(visuals[slot],key))return false;
    if(Object.hasOwn(exclusive,key))return model===exclusive[key];
    if(key==='terrain')return rendered(model)&&model!=='mt07';
    return slot==='paint'||rendered(model);
  }
  // Apply a proposed swap to a separate view. Only a confirmed order changes the sheet.
  function appearance(g,v,trial=null){
    const mounted={};
    for(const p of g.parts){
      if(v.id&&p.vehicle===v.id&&p.visual&&fits(v.model,p.slot,p.visual))mounted[p.slot]=p.visual;
    }
    if(trial&&!reason(g,v,trial)){
      if(trial.vehicle||!trial.visual)delete mounted[trial.slot];
      else mounted[trial.slot]=trial.visual;
    }
    const {roof,paint,...parts}=mounted;
    const kit=Object.hasOwn(kits,roof)?roof:'none';
    if(roof&&kit==='none')parts.roof=roof;
    return {model:v.model,kit,paint:paint||null,parts,damage:damageList(v),project:!v.id};
  }
  const aliases=new Map([['бункер большой мамочки',places[1]],['б.б.м.',places[1]],['чайно-таун',places[0]],
    ['ульм',places[2]],['завод ульм',places[2]],['завод "ульм"',places[2]],...places.map(p=>[p.toLowerCase(),p])]);
  const place=s=>{
    const clean=typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/gu,' '):'';
    return aliases.get(clean.toLowerCase())||clean;
  };
  const same=(a,b)=>!!place(a)&&place(a).toLowerCase()===place(b).toLowerCase();
  function reason(g,v,p,ignoreId=null){
    if(!g?.enabled)return 'Мастерская закрыта для этого конвоира.';
    if(!g.location)return 'Администратор ещё не указал место конвоира.';
    if(!v)return 'Сначала выберите транспорт.';
    if(!p)return 'Детали нет на складе.';
    if(p.vehicle&&p.vehicle!==v.id)return 'Уже установлено на другой машине.';
    if(!p.vehicle&&!fits(v.model,p.slot,p.visual))
      return Object.hasOwn(exclusive,p.visual)?'Подходит только для модели «'+models[exclusive[p.visual]]+'».':
        p.visual==='terrain'?'Для этой машины нужны гусеницы.':'У этой машины другое крепление.';
    if(!same(g.location,v.location))return 'Машина находится в другом месте — '+v.location+'.';
    if(!same(g.location,p.location))return 'Деталь находится в другом месте — '+p.location+'.';
    if(g.orders.some(o=>o.id!==ignoreId&&o.status==='pending'&&(o.part===p.id||o.vehicle===v.id&&o.slot===p.slot)))
      return 'На эту деталь или место крепления уже есть заявка.';
    return '';
  }
  function visual(g,vehicleId){
    const mounted=g.parts.filter(p=>p.vehicle&&p.vehicle===vehicleId);
    return {kit:mounted.find(p=>p.slot==='roof')?.visual||'none',
            paint:mounted.find(p=>p.slot==='paint')?.visual||'orange'};
  }
  const fleet={rearrange,bays,canLoad,kg,lotMass,wrapping,packing,cargoStats,damage,damageUnit,damageList,damageName,systems,readings,reading,cargo,exclusive,empty,places,place,same,slots,kits,paints,models,reason,visual,visuals,fits,appearance,rendered};
  for(const entry of Object.values(fleet))Object.freeze(entry);
  globalThis.PPKFleet=Object.freeze(fleet);
})();

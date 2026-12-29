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
  const readings={...systems,fuel:'Топливо',load:'Груз',capacity:'Грузоподъёмность'};
  const cargo=k=>k==='load'||k==='capacity';
  function reading(k,v){
    if(v==null)return 'Нет данных';
    return v.toLocaleString('ru-RU')+(cargo(k)?' кг':' %');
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
  const fleet={damage,damageUnit,damageList,damageName,systems,readings,reading,cargo,exclusive,empty,places,place,same,slots,kits,paints,models,reason,visual,visuals,fits,appearance,rendered};
  for(const entry of Object.values(fleet))Object.freeze(entry);
  globalThis.PPKFleet=Object.freeze(fleet);
})();

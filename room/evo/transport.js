// Display names and the rules shared with the EVO-5 request handler.
// No default grants: a mark in a biography is not an issued vehicle.
(() => {
  'use strict';
  const empty=()=>({enabled:false,location:'',vehicles:[],parts:[],orders:[],history:[]});
  const places=['Чайнотаун','ББМ','Завод «Ульм»','Отщепенцы'];
  const slots={roof:'Крыша',cabin:'Кабина',drive:'Ходовая',hull:'Корпус',paint:'Окраска',extra:'Доп. оборудование'};
  const kits={expedition:'Экспедиционный багажник',survey:'Антенна связи',service:'Ремонтный кран'};
  const paints={orange:'Оранжевый',snow:'Белый',olive:'Оливковый',graphite:'Графитовый',blue:'Синий'};
  const models={mt07:'МТ-07',scout:'Бронемашина 8×8',apc:'Бронетранспортёр 8×8',crane:'Тягач с краном 8×8',rally:'Раллийный внедорожник 4×4',vehicle:'Автомобиль',trailer:'Прицеп',trawler:'Тральщик',titan:'Титан',custom:'Свой проект'};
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
    if(v.model!=='mt07'&&p.slot==='roof'&&p.visual)return 'Крепление подходит только для МТ-07.';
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
  const fleet={empty,places,place,same,slots,kits,paints,models,reason,visual};
  for(const entry of Object.values(fleet))Object.freeze(entry);
  globalThis.PPKFleet=Object.freeze(fleet);
})();

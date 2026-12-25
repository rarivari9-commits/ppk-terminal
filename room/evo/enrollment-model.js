// Shared by the application, the commission and the Edge handler.
(() => {
  'use strict';
  const builds=['Худощавое','Стройное','Среднее','Крепкое','Атлетическое','Массивное'];
  const types=['Робот','Андроид','Биооружие','Клон','Синтетик','Другое'];
  function story(id,title,description,grants,bonus,flags={}) {
    return {id,title,description,grants,bonus,locked:false,neuro:false,license:false,active:true,...flags};
  }
  const defaults={version:1,minCharacter:500,minBio:1000,scenarios:[
    story('courier','Первый рейс',
      'До вчерашнего дня вы знали конвоиров по гулу моторов под окнами. Сегодня вам самим нужно встать в очередь к диспетчеру. Машины нет. До склада можно дойти пешком, а талонов за первую ходку хватит на еду и новую сумку. Кто остался ждать вас дома? И почему на этот раз вы не можете вернуться с пустыми руками?',
      {talon:30,misc:10},'Свой дом или жильё семьи. Опишите, с кем живёте и в каком аванпосте. Начинаете без машины.'),
    story('depot','Ключи по наследству',
      'В вашей семье детей учили слушать двигатель раньше, чем читать. В бардачке старой машины осталась путевая книжка. У каждого рейса есть подпись, у последнего — только дата. Теперь за рулём вы. Чью фамилию придётся оправдывать перед «Объединением»? И какой маршрут в семье просили больше не брать?',
      {talon:20,misc:15,fuel:1},'Собственный транспорт класса «Аванпост» и водительские права. Опишите машину, её состояние и семейную историю.',{license:true}),
    story('winter','Неприкрытая жестокость',
      'Под щекой хрустит снег. Из перевёрнутого грузовика доносится голос диспетчера. Он вызывает конвой, от которого на дороге остались только следы. На вас нет даже одежды. Что случилось до аварии, решаете вы. Сейчас нужно добраться до рации и назвать хоть одну причину прислать за вами людей.',
      {},'Ни вещей, ни жилья, ни талонов. Инвентарь закрыт, пока ГМ не откроет его по ходу игры.',{locked:true}),
    story('neuro','Второй контур',
      'За ухом два гнезда под ЧД и щепки, рядом катушка с коротким проводом. По кабелю можно связаться со старой техникой, по сети — с устройствами, давшими доступ. С утра в углу зрения мигает чужой позывной. Диспетчер «Объединения» узнал его сразу и просит явиться лично. Кто поставил вам интерфейс и чем вы за него расплатились?',
      {talon:12,misc:5},'НейроЧД. В состоянии видны точные данные о травмах. Внешние показания и доступ к сети в сценах определяет ГМ. При потере связи остаётся локальная диагностика.',{neuro:true}),
    story('seed','Две зимы до цветения',
      'Под грудиной прижилось семя. Ему хватает того скудного света, что пробивается сквозь облака над островом. По утрам в выдохе всё больше кислорода. Врачи отвели вам два года до полного флораморфоза. В конвоях ищут добровольца для доставки похожих семян в теплицы. Кому вы обещали вернуться до того, как пустите корни?',
      {talon:18,medicine:3},'Две зимы до превращения в растение. Укажите дату вживления, первый симптом и что вам сказали о семени. Время идёт по календарю игры.'),
    story('tribe','За чертой костров',
      'Ваши не ставят вешек вдоль дороги. Они узнают безопасный лёд по звуку и помнят, где метель обнажает землю. На последней стоянке у костра появился человек с картой «Объединения». На карте вашего дома нет. Зачем племя отпустило вас с ним и о чём вы поклялись молчать у заставы?',
      {talon:10,misc:20},'Опишите племя, один обычай и навык, которому вас научили. Особые предметы предложите комиссии в инвентаре.'),
    story('veteran','Обратный маршрут',
      'Последний рейс по зимнику вы помните до метра. В отчёте с заставы не хватает одной машины, а в нём стоит ваша подпись. Годы спустя вы приходите к диспетчеру за новым контрактом. На стене висит карта с тем же маршрутом. Кто из старой команды согласится поехать с вами ещё раз?',
      {talon:15,fuel:2,tools:2},'Опыт службы в конвое. Назовите должность и причину ухода. Машина и разрешения согласуются с комиссией.'),
    story('custom','Свой путь',
      'Откуда вы вышли, что берёте с собой и зачем вам «Объединение»? Можете взять за основу один из готовых путей или написать собственную завязку.',
      {},'Опишите стартовые условия. Дополнительные ресурсы выдаёт ГМ после согласования.')
  ]};
  const art={courier:'courier',depot:'depot',winter:'wreck'};
  function scenarioImage(id){return Object.hasOwn(art,id)?'../media/origin-'+art[id]+'.webp':'';}
  const Q=globalThis.PPKQualificationData, I=globalThis.PPKInventoryModel;
  const blank=()=>({discord:'',name:'',callSign:'',race:'',artificial:'',age:'',height:'',weight:'',build:'',carry:22,scenario:'',scenarioText:'',character:'',specialties:[],assessment:Q.blank(),inventory:I.start(22000),extra:'',images:[],bio:'',appearance:'',portrait:''});
  // Game balance only. 175 cm, 75 kg, average build = 22 kg.
  function carry(form){
    const body=[.77,.9,1,1.12,1.26,1.16][builds.indexOf(form.build)]||1;
    const frame=Math.pow((Number(form.height)||175)/175,.26);
    const mass=Math.pow((Number(form.weight)||75)/75,.64);
    return Math.max(1,Math.min(200,Math.round(22*body*frame*mass)));
  }
  const count=s=>typeof s==='string'?[...s.trim().replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'').replace(/\s+/gu,' ')].length:0;
  const sameKeys=(a,keys)=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
  const distinct=(a,pool,max)=>Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(k=>pool.some(s=>s.id===k));
  function assessed(a){
    return sameKeys(a,['scores','x','y','marks'])&&Q.complete(a)&&distinct(a.marks,Q.marks,Q.marks.length);
  }
  function isImage(value){
    if(typeof value!=='string'||value.length>175000||!/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
    try{
      const data=atob(value.slice(23));
      if(data.slice(8,15)!=='WEBPVP8'||data.length<26)return false;
      const byte=i=>data.charCodeAt(i);
      if(byte(4)+byte(5)*256+byte(6)*65536+byte(7)*16777216+8!==data.length)return false;
      let w=0,h=0;
      if(data[15]===' ') {
        w=(byte(26)+byte(27)*256)&16383;h=(byte(28)+byte(29)*256)&16383;
      }else if(data[15]==='L'){
        w=1+byte(21)+(byte(22)&63)*256;h=1+(byte(22)>>6)+byte(23)*4+(byte(24)&15)*1024;
      }else if(data[15]==='X'&&!(byte(20)&2)){
        w=1+byte(24)+byte(25)*256+byte(26)*65536;h=1+byte(27)+byte(28)*256+byte(29)*65536;
      }
      return w>0&&h>0&&w<=1600&&h<=1600;
    }catch{return false;}
  }
  async function image(file){
    if(!file||!/^image\/(png|jpeg|webp)$/i.test(file.type)||file.size>16*1024*1024)throw Error('Выберите PNG, JPG или WebP до 16 МБ.');
    const src=URL.createObjectURL(file),img=new Image();
    try{
      img.src=src;await img.decode();
      const c=document.createElement('canvas'),g=c.getContext('2d');
      g.imageSmoothingQuality='high';
      for(const size of [1380,1080,860,700,540,410]){
        const ratio=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
        c.width=Math.max(1,Math.round(img.naturalWidth*ratio));
        c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
        g.drawImage(img,0,0,c.width,c.height);
        const data=c.toDataURL('image/webp',size>800?.84:.77);
        if(isImage(data))return data;
      }
      throw Error('Изображение не удалось сжать. Попробуйте другой файл.');
    }finally{URL.revokeObjectURL(src);}
  }
  function validate(f,config=defaults) {
    const errors={};
    if(!sameKeys(f,Object.keys(blank())))return {form:'Неверный формат анкеты. Обновите страницу.'};
    function text(key,max,min=0){
      const value=f[key];
      if(typeof value!=='string'||[...value].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value))
        errors[key]='Допустимо до '+max+' символов.';
      else if(count(value)<min)errors[key]=min===1?'Заполните это поле.':'Нужно не менее '+min+' символов.';
    }
    text('discord',64,2);text('name',96);text('callSign',96);
    if(typeof f.discord!=='string'||/[\s\p{Cc}\p{Cf}]/u.test(f.discord)||count(f.discord.replace?.(/^@/,'')||'')<2)errors.discord='Введите ник Discord без пробелов.';
    if(!count(f.name)&&!count(f.callSign))errors.name='Укажите имя, прозвище или позывной.';
    for(const k of ['name','callSign','artificial'])if(/[\p{Cc}\p{Cf}]/u.test(f[k]))errors[k]='Уберите служебные символы или переносы строк.';
    if(!['Человек','Айсум','Искусственный'].includes(f.race))errors.race='Выберите расу.';
    text('artificial',80,f.race==='Искусственный'?1:0);
    if(!Number.isInteger(f.age)||f.age<0||f.age>2000)errors.age='Укажите полный возраст от 0 до 2000 лет.';
    for(const k of ['height','weight'])if(!Number.isFinite(f[k])||f[k]<.1||f[k]>2000)errors[k]='Допустимо значение от 0,1 до 2000.';
    if(!Number.isFinite(f.carry)||f.carry<1||f.carry>200)errors.carry='От 1 до 200 кг.';
    if(!builds.includes(f.build))errors.build='Выберите телосложение.';
    const sc=config.scenarios.find(s=>s.active&&s.id===f.scenario);
    if(!sc)errors.scenario='Выберите доступный сценарий.';
    text('scenarioText',3000,f.scenario==='custom'?1:0);
    text('character',12000,config.minCharacter);text('bio',20000,config.minBio);
    if(!distinct(f.specialties,Q.skills,4)||!f.specialties.length)errors.specialties='Выберите от одной до четырёх специальностей.';
    if(!assessed(f.assessment))errors.assessment='Заполните восемь шкал и обе координаты взглядов.';
    if(sc&&!errors.carry){
      let issue;
      try{issue=I.validateStart(f.inventory,Math.round(f.carry*1000),sc.grants,sc.locked);}
      catch{issue='Проверьте содержимое инвентаря.';}
      if(issue)errors.inventory=issue;
    }
    text('extra',8000);text('appearance',4000);
    if(!Array.isArray(f.images)||f.images.length>4||!f.images.every(isImage))errors.images='Можно добавить до четырёх изображений.';
    if(f.portrait!==''&&!isImage(f.portrait))errors.portrait='Проверьте изображение карточки.';
    if(!count(f.appearance)&&!f.portrait)errors.appearance='Добавьте портрет или опишите внешность.';
    return errors;
  }
  globalThis.PPKEnrollment=Object.freeze({builds,types,defaults,blank,carry,count,validate,assessed,image,scenarioImage});
})();

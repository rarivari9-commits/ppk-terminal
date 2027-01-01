// Shared by the application, the commission and the Edge handler.
(() => {
  'use strict';
  const builds=['Худощавое','Стройное','Среднее','Крепкое','Атлетическое','Массивное'];
  const types=['Робот','Андроид','Биооружие','Клон','Синтетик','Другое'];
  function story(id,title,description,grants,bonus,flags={}) {
    return {id,title,description,grants,bonus,locked:false,license:false,active:true,...flags};
  }
  const defaults={version:5,minCharacter:500,minBio:1000,scenarios:[
    story('courier','Первый рейс',
      'У окошка выдачи вас спрашивают, где машина. Вы показываете на свои ноги. Диспетчер вздыхает, убирает из стопки три накладные и протягивает четвёртую. До соседнего квартала, одна посылка. Хоть сейчас забирай.\n\nЕщё неделю назад вы бы прошли мимо объявления о наборе в «Объединение». Что с тех пор стряслось дома? И кому вы пока не сказали, куда устроились?',
      {talon:30,misc:10},'Вы живёте у семьи или в собственном доме на аванпосте. Машины у вас пока нет.'),
    story('depot','Древнее наследие',
      'Ещё до того, как научиться читать, вы знали, где на семейной карте начинается тонкий лёд. На этом месте бумагу протёрли пальцами три поколения конвоиров. В детстве вам позволяли держать карту. Сегодня в ангаре вам протягивают ключи.\n\nВ диспетчерской «Объединения» вас узнают по фамилии. Кто научил вас вести машину? И какую дорогу старшие до сих пор обходят стороной?',
      {talon:20,misc:15,fuel:1},'Вам достались автомобиль класса «Аванпост» и водительские права. Опишите машину и укажите в оценках, где получили права.',{license:true}),
    story('winter','Неприкрытая жестокость',
      'Вы начинаете без вещей, связей, прошлого. Ни-че-го. Только вы.',
      {},'',{locked:true}),
    story('seed','Флораморфоз',
      '— А сирень можно?\n\nМужчина перед вами долго объяснял, какая именно ему нужна. Белая, махровая. Такую его мать помнила ещё с довоенных времён. Под конец он всё-таки спросил, сможет ли она забрать куст к себе, когда придёт время.\n\nПосле Великой войны над островом всё реже показывалось солнце. Растения гибли, кислорода становилось всё меньше. Тогда протоконвоиры нашли способ вырастить то, что выживет и в этих условиях. Семя предстояло вживить человеку. Со временем оно пустит корни и займёт его место.\n\nТеперь вы понимаете, почему мужчина так долго выбирал.\n\nУтром вы порезали ладонь. К вечеру, когда в филиале «Объединения» вам протянули ручку, от пореза осталась тонкая розовая полоска. Под ней уже можно было разглядеть первую зелёную жилку.\n\nНа что вы потратили первые талоны из выплаты? И ради чего решили провести оставшееся время в конвое?',
      {talon:160,misc:100,medicine:60,fuel:40,metal:20,tools:20},'У всех носителей семени раны заживают быстрее. Растению важно, чтобы вы выжили, пока оно растёт. Обычный срок флораморфоза — два игровых года со дня вживления. К концу этого срока вы полностью превратитесь в растение, которое будет снабжать остров кислородом.\n\nВы сами выбираете, каким растением станете. Можно выбрать любое. Укажите, когда вам вживили семя и как проявились первые изменения.'),
    story('tribe','За чертой костров',
      'Вы родом из одного из племён, сумевших выжить в лесах острова. Порядки нового мира знакомы вам с детства. Вы знаете, где переждать метель, по каким следам распознать лесную тварь и как обойти её стороной. А если она уже взяла ваш след, знаете, как её убить.',
      {talon:10,misc:20},'Расскажите о племени, его обычаях и том, чему вас научили дома. Особые вещи можно предложить комиссии в инвентаре.'),
    story('veteran','Новое начало',
      'Диспетчер выдвигает нижний ящик и достаёт вашу старую карточку. В уголке всё та же фотография моста Джулиано. Где он, никто так и не выяснил.\n\nКогда-то вы уже ходили в рейсы с «Объединением» или брали заказы у своих, по знакомству. Потом на какое-то время сошли с маршрута. Сегодня вы снова здесь, и диспетчер по привычке тянется к журналу выезда.\n\n«Напарника тебе подобрать или сам позвонишь?»',
      {talon:15,fuel:2,tools:2},'У вас есть опыт службы в конвое. Назовите свою должность и причину ухода. Машину и допуски согласуйте с комиссией.'),
    story('custom','Свой путь',
      'Очередь уже вышла на улицу, а вы всё стоите у доски объявлений. Среди просьб разыскать родных и предложений обменять топливо висит листок с эмблемой «Объединения». Что на нём написано, раз вы решили встать в конец очереди?\n\nМожно начать совсем иначе. Выберите место, вспомните, кого оставили там, и расскажите, как вас занесло в конвой.',
      {},'Укажите, с чем хотите начать игру. Дополнительные ресурсы согласуйте с ГМ.')
  ]};
  const art={courier:'hall.webp',depot:'hangar.webp',winter:'wreck.webp',seed:'seed.webp',tribe:'tribe.webp',veteran:'truck.webp',custom:'crossroads.webp'};
  function scenarioImage(id){return Object.hasOwn(art,id)?'../media/origin-'+art[id]:'';}
  const Q=globalThis.PPKQualificationData, I=globalThis.PPKInventoryModel;
  const optional={specialty:1200,equipment:8000,quotes:2000,music:500};
  const dossierLimits=Object.freeze({build:80,artificial:80,scenarioText:3000,character:12000,appearance:4000,extra:8000,...optional});
  const blank=()=>({discord:'',name:'',callSign:'',race:'',artificial:'',age:'',height:'',weight:'',build:'',carry:22,scenario:'',scenarioText:'',character:'',specialties:[],assessment:Q.blank(),inventory:I.start(22000),extra:'',images:[],bio:'',appearance:'',portrait:'',specialty:'',equipment:'',quotes:'',music:''});
  // Keep the accepted form as submitted. Only the owner's live sheet can override it.
  function currentForm(character,application){
    const original=application?.form||{},p=character?.profile||{};
    const form={...original};
    for(const key of ['name','callSign','race','role','age','height','weight','bio']){
      if(Object.hasOwn(p,key))form[key]=p[key];
    }
    for(const key of Object.keys(dossierLimits))form[key]=p.dossier?.[key]??original[key]??'';
    if(form.race!=='Искусственный')form.artificial='';
    if(character?.inventory){
      form.inventory=character.inventory;
      form.carry=Number.isFinite(form.inventory.limit)?form.inventory.limit/1000:null;
    }
    return form;
  }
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
    return sameKeys(a,['scores','x','y','marks','documents'])&&Q.complete(a)&&distinct(a.marks,Q.marks,Q.marks.length);
  }
  function conflict(a,sc,specialties){
    if(!a||!Array.isArray(a.marks))return 'Заполните оценки.';
    if(!Array.isArray(specialties)||!specialties.includes('pilot')){
      if(a.marks.includes('titan'))return 'Для «Титана» нужна специальность «Пилот».';
      if(a.marks.includes('piloting')&&a.documents?.piloting?.fake!==true)return 'Без специальности «Пилот» можно указать только поддельную лицензию пилота.';
    }
    if(sc?.license&&(!a.marks.includes('vehicle')||!a.marks.includes('driving')))return 'В этом сценарии предусмотрены машина и водительские права.';
    if(sc?.locked&&a.marks.some(id=>Q.transportIds.includes(id)||id==='property'))return 'При старте без вещей уберите отметки о транспорте и недвижимости.';
    if(sc?.id==='courier'&&a.marks.some(id=>Q.transportIds.includes(id)))return 'Первый рейс начинается без транспорта. Снимите отметки или смените сценарий.';
    return '';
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
    // Older drafts and clients may omit the four new text fields.
    if(!sameKeys(f,Object.keys(blank()).filter(k=>!Object.hasOwn(optional,k)||Object.hasOwn(f??{},k))))return {form:'Неверный формат анкеты. Обновите страницу.'};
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
    if(f.race!=='Искусственный'&&f.artificial)errors.artificial='Тип создания доступен только для искусственного конвоира.';
    if(!Number.isInteger(f.age)||f.age<0||f.age>2000)errors.age='Укажите полный возраст от 0 до 2000 лет.';
    for(const k of ['height','weight'])if(!Number.isFinite(f[k])||f[k]<.1||f[k]>2000)errors[k]='Допустимо значение от 0,1 до 2000.';
    if(!Number.isFinite(f.carry)||f.carry<1||f.carry>200)errors.carry='От 1 до 200 кг.';
    if(!builds.includes(f.build))errors.build='Выберите телосложение.';
    const sc=config.scenarios.find(s=>s.active&&s.id===f.scenario);
    if(!sc)errors.scenario='Выберите доступный сценарий.';
    text('scenarioText',3000,f.scenario==='custom'?1:0);
    text('character',12000,config.minCharacter);text('bio',20000,config.minBio);
    if(!distinct(f.specialties,Q.skills,4)||!f.specialties.length)errors.specialties='Выберите от одной до четырёх специальностей.';
    if(!assessed(f.assessment))errors.assessment=Q.documentsComplete(f.assessment)?'Заполните восемь шкал и обе координаты взглядов.':'Укажите место выдачи каждого отмеченного документа.';
    else if(conflict(f.assessment,sc,f.specialties))errors.assessment=conflict(f.assessment,sc,f.specialties);
    if(sc&&!errors.carry){
      let issue;
      try{issue=I.validateStart(f.inventory,Math.round(f.carry*1000),sc.grants,sc.locked,!errors.specialties&&f.specialties.includes('evoadmin'));}
      catch{issue='Проверьте содержимое инвентаря.';}
      if(issue)errors.inventory=issue;
    }
    text('extra',8000);text('appearance',4000);
    for(const [key,max] of Object.entries(optional))if(Object.hasOwn(f,key))text(key,max);
    if(!Array.isArray(f.images)||f.images.length>4||!f.images.every(isImage))errors.images='Можно добавить до четырёх изображений.';
    if(f.portrait!==''&&!isImage(f.portrait))errors.portrait='Проверьте изображение карточки.';
    if(!count(f.appearance)&&!f.portrait)errors.appearance='Добавьте портрет или опишите внешность.';
    return errors;
  }
  globalThis.PPKEnrollment=Object.freeze({builds,types,defaults,blank,carry,count,validate,assessed,conflict,image,isImage,scenarioImage,currentForm,dossierLimits});
})();

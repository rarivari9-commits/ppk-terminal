// Shared by the application, the commission and the Edge handler.
(() => {
  'use strict';
  const builds=['Худощавое','Стройное','Среднее','Крепкое','Атлетическое','Массивное'];
  const types=['Робот','Андроид','Биооружие','Клон','Синтетик','Другое'];
  function story(id,title,description,grants,bonus,flags={}) {
    return {id,title,description,grants,bonus,locked:false,license:false,active:true,...flags};
  }
  const defaults={version:2,minCharacter:500,minBio:1000,scenarios:[
    story('courier','Первый рейс',
      'У окошка выдачи вас спрашивают, где машина. Вы показываете на свои ноги. Диспетчер вздыхает, убирает из стопки три накладные и протягивает четвёртую. До соседнего квартала, одна посылка. Хоть сейчас забирай.\n\nЕщё неделю назад вы бы прошли мимо объявления о наборе в «Объединение». Что с тех пор стряслось дома? И кому вы пока не сказали, куда устроились?',
      {talon:30,misc:10},'Вы живёте у семьи или в собственном доме на аванпосте. Машины у вас пока нет.'),
    story('depot','Ключи по наследству',
      'В детстве вы засыпали на свёрнутой куртке в кабине, а поутру пытались угадать по вывескам, куда на этот раз вас привезли. Теперь на пассажирском сиденье лежат только путевые листы. Ключи у вас в кармане.\n\nВ диспетчерской «Объединения» вас узнают по фамилии и сразу спрашивают, как там старики. Что ответите? И почему на один из семейных маршрутов вам до сих пор запрещают соваться?',
      {talon:20,misc:15,fuel:1},'Вам достались автомобиль класса «Аванпост» и водительские права. Опишите машину и укажите в оценках, где получили права.',{license:true}),
    story('winter','Неприкрытая жестокость',
      'Вы приходите в себя у обочины. Под щекой скрипит снег. Сначала кажется, что варежку сорвало, а потом доходит, что на вас вообще ничего нет. До перевёрнутого грузовика метров десять. Из кабины доносится голос.\n\n«Седьмой, приём. Если слышишь, два раза нажми передачу».\n\nСколько вы здесь пролежали? Вас вообще было видно с дороги? Решите, что вы помните до пробуждения и что скажете конвоирам, если удастся вызвать помощь.',
      {},'Без одежды, вещей, жилья, транспорта и талонов. Инвентарь откроет ГМ по ходу игры.',{locked:true}),
    story('seed','Флораморфоз',
      'За завтраком вы поймали на себе взгляд с соседнего столика. Оказывается, из-под воротника уже видна тонкая зелёная жилка. Вчера она едва доходила до ключицы. Сегодня у неё появилась первая развилка.\n\nВам вживили семя. У него есть ровно два года, чтобы пустить корни, а у вас столько же, чтобы пожить. К концу второго года вы окончательно превратитесь в растение. Таким хватает рассеянного света даже под вечной облачностью острова. Ухода почти не требуют, кислорода вырабатывают столько, что за саженцами на аванпостах выстраивается очередь.\n\nЧья подпись стоит под согласием на процедуру? Кому достанется ваш саженец? И куда вы так хотите успеть, что записались в «Объединение»?',
      {talon:18,medicine:3},'Отсчёт идёт по игровому календарю. Укажите дату вживления семени и первые признаки флораморфоза.'),
    story('tribe','За чертой костров',
      'Каждую зиму ваше племя ставит лагерь у старых опор. Утром там нашли сани «Объединения», а под брезентом едва живого связиста. К весне он уже здорово ругался на вашем языке. Вы же научились читать его карту и обнаружили, что на месте ваших стоянок значится «непроходимо».\n\nОбратно к заставе вы пошли вместе. Что родные поручили вам выменять на аванпосте? И отчего по прибытии вы решили остаться в конвое?',
      {talon:10,misc:20},'Расскажите о племени, его обычаях и том, чему вас научили дома. Особые вещи можно предложить комиссии в инвентаре.'),
    story('veteran','Обратный маршрут',
      'Вы узнаёте дорогу на фотографии по криво приваренной скобе на мосту. Сами варили, по пояс в ледяной воде. Тогда конвой прошёл. В следующий раз из семи машин на заставу вернулось шесть.\n\nС тех пор вы в рейсы не ходили. А сегодня вам принесли эту фотографию. На дальнем берегу стоит седьмая машина, и из выхлопной трубы валит пар. «Объединению» нужен кто-то, кто помнит дорогу. Кого из старой смены вы наберёте первым?',
      {talon:15,fuel:2,tools:2},'У вас есть опыт службы в конвое. Назовите свою должность и причину ухода. Машину и допуски согласуйте с комиссией.'),
    story('custom','Свой путь',
      'Очередь уже вышла на улицу, а вы всё стоите у доски объявлений. Среди просьб разыскать родных и предложений обменять топливо висит листок с эмблемой «Объединения». Что на нём написано, раз вы решили встать в конец очереди?\n\nМожно начать совсем иначе. Выберите место, вспомните, кого оставили там, и расскажите, как вас занесло в конвой.',
      {},'Укажите, с чем хотите начать игру. Дополнительные ресурсы согласуйте с ГМ.')
  ]};
  const art={courier:'courier.webp',depot:'depot.webp',winter:'wreck.webp',seed:'seed.jpg',tribe:'tribe.jpg',veteran:'veteran.jpg',custom:'custom.jpg'};
  function scenarioImage(id){return Object.hasOwn(art,id)?'../media/origin-'+art[id]:'';}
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
    return sameKeys(a,['scores','x','y','marks','documents'])&&Q.complete(a)&&distinct(a.marks,Q.marks,Q.marks.length);
  }
  function conflict(a,sc){
    if(!a||!Array.isArray(a.marks))return 'Заполните оценки.';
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
    else if(conflict(f.assessment,sc))errors.assessment=conflict(f.assessment,sc);
    if(sc&&!errors.carry){
      let issue;
      try{issue=I.validateStart(f.inventory,Math.round(f.carry*1000),sc.grants,sc.locked,!errors.specialties&&f.specialties.includes('evoadmin'));}
      catch{issue='Проверьте содержимое инвентаря.';}
      if(issue)errors.inventory=issue;
    }
    text('extra',8000);text('appearance',4000);
    if(!Array.isArray(f.images)||f.images.length>4||!f.images.every(isImage))errors.images='Можно добавить до четырёх изображений.';
    if(f.portrait!==''&&!isImage(f.portrait))errors.portrait='Проверьте изображение карточки.';
    if(!count(f.appearance)&&!f.portrait)errors.appearance='Добавьте портрет или опишите внешность.';
    return errors;
  }
  globalThis.PPKEnrollment=Object.freeze({builds,types,defaults,blank,carry,count,validate,assessed,conflict,image,scenarioImage});
})();

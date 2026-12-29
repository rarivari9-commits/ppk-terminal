// Shared by EVO-5 and the edge handler. Garments and containers are actual items.
// Only equipped bags add shared cells. All measurements are per unit (g, ml).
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
  const garments=['shirt','jacket','vest','belt','pants','inner'];
  const staging=Object.freeze({slot:'staging',cols:10,rows:6,count:60});
  const labels={base:'На базе',pocket:'Карман',main:'Поклажа',outer:'Боковые стропы',reserve:'Из старой укладки',staging:'Стол'};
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
    ['Моток троса',1300,1750,2,2],['Спальный коврик',640,5100,6,2],['Ледоруб',1350,1200,2,6,'hand',0,'iceaxe'],
    ['Тёплая куртка',1100,2570,3,2,'jacket',2],['Флисовая шапка',120,350,1,1,'hat'],['Защитные очки',160,740,2,1,'eye'],
    ['Перчатка',90,250,1,1,'glove'],['Шерстяной носок',40,100,1,1,'sock'],['Ботинок',670,1400,2,2,'shoe',0,'boot'],
    ['Кулон',25,20,1,1,'pendant'],['Часы',70,75,1,1,'watch'],['Чокер',45,30,1,1,'collar'],
    ['Штурмовая куртка',1540,3780,3,3,'jacket',4],['Пуховик',970,2920,3,2,'jacket',2],
    ['Жилет почтальона',430,1350,2,2,'vest',4],['Монтажный жилет',760,1940,2,2,'vest',6],
    ['Свитер из шерсти',480,1250,2,2,'shirt'],['Рубашка механика',260,730,2,1,'shirt',1],
    ['Рабочие брюки',710,1300,2,2,'pants',2],['Полярные брюки',1040,2180,3,2,'pants',4,'pants'],
    ['Термобельё',320,900,2,1,'inner'],['Шарф',155,430,1,1,'scarf'],['Респиратор',210,430,1,1,'face'],
    ['Пояс радиста',390,680,2,1,'belt',2],['Меховая шапка',290,780,2,1,'hat'],
    ['КУС',360,310,1,1,'hand'],['Чашка данных',32,27,1,1],['Аккумулятор КУСа',110,95,1,1],
    ['Ручная рация',280,460,1,1,'hand'],['Радиогарнитура',130,190,1,1,'ear'],
    ['Антенна',210,420,1,2],['Катушка провода',340,420,1,1],['Тестер',180,320,1,1,'hand'],
    ['Полевой паяльник',510,780,2,1],['Плавкий предохранитель',8,7,1,1],
    ['Набор отвёрток',390,930,2,1],['Разводной ключ',560,830,2,3,'hand',0,'wrench'],
    ['Пассатижи',240,310,1,1,'hand'],['Молоток',610,960,3,3,'hand',0,'hammer'],['Мультитул',215,190,1,1],
    ['Швейный набор',84,190,1,1],['Изолента',42,95,1,1],['Складная лопата',1050,1870,3,3,'hand',0,'shovel'],
    ['Туристический топор',820,1140,2,4,'hand',0,'axe'],['Монтировка',1230,720,2,4,'hand',0,'bar'],
    ['Киянка',430,1280,3,3,'hand',0,'hammer'],['Сапог с мехом',910,1490,2,2,'shoe',0,'boot'],
    ['Сигнальный фальшфейер',245,420,1,1],['Буксирный ремень',1200,1550,2,2],['Карабин монтажный',70,110,1,1],
    ['Бинт',45,105,1,1],['Стерильные салфетки',18,36,1,1],['Грелка',135,160,1,1],
    ['Перевязочный пакет',110,195,1,1],['Шина складная',390,1350,1,3],['Термопокрывало',65,180,1,1],
    ['Тушёнка',380,420,1,1],['Сухари',120,350,1,1],['Галеты',145,300,1,1],['Плитка шоколада',90,110,1,1],
    ['Пачка чая',110,210,1,1],['Пакет крупы',460,750,2,1],['Соль',80,72,1,1],
    ['Походная кружка',140,430,1,1],['Ложка',42,35,1,1],['Котелок',640,2600,3,2],
    ['Туристическая горелка',410,970,2,1],['Зажигалка',40,45,1,1],['Свеча',75,90,1,1],
    ['Палатка на двоих',2900,7800,4,4],['Спальник',1570,4600,5,2],['Лыжи',3140,5800,6,2,'hand'],
    ['Компас',90,65,1,1],['Карта острова',40,110,1,1],['Складной бинокль',420,720,2,1,'hand'],
    ['Запечатанное письмо',21,9,1,1],['Путевой лист',8,6,1,1],['Фото семьи',3,2,1,1],
    ['Значок конвоира',14,8,1,1,'badge'],['Кассета с записью',72,130,1,1],['Жетон аванпоста',30,20,1,1,'pendant'],
    ['Антисептик',96,110,1,1],['Медицинские ножницы',59,85,1,1],['Таблетки в блистере',16,27,1,1],
    ['Медицинские перчатки',32,76,1,1,'glove'],['Шоколадный батончик',60,85,1,1],['Мясная порция',220,275,1,1],
    ['Рукоятка отвёртки',120,155,1,1],['Биты крестовые',84,66,1,1],['Биты плоские',76,66,1,1],
    ['Иглы в футляре',13,19,1,1],['Нитки',32,65,1,1],['Огниво',57,65,1,1],['Сухая растопка',24,105,1,1],
    ['Пачка патронов 7.62',440,325,1,1],['Гермобокс',245,1880,2,2],['Дорожный пенал',86,690,2,1],
    ...Object.entries(bags).map(([id,[name,,,g,v,w,h]])=>[name,g,v,w,h,id])
  ].map(([name,grams,ml,w,h,equip='',pockets=0,shape])=>({name,grams,ml,w,h,equip,...(shape?{shape}:{}),...(pockets?{pockets}:{})}));
  // Inventory counterparts of the currently visible offers. The key is the
  // permanent archive ID, never the translated display name or array index.
  // Mass is gross for a new kit. The descriptive fields stay off the wire.
  const groups={'ПР':'Продовольствие','НФ':'Топливо','МТ':'Материалы','БП':'Боеприпасы','МД':'Медицина','ИН':'Инструменты','АЙ':'Айсум','МЛ':'Мелочи','ЭЛ':'Электроника','СН':'Снаряжение','ОД':'Одежда','НЧ':'Личные вещи'};
  const byName=new Map(templates.map(i=>[i.name,i]));
  const info=new Map(),trades=new Map();
  for(const [id,name,grams,ml,w,h,type,art,desc,aliases,price,currency] of [
    ["adv-chicken","Chicken",315,390,1,1,"ПР","ration","Куриный брикет. В крышке спрятана складная ложка.","курица куриный чикен",1,"ПР"],
    ["adv-pizza-square","Pizza Square",295,365,1,1,"ПР","ration","Квадратная пицца с сыром и кислым томатным соусом.","пицца квадрат",1,"ПР"],
    ["adv-eggs","Eggs",230,340,1,1,"ПР","ration","Дорожная порция омлета в жестяной банке.","яйца яичный эггс",1,"ПР"],
    ["adv-sushi","Sushi",255,375,1,1,"ПР","ration","Рисовые рулеты с рыбой. В отделении под крышкой лежит соус.","суши рыба",3,"ПР"],
    ["adv-choco-bites","Chocolate Bites",92,155,1,1,"ПР","ration","Маленькие шоколадные подушечки в тонкой глазури.","шоколад шоколадки сладкое",1,"ПР"],
    ["adv-apple-slices","Apple Slices",155,245,1,1,"ПР","ration","Яблочные дольки в сиропе. Из крышки выламывается вилка.","яблоко яблоки фрукт",2,"ПР"],
    ["adv-protein-bars","Protein Bars",180,230,1,1,"ПР","ration","Три плотных протеиновых батончика в общей жестянке.","батончики протеин перекус",2,"ПР"],
    ["adv-cereal","Cereal",140,425,1,1,"ПР","ration","Подсушенные зерновые хлопья для завтрака.","хлопья крупа каша",1,"ПР"],
    ["adv-tofu","Tofu",285,355,1,1,"ПР","ration","Соевый белок в рассоле. Почти без вкуса.","тофу соя",1,"ПР"],
    ["adv-gummi-bugs","Gummi Bugs",84,135,1,1,"ПР","ration","Мармеладные жуки из желатина с белковой начинкой.","мармелад жевательные жуки",1,"ПР"],
    ["adv-ramen","Ramen",115,495,1,1,"ПР","ration","Лапша с бульонной приправой. Банку можно использовать вместо миски.","лапша рамен рамэн",1,"ПР"],
    ["cm-snack-crackers","Snack Crackers",115,365,1,1,"ПР","carton","Солёные крекеры. На морозе легко крошатся.","крекер печенье сухарь",1,"ПР"],
    ["cm-oat-clusters","Oat Clusters",220,475,1,1,"ПР","carton","Овсяные комочки на патоке, на дне коробки всегда полно крошек.","овсянка овёс завтрак",1,"ПР"],
    ["cm-chocolate-labs","Chocolate Labs",180,460,1,1,"ПР","carton","Шоколадные хлопья. От бумажной коробки пахнет какао.","шоколадные хлопья",2,"ПР"],
    ["adv-miso-soup","Miso Soup",76,185,1,1,"ПР","triangle","Треугольный пакет сухого мисо-супа с зеленью.","мисо суп",1,"ПР"],
    ["adv-ramen-classic","Ramen Noodle Classic",104,320,1,1,"ПР","triangle","Порционный блок лапши с пакетиком специй.","рамен лапша классическая",1,"ПР"],
    ["adv-seaweed-mini-pack","Seaweed Mini Pack",35,135,1,1,"ПР","triangle","Хрустящие листки нори в тонкой фольге.","водоросли нори",1,"ПР"],
    ["adv-soba-sesame-oil","Soba Dinner with Sesame Oil",175,385,1,1,"ПР","triangle","Гречневая лапша соба. Масло в отдельной капсуле.","соба лапша кунжут",2,"ПР"],
    ["bb-multi-meat","Multi-Meat",330,385,1,1,"ПР","vacuum","Спрессованная мясная смесь в вакуумном пакете.","мульти мясо белок",1,"ПР"],
    ["bb-steak","Steak",410,470,1,1,"ПР","vacuum","Цельный говяжий стейк. Этикетка с номером партии.","стейк говядина",5,"ПР"],
    ["bb-smoked-fillet","Smoked Fillet",245,310,1,1,"ПР","vacuum","Копчёное филе рыбы, упакованное без костей.","копчёное филе рыба",3,"ПР"],
    ["bb-ham","Ham",305,365,1,1,"ПР","vacuum","Брикет ветчины, нарезанный ровными ломтиками.","ветчина хам",2,"ПР"],
    ["calr-s805-skoba","CALR S.805 «Скоба»",2360,2950,3,2,"ИН","manipulator","Ручной манипулятор для сменных картриджей серии «Поликлет».","",36,"ИН"],
    ["calr-poliklet","Поликлет",430,405,1,1,"МТ","cartridge","Кассета с полимерным составом для ремонтных работ.","",5,"МТ"],
    ["calr-poliklet-f","Картридж Поликлет-Ф",390,410,1,1,"ИН","cartridge","Фиксирующий картридж. На корпусе белая метка «Ф».","",3,"ИН"],
    ["calr-poliklet-sh","Картридж Поликлет-Ш",370,410,1,1,"ИН","cartridge","Шовный картридж с узким носиком. Метка «Ш».","",3,"ИН"],
    ["calr-poliklet-z","Картридж Поликлет-З",450,410,1,1,"ИН","cartridge","Густой состав для заплат. Метка «З».","",4,"ИН"],
    ["calr-poliklet-r","Картридж Поликлет-Р",420,410,1,1,"ИН","cartridge","Режущий картридж в защитном кожухе. Метка «Р».","",9,"ИН"],
    ["calr-poliklet-u","Картридж Поликлет-У",400,410,1,1,"ИН","cartridge","Универсальный состав для полевого ремонта. Метка «У».","",2,"ИН"],
    ["bf-black-fuel","Black Fuel",46,105,1,1,"МЛ","packet","Чёрная пачка техносигарет с ментоловым запахом.","",42,"МЛ"],
    ["jg-no5","Jade Gate No.5",38,95,1,1,"МЛ","packet","Сигареты в зелёной пачке с тиснением Чайнотауна.","",30,"МЛ"],
    ["zt-zavodskie","Заводские",32,88,1,1,"МЛ","packet","Сигареты в мятой картонной пачке с заводской печатью.","",15,"МЛ"],
    ["pr-tushonka-crate","Ящик тушёнки",3560,4490,5,2,"ПР","crate","Восемь жестяных банок под деревянной крышкой.","",8,"ПР"],
    ["nf-fuel-canister","Канистра топлива",4840,5960,3,4,"НФ","can","Канистра с дорожным запасом топлива. Сбоку выбит номер партии.","",2,"НФ"],
    ["mt-spare-armor-plate","Бронеплита ходового ремонта",5800,2180,4,3,"МТ","plate","Плоская броневая заготовка для ремонта корпуса.","",4,"МТ"],
    ["bp-762-box","Ящик патронов 7.62",2450,2650,3,2,"БП","crate","Металлический ящик с четырьмя пломбированными пачками.","",3,"БП"],
    ["md-field-injector","Полевой инъектор",105,165,1,1,"МД","injector","Прочный футляр с одноразовым инъектором и отметкой медпункта.","",6,"МД"],
    ["in-repair-kit","Полевой ремкомплект",2130,2670,3,2,"ИН","case","Инструменты механика под резиновыми фиксаторами.","",3,"ИН"],
    ["ai-processed-sheet","Лист переработанного Айсума",510,760,3,2,"АЙ","plate","Гибкий полупрозрачный лист для утепления одежды и снаряжения.","",8,"АЙ"],
    ["ml-camp-set","Набор для розжига",140,335,1,1,"МЛ","case","Сухая растопка и огниво в непромокаемом чехле.","",40,"МЛ"],
    ["el-radio-pack","Полевой радиопакет",1240,1780,2,2,"ЭЛ","case","Чехол со средствами связи, запасным питанием и антенной.","",8,"ЭЛ"],
    ["pr-drinking-water","Питьевая вода в пломбированной таре",2150,2430,2,3,"ПР","can","Чистая питьевая вода. На пробке цела контрольная пломба.","вода питье чистая фляга",2,"ПР"],
    ["pr-pressed-tea","Прессованный дорожный чай",155,240,1,1,"ПР","packet","Тёмный чайный брикет, обёрнутый вощёной бумагой.","чай чаёк брикет напиток",3,"ПР"],
    ["pr-dry-vegetables","Сушёная овощная смесь",180,420,1,1,"ПР","carton","Сушёные ломтики моркови, лука и кореньев для походной кухни.","овощи суп похлёбка морковь сушеный",2,"ПР"],
    ["nf-heater-fuel","Топливо для походного обогревателя",830,970,1,2,"НФ","can","Запечатанный сменный баллон для обогревателя.","горючее печка отопление тепло",1,"НФ"],
    ["in-fuel-filter","Сменный топливный фильтр",345,480,1,1,"ИН","filter","Сменный фильтр с бумажными складками в металлической колбе.","фильтр двигатель горючее ремонт",2,"ИН"],
    ["mt-seal-set","Комплект прокладок и уплотнений",124,220,1,1,"МТ","seals","Резиновые кольца и прокладки разных диаметров.","резина кольца прокладка герметизация течь",1,"МТ"],
    ["mt-cold-lubricant","Низкотемпературная смазка",250,280,1,1,"МТ","tube","Смазка для механизмов в тубе с винтовой пробкой.","смазка холод механика подшипник",2,"МТ"],
    ["mt-steel-cable","Стальной трос в бухте",4910,3550,3,3,"МТ","wire","Стальной трос в плотной бухте. Места перегибов отмечены краской.","трос кабель крепление лебедка сталь",4,"МТ"],
    ["md-dressing-pack","Перевязочный пакет",110,195,1,1,"МД","medical","Стерильный перевязочный материал в герметичной оболочке.","бинт повязка перевязка марля аптечка",1,"МД"],
    ["md-sterile-set","Стерильный расходный набор",180,450,1,1,"МД","case","Расходники медпункта в прозрачном пенале.","перчатки салфетки стерильность медик медицина",4,"МД"],
    ["ml-thermal-blanket","Дорожное теплоизолирующее одеяло",465,1340,3,1,"МЛ","roll","Одеяло с прослойкой айсума под двумя ремешками.","одеяло тепло утепление ночлег",25,"МЛ"],
    ["ml-work-gloves","Утеплённые рабочие рукавицы",290,485,1,1,"МЛ","gloves","Пара рабочих рукавиц на стяжке с усиленными ладонями.","перчатки рукавицы руки одежда холод",10,"МЛ"],
    ["ml-road-sleepbag","Дорожный спальный мешок",1820,4960,5,2,"МЛ","roll","Спальный мешок в компрессионном чехле с петлями для строп.","спальник спальный сон ночевка лагерь",55,"МЛ"],
    ["el-battery-block","Сменный аккумуляторный блок",540,385,1,1,"ЭЛ","cell","Съёмный блок питания с индикатором заряда.","аккумулятор батарея батарейка питание заряд",3,"ЭЛ"],
    ["el-service-lamp","Полевой ремонтный светильник",675,840,1,2,"ЭЛ","lamp","Защищённая лампа с крюком и магнитной пяткой.","лампа фонарь свет освещение ремонт",3,"ЭЛ"],
    ["el-antenna-cable","Антенный кабель с переходниками",480,640,2,1,"ЭЛ","wire","Кабель в бухте с двумя переходниками под разные гнёзда.","антенна кабель радио связь провод разъем",1,"ЭЛ"],
    ["el-road-repeater","Переносной ретранслятор",1590,1810,2,2,"ЭЛ","radio","Переносной ретранслятор со складной антенной и разъёмом питания.","ретранслятор радио связь сигнал антенна",11,"ЭЛ"],
    ["in-tow-strap","Буксировочная стропа",1640,1820,2,2,"ИН","wire","Широкая тяговая лента с прошитыми петлями на концах.","стропа буксировка вытянуть эвакуация транспорт",2,"ИН"],
    ["in-hand-winch","Ручная ремонтная лебёдка",3860,2650,3,2,"ИН","winch","Ручная лебёдка со съёмным рычагом и фиксатором барабана.","лебедка тяга подъем груз механизм",5,"ИН"]
  ]){
    const t=byName.get(name)||{name,grams,ml,w,h,equip:art==='gloves'?'glove':['manipulator','lamp','injector','radio','winch'].includes(art)?'hand':''};
    if(!byName.has(name)){byName.set(name,t);templates.push(t);}
    trades.set(id,t);
    info.set(name,{id,type,art,desc,aliases,price,currency});
  }
  const getTrade=id=>trades.get(id);
  // Remaining portions are separate from stack quantities. Tracking a dose
  // does not change the footprint or the nominal transport weight of a pack.
  const portions=new Map([
    ['Таблетки в блистере',10],['Антисептик',10],['Полевой инъектор',1],
    ['Пачка патронов 7.62',20],['Пачка чая',20],['Прессованный дорожный чай',12],
    ['Термос',5],['Фляга',4],['Питьевая вода в пломбированной таре',8],
    ['Зажигалка',50],['Канистра топлива',5],['Топливо для походного обогревателя',4],
    ['Изолента',10],['Низкотемпературная смазка',10],
    ['Chocolate Bites',6],['Protein Bars',3],['Gummi Bugs',8]
  ]);
  function matchesTemplate(i,t){
    return t&&(i.qty??1)===1&&i.grams===t.grams&&i.ml===t.ml&&i.w===t.w&&i.h===t.h&&i.shape===t.shape;
  }
  function defaultUses(i){
    const max=portions.get(i?.name),t=byName.get(i?.name);
    return max&&matchesTemplate(i,t)&&i.equip===t.equip?{max,left:max,locked:false}:null;
  }
  const usesOf=i=>i?.uses??defaultUses(i);
  function portionLabel(i){
    const u=usesOf(i);
    return u?'Остаток '+u.left+'/'+u.max+(u.locked?' · заблокировано':''):'';
  }
  function withDefaults(i){
    if(!i||typeof i!=='object')return i;
    // v33 gave both types of glove no wearable slot. Match the old physical
    // template, not just its name, and never replace a custom equipment type.
    const t=byName.get(i.name);
    if(i.equip===''&&t?.equip==='glove'&&matchesTemplate(i,t))return {...i,equip:'glove'};
    if(Object.hasOwn(i,'uses'))return i;
    const uses=defaultUses(i);
    return uses?{...i,uses}:i;
  }
  const families=[
    ['МД',/бинт|салфетк|аптечк|грелка|шина складная|термопокрывало|антисептик|медицинск|таблетки|перевяз/i,'medical'],
    ['ПР',/тушёнк|сухо[йе]|сухари|галет|шоколад|ча[йя]|крупы|соль/i,'food'],
    ['ЭЛ',/кус|чашка данных|раци[яи]|радио|антенн|провод|тестер|паяльник|предохранитель|батаре|фонарь/i,'cell'],
    ['ИН',/отвёрт|бит[аы]|разводной|пассатижи|молоток|мультитул|швейный|изолента|лопата|топор|монтировка|киянка|ледоруб|рукоятка|нитки|иглы|огниво/i,'tool'],
    ['НЧ',/кулон|часы|чокер|жетон|значок|фото|письмо|лист|журнал|карандаш|кассета|карта/i,'paper'],
    ['СН',/карабин|трос|коврик|фальшфейер|буксир|термос|фляга|котелок|кружка|ложка|горелка|палатка|спальник|лыжи|компас|бинокль|бокс|пенал/i,'gear']
  ];
  function profile(i){
    const t=info.get(i.name);
    if(t)return t;
    const family=families.find(([,re])=>re.test(i.name));
    const type=bags[i.equip]?'СН':family?.[0]||(i.equip&&i.equip!=='hand'?'ОД':'МЛ');
    return {type,art:family?.[2]};
  }
  // Internal slots have the parent ID, not an array index. They use the same
  // placement and rotation rules as cargo. A compartment never adds pack cells.
  // Cols, rows, usable ml, maximum contents in g, factory contents by unit.
  const cases=new Map();
  for(const [name,cols,rows,ml,limit,contents=[]] of [
    ['Аптечка',4,2,1900,1800,['Бинт','Перевязочный пакет',['Стерильные салфетки',2],'Антисептик','Медицинские ножницы','Таблетки в блистере']],
    ['Коробок спичек',2,1,25,32,[['Спичка',55]]],
    ['Сухой паёк',3,1,715,650,['Галеты','Шоколадный батончик','Мясная порция']],
    ['Набор отвёрток',3,1,760,950,['Рукоятка отвёртки','Биты крестовые','Биты плоские']],
    ['Швейный набор',2,1,155,240,['Иглы в футляре','Нитки']],
    ['Котелок',4,2,2250,2600],
    ['Гермобокс',3,2,1530,1800],
    ['Дорожный пенал',3,1,585,630],
    ['Ящик тушёнки',5,2,3890,4500,Array(8).fill('Тушёнка')],
    ['Ящик патронов 7.62',4,2,2150,3800,Array(4).fill('Пачка патронов 7.62')],
    ['Полевой ремкомплект',4,2,2260,3250,['Пассатижи','Мультитул','Изолента','Комплект прокладок и уплотнений','Низкотемпературная смазка','Поликлет']],
    ['Набор для розжига',2,1,255,325,['Огниво','Сухая растопка']],
    ['Полевой радиопакет',3,2,1470,1800,['Ручная рация','Радиогарнитура','Аккумулятор КУСа','Антенна']],
    ['Стерильный расходный набор',2,1,370,425,[['Стерильные салфетки',4],'Медицинские перчатки']]
  ]){
    const template=byName.get(name);
    const stock=contents.map(entry=>{
      const [part,qty=1]=Array.isArray(entry)?entry:[entry];
      return withDefaults({...byName.get(part),qty,note:'',rot:false});
    });
    const tare=Math.round((template.grams-stock.reduce((n,i)=>n+i.grams*i.qty,0))*100)/100;
    cases.set(name,{template,cols,rows,count:cols*rows,ml,limit,stock,tare});
  }
  function kitOf(i){
    const c=cases.get(i?.name),t=c?.template;
    return c&&(i.qty??1)===1&&!i.equip&&!i.shape&&i.w===t.w&&i.h===t.h&&i.ml===t.ml&&
      (i.grams===c.tare||i.grams===t.grams)?c:null;
  }
  function containerOf(i){
    const c=kitOf(i);
    return c&&i.grams===c.tare?c:null;
  }
  const containerId=slot=>typeof slot==='string'&&/^in-[a-zA-Z0-9_-]{1,64}$/.test(slot)?slot.slice(3):'';
  const isGrid=slot=>slot==='main'||slot==='staging'||!!containerId(slot);
  const slotLabel=(inv,i)=>containerId(i.slot)?
    'Внутри · '+(inv.items.find(o=>o.id===containerId(i.slot))?.name||'контейнер'):labels[i.slot];
  function boxStats(inv,id){
    const parent=inv.items.find(i=>i.id===id),spec=containerOf(parent);
    if(!spec)return null;
    const slot='in-'+id,packed=inv.items.filter(i=>i.slot===slot);
    return {...spec,parent,packed,slot,total:Math.round(packed.reduce((n,i)=>n+mass(i),0)*100)/100,
      used:Math.round(packed.reduce((n,i)=>n+volume(i),0)*100)/100};
  }
  function insideError(s,i){
    if(!s)return 'Контейнер не найден.';
    if(kitOf(i)||bags[i.equip]||i.equip==='evo5')return 'Контейнеры, сумки и EVO-5 хранятся отдельно.';
    if(volume(i)+s.used>s.ml+.00001)return 'Внутри недостаточно объёма.';
    if(mass(i)+s.total>s.limit+.00001)return 'Слишком тяжело для этого контейнера.';
    return '';
  }
  // A legacy kit or newly issued lot starts at gross weight. Only its case
  // changes to tare, once. Never generate supplies when an empty case moves.
  function unpackKit(inv,item){
    const c=kitOf(item);
    if(!c||item.grams===c.tare)return {inventory:inv};
    if(inv.items.length+c.stock.length>maxItems)return {error:'Для содержимого комплекта не хватает записей в описи.'};
    const slot='in-'+item.id;
    if(inv.items.some(i=>i.slot===slot))return {error:'Сначала освободите контейнер.'};
    const items=inv.items.map(i=>i.id===item.id?{...i,grams:c.tare}:i);
    const ids=new Set(items.map(i=>i.id)),stored=[];
    let n=0;
    for(const entry of c.stock){
      let id;
      do{id=item.id.slice(0,55)+'_kit_'+(++n);}while(ids.has(id));
      ids.add(id);
      const fit=locate({...c,slot},{...entry,id,...(entry.uses?{uses:{...entry.uses}}:{})},stored);
      if(!fit)return {error:'Проверьте укладку комплекта.'};
      stored.push(fit);
    }
    const next={...inv,items:items.concat(stored)},error=validate(next,true);
    return error?{error}:{inventory:next};
  }
  function unpackSaved(inv){
    if(!Array.isArray(inv?.items)||!inv.items.some(i=>kitOf(i)?.stock.length&&!containerOf(i))||validate(inv,true))return inv;
    for(const i of inv.items)if(kitOf(i)?.stock.length&&!containerOf(i))inv=unpackKit(inv,i).inventory||inv;
    return inv;
  }
  // Earlier templates still count as standard supplies in the GM review filter.
  const legacySizes=new Map([['Ледоруб',[6,1]],['Молоток',[2,1]],['Разводной ключ',[2,1]],
    ['Складная лопата',[2,2]],['Ботинок',[2,2]],['Полярные брюки',[3,2]]]);
  function isCustom(i){
    if(i.equip==='evo5')return false;
    const t=byName.get(i.name);
    if(!t||i.image||i.note||i.grams!==t.grams&&!containerOf(i)||['ml','equip','pockets'].some(k=>(t[k]??0)!==(i[k]??0)))return true;
    if(!i.shape&&legacySizes.has(i.name)){
      const [w,h]=legacySizes.get(i.name);
      return w!==i.w||h!==i.h;
    }
    return i.w!==t.w||i.h!==t.h||i.shape!==t.shape;
  }
  const mass=i=>Math.round(i.grams*i.qty*100)/100;
  const volume=i=>Math.round(i.ml*i.qty*100)/100;
  const size=i=>i.rot?[i.h,i.w]:[i.w,i.h];
  // A mask is immutable item data. Older sheets without it retain their
  // original rectangles and positions. flip bits refer to the unrotated axes.
  const shapes={
    iceaxe:['11','10','10','10','10','10'],boot:['10','11'],pants:['111','101'],
    wrench:['11','10','10'],hammer:['111','010','010'],shovel:['010','010','111'],
    axe:['11','11','10','10'],bar:['11','10','10','10']
  };
  const cellCache=new Map();
  function cells(i){
    const key=[i.shape||'',i.w,i.h,+!!i.rot,i.flip||0].join(':');
    if(cellCache.has(key))return cellCache.get(key);
    const list=[],rows=shapes[i.shape];
    for(let y=0;y<i.h;y++)for(let x=0;x<i.w;x++){
      if(rows&&rows[y]?.[x]!=='1')continue;
      const a=i.flip&1?i.w-1-x:x,b=i.flip&2?i.h-1-y:y;
      list.push(i.rot?[i.h-1-b,a]:[a,b]);
    }
    cellCache.set(key,list);
    return list;
  }
  function orient(i,rot,flip){
    const item={...i,rot};
    if(flip)item.flip=flip;
    else delete item.flip;
    return item;
  }
  const turn=i=>orient(i,!i.rot,i.shape&&i.rot?i.flip^3:i.flip);
  const mirror=i=>i.shape?orient(i,!!i.rot,i.flip^(i.rot?2:1)):i;
  function relocate(item,m){
    if(!item)return null;
    return orient({...item,slot:m.slot,x:m.x,y:m.y},m.rot,m.flip);
  }
  function overlaps(i,o){
    if(!i.shape&&!o.shape)return true; // bounding boxes already intersect
    const [w,h]=size(o);
    return cells(i).some(([x,y])=>{
      const a=i.x+x-o.x,b=i.y+y-o.y;
      return o.shape?cells(o).some(([u,v])=>a===u&&b===v):a>=0&&b>=0&&a<w&&b<h;
    });
  }
  const issued={id:'evo5-issued',name:'EVO-5',grams:4600,ml:5800,w:4,h:3,qty:1,note:'',equip:'evo5'};
  const packNeeded='Для EVO-5 наденьте Маршрутный или Полярный рюкзак.';
  const supportsEvo=i=>['pack.trail','pack.north'].includes(i?.equip);
  const evoReady=stats=>supportsEvo(stats.equipped.pack);
  function withEvo(inv,enabled){
    if(!Array.isArray(inv?.items))return inv;
    const items=inv.items.filter(i=>i?.equip!=='evo5');
    if(enabled){
      const existing=inv.items.find(i=>i?.equip==='evo5');
      if(existing&&!inv.locked)return inv;
      items.push({...issued,slot:'base',x:0,y:0,rot:false});
    }
    return {...inv,items};
  }
  const start=(limit=22000,grants={},locked=false)=>({limit,items:[],...globalThis.PPKMarketModel.empty(grants),locked:!!locked});
  const empty=()=>start();
  function validateStart(inv,limit,grants={},locked=false,adminRole=false){
    const err=validate(inv);
    if(err)return err;
    // A no-gear starting scenario is separate from the live GM access switch.
    if(inv.locked&&inv.items.some(i=>i?.slot!=='base'))return 'Инвентарь заблокирован. Разблокировка доступна мастеру.';
    if(inv.items.some(i=>i.uses&&(i.uses.locked||i.uses.max!==defaultUses(i)?.max)))
      return 'Установить лимит расхода и блокировку может только мастер.';
    if(inv.items.some(i=>i.equip==='evo5')!==!!adminRole)return 'Проверьте выдачу EVO-5 по специальности.';
    const plan=start(limit,grants,locked);
    if(inv.limit!==limit||inv.locked!==plan.locked||!same(inv.wallet,plan.wallet)||inv.gmRows!==plan.gmRows||
      inv.offers.length||inv.items.some(i=>i.slot==='reserve'))return 'Сверьте начальный инвентарь с выбранным сценарием.';
    return '';
  }
  const bounded=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
  const amount=n=>Number.isFinite(n)&&n>=.01&&n<=250000&&Math.abs(n*100-Math.round(n*100))<1e-6;
  function exact(o,fields){
    return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===fields.length&&fields.every(f=>Object.hasOwn(o,f));
  }
  const fields=['id','name','qty','ml','grams','w','h','slot','x','y','rot','equip','note'];
  function checkItem(i){
    if(!i||typeof i!=='object')return 'Проверьте данные предмета.';
    if(i.equip==='evo5'){
      if(!['base','main'].includes(i.slot)||Object.keys(issued).some(k=>i[k]!==issued[k])||
        Object.keys(i).some(k=>!fields.includes(k)))return 'Проверьте параметры выданного EVO-5.';
      return '';
    }
    if(i.slot==='base')return 'На базе хранится только выданный EVO-5.';
    if(Object.hasOwn(i,'shape')){
      const mask=typeof i.shape==='string'&&Object.hasOwn(shapes,i.shape)&&shapes[i.shape];
      if(!mask||mask.length!==i.h||mask[0].length!==i.w)return 'Размер не соответствует форме вещи.';
    }
    if(Object.hasOwn(i,'rot')&&typeof i.rot!=='boolean')return 'Проверьте поворот предмета.';
    if(Object.hasOwn(i,'flip')&&(!i.shape||!bounded(i.flip,1,3)))return 'Проверьте отражение предмета.';
    if(Object.hasOwn(i,'image')&&(typeof i.image!=='string'||i.image.length>6144||
      !/^data:image\/webp;base64,UklGR[a-zA-Z0-9+/]{12,}={0,2}$/.test(i.image)))return 'Нужна миниатюра WebP.';
    if(Object.hasOwn(i,'pockets')&&(!garments.includes(i.equip)||!bounded(i.pockets,1,8)))return 'На одежде может быть от 1 до 8 карманов.';
    if(!i||typeof i.name!=='string'||!i.name.trim()||i.name.length>70||/[\p{Cc}\p{Cf}]/u.test(i.name))return 'Введите название до 70 знаков.';
    if(!bounded(i.w,1,10)||!bounded(i.h,1,10)||!bounded(i.qty,1,9999)||!amount(i.grams)||!amount(i.ml))return 'Проверьте вес, объём, размер и количество.';
    if(typeof i.equip!=='string'||(i.equip!==''&&!Object.hasOwn(equipLabels,i.equip)))return 'Выберите тип снаряжения.';
    if(i.equip&&i.qty!==1)return 'Снаряжение выдаётся поштучно.';
    if(Object.hasOwn(i,'uses')){
      const u=i.uses;
      if(i.qty!==1||!exact(u,['max','left','locked'])||!bounded(u.max,1,9999)||
        !bounded(u.left,0,u.max)||typeof u.locked!=='boolean')return 'Проверьте лимит и остаток для одного предмета.';
    }
    if(typeof i.note!=='string'||i.note.length>450||i.note.includes('\0'))return 'Описание может содержать до 450 знаков.';
    return '';
  }
  function itemError(i){
    if(!i||!exact(i,[...fields,...['image','pockets','shape','flip','uses'].filter(k=>Object.hasOwn(i,k))])||typeof i.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(i.id)||
      typeof i.slot!=='string'||(!Object.hasOwn(labels,i.slot)&&!containerId(i.slot))||typeof i.rot!=='boolean'||
      !bounded(i.x,0,i.slot==='pocket'?47:9)||!bounded(i.y,0,12))return 'Проверьте данные предмета.';
    return checkItem(i);
  }
  function canWear(i,slot){
    if(i.equip==='evo5'||!Object.hasOwn(slotList,slot))return false;
    const type=slotList[slot][1];
    return i.qty===1&&((type==='hand'&&!bags[i.equip])||i.equip.split('.')[0]===type);
  }
  function measure(inv){
    const equipped={},outer=[],pockets=[],pocketOwners=[],packed=[],reserve=[];
    const staged=inv.items.filter(i=>i.slot==='staging');
    const offBody=new Set(staged.map(i=>'in-'+i.id));
    let total=0,count=8,hooks=0,ml=0;
    for(const i of inv.items){
      if(i.slot==='base'||i.slot==='staging'||offBody.has(i.slot))continue;
      total+=mass(i);
      if(containerId(i.slot))continue;
      if(i.slot==='main'){packed.push(i);ml+=volume(i);}
      else if(i.slot==='outer')outer[i.x]=i;
      else if(i.slot==='pocket')pockets[i.x]=i;
      else if(i.slot==='reserve')reserve.push(i);
      else {
        equipped[i.slot]=i;
        const b=bags[i.equip];
        if(b&&canWear(i,i.slot)){count+=b[1];hooks+=b[2];}
      }
    }
    for(const slot of garments){
      const worn=equipped[slot];
      if(worn?.pockets)for(let k=0;k<worn.pockets;k++)pocketOwners.push({id:worn.id,name:worn.name,number:k+1});
    }
    const cols=count<=8?4:count<=24?6:count<=48?8:10;
    return {equipped,outer,pockets,pocketOwners,packed,reserve,staged,total:Math.round(total*100)/100,count,hooks,ml,cols,rows:Math.ceil(count/cols)};
  }
  const collision='Место занято.';
  function positionError(stats,i,others){
    const [w,h]=size(i);
    if(i.x+w>stats.cols||i.y+h>stats.rows||
      ((i.y+h-1)*stats.cols+i.x+w>stats.count&&cells(i).some(([x,y])=>(i.y+y)*stats.cols+i.x+x>=stats.count)))return 'Предмет выходит за пределы сетки.';
    let n=volume(i);
    if(stats.slot!=='staging'&&n>unit*cells(i).length+.00001)return 'Объём превышает 500 мл на ячейку.';
    for(const other of others){
      const [ow,oh]=size(other);
      if(other.x>=i.x+w||other.y>=i.y+h||i.x>=other.x+ow||i.y>=other.y+oh)continue;
      if(!overlaps(i,other))continue;
      if(stats.slot||w*h!==1||ow*oh!==1)return collision;
      n+=volume(other);
      if(n>unit+.00001)return 'Общий объём мелочей превысил 500 мл.';
    }
    return '';
  }
  const canHook=i=>!hookError(i);
  function hookError(i){
    if(i.equip==='evo5')return 'Для перевозки EVO-5 нужна поклажа.';
    if(mass(i)>2500||volume(i)>6000)return 'На стропе помещается до 2,5 кг и 6 л.';
    return '';
  }
  // Only transient editor actions and local drafts may use the sorting mat.
  // Submission, player save, GM save and purchases all use the strict default.
  function validate(inv,allowStaging=false){
    if(!exact(inv,['items','limit','wallet','offers','locked','gmRows'])||typeof inv.locked!=='boolean'||!Array.isArray(inv.items)||inv.items.length>maxItems)return 'Проверьте состав инвентаря.';
    if(!bounded(inv.limit,100,250000))return 'Предел веса от 0,1 до 250 кг.';
    const ids=new Set(),worn=new Set();
    for(const i of inv.items){
      const err=itemError(i);
      if(err)return err;
      if(ids.has(i.id))return 'Такой предмет уже есть.';
      ids.add(i.id);
      if(isGrid(i.slot))continue;
      if(i.y||i.rot||i.flip||(i.slot!=='outer'&&i.slot!=='pocket'&&i.x))return 'Проверьте положение снаряжения.';
      if(i.slot==='reserve'||i.slot==='base')continue;
      const key=i.slot+i.x;
      if(worn.has(key))return collision;
      worn.add(key);
      if(i.slot==='pocket'){
        if(i.w!==1||i.h!==1||volume(i)>unit+.00001)return 'В карман помещается одна вещь 1×1 объёмом до 500 мл.';
        continue;
      }
      if(i.slot!=='outer'&&!canWear(i,i.slot))return 'Нельзя надеть «'+i.name+'» на это место.';
    }
    // Validate ownership only after every ID and item has been checked.
    const bins=new Map();
    for(const i of inv.items){
      const id=containerId(i.slot);
      if(!id)continue;
      if(!bins.has(id)){
        const box=boxStats(inv,id);
        if(!box)return 'Контейнер не найден. Сначала освободите его.';
        bins.set(id,{...box,packed:[],total:0,used:0});
      }
      const s=bins.get(id);
      const err=insideError(s,i)||positionError(s,i,s.packed);
      if(err)return s.parent.name+' · '+err;
      s.packed.push(i);s.total+=mass(i);s.used+=volume(i);
    }
    const s=measure(inv);
    if(s.staged.length){
      if(allowStaging!==true)return 'Перед сохранением освободите временный стол.';
      const placed=[];
      for(const i of s.staged){
        const err=positionError(staging,i,placed);
        if(err)return i.name+' · '+err;
        placed.push(i);
      }
    }
    if(!evoReady(s)&&s.packed.some(i=>i.equip==='evo5'))return packNeeded;
    if(s.pockets.length>s.pocketOwners.length)return 'Выньте вещи из карманов перед снятием одежды.';
    if(s.total>inv.limit+.00001)return 'Превышен предел веса.';
    if(s.outer.length>s.hooks)return 'Для крепления нужен рюкзак с подходящими стропами.';
    for(const i of s.outer)if(i){
      if(hookError(i))return hookError(i);
      if(mass(i)+(bins.get(i.id)?.total||0)>2500)return 'На стропе помещается до 2,5 кг вместе с содержимым.';
    }
    const others=[];
    for(const i of s.packed){
      const err=positionError(s,i,others);
      if(err)return i.name+' · '+err;
      others.push(i);
    }
    const marketError=globalThis.PPKMarketModel.validate(inv);
    if(marketError)return marketError;
    if([...inv.items,...inv.offers].reduce((sum,i)=>sum+(i.image?.length||0),0)>80*1024)return 'Общий размер миниатюр превысил 80 КБ. Удалите часть изображений.';
    return '';
  }
  // SQL JSONB does not preserve key order. Item identity and financial data must
  // be compared independently of serialization order on the server and client.
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  }
  // Only small, interchangeable pieces can share a quantity. A closed kit must
  // never turn into several full kits merely because its quantity changed.
  function stackable(i){
    if(!i||i.w!==1||i.h!==1||i.equip||i.uses||i.shape||i.ml>unit||i.grams>500)return false;
    const single={...i,qty:1};
    return !kitOf(single)&&!defaultUses(single)&&withDefaults(single).equip==='';
  }
  // Never group by display name alone. Notes, images and custom dimensions
  // distinguish lots, and SQL JSONB is free to reorder the keys in a record.
  const identity=i=>JSON.stringify([i.name,i.grams,i.ml,i.w,i.h,i.equip,i.note,i.pockets,i.image,i.shape]);
  function canMerge(a,b){
    return stackable(a)&&stackable(b)&&a.id!==b.id&&identity(a)===identity(b)&&
      a.qty+b.qty<=9999&&b.slot!=='reserve';
  }
  function merge(inv,sourceId,targetId){
    const source=inv.items.find(i=>i.id===sourceId),target=inv.items.find(i=>i.id===targetId);
    if(inv.locked||!canMerge(source,target))return {error:'Объединить можно только одинаковые мелкие предметы.'};
    const items=inv.items.filter(i=>i!==source).map(i=>i===target?{...i,qty:i.qty+source.qty}:i);
    const inventory={...inv,items},error=validate(inventory,true);
    return error?{error}:{inventory,id:targetId};
  }
  function split(inv,id,amount,slot='main',pos=null){
    const source=inv.items.find(i=>i.id===id);
    if(!stackable(source)||!bounded(amount,1,source.qty-1))return {error:'Оставьте хотя бы одну штуку в исходной стопке.'};
    if(inv.items.length>=maxItems)return {error:'Для новой стопки нет места в описи.'};
    const piece={...source,id:crypto.randomUUID(),qty:amount};
    const items=inv.items.map(i=>i===source?{...i,qty:i.qty-amount}:i);
    const out=place({...inv,items},piece,slot,pos);
    return out.error?out:{...out,id:piece.id};
  }
  // The slider can undo edits up to the saved level, not refill an item.
  // commitMove independently checks the authoritative snapshot at save time.
  function setUses(inv,id,left,admin=false,ceiling){
    const item=inv.items.find(i=>i.id===id),uses=usesOf(item);
    if(!uses)return {error:'У этого предмета нет счётчика.'};
    if(!admin&&uses.locked)return {error:'Мастер заблокировал изменение остатка.'};
    if(!bounded(left,0,admin?uses.max:ceiling??uses.left))return {error:'Проверьте доступный остаток.'};
    const items=inv.items.map(i=>i===item?{...i,uses:{...uses,left}}:i);
    const inventory={...inv,items},error=validate(inventory,true);
    return error?{error}:{inventory};
  }
  // Rebuild using server-owned records. Single items keep their IDs. For
  // stacks we conserve quantity per exact item type across ALL compartments.
  function commitMove(before,after){
    if(before?.locked)return {error:'Инвентарь заблокирован.'};
    const error=validate(after);
    if(error)return {error};
    const denied={error:'Можно перемещать и разделять только выданные предметы.'};
    if(validate(before)||before.limit!==after.limit||before.gmRows!==after.gmRows||before.locked!==after.locked||
      !same(before.wallet,after.wallet)||!same(before.offers,after.offers))return denied;
    const original=new Map(before.items.map(i=>[i.id,i]));
    const stacks=new Map(),fixed=new Set(),items=[];
    for(const i of before.items){
      if(!stackable(i)){fixed.add(i.id);continue;}
      const key=identity(i);
      if(!stacks.has(key))stacks.set(key,{sample:i,qty:0,canSplit:false});
      const group=stacks.get(key);
      group.qty+=i.qty;
      group.canSplit=group.qty>1;
    }
    for(const i of after.items){
      const was=original.get(i.id),key=identity(i);
      if(was&&identity(was)!==key)return denied;
      if(i.slot==='reserve'&&(was?.slot!=='reserve'||i.qty>was.qty))return denied;
      if(stackable(i)){
        const group=stacks.get(key);
        if(!group||group.qty<i.qty||(was&&fixed.has(was.id)))return denied;
        // A single loose piece cannot give rise to a new stack ID.
        if(!was&&(!group.canSplit||i.id===issued.id||i.id==='prototype'||Object.hasOwn(Object.prototype,i.id)))return denied;
        group.qty-=i.qty;
        items.push(relocate({...group.sample,id:i.id,qty:i.qty},i));
        continue;
      }
      if(!was||!fixed.delete(i.id)||i.qty!==was.qty)return denied;
      const u=usesOf(was),v=usesOf(i);
      if(u?.max!==v?.max||u?.locked!==v?.locked)return denied;
      if(u&&(v.left>u.left||(u.locked&&v.left!==u.left)))
        return {error:u.locked?'Мастер заблокировал изменение остатка.':'Пополнить запас может только мастер.'};
      const moved=relocate(was,i);
      if(u)moved.uses={...u,left:v.left};
      items.push(moved);
    }
    if(fixed.size||[...stacks.values()].some(g=>g.qty!==0))return denied;
    const inventory={...before,items};
    const invalid=validate(inventory);
    return invalid?{error:invalid}:{inventory};
  }
  const validateMove=(before,after)=>commitMove(before,after).error||'';
  function locate(s,i,others,mergeFirst=false){
    if(s.slot!=='staging'&&volume(i)>unit*cells(i).length+.00001)return null;
    const turns=[i];
    if(i.shape){
      for(let n=0;n<3;n++)turns.push(turn(turns.at(-1)));
      turns.push(...turns.map(mirror));
    }else if(i.w!==i.h)turns.push(turn(i));
    const small=i.w*i.h===1;
    const fit={...i,slot:s.slot||'main'};
    if(small&&mergeFirst){
      for(const p of others)if(p.w*p.h===1){
        fit.x=p.x;fit.y=p.y;
        if(!positionError(s,fit,others))return fit;
      }
    }
    for(const pose of turns){
      fit.rot=pose.rot;
      if(pose.flip)fit.flip=pose.flip;
      else delete fit.flip;
      const [w,h]=size(fit);
      for(fit.y=0;fit.y<=s.rows-h;fit.y++)for(fit.x=0;fit.x<=s.cols-w;fit.x++){
        if(small&&!mergeFirst&&others.some(o=>o.x===fit.x&&o.y===fit.y))continue;
        if(!positionError(s,fit,others))return fit;
      }
    }
    return small&&!s.slot&&!mergeFirst?locate(s,i,others,true):null;
  }
  function repack(inv,legacyGroups=null){
    const s=measure(inv),stored=[];
    if(!evoReady(s)&&s.packed.some(i=>i.equip==='evo5'))return {error:'Перед сменой рюкзака верните EVO-5 на базу.'};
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
    const error=validate(next,true);
    return error?{error}:{inventory:next};
  }
  function place(inv,item,slot='main',pos=null){
    if(inv.locked)return {error:'Инвентарь заблокирован.'};
    if((!Object.hasOwn(labels,slot)&&!containerId(slot))||slot==='reserve')return {error:'Выберите место.'};
    const was=inv.items.find(i=>i.id===item.id);
    let next={...inv,items:inv.items.filter(i=>i.id!==item.id)};
    let i={...withDefaults(item),slot,x:pos?.x??0,y:pos?.y??0,rot:isGrid(slot)&&!!item.rot};
    if(!isGrid(slot))delete i.flip;
    if(i.equip==='evo5'&&slot==='main'&&!evoReady(measure(next)))return {error:packNeeded};
    const bad=itemError(i);
    if(bad)return {error:bad};
    if(containerId(slot)){
      const s=boxStats(next,containerId(slot)),err=insideError(s,i);
      if(err)return {error:err};
      if(!pos){
        const fit=locate(s,i,s.packed);
        if(!fit)return {error:'В контейнере нет места нужной формы.'};
        i=fit;
      }
    }
    if(slot==='staging'&&!pos){
      const fit=locate(staging,i,measure(next).staged);
      if(!fit)return {error:'На столе нет места нужной формы.'};
      i=fit;
    }
    if(slot!=='base'&&slot!=='outer'&&!isGrid(slot)&&slot!=='pocket'&&!canWear(i,slot))return {error:'Предмет не подходит для этого места.'};
    const old=!isGrid(slot)&&next.items.find(o=>o.slot===slot&&o.x===i.x);
    if(old&&slot==='pocket')return {error:'Карман уже занят.'};
    if(old){
      // A replacement is an exchange, not a deletion.
      next.items=next.items.filter(o=>o!==old);
      const swap=was&&was.slot!=='main'&&was.slot!=='reserve'&&(was.slot==='outer'||canWear(old,was.slot));
      next.items.push({...old,slot:swap?was.slot:'main',x:swap?was.x:0,y:0,rot:false});
    }
    // Keep occupied pockets attached to the same garment when another item
    // of clothing is equipped or removed. Never spill contents into a pack.
    if(i.pockets||was?.pockets||old?.pockets){
      const before=measure(inv).pocketOwners,after=measure({...next,items:[...next.items,i]}).pocketOwners;
      for(let n=0;n<next.items.length;n++)if(next.items[n].slot==='pocket'){
        const p=before[next.items[n].x];
        const dest=p&&after.findIndex(o=>o.id===p.id&&o.number===p.number);
        if(dest==null||dest<0)return {error:'Сначала освободите карманы этой вещи.'};
        next.items[n]={...next.items[n],x:dest};
      }
    }
    const bagChange=!!(bags[i.equip]||bags[old?.equip]||bags[was?.equip]);
    if(slot==='main'&&!pos){
      const s=measure(next);
      const fit=locate(s,i,s.packed);
      if(!fit&&!bagChange)return {error:'Нет места нужной формы или превышен объём ячеек.'};
      if(fit)i=fit;
    }
    next.items.push(i);
    const err=validate(next,true);
    const result=!err?{inventory:next}:old||(bagChange&&(!pos||slot!=='main'))?repack(next):{error:err};
    return result.inventory&&!was?unpackKit(result.inventory,i):result;
  }
  function remove(inv,id) {
    if(inv.items.some(i=>i.slot==='in-'+id))return {error:'Сначала выньте содержимое контейнера.'};
    const next={...inv,items:inv.items.filter(i=>i.id!==id)};
    const before=measure(inv).pocketOwners,after=measure(next).pocketOwners;
    for(let n=0;n<next.items.length;n++)if(next.items[n].slot==='pocket'){
      const p=before[next.items[n].x];
      const x=after.findIndex(o=>o.id===p.id&&o.number===p.number);
      if(x<0)return {error:'Сначала освободите карманы этой вещи.'};
      next.items[n]={...next.items[n],x};
    }
    return validate(next,true)?repack(next):{inventory:next};
  }
  function placeAuto(inv,item){
    const base={...withDefaults(item),x:0,y:0,slot:'main',rot:item.rot??false};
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
    if(base.w===1&&base.h===1&&volume(base)<=unit){
      const x=s.pocketOwners.findIndex((_,n)=>!s.pockets[n]);
      if(x>=0){
        const result=place(inv,base,'pocket',{x,y:0});
        if(!result.error)return result;
      }
    }
    if(Math.max(base.w,base.h)>=4&&canHook(base))for(let x=0;x<s.hooks;x++)if(!s.outer[x]){
      const hook=place(inv,base,'outer',{x,y:0});
      if(!hook.error)return hook;
    }
    return main;
  }
  function upgradeItems(inv){
    if(!Array.isArray(inv?.items)||!Array.isArray(inv.offers))return inv;
    return unpackSaved({...inv,items:inv.items.map(withDefaults),offers:inv.offers.map(withDefaults)});
  }
  function upgrade(inv,demo=false){
    if(!inv?.gear)return upgradeItems(globalThis.PPKMarketModel.upgrade(inv,demo));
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
    return upgradeItems(result.inventory);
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
    put('axe','Ледоруб','main',4,3,1,{rot:true});
    return upgradeItems({limit:22000,items,...globalThis.PPKMarketModel.demo()});
  }
  // One source of truth for the private GM chart and public observations.
  // Hidden records and exact clinical data never leave the server on this path.
  function visibleInjuries(injuries,precise=false) {
    if(precise)return injuries;
    const visible=new Set(['bruise','abrasion','cut','scratch','tear','puncture','burn','rash','blister','scar','bleeding','swelling','hematoma','amputation','tattoo','piercing','graft','mutation','vision','hearing','numb','pain','impaired']);
    const zones={
      head:/^(?:cranial|skull|brain|cortex|tooth|meninges|jaw|teeth|tongue|nose|lips|skinScalp|sinus|frontalBone|cerebellum|medulla|hypothalamus|pituitary|pineal|palate|throat|salivary|upperJaw|parietalBone|occipitalBone|temporalBone|cheeks|thalamus|processor|memory|sensors)|Eye|Ear|Retina|Cornea|Iris|Lens|Lid|Pupil|Cochlea|Vestibular|Horn|Optic/,
      chest:/^(?:heart|valves|venaCava|myocardium|pericardium|bronchi|pleura|diaphragm|ribs|sternum|aorta|pulmonary|cardiacPlexus|thymus|coronary|intercostal|battery|core|powerUnit)|Lung|Clavicle|Breast|Rib/,
      abdomen:/^(?:liver|bile|stomach|pancreas|intestines|smallIntestine|colon|appendix|abdominal|solar|portal|spleen|duodenum|peritoneum|mesenteric|pump|coolant)/,
      neck:/^(?:larynx|vocal|trachea|esophagus|thyroid|paraThyroid|hyoid|cervical|vertebraC|rootC|phrenic)|Carotid|Jugular/,
      lowerBack:/^(?:lumbar|vertebraL|rootL|cauda)|Kidney|Adrenal|Ureter/,
      upperBack:/^(?:spine|discs|spinal|thoracic|vertebraTh|rootTh)|Scapula|Wing/,
      pelvis:/^(?:sacrum|tailbone|ilium|bladder|urethra|genitals|prostate|sacral|pudendal|tail|pubis|ischium|rectum|uterus|pelvicFloor|vertebraS|rootS)|Ovary|Testis/
    };
    function region(id) {
      const area=/^(head|neck|chest|abdomen|upperBack|lowerBack|pelvis|(?:left|right)(?:UpperArm|Forearm|Hand|Thigh|Shin|Foot))/.exec(id);
      if(area)return area[1];
      for(const [key,re] of Object.entries(zones))if(re.test(id))return key;
      const side=/^(left|right)/.exec(id)?.[1];
      if(!side)return '';
      if(/Humerus|Shoulder|Brachial|Axillary|Deltoid|Bicep|Tricep|Rotator|Musculo/.test(id))return side+'UpperArm';
      if(/Ulna|Elbow|Radius|Median|Radial/.test(id))return side+'Forearm';
      if(/Femur|Hip|Sciatic|Quad|Hamstring|Femoral|Obturator|Adductor/.test(id))return side+'Thigh';
      if(/Knee|Tibia|Fibula|Patella|Menisc|Calf|Cruciate|Peroneal/.test(id))return side+'Shin';
      if(/Toe|Ankle|Heel|Tarsus|Achilles|Calcaneus|Talus|Metatarsus|Sole/.test(id))return side+'Foot';
      if(/Wrist|Carpus|Finger|Palm|Thumb|Metacarp|Carpal|Index|Middle|Ring|Little/.test(id))return side+'Hand';
      return '';
    }
    return injuries.flatMap(e=>{
      if(e.visibility==='hidden')return [];
      const manual=e.visibility==='visible';
      if(!manual&&!visible.has(e.kind)&&e.severity<3)return [];
      const part=region(e.part);
      if(!part&&!manual)return [];
      const kind=manual||visible.has(e.kind)?e.kind:'pain';
      const plain={part:part||e.part,kind,severity:e.severity?1:0,note:manual?e.note:''};
      if(manual&&e.label)plain.label=e.label;
      return [plain];
    });
  }
  globalThis.PPKInventoryModel={empty,demo,start,validateStart,garments,isCustom,visibleInjuries,upgrade,validate,validateMove,commitMove,measure,place,placeAuto,remove,repack,
    staging,stackable,canMerge,merge,split,defaultUses,usesOf,setUses,portionLabel,
    containerOf,kitOf,containerId,slotLabel,isGrid,boxStats,profile,groups,getTrade,
    size,mass,volume,cells,shapes,turn,mirror,relocate,evoReady,supportsEvo,withEvo,canHook,canWear,labels,bags,equipLabels,slotList,templates,unit,checkItem};
})();

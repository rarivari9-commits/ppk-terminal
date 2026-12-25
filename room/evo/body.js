(() => {
  'use strict';

  const kinds = Object.freeze({
    bruise:'Ушиб', abrasion:'Ссадина', cut:'Порез', scratch:'Царапина',
    tear:'Разрыв кожи', puncture:'Колотая рана', bullet:'Пулевое ранение',
    shrapnel:'Осколочное ранение', foreignBody:'Инородное тело', burn:'Ожог',
    frostbite:'Обморожение', rash:'Раздражение кожи', blister:'Волдырь', scar:'Рубец',
    bleeding:'Кровотечение', swelling:'Отёк', hematoma:'Гематома', infection:'Воспаление',
    sprain:'Растяжение связок', strain:'Повреждение мышц', dislocation:'Вывих',
    crack:'Трещина кости', fracture:'Перелом', crush:'Размозжение', amputation:'Утрата части тела',
    concussion:'Сотрясение', vision:'Нарушение зрения', hearing:'Нарушение слуха',
    numb:'Онемение', pain:'Боль', impaired:'Ограничение движения', nerve:'Повреждение нерва',
    tendon:'Разрыв сухожилия', rupture:'Разрыв органа', concussionWave:'Контузия',
    graft:'Протез', implant:'Имплант', tattoo:'Татуировка', piercing:'Пирсинг',
    mutation:'Мутация', repair:'Ремонт', malfunction:'Неисправность', custom:'Своя запись'
  });
  const severity=['Отметка','Лёгкое','Умеренное','Тяжёлое','Критическое'];
  const palette=['#76eaff','#ffd287','#ff9965','#ff6b73','#ff485d'];
  const neutral=['implant','tattoo','piercing','graft','scar','mutation','repair','custom'];
  const tone=e=>/^#[0-9a-f]{6}$/i.test(e.color)?e.color:palette[e.severity];
  function tint(node,color){
    node.style.setProperty('--pin',color);
    const [r,g,b]=color.match(/[0-9a-f]{2}/ig).map(token=>parseInt(token,16));
    // Keep an exact swatch even when a very dark colour was chosen.
    node.style.setProperty('--ink-part',.21*r+.72*g+.07*b<85?'35%':'78%');
  }
  const title=e=>e.label?.trim() || (e.kind==='custom'?'Отметка':kinds[e.kind]) || e.kind;
  const number=i=>String(i+1).padStart(2,'0');
  const rootLabels={
    head:'Голова',neck:'Шея',chest:'Грудная клетка',abdomen:'Живот',
    upperBack:'Верх спины',lowerBack:'Поясница',pelvis:'Таз'
  };
  const names={UpperArm:'плечо',Forearm:'предплечье',Hand:'кисть',Thigh:'бедро',Shin:'голень',Foot:'стопа'};
  const sides=['right','left'];
  for(const s of sides) for(const [suffix,word] of Object.entries(names)) {
    rootLabels[s+suffix]=(s==='right'?'Прав':'Лев')+(['Hand','Shin','Foot'].includes(suffix)?'ая ':'ое ')+word;
  }

  // Only the primary, touchable segments are drawn at rest. The coordinates of
  // a substructure surface exclusively when the GM has put a record there.
  const parts=Object.assign(Object.create(null),rootLabels);
  const position=Object.create(null), host=Object.create(null), sections={};
  function add(zone,group,key,label,x,y){
    parts[key]=label;
    host[key]=zone;
    if(x!=null) position[key]=[x,y];
    const groups=sections[zone]??={};
    (groups[group]??=[]).push(key);
  }
  function many(zone,group,items){
    for(const [key,value] of Object.entries(items)) {
      add(zone,group,key,...(Array.isArray(value)?value:[value]));
    }
  }
  const bones='Кости и суставы', organs='Органы', nerves='Нервная система', circulation='Сосуды и лимфа';
  for(const [key,region] of Object.entries(rootLabels)){
    for(const [what,label] of Object.entries({
      Skin:'Кожа',Tissue:'Подкожная клетчатка',Fascia:'Фасции',Muscle:'Мышцы',
      Ligament:'Связки',Tendon:'Сухожилия',Cartilage:'Хрящи',Nerve:'Нервы',
      Artery:'Артерии',Vein:'Вены',Lymph:'Лимфатические узлы'})){
      add(key,'Ткани',key+what,region+' · '+label.toLowerCase());
    }
  }
  many('head','Лицо',{
    nose:['Нос',168,56],lips:['Губы',168,64],tongue:['Язык',168,67],teeth:['Зубы',168,65],
    palate:'Нёбо',throat:'Глотка',salivary:'Слюнные железы',sinus:'Пазухи носа',skinScalp:'Кожа головы'
  });
  many('head',bones,{skull:['Череп',168,31],jaw:['Челюсть',168,71],upperJaw:'Верхняя челюсть',
    frontalBone:'Лобная кость',parietalBone:'Теменные кости',occipitalBone:'Затылочная кость',temporalBone:'Височные кости',cheeks:'Скулы'});
  many('head',nerves,{
    brain:['Головной мозг',168,39],cortex:'Кора головного мозга',meninges:'Мозговые оболочки',cerebellum:'Мозжечок',
    medulla:'Ствол мозга',pituitary:'Гипофиз',hypothalamus:'Гипоталамус',pineal:'Эпифиз',thalamus:'Таламус'
  });
  for (const [i,name] of ['Обонятельный','Зрительный','Глазодвигательный','Блоковый','Тройничный','Отводящий','Лицевой',
    'Преддверно-улитковый','Языкоглоточный','Блуждающий','Добавочный','Подъязычный'].entries()){
    add('head','Черепные нервы','cranial'+(i+1),name+' нерв');
  }
  for(const [i,quadrant] of ['Вверху справа','Вверху слева','Внизу слева','Внизу справа'].entries()){
    for(let n=1;n<=8;n++){
      const code=10*(i+1)+n;
      add('head','Зубы · '+quadrant.toLowerCase(),'tooth'+code,'Зуб '+code+' · '+quadrant.toLowerCase(),168+([0,3].includes(i)?-1:1)*n*1.6,i<2?63:68);
    }
  }
  many('neck',organs,{larynx:'Гортань',vocal:'Голосовые связки',trachea:'Трахея',esophagus:'Пищевод',
    thyroid:'Щитовидная железа',paraThyroid:'Паращитовидные железы',hyoid:'Подъязычная кость'});
  many('neck',nerves,{cervicalPlexus:'Шейное сплетение',phrenic:'Диафрагмальный нерв',cervicalCord:'Шейный отдел спинного мозга'});
  many('chest',organs,{
    heart:['Сердце',177,122],pericardium:'Перикард',myocardium:'Миокард',valves:'Клапаны сердца',thymus:'Тимус',
    bronchi:'Бронхи',pleura:'Плевра',diaphragm:['Диафрагма',168,145]
  });
  many('chest',bones,{ribs:'Рёбра',sternum:'Грудина'});
  many('chest',circulation,{aorta:'Аорта',venaCava:'Полые вены',pulmonary:'Лёгочные сосуды',coronary:'Коронарные артерии'});
  many('chest',nerves,{cardiacPlexus:'Сердечное сплетение',intercostal:'Межрёберные нервы'});
  many('upperBack',bones,{spine:'Позвоночник',discs:'Межпозвоночные диски'});
  many('upperBack',nerves,{spinalCord:'Спинной мозг',thoracicCord:'Грудной отдел спинного мозга'});
  many('abdomen',organs,{
    liver:['Печень',151,163],bile:['Жёлчный пузырь',154,171],stomach:['Желудок',178,164],spleen:['Селезёнка',189,165],
    pancreas:['Поджелудочная железа',168,169],intestines:['Кишечник',168,181],duodenum:'Двенадцатиперстная кишка',
    smallIntestine:'Тонкая кишка',colon:'Толстая кишка',appendix:['Аппендикс',149,187],peritoneum:'Брюшина'
  });
  many('abdomen',circulation,{abdominalAorta:'Брюшная аорта',portalVein:'Воротная вена',mesenteric:'Брыжеечные сосуды'});
  many('abdomen',nerves,{solar:'Солнечное сплетение'});
  many('lowerBack',nerves,{lumbarCord:'Поясничный отдел спинного мозга',lumbarPlexus:'Поясничное сплетение',cauda:'Конский хвост'});
  many('pelvis',bones,{sacrum:'Крестец',tailbone:'Копчик',ilium:'Подвздошные кости',pubis:'Лобковая кость',ischium:'Седалищные кости'});
  many('pelvis',organs,{bladder:'Мочевой пузырь',urethra:'Мочеиспускательный канал',rectum:'Прямая кишка',uterus:'Матка',
    prostate:'Предстательная железа',genitals:'Наружные половые органы',pelvicFloor:'Тазовое дно'});
  many('pelvis',nerves,{sacralPlexus:'Крестцовое сплетение',pudendal:'Половой нерв'});
  for(const [zone,prefix,count,start,step] of [['neck','C',7,79,1.3],['upperBack','Th',12,99,4],['lowerBack','L',5,159,7],['pelvis','S',5,199,5]]){
    for(let i=1;i<=count;i++){
      const ref=prefix+i;
      add(zone,'Позвоночник','vertebra'+ref,'Позвонок '+ref,168,start+(i-1)*step);
      add(zone,'Нервные корешки','root'+ref,'Нервный корешок '+ref,168,start+(i-1)*step);
    }
  }
  for(const s of sides) {
    const right=s==='right',dir=right?'справа':'слева',d=right?-1:1;
    const fem=right?'Правая':'Левая',male=right?'Правый':'Левый',mid=right?'Правое':'Левое';
    const limb=(suffix,group,items)=>{
      for(const [key,name] of Object.entries(items)) {
        const [label,x,y]=typeof name==='string'?[name+' · '+dir]:name;
        add(s+suffix,group,s+key,label,x==null?null:168+d*x,y);
      }
    };
    add('head','Зрение',s+'Eye',male+' глаз',168+d*12,49);
    add('head','Слух',s+'Ear',mid+' ухо',168+d*29,52);
    for(const [key,label] of Object.entries({Retina:'Сетчатка',Cornea:'Роговица',Iris:'Радужка',Lens:'Хрусталик',Lid:'Веко',Pupil:'Зрачок'})){
      add('head','Зрение',s+key,label+' · '+dir,168+d*12,49);
    }
    for(const [key,label] of Object.entries({Eardrum:'Барабанная перепонка',InnerEar:'Внутреннее ухо',Cochlea:'Улитка',Vestibular:'Вестибулярный аппарат'})){
      add('head','Слух',s+key,label+' · '+dir,168+d*29,52);
    }
    add('neck',circulation,s+'Carotid',fem+' сонная артерия');
    add('neck',circulation,s+'Jugular',fem+' яремная вена');
    add('chest',organs,s+'Lung',mid+' лёгкое',168+d*23,117);
    add('chest',bones,s+'Clavicle',fem+' ключица',168+d*23,102);
    add('chest',organs,s+'Breast',fem+' молочная железа');
    for(let i=1;i<=12;i++) add('chest','Рёбра',s+'Rib'+i,'Ребро '+i+' · '+dir,168+d*31,104+3.4*i);
    add('upperBack',bones,s+'Scapula',fem+' лопатка',168+d*23,118);
    add('lowerBack',organs,s+'Kidney',fem+' почка',168+d*19,171);
    add('lowerBack',organs,s+'Adrenal',male+' надпочечник',168+d*19,161);
    add('lowerBack',organs,s+'Ureter',male+' мочеточник');
    add('pelvis',organs,s+'Ovary',male+' яичник');
    add('pelvis',organs,s+'Testis',mid+' яичко');
    limb('UpperArm',bones,{Shoulder:[male+' плечевой сустав',53,115],Humerus:'Плечевая кость',Rotator:'Вращательная манжета'});
    limb('UpperArm',nerves,{Brachial:'Плечевое сплетение',Axillary:'Подмышечный нерв',Musculo:'Мышечно-кожный нерв'});
    limb('UpperArm','Мышцы',{Deltoid:'Дельтовидная мышца',Bicep:'Бицепс',Tricep:'Трицепс'});
    limb('Forearm',bones,{Elbow:[male+' локоть',87,143],Radius:'Лучевая кость',Ulna:'Локтевая кость'});
    limb('Forearm',nerves,{Radial:'Лучевой нерв',Ulnar:'Локтевой нерв',Median:'Срединный нерв'});
    limb('Hand',bones,{Wrist:[mid+' запястье',122,176],Carpus:'Кости запястья',Metacarpus:'Пястные кости',Palm:'Ладонь',CarpalTunnel:'Запястный канал'});
    limb('Thigh',bones,{Hip:'Тазобедренный сустав',Femur:'Бедренная кость',FemoralNeck:'Шейка бедра'});
    limb('Thigh',nerves,{Sciatic:'Седалищный нерв',FemoralNerve:'Бедренный нерв',Obturator:'Запирательный нерв'});
    limb('Thigh','Мышцы',{Quads:'Четырёхглавая мышца',Hamstring:'Задняя группа бедра',Adductors:'Приводящие мышцы'});
    limb('Shin',bones,{Knee:[mid+' колено',29,303],Patella:'Коленная чашечка',Meniscus:'Мениск',Cruciate:'Крестообразные связки',Tibia:'Большеберцовая кость',Fibula:'Малоберцовая кость'});
    limb('Shin',nerves,{Tibial:'Большеберцовый нерв',Peroneal:'Малоберцовый нерв'});
    limb('Foot',bones,{Ankle:[male+' голеностоп',35,365],Heel:'Пятка',Calcaneus:'Пяточная кость',Talus:'Таранная кость',Tarsus:'Предплюсна',Metatarsus:'Плюсна',Achilles:'Ахиллово сухожилие',Sole:'Подошва'});
    const hands={Thumb:'Большой палец',Index:'Указательный палец',Middle:'Средний палец',Ring:'Безымянный палец',Little:'Мизинец'};
    const feet={BigToe:'Большой палец',SecondToe:'Второй палец',ThirdToe:'Третий палец',FourthToe:'Четвёртый палец',LittleToe:'Мизинец'};
    for(const end of ['Hand','Foot']){
      const hand=end==='Hand';
      for(const [i,[digit,label]] of Object.entries(hand?hands:feet).entries()){
        const full=label+(right?' правой':' левой')+(hand?' руки':' ноги');
        const x=168+d*(hand?117+6*i:29+6*i),y=hand?188+i*1.5:383;
        add(s+end,'Пальцы',s+digit,full,x,y);
        const structure={Proximal:'основная фаланга',Middle:'средняя фаланга',Distal:'концевая фаланга',Joint:'сустав',Nail:'ноготь',Skin:'кожа',Nerve:'нерв',Tendon:'сухожилие'};
        if(!i) delete structure.Middle;
        for(const [key,detail] of Object.entries(structure)) add(s+end,label,s+digit+key,full+' · '+detail,x,y);
      }
    }
    add('head','Айсум',s+'Horn',male+' рог',168+d*26,20);
    add('head','Искусственный',s+'Optic','Оптический датчик · '+dir,168+d*13,48);
  }
  many('pelvis','Айсум',{tail:'Хвост'});
  many('upperBack','Айсум',{leftWing:'Левое крыло',rightWing:'Правое крыло'});
  many('head','Искусственный',{processor:'Процессор',memory:'Память',sensors:'Блок датчиков'});
  many('chest','Искусственный',{battery:'Аккумулятор',core:'Ядро',powerUnit:'Блок питания'});
  many('abdomen','Искусственный',{pump:'Насос',coolant:'Охлаждение'});
  for(const key of Object.keys(rootLabels)) {
    for(const [what,name] of Object.entries({Cover:'Обшивка',Motor:'Привод',Splice:'Проводка',Frame:'Каркас',Port:'Разъём'})){
      add(key,'Искусственный',key+what,rootLabels[key]+' · '+name.toLowerCase());
    }
  }
  Object.freeze(parts);

  // Hand-drawn paths. The opposite limbs are mirrors, with the subject's
  // (not the viewer's) left and right preserved when changing projection.
  const contours={
    head:'M139 46C139 28 148 18 168 18S197 28 197 46L195 58Q193 67 179 74Q168 78 157 74Q143 67 141 58Z',
    neck:'M155 79Q168 83 181 79L182 90Q168 96 154 90Z',
    chest:'M128 108Q131 99 151 94Q168 101 185 94Q205 99 208 108L201 143Q198 149 190 150H146Q138 149 135 143Z',
    abdomen:'M139 153Q168 156 197 153L198 184Q198 190 190 190H146Q138 190 138 184Z',
    pelvis:'M138 195Q168 191 198 195Q206 197 208 216Q191 217 176 227Q168 233 160 227Q145 217 128 216Q130 197 138 195Z',
    UpperArm:'M124 108Q103 101 95 112L76 135Q79 146 96 152L130 132Z',
    Forearm:'M73 139Q64 143 58 151L39 174Q43 182 55 185L90 163Q96 159 93 155Q78 149 73 139Z',
    Hand:'M36 177Q23 180 19 190Q15 200 24 207Q31 214 41 207L53 197Q57 193 54 189L49 190Q39 187 36 177Z',
    Thigh:'M127 221Q114 246 119 266L126 292Q140 299 155 293L165 234Q148 222 127 221Z',
    Shin:'M126 297Q113 313 119 335L123 360Q134 365 146 360L154 298Q141 304 126 297Z',
    Foot:'M123 364L106 379Q99 389 112 392L138 390Q148 389 147 378L146 364Q134 369 123 364Z'
  };
  const races={
    'Айсум':{
      head:'M135 40Q130 23 137 11Q143 6 157 22Q168 19 179 22Q193 6 199 11Q206 23 201 40L203 53Q200 73 168 77Q136 73 133 53Z',
      Hand:'M36 177Q23 175 19 184Q9 187 14 197Q11 206 20 208Q29 217 40 211L50 202Q60 200 57 190L49 190Q39 187 36 177Z',
      Foot:'M123 364L103 377Q94 383 99 391Q112 397 138 392Q149 392 147 378L146 364Q134 369 123 364Z'
    },
    'Искусственный':{
      head:'M135 31L145 20H191L201 31V59L187 74H149L135 59Z',
      neck:'M153 79H183V90H153Z',
      chest:'M124 105L146 95H190L212 105L204 134L191 149H145L132 134Z',
      abdomen:'M140 154H196V179L189 189H147L140 179Z',
      pelvis:'M136 193H200L210 204V215L182 222L174 230H162L154 222L126 215V204Z',
      UpperArm:'M119 107L97 104L76 132L95 152L125 129Z',
      Forearm:'M73 136L52 147L36 168L55 187L90 165V155Z',
      Hand:'M33 172L17 180L14 199L26 211L42 210L55 194Z',
      Thigh:'M127 220L117 234V270L126 294H153L165 238L152 226Z',
      Shin:'M126 299L116 311L123 359H147L153 299Z',
      Foot:'M123 364L103 378V390H147V364Z'
    }
  };
  const centers={head:[168,48],neck:[168,86],chest:[168,124],abdomen:[168,172],pelvis:[168,210],
    UpperArm:[105,126],Forearm:[67,162],Hand:[34,192],Thigh:[140,258],Shin:[135,328],Foot:[128,380]};
  const opposed={upperBack:'chest',lowerBack:'abdomen',chest:'upperBack',abdomen:'lowerBack'};
  const rearOnly=z=>z==='upperBack'||z==='lowerBack';
  const base=id=>host[id] || id;
  const region=id=>parts[id] || id;
  const sorted=list=>[...list].sort((a,b)=>b.severity-a.severity);
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls) node.className='bio5-'+cls;
    if(text!=null) node.textContent=text;
    return node;
  };
  const button=(name,action,cls,active)=>{
    const b=el('button',cls,name);
    b.type='button';
    if(active!=null) b.setAttribute('aria-pressed',String(active));
    b.addEventListener('click',action);
    return b;
  };
  const vector=(tag,attrs)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs)) n.setAttribute(key,value);
    return n;
  };
  const select=(label,obj,id,change)=>{
    const n=el('select');
    n.setAttribute('aria-label',label);
    for(const [value,title] of Object.entries(obj)) n.add(new Option(title,value));
    n.value=id;
    n.addEventListener('change',()=>change(n.value));
    return n;
  };
  function field(name,node){
    const label=el('label','field',name);
    label.append(node);
    return label;
  }
  const clean=text=>text.toLowerCase().replaceAll('ё','е').trim();
  const searchKeys=Object.entries(parts).map(([id,label])=>[id,clean(label+' '+rootLabels[base(id)])]);

  function mount(container,injuries=[],options={}){
    const {editable=false,race='Человек',onChange}=options;
    const precise=editable||!!options.precise;
    const records=injuries.map(e=>({...e}));
    let current=sorted(records)[0];
    let picked=current?.part || 'chest', rear=rearOnly(base(picked));
    let removed=null, fresh=!current;
    const root=el('section','terminal');
    root.dataset.edit=String(editable);root.dataset.precise=String(precise);
    root.setAttribute('aria-label',editable?'Редактор состояния тела':'Состояние тела');
    const scene=el('div','scene'),panel=el('div','panel'),rail=el('div','rail');
    const pathBox=el('div','chart'),inner=el('div','inner'),caption=el('div','readout');
    const tools=el('div','tools'),legend=el('div','legend'),roll=el('div','roll');
    const orientations=['Спереди','Со спины'].map((name,i)=>button(name,()=>{
      rear=!!i;
      if(opposed[base(picked)] && rearOnly(base(picked))!==rear){
        picked=opposed[base(picked)];
        current=first(picked);
        if(current) picked=current.part;
      }
      render();
    },'switch'));
    rail.append(...orientations);
    scene.append(rail,pathBox,caption);
    if(editable) panel.append(tools);
    panel.append(legend,roll);
    if(!editable)panel.append(el('p','source',precise?'НейроЧД · Доступна точная диагностика':'Без НейроЧД видны только внешние признаки и то, что вы чувствуете.'));
    inner.append(scene,panel);
    root.append(inner);
    container.replaceChildren(root);
    const all=id=>sorted(records.filter(e=>base(e.part)===id));
    const first=id=>all(id)[0];
    function emit(){
      onChange?.(records.map(e=>({...e})));
    }
    function choose(id,entry){
      fresh=false;
      picked=id;
      current=entry;
      if(opposed[base(id)]) rear=rearOnly(base(id));
      render();
    }
    function hit(id){
      const linked=all(id);
      const n=(linked.indexOf(current)+1)%Math.max(linked.length,1);
      const next=linked[n];
      choose(next?.part || id,next);
      const target=roll.querySelector('[aria-pressed=true]');
      if(target){
        const edge=roll.getBoundingClientRect();
        const rect=target.getBoundingClientRect();
        if(rect.top<edge.top||rect.bottom>edge.bottom) roll.scrollTop+=rect.top-edge.top;
      }
    }

    function draw(){
      orientations.forEach((b,i)=>b.setAttribute('aria-pressed',String(rear===!!i)));
      const svg=vector('svg',{viewBox:'0 0 336 406',role:'group','aria-label':'Схема тела · '+race});
      // Short alignment ticks are deliberately dimmer than the silhouette.
      const marks=vector('g',{class:'bio5-marks','aria-hidden':'true'});
      let ticks='M168 0V406M4 203H332M6 38V25H19M317 25H330V38M6 368V381H19M317 381H330V368';
      for(let y=53;y<360;y+=10) if(y<168||y>222){
        const len=(y-53)%50?3:8;
        ticks+='M6 '+y+'h'+len+'M330 '+y+'h-'+len;
      }
      marks.append(vector('path',{d:ticks}));
      svg.append(marks);
      const art=races[race]||{};
      const labels=[],extras=[];
      function explain(id,entry){
        caption.replaceChildren(el('strong','selected',region(id)),
          el('span','state',entry?(precise?(entry.severity?severity[entry.severity]+' повреждение':'Отметка'):title(entry)):'Без видимых повреждений'));
        tint(caption,entry?tone(entry):'#b6edff');
      }
      function shape(key,id,mirror=false){
        const entries=all(id);
        const active=base(picked)===id;
        const chosen=active&&current ? current:entries[0];
        const shade=chosen?tone(chosen):null;
        const mark=vector('path',{d:art[key]||contours[key],class:'bio5-zone','data-part':id,tabindex:'0',
          role:'button','aria-label':region(id)+(entries.length?' · '+entries.map(title).join(', '):''),'aria-pressed':String(active)});
        if(fresh&&!editable) mark.classList.add('bio5-fresh');
        if(mirror) mark.setAttribute('transform','translate(336 0) scale(-1 1)');
        if(shade) {
          mark.style.setProperty('--pin',shade);
          mark.classList.add('bio5-marked');
          // A separate organ, digit or skin mark does not imply loss of its entire parent.
          if(chosen.part===id) mark.classList.add('bio5-solid');
          const loc=position[chosen.part];
          const [x,y]=loc || centers[key];
          const flip=loc ? rear:mirror;
          labels.push({x:flip?336-x:x,y,shade,active,id,small:chosen.part!==id,idx:sorted(records).indexOf(chosen)});
          const used=new Set([String(loc)]);
          for(const extra of entries) {
            const point=position[extra.part];
            if(!point || used.has(String(point)))continue;
            used.add(String(point));
            const dot=vector('circle',{class:'bio5-extra',cx:rear?336-point[0]:point[0],cy:point[1],r:3.3,fill:tone(extra)});
            dot.addEventListener('click',()=>choose(extra.part,extra));
            dot.addEventListener('pointerenter',()=>explain(extra.part,extra));
            dot.addEventListener('pointerleave',()=>explain(picked,current));
            extras.push(dot);
          }
        }
        mark.addEventListener('click',()=>hit(id));
        mark.addEventListener('keydown',e=>{
          if(e.key===' '||e.key==='Enter'){
            e.preventDefault();
            hit(id);
            pathBox.querySelector('[data-part="'+id+'"]')?.focus({preventScroll:true});
          }
        });
        mark.addEventListener('pointerenter',e=>{
          if(e.pointerType==='touch')return;
          explain(chosen?.part || id,chosen);
        });
        mark.addEventListener('pointerleave',()=>explain(picked,current));
        svg.append(mark);
      }
      for(const key of ['head','neck','chest','abdomen','pelvis']) shape(key,rear&&opposed[key]?opposed[key]:key);
      for(const k of Object.keys(names)){
        shape(k,(rear?'left':'right')+k);
        shape(k,(rear?'right':'left')+k,true);
      }
      // Label one record per limb. All other records stay in the register;
      // repeated presses cycle through the marks on that limb.
      svg.append(...extras);
      const used=[[],[]],calls=[];
      for(const {x,y,id,shade,active,small,idx} of labels.sort((a,b)=>a.y-b.y)){
        const sign=x===168 ? (used[0].length<used[1].length?-1:1) : x<168 ? -1:1;
        const drawn=used[sign===1?1:0];
        const tx=168+sign*127;
        const atHand=y>170&&y<220&&Math.abs(x-168)>81;
        const desired=atHand?244:Math.max(33,y-16);
        // Keep the labels clear of the arms and preserve their vertical order.
        let ty=Math.max(desired,(drawn.at(-1) || 0)+26);
        if(ty>130&&ty<229) ty=drawn.at(-1)>104 || y>190 ? 229 : 130;
        if(ty>385||idx>98)continue;
        drawn.push(ty);
        const dx=(tx-sign*14)-x,dy=ty-y;
        const bend=Math.min(Math.abs(dx),Math.abs(dy));
        const d=Math.abs(dx)<Math.abs(dy)
          ? 'V'+(ty-Math.sign(dy)*bend)+'L'+(x+dx)+' '+ty
          : 'L'+(x+Math.sign(dx)*bend)+' '+ty+'H'+(x+dx);
        const tag=vector('g',{class:'bio5-call','aria-hidden':'true','data-focus':String(active)});
        tag.style.setProperty('--pin',shade);
        const line=vector('path',{class:'bio5-leader',d:'M'+x+' '+y+d});
        line.style.setProperty('--pin',shade);
        svg.append(line);
        tag.append(
          vector('circle',{cx:x,cy:y,r:small?4.7:3.1}),
          vector('rect',{x:tx-14,y:ty-10,width:28,height:20}));
        const text=vector('text',{x:tx,y:ty+4.4,'text-anchor':'middle'});
        text.textContent=number(idx);
        tag.append(text);
        tag.addEventListener('click',()=>hit(id));
        calls.push(tag);
      }
      svg.append(...calls);
      pathBox.replaceChildren(svg);
      explain(picked,current);
    }

    function register(){
      legend.replaceChildren(el('span',null,precise?'Отметки':'Самочувствие'),el('span',null,String(records.length).padStart(2,'0')));
      if(!records.length){
        roll.replaceChildren(el('p','quiet',editable?'Выберите участок тела и добавьте запись.':precise?'Повреждений нет.':'Явных признаков повреждений нет.'));
        return;
      }
      const buttons=sorted(records).map((e,i)=>{
        const b=button('',()=>{
          choose(e.part,e);
          if(editable&&root.clientWidth<590) tools.scrollIntoView({block:'nearest'});
        },'item',e===current);
        tint(b,tone(e));
        const loc=el('span','loc',region(e.part)),name=el('strong','name',title(e));
        const meter=el('span','meter');
        meter.setAttribute('aria-label',e.severity?severity[e.severity]+' повреждение':'Отметка');
        meter.title=meter.getAttribute('aria-label');
        if(e.severity)for(let k=1;k<=4;k++)meter.append(el('i',k<=e.severity?'on':'off'));
        else meter.textContent='◇';
        b.append(el('span','id',number(i)),loc);
        if(precise)b.append(meter);
        b.append(name);
        if(e.note)b.append(el('span','note',e.note));
        return b;
      });
      const y=roll.scrollTop;
      roll.replaceChildren(...buttons);
      roll.scrollTop=y;
    }
    function locationPicker(){
      const zone=base(picked);
      const box=el('div','location');
      const search=el('input','search');
      search.type='search';
      search.placeholder='Найти участок, орган, нерв…';
      search.autocomplete='off';
      search.setAttribute('aria-label','Поиск по телу');
      const hits=el('div','results');
      hits.hidden=true;
      const go=id=>choose(id,records.find(e=>e.part===id));
      search.addEventListener('input',()=>{
        const q=clean(search.value);
        hits.hidden=!q;
        if(!q)return;
        const tokens=q.split(/\s+/);
        const pool=searchKeys.filter(([,text])=>tokens.every(t=>text.includes(t)));
        pool.sort(([a],[b])=>Number(clean(parts[b]).startsWith(q))-Number(clean(parts[a]).startsWith(q)));
        hits.replaceChildren(...pool.slice(0,40).map(([id])=>button(parts[id],()=>go(id),'result')));
        if(!pool.length)hits.append(el('span','quiet','Совпадений нет'));
      });
      search.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key==='ArrowDown'){
          e.preventDefault();
          if(!hits.hidden){
            if(e.key==='Enter') hits.querySelector('button')?.click();
            else hits.querySelector('button')?.focus();
          }
        }
        if(e.key==='Escape'){e.stopPropagation();search.value='';hits.hidden=true;}
      });
      hits.addEventListener('keydown',e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){
          e.preventDefault();
          if(e.key==='ArrowDown') e.target.nextElementSibling?.focus();
          else (e.target.previousElementSibling||search).focus();
        }
      });
      const zones=select('Область тела',rootLabels,zone,go);
      const groups=sections[zone] || {};
      const area=select('Участок тела',{[zone]:'Вся область'},zone,go);
      for(const [name,ids] of Object.entries(groups)){
        if((name==='Искусственный'||name==='Айсум')&&name!==race&&!ids.includes(picked))continue;
        const set=el('optgroup');set.label=name;
        for(const id of ids) set.append(new Option(parts[id],id));
        area.append(set);
      }
      area.value=picked;
      if(area.selectedIndex<0) area.add(new Option(region(picked),picked,true,true));
      const pair=el('div','pair');
      pair.append(zones,area);
      box.append(search,hits,pair);
      return box;
    }
    function insert(kind){
      if(!kind||records.length>=128)return;
      const e={part:picked,kind,severity:neutral.includes(kind)?0:1,note:''};
      records.push(e);choose(picked,e);emit();
      if(kind==='custom')tools.querySelector('.bio5-label')?.focus({preventScroll:true});
    }
    function editor(){
      const addRow=el('div','pair');
      const template=select('Добавить по шаблону',{'':'＋ По шаблону',...kinds},'',insert);
      const custom=button('＋ Своя запись',()=>insert('custom'),'custom');
      if(records.length>=128){
        template.disabled=custom.disabled=true;
        addRow.append(el('small','quiet','Достигнут предел в 128 записей.'));
      }else addRow.append(template,custom);
      tools.replaceChildren(locationPicker(),addRow);
      if(removed){
        const {e,index}=removed;
        const restore=button('Отменить удаление · '+title(e),()=>{
          if(records.length>=128)return;
          records.splice(index,0,e);
          removed=null;choose(e.part,e);emit();
        },'restore');
        restore.disabled=records.length>=128;
        tools.append(restore);
      }
      if(!current)return;
      const e=current;
      const form=el('div','editor');
      const top=el('div','legend');
      top.append(el('span',null,'Запись '+number(sorted(records).indexOf(e))),
        button('Удалить',()=>{
          const index=records.indexOf(e);
          records.splice(index,1);
          removed={e,index};choose(picked,records.find(other=>other.part===picked));emit();
        },'remove'));
      const chooseKind=select('Шаблон записи',kinds,e.kind,value=>{
        if(neutral.includes(value)) e.severity=0;
        else if(!e.severity)e.severity=1;
        e.kind=value;render();emit();
      });
      if(chooseKind.selectedIndex<0) chooseKind.add(new Option(e.kind,e.kind,true,true));
      const name=el('input','label');
      name.placeholder=e.kind==='custom'?'Название отметки':kinds[e.kind];
      name.maxLength=80;
      name.value=e.label || '';
      name.addEventListener('input',()=>{
        if(name.value) e.label=name.value;
        else delete e.label;
        register();emit();
      });
      const pair=el('div','colors');
      const picker=el('input','color');
      picker.type='color';
      picker.setAttribute('aria-label','Цвет записи');
      picker.value=tone(e);
      const auto=button('Авто',()=>{
        delete e.color;picker.value=tone(e);auto.disabled=true;draw();register();emit();
      },'auto');
      auto.disabled=!e.color;
      auto.title='Цвет по степени повреждения';
      picker.addEventListener('input',()=>{e.color=picker.value;auto.disabled=false;draw();register();emit();});
      const level=select('Степень повреждения',{...severity,0:'Без травмы'},e.severity,val=>{
        e.severity=Number(val);render();emit();
      });
      pair.append(field('Состояние',level),field('Цвет',picker),auto);
      const desc=el('textarea','description');
      desc.rows=3;
      desc.maxLength=1000;
      desc.placeholder='Что видит или ощущает конвоир';
      desc.value=e.note || '';
      desc.addEventListener('input',()=>{e.note=desc.value;register();emit();});
      const visibility=select('Без НейроЧД',{auto:'По виду травмы и степени',visible:'Видно с описанием',hidden:'Скрыто'},e.visibility||'auto',value=>{
        if(value==='auto')delete e.visibility;else e.visibility=value;
        emit();
      });
      form.append(top,chooseKind,field('Название',name),pair,field('Без НейроЧД',visibility),field('Описание',desc));
      tools.append(form);
    }
    function render(){
      draw();register();
      if(editable) editor();
    }
    render();
    return {destroy:()=>root.remove()};
  }

  window.PPKBody=Object.freeze({mount,parts,kinds});
})();

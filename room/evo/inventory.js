(() => {
  'use strict';
  const model=window.PPKInventoryModel;
  const {labels,volume,mass,size,bags,slotList}=model;
  const layers=[
    ['Снаряжение',['pack','bag','vest','belt','pouchR','pouchL','handR','handL']],
    ['Одежда',['hat','face','scarf','jacket','inner','shirt','gloveR','gloveL','pants','under','sockR','sockL','shoeR','shoeL']],
    ['Детали',['eye','ear','collar','pendant','badge','charm','watchR','watchL','braceletR','braceletL','ringR','ringL']]
  ];
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const kg=n=>fmt.format(n/1000)+' кг';
  const weightText=n=>n<1000?fmt.format(n)+' г':kg(n);
  const volumeText=n=>n<1000?fmt.format(n)+' мл':fmt.format(n/1000)+' л';
  function el(tag,css='',text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function button(label,fn,css=''){
    const node=el('button',css,label);
    node.type='button';
    node.addEventListener('click',fn);
    return node;
  }
  const action=(text,fn,kind='')=>button(text,fn,'ld-key '+kind);
  function option(label,control){
    const row=el('label','ld-field',label);
    row.append(control);
    return row;
  }
  function number(value,min,max,step=1){
    const field=el('input');
    Object.assign(field,{type:'number',inputMode:step<1?'decimal':'numeric',min,max,step,value,required:true});
    return field;
  }
  // Instrument-style inventory pictograms share one 48-unit drawing space.
  function imageField(initial='',onChange) {
    const node=el('div','ld-image'),input=el('input'),status=el('span'),preview=el('img');
    let value=initial,busy=false;
    const clear=action('Убрать',()=>{value='';input.value='';display();onChange?.();});
    input.type='file';input.accept='image/png,image/jpeg,image/webp';
    preview.alt='';
    node.append(preview,option('Картинка предмета',input),clear,status);
    function display(error=''){
      clear.hidden=preview.hidden=!value;
      if(value)preview.src=value;else preview.removeAttribute('src');
      clear.disabled=input.disabled=busy;
      status.textContent=error||(busy?'Подготовка миниатюры…':'');
    }
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      busy=true;display();
      let bitmap,error='';
      try{
        if(file.size>10*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error();
        bitmap=await createImageBitmap(file);
        const canvas=el('canvas'),ctx=canvas.getContext('2d');
        for(const edge of [128,96,72,48]){
          const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height));
          canvas.width=Math.max(1,Math.round(bitmap.width*scale));
          canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
          const thumb=canvas.toDataURL('image/webp',.78);
          if(thumb.startsWith('data:image/webp;')&&thumb.length<=6144){value=thumb;return;}
        }
        throw Error();
      }catch{input.value='';error='Выберите другое изображение PNG, JPEG или WebP до 10 МБ.';}
      finally{bitmap?.close();busy=false;display(error);if(!error)onChange?.();}
    };
    display();
    return {node,value:()=>value,busy:()=>busy};
  }
  function pictogram(name,equip='',image='') {
    if(image.startsWith('data:image/webp;base64,')){
      const icon=el('img','ld-symbol');icon.alt='';icon.src=image;
      return icon;
    }
    const canvas=el('canvas','ld-symbol');
    canvas.width=144; canvas.height=144;
    canvas.setAttribute('aria-hidden','true');
    const g=canvas.getContext('2d');
    if (!g) return canvas;
    g.scale(3,3);
    g.strokeStyle='#bef0ff'; g.fillStyle='#1e4a67'; g.lineWidth=1.5;
    g.lineJoin='round'; g.lineCap='round';
    const ink='#0e293d', trim='#80cff7', brass='#e5c597';
    function path(d,color,edge) {
      const shape=new Path2D(d);
      if (color) {g.fillStyle=color;g.fill(shape);}
      g.strokeStyle=edge || '#bef0ff';
      g.stroke(shape);
    }
    function box(x,y,w,h,r,fill,edge) {
      g.beginPath(); g.roundRect(x,y,w,h,r);
      g.fillStyle=fill;g.fill();
      g.strokeStyle=edge || '#bef0ff';g.stroke();
    }
    // Every icon is local. Reading a kit never starts an illustration or
    // renderer download, even inside the GM panel without the trade archive.
    const {id,art}=model.profile({name,equip});
    const stripe=['#ffa87e','#fee18b','#a5eabb','#cc93ed','#95dafe','#fd92ab'][Array.from(name).reduce((n,c)=>n+c.charCodeAt(0),0)%6];
    const label=(text,x,y,color=ink)=>{
      g.fillStyle=color;g.textAlign='center';g.font='bold 9px monospace';g.fillText(text,x,y);
    };
    if(name==='Медицинские ножницы'){
      path('M17 31L33 4L30 19L21 34 M31 31L15 4L18 19L27 34','#98c6d6');
      box(9,29,12,12,6,ink,'#fea48f');box(27,29,12,12,6,ink,'#fea48f');
      box(22,18,4,4,2,ink);
    }else if(name==='Бинт'){
      path('M6 17L17 7H36L43 14V30L29 41H12L6 36Z','#658597');
      box(5,15,27,26,10,'#b8d7dc');
      box(11,20,15,16,7,'#40697a');
      box(15,24,7,8,4,ink);
      path('M29 19L40 10 M31 26L43 16 M12 14L21 6',null,'#d7e9ef');
    }else if(name==='Таблетки в блистере'){
      box(10,4,28,40,4,'#598396');
      for(const x of [14,26])for(const y of [7,19,31])box(x,y,8,9,4,y===31&&x===26?ink:'#eaf2fe');
    }else if(name==='Антисептик'){
      box(17,4,14,9,2,ink);
      box(11,12,26,31,5,'#4e8d81');
      box(12,21,24,15,1,ink);
      path('M21 23H27V26H30V31H27V34H21V31H18V26H21Z','#fbaf94','#fbaf94');
    }else if(name==='Стерильные салфетки'||art==='medical'&&/пакет/i.test(name)){
      box(6,5,36,39,3,name.startsWith('Стерил')?'#5c8ca4':'#84958b');
      path('M7 10H41 M7 39H41 M11 16H37V33H11Z',ink);
      if(name.startsWith('Стерил'))path('M15 27L23 19H33L28 30H18L24 21',null,'#bdffef');
      else path('M21 18H27V22H31V27H27V31H21V27H17V22H21Z','#fbaf94','#fbaf94');
    }else if(name==='Медицинские перчатки'||art==='gloves'){
      path('M18 42L7 22Q7 17 11 19L17 24V9Q19 3 22 9V17V6Q26 2 27 6V16L29 8Q33 5 34 9V20L36 13Q41 10 41 16L37 33V42Z',art==='gloves'?'#796151':'#7ac2b1');
      path('M16 35H37 M19 38H37',null,ink);
    }else if(art==='ration'||art==='carton'||art==='packet'){
      const w=art==='packet'?26:34,x=(48-w)/2;
      box(x,5,w,38,art==='ration'?4:1,ink,stripe);
      box(x+1,9,w-2,5,0,stripe,stripe);
      box(x+3,18,w-6,13,1,stripe,stripe);
      label(name.split(' ').map(s=>s[0]).join('').slice(0,3).toUpperCase(),24,28);
      path('M16 36H24 M30 36H31',null,brass);
    }else if(art==='triangle'){
      path('M24 4L45 40H3Z M24 12L37 36H10Z',ink,stripe);
      path('M15 31L24 21L33 31Z',stripe,stripe);
    }else if(art==='vacuum'||name==='Мясная порция'){
      box(4,8,40,32,1,ink);
      path('M10 15C17 9 32 9 37 19Q42 36 27 35L15 31Q6 30 10 15Z','#a45a56','#f7a696');
      path('M15 19L24 27 M27 17L32 24',null,'#ffd9a8');
      box(27,29,11,7,1,brass);
    }else if(art==='cartridge'){
      box(20,3,8,11,2,ink);
      for(const x of [10,20,30])box(x,13,8,24,1,'#47667b');
      box(8,19,32,12,1,stripe,stripe);
      label(name.includes('-')?name.at(-1):'П',24,28);
      box(9,38,30,4,1,ink);
    }else if(art==='manipulator'){
      path('M5 8H34V15H44V23H34L29 29H23L21 41H10L12 25H5Z','#80604e',brass);
      box(9,12,20,8,1,ink);path('M14 13V20 M19 13V20 M24 13V20 M14 31H18 M14 35H18',null,trim);
    }else if(art==='case'||name==='Гермобокс'||name==='Дорожный пенал'||name==='Набор отвёрток'||name==='Швейный набор'){
      box(17,5,14,9,2,ink);box(3,10,42,30,4,'#38586d');
      box(6,15,36,6,1,ink,trim);
      box(11,25,26,10,1,stripe,stripe);
      label(name.split(' ').map(s=>s[0]).join('').slice(0,3).toUpperCase(),24,33);
      path('M12 14V21 M36 14V21',null,brass);
    }else if(art==='crate'||name==='Пачка патронов 7.62'){
      box(3,9,42,31,2,ink,brass);
      path('M4 13H44 M4 36H44 M10 10V40 M38 10V40 M10 14L38 35 M38 14L10 35',null,brass);
      box(12,18,24,12,1,brass,brass);
      label(name.includes('7.62')?'7.62':'ПР',24,27);
    }else if(art==='can'){
      path('M10 13L20 6H35V12H23L15 17 M11 8L6 12L10 18H40V43H7V17Z',ink);
      box(6,14,36,29,4,id==='pr-drinking-water'?'#366c84':'#866351');
      path('M13 20L35 37 M35 20L13 37',null,'#e1d6be');
      box(19,24,10,9,2,ink);
    }else if(art==='plate'){
      for(const d of [6,3,0])path('M4 '+(17+d)+'L26 '+(6+d)+'L44 '+(16+d)+'V'+(27+d)+'L21 '+(38+d)+'L4 '+(28+d)+'Z',id==='ai-processed-sheet'?'#379aa8':'#536b7d');
      path('M12 19L26 12 M17 23L32 15',null,'#acffff');
    }else if(art==='injector'||art==='tube'){
      path('M4 42L11 35 M10 32L30 12L37 19L17 39Z M29 10L32 7L42 17L39 20Z',art==='tube'?'#9a8050':'#569a95');
      path('M17 29L24 22 M20 32L27 25',null,ink);
    }else if(art==='roll'||art==='filter'){
      box(4,10,40,28,7,'#527080');
      for(const x of art==='filter'?[10,15,20,25,30,35]:[11,31])box(x,10,4,28,2,ink,brass);
    }else if(art==='radio'||art==='lamp'||id&&art==='cell'){
      box(7,11,34,32,3,'#3b5f75');
      box(11,15,26,15,2,art==='lamp'?'#ffe9b0':ink,brass);
      if(art!=='lamp')path('M15 23H20L22 18L25 28L28 23H33',null,'#91e9aa');
      path('M12 36H26 M32 36H36 M13 10V5H20V10 M28 10V5H35V10',null,trim);
    }else if(art==='wire'||art==='seals'||art==='winch'||name==='Нитки'){
      for(const x of [6,11,16]){box(x,9,26,30,13,ink,brass);box(x+6,15,14,18,8,'#38556a',trim);}
      if(art==='winch')path('M30 24L38 37H44 M40 40H46V34H40Z',ink,brass);
    }else if(/биты|рукоятка|иглы|огниво/i.test(name)){
      for(const x of [8,20,32]){box(x+2,6,4,22,1,'#547189');box(x,21,8,19,2,ink,brass);}
    }else if (equip==='evo5') {
      path('M7 23V5 M13 22V2',null,trim);
      path('M3 22L39 18L45 23V38L8 43L3 38Z','#1982b5');
      path('M8 32L43 27V36L8 41Z',ink);
      box(19,5,21,21,10,'#227eb0');
      box(25,4,9,5,2,'#66f8b4',brass);
      path('M10 26L15 25 M15 35V38 M20 34V37 M25 33V36 M30 32V35 M35 31V34 M39 21L44 25',null,brass);
    } else if (bags[equip]) {
      const mini=!equip.startsWith('pack');
      if(!mini)box(17,3,14,9,3,ink);
      box(5,mini?15:19,38,19,3,ink);
      box(mini?6:10,mini?12:7,mini?36:28,mini?25:35,5,'#356684');
      if(mini)path('M7 17L11 25H37L41 17 M21 25V30H27V25',null,brass);
      else {
        path('M10 15L12 21H36L38 15 M17 8V24 M31 8V24',null,brass);
        box(14,26,20,12,2,ink);
        path('M16 30H32',null,trim);
      }
    } else if (equip==='sock') {
      path('M20 5H36V29Q36 34 31 36L12 43Q5 43 4 37L5 33L20 25Z','#2e5977');
      path('M20 10H36 M20 15H36 M8 32L14 42 M29 37Q28 29 36 28',null,brass);
    } else if (equip==='watch') {
      box(17,3,14,42,3,'#304d63');
      box(10,11,28,26,11,ink);
      path('M24 15V24L30 28 M14 24H16 M32 24H34',null,brass);
    } else if (/ледоруб/i.test(name)) {
      path('M8 41L32 10L37 14L13 44Z','#476984');
      path('M10 8L24 6L34 9L43 17L42 25L33 13Z',brass);
      path('M12 36L16 39 M15 33L19 36',null,trim);
    } else if (equip==='hat') {
      path('M7 33Q7 7 24 7Q41 7 41 33Z','#3c6380');
      box(5,29,38,9,2,ink);
      path('M16 25Q15 13 24 8Q32 13 32 25 M24 8V25',null,trim);
    } else if (equip==='shoe') {
      path('M20 6H39V37H5V30L17 24Z','#365372');
      path('M6 38H40V42H6Z M18 14H29 M18 19H29 M16 24H27',ink,brass);
    } else if (equip==='pendant'||equip==='collar'||equip==='charm'||equip==='ring'||equip==='bracelet') {
      path('M7 8Q24 47 41 8Q24 19 7 8Z',ink,trim);
      path('M24 23L31 31L24 43L17 31Z','#5d5552',brass);
    } else if (equip==='glove') {
      path('M15 42L6 24Q7 19 11 22L17 26L14 8Q16 4 19 8L22 20L22 5Q25 2 27 5V20L30 7Q33 4 35 8L33 22L38 14Q41 13 42 17L35 42Z','#35556e');
      path('M14 34H36 M15 38H35',null,brass);
    } else if (/аптеч|медик|бинт|перевяз|стерильн|грелка|шина складная|термопокрывало/i.test(name)) {
      box(15,6,18,8,2,ink);
      box(3,11,42,30,5,'#345671');
      path('M7 17H41 M7 35H41 M11 12V40 M37 12V40',null,'#699ab9');
      path('M21 18H27V23H32V29H27V34H21V29H16V23H21Z','#ff947a','#ff947a');
    } else if (/термос|бутыл|фляг/i.test(name)) {
      box(18,3,12,7,2,trim);
      path('M17 11L13 16V41Q13 44 17 44H31Q35 44 35 41V16L31 11Z','#386c8a');
      path('M13 18H35 M13 37H35 M17 22V33',null,'#a3dbf3');
      path('M29 5V8 M25 5V8 M21 5V8',null,ink);
    } else if (/трос|верёв|шнур/i.test(name)) {
      for (let i=0;i<5;i++) {
        g.beginPath();g.ellipse(17+i*3.4,23,9,16,.47,0,Math.PI*2);
        g.strokeStyle='#c5b794';g.stroke();
      }
      path('M10 15L37 29L35 33L8 19Z',ink);
      path('M36 31L40 38L37 44',null,brass);
    } else if (/коврик|спальник/i.test(name)) {
      box(4,11,39,26,8,'#4a697c');
      box(10,10,5,28,2,ink); box(29,10,5,28,2,ink);
      path('M36 13Q44 21 38 31 M39 19Q35 28 40 26',null,trim);
    } else if (['jacket','inner','shirt'].includes(equip)||/куртк|пальто|одежд/i.test(name)) {
      path('M18 7L13 10L8 13L3 34L10 36L14 23L13 42H35L34 23L38 36L45 34L40 13L30 7Z','#325f7b');
      path('M17 8L24 15L31 8L29 5H19Z',ink);
      path('M24 15V41 M16 31L21 29 M28 29L32 31 M14 19H34',null,'#87cfee');
    } else if (/фонарь/i.test(name)) {
      path('M12 5H36V13L31 20V43H17V20L12 13Z','#2e607f');
      path('M12 10H36 M16 18H32 M17 23H31 M17 39H31 M21 26V36 M26 26V36');
      box(13,5,22,4,1,brass,brass);
    } else if (/сухой|паёк|консерв|сухар|крупы|галет|чая|соль|шоколад/i.test(name)) {
      path('M10 6H38L36 18L38 42H10L12 19Z','#5d5552','#e6c593');
      path('M11 11H37 M11 37H37 M15 17H33V30H15Z',ink,'#d7c096');
      path('M19 21H29 M19 25H25',null,brass);
    } else if (/коробок/i.test(name)) {
      path('M7 9H35V40H7Z M35 9L41 6V36L35 40Z','#756755',brass);
      path('M12 15H30V34H12Z',ink,brass);
      path('M18 29L23 18L24 24L27 22L25 30Z',brass,brass);
    } else if (/спичк|карандаш/i.test(name)) {
      path('M9 39L35 8L39 11L13 42Z','#e7d2a4',brass);
      box(32,6,8,9,3,'#a96452','#cb9177');
    } else if (equip==='pants') {
      path('M10 6H38L40 42H28L24 22L20 42H8Z','#395673');
      path('M10 12H38 M20 6V12 M28 6V12 M10 22H19V30H10 M38 22H29V30H38',null,brass);
    } else if (equip==='vest') {
      path('M9 5H18L24 15L30 5H39V16L43 24V42H5V24L9 16Z','#325878');
      path('M24 15V41 M11 7V22 M37 7V22 M9 26H20V36H9Z M28 26H39V36H28Z',null,brass);
    } else if (equip==='belt'||/ремень|изолента|катушка/i.test(name)) {
      box(5,11,38,26,12,'#345e76');box(5,19,38,24,12,'#264456');box(11,24,26,14,7,ink);
      path('M22 19V11 M29 19V11 M12 35H6V42',null,brass);
    } else if (equip==='face') {
      path('M10 12Q24 5 38 12L33 32L24 40L15 32Z','#395673');
      box(4,20,12,14,4,ink);box(32,20,12,14,4,ink);box(20,25,8,7,3,brass);
      path('M10 18H38 M20 15L23 10',null,trim);
    } else if (equip==='ear') {
      path('M8 28V18Q9 4 24 4Q39 4 40 18V28 M40 29Q39 42 23 42',null,trim);
      box(4,18,12,18,4,ink);box(32,18,12,18,4,ink);box(16,39,11,4,2,brass);
    } else if (/рация|^кус$|тестер/i.test(name)) {
      box(9,12,30,31,4,'#335c78');box(29,3,4,9,1,ink);box(13,16,22,10,1,ink);
      path('M16 22H20L22 18L25 24L27 20H32 M14 32H25 M14 37H25',null,trim);
      box(29,32,5,5,2,brass,brass);
    } else if (/чашка данных|аккумулятор|предохранител/i.test(name)) {
      path('M16 9L20 5H28L32 9V35H16Z','#3176a5');
      box(19,35,10,8,1,ink,brass);
      path('M18 14V23 M30 14V23 M16 32H32',null,'#b4e690');
      path('M21 39V42 M24 39V42 M27 39V42',null,brass);
    } else if (/отвёрток|пассатижи|мультитул|разводной|паяльник|молоток/i.test(name)) {
      path('M10 43L5 38L23 20Q20 5 35 5L29 13L35 19L43 13Q43 27 28 25Z','#565f65');
      path('M12 36L24 24 M31 22L25 16',null,brass);
    } else if (/тушёнка|кружка|котелок|горелка/i.test(name)) {
      box(8,9,32,31,6,'#52657c');
      path('M8 14H40 M8 35H40 M18 10V14 M11 20H37V29H11Z',ink,brass);
    } else if (/компас/i.test(name)) {
      box(5,5,38,38,19,ink);box(9,9,30,30,15,'#2d5366',brass);
      path('M24 10V14 M24 34V38 M10 24H14 M34 24H38',null,trim);
      path('M17 33L22 21L31 15L26 27Z','#cb876e',brass);
    } else if (/кассета/i.test(name)) {
      box(3,10,42,29,3,'#305577');box(8,14,32,17,2,ink);box(11,18,9,9,5,'#5d6771');box(28,18,9,9,5,'#5d6771');
      path('M10 39L13 34H35L38 39 M21 22H27',null,brass);
    } else if (/карта острова|письмо|путевой|фото семьи/i.test(name)) {
      path('M4 13L18 8L31 13L44 8V35L31 40L18 35L4 40Z','#776951',brass);
      path('M18 8V35 M31 13V40 M8 21L22 15L27 29L39 26',null,'#ffe0ab');
    } else if (/палатк/i.test(name)) {
      path('M3 38L16 10H33L45 38H3Z','#325878');
      path('M16 10L28 38 M9 38L16 21L22 38Z',ink,brass);
    } else if (/ключ/i.test(name)) {
      path('M7 37L24 20A10 10 0 1 1 29 25L24 30H19V35H14V40H7Z','#70684f',brass);
      box(29,12,6,6,3,ink,brass);
    } else if (/очки/i.test(name)) {
      path('M3 16Q12 11 22 17H26Q36 11 45 16L42 30Q31 37 26 26H22Q17 36 6 30Z','#266886');
      path('M8 19L13 26 M13 18L16 22 M30 19L35 26 M35 18L38 22',null,trim);
    } else if (/журнал|книг|блокнот/i.test(name)) {
      box(9,5,30,38,2,'#766d54',brass);
      path('M15 5V43 M20 14H33 M20 19H29 M20 33H32',null,'#e1cc9a');
    } else {
      path('M5 13L24 5L43 13V34L24 43L5 34Z','#28516c');
      path('M5 13L24 21L43 13 M24 21V43 M15 9L34 17V25',null,trim);
    }
    return canvas;
  }

  // Coordinates use the courier's right and left, facing the viewer.
  const pins={
    pack:[81,86],bag:[125,88],vest:[84,134],belt:[113,167],pouchR:[74,173],pouchL:[126,173],
    handR:[36,221],handL:[164,221],hat:[95,25],face:[105,54],scarf:[84,76],jacket:[131,89],
    inner:[90,132],shirt:[112,143],gloveR:[37,206],gloveL:[163,206],pants:[82,238],under:[114,188],
    sockR:[82,340],sockL:[118,340],shoeR:[77,370],shoeL:[123,370],eye:[91,44],ear:[117,41],
    collar:[92,65],pendant:[108,102],badge:[79,107],charm:[122,158],watchR:[41,188],watchL:[159,188],
    braceletR:[38,197],braceletL:[162,197],ringR:[32,223],ringL:[168,223]
  };
  function mannequin(race){
    // A single silhouette. The slot overlay still uses the original 200 × 400 anchors.
    const art=el('div','ld-figure');
    const head=race==='Искусственный'?
      '<rect x="81" y="21" width="38" height="43" rx="8"/>':
      '<ellipse cx="100" cy="42" rx="18" ry="23"/>';
    const ears=race==='Айсум'?'<path d="M83 43L74 21 91 30M117 43L126 21 109 30"/>':'';
    art.innerHTML='<svg viewBox="0 0 200 400" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
      '<g fill="#255574" stroke="#77bad9" stroke-width="1.7" stroke-linejoin="round">'+ears+head+
      '<path d="M89 70H111L139 79Q146 82 148 97L158 149 175 214Q178 228 165 228L157 222 137 160 128 117 124 157 133 198 127 262 132 354 138 370Q140 378 133 378H113L108 368 104 278 100 219 96 278 92 368 87 378H67Q60 378 62 370L68 354 73 262 67 198 76 157 72 117 63 160 43 222 35 228Q22 228 25 214L42 149 52 97Q54 82 61 79Z"/></g></svg>';
    return art;
  }
  // Vector silhouettes are drawn in 20-unit cells, then reflected and turned
  // with the very same pose used for placement. No transparent hit rectangles.
  const outlines={
    iceaxe:['Ледоруб',
      'M7 10H13V36L15 79L13 107L10 117L7 108L9 79L7 36Z M3 7L9 4L25 6L34 11L38 17L26 12L16 11L14 17H6L4 13L2 15Z',
      'M8 75H15L14 106L7 107Z M7 17H13V25H7Z M9 7H12V10H9Z',
      'M10 28L12 71 M9 84H14 M9 90H14 M9 96H13 M8 102H13 M18 10L20 13L21 11L23 14L24 12'],
    hammer:['Молоток',
      'M27 8H33L35 53L32 57H28L25 53Z M4 3H12L16 6H42L56 13L58 17L41 13H16L12 17H4Z',
      'M26 27H34L35 53L32 56H28L25 53Z M24 5H36V15H24Z',
      'M10 6V14 M28 10H32 M27 31H34 M26 49H34 M26 52H34'],
    wrench:['Ключ',
      'M6 17L12 5H25L32 1L36 5L21 11L20 14L34 10L37 15L23 19H15L14 53L11 58H6L4 52Z',
      'M5 29H14L13 53L10 56H6L4 52Z M13 10H19V18H13Z',
      'M16 12V16 M10 22V26 M8 35V48 M8 52H10'],
    shovel:['Лопата',
      'M24 2H36L38 4V10L33 17V42L56 47L53 56L30 59L7 56L4 47L27 42V17L22 10V4Z',
      'M26 6H34V9L30 14L26 9Z M26 39H34L35 51H25Z',
      'M14 48L16 53 M46 48L44 53 M7 54L30 57L53 54 M30 19V37'],
    boot:['Ботинок',
      'M3 3H17V20L22 24L33 27L37 30V36H20L16 34L14 37H3L2 27L5 19Z',
      'M3 3H17V8H4Z M13 20L19 17L25 25L19 27Z M3 30L15 29L25 32H37V36H22L15 34L14 37H3Z',
      'M11 12H17 M11 16H17 M16 22L20 19 M20 24L23 22 M8 33V36 M26 34V36 M32 34V36'],
    pants:['Брюки',
      'M9 3H51L56 36H42L39 18L32 15H27L21 18L18 36H4Z',
      'M8 4H52V9H8Z M6 20H17V28H5Z M43 20H54L55 28H43Z',
      'M16 3V10L9 15 M44 3V10L51 15 M27 5H33V9H27Z M6 32H18 M42 32H54'],
    axe:['Топор',
      'M6 7H14L15 42L12 69L15 75L6 78L4 72L8 42Z M3 5L21 6L34 2Q43 18 35 37L24 29L20 18L3 15Z',
      'M5 46H14L12 69L15 75L6 78L4 72Z M29 5Q36 17 30 33L35 37Q43 18 34 2Z',
      'M7 10H14 M11 22V38 M7 51H13 M6 55H13 M5 60H13'],
    bar:['Монтировка',
      'M6 55V16Q7 4 17 4H24L37 15L26 12L18 10Q12 10 12 16V56L17 76L7 78Z',
      'M6 19H12V54H6Z',
      'M8 26V43 M12 76L11 69 M27 9L34 14']
  };
  function shapeField(value,w,h){
    const select=el('select','ld-choice');
    select.append(new Option('Прямоугольник',''));
    for(const [key,rows] of Object.entries(model.shapes)){
      const area=model.cells({shape:key,w:rows[0].length,h:rows.length}).length;
      select.append(new Option(outlines[key][0]+' · '+rows[0].length+'×'+rows.length+' · '+area+' яч.',key));
    }
    select.value=value||'';
    const sync=()=>{
      const rows=model.shapes[select.value];
      w.disabled=h.disabled=!!rows;
      if(rows){w.value=rows[0].length;h.value=rows.length;}
    };
    select.addEventListener('change',sync);sync();
    return {select,sync};
  }
  function outline(i){
    // Cancel interior edges, then walk the perimeter of the connected mask.
    const edges=new Map();
    // Index each vertex by row, retaining all outgoing edges until interiors
    // are removed. A cell can temporarily contribute two borders at a corner.
    const lines=new Map(),[w,h]=size(i);
    for(const [x,y] of model.cells(i)){
      const a=y*(w+1)+x,ring=[a,a+1,a+w+2,a+w+1,a];
      for(let j=0;j<4;j++){
        const u=ring[j],v=ring[j+1];
        if(!lines.delete(v+':'+u))lines.set(u+':'+v,[u,v]);
      }
    }
    for(const [a,b] of lines.values())edges.set(a,b);
    const points=[];
    let next=edges.keys().next().value;
    while(edges.has(next)){
      points.push([next%(w+1),Math.floor(next/(w+1))]);
      const prev=next;next=edges.get(next);edges.delete(prev);
    }
    return points;
  }
  function drawShape(tile,i){
    const [w,h]=size(i),points=outline(i);
    tile.classList.add('ld-cut');
    const end=model.cells(i).reduce((a,b)=>a[1]>b[1]||a[1]===b[1]&&a[0]>b[0]?a:b);
    tile.style.setProperty('--ld-count-right',(w-end[0]-1)*100/w+'%');
    tile.style.clipPath='polygon('+points.map(([x,y])=>100*x/w+'% '+100*y/h+'%').join(',')+')';
    const canvas=el('canvas','ld-mask');
    canvas.width=w*96;canvas.height=h*96;
    canvas.setAttribute('aria-hidden','true');
    tile.append(canvas);
    const g=canvas.getContext('2d');
    if(!g)return;
    g.scale(4.8,4.8);
    g.strokeStyle='#82d5ffb3';g.lineWidth=1.1;
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x*20,y*20);
    g.closePath();g.stroke();
    if(i.rot){g.translate(w*20,0);g.rotate(Math.PI/2);}
    if(i.flip&1){g.translate(i.w*20,0);g.scale(-1,1);}
    if(i.flip&2){g.translate(0,i.h*20);g.scale(1,-1);}
    const [,body,grip,detail]=outlines[i.shape];
    g.lineJoin='round';g.lineCap='round';
    const metal=g.createLinearGradient(0,0,i.w*20,10);
    metal.addColorStop(0,'#427295');metal.addColorStop(.4,'#a1cce1');metal.addColorStop(1,'#335777');
    const trace=(d,fill,color)=>{
      const path=new Path2D(d);
      if(fill){g.fillStyle=fill;g.fill(path);}
      g.strokeStyle=color;g.stroke(path);
    };
    trace(body,metal,'#dcf8ff');
    g.lineWidth=.85;
    trace(grip,'#213d55','#c1efff');
    trace(detail,null,'#ffcb86');
    if(i.image){
      const thumb=pictogram(i.name,i.equip,i.image);
      const [x,y]=model.cells(i)[0];
      thumb.classList.add('ld-inset');
      Object.assign(thumb.style,{left:100*x/w+'%',top:100*y/h+'%',width:100/w+'%',height:100/h+'%'});
      tile.append(thumb);
    }
  }
  function itemIcon(i){
    if(!i.shape||i.image)return pictogram(i.name,i.equip,i.image);
    const holder=el('span','ld-symbol ld-mini');
    const art=el('span'),[w,h]=size(i);
    art.style.width=100*w/Math.max(w,h)+'%';
    art.style.height=100*h/Math.max(w,h)+'%';
    drawShape(art,i);
    holder.append(art);
    return holder;
  }
  // Shared between the GM's item editor and the offer editor. Defaults survive
  // a change of position, type or image. Selecting a preset starts a fresh lot.
  function supplyEditor(initial){
    const node=el('div','ld-supply-editor mk-col4');
    const active=el('input'),lock=el('input'),max=number(1,1,9999),left=number(1,0,1);
    const toggle=el('label','ld-check'),fixed=el('label','ld-check');
    active.type=lock.type='checkbox';
    toggle.append(active,'Ограниченный запас');
    fixed.append(lock,'Меняет только ГМ');
    const controls=el('div','ld-supply-fields');
    controls.append(option('Осталось',left),option('Всего',max),fixed);
    node.append(toggle,controls);
    function refresh(){
      controls.hidden=!active.checked;
      left.disabled=max.disabled=lock.disabled=controls.hidden;
      left.max=max.value;
    }
    function reset(item){
      const uses=model.usesOf(item);
      active.disabled=!!model.defaultUses(item);
      active.checked=!!uses;
      max.value=uses?.max??1;left.value=uses?.left??1;
      lock.checked=!!uses?.locked;
      refresh();
    }
    active.onchange=refresh;
    max.oninput=refresh;
    reset(initial||{});
    return {node,reset,active,apply(item){
      if(!active.checked)return true;
      if(!max.reportValidity()||!left.reportValidity())return false;
      item.uses={max:max.valueAsNumber,left:left.valueAsNumber,locked:lock.checked};
      return true;
    }};
  }
  function mount(container,value,options={}){
    const editable=!!options.editable,canMove=editable||!!options.canMove,application=!!options.application;
    const state=el('div','ppk-load ld24'+(editable?' ld-admin':''));
    const layout=el('div','ld-layout'),left=el('div','ld-rig'),center=el('div','ld-hold'),rail=el('div','ld-shop');
    const shop=el('div','ld-stock'),marketHost=el('div','ld-market'),table=el('div','ld-stage'),tabs=el('div','ld-side-tabs');
    const gm=editable&&!application;
    const pref=(name,value)=>{
      const key='ppk.load.'+(gm?'gm.':'player.')+name;
      try{
        if(value!==undefined)localStorage.setItem(key,value);
        return localStorage.getItem(key);
      }catch{return null;}
    };
    let silentDelete=pref('silentDelete')==='yes',gridMode=pref('catalog')==='grid';
    state.classList.toggle('ld-application',application);
    const notice=el('div','ld-alert');
    notice.setAttribute('role','status');
    rail.append(tabs,marketHost,shop,table);
    layout.append(left,center,rail);
    state.append(layout,notice);
    container.replaceChildren(state);
    let inv=model.upgrade(structuredClone(value||model.empty()));
    let observer,stats,layer=0,selected='',target='',pending,drag,market,timeout;
    let openId='',panel=application?'stock':'market';
    const inside=()=>openId?model.boxStats(inv,openId):null;
    const staged=()=>({...model.staging,packed:stats.staged});
    const shelf=slot=>slot==='main'?stats:slot==='staging'?staged():inside();
    const current=()=>inv.items.find(i=>i.id===selected);
    const pose=i=>pending&&pending.id===i.id?pending:i;
    const anchor=i=>model.cells(i).reduce((a,b)=>a[1]<b[1]||a[1]===b[1]&&a[0]<b[0]?a:b);
    function report(text,error=true){
      clearTimeout(timeout);
      if(application&&editable&&error)window.EvoCue?.('error');
      notice.textContent=text;
      notice.classList.toggle('ld-error',error);
      timeout=setTimeout(()=>notice.textContent='',error?4600:2100);
    }
    const allowance=inv.limit;
    // Keep an overweight draft editable if the player changes their build.
    const snapshot=()=>structuredClone(application?{...inv,limit:allowance}:inv);
    function adjust(value){
      if(application&&Array.isArray(value.items))value.limit=Math.max(allowance,Math.ceil(model.measure(value).total));
    }
    if(application&&model.validate(inv,true)==='Превышен предел веса.')adjust(inv);
    const error=model.validate(inv,true);
    if(error){
      notice.textContent=error;
      return {getValue:snapshot,destroy:()=>state.remove()};
    }
    const initialUses=new Map(inv.items.map(i=>[i.id,model.usesOf(i)?.left]));
    stats=model.measure(inv);
    if(stats.staged.length)panel='staging';
    const draftKey=application&&editable&&options.draftKey?'ppk.item.'+options.draftKey:'';
    const editing=()=>!!layout.querySelector('.ld-edit');
    function clearDraft(){
      if(draftKey)try{localStorage.removeItem(draftKey);}catch{}
    }
    let catalogQuery='',catalogGroup='',scroll=0;
    let catalogInto=false;
    const newItem=t=>({...t,id:crypto.randomUUID(),qty:1,note:'',rot:false});
    function addTemplate(t){
      const item=newItem(t);
      const slot=t.equip&&t.equip!=='hand'&&equipSlot(item);
      const dest=inside();
      let put=dest&&catalogInto
        ?model.place(inv,item,dest.slot)
        :slot&&!stats.equipped[slot]?model.place(inv,item,slot):model.placeAuto(inv,item);
      if(!put.inventory&&!catalogInto){
        const temp=model.place(inv,item,'staging');
        if(temp.inventory)put=temp;
      }
      const issued=put.inventory?.items.find(i=>i.id===item.id);
      if(slot&&issued?.slot===slot)layer=layers.findIndex(([,keys])=>keys.includes(slot));
      if(model.containerOf(issued))openId=item.id;
      const staged=issued?.slot==='staging';
      change(put,'',t.name+' · '+(staged?'не поместилось, перенесено на стол':issued&&model.containerId(issued.slot)?dest.parent.name:'добавлено'));
    }
    function catalog(){
      if(shop.querySelector('.ld-catalog')){
        const box=inside(),target=shop.querySelector('.ld-into');
        if(target){
          target.hidden=!box;
          if(!box)catalogInto=target.querySelector('input').checked=false;
          target.querySelector('span').textContent=box?'Класть внутрь · '+box.parent.name:'';
        }
        return;
      }
      const grants=inv.wallet.filter(c=>c.amount).map(c=>c.name+' ×'+c.amount).join(' · ');
      const header=el('div','ld-caption');
      header.append(el('strong','',gm?'Выдать':editable?'Снарядиться':'Опись'));
      if(editable&&!inv.locked)header.append(action('+ Свой предмет',()=>itemEditor(null),'ld-apply'));
      shop.replaceChildren(header);
      if(application&&grants)shop.append(el('div','ld-grants',grants));
      if(inv.locked)return;
      const list=el('div','ld-catalog'),search=el('input','ld-choice');
      const picker=el('div','ld-catalog-tools'),switcher=action('',()=>{
        gridMode=!gridMode;
        pref('catalog',gridMode?'grid':'list');
        scroll=0;cache.clear();filter();
      },'ld-view');
      const hover=el('div','ld-overview');
      const help=matchMedia('(pointer:coarse)').matches?'Коснитесь вещи, чтобы добавить.':'Выберите вещь или перетащите её в ячейку.';
      const overview=entry=>{hover.textContent=entry||(editable?help:'Выберите вещь для осмотра.');};
      search.type='search';search.placeholder='Название или назначение';search.setAttribute('aria-label','Поиск по названию или назначению');
      search.value=catalogQuery;
      const templates=editable?[...model.templates].sort((a,b)=>Number(!!bags[b.equip])-Number(!!bags[a.equip])):inv.items;
      const group=el('select','ld-choice'),into=el('label','ld-into'),toggle=el('input');
      group.setAttribute('aria-label','Группа предметов');
      for(const [code,label] of [['','Все группы'],['boxes','Контейнеры'],['trade','Из торговли'],...Object.entries(model.groups)]){
        group.add(new Option(label,code));
      }
      group.value=catalogGroup;
      toggle.type='checkbox';toggle.checked=catalogInto;
      toggle.onchange=()=>catalogInto=toggle.checked;
      into.append(toggle,el('span'));into.hidden=true;
      const norm=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е');
      const index=new Map(templates.map(t=>{
        const {id,desc,aliases,type:category}=model.profile(t),box=model.kitOf(t);
        const type=t.name==='Мясная порция'?'ПР':t.name==='Пачка патронов 7.62'?'БП':category;
        const text=norm([t.name,desc,aliases,model.groups[type],t.note,...(box?.stock||[]).map(i=>i.name)].filter(Boolean).join(' '));
        return [t,{id,type,text,box,desc}];
      }));
      const cache=new Map(),issued=inv.items.some(i=>i.equip==='evo5');
      function filter(){
        catalogQuery=search.value;
        const words=norm(catalogQuery).trim().split(/\s+/);
        catalogGroup=group.value;
        const matches=templates.filter(t=>{
          const {id,type,text,box}=index.get(t);
          const show=!catalogGroup||catalogGroup===type||catalogGroup==='boxes'&&box||
            catalogGroup==='trade'&&id||catalogGroup==='ОД'&&t.equip==='glove';
          return show&&words.every(w=>text.includes(w));
        });
        if(words[0]){
          const direct=t=>words.every(w=>norm(t.name).includes(w));
          matches.sort((a,b)=>Number(direct(b))-Number(direct(a)));
        }
        list.classList.toggle('ld-packed',gridMode);
        switcher.textContent=gridMode?'☰ Список':'▦ Сетка';
        switcher.title=gridMode?'Показать списком':'Показать форму на сетке';
        switcher.setAttribute('aria-label',switcher.title);
        hover.hidden=!gridMode;
        overview('');
        const shelf=gridMode?el('div','ld-samples'):list;
        list.replaceChildren();
        if(gridMode)list.append(shelf);
        if(gridMode)shelf.style.setProperty('--min-cols',Math.max(6,...matches.map(t=>t.w)));
        for(const t of matches){
          if(cache.has(t)){shelf.append(cache.get(t));continue;}
          const entry=button('',()=>editable?addTemplate(t):choose(t),'ld-entry');
          const bag=bags[t.equip];
          const {box,desc}=index.get(t);
          const uses=model.usesOf(t);
          const extra=uses?' · запас '+uses.left+'/'+uses.max:box?' · внутри '+box.cols+'×'+box.rows:bag?' · +'+bag[1]+' яч.':t.pockets?' · карманы ×'+t.pockets:'';
          const note=issued&&model.supportsEvo(t)?' · для EVO-5':!editable&&model.isCustom(t)?' · свой':'';
          const details=weightText(t.grams*(t.qty||1))+' · '+t.w+'×'+t.h+(t.shape?' · '+model.cells(t).length+' яч.':'')+extra;
          if(gridMode){
            const hint=title(t)+note+' · '+details;
            entry.setAttribute('aria-label',(editable?'Добавить · ':'')+hint);
            entry.className='ld-tile ld-sample';
            entry.style.gridArea='span '+t.h+' / span '+t.w;
            if(t.shape)drawShape(entry,t);
            else{
              entry.append(itemIcon(t));
              if(t.w>=2&&t.h>=2)entry.append(el('span','ld-item-name',shortNames.get(t.name)||t.name));
            }
            if(box)entry.append(el('span','ld-case-mark','▸'));
            for(const event of ['pointerenter','focus'])entry.addEventListener(event,()=>overview(hint));
          }else{
            const line=el('span');
            line.append(el('strong','',title(t)+note),el('small','',details));
            entry.append(itemIcon(t),line,el('span','',editable?'+':'›'));
          }
          if(editable)draggable(entry,t,true);
          entry.title=[(editable?'Добавить · ':'')+t.name,volumeText(t.ml*(t.qty||1)),desc,
            box?.stock.length?'В комплекте — '+box.stock.map(title).join(', '):''].filter(Boolean).join(' · ');
          cache.set(t,entry);shelf.append(entry);
        }
        if(!matches.length)list.append(el('div','ld-meta',templates.length?'Совпадений нет.':'Инвентарь пуст.'));
        list.scrollTop=scroll;
      }
      search.oninput=()=>{scroll=0;filter();};
      list.onscroll=()=>{scroll=list.scrollTop;};
      group.onchange=()=>{scroll=0;filter();};
      picker.append(group,switcher);
      shop.append(search,picker);
      if(editable)shop.append(into);
      shop.append(list,hover);filter();
    }
    function switchPanel(next){
      panel=next;
      marketHost.hidden=panel!=='market';
      shop.hidden=panel!=='stock';
      table.hidden=panel!=='staging';
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.panel===panel));
      if(!shop.hidden)catalog();
    }
    function drawRail(){
      if(inv.locked)panel=application?'stock':'market';
      tabs.hidden=inv.locked||!canMove;
      tabs.replaceChildren();
      function tab(key,text,tip){
        const control=action(text,()=>switchPanel(key));
        control.dataset.panel=key;
        control.title=tip;
        tabs.append(control);
        return control;
      }
      if(!application)tab('market','Поле ГМ','Баланс и предложения мастера');
      if(editable)tab('stock','Предметы','Список и сетка предметов для выдачи');
      const count=stats.staged.length;
      const stage=tab('staging','Стол'+(count?' · '+count:''),count?'Перед сохранением освободите временный стол.':'Временная сетка. Сюда можно перетащить вещь.');
      stage.classList.toggle('ld-warning',!!count);
      if(canMove&&!inv.locked){
        const head=el('div','ld-caption');
        head.append(el('strong','','Временный стол'),el('span','ld-meta',model.staging.cols+'×'+model.staging.rows));
        const text=count?(application?'Перед отправкой анкеты':'Перед сохранением и получением лотов')+' освободите стол.':
          'Перетащите сюда вещь или выберите «На стол». Здесь можно разобрать поклажу.';
        const note=el('div',count?'ld-warning':'ld-meta',text);
        const actions=el('div','ld-actions');
        const i=current();
        if(i&&i.slot!=='staging'&&i.equip!=='evo5')actions.append(action('Сюда · '+i.name,()=>move(i,'staging')));
        if(count)actions.append(action('Всё со стола в поклажу',()=>{
          let next=inv;
          for(const row of [...stats.staged].sort((a,b)=>b.w*b.h-a.w*a.h)){
            const result=model.place(next,row);
            if(!result.inventory)return report('Нет места для «'+row.name+'». Все вещи остались на столе.');
            next=result.inventory;
          }
          change({inventory:next},'','Стол свободен.');
        },'ld-apply'));
        table.replaceChildren(head,note,grid(staged()),actions);
      }
      switchPanel(panel);
    }
    function drawShop(){
      if(application)return;
      market?.destroy?.();
      market=window.PPKMarket?.mount(marketHost,inv,{editable,canMove,pictogram,onTake:options.onTake,
        onChange:next=>change({inventory:next},selected,'',true)});
    }
    function change(out,id='',message='',marketEdit=false){
      if(!marketEdit&&marketHost.querySelector('.load-fields'))return report('Сначала завершите изменения на поле мастера.');
      if(!out.inventory)return report(out.error);
      adjust(out.inventory);
      const issue=model.validate(out.inventory,true);
      if(issue)return report(issue);
      if(out.inventory.items.some(i=>i.slot==='staging'&&!stats.staged.some(o=>o.id===i.id)))panel='staging';
      inv=out.inventory;
      stats=model.measure(inv);
      selected=id;
      target='';
      pending=null;
      draw();
      drawShop();
      if(message)report(message,false);
      if(application&&editable)window.EvoCue?.('select');
      options.onChange?.(snapshot());
    }
    function move(i,slot,pos=null,fromCatalog=false){
      if(!canMove)return;
      const out=model.place(inv,pose(i),slot,pos);
      if(fromCatalog&&out.inventory&&model.kitOf(i))openId=i.id;
      if(out.inventory&&slotList[slot]){
        openId='';layer=layers.findIndex(([,keys])=>keys.includes(slot));
      }
      change(out,'',fromCatalog?i.name+' · добавлено':'');
    }
    function revealInfo(){
      if(state.clientWidth<=660){
        const read=center.querySelector('.ld-readout');
        if(read)read.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }
    }
    function choose(i){
      target='';
      selected=selected===i.id?'':i.id;
      pending=null;
      if(model.containerId(i.slot))openId=model.containerId(i.slot);
      draw();if(selected)revealInfo();
    }
    function rotateItem(i,reflect=false){
      if(!canMove||(!model.isGrid(i.slot)&&i.slot!=='base')||(!i.shape&&i.w===i.h)||reflect&&!i.shape)return;
      const item=reflect?model.mirror(pose(i)):model.turn(pose(i));
      const next=model.isGrid(i.slot)&&model.place(inv,item,i.slot,{x:i.x,y:i.y});
      if(next?.inventory)return change(next,i.id);
      selected=i.id;pending=item;
      draw();report('Выберите ячейку под верхний край предмета.',false);
    }
    function equipSlot(i){
      const type=i.equip?.split('.')[0]||'hand';
      const valid=Object.keys(slotList).filter(k=>slotList[k][1]===type&&model.canWear(i,k));
      return valid.find(k=>!stats.equipped[k])||valid[0];
    }
    function title(i){return i.name+(i.qty>1?' ×'+i.qty:'');}
    const shortNames=new Map([
      ['Маршрутный рюкзак','Маршрутный'],['Городской рюкзак','Городской'],['Полярный рюкзак','Полярный'],
      ['Курьерская сумка','Курьерская'],['Дорожная сумка','Дорожная'],['Поясной подсумок','Поясной'],
      ['Универсальный подсумок','Универс.'],['Полевой подсумок','Полевой'],['Спальный коврик','Коврик'],
      ['Шерстяной носок','Шерстяной'],['Полосатый носок','Полосатый'],['Тёплая куртка','Тёплая'],
      ['Моток троса','Трос'],['Сухой паёк','Паёк'],['Флисовая шапка','Флисовая'],['Защитные очки','Защитные']
    ]);
    function slotTitle(key,x){
      if(key==='pocket')return stats.pocketOwners[x].name+' · карман '+stats.pocketOwners[x].number;
      if(key!=='outer')return labels[key];
      return 'Стропа '+(x%2===0?'П':'Л')+(stats.hooks>2?' '+(Math.floor(x/2)+1):'');
    }
    function setDrop(node,slot,x=0,y=0){
      node.dataset.dest=slot;
      node.dataset.x=x;
      node.dataset.y=y;
    }
    function pointerTarget(event,i,offset){
      const at=document.elementFromPoint(event.clientX,event.clientY);
      if(!at||!state.contains(at))return;
      if(at.closest('[data-panel="staging"]'))return {slot:'staging',auto:true};
      const placed=at.closest('[data-item]');
      if(placed&&i.id!==placed.dataset.item&&inv.items.some(row=>row.id===i.id)){
        const other=inv.items.find(row=>row.id===placed.dataset.item);
        if(other&&model.canMerge(i,other))return {slot:other.slot,merge:other.id};
      }
      const grid=at.closest('.ld-grid');
      if(grid){
        const r=grid.getBoundingClientRect();
        const slot=grid.dataset.board,s=shelf(slot);
        if(!s)return;
        const x=Math.floor((event.clientX-r.left)/r.width*s.cols)-(offset?.x||0);
        const y=Math.floor((event.clientY-r.top)/r.height*s.rows)-(offset?.y||0);
        return {slot,x,y};
      }
      const node=at.closest('[data-dest]');
      if(node)return {slot:node.dataset.dest,x:+node.dataset.x,y:0};
    }
    function clearMarks(){
      layout.querySelectorAll('.ld-over,.ld-blocked').forEach(n=>n.classList.remove('ld-over','ld-blocked'));
    }
    function preview(i,p){
      clearMarks();
      if(!p||!canMove)return;
      if(p.auto||p.merge){
        const node=layout.querySelector(p.auto?'[data-panel="staging"]':'[data-item="'+p.merge+'"]');
        const ok=p.auto?model.place(inv,i,p.slot):model.merge(inv,i.id,p.merge);
        node?.classList.add(ok.inventory?'ld-over':'ld-blocked');
        return;
      }
      const [w,h]=size(i);
      const s=model.isGrid(p.slot)&&shelf(p.slot);
      const blocked=s&&(p.x<0||p.y<0||p.x+w>s.cols||p.y+h>s.rows)||
        !model.place(inv,i,p.slot,{x:p.x,y:p.y}).inventory;
      const cls=blocked?'ld-blocked':'ld-over';
      if(!s){
        layout.querySelector('[data-dest="'+p.slot+'"][data-x="'+p.x+'"]')?.classList.add(cls);return;
      }
      for(const [a,b] of model.cells(i)){
        const x=p.x+a,y=p.y+b;
        layout.querySelector('.ld-cell[data-dest="'+p.slot+'"][data-x="'+x+'"][data-y="'+y+'"]')?.classList.add(cls);
      }
    }
    function wire(node,i){
      node.dataset.item=i.id;
      node.classList.toggle('ld-selected',i.id===selected);
      node.setAttribute('aria-pressed',String(i.id===selected));
      node.addEventListener('pointerenter',e=>{if(!drag)clearMarks();if(!selected&&!target&&!drag&&e.pointerType!=='touch')readout(i,true);});
      node.addEventListener('pointerleave',()=>{if(!selected&&!target&&!drag)readout();});
      if(!canMove)return;
      node.addEventListener('contextmenu',e=>{e.preventDefault();rotateItem(i,e.shiftKey);});
      draggable(node,i);
    }
    function draggable(node,t,fromCatalog=false){
      node.addEventListener('pointerdown',e=>{
        if(e.button!==0||!e.isPrimary||drag)return;
        // A swipe on the catalogue scrolls it on touch devices.
        if(fromCatalog&&e.pointerType==='touch')return;
        const i=fromCatalog?newItem(t):t;
        const r=node.getBoundingClientRect(),[w,h]=size(i);
        const [ax,ay]=anchor(pose(i));
        const offset=((model.isGrid(i.slot)&&pose(i)===i)||node.classList.contains('ld-sample'))?{x:Math.floor((e.clientX-r.left)/r.width*w),y:Math.floor((e.clientY-r.top)/r.height*h)}:{x:ax,y:ay};
        drag={fromCatalog,id:e.pointerId,x:e.clientX,y:e.clientY,node,offset,i:pose(i)};
        node.setPointerCapture(e.pointerId);
      });
    }
    function endDrag(){
      if(!drag)return;
      drag.node.classList.remove('ld-drag');
      clearTimeout(drag.timer);cancelAnimationFrame(drag.frame);drag.ghost?.remove();
      clearMarks();
      drag=null;
    }
    state.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!drag.ghost){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        const ghost=drag.ghost=el('div','ld-ghost');
        ghost.append(itemIcon(drag.i),el('span','',drag.i.name));
        state.append(ghost);drag.node.classList.add('ld-drag');
      }
      drag.pointer={clientX:e.clientX,clientY:e.clientY};
      dragPreview();
    });
    function dragPreview(){
      const e=drag.pointer,bounds=state.getBoundingClientRect();
      drag.ghost.style.transform='translate('+(e.clientX-bounds.left)+'px,'+(e.clientY-bounds.top+state.scrollTop)+'px)';
      const tab=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ld-layer,[data-panel="staging"]');
      if(drag.tab!==tab){
        clearTimeout(drag.timer);drag.tab=tab;
        if(tab&&state.contains(tab)&&tab.getAttribute('aria-pressed')!=='true'){
          if(tab.dataset.panel)drag.timer=setTimeout(()=>{if(drag)switchPanel('staging');},300);
          else if(!openId&&drag.node.closest('.ld-rig')!==left){
            const idx=Array.from(left.querySelectorAll('.ld-layer')).indexOf(tab);
            if(idx>=0)drag.timer=setTimeout(()=>{if(drag){layer=idx;body();}},300);
          }
        }
      }
      const p=pointerTarget(e,drag.i,drag.offset);
      if(p?.slot!==drag.at?.slot||p?.x!==drag.at?.x||p?.y!==drag.at?.y||p?.merge!==drag.at?.merge){
        drag.at=p;preview(drag.i,p);
      }
      // The table is below the pack on small displays. Keep dragging past the
      // visible edge to reach the next grid without releasing the item.
      cancelAnimationFrame(drag.frame);
      const step=e.clientY<bounds.top+36?-8:e.clientY>bounds.bottom-36?8:0;
      if(step&&state.scrollHeight>state.clientHeight){
        drag.frame=requestAnimationFrame(()=>{
          if(!drag?.ghost)return;
          const before=state.scrollTop;
          state.scrollTop+=step;
          if(before!==state.scrollTop)dragPreview();
        });
      }
    }
    let suppress=false;
    state.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {ghost,i,offset,fromCatalog}=drag;
      endDrag();
      if(!ghost)return;
      suppress=true;setTimeout(()=>suppress=false,0);
      const p=pointerTarget(e,i,offset);
      if(p?.merge)return combine(i,p.merge);
      if(p)move(i,p.slot,p.auto?null:{x:p.x,y:p.y},fromCatalog);
    });
    state.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();e.preventDefault();}},true);
    state.addEventListener('pointercancel',endDrag);
    state.addEventListener('lostpointercapture',endDrag);
    function slotButton(key,x,i){
      const name=slotTitle(key,x);
      const fits=held=>key==='outer'?model.canHook(held):model.canWear(held,key);
      const slot=button('',()=>{
        const held=current();
        if(held&&held.id!==i?.id&&canMove&&fits(held)&&!i)return move(held,key,{x,y:0});
        if(i)return choose(i);
        target=target===key+':'+x?'':key+':'+x;
        selected='';draw();if(target)revealInfo();
      },'ld-slot');
      setDrop(slot,key,x);
      const hinted=current()&&canMove&&!i&&fits(current());
      slot.classList.toggle('ld-fit',!!hinted);
      const count=bags[i?.equip]?.[1];
      slot.append(el('span','ld-slot-label',key==='hat'?'Голова':key==='handL'?'Рука Л':key==='handR'?'Рука П':name),el('span','ld-slot-val',i?(shortNames.get(i.name)||i.name):(hinted?'Положить':'—')));
      if(count)slot.append(el('span','ld-gain','+'+count));
      slot.title=name+(i?' · '+i.name:'');
      slot.setAttribute('aria-label',slot.title);
      if(i){
        slot.classList.add('ld-filled');
        wire(slot,i);
      }else slot.classList.toggle('ld-selected',target===key+':'+x);
      return slot;
    }
    function body(){
      const bar=el('div','ld-tabs'),wrap=el('div','ld-mannequin');
      layers.forEach(([label,keys],index)=>{
        const tab=button(label,()=>{layer=index;target='';draw();},'ld-layer');
        tab.setAttribute('aria-pressed',String(layer===index));
        if(current()&&keys.some(k=>slotList[k][1]===current().equip.split('.')[0]))tab.classList.add('ld-fit');
        bar.append(tab);
      });
      wrap.append(mannequin(options.race));
      const keys=layers[layer][1].slice();
      if(layer===0)keys.splice(2,0,...Array(stats.hooks).fill('outer'));
      const rows=keys.length/2,step=(layer===1?86:78)/(rows-1);
      const links=el('div','ld-links');
      const guides=[];
      keys.forEach((key,n)=>{
        const side=n%2,index=key==='outer'?n-2:0;
        const y=(layer===1?7:10)+step*Math.floor(n/2);
        const [tx,ty]=key==='outer'?[side?142:58,112+Math.floor(index/2)*18]:pins[key];
        const from=side?72:28;
        const item=key==='outer'?stats.outer[index]:stats.equipped[key];
        const slot=slotButton(key,index,item);
        slot.style.top=y+'%';
        slot.classList.add(side?'ld-port-l':'ld-port-r');
        wrap.append(slot);
        const active=!!(item&&item.id===selected);
        const color=active?'#e7fbff':item?'#79c5e1':'#41637a';
        if(item||target===key+':'+index)guides.push({from,side,y,tx,ty,active,color});
      });
      // Match the SVG's xMidYMid viewport, including letterboxing at narrow sizes.
      observer?.disconnect();
      observer=new ResizeObserver(([entry])=>{
        const {width:w,height:h}=entry.contentRect;
        if(!w||!h)return;
        const scale=Math.min(w*.57/200,h/400);
        let paths='';
        for(const {from,side,y,tx,ty,active,color} of guides){
          const x2=50+(tx-100)*scale*100/w,y2=50+(ty-200)*scale*100/h;
          paths+='<path d="M'+from+' '+y+'h'+(side?-3:3)+' L'+x2+' '+y2+'" fill="none" stroke="'+color+'" stroke-width="1" vector-effect="non-scaling-stroke"/><circle cx="'+x2+'" cy="'+y2+'" r="'+(active?1.15:.66)+'" fill="'+color+'"/>';
        }
        links.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">'+paths+'</svg>';
      });
      observer.observe(wrap);
      wrap.append(links);
      const base=el('div','ld-rig-foot');
      base.append(el('span','','ПР'),el('span','','Крепления  '+stats.outer.filter(Boolean).length+' / '+stats.hooks),el('span','','ЛВ'));
      left.replaceChildren(bar,wrap,base);
    }
    function meter(){
      const bar=el('div','ld-meter');
      const weight=el('div','ld-weight');
      const limit=application?allowance:inv.limit;
      weight.append(el('span','',kg(stats.total)),el('span','',' / '+kg(limit)));
      if(stats.total>limit)weight.append(el('strong','ld-excess',' Перегруз'));
      const fill=el('div','ld-scale');
      fill.style.setProperty('--pct',Math.min(stats.total/limit*100,100)+'%');
      if(stats.total>limit*.85)fill.classList.add('ld-heavy');
      const tally=el('div','ld-count');
      const used=new Set();
      for(const i of stats.packed){
        for(const [x,y] of model.cells(i))used.add((i.y+y)*stats.cols+i.x+x);
      }
      tally.append(el('span','','Свободно '),el('b','',String(stats.count-used.size)),el('span','',' / '+stats.count));
      bar.append(weight,tally,fill);
      return bar;
    }
    function equipmentHeader(){
      const issue=inv.items.find(i=>i.equip==='evo5');
      if(!issue)return meter();
      const head=el('div'),row=el('div','ld-issue'),line=el('div');
      const stored=issue.slot==='base',ready=model.evoReady(stats);
      const what=stored?'На базе':'В поклаже';
      line.append(el('strong','','EVO-5 · '+what),el('small','',stored&&!ready?
        'Наденьте Маршрутный или Полярный рюкзак.':weightText(issue.grams)+' · 4×3'+(stored?' · вес не учтён':'')));
      row.append(pictogram(issue.name,issue.equip),line);
      if(canMove){
        if(stored){
          const take=action('Взять',()=>move(issue,'main'),'ld-apply');
          take.disabled=!ready;
          take.title=ready?'Уложить EVO-5 в рюкзак':'Сначала наденьте подходящий рюкзак';
          row.append(take);
          if(ready){
            const manual=action(issue.id===selected?'Снять выбор':'Вручную',()=>choose(issue));
            manual.title='Выберите ячейку на сетке или перетащите устройство';
            wire(manual,issue);row.append(manual);
          }
        }else{
          row.append(action('На базу',()=>move(issue,'base')));
          setDrop(row,'base');
        }
      }
      head.append(meter(),row);return head;
    }
    function showCase(id=''){
      openId=id;
      selected=target='';pending=null;catalogInto=false;
      const toggle=shop.querySelector('.ld-into input');
      if(toggle)toggle.checked=false;
      draw();
      if(id&&state.clientWidth<=660)left.scrollIntoView({block:'start'});
    }
    function casePanel(s){
      const head=el('div','ld-case-head'),name=el('div'),footer=el('div','ld-case-foot');
      const close=action('Закрыть',()=>showCase());
      close.setAttribute('aria-label','Закрыть контейнер');
      name.append(el('strong','',s.parent.name),el('small','',s.cols+'×'+s.rows+' · '+weightText(s.parent.grams+s.total)+' с тарой'));
      head.append(itemIcon(s.parent),name,close);
      const metrics=el('div','ld-case-metrics');
      for(const [value,max,label,unit] of [[s.used,s.ml,'Объём',volumeText],[s.total,s.limit,'Вес',weightText]]){
        const row=el('div'),meter=el('div','ld-scale');
        meter.style.setProperty('--pct',value/max*100+'%');
        row.append(el('span','',label),el('strong','',unit(value)+' / '+unit(max)),meter);
        metrics.append(row);
      }
      footer.append(metrics);
      if(canMove)footer.append(el('small','','Переносите вещи между сетками. Содержимое учитывается в общем весе.'));
      const bar=el('div','ld-actions');
      if(canMove&&s.packed.length)bar.append(action('Всё в поклажу',()=>{
        let next=inv;
        for(const i of [...s.packed].sort((a,b)=>b.w*b.h-a.w*a.h)){
          const result=model.place(next,i);
          if(!result.inventory)return report('Нет места для «'+i.name+'». Всё осталось внутри.');
          next=result.inventory;
        }
        change({inventory:next},'','Контейнер пуст.');
      }));
      if(editable)bar.append(action('+ Внутрь',()=>itemEditor(null,s.slot),'ld-apply'));
      footer.append(bar);
      left.replaceChildren(head,grid(s),footer);
    }
    function grid(stats,slot=stats.slot||'main'){
      const panel=el('div','ld-matrix'),board=el('div','ld-grid');
      board.dataset.board=slot;
      board.style.setProperty('--cols',stats.cols);
      board.classList.toggle('ld-huge',stats.rows>9);
      board.style.setProperty('--rows',stats.rows);
      board.style.aspectRatio=stats.cols+'/'+stats.rows;
      board.setAttribute('aria-label',(stats.parent?.name||(slot==='staging'?'Временный стол':'Инвентарь'))+' · '+stats.count+' ячеек');
      const groups=new Map(),used=new Set();
      for(const i of stats.packed){
        for(const [x,y] of model.cells(i))used.add((i.y+y)*stats.cols+i.x+x);
        // Only one-cell items can form a stack. Two L-shaped bounds may
        // legitimately start at the same coordinate without sharing a cell.
        const k=i.w*i.h===1?i.y*stats.cols+i.x:i.id;
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(i);
      }
      const item=current(),[dx,dy]=item?anchor(pose(item)):[0,0];
      for(let n=0;n<stats.rows*stats.cols;n++){
        const x=n%stats.cols,y=Math.floor(n/stats.cols);
        const pos={x:x-dx,y:y-dy};
        const cell=button('',()=>{if(item&&canMove)move(item,slot,pos);},'ld-cell');
        cell.setAttribute('aria-label','Ячейка '+(x+1)+', ряд '+(y+1));
        cell.style.gridArea=(y+1)+'/'+(x+1);
        setDrop(cell,slot,x,y);
        cell.classList.toggle('ld-locked',n>=stats.count);
        cell.classList.toggle('ld-occupied',used.has(n));
        cell.disabled=!canMove||!item||n>=stats.count||used.has(n);
        if(!cell.disabled){
          const progress=()=>{if(!drag)preview(pose(item),{slot,...pos});};
          cell.addEventListener('pointerenter',progress);
          cell.addEventListener('focus',progress);
          cell.addEventListener('blur',clearMarks);
        }
        board.append(cell);
      }
      board.addEventListener('pointerleave',()=>{if(!drag)clearMarks();});
      for(const group of groups.values()){
        const i=group.find(j=>j.id===selected)||group[0];
        const [w,h]=size(i);
        const tile=button('',()=>choose(i),'ld-tile');
        tile.style.gridArea=(i.y+1)+' / '+(i.x+1)+' / span '+h+' / span '+w;
        tile.title=group.map(title).join(' · ');
        const box=model.containerOf(i);
        if(box){
          tile.title+=' · Контейнер '+box.cols+'×'+box.rows;
          tile.classList.add('ld-container');
          tile.classList.toggle('ld-open',i.id===openId);
          tile.append(el('span','ld-case-mark',i.id===openId?'▾':'▸'));
          tile.ondblclick=()=>showCase(i.id===openId?'':i.id);
        }
        const supply=model.usesOf(i);
        if(supply){
          tile.title+=' · Остаток '+supply.left+'/'+supply.max+(supply.locked?' · только ГМ':'');
          const line=el('span','ld-supply-line');
          line.style.setProperty('--supply',100*supply.left/supply.max+'%');
          if(!supply.left)line.classList.add('ld-empty');
          tile.append(line);
        }
        tile.setAttribute('aria-label',tile.title);
        tile.classList.toggle('ld-stack',group.length>1);
        if(h===1&&w>=4)tile.classList.add('ld-long');
        if(i.shape)drawShape(tile,i);
        else{
          const icon=pictogram(i.name,i.equip,i.image);
          if(i.rot&&!tile.classList.contains('ld-long'))icon.classList.add('ld-turned');
          tile.append(icon);
        }
        if(!i.shape&&(h>1&&w>1||h===1&&w>=4)){
          const caption=i.name==='Тёплая куртка'?'Куртка':w===2?shortNames.get(i.name)||i.name:i.name;
          tile.append(el('span','ld-item-name',caption));
          tile.classList.add('ld-labelled');
        }
        if(group.length>1||i.qty>1)tile.append(el('span','ld-qty',group.length>1?'+'+(group.length-1):'×'+i.qty));
        if(w*h===1){
          const line=el('i','ld-fill');
          line.style.width=group.reduce((sum,z)=>sum+volume(z),0)/model.unit*100+'%';
          tile.append(line);
        }
        wire(tile,i);board.append(tile);
      }
      panel.append(board);
      return panel;
    }
    function pocketTray(){
      const tray=el('div','ld-pockets');
      tray.append(el('span','ld-meta','Карманы · 1×1 · до 500 мл'));
      let row;
      stats.pocketOwners.forEach(({name,number},x)=>{
        if(number===1){
          row=el('div','ld-pocket-row');row.append(el('span','',name));tray.append(row);
        }
        const item=stats.pockets[x];
        const node=button('',()=>{
          if(item)return choose(item);
          if(current()&&canMove)return move(current(),'pocket',{x,y:0});
          target=target==='pocket:'+x?'':'pocket:'+x;draw();
        },'ld-pocket');
        node.title=slotTitle('pocket',x)+(item?' · '+title(item):'');
        node.setAttribute('aria-label',node.title);
        setDrop(node,'pocket',x);
        if(item){node.append(pictogram(item.name,item.equip,item.image));wire(node,item);}
        else{node.textContent=number;node.classList.toggle('ld-selected',target==='pocket:'+x);}
        row.append(node);
      });
      return tray;
    }
    function readout(i=current(),hover=false){
      const read=center.querySelector('.ld-readout');
      if(!read)return;
      read.replaceChildren();
      const bar=el('div','ld-actions');
      if(!i&&target){
        const [key,x]=target.split(':');
        const possible=[...stats.packed,...stats.staged].filter(o=>key==='pocket'?o.w*o.h===1&&volume(o)<=model.unit:key==='outer'?model.canHook(o):model.canWear(o,key));
        read.append(el('strong','',slotTitle(key,+x)));
        if(possible.length&&canMove){
          const list=el('select','ld-choice');
          for(const o of possible)list.add(new Option(title(o),o.id));
          bar.append(list,action(key==='pocket'?'Положить':'Надеть',()=>move(possible.find(o=>o.id===list.value),key,{x:+x,y:0}),'ld-apply'));
        }else read.append(el('span','ld-meta','Подходящих вещей нет.'));
        if(editable)bar.append(action(application?'Добавить':'Выдать',()=>itemEditor(null,key,+x)));

        read.append(bar);return;
      }
      if(!i){
        read.append(el('div','ld-caption',volumeText(stats.ml)+' / '+volumeText(stats.count*model.unit)+'  ·  '+stats.packed.length+' поз.'));
        if(canMove){
          const help=el('span','ld-meta');
          help.append(el('span','ld-pointer-help','Перетащить  ·  ПКМ поворот  ·  Shift + ПКМ отражение'),el('span','ld-touch-help','Нажмите на вещь, затем на ячейку.'));
          read.append(help);
        }
        if(stats.reserve.length){
          const missing=el('select','ld-choice');
          for(const r of stats.reserve)missing.add(new Option(title(r),r.id));
          bar.append(el('span','','Старая укладка'),missing,action('Открыть',()=>choose(stats.reserve.find(k=>k.id===missing.value))));
        }
        if(canMove)bar.append(action('Уложить',()=>change(model.repack(inv),'','Вещи уложены.')));
        if(editable&&!application)bar.append(action('Предел веса',limitEditor),action('+ Выдать',()=>itemEditor(null),'ld-apply'));
        if(silentDelete&&editable)bar.append(action('Вернуть запрос удаления',()=>{silentDelete=false;pref('silentDelete','no');readout();}));
        if(bar.childElementCount)read.append(bar);
        return;
      }
      const top=el('div','ld-caption'),name=el('strong','',title(i));
      if(i.image)top.append(pictogram(i.name,i.equip,i.image));
      top.append(name);
      const bag=bags[i.equip];
      if(bag)top.append(el('span','ld-meta','+'+bag[1]+' яч.'+(bag[2]?' · '+bag[2]+' стр.':'')));
      if(i.slot==='main'&&i.w*i.h===1){
        const group=stats.packed.filter(o=>o.w*o.h===1&&o.x===i.x&&o.y===i.y);
        if(group.length>1&&!hover){
          const k=group.indexOf(i);
          top.append(action((k+1)+' / '+group.length+' →',()=>choose(group[(k+1)%group.length]),'ld-next'));
        }
      }
      const box=model.containerOf(i)&&model.boxStats(inv,i.id),insideId=model.containerId(i.slot);
      if(box&&!hover)top.append(action(openId===i.id?'Закрыть':'Открыть',()=>showCase(openId===i.id?'':i.id),'ld-apply'));
      read.append(top,el('div','ld-meta',[weightText(mass(i)+(box?.total||0)),volumeText(volume(i)),size(hover?i:pose(i)).join('×'),i.shape?model.cells(i).length+' яч.':'',
        i.equip&&!bag?model.equipLabels[i.equip]:''].filter(Boolean).join(' · ')));
      if(!hover&&pending?.id===i.id&&i.shape){
        const ghost=el('span','ld-orientation');
        const [w,h]=size(pending);
        ghost.style.aspectRatio=w+'/'+h;
        drawShape(ghost,pending);top.prepend(ghost);
      }
      if(box)read.append(el('div','ld-meta','Контейнер '+box.cols+'×'+box.rows+' · '+volumeText(box.used)+' / '+volumeText(box.ml)+' · тара '+weightText(i.grams)));
      if(insideId)read.append(el('div','ld-meta',model.slotLabel(inv,i)));
      const note=i.note||model.profile(i).desc;
      if(note)read.append(el('div','ld-note',note));
      const supply=model.usesOf(i);
      if(supply)read.append(stockLevel(i,supply,hover));
      if(hover)return;
      if(canMove){
        if(i.equip==='evo5'){
          if(i.slot==='main'||model.evoReady(stats))bar.append(action('Повернуть',()=>rotateItem(i)));
          if(i.slot==='base')bar.append(el('span','ld-meta',model.evoReady(stats)?'Укажите ячейку для левого верхнего угла.':'Сначала наденьте подходящий рюкзак.'));
          read.append(bar);return;
        }
        if(insideId){
          bar.append(action('В поклажу',()=>move(i,'main'),'ld-apply'));
          if(i.w!==i.h||i.shape)bar.append(action('Повернуть',()=>rotateItem(i)));
          if(i.shape)bar.append(action('Отразить',()=>rotateItem(i,true)));
        }else if(openId&&!box&&!bag){
          bar.append(action('В контейнер',()=>move(i,'in-'+openId),'ld-apply'));
        }
        if(i.slot!=='pocket'&&i.w*i.h===1&&volume(i)<=model.unit){
          const x=stats.pocketOwners.findIndex((_,n)=>!stats.pockets[n]);
          if(x>=0)bar.append(action('В карман',()=>move(i,'pocket',{x,y:0})));
        }
        if(i.slot==='main'||i.slot==='staging'){
          if(i.slot==='staging')bar.append(action('В поклажу',()=>move(i,'main'),'ld-apply'));
          const slot=equipSlot(i);
          if(slot)bar.append(action(i.equip&&i.equip!=='hand'?'Надеть':'В руку',()=>move(i,slot),'ld-apply'));
          if(i.w!==i.h||i.shape)bar.append(action('Повернуть',()=>rotateItem(i)));
          if(i.shape)bar.append(action('Отразить',()=>rotateItem(i,true)));
          if(Math.max(i.w,i.h)>=4&&stats.hooks&&model.canHook(i)){
            const x=Array.from({length:stats.hooks},(_,n)=>n).find(n=>!stats.outer[n]);
            if(x!==undefined)bar.append(action('На стропу',()=>move(i,'outer',{x,y:0})));
          }
        }else if(!insideId)bar.append(action(i.slot==='reserve'?'Уложить':'Снять',()=>move(i,'main'),'ld-apply'));
        if((insideId||i.slot==='pocket'||i.slot==='handL'||i.slot==='handR')&&i.equip&&i.equip!=='hand'){
          const slot=equipSlot(i);
          if(slot)bar.append(action('Надеть',()=>move(i,slot),'ld-apply'));
        }
        if(i.slot!=='staging')bar.append(action('На стол',()=>move(i,'staging')));
        if(model.stackable(i)){
          if(i.qty>1)bar.append(action('Разделить',()=>splitPanel(i,read)));
          const matches=inv.items.filter(t=>i.id!==t.id&&model.canMerge(i,t));
          if(matches.length)bar.append(action('Объединить',()=>mergePanel(i,matches,read)));
        }
        if(editable)bar.append(action('Изменить',()=>itemEditor(i)),action('Удалить',()=>confirmRemoval(i,read),'ld-danger'));
      }

      read.append(bar);
    }
    function confirmRemoval(i,read){
      const skip=el('input');
      skip.type='checkbox';
      const remove=()=>{
        const result=model.remove(inv,i.id);
        if(result.inventory&&skip.checked){
          silentDelete=true;
          pref('silentDelete','yes');
        }
        change(result);
      };
      if(silentDelete)return remove();
      const label=el('label','ld-check'),bar=el('div','ld-actions');
      label.append(skip,'Не спрашивать больше');
      bar.append(action('Да',remove,'ld-danger'),action('Нет',()=>readout()));
      read.replaceChildren(el('strong','','Убрать «'+title(i)+'»?'),label,bar);
      read.scrollTop=0;
    }
    function splitPanel(i,read){
      const qty=number(1,1,i.qty-1),dest=el('select','ld-choice');
      qty.className='ld-choice';
      const bar=el('div','ld-actions ld-stack-fields');
      dest.add(new Option('В поклажу','main'));
      dest.add(new Option('На стол','staging'));
      if(inside())dest.add(new Option('Внутрь · '+inside().parent.name,inside().slot));
      const submit=()=>{
        if(!qty.reportValidity())return;
        const result=model.split(inv,i.id,qty.valueAsNumber,dest.value);
        change(result,result.id,'Отделено · '+qty.value+' шт.');
      };
      qty.setAttribute('aria-label','Сколько отделить');
      dest.setAttribute('aria-label','Куда положить');
      bar.append(qty,dest,action('Отделить',submit,'ld-apply'),action('Отмена',()=>readout()));
      read.replaceChildren(el('strong','','Разделить · '+title(i)),bar);
      read.scrollTop=0;
      qty.focus({preventScroll:true});qty.select();
    }
    function combine(i,targetId){
      const result=model.merge(inv,i.id,targetId);
      const target=inv.items.find(o=>o.id===targetId);
      if(result.inventory&&target?.slot==='staging')panel='staging';
      change(result,'','Стопки объединены.');
    }
    function mergePanel(i,matches,read){
      const dest=el('select','ld-choice'),bar=el('div','ld-actions');
      dest.setAttribute('aria-label','К какой стопке добавить');
      for(const row of matches){
        const cell=model.isGrid(row.slot)?' · '+(row.x+1)+'×'+(row.y+1):'';
        dest.add(new Option((row.slot==='staging'?'Стол':model.slotLabel(inv,row))+cell+' · '+row.qty+' шт.',row.id));
      }
      bar.append(dest,action('Сложить',()=>combine(i,dest.value),'ld-apply'),action('Отмена',()=>readout()));
      read.replaceChildren(el('strong','','К какой стопке добавить «'+title(i)+'»?'),bar);
      read.scrollTop=0;
    }
    function stockLevel(i,s,hover){
      const root=el('div','ld-supply');
      const caption=el('span');
      const ceiling=gm||application?s.max:initialUses.get(i.id)??s.left;
      const value=left=>caption.textContent='Остаток '+left+' / '+s.max;
      value(s.left);
      root.append(caption);
      if(!canMove||hover||s.locked&&!gm){
        if(s.locked)root.append(el('span','ld-meta','Меняет только ГМ'));
        return root;
      }
      const range=el('input');
      Object.assign(range,{type:'range',min:0,max:s.max,step:1,value:s.left});
      range.setAttribute('aria-label','Остаток · '+i.name);
      const set=(n,refocus)=>{
        const next=Math.max(0,Math.min(n,ceiling));
        if(next===s.left)return;
        change(model.setUses(inv,i.id,next,gm,ceiling),i.id);
        if(refocus)center.querySelector('.ld-supply input')?.focus({preventScroll:true});
      };
      const minus=action('−',()=>set(s.left-1)),plus=action('+',()=>set(s.left+1));
      minus.disabled=s.left===0;plus.disabled=s.left>=ceiling;
      minus.setAttribute('aria-label','Израсходовать одну единицу');
      plus.setAttribute('aria-label','Вернуть одну единицу');
      range.disabled=!ceiling;
      range.title=ceiling===s.max?'Оставшееся количество':'Можно вернуть до '+ceiling+' до сохранения';
      range.oninput=()=>{
        if(range.valueAsNumber>ceiling)range.value=ceiling;
        range.style.setProperty('--supply',100*range.valueAsNumber/s.max+'%');
        value(range.value);
      };
      range.oninput();
      range.onchange=()=>set(range.valueAsNumber,true);
      root.append(minus,range,plus);
      if(gm){
        const lock=action(s.locked?'Снять замок':'Запретить игроку',()=>{
          const item={...i,uses:{...s,locked:!s.locked}};
          change({inventory:{...inv,items:inv.items.map(o=>o===i?item:o)}},i.id);
        });
        lock.setAttribute('aria-pressed',String(s.locked));
        lock.title=s.locked?'Разрешить игроку менять остаток':'Запретить игроку менять остаток';
        root.append(lock);
      }
      return root;
    }
    function openEditor(heading){
      if(marketHost.querySelector('.load-fields')){report('Сначала завершите изменения на поле мастера.');return;}
      const edit=el('div','ld-edit load-fields');
      edit.append(el('strong','',heading));
      left.hidden=center.hidden=true;
      layout.prepend(edit);rail.inert=true;
      return edit;
    }
    function limitEditor(){
      const edit=openEditor('Предел переносимого веса');
      if(!edit)return;
      const limit=number(inv.limit/1000,.1,250,.001);
      const controls=el('div','ld-actions');
      controls.append(action('Применить',()=>{
        if(limit.reportValidity())change({inventory:{...inv,limit:Math.round(limit.valueAsNumber*1000)}});
      },'ld-apply'),action('Отмена',draw));
      edit.append(option('Вес, кг',limit),el('div','ld-meta','Сейчас '+kg(stats.total)),controls);
      limit.focus();
    }
    function itemEditor(i,slot='',x=0,draft=null){
      const edit=openEditor(i?'Редактирование вещи':application?'Свой предмет':'Выдача вещи');
      if(!edit)return;
      const place=el('select');
      const presets=el('select');
      const type=el('select');
      type.add(new Option('Обычный предмет',''));
      for(const [key,name] of Object.entries(model.equipLabels))type.add(new Option(name,key));
      const name=el('input');
      Object.assign(name,{type:'text',required:true,maxLength:70,value:i?.name||''});
      const note=el('textarea');
      Object.assign(note,{rows:2,maxLength:450,value:i?.note||''});
      const qty=number(i?.qty??1,1,9999),grams=number(i?.grams??100,.01,250000,.01);
      const ml=number(i?.ml??100,.01,250000,.01),w=number(i?.w??1,1,10),h=number(i?.h??1,1,10);
      const restored=typeof draft?.image==='string'&&(!draft.image||draft.image.startsWith('data:image/webp;base64,'))?draft.image:i?.image;
      const picture=imageField(restored,remember),pockets=number(i?.pockets??0,0,8);
      const form=shapeField(i?.shape,w,h),supply=gm?supplyEditor(i):null;
      const inputs={presets,name,type,qty,grams,ml,w,h,pockets,note,shape:form.select};
      function remember(){
        if(!draftKey||!edit.isConnected)return;
        const values=Object.fromEntries(Object.entries(inputs).map(([k,field])=>[k,field.value]));
        const copy={id:i?.id||'',image:picture.value(),place:place.value,values};
        try{localStorage.setItem(draftKey,JSON.stringify(copy));}
        catch{report('Не удалось сохранить черновик предмета на этом устройстве.');}
      }
      for(const event of ['change','input'])edit.addEventListener(event,remember);
      let destination=slot?slot+':'+x:i&&i.slot!=='reserve'?i.slot+':'+(i.slot==='outer'||i.slot==='pocket'?i.x:0):'main:0';
      type.value=i?.equip||'';
      if(slotList[slot]){
        const kind=slotList[slot][1];
        type.value=Object.keys(model.equipLabels).find(k=>k.split('.')[0]===kind)||'';
      }
      const summary=el('div','ld-meta');
      function sample(p){
        supply?.reset(p);
        name.value=p.name;grams.value=p.grams;ml.value=p.ml;w.value=p.w;h.value=p.h;qty.value=1;type.value=p.equip;pockets.value=p.pockets||0;form.select.value=p.shape||'';
      }
      function refresh(){
        form.sync();
        place.replaceChildren(new Option('В сетке','main:0'),new Option('На столе','staging:0'));
        for(const parent of inv.items)if(parent!==i&&model.containerOf(parent))
          place.add(new Option('Внутрь · '+parent.name,'in-'+parent.id+':0'));
        const preset=presets.value===''?i:model.templates[+presets.value];
        qty.disabled=!!type.value||(supply?supply.active.checked:!!model.usesOf(preset));
        if(qty.disabled)qty.value=1;
        const test={equip:type.value,qty:qty.valueAsNumber,grams:grams.valueAsNumber,ml:ml.valueAsNumber};
        for(const key of Object.keys(slotList))if(model.canWear(test,key)){
          const used=stats.equipped[key];
          place.add(new Option(labels[key]+(used&&used!==i?' · заменить':'') ,key+':0'));
        }
        if(model.canHook(test)){
          for(let n=0;n<stats.hooks;n++)place.add(new Option(slotTitle('outer',n)+(stats.outer[n]&&stats.outer[n]!==i?' · заменить':''),'outer:'+n));
        }
        pockets.disabled=!model.garments.includes(type.value);
        if(w.valueAsNumber*h.valueAsNumber===1&&ml.valueAsNumber*qty.valueAsNumber<=model.unit){
          stats.pocketOwners.forEach((_,n)=>{
            if(!stats.pockets[n]||stats.pockets[n]===i)place.add(new Option(slotTitle('pocket',n),'pocket:'+n));
          });
        }
        place.value=destination;
        if(!place.value)place.value='main:0';
        const g=grams.valueAsNumber*qty.valueAsNumber,v=ml.valueAsNumber*qty.valueAsNumber;
        summary.textContent=Number.isFinite(g+v)?weightText(g)+' · '+volumeText(v)+' · минимум ячеек по объёму '+Math.ceil(v/model.unit):'';
      }
      presets.add(new Option('Свой предмет',''));
      model.templates.forEach((p,k)=>presets.add(new Option(p.name,String(k))));
      presets.addEventListener('change',()=>{
        if(presets.value!=='')sample(model.templates[+presets.value]);
        refresh();
      });
      supply?.active.addEventListener('change',refresh);
      form.select.addEventListener('change',refresh);
      place.addEventListener('change',()=>destination=place.value);
      type.addEventListener('change',()=>{
        if(!name.value.trim()&&bags[type.value])sample(model.templates.find(p=>p.equip===type.value));
        refresh();
      });
      for(const input of [qty,ml,grams,w,h])input.addEventListener('input',refresh);
      if(!i&&slot&&type.value){
        const p=model.templates.find(t=>t.equip===type.value);
        if(p)sample(p);
      }
      if(draft?.values){
        for(const [k,field] of Object.entries(inputs))if(typeof draft.values[k]==='string')field.value=draft.values[k];
        destination=draft.place||'main:0';
        edit.append(el('span','ld-meta','Восстановлен черновик предмета. Сохраните изменения или нажмите «Отмена».'));
      }
      refresh();
      const fields=el('div','ld-fields');
      fields.append(option('Шаблон',presets),option('Название',name),
        option('Тип экипировки',type),option('Положение',place),option('Вес штуки, г',grams),
        option('Объём штуки, мл',ml),option('Ширина',w),option('Высота',h),option('Количество',qty),option('Карманы на одежде',pockets),option('Контур',form.select),summary);
      const actions=el('div','ld-actions');
      function save(){
        if(picture.busy())return report('Изображение ещё обрабатывается.');
        for(const field of [name,grams,ml,qty,w,h,pockets])if(!field.reportValidity())return;
        const [where,index]=place.value.split(':');
        const item={id:i?.id||crypto.randomUUID(),name:name.value.trim(),qty:qty.valueAsNumber,equip:type.value,
          note:note.value.trim(),w:w.valueAsNumber,h:h.valueAsNumber,grams:grams.valueAsNumber,ml:ml.valueAsNumber,rot:i?.rot||false};
        if(form.select.value){
          item.shape=form.select.value;
          if(i?.shape===item.shape&&i.flip)item.flip=i.flip;
        }
        if(!pockets.disabled&&pockets.valueAsNumber)item.pockets=pockets.valueAsNumber;
        if(picture.value())item.image=picture.value();
        if(supply&&!supply.apply(item))return;
        if(!supply&&i?.uses&&presets.value===''&&model.defaultUses(item)?.max===i.uses.max)item.uses=i.uses;
        let result=model.isGrid(where)&&i?.slot===where?model.place(inv,item,where,{x:i.x,y:i.y}):null;
        if(!result?.inventory)result=model.place(inv,item,where,model.isGrid(where)?null:{x:+index,y:0});
        if(result.inventory&&model.containerId(where))openId=model.containerId(where);
        if(result.inventory&&slotList[where])layer=layers.findIndex(([,keys])=>keys.includes(where));
        if(result.inventory)clearDraft();
        change(result,'',i?'Вещь изменена.':'Вещь добавлена.');
      }
      actions.append(action(i?'Применить':application?'Добавить':'Выдать',save,'ld-apply'),action('Отмена',()=>{clearDraft();draw();}));
      edit.append(fields);
      if(supply)edit.append(supply.node);
      edit.append(option('Описание',note),picture.node,actions);
      if(!draft){name.focus({preventScroll:true});edit.scrollIntoView({block:'nearest'});}
    }
    function draw(){
      const restoreFocus=!!(selected&&document.activeElement&&state.contains(document.activeElement));
      endDrag();
      layout.querySelector('.ld-edit')?.remove();
      left.hidden=center.hidden=rail.inert=false;
      clearTimeout(timeout);notice.textContent='';
      layout.classList.toggle('ld-block',inv.locked);
      drawRail();
      if(inv.locked){
        left.hidden=true;
        center.replaceChildren(el('strong','','Инвентарь заблокирован'),el('span','ld-meta','Мастер откроет доступ по ходу игры.'+
          (inv.items.some(i=>i.equip==='evo5')?' EVO-5 останется на базе.':'')));
        return;
      }
      const dest=inside();
      left.classList.toggle('ld-case',!!dest);
      if(dest){observer?.disconnect();casePanel(dest);}
      else{openId='';body();}
      center.replaceChildren(equipmentHeader(),grid(stats));
      if(stats.pocketOwners.length)center.append(pocketTray());
      center.append(el('div','ld-readout'));
      readout();
      if(restoreFocus)layout.querySelector('.ld-selected')?.focus({preventScroll:true});
    }
    state.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&e.target.tagName==='INPUT')e.preventDefault();
      if(editing()||e.target.matches('input,textarea,select'))return;
      if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&['KeyR','KeyF'].includes(e.code)&&current()){
        e.preventDefault();rotateItem(current(),e.code==='KeyF');
      }
      if(e.key==='Escape'&&(selected||target||openId)){
        if(selected||target){selected=target='';draw();}else showCase();
        e.stopPropagation();
      }
    });
    draw();drawShop();
    if(draftKey&&!inv.locked){
      let draft;
      try{draft=JSON.parse(localStorage.getItem(draftKey));}catch{}
      if(draft?.values)itemEditor(inv.items.find(i=>i.id===draft.id)||null,'',0,draft);
    }
    return {editing,getValue:snapshot,destroy:()=>{observer?.disconnect();endDrag();clearTimeout(timeout);market?.destroy?.();state.remove();}};
  }
  window.PPKInventory={mount,pictogram,imageField,shapeField,supplyEditor,drawShape,itemIcon,empty:model.empty,demo:model.demo,validate:model.validate};
})();

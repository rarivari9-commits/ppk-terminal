// The same controls are used in EVO-5 and the examiner's file.
(() => {
  'use strict';
  const Data=globalThis.PPKQualificationData;
  const el=(tag,css,text)=>{
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const button=(name,fn,css='')=>{
    const node=el('button',css,name);
    node.type='button';node.onclick=fn;
    return node;
  };
  const label=(node,text)=>{node.setAttribute('aria-label',text);return node;};
  const active=(node,value)=>node.setAttribute('aria-pressed',String(value));
  const svg=(tag,attrs)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    return node;
  };
  // Each 24-unit stencil has its own silhouette. The first role sits on top.
  const glyphs={
    driver:'M12 2a10 10 0 1 1-.01 0z M12 11a2 2 0 1 1-.01 0z M2 10l8 2m4 0 8-2M3 13l7 2 1 7m2 0 1-7 7-2',
    navigator:'M16 3l-1 11-7 7 1-11zM9 10l6 4M3 12h2M19 12h2',
    pilot:'M9 4h6l2 5v5H7V9zM3 12V6h3M21 12V6h-3M8 16v4H4m12-4v4h4M10 9h4',
    hauler:'M2 7h12v10H2zM14 11h5l3 3v3h-8M5 18v2h2v-2m10 0v2h2v-2',
    ranger:'M4 3l2 7 6 5 6-5 2-7M3 8l2 2h3l1-4m6 0 1 4h3l2-2M9 13l2 7h2l2-7',
    scout:'M3 10V4h6m6 0h6v6m0 4v6h-6m-6 0H3v-6m4-2 5-4 5 4-5 4z',
    climber:'M2 19 9 5l4 9 3-6 6 11zM6 12l3-1 3 1',
    weather:'M3 8h13a3 3 0 1 0-3-3M4 12h15M3 16h10a3 3 0 1 1-3 3',
    musher:'M5 16l7-7 7 7-2 4-5-2-5 2zM4 8v2M9 4v2m6-2v2m5 2v2',
    engineer:'M4 21l8-18 8 18M6 15h12M12 2v5M3 11l2 2m14 0 2-2',
    mechanic:'M3 17 12 8l1-5 4-1-2 5 3 2 4-3-1 5-6 1-9 9z',
    electric:'M14 2 5 14h6l-1 8 9-12h-6z',
    welder:'M5 4h14v12l-7 5-7-5zM8 8h8v4H8z',
    armorer:'M5 19 17 7m-6-4 5 1 5 5-2 2-7-5zM3 18l3 3',
    radio:'M8 20l4-13 4 13M8 17h8M7 5a4 4 0 0 0 0 6M4 2a8 8 0 0 0 0 12M17 5a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
    cyber:'M6 6h12v12H6zM9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m12 0h3M3 15h3m12 0h3m-11-5h4v4h-4z',
    drone:'M2 7h6M16 7h6M5 8v4h14V8M9 11v5h6v-5M7 17l-2 3m12-3 2 3',
    heat:'M7 20Q1 14 9 8l1 5 4-10q10 12 2 17zM10 20l3-5 1 5',
    builder:'M3 19V9l9-6 9 6v10h-6v-6H9v6z',
    guard:'M12 3 4 6v6q1 6 8 9 7-3 8-9V6zM12 6v11',
    raider:'M4 19 19 4l1 5-9 9zM8 12l5 5M3 21l4-4',
    shooter:'M12 5a7 7 0 1 1-.1 0zM12 2v6m0 8v6M2 12h6m8 0h6',
    watch:'M2 12q10-14 20 0-10 14-20 0zM12 9a3 3 0 1 1-.1 0z',
    rescuer:'M5 5h14v14H5zM8 8h8v8H8zM3 3l5 5m8 8 5 5M3 21l5-5m8-8 5-5',
    escort:'M4 7h15l3 3-3 3H4zM12 4v3m0 6v8',
    tracker:'M10 4a6 6 0 1 1-.1 0zM15 15l6 6M8 10l2 2 3-4',
    medic:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    surgeon:'M4 20 19 5m-8 3 5-5h5v5l-5 5zM4 14l6 6',
    pharma:'M5 13l8-8c4-5 11 2 6 6l-8 8c-5 5-11-2-6-6zM9 9l6 6',
    vet:'M3 5l8 15h2l8-15M12 3v9M8 7h8',
    botanist:'M5 18Q0 5 20 3 20 22 5 18zM3 21l12-12M10 14v-4m0 4h5',
    chemist:'M8 3h8m-6 0v7l-6 9v2h16v-2l-6-9V3M8 14h8',
    research:'M12 2l8 6-3 12-6 2-7-7 2-9zM6 6l5 6 9-4m-9 4v9',
    cook:'M6 15V12C0 11 2 4 8 6q4-7 8 0c6-2 8 5 2 6v8H6v-5h12',
    tailor:'M4 20 16 4q6-3 4 3L4 20zM3 7q8 6 14 0M11 18q3 4 9 0',
    counsel:'M4 4h16v12h-9l-5 4v-4H4zM8 9h8M8 12h4',
    captain:'M4 17V6l4 5 4-8 4 8 4-5v11zM6 20h12',
    trader:'M3 8h17l-5-5M21 16H4l5 5',
    envoy:'M3 3h13v9H9l-4 3v-3H3zM19 9h2v9h-3v3l-4-3H9v-3',
    supply:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4m-8 4v10M8 5l8 4v5',
    courier:'M3 5h18v14H3zM3 6l9 8 9-8',
    dispatcher:'M3 4h6v6H3zM15 14h6v6h-6zM9 7h9v4m-3 6H6v-4',
    scribe:'M5 3h11l3 3v15H5zM9 9h6m-6 4h6m-6 4h4',
    evoadmin:'M2 14h20v6H2zM5 11a7 7 0 0 1 14 0M12 4v7M5 17h1m2 0h1m2 0h1m4 0h3M2 5v6M22 5v6',
    other:'M4 6l8-4 8 4v12l-8 4-8-4zM12 8v8M8 12h8'
  };
  // Quantise each stencil once to a 24×24 bitmap. Group the pixels by scan
  // pass so an update animates a handful of paths, never 2,304 DOM elements.
  const stamps=new Map();
  function bitmap(id){
    if(stamps.has(id))return stamps.get(id);
    if(typeof Path2D==='undefined')return null;
    const c=el('canvas');c.width=c.height=24;
    const ctx=c.getContext('2d');
    if(!ctx)return null;
    ctx.lineWidth=1.85;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.stroke(new Path2D(glyphs[id]));
    const pixels=ctx.getImageData(0,0,24,24).data;
    const rows=Array(8).fill('');
    for(let y=0;y<24;y++)for(let x=0;x<24;x++)if(pixels[(y*24+x)*4+3]>99){
      rows[(3*x+5*y)%8]+='M'+x+' '+y+'h1v1h-1z';
    }
    stamps.set(id,rows);return rows;
  }
  function emblem(roles,small=false){
    const shield=svg('svg',{viewBox:small?'0 0 24 24':'0 0 64 64',class:small?'q-icon':'q-crest',fill:'currentColor','shape-rendering':'crispEdges','aria-hidden':'true'});
    function stamp(role,x=0,y=0,scale=1){
      const rows=bitmap(role.id),g=svg('g',{transform:'translate('+x+' '+y+') scale('+scale+')'});
      if(!rows)g.append(svg('path',{d:glyphs[role.id],stroke:'currentColor','stroke-width':2,fill:'none'}));
      else if(small)g.append(svg('path',{d:rows.join('')}));
      else {
        g.append(svg('path',{d:rows.join(''),transform:'translate(0 1)',opacity:.28}));
        rows.forEach((d,i)=>g.append(svg('path',{class:'q-bits',d,style:'--pass:'+i})));
      }
      shield.append(g);
    }
    if(small){stamp(roles[0]);return shield;}
    shield.append(svg('path',{d:'M0 13V0h13v2H2v11zm51-13h13v13h-2V2H51zM0 51h2v11h11v2H0zm62 0h2v13H51v-2h11z'}));
    for(let i=0;i<4;i++){
      const slot=svg('path',{d:'M'+(21+i*6)+' 0h4v2h-4z',opacity:i<roles.length?1:.25});
      shield.append(slot);
    }
    const positions=[[],[[8,8,2]],[[4,4,1.25],[35,35,1]],[[20,4,1],[6,33,1],[34,33,1]],[[6,6,1],[34,6,1],[6,34,1],[34,34,1]]];
    if(!roles.length)shield.append(svg('path',{d:'M30 22h4v8h8v4h-8v8h-4v-8h-8v-4h8z',opacity:.5}));
    if(roles.length>1)shield.append(svg('path',{d:['','','M8 52h15V41h8V30h10V18h13V8','M32 29v4M16 33v-2h32v2','M32 6v52M6 32h52'][roles.length],stroke:'currentColor','stroke-dasharray':'1 2',fill:'none',opacity:.45}));
    roles.forEach((role,i)=>stamp(role,...positions[roles.length][i]));
    return shield;
  }
  function summary(host,ids,change){
    const roles=Data.lookup(ids).slice(0,4);
    const line=el('div','q-identity'),body=el('div','q-desc'),chips=el('div','q-row');
    const title=el('strong','q-title',Data.title(ids)||'Укажите ремесло конвоира');
    title.setAttribute('aria-live','polite');
    body.append(title,el('div','q-detail',roles.length?'В рейсе '+roles.map(r=>r.job).join(', ')+'.':'Выберите от одной до четырёх специальностей. Из них сложатся должность и личная эмблема.'));
    if(change&&roles.some(r=>r.id==='evoadmin'))body.append(el('div','q-kit-note','Заберите EVO-5 с базы, надев маршрутный или полярный рюкзак.'));
    roles.forEach(role=>{
      chips.append(change?label(button(role.name+' ×',()=>change(role.id),'q-selected'),'Убрать специальность «'+role.name+'»'):el('span','q-selected',role.name));
    });
    if(change)chips.append(el('span','q-number',roles.length+' / 4'));
    body.append(chips);line.append(emblem(roles),body);host.replaceChildren(line);
  }
  function skills(host,ids,onchange){
    let selected=Data.lookup(ids).slice(0,4).map(s=>s.id),filter='Все';
    const wrap=el('div','q-box'),profile=el('div'),tools=el('div','q-tools'),query=label(el('input','q-search'),'Найти специальность'),categories=el('div','q-row'),list=el('div','q-grid');
    query.type='search';query.placeholder='Поиск по названию или навыку';
    const choices=[];
    function pick(id){
      if(selected.includes(id))selected=selected.filter(s=>s!==id);
      else if(selected.length<4)selected.push(id);
      else return;
      reflect();onchange([...selected]);
    }
    function reflect(){
      summary(profile,selected,pick);
      for(const [node,id] of choices){const yes=selected.includes(id);active(node,yes);node.disabled=!yes&&selected.length>=4;}
    }
    const empty=el('div','q-detail','Ничего не найдено. Измените запрос или выберите «Все».');
    function show(){
      const find=query.value.trim().toLowerCase().replace(/ё/g,'е');
      for(const child of categories.children)active(child,child.textContent===filter);
      for(const [node,,skill] of choices)node.hidden=(filter!=='Все'&&skill.category!==filter)||!(skill.name+' '+skill.job).toLowerCase().replace(/ё/g,'е').includes(find);
      empty.hidden=choices.some(([node])=>!node.hidden);
    }
    for(const name of new Set(['Все',...Data.skills.map(s=>s.category)]))categories.append(button(name,()=>{filter=name;show();},'q-filter'));
    for(const s of Data.skills){
      const choice=button('',()=>pick(s.id),'q-choice');
      choice.append(emblem([s],true),el('strong','',s.name),el('span','q-detail',s.job));
      choices.push([choice,s.id,s]);list.append(choice);
    }
    query.oninput=show;tools.append(query,categories);
    wrap.append(profile,tools,list,empty);host.replaceChildren(wrap);reflect();show();
  }

  const fmt=n=>n==null?'—':(n>0?'+':'')+n;
  const percent=n=>((n+10)*5)+'%';
  const normal=Data.normalize;
  function rating(host,initial,onchange,reference,options={}){
    const edit=typeof onchange==='function';
    const self=reference?normal(reference):null;
    const value=normal(initial);
    const required=edit&&Array.isArray(options.required)?options.required:[];
    const noPilot=edit&&options.pilot===false;
    const needsPilot=id=>noPilot&&id==='titan';
    const blocked=id=>edit&&(needsPilot(id)||(options.noVehicles&&Data.transportIds.includes(id))||(options.noProperty&&id==='property'));
    function constrain(){
      value.marks=value.marks.filter(id=>!blocked(id));
      if(noPilot&&value.marks.includes('piloting')){
        const doc=value.documents.piloting??={issuer:''};
        doc.fake=true;
      }
      for(const id of required)if(!blocked(id)&&!value.marks.includes(id)&&Data.marks.some(m=>m.id===id))value.marks.push(id);
    }
    const originalMarks=JSON.stringify(value);
    constrain();
    const wrap=el('div','q-box q-aes'),head=el('div','q-row q-head'),counter=el('span','q-number');
    const sync=[],info=el('div','q-detail',edit?'Оценивайте от лица персонажа. Нажмите на деление или введите число от −10 до +10. Ноль означает нейтральную оценку.':'−10 соответствует левому полюсу, +10 правому. Ноль означает нейтральную оценку.');
    if(self){
      wrap.classList.add('q-paired');
      info.className='q-row q-detail';info.textContent='';
      info.append(el('span','q-self','○ Конвоир'),el('span','q-gm','◆ Комиссия'));
    }
    function update(emit=true){
      constrain();
      counter.textContent=value.scores.filter(n=>n!==null).length+' / '+Data.scales.length;
      for(const draw of sync)draw();
      if(emit&&edit)onchange(normal(value));
    }
    head.append(el('strong','q-section',self?'Оценочные шкалы':'Самооценка'),counter);
    if(edit){
      head.append(button('Остальные — 0',()=>{value.scores=value.scores.map(n=>n??0);update();},'q-filter'));
      if(self)head.append(button('Совпадает с конвоиром',()=>{Object.assign(value,normal(self));update();},'q-filter'));
    }
    wrap.append(head,info);
    const scales=el('div','q-scales');
    function meter(left,right,get,set,other){
      const row=el('div','q-scale'),labels=el('div','q-endpoints'),levels=el('span','q-values'),track=el('div','q-track');
      const current=el(edit?'input':'span',self?'q-gm':'q-self');
      const rail=el('div','q-rail'),cells=[];
      const title=left+' / '+right+(self?' · комиссия':'');
      const write=n=>{
        if(n===get())return;
        set(n);update();
        if(n!=null)globalThis.EvoCue?.('slider',n);
      };
      if(self)levels.append(el('span','q-self','○ '+fmt(other)));
      levels.append(current);
      labels.append(el('span','',left),levels,el('span','',right));
      for(let n=-10;n<=10;n++){
        const cell=el('i','q-cell');
        cell.setAttribute('aria-hidden','true');cell.title=fmt(n);
        if(n===other)cell.classList.add('q-origin');
        cells.push(cell);rail.append(cell);
      }
      track.append(rail);
      if(edit){
        Object.assign(current,{type:'number',min:'-10',max:'10',step:'1',placeholder:'—'});
        label(current,title+' от −10 до +10');
        current.onfocus=()=>current.select();
        current.oninput=()=>{
          if(current.value==='')write(null);
          else if(Number.isInteger(current.valueAsNumber)&&Math.abs(current.valueAsNumber)<=10)write(current.valueAsNumber);
        };
        current.onblur=()=>{current.value=String(get()??'');};
        current.onkeydown=e=>{
          if(e.key==='Enter'){e.preventDefault();current.blur();}
          if(e.key.startsWith('Arrow'))e.stopPropagation();
        };
        rail.tabIndex=0;rail.setAttribute('role','slider');rail.setAttribute('aria-valuemin','-10');rail.setAttribute('aria-valuemax','10');label(rail,title);
        function choose(e){
          const rect=rail.getBoundingClientRect();
          write(Math.min(10,Math.max(-10,Math.floor((e.clientX-rect.left)*21/rect.width)-10)));
        }
        rail.onpointerdown=e=>{
          if(e.button!==0||!e.isPrimary)return;
          rail.setPointerCapture(e.pointerId);choose(e);
        };
        rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))choose(e);};
        rail.onkeydown=e=>{
          const move={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];
          const target=move?Math.min(10,Math.max(-10,(get()??0)+move)):({Home:-10,End:10,'0':0,Enter:0,' ':0,Delete:null,Backspace:null})[e.key];
          if(target===undefined)return;
          e.preventDefault();e.stopPropagation();write(target);
        };
        track.append(label(button('0',()=>write(0),'q-zero'),'Нейтрально · '+title));
      }
      row.append(labels,track);
      sync.push(()=>{
        const n=get();
        if(edit){
          if(document.activeElement!==current)current.value=String(n??'');
          rail.setAttribute('aria-valuenow',String(n??0));
          rail.setAttribute('aria-valuetext',n==null?'Оценка не выставлена':fmt(n));
        }else current.textContent=(self?'◆ ':'')+fmt(n);
        cells.forEach((cell,j)=>{
          const level=j-10;
          cell.classList.toggle('q-lit',n!==null&&level>=Math.min(n,0)&&level<=Math.max(n,0));
          cell.classList.toggle('q-tip',n===level);
        });
      });
      return row;
    }
    Data.scales.forEach(([left,right],i)=>scales.append(meter(left,right,()=>value.scores[i],n=>{value.scores[i]=n;},self?.scores[i])));
    wrap.append(scales,el('strong','q-section','Координаты взглядов'));
    const layout=el('div','q-views'),frame=el('div','q-frame'),grid=el('div','q-map'),point=el('i','q-spot');
    const locate=(node,state)=>{
      node.hidden=state.x==null||state.y==null;
      node.style.left=percent(state.x??0);node.style.top=percent(-(state.y??0));
    };
    if(self){const first=el('i','q-reference');locate(first,self);grid.append(first);}
    grid.append(point);
    frame.append(el('span','q-top','Авторитарный'),el('span','q-left','Левый'),grid,el('span','q-right','Правый'),el('span','q-bottom','Либеральный'));
    const sliders=el('div','q-axes');
    function set(x,y){
      if(x===value.x&&y===value.y)return;
      const axis=x!==value.x?x:y;
      value.x=x;value.y=y;update();
      if(axis!=null)globalThis.EvoCue?.('slider',axis);
    }
    sliders.append(meter('−X Левый','Правый +X',()=>value.x,n=>{value.x=n;value.y??=0;},self?.x),
      meter('−Y Либеральный','Авторитарный +Y',()=>value.y,n=>{value.x??=0;value.y=n;},self?.y));
    if(edit){
      sliders.append(button('В центр',()=>set(0,0),'q-filter'),button('Снять оценку',()=>set(null,null),'q-filter'));
      grid.classList.add('q-interactive');grid.tabIndex=0;
      grid.setAttribute('role','group');label(grid,'Перемещайте точку по сетке стрелками или мышью');
      function place(event){
        const rect=grid.getBoundingClientRect();
        const coord=r=>Math.max(-10,Math.min(10,Math.round(r*20-10)));
        set(coord((event.clientX-rect.left)/rect.width),-coord((event.clientY-rect.top)/rect.height));
      }
      grid.onpointerdown=e=>{
        if(e.button!==0||!e.isPrimary)return;
        grid.setPointerCapture(e.pointerId);place(e);
      };
      grid.onpointermove=e=>{if(grid.hasPointerCapture(e.pointerId))place(e);};
      grid.onkeydown=e=>{
        const dir={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(!dir)return;
        const shift=(n,d)=>Math.min(10,Math.max(-10,(n??0)+d));
        e.stopPropagation();e.preventDefault();set(shift(value.x,dir[0]),shift(value.y,dir[1]));
      };
    }
    sync.push(()=>locate(point,value));
    layout.append(frame,sliders);wrap.append(layout);
    const issuers=['Программа «Объединение»','Завод «Ульм»','Чайнотаун','Бункер Большой Мамочки'];
    const describe=d=>!d?'':!d.issuer.trim()?' · Место выдачи не указано':' · '+d.issuer+(d.fake?' · Подделка':' · Подлинник');
    function documentFields(parent,mark){
      const id=mark.id;
      const fields=el('div','q-doc'),place=label(el('select'),mark.name+' · место выдачи');
      const own=label(el('input'),mark.name+' · своё место выдачи');
      const forgery=el('label','q-flag q-forgery'),fake=el('input');
      Object.assign(own,{type:'text',placeholder:'Аванпост, город или организация',maxLength:120});
      fake.type='checkbox';fake.disabled=noPilot&&id==='piloting';
      forgery.append(fake,el('span','','Поддельный документ'));
      for(const issuer of ['Выберите место выдачи',...issuers,'Свой вариант']){
        const option=el('option','',issuer);
        option.value=issuers.includes(issuer)?issuer:issuer==='Свой вариант'?'*':'';
        place.append(option);
      }
      fields.append(el('span','q-detail','Где выдан документ'),place,own,forgery);
      parent.append(fields);
      let prev,custom='';
      const data=()=>value.documents[id]??={issuer:'',fake:false};
      fake.onchange=()=>{data().fake=fake.checked;update();};
      own.oninput=()=>{custom=data().issuer=own.value;update();};
      place.onchange=()=>{
        data().issuer=place.value==='*'?custom:place.value;
        update();
        if(place.value==='*')own.focus();
      };
      sync.push(()=>{
        const enabled=value.marks.includes(id);
        const doc=enabled?data():null;
        fields.hidden=!enabled;
        if(doc&&prev!==doc){
          custom=doc.issuer&&!issuers.includes(doc.issuer)?doc.issuer:'';
          place.value=custom?'*':doc.issuer;
        }
        prev=doc;
        if(doc){
          fake.checked=doc.fake;
          if(own.value!==custom)own.value=custom;
        }
        const manual=place.value==='*';
        own.hidden=!manual;own.required=enabled&&manual;place.required=enabled;
        place.disabled=!enabled;own.disabled=!enabled||!manual;
        const missing=enabled&&(!doc.issuer.trim()||/[\p{Cc}\p{Cf}]/u.test(doc.issuer));
        place.setAttribute('aria-invalid',String(missing&&!manual));
        own.setAttribute('aria-invalid',String(missing&&manual));
      });
    }
    for(const category of new Set(Data.marks.map(m=>m.category))){
      const group=el('div','q-marks');
      for(const mark of Data.marks.filter(m=>m.category===category)){
        const id=mark.id,has=self?.marks.includes(id),name=el('span','',mark.name);
        if(!edit){
          const own=value.marks.includes(id);
          if(!has&&!own)continue;
          const line=el('div','q-tag');line.append(name);
          if(has)line.append(el('span','q-self','○ Конвоир'+describe(self.documents[id])));
          if(own)line.append(el('span',self?'q-gm':'q-self',(self?'◆ Комиссия':'○ Конвоир')+describe(value.documents[id])));
          group.append(line);continue;
        }
        const lock=required.includes(id)||blocked(id);
        const container=el('div','q-option'),item=el('label','q-flag'),check=el('input');
        check.type='checkbox';check.disabled=!!lock;
        check.onchange=()=>{
          if(check.checked&&!value.marks.includes(id))value.marks.push(id);
          if(!check.checked)value.marks=value.marks.filter(x=>x!==id);
          update();
        };
        item.append(check,name);container.append(item);
        if(lock)name.append(el('small','q-info',needsPilot(id)?'Нужна специальность «Пилот»':required.includes(id)?'По сценарию':'Недоступно в этом сценарии'));
        if(noPilot&&id==='piloting')name.append(el('small','q-info','Без специальности «Пилот» доступна только подделка'));
        if(id==='implant')name.append(el('small','q-info','Нейроинтерфейс с точной диагностикой'));
        if(has){
          const flag=el('span','q-self','○');flag.title='Отмечено конвоиром';label(flag,flag.title);item.append(flag);
          if(self.documents[id])container.append(el('div','q-doc-note q-self','Конвоир'+describe(self.documents[id])));
        }
        if(Data.documentIds.includes(id))documentFields(container,mark);
        group.append(container);sync.push(()=>check.checked=value.marks.includes(id));
      }
      if(!group.children.length)group.append(el('span','q-detail','Нет отметок'));
      wrap.append(el('strong','q-section',category),group);
      if(category==='Транспорт'&&globalThis.PPKGarage?.mount){
        const garage=el('div','q-garage');
        wrap.append(garage);
        let last=null;
        sync.push(()=>{
          const key=Data.transportIds.filter(id=>value.marks.includes(id)).join(' ');
          if(key===last)return;
          last=key;
          globalThis.PPKGarage.mount(garage,[...value.marks]);
        });
      }
    }
    host.replaceChildren(wrap);update(originalMarks!==JSON.stringify(value));
  }
  globalThis.PPKQualifications=Object.freeze({
    blank:Data.blank,complete:Data.complete,normalize:Data.normalize,documentsComplete:Data.documentsComplete,title:Data.title,skills,summary,rating,
    compare(host,player,committee){rating(host,committee||player,null,committee?player:null);}
  });
})();

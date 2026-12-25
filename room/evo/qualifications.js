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
    driver:'M12 3a9 9 0 1 1-0.1 0z M3 11h18M12 12v9M4 13l8 3 8-3',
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
    other:'M4 6l8-4 8 4v12l-8 4-8-4zM12 8v8M8 12h8'
  };
  function emblem(roles,small=false){
    const shield=svg('svg',{viewBox:small?'0 0 24 24':'0 0 100 100',class:small?'q-icon':'q-crest',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
    const stamp=role=>svg('path',{d:glyphs[role.id]});
    if(small){shield.append(stamp(roles[0]));return shield;}
    shield.append(svg('path',{d:'M50 3 90 19V53Q90 76 50 97 10 76 10 53V19z',fill:'currentColor','fill-opacity':.05}),
      svg('path',{d:'M50 9 85 23V52Q85 73 50 90 15 73 15 52V23z','stroke-dasharray':'1 3','stroke-width':1,opacity:.65}));
    const positions=[[],[[50,45,2]],[[35,45,1.1],[65,45,1.1]],[[50,28,1.1],[35,57,1.1],[65,57,1.1]],[[36,32,1],[64,32,1],[36,60,1],[64,60,1]]];
    if(!roles.length)shield.append(svg('path',{d:'M40 46H60M50 36V56',opacity:.6}));
    if(roles.length>1)shield.append(svg('path',{d:['','','M50 17V77','M50 43 23 33M50 43 77 33M50 43V78','M50 18V77M21 46H79'][roles.length],opacity:.36}));
    roles.forEach((role,i)=>{
      const [x,y,size]=positions[roles.length][i],g=svg('g',{transform:'translate('+x+' '+y+') scale('+size+') translate(-12 -12)'});
      g.append(stamp(role));shield.append(g);
    });
    return shield;
  }
  function summary(host,ids,change){
    const roles=Data.lookup(ids).slice(0,4);
    const line=el('div','q-identity'),body=el('div','q-desc'),chips=el('div','q-row');
    const title=el('strong','q-title',Data.title(ids)||'Укажите ремесло конвоира');
    title.setAttribute('aria-live','polite');
    body.append(title,el('div','q-detail',roles.length?'В рейсе '+roles.map(r=>r.job).join(', ')+'.':'Выберите от одной до четырёх специальностей. Из них сложатся должность и личная эмблема.'));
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
  function normal(raw){
    const val=n=>Number.isInteger(n)&&n>=-10&&n<=10?n:null;
    return {scores:Data.scales.map((_,i)=>val(raw?.scores?.[i])),x:val(raw?.x),y:val(raw?.y),
      marks:Data.marks.filter(m=>raw?.marks?.includes(m.id)).map(m=>m.id)};
  }
  function rating(host,initial,onchange,reference){
    const edit=typeof onchange==='function';
    const self=reference?normal(reference):null;
    const value=normal(initial);
    const wrap=el('div','q-box q-aes'),head=el('div','q-row q-head'),counter=el('span','q-number');
    const sync=[],info=el('div','q-detail',edit?'Оценивайте от лица персонажа. −10 соответствует левому полюсу, +10 правому. Ноль означает нейтральную оценку.':'−10 соответствует левому полюсу, +10 правому. Ноль означает нейтральную оценку.');
    if(self){
      wrap.classList.add('q-paired');
      info.className='q-row q-detail';info.textContent='';
      info.append(el('span','q-self','○ Конвоир'),el('span','q-gm','◆ Комиссия'));
    }
    function update(emit=true){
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
    function slider(left,right,get,set,other){
      const row=el('div','q-scale'),labels=el('div','q-endpoints'),levels=el('span','q-values'),track=el('div','q-track');
      const current=el('span',self?'q-gm':'q-self'),dot=el('i','q-spot');
      const rail=el('div','q-rail');
      if(self){
        levels.append(el('span','q-self','○ '+fmt(other)));
        if(other!=null){
          const first=el('i','q-reference');first.style.left=percent(other);rail.append(first);
        }
      }
      levels.append(current);
      labels.append(el('span','',left),levels,el('span','',right));
      rail.append(dot);track.append(rail);
      const input=label(el('input'),left+' / '+right+(self?' · комиссия':''));
      if(edit){
        Object.assign(input,{type:'range',min:'-10',max:'10',step:'1'});
        const choose=()=>{
          if(get()!==Number(input.value)){set(Number(input.value));update();}
        };
        input.oninput=choose;
        input.onclick=choose;
        const zero=label(button('0',()=>{set(0);update();},'q-zero'),'Нейтрально · '+left+' / '+right);
        rail.append(input);track.append(zero);
      }
      row.append(labels,track);
      sync.push(()=>{
        const n=get();
        if(edit){
          input.value=String(n??0);
          input.setAttribute('aria-valuetext',n==null?'Оценка не выставлена':fmt(n));
        }
        dot.hidden=n==null;dot.style.left=percent(n??0);
        current.textContent=(self?'◆ ':'')+fmt(n);
      });
      return row;
    }
    Data.scales.forEach(([left,right],i)=>scales.append(slider(left,right,()=>value.scores[i],n=>{value.scores[i]=n;},self?.scores[i])));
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
      value.x=x;value.y=y;update();
    }
    sliders.append(slider('−X Левый','Правый +X',()=>value.x,n=>{value.x=n;value.y??=0;},self?.x),
      slider('−Y Либеральный','Авторитарный +Y',()=>value.y,n=>{value.x??=0;value.y=n;},self?.y));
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
    for(const category of new Set(Data.marks.map(m=>m.category))){
      const options=el('div','q-marks');
      for(const mark of Data.marks.filter(m=>m.category===category)){
        const has=self?.marks.includes(mark.id),name=el('span','',mark.name);
        if(!edit){
          const own=value.marks.includes(mark.id);
          if(!has&&!own)continue;
          const line=el('div','q-tag');line.append(name);
          if(has)line.append(el('span','q-self','○ Конвоир'));
          if(own)line.append(el('span',self?'q-gm':'q-self',self?'◆ Комиссия':'○ Конвоир'));
          options.append(line);continue;
        }
        const item=el('label','q-flag'),check=el('input');check.type='checkbox';
        check.onchange=()=>{
          if(check.checked)value.marks.push(mark.id);
          else value.marks=value.marks.filter(x=>x!==mark.id);
          update();
        };
        item.append(check,name);
        if(has){
          const flag=el('span','q-self','○');flag.title='Отмечено конвоиром';label(flag,flag.title);item.append(flag);
        }
        options.append(item);sync.push(()=>check.checked=value.marks.includes(mark.id));
      }
      if(!options.children.length)options.append(el('span','q-detail','Нет отметок'));
      wrap.append(el('strong','q-section',category),options);
    }
    host.replaceChildren(wrap);update(false);
  }
  globalThis.PPKQualifications=Object.freeze({
    blank:Data.blank,complete:Data.complete,title:Data.title,skills,summary,rating,
    compare(host,player,committee){rating(host,committee||player,null,committee?player:null);}
  });
})();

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
    numb:'Онемение', pain:'Боль', impaired:'Ограничение движения', custom:'Другое'
  });
  const severityLabels=['','Лёгкое','Умеренное','Тяжёлое','Критическое'];
  const parts={
    head:'Голова', neck:'Шея', chest:'Грудная клетка', abdomen:'Живот',
    pelvis:'Таз', upperBack:'Верх спины', lowerBack:'Поясница'
  };
  const hidden={
    head:{skull:'Череп',brain:'Головной мозг',leftEye:'Левый глаз',rightEye:'Правый глаз',
      leftEar:'Левое ухо',rightEar:'Правое ухо',nose:'Нос',jaw:'Челюсть',teeth:'Зубы'},
    chest:{ribs:'Рёбра',leftLung:'Левое лёгкое',rightLung:'Правое лёгкое',heart:'Сердце'},
    upperBack:{spine:'Позвоночник',leftScapula:'Левая лопатка',rightScapula:'Правая лопатка'},
    abdomen:{liver:'Печень',stomach:'Желудок',intestines:'Кишечник',spleen:'Селезёнка'},
    lowerBack:{leftKidney:'Левая почка',rightKidney:'Правая почка'},
    pelvis:{sacrum:'Крестец',tailbone:'Копчик',bladder:'Мочевой пузырь'}
  };
  const limbNames={
    Shoulder:'плечевой сустав',UpperArm:'плечо',Elbow:'локоть',Forearm:'предплечье',
    Wrist:'запястье',Hand:'кисть',Thigh:'бедро',Knee:'колено',Shin:'голень',
    Ankle:'голеностоп',Foot:'стопа'
  };
  const fingers={Thumb:'Большой',Index:'Указательный',Middle:'Средний',Ring:'Безымянный',Little:'Мизинец'};
  const toes={BigToe:'Большой',SecondToe:'Второй',ThirdToe:'Третий',FourthToe:'Четвёртый',LittleToe:'Мизинец'};
  const partParent={};
  const groups=[['Голова и туловище',Object.keys(parts)]];
  for (const [region,subparts] of Object.entries(hidden)) {
    Object.assign(parts,subparts);
    groups.push([parts[region],Object.keys(subparts)]);
    for (const key of Object.keys(subparts)) partParent[key]=region;
  }
  for (const side of ['left','right']) {
    const stem=side==='left'?'Лев':'Прав';
    const direction=side==='left'?'левой':'правой';
    for (const [suffix,label] of Object.entries(limbNames)) {
      const ending=['Hand','Shin','Foot'].includes(suffix) ? 'ая'
        : ['Shoulder','Elbow','Ankle'].includes(suffix) ? 'ый' : 'ое';
      parts[side+suffix]=stem+ending+' '+label;
    }
    const limbIds=Object.keys(limbNames).map(key=>side+key);
    groups.push([stem+'ая рука',limbIds.slice(0,6)],[stem+'ая нога',limbIds.slice(6)]);
    for (const [suffix,labels] of [['Hand',fingers],['Foot',toes]]) {
      const ids=[];
      for (const [digit,label] of Object.entries(labels)) {
        const name=label==='Мизинец'?label:label+' палец';
        parts[side+digit]=name+' '+direction+(suffix==='Hand'?' руки':' ноги');
        partParent[side+digit]=side+suffix;
        ids.push(side+digit);
      }
      groups.push([parts[side+suffix],ids]);
    }
  }
  Object.freeze(parts);

  // Injuries in small or hidden areas can be reached from their parent zone.
  const landmarks={
    skull:[146,24],brain:[146,28],leftEye:[155,39],rightEye:[137,39],
    leftEar:[164,43],rightEar:[128,43],nose:[146,45],jaw:[146,57],teeth:[146,52],
    ribs:[146,123],leftLung:[164,103],rightLung:[128,103],heart:[155,112],
    spine:[146,117],leftScapula:[126,107],rightScapula:[166,107],
    liver:[129,145],stomach:[158,147],intestines:[146,163],spleen:[169,147],
    leftKidney:[131,153],rightKidney:[161,153],sacrum:[146,191],tailbone:[146,201],bladder:[146,195]
  };

  // The paths on the viewer's left are mirrored to draw the opposite limb.
  // Position, outline and interior contours share the same 292 × 390 drawing space.
  const core=[
    ['head',146,38,'M126 33 Q126 14 146 12 Q166 14 166 33 L165 46 L162 54 L153 63 L139 63 L130 54 L127 46 Z',
      'M131 35 L140 37 M152 37 L161 35 M146 36 L144 45 L148 46 M140 53 Q146 55 152 53 M134 40 L139 41 M153 41 L158 40',
      'M129 38 Q146 54 163 38 M138 49 L140 58 M154 49 L152 58'],
    ['neck',146,73,'M135 62 L139 66 L153 66 L157 62 L159 75 L146 82 L133 75 Z',
      'M138 68 L143 78 M154 68 L149 78','M146 68 L146 78']
  ];
  const front=[
    ['chest',146,106,'M115 82 L131 77 L146 85 L161 77 L177 82 L186 101 L179 129 L158 135 L146 131 L134 135 L113 129 L106 101 Z',
      'M116 88 L137 91 L142 96 M176 88 L155 91 L150 96 M146 98 V126 M113 113 Q124 127 141 120 M179 113 Q168 127 151 120 M114 101 L118 109 M178 101 L174 109'],
    ['abdomen',146,154,'M114 132 L134 138 L146 134 L158 138 L178 132 L174 155 L178 168 L156 179 L136 179 L114 168 L118 155 Z',
      'M125 141 L130 151 L128 163 M167 141 L162 151 L164 163 M146 142 V155 M144 163 Q146 166 148 163 M119 161 L130 171 M173 161 L162 171'],
    ['pelvis',146,195,'M113 172 L135 182 H157 L179 172 L183 192 L165 197 L150 209 H142 L127 197 L109 192 Z',
      'M117 185 L132 191 L141 202 M175 185 L160 191 L151 202 M138 187 H154']
  ];
  const back=[
    ['upperBack',146,109,'M115 82 L131 77 L146 85 L161 77 L177 82 L186 101 L179 129 L160 140 L146 135 L132 140 L113 129 L106 101 Z',
      'M146 88 V131 M114 90 L135 95 L140 117 L133 128 L117 107 Z M178 90 L157 95 L152 117 L159 128 L175 107 Z M124 87 L137 89 M168 87 L155 89'],
    ['lowerBack',146,158,'M114 133 L132 143 L146 138 L160 143 L178 133 L174 155 L178 168 L156 179 L136 179 L114 168 L118 155 Z',
      'M146 142 V174 M133 148 L137 169 M159 148 L155 169 M120 158 L131 170 M172 158 L161 170'],
    ['pelvis',146,195,'M113 172 L135 182 H157 L179 172 L183 192 L165 197 L150 209 H142 L127 197 L109 192 Z',
      'M119 182 Q134 183 146 200 Q158 183 173 182 M146 183 V199']
  ];
  const limbs=[
    ['Shoulder',100,94,'M113 82 Q99 81 93 89 Q86 98 86 110 L102 115 L104 100 Z','M96 91 L91 105 L99 101'],
    ['UpperArm',90,133,'M86 113 L102 118 L97 135 L87 152 L74 147 L77 130 Z','M97 120 Q95 134 83 145 M84 124 L81 136'],
    ['Elbow',78,157,'M73 149 L87 155 L83 166 L68 162 L68 155 Z','M72 157 L80 161'],
    ['Forearm',65,185,'M68 165 L83 169 Q80 183 70 194 L60 209 L49 203 L56 184 Z','M72 171 L65 189 L57 200 M77 173 L71 185'],
    ['Wrist',52,211,'M48 205 L59 211 L55 218 L43 212 Z','M48 209 L55 213'],
    ['Hand',42,228,'M42 215 L54 221 L53 232 L49 240 Q45 242 46 236 L46 232 L37 245 Q34 249 33 244 L40 232 L31 245 Q27 248 28 243 L36 230 L26 241 Q23 242 24 238 L33 225 L26 231 Q22 233 23 229 L33 219 Z','M38 221 L46 224 L45 229 M33 224 L42 228'],
    ['Thigh',124,235,'M109 196 L126 200 L142 213 L139 238 L135 266 L113 266 L105 231 L104 211 Z','M110 205 L110 226 L119 254 M136 219 L131 245 L126 259 M118 212 L125 231'],
    ['Knee',124,278,'M113 269 L135 269 L136 284 L132 290 L114 290 L110 282 Z','M117 274 L130 274 L128 282 L122 286 L116 282 Z','M114 276 L132 283 M132 276 L114 283'],
    ['Shin',122,318,'M113 293 L132 293 L134 309 L130 328 L127 346 L111 346 L107 321 L106 306 Z','M118 299 L119 320 L118 341 M128 300 L127 319 M111 308 L113 323'],
    ['Ankle',119,355,'M111 349 L127 349 L128 359 L124 363 L108 361 Z','M115 353 L124 356'],
    ['Foot',112,374,'M107 364 L125 366 L126 376 L122 380 L93 380 Q88 378 92 373 Z','M106 369 L115 374 L123 374 M99 374 L104 377']
  ];
  const palm=[
    ['Hand',143,250,'M86 157 L117 151 L146 150 L173 158 L195 167 L194 240 Q193 261 172 291 L172 328 L101 328 L99 289 Q78 262 73 223 Z',
      'M94 181 Q145 166 183 194 M87 213 Q124 199 164 215 M97 226 Q132 229 140 276 M104 292 H169 M113 301 H158'],
    ['Thumb',225,214,'M199 206 L216 192 L238 163 Q253 156 255 172 L239 207 L213 243 L196 260 Z','M224 191 L238 199 M210 210 L224 220'],
    ['Index',185,100,'M163 151 L166 87 L170 45 Q176 33 187 42 L192 58 L195 162 Z','M169 82 L189 83 M167 116 L190 117'],
    ['Middle',145,85,'M126 146 L126 76 L129 29 Q140 15 150 29 L156 62 L160 147 Z','M132 70 H151 M131 111 H154'],
    ['Ring',106,102,'M91 151 L84 72 L86 50 Q93 39 104 46 L112 70 L122 146 Z','M90 86 L109 83 M94 121 L115 118'],
    ['Little',66,139,'M61 194 L42 105 Q47 89 60 97 L74 125 L86 154 L73 209 Z','M51 128 L67 123 M56 154 L74 147']
  ];
  const sole=[
    ['Foot',148,211,'M82 130 Q107 107 141 105 L187 107 L205 126 L199 174 L181 224 L178 290 Q176 325 145 336 Q115 340 103 312 L101 266 L93 226 L77 179 Z',
      'M82 153 Q125 126 186 134 M99 186 L119 227 L118 269 M173 147 Q153 191 152 229 M112 301 Q139 321 166 298'],
    ['BigToe',184,71,'M161 98 L161 52 Q165 33 180 33 Q199 33 202 56 L199 88 L189 104 Z','M167 74 H194 M169 54 Q179 41 194 51 V61 H169 Z'],
    ['SecondToe',142,66,'M128 97 L123 43 Q134 24 147 36 L154 57 L156 100 L139 101 Z','M130 65 L150 63 M133 83 L150 81'],
    ['ThirdToe',108,75,'M103 106 L93 60 Q94 44 108 49 L119 64 L124 101 Z','M101 76 L117 73 M104 91 L120 88'],
    ['FourthToe',83,97,'M81 121 L67 85 Q71 69 84 78 L95 98 L98 111 Z','M77 101 L88 96'],
    ['LittleToe',58,121,'M59 145 L44 118 Q41 103 55 105 L67 113 L76 129 Z','M53 127 L67 120']
  ];

  function node(tag,className,text) {
    const element=document.createElement(tag);
    if (className) element.className='ppkb-'+className;
    if (text!==undefined) element.textContent=text;
    return element;
  }
  function button(label,action,className) {
    const control=node('button',className,label);
    control.type='button';
    control.addEventListener('click',action);
    return control;
  }
  function select(options,value,label) {
    const field=node('select');
    field.setAttribute('aria-label',label);
    for (const [id,name] of Object.entries(options)) field.add(new Option(name,id));
    field.value=value;
    return field;
  }
  function svg(tag,attributes) {
    const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [name,value] of Object.entries(attributes)) element.setAttribute(name,value);
    return element;
  }
  const mainPart=id=>partParent[id] || id;
  const isPosterior=id=>['upperBack','lowerBack'].includes(mainPart(id));
  const isAnterior=id=>['chest','abdomen'].includes(mainPart(id));
  const isExtremity=id=>/(Hand|Foot)$/.test(id);
  const titleOf=id=>Object.hasOwn(parts,id)?parts[id]:id;
  const injuryName=kind=>Object.hasOwn(kinds,kind)?kinds[kind]:kind;

  function mount(container,injuries=[],options={}) {
    const editable=Boolean(options.editable);
    let list=Array.isArray(injuries)?injuries.map(entry=>({...entry})):[];
    let selected=list[0]?.part || 'chest';
    let rear=isPosterior(selected);
    let zoom=null;
    const widget=node('section','widget');
    widget.setAttribute('aria-label',editable?'Редактор состояния тела':'Состояние тела');
    const bar=node('div','bar');
    const viewport=node('div','plot');
    const hoverName=node('span','hint');
    const details=node('div','details');
    const registry=node('div','registry');
    widget.append(bar,viewport,details,registry);
    container.replaceChildren(widget);
    const belonging=id=>list.filter(entry=>mainPart(entry.part)===id);
    const visibleParts=()=>new Set(list.map(entry=>entry.part));

    function emit() {
      options.onChange?.(list.map(entry=>({...entry})));
    }
    function commit() {
      render();
      emit();
    }
    function choose(id) {
      selected=id;
      const region=mainPart(id);
      if (region!==zoom) zoom=null;
      if (isAnterior(id) || isPosterior(id)) rear=isPosterior(id);
      render();
    }
    function selectFromDiagram(id) {
      const first=belonging(id)[0];
      if (!editable && !zoom && first && !list.some(entry=>entry.part===id)) choose(first.part);
      else choose(id);
    }
    function orient(backView) {
      rear=backView;
      const opposite={chest:'upperBack',upperBack:'chest',abdomen:'lowerBack',lowerBack:'abdomen'};
      if ((rear && isAnterior(selected)) || (!rear && isPosterior(selected))) selected=opposite[mainPart(selected)];
      render();
    }
    function drawBar() {
      bar.replaceChildren();
      if (zoom) {
        bar.append(button('← Всё тело',()=>{zoom=null;render();},'back'),node('span','zoom-name',titleOf(zoom)));
        return;
      }
      const views=node('div','views');
      for (const [label,backView] of [['Спереди',false],['Со спины',true]]) {
        const tab=button(label,()=>orient(backView));
        tab.setAttribute('aria-pressed',String(rear===backView));
        views.append(tab);
      }
      bar.append(views);
      const injuryCount=node('span','count',list.length?'Травмы · '+list.length:'Без травм');
      injuryCount.dataset.severity=Math.max(0,...list.map(entry=>entry.severity));
      bar.append(injuryCount);
    }
    function drawDiagram() {
      const diagram=svg('svg',{viewBox:zoom?'0 6 292 348':'0 0 292 390',role:'img',
        'aria-label':zoom?titleOf(zoom):rear?'Схема тела со спины':'Схема тела спереди'});
      // Keyboard users choose the same regions from the adjacent selector.
      const guides=svg('g',{class:'ppkb-guides'});
      if (!zoom) {
        guides.append(svg('path',{d:'M146 0 V390 M20 21 H272 M20 83 H272 M20 186 H272 M20 280 H272 M20 381 H272'}));
        for (const x of [10,282]) {
          for (let y=21;y<=381;y+=9) {
            const tick=(y-21)%45===0?8:3;
            guides.append(svg('path',{d:'M'+x+' '+y+'h'+(x<146?tick:-tick)}));
          }
        }
      }
      diagram.append(guides);
      const callouts=[];
      function shape(spec,prefix='',mirror=false) {
        const [part,x,y,outline,normal,reverse]=spec;
        const id=prefix+part;
        const conditions=zoom?list.filter(entry=>entry.part===id):belonging(id);
        const severity=Math.max(0,...conditions.map(entry=>entry.severity));
        const active=zoom?selected===id:mainPart(selected)===id;
        const group=svg('g',{'data-part':id,'data-severity':severity,'data-active':active,class:'ppkb-region'});
        if (mirror) group.setAttribute('transform','translate(292 0) scale(-1 1)');
        group.append(svg('path',{class:'ppkb-zone',d:outline}));
        group.append(svg('path',{class:'ppkb-lines',d:rear && reverse?reverse:normal}));
        if (severity) {
          const target=conditions.find(item=>item.part===selected) || conditions.find(item=>item.severity===severity);
          let [mx,my]=landmarks[target.part] || [mirror?292-x:x,y];
          if (rear && id==='head') mx=292-mx;
          callouts.push({x:mx,y:my,severity:target.severity,id:target.part,hidden:Boolean(landmarks[target.part])});
        }
        diagram.append(group);
      }
      if (zoom) {
        const hand=zoom.endsWith('Hand');
        const side=zoom.startsWith('left')?'left':'right';
        for (const detail of hand?palm:sole) shape(detail,side,side==='left');
      } else {
        for (const placement of [...core,...(rear?back:front)]) shape(placement);
        for (const limb of limbs) {
          shape(limb,rear?'left':'right');
          shape(limb,rear?'right':'left',true);
        }
      }
      for (const {x,y,severity,id,hidden} of callouts) {
        const marker=svg('g',{class:'ppkb-marker','data-severity':severity,transform:'translate('+x+' '+y+')'});
        if (hidden) marker.dataset.target=id;
        marker.append(svg('circle',{r:5.25}),svg('path',{d:'M-2.6 0 H2.6 M0 -2.6 V2.6'}));
        diagram.append(marker);
      }
      hoverName.hidden=true;
      diagram.addEventListener('pointerover',event=>{
        if (event.pointerType==='touch') return;
        const target=event.target.closest('[data-part],[data-target]');
        hoverName.hidden=!target;
        if (!target) return;
        const id=target.dataset.part || target.dataset.target;
        hoverName.textContent=titleOf(id);
        hoverName.classList.toggle('ppkb-bottom',target.getBoundingClientRect().top-viewport.getBoundingClientRect().top<65);
      });
      diagram.addEventListener('pointerleave',()=>{ hoverName.hidden=true; });
      diagram.addEventListener('click',event=>{
        const target=event.target.closest('[data-part],[data-target]');
        if (target?.dataset.target) choose(target.dataset.target);
        else if (target) selectFromDiagram(target.dataset.part);
      });
      viewport.replaceChildren(diagram,hoverName);
    }
    function choosePart() {
      const selector=node('select','part');
      selector.setAttribute('aria-label','Область тела');
      const affected=visibleParts();
      for (const [name,ids] of groups) {
        const optgroup=node('optgroup');
        optgroup.label=name;
        for (const id of ids) {
          if (!editable && partParent[id] && !isExtremity(mainPart(id)) && !affected.has(id)) continue;
          const label=zoom && partParent[id]===zoom ? parts[id].replace(/ (левой|правой) (руки|ноги)$/,'') : parts[id];
          const text=(affected.has(id)?'• ':'')+label;
          optgroup.append(new Option(text,id));
        }
        if (optgroup.children.length) selector.append(optgroup);
      }
      for (const id of affected) {
        if (!Object.hasOwn(parts,id)) selector.add(new Option(id,id));
      }
      selector.value=selected;
      selector.addEventListener('change',()=>{
        const id=selector.value;
        if (partParent[id] && isExtremity(mainPart(id))) zoom=mainPart(id);
        choose(id);
      });
      return selector;
    }
    function rowForPlayer(entry) {
      const row=node('div','symptom');
      const label=node('b','injury-name',injuryName(entry.kind));
      label.dataset.severity=entry.severity;
      row.append(label,node('span','qualitative',' · '+severityLabels[entry.severity].toLocaleLowerCase('ru')+' повреждение'));
      if (entry.note) row.append(node('p','note',entry.note));
      return row;
    }
    function injuryEditor(entry) {
      const row=node('div','condition');
      const field=select(kinds,entry.kind,'Повреждение');
      if (field.selectedIndex<0) field.add(new Option(entry.kind,entry.kind,true,true));
      field.addEventListener('change',()=>{entry.kind=field.value;drawRegistry();emit();});
      const remove=button('Убрать',()=>{
        list=list.filter(item=>item!==entry);
        commit();
      },'remove');
      remove.setAttribute('aria-label','Убрать повреждение');
      const heading=node('div','pair');
      heading.append(field,remove);
      const strength=node('div','strength');
      const degree=node('span','degree');
      const less=button('−',()=>adjust(-1)),more=button('+',()=>adjust(1));
      less.setAttribute('aria-label','Уменьшить тяжесть');
      more.setAttribute('aria-label','Увеличить тяжесть');
      function refresh() {
        less.disabled=entry.severity<=1;
        more.disabled=entry.severity>=4;
        degree.dataset.severity=entry.severity;
        degree.textContent=severityLabels[entry.severity]+' · '+entry.severity+'/4';
      }
      function adjust(delta) {
        entry.severity=Math.min(4,Math.max(1,entry.severity+delta));
        refresh();
        drawDiagram();
        drawRegistry();
        drawBar();
        emit();
      }
      refresh();
      strength.append(less,degree,more);
      const note=node('textarea','comment');
      note.setAttribute('aria-label','Примечание к повреждению');
      note.maxLength=240;
      note.rows=2;
      note.placeholder='Что ощущает конвоир';
      note.value=entry.note || '';
      note.addEventListener('input',()=>{ entry.note=note.value; emit(); });
      row.append(heading,strength,note);
      return row;
    }
    function drawDetails() {
      const controls=node('div','pair');
      controls.append(choosePart());
      const region=mainPart(selected);
      if (!zoom && isExtremity(region)) {
        const zoomIn=button('Пальцы ↗',()=>{zoom=region;render();},'magnify');
        controls.append(zoomIn);
      }
      details.replaceChildren(controls);
      const relevant=list.filter(entry=>entry.part===selected);
      if (!relevant.length) details.append(node('p','healthy','Видимых повреждений нет.'));
      for (const injury of relevant) details.append(editable?injuryEditor(injury):rowForPlayer(injury));
      if (editable) {
        const add=button('+ Добавить повреждение',()=>{
          if (list.length>=128) return;
          list.push({part:selected,kind:'bruise',severity:1,note:''});
          commit();
          details.querySelector('.ppkb-condition:last-of-type select')?.focus({preventScroll:true});
        },'add');
        add.disabled=list.length>=128;
        if (add.disabled) add.textContent='Достигнут предел в 128 повреждений';
        details.append(add);
      }
    }
    function drawRegistry() {
      registry.replaceChildren();
      registry.hidden=!list.length;
      const sorted=[...list].sort((a,b)=>b.severity-a.severity);
      for (const item of sorted) {
        const row=button('',()=>{
          const region=mainPart(item.part);
          if (isExtremity(region) && region!==item.part) zoom=region;
          choose(item.part);
          const rect=details.getBoundingClientRect();
          if (rect.top<0 || rect.top>innerHeight-100) details.scrollIntoView({block:'nearest'});
        },'item');
        row.dataset.severity=item.severity;
        row.setAttribute('aria-pressed',String(item.part===selected));
        row.append(node('span','location',titleOf(item.part)),node('span','sign',injuryName(item.kind)));
        registry.append(row);
      }
    }
    function render() {
      drawBar();
      drawDiagram();
      drawDetails();
      drawRegistry();
    }
    render();
  }

  window.PPKBody=Object.freeze({mount,parts,kinds});
})();

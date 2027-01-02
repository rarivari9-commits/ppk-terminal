// Read-only public roster card. The personal dossier and its editor stay unloaded.
(() => {
  'use strict';
  const data=window.PPKQualificationData;
  const profiles=[['player','Игрок'],['panel','Комиссия']];
  const nameOf=m=>m.callSign||m.name||'Конвоир';
  const known=n=>Number.isInteger(n)&&Math.abs(n)<=10;
  const format=n=>!known(n)?'—':n<0?'−'+(-n):n>0?'+'+n:'0';
  const at=n=>(n+10)*5+'%';
  function el(tag,css,text){
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!=null)node.textContent=text;
    return node;
  }
  function symbol(type){
    const n=el('i','cc-symbol cc-'+type);
    n.setAttribute('aria-hidden','true');
    return n;
  }
  function key([type,title]){
    const label=el('span','cc-key cc-'+type,title);
    label.prepend(symbol(type));return label;
  }
  function button(label,css,path,run){
    const b=el('button',css);
    b.type='button';b.title=label;b.setAttribute('aria-label',label);
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),d=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    d.setAttribute('d',path);svg.append(d);b.append(svg);b.onclick=run;
    return b;
  }
  function overlay(host,css){
    const dialog=el('dialog',css);
    host.append(dialog);
    let outside=false;
    const backdrop=e=>{
      const r=dialog.getBoundingClientRect();
      return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
    };
    dialog.onpointerdown=e=>{outside=backdrop(e);};
    dialog.onclick=e=>{if(outside&&backdrop(e))dialog.close();outside=false;};
    return dialog;
  }
  const closeButton=dialog=>button('Закрыть','cc-action cc-close','M5 5l14 14M19 5 5 19',()=>dialog.close());
  function enlarge(host,img){
    const zoom=overlay(host,'cc-zoom');
    zoom.setAttribute('aria-label',img.alt);
    zoom.append(closeButton(zoom),img.cloneNode());
    zoom.onclose=()=>zoom.remove();
    zoom.showModal();
  }
  function likeness(host,name,card){
    const aside=el('section','cc-likeness');
    const description=card.appearance;
    const absent=()=>{
      const empty=el('div','cc-blank','Портрет не добавлен');
      empty.setAttribute('role','img');empty.setAttribute('aria-label','Портрет не добавлен');
      return empty;
    };
    if(card.portrait?.startsWith('data:image/webp;base64,')){
      const img=el('img');
      img.alt='Портрет · '+name;img.decoding='async';
      const open=button('Увеличить портрет','cc-photo','M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',()=>enlarge(host,img));
      open.setAttribute('aria-haspopup','dialog');
      img.onerror=()=>open.replaceWith(absent());
      open.prepend(img);aside.append(open);
      img.src=card.portrait;
    }else if(!description)aside.append(absent());
    if(description){
      const copy=el('div','cc-description');
      copy.append(el('h3','cc-title','Внешность'),el('p','',description));
      aside.append(copy);
    }
    return aside;
  }

  function track(values){
    const bar=el('span','cc-track');
    bar.setAttribute('aria-hidden','true');
    const [a,b]=values;
    if(known(a)&&known(b)&&a!==b){
      const line=el('i','cc-diff');
      line.style.left=at(Math.min(a,b));line.style.width=Math.abs(a-b)*5+'%';
      bar.append(line);
    }
    values.forEach((v,i)=>{
      if(!known(v))return;
      const pin=symbol(profiles[i][0]);
      pin.style.left=at(v);bar.append(pin);
    });
    return bar;
  }
  function comparison(pair){
    const section=el('section','cc-comparison');
    const head=el('div','cc-ruler cc-head');
    const heading=el('h3','cc-title','Характеристика');
    const range=el('span','cc-range');
    range.append(el('span','','−10'),el('span','','0'),el('span','','+10'));
    range.setAttribute('aria-hidden','true');
    heading.append(range);
    section.setAttribute('aria-label','Оценки от минус десяти слева до плюс десяти справа');
    head.append(heading,...profiles.map(key));
    section.append(head);
    if(!pair.some(v=>v.scores.some(known))){
      range.remove();
      section.append(el('p','cc-note','Оценки пока не выставлены.'));
      return section;
    }
    data.scales.forEach(([left,right],i)=>{
      const row=el('div','cc-ruler cc-row');
      const values=pair.map(s=>s.scores[i]);
      row.append(el('span','cc-left',left),track(values),el('span','cc-right',right));
      values.forEach((v,j)=>{
        const [type,title]=profiles[j];
        const n=el('span','cc-score cc-'+type,format(v));
        n.title=title+' · '+(known(v)?format(v):'нет оценки');
        n.prepend(el('span','cc-sr',title+' '));
        row.append(n);
      });
      section.append(row);
    });
    const missing=pair.findIndex(s=>!s.scores.some(known));
    if(missing>=0)section.append(el('p','cc-note',missing===0?'Самооценка не заполнена.':'Комиссия пока не выставила оценки.'));
    else if(pair.some(s=>s.scores.some(v=>!known(v))))section.append(el('p','cc-note','Прочерк означает, что оценка не выставлена.'));
    return section;
  }
  function compass(pair){
    const section=el('section','cc-compass');
    section.append(el('h3','cc-title','Координаты взглядов'));
    if(!pair.some(v=>known(v.x)||known(v.y))){
      section.append(el('p','cc-note','Координаты не указаны.'));return section;
    }
    const plot=el('div','cc-plot'),grid=el('div','cc-grid'),labels=el('div','cc-coordinates');
    plot.append(el('span','','Авторитарный'),el('span','','Левый'),grid,el('span','','Правый'),el('span','','Либеральный'));
    grid.setAttribute('aria-hidden','true');
    pair.forEach(({x,y},i)=>{
      const [type]=profiles[i];
      if(known(x)&&known(y)){
        const pin=symbol(type);
        pin.style.left=at(x);pin.style.top=at(-y);grid.append(pin);
      }
      const line=el('div','cc-position cc-'+type);
      line.append(key(profiles[i]),el('span','','X '+format(x)+'   Y '+format(y)));
      labels.append(line);
    });
    section.append(plot,labels);
    return section;
  }
  function flags(pair){
    const section=el('section','cc-flags');
    const rows=data.marks.filter(m=>pair.some(s=>s.marks.includes(m.id)));
    if(!rows.length){
      section.append(el('h3','cc-title','Отметки'),el('p','cc-note','Нет отметок.'));
      return section;
    }
    const head=el('div','cc-flag-row cc-head');
    head.append(el('h3','cc-title','Отметки'),...profiles.map(key));
    section.append(head);
    for(const {id,name} of rows){
      const row=el('div','cc-flag-row');
      row.append(el('span','',name));
      pair.forEach((v,i)=>{
        const [type,title]=profiles[i],checked=v.marks.includes(id);
        const mark=el('span','cc-flag',checked?'':'—');
        if(checked)mark.append(symbol(type));
        mark.prepend(el('span','cc-sr',title+(checked?' отмечено':' нет отметки')));
        row.append(mark);
      });
      section.append(row);
    }
    return section;
  }
  function render(dialog,body,name,card){
    const pair=[card.assessment,card.commission].map(data.normalize);
    const right=el('div','cc-assessment'),lower=el('div','cc-lower');
    lower.append(compass(pair),flags(pair));
    right.append(comparison(pair),lower);
    body.replaceChildren(likeness(dialog,name,card),right);
  }

  // Keep the filtered list mounted underneath, including its focus and scroll.
  function open(root,members,index,read,done){
    const dialog=overlay(root,'crew-card');
    const head=el('div','cc-top'),identity=el('div','cc-identity');
    const title=el('h2'),meta=el('div','cc-meta'),body=el('div','cc-content');
    title.id='cc-name';dialog.setAttribute('aria-labelledby',title.id);
    identity.setAttribute('aria-live','polite');identity.append(title,meta);
    const controls=el('div','cc-controls'),number=el('span','cc-number');
    const change=step=>{index=(index+step+members.length)%members.length;load();};
    controls.append(button('Предыдущий конвоир','cc-action','M15 5l-7 7 7 7',()=>change(-1)),
      number,button('Следующий конвоир','cc-action','M9 5l7 7-7 7',()=>change(1)));
    controls.hidden=members.length<2;
    const close=closeButton(dialog);close.autofocus=true;
    head.append(identity,controls,close);
    body.tabIndex=0;
    dialog.append(head,body);
    let controller=null,stale=false;
    async function load(){
      const member=members[index],name=nameOf(member);
      // The focused zoom or retry button is about to be removed from the DOM.
      if(body.contains(document.activeElement))body.focus({preventScroll:true});
      controller?.abort();
      const request=controller=new AbortController();
      const timer=setTimeout(()=>request.abort(),15000);
      title.textContent=name;meta.textContent=[member.race,member.role].filter(Boolean).join(' · ');
      number.textContent=String(index+1).padStart(2,'0')+' / '+String(members.length).padStart(2,'0');
      const status=el('div','cc-status','Загрузка карточки…');
      status.setAttribute('role','status');
      body.replaceChildren(status);body.scrollTop=0;
      try{
        const card=await read(member.id,request.signal);
        if(request!==controller||!dialog.open)return;
        if(!card||card.id!==member.id)throw Error('Карточка недоступна.');
        render(dialog,body,name,card);
      }catch(error){
        if(request!==controller||!dialog.open)return;
        if(error.status===404){
          stale=true;status.textContent='Конвоир больше не числится в реестре.';
        }else{
          status.textContent='Не удалось загрузить карточку.';
          const retry=el('button','crew-archive','Повторить');
          retry.type='button';retry.onclick=()=>{close.focus();load();};status.append(retry);
        }
      }finally{clearTimeout(timer);}
    }
    dialog.onkeydown=event=>{
      if(event.target.closest('dialog')!==dialog||controls.hidden||event.altKey||event.metaKey||event.ctrlKey)return;
      if(['ArrowRight','ArrowLeft'].includes(event.key)){
        event.preventDefault();
        if(!event.repeat)change(event.key==='ArrowRight'?1:-1);
      }
    };
    dialog.onclose=()=>{controller?.abort();dialog.remove();done(stale);};
    dialog.showModal();load();
    return dialog;
  }
  window.PPKCrewCard=Object.freeze({open});
})();

// The submitted application stays intact. Only explicit text changes are stored
// on the live character. Load attachments for the selected account only.
(() => {
  'use strict';
  function el(tag,css,text) {
    const n=document.createElement(tag);
    if(css)n.className=css;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,run,css='small'){
    const b=el('button',css,text);b.type='button';b.onclick=run;return b;
  }
  function photo(src,title){
    if(typeof src!=='string'||!src.startsWith('data:image/webp;base64,'))return null;
    const img=Object.assign(el('img'),{src,alt:title,loading:'lazy',decoding:'async'});
    const b=button('',()=>{
      const box=el('dialog','ev-photo-view');
      box.setAttribute('aria-label',title);
      const full=img.cloneNode();full.loading='eager';
      box.append(button('Закрыть',()=>box.close()),full);
      b.parentNode.append(box);
      box.onclose=()=>box.remove();box.showModal();
    },'ev-photo');
    b.append(img);b.title='Увеличить · '+title;return b;
  }
  function mount(host,record,{request,mark,select}){
    const M=window.PPKEnrollment,Q=window.PPKQualificationData;
    const p=record.profile;
    async function read(){
      if(!record.applicationId)return draw(null);
      host.replaceChildren(el('p','muted','Открываем принятую анкету…'));
      try{
        const {application:a}=await request('/api/admin/enrollment?id='+encodeURIComponent(record.applicationId));
        if(!host.isConnected)return;
        if(!a||a.accountId!==record.accountId||a.status!=='accepted'||a.id!==record.applicationId)
          throw Error('Привязка анкеты изменилась. Обновите список персонажей.');
        draw(a);
      }catch(e){
        if(!host.isConnected)return;
        host.replaceChildren(el('p','ev-warning',e.message||'Анкета недоступна.'),button('Повторить',read));
      }
    }
    function draw(a){
      const f=M.currentForm(record,a),sc=a?.scenario,legacy=sc?.id==='legacy';
      const source=el('div','ev-source'),photoStrip=el('div','ev-photos');
      const heading=el('div','ev-source-copy');
      const portrait=photo(f.portrait,'Портрет конвоира');
      if(portrait)source.append(portrait);
      heading.append(el('div','kicker',legacy?'Анкета из архива':a?'Принятая анкета':'Лист без заявки'));
      const byline=[f.discord,legacy?'':sc?.title, ...Q.lookup(f.specialties).map(x=>x.name)].filter(Boolean);
      if(byline.length)heading.append(el('strong','',byline.join(' · ')));
      heading.append(el('p','muted',a?'Правки увидит конвоир в личном деле. Исходная анкета останется в разделе «Анкеты».':'Можно заполнить личное дело без повторной подачи анкеты.'));
      source.append(heading);
      const list=el('div','ev-parts');
      host.replaceChildren(source,list);
      function field(key,title,rows=0){
        const label=el('label','ev-field',title),control=el(rows?'textarea':'input');
        control.name=key;control.maxLength=key==='bio'?20000:M.dossierLimits[key];
        if(rows)control.rows=rows;
        control.value=f[key]??'';
        control.oninput=()=>{
          if(key==='bio')p.bio=control.value;
          else{
            p.dossier??={};
            if(control.value===(a?.form[key]??''))delete p.dossier[key];
            else p.dossier[key]=control.value;
          }
          mark();
        };
        label.append(control);return label;
      }
      function group(title,contents,open=false){
        const part=el('details','ev-chapter'),summary=el('summary','',title);
        const block=el('div','ev-content');
        part.open=open;block.append(...contents);
        part.append(summary,block);list.append(part);return part;
      }
      const core=el('div','ev-grid');
      const artificial=field('artificial','Тип искусственного');
      const race=host.parentNode.querySelector('[name=race]');
      const sync=()=>{artificial.hidden=p.race!=='Искусственный';};
      sync();race.addEventListener('input',sync);
      core.append(field('build','Телосложение'),artificial);
      const intro=[core,field('specialty','Навыки и специализация',2)];
      if(sc?.bonus&&!legacy)intro.push(el('p','muted',sc.bonus));
      intro.push(field('scenarioText','Начало пути',3));
      group('Специальность и происхождение',intro);
      group('Характер и биография',[field('character','Характер',6),field('bio','Биография',10)]);
      for(const [i,src] of (f.images||[]).entries()){
        const pic=photo(src,'Материал анкеты № '+(i+1));if(pic)photoStrip.append(pic);
      }
      group('Внешность и изображения',[field('appearance','Описание внешности и одежды',4),photoStrip]);
      group('Транспорт и техника',[field('equipment','Машины, оборудование и груз вне рюкзака',8),
        el('p','muted','Описание не меняет вес, баланс и содержимое инвентаря.'),button('Открыть инвентарь',()=>select('inventory'))]);
      group('Дополнительно',[field('extra','Особенности и заметки',5),field('quotes','Цитаты',4),field('music','Музыкальная тема',2)]);
      if(a){
        const results=el('div','ev-results');
        const scores=group('Оценки и документы',[results]);
        if(Q.complete(f.assessment)){
          scores.ontoggle=()=>{
            if(scores.open&&!results.childElementCount)window.PPKQualifications.compare(results,f.assessment,Q.complete(a.commission)?a.commission:null);
          };
        }else results.append(el('p','muted','Оценки в исходной анкете не указаны.'));
        if(a.comment)scores.lastChild.append(el('p','app-text',a.comment));
      }
    }
    read();
  }
  window.PPKPersonFile=Object.freeze({mount});
})();

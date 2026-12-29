// The archive is a reference. Only the separate GM offers can debit a wallet.
(() => {
  'use strict';
  const levels=['В избытке','В наличии','Мало','Дефицит','Нет сведений'];
  const norm=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  const collator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'});
  const talon=new Intl.PluralRules('ru');
  const units={'уп.':'упаковку','компл.':'комплект','касс.':'кассету','пач.':'пачку','ящ.':'ящик','кан.':'канистру','шт.':'штуку',туба:'тубу',бухта:'бухту',пара:'пару'};
  function quote(g,region){
    if(!g.estimate||region.level===4)return 'По договорённости';
    const amount=Math.max(1,Math.round(g.estimate*(region.mult??1)));
    const word=({one:'талон',few:'талона',many:'талонов'})[talon.select(amount)];
    return '≈ '+amount+' '+word+' '+g.talons[0];
  }
  function mount(root,state,{el,button}){
    const db=window.PPKCatalog;
    // Keep hidden groups out of the results, keyboard navigation and counts.
    const groups=Object.entries(db.types).filter(([id])=>id!=='ТР'&&id!=='ВО');
    const groupRank=new Map(groups.map(([id],i)=>[id,i]));
    const all=db.goods.filter(g=>groupRank.has(g.type));
    const index=new Map(all.map(g=>[g,norm([g.name,g.companyName,g.company,g.line,g.summary,g.where,g.type,db.types[g.type],...g.aliases,...g.tags].join(' '))]));
    const portrait=matchMedia('(max-width:680px)');
    root.classList.add('trade-index');
    const shelf=el('section','goods-shelf'),tools=el('div','goods-tools'),list=el('div','goods-list');
    const search=el('input'),status=el('span','goods-count'),bar=el('div','goods-bar');
    const detail=el('section','goods-detail'),nav=el('div','goods-nav'),facts=el('div','goods-facts');
    const empty=el('div','goods-empty'),clear=button('Сбросить фильтры',reset,'goods-clear');
    const prev=button('←',()=>move(-1)),next=button('→',()=>move(1)),counter=el('span');
    const up=button('‹ К товарам',()=>{mode(false);active?.focus({preventScroll:true});});
    const viewer=window.PPKShowcase.mount(detail);
    let shown=[],active,frame=0,destroyed=false;
    const queue=new Set();
    function paintThumb(){
      frame=0;
      if(destroyed||!queue.size)return;
      if(!window.PPKMatrix.moving){
        const thumb=queue.values().next().value;
        queue.delete(thumb);
        if(thumb.isConnected){
          observer.unobserve(thumb);
          window.PPKShowcase.miniature(thumb,thumb.product);
        }
      }
      if(queue.size)frame=requestAnimationFrame(paintThumb);
    }
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting)queue.add(entry.target);
        else queue.delete(entry.target);
      }
      if(!frame&&queue.size)frame=requestAnimationFrame(paintThumb);
    },{root:list,rootMargin:'75px 0px'});
    function select(key,label,options,cls){
      const field=el('select',cls);
      field.setAttribute('aria-label',label);field.title=label;
      for(const [id,name] of options)field.add(new Option(name,id));
      field.value=state[key];
      field.onchange=()=>{
        state[key]=field.value;
        show(key==='place');
        if(key==='place'&&field.isConnected)field.focus({preventScroll:true});
      };
      return field;
    }
    search.type='search';search.placeholder='Поиск по каталогу';
    search.value=state.find;search.setAttribute('aria-label','Поиск товара');
    search.oninput=()=>{state.find=search.value;show();};
    const category=select('type','Группа товаров',[['','Все группы'],...groups],'goods-group');
    const order=select('order','Порядок товаров',[
      ['archive','Архив'],['group','Группы'],['name','Название'],['supply','Наличие']
    ],'goods-order');
    const supply=select('supply','Наличие',[['','Любое наличие'],...Object.entries(levels)],'goods-supply');
    const place=select('place','Аванпост',Object.entries(db.places),'goods-place');
    const market=el('label','goods-market');
    market.append(el('span','','Аванпост'),place);
    status.setAttribute('role','status');
    list.setAttribute('aria-label','Товары');list.setAttribute('role','group');
    detail.setAttribute('aria-label','Карточка товара');
    prev.setAttribute('aria-label','Предыдущий товар');next.setAttribute('aria-label','Следующий товар');
    nav.append(up,counter,prev,next);
    detail.prepend(nav);detail.append(facts);
    tools.append(search,category,order);
    bar.append(status,supply,clear);
    shelf.append(tools,bar,list);
    empty.append(el('p','','Нет подходящих товаров.'),button('Показать все',reset,'goods-clear'));
    root.append(shelf,detail,empty);
    function reset(){
      state.find=search.value=state.type=category.value=state.supply=supply.value='';
      state.order=order.value='archive';show();search.focus();
    }
    function mode(detailOnly){
      state.detail=!!detailOnly;
      root.classList.toggle('show-item',state.detail);
    }
    function move(step){
      if(shown.length<2)return;
      const i=shown.findIndex(g=>g.id===state.item);
      pick((i+step+shown.length)%shown.length,true);
    }
    function pick(i,open=false,keepScroll=false){
      const g=shown[i];if(!g)return;
      if(active){active.removeAttribute('aria-current');active.tabIndex=-1;}
      active=list.children[i];active.setAttribute('aria-current','true');active.tabIndex=0;
      state.item=g.id;
      const region=g.market[state.place];
      counter.textContent=(i+1)+' / '+shown.length;
      prev.disabled=next.disabled=shown.length<2;
      if(open&&portrait.matches)mode(true);
      const header=el('div','goods-heading');
      const code=el('small','goods-code',db.types[g.type]+'  /  '+g.rarity);
      const name=el('h2','',g.name);
      const byline=el('div','goods-brand',[g.companyName||g.company,g.line].filter(v=>v&&v!==g.name).join(' · '));
      header.append(code,name,byline);
      const model=window.PPKInventoryModel,lot=model.getTrade(g.id);
      if(lot){
        const bin=model.kitOf(lot);
        const kg=lot.grams<1000?lot.grams+' г':(lot.grams/1000).toLocaleString('ru')+' кг';
        const volume=lot.ml<1000?lot.ml+' мл':(lot.ml/1000).toLocaleString('ru')+' л';
        header.append(el('div','goods-brand',kg+' · '+volume+' · '+lot.w+'×'+lot.h+' яч.'+(bin?' · внутри '+bin.cols+'×'+bin.rows:'')));
      }
      const availability=el('span','goods-level',levels[region.level]);
      availability.dataset.level=region.level;
      const value=el('div','goods-cost'),amount=el('strong','',quote(g,region));
      const basis=el('small','','Ориентир за '+(units[g.unit]||g.unit));
      value.append(basis,amount,availability);
      const notes=el('details','goods-more'),summary=el('summary','','Справка об обмене');
      const accepted=g.talons.map(code=>code+' · '+db.types[code]).join('   /   ');
      notes.append(summary,el('p','',accepted),el('p','','Где искать — '+g.where));
      if(g.note)notes.append(el('p','',g.note));
      const bin=model.kitOf(lot);
      if(bin?.stock.length)notes.append(el('p','','В комплекте — '+bin.stock.map(i=>i.name+(i.qty>1?' ×'+i.qty:'')).join(', ')+'.'));
      const scroll=keepScroll?[facts.scrollTop,detail.scrollTop]:[0,0];
      facts.replaceChildren(header,el('p','goods-description',g.summary),market,value,el('p','goods-exchange',region.exchange),notes);
      [facts.scrollTop,detail.scrollTop]=scroll;
      viewer.select(g);
      if(open){
        if(portrait.matches)up.focus({preventScroll:true});
        else active.scrollIntoView({block:'nearest'});
      }
    }
    function show(keepScroll=false){
      const pos=keepScroll?state.scroll:0;
      const words=norm(state.find).split(/\s+/);
      shown=all.filter(g=>(!state.type||state.type===g.type)&&
        (!state.supply||Number(state.supply)===g.market[state.place].level)&&words.every(w=>index.get(g).includes(w)));
      if(state.order==='group')shown.sort((a,b)=>groupRank.get(a.type)-groupRank.get(b.type));
      if(state.order==='name')shown.sort((a,b)=>collator.compare(a.name,b.name));
      if(state.order==='supply')shown.sort((a,b)=>a.market[state.place].level-b.market[state.place].level);
      clear.hidden=!(state.find||state.type||state.supply||state.order!=='archive');
      status.textContent=shown.length+' / '+all.length;
      observer.disconnect();queue.clear();list.replaceChildren();active=null;
      detail.hidden=!shown.length;empty.hidden=!!shown.length;
      if(!shown.length){
        mode(false);
        list.append(el('p','goods-no-match','Ничего не найдено. Измените запрос или сбросьте фильтры.'));
        return;
      }
      const frag=document.createDocumentFragment();
      shown.forEach((g,i)=>{
        const row=button('',()=>pick(i,true),'goods-row'),thumb=el('canvas'),text=el('span');
        row.tabIndex=-1;
        thumb.setAttribute('aria-hidden','true');thumb.product=g;
        const sub=g.companyName&&g.companyName!==g.name?g.companyName:g.line;
        text.append(el('strong','',g.name),el('small','',state.type?sub:[g.type,sub].filter(Boolean).join('  ·  ')));
        const mark=el('i','goods-mark');mark.dataset.level=g.market[state.place].level;
        mark.title=levels[mark.dataset.level];mark.setAttribute('aria-hidden','true');
        row.append(thumb,text,mark);frag.append(row);observer.observe(thumb);
      });
      list.append(frag);
      const current=Math.max(0,shown.findIndex(g=>g.id===state.item));
      pick(current,false,keepScroll);
      list.scrollTop=pos;
      if(!keepScroll||state.order==='supply')active.scrollIntoView({block:'nearest'});
    }
    list.onscroll=()=>state.scroll=list.scrollTop;
    list.onkeydown=e=>{
      if(!active||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      const i=Array.prototype.indexOf.call(list.children,active);
      const k={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:shown.length-1}[e.key];
      if(!Number.isInteger(k))return;
      e.preventDefault();
      pick(Math.min(shown.length-1,Math.max(0,k)));
      active.focus({preventScroll:true});active.scrollIntoView({block:'nearest'});
    };
    root.onkeydown=e=>{
      if(e.key==='Escape'&&portrait.matches&&state.detail){
        e.stopPropagation();mode(false);active?.focus();
      }
    };
    mode(state.detail);show(true);
    return {destroy(){
      destroyed=true;observer.disconnect();cancelAnimationFrame(frame);queue.clear();
      if(list.clientHeight)state.scroll=list.scrollTop;
      viewer.destroy();
    }};
  }
  window.PPKStock=Object.freeze({mount});
})();

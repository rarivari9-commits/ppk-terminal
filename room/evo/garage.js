// Initial loadouts are projections of the checked vehicles. Keep cargo separate
// from worn equipment. No player-supplied cargo, paint or modules are persisted.
(() => {
  'use strict';
  const blueprints={
    vehicle:['Автомобиль','Багажник',8,4,'M1 11h2l2-4h3l3-4h11l3 5h4l2 3v3h-3v-2h-5v2H10v-2H5v2H1ZM10 7h5V5h-3ZM17 5v2h5l-1-2Z M6 13h3v3H6ZM24 13h3v3h-3Z'],
    trailer:['Прицеп','Грузовая платформа',10,6,'M1 12h4V4h26v10h-5v-2H15v2H5v-1H1ZM7 6v5h22V6ZM16 13h4v3h-4ZM21 13h4v3h-4Z'],
    trawler:['Тральщик','Кормовой отсек',12,6,'M1 12h30l-3 4H4ZM5 11V4h13v6h2V6h6l4 4v1ZM7 6v3h9V6ZM21 8v2h6l-2-2Z'],
    titan:['Титан','Транспортная кассета',8,6,'M11 1h10v2h4v7h-3V6h-2v4h2v4h3v2h-6v-4h-2V9h-2v3h-2v4H7v-2h3v-4h2V6h-2v4H7V3h4ZM13 3v3h6V3Z']
  };
  // Attachment sockets belong to the unit, independently of its cargo grid.
  function frame(kind,model){
    const sockets=kind==='weapon'?['receiver','barrel','stock','sight','grip']:['chassis','drive','cabin','cargo','aux'];
    return {version:1,kind,model,finish:null,parts:Object.fromEntries(sockets.map(k=>[k,null]))};
  }
  function fleet(marks=[]){
    return Object.entries(blueprints).filter(([id])=>marks.includes(id)).map(([id,[name,label,w,h,icon]])=>({
      ...frame('transport',id),name,icon,inventory:{label,w,h,items:[]}
    }));
  }
  function node(tag,cls,text){
    const n=document.createElement(tag);n.className=cls;
    if(text!=null)n.textContent=text;return n;
  }
  function mount(host,marks){
    const units=fleet(marks),open=host.querySelector('details[open]')?.dataset.model;
    host.replaceChildren();host.hidden=!units.length;
    if(!units.length)return;
    const strip=node('div','g31-bays');
    for(const unit of units){
      const {label,w,h,items}=unit.inventory;
      const dock=node('details','g31-bay'),head=node('summary',''),data=node('div','g31-grid');
      dock.dataset.model=unit.model;
      if(unit.model===open)dock.open=true;
      const icon=node('span','g31-icon');
      icon.setAttribute('aria-hidden','true');
      icon.innerHTML='<svg viewBox="0 0 32 18" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="'+unit.icon+'"/></svg>';
      head.append(icon,node('b','',unit.name),node('span','g31-view','Инвентарь'));
      const contents=node('section','g31-panel'),caption=node('div','g31-caption');
      caption.append(node('b','',label),node('span','',w+' × '+h+'   /   '+items.length+' из '+(w*h)));
      data.style.setProperty('--across',w);data.style.setProperty('--down',h);
      data.setAttribute('aria-label',label+' пуст');
      contents.append(caption,data,node('small','','Отсек пуст. Размер предварительный. Груз учитывается отдельно от снаряжения конвоира.'));
      dock.append(head,contents);strip.append(dock);
      head.addEventListener('click',()=>globalThis.EvoCue?.('select'));
    }
    host.append(strip);
  }
  globalThis.PPKGarage=Object.freeze({mount,fleet,frame});
})();

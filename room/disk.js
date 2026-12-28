// The drive belongs to the desk. A reader can ask for another volume,
// but never mounts it from the keyboard inside the terminal.
(() => {
  'use strict';
  const bridge=window.PPKViadeylBridge, disks=window.PPKRecords.disks;
  const panel=document.createElement('dialog');
  panel.id='disk-panel';
  panel.setAttribute('aria-labelledby','disk-title');
  panel.innerHTML='<header><div><small>ВИАДЕИЛ &nbsp;/&nbsp; ДИСКОВОД А</small><h2 id="disk-title">Выберите дискету</h2></div><button type="button" aria-label="Закрыть">×</button></header><div class="disk-set"></div><footer>После замены откройте экран терминала. Закладки хранятся отдельно для каждой дискеты.</footer>';
  const list=panel.querySelector('.disk-set');
  const label={atlas:'Карта и поселения',industry:'Талоны и торговля',bestiary:'Айсум и монстры'};
  const shortcut=document.createElement('button');
  shortcut.className='drive-shortcut';shortcut.type='button';
  shortcut.setAttribute('aria-keyshortcuts','F2');
  shortcut.textContent='Дискеты Виадеила · F2';
  document.getElementById('scene-container').append(shortcut);
  document.body.append(panel);
  const atDesk=()=>window.roomGame&&!window.roomGame.blocked()&&!bridge.active&&
    !document.body.classList.contains('camera-travel')&&!window.PPKCabinet?.isOpen()&&!window.roomScene?.getBay?.();
  function activate(){
    if(atDesk())window.roomGame.activate('floppy');
  }
  shortcut.onclick=activate;
  window.addEventListener('keydown',event=>{
    if(event.key!=='F2'||event.ctrlKey||event.metaKey||event.altKey||event.repeat||!atDesk())return;
    if(event.target.closest?.('input,textarea,select,dialog,[contenteditable=true]'))return;
    event.preventDefault();activate();
  });
  for(const [index,[id,name]] of Object.entries(disks).entries()){
    const item=document.createElement('button');
    item.type='button';item.dataset.disk=id;
    item.innerHTML='<span class="disk-shell" aria-hidden="true"><i></i><b>0'+(index+1)+'</b></span><span class="disk-descr"><strong></strong><span></span><small></small></span>';
    item.querySelector('strong').textContent=name;
    item.querySelector('.disk-descr span').textContent=label[id];
    item.onclick=()=>{
      if(!panel.open||bridge.active)return;
      if(bridge.disk!==id){
        try{localStorage.setItem('ppk.viadeyl.disk.v1',id);}catch{}
        window.dispatchEvent(new CustomEvent('ppk:disk-change',{detail:{id}}));
        window.roomSound?.play('click');
      }
      panel.close();
    };
    list.append(item);
  }
  panel.querySelector('header button').onclick=()=>panel.close();
  panel.addEventListener('click',event=>{if(event.target===panel)panel.close();});
  window.addEventListener('ppk:disk-open',()=>{
    if(!atDesk())return;
    for(const item of list.children){
      const inDrive=item.dataset.disk===bridge.disk;
      item.setAttribute('aria-pressed',String(inDrive));
      item.querySelector('small').textContent=inDrive?'В дисководе':'Вставить →';
    }
    panel.showModal();
    list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  });
})();

(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const local=document.querySelector('.drive .local');
  // Storage is partitioned by top-level site. Open the real first-party address
  // from the room instead of promising offline access to a third-party iframe.
  if(parent!==window){
    const link=document.createElement('a');
    link.className='local';link.href=new URL('./',location.href);
    link.target='_blank';link.rel='noopener';link.textContent='Офлайн ↗';
    link.setAttribute('aria-label','Открыть отдельно и сохранить Виадеил без сети');
    link.title='Открыть отдельно для работы без сети';
    local.replaceWith(link);
    return;
  }
  const button=document.createElement('button');
  button.id='offline-status';button.type='button';button.className='local';
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','offline-panel');
  local.replaceWith(button);
  const sw=navigator.serviceWorker, panel=$('offline-panel'), retry=$('offline-refresh');
  const install=$('offline-install'), meter=$('offline-meter');
  const supported=!!(isSecureContext&&sw&&window.caches);
  const states={
    checking:['Подготовка','Проверяем локальную копию','При первом запуске дождитесь сохранения всех дискет и изображений.'],
    saving:['Сохранение','Сохраняются изображения','Оставьте терминал открытым до завершения загрузки.'],
    ready:['Сохранено','Готово к работе без сети','Доступны все опубликованные дискеты, статьи и изображения.'],
    offline:['Без сети','Открыта локальная копия','После восстановления связи терминал проверит обновления.'],
    partial:['Не всё сохранено','Загрузка не завершена','Часть изображений ещё недоступна без сети. Терминал повторит загрузку автоматически.'],
    disconnected:['Нет связи','Нет связи с архивом','Полная копия пока не сохранена. Откройте терминал при наличии сети.'],
    quota:['Мало места','Недостаточно места','Освободите место на устройстве и повторите обновление.'],
    error:['Сбой записи','Не удалось сохранить копию','Проверьте доступ к хранилищу браузера и повторите попытку.'],
    unavailable:['Только онлайн','Сохранение недоступно','Откройте адрес терминала по HTTPS в обычной вкладке браузера с поддержкой автономных приложений.']
  };
  let current={stage:'checking'},registration,refresh,prompt,attempt=0,timer;
  function show(info){
    if(!states[info.stage])return;
    current=info;
    const {stage,saved,count,volumes,done,total}=info;
    const [label,caption,detail]=states[stage];
    const note=stage==='saving'?done+' / '+total:label;
    button.textContent=note;
    button.dataset.stage=stage;
    button.setAttribute('aria-label','Локальная копия. '+caption);
    button.title=caption;
    $('offline-caption').textContent=caption;
    $('offline-detail').textContent=detail;
    $('offline-totals').hidden=!Number.isInteger(count);
    $('offline-volumes').textContent=volumes??'';
    $('offline-records').textContent=count??'';
    $('offline-pictures').textContent=done+' / '+total;
    meter.hidden=stage!=='saving'&&stage!=='partial';
    meter.max=total||1;meter.value=done||0;
    $('offline-date').hidden=!saved;
    if(saved)$('offline-date').textContent='Последняя полная копия — '+new Date(saved).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
    retry.disabled=!navigator.onLine||stage==='saving'||stage==='checking';
    retry.hidden=!supported;
    $('offline-hint').hidden=!supported||matchMedia('(display-mode: standalone)').matches;
    clearTimeout(timer);
    if(['partial','disconnected','error'].includes(stage)&&navigator.onLine){
      timer=setTimeout(()=>{if(!document.hidden)check();},Math.min(120000,10000*2**Math.min(4,attempt++)));
    }else if(stage==='ready')attempt=0;
  }
  function disconnected(){
    if(current.stage==='partial'||current.stage==='quota')show(current);
    else if(current.saved)show({...current,stage:'offline'});
    else show({...current,stage:'disconnected'});
  }
  show({stage:supported?'checking':'unavailable'});
  button.onclick=()=>panel.showModal();
  $('offline-close').onclick=()=>panel.close();
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
  };
  addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();prompt=e;install.hidden=false;
  });
  install.onclick=async()=>{
    if(!prompt)return;
    const request=prompt;install.hidden=true;prompt=null;
    await request.prompt();
  };
  async function restore(apply){
    if(!supported)return;
    try{
      const cache=await caches.open('ppk-viadeyl-public-v1');
      const data=await cache.match(new URL('./.public-edition',location.href));
      if(!data)return;
      const {current:complete,pending}=await data.json();
      const edition=complete||pending;
      if(!edition)return;
      apply(edition.records,edition.hiddenIds);
      const keys=new Set((await cache.keys()).map(r=>r.url));
      const {urls,volumes,count,saved}=pending||edition;
      const done=urls.filter(url=>keys.has(url)).length;
      if(!['checking','disconnected'].includes(current.stage))return;
      show({stage:pending||done!==urls.length?'partial':navigator.onLine&&current.stage==='checking'?'ready':'offline',
        saved:saved||complete?.saved,volumes,count,total:urls.length,done});
    }catch{ /* The public feed can repair an unreadable copy. */ }
  }
  async function check(){
    if(!registration||!sw.controller){await register();return;}
    if(!navigator.onLine){disconnected();return;}
    await refresh?.();
  }
  async function register(){
    try{
      registration=await sw.register('./offline-worker.js',{scope:'./',updateViaCache:'none'});
      const worker=registration.installing;
      if(worker)worker.addEventListener('statechange',()=>{
        if(worker.state==='redundant'&&!sw.controller)show({stage:'error'});
      });
      if(sw.controller&&current.stage==='error')await refresh?.();
    }catch{if(!sw.controller)show({stage:'error'});}
  }
  function start(fn){
    if(!supported)return;
    refresh=fn;
    sw.addEventListener('message',e=>{
      if(e.source!==sw.controller||e.data?.type!=='ppk:offline')return;
      if(e.data.stage==='disconnected')disconnected();
      else if(e.data.stage==='ready'&&!navigator.onLine)show({...e.data,stage:'offline'});
      else show(e.data);
    });
    sw.addEventListener('controllerchange',()=>{
      // The first GET may have preceded installation. Make one controlled GET.
      refresh?.(true);
    });
    addEventListener('offline',()=>{ if(current.stage!=='saving')disconnected(); });
    addEventListener('online',()=>{
      if(!registration)register();else registration.update().catch(()=>{});
      retry.disabled=false;
    });
    retry.onclick=()=>{
      attempt=0;
      registration?.update().catch(()=>{});
      check();
    };
    register();
  }
  window.PPKOffline={restore,start};
})();

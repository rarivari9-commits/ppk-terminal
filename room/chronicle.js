// Player and GM share a viewer. The manifest and every part require the same
// edition version. A preview never changes publication state or uses a public URL.
(() => {
  'use strict';
  let active=null,proof=null;
  // Keep at most one compressed proof in the authenticated tab's memory.
  // A fresh manifest is still required on every preview, including reopens.
  const workspace=document.getElementById('workspace');
  if(workspace)new MutationObserver(()=>{
    if(workspace.hidden){proof=null;if(active?.admin)active.stop()}
  }).observe(workspace,{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('pagehide',()=>{proof=null});
  function node(tag,cls,text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  function unpack(s) {
    if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);
    const raw=atob(s),arr=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
    return arr;
  }
  async function digest(data){
    const hash=await crypto.subtle.digest('SHA-256',data);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function stitch(source,copy) {
    const marker='__PPK_COPY_V1__';
    if(!source.includes(marker))throw Error('Неизвестный формат издания.');
    // User-entered text is only JSON data, even when it contains HTML/script tags.
    const raw=JSON.stringify(copy).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
    return source.replace(marker,()=>raw);
  }
  async function open(doc,options={}){
    active?.stop();
    const admin=options.admin===true,manual=options.request;
    const channel=admin?null:window.PPKPrivateAPI?.forRole('guest');
    const url=(admin?'/api/admin/':'')+'evo/edition?id='+encodeURIComponent(doc.id)+'&v='+encodeURIComponent(doc.version);
    const dialog=node('dialog','ppk-edition');
    dialog.setAttribute('aria-label',(admin?'Предпросмотр · ':'')+doc.title);
    const back=node('button','ppk-leave','←');
    back.type='button';back.title=admin?'К редактору':'К архиву';back.setAttribute('aria-label',back.title);
    const intro=node('div','ppk-opening');
    const image=node('img','ppk-symbol');image.alt='';
    if(/^data:image\/webp;base64,/.test(doc.story.cover))image.src=doc.story.cover;
    const meter=node('progress','ppk-fill');meter.max=1;meter.value=0;
    meter.setAttribute('aria-label','Загрузка издания');
    const status=node('span','ppk-state','Открываем архив…');status.setAttribute('role','status');
    intro.append(image,node('strong','ppk-name',doc.story.name),node('span','ppk-sub',doc.title),meter,status);
    dialog.append(intro,back);
    const prior=document.activeElement,controller=new AbortController(),signal=controller.signal;
    let frame,objectURL,watch;
    const current={admin,id:doc.id,version:doc.version,stop};
    active=current;
    function cleanup(){
      clearTimeout(watch);
      frame?.remove();frame=null;
      if(objectURL)URL.revokeObjectURL(objectURL);
      objectURL=null;controller.abort();
    }
    function stop(){
      if(active!==current)return;
      active=null;cleanup();dialog.close();dialog.remove();
      if(prior?.isConnected)prior.focus({preventScroll:true});
    }
    function error(e){
      if(signal.aborted||active!==current)return;
      cleanup();meter.remove();
      status.textContent=e.status===404?'Запись недоступна. Обновите список архива.':
        e.status===401||e.status===403?'Войдите в панель заново.':
        'Не удалось прочитать издание. Проверьте подключение и повторите попытку.';
      if(e.status!==404&&e.status!==401&&e.status!==403){
        const retry=node('button','ppk-try','Повторить');
        retry.onclick=()=>{stop();open(doc,options)};intro.append(retry);
      }
    }
    function message(e){
      if(!frame||e.source!==frame.contentWindow||e.origin!=='null')return;
      if(e.data==='ppk-edition:close')stop();
      if(e.data!=='ppk-edition:ready')return;
      clearTimeout(watch);dialog.classList.add('ppk-ready');intro.remove();
      frame.focus();
      URL.revokeObjectURL(objectURL);objectURL=null;
    }
    dialog.oncancel=e=>{e.preventDefault();stop()};
    dialog.onclose=stop;back.onclick=stop;
    document.body.append(dialog);dialog.showModal();
    window.addEventListener('message',message,{signal});
    window.addEventListener('pagehide',stop,{signal});
    async function read(suffix=''){
      if(signal.aborted)throw new DOMException('Closed','AbortError');
      let timer;
      try{
        return await Promise.race([
          admin?manual(url+suffix):channel.request(url+suffix,{signal}),
          new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timeout')),45000)})
        ]);
      }finally{clearTimeout(timer)}
    }
    try{
      const meta=await read();
      if(signal.aborted)return;
      const {parts,bytes,sha256}=meta;
      if(!Number.isInteger(parts)||parts<1||parts>128||!Number.isSafeInteger(bytes)||bytes<1||bytes>180000000)throw Error('Invalid manifest');
      const packets=new Array(parts);
      let index=0,received=0;
      async function take(){
        while(index<parts&&!signal.aborted){
          const number=index++;
          const packet=await read('&part='+number);
          if(signal.aborted)return;
          if(packet.part!==number||!packet.data)throw Error('Missing part');
          packets[number]=unpack(packet.data);
          received+=packets[number].byteLength;
          meter.value=Math.min(.94,received/bytes*.94);
          status.textContent='Загрузка · '+Math.round(meter.value*100)+' %';
        }
      }
      let pack=admin&&proof?.sha256===sha256&&proof.id===doc.id?proof.pack:null;
      if(!pack)await Promise.all(Array.from({length:Math.min(3,parts)},take));
      if(signal.aborted)return;
      status.textContent='Подготовка издания…';
      if(!pack){
        pack=new Blob(packets);packets.length=0;
        if(received!==bytes||await digest(await pack.arrayBuffer())!==sha256)throw Error('Damaged edition');
        if(signal.aborted)return;
        if(admin)proof={sha256,id:doc.id,pack};
      }
      meter.value=.97;
      const template=await new Response(pack.stream().pipeThrough(new DecompressionStream('gzip'))).text();
      if(signal.aborted)return;
      const copy=admin?{title:doc.title,season:doc.season,story:doc.story}:meta.copy;
      meter.value=1;
      objectURL=URL.createObjectURL(new Blob([stitch(template,copy)],{type:'text/html;charset=utf-8'}));
      frame=node('iframe','ppk-stage');
      frame.title=doc.title;
      frame.setAttribute('sandbox','allow-scripts');
      frame.setAttribute('allow','autoplay; fullscreen');
      frame.referrerPolicy='no-referrer';
      frame.src=objectURL;
      frame.onerror=()=>error(Error('Player failed'));
      watch=setTimeout(()=>error(Error('Player timeout')),40000);
      dialog.prepend(frame);
    }catch(e){error(e)}
  }
  function sync(records){
    if(active&&!active.admin&&!records.some(d=>d.id===active.id&&d.story&&d.version===active.version))active.stop();
  }
  window.PPKChronicle=Object.freeze({open,sync});
})();

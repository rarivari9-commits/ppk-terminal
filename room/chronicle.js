// The shelf and the private proof use the same sandbox. Visibility is rechecked
// before every open, including a cache hit. No HTML or plates go to storage.
(() => {
  'use strict';
  let active=null,proof=null,warm=null;
  const workspace=document.getElementById('workspace');
  // Identity, not a mutable name, selects the entrance. Other books never inherit fire.
  const entrances=new Map([['39a3a0b4-46f5-4b40-b91e-24f89096c2b5','fire']]);
  // Only this known, immutable build exposes feedPack/feedAudio. A replacement
  // automatically uses the complete-file loader until it has its own verified split.
  const serial={
    hash:'db831fea3d90516cd003d15bd709c5cb509237edfe0a1e852e44dece8d4a268c',
    head:'18c3ae4ee3c3f0d2cdcf8d9733b6c3d16badd51c8a37330c03aa95256d18ba91',
    bytes:4294708,packs:65
  };
  function forget(admin){
    if(warm?.admin===admin){warm.controller.abort();warm=null}
    if(proof?.admin===admin)proof=null;
    if(active?.admin===admin)active.stop();
  }
  if(workspace)new MutationObserver(()=>{
    if(workspace.hidden)forget(true);
  }).observe(workspace,{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('pagehide',()=>{forget(true);forget(false)});
  function node(tag,cls,text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  async function digest(data){
    const hash=await crypto.subtle.digest('SHA-256',data);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function stitch(source,copy) {
    const marker='__PPK_COPY_V1__';
    if(!source.includes(marker))throw Error('Неизвестный формат издания.');
    const raw=JSON.stringify(copy).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
    return source.replace(marker,()=>raw);
  }
  function transport(doc,options,signal){
    const admin=options.admin===true,manual=options.request;
    const channel=admin?null:window.PPKPrivateAPI?.forRole('guest');
    const url=(admin?'/api/admin/':'')+'evo/edition?id='+encodeURIComponent(doc.id)+'&v='+encodeURIComponent(doc.version);
    return async function read(part){
      if(signal.aborted)throw new DOMException('Closed','AbortError');
      const path=url+(part===undefined?'':'&part='+part+'&format=bin');
      const ctl=new AbortController(),cancel=()=>ctl.abort();
      signal.addEventListener('abort',cancel,{once:true});
      const timer=setTimeout(cancel,45000);
      try{
        const reply=await (admin?manual(path,undefined,undefined,undefined,ctl.signal):channel.request(path,{signal:ctl.signal}));
        if(part===undefined)return reply;
        if(reply instanceof ArrayBuffer&&reply.byteLength)return new Uint8Array(reply);
        // Older endpoints return a JSON envelope.
        if(reply?.part!==part||!reply.data)throw Error('Missing part');
        if(Uint8Array.fromBase64)return Uint8Array.fromBase64(reply.data);
        const raw=atob(reply.data),buf=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
        return buf;
      }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
    }
  }
  const matches=(a,b)=>a?.id===b.id&&a.version===b.version;
  function prepare(doc,options={}){
    const admin=options.admin===true;
    if(active||navigator.connection?.saveData||document.hidden||!doc.story||
       !entrances.has(doc.id)||matches(proof,doc)&&proof.admin===admin||
       matches(warm,doc)&&warm.admin===admin||admin&&workspace?.hidden)return;
    warm?.controller.abort();
    const controller=new AbortController(),read=transport(doc,options,controller.signal);
    // Speculate only on a deliberate hover/focus. Never download the book on a shelf visit.
    const entry=warm={admin,id:doc.id,version:doc.version,controller,parts:[]};
    entry.parts=[0,1].map(n=>read(n).catch(()=>null));
    setTimeout(()=>{if(warm===entry){warm=null;controller.abort()}},35000);
  }
  function bind(book,getDoc,options={}){
    let timer;
    function later(){clearTimeout(timer);timer=setTimeout(()=>{if(book.isConnected)prepare(getDoc(),options)},230)}
    const clear=()=>clearTimeout(timer);
    book.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')later()});
    book.addEventListener('focusin',later);
    for(const ev of ['pointerleave','focusout','click'])book.addEventListener(ev,clear);
  }
  // The compressed tail isn't present yet. Stop at the agreed byte boundary
  // instead of closing a truncated gzip stream and ignoring a checksum error.
  async function firstPage(a,b){
    const input=new ReadableStream({start(c){c.enqueue(a);c.enqueue(b)}});
    const reader=input.pipeThrough(new DecompressionStream('gzip')).getReader();
    const head=new Uint8Array(serial.bytes);
    const timeout=setTimeout(()=>reader.cancel(),10000);
    try{
      let i=0;
      while(i<head.length){
        const {value,done}=await reader.read();
        if(done)throw Error('Incomplete binding');
        const chunk=value.subarray(0,head.length-i);head.set(chunk,i);i+=chunk.length;
      }
    }finally{clearTimeout(timeout);await reader.cancel().catch(()=>{})}
    if(await digest(head)!==serial.head)throw Error('Damaged binding');
    return new TextDecoder().decode(head);
  }
  // Runs inside the opaque-origin frame. Only the parent supplies the private
  // channel. The original book still owns the burn, animation, audio and chapters.
  function edgeSwipe(target=window,close=()=>parent.postMessage('ppk-edition:close','*')){
    let touch=null;
    target.addEventListener('touchstart',e=>{
      const t=e.touches[0];touch=e.touches.length===1&&t.clientX<32?t:null;
    },{passive:true,capture:true});
    target.addEventListener('touchend',e=>{
      const t=e.changedTouches[0];
      if(t&&touch&&t.clientX-touch.clientX>86&&Math.abs(t.clientY-touch.clientY)<54){
        e.stopImmediatePropagation();close()
      }
      touch=null;
    },{capture:true,passive:true});
  }
  function bridge(){
    if(!window.feedPack||!window.feedAudio)return;
    const button=document.getElementById('start');
    let waiting=true,press;
    function hold(e){
      if(!waiting||!button||!(e.type==='click'?e.target===button:['Enter',' '].includes(e.key)))return;
      e.stopImmediatePropagation();e.preventDefault();
      if(!press){
        press={detail:e.detail||0,clientX:e.clientX||0,clientY:e.clientY||0};
        parent.postMessage('ppk-edition:waiting','*');
      }
    }
    addEventListener('click',hold,true);addEventListener('keydown',hold,true);
    const pipe=new MessageChannel();
    pipe.port1.onmessage=({data})=>{
      if(data.kind==='audio')window.feedAudio(data.body);
      if(data.kind==='pack')window.feedPack(data.index,data.body);
      if(data.kind==='complete'){
        waiting=false;pipe.port1.close();
        removeEventListener('click',hold,true);removeEventListener('keydown',hold,true);
        if(press)button?.dispatchEvent(new MouseEvent('click',press));
      }
    };
    parent.postMessage('ppk-edition:pipe','*',[pipe.port2]);
  }
  async function feed(pack,port,signal){
    // Consume only the verified data arguments. No evaluation of downloaded text.
    const reader=pack.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let skip=serial.bytes,carry='',n=0;
    const fragments=[];
    const decode=new TextDecoder();
    const audio='<script>feedAudio("',end='")</script>';
    try{
      while(!signal.aborted&&n<=serial.packs){
        const {value,done}=await reader.read();
        if(done)throw Error('Missing animation');
        if(skip>=value.length){skip-=value.length;continue}
        // Keep only a potential delimiter across reads. Repeatedly flattening
        // a multi-megabyte string here stalls the cover on slower devices.
        let text=carry+decode.decode(value.subarray(skip),{stream:true});skip=0;
        for(;;){
          const at=text.indexOf(end);
          if(at<0||n>serial.packs){
            const pos=Math.max(0,text.length-end.length+1);
            fragments.push(text.slice(0,pos));carry=text.slice(pos);break;
          }
          fragments.push(text.slice(0,at));
          const item=fragments.join(''),prefix=n?'<script>feedPack('+n+',"':audio;
          fragments.length=0;
          if(!item.startsWith(prefix))throw Error('Unexpected animation format');
          port.postMessage({kind:n?'pack':'audio',index:n,body:item.slice(prefix.length)});
          text=text.slice(at+end.length);n++;
          if(n%7===0)await new Promise(r=>setTimeout(r,5));
        }
      }
      if(!signal.aborted)port.postMessage({kind:'complete'});
    }finally{await reader.cancel().catch(()=>{});port.close()}
  }
  async function open(doc,options={}){
    active?.stop();
    const admin=options.admin===true,prior=document.activeElement;
    const controller=new AbortController(),signal=controller.signal;
    const read=transport(doc,options,signal);
    const dialog=node('dialog','ppk-edition');
    dialog.setAttribute('aria-label',(admin?'Предпросмотр · ':'')+doc.title);
    const intro=node('div','ppk-opening');
    const image=node('img','ppk-symbol');image.alt='';
    if(/^data:image\/webp;base64,/.test(doc.story.cover))image.src=doc.story.cover;
    const meter=node('progress','ppk-fill');meter.max=1;meter.value=0;
    meter.setAttribute('aria-label','Загрузка издания');
    const status=node('span','ppk-state','Открываем архив…');status.setAttribute('role','status');
    intro.append(image,node('strong','ppk-name',doc.story.name),node('span','ppk-sub',doc.title),meter,status);
    dialog.append(intro);
    let frame,objectURL,watch,transfer,port,media,finished=false,shown=false;
    const early=matches(warm,doc)&&warm.admin===admin?warm:null;
    if(!early)warm?.controller.abort();
    warm=null;
    const current={admin,id:doc.id,version:doc.version,stop};
    active=current;
    function cleanup(){
      clearTimeout(watch);clearTimeout(transfer);
      port?.close();frame?.remove();frame=null;media=null;
      if(objectURL)URL.revokeObjectURL(objectURL);
      objectURL=null;controller.abort();early?.controller.abort();
    }
    function stop(){
      if(active!==current)return;
      active=null;cleanup();dialog.close();dialog.remove();
      if(prior?.isConnected)prior.focus({preventScroll:true});
    }
    function error(e){
      if(signal.aborted||active!==current)return;
      cleanup();meter.remove();dialog.classList.remove('ppk-ready','ppk-waiting');
      if(!intro.isConnected)dialog.append(intro);
      status.textContent=e.status===404?'Запись недоступна. Обновите список архива.':
        e.status===401||e.status===403?'Войдите в панель заново.':
        'Не удалось прочитать издание. Проверьте подключение и повторите попытку.';
      if(e.status!==404&&e.status!==401&&e.status!==403){
        const retry=node('button','ppk-try','Повторить');
        retry.onclick=()=>{stop();open(doc,options)};intro.append(retry);retry.focus();
        dialog.onclick=event=>{if(event.target===dialog)stop()};
      }else setTimeout(stop,3200);
    }
    function dispatch(){
      if(!port||!media||!shown||finished||signal.aborted)return;
      finished=true;clearTimeout(transfer);
      feed(media,port,signal).then(()=>{
        media=null;intro.remove();
      }).catch(error);
    }
    function message(e){
      if(!frame||e.source!==frame.contentWindow||e.origin!=='null')return;
      if(e.data==='ppk-edition:close')return stop();
      if(e.data==='ppk-edition:pipe'&&e.ports[0]&&!port){port=e.ports[0];dispatch();return}
      if(e.data==='ppk-edition:waiting')dialog.classList.add('ppk-waiting');
      if(e.data!=='ppk-edition:ready')return;
      clearTimeout(watch);dialog.classList.add('ppk-ready');shown=true;dispatch();
      if(!port&&!transfer)intro.remove();
      frame.focus({preventScroll:true});
      if(objectURL)URL.revokeObjectURL(objectURL);
      objectURL=null;
    }
    function launch(html,copy,serialMode){
      if(signal.aborted)return;
      const script='<script>('+String(edgeSwipe)+')();'+(serialMode?'('+String(bridge)+')();':'')+'<\/script>';
      const text=serialMode?stitch(html,copy)+script+'</body></html>':stitch(html,copy).replace(/<\/body>/i,()=>script+'</body>');
      objectURL=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}));
      frame=node('iframe','ppk-stage');frame.title=doc.title;
      frame.setAttribute('sandbox','allow-scripts');
      frame.setAttribute('allow','autoplay; fullscreen');frame.referrerPolicy='no-referrer';
      frame.src=objectURL;frame.onerror=()=>error(Error('Player failed'));
      watch=setTimeout(()=>error(Error('Player timeout')),40000);
      if(serialMode)transfer=setTimeout(()=>{if(!port)error(Error('Missing reader'))},40000);
      dialog.prepend(frame);
    }
    dialog.oncancel=e=>{e.preventDefault();stop()};
    dialog.onclose=stop;
    edgeSwipe(dialog,stop);
    document.body.append(dialog);dialog.showModal();
    window.addEventListener('message',message,{signal});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('quiet')){
      if(entrances.get(doc.id)==='fire')window.PPKChronicleFire?.(dialog,signal);
      else dialog.classList.add('ppk-unfold');
    }
    try{
      const meta=await read();
      if(signal.aborted)return;
      const {parts,bytes,sha256}=meta;
      if(!Number.isInteger(parts)||parts<1||parts>128||!Number.isSafeInteger(bytes)||bytes<1||bytes>180000000)throw Error('Invalid manifest');
      const copy=admin?{title:doc.title,season:doc.season,story:doc.story}:meta.copy;
      const fast=sha256===serial.hash&&parts===11;
      const packets=new Array(parts);
      let received=0,index=0;
      const priorPack=proof?.sha256===sha256&&proof.id===doc.id&&proof.admin===admin?proof:null;
      let pack=priorPack?.pack,head=priorPack?.head;
      async function take(until){
        while(index<until&&!signal.aborted){
          const n=index++;
          const packet=(await early?.parts[n])||await read(n);
          if(early&&n<2)early.parts[n]=null;
          if(signal.aborted)return;
          packets[n]=packet;received+=packet.byteLength;
          if(received>bytes)throw Error('Oversize edition');
          meter.value=Math.min(.97,received/bytes*.97);
          status.textContent='Загрузка · '+Math.round(meter.value*100)+' %';
        }
      }
      if(fast&&!pack)await Promise.all([take(2),take(2)]);
      if(signal.aborted)return;
      async function cover(){
        if(!fast)return;
        head??=await firstPage(packets[0],packets[1]);
        launch(head,copy,true);
      }
      async function rest(){
        if(pack)return;
        await Promise.all(Array.from({length:Math.min(4,parts)},()=>take(parts)));
        if(signal.aborted)return;
        pack=new Blob(packets);
        if(received!==bytes||await digest(await pack.arrayBuffer())!==sha256)throw Error('Damaged edition');
      }
      await Promise.all([cover(),rest()]);
      if(signal.aborted)return;
      packets.length=0;
      proof=bytes<48000000?{admin,id:doc.id,version:doc.version,sha256,pack,head}:null;
      meter.value=1;status.textContent='Подготовка издания…';
      if(fast){media=pack;dispatch();return}
      const template=await new Response(pack.stream().pipeThrough(new DecompressionStream('gzip'))).text();
      launch(template,copy,false);
    }catch(e){error(e)}
  }
  function sync(records){
    const stale=entry=>entry&&!entry.admin&&!records.some(d=>d.story&&matches(entry,d));
    if(stale(active))active.stop();
    if(stale(proof))proof=null;
    if(stale(warm)){warm.controller.abort();warm=null}
  }
  window.PPKChronicle=Object.freeze({open,sync,bind});
})();

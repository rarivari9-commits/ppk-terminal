// The shelf and the private proof use the same sandbox. Visibility is rechecked
// before every open. Only an encrypted master can survive a reload.
(() => {
  'use strict';
  let active=null,proof=null,warm=null;
  const workspace=document.getElementById('workspace');
  const entrances=new Set(['39a3a0b4-46f5-4b40-b91e-24f89096c2b5']);
  // Only this known, immutable build exposes feedPack/feedAudio. A replacement
  // automatically uses the complete-file loader until it has its own verified split.
  const serial={
    hash:'db831fea3d90516cd003d15bd709c5cb509237edfe0a1e852e44dece8d4a268c',
    front:'c051c1fd6127de0c2e92524184c1cb97b3df9dc4e9b4322d4e7f93b8f3dceaf8',
    head:'18c3ae4ee3c3f0d2cdcf8d9733b6c3d16badd51c8a37330c03aa95256d18ba91',
    bytes:4294708,packs:65,masks:1025,
    // Authenticating the first ten pieces individually allows the original
    // worker to decode frames during download. The last one waits for the
    // digest of the complete master, including the gzip trailer.
    prefix:[
      'd08393e588835db8bdeaf8da683ca7a5b1b686f70ec4495caa52c2885ce8f010',
      '7b6e732af8dfaee2ec13b27df124cba9b3da83d1026ebedad61bfe83470f8e04',
      'd3bebf248ab4972c309269a235ba9d404a28a751aa3c2da176544631856f3ccb',
      '5064939731a0b4f87804d54f2fdd415d47de4b1e148596394423c34ff046e53c',
      '4c70faa81e8b0c0c78635ef4928b1f451bc41d123b54845a822ac006fb565d6e',
      '4aaf3c08cae4d62b16a59151ddbf77ba9e0ee0530446d3a9708239665c8149c8',
      'c7f127b6add7bd5ac55dfbd7d24895a3c8eddf64f5ccd32ea03b4d65aa7c0e01',
      '6a8da6e52fd801ad967afce8a038f33306ecab18fcca276c77509a79b52d93c9',
      '32cca3c002857e7b2266d92b23f41cd7dae242794c600ea84e98df375e1f7487',
      '45f9c9b5d90e9a09296b8fa2236093646875c6694b20eccd266d6a7357023f8c',
    ]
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
    // An HTTPS terminal inside an HTTP page loses WebCrypto. Still verify
    // every byte against the very same manifest, including the early cover.
    if(window.crypto?.subtle?.digest){
      try{
        const hash=await crypto.subtle.digest('SHA-256',data);
        return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
      }catch{} // A browser policy may also reject an exposed method.
    }
    const {sha256}=await import('./vendor/js-sha256-0.11.1.js');
    const bytes=data instanceof Uint8Array?data:new Uint8Array(data);
    const hash=sha256.create(),block=1024*1024;
    for(let i=0;i<bytes.length;i+=block){
      if(i)await new Promise(resolve=>setTimeout(resolve,0));
      hash.update(bytes.subarray(i,i+block));
    }
    return hash.hex();
  }
  function inflate(stream){
    if(typeof DecompressionStream==='function')return stream.pipeThrough(new DecompressionStream('gzip'));
    // Keep the same streaming interface in older browsers. In particular,
    // firstPage can cancel at the verified header without needing the tail.
    const reader=stream.getReader();
    let decoder;
    return new ReadableStream({
      async start(controller){
        const {Inflate}=await import('./vendor/pako-inflate-2.1.0.js');
        decoder=new Inflate({windowBits:31});
        decoder.onData=chunk=>controller.enqueue(chunk);
      },
      async pull(controller){
        const {value,done}=await reader.read();
        if(done){
          if(!decoder.ended||decoder.err)throw Error('Incomplete gzip');
          controller.close();
        }else if(!decoder.push(value,false))throw Error('Invalid gzip');
      },
      cancel(){return reader.cancel()}
    });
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
    async function once(part,front,attempt){
      if(signal.aborted)throw new DOMException('Closed','AbortError');
      const binary=attempt<2&&!options.compat;
      const path=url+(part===undefined?(front?'&front='+front:''):'&part='+part+(binary?'&format=bin':''));
      const ctl=new AbortController(),cancel=()=>ctl.abort();
      signal.addEventListener('abort',cancel,{once:true});
      const timer=setTimeout(cancel,attempt&&part!==undefined?120000:45000);
      try{
        const reply=await (admin?manual(path,undefined,undefined,undefined,ctl.signal):channel.request(path,{signal:ctl.signal}));
        if(part===undefined)return reply;
        if(reply instanceof ArrayBuffer&&reply.byteLength)return new Uint8Array(reply);
        // Older endpoints return a JSON envelope.
        if(reply?.part!==part||!reply.data)throw Error('Missing part');
        return decode64(reply.data);
      }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
    }
    // Keep verified packets if one transfer times out. Never retry a denial,
    // a stale version, a rate limit or a request cancelled by the reader.
    return async function read(part,front){
      for(let attempt=0;;attempt++){
        try{return await once(part,front,attempt)}
        catch(e){
          // A proxy can truncate a 200 response or replace its MIME type.
          // The final attempt uses the same authorised endpoint in JSON mode.
          if(signal.aborted||attempt>=2||(e.status>=400&&e.status!==408&&e.status<500))throw e;
          await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)+Math.random()*180));
        }
      }
    };
  }
  function decode64(text){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
    const raw=atob(text),buf=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
    return buf;
  }
  async function frontPage(meta){
    if(meta.sha256!==serial.hash||meta.frontHash!==serial.front||!meta.front)return null;
    const bytes=decode64(meta.front);
    if(await digest(bytes)!==serial.front)return null;
    return new Response(inflate(new Blob([bytes]).stream())).text();
  }
  const matches=(a,b)=>a?.id===b.id&&a.version===b.version;
  function prepare(doc,options={}){
    const admin=options.admin===true;
    if(active||navigator.connection?.saveData||document.hidden||!doc.story||
       !entrances.has(doc.id)||matches(proof,doc)&&proof.admin===admin||
       matches(warm,doc)&&warm.admin===admin||admin&&workspace?.hidden)return;
    warm?.controller.abort();
    const controller=new AbortController(),read=transport(doc,options,controller.signal);
    // Warm the cover and check the local cache while the book is in view.
    // Never download the 27 MB master just for visiting the shelf.
    const entry=warm={admin,id:doc.id,version:doc.version,controller};
    entry.head=read(undefined,'1').then(meta=>{
      if(!controller.signal.aborted&&meta.sha256===serial.hash&&meta.cacheKey){
        // A storage read can overlap the view of the shelf, without starting
        // a media download. Still request current permissions on every open.
        entry.cache=window.PPKChronicleCache?.read(doc.id,meta);
      }
      return frontPage(meta);
    }).catch(()=>null);
    setTimeout(()=>{if(warm===entry){warm=null;controller.abort()}},120000);
  }
  function bind(book,getDoc,options={}){
    if(entrances.has(getDoc()?.id)&&window.PPKJaeger){
      book.classList.add('ppk-quill');
      book.style.setProperty('--ppk-ember',window.PPKJaeger.ember);
    }
    let timer;
    function later(){clearTimeout(timer);timer=setTimeout(()=>{if(book.isConnected)prepare(getDoc(),options)},230)}
    const clear=()=>clearTimeout(timer);
    book.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')later()});
    book.addEventListener('focusin',later);
    for(const ev of ['pointerleave','focusout','click'])book.addEventListener(ev,clear);
    if('IntersectionObserver' in window&&entrances.has(getDoc()?.id)){
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){
          observer.disconnect();
          if(book.isConnected)prepare(getDoc(),options);
        }
      });
      observer.observe(book);
    }
  }
  // The compressed tail isn't present yet. Stop at the agreed byte boundary
  // instead of closing a truncated gzip stream and ignoring a checksum error.
  async function firstPage(a,b){
    const input=new ReadableStream({start(c){c.enqueue(a);c.enqueue(b)}});
    const reader=inflate(input).getReader();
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
  function sceneryFrom(head){
    // Read only the original JSON image dictionaries from a verified header.
    function images(prefix){
      const start=head.indexOf(prefix)+prefix.length;
      return JSON.parse(head.slice(start,head.indexOf(';\n',start)));
    }
    const art=images('const imgs=');
    delete art.grain;delete art.wheel;
    return {kind:'scenery',images:art,cloth:images('clothSources=')};
  }
  async function feed(stream,port,signal,split,restored){
    // Consume only the verified data arguments. No evaluation of downloaded text.
    const reader=stream.getReader();
    let header=split?new Uint8Array(serial.bytes):null;
    let skip=serial.bytes,carry='',n=0;
    const fragments=[];
    const decode=new TextDecoder();
    const audio='<script>feedAudio("',end='")</script>';
    try{
      while(!signal.aborted&&n<=serial.packs){
        const {value,done}=await reader.read();
        if(done)throw Error('Missing animation');
        if(skip){
          const count=Math.min(skip,value.length);
          if(header){
            header.set(value.subarray(0,count),serial.bytes-skip);
            if(count===skip){
              port.postMessage(sceneryFrom(decode.decode(header)));
              header=null;
            }
          }
          if(count===value.length){skip-=count;continue}
        }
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
          if(restored){n=serial.packs+1;break}
        }
      }
      if(!signal.aborted)port.postMessage({kind:'complete'});
    }finally{await reader.cancel().catch(()=>{});port.close()}
  }
  // Inflate and parse the large embedded strings away from both rendering
  // threads. Transfer a second port directly into the sandbox, not through
  // the DOM. Older browsers without transferable streams keep the local path.
  function deliver(media,port,signal,split,restored,onError,compat){
    const stream=()=>media instanceof Blob?media.stream():media;
    if(!compat&&typeof Worker==='function'&&typeof DecompressionStream==='function'&&!restored){
      let worker,url;
      try{
        const code=['const serial=',JSON.stringify({bytes:serial.bytes,packs:serial.packs}),';\n',
          String(sceneryFrom),'\n',String(feed),'\n',
          'onmessage=({data:{media,pipe,split}})=>feed((media instanceof Blob?media.stream():media).pipeThrough(new DecompressionStream("gzip")),pipe,{},split,false).then(()=>postMessage(true),()=>postMessage(false));'];
        url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
        worker=new Worker(url);
        const stop=()=>{worker.terminate();signal.removeEventListener('abort',stop)};
        worker.onmessage=e=>{stop();if(!e.data)onError(Error('Decoder failed'))};
        worker.onerror=()=>{stop();onError(Error('Reader worker failed'))};
        const channel=new MessageChannel(),pipe=channel.port1;
        worker.postMessage({media,pipe,split},media instanceof Blob?[pipe]:[pipe,media]);
        port.postMessage({kind:'reader',channel:channel.port2},[channel.port2]);
        signal.addEventListener('abort',stop,{once:true});
        return;
      }catch{worker?.terminate()}
      finally{if(url)URL.revokeObjectURL(url)}
    }
    feed(inflate(stream()),port,signal,split,restored).catch(onError);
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
    let frame,objectURL,watch,transfer,port,media,streamController,split=false,finished=false;
    let loaded=0,reuse=null,stage='загрузка';
    function progress(value){
      loaded=value;
      port?.postMessage({kind:'progress',value});
      meter.value=Math.min(.99,value);
      status.textContent=value===1?'Подготовка издания…':'Загрузка · '+Math.round(value*100)+' %';
    }
    const early=matches(warm,doc)&&warm.admin===admin?warm:null;
    if(!early)warm?.controller.abort();
    warm=null;
    const current={admin,id:doc.id,version:doc.version,stop};
    active=current;
    function cleanup(){
      clearTimeout(watch);clearTimeout(transfer);
      port?.close();frame?.remove();frame=null;media=null;
      streamController?.error(new DOMException('Closed','AbortError'));streamController=null;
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
      cleanup();meter.remove();dialog.classList.remove('ppk-ready');
      if(!intro.isConnected)dialog.append(intro);
      const damaged=/^(Damaged |Oversize |Invalid manifest)/.test(e.message);
      status.textContent=e.status===404?'Запись недоступна. Обновите список архива.':
        e.status===401||e.status===403?(admin?'Войдите в панель заново.':'Нет доступа к изданию.'):
        e.status===429?'Слишком много запросов. Повторите попытку позже.':
        damaged?'Файл не прошёл проверку целостности. Загрузите издание повторно.':
        e.name==='AbortError'?'Сервер долго не отвечал. Повторите загрузку.':
        'Не удалось открыть издание. Этап — '+stage+(e.status>=400?' (HTTP '+e.status+')':'')+'.';
      if(e.status!==404&&e.status!==401&&e.status!==403){
        const retry=node('button','ppk-try','Повторить');
        // A manual retry uses the alternate wire format and local reader.
        // Recheck access even when the previous download was complete.
        retry.onclick=()=>{stop();open(doc,{...options,compat:true})};intro.append(retry);retry.focus();
        dialog.onclick=event=>{if(event.target===dialog)stop()};
      }else setTimeout(stop,3200);
    }
    function dispatch(){
      if(!port||!media||finished||signal.aborted)return;
      finished=true;clearTimeout(transfer);
      if(reuse)port.postMessage({kind:'restore',masks:reuse},reuse.map(m=>m.buffer));
      deliver(media,port,signal,split,!!reuse,error,options.compat);
      reuse=null;media=null;
    }
    // The edition runs at an opaque origin. Persist only bounded game slots,
    // with an independent namespace for the administrator's preview.
    const scope='ppk.edition.progress.1.'+(admin?'preview.':'read.')+doc.id+'.';
    const slots=['record','story','practice'];
    function restoreSlots(){
      const slotsData={};
      try{
        for(const name of slots){
          const raw=localStorage.getItem(scope+name);
          if(raw&&raw.length<=131072)slotsData[name]=raw;
        }
      }catch{slotsData.unavailable=true}
      return slotsData;
    }
    function writeSlot({slot,value}){
      if(!slots.includes(slot)||!(value===null||typeof value==='string'&&value.length<=131072))return;
      try{
        if(value===null)localStorage.removeItem(scope+slot);
        else{JSON.parse(value);localStorage.setItem(scope+slot,value)}
      }catch{frame.contentWindow.postMessage('ppk-edition:storage-error','*')}
    }
    function message(e){
      if(!frame||e.source!==frame.contentWindow||e.origin!=='null')return;
      if(e.data?.kind==='ppk-edition:progress')return writeSlot(e.data);
      if(e.data==='ppk-edition:close')return stop();
      if(e.data?.kind==='ppk-edition:return'){
        if(matches(proof,doc)&&proof.admin===admin&&proof.sha256===serial.hash&&e.data.masks?.length===serial.masks){
          const tag=proof.tag=Symbol();
          proof.masks=e.data.masks;
          setTimeout(()=>{if(proof?.tag===tag)delete proof.masks},60000);
        }
        return stop();
      }
      if(e.data==='ppk-edition:failed')return error(Error('Image decoder failed'));
      if(e.data==='ppk-edition:complete'){intro.remove();return}
      if(e.data==='ppk-edition:pipe'&&e.ports[0]&&!port){port=e.ports[0];port.postMessage({kind:'progress',value:loaded});dispatch();return}
      if(e.data!=='ppk-edition:ready')return;
      clearTimeout(watch);dialog.classList.add('ppk-ready');dispatch();
      if(!port&&!transfer)intro.remove();
      frame.focus({preventScroll:true});
      if(objectURL)URL.revokeObjectURL(objectURL);
      objectURL=null;
    }
    function launch(html,copy,serialMode){
      if(signal.aborted)return;
      if(serialMode)html=window.PPKJaeger.adapt(html);
      const script='<script>('+String(edgeSwipe)+')(window,window.ppkLeave);<\/script>';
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
    if(entrances.has(doc.id)&&window.PPKJaeger){
      dialog.classList.add('ppk-quill');
      dialog.style.setProperty('--ppk-feather',window.PPKJaeger.feather);
      dialog.style.setProperty('--ppk-ember',window.PPKJaeger.ember);
    }
    document.body.append(dialog);dialog.showModal();
    window.addEventListener('message',message,{signal});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('quiet')){
      if(!entrances.has(doc.id))dialog.classList.add('ppk-unfold');
    }
    try{
      const known=entrances.has(doc.id);
      const memory=proof?.id===doc.id&&proof.admin===admin?proof:null;
      const first=[];
      const lanes=options.compat?1:navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType)?2:4;
      function prime(){
        if(signal.aborted||first.length)return;
        for(let i=0;i<lanes;i++){
          first[i]=read(i).then(packet=>({packet}),failure=>({failure}));
        }
      }
      // Only after deliberate activation. Each packet independently enforces
      // visibility and version, even if the user's shelf is out of date.
      if(!memory&&early?.cache)early.cache.then(value=>{if(!value)prime()});
      const meta=await read(undefined,known?(early||memory?.head?'key':'1'):null);
      if(signal.aborted)return;
      const {parts,bytes,sha256}=meta;
      if(!Number.isInteger(parts)||parts<1||parts>128||!Number.isSafeInteger(bytes)||bytes<1||bytes>180000000)throw Error('Invalid manifest');
      const copy=admin?{title:doc.title,season:doc.season,story:doc.story}:meta.copy;
      if(copy?.story?.chapters?.[0]?.roman==='M01'){
        copy.progress=restoreSlots();
        if(admin&&Number.isInteger(options.sample))copy.preview=options.sample;
      }
      const fast=sha256===serial.hash&&parts===11;
      const packets=new Array(parts);
      let received=0,index=0;
      const priorPack=memory?.sha256===sha256?memory:null;
      if(fast&&priorPack?.masks){reuse=priorPack.masks;delete priorPack.masks}
      const cached=priorPack?.pack||(fast&&meta.cacheKey&&early?.cache)||window.PPKChronicleCache?.read(doc.id,meta);
      // Start the first reads as soon as the cache misses, even while the
      // front is still arriving. A fast click must not serialize these steps.
      const lookup=Promise.resolve(cached).then(value=>{
        if(fast&&!value)prime();
        return value;
      });
      let head=priorPack?.head;
      split=priorPack?.split||false;
      if(fast&&!head&&meta.frontHash===serial.front){
        head=await (early?.head||frontPage(meta).catch(()=>null));
        split=!!head;
      }
      if(fast&&head)launch(head,copy,true);
      let pack=await lookup;
      if(signal.aborted)return;
      let next=0;
      if(!pack&&split){
        media=new ReadableStream({start(c){streamController=c}});
        dispatch();
      }
      async function take(until){
        while(index<until&&!signal.aborted){
          const n=index++;
          const warmPacket=await first[n];first[n]=null;
          if(warmPacket?.failure)throw warmPacket.failure;
          const packet=warmPacket?.packet||await read(n);
          if(split&&n<parts-1&&await digest(packet)!==serial.prefix[n])throw Error('Damaged part');
          if(signal.aborted)return;
          packets[n]=packet;received+=packet.byteLength;
          if(received>bytes)throw Error('Oversize edition');
          if(split)while(next<parts-1&&packets[next])streamController.enqueue(packets[next++]);
          progress(received/bytes);
          if(fast&&!head&&n<2&&packets[0]&&packets[1])await legacyCover();
        }
      }
      // Older backends and damaged auxiliary covers use the verified prefix.
      async function legacyCover(){
        if(!fast||head)return;
        if(signal.aborted)return;
        head=pack?await firstPage(new Uint8Array(await pack.slice(0,5184000).arrayBuffer()),new Uint8Array())
          :await firstPage(packets[0],packets[1]);
        launch(head,copy,true);
      }
      if(pack)await legacyCover();
      else{
        await Promise.all(Array.from({length:Math.min(lanes,fast?4:3,parts)},()=>take(parts)));
        if(signal.aborted)return;
        stage='проверка файла';
        pack=new Blob(packets);
        if(received!==bytes||await digest(await pack.arrayBuffer())!==sha256)throw Error('Damaged edition');
        if(signal.aborted)return;
        if(streamController){
          streamController.enqueue(packets[parts-1]);streamController.close();streamController=null;
        }
        window.PPKChronicleCache?.save(doc.id,meta,pack);
      }
      if(signal.aborted)return;
      packets.length=0;
      proof=bytes<48000000?{admin,id:doc.id,version:doc.version,sha256,pack,head,split}:null;
      progress(1);
      stage='подготовка обложки';
      if(fast){if(!finished){media??=pack;dispatch()}return}
      stage='распаковка';
      const template=await new Response(inflate(pack.stream())).text();
      stage='подготовка обложки';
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

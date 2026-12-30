// Display adapter for the two pinned, verified headers of this edition only.
// The original drawing code, art, timing, chapter data and sound stay in the book.
(() => {
  'use strict';
  function quill(hot){
    const glow=hot?'<path fill="#f46221" stroke="#741808" stroke-width=".9" d="M5 10 1 1l9 4-2 2Z"/><path fill="#ffefaf" d="m2 2 6 3-3 3Z"/><path fill="#ffd974" d="m18 4 1.2 3.8L23 9l-3.8 1.1L18 14l-1.1-3.9L13 9l3.9-1.2Z"/>':'';
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">'+
      '<path fill="#2b0d0e" stroke="#260d0a" stroke-linejoin="round" stroke-width="2.7" d="m2 2 11 7q13 1 20 23-10-2-16-5l-4-5 1 3-6-6 1-7Z"/>'+
      '<path stroke="#ffd681" stroke-width="1.1" fill="'+(hot?'#dc4521':'#9e4126')+'" d="M2 2 12 9 10 12Z"/>'+
      '<path fill="'+(hot?'#ffba51':'#e5ad5d')+'" stroke="#ffdf91" stroke-width=".7" d="M11 11q5-2 12 3l-5 .3 7 2q4 5 7 15l-6-5 1 3-9-3-4-6v3l-4-4Z"/>'+
      '<path fill="#6c2213" d="m11 11 9 6-5-2 7 7-7-4 3 4-6-5 1 3Z"/>'+
      '<path stroke="#fff1b2" stroke-width="1.2" fill="none" d="M2 2q16 17 20 19l9 9"/>'+
      '<path stroke="#371417" stroke-width="3.7" d="m8 14 6-6m-4 8 6-6"/><path stroke="#ffda76" stroke-width="1.5" d="m8 14 6-6m-4 8 6-6"/>'+glow+'</svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") 2 2, '+(hot?'pointer':'default');
  }
  const feather=quill(false),ember=quill(true);
  const css=`
  #start:disabled{pointer-events:none}
  #seal{position:absolute;top:76.5%;left:50%;transform:translate(-50%,-50%);pointer-events:none;
    display:grid;place-items:center;isolation:isolate;width:clamp(170px,32vw,295px);height:44px;
    --load:0%;color:#ffe0a0;font:normal clamp(13px,1.7vh,17px)/1 Georgia,serif;letter-spacing:.045em}
  @media(max-aspect-ratio:91/100){#seal{top:79.5%}}
  #seal::before{content:"";position:absolute;inset:-5px -25px;z-index:-1;
    background:radial-gradient(ellipse,#30060aca,transparent 71%)}
  #seal i{position:absolute;left:0;right:0;height:2px;box-shadow:0 1px 3px #300002;background:
    linear-gradient(to right,#ffe59e var(--load),#5a1712 var(--load));outline:1px solid #ffc36770}
  #seal i::before,#seal i::after{content:"";position:absolute;width:6px;height:6px;
    background:#ffe2a2;box-shadow:0 0 0 2px #72170c,0 0 0 3px #e7aa55;transform:rotate(45deg);top:-2px}
  #seal i::before{left:0}#seal i::after{right:0}
  #seal span{position:relative;text-align:center;padding:6px 12px 7px;min-width:3.1em;background:linear-gradient(#751914,#42070b);
    font-variant-numeric:tabular-nums;box-shadow:inset 0 0 0 1px #ffdb86,inset 0 0 0 4px #4e0a07,0 2px 6px #310106;
    border-radius:50% / 16%;text-shadow:0 1px 3px #220200}
  @media(pointer:fine) and (forced-colors:none){
    html,body,#world,#binding,#scene{cursor:${feather}!important}
    #start:enabled,button:enabled,#closeScene,#scene[style*="pointer"]{cursor:${ember}!important}
    #scene:active,#world #scene:active{cursor:grabbing!important}
    #prose,#prose *{cursor:text!important}
  }`;
  // This function is installed INSIDE the sandbox. The channel transports
  // image data, not code. Keep all access checks and cache keys in the host.
  function setup(){
    const pipe=new MessageChannel(),port=pipe.port1;
    const seal=document.getElementById('seal'),label=seal.querySelector('span');
    const total=swatches.length-1,workers=[],pending=[],seen=new Set();
    let progress=0,fetched=0,paintedCount=0,received=false,playing=false,aborted=false;
    let soundReady=false,sceneryReady=false,coverReady=false;
    let mainBusy=false,watch,reader;
    function done(){
      for(const lane of workers){clearTimeout(lane.timer);lane.worker.terminate()}
      workers.length=0;pending.length=0;clearTimeout(watch);reader?.close();port.close();
    }
    function fail(){
      if(playing||aborted)return;
      aborted=true;done();parent.postMessage('ppk-edition:failed','*');
    }
    function refresh(){
      if(playing||aborted)return;
      const next=Math.min(99,Math.floor(4+fetched*62+paintedCount/total*26+(soundReady?4:0)+(sceneryReady?3:0)));
      if(next>progress){
        progress=next;label.textContent=next+'%';
        seal.style.setProperty('--load',next+'%');seal.setAttribute('aria-valuenow',String(next));
      }
      if(!received||!coverReady||paintedCount!==total||!sceneryReady||!soundReady)return;
      playing=true;done();
      seal.remove();binding.removeAttribute('aria-busy');
      start.disabled=false;
      parent.postMessage('ppk-edition:complete','*');
    }
    start.disabled=true;
    binding.setAttribute('aria-busy','true');
    // Ignore keys held through the last frame. Do not retain or synthesize a press.
    function guard(e){
      if(entered||!['Enter',' '].includes(e.key))return;
      if(start.disabled||e.repeat){e.stopImmediatePropagation();e.preventDefault()}
    }
    addEventListener('keydown',guard,true);
    start.addEventListener('click',()=>removeEventListener('keydown',guard,true),{once:true});
    function bytes(s){
      if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
      const raw=atob(s),buf=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
      return buf;
    }
    function decoded(job,frames){
      if(aborted)return;
      if(!frames||frames.length!==swatches[job.id][1].length)return fail();
      deposit(frames);paintedCount++;refresh();
    }
    // On a quick return, hand the already decoded masks back to the reader
    // instead of retaining a live frame, worker, canvas or audio context.
    window.ppkLeave=()=>{
      const close=()=>parent.postMessage('ppk-edition:close','*');
      if(!playing||navigator.deviceMemory<4||matchMedia('(pointer:coarse)').matches)return close();
      try{
        const masks=[];
        for(let i=1;i<=total;i++)for(const [key,n] of swatches[i][1])masks.push(cels[key][n].mask);
        parent.postMessage({kind:'ppk-edition:return',masks},'*',masks.map(m=>m.buffer));
        ready=false;
      }catch{close()}
    };
    function restore(masks){
      let k=0;
      for(let layer=1;layer<=total;layer++){
        const frames=[];
        for(const [key,n,,,W,H,ox,oy,r,scale,rgb] of swatches[layer][1]){
          const mask=masks[k++];
          if(!(mask instanceof Uint8Array)||mask.length!==W*H)throw Error('Missing cel');
          frames.push({key,n,W,H,ox,oy,r,scale,rgb,mask,layer});
        }
        deposit(frames);seen.add(layer);
      }
      paintedCount=total;refresh();
    }
    // No ordering dependency: the 65 extra atlases contain 1,025 distinct cels.
    // Retry an unavailable OffscreenCanvas decoder once on the main thread.
    function retire(lane){
      const i=workers.indexOf(lane);
      if(i<0)return;
      clearTimeout(lane.timer);lane.worker.terminate();workers.splice(i,1);
      if(lane.job)pending.unshift(lane.job);
      pump();
    }
    function pump(){
      if(aborted||playing||!pending.length)return;
      for(const lane of workers){
        if(lane.job||!pending.length)continue;
        const job=lane.job=pending.shift();
        lane.timer=setTimeout(()=>retire(lane),15000);
        try{lane.worker.postMessage([job.id,job.text,swatches[job.id][1],swatches[job.id][0]])}
        catch{return retire(lane)}
      }
      if(!workers.length&&!mainBusy){
        mainBusy=true;
        const job=pending.shift();
        Promise.resolve().then(()=>unpack(bytes(job.text),swatches[job.id][1],job.id))
          .then(frames=>decoded(job,frames)).catch(fail)
          .finally(()=>{mainBusy=false;setTimeout(pump,0)});
      }
    }
    if(window.Worker&&window.OffscreenCanvas&&window.createImageBitmap){
      const n=navigator.deviceMemory<4?1:navigator.hardwareConcurrency>=8?3:navigator.hardwareConcurrency>=4?2:1;
      const source=[bytes.toString(),'\n',unpack.toString(),
        '\nonmessage=async({data:[id,text,desc,size]})=>{try{const buf=bytes(text);if(buf.length!==size)throw Error();const v=await unpack(buf,desc,id);postMessage(v,v.map(p=>p.mask.buffer))}catch{postMessage(null)}}'];
      const url=URL.createObjectURL(new Blob(source,{type:'text/javascript'}));
      try{
        for(let i=0;i<n;i++){
          const lane={worker:new Worker(url),job:null};
          workers.push(lane);
          lane.worker.onmessage=({data})=>{
            if(!lane.job||aborted||!workers.includes(lane))return;
            if(!data)return retire(lane);
            clearTimeout(lane.timer);
            const job=lane.job;lane.job=null;
            decoded(job,data);pump();
          };
          lane.worker.onerror=e=>{e.preventDefault();retire(lane)};
        }
      }catch{}finally{URL.revokeObjectURL(url)}
    }
    async function prepareSound(body){
      await window.feedAudio(body);
      if(!full){
        // Native playback fallback for browsers without AudioContext.
        if(!sourceURL)throw Error('Missing soundtrack');
        nativeTrack=new Audio();nativeTrack.loop=true;nativeTrack.preload='auto';mix();
        await new Promise((ok,no)=>{
          nativeTrack.addEventListener('canplay',ok,{once:true});
          nativeTrack.addEventListener('error',no,{once:true});
          nativeTrack.src=sourceURL;
        });
      }
      soundReady=true;refresh();
    }
    function costumes(){
      if(!Object.keys(cuts).every(key=>fabric[key]))return fail();
      sceneryReady=true;refresh();
    }
    window.ppkCoverLoaded=async()=>{
      await document.fonts.ready;
      coverReady=true;refresh();
      if(!window.feedScenery){
        await Promise.all(Object.keys(clothSources).map(loadCoat));
        costumes();
      }
    };
    port.onmessage=({data})=>{
      if(playing||aborted)return;
      try{
        if(data.kind==='reader'){reader=data.channel;reader.onmessage=port.onmessage;return}
        if(data.kind==='restore')restore(data.masks);
        if(data.kind==='progress'){fetched=Math.max(fetched,data.value);refresh()}
        if(data.kind==='scenery')window.feedScenery(data.images,data.cloth).then(costumes).catch(fail);
        if(data.kind==='audio')prepareSound(data.body).catch(fail);
        if(data.kind==='pack'){
          const id=data.index;
          if(!Number.isInteger(id)||id<1||id>total||seen.has(id))return fail();
          seen.add(id);pending.push({id,text:data.body});pump();
        }
        if(data.kind==='complete'){
          if(seen.size!==total)return fail();
          received=true;fetched=1;watch=setTimeout(fail,90000);refresh();
        }
      }catch{fail()}
    };
    parent.postMessage('ppk-edition:pipe','*',[pipe.port2]);
  }
  function adapt(source){
    const edits=[
      ['</head>','<style>'+css+'</style></head>'],
      ["e.preventDefault();parent.postMessage('ppk-edition:close','*')","e.preventDefault();window.ppkLeave()"],
      ['<button id="start"','<div id="seal" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Загрузка шествия" aria-valuenow="0"><i></i><span>0%</span></div><button disabled id="start"'],
      ['\nstartWorker();','\n('+String(setup)+')();'],
      ['if(!p)invitation(F,t);','if(!p&&!start.disabled)invitation(F,t);'],
      ['if(!p||!reduce.matches&&p<.168)rimFire(F,t,p);','if(!start.disabled&&(!p||!reduce.matches&&p<.168))rimFire(F,t,p);'],
      ['if(entered||queued)return;','if(start.disabled||entered||queued)return;'],
      ['if(queued)ignite(queued);tick(t)','window.ppkCoverLoaded();tick(t)'],
      ['function decode64(s){','function decode64(s){if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);']
    ];
    for(const [from,to] of edits){
      if(!source.includes(from))throw Error('Unexpected header');
      source=source.replace(from,()=>to);
    }
    return source.replace('for(const key of Object.keys(clothSources))loadCoat(key);','');
  }
  window.PPKJaeger=Object.freeze({adapt,feather,ember});
})();

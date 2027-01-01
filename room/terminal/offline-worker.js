// Only the public Виадеил reader is controlled. No room, EVO-5 or admin requests.
'use strict';
const window = self; // Reuse the public endpoint config and the exact article codec.
importScripts('../public-room.js?v=25', '../viadeyl-records.js?v=53');

const here = path => new URL(path, self.registration.scope).href;
const shellPrefix = 'ppk-viadeyl-reader-';
// Change the release number with shell revisions. Content sync is independent.
const shell = shellPrefix+'55';
const archive = 'ppk-viadeyl-public-v1';
const snapshot = here('./.public-edition');
const api = PPK_COLLECTION_API+'/archive';
const storage = new URL('/storage/v1/object/public/ppk-archive/',api).href;
const bundled = /^(?:archive-(?:map|mosaic)|world-0[2-8]|frau-dert|semuel|tauleria|vaina)\.webp$/;
const files = [
  'index.html','reader.webmanifest','viadeyl-192.png','viadeyl-512.png',
  'terminal.css?v=54','map.css?v=48','tones.css?v=47','dossiers.css?v=53','transfer.css?v=48',
  '../viadeyl-records.js?v=53','dossiers.js?v=53','../hologram.js?v=48',
  '../terminal-session.js?v=48','../viadeyl.js?v=21','../public-room.js?v=25',
  '../archive.js?v=47','../image-warm.js?v=perf1','../archive-caption.js?v=22',
  'archive-feed.js?v=55','sound.js?v=21','map.js?v=55','offline.js?v=54','terminal.js?v=55',
  '../media/sfx-terminal.mp3'
].map(here);
const assets = new Set(files);
const home = here('index.html');
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache=await caches.open(shell);
  // addAll is transactional. A failed client release cannot replace a working reader.
  await cache.addAll(files.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(shellPrefix)&&k!==shell).map(k=>caches.delete(k)));
})()));

function photoURL(src){
  if (typeof src!=='string') return '';
  if (bundled.test(src)) return here('../media/'+src);
  return src.startsWith(storage)&&/^[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp)$/.test(src.slice(storage.length)) ? src : '';
}
function pictures(records){
  const urls=new Set();
  for(const record of records){
    if(record.id===PPKRecords.catalogId)continue;
    for(const block of PPKRecords.decode(record).blocks){
      if(!block.src)continue;
      const url=photoURL(block.src);
      if(!url)throw Error('Unknown archive attachment');
      urls.add(url);
    }
  }
  return [...urls];
}
function publicEdition(body){
  if(!Array.isArray(body?.records)||!Array.isArray(body.hiddenIds)||
    !body.hiddenIds.every(id=>typeof id==='string'))throw Error('Bad archive');
  const ids=new Set(), excluded=new Set(body.hiddenIds);
  const records=body.records.filter(row=>!excluded.has(row.id)).map(row=>{
    const {id,command,title,description,blocks,version}=row;
    if(ids.has(id)||![id,command,title,description].every(s=>typeof s==='string')||
       !Number.isSafeInteger(version)||version<1||!Array.isArray(blocks)||
       'draft' in row||'published' in row||'status' in row)throw Error('Bad publication');
    ids.add(id);
    return {id,command,title,description,version,blocks:blocks.map(b=>{
      if(b.type==='text'&&typeof b.text==='string')return {type:'text',text:b.text};
      if(b.type==='image'&&photoURL(b.src))return {type:'image',src:b.src,alt:b.alt||'',caption:b.caption||''};
      throw Error('Bad publication block');
    })};
  });
  // Validate disk bindings before writing. Retain the catalog row in the snapshot.
  PPKRecords.prepare(records,true);
  const urls=pictures(records);
  return {records,hiddenIds:[...excluded],urls,volumes:PPKRecords.volumes.length,
    count:records.length-Number(ids.has(PPKRecords.catalogId))};
}
async function notify(detail){
  const tabs=await self.clients.matchAll({type:'window'});
  for(const tab of tabs)tab.postMessage({type:'ppk:offline',...detail});
}
async function loadPicture(cache,url,signal){
  const response=await fetch(url,{credentials:'omit',mode:'cors',redirect:'error',signal,cache:'no-cache'});
  if(!response.ok||!/^image\/(?:png|jpeg|webp)(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Unavailable image');
  // Do not mark an interrupted transfer or an HTML error page as a saved picture.
  const blob=await response.blob();
  if(!blob.size)throw Error('Empty image');
  if(self.createImageBitmap){
    const bitmap=await createImageBitmap(blob,{resizeWidth:1,resizeHeight:1});
    bitmap.close();
  }
  if(!signal.aborted)await cache.put(url,new Response(blob,{headers:{'Content-Type':blob.type}}));
}
let work=Promise.resolve(), active, serial=0, accepted=0, latest;
async function save(edition,job){
  const cache=await caches.open(archive);
  const stored=await cache.match(snapshot);
  const previous=stored?await stored.json():{};
  const keys=new Set((await cache.keys()).map(r=>r.url));
  let current=previous.current;
  const {urls,records,count,volumes}=edition;
  const wanted=new Set(records.map(r=>r.id));
  const stats={count,volumes,total:urls.length};
  const put=state=>cache.put(snapshot,new Response(JSON.stringify(state),{headers:{'Content-Type':'application/json'}}));
  // Hide withdrawals immediately, even when the new edition has missing images.
  // Never bring a removed article back merely because its replacement failed.
  if(current&&current.records.some(r=>!wanted.has(r.id))){
    const keep=current.records.filter(r=>wanted.has(r.id));
    const removed=current.records.filter(r=>!wanted.has(r.id)).map(r=>r.id);
    if(removed.includes(PPKRecords.catalogId)) current=null;
    else current={...current,records:keep,hiddenIds:[...new Set([...edition.hiddenIds,...removed])],
      count:keep.length-Number(keep.some(r=>r.id===PPKRecords.catalogId)),urls:pictures(keep)};
  }
  const missing=urls.filter(url=>!keys.has(url));
  let done=urls.length-missing.length;
  const unchanged=!missing.length&&!previous.pending&&current===previous.current&&current&&
    JSON.stringify(current.records)===JSON.stringify(records)&&
    JSON.stringify(current.hiddenIds)===JSON.stringify(edition.hiddenIds)&&
    JSON.stringify(current.urls)===JSON.stringify(urls);
  const prune=async allowed=>{
    const keep=new Set([snapshot,...allowed]);
    for(const url of keys)if(!keep.has(url))await cache.delete(url);
  };
  if(missing.length){
    await put({current,pending:edition});
    await prune([...urls,...(current?.urls||[])]);
    await notify({...stats,done,stage:'saving'});
    async function next(){
      while(missing.length&&!job.stop){
        const url=missing.shift(),request=new AbortController();
        job.requests.add(request);
        const timer=setTimeout(()=>request.abort(),25000);
        try{
          await loadPicture(cache,url,request.signal);
          if(!job.stop&&!request.signal.aborted)await notify({...stats,done:++done,stage:'saving'});
        }catch{}finally{clearTimeout(timer);job.requests.delete(request);}
      }
    }
    await Promise.all(Array.from({length:3},next));
    if(job.stop)return;
    if(done!==urls.length){
      await notify({...stats,stage:'partial',done,saved:current?.saved});
      return;
    }
  }
  if(job.stop)return;
  // A single replacement commits all links, bindings and article versions together.
  const saved=unchanged&&!previous.pending?current.saved:Date.now();
  if(!unchanged)await put({current:{...edition,saved}});
  await prune(urls);
  await notify({...stats,stage:'ready',done,saved});
}
function schedule(edition){
  const key=JSON.stringify(edition.records.map(r=>[r.id,r.version]))+JSON.stringify(edition.hiddenIds);
  if(active?.key===key)return work;
  if(active){
    active.stop=true;
    for(const req of active.requests)req.abort();
  }
  const job=active={key,requests:new Set(),stop:false};
  work=work.then(()=>job.stop?null:save(edition,job)).catch(async err=>{
    if(!job.stop)await notify({stage:err.name==='QuotaExceededError'?'quota':'error'});
  }).finally(()=>{if(active===job)active=null;});
  return work;
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(req.mode==='navigate'&&(url.pathname===new URL(home).pathname||url.pathname===new URL(here('./')).pathname)){
    event.respondWith(caches.open(shell).then(async c=>await c.match(home)||fetch(req)));
    return;
  }
  if(assets.has(req.url)){
    event.respondWith(caches.open(shell).then(async c=>await c.match(req.url)||fetch(req)));
    return;
  }
  if(req.url===api&&req.credentials==='omit'&&!req.headers.has('authorization')){
    const turn=++serial;
    const task=fetch(req).then(async response=>{
      if(!response.ok)throw Error('Archive unavailable');
      const body=await response.json();
      // A second tab may have completed a newer request while this one was in flight.
      if(turn>accepted){
        latest=publicEdition(body);
        accepted=turn;
      }
      return {response:Response.json({records:latest.records,hiddenIds:latest.hiddenIds}),job:schedule(latest)};
    }).catch(async()=>{
      if(turn===serial)await notify({stage:'disconnected'});
      return {response:new Response(null,{status:503})};
    });
    event.respondWith(task.then(t=>t.response));
    event.waitUntil(task.then(t=>t.job));
    return;
  }
  const local=here('../media/');
  if(req.destination==='image'&&(photoURL(req.url)||(req.url.startsWith(local)&&bundled.test(req.url.slice(local.length))))){
    event.respondWith(caches.open(archive).then(async cache=>await cache.match(req.url)||fetch(req)));
  }
});

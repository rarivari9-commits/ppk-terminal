// One image queue per room, shared with the two same-origin displays. Loading
// a device directly also works, without fetching the other device's pictures.
(() => {
  'use strict';
  const script=document.currentScript;
  const room=new URL('.',script.src);
  const device=script.dataset.device;
  if(device && parent!==window) {
    try {
      if(parent.PPKPictures?.base===room.href) {
        window.PPKPictures=parent.PPKPictures;
        return;
      }
    } catch {} // A standalone display can be embedded on a different origin.
  }
  const here=path=>new URL(path,room).href;
  const compact=navigator.deviceMemory<=4 || matchMedia('(pointer:coarse)').matches;
  const parallel=compact?2:4, pixelBudget=(compact?20:56)*1024*1024;
  const queue=[], seen=new Set(), resident=new Map();
  let running=0, pixels=0, enabled=false;

  function pump() {
    while(enabled && running<parallel && queue.length) {
      const src=queue.shift(), img=new Image();
      running++;
      img.decoding='async';
      img.fetchPriority='low';
      img.src=src;
      img.decode().then(()=>{
        if(!enabled)return;
        resident.set(src,img);
        pixels+=img.naturalWidth*img.naturalHeight;
        // Keep the encoded asset in the browser's HTTP cache, but let large
        // editions release their decoded surfaces as the archive grows.
        while(pixels>pixelBudget && resident.size) {
          const [old,image]=resident.entries().next().value;
          resident.delete(old);
          pixels-=image.naturalWidth*image.naturalHeight;
        }
      }).catch(()=>seen.delete(src)).finally(()=>{running--;pump();});
    }
  }
  function enqueue(src) {
    if(!enabled || !src || seen.has(src))return;
    seen.add(src);queue.push(src);pump();
  }
  function archiveURL(src) {
    if(/^(?:archive-(?:map|mosaic)|world-0[2-8]|frau-dert|semuel|tauleria|vaina)\.webp$/.test(src))
      return window.PPK_TERMINAL_ASSETS?.[src] || here('media/'+src);
    try {
      const url=new URL(src);
      if(url.protocol==='https:' && url.origin===new URL(window.PPK_COLLECTION_API).origin &&
          !url.username && !url.password && !url.search && !url.hash &&
          url.pathname.startsWith('/storage/v1/object/public/ppk-archive/'))return url.href;
    } catch {}
    return '';
  }
  function archive(records,hidden=[]) {
    if(!enabled || !Array.isArray(records))return;
    for(const record of records) {
      if(!Array.isArray(record?.blocks) || hidden.includes(record.id))continue;
      for(const block of record.blocks)if(block?.type==='image'&&(record.id!=='map'||block.src!=='archive-map.webp'))enqueue(archiveURL(block.src));
    }
  }
  async function published() {
    // Only the public feed. Never request private attachments or session media.
    const request=new AbortController(), timer=setTimeout(()=>request.abort(),6500);
    try {
      const response=await fetch(window.PPK_COLLECTION_API+'/archive',{
        credentials:'omit',cache:'no-store',signal:request.signal,priority:'low'
      });
      if(response.ok) {
        const {records,hiddenIds}=await response.json();
        archive(records,Array.isArray(hiddenIds)?hiddenIds:[]);
      }
    } catch {} finally { clearTimeout(timer); }
  }

  // Extract only the bundled pictures. Never execute code from the old terminal.
  let bundle;
  async function trade() {
    if(bundle)return bundle;
    const request=new AbortController(), timer=setTimeout(()=>request.abort(),22000);
    bundle=fetch(here('../nodes/trade.6c93aa56b764.js'),{
      priority:enabled?'low':'auto',signal:request.signal
    }).then(async response=>{
      if(!response.ok)throw Error('archive');
      const text=await response.text();
      const {scripts}=JSON.parse(text.slice(text.indexOf('{"schema"'),text.lastIndexOf('}')+1));
      const images=JSON.parse(scripts.find(s=>s.attrs.id==='ppk-trade-assets').text);
      const goods=JSON.parse(scripts.filter(s=>'data-ppk-trade-chunk' in s.attrs).map(s=>JSON.parse(s.text)).join('')).goods;
      const result=new Map();
      for(const item of goods) {
        const src=images[item.image];
        if(typeof src==='string' && src.startsWith('data:image/jpeg;base64,')) {
          result.set(item.id,src);
          enqueue(src);
        }
      }
      return result;
    }).catch(error=>{bundle=null;throw error;}).finally(()=>clearTimeout(timer));
    return bundle;
  }

  function start() {
    const connection=navigator.connection;
    if(enabled || !/^https?:$/.test(location.protocol) || !Image.prototype.decode ||
       navigator.deviceMemory<=2 || connection?.saveData || /2g/.test(connection?.effectiveType))return;
    enabled=true;
    if(device!=='terminal') {
      for(const name of ['hall.webp','selena.webp','portrait.webp','hangar.webp','heiress.webp','wreck.webp','wraith.webp',
        'signal.webp','seed.webp','tribe.webp','hoarfrost.webp','truck.webp','highway.webp','crossroads.webp'])
        enqueue(here('media/origin-'+name));
      trade().catch(()=>{}); // On failure the first selection can retry.
    }
    if(device!=='evo')archive(window.PPK_ARCHIVE);
    // Standalone terminals already refresh this feed as they start.
    if(!device && window.PPK_COLLECTION_API && !window.PPKDiskDrive)published();
  }
  function stop() {
    enabled=false;queue.length=0;pixels=0;
    resident.clear();seen.clear();
  }
  window.PPKPictures=Object.freeze({
    base:room.href,start,stop,archive,archiveURL,
    ready:src=>resident.has(src),
    illustration:async id=>(await trade()).get(id)
  });
  // The room calls start() only after confirming its existing renderer runs
  // in hardware. A direct link has no room context, so check conservatively.
  // The standalone reader downloads all public attachments via its offline worker.
  if(device==='terminal' && parent===window && navigator.serviceWorker)return;
  if(device) {
    try {
      const gl=document.createElement('canvas').getContext('webgl',{failIfMajorPerformanceCaveat:true});
      if(!gl)return;
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if(!/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer))start();
    } catch {}
  }
})();

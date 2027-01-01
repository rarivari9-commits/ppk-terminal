// Keep archive images in the room. Trade art belongs to the active EVO-5 document.

(() => {
  'use strict';
  const script=document.currentScript;
  const room=new URL('.',script.src);
  const device=script.dataset.device;
  if(device==='terminal' && parent!==window) {
    try {
      if(parent.PPKPictures?.base===room.href) {
        window.PPKPictures=parent.PPKPictures;
        return;
      }
    } catch {} // A standalone display can be embedded on a different origin.
  }
  const here=path=>new URL(path,room).href;
  const compact=navigator.deviceMemory<=4 || matchMedia('(pointer:coarse)').matches;
  const parallel=compact?1:2, pixelBudget=(compact?10:24)*1024*1024;
  const queue=[], seen=new Set(), resident=new Map();
  let running=0, pixels=0, enabled=false,scheduled=false,epoch=0;
  // Decoding is speculative. Yield to initial scene construction and to
  // interaction, and never keep fetching after the tab is backgrounded.
  function schedule(){
    if(!enabled||scheduled||!queue.length||running>=parallel||document.hidden)return;
    scheduled=true;
    const run=()=>{scheduled=false;pump()};
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:1500});
    else setTimeout(run,64);
  }
  document.addEventListener('visibilitychange',schedule);

  function pump() {
    while(enabled && !document.hidden && running<parallel && queue.length) {
      const task=epoch;
      const src=queue.shift(), img=new Image();
      running++;
      img.decoding='async';
      img.fetchPriority='low';
      img.src=src;
      img.decode().then(()=>{
        if(!enabled||task!==epoch)return;
        resident.set(src,img);
        pixels+=img.naturalWidth*img.naturalHeight;
        // Keep the encoded asset in the browser's HTTP cache, but let large
        // editions release their decoded surfaces as the archive grows.
        while(pixels>pixelBudget && resident.size) {
          const [old,image]=resident.entries().next().value;
          resident.delete(old);
          pixels-=image.naturalWidth*image.naturalHeight;
        }
      }).catch(()=>{if(task===epoch)seen.delete(src)}).finally(()=>{running--;schedule();});
    }
  }
  function enqueue(src) {
    if(!enabled || !src || seen.has(src))return;
    seen.add(src);queue.push(src);schedule();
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

  function start() {
    const connection=navigator.connection;
    if(enabled || !/^https?:$/.test(location.protocol) || !Image.prototype.decode ||
       navigator.deviceMemory<=2 || connection?.saveData || /2g/.test(connection?.effectiveType))return;
    enabled=true;
    // Trade and enrolment artwork load only in the view that consumes them.
    if(device!=='evo')archive(window.PPK_ARCHIVE);
    // Standalone terminals already refresh this feed as they start.
    if(!device && window.PPK_COLLECTION_API && !window.PPKDiskDrive)published();
  }
  function stop() {
    epoch++;enabled=false;queue.length=0;pixels=0;
    resident.clear();seen.clear();
  }
  window.PPKPictures=Object.freeze({
    base:room.href,start,stop,archive,archiveURL,
    ready:src=>resident.has(src)
  });
  // The room calls start() only after confirming its existing renderer runs
  // in hardware. A direct link has no room context, so check conservatively.
  if(device==='evo'||(device==='terminal' && parent===window && navigator.serviceWorker))return;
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

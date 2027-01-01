// A publication signal asks for a fresh public catalogue. Only the API supplies article content.
(() => {
  'use strict';
  function connect(onCatalog) {
    if (!/^https?:$/.test(location.protocol) || !window.PPK_COLLECTION_API) {
      return {refresh:async()=>{}, close(){}};
    }
    const api = new URL(window.PPK_COLLECTION_API + '/archive');
    const topic = 'realtime:ppk-archive';
    let socket, timer, refreshTimer, request, requestController, delivered;
    let stopped = false, joined = false, requestAgain = false, lastRequest = 0, sequence = 1;

    function refresh(afterCurrent=false) {
      if (stopped) return Promise.resolve();
      if (request) { if(afterCurrent===true)requestAgain=true; return request; }
      lastRequest = Date.now();
      requestController = new AbortController();
      const timeout = setTimeout(()=>requestController.abort(), 5200);
      request = fetch(api, {credentials:'omit', cache:'no-store', signal:requestController.signal})
        .then(async response=>{
          if (!response.ok) return;
          // A successful revalidation need not decode the same article set,
          // rewrite local storage and rebuild the disk rack. Compare the full
          // response, including withdrawals and edits without a version bump.
          const payload=await response.text();
          if(stopped||payload===delivered)return;
          const body=JSON.parse(payload);
          if(!Array.isArray(body?.records))return;
          onCatalog(body.records,Array.isArray(body.hiddenIds)?body.hiddenIds:[]);
          delivered=payload.length<=2_000_000?payload:undefined;
        })
        .catch(()=>{}) // A disconnected reader can still use the embedded edition.
        .finally(()=>{
          clearTimeout(timeout);
          request = null;
          if (requestAgain) {
            requestAgain = false;
            scheduleRefresh();
          }
        });
      return request;
    }
    function scheduleRefresh() {
      if (request) { requestAgain = true; return; }
      if (!refreshTimer && !stopped) {
        refreshTimer = setTimeout(()=>{
          refreshTimer = 0;
          refresh();
        }, Math.max(80, 650 - (Date.now() - lastRequest)));
      }
    }
    function listen() {
      if (stopped || document.hidden || socket || !window.WebSocket || !window.PPK_ARCHIVE_PUBLIC_KEY) return;
      const url = new URL('/realtime/v1/websocket',api);
      url.protocol = 'wss:';
      url.searchParams.set('apikey',window.PPK_ARCHIVE_PUBLIC_KEY);
      url.searchParams.set('vsn','1.0.0');
      const current = new WebSocket(url);
      socket = current;
      current.onopen = ()=>{
        current.send(JSON.stringify({topic,event:'phx_join',ref:'1',join_ref:'1',payload:{
          config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false}
        }}));
      };
      current.onmessage = event=>{
        if (stopped || socket !== current || typeof event.data !== 'string') return;
        let message;
        try { message=JSON.parse(event.data); } catch { return; }
        if (message.topic !== topic) return;
        if (message.event==='phx_reply' && message.ref==='1') {
          joined=message.payload?.status==='ok';
          if (joined) scheduleRefresh(); else current.close();
        } else if (message.event==='broadcast' && message.payload?.event==='published') {
          scheduleRefresh();
        } else if (message.event==='phx_error' || message.event==='phx_close') current.close();
      };
      current.onclose = ()=>{ if (socket===current) {socket=null; joined=false;} };
    }
    function disconnect() {
      if (socket) {
        socket.onopen = null;
        socket.close();
        socket = null;
      }
      joined = false;
    }
    function visibility(event) {
      // connect() already fetched the initial edition. Restores from bfcache
      // still need both a fresh request and a new subscription.
      if(event.type==='pageshow'&&!event.persisted)return;
      if (document.hidden) disconnect();
      else { refresh(event?.type==='online'); listen(); }
    }
    function tick() {
      if (document.hidden) return;
      if (joined && socket?.readyState===WebSocket.OPEN) {
        // Reconcile missed broadcasts and retry interrupted media downloads.
        if (Date.now()-lastRequest>=120000) refresh();
        socket.send(JSON.stringify({topic:'phoenix',event:'heartbeat',payload:{},ref:String(++sequence)}));
      } else {
        refresh();
        listen();
      }
    }
    const localChannel = window.BroadcastChannel ? new BroadcastChannel('ppk-archive') : null;
    if (localChannel) localChannel.onmessage=event=>{
      if (event.data==='published' && !document.hidden) scheduleRefresh();
    };
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('online',visibility);
    window.addEventListener('pageshow',visibility);
    window.addEventListener('pagehide',disconnect);
    timer=setInterval(tick,16000);
    refresh();
    listen();
    return {refresh, close(){
      stopped=true;delivered=undefined;
      clearInterval(timer); clearTimeout(refreshTimer);
      requestController?.abort();
      localChannel?.close();
      disconnect();
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('online',visibility);
      window.removeEventListener('pageshow',visibility);
      window.removeEventListener('pagehide',disconnect);
    }};
  }
  window.PPKArchiveFeed={connect};
})();

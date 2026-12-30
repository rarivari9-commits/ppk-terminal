// One encrypted gzip stream per browser. The key must come from a fresh,
// authorised manifest. Copy, preview edits and keys never enter IndexedDB.
(() => {
  'use strict';
  const maxBytes=48*1024*1024,hex=/^[a-f0-9]{64}$/i;
  const validId=id=>typeof id==='string'&&id.length>0&&id.length<=160;
  let latest=null;

  function usable(id,meta){
    // Never persist an unencrypted book when WebCrypto is unavailable.
    return !!window.crypto?.subtle&&validId(id)&&Number.isSafeInteger(meta?.bytes)&&meta.bytes>0&&meta.bytes<=maxBytes&&
      typeof meta.sha256==='string'&&hex.test(meta.sha256)&&typeof meta.cacheKey==='string'&&hex.test(meta.cacheKey);
  }
  async function keyFor(meta,usage){
    const raw=Uint8Array.from(meta.cacheKey.match(/../g),s=>parseInt(s,16));
    try{return await crypto.subtle.importKey('raw',raw,'AES-GCM',false,[usage])}
    finally{raw.fill(0)}
  }
  function params(id,meta,iv){
    const aad=JSON.stringify(['ppk-edition-v1',id,meta.sha256.toLowerCase(),meta.bytes]);
    return {name:'AES-GCM',iv,additionalData:new TextEncoder().encode(aad),tagLength:128};
  }

  // Storage is optional. Refused access, blocked upgrades, slow disks and
  // quota errors must never prevent the live loader from serving a book.
  async function attempt(ms,miss,work){
    let timer;
    const ctl=new AbortController();
    try{
      const timeout=new Promise(resolve=>{
        timer=setTimeout(()=>{ctl.abort();resolve(miss)},ms);
      });
      return await Promise.race([work(ctl.signal),timeout]);
    }catch{return miss}
    finally{clearTimeout(timer)}
  }
  function access(signal,mode,operation){
    return new Promise((resolve,reject)=>{
      if(signal.aborted)return reject();
      const open=indexedDB.open('ppk.chronicle.cache',1);
      let tx,closed=false;
      function stop(){
        closed=true;
        try{tx?.abort()}catch{}
        signal.removeEventListener('abort',stop);
        reject();
      }
      signal.addEventListener('abort',stop,{once:true});
      open.onblocked=open.onerror=stop;
      open.onupgradeneeded=()=>{
        if(closed)open.transaction.abort();
        else open.result.createObjectStore('books');
      };
      open.onsuccess=()=>{
        const db=open.result;
        try{
          if(closed)return;
          tx=db.transaction('books',mode);
          tx.onabort=stop;
          const req=operation(tx.objectStore('books'));
          tx.oncomplete=()=>{
            signal.removeEventListener('abort',stop);
            resolve(req?.result);
          };
        }catch{stop()}
        finally{db.close()}
      };
    });
  }
  async function read(id,meta){
    if(!usable(id,meta))return null;
    // Fail fast on a blocked database. Once we have the record, allow for
    // decryption on a busy mobile device while the cover is already playing.
    const record=await attempt(1800,null,signal=>access(signal,'readonly',store=>store.get(id)));
    if(!(record?.box instanceof Blob)||record.box.size!==meta.bytes+16||
      !(record.iv instanceof Uint8Array)||record.iv.length!==12)return null;
    return attempt(9000,null,async signal=>{
      const key=await keyFor(meta,'decrypt'),cipher=await record.box.arrayBuffer();
      if(signal.aborted)return null;
      const plain=await crypto.subtle.decrypt(params(id,meta,record.iv),key,cipher);
      const hash=await crypto.subtle.digest('SHA-256',plain);
      const value=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
      if(signal.aborted||value!==meta.sha256.toLowerCase())return null;
      return new Blob([plain],{type:'application/gzip'});
    });
  }
  async function save(id,meta,pack){
    if(!usable(id,meta)||!(pack instanceof Blob)||pack.size!==meta.bytes)return;
    const ticket=latest={id};
    try{
      await attempt(15000,undefined,async signal=>{
        const iv=crypto.getRandomValues(new Uint8Array(12)),key=await keyFor(meta,'encrypt');
        const plain=await pack.arrayBuffer();
        if(ticket!==latest||signal.aborted)return;
        const cipher=await crypto.subtle.encrypt(params(id,meta,iv),key,plain);
        if(ticket!==latest||signal.aborted)return;
        const box=new Blob([cipher]);
        await access(signal,'readwrite',store=>{
          if(ticket!==latest)return;
          // A failed put rolls the clear back in the same transaction.
          store.clear();
          return store.put({iv,box},id);
        });
      });
    }finally{if(ticket===latest)latest=null}
  }
  async function drop(id){
    if(!validId(id))return;
    if(latest?.id===id)latest=null;
    await attempt(1800,undefined,signal=>access(signal,'readwrite',store=>store.delete(id)));
  }
  window.PPKChronicleCache=Object.freeze({read,save,drop});
})();

// node tests/evo-chronicle.cjs · Playwright Chromium or CHROMIUM_PATH.
// All documents, scripts and API responses are served by page.route.
'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const path=require('node:path');
const {chromium}=require('playwright');

const doc={id:'11111111-2222-4333-8444-555555555555',version:7,title:'Тест',story:{name:'Архив'}};
const pack=gzipSync('<body><script>document.body.textContent=__PPK_COPY_V1__.title;'+
  'parent.postMessage("ppk-edition:ready","*")</script></body>');
const meta={parts:1,bytes:pack.length,sha256:createHash('sha256').update(pack).digest('hex'),copy:doc};
const shelf='<body><script>window.PPK_COLLECTION_API="https://api.test/"</script>'+
  '<script src="../room/private-api.js"></script><script src="../room/chronicle-cache.js"></script>'+
  '<script src="../room/chronicle.js"></script></body>';
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})});
after(async()=>{await browser?.close()});

for(const scenario of [
  {name:'HTTPS reader'},
  {name:'HTTPS reader in an HTTP page',http:true},
  {name:'browser without DecompressionStream',noGzip:true},
  {name:'malformed binary response falls back to JSON',badBin:true},
  {name:'manual retry rechecks visibility and recovers from wrong bytes',retry:true,http:true},
  {name:'a bad digest never starts the book',corrupt:true},
  {name:'fallback verifier rejects a bad digest',http:true,corrupt:true},
  {name:'hidden book is not retried',hidden:true}
])test(scenario.name,async t=>{
  const page=await browser.newPage();
  t.after(()=>page.close());
  const requests=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const html=body=>route.fulfill({contentType:'text/html; charset=utf-8',body});
    if(url.hostname==='outer.test')return html('<iframe src="https://reader.test/evo-5/"></iframe>');
    if(url.origin==='https://reader.test'){
      if(url.pathname==='/evo-5/')return html(shelf);
      if(/^\/room\/(?:vendor\/)?[\w.-]+\.m?js$/.test(url.pathname))
        return route.fulfill({path:path.join(__dirname,'..',url.pathname),contentType:'text/javascript'});
    }
    if(url.origin!=='https://api.test'||url.pathname!=='/evo/edition')return route.abort();
    const headers={'Access-Control-Allow-Origin':'*'};
    const query=url.searchParams;
    if(!query.has('part')){
      requests.push('manifest');
      if(scenario.hidden)return route.fulfill({status:404,headers,json:{error:'Недоступно'}});
      return route.fulfill({headers,json:scenario.corrupt?{...meta,sha256:'0'.repeat(64)}:meta});
    }
    if(query.get('format')==='bin'){
      requests.push('bin');
      if(scenario.badBin)return route.fulfill({headers,contentType:'text/html',body:'<p>Unavailable</p>'});
      if(scenario.retry)return route.fulfill({headers,contentType:'application/octet-stream',body:Buffer.alloc(pack.length)});
      return route.fulfill({headers,contentType:'application/octet-stream',body:pack});
    }
    requests.push('json');
    return route.fulfill({headers,json:{part:0,data:pack.toString('base64')}});
  });
  await page.goto((scenario.http?'http':'https')+'://outer.test/');
  const frame=page.frame({url:'https://reader.test/evo-5/'});
  assert.equal(await frame.evaluate(()=>isSecureContext),!scenario.http);
  if(scenario.noGzip)await frame.evaluate(()=>{delete window.DecompressionStream});
  let attached=0;
  page.on('frameattached',()=>attached++);
  await frame.evaluate(book=>window.PPKChronicle.open(book),doc);
  if(scenario.retry){
    assert.equal(attached,0);
    assert.match(await frame.locator('.ppk-state').innerText(),/целостности/);
    await frame.locator('.ppk-try').click();
  }
  if(scenario.hidden||scenario.corrupt){
    assert.equal(attached,0);
    assert.equal(await frame.locator('.ppk-ready').count(),0);
    if(scenario.hidden)assert.deepEqual(requests,['manifest']);
    else assert.ok(requests.includes('bin'));
  }else{
    await frame.waitForSelector('.ppk-ready, .ppk-try',{state:'attached',timeout:5000});
    assert.equal(attached,1,await frame.locator('.ppk-edition').textContent());
    assert.equal(await frame.childFrames()[0].locator('body').innerText(),doc.title);
    if(scenario.retry)assert.deepEqual(requests,['manifest','bin','manifest','json']);
    if(scenario.badBin){
      assert.equal(requests[1],'bin');
      assert.equal(requests.at(-1),'json');
    }
  }
  assert.deepEqual(errors,[]);
});

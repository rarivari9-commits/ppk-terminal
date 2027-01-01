// Run with Node and Playwright. No live server, account or secrets needed.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const models=['market-model','inventory-model','qualifications-data','enrollment-model'];
for(const name of models)require('../room/evo/'+name+'.js');
const M=globalThis.PPKEnrollment,I=globalThis.PPKInventoryModel;
const scripts=['room/private-api',...[...models,'qualifications'].map(x=>'room/evo/'+x),'evo-5/enroll'].map(x=>x+'.js');
const site='https://ppk.test/',key='ppk.evo.enrollment.1.guest',ticket='a'.repeat(64);
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/evo-5/enroll.css">'+
  '<style>body{margin:0}main{height:100vh;display:grid;min-width:0}*{box-sizing:border-box}</style>'+
  '<main></main><script>window.PPK_COLLECTION_API=new URL("/api/",location.href).href</script>'+
  scripts.map(x=>'<script src="/'+x+'"></script>').join('');
const form=Object.assign(M.blank(),{discord:'sample-test',name:'Образец',age:26,height:180,weight:75,race:'Человек',
  build:'Среднее',scenario:'custom',scenarioText:'тест',character:'я'.repeat(540),bio:'а'.repeat(1100),
  appearance:'Серый плащ',specialties:['driver']});
form.assessment.scores.fill(1);
form.assessment.x=form.assessment.y=0;
form.inventory.items.push({...I.templates[0],id:'match',qty:1,note:'',slot:'main',x:0,y:0,rot:false});
assert.deepEqual(M.validate(form),{});

async function run(browser){
  const page=await browser.newPage({acceptDownloads:true});
  page.setDefaultTimeout(4500);
  const errors=[],calls=[],posts=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('dialog',d=>d.message().startsWith('Заменить поля')?d.accept():d.dismiss());
  let application=null,offline=false,mode='ok',release;
  await page.clock.install();
  await page.route('**/*',async r=>{
    const url=r.request().url();
    if(!url.startsWith(site))return r.abort();
    const file=url.slice(site.length);
    if(!file)return r.fulfill({contentType:'text/html',body:html});
    if(scripts.includes(file)||file==='evo-5/enroll.css')return r.fulfill({path:path.join(__dirname,'..',file)});
    if(file==='api/enrollment/config')return r.fulfill({json:M.defaults});
    const body=r.request().postDataJSON();
    if(file==='api/enrollment/status'){
      calls.push('status');
      if(offline)return r.abort();
      if(application&&application.id===body.id&&application.version===body.version)return r.fulfill({json:{unchanged:true}});
      return r.fulfill({json:{application}});
    }
    if(file!=='api/enrollment/submit')return r.abort();
    calls.push('submit');posts.push(body);
    if(mode==='blocked')return r.abort();
    if(mode==='limit')return r.fulfill({status:429,json:{error:'Повторите позже'}});
    if(mode==='slow'||mode==='timeout'){
      const timeout=mode==='timeout';
      await new Promise(resolve=>{release=resolve;});
      if(timeout)return r.abort().catch(()=>{});
    }
    application={id:'application-test',version:body.version+1,status:'pending',form:body.form};
    if(mode==='lost')return r.abort();
    return r.fulfill({json:{application}});
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  const send=()=>page.locator('.en-foot .en-main').click();
  const feedback=async text=>page.locator('.en-feedback').filter({hasText:text}).waitFor();
  const pending=()=>page.getByRole('heading',{name:'Анкета на проверке'}).waitFor();
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  async function open(seed,operatorId=null){
    const first=await page.goto(site);
    assert.ok(first.ok());
    const configDone=page.waitForResponse('**/enrollment/config');
    const data=await page.evaluate(({key,ticket,seed,form,operatorId})=>{
      if(seed){
        localStorage.clear();
        const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
        canvas.width=canvas.height=96;
        const photo=i=>{g.fillStyle='rgb('+i*43+',50,10)';g.fillRect(0,0,96,96);return canvas.toDataURL('image/webp');};
        const photos={images:[1,2,3,4].map(photo),portrait:photo(5)};
        Object.assign(form,photos);
        if(Object.keys(PPKEnrollment.validate(form)).length)throw Error('Invalid test form');
        const {images,portrait,...fields}=form;
        const book={form:fields,step:10,version:0,ticket,attempt:seed==='legacy',status:'',photos:'b'.repeat(20)};
        if(seed==='revision')Object.assign(book,{id:'application-test',status:'revision',attempt:true,version:2,unconfirmed:true});
        localStorage.setItem(key,JSON.stringify(book));
        localStorage.setItem(key+'.'+book.photos,JSON.stringify(photos));
      }
      window.app=PPKRegistration.mount(document.querySelector('main'),{operatorId,api:PPKPrivateAPI.forRole('player')});
      return form;
    },{key:operatorId?key.replace('guest',operatorId):key,ticket,seed,form,operatorId});
    await configDone;
    await page.waitForFunction(()=>document.querySelector('.en-foot .en-main'));
    return data;
  }
  async function waitUpload(){
    await feedback('Передаю');
    for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,10));
    assert.ok(release);
  }
  // Old-format localStorage at the exact point where a player lost the response.
  const original=await open('legacy');
  // The guest recovery field used to create two implicit columns on desktop.
  // Clicking the buttons alone passed even with one letter per line.
  await button('Черновик').click();
  const draft=page.getByRole('dialog',{name:'Черновик анкеты'});
  const secret=draft.getByLabel('Секретный ключ',{exact:true});
  for(const width of [1366,844,621,390,320]){
    await page.setViewportSize({width,height:800});
    const layout=await draft.evaluate(box=>({
      heading:box.querySelector('h2').getBoundingClientRect().width,
      key:box.querySelector('input[readonly]').getBoundingClientRect().width,
      button:box.querySelector('.en-btn').getBoundingClientRect().width,
      overflow:box.scrollWidth-box.clientWidth
    }));
    assert.ok(layout.heading>120&&layout.key>200&&layout.button>100&&!layout.overflow,
      width+' px: '+JSON.stringify(layout));
  }
  assert.equal(await secret.getAttribute('type'),'password');
  await button('Показать').click();
  assert.equal(await secret.inputValue(),ticket);
  await button('Скрыть').click();
  assert.equal(await secret.getAttribute('type'),'password');
  await draft.locator('summary').click();
  await draft.locator('input:not([readonly])[type=password]').fill('invalid');
  await button('Восстановить').click();
  await draft.getByText('Нужно 64 знака.',{exact:false}).waitFor();
  assert.equal((await saved()).ticket,ticket);
  await button('Закрыть').click();
  await page.setViewportSize({width:1366,height:800});
  console.log('Desktop and mobile draft layout, key visibility and invalid recovery OK');
  mode='slow';
  await send();await waitUpload();
  await page.clock.fastForward(31000);
  await feedback('трёх минут');
  assert.equal(await page.locator('.en-foot .en-main').isDisabled(),true);
  assert.equal(posts.length,1);
  assert.equal(posts[0].ticket,ticket);
  assert.deepEqual(posts[0].form,original);
  release();release=null;
  await pending();
  console.log('Legacy draft, four images, portrait, item, slow upload OK');

  application=null;mode='lost';await open('new');
  await send();await pending();
  assert.deepEqual(calls.slice(-2),['submit','status']);
  assert.equal(posts.length,2);
  assert.equal((await saved()).status,'pending');
  console.log('Lost success response resolved by status without duplicate OK');

  application=null;mode='timeout';await open('new');
  offline=true;
  await send();await waitUpload();
  await page.clock.fastForward(180100);
  await feedback('Нет подтверждения');release();release=null;
  assert.equal((await saved()).unconfirmed,true);
  await button('Проверить статус').waitFor();
  await page.setViewportSize({width:390,height:844});
  await open();
  await feedback('Нет ответа');
  await send();await feedback('Нет подтверждения');
  assert.equal(posts.length,3);
  assert.equal((await saved()).ticket,ticket);
  await button('Черновик').click();
  const download=page.waitForEvent('download');
  await button('Скачать копию').click();
  const copy=await (await download).path();
  const data=JSON.parse(await fs.readFile(copy,'utf8'));
  assert.deepEqual(data,{format:'ppk-draft-1',form:original});
  await page.locator('dialog input[type=file]').setInputFiles(copy);
  await feedback('Копия загружена');
  assert.equal((await saved()).ticket,ticket);
  offline=false;mode='ok';
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await feedback('не найдена');
  assert.equal(posts.length,3);
  await send();await pending();
  assert.equal(posts.length,4);
  assert.deepEqual(posts[3],posts[2]);
  assert.deepEqual(calls.slice(-2),['status','submit']);
  console.log('Timeout, reload, backup roundtrip, reconnect, explicit retry OK');

  application=null;await open('new');
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('full');};});
  await send();await feedback('Не удалось сохранить');
  assert.equal(posts.length,4);
  assert.ok(await page.evaluate(()=>app.unsaved()));
  await open('new');mode='limit';
  await send();await feedback('Повторите позже');
  assert.equal(posts.length,5);
  assert.equal((await saved()).unconfirmed,false);
  console.log('Storage failure and rate limiting OK');

  application={id:'application-test',status:'pending',version:1,form:{...original,bio:'x'.repeat(1100)}};
  await open('legacy');
  await feedback('Сохраните местные правки');
  await send();await feedback('Сохраните местные правки');
  assert.equal((await saved()).form.bio,original.bio);
  assert.equal(posts.length,5);
  application={...application,status:'revision',version:2};
  mode='ok';await open('revision',123);
  await button('Отправить повторно').click();await pending();
  assert.equal(posts.length,6);
  assert.equal(posts[5].version,2);
  assert.ok(!('ticket' in posts[5]));
  assert.deepEqual(calls.slice(-2),['status','submit']);
  assert.deepEqual(errors,[]);
  console.log('Conflicting older edits and signed-in revision OK');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-dev-shm-usage']});
  try{await run(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
